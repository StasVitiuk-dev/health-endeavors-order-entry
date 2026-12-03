// Marketing Command Center (MCC) governance + audit (assets/marketing/he-mcc-governance.js, he-mcc-audit.js).
// Proves: off by default; forbidden actions refused for every role; role access; kill switches; approval bound to content;
// "approved" never means sent; tamper-evident audit trail; no network/storage/sink tokens in any MCC engine file.
const { test, expect } = require('@playwright/test');
const fs = require('fs'); const path = require('path');
const G = require('../../assets/marketing/he-mcc-governance.js');
const A = require('../../assets/marketing/he-mcc-audit.js');

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });

const ON = { flagOn: true };
const who = (role, id) => ({ role, id: id || role + '-1' });

test('disabled by default: the flag is off and nothing is allowed while it is off', () => {
  expect(G.defaults().flagOn).toBe(false);
  expect(G.normalize(undefined).flagOn).toBe(false);
  expect(G.normalize({ flagOn: 'true' }).flagOn).toBe(false);   // only literal true counts
  expect(G.normalize({ flagOn: 1 }).flagOn).toBe(false);
  for (const role of G.ROLES) for (const action of G.SAFE_ACTIONS) {
    const r = G.authorize(who(role), action, undefined);
    expect(r.allowed).toBe(false); expect(r.code).toBe('FLAG_OFF');
  }
});

test('forbidden actions (send, publish, spend, discount, purchase order, provider call, production write) are refused for EVERY role, even owner, flag on or off', () => {
  expect(G.FORBIDDEN_ACTIONS).toEqual(expect.arrayContaining(['send', 'publish', 'spend', 'discount', 'purchase_order', 'provider_call', 'production_write']));
  for (const role of G.ROLES) for (const action of G.FORBIDDEN_ACTIONS) for (const st of [undefined, ON]) {
    const r = G.authorize(who(role), action, st);
    expect(r.allowed).toBe(false); expect(r.code).toBe('FORBIDDEN_ACTION');
  }
  expect(G.assertInvariants()).toBe(true);
});

test('role access matrix: what each role may and may not do (flag on)', () => {
  const can = (role, action) => G.authorize(who(role), action, ON).allowed;
  // owner
  for (const a of ['approve', 'enable_agent', 'resume_agent', 'lift_global_kill', 'lift_agent_kill', 'manage_settings', 'kill_global']) expect(can('owner', a)).toBe(true);
  // administrator: can stop things and edit, cannot approve / enable / un-kill
  for (const a of ['view', 'draft', 'edit_content', 'pause_agent', 'kill_agent', 'kill_global', 'reject', 'retry_job']) expect(can('administrator', a)).toBe(true);
  for (const a of ['approve', 'enable_agent', 'resume_agent', 'lift_global_kill', 'lift_agent_kill', 'manage_settings']) expect(can('administrator', a)).toBe(false);
  // manager
  for (const a of ['view', 'draft', 'edit_content', 'request_changes', 'reject', 'pause_agent', 'kill_agent', 'kill_global']) expect(can('manager', a)).toBe(true);
  for (const a of ['approve', 'enable_agent', 'lift_global_kill', 'retry_job', 'manage_settings']) expect(can('manager', a)).toBe(false);
  // employee: draft and edit only
  for (const a of ['view', 'draft', 'edit_content', 'request_changes']) expect(can('employee', a)).toBe(true);
  for (const a of ['approve', 'reject', 'pause_agent', 'kill_agent', 'kill_global', 'enable_agent']) expect(can('employee', a)).toBe(false);
  // ai_agent: draft / monitor / classify / recommend / view only
  for (const a of ['view', 'draft', 'monitor', 'classify', 'recommend']) expect(can('ai_agent', a)).toBe(true);
  for (const a of G.SAFE_ACTIONS.filter(x => !['view', 'draft', 'monitor', 'classify', 'recommend'].includes(x))) expect(can('ai_agent', a)).toBe(false);
});

