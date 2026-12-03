// Marketing Command Center (MCC) — ATTRIBUTION placeholders (pure, local): channel taxonomy, tracking-link rules, scorecards that say UNKNOWN.
//
//   * A fixed list of channels and a strict tracking-link (UTM) builder, so every link is named the same way. Building a link only makes
//     text; nothing is opened, shortened, registered or sent.
//   * Performance numbers are NEVER invented. With no real source connected every figure is UNKNOWN. If a person types in numbers, they are
//     labelled SUPPLIED_BY_PERSON (not ACTUAL), ratios divide only when the denominator is positive, and "return on ad spend" is refused
//     unless a spend figure is supplied: this module can never claim a result it was not given.
//   * Every data source is listed as UNCONFIGURED with the owner step that would configure it.
// No clock, no storage, no network. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-attribution'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // A taxonomy, not a list of connections. Listing "sms" here does not mean SMS is set up (it is not).
  const CHANNELS = ['email', 'sms', 'organic_social', 'paid_social', 'search', 'marketplace', 'wholesale', 'website', 'print', 'referral'];
  const MEDIUMS = { email: 'email', sms: 'sms', organic_social: 'social', paid_social: 'paid_social', search: 'cpc', marketplace: 'marketplace', wholesale: 'wholesale', website: 'site', print: 'print', referral: 'referral' };
  const SLUG = /^[a-z0-9][a-z0-9_-]{0,59}$/;

  function slug(s) { return String(s == null ? '' : s).trim().toLowerCase().replace(/[\s.]+/g, '-').replace(/[^a-z0-9_-]/g, '').replace(/-+/g, '-').replace(/^[-_]+|[-_]+$/g, '').slice(0, 60); }
  // Builds a tracking link for a person to paste. Refuses anything that is not a plain https address or lacks a channel or campaign name.
  function buildLink(p) {
    const x = p || {};
    if (typeof x.base !== 'string' || !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[^\s?#]*)?$/i.test(x.base.trim())) return { ok: false, code: 'BAD_BASE', reason: 'the address must be a plain https link without a query string' };
    if (!CHANNELS.includes(x.channel)) return { ok: false, code: 'BAD_CHANNEL', reason: 'channel must be one of: ' + CHANNELS.join(', ') };
    const campaign = slug(x.campaign); if (!SLUG.test(campaign)) return { ok: false, code: 'BAD_CAMPAIGN', reason: 'a campaign name is required (letters, numbers, - and _)' };
    const q = ['utm_source=' + encodeURIComponent(slug(x.source) || x.channel), 'utm_medium=' + MEDIUMS[x.channel], 'utm_campaign=' + campaign];
    if (x.content) { const c = slug(x.content); if (SLUG.test(c)) q.push('utm_content=' + c); else return { ok: false, code: 'BAD_CONTENT', reason: 'content label is not usable' }; }
    return { ok: true, url: x.base.trim() + '?' + q.join('&'), note: 'Text only. Nothing was opened, shortened or registered.' };
  }
  function parseLink(url) {
    try { const u = new URL(String(url)); const g = (k) => u.searchParams.get(k); return { source: g('utm_source'), medium: g('utm_medium'), campaign: g('utm_campaign'), content: g('utm_content') }; }
    catch (e) { return { source: null, medium: null, campaign: null, content: null }; }
  }
  function validateLink(url) {
    const p = parseLink(url); const problems = [];
    if (!p.source) problems.push('MISSING_SOURCE'); if (!p.medium) problems.push('MISSING_MEDIUM'); if (!p.campaign) problems.push('MISSING_CAMPAIGN');
    if (p.medium && !Object.values(MEDIUMS).includes(p.medium)) problems.push('UNKNOWN_MEDIUM');
    for (const k of ['source', 'medium', 'campaign', 'content']) if (p[k] && p[k] !== p[k].toLowerCase()) problems.push('NOT_LOWERCASE_' + k.toUpperCase());
    return { ok: problems.length === 0, problems, parts: p };
  }

  const FIGURES = ['sessions', 'orders', 'revenue', 'spend', 'newCustomers'];
  const UNKNOWN = 'UNKNOWN';
  // channelFigures: { channel: { sessions, orders, revenue, spend } } supplied by a person; source is required to leave UNKNOWN.
  function scorecard(input) {
    const i = input || {};
    const rows = CHANNELS.map(ch => {
      const f = (i.figures && i.figures[ch]) || null;
      if (!i.source || !f) return { channel: ch, label: UNKNOWN, sessions: UNKNOWN, orders: UNKNOWN, revenue: UNKNOWN, spend: UNKNOWN, conversionRate: UNKNOWN, roas: UNKNOWN };
      const num = (v) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : UNKNOWN);
      const s = num(f.sessions), o = num(f.orders), r = num(f.revenue), sp = num(f.spend);
      return { channel: ch, label: 'SUPPLIED_BY_PERSON', source: String(i.source), sessions: s, orders: o, revenue: r, spend: sp,
        conversionRate: (s !== UNKNOWN && o !== UNKNOWN && s > 0) ? +(o / s).toFixed(4) : UNKNOWN,
        roas: (sp !== UNKNOWN && r !== UNKNOWN && sp > 0) ? +(r / sp).toFixed(2) : UNKNOWN };
    });
    return { rows, allUnknown: rows.every(r => r.label === UNKNOWN), note: 'No figure is invented. Without a named source every figure is UNKNOWN; typed-in figures are labelled SUPPLIED_BY_PERSON, never ACTUAL.' };
  }

  // Every source of marketing data: all UNCONFIGURED, each with the exact owner step.
  const INTEGRATIONS = [
    { id: 'shopify-orders', name: 'Shopify orders (read-only)', status: 'UNCONFIGURED', ownerStep: 'Owner: the read-only order program (Path B) is a separate approved task; this page reads nothing from Shopify.' },
    { id: 'site-analytics', name: 'Website analytics', status: 'UNCONFIGURED', ownerStep: 'Owner: choose a tool and add its snippet to the website (the website project, not this dashboard).' },
    { id: 'email-service', name: 'Email service', status: 'UNCONFIGURED', ownerStep: 'Owner: choose a service, verify the domain (EMAIL_SENDER_SETTINGS_GUIDE.md); nothing is sent from the dashboard.' },
    { id: 'sms-service', name: 'SMS service', status: 'UNCONFIGURED', ownerStep: 'Owner and lawyer: SMS needs its own written consent; not planned for launch.' },
    { id: 'paid-social-account', name: 'Paid social ad account', status: 'UNCONFIGURED', ownerStep: 'Owner: opens and funds the account himself; the dashboard never spends.' },
    { id: 'search-ad-account', name: 'Search ad account', status: 'UNCONFIGURED', ownerStep: 'Owner: as above; the dashboard never spends.' },
    { id: 'marketplace-reports', name: 'Marketplace reports', status: 'UNCONFIGURED', ownerStep: 'Owner: marketplace seller account and its report export.' },
    { id: 'ai-model', name: 'AI model provider', status: 'UNCONFIGURED', ownerStep: 'Owner: only the free deterministic templates are in use; a model needs a decision, a key stored outside the repository and a monthly cap.' },
  ];
  return { CHANNELS, MEDIUMS, FIGURES, slug, buildLink, parseLink, validateLink, scorecard, INTEGRATIONS,
    guard: 'Rules and placeholders. No performance number exists here unless a person types it in, and then it is labelled as theirs.' };
}));
