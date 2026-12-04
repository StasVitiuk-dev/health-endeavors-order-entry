// Marketing Command Center (MCC) — GOVERNANCE core (pure, local, fail-closed).
//
// One place that decides whether an actor may do an action. It never performs the action.
//   * Forbidden actions (send, publish, spend, discount, purchase order, provider call, production write,
//     customer-data deletion, provider connection) are refused for EVERY role, the owner included: this
//     foundation has no code path that does them. They exist here only so they can be refused and audited.
//   * Allowed actions follow a role matrix (owner, administrator, manager, employee, ai_agent; the same roles
//     as the dashboard). An unknown role, an unknown action or a missing actor gets nothing.
//   * The preview flag, the global kill switch and per-agent kill switches are checked BEFORE the role.
//   * An approval is bound to a fingerprint of the exact content: any edit voids it. "Approved" never means
//     sent: an approval record carries sent:false and the words "for a person to do by hand".
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-governance'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // ---- Actions ---------------------------------------------------------------------------------------
  // Things an agent or a person may do inside MCC. None of them reaches outside MCC.
  const SAFE_ACTIONS = ['view', 'draft', 'monitor', 'classify', 'recommend', 'edit_content', 'request_changes', 'reject',
    'approve', 'pause_agent', 'resume_agent', 'enable_agent', 'kill_agent', 'lift_agent_kill', 'kill_global', 'lift_global_kill',
    'retry_job', 'manage_settings', 'record_manual_use'];
  // Things MCC must never do. Refused for everyone; there is no allow path.
  const FORBIDDEN_ACTIONS = ['send', 'publish', 'spend', 'discount', 'purchase_order', 'provider_call', 'connect_provider',
    'production_write', 'delete_customer_data'];

  const ROLES = ['owner', 'administrator', 'manager', 'employee', 'ai_agent'];

  // Role matrix. Stopping things is easy (any senior role); starting, approving and un-stopping are owner-only.
  const ROLE_ACTIONS = {
    owner: ['view', 'draft', 'monitor', 'classify', 'recommend', 'edit_content', 'request_changes', 'reject', 'approve',
      'pause_agent', 'resume_agent', 'enable_agent', 'kill_agent', 'lift_agent_kill', 'kill_global', 'lift_global_kill',
      'retry_job', 'manage_settings', 'record_manual_use'],
    administrator: ['view', 'draft', 'monitor', 'classify', 'recommend', 'edit_content', 'request_changes', 'reject',
      'pause_agent', 'kill_agent', 'kill_global', 'retry_job', 'record_manual_use'],
    manager: ['view', 'draft', 'monitor', 'classify', 'recommend', 'edit_content', 'request_changes', 'reject',
      'pause_agent', 'kill_agent', 'kill_global', 'record_manual_use'],
    employee: ['view', 'draft', 'edit_content', 'request_changes'],
    // An agent may only draft, monitor, classify or recommend (and look). It can never approve, enable, resume or un-kill.
    ai_agent: ['view', 'draft', 'monitor', 'classify', 'recommend'],
  };
  // Actions an agent performs "as itself": blocked while that agent (or everything) is killed or paused.
  const AGENT_WORK = ['draft', 'monitor', 'classify', 'recommend'];

  // ---- Kill-switch / flag state ---------------------------------------------------------------------
  // Plain data. Every function that changes it returns a NEW object (no mutation).
  function defaults() {
    return { flagOn: false, globalKill: false, globalKillBy: null, globalKillAt: null, agentKill: {}, agentPaused: {} };
  }
  function normalize(state) {
    const d = defaults();
    const s = (state && typeof state === 'object') ? state : {};
    return {
      flagOn: s.flagOn === true,                          // anything but literal true is OFF
      globalKill: s.globalKill === true,
      globalKillBy: s.globalKillBy || null, globalKillAt: s.globalKillAt || null,
      agentKill: Object.assign({}, d.agentKill, (s.agentKill && typeof s.agentKill === 'object') ? s.agentKill : {}),
      agentPaused: Object.assign({}, d.agentPaused, (s.agentPaused && typeof s.agentPaused === 'object') ? s.agentPaused : {}),
    };
  }

  // ---- authorize -------------------------------------------------------------------------------------
  // Returns { allowed, code, reason }. Never throws for ordinary denials; never returns allowed:true by default.
  function deny(code, reason) { return { allowed: false, code, reason }; }
  function authorize(actor, action, state, ctx) {
    const st = normalize(state);
    const c = ctx || {};
    if (typeof action !== 'string' || !action) return deny('UNKNOWN_ACTION', 'no action named');
    if (FORBIDDEN_ACTIONS.includes(action)) {
      return deny('FORBIDDEN_ACTION', '"' + action + '" is never done by the Marketing Command Center, for any role. A person does it outside the dashboard.');
    }
    if (!SAFE_ACTIONS.includes(action)) return deny('UNKNOWN_ACTION', 'unknown action "' + action + '"');
    if (!actor || typeof actor !== 'object' || !ROLES.includes(actor.role)) return deny('UNKNOWN_ROLE', 'no recognised role');
    if (!st.flagOn) return deny('FLAG_OFF', 'the Marketing Command Center preview is switched off');
    const allowedForRole = ROLE_ACTIONS[actor.role];
    if (!allowedForRole.includes(action)) return deny('ROLE_NOT_ALLOWED', actor.role + ' may not ' + action);
    // Stopping is always possible while the preview is on; un-stopping is owner-only (already in the matrix).
    if (AGENT_WORK.includes(action)) {
      if (st.globalKill) return deny('GLOBAL_KILL', 'the global kill switch is engaged');
      const agentId = c.agentId || (actor.role === 'ai_agent' ? actor.id : null);
      if (agentId && st.agentKill[agentId]) return deny('AGENT_KILLED', 'agent ' + agentId + ' is killed');
      if (agentId && st.agentPaused[agentId]) return deny('AGENT_PAUSED', 'agent ' + agentId + ' is paused');
    }
    if (action === 'approve' || action === 'enable_agent' || action === 'resume_agent') {
      if (st.globalKill) return deny('GLOBAL_KILL', 'lift the global kill switch first');
    }
    if (action === 'approve' && actor.role === 'ai_agent') return deny('ROLE_NOT_ALLOWED', 'an agent can never approve');
    return { allowed: true, code: 'OK', reason: 'allowed' };
  }

  // ---- state changes (all return { state, result }) -------------------------------------------------
  function guarded(actor, action, state, ctx, apply) {
    const auth = authorize(actor, action, state, ctx);
    if (!auth.allowed) return { state: normalize(state), result: auth };
    return { state: apply(normalize(state)), result: auth };
  }
  function engageGlobalKill(state, actor, nowISO) {
    return guarded(actor, 'kill_global', state, null, st => Object.assign({}, st, { globalKill: true, globalKillBy: actor.id || actor.role, globalKillAt: nowISO || null }));
  }
  function liftGlobalKill(state, actor) {
    return guarded(actor, 'lift_global_kill', state, null, st => Object.assign({}, st, { globalKill: false, globalKillBy: null, globalKillAt: null }));
  }
  function killAgent(state, actor, agentId, nowISO) {
    return guarded(actor, 'kill_agent', state, { agentId }, st => Object.assign({}, st, { agentKill: Object.assign({}, st.agentKill, { [agentId]: { by: actor.id || actor.role, at: nowISO || null } }) }));
  }
  function liftAgentKill(state, actor, agentId) {
    return guarded(actor, 'lift_agent_kill', state, { agentId }, st => { const k = Object.assign({}, st.agentKill); delete k[agentId]; return Object.assign({}, st, { agentKill: k }); });
  }
  function pauseAgent(state, actor, agentId, nowISO) {
    return guarded(actor, 'pause_agent', state, { agentId }, st => Object.assign({}, st, { agentPaused: Object.assign({}, st.agentPaused, { [agentId]: { by: actor.id || actor.role, at: nowISO || null } }) }));
  }
  function resumeAgent(state, actor, agentId) {
    return guarded(actor, 'resume_agent', state, { agentId }, st => { const p = Object.assign({}, st.agentPaused); delete p[agentId]; return Object.assign({}, st, { agentPaused: p }); });
  }

  // ---- approvals bound to exact content ---------------------------------------------------------------
  // Deterministic 53-bit string hash (cyrb53). A fingerprint to detect edits, not a security hash.
  function hash53(str, seed) {
    let h1 = 0xdeadbeef ^ (seed || 0), h2 = 0x41c6ce57 ^ (seed || 0);
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
  }
  function stable(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  }
  // The fields that make a draft "the same draft". Anything else (status, notes) may change without voiding an approval.
  const MATERIAL_FIELDS = ['kind', 'channel', 'subject', 'body', 'audienceId', 'facts', 'attachments', 'scheduleHint'];
  function fingerprint(draft) {
    const d = (draft && typeof draft === 'object') ? draft : {};
    const m = {}; for (const k of MATERIAL_FIELDS) m[k] = d[k] === undefined ? null : d[k];
    return hash53(stable(m));
  }

  // Why a draft cannot be approved at all (empty list = approvable). Suppression and consent win over any approval.
  function approvalBlockers(draft) {
    const d = (draft && typeof draft === 'object') ? draft : {};
    const out = [];
    if (!d.body || !String(d.body).trim()) out.push('EMPTY_BODY');
    if (d.suppressed === true) out.push('SUPPRESSED');
    if (d.consent === 'NONE' || d.consent === 'WITHDRAWN') out.push('NO_CONSENT');
    if (d.claimsOk === false) out.push('CLAIM_BLOCKED');
    if (Array.isArray(d.unknownFacts) && d.unknownFacts.length) out.push('UNKNOWN_FACTS');
    return out;
  }
  // What still stands between an APPROVED draft and a person using it by hand. Consent is checked here, not at approval: the owner can
  // approve wording before any audience exists, but nothing is ready to use until consent is verified for the audience.
  function useBlockers(draft, approval, state) {
    const d = (draft && typeof draft === 'object') ? draft : {};
    const out = [];
    const a = approvalStatus(approval, d, state);
    if (!a.valid) out.push(a.code);
    if (d.consentRequired === true && d.consent !== 'OPTED_IN') out.push('CONSENT_NOT_VERIFIED');
    if (d.suppressed === true) out.push('SUPPRESSED');
    return out;
  }
  function approve(draft, actor, state, nowISO) {
    const auth = authorize(actor, 'approve', state, null);
    if (!auth.allowed) return { ok: false, code: auth.code, reason: auth.reason, approval: null };
    const blockers = approvalBlockers(draft);
    if (blockers.length) return { ok: false, code: 'NOT_APPROVABLE', reason: 'blocked: ' + blockers.join(', '), blockers, approval: null };
    return { ok: true, code: 'OK', reason: 'approved for a person to do by hand', blockers: [], approval: {
      status: 'APPROVED_FOR_MANUAL_USE', sent: false, published: false, spent: false,
      fingerprint: fingerprint(draft), approvedBy: actor.id || actor.role, role: actor.role, at: nowISO || null,
      note: 'Approved for a person to do by hand. Approval is not a send, a post, a spend or a discount.' } };
  }
  // Is an approval still valid for the draft as it is NOW and the system as it is NOW?
  function approvalStatus(approval, draft, state) {
    if (!approval || approval.status !== 'APPROVED_FOR_MANUAL_USE') return { valid: false, code: 'NO_APPROVAL', reason: 'no approval on record' };
    const st = normalize(state);
    if (!st.flagOn) return { valid: false, code: 'FLAG_OFF', reason: 'preview is off' };
    if (st.globalKill) return { valid: false, code: 'GLOBAL_KILL', reason: 'the global kill switch is engaged' };
    const blockers = approvalBlockers(draft);
    if (blockers.length) return { valid: false, code: 'NOT_APPROVABLE', reason: 'blocked now: ' + blockers.join(', ') };
    if (approval.fingerprint !== fingerprint(draft)) return { valid: false, code: 'EDITED_AFTER_APPROVAL', reason: 'the content changed after it was approved; approve again' };
    return { valid: true, code: 'OK', reason: 'approval still covers this exact content' };
  }

  // A self-check the tests and the owner page use: the invariants that may never be false.
  function assertInvariants() {
    const problems = [];
    for (const r of ROLES) {
      for (const f of FORBIDDEN_ACTIONS) if ((ROLE_ACTIONS[r] || []).includes(f)) problems.push(r + ' holds forbidden action ' + f);
    }
    for (const a of ROLE_ACTIONS.ai_agent) if (!AGENT_WORK.includes(a) && a !== 'view') problems.push('ai_agent holds ' + a);
    for (const f of FORBIDDEN_ACTIONS) if (SAFE_ACTIONS.includes(f)) problems.push(f + ' is listed as safe');
    if (defaults().flagOn !== false) problems.push('flag default is not OFF');
    if (problems.length) throw new Error('he-mcc-governance invariants broken: ' + problems.join('; '));
    return true;
  }

  return { SAFE_ACTIONS, FORBIDDEN_ACTIONS, ROLES, ROLE_ACTIONS, AGENT_WORK, MATERIAL_FIELDS, defaults, normalize, authorize,
    engageGlobalKill, liftGlobalKill, killAgent, liftAgentKill, pauseAgent, resumeAgent,
    fingerprint, hash53, stable, approvalBlockers, approve, approvalStatus, useBlockers, assertInvariants,
    guard: 'Decides, never does. Forbidden actions are refused for every role. Approved is not sent, posted, spent or discounted.' };
}));
