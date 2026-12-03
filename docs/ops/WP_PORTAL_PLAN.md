# Wholesale Partner Portal: the dashboard side (plan, Dec 3, 2026)

Status: **CURRENT** (plan) · everything built from it is **preview-only, fixture-only and OFF by default** (flag `he_wholesale_portal`).
Owner request: Thu Dec 3, 2026, during the Marketing Command Center run; **revised the same day** (the printed-code decision, section 1).
Related: `WP_WEBSITE_INTERFACE_CONTRACT.md` (the landing page and what each side owns), `WP_OWNER_DECISIONS.md` (what only the owner or Shopify can decide),
`CA_DASHBOARD_PLAN.md` (the customer-accounts foundation this builds beside), `MCC_FOUNDATION_PLAN.md` (shared governance), `SALES_GROWTH_AND_WHOLESALE_SYSTEM.md` (the outbound wholesale engine).

## 0. The safe design in one paragraph

There is **one permanent page, `/wholesale`**, reached by **one standard QR code** printed on about **500 brochures and 500 business cards**. Public shoppers keep **normal retail
pricing**. A shop owner who scans the QR can **apply**. Approved retail partners later **sign in through Shopify Customer Accounts** and are **assigned to their company, location
and catalog in Shopify**, so Shopify's own backend rules, not a code and not this dashboard, decide who sees and pays wholesale prices. The dashboard's part is only the **internal
review side**: a human-only approval queue, onboarding status, an audit trail and an owner decision list, all on **synthetic fixtures**.

## 1. The printed-code decision (revised Dec 3, 2026) and what it can and cannot do

- **One permanent QR and one permanent `/wholesale` URL on all print.** No unique QR codes, no unique invite links, no per-person codes.
- **One shared four-digit partner-preview code may be printed.** It is a **convenience gate, not security**: treat it as **public** the moment it is printed on 1,000 pieces.
  Entering it may show an **immediate wholesale-PREVIEW price list** and the **lead / application form**. That is all.
- **It never grants** an account, access to real customer or company data, checkout, payment terms, ordering, credit, or final B2B catalog permissions. It creates **no session, no token and no login**:
  the engine returns only "show the preview view", and has no function for anything else (a test lists the module's exports).
- **Everything shown behind the code is indicative and public.** Because the code is on a brochure, the owner should assume anyone, a competitor included, can see the preview list.
  So the preview list holds only what the owner is content to be public, is labelled **"PREVIEW: indicative, not an offer, subject to approval"**, and in this repository holds **placeholders only**
  (the owner supplies any real figure; nothing is invented here). This is an owner decision (`WP_OWNER_DECISIONS.md`, D04).
- **Rate limits and audit events.** The preview design has an attempt limit per client (five wrong tries in ten minutes, then a fifteen-minute pause: PROPOSED numbers), and an audit event for every
  attempt (accepted, wrong, locked out, refused by a kill switch, gate not configured). A wrong guess is never stored, only that a wrong four-digit try happened. A browser-only gate cannot rate-limit
  anyone: the **website host must enforce the limit server-side** (an owner/website decision, D05); the dashboard preview only proves the rules.
- A **referral** note on an application ("who sent you", a campaign name) is **free text, untrusted, and has no effect on access or pricing**.
- **Approval and real ordering still need a human** and, later, **Shopify company / location / customer / catalog assignment**. Until then a partner is just an application.

## 2. What exists, what this adds (reconciliation)

| Need | Already there | This adds |
|---|---|---|
| Finding wholesale prospects | Sales & Growth: leads, pipeline, outreach drafts, samples, line-sheet readiness (outbound, owner-driven; flag `he_sales_growth`) | **Inbound** applications from the QR page, with a review queue (it does not replace the pipeline) |
| Wholesale price facts | Line-sheet readiness says commercial facts are MISSING until approved | The preview list reuses that rule: **no price exists in this repository**; placeholders only |
| Approvals | Dashboard approvals with password re-entry; MCC fingerprint approvals | A **human-only** application decision (owner approves; an agent can only flag) |
| Customer accounts | Shopify keeps customer accounts (source of truth); CA dashboard foundation | Partner sign-in is **future Shopify Customer Accounts**; the dashboard never signs anyone in |
| Roles | Owner, administrator, manager, employee, ai_agent | **Partner roles** as fixtures (buyer, company-location admin) describing what Shopify would later enforce |

## 3. Pages (flag `he_wholesale_portal`, OFF by default; sidebar group "Wholesale Portal (preview)")

1. **Landing Preview**: the four zones (public retail, wholesale preview, application, approved-partner sign-in), each labelled, with the gate simulator and the kill switch.
2. **Applications**: the fixture applications and the application form preview (validation only; nothing is saved or sent).
3. **Review Queue**: human-only review: request info, reject, approve in principle; plus onboarding status per application.
4. **Partner Roles & Audit**: buyer versus company-location-admin fixtures, and the audit trail (including gate events).
5. **Owner Decisions**: the checklist (Shopify plan and B2B eligibility, catalog and MOQ, payment, tax and resale, shipping, credit, returns, the printed code, rate limiting, privacy).

With the flag off: no group, no link, every panel an inert disabled shell.

## 4. Safety rules (each has a test)

1. Disabled by default; flag read once; storage errors fail closed. No network, no storage, no clock in the engines. No Shopify or production connection.
2. **Never** (every role, owner included): grant access, create a login, set a wholesale price, change a plan, create a company, assign a catalog, create an order, take payment, extend credit,
   send a message, issue an invite link or unique code, store card or bank details, connect to Shopify or production. The code has no such function.
3. A **human** decides: approving an application is the owner's alone; an AI agent may only flag (missing fields, likely duplicate).
4. The dashboard has **no "active partner" state**: the furthest an application goes here is `READY_FOR_SHOPIFY_ASSIGNMENT`, meaning "a person now does the rest in Shopify".
5. The preview gate: exactly four digits; an unconfigured gate refuses everything; a kill switch refuses everything; rate-limited; every attempt audited; no token or session ever issued.
6. Applications are validated and treated as untrusted data; health information, card or bank numbers, tax IDs and secrets are refused; privacy notice and contact consent are recorded.
7. Every review step, refusal and gate attempt is in a tamper-evident audit trail.

## 5. Engines (`assets/marketing/he-wp-*.js`; pure; synthetic data)

`he-wp-policy.js` · `he-wp-gate.js` (preview gate, rate limit, preview list placeholders) · `he-wp-applications.js` (fixtures, validation) · `he-wp-queue.js` (review, onboarding, roles)
· `he-wp-decisions.js` (owner checklist) · pages in `he-wp-ui.js`.

## 6. Out of scope (separate approved tasks, none started)

The landing page itself (the website project); Shopify B2B setup (company, location, catalog, price lists, payment terms; the owner does it); any Shopify, production or provider connection; storing
applications between sessions; email to applicants; accounts, sign-in, ordering, payment, credit; real prices, MOQ, terms or company data.
