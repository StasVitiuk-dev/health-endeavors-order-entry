# Wholesale Partner Portal: the dashboard side (plan, Dec 3, 2026)

Status: **CURRENT** (plan) · everything built from it is **preview-only, fixture-only and OFF by default** (flag `he_wholesale_portal`).
Owner request: Thu Dec 3, 2026, during the Marketing Command Center run; **revised the same day** (the printed-code decision, section 1).
Related: `WP_WEBSITE_INTERFACE_CONTRACT.md` (the landing page and what each side owns), `WP_OWNER_DECISIONS.md` (what only the owner or Shopify can decide),
`CA_DASHBOARD_PLAN.md` (the customer-accounts foundation this builds beside), `MCC_FOUNDATION_PLAN.md` (shared governance), `SALES_GROWTH_AND_WHOLESALE_SYSTEM.md` (the outbound wholesale engine).

## 0. The safe design in one paragraph

There is **one permanent page, `/wholesale`**, reached by **one standard QR code and one URL, identical on all print** (about **500 brochures and 500 business cards**; nothing is printed uniquely).
Public shoppers keep **normal retail pricing**. When the owner personally hands a card or brochure to a **prequalified store**, he **handwrites a different four-digit invite code** on it. The code
**only identifies that in-person prospect and opens the preview and application flow**. Approved retail partners later **sign in through Shopify Customer Accounts** and are **assigned to their company,
location and catalog in Shopify**, so Shopify's own backend rules, not a code and not this dashboard, decide who sees and pays wholesale prices and who can order. The dashboard's part is only the **internal
side**: the invitation ledger, a human-only approval queue, onboarding status, an audit trail and an owner decision list, all on **synthetic fixtures**.

## 1. The handwritten invite code (decision of Dec 3, 2026, final form) and what it can and cannot do

The flow, left to right (each arrow is a separate gate; a code only opens the first):

`invite code → immediate wholesale PREVIEW → business-email verification + store details → provisional account / order-request DRAFT → HUMAN approval → actual B2B account and ordering (in Shopify)`

- **Handwritten, per prospect, not printed.** The owner writes a different four-digit code on the card only when he gives it to a prospect in person. No unique QR, no invite link, nothing unique is printed.
- **Unique among active invitations.** The ledger refuses to create a code that another active invitation already uses (a used, expired or revoked code may be reused later). Trivial codes (0000, 1234, 1111…) are refused.
- **Short life.** An invitation expires after a short, configurable time (PROPOSED default 14 days; allowed 1 to 60). An expired code behaves exactly like a wrong one.
- **Single store, single use.** Submitting the application **consumes** the invitation and ties it to that one store; it cannot open a second application. The owner can **revoke** any invitation at any time.
- **What the code does:** shows the **wholesale preview** (indicative, placeholders only in this repository; labelled "PREVIEW: not an offer, not an account") and opens the **application form**, pre-attributed to the invitation.
- **What the code never does:** log anyone in, create an account or a session or a token, show company or customer data, show another store's information, authorize checkout, set payment terms, allow ordering, or grant final B2B
  catalog permissions. Four digits are ten thousand possibilities: they identify a prospect, they are not security. The engine has no function that does any of those things (a test lists its exports).
- **Rate limits (PROPOSED numbers):** five wrong tries in ten minutes per client, then a fifteen-minute pause; **plus a global limit** (thirty wrong tries in an hour across everyone, then the gate cools down and the owner is
  alerted), because few active codes among ten thousand makes blind guessing the real risk. A wrong guess is never stored, only that a wrong four-digit try happened. A browser cannot rate-limit anyone: the **website
  host must enforce the limits server-side** (D05); the dashboard preview models the rules.
- **Same refusal for every failure.** Wrong, expired, used and revoked codes all give the same public answer ("That code is not active"), so a visitor learns nothing about which codes exist. The audit trail records the true reason.
- **Audit events:** invitation created / revoked / expired / consumed; gate accepted / wrong / locked out / refused by the kill switch / not configured; application started / submitted; every review step.
- **Everything behind the code is treated as indicative and potentially seen by others** (a handwritten code can be passed on). The preview list therefore holds only what the owner is content to share; real figures are the owner's
  to supply (D04); this repository holds placeholders.
- A **referral** note on an application is free text, untrusted, and never affects access or price.
- **Business-email verification** (the applicant proves control of the address) and the **provisional account** are future website/Shopify steps. In the preview they are fixture states; the dashboard sends no email and creates no
  account. An application cannot be approved while the email is unverified.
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

1. **Landing Preview**: the four zones (public retail, wholesale preview, application, approved-partner sign-in), each labelled, with the invite-code gate simulator, its rate limits and the kill switch.
2. **Invitations & Applications**: the invitation ledger (create, revoke, expiry, single use) and the fixture applications with the form preview (validation only; nothing is saved or sent).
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
5. The invite gate: exactly four digits; an unconfigured gate refuses everything; a kill switch refuses everything; rate-limited per client and globally; every attempt audited; no token or session ever issued; wrong, expired, used and revoked look the same to the visitor.
6. Applications are validated and treated as untrusted data; health information, card or bank numbers, tax IDs and secrets are refused; privacy notice and contact consent are recorded.
7. Every review step, refusal and gate attempt is in a tamper-evident audit trail.

## 5. Engines (`assets/marketing/he-wp-*.js`; pure; synthetic data)

`he-wp-policy.js` · `he-wp-invitations.js` (invite ledger: unique, expiring, single-use, revocable) · `he-wp-gate.js` (the gate, rate limits, preview list placeholders) · `he-wp-applications.js` (fixtures, validation, email-verification state) · `he-wp-queue.js` (review, onboarding, roles)
· `he-wp-decisions.js` (owner checklist) · pages in `he-wp-ui.js`.

## 6. Out of scope (separate approved tasks, none started)

The landing page itself (the website project); Shopify B2B setup (company, location, catalog, price lists, payment terms; the owner does it); any Shopify, production or provider connection; storing
applications between sessions; email to applicants; accounts, sign-in, ordering, payment, credit; real prices, MOQ, terms or company data.
