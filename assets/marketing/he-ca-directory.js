// CUSTOMER ACCOUNTS (CA) — SUPPORT DIRECTORY: synthetic fixtures, precise lookup, reveal, and the access log (pure, local, READ-ONLY).
//
// Every record is a SYNTHETIC fixture (example.com addresses, SYN- ids, fake amounts). Shopify stays the future source of truth: nothing here is
// read from, or written to, Shopify or production. There is no function to change, merge, delete or export a customer.
//   * Lookup needs a reason and an EXACT, precise query (a full email, an order number, a Shopify id, or a full first-and-last name). No wildcards,
//     no partial matching and no "list everyone". Results come back masked; more than five matches returns only a count.
//   * Revealing a full email or phone is for the owner and administrators, needs a reason, and is logged. An AI agent can look up nothing.
//   * A guest (no account) is a normal customer. Every lookup, reveal and refusal is written to the audit trail; the access log is read from it.
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const api = factory(m('he-ca-policy'), m('he-mcc-audit'));
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-ca-directory'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (ca, aud) {
  'use strict';
  if (!ca || !aud) throw new Error('he-ca-directory: he-ca-policy and he-mcc-audit must load first');
  const MAX_RESULTS = 5;
  const LOOKUP_ALERT_PER_HOUR = 20;   // PROPOSED; the owner may change it
  const BY = ['email', 'orderNumber', 'shopifyId', 'name'];

  // Eight synthetic customers. Two pairs are deliberate duplicates; two are guests; consent states differ; none has a health field.
  const o = (n, d, s) => ({ orderNumber: 'SYN-#' + n, date: d, status: s || 'FIXTURE', totalLabel: '[AMOUNT — fixture, not real]' });
  const c = (id, first, last, email, phone, zip, state, created, orders, em, sms) => ({ shopifyCustomerId: 'SYN-gid-' + id, synthetic: true, first, last, email, phone, postcode: zip, accountState: state, createdAt: created, orders,
    consent: { email: { state: em[0], source: em[1], updatedAt: em[2] }, sms: { state: sms[0], source: sms[1], updatedAt: sms[2] } } });
  const FIXTURES = [
    c(1001, 'Avery', 'Stone', 'avery.stone@example.com', '+1 555 010 1001', 'SYN-ZIP-A', 'ACCOUNT_ACTIVE', '2026-10-02', [o(1001, '2026-10-02'), o(1017, '2026-11-14')], ['SUBSCRIBED', 'fixture: checkout checkbox', '2026-10-02'], ['NOT_SUBSCRIBED', 'fixture', '2026-10-02']),
    c(1002, 'Blair', 'Nguyen', 'blair.nguyen@example.com', '+1 555 010 1002', 'SYN-ZIP-B', 'GUEST_ONLY', '2026-10-09', [o(1005, '2026-10-09')], ['UNKNOWN', 'no record', null], ['UNKNOWN', 'no record', null]),
    c(1003, 'Casey', 'Marlow', 'casey.marlow@example.com', '+1 555 010 1003', 'SYN-ZIP-C', 'ACCOUNT_INVITED', '2026-10-20', [o(1009, '2026-10-20')], ['UNSUBSCRIBED', 'fixture: unsubscribe link', '2026-11-02'], ['NOT_SUBSCRIBED', 'fixture', '2026-10-20']),
    c(1004, 'Devon', 'Park', 'devon.park@example.com', '+1 555 010 1004', 'SYN-ZIP-D', 'ACCOUNT_ACTIVE', '2026-11-01', [o(1012, '2026-11-01'), o(1020, '2026-11-20'), o(1024, '2026-11-28')], ['SUBSCRIBED', 'fixture: account preferences', '2026-11-01'], ['SUBSCRIBED', 'fixture: written opt-in', '2026-11-01']),
    c(1005, 'Emery', 'Quill', 'emery.quill@example.com', '+1 555 010 1005', 'SYN-ZIP-E', 'GUEST_ONLY', '2026-11-05', [o(1014, '2026-11-05')], ['SUBSCRIBED', 'fixture: checkout checkbox', '2026-11-05'], ['UNKNOWN', 'no record', null]),
    c(1006, 'Emery', 'Quill', 'Emery.Quill@Example.com', '+1 555 010 9999', 'SYN-ZIP-E', 'ACCOUNT_ACTIVE', '2026-11-18', [o(1022, '2026-11-18')], ['UNKNOWN', 'no record', null], ['UNKNOWN', 'no record', null]),   // same person as 1005 (same email, different case)
    c(1007, 'Finley', 'Ross', 'finley.ross+shop@example.com', '+1 555 010 1007', 'SYN-ZIP-F', 'GUEST_ONLY', '2026-11-22', [o(1026, '2026-11-22')], ['NOT_SUBSCRIBED', 'fixture', '2026-11-22'], ['NOT_SUBSCRIBED', 'fixture', '2026-11-22']),
    c(1008, 'Finley', 'R', 'finley.ross@example.com', '+1 555 010 1007', 'SYN-ZIP-F', 'ACCOUNT_ACTIVE', '2026-11-25', [o(1028, '2026-11-25')], ['SUBSCRIBED', 'fixture: account preferences', '2026-11-25'], ['NOT_SUBSCRIBED', 'fixture', '2026-11-25']),   // same phone and a plus-variant email as 1007
  ];

  function maskedView(p) {
    return { shopifyCustomerId: p.shopifyCustomerId, synthetic: true, name: ca.maskName(p.first, p.last), email: ca.maskEmail(p.email), phone: ca.maskPhone(p.phone),
      accountState: p.accountState, isGuest: p.accountState === 'GUEST_ONLY', createdAt: p.createdAt,
      orders: p.orders.map(x => ({ orderNumber: x.orderNumber, date: x.date, status: x.status, totalLabel: x.totalLabel })),
      consent: JSON.parse(JSON.stringify(p.consent)), note: 'Fixture data. Shopify is the source of truth; nothing here can be changed from the dashboard.' };
  }
  const norm = (s) => String(s == null ? '' : s).trim().toLowerCase();
  const orderKey = (s) => norm(s).replace(/^syn-/, '').replace(/^#/, '');

  function createDirectory(opts) {
    const x = opts || {};
    const records = (x.records || FIXTURES).map(r => JSON.parse(JSON.stringify(r)));
    for (const r of records) { const bad = ca.scanRecord(r); if (bad.length) throw new Error('he-ca-directory: a record holds forbidden data: ' + bad.map(b => b.path + ':' + b.reason).join(', ')); if (r.synthetic !== true) throw new Error('he-ca-directory: only synthetic fixtures are allowed in this preview'); }
    const trail = x.trail || aud.createTrail();
    const gs = () => ca.policy.normalize(typeof x.gstate === 'function' ? x.gstate() : x.gstate);
    const rec = (actor, action, target, ok, code, detail, at) => trail.record({ at, actor, action, target, outcome: ok ? 'ALLOWED' : 'DENIED', code, detail });

    function validQuery(q) {
      if (!q || typeof q !== 'object') return { ok: false, code: 'NO_QUERY' };
      if (!BY.includes(q.by)) return { ok: false, code: 'BAD_FIELD' };
      const v = String(q.value == null ? '' : q.value).trim();
      if (/[*%?_\\]/.test(v.replace(/^SYN-gid-|^SYN-#/, '').replace(/[-_]/g, ''))) return { ok: false, code: 'NO_WILDCARDS' };
      if (q.by === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return { ok: false, code: 'FULL_EMAIL_REQUIRED' };
      if (q.by === 'name' && !/^\S{2,}\s+\S{2,}/.test(v)) return { ok: false, code: 'FULL_NAME_REQUIRED' };
      if (q.by === 'orderNumber' && !/^(SYN-)?#?[A-Za-z0-9-]{3,24}$/i.test(v)) return { ok: false, code: 'BAD_ORDER_NUMBER' };
      if (q.by === 'shopifyId' && !/^[A-Za-z0-9:_/-]{4,60}$/.test(v)) return { ok: false, code: 'BAD_SHOPIFY_ID' };
      return { ok: true, value: v };
    }
    function matches(q, v) {
      const n = norm(v);
      return records.filter(r => q.by === 'email' ? norm(r.email) === n : q.by === 'name' ? norm(r.first + ' ' + r.last) === n
        : q.by === 'shopifyId' ? norm(r.shopifyCustomerId) === n : r.orders.some(o2 => orderKey(o2.orderNumber) === orderKey(v)));
    }
    const dir = {
      lookup(actor, q, now) {
        const a = ca.policy.authorize(actor, 'ca_lookup', gs());
        if (!a.allowed) { rec(actor, 'ca_lookup', 'refused', false, a.code, a.reason, now); return { ok: false, code: a.code, reason: a.reason }; }
        if (!q || !ca.REASONS.includes(q.reason)) { rec(actor, 'ca_lookup', 'refused', false, 'REASON_REQUIRED', 'a reason from the list is required', now); return { ok: false, code: 'REASON_REQUIRED' }; }
        const v = validQuery(q);
        if (!v.ok) { rec(actor, 'ca_lookup', 'refused', false, v.code, 'query not precise enough', now); return { ok: false, code: v.code }; }
        const hits = matches(q, v.value);
        const target = q.by + ':' + (q.by === 'email' ? ca.maskEmail(v.value) : q.by === 'name' ? ca.maskName(v.value.split(/\s+/)[0], v.value.split(/\s+/).slice(1).join(' ')) : v.value);
        rec(actor, 'ca_lookup', target, true, 'OK', 'reason=' + q.reason + ' matches=' + hits.length, now);
        if (hits.length > MAX_RESULTS) return { ok: true, count: hits.length, results: [], note: 'Too many matches: narrow your search.' };
        return { ok: true, count: hits.length, results: hits.map(maskedView) };
      },
      reveal(actor, shopifyCustomerId, field, reason, now) {
        const a = ca.policy.authorize(actor, 'ca_reveal', gs());
        if (!a.allowed) { rec(actor, 'ca_reveal', String(shopifyCustomerId), false, a.code, a.reason, now); return { ok: false, code: a.code }; }
        if (!['email', 'phone'].includes(field)) { rec(actor, 'ca_reveal', String(shopifyCustomerId), false, 'BAD_FIELD', field, now); return { ok: false, code: 'BAD_FIELD' }; }
        if (!ca.REASONS.includes(reason)) { rec(actor, 'ca_reveal', String(shopifyCustomerId), false, 'REASON_REQUIRED', null, now); return { ok: false, code: 'REASON_REQUIRED' }; }
        const r = records.find(p => p.shopifyCustomerId === shopifyCustomerId);
        if (!r) { rec(actor, 'ca_reveal', String(shopifyCustomerId), false, 'NOT_FOUND', null, now); return { ok: false, code: 'NOT_FOUND' }; }
        rec(actor, 'ca_reveal', r.shopifyCustomerId, true, 'OK', 'field=' + field + ' reason=' + reason, now);
        return { ok: true, field, value: r[field], note: 'Revealed and logged.' };
      },
      // Masked profiles for the duplicate view; never the raw record.
      maskedProfiles(actor, now) {
        const a = ca.policy.authorize(actor, 'ca_flag_duplicates', gs());
        if (!a.allowed) { rec(actor, 'ca_masked_profiles', 'all', false, a.code, a.reason, now); return { ok: false, code: a.code }; }
        return { ok: true, profiles: records.map(r => ({ shopifyCustomerId: r.shopifyCustomerId, email: r.email, phone: r.phone, first: r.first, last: r.last, postcode: r.postcode, accountState: r.accountState, consent: r.consent })) };
      },
      // The log of who looked at whom. Owner and administrator only. Flags an unusual number of lookups by one person in one hour.
      accessLog(actor, now) {
        const a = ca.policy.authorize(actor, 'ca_view_access_log', gs());
        if (!a.allowed) { rec(actor, 'ca_view_access_log', 'log', false, a.code, a.reason, now); return { ok: false, code: a.code }; }
        const rows = trail.all().filter(e => /^ca_(lookup|reveal)$/.test(e.action));
        const per = {}; for (const e of rows) { if (e.outcome !== 'ALLOWED') continue; const k = (e.actor.id || e.actor.role) + '|' + String(e.at || '').slice(0, 13); per[k] = (per[k] || 0) + 1; }
        const alerts = Object.keys(per).filter(k => per[k] > LOOKUP_ALERT_PER_HOUR).map(k => ({ actor: k.split('|')[0], hour: k.split('|')[1], lookups: per[k], note: 'More than the proposed ' + LOOKUP_ALERT_PER_HOUR + ' per hour: worth a conversation.' }));
        return { ok: true, entries: rows, alerts, summary: { lookups: rows.filter(e => e.action === 'ca_lookup' && e.outcome === 'ALLOWED').length, reveals: rows.filter(e => e.action === 'ca_reveal' && e.outcome === 'ALLOWED').length, refused: rows.filter(e => e.outcome === 'DENIED').length } };
      },
      trail, count: () => records.length,
      guard: 'Read-only support lookup on synthetic fixtures. Nothing can be edited, merged, deleted, exported or sent.',
    };
    return dir;
  }
  return { MAX_RESULTS, LOOKUP_ALERT_PER_HOUR, BY, FIXTURES, maskedView, createDirectory };
}));
