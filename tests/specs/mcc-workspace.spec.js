// MCC content library + calendar, audiences, attribution placeholders and the launch gate.
const { test, expect } = require('@playwright/test');
const C = require('../../assets/marketing/he-mcc-content.js');
const AU = require('../../assets/marketing/he-mcc-audience.js');
const AT = require('../../assets/marketing/he-mcc-attribution.js');
const RD = require('../../assets/marketing/he-mcc-readiness.js');
const A = require('../../assets/marketing/he-mcc-audit.js');
const G = require('../../assets/marketing/he-mcc-governance.js');

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });
const ON = { flagOn: true };
const owner = { role: 'owner', id: 'owner-1' }, mgr = { role: 'manager', id: 'm' }, emp = { role: 'employee', id: 'e' }, bot = { role: 'ai_agent', id: 'a' };
const ws = (trail) => C.createWorkspace({ gstate: ON, trail });
const good = (o) => Object.assign({ type: 'post', channel: 'organic_social', title: 'A calm post', subject: '', body: 'A short, friendly note about our lotion.' }, o || {});

// ---- library ----
test('library: add, claim-check, placeholder-block, edit voids approval, approval is the owner\'s', () => {
  const w = ws(); const a = w.addItem(emp, good(), 't1');
  expect(a).toMatchObject({ ok: true, status: 'DRAFT' });
  expect(w.addItem(emp, good({ body: 'This heals eczema' }), 't').status).toBe('BLOCKED');
  expect(w.addItem(emp, good({ body: 'Hello [BRAND NAME — owner to supply and approve]' }), 't').status).toBe('BLOCKED');
  expect(w.addItem(emp, good({ type: 'nope' }), 't').code).toBe('BAD_TYPE'); expect(w.addItem(emp, good({ channel: 'carrier-pigeon' }), 't').code).toBe('BAD_CHANNEL'); expect(w.addItem(emp, good({ title: ' ' }), 't').code).toBe('NO_TITLE');
  expect(w.addItem(bot, good(), 't').ok).toBe(true);                                       // an agent may draft
  expect(w.approveItem(owner, a.id, 't').code).toBe('NOT_IN_REVIEW');
  expect(w.submitItem(emp, a.id, 't').status).toBe('IN_REVIEW');
  for (const r of [mgr, emp, bot]) expect(w.approveItem(r, a.id, 't').ok).toBe(false);
  expect(w.approveItem(owner, a.id, 't').ok).toBe(true); expect(w.item(a.id).status).toBe('APPROVED_FOR_MANUAL_USE');
  expect(w.approvalValid(a.id).valid).toBe(true);
  w.editItem(emp, a.id, { body: 'Changed' }, 't'); expect(w.item(a.id).status).toBe('DRAFT'); expect(w.item(a.id).approval).toBeNull();
  expect(w.editItem(bot, a.id, { body: 'x' }, 't').ok).toBe(false);                         // an agent cannot edit a person's item
  expect(w.editItem(emp, a.id, { body: 'It cures acne' }, 't').status).toBe('BLOCKED');
  expect(w.archiveItem(emp, a.id, 't').ok).toBe(false); expect(w.archiveItem(mgr, a.id, 't').ok).toBe(true);
});

test('library: filters, counts and search; data returned is a copy', () => {
  const w = ws(); w.addItem(emp, good({ tags: ['winter'] }), 't'); w.addItem(emp, good({ type: 'email', channel: 'email', title: 'Welcome mail', body: 'Hi there', tags: ['lifecycle'] }), 't');
  expect(w.items({ type: 'email' }).length).toBe(1); expect(w.items({ tag: 'winter' }).length).toBe(1); expect(w.items({ q: 'welcome' }).length).toBe(1); expect(w.items({ channel: 'search' }).length).toBe(0);
  expect(w.itemCounts().DRAFT).toBe(2);
  w.items()[0].title = 'hacked'; expect(w.items()[0].title).not.toBe('hacked');
});

test('library: disabled preview does nothing; every allowed and denied step is audited', () => {
  expect(C.createWorkspace({ gstate: { flagOn: false } }).addItem(owner, good(), 't').code).toBe('FLAG_OFF');
  const trail = A.createTrail(); const w = ws(trail);
  w.addItem(emp, good(), 't1'); w.approveItem(emp, 'item-1', 't2'); w.addItem({ role: 'visitor' }, good(), 't3');
  expect(trail.all().map(e => e.outcome)).toEqual(['ALLOWED', 'DENIED', 'DENIED']); expect(trail.verify().ok).toBe(true);
});

