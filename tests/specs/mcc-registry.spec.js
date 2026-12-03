// MCC governed agent registry (assets/marketing/he-mcc-registry.js): fourteen helpers, all OFF, draft/monitor/classify/recommend only.
const { test, expect } = require('@playwright/test');
const R = require('../../assets/marketing/he-mcc-registry.js');
const G = require('../../assets/marketing/he-mcc-governance.js');

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });
const who = (role, id) => ({ role, id: id || role + '-1' });
const fresh = (on) => R.createRegistry({ gstate: { flagOn: on !== false } });
const clone = () => JSON.parse(JSON.stringify(R.AGENTS));

test('fourteen agents, every one OFF by default, with every required field, and the registry passes its own safety check', () => {
  expect(R.AGENTS.length).toBe(14);
  expect(R.assertSafe()).toBe(true);
  const ids = new Set();
  for (const a of R.AGENTS) {
    ids.add(a.id);
    expect(a.state).toBe('OFF');
    for (const f of ['name', 'purpose', 'owner', 'approvalGate', 'providerNeeds']) expect(String(a[f]).length).toBeGreaterThanOrEqual(5);
    expect(a.reads.length).toBeGreaterThan(0); expect(a.produces.length).toBeGreaterThan(0); expect(a.jobTypes.length).toBeGreaterThan(0);
    expect(a.schedule.active).toBe(false); expect(a.schedule.cadence).toBe('MANUAL_ONLY'); expect(a.schedule.note).toMatch(/owner decision/);
    expect(['TEMPLATE_ONLY', 'UNCONFIGURED']).toContain(a.provider);
    for (const c of a.caps) expect(R.SAFE_CAPS).toContain(c);
    for (const p of a.produces) expect(R.OUTPUTS).toContain(p);
    for (const r of a.reads) expect(R.INPUTS).toContain(r);
  }
  expect(ids.size).toBe(14);
  // the fifteen job types the owner named are all covered by some agent
  const jobs = new Set(R.AGENTS.flatMap(a => a.jobTypes));
  for (const j of ['content_calendar', 'campaign_planning', 'welcome_email', 'abandoned_cart_email', 'post_purchase_email', 'win_back_email', 'seo_feed_check',
    'review_ugc_triage', 'attribution_analysis', 'support_draft_triage', 'launch_readiness', 'order_sync_monitoring', 'inventory_monitoring',
    'customer_notification_drafts', 'backup_recovery_monitoring']) expect(jobs.has(j), j).toBe(true);
});

test('agents that make drafts need an owner approval gate; monitors only produce findings for a person', () => {
  for (const a of R.AGENTS) {
    if (a.produces.includes('DRAFT')) expect(a.approvalGate).toBe('OWNER_APPROVAL_BEFORE_ANY_USE');
    else expect(a.approvalGate).toBe('FINDINGS_ONLY_A_PERSON_DECIDES');
  }
});

test('assertSafe throws for every way an agent could be made unsafe', () => {
  const bad = (fn, re) => { const l = clone(); fn(l[0]); expect(() => R.assertSafe(l)).toThrow(re); };
  bad(a => { a.state = 'ENABLED_DRAFT_ONLY'; }, /not OFF/);
  bad(a => { a.caps.push('send'); }, /capability beyond/);
  bad(a => { a.caps.push('approve'); }, /capability beyond/);
  bad(a => { a.caps = ['publish']; }, /capability beyond/);
  bad(a => { a.produces.push('SEND'); }, /permitted outputs|forbidden output/);
  bad(a => { a.produces = ['SPEND']; }, /permitted outputs|forbidden output/);
  bad(a => { a.reads.push('LIVE_CUSTOMER_DATABASE'); }, /permitted inputs/);
  bad(a => { a.schedule.active = true; }, /schedule is running/);
  bad(a => { a.schedule.cadence = 'EVERY_15_MIN'; }, /schedule is running/);
  bad(a => { a.provider = 'OPENAI_LIVE'; }, /provider/);
  bad(a => { a.owner = ''; }, /missing owner/);
  bad(a => { a.purpose = ' '; }, /missing purpose/);
  bad(a => { a.approvalGate = 'NONE'; }, /approval gate/);
  bad(a => { a.jobTypes = []; }, /job types/);
  bad(a => { a.produces = ['DRAFT']; a.approvalGate = 'FINDINGS_ONLY_A_PERSON_DECIDES'; }, /owner approval gate/);
  const dup = clone(); dup[1].id = dup[0].id; expect(() => R.assertSafe(dup)).toThrow(/duplicate/);
  expect(() => R.createRegistry({ agents: dup })).toThrow(/unsafe/);
});

