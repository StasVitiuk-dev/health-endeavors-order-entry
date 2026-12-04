// Marketing Command Center (MCC) — AUDIT TRAIL (pure, local, append-only, tamper-evident).
//
// Every allowed AND every denied action is written down. Entries are frozen; there is no edit or delete path;
// each entry carries the hash of the one before it, so a changed or removed entry is detected by verify().
// (The hash is a plain deterministic fingerprint, not a cryptographic one: it detects accidents and casual
// edits, it does not stop a determined attacker who can rewrite the whole chain. A server-side copy would.)
// No entry is ever a real external action: externalSideEffect is always false.
// No clock (callers pass `at`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const gov = (typeof require === 'function' && typeof module !== 'undefined' && module.exports) ? require('./he-mcc-governance.js')
    : (root && root.HE && root.HE.mcc && root.HE.mcc['he-mcc-governance']);
  const api = factory(gov);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-audit'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (gov) {
  'use strict';
  if (!gov) throw new Error('he-mcc-audit: he-mcc-governance must load first');

  const OUTCOMES = ['ALLOWED', 'DENIED', 'INFO', 'FAILED'];
  const GENESIS = '0'.repeat(14);

  function digest(prev, e) {
    return gov.hash53(prev + '|' + gov.stable({ seq: e.seq, at: e.at, actor: e.actor, action: e.action, target: e.target, outcome: e.outcome, code: e.code, detail: e.detail }));
  }

  function createTrail() {
    const entries = [];
    // record({at, actor:{id,role}, action, target, outcome, code, detail})
    function record(e) {
      const o = (e && typeof e === 'object') ? e : {};
      if (!OUTCOMES.includes(o.outcome)) throw new Error('he-mcc-audit: outcome must be one of ' + OUTCOMES.join('/'));
      if (!o.action) throw new Error('he-mcc-audit: an entry needs an action');
      const prev = entries.length ? entries[entries.length - 1].hash : GENESIS;
      const base = { seq: entries.length + 1, at: o.at || null,
        actor: { id: (o.actor && o.actor.id) || null, role: (o.actor && o.actor.role) || null },
        action: String(o.action), target: o.target == null ? null : String(o.target), outcome: o.outcome,
        code: o.code || null, detail: o.detail == null ? null : String(o.detail) };
      const entry = Object.freeze(Object.assign({}, base, { externalSideEffect: false, prev, hash: digest(prev, base) }));
      entries.push(entry);
      return entry;
    }
    function all() { return entries.slice(); }
    function forTarget(t) { return entries.filter(e => e.target === String(t)); }
    function verify(list) { return verifyChain(list || entries); }
    function summary() {
      const counts = { ALLOWED: 0, DENIED: 0, INFO: 0, FAILED: 0 };
      for (const e of entries) counts[e.outcome] += 1;
      return { total: entries.length, counts, chain: verifyChain(entries), noExternalSideEffects: entries.every(e => e.externalSideEffect === false) };
    }
    return { record, all, forTarget, verify, summary,
      guard: 'Append-only, tamper-evident, local. Records suggestions, reviews, approvals and refusals; never a real send, post, spend or discount.' };
  }

  // Checks a list of entries (for example one copied out and possibly edited).
  function verifyChain(list) {
    let prev = GENESIS;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e || e.seq !== i + 1) return { ok: false, brokenAt: i + 1, reason: 'missing or out-of-order entry' };
      if (e.prev !== prev) return { ok: false, brokenAt: i + 1, reason: 'chain link does not match' };
      if (e.hash !== digest(prev, e)) return { ok: false, brokenAt: i + 1, reason: 'entry was changed' };
      if (e.externalSideEffect !== false) return { ok: false, brokenAt: i + 1, reason: 'entry claims an external side effect' };
      prev = e.hash;
    }
    return { ok: true, brokenAt: null, reason: 'chain intact' };
  }

  return { OUTCOMES, GENESIS, createTrail, verifyChain };
}));
