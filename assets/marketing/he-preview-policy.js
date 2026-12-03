// PREVIEW POLICY factory (pure, local, fail-closed): one small, shared way for a preview subsystem (Customer Accounts, Wholesale Partner Portal)
// to decide "may this role do this action right now?". It decides; it never does.
//   * A subsystem declares its actions (each with the roles that may do it) and its FOREVER-FORBIDDEN actions.
//   * Forbidden actions are refused for every role, owner included. Unknown actions, unknown roles and a missing actor get nothing.
//   * Order of checks: forbidden → unknown action → unknown role → preview flag off → kill switch (only status, kill and lift still work) → role matrix.
//   * The preview flag is OFF by default and only literal `true` turns it on. A kill switch stops every action but "view_status", "kill" and "lift_kill";
//     anyone senior can kill, only the owner can lift.
//   * Roles are the dashboard's own: owner, administrator, manager, employee, ai_agent.
// No clock, no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-preview-policy'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const ROLES = ['owner', 'administrator', 'manager', 'employee', 'ai_agent'];
  const STOP_ACTIONS = ['view_status', 'kill', 'lift_kill'];

  function createPolicy(spec) {
    const s = spec || {};
    const matrix = Object.assign({}, s.actions || {});
    matrix.view_status = matrix.view_status || ROLES.slice();
    matrix.kill = matrix.kill || ['owner', 'administrator', 'manager'];
    matrix.lift_kill = matrix.lift_kill || ['owner'];
    const forbidden = (s.forbidden || []).slice();
    for (const f of forbidden) if (matrix[f]) throw new Error('he-preview-policy: "' + f + '" is both allowed and forbidden');
    for (const a of Object.keys(matrix)) for (const r of matrix[a]) if (!ROLES.includes(r)) throw new Error('he-preview-policy: unknown role "' + r + '" for "' + a + '"');
    const defaults = () => ({ flagOn: false, killed: false, killedBy: null, killedAt: null });
    const normalize = (st) => { const x = (st && typeof st === 'object') ? st : {}; return { flagOn: x.flagOn === true, killed: x.killed === true, killedBy: x.killedBy || null, killedAt: x.killedAt || null }; };
    const deny = (code, reason) => ({ allowed: false, code, reason });

    function authorize(actor, action, state) {
      const st = normalize(state);
      if (typeof action !== 'string' || !action) return deny('UNKNOWN_ACTION', 'no action named');
      if (forbidden.includes(action)) return deny('FORBIDDEN_ACTION', '"' + action + '" is never done by this preview, for any role');
      if (!matrix[action]) return deny('UNKNOWN_ACTION', 'unknown action "' + action + '"');
      if (!actor || typeof actor !== 'object' || !ROLES.includes(actor.role)) return deny('UNKNOWN_ROLE', 'no recognised role');
      if (!st.flagOn) return deny('FLAG_OFF', 'the preview is switched off');
      if (st.killed && !STOP_ACTIONS.includes(action)) return deny('KILLED', 'the kill switch is engaged');
      if (!matrix[action].includes(actor.role)) return deny('ROLE_NOT_ALLOWED', actor.role + ' may not ' + action);
      return { allowed: true, code: 'OK', reason: 'allowed' };
    }
    function kill(state, actor, nowISO) {
      const a = authorize(actor, 'kill', state);
      return { state: a.allowed ? Object.assign(normalize(state), { killed: true, killedBy: actor.id || actor.role, killedAt: nowISO || null }) : normalize(state), result: a };
    }
    function lift(state, actor) {
      const a = authorize(actor, 'lift_kill', state);
      return { state: a.allowed ? Object.assign(normalize(state), { killed: false, killedBy: null, killedAt: null }) : normalize(state), result: a };
    }
    function assertInvariants() {
      const problems = [];
      for (const f of forbidden) for (const r of ROLES) if (authorize({ role: r }, f, { flagOn: true }).allowed) problems.push(r + ' can ' + f);
      if (defaults().flagOn !== false) problems.push('flag default is not OFF');
      if (matrix.lift_kill.some(r => r !== 'owner')) problems.push('someone other than the owner can lift the kill switch');
      if (matrix.kill.includes('ai_agent') || matrix.kill.includes('employee')) problems.push('kill is too broad');
      if (problems.length) throw new Error('he-preview-policy invariants broken (' + (s.id || '?') + '): ' + problems.join('; '));
      return true;
    }
    return { id: s.id || null, ROLES, actions: Object.keys(matrix), forbidden: forbidden.slice(), matrix, defaults, normalize, authorize, kill, lift, assertInvariants };
  }
  return { ROLES, STOP_ACTIONS, createPolicy };
}));