test('disabled by default: with the preview off nothing can be enabled and health reads DISABLED', () => {
  const reg = fresh(false);
  const r = reg.enable(who('owner'), 'mcc-seo-feed', 't');
  expect(r.ok).toBe(false); expect(r.code).toBe('FLAG_OFF');
  expect(reg.get('mcc-seo-feed').state).toBe('OFF');
  expect(reg.health('mcc-seo-feed')).toBe('DISABLED');
  expect(R.createRegistry().gstate().flagOn).toBe(false);
});

test('role access to enable / pause / resume / kill / lift', () => {
  const reg = fresh();
  for (const role of ['administrator', 'manager', 'employee', 'ai_agent']) expect(reg.enable(who(role), 'mcc-seo-feed', 't').code).toBe('ROLE_NOT_ALLOWED');
  expect(reg.get('mcc-seo-feed').state).toBe('OFF');
  expect(reg.enable(who('owner'), 'mcc-seo-feed', 't').ok).toBe(true);
  expect(reg.get('mcc-seo-feed').state).toBe('ENABLED_DRAFT_ONLY');
  expect(reg.enable(who('owner'), 'mcc-seo-feed', 't').code).toBe('ALREADY');
  // an agent cannot enable, pause or resume itself, nor kill or un-kill
  const self = { id: 'mcc-seo-feed', role: 'ai_agent' };
  for (const f of ['enable', 'pause', 'resume', 'kill', 'liftKill']) expect(reg[f](self, 'mcc-seo-feed', 't').ok).toBe(false);
  expect(reg.get('mcc-seo-feed').state).toBe('ENABLED_DRAFT_ONLY');
  // an employee cannot pause; a manager can pause but not resume; the owner resumes
  expect(reg.pause(who('employee'), 'mcc-seo-feed', 't').ok).toBe(false);
  expect(reg.pause(who('manager'), 'mcc-seo-feed', 't', 'looks odd').ok).toBe(true);
  expect(reg.get('mcc-seo-feed').state).toBe('PAUSED');
  expect(reg.resume(who('manager'), 'mcc-seo-feed', 't').ok).toBe(false);
  expect(reg.resume(who('owner'), 'mcc-seo-feed', 't').ok).toBe(true);
  // kill: any senior role; lift: owner only, and lifting returns to OFF (not enabled)
  expect(reg.kill(who('administrator'), 'mcc-seo-feed', 't').ok).toBe(true);
  expect(reg.get('mcc-seo-feed').state).toBe('KILLED');
  expect(reg.enable(who('owner'), 'mcc-seo-feed', 't').code).toBe('KILLED');
  expect(reg.liftKill(who('administrator'), 'mcc-seo-feed', 't').ok).toBe(false);
  expect(reg.liftKill(who('owner'), 'mcc-seo-feed', 't').ok).toBe(true);
  expect(reg.get('mcc-seo-feed').state).toBe('OFF');
  expect(reg.enable(who('owner'), 'nope', 't').code).toBe('UNKNOWN_AGENT');
  expect(reg.pause(who('owner'), 'mcc-inventory', 't').code).toBe('NOT_ENABLED');      // cannot pause what is not enabled
});

test('a run is refused unless the agent is enabled, and the global and per-agent kill switches stop it before any work', () => {
  const reg = fresh();
  expect(reg.recordRun('mcc-inventory', { ok: true }, 't').code).toBe('NOT_ENABLED');
  reg.enable(who('owner'), 'mcc-inventory', 't'); reg.enable(who('owner'), 'mcc-seo-feed', 't');
  expect(reg.recordRun('mcc-inventory', { ok: true }, 't').ok).toBe(true);
  expect(reg.health('mcc-inventory')).toBe('OK');
  reg.kill(who('manager'), 'mcc-inventory', 't');
  expect(reg.recordRun('mcc-inventory', { ok: true }, 't').code).toBe('AGENT_KILLED');
  expect(reg.recordRun('mcc-seo-feed', { ok: true }, 't').ok).toBe(true);             // the other agent is unaffected
  expect(reg.killAll(who('employee'), 't').ok).toBe(false);
  expect(reg.killAll(who('administrator'), 't').ok).toBe(true);
  expect(reg.recordRun('mcc-seo-feed', { ok: true }, 't').code).toBe('GLOBAL_KILL');
  expect(reg.health('mcc-seo-feed')).toBe('KILLED');
  expect(reg.liftKillAll(who('administrator'), 't').ok).toBe(false);
  expect(reg.liftKillAll(who('owner'), 't').ok).toBe(true);
  expect(reg.recordRun('mcc-seo-feed', { ok: true }, 't').ok).toBe(true);
});

