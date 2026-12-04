// Wholesale Partner Portal (WP) preview foundation: policy, invitation ledger, gate and rate limits, applications, human review queue.
const { test, expect } = require('@playwright/test');
const fs = require('fs'); const path = require('path');
const WP = require('../../assets/marketing/he-wp-policy.js');
const INV = require('../../assets/marketing/he-wp-invitations.js');
const GATE = require('../../assets/marketing/he-wp-gate.js');
const APP = require('../../assets/marketing/he-wp-applications.js');
const QUE = require('../../assets/marketing/he-wp-queue.js');

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });
const ON = { flagOn: true };
const owner = { role: 'owner', id: 'owner-1' }, adm = { role: 'administrator', id: 'adm-1' }, mgr = { role: 'manager', id: 'mgr-1' }, emp = { role: 'employee', id: 'emp-1' }, bot = { role: 'ai_agent', id: 'bot-1' };
const T0 = '2026-12-04T10:00:00.000Z';
const at = (min) => new Date(Date.parse(T0) + min * 60000).toISOString();
const days = (d) => at(d * 1440);
const GOOD = () => ({ businessName: 'Example Boutique LLC', storeName: 'Example Boutique', buyerName: 'Pat Buyer', buyerEmail: 'pat@example.com', storeUrl: 'https://example.com/shop',
  location: { city: 'Chicago', region: 'IL', country: 'US' }, storeType: 'BOUTIQUE', projectedOrderNote: 'a small first order, to be decided', privacyNoticeAcknowledged: true, contactConsent: true });
function world(st, opts) {
  const state = st || ON; const ledger = INV.createLedger({ gstate: () => state });
  const gate = GATE.createGate({ ledger, gstate: () => state, configured: true });
  const portal = APP.createPortal(Object.assign({ ledger, gstate: () => state }, opts || {}));
  const queue = QUE.createQueue(portal);
  return { ledger, gate, portal, queue };
}
function verified(w, code, fields, now) {
  const inv = w.ledger.create(owner, { code, label: 'Store ' + code + ' (fixture)' }, now || T0).id;
  const id = w.portal.begin(inv, now || T0).id; expect(w.portal.submit(id, fields || GOOD(), now || T0).ok).toBe(true); expect(w.portal.simulateEmailVerified(id, now || T0).ok).toBe(true); return { inv, id };
}

// ---- policy ----
test('disabled by default and nothing forbidden is ever allowed, even for the owner; approval is the owner alone; an agent may only flag', () => {
  expect(WP.policy.defaults().flagOn).toBe(false);
  for (const a of WP.FORBIDDEN) for (const r of WP.policy.ROLES) expect(WP.policy.authorize({ role: r }, a, ON).code, a).toBe('FORBIDDEN_ACTION');
  for (const a of ['grant_access', 'create_login', 'set_wholesale_price', 'create_order', 'send_message', 'issue_invite_link', 'print_unique_code', 'connect_shopify', 'store_card_data', 'extend_credit']) expect(WP.FORBIDDEN).toContain(a);
  expect(WP.policy.authorize(owner, 'wp_approve', { flagOn: false }).code).toBe('FLAG_OFF');
  for (const r of [adm, mgr, emp, bot]) expect(WP.policy.authorize(r, 'wp_approve', ON).allowed).toBe(false);
  expect(WP.policy.authorize(owner, 'wp_approve', ON).allowed).toBe(true);
  expect(WP.policy.authorize(bot, 'wp_flag', ON).allowed).toBe(true); expect(WP.policy.authorize(bot, 'wp_invite_create', ON).allowed).toBe(false);
  expect(WP.policy.authorize(adm, 'wp_invite_create', ON).allowed).toBe(false);                                   // only the owner hands out codes
  expect(WP.policy.authorize(owner, 'wp_approve', { flagOn: true, killed: true }).code).toBe('KILLED');
  expect(() => WP.policy.assertInvariants()).not.toThrow();
});

test('the kill switch: easy to pull for senior roles, lifted by the owner alone, and it stops everything else', () => {
  let s = WP.policy.defaults(); s = Object.assign(s, ON);
  expect(WP.policy.kill(s, emp, T0).result.allowed).toBe(false);
  const k = WP.policy.kill(s, mgr, T0); expect(k.state.killed).toBe(true);
  expect(WP.policy.lift(k.state, mgr).state.killed).toBe(true); expect(WP.policy.lift(k.state, owner).state.killed).toBe(false);
});

