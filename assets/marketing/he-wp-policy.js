// WHOLESALE PARTNER PORTAL (WP) — POLICY (pure, local, fail-closed). Built on he-preview-policy.
// Who may do what in the internal invitation and review tooling, and what NO ONE may ever do from here: grant access, create a login, session or token,
// set a wholesale price, change a plan, create a company, assign a catalog, create an order, take payment, extend credit, send a message, issue an invite
// LINK, store card or bank details, or connect to Shopify or production. Approving an application is the OWNER's alone; an AI agent may only flag.
// No clock, no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const pp = req ? require('./he-preview-policy.js') : (root && root.HE && root.HE.mcc && root.HE.mcc['he-preview-policy']);
  const api = factory(pp);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-wp-policy'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (pp) {
  'use strict';
  if (!pp) throw new Error('he-wp-policy: he-preview-policy must load first');
  const SENIOR = ['owner', 'administrator', 'manager'];
  const FORBIDDEN = ['grant_access', 'create_login', 'create_session', 'issue_token', 'set_wholesale_price', 'change_plan', 'create_company', 'assign_catalog', 'create_order', 'unlock_checkout',
    'take_payment', 'extend_credit', 'set_payment_terms', 'send_message', 'issue_invite_link', 'print_unique_code', 'reveal_final_price', 'store_card_data', 'connect_shopify', 'read_production'];
  const policy = pp.createPolicy({ id: 'wholesale-portal', forbidden: FORBIDDEN, actions: {
    wp_invite_create: ['owner'], wp_invite_revoke: SENIOR, wp_invite_view: SENIOR, wp_invite_view_codes: ['owner', 'administrator'],
    wp_application_view: SENIOR, wp_request_info: SENIOR, wp_reject: ['owner', 'administrator'], wp_approve: ['owner'], wp_set_onboarding: ['owner', 'administrator'],
    wp_flag: SENIOR.concat(['ai_agent']), wp_view_audit: ['owner', 'administrator'], wp_manage_decisions: ['owner'], wp_view_preview: SENIOR.concat(['employee']) } });
  policy.assertInvariants();
  return { FORBIDDEN, policy, guard: 'Internal invitation and review tooling only. Approval is human (the owner). No access, login, price, plan, catalog, order, payment or message is ever created here.' };
}));
