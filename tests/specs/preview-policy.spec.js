// Shared preview policy factory (assets/marketing/he-preview-policy.js): off by default, forbidden for everyone, kill switch, unknowns refused.
const { test, expect } = require('@playwright/test');
const P = require('../../assets/marketing/he-preview-policy.js');
test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });
const pol = () => P.createPolicy({ id: 't', actions: { look: ['owner', 'administrator', 'manager', 'employee'], reveal: ['owner', 'administrator'] }, forbidden: ['edit', 'merge', 'export'] });
const ON = { flagOn: true };

test('default state is off and nothing is allowed while off; only literal true turns it on', () => {
  const p = pol(); expect(p.defaults()).toEqual({ flagOn: false, killed: false, killedBy: null, killedAt: null });
  for (const r of P.ROLES) for (const a of p.actions) expect(p.authorize({ role: r }, a, undefined).code).toBe('FLAG_OFF');
  for (const bad of ['true', 1, 'on', {}, [], 'TRUE']) expect(p.normalize({ flagOn: bad }).flagOn).toBe(false);
  expect(p.normalize(null).flagOn).toBe(false); expect(p.normalize({ flagOn: true }).flagOn).toBe(true);
});
test('forbidden actions are refused for every role, flag on or off; unknown things are refused', () => {
  const p = pol();
  for (const r of P.ROLES) for (const a of ['edit', 'merge', 'export']) for (const st of [undefined, ON]) expect(p.authorize({ role: r }, a, st).code).toBe('FORBIDDEN_ACTION');
  expect(p.authorize({ role: 'owner' }, 'teleport', ON).code).toBe('UNKNOWN_ACTION'); expect(p.authorize({ role: 'owner' }, '', ON).code).toBe('UNKNOWN_ACTION'); expect(p.authorize({ role: 'owner' }, 5, ON).code).toBe('UNKNOWN_ACTION');
  expect(p.authorize({ role: 'visitor' }, 'look', ON).code).toBe('UNKNOWN_ROLE'); expect(p.authorize(null, 'look', ON).code).toBe('UNKNOWN_ROLE'); expect(p.authorize({ role: 'Owner' }, 'look', ON).code).toBe('UNKNOWN_ROLE');
  expect(p.assertInvariants()).toBe(true);
});
test('role matrix is honoured; an agent holds nothing unless a subsystem grants it', () => {
  const p = pol();
  expect(p.authorize({ role: 'employee' }, 'look', ON).allowed).toBe(true); expect(p.authorize({ role: 'employee' }, 'reveal', ON).code).toBe('ROLE_NOT_ALLOWED');
  expect(p.authorize({ role: 'ai_agent' }, 'look', ON).code).toBe('ROLE_NOT_ALLOWED'); expect(p.authorize({ role: 'owner' }, 'reveal', ON).allowed).toBe(true);
});
test('kill switch: any senior role can engage it, only the owner lifts it; while killed everything but status, kill and lift is refused', () => {
  const p = pol(); let s = Object.assign(p.defaults(), ON);
  expect(p.kill(s, { role: 'employee' }, 't').result.allowed).toBe(false); expect(p.kill(s, { role: 'ai_agent' }, 't').result.allowed).toBe(false);
  s = p.kill(s, { role: 'manager', id: 'm1' }, 't1').state; expect(s.killed).toBe(true); expect(s.killedBy).toBe('m1');
  expect(p.authorize({ role: 'owner' }, 'look', s).code).toBe('KILLED'); expect(p.authorize({ role: 'owner' }, 'reveal', s).code).toBe('KILLED');
  expect(p.authorize({ role: 'employee' }, 'view_status', s).allowed).toBe(true); expect(p.authorize({ role: 'owner' }, 'lift_kill', s).allowed).toBe(true);
  expect(p.lift(s, { role: 'administrator' }).result.allowed).toBe(false); expect(p.lift(s, { role: 'administrator' }).state.killed).toBe(true);
  expect(p.lift(s, { role: 'owner' }).state.killed).toBe(false);
  const frozen = JSON.stringify(s); p.kill(s, { role: 'owner' }, 't'); p.lift(s, { role: 'owner' }); expect(JSON.stringify(s)).toBe(frozen);   // no mutation
});
test('a badly declared policy is refused when created', () => {
  expect(() => P.createPolicy({ actions: { a: ['owner'] }, forbidden: ['a'] })).toThrow(/both allowed and forbidden/);
  expect(() => P.createPolicy({ actions: { a: ['wizard'] } })).toThrow(/unknown role/);
  expect(() => P.createPolicy({ actions: { lift_kill: ['manager'] } }).assertInvariants()).toThrow(/other than the owner/);
  expect(() => P.createPolicy({ actions: { kill: ['employee'] } }).assertInvariants()).toThrow(/too broad/);
});