// ---- invitations ----
test('an invitation code is four digits, owner-created, unique among active codes, guessable codes refused, lifetime configurable and bounded', () => {
  const { ledger } = world();
  for (const r of [adm, mgr, emp, bot]) expect(ledger.create(r, { code: '4827', label: 'Store A' }, T0).ok).toBe(false);
  expect(ledger.create(owner, { code: '482', label: 'x' }, T0).code).toBe('CODE_MUST_BE_FOUR_DIGITS'); expect(ledger.create(owner, { code: 'abcd', label: 'x' }, T0).code).toBe('CODE_MUST_BE_FOUR_DIGITS');
  for (const c of ['0000', '1111', '1234', '4321', '9999', '2580']) expect(ledger.create(owner, { code: c, label: 'x' }, T0).code, c).toBe('CODE_TOO_GUESSABLE');
  expect(ledger.create(owner, { code: '4827', label: '' }, T0).code).toBe('LABEL_REQUIRED_MAX_60');
  expect(ledger.create(owner, { code: '4827', label: 'customer has eczema' }, T0).code).toBe('SENSITIVE_TEXT');
  expect(ledger.create(owner, { code: '4827', label: 'Store A' }, undefined).code).toBe('NEED_TIME');
  expect(ledger.create(owner, { code: '4827', label: 'Store A', ttlDays: 0 }, T0).code).toBe('BAD_LIFETIME'); expect(ledger.create(owner, { code: '4827', label: 'Store A', ttlDays: 61 }, T0).code).toBe('BAD_LIFETIME');
  const a = ledger.create(owner, { code: '4827', label: 'Store A (fixture)' }, T0); expect(a.ok).toBe(true); expect(a.expiresAt).toBe(days(14));
  expect(INV.DEFAULT_TTL_DAYS).toBe(14);
  expect(ledger.create(owner, { code: '4827', label: 'Store B' }, at(5)).code).toBe('CODE_ALREADY_ACTIVE');
  const short = ledger.create(owner, { code: '7315', label: 'Store C (fixture)', ttlDays: 3 }, T0); expect(short.expiresAt).toBe(days(3));
  expect(ledger.trail.verify().ok).toBe(true);
});

test('an invitation expires on time, can be revoked, and its number can be reused only once it is no longer active; expiry is audited once', () => {
  const { ledger } = world(); const a = ledger.create(owner, { code: '4827', label: 'Store A (fixture)', ttlDays: 2 }, T0).id;
  expect(ledger.isActive(a, days(1))).toBe(true); expect(ledger.isActive(a, days(3))).toBe(false); expect(ledger.counts(days(3)).EXPIRED).toBe(1);
  expect(ledger.lookup('4827', days(3))).toMatchObject({ invitation: null, reason: 'EXPIRED' });
  expect(ledger.sweep(days(3))).toBe(1); expect(ledger.sweep(days(4))).toBe(0);
  expect(ledger.create(owner, { code: '4827', label: 'Store B (fixture)' }, days(3)).ok).toBe(true);        // the number is free again
  const b = ledger.lookup('4827', days(3)).invitation.id; expect(ledger.revoke(mgr, b, days(3)).ok).toBe(true); expect(ledger.revoke(emp, b, days(3)).ok).toBe(false);
  expect(ledger.revoke(mgr, b, days(3)).code).toBe('NOT_ACTIVE'); expect(ledger.revoke(owner, 'nope', days(3)).code).toBe('UNKNOWN_INVITATION');
  expect(ledger.lookup('4827', days(3))).toMatchObject({ invitation: null, reason: 'REVOKED' }); expect(ledger.lookup('9999', days(3)).reason).toBe('NO_SUCH_CODE');
  expect(ledger.trail.all().filter(e => e.action === 'invite_expired').length).toBe(1); expect(ledger.trail.verify().ok).toBe(true);
});

test('only the owner and administrators see the full codes; managers see them masked; employees and agents see nothing; suggestions are free and not trivial', () => {
  const { ledger } = world(); ledger.create(owner, { code: '4827', label: 'Store A (fixture)' }, T0);
  expect(ledger.list(owner, T0).invitations[0].code).toBe('4827'); expect(ledger.list(adm, T0).invitations[0].code).toBe('4827');
  expect(ledger.list(mgr, T0).invitations[0].code).toBe('••••'); expect(ledger.list(emp, T0).ok).toBe(false); expect(ledger.list(bot, T0).ok).toBe(false);
  expect(ledger.get('inv-1', T0).code).toBe('••••');
  const s = ledger.suggestCode(4827, T0); expect(s).toMatch(/^\d{4}$/); expect(s).not.toBe('4827'); expect(INV.TRIVIAL(s)).toBe(false);
  expect(ledger.suggestCode(0, T0)).toBe(ledger.suggestCode(0, T0));                                         // deterministic: the engine has no random source
  expect(JSON.stringify(ledger.list(mgr, T0))).not.toContain('4827');
});

