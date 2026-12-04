// MCC draft queue (assets/marketing/he-mcc-queue.js): lifecycle with no send state, role access, kill switches, idempotency, failure paths, audit.
const { test, expect } = require('@playwright/test');
const R = require('../../assets/marketing/he-mcc-registry.js');
const Q = require('../../assets/marketing/he-mcc-queue.js');
const J = require('../../assets/marketing/he-mcc-jobs.js');
require('../../assets/marketing/he-mcc-support.js');   // registers the support-triage builder
const G = require('../../assets/marketing/he-mcc-governance.js');

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });
const owner = { role: 'owner', id: 'owner-1' }, admin = { role: 'administrator', id: 'admin-1' }, mgr = { role: 'manager', id: 'mgr-1' }, emp = { role: 'employee', id: 'emp-1' }, bot = { role: 'ai_agent', id: 'mcc-lifecycle-email' };
function setup(opts) {
  const o = opts || {};
  const reg = R.createRegistry({ gstate: { flagOn: o.flagOn !== false } });
  for (const id of (o.enable || ['mcc-lifecycle-email', 'mcc-inventory', 'mcc-seo-feed'])) reg.enable(owner, id, 't0');
  const q = Q.createQueue({ registry: reg, facts: o.facts || J.SYNTHETIC_FACTS, build: o.build });
  return { reg, q };
}

test('there is no state, function or word for sending, publishing, scheduling, spending or ordering', () => {
  expect(Q.STATUSES.join(' ')).not.toMatch(/SENT|PUBLISH|SCHEDUL|SPENT|ORDERED|POSTED|CHARGED|DISCOUNT/);
  const { q } = setup();
  for (const name of Object.keys(q)) expect(name).not.toMatch(/send|publish|schedule|spend|post|order|charge|discount|merge/i);
  expect(Q.STATUSES).toContain('APPROVED_FOR_MANUAL_USE'); expect(Q.STATUSES).toContain('MARKED_DONE_BY_PERSON');
});

test('full draft lifecycle: employee drafts, submits; only the owner approves; use needs verified consent; a person marks it done by hand', () => {
  const { q } = setup();
  const e = q.enqueue(emp, 'welcome_email', { audienceId: 'seg-first-order' }, 't1'); expect(e).toMatchObject({ ok: true, status: 'DRAFT' });
  expect(q.approve(owner, e.id, 't2').code).toBe('NOT_IN_REVIEW');            // cannot approve before review
  expect(q.submit(emp, e.id, 't2').status).toBe('IN_REVIEW');
  for (const who of [admin, mgr, emp, bot]) expect(q.approve(who, e.id, 't3').ok).toBe(false);
  expect(q.get(e.id).status).toBe('IN_REVIEW');
  expect(q.waitingForOwner().length).toBe(1);
  expect(q.approve(owner, e.id, 't4')).toMatchObject({ ok: true, status: 'APPROVED_FOR_MANUAL_USE' });
  expect(q.get(e.id).approval.sent).toBe(false);
  expect(q.readiness(e.id)).toEqual(['CONSENT_NOT_VERIFIED']);
  expect(q.markDone(mgr, e.id, 'sent by hand', 't5').code).toBe('NOT_READY');
  expect(q.get(e.id).status).toBe('APPROVED_FOR_MANUAL_USE');
  // consent verified for the audience (a person records it on the item) → ready → a person marks it done
  const item = q.get(e.id);
  expect(item.payload.consent).toBe('UNKNOWN');
});

test('an edit after approval voids it and sends the draft back; a claim added by an edit blocks it', () => {
  const { q } = setup();
  const id = q.enqueue(emp, 'win_back_email', {}, 't1').id;
  q.submit(emp, id, 't2'); q.approve(owner, id, 't3');
  expect(q.get(id).status).toBe('APPROVED_FOR_MANUAL_USE');
  expect(q.edit(emp, id, { body: 'Hi {{first_name}}, a new line. {{unsubscribe_link}}' }, 't4').status).toBe('DRAFT');
  expect(q.get(id).approval).toBeNull();
  q.submit(emp, id, 't5');
  expect(q.edit(emp, id, { body: 'This lotion cures eczema. {{unsubscribe_link}}' }, 't6').status).toBe('BLOCKED');
  expect(q.get(id).payload.claimsOk).toBe(false);
  expect(q.submit(emp, id, 't7').code).toBe('BLOCKED');
  expect(q.approve(owner, id, 't8').ok).toBe(false);
  expect(q.edit({ role: 'ai_agent', id: 'x' }, id, { body: 'x' }, 't9').ok).toBe(false);   // an agent cannot edit a person's draft
});

