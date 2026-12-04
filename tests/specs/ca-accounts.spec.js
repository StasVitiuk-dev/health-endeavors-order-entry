// Customer Accounts (CA) dashboard foundation: policy, sensitive-data guard, masked lookup, reveal, access log, consent, duplicates, checklist.
const { test, expect } = require('@playwright/test');
const fs = require('fs'); const path = require('path');
const P = require('../../assets/marketing/he-ca-policy.js');
const D = require('../../assets/marketing/he-ca-directory.js');
const CO = require('../../assets/marketing/he-ca-consent.js');
const DU = require('../../assets/marketing/he-ca-duplicates.js');
const CL = require('../../assets/marketing/he-ca-checklist.js');

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });
const ON = { flagOn: true };
const owner = { role: 'owner', id: 'owner-1' }, adm = { role: 'administrator', id: 'adm-1' }, mgr = { role: 'manager', id: 'mgr-1' }, emp = { role: 'employee', id: 'emp-1' }, bot = { role: 'ai_agent', id: 'bot-1' };
const dir = (st) => D.createDirectory({ gstate: st || ON });
const q = (by, value, reason) => ({ by, value, reason: reason || 'ORDER_QUESTION' });

test('disabled by default: with the preview off nothing works for any role', () => {
  expect(P.policy.defaults().flagOn).toBe(false);
  const d = dir({ flagOn: false });
  for (const r of [owner, adm, mgr, emp, bot]) expect(d.lookup(r, q('email', 'avery.stone@example.com'), 't').code).toBe('FLAG_OFF');
  expect(d.reveal(owner, 'SYN-gid-1001', 'email', 'OTHER_SUPPORT', 't').code).toBe('FLAG_OFF');
  expect(d.accessLog(owner, 't').code).toBe('FLAG_OFF');
  expect(D.createDirectory().lookup(owner, q('email', 'a@example.com'), 't').code).toBe('FLAG_OFF');                         // no state given: still off
});

test('actions that must never exist are refused for every role, even the owner, and the code has no such function', () => {
  for (const a of ['edit_customer', 'merge_customers', 'delete_customer', 'export_customers', 'send_message', 'change_consent', 'create_login', 'reset_password', 'impersonate_customer', 'list_all_customers', 'store_health_data', 'connect_shopify', 'read_production'])
    for (const r of P.policy.ROLES) expect(P.policy.authorize({ role: r }, a, ON).code, a).toBe('FORBIDDEN_ACTION');
  for (const mod of [D.createDirectory(), DU.createEscalations(), CO.createRequests({}), CL.createBoard({})])
    for (const name of Object.keys(mod)) expect(name).not.toMatch(/^(edit|merge|delete|remove|export|send|resetPassword|createLogin|impersonate|listAll|connect|change)/i);
  expect(Object.keys(DU)).not.toContain('merge');
});

test('role access: staff look up masked; only owner and administrator reveal or read the access log; an agent looks up nothing', () => {
  const d = dir(); const ok = q('email', 'avery.stone@example.com');
  for (const r of [owner, adm, mgr, emp]) expect(d.lookup(r, ok, 't').ok).toBe(true);
  expect(d.lookup(bot, ok, 't').code).toBe('ROLE_NOT_ALLOWED'); expect(d.lookup({ role: 'visitor' }, ok, 't').code).toBe('UNKNOWN_ROLE'); expect(d.lookup(null, ok, 't').ok).toBe(false);
  for (const r of [mgr, emp, bot]) { expect(d.reveal(r, 'SYN-gid-1001', 'email', 'OTHER_SUPPORT', 't').code).toBe('ROLE_NOT_ALLOWED'); expect(d.accessLog(r, 't').code).toBe('ROLE_NOT_ALLOWED'); }
  expect(d.reveal(adm, 'SYN-gid-1001', 'email', 'OTHER_SUPPORT', 't').ok).toBe(true); expect(d.accessLog(owner, 't').ok).toBe(true);
});