test('unknown role, missing actor, unknown action: all denied', () => {
  expect(G.authorize({ role: 'visitor' }, 'view', ON).code).toBe('UNKNOWN_ROLE');
  expect(G.authorize({ role: 'OWNER' }, 'view', ON).code).toBe('UNKNOWN_ROLE');   // exact match only
  expect(G.authorize(null, 'view', ON).code).toBe('UNKNOWN_ROLE');
  expect(G.authorize(undefined, 'view', ON).allowed).toBe(false);
  expect(G.authorize(who('owner'), 'teleport', ON).code).toBe('UNKNOWN_ACTION');
  expect(G.authorize(who('owner'), '', ON).code).toBe('UNKNOWN_ACTION');
  expect(G.authorize(who('owner'), 123, ON).code).toBe('UNKNOWN_ACTION');
});

test('kill switches: the global kill stops all agent work; a per-agent kill stops that agent only; lifting is owner-only', () => {
  let s = Object.assign(G.defaults(), ON);
  const agent = who('ai_agent', 'agent-seo');
  expect(G.authorize(agent, 'draft', s, { agentId: 'agent-seo' }).allowed).toBe(true);

  // a manager can stop one agent
  let r = G.killAgent(s, who('manager'), 'agent-seo', '2026-12-03T09:00:00Z'); expect(r.result.allowed).toBe(true); s = r.state;
  expect(G.authorize(agent, 'draft', s, { agentId: 'agent-seo' }).code).toBe('AGENT_KILLED');
  expect(G.authorize(who('ai_agent', 'agent-other'), 'draft', s, { agentId: 'agent-other' }).allowed).toBe(true);
  // the agent cannot un-kill itself; a manager cannot either; the owner can
  expect(G.liftAgentKill(s, agent, 'agent-seo').result.allowed).toBe(false);
  expect(G.liftAgentKill(s, who('manager'), 'agent-seo').result.allowed).toBe(false);
  expect(G.liftAgentKill(s, who('owner'), 'agent-seo').state.agentKill['agent-seo']).toBeUndefined();
  // the failed attempts changed nothing
  expect(G.liftAgentKill(s, agent, 'agent-seo').state.agentKill['agent-seo']).toBeTruthy();

  // global kill: stops everyone's agent work, blocks approving too, owner lifts
  r = G.engageGlobalKill(s, who('administrator'), '2026-12-03T09:05:00Z'); expect(r.result.allowed).toBe(true); s = r.state;
  expect(s.globalKill).toBe(true);
  expect(G.authorize(who('ai_agent', 'agent-other'), 'monitor', s, { agentId: 'agent-other' }).code).toBe('GLOBAL_KILL');
  expect(G.authorize(who('owner'), 'approve', s).code).toBe('GLOBAL_KILL');
  expect(G.authorize(who('owner'), 'enable_agent', s).code).toBe('GLOBAL_KILL');
  expect(G.authorize(who('owner'), 'view', s).allowed).toBe(true);               // looking is always possible
  expect(G.liftGlobalKill(s, who('administrator')).result.allowed).toBe(false);
  expect(G.liftGlobalKill(s, who('owner')).state.globalKill).toBe(false);
});

test('a paused agent cannot work until the owner resumes it', () => {
  let s = Object.assign(G.defaults(), ON);
  s = G.pauseAgent(s, who('manager'), 'a1', 't').state;
  expect(G.authorize(who('ai_agent', 'a1'), 'draft', s, { agentId: 'a1' }).code).toBe('AGENT_PAUSED');
  expect(G.resumeAgent(s, who('manager'), 'a1').result.allowed).toBe(false);
  s = G.resumeAgent(s, who('owner'), 'a1').state;
  expect(G.authorize(who('ai_agent', 'a1'), 'draft', s, { agentId: 'a1' }).allowed).toBe(true);
});

