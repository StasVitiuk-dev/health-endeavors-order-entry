# Handoff checklist: Marketing Command Center, Customer Accounts, Wholesale Partner Portal (Dec 3, 2026)

Status: **CURRENT** · one traceable list for all three workstreams: what is **done**, what is **tested**, what is **deferred or blocked**, the **exact owner approval** needed, and the **next action**.
Branch: `claude/mcc-foundation`, **merged as #192 by the owner on Dec 4 (`main` = `f2ef2fe`)**; every switch is OFF and nothing is connected. Final CI on the merged head: browser shards 1–4 green; only the informational Screenshots check was red. Plain-English guide: `MCC_OWNER_GUIDE.md`. Night log: `MCC_OVERNIGHT_LOG_2026-12-03.md`.

How to read the columns: **Done** = built as a local, preview-only engine or page with made-up data. **Tested** = the automated test that covers it (counts are in section 6). **Blocked / deferred** = what cannot be done without a person or a provider. **Owner approval** = the exact thing only Stas can say yes to. **Next** = the next safe action.

## 1. Marketing Command Center (A)

| ID | Item | Files | Done | Tested | Blocked / deferred | Owner approval needed | Next action |
|---|---|---|---|---|---|---|---|
| A01 | Governance: role matrix, forbidden actions, kill switches, fingerprinted approvals, "approved = by hand" | `assets/marketing/he-mcc-governance.js` | Yes | `mcc-governance.spec.js` | none | G13 who approves (owner only today) | none |
| A02 | Tamper-evident audit trail (every action and refusal) | `assets/marketing/he-mcc-audit.js` | Yes | `mcc-governance.spec.js` | Saved only in memory (G12) | G12 where the trail is stored | Design written (`MCC_STORAGE_DESIGN.md`, PROPOSED); SQL follows your answer to G12 |
| A03 | Agent registry: 14 helpers, purpose, inputs, outputs, owner, schedule (inactive), approval gate, state, history, kill, retry | `assets/marketing/he-mcc-registry.js` | Yes | `mcc-registry.spec.js` | Scheduled runs not built (G11); providers `UNCONFIGURED` | Enable each helper by hand; G11, G15 | none |
| A04 | Draft-only job catalogue: 17 job types (calendar, campaign plan, welcome / abandoned-cart / post-purchase / win-back emails, SEO and product feed, review triage, attribution, support triage, launch readiness, order sync, inventory, customer notices, backup and recovery, claims, supervision) | `assets/marketing/he-mcc-jobs.js` | Yes | `mcc-jobs.spec.js` | Needs approved facts (G01), claims (G02), real data sources | G01, G02, G03 | Owner supplies facts; re-run drafts |
| A05 | Draft queue: idempotency, retries 5 / 15 / 60 min, dead letter, review, approve, request changes, "done by hand" | `assets/marketing/he-mcc-queue.js` | Yes | `mcc-queue.spec.js` | Consent for use is never assumed (G06) | G06 | none |
| A06 | Content library and campaign calendar (slots are notes; nothing scheduled) | `assets/marketing/he-mcc-content.js` | Yes | `mcc-workspace.spec.js` | none | none | none |
| A07 | Audiences: segment definitions only, no people, sizes Unknown | `assets/marketing/he-mcc-audience.js` | Yes | `mcc-workspace.spec.js` | Needs a consent and suppression source (G06, G07) | G07 approve each definition | none |
| A08 | Attribution placeholders: link builder, link checker, scorecard where every figure is Unknown; 8 sources listed `UNCONFIGURED` | `assets/marketing/he-mcc-attribution.js` | Yes | `mcc-workspace.spec.js` | Needs a real data source (G08) | G08 | none |
| A09 | Reviews and UGC permission ledger (evidence, scope, expiry, withdrawal honoured at once) | `assets/marketing/he-mcc-ugc.js` | Yes | `mcc-jobs.spec.js`, `mcc-workspace.spec.js` | Permission wording needs a lawyer (G04, G10) | G04, G10 | none |
| A10 | Support knowledge base and draft-reply workspace (person-only topics: skin reaction, refund, complaint) | `assets/marketing/he-mcc-support.js` | Yes | `mcc-jobs.spec.js` | Knowledge base starts empty; support@ not active yet (G09) | G09 approve answers | none |
| A11 | Launch gate: 20 gates G01 to G20, only the owner closes one, with evidence | `assets/marketing/he-mcc-readiness.js` | Yes | `mcc-workspace.spec.js` | All 20 open | Close each gate yourself | Work through G01 to G04 first |
| A12 | Ten pages and the Marketing sidebar group | `assets/marketing/he-mcc-pages.js` | Yes | `preview-pages.spec.js`, `preview-wiring.spec.js` | Human accessibility pass (G18) | G18 | none |
| A13 | Flag `he_marketing_cc`, OFF by default | `assets/app/he-config.js` | Yes | `preview-wiring.spec.js` | Switch on only when you want to look | Switch it on yourself | none |