test('lookup is precise: a reason and an exact query are required; no wildcards, partial names, short emails or "list everyone"', () => {
  const d = dir(); const e = emp;
  expect(d.lookup(e, { by: 'email', value: 'avery.stone@example.com' }, 't').code).toBe('REASON_REQUIRED');
  expect(d.lookup(e, q('email', 'avery.stone@example.com', 'CURIOSITY'), 't').code).toBe('REASON_REQUIRED');
  expect(d.lookup(e, q('email', 'avery'), 't').code).toBe('FULL_EMAIL_REQUIRED'); expect(d.lookup(e, q('email', '*@example.com'), 't').code).toBe('NO_WILDCARDS');
  expect(d.lookup(e, q('email', '%@example.com'), 't').code).toBe('NO_WILDCARDS');
  expect(d.lookup(e, q('name', 'Avery'), 't').code).toBe('FULL_NAME_REQUIRED'); expect(d.lookup(e, q('name', 'Av St'), 't').ok).toBe(true);   // two-letter parts are the floor, and it must match exactly
  expect(d.lookup(e, q('name', 'Av St'), 't').count).toBe(0);
  expect(d.lookup(e, q('name', 'Avery Stone'), 't').count).toBe(1); expect(d.lookup(e, q('name', 'avery stone'), 't').count).toBe(1);
  expect(d.lookup(e, q('orderNumber', '1017'), 't').count).toBe(1); expect(d.lookup(e, q('orderNumber', 'SYN-#1017'), 't').count).toBe(1);
  expect(d.lookup(e, q('shopifyId', 'SYN-gid-1004'), 't').count).toBe(1);
  expect(d.lookup(e, q('shopifyId', 'SYN-gid-10*'), 't').code).toBe('NO_WILDCARDS');
  expect(d.lookup(e, q('phone', '555'), 't').code).toBe('BAD_FIELD'); expect(d.lookup(e, null, 't').code).toBe('REASON_REQUIRED');
  expect(d.lookup(e, { by: 'email', value: 'x@y.example.net', reason: 'OTHER_SUPPORT' }, 't').count).toBe(0);                  // a miss is a normal answer
  const many = D.createDirectory({ gstate: ON, records: Array.from({ length: 7 }, (_, i) => Object.assign(JSON.parse(JSON.stringify(D.FIXTURES[0])), { shopifyCustomerId: 'SYN-gid-9' + i })) });
  const r = many.lookup(e, q('email', 'avery.stone@example.com'), 't'); expect(r.count).toBe(7); expect(r.results).toEqual([]); expect(r.note).toMatch(/narrow/i);
  expect(D.MAX_RESULTS).toBe(5);
});

test('results are masked; the raw email, phone and last name never appear in a lookup result', () => {
  const r = dir().lookup(emp, q('email', 'avery.stone@example.com'), 't').results[0]; const text = JSON.stringify(r);
  expect(r.name).toBe('Avery S.'); expect(r.email).toBe('a***@example.com'); expect(r.phone).toBe('***-***-1001');
  expect(text).not.toContain('avery.stone'); expect(text).not.toContain('555 010'); expect(text).not.toContain('Stone');
  expect(r.synthetic).toBe(true); expect(r.orders.length).toBe(2); expect(r.note).toMatch(/source of truth/);
  expect(P.maskEmail('x')).toBe('***'); expect(P.maskPhone('12')).toBe('***'); expect(P.maskName('', '')).toBe('—'); expect(P.maskName('Zed', null)).toBe('Zed');
});

test('a guest is a normal customer: found, shown with orders, never flagged as a problem', () => {
  const r = dir().lookup(emp, q('email', 'blair.nguyen@example.com'), 't').results[0];
  expect(r.isGuest).toBe(true); expect(r.accountState).toBe('GUEST_ONLY'); expect(r.orders.length).toBe(1); expect(JSON.stringify(r)).not.toMatch(/problem|missing account|no account found/i);
});

test('reveal needs the owner or an administrator, a field, a known reason and a real customer; it is logged', () => {
  const d = dir();
  expect(d.reveal(owner, 'SYN-gid-1001', 'ssn', 'OTHER_SUPPORT', 't').code).toBe('BAD_FIELD'); expect(d.reveal(owner, 'SYN-gid-1001', 'email', 'because', 't').code).toBe('REASON_REQUIRED'); expect(d.reveal(owner, 'SYN-gid-0000', 'email', 'OTHER_SUPPORT', 't').code).toBe('NOT_FOUND');
  const r = d.reveal(owner, 'SYN-gid-1001', 'phone', 'ACCOUNT_ACCESS_HELP', '2026-12-03T10:05:00Z'); expect(r.ok).toBe(true); expect(r.value).toBe('+1 555 010 1001');
  const log = d.accessLog(adm, 't').entries; expect(log.some(e => e.action === 'ca_reveal' && e.outcome === 'ALLOWED' && /field=phone/.test(e.detail))).toBe(true);
});