test('invitation functions that would print, mail or issue a link, log in or price do not exist', () => {
  const l = INV.createLedger({ gstate: ON });
  for (const name of Object.keys(l)) expect(name).not.toMatch(/link|print|send|email|login|session|token|price|order|checkout|grant/i);
});

// ---- gate and rate limits ----
test('the gate is off by default, off when killed, and off until configured; each answers with a neutral public message', () => {
  const off = world({ flagOn: false }); expect(off.gate.attempt('c1', '4827', T0)).toMatchObject({ ok: false, code: 'FLAG_OFF', public: GATE.PUBLIC.UNAVAILABLE });
  const killed = world({ flagOn: true, killed: true }); expect(killed.gate.attempt('c1', '4827', T0).code).toBe('KILLED');
  const l = INV.createLedger({ gstate: ON }); const unconf = GATE.createGate({ ledger: l, gstate: ON }); expect(unconf.attempt('c1', '4827', T0).code).toBe('UNCONFIGURED');
  expect(GATE.createGate({ gstate: ON, configured: true }).attempt('c1', '4827', T0).code).toBe('UNCONFIGURED');   // no ledger = not configured
  expect(world().gate.attempt('c1', '4827', 'not a time').code).toBe('NEED_TIME');
});

test('a valid code opens a labelled PREVIEW only: placeholders, no price, no session, no token, no account; the public cannot tell wrong from expired or used', () => {
  const w = world(); w.ledger.create(owner, { code: '4827', label: 'Store A (fixture)', ttlDays: 2 }, T0); w.ledger.create(owner, { code: '7315', label: 'Store B (fixture)' }, T0);
  const ok = w.gate.attempt('c1', ' 4827 ', at(1)); expect(ok.ok).toBe(true); expect(ok.view).toBe('WHOLESALE_PREVIEW'); expect(ok.label).toBe(GATE.PREVIEW_LABEL); expect(ok.applicationOpen).toBe(true);
  const json = JSON.stringify(ok); expect(json).toContain('[PRICE — owner decides]'); expect(json).not.toMatch(/\$\s?\d|USD|\d+\.\d{2}/);
  for (const k of Object.keys(ok)) expect(k).not.toMatch(/token|session|cookie|account|login|jwt|auth/i);
  expect(ok.neverGrants).toEqual(expect.arrayContaining(['an account', 'checkout', 'ordering', 'payment terms']));
  expect(ok.preview.placeholders).toBe(true);
  const wrong = w.gate.attempt('c2', '0042', at(1)), expired = w.gate.attempt('c3', '4827', days(3)), malformed = w.gate.attempt('c4', 'abc', at(1));
  expect(wrong.public).toBe(GATE.PUBLIC.REFUSED); expect(expired.public).toBe(GATE.PUBLIC.REFUSED); expect(malformed.public).toBe(GATE.PUBLIC.REFUSED);
  expect(Object.keys(wrong).sort()).toEqual(Object.keys(expired).sort());
  const r = w.ledger.revoke(owner, 'inv-2', at(2)); expect(r.ok).toBe(true); expect(w.gate.attempt('c5', '7315', at(3)).public).toBe(GATE.PUBLIC.REFUSED);
});

test('rate limits: five wrong tries from one client in ten minutes lock that client out for fifteen; a right code is also refused while locked; a good try clears the count', () => {
  const w = world(); w.ledger.create(owner, { code: '4827', label: 'Store A (fixture)' }, T0);
  for (let i = 0; i < 4; i++) expect(w.gate.attempt('c1', '0042', at(i)).code).toBe('REFUSED');
  expect(w.gate.attempt('c1', '4827', at(4)).ok).toBe(true);                                                  // a good try resets this client
  for (let i = 0; i < 4; i++) expect(w.gate.attempt('c1', '0042', at(5 + i)).code).toBe('REFUSED');
  const fifth = w.gate.attempt('c1', '0042', at(9)); expect(fifth.code).toBe('RATE_LIMITED'); expect(fifth.public).toBe(GATE.PUBLIC.TRY_LATER);
  expect(w.gate.attempt('c1', '4827', at(12)).code).toBe('LOCKED_OUT'); expect(w.gate.attempt('c1', '4827', at(23)).code).toBe('LOCKED_OUT');
  expect(w.gate.attempt('c1', '4827', at(25)).ok).toBe(true);                                                 // 15 minutes after the lockout began
  expect(w.gate.attempt('c2', '4827', at(12)).ok).toBe(true);                                                 // another client is not affected
});

