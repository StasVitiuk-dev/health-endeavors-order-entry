// WHOLESALE PARTNER PORTAL (WP) — HUMAN REVIEW QUEUE, ONBOARDING and PARTNER ROLE fixtures (pure, local).
//   EMAIL_VERIFIED → IN_REVIEW → (INFO_REQUESTED ↔ IN_REVIEW) → APPROVED_IN_PRINCIPLE → ONBOARDING → READY_FOR_SHOPIFY_ASSIGNMENT      (or REJECTED)
// There is NO active-partner state here: the furthest an application goes is READY_FOR_SHOPIFY_ASSIGNMENT, which means "a PERSON now does the rest in Shopify" (create the
// company and location, assign the catalog and price list, invite the buyer). The dashboard never creates a company, assigns a catalog, sets a price or takes an order.
//   * APPROVAL IS HUMAN AND THE OWNER'S ALONE. An AI agent may only FLAG (missing information, a probable duplicate); an unresolved flag blocks approval.
//   * An application cannot enter review until its business email is verified (a fixture state here), and cannot be approved with a validation problem.
//   * Onboarding steps are a person's word ("done, with a note"); the last three are marked IN_SHOPIFY and the dashboard cannot do or check them.
//   * Every step and refusal is written to the audit trail.
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const api = factory(m('he-wp-policy'), m('he-wp-applications'), m('he-ca-policy'));
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-wp-queue'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (wp, apps, ca) {
  'use strict';
  if (!wp || !apps || !ca) throw new Error('he-wp-queue: policy, applications and the sensitive-data guard must load first');
  const FLAG_KINDS = ['MISSING_INFORMATION', 'POSSIBLE_DUPLICATE', 'STORE_DETAILS_UNCLEAR', 'FREE_MAIL_ADDRESS'];
  const STEPS = [
    { id: 'S1', label: 'A person confirmed the business exists and the store details are true', inShopify: false },
    { id: 'S2', label: 'A person confirmed the buyer and their business email by contacting them', inShopify: false },
    { id: 'S3', label: 'The owner decided the catalog, minimum order and terms for this store (decisions D02 to D10)', inShopify: false },
    { id: 'S4', label: 'IN SHOPIFY: a person created the company and location', inShopify: true },
    { id: 'S5', label: 'IN SHOPIFY: a person assigned the catalog and price list to that location', inShopify: true },
    { id: 'S6', label: 'IN SHOPIFY: a person invited the buyer to sign in through Shopify Customer Accounts', inShopify: true },
  ];
  // Fixtures describing what Shopify B2B would later enforce. The dashboard grants none of it.
  const PARTNER_ROLES = [
    { id: 'BUYER', label: 'Buyer', synthetic: true, futureCapabilities: ['sign in through Shopify Customer Accounts', 'see the catalog and prices assigned to their location', 'place orders for their location when ordering is enabled'],
      futureLimits: ['cannot add locations or other buyers', 'cannot see other companies'], dashboardCapabilities: [], note: 'Verify the exact B2B permission names in Shopify on the day.' },
    { id: 'COMPANY_LOCATION_ADMIN', label: 'Company location admin', synthetic: true, futureCapabilities: ['everything a buyer can do', 'manage buyers at their location', 'see their location\'s orders'],
      futureLimits: ['cannot see other companies or locations they are not assigned to', 'cannot change wholesale prices'], dashboardCapabilities: [], note: 'Verify the exact B2B permission names in Shopify on the day.' },
  ];

  function createQueue(portal, o0) {
    if (!portal || typeof portal._find !== 'function') throw new Error('he-wp-queue: a portal is required');
    const trail = portal.trail; const gs = portal._gs; const find = portal._find; const copy = portal._copy;
    const gate = (actor, action, target, now) => { const a = wp.policy.authorize(actor, action, gs()); trail.record({ at: now, actor, action, target, outcome: a.allowed ? 'ALLOWED' : 'DENIED', code: a.code, detail: a.reason }); return a; };
    const refuse = (a) => ({ ok: false, code: a.code });
    const note = (t) => String(t == null ? '' : t).trim().slice(0, 300);
    const unresolved = (a) => a.flags.filter(f => !f.resolved);
    const q = {
      FLAG_KINDS, STEPS, PARTNER_ROLES,
      list(actor, now) { const a = gate(actor, 'wp_application_view', 'queue', now); if (!a.allowed) return refuse(a); return { ok: true, applications: portal.all().map(x => Object.assign(x, { values: x.values && Object.assign({}, x.values) })) }; },
      startReview(actor, id, now) {
        const a = gate(actor, 'wp_application_view', id, now); if (!a.allowed) return refuse(a);
        const x = find(id); if (!x || x.status !== 'EMAIL_VERIFIED') { trail.record({ at: now, actor, action: 'start_review', target: String(id), outcome: 'DENIED', code: 'EMAIL_NOT_VERIFIED_OR_BAD_STATE' }); return { ok: false, code: 'EMAIL_NOT_VERIFIED_OR_BAD_STATE' }; }
        x.status = 'IN_REVIEW'; x.updatedAt = now || null; trail.record({ at: now, actor, action: 'start_review', target: id, outcome: 'ALLOWED', code: 'OK' }); return { ok: true, status: x.status };
      },
      requestInfo(actor, id, text, now) {
        const a = gate(actor, 'wp_request_info', id, now); if (!a.allowed) return refuse(a);
        const x = find(id); if (!x || x.status !== 'IN_REVIEW') return { ok: false, code: 'BAD_STATE' };
        const t = note(text); if (t.length < 5) return { ok: false, code: 'NOTE_REQUIRED' }; if (ca.scanRecord(t).length) return { ok: false, code: 'SENSITIVE_TEXT' };
        x.status = 'INFO_REQUESTED'; x.reviewNotes.push({ at: now || null, by: actor.id || actor.role, kind: 'INFO_REQUESTED', text: t, sent: false }); x.updatedAt = now || null;
        return { ok: true, status: x.status, note: 'A note for a person to follow up. The dashboard sent nothing.' };
      },
      // The applicant's answer arrives later by a person's hand (nothing is sent or received automatically).
      infoReceived(actor, id, now) { const a = gate(actor, 'wp_request_info', id, now); if (!a.allowed) return refuse(a); const x = find(id); if (!x || x.status !== 'INFO_REQUESTED') return { ok: false, code: 'BAD_STATE' }; x.status = 'IN_REVIEW'; x.updatedAt = now || null; return { ok: true, status: x.status }; },
      reject(actor, id, text, now) {
        const a = gate(actor, 'wp_reject', id, now); if (!a.allowed) return refuse(a);
        const x = find(id); if (!x || ['REJECTED', 'READY_FOR_SHOPIFY_ASSIGNMENT'].includes(x.status)) return { ok: false, code: 'BAD_STATE' };
        const t = note(text); if (t.length < 5) return { ok: false, code: 'NOTE_REQUIRED' }; if (ca.scanRecord(t).length) return { ok: false, code: 'SENSITIVE_TEXT' };
        x.status = 'REJECTED'; x.decidedBy = actor.id || actor.role; x.reviewNotes.push({ at: now || null, by: x.decidedBy, kind: 'REJECTED', text: t, sent: false }); x.updatedAt = now || null; return { ok: true, status: x.status, note: 'The applicant is not told by the dashboard.' };
      },
      // An agent (or a person) raises a flag; only a person resolves it.
      flag(actor, id, kind, text, now) {
        const a = gate(actor, 'wp_flag', id, now); if (!a.allowed) return refuse(a);
        const x = find(id); if (!x) return { ok: false, code: 'UNKNOWN_APPLICATION' }; if (!FLAG_KINDS.includes(kind)) return { ok: false, code: 'BAD_FLAG' };
        const t = note(text); if (ca.scanRecord(t).length) return { ok: false, code: 'SENSITIVE_TEXT' };
        x.flags.push({ id: 'f' + (x.flags.length + 1), kind, text: t, raisedBy: actor.id || actor.role, at: now || null, resolved: false }); return { ok: true };
      },
      resolveFlag(actor, id, flagId, text, now) {
        const a = gate(actor, 'wp_request_info', id, now); if (!a.allowed) return refuse(a); if (actor.role === 'ai_agent') return { ok: false, code: 'ROLE_NOT_ALLOWED' };
        const x = find(id); const f = x && x.flags.find(y => y.id === flagId); if (!f || f.resolved) return { ok: false, code: 'BAD_FLAG' };
        const t = note(text); if (t.length < 5) return { ok: false, code: 'NOTE_REQUIRED' }; f.resolved = true; f.resolution = t; f.resolvedBy = actor.id || actor.role; return { ok: true };
      },
      // What stands between this application and an approval (empty list = the owner may approve).
      approvalBlockers(id) {
        const x = find(id); if (!x) return ['UNKNOWN_APPLICATION']; const b = [];
        if (x.status !== 'IN_REVIEW') b.push('NOT_IN_REVIEW'); if (x.emailVerified !== 'VERIFIED_FIXTURE') b.push('EMAIL_NOT_VERIFIED');
        if (!x.values) b.push('NO_DETAILS'); else { const v = apps.validate(Object.assign({}, x.values)); if (!v.ok) b.push('INVALID_DETAILS'); }
        if (unresolved(x).length) b.push('UNRESOLVED_FLAGS'); return b;
      },
      approve(actor, id, now) {
        const a = gate(actor, 'wp_approve', id, now); if (!a.allowed) return refuse(a);
        const b = q.approvalBlockers(id); if (b.length) { trail.record({ at: now, actor, action: 'wp_approve', target: id, outcome: 'DENIED', code: 'NOT_APPROVABLE', detail: b.join(',') }); return { ok: false, code: 'NOT_APPROVABLE', blockers: b }; }
        const x = find(id); x.status = 'APPROVED_IN_PRINCIPLE'; x.decidedBy = actor.id || actor.role; x.updatedAt = now || null;
        x.onboarding = STEPS.map(s => Object.assign({ done: false, note: null, doneBy: null }, s));
        return { ok: true, status: x.status, note: 'Approved in principle by a person. This is not an account, a price or an order; the rest happens in Shopify by a person.' };
      },
      setStep(actor, id, stepId, done, text, now) {
        const a = gate(actor, 'wp_set_onboarding', id, now); if (!a.allowed) return refuse(a);
        const x = find(id); if (!x || !['APPROVED_IN_PRINCIPLE', 'ONBOARDING', 'READY_FOR_SHOPIFY_ASSIGNMENT'].includes(x.status)) return { ok: false, code: 'BAD_STATE' };   // a ticked step may be un-ticked if it was a mistake
        const s = x.onboarding.find(y => y.id === stepId); if (!s) return { ok: false, code: 'UNKNOWN_STEP' };
        const t = note(text); if (done === true && t.length < 5) return { ok: false, code: 'NOTE_REQUIRED' }; if (ca.scanRecord(t).length) return { ok: false, code: 'SENSITIVE_TEXT' };
        s.done = done === true; s.note = done === true ? t : null; s.doneBy = done === true ? (actor.id || actor.role) : null; x.status = 'ONBOARDING';
        if (x.onboarding.every(y => y.done)) x.status = 'READY_FOR_SHOPIFY_ASSIGNMENT';
        x.updatedAt = now || null; return { ok: true, status: x.status, note: s.inShopify ? 'A person\'s word. The dashboard cannot do or check this step in Shopify.' : undefined };
      },
      counts() { const c = {}; for (const s of apps.STATUSES) c[s] = 0; for (const x of portal.all()) c[x.status] += 1; return c; },
      auditView(actor, now) { const a = gate(actor, 'wp_view_audit', 'audit', now); if (!a.allowed) return refuse(a); return { ok: true, entries: trail.all(), chain: trail.verify() }; },
      trail,
      guard: 'A human review queue. The furthest it goes is "ready for a person to set up in Shopify". No account, price, catalog or order is created here.',
    };
    return q;
  }
  return { FLAG_KINDS, STEPS, PARTNER_ROLES, createQueue };
}));
