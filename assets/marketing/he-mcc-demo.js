// MARKETING COMMAND CENTER / CUSTOMER ACCOUNTS / WHOLESALE PORTAL — DEMO WORLDS (pure; fixtures only).
// Builds a small, labelled, SYNTHETIC world for each workstream so the preview pages and the tests have something to show. Everything is invented on purpose
// (example.com addresses, SYN- ids, "(fixture)" labels). It reads nothing real and writes nothing anywhere; each call returns a fresh in-memory world.
// No clock (callers pass `now`), no storage, no network, no randomness. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const mods = {};
  for (const n of ['he-mcc-audit', 'he-mcc-governance', 'he-mcc-registry', 'he-mcc-jobs', 'he-mcc-queue', 'he-mcc-support', 'he-mcc-ugc', 'he-mcc-content', 'he-mcc-audience', 'he-mcc-readiness',
    'he-ca-directory', 'he-ca-consent', 'he-ca-duplicates', 'he-ca-checklist', 'he-wp-invitations', 'he-wp-gate', 'he-wp-applications', 'he-wp-queue', 'he-wp-decisions']) mods[n] = m(n);
  const api = factory(mods);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-demo'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';
  const SETUP = { role: 'owner', id: 'fixture-setup' };      // used only to lay out the fixtures; page actions use the signed-in person's own role
  const EMP = { role: 'employee', id: 'fixture-employee' };
  const ON = { flagOn: true };
  const DAY = 86400000;
  const plus = (iso, d) => new Date(Date.parse(iso) + d * DAY).toISOString();

  // ---------- Marketing Command Center ----------
  function buildMcc(now) {
    const need = ['he-mcc-audit', 'he-mcc-registry', 'he-mcc-queue', 'he-mcc-jobs', 'he-mcc-content', 'he-mcc-audience', 'he-mcc-ugc', 'he-mcc-support', 'he-mcc-readiness'];
    for (const n of need) if (!M[n]) throw new Error('he-mcc-demo: ' + n + ' must load first');
    const trail = M['he-mcc-audit'].createTrail();
    const reg = M['he-mcc-registry'].createRegistry({ gstate: ON, trail });
    const factsRef = { value: {} };
    const queue = M['he-mcc-queue'].createQueue({ registry: reg, facts: () => factsRef.value });
    const ws = M['he-mcc-content'].createWorkspace({ gstate: () => reg.gstate(), trail });
    const audiences = M['he-mcc-audience'].createStore({ gstate: () => reg.gstate(), trail });
    const ugc = M['he-mcc-ugc'].createLedger({ gstate: () => reg.gstate(), trail });
    const kb = M['he-mcc-support'].createKb({ gstate: () => reg.gstate() });
    const board = M['he-mcc-readiness'].createBoard({ gstate: () => reg.gstate(), trail });
    for (const id of ['mcc-lifecycle-email', 'mcc-content-calendar', 'mcc-seo-feed', 'mcc-support-triage', 'mcc-launch-readiness']) reg.enable(SETUP, id, now);
    for (const t of M['he-mcc-audience'].TEMPLATES) audiences.add(SETUP, M['he-mcc-audience'].fromTemplate(t.key), now);
    for (const a of M['he-mcc-support'].SYNTHETIC_ARTICLES) kb.add(SETUP, a, now);
    kb.approve(SETUP, kb.all()[0].id, now);
    // drafts: two stay BLOCKED because the owner has supplied no facts; one uses clearly-synthetic facts so the review flow can be seen
    queue.enqueue(EMP, 'welcome_email', { audienceId: 'seg-first-order' }, now);
    queue.enqueue(EMP, 'abandoned_cart_email', { audienceId: 'seg-abandoned-cart' }, now);
    factsRef.value = M['he-mcc-jobs'].SYNTHETIC_FACTS;
    const ex = queue.enqueue(EMP, 'post_purchase_email', { audienceId: 'seg-first-order' }, now); if (ex.ok) queue.submit(EMP, ex.id, now);
    queue.enqueue(EMP, 'support_draft_triage', { question: 'Where is my order?', articles: kb.approved() }, now);
    queue.enqueue(SETUP, 'launch_readiness', { gates: board.gates() }, now);
    queue.enqueue(SETUP, 'seo_feed_check', {}, now);
    factsRef.value = {};
    ws.addItem(EMP, { type: 'post', channel: 'organic_social', title: 'A calm post (fixture)', subject: '', body: 'A short, friendly note about caring for your skin routine.' }, now);
    ws.addItem(EMP, { type: 'email', channel: 'email', title: 'Welcome note (fixture)', subject: 'Welcome', body: 'Thank you for joining us.' }, now);
    const first = ws.items()[0]; if (first) ws.addSlot(EMP, { date: plus(now, 3).slice(0, 10), channel: 'organic_social', itemId: first.id, note: 'planned by hand (fixture)' }, now);
    ugc.request(EMP, { itemId: 'review-fixture-1', kind: 'review', text: 'Loved it, will buy again (synthetic example review).', authorRef: 'SYN-reviewer-1' }, now);
    return { trail, reg, queue, ws, audiences, ugc, kb, board, factsRef, synthetic: true };
  }

  // ---------- Customer Accounts ----------
  function buildCa(now) {
    const need = ['he-ca-directory', 'he-ca-consent', 'he-ca-duplicates', 'he-ca-checklist', 'he-mcc-audit'];
    for (const n of need) if (!M[n]) throw new Error('he-mcc-demo: ' + n + ' must load first');
    const trail = M['he-mcc-audit'].createTrail();
    const gstate = { flagOn: true, killed: false };
    const directory = M['he-ca-directory'].createDirectory({ gstate: () => gstate, trail });
    const consent = M['he-ca-consent'].createRequests({ gstate: () => gstate, trail });
    const escalations = M['he-ca-duplicates'].createEscalations({ gstate: () => gstate, trail });
    const checklist = M['he-ca-checklist'].createBoard({ gstate: () => gstate, trail });
    return { trail, gstate, directory, consent, escalations, checklist, synthetic: true };
  }

  // ---------- Wholesale Partner Portal ----------
  const GOOD = (n, t, e, ty) => ({ businessName: n + ' LLC (fixture)', storeName: n, buyerName: 'Buyer ' + n.split(' ')[0], buyerEmail: e, storeUrl: 'https://example.com/' + n.toLowerCase().replace(/[^a-z]+/g, '-'),
    location: { city: 'Springfield', region: 'IL', country: 'US' }, storeType: ty || 'BOUTIQUE', projectedOrderNote: 'a first order to be decided (fixture)', privacyNoticeAcknowledged: true, contactConsent: true });
  function buildWp(now) {
    const need = ['he-wp-invitations', 'he-wp-gate', 'he-wp-applications', 'he-wp-queue', 'he-wp-decisions', 'he-mcc-audit'];
    for (const n of need) if (!M[n]) throw new Error('he-mcc-demo: ' + n + ' must load first');
    const trail = M['he-mcc-audit'].createTrail();
    const gstate = { flagOn: true, killed: false, killedBy: null, killedAt: null };
    const ledger = M['he-wp-invitations'].createLedger({ gstate: () => gstate, trail });
    const gate = M['he-wp-gate'].createGate({ ledger, gstate: () => gstate, trail, configured: true });
    const portal = M['he-wp-applications'].createPortal({ ledger, gstate: () => gstate, trail });
    const queue = M['he-wp-queue'].createQueue(portal);
    const decisions = M['he-wp-decisions'].createBoard({ gstate: () => gstate, trail });
    // invitations: one waiting, one used by an application, one revoked, one that has expired
    const mk = (code, label, ttl, t) => ledger.create(SETUP, { code, label, ttlDays: ttl }, t || now);
    const waiting = mk('4827', 'Example Boutique (fixture)', 14);
    const used = mk('7315', 'Sample Spa (fixture)', 14);
    const revoked = mk('5903', 'Closed Gift Shop (fixture)', 14); ledger.revoke(SETUP, revoked.id, now);
    mk('6248', 'Old Studio (fixture)', 1, plus(now, -5));
    const a = portal.begin(used.id, now); portal.submit(a.id, GOOD('Sample Spa', 'SPA_OR_SALON', 'buyer@example.com', 'SPA_OR_SALON'), now); portal.simulateEmailVerified(a.id, now);
    queue.startReview(SETUP, a.id, now);
    ledger.sweep(now);
    return { trail, gstate, ledger, gate, portal, queue, decisions, waitingId: waiting.id, synthetic: true };
  }
  return { SETUP, buildMcc, buildCa, buildWp, GOOD };
}));