test('global limit: blind guessing across many clients triggers a thirty-minute cool-down for everyone, and the owner can see it', () => {
  const w = world(); w.ledger.create(owner, { code: '4827', label: 'Store A (fixture)' }, T0);
  for (let i = 0; i < 29; i++) expect(w.gate.attempt('client-' + i, '0042', at(i)).ok).toBe(false);
  expect(w.gate.status(at(29)).cooldown).toBe(false);
  const last = w.gate.attempt('client-29', '0043', at(29)); expect(last.code).toBe('RATE_LIMITED');
  expect(w.gate.status(at(30)).cooldown).toBe(true);
  expect(w.gate.attempt('fresh', '4827', at(40)).code).toBe('GLOBAL_COOLDOWN');
  expect(w.gate.attempt('fresh', '4827', at(60)).ok).toBe(true);                                              // cool-down (30 min) is over
  expect(w.gate.trail.all().some(e => e.code === 'GLOBAL_COOLDOWN' && /tell the owner/.test(e.detail || ''))).toBe(true);
});

test('the audit trail records every attempt but never the wrong value that was typed, and the chain verifies', () => {
  const w = world(); w.ledger.create(owner, { code: '4827', label: 'Store A (fixture)' }, T0);
  w.gate.attempt('c1', '5931', at(1)); w.gate.attempt('c1', 'hunter2', at(2)); w.gate.attempt('c1', '4827', at(3));
  const all = JSON.stringify(w.gate.trail.all()); expect(all).not.toContain('5931'); expect(all).not.toContain('hunter2');
  expect(w.gate.trail.all().filter(e => e.action === 'gate_wrong').length).toBe(2); expect(w.gate.trail.all().some(e => e.action === 'gate_ok')).toBe(true);
  expect(w.gate.trail.verify().ok).toBe(true);
  for (const name of Object.keys(w.gate)) expect(name).not.toMatch(/login|session|token|order|checkout|price|grant|account/i);
});

// ---- applications ----
test('an application needs an active invitation; submitting consumes it (single use, single store); a second application on the same code is refused', () => {
  const w = world(); const inv = w.ledger.create(owner, { code: '4827', label: 'Store A (fixture)' }, T0).id;
  expect(w.portal.begin(null, T0).code).toBe('INVITE_REQUIRED'); expect(w.portal.begin('inv-99', T0).code).toBe('INVITATION_NOT_ACTIVE');
  const a = w.portal.begin(inv, T0).id, b = w.portal.begin(inv, at(1)).id;                                        // two forms may be opened, only one can be submitted
  expect(w.portal.submit(a, GOOD(), at(2))).toMatchObject({ ok: true, status: 'SUBMITTED_EMAIL_UNVERIFIED' });
  expect(w.ledger.get(inv, at(2)).status).toBe('CONSUMED'); expect(w.ledger.get(inv, at(2)).applicationId).toBe(a);
  expect(w.portal.submit(b, GOOD(), at(3)).code).toBe('INVITATION_NOT_ACTIVE'); expect(w.portal.begin(inv, at(3)).code).toBe('INVITATION_NOT_ACTIVE');
  expect(w.gate.attempt('c1', '4827', at(3)).ok).toBe(false);                                                 // a used code opens nothing
  expect(w.portal.submit(a, GOOD(), at(4)).code).toBe('BAD_STATE');
  const open = world(ON, { allowWithoutInvite: true }); expect(open.portal.begin(null, T0).ok).toBe(true);        // owner decision D21: allowed only when the owner turns it on
});

test('an expired or revoked invitation cannot be submitted', () => {
  const w = world(); const inv = w.ledger.create(owner, { code: '4827', label: 'Store A (fixture)', ttlDays: 1 }, T0).id; const a = w.portal.begin(inv, T0).id;
  expect(w.portal.submit(a, GOOD(), days(2)).code).toBe('INVITATION_NOT_ACTIVE'); expect(w.portal.get(a).status).toBe('DRAFT');
  const inv2 = w.ledger.create(owner, { code: '7315', label: 'Store B (fixture)' }, T0).id; const b = w.portal.begin(inv2, T0).id; w.ledger.revoke(owner, inv2, at(1));
  expect(w.portal.submit(b, GOOD(), at(2)).code).toBe('INVITATION_NOT_ACTIVE');
});