test('importing a queue draft copies it into the library with its blocks intact', () => {
  const w = ws();
  const blocked = w.importQueueItem(emp, { id: 'q-9', kind: 'DRAFT', jobType: 'welcome_email', payload: { subject: 'Hi', body: 'Hi [BRAND NAME — owner to supply and approve]', channel: 'email', unknownFacts: ['brandName'], consentRequired: true, consent: 'UNKNOWN', facts: [] } }, 't');
  expect(blocked.status).toBe('BLOCKED'); expect(w.item(blocked.id).jobId).toBe('q-9'); expect(w.item(blocked.id).consentRequired).toBe(true);
  expect(w.importQueueItem(emp, { id: 'q-1', kind: 'FINDING', payload: {} }, 't').code).toBe('NOT_A_DRAFT');
});

// ---- calendar ----
test('calendar: dates are real dates; slots are notes of what a person plans, never schedules; nothing runs on a timer', () => {
  const w = ws();
  expect(C.validDate('2026-12-24')).toBe(true); expect(C.validDate('2026-02-30')).toBe(false); expect(C.validDate('12/24/2026')).toBe(false); expect(C.validDate(null)).toBe(false);
  expect(w.addSlot(emp, { date: '2026-02-30', channel: 'email' }, 't').code).toBe('BAD_DATE');
  expect(w.addSlot(emp, { date: '2026-12-20', channel: 'smoke-signal' }, 't').code).toBe('BAD_CHANNEL');
  expect(w.addSlot(emp, { date: '2026-12-20', channel: 'email', itemId: 'ghost' }, 't').code).toBe('UNKNOWN_ITEM');
  const s = w.addSlot(emp, { date: '2026-12-20', channel: 'email', topic: 'Care tips' }, 't'); expect(s.ok).toBe(true);
  expect(w.slot(s.id).status).toBe('PLANNED');
  expect(Object.keys(w).join(' ')).not.toMatch(/publish|send|schedule|post(?!Item)|run/i);
  expect(w.addSlot({ role: 'visitor' }, { date: '2026-12-20', channel: 'email' }, 't').ok).toBe(false);
});

test('a slot is ready only when its item is approved, unblocked, consent-verified, and the date has not passed; only then can a person mark it done', () => {
  const w = ws();
  const it = w.addItem(emp, good({ type: 'email', channel: 'email', title: 'Mail', body: 'Hi {{first_name}} {{unsubscribe_link}}', consentRequired: true, consent: 'UNKNOWN' }), 't').id;
  const s = w.addSlot(emp, { date: '2026-12-20', channel: 'email', itemId: it }, 't').id;
  expect(w.blockers(s, '2026-12-10')).toEqual(['ITEM_NOT_APPROVED']);
  w.submitItem(emp, it, 't'); w.approveItem(owner, it, 't');
  expect(w.blockers(s, '2026-12-10')).toEqual(['CONSENT_NOT_VERIFIED']);
  expect(w.markSlotDone(mgr, s, 'sent by hand', 't').code).toBe('NOT_READY');
  const noItem = w.addSlot(emp, { date: '2026-12-21', channel: 'website' }, 't').id; expect(w.blockers(noItem, '2026-12-10')).toEqual(['NO_ITEM']);
  const w2 = ws(); const it2 = w2.addItem(emp, good(), 't').id; const s2 = w2.addSlot(emp, { date: '2026-12-20', channel: 'organic_social', itemId: it2 }, 't').id;
  w2.submitItem(emp, it2, 't'); w2.approveItem(owner, it2, 't');
  expect(w2.blockers(s2, '2026-12-10')).toEqual([]); expect(w2.blockers(s2, '2026-12-21')).toEqual(['DATE_PASSED']);
  expect(w2.markSlotDone(emp, s2, 'x', 't').ok).toBe(false);                             // an employee cannot record it
  expect(w2.markSlotDone(mgr, s2, 'posted by hand', '2026-12-10').ok).toBe(true); expect(w2.slot(s2).status).toBe('DONE_BY_PERSON');
  expect(w2.moveSlot(emp, s2, '2026-12-22', 't').ok).toBe(false);                         // a finished slot is closed
  // editing an approved item re-blocks its slot
  const w3 = ws(); const i3 = w3.addItem(emp, good(), 't').id; const s3 = w3.addSlot(emp, { date: '2026-12-20', channel: 'organic_social', itemId: i3 }, 't').id; w3.submitItem(emp, i3, 't'); w3.approveItem(owner, i3, 't');
  w3.editItem(emp, i3, { body: 'edited' }, 't'); expect(w3.blockers(s3, '2026-12-10')).toEqual(['ITEM_NOT_APPROVED']);
  // a global kill blocks use
  const gs = { flagOn: true, globalKill: false }; const w4 = C.createWorkspace({ gstate: () => gs }); const i4 = w4.addItem(emp, good(), 't').id; const s4 = w4.addSlot(emp, { date: '2026-12-20', channel: 'organic_social', itemId: i4 }, 't').id;
  w4.submitItem(emp, i4, 't'); w4.approveItem(owner, i4, 't'); gs.globalKill = true; expect(w4.blockers(s4, '2026-12-10')).toContain('GLOBAL_KILL');
});