test('state changes never mutate the caller\'s object', () => {
  const s = Object.assign(G.defaults(), ON);
  const copy = JSON.parse(JSON.stringify(s));
  G.engageGlobalKill(s, who('owner'), 't'); G.killAgent(s, who('owner'), 'x', 't'); G.pauseAgent(s, who('owner'), 'x', 't');
  expect(s).toEqual(copy);
});

const draft = (o) => Object.assign({ kind: 'email', channel: 'email', subject: 'Welcome', body: 'Thanks for ordering. Here is how to use it.', audienceId: 'seg-first-order', facts: ['fact-1'], claimsOk: true, consent: 'OPTED_IN' }, o || {});

test('approval is bound to the exact content: any material edit voids it; non-material changes do not', () => {
  const d = draft(); const r = G.approve(d, who('owner'), ON, '2026-12-03T10:00:00Z');
  expect(r.ok).toBe(true);
  expect(G.approvalStatus(r.approval, d, ON).valid).toBe(true);
  expect(G.approvalStatus(r.approval, draft({ body: d.body + ' ' }), ON).code).toBe('EDITED_AFTER_APPROVAL');
  expect(G.approvalStatus(r.approval, draft({ subject: 'Hello' }), ON).valid).toBe(false);
  expect(G.approvalStatus(r.approval, draft({ audienceId: 'seg-all' }), ON).valid).toBe(false);
  expect(G.approvalStatus(r.approval, draft({ facts: ['fact-1', 'fact-2'] }), ON).valid).toBe(false);
  expect(G.approvalStatus(r.approval, draft({ note: 'internal note', status: 'IN_REVIEW' }), ON).valid).toBe(true);
});

test('"approved" never means sent, published or spent', () => {
  const r = G.approve(draft(), who('owner'), ON, 't');
  expect(r.approval.status).toBe('APPROVED_FOR_MANUAL_USE');
  expect(r.approval.sent).toBe(false); expect(r.approval.published).toBe(false); expect(r.approval.spent).toBe(false);
  expect(r.approval.note).toMatch(/by hand/);
  expect(JSON.stringify(G.SAFE_ACTIONS)).not.toMatch(/send|publish|spend|discount|purchase/);
});

test('only the owner can approve; an agent, employee, manager or administrator cannot', () => {
  for (const role of ['administrator', 'manager', 'employee', 'ai_agent']) {
    const r = G.approve(draft(), who(role), ON, 't');
    expect(r.ok).toBe(false); expect(r.code).toBe('ROLE_NOT_ALLOWED'); expect(r.approval).toBeNull();
  }
  expect(G.approve(draft(), who('owner'), undefined, 't').code).toBe('FLAG_OFF');
});

test('a draft that is suppressed, has no consent, is claim-blocked, empty or has unknown facts cannot be approved; those blocks win over any approval', () => {
  const o = who('owner');
  for (const [bad, code] of [[{ suppressed: true }, 'SUPPRESSED'], [{ consent: 'NONE' }, 'NO_CONSENT'], [{ consent: 'WITHDRAWN' }, 'NO_CONSENT'],
    [{ claimsOk: false }, 'CLAIM_BLOCKED'], [{ body: '   ' }, 'EMPTY_BODY'], [{ unknownFacts: ['price'] }, 'UNKNOWN_FACTS']]) {
    const r = G.approve(draft(bad), o, ON, 't');
    expect(r.ok).toBe(false); expect(r.code).toBe('NOT_APPROVABLE'); expect(r.blockers).toContain(code);
  }
  // an approval given earlier stops being valid the moment a block appears, or the preview is switched off, or a global kill is engaged
  const d = draft(); const ap = G.approve(d, o, ON, 't').approval;
  expect(G.approvalStatus(ap, Object.assign({}, d, { suppressed: true }), ON).valid).toBe(false);
  expect(G.approvalStatus(ap, Object.assign({}, d, { consent: 'WITHDRAWN' }), ON).valid).toBe(false);
  expect(G.approvalStatus(ap, d, undefined).code).toBe('FLAG_OFF');
  expect(G.approvalStatus(ap, d, Object.assign({}, ON, { globalKill: true })).code).toBe('GLOBAL_KILL');
  expect(G.approvalStatus(null, d, ON).code).toBe('NO_APPROVAL');
  expect(G.approvalStatus({ status: 'APPROVED', fingerprint: 'x' }, d, ON).valid).toBe(false);
});