test('the form is validated as untrusted data: required fields, formats, lengths, markup stripped; tax IDs, bank, card, health and passwords refused; privacy and contact permission required', () => {
  expect(APP.validate(GOOD()).ok).toBe(true);
  const bad = (mut) => APP.validate(Object.assign(GOOD(), mut)).problems;
  expect(bad({ businessName: '' })).toContain('MISSING_BUSINESSNAME'); expect(bad({ buyerEmail: 'nope' })).toContain('BAD_EMAIL'); expect(bad({ storeType: 'SHIP' })).toContain('BAD_STORE_TYPE');
  expect(bad({ storeUrl: '', social: '' })).toContain('NEED_STORE_URL_OR_SOCIAL'); expect(bad({ storeUrl: 'http://example.com' })).toContain('BAD_STORE_URL'); expect(bad({ storeUrl: 'javascript:alert(1)' })).toContain('BAD_STORE_URL');
  expect(bad({ storeUrl: '', social: '@examplestore' })).toEqual([]); expect(bad({ notes: 'x'.repeat(501) })).toContain('TOO_LONG_NOTES'); expect(bad({ location: { city: 'Chicago' } })).toContain('MISSING_LOCATION_REGION');
  expect(bad({ privacyNoticeAcknowledged: false })).toContain('PRIVACY_NOTICE_REQUIRED'); expect(bad({ contactConsent: undefined })).toContain('CONTACT_PERMISSION_REQUIRED');
  for (const k of ['taxId', 'einNumber', 'resaleCertificate', 'bankAccount', 'routingNumber', 'cardNumber', 'password', 'ssn', 'healthConditions', 'medicalHistory'])
    expect(APP.validate(Object.assign(GOOD(), { [k]: 'x' })).ok, k).toBe(false);
  expect(APP.validate(Object.assign(GOOD(), { notes: 'call me, card 4111 1111 1111 1111' })).ok).toBe(false);
  const v = APP.validate(Object.assign(GOOD(), { storeName: '<img src=x onerror=alert(1)> Shop', marketingConsent: 'yes' })).values; expect(v.storeName).not.toMatch(/[<>]/); expect(v.marketingConsent).toBe(false);
  expect(APP.validate(null).ok).toBe(false); expect(APP.validate('x').ok).toBe(false); expect(APP.validate(Object.assign(GOOD(), { buyerEmail: 'pat@gmail.example.com' })).values.freeMailAddress).toBe(true);
  expect(APP.validate(Object.assign(GOOD(), { businessName: 'Example Boutique LLC' })).ok).toBe(true);        // "businessName" must not trip the "ssn" guard
  const w = world(); const inv = w.ledger.create(owner, { code: '4827', label: 'Store A (fixture)' }, T0).id; const id = w.portal.begin(inv, T0).id;
  const r = w.portal.submit(id, Object.assign(GOOD(), { taxId: '12-3456789' }), T0); expect(r.code).toBe('INVALID'); expect(w.ledger.get(inv, T0).status).toBe('ACTIVE');   // a refused form does not use up the code
  expect(JSON.stringify(w.portal.trail.all())).not.toContain('12-3456789');
});

test('after submission there is a provisional record only: email verification is a fixture, and there is no account, price, order, session or email', () => {
  const w = world(); const { id } = verified(w, '4827'); const a = w.portal.get(id);
  expect(a.emailVerified).toBe('VERIFIED_FIXTURE'); expect(a.emailVerifiedNote).toMatch(/SIMULATED/);
  expect(a.provisional).toMatchObject({ status: 'PROVISIONAL_NO_ACCESS', accessGranted: false, account: null }); expect(a.provisional.orderRequestDraft).toMatchObject({ status: 'DRAFT_NOT_AN_ORDER', lines: [], pricing: 'NONE' });
  expect(w.portal.simulateEmailVerified(id, T0).code).toBe('BAD_STATE');
  const inv = w.ledger.create(owner, { code: '7315', label: 'Store B (fixture)' }, T0).id; const b = w.portal.begin(inv, T0).id; expect(w.portal.simulateEmailVerified(b, T0).ok).toBe(false);   // not before submission
  for (const name of Object.keys(w.portal)) expect(name).not.toMatch(/login|session|token|order|checkout|price|grant|sendMail|sendEmail|createAccount/i);
  expect(Object.keys(w.queue)).not.toEqual(expect.arrayContaining(['createCompany', 'assignCatalog', 'setPrice']));
  const copy = w.portal.get(id); copy.status = 'HACKED'; copy.values.buyerName = 'X'; expect(w.portal.get(id).status).toBe('EMAIL_VERIFIED'); expect(w.portal.get(id).values.buyerName).toBe('Pat Buyer');
});