## 2. Customer Accounts, dashboard side (B)

| ID | Item | Files | Done | Tested | Blocked / deferred | Owner approval needed | Next action |
|---|---|---|---|---|---|---|---|
| B01 | Policy and sensitive-data guard (words, tokens, card numbers by Luhn, secrets); nothing can edit, merge, delete, export, message or log in | `assets/marketing/he-ca-policy.js`, `assets/marketing/he-preview-policy.js` | Yes | `ca-accounts.spec.js`, `preview-policy.spec.js` | none | none | none |
| B02 | Masked customer and order lookup: exact value and a reason required, 5 results at most, reveal for owner and administrator only (logged), access log with a proposed alert at 20 lookups an hour | `assets/marketing/he-ca-directory.js` | Yes (8 made-up customers) | `ca-accounts.spec.js` | Real data would come from Shopify only (C-items) | The alert threshold; who may reveal | none |
| B03 | Consent view (Unknown = may not market; an account is not consent) and consent-change requests | `assets/marketing/he-ca-consent.js` | Yes | `ca-accounts.spec.js` | Shopify holds the real consent | Consent wording (lawyer) | none |
| B04 | Possible-duplicate detection and escalation (no merge function exists) | `assets/marketing/he-ca-duplicates.js` | Yes | `ca-accounts.spec.js` | A person merges in Shopify | none | none |
| B05 | Owner checklist C01 to C16 (accounts optional, guest checkout stays, no health questionnaire, ...) | `assets/marketing/he-ca-checklist.js`, `CA_SHOPIFY_OWNER_CHECKLIST.md` | Yes | `ca-accounts.spec.js` | All 16 open | Close each yourself | none |
| B06 | Website interface contract (website owns the customer link, menu and experience; dashboard owns only internal support and audit) | `CA_WEBSITE_INTERFACE_CONTRACT.md` | Yes (document) | n/a | Website project must agree | Confirm the split with the website project | Share with the website workspace |
| B07 | Four pages and the Customer Accounts sidebar group; flag `he_customer_accounts`, OFF | `assets/marketing/he-ca-pages.js`, `assets/app/he-config.js` | Yes | `preview-pages.spec.js`, `preview-wiring.spec.js` | Human accessibility pass | Switch it on yourself | none |

## 3. Wholesale Partner Portal preview (C)

Design as you finalized it: one permanent QR and `/wholesale` address on every brochure and card; you handwrite a different four-digit code only when you hand a piece to a prequalified store; **code → immediate wholesale preview → business email check and store details → provisional request (no access) → human approval → real B2B account and ordering in Shopify.**