test('fingerprint is stable and key-order independent', () => {
  expect(G.fingerprint(draft())).toBe(G.fingerprint(draft()));
  const a = { kind: 'email', body: 'x', facts: ['a'] }; const b = { facts: ['a'], body: 'x', kind: 'email' };
  expect(G.fingerprint(a)).toBe(G.fingerprint(b));
  expect(G.fingerprint(a)).not.toBe(G.fingerprint({ kind: 'email', body: 'y', facts: ['a'] }));
  expect(() => G.fingerprint(null)).not.toThrow();
});

test('audit trail: append-only, hash-chained, tamper-evident, every entry marked as no external side effect', () => {
  const t = A.createTrail();
  const a = G.authorize(who('ai_agent'), 'send', ON);
  t.record({ at: '1', actor: who('owner'), action: 'approve', target: 'd1', outcome: 'ALLOWED', code: 'OK' });
  t.record({ at: '2', actor: who('ai_agent'), action: 'send', target: 'd1', outcome: 'DENIED', code: a.code, detail: a.reason });
  t.record({ at: '3', actor: who('manager'), action: 'kill_agent', target: 'agent-seo', outcome: 'ALLOWED' });
  expect(t.all().length).toBe(3);
  expect(t.verify().ok).toBe(true);
  expect(t.summary().counts).toEqual({ ALLOWED: 2, DENIED: 1, INFO: 0, FAILED: 0 });
  expect(t.summary().noExternalSideEffects).toBe(true);
  expect(t.forTarget('d1').length).toBe(2);
  // frozen: edits do not take
  const e0 = t.all()[0]; 'use strict'; expect(() => { e0.action = 'x'; }).toThrow();
  // a copy that was edited, reordered, truncated, or had an entry removed is detected
  const copy = () => JSON.parse(JSON.stringify(t.all()));
  let c = copy(); c[1].outcome = 'ALLOWED'; expect(A.verifyChain(c).ok).toBe(false);
  c = copy(); c[0].detail = 'edited'; expect(A.verifyChain(c).brokenAt).toBe(1);
  c = copy(); c.splice(1, 1); expect(A.verifyChain(c).ok).toBe(false);
  c = copy(); [c[0], c[1]] = [c[1], c[0]]; expect(A.verifyChain(c).ok).toBe(false);
  c = copy(); c[2].externalSideEffect = true; expect(A.verifyChain(c).ok).toBe(false);
  expect(A.verifyChain([]).ok).toBe(true);
  // bad input is refused
  expect(() => t.record({ action: 'x', outcome: 'SENT' })).toThrow();
  expect(() => t.record({ outcome: 'INFO' })).toThrow();
});

test('no MCC engine file can reach the network, storage, or inject markup (static scan)', () => {
  const dir = path.join(__dirname, '../../assets/marketing');
  const files = fs.readdirSync(dir).filter(f => /^he-mcc-.*\.js$/.test(f) && f !== 'he-mcc-ui.js');
  expect(files.length).toBeGreaterThanOrEqual(2);
  const banned = [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /EventSource/, /importScripts/, /\bnew\s+Function\b/, /\beval\s*\(/,
    /document\.write/, /\.innerHTML\b/, /\.outerHTML\b/, /insertAdjacentHTML/, /localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /Date\.now\s*\(/, /new\s+Date\s*\(\s*\)/, /Math\.random/];
  for (const f of files) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\/\/.*$/gm, '');
    for (const re of banned) expect(re.test(src), f + ' contains ' + re).toBe(false);
  }
});
