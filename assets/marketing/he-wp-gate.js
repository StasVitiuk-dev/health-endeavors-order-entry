// WHOLESALE PARTNER PORTAL (WP) — THE INVITE-CODE GATE and RATE LIMITS (pure, local; a model of what the website host must enforce server-side).
// Entering a valid, active invite code returns ONE thing: "show the wholesale PREVIEW view and open the application". No session, no token, no cookie, no account,
// no price beyond the labelled placeholders, no company or customer data, no checkout, no other store.
//   * The same public answer for a wrong, expired, used or revoked code ("That code is not active."): a visitor learns nothing. The audit trail records the true reason.
//   * Rate limits (PROPOSED): per client 5 wrong tries in 10 minutes then a 15-minute pause; GLOBAL 30 wrong tries in 60 minutes then a 30-minute cool-down (four digits are
//     easy to guess, so blind guessing across many clients is the real risk). A malformed try counts too. A wrong value is never stored: only that a wrong four-digit try happened.
//   * The gate is OFF unless the preview flag is on AND it is configured; a kill switch refuses everything. Every attempt is audited.
// Preview prices are PLACEHOLDERS ("[PRICE — owner decides]"): this repository holds no wholesale price.
// No clock (callers pass `now`), no storage, no network, no randomness. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const api = factory(m('he-wp-policy'), m('he-mcc-audit'));
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-wp-gate'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (wp, aud) {
  'use strict';
  if (!wp || !aud) throw new Error('he-wp-gate: policy and audit must load first');
  const PUBLIC = { REFUSED: 'That code is not active.', TRY_LATER: 'Please try again later.', UNAVAILABLE: 'This page is not available right now.' };
  const LIMITS = { perClient: { max: 5, windowMin: 10, lockoutMin: 15 }, global: { max: 30, windowMin: 60, cooldownMin: 30 } };   // PROPOSED
  const PREVIEW_LABEL = 'PREVIEW: indicative, not an offer, subject to approval. Not an account.';
  const NEVER_GRANTS = ['an account', 'a login, session or token', 'real company or customer data', 'another store\'s information', 'checkout', 'payment terms', 'ordering', 'final catalog or price permissions'];
  const previewList = () => ({ label: PREVIEW_LABEL, placeholders: true, items: [{ name: 'Example Body Lotion (synthetic)', size: '[SIZE — owner to supply]', wholesalePrice: '[PRICE — owner decides]', moq: '[MINIMUM ORDER — owner decides]' }],
    note: 'Placeholders only. No wholesale price exists in this repository.' });
  const min = (iso) => Date.parse(iso) / 60000;

  function createGate(o0) {
    const o = o0 || {}; const ledger = o.ledger; const limits = Object.assign({}, LIMITS, o.limits || {});
    const gs = () => wp.policy.normalize(typeof o.gstate === 'function' ? o.gstate() : o.gstate);
    const trail = o.trail || (ledger && ledger.trail) || aud.createTrail();
    const configured = o.configured === true && !!ledger;
    const wrongBy = {}; let wrongGlobal = []; const lockedUntil = {}; let cooldownUntil = 0;
    const sys = { id: 'gate', role: 'system' };
    const ev = (action, target, ok, code, detail, at) => trail.record({ at, actor: sys, action, target, outcome: ok ? 'ALLOWED' : 'DENIED', code, detail });
    return {
      limits, PUBLIC,
      // clientKey is an opaque string the website host derives (never a name or an address in this preview).
      attempt(clientKey, input, now) {
        const st = gs(); const key = String(clientKey || 'anonymous');
        const t = min(now);
        if (!st.flagOn) { ev('gate_refused', key, false, 'FLAG_OFF', null, now); return { ok: false, public: PUBLIC.UNAVAILABLE, code: 'FLAG_OFF' }; }
        if (st.killed) { ev('gate_refused_killed', key, false, 'KILLED', null, now); return { ok: false, public: PUBLIC.UNAVAILABLE, code: 'KILLED' }; }
        if (!configured) { ev('gate_unconfigured', key, false, 'UNCONFIGURED', null, now); return { ok: false, public: PUBLIC.UNAVAILABLE, code: 'UNCONFIGURED' }; }
        if (isNaN(t)) { ev('gate_refused', key, false, 'NEED_TIME', null, now); return { ok: false, public: PUBLIC.UNAVAILABLE, code: 'NEED_TIME' }; }
        if (t < cooldownUntil) { ev('gate_global_cooldown', key, false, 'GLOBAL_COOLDOWN', null, now); return { ok: false, public: PUBLIC.TRY_LATER, code: 'GLOBAL_COOLDOWN' }; }
        if ((lockedUntil[key] || 0) > t) { ev('gate_locked_out', key, false, 'LOCKED_OUT', null, now); return { ok: false, public: PUBLIC.TRY_LATER, code: 'LOCKED_OUT' }; }
        const raw = String(input == null ? '' : input).trim();
        const look = /^\d{4}$/.test(raw) ? ledger.lookup(raw, now) : { invitation: null, reason: 'BAD_FORMAT' };
        if (look.invitation) {
          wrongBy[key] = [];
          ev('gate_ok', look.invitation.id, true, 'OK', 'preview opened; no session or token issued', now);
          return { ok: true, view: 'WHOLESALE_PREVIEW', invitationId: look.invitation.id, label: PREVIEW_LABEL, preview: previewList(), applicationOpen: true, neverGrants: NEVER_GRANTS.slice(),
            note: 'A view, not a login. The code identified an in-person prospect; it grants nothing else.' };
        }
        // a wrong try: count it, for this client and for everyone
        wrongBy[key] = (wrongBy[key] || []).filter(x => t - x < limits.perClient.windowMin).concat([t]);
        wrongGlobal = wrongGlobal.filter(x => t - x < limits.global.windowMin).concat([t]);
        ev('gate_wrong', key, false, 'WRONG', 'a wrong four-digit try (' + look.reason + ')', now);   // the value itself is never logged
        let locked = false;
        if (wrongBy[key].length >= limits.perClient.max) { lockedUntil[key] = t + limits.perClient.lockoutMin; locked = true; ev('gate_locked_out', key, false, 'LOCKED_OUT', 'too many wrong tries', now); }
        if (wrongGlobal.length >= limits.global.max) { cooldownUntil = t + limits.global.cooldownMin; wrongGlobal = []; ev('gate_global_cooldown', 'all', false, 'GLOBAL_COOLDOWN', 'too many wrong tries across all clients: tell the owner', now); locked = true; }
        return { ok: false, public: locked ? PUBLIC.TRY_LATER : PUBLIC.REFUSED, code: locked ? 'RATE_LIMITED' : 'REFUSED' };
      },
      status(now) { const t = min(now); return { configured, cooldown: t < cooldownUntil, lockedClients: Object.keys(lockedUntil).filter(k => lockedUntil[k] > t).length, wrongTriesLastHour: wrongGlobal.filter(x => t - x < limits.global.windowMin).length }; },
      trail,
      guard: 'A model of the server-side gate. A valid code opens a labelled preview view and the application; nothing else. No session, token or account is ever created.',
    };
  }
  return { PUBLIC, LIMITS, PREVIEW_LABEL, NEVER_GRANTS, previewList, createGate };
}));
