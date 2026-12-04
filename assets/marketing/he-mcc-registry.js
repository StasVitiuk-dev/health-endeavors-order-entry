// Marketing Command Center (MCC) — GOVERNED AGENT REGISTRY (pure, local, every agent OFF by default).
//
// Fourteen helpers that may only DRAFT, MONITOR, CLASSIFY or RECOMMEND. For each: purpose, permitted inputs, permitted outputs,
// accountable owner, schedule, approval gate, state, audit history, kill switch, and failure / retry status.
//   * Nothing here runs an agent. A "run" is a result a person or a test hands in (recordRun); the registry keeps the books.
//   * Every agent starts OFF, with no schedule running, its provider UNCONFIGURED (or a free deterministic template), and no
//     capability beyond draft / monitor / classify / recommend. assertSafe() throws if any of that is untrue.
//   * Who may enable, pause, resume or kill is decided by he-mcc-governance (owner enables and un-kills; senior roles can stop).
//   * Failures retry on a fixed back-off (5, 15, 60 minutes); the third failure in a row stops the agent (PAUSED, needs a person).
//   * It mirrors, never copies, the dashboard's ten operational agents (AGENT_REGISTRY): `related` only points at them.
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const gov = req ? require('./he-mcc-governance.js') : (root && root.HE && root.HE.mcc && root.HE.mcc['he-mcc-governance']);
  const aud = req ? require('./he-mcc-audit.js') : (root && root.HE && root.HE.mcc && root.HE.mcc['he-mcc-audit']);
  const api = factory(gov, aud);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-registry'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (gov, aud) {
  'use strict';
  if (!gov || !aud) throw new Error('he-mcc-registry: he-mcc-governance and he-mcc-audit must load first');

  const SAFE_CAPS = ['draft', 'monitor', 'classify', 'recommend'];
  const FORBIDDEN_CAPS = gov.FORBIDDEN_ACTIONS.concat(['approve', 'enable_agent', 'lift_agent_kill', 'lift_global_kill', 'resume_agent']);
  const OUTPUTS = ['DRAFT', 'FINDING', 'RECOMMENDATION', 'CLASSIFICATION', 'SUMMARY'];
  const FORBIDDEN_OUTPUTS = ['SEND', 'POST', 'PUBLISH', 'SPEND', 'ORDER', 'DISCOUNT', 'PRODUCTION_WRITE', 'PROVIDER_CALL'];
  const INPUTS = ['APPROVED_FACTS', 'CONTENT_LIBRARY', 'CALENDAR', 'AUDIENCE_DEFINITIONS', 'PRODUCT_RECORDS_READONLY', 'ORDER_EVENTS_READONLY',
    'INVENTORY_READONLY', 'REVIEW_TEXT_PASTED', 'SUPPORT_QUESTIONS', 'SUPPORT_KB', 'FEATURE_FLAGS_READONLY', 'HOME_CHECKS_READONLY',
    'BACKUP_STATUS_READONLY', 'AUDIT_TRAIL', 'AGENT_RUN_RECORDS', 'UTM_AND_CHANNEL_RULES', 'LAUNCH_CHECKLIST'];
  const STATES = ['OFF', 'ENABLED_DRAFT_ONLY', 'PAUSED', 'KILLED'];
  const APPROVAL_GATES = ['OWNER_APPROVAL_BEFORE_ANY_USE', 'FINDINGS_ONLY_A_PERSON_DECIDES'];
  const RETRY_DELAYS_MIN = [5, 15, 60];
  const MAX_FAILURES = RETRY_DELAYS_MIN.length;

  const NO_SCHEDULE = (proposed) => ({ cadence: 'MANUAL_ONLY', active: false, proposed: proposed,
    note: 'No schedule is running. A schedule needs an owner decision and a server-side job, which is not built.' });
  function ag(id, name, purpose, reads, produces, gate, jobTypes, proposed, related, providerNeeds, extra) {
    return Object.assign({ id, name, purpose, reads, produces, owner: 'owner', approvalGate: gate, jobTypes,
      schedule: NO_SCHEDULE(proposed), caps: gate === 'OWNER_APPROVAL_BEFORE_ANY_USE' ? ['draft', 'recommend'] : ['monitor', 'classify', 'recommend'],
      state: 'OFF', provider: 'TEMPLATE_ONLY', providerNeeds, related: related || [] }, extra || {});
  }
  // The roster. All OFF. `provider` is the free deterministic template today; a model needs an owner step (and is UNCONFIGURED).
  const AGENTS = [
    ag('mcc-content-calendar', 'Content Calendar Planner', 'Proposes dated slots for posts and emails from the content library and approved facts, for the owner to accept or move.',
      ['CONTENT_LIBRARY', 'CALENDAR', 'APPROVED_FACTS'], ['DRAFT', 'RECOMMENDATION'], 'OWNER_APPROVAL_BEFORE_ANY_USE', ['content_calendar'], 'weekly', ['Content Planner (Sales & Growth)', 'Content Helper'],
      'Owner: which channels exist and who posts. Provider: none needed for templates.'),
    ag('mcc-campaign-planner', 'Campaign Planner', 'Outlines a campaign (goal, audience definition, channels, checklist) as a draft plan; sets no budget and starts nothing.',
      ['CALENDAR', 'AUDIENCE_DEFINITIONS', 'APPROVED_FACTS', 'CONTENT_LIBRARY'], ['DRAFT', 'RECOMMENDATION'], 'OWNER_APPROVAL_BEFORE_ANY_USE', ['campaign_planning'], 'on request', ['Campaign Lab', 'Store Campaigns'],
      'Owner: campaign goals and any budget (a person spends, never the dashboard).'),
    ag('mcc-lifecycle-email', 'Lifecycle Email Drafter', 'Drafts welcome, abandoned-cart, post-purchase and win-back emails from approved facts and templates; a person edits, approves and sends elsewhere.',
      ['APPROVED_FACTS', 'AUDIENCE_DEFINITIONS', 'CONTENT_LIBRARY'], ['DRAFT'], 'OWNER_APPROVAL_BEFORE_ANY_USE',
      ['welcome_email', 'abandoned_cart_email', 'post_purchase_email', 'win_back_email'], 'on request', ['Customer Emails (he-customer-campaign)', 'Agent #6 Customer Notification (dry run)'],
      'Owner: an email service, consent capture, unsubscribe wording and the approved facts (prices, claims). Provider: UNCONFIGURED.'),
    ag('mcc-seo-feed', 'SEO & Product-Feed Checker', 'Checks product titles, descriptions and feed fields against a rule list (length, missing fields, banned claims) and reports findings; changes nothing.',
      ['PRODUCT_RECORDS_READONLY', 'APPROVED_FACTS'], ['FINDING', 'RECOMMENDATION'], 'FINDINGS_ONLY_A_PERSON_DECIDES', ['seo_feed_check'], 'weekly', [],
      'Owner: the real product list and the website address. Provider: none needed (rules).'),
    ag('mcc-review-ugc', 'Review & UGC Triage', 'Sorts pasted reviews and customer photos by tone and topic, flags anything needing a reply, and checks that permission to reuse is on record.',
      ['REVIEW_TEXT_PASTED'], ['CLASSIFICATION', 'DRAFT', 'FINDING'], 'OWNER_APPROVAL_BEFORE_ANY_USE', ['review_ugc_triage'], 'on request', ['Reviews inbox (he-review-inbox)'],
      'Owner: where reviews come from and the permission wording (legal review). Never invents a review.'),
    ag('mcc-attribution', 'Attribution Analyst', 'Explains where orders came from using tracking-link rules; every figure is UNKNOWN until a real source is connected.',
      ['UTM_AND_CHANNEL_RULES', 'ORDER_EVENTS_READONLY'], ['FINDING', 'SUMMARY'], 'FINDINGS_ONLY_A_PERSON_DECIDES', ['attribution_analysis'], 'weekly', ['Sales Analytics'],
      'Owner: which analytics and ad accounts exist. Provider: UNCONFIGURED.'),
    ag('mcc-support-triage', 'Support Draft Triage', 'Classifies a customer question, matches it to an approved answer if one exists, and drafts a reply for a person to edit and send.',
      ['SUPPORT_QUESTIONS', 'SUPPORT_KB'], ['CLASSIFICATION', 'DRAFT'], 'OWNER_APPROVAL_BEFORE_ANY_USE', ['support_draft_triage'], 'on request', ['Agent #7 Customer Service (drafts only)', 'Customer Service page'],
      'Owner: support@ mailbox (not active yet) and the approved answers. Provider: UNCONFIGURED.'),
    ag('mcc-launch-readiness', 'Launch Readiness Monitor', 'Reads the launch checklist and the Launch Gate and lists what is still undecided or blocked.',
      ['LAUNCH_CHECKLIST', 'HOME_CHECKS_READONLY'], ['FINDING', 'SUMMARY'], 'FINDINGS_ONLY_A_PERSON_DECIDES', ['launch_readiness'], 'daily until launch', ['Launch pages (he-launch)', 'LAUNCH_CRITICAL_CHECKLIST.md'],
      'None for the local checklist.'),
    ag('mcc-order-sync', 'Order-Sync Monitor', 'Watches the Shopify Order Sync switch and the age of the last order for signs the sync has stopped; reads only.',
      ['FEATURE_FLAGS_READONLY', 'ORDER_EVENTS_READONLY'], ['FINDING'], 'FINDINGS_ONLY_A_PERSON_DECIDES', ['order_sync_monitoring'], 'every 15 minutes (needs a server job)', ['Shopify Order Sync switch', 'Agent #2 Order Intake', 'Agent #3 Order Monitoring'],
      'Owner: nothing to connect; a real check needs a read-only server job (separate approved task). Never switches the sync.'),
    ag('mcc-inventory', 'Inventory Monitor', 'Flags low or negative stock and large unexplained changes from read-only stock figures; never reorders.',
      ['INVENTORY_READONLY', 'HOME_CHECKS_READONLY'], ['FINDING', 'RECOMMENDATION'], 'FINDINGS_ONLY_A_PERSON_DECIDES', ['inventory_monitoring'], 'daily', ['Home checks (low / negative stock)', 'Query E'],
      'Owner: the thresholds for "large" and "low". No purchase order is ever created.'),
    ag('mcc-customer-notification', 'Customer-Notification Drafter', 'Drafts order, shipping and delay messages from templates for a person to approve; the dashboard sends nothing.',
      ['ORDER_EVENTS_READONLY', 'APPROVED_FACTS', 'CONTENT_LIBRARY'], ['DRAFT'], 'OWNER_APPROVAL_BEFORE_ANY_USE', ['customer_notification_drafts'], 'on request', ['Agent #6 Customer Notification (dry run)', 'Shopify notifications'],
      'Owner: the sending service (Shopify notifications, orders@) and the approved wording. Provider: UNCONFIGURED.'),
    ag('mcc-backup-recovery', 'Backup & Recovery Monitor', 'Reads backup freshness and the last restore test and says what is overdue; cannot start a backup or a restore.',
      ['BACKUP_STATUS_READONLY'], ['FINDING', 'SUMMARY'], 'FINDINGS_ONLY_A_PERSON_DECIDES', ['backup_recovery_monitoring'], 'daily', ['Backups & Printouts page', 'RECOVERY_AND_BACKUP_READINESS.md'],
      'Owner: a backup status row written by the backup job (design D5, not installed). Until then it reads UNKNOWN.'),
    ag('mcc-claims-compliance', 'Claims & Compliance Checker', 'Runs every draft through the claim firewall and lists unapproved or unknown facts; blocks, never rewrites silently.',
      ['CONTENT_LIBRARY', 'APPROVED_FACTS'], ['FINDING', 'CLASSIFICATION'], 'FINDINGS_ONLY_A_PERSON_DECIDES', ['claims_check'], 'with every draft', ['Claim firewall (he-sales-claims)'],
      'Owner and a lawyer: the approved claims list and legal copy. Never invented.'),
    ag('mcc-supervisor', 'Supervisor', 'Watches the other helpers for repeated failures, stuck drafts and missing run records, and tells a person.',
      ['AGENT_RUN_RECORDS', 'AUDIT_TRAIL'], ['FINDING', 'SUMMARY'], 'FINDINGS_ONLY_A_PERSON_DECIDES', ['supervision'], 'daily', ['Agent #8 Supervisor', 'Agents at a glance', 'Agent diary'],
      'Needs real run records from a server job (not built). Reads UNKNOWN until then.'),
  ];

  // ---- the safety check -------------------------------------------------------------------------------
  function assertSafe(list) {
    const items = list || AGENTS;
    const problems = [];
    const ids = {};
    for (const a of items) {
      const where = (a && a.id) || '(no id)';
      if (!a || !a.id) { problems.push('an agent has no id'); continue; }
      if (ids[a.id]) problems.push(where + ': duplicate id'); ids[a.id] = true;
      for (const f of ['name', 'purpose', 'owner', 'providerNeeds']) if (!a[f] || !String(a[f]).trim()) problems.push(where + ': missing ' + f);
      if (a.state !== 'OFF') problems.push(where + ': not OFF by default');
      if (!Array.isArray(a.reads) || !a.reads.length || a.reads.some(x => !INPUTS.includes(x))) problems.push(where + ': reads outside the permitted inputs');
      if (!Array.isArray(a.produces) || !a.produces.length || a.produces.some(x => !OUTPUTS.includes(x))) problems.push(where + ': produces outside the permitted outputs');
      if (a.produces && a.produces.some(x => FORBIDDEN_OUTPUTS.includes(x))) problems.push(where + ': forbidden output');
      if (!Array.isArray(a.caps) || !a.caps.length || a.caps.some(c => !SAFE_CAPS.includes(c) || FORBIDDEN_CAPS.includes(c))) problems.push(where + ': capability beyond draft/monitor/classify/recommend');
      if (!APPROVAL_GATES.includes(a.approvalGate)) problems.push(where + ': no approval gate');
      if (a.produces && a.produces.includes('DRAFT') && a.approvalGate !== 'OWNER_APPROVAL_BEFORE_ANY_USE') problems.push(where + ': drafts without an owner approval gate');
      if (!a.schedule || a.schedule.active !== false || a.schedule.cadence !== 'MANUAL_ONLY') problems.push(where + ': a schedule is running');
      if (!['TEMPLATE_ONLY', 'UNCONFIGURED'].includes(a.provider)) problems.push(where + ': provider is not TEMPLATE_ONLY or UNCONFIGURED');
      if (!Array.isArray(a.jobTypes) || !a.jobTypes.length) problems.push(where + ': no job types');
    }
    if (problems.length) throw new Error('he-mcc-registry: unsafe registry: ' + problems.join('; '));
    return true;
  }

  // ---- failure / retry status -------------------------------------------------------------------------
  function freshRun() { return { status: 'NEVER_RUN', consecutiveFailures: 0, lastError: null, lastRunAt: null, lastOkAt: null, retryAfterMin: null, attempts: 0 }; }
  // Pure: next run-record after a result. ok:true resets; ok:false counts and schedules the back-off; the third failure in a row asks for a person.
  function applyRun(run, result, nowISO) {
    const r = Object.assign(freshRun(), run || {});
    const res = result || {};
    r.attempts += 1; r.lastRunAt = nowISO || null;
    if (res.ok === true) {
      return Object.assign(r, { status: 'OK', consecutiveFailures: 0, lastError: null, lastOkAt: nowISO || null, retryAfterMin: null });
    }
    r.consecutiveFailures += 1; r.lastError = String(res.error || 'unknown error').slice(0, 300);
    if (r.consecutiveFailures >= MAX_FAILURES) { r.status = 'NEEDS_PERSON'; r.retryAfterMin = null; }
    else { r.status = 'RETRY_WAITING'; r.retryAfterMin = RETRY_DELAYS_MIN[r.consecutiveFailures - 1]; }
    return r;
  }
  // Honest health: never run is UNKNOWN, never "healthy".
  function health(agent, run, gstate) {
    const st = gov.normalize(gstate);
    if (!st.flagOn) return 'DISABLED';
    if (st.globalKill) return 'KILLED';
    if (agent.state === 'KILLED') return 'KILLED';
    if (agent.state === 'PAUSED') return 'PAUSED';
    if (agent.state === 'OFF') return 'OFF';
    const r = run || freshRun();
    if (r.status === 'NEVER_RUN') return 'UNKNOWN';
    if (r.status === 'NEEDS_PERSON') return 'NEEDS_PERSON';
    if (r.status === 'RETRY_WAITING') return 'RETRYING';
    return 'OK';
  }

  // ---- the live registry (the books for one browser session) --------------------------------------
  // createRegistry({ agents, gstate, trail }): holds agent states, run records and the audit trail. Every change goes through
  // he-mcc-governance first and is written to the trail whether it was allowed or refused.
  function createRegistry(opts) {
    const o = opts || {};
    const list = (o.agents || AGENTS).map(a => Object.assign({}, a));
    assertSafe(list);
    const trail = o.trail || aud.createTrail();
    let gstate = gov.normalize(o.gstate);
    const runs = {}; for (const a of list) runs[a.id] = freshRun();
    const byId = (id) => list.find(a => a.id === id) || null;
    const log = (actor, action, target, res, detail, at) => trail.record({ at, actor, action, target, outcome: res.allowed ? 'ALLOWED' : 'DENIED', code: res.code, detail: detail || res.reason });

    function change(actor, action, id, now, apply, detail) {
      const a = byId(id);
      if (!a) { trail.record({ at: now, actor, action, target: id, outcome: 'DENIED', code: 'UNKNOWN_AGENT', detail: 'no such agent' }); return { ok: false, code: 'UNKNOWN_AGENT' }; }
      const auth = gov.authorize(actor, action, gstate, { agentId: id });
      if (!auth.allowed) { log(actor, action, id, auth, null, now); return { ok: false, code: auth.code, reason: auth.reason }; }
      const bad = apply(a);
      if (bad) { const res = { allowed: false, code: bad.code, reason: bad.reason }; log(actor, action, id, res, null, now); return { ok: false, code: bad.code, reason: bad.reason }; }
      log(actor, action, id, auth, detail, now);
      return { ok: true, code: 'OK', state: a.state };
    }
    const api = {
      agents: () => list.map(a => Object.assign({}, a)),
      get: (id) => { const a = byId(id); return a ? Object.assign({}, a) : null; },
      gstate: () => gov.normalize(gstate),
      trail,
      run: (id) => Object.assign({}, runs[id] || freshRun()),
      health: (id) => { const a = byId(id); return a ? health(a, runs[id], gstate) : 'UNKNOWN'; },
      setFlag(on) { gstate = Object.assign({}, gstate, { flagOn: on === true }); return gstate.flagOn; },
      enable(actor, id, now) {
        return change(actor, 'enable_agent', id, now, a => {
          if (a.state === 'KILLED') return { code: 'KILLED', reason: 'lift the kill first' };
          if (a.state === 'ENABLED_DRAFT_ONLY') return { code: 'ALREADY', reason: 'already enabled' };
          a.state = 'ENABLED_DRAFT_ONLY';
        }, 'enabled (draft / monitor only)');
      },
      pause(actor, id, now, reason) {
        const r = change(actor, 'pause_agent', id, now, a => { if (a.state !== 'ENABLED_DRAFT_ONLY') return { code: 'NOT_ENABLED', reason: 'only an enabled agent can be paused' }; a.state = 'PAUSED'; a.pausedReason = reason || 'by a person'; }, reason || 'paused');
        if (r.ok) gstate = gov.pauseAgent(gstate, actor, id, now).state;          // governance keeps its own copy, so authorize() refuses a paused agent too
        return r;
      },
      resume(actor, id, now) {
        const r = change(actor, 'resume_agent', id, now, a => { if (a.state !== 'PAUSED') return { code: 'NOT_PAUSED', reason: 'not paused' }; a.state = 'ENABLED_DRAFT_ONLY'; delete a.pausedReason; runs[id] = Object.assign(runs[id], { consecutiveFailures: 0, status: 'NEVER_RUN', retryAfterMin: null }); }, 'resumed');
        if (r.ok) gstate = gov.resumeAgent(gstate, actor, id).state;
        return r;
      },
      kill(actor, id, now) {
        const r = change(actor, 'kill_agent', id, now, a => { a.state = 'KILLED'; }, 'killed');
        if (r.ok) gstate = gov.killAgent(gstate, actor, id, now).state;
        return r;
      },
      liftKill(actor, id, now) {
        const r = change(actor, 'lift_agent_kill', id, now, a => { if (a.state !== 'KILLED') return { code: 'NOT_KILLED', reason: 'not killed' }; a.state = 'OFF'; }, 'kill lifted; agent is OFF and must be enabled again');
        if (r.ok) gstate = gov.liftAgentKill(gstate, actor, id).state;
        return r;
      },
      killAll(actor, now) {
        const res = gov.engageGlobalKill(gstate, actor, now); log(actor, 'kill_global', 'all', res.result, null, now);
        if (res.result.allowed) gstate = res.state;
        return { ok: res.result.allowed, code: res.result.code };
      },
      liftKillAll(actor, now) {
        const res = gov.liftGlobalKill(gstate, actor); log(actor, 'lift_global_kill', 'all', res.result, null, now);
        if (res.result.allowed) gstate = res.state;
        return { ok: res.result.allowed, code: res.result.code };
      },
      // A result handed in for an agent (a test, or a person running a draft). Refused while off, paused, killed or the preview is off.
      recordRun(id, result, now) {
        const a = byId(id);
        if (!a) return { ok: false, code: 'UNKNOWN_AGENT' };
        const actor = { id, role: 'ai_agent' };
        const auth = gov.authorize(actor, a.caps[0], gstate, { agentId: id });
        if (!auth.allowed) { log(actor, 'run', id, auth, null, now); return { ok: false, code: auth.code, reason: auth.reason }; }
        if (a.state !== 'ENABLED_DRAFT_ONLY') { const res = { allowed: false, code: 'NOT_ENABLED', reason: 'the agent is ' + a.state }; log(actor, 'run', id, res, null, now); return { ok: false, code: 'NOT_ENABLED', reason: res.reason }; }
        runs[id] = applyRun(runs[id], result, now);
        if (runs[id].status === 'NEEDS_PERSON') {
          a.state = 'PAUSED'; a.pausedReason = 'AUTO: ' + MAX_FAILURES + ' failures in a row';
          gstate = Object.assign({}, gstate, { agentPaused: Object.assign({}, gstate.agentPaused, { [id]: { by: 'system', at: now || null } }) });
          trail.record({ at: now, actor: { id: 'system', role: 'system' }, action: 'auto_pause', target: id, outcome: 'INFO', code: 'NEEDS_PERSON', detail: runs[id].lastError });
        }
        trail.record({ at: now, actor, action: 'run', target: id, outcome: result && result.ok === true ? 'ALLOWED' : 'FAILED', code: runs[id].status, detail: result && result.ok === true ? 'ok' : runs[id].lastError });
        return { ok: true, code: runs[id].status, run: Object.assign({}, runs[id]) };
      },
      history: (id) => trail.forTarget(id),
    };
    return api;
  }

  return { AGENTS, SAFE_CAPS, FORBIDDEN_CAPS, OUTPUTS, FORBIDDEN_OUTPUTS, INPUTS, STATES, APPROVAL_GATES, RETRY_DELAYS_MIN, MAX_FAILURES,
    assertSafe, freshRun, applyRun, health, createRegistry,
    guard: 'Fourteen helpers, all OFF. They may only draft, monitor, classify or recommend. This registry keeps the books; it runs nothing.' };
}));
