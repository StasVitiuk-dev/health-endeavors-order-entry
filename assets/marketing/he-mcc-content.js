// Marketing Command Center (MCC) — CONTENT LIBRARY and CAMPAIGN CALENDAR (pure, local, in-memory, no scheduling).
//
// The library is an index of drafts and ideas with a status, a source and a claim-check result. The calendar is a list of dated slots for a
// person to act on by hand. NOTHING is scheduled: there is no timer, no queue to a service and no "publish at" action. A slot only says what
// a person plans to do on a date, and what still blocks it.
//   * Items reuse the claim firewall; an item with a blocked claim or an unfilled [PLACEHOLDER] is BLOCKED.
//   * Approval is the owner's, bound to the exact text (he-mcc-governance); any edit voids it.
//   * A slot is "ready" only when its item is approved for manual use, nothing in it is blocked, consent is verified where the item needs it,
//     and the date has not passed. A frequency limit per channel per day is a PROPOSED default that raises a conflict, never blocks silently.
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const claims = req ? require('../sales/he-sales-claims.js') : (root && root.HE && root.HE.sales && root.HE.sales['he-sales-claims']);
  const api = factory(m('he-mcc-governance'), m('he-mcc-attribution'), claims);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-content'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (gov, attr, claims) {
  'use strict';
  if (!gov || !attr || !claims) throw new Error('he-mcc-content: governance, attribution and the claim firewall must load first');
  const TYPES = ['post', 'email', 'ad', 'page', 'script', 'image', 'faq', 'other'];
  const CHANNELS = attr.CHANNELS.concat(['internal']);
  const STATUSES = ['IDEA', 'DRAFT', 'BLOCKED', 'IN_REVIEW', 'APPROVED_FOR_MANUAL_USE', 'ARCHIVED'];
  const SLOT_STATUSES = ['PLANNED', 'DONE_BY_PERSON', 'CANCELLED'];
  const PLACEHOLDER = /\[[A-Z][A-Z0-9 \-—,'.:]+ — [^\]]*\]|\[(NO APPROVED ANSWER|A PERSON MUST WRITE|NO SLOTS)[^\]]*\]/;
  const DEFAULT_MAX_PER_CHANNEL_PER_DAY = 1;   // PROPOSED; the owner may change it

  function validDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = new Date(s + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === s;
  }

  function createWorkspace(opts) {
    const o = opts || {};
    const gstate = () => gov.normalize(o.gstate && (typeof o.gstate === 'function' ? o.gstate() : o.gstate));
    const trail = o.trail || null;
    const items = [], slots = []; let iseq = 0, sseq = 0;
    const findI = (id) => items.find(i => i.id === id) || null, findS = (id) => slots.find(s => s.id === id) || null;
    const copy = (x) => JSON.parse(JSON.stringify(x));
    const log = (actor, action, target, a, now, detail) => { if (trail) trail.record({ at: now, actor, action, target, outcome: a.allowed ? 'ALLOWED' : 'DENIED', code: a.code, detail: detail || a.reason }); };
    const gate = (actor, action, target, now) => { const a = gov.authorize(actor, action, gstate(), null); log(actor, action, target, a, now); return a; };
    function status(it) {
      if (it.status === 'ARCHIVED') return 'ARCHIVED';
      const text = String(it.subject || '') + '\n' + String(it.body || '');
      if (!it.claimsOk || PLACEHOLDER.test(text) || (it.unknownFacts || []).length) return 'BLOCKED';
      return it.status === 'IN_REVIEW' || it.status === 'APPROVED_FOR_MANUAL_USE' ? it.status : (it.status === 'IDEA' ? 'IDEA' : 'DRAFT');
    }
    const ws = {
      // ---- library ----
      addItem(actor, x, now) {
        const a = gate(actor, 'draft', 'library', now); if (!a.allowed) return { ok: false, code: a.code };
        const d = x || {};
        if (!TYPES.includes(d.type)) return { ok: false, code: 'BAD_TYPE' }; if (!CHANNELS.includes(d.channel)) return { ok: false, code: 'BAD_CHANNEL' };
        if (!d.title || !String(d.title).trim()) return { ok: false, code: 'NO_TITLE' };
        const text = String(d.subject || '') + '\n' + String(d.body || ''); const c = claims.scan(text);
        const it = { id: 'item-' + (++iseq), title: String(d.title), type: d.type, channel: d.channel, subject: d.subject || '', body: String(d.body || ''), tags: (d.tags || []).map(String),
          source: d.source || 'MANUAL', jobId: d.jobId || null, facts: d.facts || [], unknownFacts: d.unknownFacts || [], claimsOk: c.ok, claimFindings: c.findings,
          consentRequired: d.consentRequired === true, consent: d.consent || 'UNKNOWN', suppressed: false, audienceId: d.audienceId || null, attachments: [], scheduleHint: null,
          kind: d.type === 'email' ? 'email' : d.type, status: d.type === 'idea' || d.status === 'IDEA' ? 'IDEA' : 'DRAFT', approval: null, createdAt: now || null, updatedAt: now || null };
        it.status = status(it); items.push(it); return { ok: true, id: it.id, status: it.status };
      },
      // A draft taken from the queue becomes a library entry (a copy; the queue keeps the original).
      importQueueItem(actor, qi, now) {
        const p = qi && qi.payload; if (!p || qi.kind !== 'DRAFT') return { ok: false, code: 'NOT_A_DRAFT' };
        return this.addItem(actor, { title: p.subject || qi.jobType, type: p.channel === 'email' ? 'email' : 'other', channel: p.channel === 'internal' ? 'internal' : (p.channel || 'internal'), subject: p.subject, body: p.body,
          source: 'JOB', jobId: qi.id, facts: p.facts, unknownFacts: p.unknownFacts, consentRequired: p.consentRequired, consent: p.consent, audienceId: p.audienceId }, now);
      },
      editItem(actor, id, ch, now) {
        const a = gate(actor, 'edit_content', id, now); if (!a.allowed) return { ok: false, code: a.code };
        const it = findI(id); if (!it) return { ok: false, code: 'UNKNOWN_ITEM' }; const c = ch || {};
        for (const f of ['title', 'subject', 'body']) if (typeof c[f] === 'string') it[f] = c[f];
        if (Array.isArray(c.tags)) it.tags = c.tags.map(String);
        const sc = claims.scan(String(it.subject) + '\n' + String(it.body)); it.claimsOk = sc.ok; it.claimFindings = sc.findings;
        if (!PLACEHOLDER.test(String(it.subject) + String(it.body))) it.unknownFacts = [];
        it.approval = null; it.status = status(Object.assign({}, it, { status: 'DRAFT' })); it.updatedAt = now || null; return { ok: true, status: it.status };
      },
      submitItem(actor, id, now) {
        const a = gate(actor, 'draft', id, now); if (!a.allowed) return { ok: false, code: a.code };
        const it = findI(id); if (!it || it.status !== 'DRAFT') return { ok: false, code: 'BAD_STATE' };
        it.status = 'IN_REVIEW'; return { ok: true, status: it.status };
      },
      approveItem(actor, id, now) {
        const it = findI(id); if (!it) return { ok: false, code: 'UNKNOWN_ITEM' };
        if (it.status !== 'IN_REVIEW') { const a = gate(actor, 'approve', id, now); return { ok: false, code: a.allowed ? 'NOT_IN_REVIEW' : a.code }; }
        const r = gov.approve(it, actor, gstate(), now); log(actor, 'approve', id, { allowed: r.ok, code: r.code, reason: r.reason }, now);
        if (!r.ok) return { ok: false, code: r.code, blockers: r.blockers }; it.approval = r.approval; it.status = 'APPROVED_FOR_MANUAL_USE'; return { ok: true };
      },
      archiveItem(actor, id, now) { const a = gate(actor, 'reject', id, now); if (!a.allowed) return { ok: false, code: a.code }; const it = findI(id); if (!it) return { ok: false, code: 'UNKNOWN_ITEM' }; it.status = 'ARCHIVED'; it.approval = null; return { ok: true }; },
      approvalValid(id) { const it = findI(id); return it ? gov.approvalStatus(it.approval, it, gstate()) : { valid: false, code: 'UNKNOWN_ITEM' }; },
      items(f) { const x = f || {}; return items.filter(i => (!x.type || i.type === x.type) && (!x.channel || i.channel === x.channel) && (!x.status || i.status === x.status) && (!x.tag || i.tags.includes(x.tag))
        && (!x.q || (i.title + ' ' + i.body).toLowerCase().includes(String(x.q).toLowerCase()))).map(copy); },
      item: (id) => { const i = findI(id); return i ? copy(i) : null; },
      itemCounts() { const c = {}; for (const s of STATUSES) c[s] = 0; for (const i of items) c[i.status] += 1; return c; },

      // ---- calendar ----
      addSlot(actor, x, now) {
        const a = gate(actor, 'draft', 'calendar', now); if (!a.allowed) return { ok: false, code: a.code };
        const d = x || {};
        if (!validDate(d.date)) return { ok: false, code: 'BAD_DATE' }; if (!CHANNELS.includes(d.channel)) return { ok: false, code: 'BAD_CHANNEL' };
        if (d.itemId && !findI(d.itemId)) return { ok: false, code: 'UNKNOWN_ITEM' };
        const s = { id: 'slot-' + (++sseq), date: d.date, channel: d.channel, topic: String(d.topic || ''), itemId: d.itemId || null, owner: d.owner || 'owner', status: 'PLANNED', doneNote: null };
        slots.push(s); return { ok: true, id: s.id };
      },
      moveSlot(actor, id, date, now) {
        const a = gate(actor, 'edit_content', id, now); if (!a.allowed) return { ok: false, code: a.code };
        const s = findS(id); if (!s || s.status !== 'PLANNED') return { ok: false, code: 'BAD_STATE' }; if (!validDate(date)) return { ok: false, code: 'BAD_DATE' }; s.date = date; return { ok: true };
      },
      cancelSlot(actor, id, now) { const a = gate(actor, 'edit_content', id, now); if (!a.allowed) return { ok: false, code: a.code }; const s = findS(id); if (!s || s.status !== 'PLANNED') return { ok: false, code: 'BAD_STATE' }; s.status = 'CANCELLED'; return { ok: true }; },
      markSlotDone(actor, id, note, now) {
        const a = gate(actor, 'record_manual_use', id, now); if (!a.allowed) return { ok: false, code: a.code };
        const s = findS(id); if (!s || s.status !== 'PLANNED') return { ok: false, code: 'BAD_STATE' };
        const b = ws.blockers(id, now); if (b.length) return { ok: false, code: 'NOT_READY', blockers: b };
        s.status = 'DONE_BY_PERSON'; s.doneNote = String(note || '').slice(0, 300); return { ok: true };
      },
      // Everything standing between this slot and a person doing it by hand.
      blockers(id, nowISO) {
        const s = findS(id); if (!s) return ['UNKNOWN_SLOT']; const out = [];
        const it = s.itemId ? findI(s.itemId) : null;
        if (!it) out.push('NO_ITEM');
        else {
          if (it.status === 'BLOCKED') out.push('ITEM_BLOCKED');
          else if (it.status !== 'APPROVED_FOR_MANUAL_USE') out.push('ITEM_NOT_APPROVED');
          else for (const b of gov.useBlockers(it, it.approval, gstate())) out.push(b);
        }
        if (nowISO && validDate(s.date) && s.date < String(nowISO).slice(0, 10)) out.push('DATE_PASSED');
        return out;
      },
      conflicts(maxPerChannelPerDay) {
        const cap = typeof maxPerChannelPerDay === 'number' ? maxPerChannelPerDay : DEFAULT_MAX_PER_CHANNEL_PER_DAY; const by = {};
        for (const s of slots) if (s.status === 'PLANNED' && s.channel !== 'internal') { const k = s.date + '|' + s.channel; (by[k] = by[k] || []).push(s.id); }
        return Object.keys(by).filter(k => by[k].length > cap).map(k => ({ date: k.split('|')[0], channel: k.split('|')[1], slots: by[k], limit: cap, note: 'More than the proposed limit for one channel on one day. A person decides; nothing is blocked or moved.' }));
      },
      month(ym) {
        if (!/^\d{4}-\d{2}$/.test(String(ym))) return null;
        const days = {}; for (const s of slots) if (s.date.startsWith(ym + '-') && s.status !== 'CANCELLED') (days[s.date] = days[s.date] || []).push(copy(s));
        return Object.keys(days).sort().map(d => ({ date: d, slots: days[d] }));
      },
      slots(f) { const x = f || {}; return slots.filter(s => (!x.status || s.status === x.status) && (!x.channel || s.channel === x.channel)).map(copy); },
      slot: (id) => { const s = findS(id); return s ? copy(s) : null; },
    };
    return ws;
  }
  return { TYPES, CHANNELS, STATUSES, SLOT_STATUSES, DEFAULT_MAX_PER_CHANNEL_PER_DAY, validDate, createWorkspace,
    guard: 'A library and a calendar for people. Nothing is scheduled, published or sent: a slot is a note of what a person plans to do by hand.' };
}));
