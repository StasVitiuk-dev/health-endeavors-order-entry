// WHOLESALE PARTNER PORTAL (WP) — OWNER DECISION BOARD (pure, local). Mirrors docs/ops/WP_OWNER_DECISIONS.md (a test keeps the two in step).
// Every item starts OPEN. Only the owner can close one, and only with a written note of what was decided and where it is recorded. Nothing here makes a decision
// for the owner, sets a price, term or date, or contacts anyone. Marking an item DECIDED changes nothing else in the dashboard: it is a record, not a switch.
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const api = factory(m('he-wp-policy'), m('he-mcc-audit'), m('he-ca-policy'));
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-wp-decisions'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (wp, aud, ca) {
  'use strict';
  if (!wp || !aud || !ca) throw new Error('he-wp-decisions: policy, audit and the sensitive-data guard must load first');
  const STATUSES = ['OPEN', 'DECIDED', 'DEFERRED'];
  const ITEMS = [
    { id: 'D01', text: 'Shopify plan and B2B eligibility: which plan offers company, location and catalog features, and what they cost. Do not change the plan until this is decided.', who: 'owner', why: 'Wholesale prices are enforced by Shopify only if the plan supports it' },
    { id: 'D02', text: 'Catalog and price lists: which products, which wholesale price per product (the repository holds none), and what the preview list may show', who: 'owner', why: 'The preview list is public in practice (D04)' },
    { id: 'D03', text: 'Minimum order quantity and order increments', who: 'owner', why: 'Decides who is worth approving' },
    { id: 'D04', text: 'The handwritten invite codes: how you choose them, how long they last (proposed 14 days), who may be invited, and what the preview list may show behind a code (assume a code can be passed on)', who: 'owner', why: 'A code identifies a prospect; it is not security' },
    { id: 'D05', text: 'Where the code is checked and the per-client and global rate limits are enforced (server side, at the website host), where your list of active invitations lives, and who builds it', who: 'owner + website', why: 'A browser cannot rate-limit; four digits are easy to guess' },
    { id: 'D06', text: 'Payment terms (pay at order, net terms or none)', who: 'owner + accountant', why: 'Credit risk' },
    { id: 'D07', text: 'Credit: whether any is ever extended, and the rule', who: 'owner + accountant', why: 'Money exposure' },
    { id: 'D08', text: 'Tax and resale: collect resale certificates? how Shopify handles tax-exempt wholesale', who: 'owner + accountant', why: 'Sales-tax correctness (ILLINOIS_SALES_TAX_REGISTRATION_GUIDE.md)' },
    { id: 'D09', text: 'Shipping: who pays, which carriers, free-shipping threshold (if any)', who: 'owner', why: 'Margin' },
    { id: 'D10', text: 'Returns and damages terms for wholesale', who: 'owner + lawyer', why: 'Dispute handling' },
    { id: 'D11', text: 'Who reviews applications and how fast (a target response time)', who: 'owner', why: 'Applicants wait' },
    { id: 'D12', text: 'Approval rule: owner only (default), or also an administrator', who: 'owner', why: 'Approvals are human-only today' },
    { id: 'D13', text: 'Privacy notice, data retention and "delete my data" for applicants; where applications are stored', who: 'owner + lawyer', why: 'Applicants are people' },
    { id: 'D14', text: 'Brochure and card content: the exact printed words around the QR and the blank space for a handwritten code; confirm the QR points to /wholesale and is identical on all pieces', who: 'owner + website', why: '1,000 printed pieces cannot be edited' },
    { id: 'D15', text: 'Zone 4 before Shopify is ready: what the sign-in link says in the meantime', who: 'owner + website', why: 'Avoid a dead link' },
    { id: 'D16', text: 'How applications reach a human (email to a business mailbox, a Shopify form, other)', who: 'owner + website', why: 'Must not auto-approve' },
    { id: 'D17', text: 'Shopify setup steps (person, not Claude): create company and location, assign the catalog, invite the buyer, test sign-in', who: 'owner', why: 'The real access control' },
    { id: 'D18', text: 'Accessibility check of the landing page and form', who: 'owner + website', why: 'Public page' },
    { id: 'D19', text: 'Rollback: how to turn zone 2 off (the kill switch) and the whole page back to retail only', who: 'owner + website', why: 'Safety' },
    { id: 'D20', text: 'Print order: only after D04, D05, D14, D15 are decided', who: 'owner', why: '500 brochures and 500 cards are permanent' },
    { id: 'D21', text: 'Without a code: should zone 3 (the application form) be reachable without an invite code, or only with one? And what happens to zone 2 when the kill switch is on?', who: 'owner + website', why: 'Decides whether strangers can apply' },
    { id: 'D22', text: 'Business-email verification: how the applicant proves they own the address (a link emailed by the website or Shopify), and which free-mail addresses you accept', who: 'owner + website', why: 'Keeps junk and impostors out of the queue' },
    { id: 'D23', text: 'Your invitation record: where you note who got which code (a notebook, or the dashboard ledger later)', who: 'owner', why: 'You hand out codes by hand; you need to know who is who' }
  ].map(i => Object.freeze(i));
  function createBoard(o0) {
    const o = o0 || {}; const gs = () => wp.policy.normalize(typeof o.gstate === 'function' ? o.gstate() : o.gstate); const trail = o.trail || aud.createTrail();
    const state = {}; for (const i of ITEMS) state[i.id] = { status: 'OPEN', note: null, by: null, at: null };
    const view = () => ITEMS.map(i => Object.assign({}, i, state[i.id]));
    return {
      STATUSES, trail,
      items: view,
      summary() { const c = { OPEN: 0, DECIDED: 0, DEFERRED: 0 }; for (const i of ITEMS) c[state[i.id].status] += 1; return { total: ITEMS.length, counts: c, allDecided: c.DECIDED === ITEMS.length, note: 'Nothing is ready to print or launch until the owner has decided these (D20 needs D04, D05, D14 and D15).' }; },
      // D20 (print order) cannot be closed before the decisions it depends on.
      setStatus(actor, id, status, note, now) {
        const a = wp.policy.authorize(actor, 'wp_manage_decisions', gs());
        trail.record({ at: now, actor, action: 'decision_' + String(status || '').toLowerCase(), target: String(id), outcome: a.allowed ? 'ALLOWED' : 'DENIED', code: a.code, detail: a.allowed ? null : a.reason });
        if (!a.allowed) return { ok: false, code: a.code };
        if (!ITEMS.some(i => i.id === id)) return { ok: false, code: 'UNKNOWN_DECISION' };
        if (!STATUSES.includes(status)) return { ok: false, code: 'BAD_STATUS' };
        const t = String(note == null ? '' : note).trim().slice(0, 300);
        if (status !== 'OPEN' && t.length < 10) return { ok: false, code: 'NOTE_REQUIRED' };
        if (ca.scanRecord(t).length) return { ok: false, code: 'SENSITIVE_TEXT' };
        if (id === 'D20' && status === 'DECIDED') { const need = ['D04', 'D05', 'D14', 'D15'].filter(d => state[d].status !== 'DECIDED'); if (need.length) return { ok: false, code: 'DEPENDS_ON', needs: need }; }
        state[id] = { status, note: status === 'OPEN' ? null : t, by: status === 'OPEN' ? null : (actor.id || actor.role), at: status === 'OPEN' ? null : (now || null) };
        return { ok: true };
      },
      guard: 'A record of the owner\'s decisions. It decides nothing and changes nothing else.',
    };
  }
  return { STATUSES, ITEMS, createBoard };
}));