test('calendar conflicts: a proposed one-per-channel-per-day limit raises a conflict but never blocks or moves anything; month view groups by day', () => {
  const w = ws(); w.addSlot(emp, { date: '2026-12-20', channel: 'email' }, 't'); w.addSlot(emp, { date: '2026-12-20', channel: 'email' }, 't'); w.addSlot(emp, { date: '2026-12-20', channel: 'website' }, 't'); const c = w.addSlot(emp, { date: '2027-01-05', channel: 'email' }, 't').id;
  expect(w.conflicts().length).toBe(1); expect(w.conflicts()[0]).toMatchObject({ date: '2026-12-20', channel: 'email', limit: 1 }); expect(w.conflicts(2)).toEqual([]);
  expect(w.slots().length).toBe(4);
  const m = w.month('2026-12'); expect(m.map(d => d.date)).toEqual(['2026-12-20']); expect(m[0].slots.length).toBe(3);
  w.cancelSlot(mgr, c, 't'); expect(w.month('2027-01')).toEqual([]); expect(w.month('bad')).toBeNull();
  expect(C.DEFAULT_MAX_PER_CHANNEL_PER_DAY).toBe(1);
});

// ---- audiences ----
test('audience definitions: rules only; people, emails, phones, counts and health-based segments are refused; suppression is mandatory', () => {
  for (const t of AU.TEMPLATES) { const d = AU.fromTemplate(t.key); expect(AU.validate(d).ok, t.key).toBe(true); expect(d.size).toBe('UNKNOWN'); expect(d.status).toBe('DEFINITION_ONLY'); expect(d.minSize).toBeNull(); AU.REQUIRED_SUPPRESSION.forEach(s => expect(d.suppression).toContain(s)); }
  const base = AU.fromTemplate('repeat');
  const bad = (patch, code) => expect(AU.validate(Object.assign({}, base, patch)).problems, code).toContain(code);
  bad({ description: 'send to jane@example.com' }, 'CONTAINS_EMAIL_ADDRESS'); bad({ description: 'call 312 555 0100' }, 'CONTAINS_PHONE_NUMBER'); bad({ size: 1200 }, 'SIZE_MUST_BE_UNKNOWN');
  bad({ suppression: ['UNSUBSCRIBED'] }, 'SUPPRESSION_INCOMPLETE'); bad({ name: 'People with eczema' }, 'SENSITIVE_HEALTH_SEGMENT'); bad({ description: 'pregnant customers' }, 'SENSITIVE_HEALTH_SEGMENT');
  bad({ kind: 'EVERYONE' }, 'BAD_KIND'); bad({ consentNeeded: 'WHATEVER' }, 'BAD_CONSENT'); bad({ name: ' ' }, 'NO_NAME'); bad({ customers: ['a'] }, 'CONTAINS_PEOPLE_FIELD_CUSTOMERS'); bad({ recipients: [] }, 'CONTAINS_PEOPLE_FIELD_RECIPIENTS');
  expect(AU.fromTemplate('nope')).toBeNull(); expect(AU.validate(null).ok).toBe(false);
});

