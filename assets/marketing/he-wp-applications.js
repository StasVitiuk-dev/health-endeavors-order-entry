// WHOLESALE PARTNER PORTAL (WP) — APPLICATIONS (pure, local, in-memory, fixtures only).
// The website's side of an application (begin, submit) is modelled here so the review side can be built and tested. NOTHING is sent: no verification email, no
// account, no session. The intake flow, as the owner described it:
//   invite code → preview → store details + business-email verification → PROVISIONAL account / order-request DRAFT (no access, no pricing, not an order) → human review → …
// Rules: an application needs an ACTIVE invitation (unless the owner decides otherwise, D21); submitting CONSUMES the invitation (single use, single store); the form is validated and
// treated as untrusted data; tax IDs, bank or card details, passwords and anything about health are refused; the privacy notice and contact permission are required; marketing
// consent is separate and unchecked by default; email verification is a fixture state here (SIMULATED), set only by a test or the demo, never by a staff action.
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const api = factory(m('he-wp-policy'), m('he-mcc-audit'), m('he-ca-policy'));
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-wp-applications'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (wp, aud, ca) {
  'use strict';
  if (!wp || !aud || !ca) throw new Error('he-wp-applications: policy, audit and the sensitive-data guard must load first');
  const STORE_TYPES = ['BOUTIQUE', 'SPA_OR_SALON', 'GIFT_SHOP', 'GYM_OR_STUDIO', 'ONLINE_ONLY', 'OTHER'];
  const STATUSES = ['DRAFT', 'SUBMITTED_EMAIL_UNVERIFIED', 'EMAIL_VERIFIED', 'IN_REVIEW', 'INFO_REQUESTED', 'APPROVED_IN_PRINCIPLE', 'ONBOARDING', 'READY_FOR_SHOPIFY_ASSIGNMENT', 'REJECTED'];
  // Extra things the application must never carry: tax IDs, resale certificates, bank and card details, government IDs.
  const EXTRA_KEYS = { words: ['taxid', 'resale', 'creditlimit', 'govid', 'driverlicense', 'bankaccount', 'routing'], tokens: ['ein', 'tin', 'bank', 'card', 'license', 'passport'] };
  const LIMITS = { businessName: 80, storeName: 80, buyerName: 60, projectedOrderNote: 300, notes: 500, referral: 40, city: 60, region: 60, country: 60 };
  const clean = (s) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim();
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const FREE_MAIL = /@(gmail|yahoo|hotmail|outlook|icloud|aol|proton|protonmail)\./i;

  // Returns { ok, problems[], values } where values is the cleaned copy. Never throws.
  function validate(f) {
    const x = (f && typeof f === 'object') ? f : {}; const p = []; const v = {};
    p.push(...ca.scanRecord(x, '', EXTRA_KEYS).map(r => r.reason + ':' + r.path.replace(/^\./, '')));
    for (const k of ['businessName', 'storeName', 'buyerName']) { v[k] = clean(x[k]); if (!v[k]) p.push('MISSING_' + k.toUpperCase()); if (v[k].length > LIMITS[k]) p.push('TOO_LONG_' + k.toUpperCase()); }
    v.buyerEmail = clean(x.buyerEmail).toLowerCase(); if (!EMAIL.test(v.buyerEmail)) p.push('BAD_EMAIL');
    v.freeMailAddress = FREE_MAIL.test(v.buyerEmail);
    v.storeUrl = clean(x.storeUrl); v.social = clean(x.social);
    if (!v.storeUrl && !v.social) p.push('NEED_STORE_URL_OR_SOCIAL');
    if (v.storeUrl && !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(v.storeUrl)) p.push('BAD_STORE_URL');
    if (v.social && v.social.length > 120) p.push('TOO_LONG_SOCIAL');
    const loc = (x.location && typeof x.location === 'object') ? x.location : {};
    Object.assign(v, { location: { city: clean(loc.city), region: clean(loc.region), country: clean(loc.country) } });   // (the store's place, not a page address)
    for (const k of ['city', 'region', 'country']) { if (!v.location[k]) p.push('MISSING_LOCATION_' + k.toUpperCase()); if (v.location[k].length > LIMITS[k]) p.push('TOO_LONG_LOCATION_' + k.toUpperCase()); }
    v.storeType = x.storeType; if (!STORE_TYPES.includes(v.storeType)) p.push('BAD_STORE_TYPE');
    for (const k of ['projectedOrderNote', 'notes', 'referral']) { v[k] = clean(x[k]); if (v[k].length > LIMITS[k]) p.push('TOO_LONG_' + k.toUpperCase()); }
    if (x.privacyNoticeAcknowledged !== true) p.push('PRIVACY_NOTICE_REQUIRED');
    if (x.contactConsent !== true) p.push('CONTACT_PERMISSION_REQUIRED');
    v.privacyNoticeAcknowledged = x.privacyNoticeAcknowledged === true; v.contactConsent = x.contactConsent === true; v.marketingConsent = x.marketingConsent === true;   // marketing is opt-in only
    return { ok: p.length === 0, problems: Array.from(new Set(p)), values: v };
  }

  function createPortal(o0) {
    const o = o0 || {}; const ledger = o.ledger;
    if (!ledger) throw new Error('he-wp-applications: an invitation ledger is required');
    const gs = () => wp.policy.normalize(typeof o.gstate === 'function' ? o.gstate() : o.gstate);
    const trail = o.trail || ledger.trail; const allowWithoutInvite = o.allowWithoutInvite === true;
    const apps = []; let seq = 0; const site = { id: 'website', role: 'system' };
    const find = (id) => apps.find(a => a.id === id) || null;
    const copy = (a) => JSON.parse(JSON.stringify(a));
    const ev = (actor, action, target, ok, code, detail, at) => trail.record({ at, actor, action, target, outcome: ok ? 'ALLOWED' : 'DENIED', code, detail });
    const siteOk = (action, target, now) => { const st = gs(); const code = !st.flagOn ? 'FLAG_OFF' : st.killed ? 'KILLED' : null; if (code) ev(site, action, target, false, code, null, now); return code; };
    return {
      STATUSES,
      // The website starts an application from a valid invitation (the gate said yes). It does not consume the invitation yet.
      begin(invitationId, now) {
        const stop = siteOk('application_begin', invitationId || 'no-invite', now); if (stop) return { ok: false, code: stop };
        if (invitationId) { if (!ledger.isActive(invitationId, now)) { ev(site, 'application_begin', invitationId, false, 'INVITATION_NOT_ACTIVE', null, now); return { ok: false, code: 'INVITATION_NOT_ACTIVE' }; } }
        else if (!allowWithoutInvite) { ev(site, 'application_begin', 'no-invite', false, 'INVITE_REQUIRED', null, now); return { ok: false, code: 'INVITE_REQUIRED' }; }
        const a = { id: 'app-' + (++seq), status: 'DRAFT', invitationId: invitationId || null, createdAt: now || null, updatedAt: now || null, values: null, emailVerified: 'NOT_YET', emailVerifiedNote: null, provisional: null, flags: [], onboarding: null, reviewNotes: [], synthetic: true, decidedBy: null };
        apps.push(a); ev(site, 'application_started', a.id, true, 'OK', invitationId ? 'invitation ' + invitationId : 'no invitation', now); return { ok: true, id: a.id };
      },
      submit(id, fields, now) {
        const stop = siteOk('application_submit', id, now); if (stop) return { ok: false, code: stop };
        const a = find(id); if (!a || a.status !== 'DRAFT') { ev(site, 'application_submit', String(id), false, 'BAD_STATE', null, now); return { ok: false, code: 'BAD_STATE' }; }
        const v = validate(fields); if (!v.ok) { ev(site, 'application_submit', id, false, 'INVALID', v.problems.join(','), now); return { ok: false, code: 'INVALID', problems: v.problems }; }
        if (a.invitationId) { const c = ledger.consume(a.invitationId, id, now); if (!c.ok) { ev(site, 'application_submit', id, false, 'INVITATION_NOT_ACTIVE', null, now); return { ok: false, code: 'INVITATION_NOT_ACTIVE' }; } }
        a.values = v.values; a.status = 'SUBMITTED_EMAIL_UNVERIFIED'; a.updatedAt = now || null;
        ev(site, 'application_submitted', id, true, 'OK', 'email not yet verified; no account, no email sent', now); return { ok: true, status: a.status };
      },
      // SIMULATED: the real check is done by the website or Shopify. Only fixtures can be marked this way; no staff action does it.
      simulateEmailVerified(id, now) {
        const a = find(id); if (!a || a.status !== 'SUBMITTED_EMAIL_UNVERIFIED') return { ok: false, code: 'BAD_STATE' };
        a.emailVerified = 'VERIFIED_FIXTURE'; a.emailVerifiedNote = 'SIMULATED: a real check is done by the website or Shopify'; a.status = 'EMAIL_VERIFIED'; a.updatedAt = now || null;
        a.provisional = { status: 'PROVISIONAL_NO_ACCESS', accessGranted: false, account: null, orderRequestDraft: { status: 'DRAFT_NOT_AN_ORDER', lines: [], pricing: 'NONE', note: 'A note of what the store might want. Not an order; no price; nothing is reserved.' } };
        ev(site, 'email_verified_simulated', id, true, 'OK', a.emailVerifiedNote, now); return { ok: true };
      },
      get: (id) => { const a = find(id); return a ? copy(a) : null; },
      all: () => apps.map(copy),
      _find: find, _ev: ev, _gs: gs, _copy: copy, trail, validate,
    };
  }
  return { STORE_TYPES, STATUSES, LIMITS, validate, createPortal, guard: 'Intake only: applications are validated data. No account, session, price, order or email is ever created.' };
}));