test('failure path: back-off 5 / 15 / 60 minutes, the third failure in a row stops the agent and asks for a person; success resets', () => {
  expect(R.RETRY_DELAYS_MIN).toEqual([5, 15, 60]);
  const reg = fresh(); const o = who('owner'); reg.enable(o, 'mcc-seo-feed', 't');
  let r = reg.recordRun('mcc-seo-feed', { ok: false, error: 'feed unreachable' }, 'a');
  expect(r.run.status).toBe('RETRY_WAITING'); expect(r.run.retryAfterMin).toBe(5); expect(reg.health('mcc-seo-feed')).toBe('RETRYING');
  r = reg.recordRun('mcc-seo-feed', { ok: false, error: 'feed unreachable' }, 'b'); expect(r.run.retryAfterMin).toBe(15);
  r = reg.recordRun('mcc-seo-feed', { ok: true }, 'c');                                 // success resets the count
  expect(r.run.consecutiveFailures).toBe(0); expect(r.run.lastError).toBeNull(); expect(reg.health('mcc-seo-feed')).toBe('OK');
  for (const t of ['d', 'e']) reg.recordRun('mcc-seo-feed', { ok: false, error: 'boom' }, t);
  r = reg.recordRun('mcc-seo-feed', { ok: false, error: 'boom' }, 'f');
  expect(r.run.status).toBe('NEEDS_PERSON'); expect(r.run.retryAfterMin).toBeNull();
  expect(reg.get('mcc-seo-feed').state).toBe('PAUSED'); expect(reg.get('mcc-seo-feed').pausedReason).toMatch(/AUTO/);
  expect(reg.recordRun('mcc-seo-feed', { ok: true }, 'g').code).toBe('AGENT_PAUSED');   // stopped: no more runs until the owner resumes
  expect(reg.resume(o, 'mcc-seo-feed', 'h').ok).toBe(true);
  expect(reg.run('mcc-seo-feed').consecutiveFailures).toBe(0);
  // error text is bounded
  expect(R.applyRun(null, { ok: false, error: 'x'.repeat(5000) }, 't').lastError.length).toBe(300);
  expect(R.applyRun(null, { ok: false }, 't').lastError).toBe('unknown error');
  expect(R.applyRun(null, null, 't').status).toBe('RETRY_WAITING');                    // a missing result is a failure, never a success
});

test('health is honest: never run is UNKNOWN (not healthy), off is OFF (not broken)', () => {
  const reg = fresh();
  expect(reg.health('mcc-seo-feed')).toBe('OFF');
  reg.enable(who('owner'), 'mcc-seo-feed', 't');
  expect(reg.health('mcc-seo-feed')).toBe('UNKNOWN');
  expect(reg.health('no-such-agent')).toBe('UNKNOWN');
});

test('audit history: every change and every refusal is recorded, in order, and the chain verifies', () => {
  const reg = fresh();
  reg.enable(who('employee'), 'mcc-seo-feed', 'a');          // refused
  reg.enable(who('owner'), 'mcc-seo-feed', 'b');             // allowed
  reg.pause(who('manager'), 'mcc-seo-feed', 'c', 'check');
  reg.kill(who('owner'), 'mcc-seo-feed', 'd');
  const h = reg.history('mcc-seo-feed');
  expect(h.map(e => e.action + ':' + e.outcome)).toEqual(['enable_agent:DENIED', 'enable_agent:ALLOWED', 'pause_agent:ALLOWED', 'kill_agent:ALLOWED']);
  expect(h[0].code).toBe('ROLE_NOT_ALLOWED');
  expect(reg.trail.verify().ok).toBe(true);
  expect(reg.trail.summary().noExternalSideEffects).toBe(true);
  expect(R.createRegistry({ gstate: { flagOn: true } }).history('mcc-seo-feed')).toEqual([]);
});

test('the registry mirrors, never copies, the ten operational agents: only text pointers', () => {
  for (const a of R.AGENTS) for (const rel of a.related) expect(typeof rel).toBe('string');
  expect(R.AGENTS.find(a => a.id === 'mcc-support-triage').related.join(' ')).toMatch(/Agent #7/);
  expect(R.AGENTS.find(a => a.id === 'mcc-customer-notification').related.join(' ')).toMatch(/Agent #6/);
  expect(R.AGENTS.find(a => a.id === 'mcc-supervisor').related.join(' ')).toMatch(/Agent #8/);
});

test('registry modules never mutate the exported roster when a registry is created and changed', () => {
  const before = JSON.stringify(R.AGENTS);
  const reg = fresh(); reg.enable(who('owner'), 'mcc-seo-feed', 't'); reg.kill(who('owner'), 'mcc-seo-feed', 't');
  expect(JSON.stringify(R.AGENTS)).toBe(before);
  expect(R.AGENTS.every(a => a.state === 'OFF')).toBe(true);
});