test('with the preview off or killed the website side stops too', () => {
  const state = { flagOn: true }; const w = world(null); const w2 = (() => { const l = INV.createLedger({ gstate: () => state }); return { l, p: APP.createPortal({ ledger: l, gstate: () => state }) }; })();
  const inv = w2.l.create(owner, { code: '4827', label: 'Store A (fixture)' }, T0).id; const id = w2.p.begin(inv, T0).id;
  state.killed = true; expect(w2.p.submit(id, GOOD(), T0).code).toBe('KILLED'); expect(w2.p.begin(inv, T0).code).toBe('KILLED');
  state.killed = false; state.flagOn = false; expect(w2.p.submit(id, GOOD(), T0).code).toBe('FLAG_OFF'); expect(w.portal.begin(null, T0).ok).toBe(false);
});

// ---- review queue ----
test('review is human: an application cannot enter review before its email is verified; approval is the owner alone and blocked by flags; the furthest state is "ready for a person to set up in Shopify"', () => {
  const w = world(); const inv = w.ledger.create(owner, { code: '4827', label: 'Store A (fixture)' }, T0).id; const id = w.portal.begin(inv, T0).id; w.portal.submit(id, GOOD(), T0);
  expect(w.queue.startReview(mgr, id, T0).code).toBe('EMAIL_NOT_VERIFIED_OR_BAD_STATE'); expect(w.queue.approve(owner, id, T0).blockers).toEqual(expect.arrayContaining(['NOT_IN_REVIEW', 'EMAIL_NOT_VERIFIED']));
  w.portal.simulateEmailVerified(id, T0);
  expect(w.queue.startReview(emp, id, T0).ok).toBe(false); expect(w.queue.startReview(bot, id, T0).ok).toBe(false); expect(w.queue.startReview(mgr, id, T0).status).toBe('IN_REVIEW');
  expect(w.queue.flag(bot, id, 'POSSIBLE_DUPLICATE', 'looks like an existing store (fixture note)', T0).ok).toBe(true); expect(w.queue.flag(bot, id, 'NOT_A_KIND', 'x', T0).code).toBe('BAD_FLAG');
  expect(w.queue.flag(mgr, id, 'MISSING_INFORMATION', 'allergy list attached', T0).code).toBe('SENSITIVE_TEXT');
  for (const r of [mgr, adm, emp, bot]) expect(w.queue.approve(r, id, T0).ok, r.role).toBe(false);
  expect(w.queue.approve(owner, id, T0)).toMatchObject({ ok: false, code: 'NOT_APPROVABLE', blockers: ['UNRESOLVED_FLAGS'] });
  expect(w.queue.resolveFlag(bot, id, 'f1', 'looked, fine to proceed', T0).ok).toBe(false); expect(w.queue.resolveFlag(mgr, id, 'f1', 'ok', T0).code).toBe('NOTE_REQUIRED');
  expect(w.queue.resolveFlag(mgr, id, 'f1', 'checked by hand, a different store', T0).ok).toBe(true);
  const ap = w.queue.approve(owner, id, at(5)); expect(ap.ok).toBe(true); expect(ap.status).toBe('APPROVED_IN_PRINCIPLE'); expect(ap.note).toMatch(/not an account, a price or an order/);
  expect(w.portal.get(id).decidedBy).toBe('owner-1'); expect(w.portal.get(id).provisional.accessGranted).toBe(false);
  expect(w.queue.approve(owner, id, at(6)).ok).toBe(false);                                                    // cannot approve twice
  // onboarding
  expect(w.queue.setStep(emp, id, 'S1', true, 'confirmed the store exists by phone', at(7)).ok).toBe(false);
  expect(w.queue.setStep(adm, id, 'S1', true, 'ok', at(7)).code).toBe('NOTE_REQUIRED'); expect(w.queue.setStep(adm, id, 'S9', true, 'confirmed by hand', at(7)).code).toBe('UNKNOWN_STEP');
  for (const s of QUE.STEPS.slice(0, 5)) { const r = w.queue.setStep(adm, id, s.id, true, 'done by hand, ' + s.id, at(8)); expect(r.status).toBe('ONBOARDING'); if (s.inShopify) expect(r.note).toMatch(/cannot do or check/); }
  expect(w.queue.setStep(owner, id, 'S6', true, 'invited the buyer by hand', at(9)).status).toBe('READY_FOR_SHOPIFY_ASSIGNMENT');
  expect(w.queue.setStep(owner, id, 'S6', false, '', at(10)).status).toBe('ONBOARDING');
  expect(w.queue.counts().ONBOARDING).toBe(1);
  expect(QUE.STEPS.filter(s => s.inShopify).map(s => s.id)).toEqual(['S4', 'S5', 'S6']); expect(APP.STATUSES.join(' ')).not.toMatch(/ACTIVE|LIVE|PARTNER_ACTIVE|ORDER/);
});