| ID | Item | Files | Done | Tested | Blocked / deferred | Owner approval needed | Next action |
|---|---|---|---|---|---|---|---|
| C01 | Policy: forbidden list (grant access, login, session, token, price, plan, company, catalog, order, payment, credit, message, unique printed code, link, Shopify, production); approval owner only; agents flag only | `assets/marketing/he-wp-policy.js` | Yes | `wp-portal.spec.js` | none | D12 approval rule | none |
| C02 | Invitation ledger: four digits, unique among active codes, easy patterns refused, lifetime 1 to 60 days (14 proposed), single use (consumed by the application), revoke, expiry audited, codes visible in full to owner and administrator only | `assets/marketing/he-wp-invitations.js` | Yes | `wp-portal.spec.js` | Your own record of who got which code (D23) | D04 lifetime and rules | none |
| C03 | Gate and rate limits: same public answer for wrong, expired, used, revoked; 5 wrong tries a visitor in 10 minutes pauses 15; 30 across everyone in 60 minutes pauses 30; wrong values never logged; returns a labelled preview of placeholders, no session or token | `assets/marketing/he-wp-gate.js` | Yes (a model) | `wp-portal.spec.js`, `preview-wiring.spec.js` | **The real gate and limits must run on the website host (D05)**; a browser cannot rate-limit | D05, D04 | Brief the website project |
| C04 | Applications: business, store, buyer, business email, store URL or social, location, store type, projected order note; privacy and contact permission required; marketing consent opt-in; tax, bank, card, health refused; email check is a **simulated** fixture | `assets/marketing/he-wp-applications.js` | Yes | `wp-portal.spec.js` | Real email verification is website or Shopify work (D22) | D22, D13 | none |
| C05 | Human review queue, onboarding steps S1 to S6 (S4 to S6 "in Shopify", a person's word), furthest state "ready for a person to set up in Shopify"; BUYER and COMPANY_LOCATION_ADMIN role fixtures; audit view | `assets/marketing/he-wp-queue.js` | Yes | `wp-portal.spec.js` | The real company, location, catalog and price list are made in Shopify by a person (D01, D02, D17) | D01, D02, D03, D06 to D10, D17 | none |
| C06 | Owner decision board D01 to D23 (D20 print order cannot close before D04, D05, D14, D15) | `assets/marketing/he-wp-decisions.js`, `WP_OWNER_DECISIONS.md` | Yes | `wp-portal.spec.js`, `preview-pages.spec.js` | All 23 open | Close each yourself | Decide D01 and D04 first |
| C07 | Landing page contract: four separated zones (public retail, wholesale preview, application, approved-partner sign-in), labelled preview, kill switch | `WP_WEBSITE_INTERFACE_CONTRACT.md`, `assets/marketing/he-wp-pages.js` | Yes | `preview-wiring.spec.js` | The real page is website work (D14, D15, D18, D19) | D14 printed words | Share with the website workspace |
| C08 | Five pages and the Wholesale Portal sidebar group; flag `he_wholesale_portal`, OFF | `assets/marketing/he-wp-pages.js`, `assets/app/he-config.js` | Yes | `preview-pages.spec.js`, `preview-wiring.spec.js` | Human accessibility pass | Switch it on yourself | none |
| C09 | **Not built, by your instructions:** custom authentication, price reveal by code, any Shopify or production connection, plan change, checkout or ordering, unique printed codes or links | n/a | n/a | Forbidden list tests, static scan | n/a | n/a | n/a |

## 4. Cross-cutting

| Item | State |
|---|---|
| Shared safe page helper, demo worlds, stylesheet | `assets/marketing/he-mcc-dom.js`, `assets/marketing/he-mcc-demo.js`, `assets/marketing/he-mcc.css` (done, tested) |
| Wiring | `assets/app/he-config.js` (three flags, three groups, three switches), `owner-login.html` (19 panels, scripts, stylesheet), `assets/owner-login-app.js` (one small loader) |
| Static gates run and passing | docs:check, secrets:scan, status:check, styles:check, security:sinks (0 dangerous), security:static, security:regex, css:check, generated:check (regenerated: module map, write-path docs), changelog:check |
| Not yet done by a person | Hand accessibility check (G18); owner tour (G20); merge (G19) |

## 5. Decision log (what was decided, by whom, where it is recorded)

| Date | Decision | By | Recorded in |
|---|---|---|---|
| Dec 3 | Build the Marketing Command Center as draft-only, preview-only, behind a flag that is OFF | Stas | `MCC_FOUNDATION_PLAN.md` |
| Dec 3 | Customer accounts are optional and live in Shopify; guest checkout stays; no health questionnaire; website owns the customer-facing part | Stas | `CA_DASHBOARD_PLAN.md`, `CA_WEBSITE_INTERFACE_CONTRACT.md` |
| Dec 3 | No custom authentication and no price reveal by a short code; wholesale prices are enforced by Shopify B2B once set up | Stas | `WP_PORTAL_PLAN.md` |
| Dec 3 | One permanent QR and `/wholesale` address on about 500 brochures and 500 cards; nothing unique is printed | Stas | `WP_PORTAL_PLAN.md`, `WP_WEBSITE_INTERFACE_CONTRACT.md` |
| Dec 3 | You handwrite a four-digit code per prequalified store; unique among active codes, short configurable expiry, single use or revoked, rate limited, audited; it only opens the preview and the application | Stas | `WP_PORTAL_PLAN.md`, `WP_OWNER_DECISIONS.md` (D04, D05, D21 to D23) |
| Dec 3 | Preview-pages design: each workstream is its own flag and its own sidebar group; nothing is saved; the signed-in role decides | Claude (within your instructions) | `MCC_OWNER_GUIDE.md` |
| Dec 3 | Proposed numbers (all changeable by you): invitation lifetime 14 days (1 to 60 allowed); 5 wrong tries in 10 minutes pauses a visitor 15 minutes; 30 wrong tries in 60 minutes pauses everyone 30 minutes; lookup alert at 20 an hour; at most 1 slot per channel per day | Claude, marked PROPOSED | the engine files and the decision lists |

## 6. Tests

| Spec | Kind | Tests |
|---|---|---|
| `mcc-governance.spec.js` | Node | 14 |
| `mcc-registry.spec.js` | Node | 11 |
| `mcc-jobs.spec.js` | Node | 20 |
| `mcc-queue.spec.js` | Node | 12 |
| `mcc-workspace.spec.js` | Node | 12 |
| `preview-policy.spec.js` | Node | 5 |
| `ca-accounts.spec.js` | Node | 18 |
| `wp-portal.spec.js` | Node | 22 |
| `preview-pages.spec.js` | Node (stand-in DOM, every button pressed for every role) | 13 |
| `preview-wiring.spec.js` | Browser (desktop and iPhone): off by default, on, contrast in light and dark, names, headings, tables, unique ids, no sideways scroll, real clicks for the gate, kill switch, approval and lookup | 11 tests, run on desktop and iPhone as appropriate |

Run all of them with `npm test` (the Marketing, Customer Accounts and Wholesale specs are named `mcc-`, `ca-`, `wp-`, `preview-`).

## 7. Known limitations

* **Nothing is stored.** State lives in the open browser tab and is lost on reload (G12). The audit trail is therefore only a demonstration of the design.
* **The gate is a model.** A browser cannot rate-limit or keep codes secret. The real invitation list and gate must run on the website host (D05).
* **Everything is made up.** Customers, orders, invitations, applications, articles and reviews are fixtures; labels say so. No real price, claim, legal wording, consent, segment or performance figure exists anywhere.
* **Email checks, approvals in Shopify, company, location, catalog and price list** are things a person does outside the dashboard; the checklist only records that a person says it was done.
* **Automated accessibility checks pass** (names, headings, tables, contrast, phone width), but a person has not yet tried it with a keyboard and screen reader (G18).
* The static scans catch known unsafe patterns; they are not a security review of the website side.

## 8. Rollback

1. **Hide:** Feature Flags, switch the three off, reload.
2. **Remove:** after merge, **Revert** the pull request in GitHub and merge the revert. The files added are 29 files in `assets/marketing/`, 9 new test files (the tenth, `preview-switches-ext21.spec.js`, already existed) plus a test helper, 10 documents, and small edits to `owner-login.html`, `assets/app/he-config.js`, `assets/owner-login-app.js` and the generated records.
3. Nothing in Supabase, Shopify, email or any provider was touched, so nothing needs undoing there.

## 9. Next three highest-value tasks

1. **You: decide D01 (Shopify plan and B2B eligibility) and D04 (how the invitation codes work), then G01 to G03 (product facts, claims list, prices and offers).** Almost everything else is waiting on these.
2. **Website project: build the real `/wholesale` page and the server-side gate with rate limits and the invitation list, using `WP_WEBSITE_INTERFACE_CONTRACT.md`** (D05, D14, D15, D18, D19). This is the first real piece, and it needs its own approved task.
3. **A reviewed storage design** for drafts, approvals and the audit trail (G12): the design page is written (`MCC_STORAGE_DESIGN.md`, PROPOSED). The draft SQL file, test and rollback come after you answer its five questions; wholesale invitations wait for D01, D04 and D05.

## 10. Self-review against your instructions (Dec 3, morning)

Each instruction you gave, where it is met, and what is honestly still open. "Met" means built, tested and documented as a preview; it never means live.

| Your instruction | Met? | Where |
|---|---|---|
| Reconcile existing dashboard work first; extend, never duplicate | Met | The reconciliation table in `MCC_FOUNDATION_PLAN.md` section 1 maps every request to what already existed (sales, content, agents, kill switches) and reuses the claim firewall and the approval-integrity idea |
| Calendar, content library, approval queue, audiences, attribution placeholders, review/UGC permission, support knowledge base and draft replies | Met | A06 to A10, pages `mccCalendarPanel` ... `mccSupportPanel` |
| Agent registry: purpose, inputs, outputs, owner, schedule, approval gate, state, audit history, kill switch, failure and retry | Met | A03 and the Marketing Agents page (history, kill, pause, simulated failure and retry timing) |
| Draft-only queue for the listed workflows (content calendar, campaign planning, welcome, abandoned-cart, post-purchase, win-back, SEO and feed, review triage, attribution, support triage, launch readiness, order sync, inventory, customer notices, backup and recovery) | Met | A04, A05; 17 job types (the 15 listed plus claims check and supervision) |
| Tests for role access, disabled default, no send / publish / spend, audit trail, kill switches, failure paths | Met | `mcc-governance`, `mcc-registry`, `mcc-queue`, `preview-wiring` |
| Concise owner guide and launch-gate checklist naming every human or provider decision | Met | `MCC_OWNER_GUIDE.md` section 5, the Marketing Launch Gate page (G01 to G20) |
| Customer accounts, dashboard side: internal support views, customer and order lookup fixtures, consent and audit visibility, duplicate and merge escalation, owner checklist; no separate identity system; Shopify source of truth; guest checkout kept; no health data; website owns the customer-facing part | Met | B01 to B07, `CA_*` documents |
| Wholesale preview: one QR and `/wholesale`; public keeps retail; approved partners later sign in through Shopify Customer Accounts with company, location and catalog assigned so Shopify enforces prices; no custom authentication | Met as design and preview | C01 to C09, `WP_PORTAL_PLAN.md`, `WP_WEBSITE_INTERFACE_CONTRACT.md`; the real page and gate are website work |
| Application fixtures (business, store, buyer, email, URL or social, location, store type, projected order or notes), human-only review, onboarding, buyer and company-location-admin fixtures, audit trail, consent and privacy, refusal and kill-switch states, owner decision checklist | Met | C04 to C06, C08 |
| Final invitation design: handwritten four-digit code per prequalified store; unique among active codes; short configurable expiry; single use or revoked; rate limited; audited; code to preview to email and store details to provisional draft to human approval to real account; four digits never authorize checkout or other stores | Met in the model | C02 to C05; the same-neutral-answer, per-visitor and global limits, never logging a wrong value, and "no session or token" are tested; **the real enforcement must run on the website host (D05)** |
| Landing contract labels the preview and separates retail, preview, application and approved-partner sign-in | Met | `WP_WEBSITE_INTERFACE_CONTRACT.md`; shown on the Wholesale Landing Preview page |
| Do not invent prices (including wholesale), claims, legal terms, product facts, reviews, consent, segments, credentials, company or customer data or performance | Met | Placeholders read `[PRICE — owner decides]` and `[... owner to supply]`; every number without a source reads Unknown; made-up data is labelled; a test checks the preview shows no currency amount |
| No production database, Shopify, provider, email, ad, customer message, live campaign, spend, discount, purchase order, checkout or order flow, plan change, custom authentication, deployment or merge | Met | Static scans of every new file for network, storage, clock, randomness and markup sinks; forbidden-action lists refused for every role including the owner; no workflow files; nothing merged |
| Agents only draft, monitor, classify or recommend until a human approves; approval means by hand | Met | A01, A03, A05; there is no sent / published / scheduled / spent / ordered state |
| Everything behind preview flags that are OFF by default | Met | Three switches in `assets/app/he-config.js`; `preview-wiring.spec.js` proves off means no link and an inert shell |
| Small local commits on a dedicated branch; pushed at least hourly; draft PR when complete and checks pass; never merge | Met | Branch `claude/mcc-foundation`; draft PR #192 (not merged) |
| Checkpoint every 15 minutes with a durable log row; hourly backup check | Met | `MCC_OVERNIGHT_LOG_2026-12-03.md`; a 15-minute chain and an hourly trigger |
| Do not skip any workstream; keep a traceable checklist; update current-state, decision log, rollback and known limitations; reconcile gaps | Met | This document, plus entries in `PROJECT_RECORD.md`, `health-endeavors-current-state.md`, `health-endeavors-progress.md` |

**Gaps found and what was done about them:** (1) the first draft of the pages printed some lists as object text and reused page ids: found by the browser tests, fixed, and the stand-in DOM now behaves exactly like the real builder so it cannot hide that again; (2) secondary buttons were unreadable under the optional look themes: fixed with the dashboard's own button classes; (3) a step on a finished onboarding could not be un-ticked: found by the tests, fixed in the engine; (4) the documents and the engines could drift apart: two tests now compare the decision list (D01 to D23) and the checklist (C01 to C16) with their documents.

**Still open, honestly:** a human keyboard and screen-reader pass (G18); the real website page and server-side gate (D05); a reviewed storage design (G12; design page written, SQL waits for your answers); every owner decision in the three lists; and the full-suite result from GitHub on the draft pull request (the section "CI" below is filled in when it finishes).

## 11. Whole-suite result (Dec 3, local run on the computer-size project)

The full computer-size suite was run locally on this branch: **3,533 passed, 128 skipped (by design), 2 failed**. Both failures were the repository's safety test for real contact details and secrets, and both are fixed:
1. **Mine:** three of my specs contained addresses on real-looking domains (short made-up names at two-letter or free-mail domains) and one made-up token written in one piece. They now use reserved example domains, and the token is built in two pieces.
2. **Not mine, found by this run:** recent text-only pull requests (the Dec 3 records, #190, #191) wrote the business mailbox addresses in full. Text-only pull requests skip the browser tests, so the red test went unnoticed on `main`; the next pull request with code would have failed it. A separate small pull request (#194) writes the mailbox names without the full address; this branch carries the identical edit so the two merge cleanly.

GitHub's own result for the draft pull request is the final word; the red "Screenshots (informational)" check is the known informational one.

## 12. Where everything stands at the end of the night (Dec 3, 18:40 UTC)

| Pull request | What it is | State | What it needs |
|---|---|---|---|
| #194 | Writes the business mailbox names without the full address (fixes a hidden red safety test on `main`) | Open, text only | **Stas merges this first** |
| #193 | Records the #190 email decision and the #191 tax guide | Open, text only | Stas merges second (it may need `main` merged in after #194; Claude does that) |
| #192 | Draft: the three preview-only workstreams, all switches OFF | Open, draft | After #194 merges, Claude merges `main` into it and re-runs; GitHub result so far: browser groups 1 to 3 green, group 4 red only for the e-mail safety test that #194 fixes; static checks green; the "Screenshots (informational)" check is the known red one. Stas merges third (or marks it ready for review first) |

Nothing was merged, deployed, connected, sent or switched on. Every switch is OFF. The owner lists (G01 to G20, C01 to C16, D01 to D23) are all still open.