test('audience store: approval bound to the definition; eligibility lists everything still missing; roles enforced; everything audited', () => {
  const trail = A.createTrail(); const st = AU.createStore({ gstate: ON, trail });
  const id = st.add(emp, AU.fromTemplate('first-order'), 't1').id;
  expect(st.add(emp, AU.fromTemplate('first-order'), 't2').code).toBe('DUPLICATE_ID');
  expect(st.add(emp, Object.assign(AU.fromTemplate('lapsed'), { id: 'x', description: 'a@example.com' }), 't').code).toBe('INVALID');
  expect(st.approve(mgr, id, 't').ok).toBe(false); expect(st.isApproved(id)).toBe(false);
  expect(st.eligibilityGate(id, {}).sort()).toEqual(['DEFINITION_NOT_APPROVED', 'MINIMUM_SIZE_NOT_DECIDED', 'NO_CONSENT_SOURCE', 'NO_SUPPRESSION_LIST_SOURCE', 'SIZE_UNKNOWN_NO_DATA_SOURCE']);
  expect(st.approve(owner, id, 't').ok).toBe(true); expect(st.isApproved(id)).toBe(true);
  expect(st.eligibilityGate(id, { consentSource: 'shopify marketing consent', suppressionSource: 'unsubscribe list' }).sort()).toEqual(['MINIMUM_SIZE_NOT_DECIDED', 'SIZE_UNKNOWN_NO_DATA_SOURCE']);   // the gate never reaches empty without a real data source
  expect(st.edit(emp, id, { minSize: 50 }, 't').ok).toBe(true); expect(st.isApproved(id)).toBe(false);   // an edit voids approval
  expect(st.edit(emp, id, { description: 'text mom@x.example.com' }, 't').code).toBe('INVALID');
  expect(st.edit(bot, id, { minSize: 5 }, 't').ok).toBe(false);
  expect(st.describe(id)).toMatch(/Size: unknown/);
  expect(trail.verify().ok).toBe(true); expect(AU.createStore({ gstate: { flagOn: false } }).add(owner, AU.fromTemplate('repeat'), 't').code).toBe('FLAG_OFF');
  expect(st.get('nope')).toBeNull();
  const wh = st.add(emp, AU.fromTemplate('wholesale'), 't').id; expect(st.eligibilityGate(wh, {})).not.toContain('NO_CONSENT_SOURCE');
});

// ---- attribution ----
test('tracking links: plain https only, a channel and campaign are required, everything lower-case, nothing opened or sent', () => {
  const ok = AT.buildLink({ base: 'https://example.com/shop', channel: 'email', campaign: 'Winter Welcome', content: 'Hero Image' });
  expect(ok.url).toBe('https://example.com/shop?utm_source=email&utm_medium=email&utm_campaign=winter-welcome&utm_content=hero-image'); expect(ok.note).toMatch(/Nothing was opened/);
  expect(AT.buildLink({ base: 'http://example.com', channel: 'email', campaign: 'x' }).code).toBe('BAD_BASE');
  expect(AT.buildLink({ base: 'https://example.com/?a=1', channel: 'email', campaign: 'x' }).code).toBe('BAD_BASE');
  expect(AT.buildLink({ base: 'javascript:alert(1)', channel: 'email', campaign: 'x' }).code).toBe('BAD_BASE');
  expect(AT.buildLink({ base: 'https://example.com', channel: 'carrier', campaign: 'x' }).code).toBe('BAD_CHANNEL');
  expect(AT.buildLink({ base: 'https://example.com', channel: 'email', campaign: '  ' }).code).toBe('BAD_CAMPAIGN');
  expect(AT.buildLink({ base: 'https://example.com', channel: 'paid_social', campaign: 'a', source: 'Some Network' }).url).toContain('utm_source=some-network&utm_medium=paid_social');
  expect(AT.validateLink(ok.url).ok).toBe(true);
  expect(AT.validateLink('https://example.com/?utm_source=Email&utm_medium=email&utm_campaign=x').problems).toContain('NOT_LOWERCASE_SOURCE');
  expect(AT.validateLink('https://example.com/').problems).toEqual(['MISSING_SOURCE', 'MISSING_MEDIUM', 'MISSING_CAMPAIGN']);
  expect(AT.validateLink('not a url').ok).toBe(false);
  expect(AT.slug('  Hello World.  ')).toBe('hello-world');
});