test('request-info and reject are notes for a person: nothing is sent; sensitive text refused; a finished application cannot be rejected', () => {
  const w = world(); const { id } = verified(w, '4827'); w.queue.startReview(mgr, id, T0);
  expect(w.queue.requestInfo(emp, id, 'please confirm your store address', T0).ok).toBe(false); expect(w.queue.requestInfo(mgr, id, 'abc', T0).code).toBe('NOTE_REQUIRED');
  expect(w.queue.requestInfo(mgr, id, 'password: abc12345', T0).code).toBe('SENSITIVE_TEXT');
  const r = w.queue.requestInfo(mgr, id, 'please confirm your store address', T0); expect(r.ok).toBe(true); expect(r.note).toMatch(/dashboard sent nothing/); expect(w.portal.get(id).reviewNotes[0].sent).toBe(false);
  expect(w.queue.approve(owner, id, T0).blockers).toContain('NOT_IN_REVIEW'); expect(w.queue.infoReceived(mgr, id, T0).status).toBe('IN_REVIEW');
  expect(w.queue.reject(mgr, id, 'not a fit for now', T0).ok).toBe(false); const rj = w.queue.reject(adm, id, 'not a fit for now', T0); expect(rj).toMatchObject({ ok: true, status: 'REJECTED' }); expect(rj.note).toMatch(/not told by the dashboard/);
  expect(w.queue.reject(adm, id, 'again please now', T0).code).toBe('BAD_STATE');
  const w2 = world(); const x = verified(w2, '7315'); w2.queue.startReview(mgr, x.id, T0); w2.queue.approve(owner, x.id, T0); for (const s of QUE.STEPS) w2.queue.setStep(adm, x.id, s.id, true, 'done by hand ' + s.id, T0);
  expect(w2.queue.reject(owner, x.id, 'changed our mind', T0).code).toBe('BAD_STATE');
});

test('the audit view is for owner and administrators; every refusal is in the trail; the chain verifies and stays verified after the whole flow', () => {
  const w = world(); const { id } = verified(w, '4827'); w.queue.startReview(emp, id, T0); w.queue.startReview(mgr, id, T0); w.queue.approve(mgr, id, T0); w.gate.attempt('c1', '0042', T0);
  expect(w.queue.auditView(mgr, T0).ok).toBe(false); expect(w.queue.auditView(emp, T0).ok).toBe(false); const v = w.queue.auditView(adm, T0); expect(v.ok).toBe(true); expect(v.chain.ok).toBe(true);
  const kinds = v.entries.map(e => e.action); for (const k of ['invite_created', 'application_started', 'application_submitted', 'email_verified_simulated', 'start_review', 'wp_approve', 'gate_wrong']) expect(kinds, k).toContain(k);
  expect(v.entries.some(e => e.outcome === 'DENIED')).toBe(true); expect(v.entries.every(e => e.externalSideEffect === false)).toBe(true);
  expect(w.queue.trail).toBe(w.ledger.trail);                                                                  // one shared trail for the whole flow
});

test('partner role fixtures describe what Shopify would enforce later; the dashboard grants none of it', () => {
  expect(QUE.PARTNER_ROLES.map(r => r.id)).toEqual(['BUYER', 'COMPANY_LOCATION_ADMIN']);
  for (const r of QUE.PARTNER_ROLES) { expect(r.synthetic).toBe(true); expect(r.dashboardCapabilities).toEqual([]); expect(r.note).toMatch(/Verify the exact B2B permission names in Shopify/); }
  expect(JSON.stringify(QUE.PARTNER_ROLES)).not.toMatch(/\$\s?\d/);
});

