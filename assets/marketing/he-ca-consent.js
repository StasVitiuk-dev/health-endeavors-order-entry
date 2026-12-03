// CUSTOMER ACCOUNTS (CA) — CONSENT VISIBILITY (pure, local, read-only view + REQUESTS).
//
//   * Shows marketing consent per channel with its source and date. States: SUBSCRIBED, UNSUBSCRIBED, NOT_SUBSCRIBED, UNKNOWN. UNKNOWN is shown as UNKNOWN
//     and counts as "may not market" (consent is never assumed). Having an account is NOT consent; being a guest is NOT a lack of consent.
//   * The dashboard cannot change consent (Shopify is the source of truth). A change is a REQUEST recorded for a person to make in Shopify:
//     unsubscribing is always easy to request; "subscribing" needs a written reference that the customer asked, because staff cannot consent for a customer.
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const api = factory(m('he-ca-policy'), m('he-mcc-audit'));
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-ca-consent'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (ca, aud) {
  'use strict';
  if (!ca || !aud) throw new Error('he-ca-consent: policy and audit must load first');
  const STATES = ['SUBSCRIBED', 'UNSUBSCRIBED', 'NOT_SUBSCRIBED', 'UNKNOWN'];
  const CHANNELS = ['email', 'sms'];
  function view(profile) {
    const c = (profile && profile.consent) || {};
    return CHANNELS.map(ch => {
      const x = c[ch] || {}; const state = STATES.includes(x.state) ? x.state : 'UNKNOWN';
      return { channel: ch, state, source: x.source || 'no record', updatedAt: x.updatedAt || null, mayMarket: state === 'SUBSCRIBED',
        why: state === 'SUBSCRIBED' ? 'subscribed' : state === 'UNKNOWN' ? 'no consent record: treated as NOT allowed' : state === 'UNSUBSCRIBED' ? 'the customer unsubscribed: never market' : 'never subscribed',
        stale: state === 'SUBSCRIBED' && !x.updatedAt };
    });
  }
  const mayMarket = (profile, channel) => { const r = view(profile).find(v => v.channel === channel); return r ? { allowed: r.mayMarket, reason: r.why } : { allowed: false, reason: 'unknown channel' }; };
  // Stricter wins when two records are compared (used by the duplicate steps): UNSUBSCRIBED > UNKNOWN > NOT_SUBSCRIBED > SUBSCRIBED.
  const RANK = { UNSUBSCRIBED: 3, UNKNOWN: 2, NOT_SUBSCRIBED: 1, SUBSCRIBED: 0 };
  const strictest = (states) => (states || []).reduce((a, s) => (RANK[STATES.includes(s) ? s : 'UNKNOWN'] > RANK[a] ? (STATES.includes(s) ? s : 'UNKNOWN') : a), 'SUBSCRIBED');

  function createRequests(opts) {
    const o = opts || {}; const list = []; let seq = 0;
    const gs = () => ca.policy.normalize(typeof o.gstate === 'function' ? o.gstate() : o.gstate);
    const trail = o.trail || aud.createTrail();
    return {
      request(actor, shopifyCustomerId, channel, desired, reason, now) {
        const a = ca.policy.authorize(actor, 'ca_request_consent_change', gs());
        const log = (ok, code, d) => trail.record({ at: now, actor, action: 'ca_consent_request', target: String(shopifyCustomerId), outcome: ok ? 'ALLOWED' : 'DENIED', code, detail: d });
        if (!a.allowed) { log(false, a.code, a.reason); return { ok: false, code: a.code }; }
        if (!CHANNELS.includes(channel)) { log(false, 'BAD_CHANNEL'); return { ok: false, code: 'BAD_CHANNEL' }; }
        if (!['SUBSCRIBED', 'UNSUBSCRIBED'].includes(desired)) { log(false, 'BAD_STATE'); return { ok: false, code: 'BAD_STATE' }; }
        const text = String(reason || '').trim();
        if (ca.scanRecord(text).length) { log(false, 'SENSITIVE_TEXT'); return { ok: false, code: 'SENSITIVE_TEXT' }; }
        if (desired === 'SUBSCRIBED' && text.length < 20) { log(false, 'WRITTEN_REFERENCE_REQUIRED'); return { ok: false, code: 'WRITTEN_REFERENCE_REQUIRED', reason: 'staff cannot consent for a customer: give the reference to the customer\'s own written request' }; }
        const r = { id: 'cr-' + (++seq), shopifyCustomerId: String(shopifyCustomerId), channel, desired, reason: text.slice(0, 200), status: 'REQUESTED', requestedBy: actor.id || actor.role, at: now || null,
          note: 'A request only. A person makes the change in Shopify; the dashboard changes nothing.' };
        list.push(r); log(true, 'OK', channel + ' → ' + desired); return { ok: true, id: r.id };
      },
      all: () => list.map(x => Object.assign({}, x)),
      trail,
    };
  }
  return { STATES, CHANNELS, view, mayMarket, strictest, createRequests, guard: 'Consent is shown, never assumed, and never changed here. Changes are requests for a person to make in Shopify.' };
}));