test('every lookup, reveal and refusal is in a verifying audit trail that never holds a full email or the raw phone', () => {
  const d = dir();
  d.lookup(emp, q('email', 'avery.stone@example.com'), '2026-12-03T10:00:00Z'); d.lookup(bot, q('email', 'avery.stone@example.com'), '2026-12-03T10:01:00Z'); d.lookup(emp, q('email', 'avery'), '2026-12-03T10:02:00Z'); d.reveal(mgr, 'SYN-gid-1001', 'email', 'OTHER_SUPPORT', '2026-12-03T10:03:00Z');
  const all = d.trail.all(); expect(all.length).toBe(4); expect(d.trail.verify().ok).toBe(true); expect(all.map(e => e.outcome)).toEqual(['ALLOWED', 'DENIED', 'DENIED', 'DENIED']);
  const text = JSON.stringify(all); expect(text).not.toContain('avery.stone@'); expect(text).not.toContain('555 010'); expect(text).toContain('a***@example.com');
  const s = d.accessLog(owner, 't').summary; expect(s).toEqual({ lookups: 1, reveals: 0, refused: 3 });
});

test('the access log flags one person looking up an unusual number of customers in one hour (proposed limit)', () => {
  const d = dir(); expect(D.LOOKUP_ALERT_PER_HOUR).toBe(20);
  for (let i = 0; i < 21; i++) d.lookup(emp, q('shopifyId', 'SYN-gid-100' + (1 + (i % 8)), 'ORDER_QUESTION'), '2026-12-03T10:' + String(i).padStart(2, '0') + ':00Z');
  d.lookup(mgr, q('email', 'devon.park@example.com'), '2026-12-03T10:30:00Z');
  const a = d.accessLog(owner, 't').alerts; expect(a.length).toBe(1); expect(a[0]).toMatchObject({ actor: 'emp-1', lookups: 21 });
});

test('sensitive data guard: passwords, tokens, card numbers, ID numbers, date of birth and any health information are refused', () => {
  const bad = (o, reason) => expect(P.scanRecord(o).map(x => x.reason), JSON.stringify(o)).toContain(reason);
  bad({ password: 'x' }, 'FORBIDDEN_FIELD'); bad({ accessToken: 'abc' }, 'FORBIDDEN_FIELD'); bad({ cardNumber: '4111111111111111' }, 'FORBIDDEN_FIELD'); bad({ dob: '1990-01-01' }, 'FORBIDDEN_FIELD');
  bad({ skinType: 'dry' }, 'FORBIDDEN_FIELD'); bad({ allergies: [] }, 'FORBIDDEN_FIELD'); bad({ healthQuestionnaire: {} }, 'FORBIDDEN_FIELD'); bad({ medicalHistory: 'x' }, 'FORBIDDEN_FIELD'); bad({ pregnant: true }, 'FORBIDDEN_FIELD');
  bad({ note: 'customer has eczema and sensitive skin' }, 'HEALTH_INFORMATION'); bad({ note: 'allergic reaction last week' }, 'HEALTH_INFORMATION'); bad({ note: 'called the doctor' }, 'HEALTH_INFORMATION');
  bad({ note: 'paid with 4111 1111 1111 1111' }, 'CARD_NUMBER'); bad({ n: 4111111111111111 }, 'CARD_NUMBER'); bad({ note: 'her token ' + ['shp', 'at_abcdef123456'].join('') }, 'SECRET_OR_PASSWORD'); bad({ note: 'password: hunter2' }, 'SECRET_OR_PASSWORD'); bad({ h: 'Bearer abcdefgh12345' }, 'SECRET_OR_PASSWORD');
  bad({ deep: { list: [{ medication: 'x' }] } }, 'FORBIDDEN_FIELD');
  expect(P.scanRecord({ note: 'asked about her order SYN-#1017; refund approved', phone: '+1 555 010 1001' })).toEqual([]);
  expect(P.luhn('4111111111111111')).toBe(true); expect(P.luhn('4111111111111112')).toBe(false);
  expect(P.isClean(D.FIXTURES)).toBe(true);                                                                              // the fixtures themselves are clean
});

