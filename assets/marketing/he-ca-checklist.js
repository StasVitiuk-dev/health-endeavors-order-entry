// CUSTOMER ACCOUNTS (CA) — OWNER CHECKLIST for the eventual Shopify configuration (pure, local). Mirrors docs/ops/CA_SHOPIFY_OWNER_CHECKLIST.md.
// Sixteen items, none done. Only the owner closes one, with a written note of the evidence. It cannot change anything in Shopify.
// Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const api = factory(m('he-ca-policy'));
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-ca-checklist'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (ca) {
  'use strict';
  const STATUSES = ['NOT_STARTED', 'OWNER_DECISION', 'LEGAL_REVIEW', 'DONE'];
  const it = (id, label, who, status) => ({ id, label, who, status, evidence: null, verifyInShopify: true });
  const ITEMS = [
    it('C01', 'Accounts are optional; guest checkout stays on', 'owner', 'OWNER_DECISION'),
    it('C02', 'Choose the customer-account type Shopify offers on your plan', 'owner', 'OWNER_DECISION'),
    it('C03', 'Set accounts to optional (never required) in Shopify', 'owner', 'NOT_STARTED'),
    it('C04', 'Sign-in and order emails send from orders@ with the domain authenticated', 'owner + provider', 'NOT_STARTED'),
    it('C05', 'Ask the website work to add the account link and menu (the website owns it)', 'owner → website', 'NOT_STARTED'),
    it('C06', 'Decide what sign-up collects: name and email; no health questionnaire or health fields, ever', 'owner', 'OWNER_DECISION'),
    it('C07', 'Marketing consent checkbox unchecked by default; single or double opt-in; wording reviewed', 'owner + lawyer', 'LEGAL_REVIEW'),
    it('C08', 'Privacy policy and terms updated; who answers export and delete requests', 'owner + lawyer', 'LEGAL_REVIEW'),
    it('C09', 'Decide whether staff will ever see real customers in the dashboard (a separate read-only task)', 'owner', 'OWNER_DECISION'),
    it('C10', 'Staff access in Shopify: own logins, least access, 2-step sign-in', 'owner', 'NOT_STARTED'),
    it('C11', 'Decide who merges duplicate profiles in Shopify', 'owner', 'OWNER_DECISION'),
    it('C12', 'Support playbook: how identity is confirmed (never ask for a password or code)', 'owner', 'OWNER_DECISION'),
    it('C13', 'How long support notes and the access log are kept', 'owner', 'OWNER_DECISION'),
    it('C14', 'Fraud and abuse protection for sign-up', 'owner + provider', 'OWNER_DECISION'),
    it('C15', 'Test plan: guest can buy; account can be created, signed in and sees an order; accessibility check', 'owner + website', 'NOT_STARTED'),
    it('C16', 'Rollback written down before accounts are turned on', 'owner', 'NOT_STARTED'),
  ];
  function createBoard(opts) {
    const o = opts || {}; const list = ITEMS.map(x => Object.assign({}, x));
    const gs = () => ca.policy.normalize(typeof o.gstate === 'function' ? o.gstate() : o.gstate);
    return {
      items: () => list.map(x => Object.assign({}, x)),
      summary() { const c = {}; for (const s of STATUSES) c[s] = 0; for (const x of list) c[x.status] += 1; return { total: list.length, counts: c, ready: list.every(x => x.status === 'DONE') }; },
      setStatus(actor, id, status, evidence, now) {
        const a = ca.policy.authorize(actor, 'ca_manage_checklist', gs());
        if (o.trail) o.trail.record({ at: now, actor, action: 'ca_checklist_' + String(status || '').toLowerCase(), target: id, outcome: a.allowed ? 'ALLOWED' : 'DENIED', code: a.code, detail: evidence || null });
        if (!a.allowed) return { ok: false, code: a.code };
        const x = list.find(y => y.id === id); if (!x) return { ok: false, code: 'UNKNOWN_ITEM' }; if (!STATUSES.includes(status)) return { ok: false, code: 'BAD_STATUS' };
        if (status === 'DONE' && (!evidence || String(evidence).trim().length < 10)) return { ok: false, code: 'NO_EVIDENCE' };
        x.status = status; if (status === 'DONE') x.evidence = String(evidence).slice(0, 300); return { ok: true };
      },
    };
  }
  return { STATUSES, ITEMS, createBoard, guard: 'A checklist for the owner. It cannot change anything in Shopify.' };
}));
