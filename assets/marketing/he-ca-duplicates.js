// CUSTOMER ACCOUNTS (CA) — DUPLICATE PROFILES and MERGE ESCALATION (pure, local). Detects; never merges.
//
//   * Finds likely duplicates by the same email (ignoring case), a plus-variant of an email, the same phone number, or the same first name, last name and postcode.
//     Each group carries its reasons and a confidence. An AI agent may only flag candidates (it sees the same fields a support person's masked list would need).
//   * There is NO merge function. The merge is done by a person in Shopify. The dashboard records an ESCALATION with the steps to follow, and the person
//     records the outcome: OPEN → ACKNOWLEDGED → RESOLVED_BY_PERSON (a note is required) or DISMISSED_NOT_DUPLICATE. "Resolved" is the person's word, not verified.
//   * The steps keep the stricter consent, check open orders and returns first, and never message the customer from here.
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const api = factory(m('he-ca-policy'), m('he-mcc-audit'), m('he-ca-consent'));
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-ca-duplicates'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (ca, aud, consent) {
  'use strict';
  if (!ca || !aud || !consent) throw new Error('he-ca-duplicates: policy, audit and consent must load first');
  const emailKey = (e) => String(e == null ? '' : e).trim().toLowerCase();
  const emailBase = (e) => { const k = emailKey(e); const i = k.indexOf('@'); if (i < 1) return k; return k.slice(0, i).split('+')[0] + k.slice(i); };
  const phoneKey = (p) => { const d = String(p == null ? '' : p).replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : ''; };
  const nameKey = (p) => (String(p.first || '').trim().toLowerCase().slice(0, 1) + '|' + String(p.last || '').trim().toLowerCase().slice(0, 1) + '|' + String(p.postcode || '').trim().toLowerCase());

  function detect(profiles) {
    const list = profiles || []; const parent = {}; const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const reasons = {}; for (const p of list) parent[p.shopifyCustomerId] = p.shopifyCustomerId;
    const link = (a, b, why) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[ra] = rb; (reasons[a + '|' + b] = reasons[a + '|' + b] || new Set()).add(why); };
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]; const ids = a.shopifyCustomerId + '|' + b.shopifyCustomerId;
      if (emailKey(a.email) && emailKey(a.email) === emailKey(b.email)) link(a.shopifyCustomerId, b.shopifyCustomerId, 'SAME_EMAIL');
      else if (emailBase(a.email) && emailBase(a.email) === emailBase(b.email)) link(a.shopifyCustomerId, b.shopifyCustomerId, 'EMAIL_PLUS_VARIANT');
      if (phoneKey(a.phone) && phoneKey(a.phone) === phoneKey(b.phone)) link(a.shopifyCustomerId, b.shopifyCustomerId, 'SAME_PHONE');
      if (a.postcode && nameKey(a) === nameKey(b) && String(a.first).toLowerCase() === String(b.first).toLowerCase()) link(a.shopifyCustomerId, b.shopifyCustomerId, 'SAME_NAME_AND_POSTCODE');
    }
    const groups = {}; for (const p of list) { const r = find(p.shopifyCustomerId); (groups[r] = groups[r] || []).push(p.shopifyCustomerId); }
    return Object.keys(groups).filter(k => groups[k].length > 1).map(k => {
      const ids = groups[k].slice().sort(); const rs = new Set();
      for (const key of Object.keys(reasons)) { const [a, b] = key.split('|'); if (ids.includes(a) && ids.includes(b)) reasons[key].forEach(x => rs.add(x)); }
      const why = Array.from(rs).sort();
      const confidence = why.includes('SAME_EMAIL') ? 'HIGH' : (why.includes('SAME_PHONE') || why.includes('SAME_NAME_AND_POSTCODE')) && why.length > 1 ? 'HIGH' : (why.includes('SAME_PHONE') || why.includes('SAME_NAME_AND_POSTCODE') || why.includes('EMAIL_PLUS_VARIANT') ? 'MEDIUM' : 'LOW');
      return { id: 'dup-' + ids.join('+'), profileIds: ids, reasons: why, confidence };
    }).sort((a, b) => a.id < b.id ? -1 : 1);
  }
  const STEPS = [
    'Open both customers in Shopify (a person, in Shopify, not in this dashboard).',
    'Check for open orders, returns and refunds on either profile first; wait if there are any.',
    'Choose the profile to keep (usually the one with the account or the most orders).',
    'Keep the STRICTER consent: if either profile unsubscribed, the result is unsubscribed. Never combine into "subscribed" without the customer\'s own written request.',
    'Merge in Shopify using its own merge feature (verify its name and limits on the day), or leave them separate if unsure.',
    'Do not message the customer about this from the dashboard. If a customer must be asked, a person writes to them.',
    'Come back and record the outcome here, with a short note.',
  ];
  function createEscalations(opts) {
    const o = opts || {}; const list = []; let seq = 0;
    const gs = () => ca.policy.normalize(typeof o.gstate === 'function' ? o.gstate() : o.gstate);
    const trail = o.trail || aud.createTrail();
    const find = (id) => list.find(x => x.id === id) || null;
    const gate = (actor, action, target, now) => { const a = ca.policy.authorize(actor, action, gs()); trail.record({ at: now, actor, action, target, outcome: a.allowed ? 'ALLOWED' : 'DENIED', code: a.code, detail: a.reason }); return a; };
    return {
      steps: () => STEPS.slice(),
      open(actor, group, note, now) {
        const a = gate(actor, 'ca_escalate', group && group.id, now); if (!a.allowed) return { ok: false, code: a.code };
        if (!group || !Array.isArray(group.profileIds) || group.profileIds.length < 2) return { ok: false, code: 'BAD_GROUP' };
        if (ca.scanRecord(String(note || '')).length) return { ok: false, code: 'SENSITIVE_TEXT' };
        const dup = list.find(x => x.groupId === group.id && !['RESOLVED_BY_PERSON', 'DISMISSED_NOT_DUPLICATE'].includes(x.status)); if (dup) return { ok: true, duplicate: true, id: dup.id };
        const e = { id: 'esc-' + (++seq), groupId: group.id, profileIds: group.profileIds.slice(), reasons: (group.reasons || []).slice(), confidence: group.confidence || 'LOW', status: 'OPEN', note: String(note || '').slice(0, 300),
          openedBy: actor.id || actor.role, openedAt: now || null, outcomeNote: null, steps: STEPS.slice() };
        list.push(e); return { ok: true, id: e.id };
      },
      acknowledge(actor, id, now) { const a = gate(actor, 'ca_acknowledge_escalation', id, now); if (!a.allowed) return { ok: false, code: a.code }; const e = find(id); if (!e || e.status !== 'OPEN') return { ok: false, code: 'BAD_STATE' }; e.status = 'ACKNOWLEDGED'; return { ok: true }; },
      resolve(actor, id, outcomeNote, now) {
        const a = gate(actor, 'ca_resolve_escalation', id, now); if (!a.allowed) return { ok: false, code: a.code };
        const e = find(id); if (!e || !['OPEN', 'ACKNOWLEDGED'].includes(e.status)) return { ok: false, code: 'BAD_STATE' };
        const t = String(outcomeNote || '').trim(); if (t.length < 10) return { ok: false, code: 'NOTE_REQUIRED' }; if (ca.scanRecord(t).length) return { ok: false, code: 'SENSITIVE_TEXT' };
        e.status = 'RESOLVED_BY_PERSON'; e.outcomeNote = t.slice(0, 300); return { ok: true, note: 'The person\'s word; the dashboard did not check or do anything in Shopify.' };
      },
      dismiss(actor, id, now) { const a = gate(actor, 'ca_dismiss_escalation', id, now); if (!a.allowed) return { ok: false, code: a.code }; const e = find(id); if (!e || !['OPEN', 'ACKNOWLEDGED'].includes(e.status)) return { ok: false, code: 'BAD_STATE' }; e.status = 'DISMISSED_NOT_DUPLICATE'; return { ok: true }; },
      all: () => list.map(x => JSON.parse(JSON.stringify(x))), get: (id) => { const e = find(id); return e ? JSON.parse(JSON.stringify(e)) : null; },
      counts() { const c = { OPEN: 0, ACKNOWLEDGED: 0, RESOLVED_BY_PERSON: 0, DISMISSED_NOT_DUPLICATE: 0 }; for (const e of list) c[e.status] += 1; return c; },
      trail,
    };
  }
  // The consent a merged record should carry, per channel (advice for the person; nothing is changed).
  function advisedConsent(profiles) { const out = {}; for (const ch of consent.CHANNELS) out[ch] = consent.strictest(profiles.map(p => (p.consent && p.consent[ch] && p.consent[ch].state) || 'UNKNOWN')); return out; }
  return { STEPS, detect, createEscalations, advisedConsent, guard: 'Detects and escalates. There is no merge here: a person merges in Shopify and records the outcome.' };
}));