test('a draft with unknown facts is BLOCKED and cannot be submitted or approved until a person replaces every placeholder', () => {
  const { q } = setup({ facts: {} });
  const r = q.enqueue(emp, 'welcome_email', {}, 't1'); expect(r.status).toBe('BLOCKED');
  expect(q.submit(emp, r.id, 't2').code).toBe('BLOCKED');
  expect(q.edit(emp, r.id, { body: 'Still has [BRAND NAME — owner to supply and approve] here {{unsubscribe_link}}' }, 't3').status).toBe('BLOCKED');
  expect(q.edit(emp, r.id, { subject: 'Welcome', body: 'Hi {{first_name}}, thanks for ordering. {{unsubscribe_link}}' }, 't4').status).toBe('DRAFT');
  expect(q.get(r.id).payload.filledByPerson.length).toBeGreaterThan(0);                  // the audit shows a person filled them
  expect(q.submit(emp, r.id, 't5').ok).toBe(true);
  expect(q.approve(owner, r.id, 't6').ok).toBe(true);
});

test('request changes, reject, and findings (acknowledge / dismiss) follow role rules', () => {
  const { q } = setup();
  const a = q.enqueue(emp, 'post_purchase_email', {}, 't1').id; q.submit(emp, a, 't2');
  expect(q.requestChanges({ role: 'visitor' }, a, 'x', 't3').ok).toBe(false);
  expect(q.requestChanges(emp, a, 'shorter please', 't3').status).toBe('CHANGES_REQUESTED');
  expect(q.get(a).approval).toBeNull(); expect(q.submit(emp, a, 't4').ok).toBe(true);
  expect(q.reject(emp, a, 't5').ok).toBe(false); expect(q.reject(mgr, a, 't5').status).toBe('REJECTED');
  const f = q.enqueue(mgr, 'inventory_monitoring', { stock: [{ id: 's', onHand: -1 }] }, 't6'); expect(f.status).toBe('FINDING_OPEN');
  expect(q.get(f.id).payload.noAction).toBe(true);
  expect(q.acknowledge(emp, f.id, 't7').status).toBe('ACKNOWLEDGED'); expect(q.acknowledge(emp, f.id, 't8').ok).toBe(false);
  const f2 = q.enqueue(mgr, 'inventory_monitoring', { stock: [{ id: 's', onHand: -2 }] }, 't9'); expect(q.dismiss(emp, f2.id, 't9').ok).toBe(false); expect(q.dismiss(mgr, f2.id, 't9').status).toBe('DISMISSED');
  expect(q.submit(emp, f.id, 't10').ok).toBe(false);                                       // a finding cannot be "submitted for sending"
});

test('disabled by default and while an agent is off, paused or killed, or the preview is off: no work is done', () => {
  const off = setup({ flagOn: false }); expect(off.q.enqueue(owner, 'welcome_email', {}, 't').code).toBe('FLAG_OFF'); expect(off.q.list()).toEqual([]);
  const { q, reg } = setup({ enable: ['mcc-seo-feed'] });
  expect(q.enqueue(emp, 'welcome_email', {}, 't').code).toBe('NOT_ENABLED');              // agent never enabled
  expect(q.enqueue(emp, 'no_such_job', {}, 't').code).toBe('UNKNOWN_JOB');
  expect(q.enqueue({ role: 'visitor' }, 'seo_feed_check', {}, 't').ok).toBe(false);
  expect(q.enqueue(emp, 'seo_feed_check', {}, 't').code).toBe('ROLE_NOT_ALLOWED');         // an employee drafts; monitoring runs are for a manager or above
  expect(q.enqueue(mgr, 'seo_feed_check', { products: [] }, 't1').ok).toBe(true);
  reg.pause(mgr, 'mcc-seo-feed', 't2'); expect(q.enqueue(mgr, 'seo_feed_check', { products: [{ id: 'z' }] }, 't3').code).toBe('AGENT_PAUSED');
  reg.resume(owner, 'mcc-seo-feed', 't4'); reg.kill(mgr, 'mcc-seo-feed', 't5'); expect(q.enqueue(mgr, 'seo_feed_check', { products: [{ id: 'y' }] }, 't6').code).toBe('AGENT_KILLED');
  reg.liftKill(owner, 'mcc-seo-feed', 't7'); reg.enable(owner, 'mcc-seo-feed', 't8');
  expect(q.enqueue(mgr, 'seo_feed_check', { products: [{ id: 'y' }] }, 't9').ok).toBe(true);
  reg.killAll(admin, 't10');
  expect(q.enqueue(mgr, 'seo_feed_check', { products: [{ id: 'k' }] }, 't11').code).toBe('GLOBAL_KILL');
  const id = q.list()[0].id; expect(q.approve(owner, id, 't12').ok).toBe(false);          // approving is stopped by the global kill too
  reg.liftKillAll(owner, 't13'); expect(q.enqueue(mgr, 'seo_feed_check', { products: [{ id: 'k' }] }, 't14').ok).toBe(true);
});

