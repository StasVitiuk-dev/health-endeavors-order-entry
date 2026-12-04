// CUSTOMER ACCOUNTS (CA) — DASHBOARD PREVIEW PAGES (internal support and audit only; fixtures only).
// Four pages, shown only when the preview flag is on. Customer accounts are OPTIONAL and live in Shopify (the source of truth); guest checkout stays. This is NOT a login
// system: it creates no accounts, changes no customer, merges nothing, sends nothing and stores no health information. The website owns the customer-facing account link.
// Built only with the injected safe builder h(). Dual-mode (browser HE.mcc namespace; Node require for tests that supply a fake h).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const api = factory({ dom: m('he-mcc-dom'), demo: m('he-mcc-demo'), pol: m('he-ca-policy'), dir: m('he-ca-directory'), con: m('he-ca-consent'), dup: m('he-ca-duplicates'), chk: m('he-ca-checklist') });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-ca-pages'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';
  const PAGES = [
    { id: 'caLookupPanel', label: 'Account Support Lookup' },
    { id: 'caConsentPanel', label: 'Consent & Access Log' },
    { id: 'caDuplicatesPanel', label: 'Duplicates & Merge Escalation' },
    { id: 'caChecklistPanel', label: 'Accounts Setup Checklist' },
  ];
  const TITLES = PAGES.reduce((a, p) => { a[p.id] = p.label; return a; }, {});
  const RULES = ['Accounts are optional. Guest checkout stays on.', 'Shopify holds the real customer records. This page shows made-up fixtures.', 'No health questionnaires and no sensitive health information, ever.',
    'Staff see masked details. Owners and administrators can reveal one field at a time; every reveal is logged.', 'Consent is never assumed: no record means "may not market". Having an account is not consent.', 'Nothing here edits, merges, deletes, exports or messages a customer.'];

  function create(ctx) {
    const h = ctx.h; const D = M.dom.make(h, ctx.isNode);
    let world = null; const msgs = {}; let found = null; let revealed = null;
    const W = () => world || (world = M.demo.buildCa(ctx.now()));
    const actor = () => ({ role: String(ctx.role() || 'visitor'), id: 'signed-in' });
    const now = () => ctx.now();
    const say = (page, res, okText) => { const ok = !!(res && res.ok); const text = ok ? okText : 'Not done. ' + M.dom.codeText(res && res.code); msgs[page] = { tone: ok ? 'good' : 'bad', text }; ctx.announce(text); ctx.redraw(page); return ok; };
    const statusLine = (page) => { const s = msgs[page]; return D.status(s ? s.text : '', s ? s.tone : 'info'); };
    const killBar = (page) => {
      const w = W(); const a = actor(); const k = w.gstate.killed;
      return D.group(D.banner(k ? 'KILL SWITCH ENGAGED: lookups and requests are refused until the owner lifts it.' : 'Kill switch is off. Managers, administrators and the owner can pull it; only the owner lifts it.', k ? 'stop' : 'info'),
        D.btn(k ? 'Lift kill switch (owner)' : 'Pull the kill switch', () => { const pol = M.pol.policy; const r = k ? pol.lift(w.gstate, a) : pol.kill(w.gstate, a, now()); if (r.result.allowed) Object.assign(w.gstate, r.state); say(page, { ok: r.result.allowed, code: r.result.code }, k ? 'Kill switch lifted.' : 'Kill switch engaged.'); }, { danger: !k, quiet: k }));
    };
    const head = (page) => [D.banner('PREVIEW with made-up customers. Nothing is connected to Shopify or to real customer data.', 'preview'), D.h3('Rules this page keeps'), D.list(RULES), killBar(page)];
    const consentRows = (p) => M.con.view(p).map(c => ({ channel: c.channel, state: c.state, may: c.mayMarket ? 'Yes' : 'No: ' + c.why, source: c.source, when: c.updatedAt || '—' }));

    function lookup() {
      const w = W(); const P = 'caLookupPanel'; const a = actor();
      const by = D.select(M.dir.BY.map(b => ({ value: b, label: { email: 'Email address', orderNumber: 'Order number', shopifyId: 'Shopify customer id', name: 'Full name' }[b] || b })), 'email');
      const val = D.input({ maxlength: '120' }); const reason = D.select(M.pol.REASONS.map(r => ({ value: r, label: r.replace(/_/g, ' ').toLowerCase() })), 'ORDER_QUESTION');
      const kids = [...head(P), D.h3('Find a customer'), D.note('Type the whole value (a full email, a full order number such as SYN-#1001, the Shopify id, or the full name). There is no partial search and no "show everyone". Up to ' + M.dir.MAX_RESULTS + ' matches. Try avery.stone@example.com.'),
        D.field('Look up by', by), D.field('Exact value', val), D.field('Why are you looking? (required, kept in the access log)', reason),
        D.row(D.btn('Look up', () => { const r = w.directory.lookup(a, { by: by.value, value: val.value, reason: reason.value }, now()); revealed = null; found = r.ok ? r.results : []; say(P, r, r.count + ' match(es). Details are masked.'); }))];
      if (found) {
        if (!found.length) kids.push(D.p('No match.', 'mccEmpty'));
        for (const p of found) {
          const ro = D.select([{ value: 'email', label: 'Email' }, { value: 'phone', label: 'Phone' }], 'email', { 'aria-label': 'Field to reveal for ' + p.shopifyCustomerId });
          kids.push(D.group(D.h3(p.name + ' (' + p.shopifyCustomerId + ')'), D.banner('Fixture. ' + p.note, 'info'),
            D.kv([{ k: 'Email (masked)', v: p.email }, { k: 'Phone (masked)', v: p.phone }, { k: 'Account', v: p.accountState }, { k: 'Guest checkout customer', v: p.isGuest ? 'Yes (no account; normal)' : 'No' }, { k: 'Customer since', v: p.createdAt }]),
            D.table('Orders (fixtures)', [{ key: 'orderNumber', label: 'Order' }, { key: 'date', label: 'Date' }, { key: 'status', label: 'Status' }, { key: 'totalLabel', label: 'Total' }], p.orders || []),
            D.table('Marketing consent', [{ key: 'channel', label: 'Channel' }, { key: 'state', label: 'State' }, { key: 'may', label: 'May market?' }, { key: 'source', label: 'Source' }, { key: 'when', label: 'Updated' }], consentRows(p)),
            D.row(ro, D.btn('Reveal (owner or administrator; logged)', () => { const r = w.directory.reveal(a, p.shopifyCustomerId, ro.value, reason.value, now()); revealed = r.ok ? { id: p.shopifyCustomerId, field: ro.value, value: r.value } : null; say(P, r, 'Revealed and logged.'); }, { quiet: true })),
            revealed && revealed.id === p.shopifyCustomerId ? D.banner('Revealed ' + revealed.field + ': ' + revealed.value + ' (fixture, logged)', 'warn') : null));
        }
      }
      kids.push(statusLine(P));
      return D.page(P, TITLES[P], 'Answer a support question about one customer\'s account or order, using masked fixtures.', ...kids);
    }

    function consent() {
      const w = W(); const P = 'caConsentPanel'; const a = actor(); const kids = [...head(P)];
      const log = w.directory.accessLog(a, now());
      kids.push(D.h3('Access log'));
      if (!log.ok) kids.push(D.status('Not shown. ' + M.dom.codeText(log.code) + ' Only the owner and administrators read the access log.', 'bad'));
      else {
        kids.push(D.kv([{ k: 'Lookups', v: log.summary.lookups }, { k: 'Reveals', v: log.summary.reveals }, { k: 'Refused', v: log.summary.refused }, { k: 'Alert threshold (proposed)', v: M.dir.LOOKUP_ALERT_PER_HOUR + ' lookups an hour', label: 'OWNER_INPUT_REQUIRED' }]),
          log.alerts.length ? D.banner('Alert: ' + log.alerts.join('; '), 'stop') : null,
          D.table('Latest entries', [{ key: 'at', label: 'When' }, { key: 'who', label: 'Who' }, { key: 'action', label: 'Action' }, { key: 'target', label: 'Target (masked)' }, { key: 'outcome', label: 'Result' }, { key: 'detail', label: 'Detail' }],
            log.entries.slice(-20).reverse().map(e => ({ at: String(e.at || '').replace('T', ' ').slice(0, 19), who: (e.actor && e.actor.role) || '—', action: e.action, target: e.target, outcome: e.outcome, detail: e.detail || '' })), 'No lookups yet. Use Account Support Lookup first.'));
      }
      const id = D.input({ value: 'SYN-gid-1001' }), ch = D.select(['email', 'sms'], 'email'), des = D.select(['UNSUBSCRIBED', 'SUBSCRIBED'], 'UNSUBSCRIBED'), why = D.input({ maxlength: '200' });
      kids.push(D.h3('Ask for a consent change'), D.note('The dashboard cannot change consent. This records a request for a person to make in Shopify. Unsubscribing is always easy. "Subscribed" needs a written reference (at least 20 characters) that the customer asked, because staff cannot consent for a customer.'),
        D.field('Customer id', id), D.field('Channel', ch), D.field('Requested state', des), D.field('Reason or written reference', why),
        D.row(D.btn('Record the request', () => say(P, w.consent.request(a, id.value, ch.value, des.value, why.value, now()), 'Request recorded for a person to act on in Shopify. Nothing was changed.'))), statusLine(P));
      const reqs = w.consent.all(); kids.push(D.table('Requests so far', [{ key: 'id', label: 'Request' }, { key: 'shopifyCustomerId', label: 'Customer' }, { key: 'channel', label: 'Channel' }, { key: 'desired', label: 'Requested' }, { key: 'status', label: 'Status' }], reqs, 'No requests yet.'));
      return D.page(P, TITLES[P], 'What each customer agreed to, who has looked at what, and consent-change requests.', ...kids);
    }

    function duplicates() {
      const w = W(); const P = 'caDuplicatesPanel'; const a = actor(); const kids = [...head(P)];
      const mp = w.directory.maskedProfiles(a, now());
      if (!mp.ok) { kids.push(D.status('Not shown. ' + M.dom.codeText(mp.code), 'bad')); return D.page(P, TITLES[P], 'Possible duplicate customers.', ...kids); }
      const groups = M.dup.detect(mp.profiles);
      kids.push(D.h3('Possible duplicates (' + groups.length + ')'), D.banner('This page only SUGGESTS. It never merges. A person merges in Shopify, then records what was done here.', 'preview'));
      const note = D.input({ maxlength: '300', 'aria-label': 'Note' });
      kids.push(D.field('Note (what you noticed, or what was done; no health information)', note));
      for (const g of groups) {
        kids.push(D.group(D.h3(g.profileIds.join(' and ')), D.kv([{ k: 'Why they look alike', v: g.reasons.join(', ') }, { k: 'Confidence', v: g.confidence }, { k: 'Consent to keep if merged', v: 'email ' + M.dup.advisedConsent(mp.profiles.filter(p => g.profileIds.includes(p.shopifyCustomerId))).email + ', sms ' + M.dup.advisedConsent(mp.profiles.filter(p => g.profileIds.includes(p.shopifyCustomerId))).sms }]),
          D.row(D.btn('Raise an escalation', () => say(P, w.escalations.open(a, g, note.value, now()), 'Escalation opened. Nothing was merged.'), { quiet: true }))));
      }
      kids.push(statusLine(P), D.h3('Escalations'), D.table('Escalations', [{ key: 'id', label: 'Escalation' }, { key: 'profiles', label: 'Profiles' }, { key: 'status', label: 'Status' }, { key: 'act', label: 'Action' }],
        w.escalations.all().map(e => ({ id: e.id, profiles: e.profileIds.join(', '), status: e.status,
          act: h('span', null, D.btn('Acknowledge', () => say(P, w.escalations.acknowledge(a, e.id, now()), 'Acknowledged.'), { quiet: true, aria: 'Acknowledge ' + e.id }), D.btn('Resolved by hand', () => say(P, w.escalations.resolve(a, e.id, note.value, now()), 'Recorded as resolved by a person. The dashboard did not check Shopify.'), { quiet: true, aria: 'Mark ' + e.id + ' resolved' }), D.btn('Not a duplicate', () => say(P, w.escalations.dismiss(a, e.id, now()), 'Dismissed.'), { quiet: true, aria: 'Dismiss ' + e.id })) })), 'No escalations yet.'),
        D.h3('Steps for a person (in Shopify)'), h('ol', { class: 'mccList' }, M.dup.STEPS.map(s => h('li', null, s))));
      return D.page(P, TITLES[P], 'Spot two records that may be the same person and hand it to a person to fix in Shopify.', ...kids);
    }

    function checklist() {
      const w = W(); const P = 'caChecklistPanel'; const a = actor(); const s = w.checklist.summary(); const note = D.input({ maxlength: '300', 'aria-label': 'Evidence note' });
      const kids = [D.banner('PREVIEW. These are YOUR decisions and Shopify settings. Nothing here changes Shopify, and no real customer data is used.', 'preview'), D.kv([{ k: 'Items', v: s.total }, { k: 'Done', v: s.counts.DONE }, { k: 'Ready to go live', v: s.ready ? 'Yes' : 'No' }]), D.note(s.note || ''),
        D.field('Evidence note (what you decided or checked, and where it is written; at least 10 characters)', note), statusLine(P),
        D.table('Owner checklist', [{ key: 'id', label: 'ID' }, { key: 'label', label: 'Item' }, { key: 'status', label: 'Status' }, { key: 'act', label: 'Action' }],
          w.checklist.items().map(i => ({ id: i.id, label: i.label, status: D.say(i.status) + (i.evidence ? ': ' + i.evidence : ''), act: D.btn('Mark done', () => say(P, w.checklist.setStatus(a, i.id, 'DONE', note.value, now()), i.id + ' recorded as done.'), { quiet: true, aria: 'Mark ' + i.id + ' done' }) }))),
        D.h3('Who owns what'), D.list(['The WEBSITE owns the customer-facing account link, menu and account experience.', 'The DASHBOARD owns only internal support and audit views (these pages).', 'SHOPIFY owns the accounts, the sign-in and the customer records.'])];
      return D.page(P, TITLES[P], 'The owner\'s list before optional customer accounts are switched on in Shopify.', ...kids);
    }

    const RENDER = { caLookupPanel: lookup, caConsentPanel: consent, caDuplicatesPanel: duplicates, caChecklistPanel: checklist };
    return { PAGES, TITLES, render(id) { const f = RENDER[id]; if (!f) throw new Error('he-ca-pages: unknown page ' + id); return f(); }, reset() { world = null; found = null; revealed = null; } };
  }
  return { PAGES, TITLES, RULES, create };
}));
