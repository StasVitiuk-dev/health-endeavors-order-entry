// Marketing Command Center (MCC) — DRAFT QUEUE (pure, local, in-memory, draft-only).
//
// Holds the drafts and findings the governed agents produce and walks them through human review. There is NO state for sent, published,
// scheduled, spent or ordered: the furthest a draft can go is APPROVED_FOR_MANUAL_USE, and a person may then record
// MARKED_DONE_BY_PERSON (a note that they did it by hand, outside the dashboard; it is not verified and triggers nothing).
//   DRAFT → IN_REVIEW → APPROVED_FOR_MANUAL_USE → MARKED_DONE_BY_PERSON      (also CHANGES_REQUESTED, REJECTED, BLOCKED)
//   FINDING_OPEN → ACKNOWLEDGED | DISMISSED ;  FAILED → (retry) … → DEAD_LETTER after three failures
// Every step is authorised by he-mcc-governance first, and written to the audit trail whether it was allowed or refused. A request while
// the preview is off, the agent is off / paused / killed, or the global kill is on does no work at all. The same input twice returns the
// same item (idempotency key). A failing builder is retried by a person up to three times, then dead-lettered.
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const claimsMod = req ? require('../sales/he-sales-claims.js') : (root && root.HE && root.HE.sales && root.HE.sales['he-sales-claims']);
  const api = factory(m('he-mcc-governance'), m('he-mcc-jobs'), claimsMod);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-queue'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (gov, jobs, claims) {
  'use strict';
  if (!gov || !jobs || !claims) throw new Error('he-mcc-queue: governance, jobs and the claim firewall must load first');

  const STATUSES = ['DRAFT', 'BLOCKED', 'IN_REVIEW', 'CHANGES_REQUESTED', 'APPROVED_FOR_MANUAL_USE', 'MARKED_DONE_BY_PERSON', 'REJECTED',
    'FINDING_OPEN', 'ACKNOWLEDGED', 'DISMISSED', 'FAILED', 'DEAD_LETTER'];
  const MAX_ATTEMPTS = 3;

  function createQueue(opts) {
    const o = opts || {};
    const reg = o.registry;
    if (!reg || typeof reg.gstate !== 'function' || !reg.trail) throw new Error('he-mcc-queue: a registry is required');
    const build = o.build || jobs.build;
    const getFacts = typeof o.facts === 'function' ? o.facts : () => (o.facts || {});
    const items = []; let seq = 0;
    const find = (id) => items.find(i => i.id === id) || null;
    const view = (i) => JSON.parse(JSON.stringify(i));
    const rec = (actor, action, target, outcome, code, detail, at) => reg.trail.record({ at, actor, action, target, outcome, code, detail });
    const deny = (actor, action, target, a, now) => { rec(actor, action, target, 'DENIED', a.code, a.reason, now); return { ok: false, code: a.code, reason: a.reason }; };
    function can(actor, action, target, now, ctx) {
      const a = gov.authorize(actor, action, reg.gstate(), ctx || null);
      return a.allowed ? null : deny(actor, action, target, a, now);
    }
    function key(jobType, input) { return jobType + ':' + gov.hash53(gov.stable(input == null ? null : input)); }
    function normalizeDraft(d) {
      // A draft's own status field says whether the builder blocked it.
      return d.kind === 'finding' ? 'FINDING_OPEN' : (d.status === 'BLOCKED' ? 'BLOCKED' : 'DRAFT');
    }
    function runBuilder(item, now) {
      const agent = reg.get(item.agentId);
      try {
        const out = build(item.jobType, item.input, getFacts());
        const rr = reg.recordRun(item.agentId, { ok: true }, now);
        if (!rr.ok) return { ok: false, code: rr.code, reason: rr.reason, stop: true };
        item.payload = out; item.status = normalizeDraft(out); item.lastError = null; item.updatedAt = now || null;
        return { ok: true };
      } catch (e) {
        const rr = reg.recordRun(item.agentId, { ok: false, error: String(e && e.message || e) }, now);
        item.attempts += 1; item.lastError = String(e && e.message || e).slice(0, 300); item.updatedAt = now || null;
        item.status = item.attempts >= MAX_ATTEMPTS ? 'DEAD_LETTER' : 'FAILED';
        return { ok: false, code: item.status, reason: item.lastError, run: rr.run || null, agentPaused: agent && reg.get(item.agentId).state === 'PAUSED' };
      }
    }

    const q = {
      STATUSES,
      // Ask an agent to produce a draft or finding. `actor` is whoever asks (a person or the agent itself).
      enqueue(actor, jobType, input, now) {
        const def = jobs.JOB_TYPES.find(j => j.id === jobType);
        if (!def) { rec(actor, 'enqueue', jobType, 'DENIED', 'UNKNOWN_JOB', 'no such job type', now); return { ok: false, code: 'UNKNOWN_JOB' }; }
        const action = def.produces === 'DRAFT' ? 'draft' : 'monitor';
        const bad = can(actor, action, jobType, now, { agentId: def.agentId }); if (bad) return bad;
        const agent = reg.get(def.agentId);
        if (!agent || agent.state !== 'ENABLED_DRAFT_ONLY') { const a = { code: 'NOT_ENABLED', reason: 'the ' + (agent ? agent.name : def.agentId) + ' agent is ' + (agent ? agent.state : 'unknown') }; return deny(actor, 'enqueue', jobType, a, now); }
        const k = key(jobType, input);
        const dup = items.find(i => i.idempotencyKey === k && !['FAILED', 'DEAD_LETTER', 'REJECTED', 'DISMISSED'].includes(i.status));
        if (dup) { rec(actor, 'enqueue', dup.id, 'INFO', 'DUPLICATE', 'same input: existing item returned', now); return { ok: true, duplicate: true, id: dup.id }; }
        const item = { id: 'q-' + (++seq), jobType, agentId: def.agentId, kind: def.produces, input: input == null ? {} : JSON.parse(JSON.stringify(input)), idempotencyKey: k,
          status: 'DRAFT', payload: null, attempts: 0, lastError: null, approval: null, createdAt: now || null, updatedAt: now || null, requestedBy: actor.id || actor.role };
        items.push(item);
        const r = runBuilder(item, now);
        rec(actor, 'enqueue', item.id, r.ok ? 'ALLOWED' : 'FAILED', r.ok ? item.status : r.code, r.ok ? jobType : r.reason, now);
        if (!r.ok && r.stop) { items.pop(); seq -= 1; return { ok: false, code: r.code, reason: r.reason }; }
        return r.ok ? { ok: true, id: item.id, status: item.status } : { ok: false, id: item.id, code: r.code, reason: r.reason };
      },
      retry(actor, id, now) {
        const bad = can(actor, 'retry_job', id, now); if (bad) return bad;
        const item = find(id); if (!item) return { ok: false, code: 'UNKNOWN_ITEM' };
        if (item.status !== 'FAILED') return deny(actor, 'retry_job', id, { code: 'NOT_FAILED', reason: 'only a failed item can be retried (it is ' + item.status + ')' }, now);
        const agent = reg.get(item.agentId);
        if (!agent || agent.state !== 'ENABLED_DRAFT_ONLY') return deny(actor, 'retry_job', id, { code: 'NOT_ENABLED', reason: 'the agent is ' + (agent ? agent.state : 'unknown') }, now);
        const r = runBuilder(item, now);
        rec(actor, 'retry_job', id, r.ok ? 'ALLOWED' : 'FAILED', r.ok ? item.status : r.code, r.ok ? 'retry worked' : r.reason, now);
        return r.ok ? { ok: true, status: item.status } : { ok: false, code: r.code, reason: r.reason };
      },
      submit(actor, id, now) {
        const bad = can(actor, 'draft', id, now, { agentId: null }); if (bad) return bad;
        const item = find(id); if (!item) return { ok: false, code: 'UNKNOWN_ITEM' };
        if (item.status === 'BLOCKED') return deny(actor, 'submit', id, { code: 'BLOCKED', reason: 'blocked: ' + gov.approvalBlockers(item.payload).join(', ') }, now);
        if (!['DRAFT', 'CHANGES_REQUESTED'].includes(item.status) || item.kind !== 'DRAFT') return deny(actor, 'submit', id, { code: 'BAD_STATE', reason: 'cannot submit from ' + item.status }, now);
        item.status = 'IN_REVIEW'; item.updatedAt = now || null; rec(actor, 'submit', id, 'ALLOWED', 'IN_REVIEW', null, now); return { ok: true, status: item.status };
      },
      // A person edits the text. The approval, if any, is void; the claim firewall runs again.
      edit(actor, id, changes, now) {
        const bad = can(actor, 'edit_content', id, now); if (bad) return bad;
        const item = find(id); if (!item || item.kind !== 'DRAFT') return { ok: false, code: 'UNKNOWN_ITEM' };
        if (['MARKED_DONE_BY_PERSON', 'REJECTED'].includes(item.status)) return deny(actor, 'edit_content', id, { code: 'BAD_STATE', reason: 'closed' }, now);
        const c = changes || {};
        for (const f of ['subject', 'body']) if (typeof c[f] === 'string') item.payload[f] = c[f];
        const scan = claims.scan(String(item.payload.subject || '') + '\n' + String(item.payload.body || ''));
        item.payload.claimsOk = scan.ok; item.payload.claimFindings = scan.findings;
        // Placeholders still in the text keep the draft blocked. Once a person has replaced them, the owner approves the exact final text
        // (the approval is bound to it); the facts the person typed are listed as "filled by a person" so the audit shows it.
        const still = /\[[A-Z][A-Z0-9 \-—,'.:]+ — [^\]]*\]|\[(NO APPROVED ANSWER|A PERSON MUST WRITE|NO SLOTS)[^\]]*\]/.test(String(item.payload.body || '') + String(item.payload.subject || ''));
        if (!still && (item.payload.unknownFacts || []).length) { item.payload.filledByPerson = (item.payload.filledByPerson || []).concat(item.payload.unknownFacts); item.payload.unknownFacts = []; }
        item.payload.status = scan.ok && !still && !(item.payload.unknownFacts || []).length ? 'DRAFT' : 'BLOCKED';
        item.approval = null; item.status = item.payload.status === 'BLOCKED' ? 'BLOCKED' : 'DRAFT'; item.updatedAt = now || null;
        rec(actor, 'edit_content', id, 'ALLOWED', item.status, 'approval voided', now); return { ok: true, status: item.status };
      },
      approve(actor, id, now) {
        const item = find(id); if (!item) return { ok: false, code: 'UNKNOWN_ITEM' };
        if (item.status !== 'IN_REVIEW') { const a = gov.authorize(actor, 'approve', reg.gstate(), null); if (!a.allowed) return deny(actor, 'approve', id, a, now); return deny(actor, 'approve', id, { code: 'NOT_IN_REVIEW', reason: 'it is ' + item.status }, now); }
        const r = gov.approve(item.payload, actor, reg.gstate(), now);
        if (!r.ok) return deny(actor, 'approve', id, { code: r.code, reason: r.reason }, now);
        item.approval = r.approval; item.status = 'APPROVED_FOR_MANUAL_USE'; item.updatedAt = now || null;
        rec(actor, 'approve', id, 'ALLOWED', 'APPROVED_FOR_MANUAL_USE', 'approved for a person to do by hand', now); return { ok: true, status: item.status };
      },
      requestChanges(actor, id, note, now) {
        const bad = can(actor, 'request_changes', id, now); if (bad) return bad;
        const item = find(id); if (!item || item.status !== 'IN_REVIEW') return deny(actor, 'request_changes', id, { code: 'NOT_IN_REVIEW', reason: 'not in review' }, now);
        item.status = 'CHANGES_REQUESTED'; item.approval = null; item.note = String(note || '').slice(0, 300); item.updatedAt = now || null; rec(actor, 'request_changes', id, 'ALLOWED', item.status, item.note, now); return { ok: true, status: item.status };
      },
      reject(actor, id, now) {
        const bad = can(actor, 'reject', id, now); if (bad) return bad;
        const item = find(id); if (!item) return { ok: false, code: 'UNKNOWN_ITEM' };
        if (['MARKED_DONE_BY_PERSON'].includes(item.status)) return deny(actor, 'reject', id, { code: 'BAD_STATE', reason: 'already done by a person' }, now);
        item.status = 'REJECTED'; item.approval = null; item.updatedAt = now || null; rec(actor, 'reject', id, 'ALLOWED', 'REJECTED', null, now); return { ok: true, status: item.status };
      },
      // The person says they did it by hand elsewhere. Only if the approval still covers the text AND consent / suppression allow it.
      markDone(actor, id, note, now) {
        const bad = can(actor, 'record_manual_use', id, now); if (bad) return bad;
        const item = find(id); if (!item || item.status !== 'APPROVED_FOR_MANUAL_USE') return deny(actor, 'record_manual_use', id, { code: 'NOT_APPROVED', reason: 'it is ' + (item ? item.status : 'unknown') }, now);
        const blockers = gov.useBlockers(item.payload, item.approval, reg.gstate());
        if (blockers.length) return deny(actor, 'record_manual_use', id, { code: 'NOT_READY', reason: 'not ready to use: ' + blockers.join(', ') }, now);
        item.status = 'MARKED_DONE_BY_PERSON'; item.doneNote = String(note || '').slice(0, 300); item.updatedAt = now || null;
        rec(actor, 'record_manual_use', id, 'ALLOWED', item.status, 'a person says it was done by hand; not verified; the dashboard did nothing', now); return { ok: true, status: item.status };
      },
      // Whether an approved item is, right now, ready for a person to use.
      readiness(id) { const item = find(id); return item ? gov.useBlockers(item.payload, item.approval, reg.gstate()) : ['UNKNOWN_ITEM']; },
      acknowledge(actor, id, now) {
        const bad = can(actor, 'request_changes', id, now); if (bad) return bad;
        const item = find(id); if (!item || item.status !== 'FINDING_OPEN') return deny(actor, 'acknowledge', id, { code: 'NOT_A_FINDING', reason: 'not an open finding' }, now);
        item.status = 'ACKNOWLEDGED'; item.updatedAt = now || null; rec(actor, 'acknowledge', id, 'ALLOWED', item.status, null, now); return { ok: true, status: item.status };
      },
      dismiss(actor, id, now) {
        const bad = can(actor, 'reject', id, now); if (bad) return bad;
        const item = find(id); if (!item || item.status !== 'FINDING_OPEN') return deny(actor, 'dismiss', id, { code: 'NOT_A_FINDING', reason: 'not an open finding' }, now);
        item.status = 'DISMISSED'; item.updatedAt = now || null; rec(actor, 'dismiss', id, 'ALLOWED', item.status, null, now); return { ok: true, status: item.status };
      },
      get: (id) => { const i = find(id); return i ? view(i) : null; },
      list(filter) { const f = filter || {}; return items.filter(i => (!f.status || i.status === f.status) && (!f.jobType || i.jobType === f.jobType) && (!f.agentId || i.agentId === f.agentId)).map(view); },
      counts() { const c = {}; for (const s of STATUSES) c[s] = 0; for (const i of items) c[i.status] += 1; return c; },
      waitingForOwner() { return items.filter(i => i.status === 'IN_REVIEW').map(view); },
      history: (id) => reg.trail.forTarget(id),
      guard: 'A draft queue. The furthest a draft goes is "approved for a person to do by hand". Nothing is sent, posted, scheduled, spent or ordered here.',
    };
    return q;
  }
  return { STATUSES, MAX_ATTEMPTS, createQueue };
}));