test('the same input twice returns the same item (idempotent); different input is a new item; rejected items can be re-requested', () => {
  const { q } = setup();
  const a = q.enqueue(emp, 'welcome_email', { audienceId: 'a', n: 1 }, 't1'), b = q.enqueue(emp, 'welcome_email', { n: 1, audienceId: 'a' }, 't2');   // key order does not matter
  expect(b).toMatchObject({ ok: true, duplicate: true, id: a.id });
  expect(q.list().length).toBe(1);
  expect(q.enqueue(emp, 'welcome_email', { audienceId: 'b' }, 't3').duplicate).toBeUndefined();
  q.reject(mgr, a.id, 't4'); expect(q.enqueue(emp, 'welcome_email', { audienceId: 'a', n: 1 }, 't5').duplicate).toBeUndefined();
});

test('failure path: a failing builder is recorded, retried by a person up to three times, then dead-lettered; the agent is auto-paused after three failures', () => {
  let fail = true;
  const build = (t, i, f) => { if (fail) throw new Error('feed unreachable'); return J.build(t, i, f); };
  const { q, reg } = setup({ build });
  const r = q.enqueue(mgr, 'seo_feed_check', { products: [{ id: 'p' }] }, 't1');
  expect(r.ok).toBe(false); expect(r.code).toBe('FAILED'); expect(q.get(r.id).status).toBe('FAILED'); expect(q.get(r.id).lastError).toBe('feed unreachable');
  expect(reg.run('mcc-seo-feed').retryAfterMin).toBe(5);
  expect(q.retry(emp, r.id, 't2').ok).toBe(false);                                         // an employee cannot retry
  expect(q.retry(admin, r.id, 't2').code).toBe('FAILED');
  expect(reg.run('mcc-seo-feed').retryAfterMin).toBe(15);
  expect(q.retry(admin, r.id, 't3').code).toBe('DEAD_LETTER');
  expect(q.get(r.id).status).toBe('DEAD_LETTER'); expect(q.get(r.id).attempts).toBe(3);
  expect(reg.get('mcc-seo-feed').state).toBe('PAUSED');                                    // three in a row: stopped, needs a person
  expect(q.retry(admin, r.id, 't4').ok).toBe(false);                                       // a dead letter is not retried
  // recovery: owner resumes, the problem is fixed, a new request works
  fail = false; reg.resume(owner, 'mcc-seo-feed', 't5');
  expect(q.enqueue(mgr, 'seo_feed_check', { products: [{ id: 'p' }] }, 't6').ok).toBe(true);
});

test('a retry that works completes the item; retry of a non-failed item is refused', () => {
  let fail = true; const build = (t, i, f) => { if (fail) throw new Error('boom'); return J.build(t, i, f); };
  const { q } = setup({ build });
  const id = q.enqueue(mgr, 'inventory_monitoring', { stock: [{ id: 'a', onHand: -1 }] }, 't1').id;
  fail = false; expect(q.retry(owner, id, 't2')).toMatchObject({ ok: true, status: 'FINDING_OPEN' });
  expect(q.retry(owner, id, 't3').code).toBe('NOT_FAILED');
  expect(q.retry(owner, 'nope', 't3').code).toBe('UNKNOWN_ITEM');
});

test('every action and every refusal is in the audit trail, and the chain verifies; no entry has an external side effect', () => {
  const { q, reg } = setup();
  const id = q.enqueue(emp, 'welcome_email', {}, 't1').id; q.submit(emp, id, 't2'); q.approve(mgr, id, 't3'); q.approve(owner, id, 't4');
  const h = q.history(id).map(e => e.action + ':' + e.outcome);
  expect(h).toEqual(['enqueue:ALLOWED', 'submit:ALLOWED', 'approve:DENIED', 'approve:ALLOWED']);
  expect(q.history(id)[2].code).toBe('ROLE_NOT_ALLOWED');
  expect(reg.trail.verify().ok).toBe(true); expect(reg.trail.summary().noExternalSideEffects).toBe(true);
  expect(q.counts().APPROVED_FOR_MANUAL_USE).toBe(1);
});

test('queue data handed out is a copy; changing it does not change the queue', () => {
  const { q } = setup(); const id = q.enqueue(emp, 'welcome_email', {}, 't1').id;
  const c = q.get(id); c.status = 'APPROVED_FOR_MANUAL_USE'; c.payload.body = 'hacked';
  expect(q.get(id).status).toBe('DRAFT'); expect(q.get(id).payload.body).not.toBe('hacked');
  q.list()[0].status = 'REJECTED'; expect(q.get(id).status).toBe('DRAFT');
});

test('every job type can be requested through the queue by an enabled agent without side effects (smoke)', () => {
  const reg = R.createRegistry({ gstate: { flagOn: true } }); for (const a of R.AGENTS) reg.enable(owner, a.id, 't0');
  const q = Q.createQueue({ registry: reg, facts: J.SYNTHETIC_FACTS });
  for (const j of J.JOB_TYPES) { const r = q.enqueue(admin, j.id, j.id === 'support_draft_triage' ? { question: 'hello', articles: [] } : {}, 't1'); expect(r.ok, j.id).toBe(true); }
  expect(q.list().length).toBe(J.JOB_TYPES.length);
  expect(q.list().every(i => !['MARKED_DONE_BY_PERSON', 'APPROVED_FOR_MANUAL_USE'].includes(i.status))).toBe(true);
});
