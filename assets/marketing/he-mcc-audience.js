// Marketing Command Center (MCC) — AUDIENCE / SEGMENT DEFINITIONS (pure, local, definitions only).
//
// A segment here is a RULE in words and parameters ("people whose first order was placed"), never a list of people.
//   * No person, email address, phone number or count is ever stored: a definition that contains an email-like string, a phone-like number or
//     a size other than UNKNOWN is refused. Real sizes would come from a connected source, which does not exist yet.
//   * Every definition names the consent it needs, the suppression lists it must honour, and a minimum size (an owner decision, null until set).
//   * A definition is DEFINITION_ONLY until the owner approves the wording; approval is bound to the exact definition (any edit voids it).
//   * "Ready" means only "a person may use this audience once consent evidence and a suppression list exist"; eligibilityGate() lists what is missing.
// No clock, no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const gov = req ? require('./he-mcc-governance.js') : (root && root.HE && root.HE.mcc && root.HE.mcc['he-mcc-governance']);
  const api = factory(gov);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-audience'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (gov) {
  'use strict';
  if (!gov) throw new Error('he-mcc-audience: governance must load first');
  const KINDS = ['FIRST_ORDER', 'REPEAT_BUYER', 'LAPSED', 'NEWSLETTER_SUBSCRIBER', 'WHOLESALE_PROSPECT', 'PRODUCT_INTEREST', 'CUSTOM'];
  const CONSENT = ['EMAIL_MARKETING', 'SMS_MARKETING', 'TRANSACTIONAL_ONLY', 'NOT_APPLICABLE'];
  const SUPPRESSION = ['UNSUBSCRIBED', 'BOUNCED', 'COMPLAINED', 'DO_NOT_CONTACT', 'ORDER_ISSUE_OPEN'];
  const REQUIRED_SUPPRESSION = ['UNSUBSCRIBED', 'BOUNCED', 'COMPLAINED', 'DO_NOT_CONTACT'];
  const EMAILISH = /[A-Z0-9._%+-]{1,64}@[A-Z0-9.-]{1,255}\.[A-Z]{2,}/i; const PHONEISH = /(\+?\d[\d\s().-]{8,}\d)/;
  const SENSITIVE = /\b(health|medical|condition|diagnos\w*|allerg\w*|eczema|psoriasis|acne|pregnan\w*|disease|illness|prescription|skin concern\w*)\b/i;   // never segment on health

  // Starting points. Parameters that need a number are null: the owner decides.
  const TEMPLATES = [
    { key: 'first-order', name: 'First-time buyers', kind: 'FIRST_ORDER', description: 'People who placed their first order.', params: { withinDays: null }, consentNeeded: 'EMAIL_MARKETING' },
    { key: 'repeat', name: 'Repeat buyers', kind: 'REPEAT_BUYER', description: 'People with two or more orders.', params: { minOrders: 2 }, consentNeeded: 'EMAIL_MARKETING' },
    { key: 'lapsed', name: 'Lapsed buyers', kind: 'LAPSED', description: 'People whose last order was a long time ago.', params: { lapsedAfterDays: null }, consentNeeded: 'EMAIL_MARKETING' },
    { key: 'newsletter', name: 'Newsletter subscribers', kind: 'NEWSLETTER_SUBSCRIBER', description: 'People who signed up for the newsletter.', params: {}, consentNeeded: 'EMAIL_MARKETING' },
    { key: 'wholesale', name: 'Wholesale prospects', kind: 'WHOLESALE_PROSPECT', description: 'Stores the owner chose to contact (business contacts, not shoppers).', params: {}, consentNeeded: 'NOT_APPLICABLE' },
  ];

  function validate(def) {
    const d = (def && typeof def === 'object') ? def : {};
    const problems = [];
    if (!d.name || !String(d.name).trim()) problems.push('NO_NAME');
    if (!KINDS.includes(d.kind)) problems.push('BAD_KIND');
    if (!CONSENT.includes(d.consentNeeded)) problems.push('BAD_CONSENT');
    if (!Array.isArray(d.suppression) || REQUIRED_SUPPRESSION.some(s => !d.suppression.includes(s)) || d.suppression.some(s => !SUPPRESSION.includes(s))) problems.push('SUPPRESSION_INCOMPLETE');
    if (d.size !== 'UNKNOWN') problems.push('SIZE_MUST_BE_UNKNOWN');
    const text = JSON.stringify([d.name, d.description, d.params]);
    if (EMAILISH.test(text)) problems.push('CONTAINS_EMAIL_ADDRESS'); if (PHONEISH.test(text)) problems.push('CONTAINS_PHONE_NUMBER');
    if (SENSITIVE.test(text)) problems.push('SENSITIVE_HEALTH_SEGMENT');
    for (const k of Object.keys(d)) if (/^(people|persons|customers|recipients|emails|members|contacts|list)$/i.test(k)) problems.push('CONTAINS_PEOPLE_FIELD_' + k.toUpperCase());
    return { ok: problems.length === 0, problems };
  }
  function fromTemplate(key) {
    const t = TEMPLATES.find(x => x.key === key); if (!t) return null;
    return { id: 'seg-' + t.key, name: t.name, kind: t.kind, description: t.description, params: Object.assign({}, t.params), consentNeeded: t.consentNeeded,
      suppression: REQUIRED_SUPPRESSION.slice(), minSize: null, size: 'UNKNOWN', status: 'DEFINITION_ONLY', owner: 'owner', approval: null };
  }
  function material(d) { return { name: d.name, kind: d.kind, description: d.description, params: d.params, consentNeeded: d.consentNeeded, suppression: d.suppression, minSize: d.minSize }; }

  function createStore(opts) {
    const o = opts || {}; const defs = [];
    const gstate = () => gov.normalize(o.gstate && (typeof o.gstate === 'function' ? o.gstate() : o.gstate));
    const find = (id) => defs.find(d => d.id === id) || null;
    const copy = (d) => JSON.parse(JSON.stringify(d));
    const log = (actor, action, id, a, now) => { if (o.trail) o.trail.record({ at: now, actor, action, target: id, outcome: a.allowed ? 'ALLOWED' : 'DENIED', code: a.code, detail: a.reason }); };
    return {
      add(actor, def, now) {
        const a = gov.authorize(actor, 'draft', gstate(), null); log(actor, 'audience_add', def && def.id, a, now); if (!a.allowed) return { ok: false, code: a.code };
        const d = Object.assign({ minSize: null, size: 'UNKNOWN', status: 'DEFINITION_ONLY', owner: 'owner', approval: null }, copy(def || {}));
        const v = validate(d); if (!v.ok) return { ok: false, code: 'INVALID', problems: v.problems };
        if (!d.id) d.id = 'seg-' + (defs.length + 1); if (find(d.id)) return { ok: false, code: 'DUPLICATE_ID' };
        d.status = 'DEFINITION_ONLY'; d.approval = null; defs.push(d); return { ok: true, id: d.id };
      },
      edit(actor, id, changes, now) {
        const a = gov.authorize(actor, 'edit_content', gstate(), null); log(actor, 'audience_edit', id, a, now); if (!a.allowed) return { ok: false, code: a.code };
        const d = find(id); if (!d) return { ok: false, code: 'UNKNOWN_SEGMENT' };
        const next = Object.assign({}, d, copy(changes || {})); const v = validate(next); if (!v.ok) return { ok: false, code: 'INVALID', problems: v.problems };
        Object.assign(d, next); d.approval = null; d.status = 'DEFINITION_ONLY'; return { ok: true };
      },
      approve(actor, id, now) {
        const d = find(id); if (!d) return { ok: false, code: 'UNKNOWN_SEGMENT' };
        const r = gov.approve({ kind: 'audience', channel: 'internal', subject: d.name, body: JSON.stringify(material(d)), facts: [] }, actor, gstate(), now); log(actor, 'audience_approve', id, { allowed: r.ok, code: r.code, reason: r.reason }, now);
        if (!r.ok) return { ok: false, code: r.code }; d.approval = r.approval; d.status = 'APPROVED_DEFINITION'; return { ok: true };
      },
      isApproved(id) { const d = find(id); return !!(d && d.approval && d.status === 'APPROVED_DEFINITION' && d.approval.fingerprint === gov.fingerprint({ kind: 'audience', channel: 'internal', subject: d.name, body: JSON.stringify(material(d)), facts: [] })); },
      // What is still missing before a person may use this audience (it never reaches "sent").
      eligibilityGate(id, evidence) {
        const d = find(id); if (!d) return ['UNKNOWN_SEGMENT'];
        const e = evidence || {}; const missing = [];
        if (!this.isApproved(id)) missing.push('DEFINITION_NOT_APPROVED');
        if (d.minSize == null) missing.push('MINIMUM_SIZE_NOT_DECIDED');
        if (d.consentNeeded !== 'NOT_APPLICABLE' && d.consentNeeded !== 'TRANSACTIONAL_ONLY' && !e.consentSource) missing.push('NO_CONSENT_SOURCE');
        if (!e.suppressionSource) missing.push('NO_SUPPRESSION_LIST_SOURCE');
        if (d.size === 'UNKNOWN') missing.push('SIZE_UNKNOWN_NO_DATA_SOURCE');
        return missing;
      },
      get: (id) => { const d = find(id); return d ? copy(d) : null; },
      all: () => defs.map(copy),
      describe(id) { const d = find(id); return d ? d.name + ': ' + d.description + ' Needs ' + d.consentNeeded.toLowerCase().replace(/_/g, ' ') + ' consent; always excludes ' + d.suppression.join(', ').toLowerCase().replace(/_/g, ' ') + '. Size: unknown (no data source connected).' : ''; },
    };
  }
  return { KINDS, CONSENT, SUPPRESSION, REQUIRED_SUPPRESSION, TEMPLATES, validate, fromTemplate, createStore,
    guard: 'Definitions only: rules in words. No person, address, phone number, count or health-based segment can be stored.' };
}));
