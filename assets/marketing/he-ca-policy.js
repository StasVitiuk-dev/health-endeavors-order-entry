// CUSTOMER ACCOUNTS (CA), dashboard side — POLICY, sensitive-data guard and masking (pure, local, fixtures only).
//
//   * Who may do what with customer records in the internal support view; what NO ONE may do (edit, merge, delete, export, message, change consent,
//     create or reset a login, impersonate, list everyone, store health data, connect to Shopify or production). Built on he-preview-policy.
//   * The sensitive-data guard refuses, anywhere in a record: passwords, tokens and keys, card or bank numbers, ID numbers, date of birth, and ANY
//     health information (health, medical, allergy, condition, skin concern, pregnancy, symptoms, questionnaire fields; health words in a note).
//   * Masking: names show first name and last initial; email and phone are masked on screen; revealing needs the owner or an administrator.
// No clock, no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const pp = req ? require('./he-preview-policy.js') : (root && root.HE && root.HE.mcc && root.HE.mcc['he-preview-policy']);
  const api = factory(pp);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-ca-policy'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (pp) {
  'use strict';
  if (!pp) throw new Error('he-ca-policy: he-preview-policy must load first');
  const SENIOR = ['owner', 'administrator', 'manager'], STAFF = ['owner', 'administrator', 'manager', 'employee'];
  const FORBIDDEN = ['edit_customer', 'merge_customers', 'delete_customer', 'export_customers', 'send_message', 'change_consent', 'create_login', 'reset_password',
    'impersonate_customer', 'list_all_customers', 'store_health_data', 'connect_shopify', 'read_production'];
  const policy = pp.createPolicy({ id: 'customer-accounts', forbidden: FORBIDDEN, actions: {
    ca_lookup: STAFF, ca_view_consent: STAFF, ca_reveal: ['owner', 'administrator'], ca_view_access_log: ['owner', 'administrator'],
    ca_escalate: STAFF, ca_acknowledge_escalation: SENIOR, ca_resolve_escalation: ['owner', 'administrator'], ca_dismiss_escalation: ['owner', 'administrator'],
    ca_request_consent_change: STAFF, ca_flag_duplicates: SENIOR.concat(['ai_agent']), ca_manage_checklist: ['owner'] } });
  policy.assertInvariants();

  // ---- sensitive-data guard --------------------------------------------------------------------------
  // Key names are checked by word: long words anywhere in the name ("medicalHistory"), short ones only as whole words ("ssn", not "businessName").
  const BAD_KEY_WORDS = ['password', 'passwd', 'passcode', 'secret', 'token', 'apikey', 'cardnumber', 'creditcard', 'accountnumber', 'routingnumber', 'socialsecurity',
    'birth', 'health', 'medical', 'medication', 'diagnos', 'allerg', 'symptom', 'pregnan', 'skintype', 'skinconcern', 'skinissue', 'questionnaire', 'quiz', 'condition', 'eczema', 'psoriasis', 'acne'];
  const BAD_KEY_TOKENS = ['ssn', 'dob', 'pwd', 'cvv', 'cvc', 'pan', 'iban', 'pin'];
  function keyTokens(k) { return String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); }
  // extra: { words: [...], tokens: [...] } lets another subsystem add its own list (the wholesale portal adds tax-ID and bank words).
  function badKey(k, extra) {
    const toks = keyTokens(k); const joined = toks.join(''); const x = extra || {};
    return BAD_KEY_WORDS.concat(x.words || []).some(w => joined.includes(w)) || BAD_KEY_TOKENS.concat(x.tokens || []).some(t => toks.includes(t));
  }
  const HEALTH_WORDS = /\b(health|medical|medication|medicine|prescription|diagnos\w*|allerg\w*|rash|eczema|psoriasis|acne|dermatitis|pregnan\w*|symptom\w*|disease|illness|condition|skin concern\w*|sensitive skin|doctor|hospital|therapy|infection)\b/i;
  const SECRET_VALUE = /\b(shpat_|shpss_|shpca_|sk_live_|pk_live_|AKIA[0-9A-Z]{8,}|eyJ[A-Za-z0-9_-]{10,}\.)|Bearer\s+\S{8,}|(password|passcode|pin)\s*[:=]/i;
  function luhn(d) { let sum = 0, alt = false; for (let i = d.length - 1; i >= 0; i--) { let n = +d[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } sum += n; alt = !alt; } return sum % 10 === 0; }
  function looksLikeCard(s) { const m = String(s).replace(/[ -]/g, '').match(/\d{13,19}/g); return !!(m && m.some(luhn)); }
  // Returns every problem found, with its path. Empty list = clean.
  function scanRecord(obj, path, extraKeys) {
    const out = []; const here = path || '';
    if (obj == null) return out;
    if (typeof obj === 'string') {
      if (HEALTH_WORDS.test(obj)) out.push({ path: here, reason: 'HEALTH_INFORMATION' });
      if (SECRET_VALUE.test(obj)) out.push({ path: here, reason: 'SECRET_OR_PASSWORD' });
      if (looksLikeCard(obj)) out.push({ path: here, reason: 'CARD_NUMBER' });
      return out;
    }
    if (typeof obj === 'number') { if (looksLikeCard(String(obj))) out.push({ path: here, reason: 'CARD_NUMBER' }); return out; }
    if (Array.isArray(obj)) { obj.forEach((x, i) => out.push(...scanRecord(x, here + '[' + i + ']', extraKeys))); return out; }
    if (typeof obj === 'object') {
      for (const k of Object.keys(obj)) {
        if (badKey(k, extraKeys)) out.push({ path: here + '.' + k, reason: 'FORBIDDEN_FIELD' });
        out.push(...scanRecord(obj[k], here + '.' + k, extraKeys));
      }
    }
    return out;
  }
  const isClean = (o) => scanRecord(o).length === 0;

  // ---- masking ---------------------------------------------------------------------------------------
  function maskEmail(e) { const s = String(e == null ? '' : e); const i = s.indexOf('@'); if (i < 1) return '***'; return s[0] + '***' + s.slice(i); }
  function maskPhone(p) { const d = String(p == null ? '' : p).replace(/\D/g, ''); return d.length < 4 ? '***' : '***-***-' + d.slice(-4); }
  function maskName(first, last) { const f = String(first || '').trim(), l = String(last || '').trim(); return (f || '—') + (l ? ' ' + l[0].toUpperCase() + '.' : ''); }
  const ACCOUNT_STATES = ['GUEST_ONLY', 'ACCOUNT_ACTIVE', 'ACCOUNT_INVITED', 'UNKNOWN'];
  const REASONS = ['ORDER_QUESTION', 'RETURN_OR_REFUND', 'ACCOUNT_ACCESS_HELP', 'DUPLICATE_REVIEW', 'CONSENT_QUESTION', 'OTHER_SUPPORT'];

  return { FORBIDDEN, policy, scanRecord, isClean, badKey, keyTokens, luhn, maskEmail, maskPhone, maskName, ACCOUNT_STATES, REASONS,
    guard: 'Internal support view only. No edit, merge, delete, export, message, consent change, login or health data. Masked by default.' };
}));