test('with the preview off or killed, every staff action is refused', () => {
  const w = world(); const { id } = verified(w, '4827'); const st = { flagOn: false };
  const off = world(st); expect(off.ledger.create(owner, { code: '4827', label: 'Store A' }, T0).code).toBe('FLAG_OFF'); expect(off.queue.list(owner, T0).code).toBe('FLAG_OFF');
  expect(off.queue.auditView(owner, T0).code).toBe('FLAG_OFF'); expect(off.queue.approve(owner, id, T0).ok).toBe(false);
  const k = world({ flagOn: true, killed: true }); expect(k.queue.list(owner, T0).code).toBe('KILLED'); expect(k.ledger.create(owner, { code: '4827', label: 'Store A' }, T0).code).toBe('KILLED');
});

test('the decision board and the owner-decisions document list the same twenty-three decisions in the same words', () => {
  const D = require('../../assets/marketing/he-wp-decisions.js');
  const doc = fs.readFileSync(path.join(__dirname, '../../docs/ops/WP_OWNER_DECISIONS.md'), 'utf8');
  const rows = [...doc.matchAll(/^\| (D\d\d) \| (.*?) \| (.*?) \| (.*?) \|\s*$/gm)].map(m => ({ id: m[1], text: m[2].replace(/\*\*|`/g, ''), who: m[3] }));
  expect(rows.map(r => r.id)).toEqual(D.ITEMS.map(i => i.id)); expect(rows.length).toBe(23);
  for (const r of rows) { const i = D.ITEMS.find(x => x.id === r.id); expect(i.text, r.id).toBe(r.text); expect(i.who, r.id).toBe(r.who); }
});

test('decision board: only the owner closes a decision, with a note; sensitive text refused; print order waits for its four dependencies; all start open', () => {
  const D = require('../../assets/marketing/he-wp-decisions.js'); const b = D.createBoard({ gstate: ON });
  expect(b.summary().counts).toEqual({ OPEN: 23, DECIDED: 0, DEFERRED: 0 }); expect(b.summary().allDecided).toBe(false);
  for (const r of [adm, mgr, emp, bot]) expect(b.setStatus(r, 'D01', 'DECIDED', 'decided after checking the plan', T0).ok, r.role).toBe(false);
  expect(b.setStatus(owner, 'D99', 'DECIDED', 'a long enough note', T0).code).toBe('UNKNOWN_DECISION'); expect(b.setStatus(owner, 'D01', 'MAYBE', 'a long enough note', T0).code).toBe('BAD_STATUS');
  expect(b.setStatus(owner, 'D01', 'DECIDED', 'short', T0).code).toBe('NOTE_REQUIRED'); expect(b.setStatus(owner, 'D01', 'DECIDED', 'card number 4111 1111 1111 1111 noted', T0).code).toBe('SENSITIVE_TEXT');
  expect(b.setStatus(owner, 'D20', 'DECIDED', 'print order decided today', T0)).toMatchObject({ ok: false, code: 'DEPENDS_ON', needs: ['D04', 'D05', 'D14', 'D15'] });
  for (const id of ['D04', 'D05', 'D14', 'D15']) expect(b.setStatus(owner, id, 'DECIDED', 'decided and written down in the notebook', T0).ok).toBe(true);
  expect(b.setStatus(owner, 'D20', 'DECIDED', 'print order decided today', T0).ok).toBe(true); expect(b.setStatus(owner, 'D20', 'OPEN', '', T0).ok).toBe(true); expect(b.summary().counts.OPEN).toBe(19);
  expect(b.trail.verify().ok).toBe(true); expect(b.setStatus(owner, 'D01', 'DECIDED', 'decided after checking the plan', T0).ok).toBe(true);
  expect(D.createBoard({ gstate: { flagOn: false } }).setStatus(owner, 'D01', 'DECIDED', 'decided after checking the plan', T0).code).toBe('FLAG_OFF');
});

test('the Wholesale Partner Portal engines hold no network, storage, clock, randomness, markup-injection or Shopify/Supabase code (static scan)', () => {
  const dirp = path.join(__dirname, '../../assets/marketing');
  const files = fs.readdirSync(dirp).filter(f => /^he-wp-.*\.js$/.test(f) && f !== 'he-wp-ui.js');
  expect(files.length).toBeGreaterThanOrEqual(5);
  const banned = [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /\bnew\s+Function\b/, /\beval\s*\(/, /document\.write/, /\.innerHTML\b/, /localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /Date\.now\s*\(/, /new\s+Date\s*\(\s*\)/, /Math\.random/, /crypto\./, /shopify\.com/i, /supabase/i, /\bmailto:/i];
  for (const f of files) { const src = fs.readFileSync(path.join(dirp, f), 'utf8').replace(/\/\/.*$/gm, ''); for (const re of banned) expect(re.test(src), f + ' contains ' + re).toBe(false); }
});