test('the directory refuses a record with forbidden data or one that is not a synthetic fixture', () => {
  const rec = JSON.parse(JSON.stringify(D.FIXTURES[0]));
  expect(() => D.createDirectory({ records: [Object.assign({}, rec, { skinConcern: 'dryness' })] })).toThrow(/forbidden data/);
  expect(() => D.createDirectory({ records: [Object.assign({}, rec, { notes: 'she has eczema' })] })).toThrow(/forbidden data/);
  expect(() => D.createDirectory({ records: [Object.assign({}, rec, { synthetic: false })] })).toThrow(/synthetic/);
  expect(() => D.createDirectory({ records: [Object.assign({}, rec, { synthetic: undefined })] })).toThrow(/synthetic/);
});

test('kill switch: while engaged every lookup, reveal and log read is refused, status stays readable, only the owner lifts it', () => {
  const pol = P.policy; let s = Object.assign(pol.defaults(), ON); const cur = () => s; const d = D.createDirectory({ gstate: cur });
  expect(d.lookup(emp, q('email', 'avery.stone@example.com'), 't').ok).toBe(true);
  s = pol.kill(s, mgr, 't').state; for (const r of [owner, adm, mgr, emp]) expect(d.lookup(r, q('email', 'avery.stone@example.com'), 't').code).toBe('KILLED');
  expect(d.reveal(owner, 'SYN-gid-1001', 'email', 'OTHER_SUPPORT', 't').code).toBe('KILLED'); expect(d.accessLog(owner, 't').code).toBe('KILLED');
  expect(pol.authorize(emp, 'view_status', s).allowed).toBe(true); expect(pol.lift(s, adm).result.allowed).toBe(false);
  s = pol.lift(s, owner).state; expect(d.lookup(emp, q('email', 'avery.stone@example.com'), 't').ok).toBe(true);
});

// ---- consent ----
test('consent view: UNKNOWN is shown as UNKNOWN and means "may not market"; having an account is not consent; a guest is not a refusal', () => {
  const by = (id) => D.FIXTURES.find(p => p.shopifyCustomerId === 'SYN-gid-' + id);
  expect(CO.view(by(1002)).map(v => v.state)).toEqual(['UNKNOWN', 'UNKNOWN']); expect(CO.mayMarket(by(1002), 'email')).toEqual({ allowed: false, reason: 'no consent record: treated as NOT allowed' });
  expect(by(1006).accountState).toBe('ACCOUNT_ACTIVE'); expect(CO.mayMarket(by(1006), 'email').allowed).toBe(false);   // an active account without a record
  expect(CO.mayMarket(by(1005), 'email').allowed).toBe(true); expect(by(1005).accountState).toBe('GUEST_ONLY');       // a guest who subscribed
  expect(CO.mayMarket(by(1003), 'email')).toEqual({ allowed: false, reason: 'the customer unsubscribed: never market' });
  expect(CO.mayMarket(by(1004), 'sms').allowed).toBe(true); expect(CO.mayMarket(by(1004), 'fax').allowed).toBe(false);
  expect(CO.view({}).every(v => v.state === 'UNKNOWN' && v.source === 'no record')).toBe(true); expect(CO.view(null).length).toBe(2);
  expect(CO.view({ consent: { email: { state: 'SUBSCRIBED' } } })[0].stale).toBe(true);                               // subscribed with no date is flagged
  expect(CO.view({ consent: { email: { state: 'MAYBE' } } })[0].state).toBe('UNKNOWN');
  expect(CO.strictest(['SUBSCRIBED', 'UNSUBSCRIBED'])).toBe('UNSUBSCRIBED'); expect(CO.strictest(['SUBSCRIBED', 'UNKNOWN'])).toBe('UNKNOWN'); expect(CO.strictest(['SUBSCRIBED', 'SUBSCRIBED'])).toBe('SUBSCRIBED'); expect(CO.strictest([])).toBe('SUBSCRIBED');
});

