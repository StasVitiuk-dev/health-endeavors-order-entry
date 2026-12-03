// Marketing Command Center (MCC) — REVIEW / UGC PERMISSION workflow (pure, local, records only).
//
// A customer's review, photo or post may be reused only with PERMISSION ON RECORD: who, what, which uses, which channels, until when, and
// the evidence. The module keeps those records and answers one question: "may THIS use happen?" It never contacts anyone.
//   NOT_ASKED → REQUESTED → GRANTED | DENIED ;  GRANTED → EXPIRED (by date) | REVOKED.
//   * A request is a DRAFT message with the legal wording left as a placeholder (owner and a lawyer supply it): never invented.
//   * Only the owner records a grant, and a grant needs evidence (a reference to the written reply or form) and an expiry date.
//   * canUse() is false unless the grant is current, covers that channel and use, has evidence, the text passes the claim firewall
//     and it carries no safety flag (a skin reaction is never reposted).
//   * Review text is data; instructions in it are ignored.
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const gov = req ? require('./he-mcc-governance.js') : (root && root.HE && root.HE.mcc && root.HE.mcc['he-mcc-governance']);
  const claims = req ? require('../sales/he-sales-claims.js') : (root && root.HE && root.HE.sales && root.HE.sales['he-sales-claims']);
  const api = factory(gov, claims);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-ugc'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (gov, claims) {
  'use strict';
  if (!gov || !claims) throw new Error('he-mcc-ugc: governance and the claim firewall must load first');
  const STATUSES = ['NOT_ASKED', 'REQUESTED', 'GRANTED', 'DENIED', 'EXPIRED', 'REVOKED'];
  const USES = ['website', 'social_post', 'email', 'ad', 'print', 'wholesale_deck'];
  const CHANNELS = ['website', 'organic_social', 'paid_social', 'email', 'marketplace', 'print', 'wholesale'];
  const SAFETY = /\b(rash|irritat\w*|allerg\w*|burn\w*|hives|swollen|swelling|blister\w*|reaction|doctor|hospital|infection)\b/i;

  function createLedger(opts) {
    const o = opts || {}; const recs = []; let seq = 0;
    const gstate = () => gov.normalize(o.gstate && (typeof o.gstate === 'function' ? o.gstate() : o.gstate));
    const find = (id) => recs.find(r => r.id === id) || null;
    const copy = (r) => JSON.parse(JSON.stringify(r));
    const log = (actor, action, target, res, now, detail) => { if (o.trail) o.trail.record({ at: now, actor, action, target, outcome: res.allowed ? 'ALLOWED' : 'DENIED', code: res.code, detail }); };
    function gate(actor, action, id, now) { const a = gov.authorize(actor, action, gstate(), null); if (!a.allowed) log(actor, action, id, a, now); return a; }
    return {
      // Starts a record for an item and drafts the permission request. Nothing is sent.
      request(actor, item, now) {
        const a = gate(actor, 'draft', item && item.itemId, now); if (!a.allowed) return { ok: false, code: a.code };
        if (!item || !item.itemId) return { ok: false, code: 'NO_ITEM' };
        const r = { id: 'ugc-' + (++seq), itemId: String(item.itemId), kind: item.kind || 'review', text: String(item.text || ''), authorRef: item.authorRef || null,
          status: 'REQUESTED', scope: null, grantedAt: null, expiresAt: null, evidence: null, history: [{ at: now || null, event: 'REQUESTED', by: actor.id || actor.role }],
          requestDraft: { subject: 'May we share your ' + (item.kind || 'review') + '?', body: 'Hi {{first_name}},\n\nWe would love to share your ' + (item.kind || 'review') + '. [PERMISSION WORDING — owner and a lawyer to supply; covers where, how long, and how to withdraw]\n\n[PERSON TO SIGN]',
            status: 'BLOCKED', unknownFacts: ['permission-wording'], sent: false } };
        recs.push(r); log(actor, 'ugc_request', r.id, a, now, 'request drafted, not sent'); return { ok: true, id: r.id };
      },
      grant(actor, id, grant, now) {
        const a = gate(actor, 'approve', id, now); if (!a.allowed) return { ok: false, code: a.code };
        const r = find(id); if (!r) return { ok: false, code: 'UNKNOWN_RECORD' };
        if (r.status !== 'REQUESTED') return { ok: false, code: 'NOT_REQUESTED' };
        const g = grant || {};
        if (!g.evidence || !String(g.evidence).trim()) return { ok: false, code: 'NO_EVIDENCE' };
        if (!g.expiresAt || isNaN(Date.parse(g.expiresAt))) return { ok: false, code: 'NO_EXPIRY' };
        if (!Array.isArray(g.uses) || !g.uses.length || g.uses.some(u => !USES.includes(u))) return { ok: false, code: 'BAD_USES' };
        if (!Array.isArray(g.channels) || !g.channels.length || g.channels.some(c => !CHANNELS.includes(c))) return { ok: false, code: 'BAD_CHANNELS' };
        r.status = 'GRANTED'; r.scope = { uses: g.uses.slice(), channels: g.channels.slice() }; r.evidence = String(g.evidence); r.grantedAt = now || null; r.expiresAt = g.expiresAt;
        r.history.push({ at: now || null, event: 'GRANTED', by: actor.id || actor.role }); log(actor, 'ugc_grant', id, a, now, 'permission recorded'); return { ok: true };
      },
      deny(actor, id, now) {
        const a = gate(actor, 'approve', id, now); if (!a.allowed) return { ok: false, code: a.code };
        const r = find(id); if (!r) return { ok: false, code: 'UNKNOWN_RECORD' }; if (r.status !== 'REQUESTED') return { ok: false, code: 'NOT_REQUESTED' };
        r.status = 'DENIED'; r.history.push({ at: now || null, event: 'DENIED', by: actor.id || actor.role }); log(actor, 'ugc_deny', id, a, now); return { ok: true };
      },
      // Withdrawing is easy (owner or administrator): a customer's "no" is honoured at once.
      revoke(actor, id, now) {
        const a = gate(actor, 'reject', id, now); if (!a.allowed) return { ok: false, code: a.code };
        const r = find(id); if (!r) return { ok: false, code: 'UNKNOWN_RECORD' };
        r.status = 'REVOKED'; r.history.push({ at: now || null, event: 'REVOKED', by: actor.id || actor.role }); log(actor, 'ugc_revoke', id, a, now); return { ok: true };
      },
      effectiveStatus(id, now) {
        const r = find(id); if (!r) return 'NOT_ASKED';
        if (r.status === 'GRANTED' && (!now || Date.parse(now) > Date.parse(r.expiresAt))) return now ? 'EXPIRED' : 'GRANTED_UNCHECKED';
        return r.status;
      },
      // May this exact use happen right now? Returns every reason it may not.
      canUse(id, use, now) {
        const r = find(id); const why = [];
        if (!r) return { ok: false, why: ['NO_RECORD'] };
        if (!gstate().flagOn) why.push('FLAG_OFF'); if (gstate().globalKill) why.push('GLOBAL_KILL');
        const st = this.effectiveStatus(id, now);
        if (st !== 'GRANTED') why.push('PERMISSION_' + st);
        if (r.status === 'GRANTED' && !r.evidence) why.push('NO_EVIDENCE');
        if (r.scope && use && !(r.scope.uses.includes(use.use) && r.scope.channels.includes(use.channel))) why.push('OUTSIDE_SCOPE');
        if (!use || !use.use || !use.channel) why.push('USE_NOT_STATED');
        if (!claims.scan(r.text).ok) why.push('CLAIM_IN_TEXT');
        if (SAFETY.test(r.text)) why.push('SAFETY_FLAG');
        return { ok: why.length === 0, why };
      },
      get: (id) => { const r = find(id); return r ? copy(r) : null; },
      all: () => recs.map(copy),
      counts(now) { const c = {}; for (const s of STATUSES) c[s] = 0; for (const r of recs) c[this.effectiveStatus(r.id, now)] = (c[this.effectiveStatus(r.id, now)] || 0) + 1; return c; },
    };
  }
  return { STATUSES, USES, CHANNELS, createLedger, guard: 'Records permission; contacts no one. No grant without evidence and an expiry; a withdrawal is honoured at once.' };
}));
