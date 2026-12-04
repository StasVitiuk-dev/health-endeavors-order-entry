// WHOLESALE PARTNER PORTAL (WP) — INVITATION LEDGER (pure, local, in-memory, fixtures only).
// The owner HANDWRITES a different four-digit code on a card when he gives it to a prequalified store in person; nothing unique is printed.
//   * The code is UNIQUE among ACTIVE invitations, EXPIRES (PROPOSED 14 days; allowed 1 to 60), is SINGLE USE (the application consumes it and ties it to that
//     one store) and can be REVOKED at any time. Trivial codes (0000, 1111, 1234, 4321…) are refused.
//   * A code only identifies the in-person prospect and opens the preview and application flow. This module has no function that grants access, an account,
//     a session, a price, checkout or ordering; the codes it keeps are visible in full to the owner and administrators only.
//   * Every create, revoke, expiry and consumption is written to the audit trail.
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const api = factory(m('he-wp-policy'), m('he-mcc-audit'), m('he-ca-policy'));
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-wp-invitations'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (wp, aud, ca) {
  'use strict';
  if (!wp || !aud || !ca) throw new Error('he-wp-invitations: policy, audit and the sensitive-data guard must load first');
  const DEFAULT_TTL_DAYS = 14, MIN_TTL_DAYS = 1, MAX_TTL_DAYS = 60;   // PROPOSED; the owner decides
  const TRIVIAL = (c) => /^(\d)\1{3}$/.test(c) || '0123456789'.includes(c) || '9876543210'.includes(c) || ['1212', '2580', '1004', '2000', '1122', '6969', '4200'].includes(c);
  const DAY = 86400000;
  const ms = (iso) => Date.parse(iso);

  function createLedger(opts) {
    const o = opts || {};
    const gs = () => wp.policy.normalize(typeof o.gstate === 'function' ? o.gstate() : o.gstate);
    const trail = o.trail || aud.createTrail();
    const list = []; let seq = 0;
    const rec = (actor, action, target, ok, code, detail, at) => trail.record({ at, actor, action, target, outcome: ok ? 'ALLOWED' : 'DENIED', code, detail });
    const find = (id) => list.find(i => i.id === id) || null;
    const status = (i, now) => (i.status === 'ACTIVE' && now && ms(now) > ms(i.expiresAt)) ? 'EXPIRED' : i.status;
    const activeAt = (i, now) => !!now && status(i, now) === 'ACTIVE';
    const view = (i, now, full) => ({ id: i.id, code: full ? i.code : '••••', label: i.label, status: status(i, now), createdAt: i.createdAt, expiresAt: i.expiresAt, consumedAt: i.consumedAt, revokedAt: i.revokedAt, applicationId: i.applicationId, synthetic: true });
    const L = {
      DEFAULT_TTL_DAYS, MIN_TTL_DAYS, MAX_TTL_DAYS,
      create(actor, x, now) {
        const a = wp.policy.authorize(actor, 'wp_invite_create', gs());
        if (!a.allowed) { rec(actor, 'invite_create', 'refused', false, a.code, a.reason, now); return { ok: false, code: a.code }; }
        const d = x || {}; const code = String(d.code == null ? '' : d.code);
        const bad = (c) => { rec(actor, 'invite_create', 'refused', false, c, null, now); return { ok: false, code: c }; };
        if (!/^\d{4}$/.test(code)) return bad('CODE_MUST_BE_FOUR_DIGITS');
        if (TRIVIAL(code)) return bad('CODE_TOO_GUESSABLE');
        if (!now || isNaN(ms(now))) return bad('NEED_TIME');
        if (list.some(i => i.code === code && activeAt(i, now))) return bad('CODE_ALREADY_ACTIVE');
        const days = d.ttlDays == null ? DEFAULT_TTL_DAYS : d.ttlDays;
        if (!Number.isInteger(days) || days < MIN_TTL_DAYS || days > MAX_TTL_DAYS) return bad('BAD_LIFETIME');
        const label = String(d.label || '').trim(); if (!label || label.length > 60) return bad('LABEL_REQUIRED_MAX_60');
        if (ca.scanRecord(label).length) return bad('SENSITIVE_TEXT');
        const inv = { id: 'inv-' + (++seq), code, label, status: 'ACTIVE', createdAt: now, expiresAt: new Date(ms(now) + days * DAY).toISOString(), consumedAt: null, revokedAt: null, applicationId: null, expiredLogged: false };
        list.push(inv); rec(actor, 'invite_created', inv.id, true, 'OK', 'expires ' + inv.expiresAt.slice(0, 10), now);
        return { ok: true, id: inv.id, expiresAt: inv.expiresAt };
      },
      revoke(actor, id, now) {
        const a = wp.policy.authorize(actor, 'wp_invite_revoke', gs());
        if (!a.allowed) { rec(actor, 'invite_revoke', String(id), false, a.code, a.reason, now); return { ok: false, code: a.code }; }
        const i = find(id); if (!i) { rec(actor, 'invite_revoke', String(id), false, 'UNKNOWN_INVITATION', null, now); return { ok: false, code: 'UNKNOWN_INVITATION' }; }
        if (status(i, now) !== 'ACTIVE') { rec(actor, 'invite_revoke', id, false, 'NOT_ACTIVE', status(i, now), now); return { ok: false, code: 'NOT_ACTIVE' }; }
        i.status = 'REVOKED'; i.revokedAt = now || null; rec(actor, 'invite_revoked', id, true, 'OK', null, now); return { ok: true };
      },
      // Used by the gate: the ACTIVE invitation behind a code, or null. Also says why not, for the audit trail only.
      lookup(code, now) {
        const c = String(code == null ? '' : code);
        const hits = list.filter(i => i.code === c);
        const live = hits.find(i => activeAt(i, now)); if (live) return { invitation: live, reason: 'ACTIVE' };
        if (!hits.length) return { invitation: null, reason: 'NO_SUCH_CODE' };
        const last = hits[hits.length - 1]; return { invitation: null, reason: status(last, now) };
      },
      // Single use: the application consumes the invitation and is tied to it. A second application is refused.
      consume(invitationId, applicationId, now) {
        const i = find(invitationId); if (!i) return { ok: false, code: 'UNKNOWN_INVITATION' };
        if (status(i, now) !== 'ACTIVE') { rec({ id: 'system', role: 'system' }, 'invite_consume', invitationId, false, 'NOT_ACTIVE', status(i, now), now); return { ok: false, code: 'NOT_ACTIVE' }; }
        i.status = 'CONSUMED'; i.consumedAt = now || null; i.applicationId = applicationId; rec({ id: 'system', role: 'system' }, 'invite_consumed', invitationId, true, 'OK', 'application ' + applicationId, now); return { ok: true };
      },
      isActive(invitationId, now) { const i = find(invitationId); return !!(i && activeAt(i, now)); },
      // Writes one "expired" audit event per invitation, once.
      sweep(now) { let n = 0; for (const i of list) if (status(i, now) === 'EXPIRED' && !i.expiredLogged) { i.expiredLogged = true; rec({ id: 'system', role: 'system' }, 'invite_expired', i.id, true, 'EXPIRED', null, now); n += 1; } return n; },
      // Suggests a free, non-trivial code from a number the caller supplies (the page uses the browser's random source; the engine has none).
      suggestCode(entropy, now) {
        let n = Math.abs(Math.trunc(Number(entropy) || 0)) % 10000;
        for (let k = 0; k < 10000; k++, n = (n + 1) % 10000) { const c = String(n).padStart(4, '0'); if (!TRIVIAL(c) && !list.some(i => i.code === c && activeAt(i, now))) return c; }
        return null;
      },
      list(actor, now) {
        const a = wp.policy.authorize(actor, 'wp_invite_view', gs()); if (!a.allowed) return { ok: false, code: a.code };
        const full = wp.policy.authorize(actor, 'wp_invite_view_codes', gs()).allowed;
        return { ok: true, invitations: list.map(i => view(i, now, full)) };
      },
      get(id, now) { const i = find(id); return i ? view(i, now, false) : null; },
      counts(now) { const c = { ACTIVE: 0, CONSUMED: 0, REVOKED: 0, EXPIRED: 0 }; for (const i of list) c[status(i, now)] += 1; return c; },
      trail,
      guard: 'Invitation records only. A code identifies an in-person prospect and opens the preview and application flow; it grants nothing else.',
    };
    return L;
  }
  return { DEFAULT_TTL_DAYS, MIN_TTL_DAYS, MAX_TTL_DAYS, TRIVIAL, createLedger };
}));
