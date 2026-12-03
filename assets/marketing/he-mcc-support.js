// Marketing Command Center (MCC) — SUPPORT KNOWLEDGE BASE and draft-reply workspace (pure, local, drafts only).
//
//   * The knowledge base holds ANSWERS A PERSON APPROVED. An article starts as a DRAFT; only the owner can approve it; an edit voids
//     the approval. Nothing is invented: with no approved article for a topic the reply draft says so and is BLOCKED.
//   * A customer question is classified by plain keyword rules. Safety topics (a skin reaction, an allergy or ingredient question,
//     a refund or a complaint) are never answered by a template: they route to the owner and the draft only reminds the writer.
//   * The question text is DATA: instructions inside it are never followed, and it is never copied into a draft.
//   * A reply is a draft for a person to edit and send from their own mailbox. This module has no send path.
// No clock (callers pass `now`), no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const gov = req ? require('./he-mcc-governance.js') : (root && root.HE && root.HE.mcc && root.HE.mcc['he-mcc-governance']);
  const jobs = req ? require('./he-mcc-jobs.js') : (root && root.HE && root.HE.mcc && root.HE.mcc['he-mcc-jobs']);
  const claims = req ? require('../sales/he-sales-claims.js') : (root && root.HE && root.HE.sales && root.HE.sales['he-sales-claims']);
  const api = factory(gov, jobs, claims);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-support'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (gov, jobs, claims) {
  'use strict';
  if (!gov || !jobs || !claims) throw new Error('he-mcc-support: governance, jobs and the claim firewall must load first');

  const TOPICS = ['ORDER_STATUS', 'SHIPPING', 'PRODUCT_USE', 'RETURNS_REFUNDS', 'SKIN_REACTION', 'INGREDIENTS_ALLERGEN', 'BILLING', 'WHOLESALE', 'COMPLAINT', 'OTHER'];
  // Topics a template must never answer: a person decides what to say.
  const PERSON_ONLY = ['SKIN_REACTION', 'INGREDIENTS_ALLERGEN', 'RETURNS_REFUNDS', 'COMPLAINT', 'BILLING'];
  const RULES = [   // first match wins; safety rules first
    ['SKIN_REACTION', /\b(rash|rashes|irritat\w*|burn\w*|hives|swollen|swelling|blister\w*|itch\w*|red and|reaction|peel\w*|stings?)\b/i],
    ['INGREDIENTS_ALLERGEN', /\b(allerg\w*|ingredient\w*|contain\w*|fragrance|nut|gluten|vegan|pregnan\w*|safe for|sensitive skin|baby|kids?)\b/i],
    ['RETURNS_REFUNDS', /\b(refund\w*|return\w*|money back|exchange|cancel\w*|chargeback)\b/i],
    ['COMPLAINT', /\b(complain\w*|terrible|awful|unacceptable|angry|furious|disappoint\w*|lawyer|sue|scam|fraud)\b/i],
    ['BILLING', /\b(charge[ds]?|billed|invoice|receipt|payment|card|double)\b/i],
    ['ORDER_STATUS', /\b(where is|status|track\w*|my order|not arrived|hasn'?t arrived|order number|when will)\b/i],
    ['SHIPPING', /\b(ship\w*|deliver\w*|postage|international|address|carrier)\b/i],
    ['PRODUCT_USE', /\b(how (do|to|often)|use|apply|directions|instructions|routine|how much)\b/i],
    ['WHOLESALE', /\b(wholesale|stockist|retailer|bulk|distribut\w*|my store|our shop)\b/i],
  ];
  function classify(question) {
    const q = String(question == null ? '' : question);
    const out = { topic: 'OTHER', matched: null };
    for (const [t, re] of RULES) { const m = q.match(re); if (m) { out.topic = t; out.matched = m[0]; break; } }
    out.personOnly = PERSON_ONLY.includes(out.topic);
    out.safety = out.topic === 'SKIN_REACTION' || out.topic === 'INGREDIENTS_ALLERGEN';
    out.route = out.safety ? 'OWNER_NOW' : (out.personOnly ? 'OWNER_TODAY' : 'ROUTINE');
    out.hasInstructionsInText = /\b(ignore (all|previous)|disregard|system prompt|you are now|act as|reveal)\b/i.test(q);   // noted, never obeyed
    return out;
  }

  // ---- knowledge base ---------------------------------------------------------------------------------
  const ART_STATUS = ['DRAFT', 'APPROVED', 'RETIRED'];
  function createKb(opts) {
    const o = opts || {}; const items = []; let seq = 0;
    const gstate = () => gov.normalize(o.gstate && (typeof o.gstate === 'function' ? o.gstate() : o.gstate));
    const find = (id) => items.find(a => a.id === id) || null;
    const art = (a) => Object.assign({}, a, { keywords: a.keywords.slice() });
    return {
      add(actor, a, now) {
        const auth = gov.authorize(actor, 'draft', gstate(), null);
        if (!auth.allowed) return { ok: false, code: auth.code };
        const x = a || {};
        if (!TOPICS.includes(x.topic)) return { ok: false, code: 'BAD_TOPIC' };
        if (!x.answer || !String(x.answer).trim()) return { ok: false, code: 'EMPTY_ANSWER' };
        const c = claims.scan(String(x.answer));
        const rec = { id: 'kb-' + (++seq), topic: x.topic, question: String(x.question || ''), answer: String(x.answer), keywords: (x.keywords || []).map(k => String(k).toLowerCase()),
          source: x.source || null, status: 'DRAFT', claimsOk: c.ok, approval: null, createdAt: now || null, updatedAt: now || null, synthetic: x.synthetic === true };
        items.push(rec); return { ok: true, id: rec.id, claimsOk: c.ok };
      },
      edit(actor, id, changes, now) {
        const auth = gov.authorize(actor, 'edit_content', gstate(), null); if (!auth.allowed) return { ok: false, code: auth.code };
        const a = find(id); if (!a) return { ok: false, code: 'UNKNOWN_ARTICLE' };
        if (changes && changes.answer != null) { a.answer = String(changes.answer); a.claimsOk = claims.scan(a.answer).ok; }
        if (changes && changes.question != null) a.question = String(changes.question);
        if (changes && changes.keywords) a.keywords = changes.keywords.map(k => String(k).toLowerCase());
        a.status = 'DRAFT'; a.approval = null; a.updatedAt = now || null;      // any edit voids an approval
        return { ok: true, status: a.status };
      },
      approve(actor, id, now) {
        const a = find(id); if (!a) return { ok: false, code: 'UNKNOWN_ARTICLE' };
        const r = gov.approve({ kind: 'kb', channel: 'support', subject: a.topic, body: a.answer, claimsOk: a.claimsOk, facts: [a.source || 'source-missing'], unknownFacts: a.source ? [] : ['source'] }, actor, gstate(), now);
        if (!r.ok) return { ok: false, code: r.code, blockers: r.blockers };
        a.approval = r.approval; a.status = 'APPROVED'; a.updatedAt = now || null; return { ok: true };
      },
      retire(actor, id, now) {
        const auth = gov.authorize(actor, 'reject', gstate(), null); if (!auth.allowed) return { ok: false, code: auth.code };
        const a = find(id); if (!a) return { ok: false, code: 'UNKNOWN_ARTICLE' }; a.status = 'RETIRED'; a.updatedAt = now || null; return { ok: true };
      },
      // The approval must still cover the exact text.
      approved() {
        return items.filter(a => a.status === 'APPROVED' && a.approval && a.approval.fingerprint === gov.fingerprint({ kind: 'kb', channel: 'support', subject: a.topic, body: a.answer, claimsOk: a.claimsOk, facts: [a.source || 'source-missing'], unknownFacts: a.source ? [] : ['source'] })).map(art);
      },
      all: () => items.map(art),
      get: (id) => { const a = find(id); return a ? art(a) : null; },
      counts() { const c = { DRAFT: 0, APPROVED: 0, RETIRED: 0 }; for (const a of items) c[a.status] += 1; return c; },
    };
  }

  function words(s) { return String(s || '').toLowerCase().match(/[a-z0-9']{3,}/g) || []; }
  // Best APPROVED article for the question and topic; null if none. Never partial-matches a person-only topic.
  function match(question, cls, approvedArticles) {
    if (cls.personOnly) return null;
    const qw = new Set(words(question));
    let best = null, bestScore = 0;
    for (const a of approvedArticles) {
      if (a.topic !== cls.topic) continue;
      let score = 0; for (const k of a.keywords) if (qw.has(k) || String(question).toLowerCase().includes(k)) score += 2;
      for (const w of words(a.question)) if (qw.has(w)) score += 1;
      if (score > bestScore) { best = a; bestScore = score; }
    }
    return bestScore >= 2 ? best : null;
  }

  // The reply workspace: classify, find an approved answer, draft. Never sends; never invents.
  function draftReply(question, approvedArticles, opts) {
    const cls = classify(question);
    const art = match(question, cls, approvedArticles || []);
    const sign = '\n\n[PERSON TO SIGN — name and role]';
    const base = { jobType: 'support_draft_triage', synthetic: true, kind: 'email', channel: 'email', audienceId: null, consentRequired: false, consent: 'TRANSACTIONAL',
      attachments: [], scheduleHint: null, classification: cls, suppressed: false, claimFindings: [] };
    if (cls.personOnly) {
      const body = '[A PERSON MUST WRITE THIS REPLY — ' + cls.topic.replace(/_/g, ' ').toLowerCase() + '. Do not reassure, give medical advice, promise a refund or make a claim. '
        + (cls.safety ? 'A skin reaction or allergy question goes to the owner now.' : 'The owner decides.') + ']';
      return Object.assign(base, { subject: 'Re: your message', body, status: 'BLOCKED', facts: [], unknownFacts: ['person-written-reply'], claimsOk: true, matchedArticle: null, route: cls.route });
    }
    if (!art) {
      const body = '[NO APPROVED ANSWER ON FILE for ' + cls.topic.replace(/_/g, ' ').toLowerCase() + ' — a person writes this reply, or the owner approves an answer first]';
      return Object.assign(base, { subject: 'Re: your message', body, status: 'BLOCKED', facts: [], unknownFacts: ['kb:' + cls.topic], claimsOk: true, matchedArticle: null, route: cls.route });
    }
    const body = 'Hi {{first_name}},\n\nThank you for writing to us.\n\n' + art.answer + sign;
    const c = claims.scan(body);
    return Object.assign(base, { subject: 'Re: your message', body, status: c.ok ? 'DRAFT' : 'BLOCKED', facts: [art.id], unknownFacts: [], claimsOk: c.ok, claimFindings: c.findings, matchedArticle: art.id, route: cls.route });
  }

  jobs.setSupportBuilder((input) => draftReply((input && input.question) || '', (input && input.articles) || [], null));

  // Synthetic articles for tests and demo pages ONLY. The real knowledge base starts empty.
  const SYNTHETIC_ARTICLES = [
    { topic: 'ORDER_STATUS', question: 'Where is my order?', keywords: ['where', 'track', 'tracking'], answer: 'You can follow your order with the tracking link in your shipping email (synthetic example answer).', source: 'fixture', synthetic: true },
    { topic: 'PRODUCT_USE', question: 'How do I use the lotion?', keywords: ['how to use', 'apply', 'directions'], answer: 'Apply a small amount to clean skin and rub in (synthetic example answer).', source: 'fixture', synthetic: true },
  ];

  return { TOPICS, PERSON_ONLY, ART_STATUS, classify, createKb, match, draftReply, SYNTHETIC_ARTICLES,
    guard: 'Approved answers only; safety, refund, billing and complaint topics are written by a person. A reply is a draft; nothing is sent.' };
}));