test('consent changes are only requests for a person to make in Shopify; subscribing needs a written reference; nothing in the profile changes', () => {
  const rq = CO.createRequests({ gstate: ON }); const before = JSON.stringify(D.FIXTURES);
  expect(rq.request(emp, 'SYN-gid-1002', 'email', 'UNSUBSCRIBED', '', 't').ok).toBe(true);                               // unsubscribing is easy
  expect(rq.request(emp, 'SYN-gid-1002', 'email', 'SUBSCRIBED', 'she said yes', 't').code).toBe('WRITTEN_REFERENCE_REQUIRED');
  expect(rq.request(emp, 'SYN-gid-1002', 'email', 'SUBSCRIBED', 'customer asked in writing: support ticket reference 4411', 't').ok).toBe(true);
  expect(rq.request(emp, 'SYN-gid-1002', 'fax', 'SUBSCRIBED', 'x'.repeat(20), 't').code).toBe('BAD_CHANNEL'); expect(rq.request(emp, 'SYN-gid-1002', 'email', 'MAYBE', 'x'.repeat(20), 't').code).toBe('BAD_STATE');
  expect(rq.request(emp, 'SYN-gid-1002', 'email', 'UNSUBSCRIBED', 'she has eczema and asked to stop', 't').code).toBe('SENSITIVE_TEXT');
  expect(rq.request(bot, 'SYN-gid-1002', 'email', 'UNSUBSCRIBED', '', 't').code).toBe('ROLE_NOT_ALLOWED'); expect(CO.createRequests({ gstate: { flagOn: false } }).request(owner, 'x', 'email', 'UNSUBSCRIBED', '', 't').code).toBe('FLAG_OFF');
  expect(rq.all().length).toBe(2); expect(rq.all()[0].note).toMatch(/A request only/); expect(JSON.stringify(D.FIXTURES)).toBe(before); expect(rq.trail.verify().ok).toBe(true);
});

// ---- duplicates ----
test('duplicates are detected with reasons and confidence; nothing is merged and the originals are not touched', () => {
  const before = JSON.stringify(D.FIXTURES); const profiles = dir().maskedProfiles(mgr, 't').profiles; const g = DU.detect(profiles);
  expect(g.map(x => x.profileIds.join(','))).toEqual(['SYN-gid-1005,SYN-gid-1006', 'SYN-gid-1007,SYN-gid-1008']);
  expect(g[0].reasons).toContain('SAME_EMAIL'); expect(g[0].confidence).toBe('HIGH'); expect(g[1].reasons).toEqual(expect.arrayContaining(['EMAIL_PLUS_VARIANT', 'SAME_PHONE']));
  expect(DU.detect([])).toEqual([]); expect(DU.detect(null)).toEqual([]);
  expect(DU.detect([{ shopifyCustomerId: 'a', email: 'x@y.example.com', first: 'A', last: 'B', phone: '12' }, { shopifyCustomerId: 'b', email: 'z@y.example.com', first: 'C', last: 'D', phone: '34' }])).toEqual([]);
  expect(JSON.stringify(D.FIXTURES)).toBe(before);
  expect(DU.advisedConsent(profiles.filter(p => ['SYN-gid-1005', 'SYN-gid-1006'].includes(p.shopifyCustomerId)))).toEqual({ email: 'UNKNOWN', sms: 'UNKNOWN' });
  expect(DU.advisedConsent(profiles.filter(p => ['SYN-gid-1004'].includes(p.shopifyCustomerId))).email).toBe('SUBSCRIBED');
  expect(DU.STEPS.join(' ')).toMatch(/STRICTER consent/); expect(DU.STEPS.join(' ')).toMatch(/Do not message the customer/);
});

test('an AI agent may only flag candidates from the masked list; it cannot look customers up; only people escalate, acknowledge and resolve', () => {
  const d = dir(); expect(d.maskedProfiles(bot, 't').ok).toBe(true); expect(d.maskedProfiles(emp, 't').ok).toBe(false); expect(d.maskedProfiles(emp, 't').code).toBe('ROLE_NOT_ALLOWED');
  const ex = DU.createEscalations({ gstate: ON }); const g = DU.detect(d.maskedProfiles(mgr, 't').profiles)[0];
  expect(ex.open(bot, g, 'x', 't').ok).toBe(false); const o = ex.open(emp, g, 'looks like the same person', 't'); expect(o.ok).toBe(true);
  expect(ex.open(emp, g, 'again', 't')).toMatchObject({ ok: true, duplicate: true, id: o.id });                          // one open escalation per group
  expect(ex.open(emp, { id: 'x', profileIds: ['a'] }, '', 't').code).toBe('BAD_GROUP'); expect(ex.open(emp, g, 'customer has eczema', 't').code).toBe('SENSITIVE_TEXT');
  expect(ex.acknowledge(emp, o.id, 't').ok).toBe(false); expect(ex.acknowledge(mgr, o.id, 't').ok).toBe(true); expect(ex.acknowledge(mgr, o.id, 't').code).toBe('BAD_STATE');
  expect(ex.resolve(mgr, o.id, 'merged it in Shopify today', 't').ok).toBe(false); expect(ex.resolve(adm, o.id, 'done', 't').code).toBe('NOTE_REQUIRED'); expect(ex.resolve(adm, o.id, 'password: abc12345 merged', 't').code).toBe('SENSITIVE_TEXT');
  const r = ex.resolve(adm, o.id, 'merged in Shopify, kept stricter consent', 't'); expect(r.ok).toBe(true); expect(r.note).toMatch(/did not check/); expect(ex.get(o.id).status).toBe('RESOLVED_BY_PERSON');
  expect(ex.counts().RESOLVED_BY_PERSON).toBe(1); expect(ex.get(o.id).steps.length).toBe(DU.STEPS.length); expect(ex.trail.verify().ok).toBe(true);
  const ex2 = DU.createEscalations({ gstate: ON }); const e2 = ex2.open(emp, g, 'n', 't').id; expect(ex2.dismiss(mgr, e2, 't').ok).toBe(false); expect(ex2.dismiss(owner, e2, 't').ok).toBe(true); expect(ex2.get(e2).status).toBe('DISMISSED_NOT_DUPLICATE');
  const e3 = ex2.open(emp, g, 'n', 't'); expect(e3.duplicate).toBeUndefined();                                            // a dismissed group may be raised again
  expect(DU.createEscalations({ gstate: { flagOn: false } }).open(owner, g, 'n', 't').code).toBe('FLAG_OFF');
  expect(ex.get('nope')).toBeNull();
});