test('scorecards: UNKNOWN without a source; typed-in numbers are SUPPLIED_BY_PERSON; ratios need a positive denominator; nothing is ever ACTUAL', () => {
  const none = AT.scorecard(null); expect(none.allUnknown).toBe(true); expect(none.rows.every(r => r.revenue === 'UNKNOWN' && r.roas === 'UNKNOWN' && r.conversionRate === 'UNKNOWN')).toBe(true);
  expect(AT.scorecard({ figures: { email: { sessions: 100, orders: 5 } } }).allUnknown).toBe(true);                        // numbers without a named source stay UNKNOWN
  const s = AT.scorecard({ source: 'owner typed from a report', figures: { email: { sessions: 200, orders: 10, revenue: 500, spend: 100 }, search: { sessions: 0, orders: 3, revenue: 90, spend: 0 }, sms: { sessions: -5, orders: 'many' } } });
  const email = s.rows.find(r => r.channel === 'email'), search = s.rows.find(r => r.channel === 'search'), sms = s.rows.find(r => r.channel === 'sms');
  expect(email.label).toBe('SUPPLIED_BY_PERSON'); expect(email.conversionRate).toBe(0.05); expect(email.roas).toBe(5);
  expect(search.conversionRate).toBe('UNKNOWN'); expect(search.roas).toBe('UNKNOWN');                                    // zero denominators are not "0%"
  expect(sms.sessions).toBe('UNKNOWN'); expect(sms.orders).toBe('UNKNOWN');
  expect(JSON.stringify(s)).not.toMatch(/"ACTUAL"/);
  expect(AT.INTEGRATIONS.length).toBeGreaterThanOrEqual(8); expect(AT.INTEGRATIONS.every(i => i.status === 'UNCONFIGURED' && i.ownerStep.length > 20)).toBe(true);
});

// ---- launch gate ----
test('launch gate: twenty gates, all open, every one names who decides and what it blocks; only the owner closes one, with evidence', () => {
  expect(RD.GATES.length).toBe(20);
  for (const g of RD.GATES) { expect(g.status).not.toBe('DONE'); expect(g.who.length).toBeGreaterThan(3); expect(g.needs.length).toBeGreaterThan(15); expect(g.blocks.length).toBeGreaterThan(3); expect(g.evidence).toBeNull(); }
  const sm = RD.summary(); expect(sm.canGoLive).toBe(false); expect(sm.open).toBe(20); expect(sm.counts.DONE).toBe(0);
  const trail = A.createTrail(); const b = RD.createBoard({ gstate: ON, trail });
  for (const r of [mgr, emp, bot, { role: 'administrator' }]) expect(b.setStatus(r, 'G14', 'DONE', 'tried the kill switch in the preview', 't').ok).toBe(false);
  expect(b.setStatus(owner, 'G14', 'DONE', 'ok', 't').code).toBe('NO_EVIDENCE');
  expect(b.setStatus(owner, 'G14', 'DONE', 'tried it in a private window on Dec 4', 't').ok).toBe(true);
  expect(b.setStatus(owner, 'G99', 'DONE', 'whatever evidence text', 't').code).toBe('UNKNOWN_GATE'); expect(b.setStatus(owner, 'G14', 'WRONG', 'x', 't').code).toBe('BAD_STATUS');
  expect(b.summary().counts.DONE).toBe(1); expect(b.summary().canGoLive).toBe(false);
  expect(b.ownerDecisions().length).toBeGreaterThan(5); expect(b.providerSteps().every(x => x.status === 'PROVIDER_REQUIRED')).toBe(true);
  expect(trail.verify().ok).toBe(true); expect(trail.all().filter(e => e.outcome === 'DENIED').length).toBeGreaterThanOrEqual(4);
  expect(RD.createBoard({ gstate: { flagOn: false } }).setStatus(owner, 'G14', 'DONE', 'evidence text here', 't').code).toBe('FLAG_OFF');
  expect(RD.NOT_BUILT.length).toBeGreaterThanOrEqual(9);
  expect(RD.GATES.map(g => g.area)).toEqual(expect.arrayContaining(['Facts', 'Claims', 'Offers', 'Legal copy', 'Sending', 'Consent', 'Storage', 'Recovery', 'Release']));
});
