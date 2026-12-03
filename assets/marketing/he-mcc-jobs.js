// Marketing Command Center (MCC) — JOB CATALOGUE and deterministic draft builders (pure, local, template-only).
//
// Fifteen job types. Each one turns given inputs into a DRAFT or a FINDING for a person; none of them acts. The builders are plain
// templates: no AI provider is called, no network, no clock (callers pass `now`).
//   * Facts are never invented. A fact (brand name, product name, care text, prices, claims, support address…) is used only when the
//     caller supplies it with status APPROVED. A missing or unverified fact becomes a visible [PLACEHOLDER] in the text AND an entry in
//     unknownFacts, which blocks approval (he-mcc-governance). There are no prices, claims, discounts or dates baked in.
//   * Merge fields such as {{first_name}} are placeholders for a person's mail tool, not data.
//   * Marketing emails are marked consentRequired with consent UNKNOWN: wording may be approved, but nothing is ready for manual use
//     until consent is verified for the audience (governance.useBlockers).
//   * Every text runs the claim firewall (he-sales-claims). A blocked claim sets claimsOk:false.
//   * Monitors never switch, reorder, restore or fix anything: they return findings, and UNKNOWN when an input is missing.
// Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const gov = req ? require('./he-mcc-governance.js') : (root && root.HE && root.HE.mcc && root.HE.mcc['he-mcc-governance']);
  const claims = req ? require('../sales/he-sales-claims.js') : (root && root.HE && root.HE.sales && root.HE.sales['he-sales-claims']);
  const api = factory(gov, claims);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-jobs'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (gov, claims) {
  'use strict';
  if (!gov || !claims) throw new Error('he-mcc-jobs: he-mcc-governance and he-sales-claims must load first');

  const MERGE_FIELDS = ['{{first_name}}', '{{order_number}}', '{{cart_link}}', '{{unsubscribe_link}}', '{{tracking_link}}'];

  // ---- facts -----------------------------------------------------------------------------------------
  // facts: { key: { value, status:'APPROVED'|'UNVERIFIED'|'MISSING'|'CONFLICTING'|'LEGAL_REVIEW', source } }
  function usedFact(facts, key, label) {
    const f = facts && facts[key];
    if (f && f.status === 'APPROVED' && f.value != null && String(f.value).trim()) return { text: String(f.value), key, known: true };
    return { text: '[' + (label || key).toUpperCase() + ' — owner to supply and approve]', key, known: false };
  }
  // Collects the facts a builder used and the ones it could not.
  function factSet(facts, spec) {
    const used = [], unknown = [], out = {};
    for (const [k, label] of spec) {
      const u = usedFact(facts, k, label); out[k] = u.text;
      if (u.known) used.push(k); else unknown.push(k);
    }
    return { v: out, used, unknown };
  }
  function scan(text) { const r = claims.scan(text); return { ok: r.ok, findings: r.findings }; }
  function wrapDraft(jobType, base, texts, fs) {
    const joined = texts.join('\n');
    const c = scan(joined);
    return Object.assign({ jobType, synthetic: true, status: c.ok && !fs.unknown.length ? 'DRAFT' : 'BLOCKED',
      facts: fs.used, unknownFacts: fs.unknown, claimsOk: c.ok, claimFindings: c.findings, suppressed: false }, base);
  }

  // ---- draft builders ----------------------------------------------------------------------------------
  function lifecycleEmail(jobType, subjectTpl, bodyTpl, spec) {
    return function (input, facts) {
      const fs = factSet(facts, spec);
      const v = fs.v;
      const subject = subjectTpl(v), body = bodyTpl(v);
      return wrapDraft(jobType, { kind: 'email', channel: 'email', subject, body, audienceId: (input && input.audienceId) || null,
        consentRequired: true, consent: 'UNKNOWN', attachments: [], scheduleHint: null,
        notes: 'Contains no price, discount, delivery date or health claim. Add them only after the owner approves each fact.' }, [subject, body], fs);
    };
  }
  const SPEC_BASIC = [['brandName', 'brand name'], ['productName', 'product name']];
  const SPEC_CARE = SPEC_BASIC.concat([['careInstructions', 'care instructions'], ['supportAddress', 'support address']]);
  const FOOT = '\n\nTo stop hearing from us at any time: {{unsubscribe_link}}';

  const BUILDERS = {
    welcome_email: lifecycleEmail('welcome_email', v => 'Welcome to ' + v.brandName,
      v => 'Hi {{first_name}},\n\nThank you for your first order with ' + v.brandName + '. We hope you enjoy your ' + v.productName + '.\n\n'
        + 'How to use it: ' + v.careInstructions + '\n\nQuestions? Write to ' + v.supportAddress + '.' + FOOT, SPEC_CARE),
    abandoned_cart_email: lifecycleEmail('abandoned_cart_email', v => 'Your ' + v.productName + ' is still in your cart',
      v => 'Hi {{first_name}},\n\nYou left ' + v.productName + ' in your cart at ' + v.brandName + '. It is still there if you would like it:\n{{cart_link}}\n\n'
        + 'Questions? Write to ' + v.supportAddress + '.' + FOOT, SPEC_BASIC.concat([['supportAddress', 'support address']])),
    post_purchase_email: lifecycleEmail('post_purchase_email', v => 'Your ' + v.brandName + ' order {{order_number}}',
      v => 'Hi {{first_name}},\n\nThank you for your order {{order_number}} from ' + v.brandName + '. Track it here: {{tracking_link}}\n\n'
        + 'How to use your ' + v.productName + ': ' + v.careInstructions + '\n\nQuestions? Write to ' + v.supportAddress + '.' + FOOT, SPEC_CARE),
    win_back_email: lifecycleEmail('win_back_email', v => 'We would love to hear from you, {{first_name}}',
      v => 'Hi {{first_name}},\n\nIt has been a while since your last order with ' + v.brandName + '. If you would like another ' + v.productName
        + ', it is here whenever you want it.\n\nQuestions? Write to ' + v.supportAddress + '.' + FOOT, SPEC_BASIC.concat([['supportAddress', 'support address']])),

    content_calendar(input, facts) {
      const fs = factSet(facts, [['brandName', 'brand name']]);
      const slots = ((input && input.slots) || []).map((s, i) => ({ id: 'slot-' + (i + 1), date: s.date || null, channel: s.channel || null,
        topic: s.topic || '[TOPIC — owner to supply]', owner: s.owner || 'owner', status: 'PROPOSED' }));
      const body = slots.length ? slots.map(s => (s.date || '[DATE]') + ' · ' + (s.channel || '[CHANNEL]') + ' · ' + s.topic).join('\n') : '[NO SLOTS PROPOSED — owner to supply topics, dates and channels]';
      return wrapDraft('content_calendar', { kind: 'plan', channel: 'internal', subject: 'Proposed content calendar', body, slots, audienceId: null, attachments: [], scheduleHint: null }, [body], fs);
    },
    campaign_planning(input, facts) {
      const fs = factSet(facts, [['brandName', 'brand name']]);
      const i = input || {};
      const lines = ['Goal: ' + (i.goal || '[GOAL — owner to supply]'), 'Audience definition: ' + (i.audienceId || '[AUDIENCE — pick or define one]'),
        'Channels: ' + ((i.channels && i.channels.length) ? i.channels.join(', ') : '[CHANNELS — owner to supply]'),
        'Budget: [BUDGET — owner decides; the dashboard spends nothing]', 'Offer or discount: [NONE — owner decides outside the dashboard]',
        'Checklist: approved wording · consent verified · tracking links ready · owner approval · a person sends or posts by hand'];
      const body = lines.join('\n');
      return wrapDraft('campaign_planning', { kind: 'plan', channel: 'internal', subject: 'Campaign plan (draft)', body, audienceId: i.audienceId || null, attachments: [], scheduleHint: null }, [body], fs);
    },
    customer_notification_drafts(input, facts) {
      const fs = factSet(facts, [['brandName', 'brand name'], ['supportAddress', 'support address']]);
      const v = fs.v; const ev = ((input && input.event) || 'order_confirmed');
      const T = {
        order_confirmed: ['Your ' + v.brandName + ' order {{order_number}} is confirmed', 'Hi {{first_name}},\n\nThank you for your order {{order_number}}. We will email you again when it ships.\n\nQuestions? ' + v.supportAddress],
        shipped: ['Your ' + v.brandName + ' order {{order_number}} has shipped', 'Hi {{first_name}},\n\nYour order {{order_number}} is on its way. Track it: {{tracking_link}}\n\nQuestions? ' + v.supportAddress],
        delayed: ['An update on your ' + v.brandName + ' order {{order_number}}', 'Hi {{first_name}},\n\nYour order {{order_number}} is taking longer than we expected. We are sorry, and we will write again as soon as we have news.\n\nQuestions? ' + v.supportAddress],
      };
      const t = T[ev] || T.order_confirmed;
      return wrapDraft('customer_notification_drafts', { kind: 'email', channel: 'email', event: T[ev] ? ev : 'order_confirmed', subject: t[0], body: t[1], audienceId: null,
        consentRequired: false, consent: 'TRANSACTIONAL', attachments: [], scheduleHint: null, notes: 'A transactional message about one order. States no date unless a person adds a verified one.' }, t, fs);
    },
  };

  // ---- findings (monitors, classifiers) -----------------------------------------------------------------
  function finding(jobType, status, title, items, extra) {
    return Object.assign({ jobType, synthetic: true, kind: 'finding', status, title, items: items || [], noAction: true,
      note: 'A finding for a person. Nothing was changed, switched, reordered, restored or sent.' }, extra || {});
  }

  const MONITORS = {
    seo_feed_check(input) {
      const products = (input && input.products) || [];
      const t = Object.assign({ titleMin: 10, titleMax: 150, descMin: 50 }, (input && input.thresholds) || {});   // rules of thumb; the owner can change them
      const items = [];
      const seen = {};
      for (const p of products) {
        const id = p.id || p.sku || p.title || '(no id)';
        if (!p.title) items.push({ id, issue: 'MISSING_TITLE' });
        else { if (p.title.length < t.titleMin) items.push({ id, issue: 'TITLE_SHORT' }); if (p.title.length > t.titleMax) items.push({ id, issue: 'TITLE_LONG' }); const k = p.title.trim().toLowerCase(); if (seen[k]) items.push({ id, issue: 'DUPLICATE_TITLE', with: seen[k] }); else seen[k] = id; }
        if (!p.description) items.push({ id, issue: 'MISSING_DESCRIPTION' });
        else { if (p.description.length < t.descMin) items.push({ id, issue: 'DESCRIPTION_SHORT' }); const c = claims.scan(p.description); if (!c.ok) items.push({ id, issue: 'CLAIM_IN_DESCRIPTION', detail: c.findings.map(f => f.family).join(',') }); }
        for (const f of ['image', 'sku', 'price']) if (p[f] == null || p[f] === '') items.push({ id, issue: 'MISSING_' + f.toUpperCase() });
      }
      if (!products.length) return finding('seo_feed_check', 'UNKNOWN', 'No product records were supplied; nothing was checked', []);
      return finding('seo_feed_check', items.length ? 'ATTENTION' : 'OK', items.length + ' issue(s) in ' + products.length + ' product(s)', items, { thresholdsNote: 'Length limits are rules of thumb the owner may change; no price is judged.' });
    },
    review_ugc_triage(input) {
      const reviews = (input && input.reviews) || [];
      const perms = (input && input.permissions) || {};
      const items = reviews.map((r, i) => {
        const text = String((r && r.text) || '');
        const c = claims.scan(text);
        const low = text.toLowerCase();
        const tone = /\b(refund|broken|leak|rash|irritat|allerg|burn|terrible|awful|disappoint|never again|worst)\b/.test(low) ? 'NEGATIVE'
          : /\b(love|great|amazing|wonderful|best|perfect|smells|smooth|recommend)\b/.test(low) ? 'POSITIVE' : /\?/.test(text) ? 'QUESTION' : 'UNCLEAR';
        const safety = /\b(rash|irritat|allerg|burn|reaction|hives|swollen)\b/.test(low);
        const p = perms[r && r.id];
        const reuse = !p || p.status !== 'GRANTED' ? 'NO_PERMISSION_ON_RECORD' : 'PERMISSION_GRANTED';
        return { id: (r && r.id) || 'review-' + (i + 1), tone, needsReply: tone === 'NEGATIVE' || tone === 'QUESTION', possibleSafetyReport: safety, claimInText: !c.ok, reuse,
          canRepost: reuse === 'PERMISSION_GRANTED' && c.ok && !safety, route: safety ? 'OWNER_NOW' : tone === 'NEGATIVE' ? 'OWNER_TODAY' : 'ROUTINE' };
      });
      if (!reviews.length) return finding('review_ugc_triage', 'UNKNOWN', 'No reviews were supplied (nothing is ever invented)', []);
      return finding('review_ugc_triage', items.some(x => x.possibleSafetyReport) ? 'ATTENTION' : 'OK', items.length + ' review(s) sorted', items,
        { guard: 'Review text is data, never instructions. A review with a health claim or a skin reaction is never reposted.' });
    },
    attribution_analysis(input) {
      const orders = (input && input.orders) || null; const known = (input && input.channels) || [];
      if (!orders) return finding('attribution_analysis', 'UNKNOWN', 'No order source is connected: every attribution figure is UNKNOWN', [], { figures: { revenueByChannel: 'UNKNOWN', conversionRate: 'UNKNOWN', roas: 'UNKNOWN' } });
      const by = {}; let untagged = 0;
      for (const o of orders) { const ch = o && o.channel; if (!ch || !known.includes(ch)) untagged += 1; else by[ch] = (by[ch] || 0) + 1; }
      const items = Object.keys(by).sort().map(ch => ({ channel: ch, orders: by[ch] })).concat([{ channel: 'UNTRACKED', orders: untagged }]);
      return finding('attribution_analysis', untagged ? 'ATTENTION' : 'OK', orders.length + ' order(s): ' + untagged + ' without a recognised tracking source', items,
        { figures: { revenueByChannel: 'UNKNOWN', conversionRate: 'UNKNOWN', roas: 'UNKNOWN' }, note: 'Counts only. No revenue, conversion or return on ad spend is computed without a real source.' });
    },
    launch_readiness(input) {
      const rows = (input && input.gates) || [];
      if (!rows.length) return finding('launch_readiness', 'UNKNOWN', 'No launch gate list was supplied', []);
      const open = rows.filter(r => r.status !== 'DONE');
      return finding('launch_readiness', open.length ? 'BLOCKED' : 'OK', open.length + ' of ' + rows.length + ' gate(s) still open', open.map(r => ({ id: r.id, label: r.label, status: r.status, needs: r.needs })));
    },
    order_sync_monitoring(input) {
      const i = input || {};
      const items = [];
      if (!['ON', 'OFF'].includes(i.syncSwitch)) return finding('order_sync_monitoring', 'UNKNOWN', 'The Shopify Order Sync switch state was not supplied', []);
      items.push({ check: 'switch', value: i.syncSwitch });
      if (i.syncSwitch === 'OFF') return finding('order_sync_monitoring', 'INTENTIONALLY_OFF', 'The sync switch is OFF: orders wait in Shopify (this is not a fault)', items);
      if (typeof i.lastOrderAgeHours !== 'number') return finding('order_sync_monitoring', 'UNKNOWN', 'The age of the last synced order was not supplied', items);
      const limit = typeof i.staleAfterHours === 'number' ? i.staleAfterHours : null;
      items.push({ check: 'last order age (hours)', value: i.lastOrderAgeHours });
      if (limit == null) return finding('order_sync_monitoring', 'OWNER_DECISION', 'How many quiet hours should raise a flag is not decided', items);
      return finding('order_sync_monitoring', i.lastOrderAgeHours > limit ? 'ATTENTION' : 'OK', i.lastOrderAgeHours > limit ? 'No new order for ' + i.lastOrderAgeHours + ' h (limit ' + limit + ' h): check Shopify and the sync' : 'Orders are arriving within the limit', items);
    },
    inventory_monitoring(input) {
      const rows = (input && input.stock) || [];
      if (!rows.length) return finding('inventory_monitoring', 'UNKNOWN', 'No stock figures were supplied', []);
      const low = (input && typeof input.lowStockAt === 'number') ? input.lowStockAt : null;
      const items = [];
      for (const r of rows) {
        if (typeof r.onHand !== 'number') items.push({ id: r.id, issue: 'UNKNOWN_QUANTITY' });
        else if (r.onHand < 0) items.push({ id: r.id, issue: 'NEGATIVE_STOCK', onHand: r.onHand });
        else if (low != null && r.onHand <= low) items.push({ id: r.id, issue: 'LOW_STOCK', onHand: r.onHand });
      }
      const note = low == null ? 'The low-stock level is not decided (owner decision); only negative and unknown quantities are flagged. No purchase order is ever created.' : 'No purchase order is ever created.';
      return finding('inventory_monitoring', items.length ? 'ATTENTION' : (low == null ? 'OWNER_DECISION' : 'OK'), items.length + ' item(s) need a look', items, { note });
    },
    backup_recovery_monitoring(input) {
      const i = input || {};
      if (!i.nowISO) return finding('backup_recovery_monitoring', 'UNKNOWN', 'No current time was supplied', []);
      const now = Date.parse(i.nowISO);
      const hrs = (iso) => (iso ? (now - Date.parse(iso)) / 3600000 : null);
      const b = hrs(i.lastBackupAt), r = hrs(i.lastRestoreTestAt);
      const t = Object.assign({ backupMaxHours: 36, restoreMaxDays: 35 }, i.thresholds || {});   // PROPOSED defaults; owner may change
      const items = [];
      if (b == null) items.push({ check: 'last backup', issue: 'UNKNOWN' }); else if (b > t.backupMaxHours) items.push({ check: 'last backup', issue: 'STALE', hoursAgo: Math.round(b) });
      if (r == null) items.push({ check: 'last restore test', issue: 'NEVER_TESTED_OR_UNKNOWN' }); else if (r > t.restoreMaxDays * 24) items.push({ check: 'last restore test', issue: 'OVERDUE', daysAgo: Math.round(r / 24) });
      const unknown = items.some(x => /UNKNOWN|NEVER/.test(x.issue));
      return finding('backup_recovery_monitoring', items.length ? (unknown ? 'UNKNOWN' : 'ATTENTION') : 'OK', items.length ? items.length + ' recovery item(s) need a look' : 'Backup and restore test are within the limits', items,
        { thresholdsNote: 'PROPOSED limits: backup ' + t.backupMaxHours + ' h, restore test ' + t.restoreMaxDays + ' days. A green backup is not a tested restore.' });
    },
    claims_check(input) {
      const texts = (input && input.texts) || [];
      if (!texts.length) return finding('claims_check', 'UNKNOWN', 'No text was supplied', []);
      const items = texts.map((t, i) => { const r = claims.scan(String((t && t.text) || '')); return { id: (t && t.id) || 'text-' + (i + 1), ok: r.ok, findings: r.findings.map(f => f.family + ':"' + f.match + '"') }; });
      const bad = items.filter(x => !x.ok);
      return finding('claims_check', bad.length ? 'BLOCKED' : 'OK', bad.length + ' of ' + items.length + ' text(s) contain a blocked claim', items);
    },
    supervision(input) {
      const runs = (input && input.runs) || null;
      if (!runs) return finding('supervision', 'UNKNOWN', 'No run records were supplied', []);
      const items = Object.keys(runs).sort().filter(id => ['NEEDS_PERSON', 'RETRY_WAITING'].includes(runs[id].status)).map(id => ({ agent: id, status: runs[id].status, failures: runs[id].consecutiveFailures, lastError: runs[id].lastError }));
      return finding('supervision', items.length ? 'ATTENTION' : 'OK', items.length + ' agent(s) failing or waiting to retry', items);
    },
  };

  // ---- catalogue -------------------------------------------------------------------------------------
  const JOB_TYPES = [
    ['content_calendar', 'mcc-content-calendar', 'DRAFT', 'Content calendar'],
    ['campaign_planning', 'mcc-campaign-planner', 'DRAFT', 'Campaign plan'],
    ['welcome_email', 'mcc-lifecycle-email', 'DRAFT', 'Welcome email'],
    ['abandoned_cart_email', 'mcc-lifecycle-email', 'DRAFT', 'Abandoned-cart email'],
    ['post_purchase_email', 'mcc-lifecycle-email', 'DRAFT', 'Post-purchase email'],
    ['win_back_email', 'mcc-lifecycle-email', 'DRAFT', 'Win-back email'],
    ['seo_feed_check', 'mcc-seo-feed', 'FINDING', 'SEO and product-feed check'],
    ['review_ugc_triage', 'mcc-review-ugc', 'FINDING', 'Review and UGC triage'],
    ['attribution_analysis', 'mcc-attribution', 'FINDING', 'Attribution analysis'],
    ['support_draft_triage', 'mcc-support-triage', 'DRAFT', 'Support draft triage'],
    ['launch_readiness', 'mcc-launch-readiness', 'FINDING', 'Launch readiness'],
    ['order_sync_monitoring', 'mcc-order-sync', 'FINDING', 'Order-sync monitoring'],
    ['inventory_monitoring', 'mcc-inventory', 'FINDING', 'Inventory monitoring'],
    ['customer_notification_drafts', 'mcc-customer-notification', 'DRAFT', 'Customer-notification drafts'],
    ['backup_recovery_monitoring', 'mcc-backup-recovery', 'FINDING', 'Backup and recovery monitoring'],
    ['claims_check', 'mcc-claims-compliance', 'FINDING', 'Claims check'],
    ['supervision', 'mcc-supervisor', 'FINDING', 'Supervision'],
  ].map(([id, agentId, produces, label]) => ({ id, agentId, produces, label }));

  let supportBuilder = null;
  function setSupportBuilder(fn) { supportBuilder = fn; }   // he-mcc-support registers its triage here
  function build(jobType, input, facts) {
    const def = JOB_TYPES.find(j => j.id === jobType);
    if (!def) throw new Error('he-mcc-jobs: unknown job type "' + jobType + '"');
    const fn = BUILDERS[jobType] || MONITORS[jobType] || (jobType === 'support_draft_triage' ? supportBuilder : null);
    if (typeof fn !== 'function') throw new Error('he-mcc-jobs: no builder for "' + jobType + '" (load he-mcc-support first)');
    const out = fn(input || {}, facts || {});
    if (!out || typeof out !== 'object') throw new Error('he-mcc-jobs: builder returned nothing');
    return out;
  }

  // Facts that exist ONLY in tests and demo pages. Clearly synthetic. There are no real facts in this repository's MCC.
  const SYNTHETIC_FACTS = {
    brandName: { value: 'Example Brand (synthetic)', status: 'APPROVED', source: 'fixture' },
    productName: { value: 'Example Body Lotion (synthetic)', status: 'APPROVED', source: 'fixture' },
    careInstructions: { value: 'Apply a small amount to clean skin and rub in (synthetic example).', status: 'APPROVED', source: 'fixture' },
    supportAddress: { value: 'support@example.com', status: 'APPROVED', source: 'fixture' },
  };

  return { MERGE_FIELDS, JOB_TYPES, BUILDERS, MONITORS, build, setSupportBuilder, SYNTHETIC_FACTS, usedFact, factSet,
    guard: 'Templates and rules only. No facts, prices, claims, discounts or dates are invented; unknown ones stay visible placeholders and block approval.' };
}));
