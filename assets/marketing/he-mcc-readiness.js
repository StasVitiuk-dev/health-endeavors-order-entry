// Marketing Command Center (MCC) — LAUNCH GATE (pure, local): every decision a human or a provider must make before anything goes live.
//
// Twenty gates, all OPEN. The module never marks one done by itself: only the owner can, and only with a note naming the evidence.
// It also lists what is UNCONFIGURED (providers) and what is not built. Nothing here can turn anything on.
// No clock, no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const gov = req ? require('./he-mcc-governance.js') : (root && root.HE && root.HE.mcc && root.HE.mcc['he-mcc-governance']);
  const attr = req ? require('./he-mcc-attribution.js') : (root && root.HE && root.HE.mcc && root.HE.mcc['he-mcc-attribution']);
  const api = factory(gov, attr);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-readiness'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (gov, attr) {
  'use strict';
  if (!gov || !attr) throw new Error('he-mcc-readiness: governance and attribution must load first');
  const STATUSES = ['OPEN', 'OWNER_DECISION', 'PROVIDER_REQUIRED', 'LEGAL_REVIEW', 'DONE'];
  const g = (id, area, label, who, status, needs, blocks) => ({ id, area, label, who, status, needs, blocks, evidence: null });
  const GATES = [
    g('G01', 'Facts', 'Approved product facts: names, ingredient list, how to use it', 'owner', 'OWNER_DECISION', 'The final ingredient list and care text (launch blocker B-3). Until approved, every email draft is BLOCKED.', 'all email and content drafts'),
    g('G02', 'Claims', 'The list of things the brand may say about the product', 'owner + lawyer', 'LEGAL_REVIEW', 'An approved claims list. The claim firewall is a safety net, not legal review.', 'any published or sent copy'),
    g('G03', 'Offers', 'Prices, offers and any discount policy', 'owner', 'OWNER_DECISION', 'Decide prices and whether any discount exists. No automated discounts exist or will.', 'campaign planning, abandoned-cart and win-back emails'),
    g('G04', 'Legal copy', 'Privacy policy, terms, email footer with the business postal address, unsubscribe wording, permission wording for customer content', 'owner + lawyer', 'LEGAL_REVIEW', 'Reviewed legal text. Commercial email rules (the US CAN-SPAM Act) and SMS rules (TCPA) are for a lawyer to confirm; nothing here is legal advice.', 'any marketing email, SMS or reuse of customer content'),
    g('G05', 'Sending', 'An email service chosen, the domain verified (SPF, DKIM, DMARC)', 'owner + provider', 'PROVIDER_REQUIRED', 'Choose a service and verify the domain (EMAIL_SENDER_SETTINGS_GUIDE.md). The dashboard never sends.', 'every email, including order emails from Shopify'),
    g('G06', 'Consent', 'Where consent is captured and stored, and how unsubscribes are honoured', 'owner + provider', 'PROVIDER_REQUIRED', 'A consent source (for example Shopify customer marketing consent) and a suppression list source. Consent is never assumed.', 'every marketing audience'),
    g('G07', 'Audiences', 'Segment definitions approved, minimum sizes decided', 'owner', 'OWNER_DECISION', 'Approve each definition; decide the smallest audience worth emailing.', 'campaigns'),
    g('G08', 'Measurement', 'A real data source for sessions, orders and spend; tracking-link rules adopted', 'owner + provider', 'PROVIDER_REQUIRED', 'Choose analytics, add it to the website, adopt the link rules. Until then every figure is UNKNOWN.', 'attribution, performance'),
    g('G09', 'Support', 'The support@ mailbox is active; approved answers written, including returns and refunds', 'owner', 'OWNER_DECISION', 'support@ becomes active about a month after launch. Approved answers (the knowledge base starts empty).', 'support reply drafts'),
    g('G10', 'Reviews', 'Where reviews come from; the customer-content permission wording', 'owner + lawyer', 'LEGAL_REVIEW', 'A review source and reviewed permission wording; no review is ever invented.', 'review and UGC use'),
    g('G11', 'Automation', 'Any scheduled agent run needs a server-side job and run records', 'owner (separate approved task)', 'OPEN', 'Not built. Today every run is manual and in the browser.', 'schedules, monitors that must run on their own'),
    g('G12', 'Storage', 'Where drafts, approvals and the audit trail are kept between sessions', 'owner (separate approved task)', 'OPEN', 'Today everything is in memory and lost on reload. A reviewed database draft, installed by the owner, would hold it.', 'using MCC for real work'),
    g('G13', 'Approvers', 'Who may approve: owner only (today) or also an administrator', 'owner', 'OWNER_DECISION', 'Decide. The default is owner-only and every other role is refused.', 'approvals'),
    g('G14', 'Kill-switch drill', 'The owner tries the global kill switch and lifts it in the preview', 'owner', 'OPEN', 'A 5-minute drill: engage, see everything stop, lift.', 'switching any agent on'),
    g('G15', 'AI model', 'Stay on free templates, or choose a model with a monthly cap and a key stored outside the repository', 'owner', 'OWNER_DECISION', 'Decide; keys never go in chat or the repository.', 'model-written drafts'),
    g('G16', 'Order emails', 'Shopify order and shipping emails send from orders@ with the domain authenticated', 'owner', 'PROVIDER_REQUIRED', 'Shopify settings (SHOPIFY_STORE_SETUP_GUIDE.md, section H).', 'customer-notification drafts becoming real emails'),
    g('G17', 'Recovery', 'A tested backup restore (launch blocker B-7) before relying on stored drafts', 'owner', 'OPEN', 'RECOVERY_AND_BACKUP_READINESS.md, section 4.', 'storing anything that matters'),
    g('G18', 'Accessibility', 'The pages checked by hand with the keyboard, a screen reader and an iPhone', 'owner + Claude', 'OPEN', 'Automated checks pass; a human pass is still needed.', 'turning the preview on for staff'),
    g('G19', 'Release', 'The preview code merged and deployed', 'owner', 'OWNER_DECISION', 'Stas reviews and merges the pull request; nothing is deployed by Claude.', 'everything'),
    g('G20', 'Final review', 'The owner reads the owner guide and tries the pages in a private window with the preview switched on', 'owner', 'OPEN', 'MCC_OWNER_GUIDE.md.', 'go / no-go'),
  ];
  function summary(gates) {
    const l = gates || GATES; const c = {}; for (const s of STATUSES) c[s] = 0; for (const x of l) c[x.status] += 1;
    return { total: l.length, counts: c, open: l.filter(x => x.status !== 'DONE').length, canGoLive: l.every(x => x.status === 'DONE'),
      note: 'The preview can be used for planning at any time. Nothing goes live until every gate is DONE and the owner has merged and switched it on.' };
  }
  function createBoard(opts) {
    const o = opts || {}; const list = GATES.map(x => Object.assign({}, x));
    const gstate = () => gov.normalize(o.gstate && (typeof o.gstate === 'function' ? o.gstate() : o.gstate));
    return {
      gates: () => list.map(x => Object.assign({}, x)),
      summary: () => summary(list),
      // Only the owner can close a gate, and only with a written note about the evidence.
      setStatus(actor, id, status, evidence, now) {
        const a = gov.authorize(actor, 'manage_settings', gstate(), null);
        if (o.trail) o.trail.record({ at: now, actor, action: 'gate_' + String(status || '').toLowerCase(), target: id, outcome: a.allowed ? 'ALLOWED' : 'DENIED', code: a.code, detail: evidence || null });
        if (!a.allowed) return { ok: false, code: a.code };
        const x = list.find(y => y.id === id); if (!x) return { ok: false, code: 'UNKNOWN_GATE' };
        if (!STATUSES.includes(status)) return { ok: false, code: 'BAD_STATUS' };
        if (status === 'DONE' && (!evidence || String(evidence).trim().length < 10)) return { ok: false, code: 'NO_EVIDENCE' };
        x.status = status; x.evidence = status === 'DONE' ? String(evidence).slice(0, 300) : x.evidence; return { ok: true };
      },
      ownerDecisions: () => list.filter(x => ['OWNER_DECISION', 'LEGAL_REVIEW'].includes(x.status)).map(x => Object.assign({}, x)),
      providerSteps: () => list.filter(x => x.status === 'PROVIDER_REQUIRED').map(x => Object.assign({}, x)),
    };
  }
  return { STATUSES, GATES, INTEGRATIONS: attr.INTEGRATIONS, summary, createBoard,
    NOT_BUILT: ['Real sending of email or SMS', 'Posting to social accounts', 'Ad accounts or any spend', 'Automated discounts', 'Automatic purchase orders', 'A real database or saved state', 'Scheduled or automatic agent runs',
      'Shopify, analytics or provider connections', 'Real segments, counts, customers or performance numbers'],
    guard: 'A checklist that cannot turn anything on. Every gate starts open; only the owner closes one, with a written note of the evidence.' };
}));