// ---- checklist ----
test('owner checklist: sixteen items, none done, guest checkout and no-health rules present; only the owner closes one, with evidence', () => {
  expect(CL.ITEMS.length).toBe(16); expect(CL.ITEMS.every(i => i.status !== 'DONE' && i.verifyInShopify === true && i.evidence === null)).toBe(true);
  const txt = CL.ITEMS.map(i => i.label).join(' | '); expect(txt).toMatch(/guest checkout stays on/i); expect(txt).toMatch(/no health questionnaire/i); expect(txt).toMatch(/optional \(never required\)/i);
  const trail = require('../../assets/marketing/he-mcc-audit.js').createTrail(); const b = CL.createBoard({ gstate: ON, trail });
  for (const r of [adm, mgr, emp, bot]) expect(b.setStatus(r, 'C01', 'DONE', 'decided on Dec 5 in writing', 't').ok).toBe(false);
  expect(b.setStatus(owner, 'C01', 'DONE', 'ok', 't').code).toBe('NO_EVIDENCE'); expect(b.setStatus(owner, 'C99', 'DONE', 'long enough text', 't').code).toBe('UNKNOWN_ITEM'); expect(b.setStatus(owner, 'C01', 'WRONG', 'x', 't').code).toBe('BAD_STATUS');
  expect(b.setStatus(owner, 'C01', 'DONE', 'decided on Dec 5 in writing', 't').ok).toBe(true); expect(b.summary().counts.DONE).toBe(1); expect(b.summary().ready).toBe(false);
  expect(CL.createBoard({ gstate: { flagOn: false } }).setStatus(owner, 'C01', 'DONE', 'evidence text here', 't').code).toBe('FLAG_OFF'); expect(trail.verify().ok).toBe(true);
});

test('the owner checklist and its document list the same sixteen items', () => {
  const doc = fs.readFileSync(path.join(__dirname, '../../docs/ops/CA_SHOPIFY_OWNER_CHECKLIST.md'), 'utf8');
  const ids = [...new Set([...doc.matchAll(/\bC(\d\d)\b/g)].map(m => 'C' + m[1]))].sort();
  expect(ids).toEqual(CL.ITEMS.map(i => i.id).sort()); expect(ids.length).toBe(16);
});

test('the Customer Accounts engines hold no network, storage, clock or markup-injection code (static scan)', () => {
  const dirp = path.join(__dirname, '../../assets/marketing');
  const files = fs.readdirSync(dirp).filter(f => /^he-(ca|preview)-.*\.js$/.test(f) && f !== 'he-ca-ui.js');
  expect(files.length).toBeGreaterThanOrEqual(6);
  const banned = [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /\bnew\s+Function\b/, /\beval\s*\(/, /document\.write/, /\.innerHTML\b/, /localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /Date\.now\s*\(/, /new\s+Date\s*\(\s*\)/, /Math\.random/, /shopify\.com/i, /supabase/i];
  for (const f of files) { const src = fs.readFileSync(path.join(dirp, f), 'utf8').replace(/\/\/.*$/gm, ''); for (const re of banned) expect(re.test(src), f + ' contains ' + re).toBe(false); }
});
