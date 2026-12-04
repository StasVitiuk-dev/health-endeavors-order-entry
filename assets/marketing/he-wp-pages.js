// WHOLESALE PARTNER PORTAL (WP) — DASHBOARD PREVIEW PAGES (browser UI over the engines; fixtures only).
// Five pages, shown only when the preview flag is on. They run the engines in memory inside this browser tab: nothing is stored, sent, priced or connected.
// The signed-in person's real role decides what each button may do (the engines refuse the rest). No custom login, no Shopify, no production.
// Built only with the injected safe builder h(). Dual-mode (browser HE.mcc namespace; Node require for tests that supply a fake h).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const api = factory({ dom: m('he-mcc-dom'), demo: m('he-mcc-demo'), policy: m('he-wp-policy'), gate: m('he-wp-gate'), inv: m('he-wp-invitations'), app: m('he-wp-applications'), que: m('he-wp-queue'), dec: m('he-wp-decisions') });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-wp-pages'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';
  const PAGES = [
    { id: 'wpLandingPanel', label: 'Wholesale Landing Preview' },
    { id: 'wpInvitationsPanel', label: 'Wholesale Invitations' },
    { id: 'wpReviewPanel', label: 'Wholesale Applications' },
    { id: 'wpRolesAuditPanel', label: 'Partner Roles & Audit' },
    { id: 'wpDecisionsPanel', label: 'Wholesale Owner Decisions' },
  ];
  const TITLES = PAGES.reduce((a, p) => { a[p.id] = p.label; return a; }, {});
  const ZONES = [
    { n: 1, name: 'Public retail', text: 'What every shopper sees at the normal shop. Retail prices only. Nothing here changes.' },
    { n: 2, name: 'Wholesale PREVIEW (needs an invitation code)', text: 'An indicative view for an invited store. Placeholders only, not an offer, not an account.' },
    { n: 3, name: 'Wholesale application', text: 'Store details and a business-email check. Creates a provisional request for a person to review. No access, no price, no order.' },
    { n: 4, name: 'Approved-partner sign-in', text: 'Future: sign in through Shopify Customer Accounts. Shopify, not this dashboard, decides who sees wholesale prices. Not built.' },
  ];
  const FIELD_DEFAULTS = { businessName: '', storeName: '', buyerName: '', buyerEmail: '', storeUrl: '', city: '', region: '', country: '', storeType: 'BOUTIQUE', projectedOrderNote: '' };

  function create(ctx) {
    const h = ctx.h; const D = M.dom.make(h, ctx.isNode);
    let world = null; const msgs = {}; let lastGate = null; let invitationForForm = null; let draftForm = Object.assign({}, FIELD_DEFAULTS); let formApp = null;
    const W = () => world || (world = M.demo.buildWp(ctx.now()));
    const actor = () => ({ role: String(ctx.role() || 'visitor'), id: 'signed-in' });
    const now = () => ctx.now();
    const say = (page, res, okText) => { const ok = !!(res && res.ok); const text = ok ? okText : 'Not done. ' + M.dom.codeText(res && res.code) + (res && res.problems ? ' (' + res.problems.join(', ') + ')' : '') + (res && res.blockers ? ' Blocking: ' + res.blockers.join(', ') + '.' : ''); msgs[page] = { tone: ok ? 'good' : 'bad', text }; ctx.announce(text); ctx.redraw(page); return ok; };
    const statusLine = (page) => { const s = msgs[page]; return D.status(s ? s.text : '', s ? s.tone : 'info'); };
    const killed = () => W().gstate.killed;
    const killBar = (page) => {
      const w = W(); const a = actor();
      return D.group(
        D.banner(killed() ? 'KILL SWITCH ENGAGED: the wholesale preview refuses everything until the owner lifts it.' : 'Kill switch is off. Managers, administrators and the owner can pull it; only the owner lifts it.', killed() ? 'stop' : 'info'),
        D.btn(killed() ? 'Lift kill switch (owner)' : 'Pull the kill switch', () => {
          const pol = M.policy.policy; const r = killed() ? pol.lift(w.gstate, a) : pol.kill(w.gstate, a, now());
          if (r.result.allowed) { Object.assign(w.gstate, r.state); w.trail.record({ at: now(), actor: a, action: killed() ? 'kill_engaged' : 'kill_lifted', target: 'wholesale-preview', outcome: 'ALLOWED', code: 'OK' }); }
          say(page, { ok: r.result.allowed, code: r.result.code }, killed() ? 'Kill switch engaged.' : 'Kill switch lifted.');
        }, { danger: !killed(), quiet: killed() }));
    };
    const previewBlock = (g) => D.group(D.banner(g.label, 'preview'), D.h3('Indicative price list (placeholders only)'),
      D.table('Preview list', [{ key: 'name', label: 'Product' }, { key: 'size', label: 'Size' }, { key: 'price', label: 'Wholesale price' }, { key: 'moq', label: 'Minimum order' }],
        g.preview.items.map(i => ({ name: i.name, size: i.size, price: i.wholesalePrice, moq: i.moq }))), D.note(g.preview.note), D.h3('This code never gives'), D.list(g.neverGrants));

    function landing() {
      const w = W(); const P = 'wpLandingPanel';
      const code = D.input({ inputmode: 'numeric', maxlength: '4', pattern: '[0-9]*' });
      const out = h('div', { class: 'mccGateOut' });
      const tryIt = () => { lastGate = w.gate.attempt('preview-visitor', code.value, now()); invitationForForm = lastGate.ok ? lastGate.invitationId : null; if (!lastGate.ok) formApp = null; ctx.announce(lastGate.ok ? 'Preview opened.' : lastGate.public); ctx.redraw(P); };
      code.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); tryIt(); } });   // Enter in the field does the same as the button
      const zoneRows = ZONES.map(z => ({ zone: z.n + '. ' + z.name, what: z.text }));
      const kids = [
        D.banner('PREVIEW with made-up data. This page is a model of what the website host would do. It connects to nothing, shows no real price, creates no login and takes no order.', 'preview'),
        D.h3('The four zones the landing page keeps separate'), D.table('Landing page zones', [{ key: 'zone', label: 'Zone' }, { key: 'what', label: 'What it is' }], zoneRows),
        D.note('The QR code and the /wholesale address are the same on every brochure and card. Only the handwritten four-digit code differs, and it only opens the preview and the application.'),
        killBar(P),
        D.h3('Try an invitation code'),
        D.note('Codes for this demo are kept on the Wholesale Invitations page. After five wrong tries from one visitor the page pauses for 15 minutes; after 30 wrong tries from everyone it pauses for 30 minutes.'),
        D.field('Four-digit code', code, 'Four digits only. The same message is shown for a wrong, expired, used or revoked code.'),
        D.row(D.btn('Open the preview', tryIt)),
      ];
      if (lastGate) {
        if (lastGate.ok) { kids.push(D.banner('Code accepted. Showing the labelled preview below. No account, session or login was created.', 'ok'), previewBlock(lastGate), applicationForm(P)); }
        else kids.push(D.status(lastGate.public, 'bad'));
      }
      const st = w.gate.status(now()); kids.push(D.h3('Gate status'), D.kv([{ k: 'Visitors paused', v: st.lockedClients }, { k: 'Wrong tries in the last hour (all visitors)', v: st.wrongTriesLastHour }, { k: 'Everyone paused', v: st.cooldown ? 'Yes (cool-down)' : 'No' }]));
      kids.push(statusLine(P), D.p('This page is for checking the design. The real gate and its rate limits must run on the website host (decision D05).', 'mccNote'));
      return D.page(P, TITLES[P], 'See how an invited store would experience the wholesale page, and how the safety limits behave.', ...kids);
    }

    function applicationForm(P) {
      const w = W(); const f = draftForm;
      const field = (key, label, attrs, hint) => { const i = D.input(Object.assign({ value: f[key] || '' }, attrs || {})); i.addEventListener('input', () => { f[key] = i.value; }); return D.field(label, i, hint); };
      const type = D.select(['BOUTIQUE', 'SPA_OR_SALON', 'GIFT_SHOP', 'GYM_OR_STUDIO', 'ONLINE_ONLY', 'OTHER'], f.storeType); type.addEventListener('change', () => { f.storeType = type.value; });
      const note = D.textarea({ maxlength: '300' }); note.value = f.projectedOrderNote || ''; note.addEventListener('input', () => { f.projectedOrderNote = note.value; });
      const priv = h('input', { type: 'checkbox', id: 'wpPriv' }), contact = h('input', { type: 'checkbox', id: 'wpContact' }), mkt = h('input', { type: 'checkbox', id: 'wpMkt' });
      const box = (c, label) => h('div', { class: 'mccField' }, h('label', { for: c.id }, c, ' ' + label));
      const submit = () => {
        const fields = { businessName: f.businessName, storeName: f.storeName, buyerName: f.buyerName, buyerEmail: f.buyerEmail, storeUrl: f.storeUrl, location: { city: f.city, region: f.region, country: f.country }, storeType: f.storeType,
          projectedOrderNote: f.projectedOrderNote, privacyNoticeAcknowledged: priv.checked, contactConsent: contact.checked, marketingConsent: mkt.checked };
        const b = w.portal.begin(invitationForForm, now()); if (!b.ok) { say(P, b, ''); return; }
        const r = w.portal.submit(b.id, fields, now());
        if (r.ok) { formApp = b.id; invitationForForm = null; lastGate = null; draftForm = Object.assign({}, FIELD_DEFAULTS); }
        say(P, r, 'Application received as a provisional request. Nothing was sent and no account exists. A person must review it.');
      };
      return D.group(D.h3('Zone 3: application (fixture)'), D.banner('Do not type real customer or company details here. Use made-up data. Never enter tax IDs, bank or card details, or health information; they are refused.', 'preview'),
        field('businessName', 'Business name', { maxlength: '80' }), field('storeName', 'Store name', { maxlength: '80' }), field('buyerName', 'Buyer name', { maxlength: '60' }),
        field('buyerEmail', 'Business email', { type: 'email' }, 'Must be verified before a person reviews it. Verification is simulated in this preview.'), field('storeUrl', 'Store website (https://…)', {}),
        field('city', 'City', {}), field('region', 'State or region', {}), field('country', 'Country', {}), D.field('Store type', type), D.field('Projected order or notes (optional, no prices)', note),
        box(priv, 'I have read the privacy notice (required).'), box(contact, 'You may contact me about this application (required).'), box(mkt, 'Also send me marketing (optional; unchecked by default).'),
        D.row(D.btn('Submit application', submit)),
        formApp ? D.group(D.p('Application ' + formApp + ' is waiting for the business email check.'), D.btn('Simulate: business email verified (fixture only)', () => { say(P, w.portal.simulateEmailVerified(formApp, now()), 'Email marked as verified in this fixture. A person can now start the review.'); }, { quiet: true })) : null);
    }

    function invitations() {
      const w = W(); const P = 'wpInvitationsPanel'; const a = actor();
      const list = w.ledger.list(a, now());
      const kids = [D.banner('PREVIEW. A code identifies one in-person prospect and opens only the preview and application. Nothing is printed uniquely, emailed or linked.', 'preview'), killBar(P)];
      if (!list.ok) { kids.push(D.status('Not shown. ' + M.dom.codeText(list.code), 'bad')); return D.page(P, TITLES[P], 'Handwritten invitation codes.', ...kids); }
      const c = w.ledger.counts(now()); kids.push(D.kv([{ k: 'Active', v: c.ACTIVE }, { k: 'Used (one application each)', v: c.CONSUMED }, { k: 'Revoked', v: c.REVOKED }, { k: 'Expired', v: c.EXPIRED }, { k: 'Default lifetime (proposed)', v: M.inv.DEFAULT_TTL_DAYS + ' days', label: 'OWNER_INPUT_REQUIRED' }]));
      kids.push(D.h3('Invitations'), D.table('Invitations', [{ key: 'label', label: 'Prospect (your note)' }, { key: 'code', label: 'Code' }, { key: 'status', label: 'Status' }, { key: 'expires', label: 'Expires' }, { key: 'act', label: 'Action' }],
        list.invitations.map(i => ({ label: i.label, code: i.code, status: D.say(i.status), expires: String(i.expiresAt || '').slice(0, 10),
          act: i.status === 'ACTIVE' ? D.btn('Revoke', () => say(P, w.ledger.revoke(a, i.id, now()), 'Invitation revoked.'), { quiet: true, aria: 'Revoke the invitation for ' + i.label }) : '—' })), 'No invitations yet.'));
      const code = D.input({ inputmode: 'numeric', maxlength: '4', pattern: '[0-9]*' }), label = D.input({ maxlength: '60' }), ttl = D.input({ type: 'number', min: '1', max: '60', value: String(M.inv.DEFAULT_TTL_DAYS) });
      kids.push(D.h3('Create an invitation (owner only)'), D.field('Four-digit code', code, 'Handwrite this on the card. It must be different from every active code and not an easy pattern.'),
        D.row(D.btn('Suggest a free code', () => { const s = w.ledger.suggestCode(ctx.entropy(), now()); code.value = s || ''; ctx.announce(s ? 'Suggested ' + s : 'No free code'); }, { quiet: true })),
        D.field('Who is it for? (a short note, no health or personal details)', label), D.field('Lifetime in days (1 to 60)', ttl),
        D.row(D.btn('Create invitation', () => say(P, w.ledger.create(a, { code: code.value, label: label.value, ttlDays: Number(ttl.value) }, now()), 'Invitation created. Write the code on the card by hand.'))), statusLine(P));
      return D.page(P, TITLES[P], 'Create, see and revoke the handwritten invitation codes. Only the owner creates; owners and administrators see the full codes.', ...kids);
    }

    function review() {
      const w = W(); const P = 'wpReviewPanel'; const a = actor(); const l = w.queue.list(a, now());
      const kids = [D.banner('PREVIEW. Approving here is a person\'s decision recorded in a fixture. It creates no account, price, catalog, order or message. The rest happens in Shopify, by a person.', 'preview'), killBar(P)];
      if (!l.ok) { kids.push(D.status('Not shown. ' + M.dom.codeText(l.code), 'bad')); return D.page(P, TITLES[P], 'Review wholesale applications.', ...kids); }
      const c = w.queue.counts(); kids.push(D.kv(Object.keys(c).filter(k => c[k]).map(k => ({ k, v: c[k] }))), statusLine(P));
      if (!l.applications.length) kids.push(D.p('No applications yet. Submit one on the Wholesale Landing Preview page.', 'mccEmpty'));
      for (const x of l.applications) {
        const v = x.values || {}; const blockers = x.status === 'IN_REVIEW' ? w.queue.approvalBlockers(x.id) : [];
        const noteIn = D.input({ maxlength: '300', 'aria-label': 'Note for ' + x.id });
        const btns = [];
        if (x.status === 'EMAIL_VERIFIED') btns.push(D.btn('Start review', () => say(P, w.queue.startReview(a, x.id, now()), 'Review started.')));
        if (x.status === 'IN_REVIEW') {
          btns.push(D.btn('Request more information', () => say(P, w.queue.requestInfo(a, x.id, noteIn.value, now()), 'Noted. The dashboard sent nothing: follow up by hand.'), { quiet: true }),
            D.btn('Flag: possible duplicate', () => say(P, w.queue.flag(a, x.id, 'POSSIBLE_DUPLICATE', noteIn.value, now()), 'Flag raised.'), { quiet: true }),
            D.btn('Approve in principle (owner)', () => say(P, w.queue.approve(a, x.id, now()), 'Approved in principle by a person. Not an account, a price or an order.'), { disabled: false }));
        }
        if (x.status === 'INFO_REQUESTED') btns.push(D.btn('The answer arrived', () => say(P, w.queue.infoReceived(a, x.id, now()), 'Back in review.')));
        if (['EMAIL_VERIFIED', 'IN_REVIEW', 'INFO_REQUESTED', 'APPROVED_IN_PRINCIPLE', 'ONBOARDING'].includes(x.status)) btns.push(D.btn('Reject', () => say(P, w.queue.reject(a, x.id, noteIn.value, now()), 'Rejected. The applicant is not told by the dashboard.'), { danger: true }));
        const flags = x.flags.map(f => ({ id: f.id, kind: f.kind, text: f.text, state: f.resolved ? 'Resolved: ' + f.resolution : 'Open', act: f.resolved ? '—' : D.btn('Resolve', () => say(P, w.queue.resolveFlag(a, x.id, f.id, noteIn.value, now()), 'Flag resolved.'), { quiet: true }) }));
        const steps = x.onboarding ? D.table('Onboarding steps for ' + x.id, [{ key: 'id', label: 'Step' }, { key: 'label', label: 'What' }, { key: 'state', label: 'State' }, { key: 'act', label: 'Action' }], x.onboarding.map(s => ({ id: s.id, label: s.label, state: s.done ? 'Done: ' + s.note : 'Not done', act: D.btn(s.done ? 'Un-tick' : 'Mark done', () => say(P, w.queue.setStep(a, x.id, s.id, !s.done, noteIn.value, now()), 'Step updated (a person\'s word).'), { quiet: true }) }))) : null;
        kids.push(D.group(D.h3(x.id + ': ' + (v.storeName || '—')), D.kv([{ k: 'Status', v: D.say(x.status) }, { k: 'Buyer', v: v.buyerName + ' (' + v.buyerEmail + ')' }, { k: 'Store type', v: v.storeType }, { k: 'Where', v: v.location ? [v.location.city, v.location.region].join(', ') : '—' },
          { k: 'Email check', v: x.emailVerified, label: 'SIMULATED' }, { k: 'Free-mail address', v: v.freeMailAddress ? 'Yes (a person should look closer)' : 'No' }, { k: 'Access granted', v: 'No. ' + (x.provisional ? x.provisional.status : '—') }]),
          blockers.length ? D.banner('Cannot be approved yet: ' + blockers.join(', '), 'warn') : null, flags.length ? D.table('Flags for ' + x.id, [{ key: 'id', label: 'Flag' }, { key: 'kind', label: 'Kind' }, { key: 'text', label: 'Note' }, { key: 'state', label: 'State' }, { key: 'act', label: 'Action' }], flags) : null, steps,
          ['IN_REVIEW', 'INFO_REQUESTED', 'APPROVED_IN_PRINCIPLE', 'ONBOARDING', 'EMAIL_VERIFIED'].includes(x.status) ? D.field('Note for this action (5 to 300 characters; no health, tax, bank or card details)', noteIn) : null, D.row(...btns)));
      }
      return D.page(P, TITLES[P], 'Applications wait here for a person. Only the owner can approve; the furthest an application goes is "ready for a person to set up in Shopify".', ...kids);
    }

    function rolesAudit() {
      const w = W(); const P = 'wpRolesAuditPanel'; const a = actor(); const kids = [D.banner('PREVIEW. These roles describe what Shopify B2B would later enforce. The dashboard grants none of it.', 'preview')];
      for (const r of M.que.PARTNER_ROLES) kids.push(D.group(D.h3(r.label + ' (fixture)'), D.p('Future capabilities'), D.list(r.futureCapabilities), D.p('Future limits'), D.list(r.futureLimits), D.note('What the dashboard can do for this role: nothing. ' + r.note)));
      const v = w.queue.auditView(a, now());
      if (!v.ok) kids.push(D.h3('Audit trail'), D.status('Not shown. ' + M.dom.codeText(v.code), 'bad'));
      else kids.push(D.h3('Audit trail'), D.kv([{ k: 'Entries', v: v.entries.length }, { k: 'Chain intact', v: v.chain.ok ? 'Yes' : 'NO: tampering suspected' }]),
        D.table('Latest audit entries', [{ key: 'at', label: 'When' }, { key: 'who', label: 'Who' }, { key: 'action', label: 'Action' }, { key: 'target', label: 'Target' }, { key: 'outcome', label: 'Result' }, { key: 'code', label: 'Code' }],
          v.entries.slice(-25).reverse().map(e => ({ at: String(e.at || '').replace('T', ' ').slice(0, 19), who: (e.actor && (e.actor.role || e.actor.id)) || '—', action: e.action, target: e.target, outcome: e.outcome, code: e.code }))));
      return D.page(P, TITLES[P], 'The two partner roles, and who did what.', ...kids);
    }

    function decisions() {
      const w = W(); const P = 'wpDecisionsPanel'; const a = actor(); const s = w.decisions.summary();
      const note = D.input({ maxlength: '300', 'aria-label': 'Note for the decision' });
      const kids = [D.banner('These are YOUR decisions. Nothing here decides for you, and ticking one changes nothing else.', 'info'), D.kv([{ k: 'Open', v: s.counts.OPEN }, { k: 'Decided', v: s.counts.DECIDED }, { k: 'Deferred', v: s.counts.DEFERRED }]), D.note(s.note),
        D.field('Note (at least 10 characters: what was decided and where it is written down)', note), statusLine(P),
        D.table('Owner decisions', [{ key: 'id', label: 'ID' }, { key: 'text', label: 'Decision' }, { key: 'who', label: 'Who' }, { key: 'state', label: 'State' }, { key: 'act', label: 'Action' }],
          w.decisions.items().map(i => ({ id: i.id, text: i.text, who: i.who, state: i.status + (i.note ? ': ' + i.note : ''),
            act: h('span', null, D.btn('Decided', () => say(P, w.decisions.setStatus(a, i.id, 'DECIDED', note.value, now()), i.id + ' recorded as decided.'), { quiet: true, aria: 'Mark ' + i.id + ' decided' }), D.btn('Later', () => say(P, w.decisions.setStatus(a, i.id, 'DEFERRED', note.value, now()), i.id + ' deferred.'), { quiet: true, aria: 'Defer ' + i.id })) })))];
      return D.page(P, TITLES[P], 'Twenty-three decisions before anything is printed or launched.', ...kids);
    }

    const RENDER = { wpLandingPanel: landing, wpInvitationsPanel: invitations, wpReviewPanel: review, wpRolesAuditPanel: rolesAudit, wpDecisionsPanel: decisions };
    return { PAGES, TITLES, render(id) { const f = RENDER[id]; if (!f) throw new Error('he-wp-pages: unknown page ' + id); return f(); }, reset() { world = null; lastGate = null; formApp = null; invitationForForm = null; draftForm = Object.assign({}, FIELD_DEFAULTS); } };
  }
  return { PAGES, TITLES, ZONES, create };
}));
