# Marketing Command Center (MCC) and governed agents: foundation plan (Dec 3, 2026)

Status: **CURRENT** (plan) · everything built from it is **draft-only, local and behind a preview flag that is OFF by default**.
Owner request: Thu Dec 3, 2026, about 1:40 AM Central. Log: `MCC_OVERNIGHT_LOG_2026-12-03.md`. Owner guide and launch gate: `MCC_OWNER_GUIDE.md`.

## 0. The rule (unchanged, from `AUTOMATION_AND_AGENT_ARCHITECTURE.md`)

> **Facts are computed. Drafts may be written by AI. Decisions are made by people.**

An agent may only **draft, monitor, classify or recommend**. Until a human explicitly approves, nothing is sent, published, spent,
discounted, ordered or connected. Even after approval, **this foundation never performs the action**: "approved" means "approved for
a person to do by hand". There is no `SENT`, `PUBLISHED`, `SPENT`, `CHARGED` or `ORDERED` state anywhere in the MCC code.

## 1. Reconciliation: what already exists, and what MCC adds (extend, never duplicate)

| Requested | Already in the dashboard (kept as is) | MCC adds |
|---|---|---|
| Campaign calendar | `Content Planner` and `Content Opportunities` (`assets/sales/he-sales-content.js`, flag `he_sales_growth`) | A dated, multi-channel **calendar** of planned items (slots), with owner, status and blockers; reuses the content status flow |
| Content library | `Content Helper` (`he_content_helper_v1`, `assets/sales/he-content-helper.js`), repurposing and ad variants (`he-sales-repurpose`, `he-sales-advariants`) | A **library** index of drafts/assets with status, source, claim-check result and approved-facts references; no new drafting engine |
| Approval queue | `Sales Approvals`, approval integrity (`he-sales-approval.js`: fingerprint, "approved never means sent"), dashboard approvals with password re-entry | One **marketing approval queue** over all MCC items, reusing the same fingerprint rule: any edit voids an approval |
| Audience / segments | Customer email rules (`he-customer-campaign.js`: welcome, reorder, new product, win-back, how-was-it), `he-sales-retention.js` | Segment **definitions** (rules only, no people, no counts): required consent, suppression, minimum size, owner approval |
| Performance / attribution | `he-sales-analytics.js`, `he-sales-forecast.js` (safe denominators, labels) | Attribution **placeholders**: channel taxonomy, UTM naming rules, every number `UNKNOWN` until a real source is connected |
| Review / UGC permission | Reviews inbox (`he_review_inbox_v1`, `he-review-inbox.js`), `he-sales-reviews.js`, `he-sales-feedback.js` (permission + claim gating) | A **UGC permission workflow**: request → granted/denied → scope → expiry; unusable without a recorded grant |
| Support KB / draft replies | Customer Service page (`he-inquiries.js`, Agent #7 drafts, a person sends), `he-sales-replylab.js` | A **knowledge base** of approved answers (each with status and source) and a draft-reply **workspace** that matches questions to answers and flags the rest for a person |
| Agent registry | `AGENT_REGISTRY` (10 operational agents, `he-config`), `he-sales-agents.js` (advisory B2B agents, all OFF), `agent_controls` in production, Agents at a glance, Agent diary | A **governed registry** for the marketing and monitoring agents: purpose, permitted inputs/outputs, owner, schedule, approval gate, state, audit history, kill switch, failure/retry status. It **mirrors** the 10 operational agents read-only (no second copy of their state) |
| Kill switches | `he-sales-safety.js` (global pause, per-agent pause), Emergency mode and Feature Flags in production | An MCC-local **global kill switch** and per-agent kill that win over everything inside MCC; they never touch production switches |
| Draft workflows | Customer notification dry-run (Agent #6), `he-launch.js`, Home checks, backups page, `he-ops-fallback.js` | A **draft-only job queue** for the 13 workflows below, with idempotency, retries and a dead-letter state |
| Roles | `owner`, `administrator`, `manager`, `employee`, `ai_agent` (`he-config` `ROLE_LABELS`) | One permission matrix per role; `ai_agent` can never approve, enable or un-kill |
| Claims / legal safety | Claim firewall `he-sales-claims.js` (body-care brand, not a drug) | Reused on every MCC draft; fails closed |
| Providers | `he-sales-providers.js` (deterministic template only configured), `he-sales-ai.js` | Every MCC provider integration listed as `UNCONFIGURED` with the exact owner step to configure |

## 2. The 13 draft-only workflows (job catalogue)

content calendar · campaign planning · welcome email draft · abandoned-cart email draft · post-purchase email draft · win-back email draft ·
SEO / product-feed check · review/UGC triage · attribution analysis · support-draft triage · launch readiness · order-sync monitoring ·
inventory monitoring · customer-notification drafts · backup/recovery monitoring. (15 job types; the owner's list names these.)
Each job type records: what it reads, what it may produce (a draft or a finding, never an action), the approval gate, retry limit,
and what a person must supply before it can run on real data (`MCC_OWNER_GUIDE.md`, "Needs a human or provider decision").

## 3. Engine modules (all pure, no network, no clock, no storage unless stated; self-register on `window.HE.mcc`)

| Module (`assets/marketing/`) | Purpose |
|---|---|
| `he-mcc-governance.js` | Action classes (allowed vs forever-forbidden), role permission matrix, `authorize()` (fails closed), global kill switch, approval records bound to a content fingerprint |
| `he-mcc-audit.js` | Append-only, hash-chained audit trail (no edit, no delete); verifies the chain |
| `he-mcc-registry.js` | Governed agent registry, state machine, kill switch, failure/retry status, `assertSafe()` |
| `he-mcc-queue.js` | Draft work queue: lifecycle with no send state, idempotency keys, retries, dead letter, claim and facts gates |
| `he-mcc-jobs.js` | The job catalogue and deterministic draft builders (placeholders only, never invented facts) |
| `he-mcc-content.js` | Content library + campaign calendar |
| `he-mcc-audience.js` | Segment definitions |
| `he-mcc-attribution.js` | Channel taxonomy, UTM rules, UNKNOWN placeholders |
| `he-mcc-ugc.js` | Review/UGC permission workflow |
| `he-mcc-support.js` | Support knowledge base + draft-reply triage |
| `he-mcc-readiness.js` | Launch-gate checklist and the list of provider/human decisions |
| `he-mcc-ui.js` | Page view-models and a sink-free render adapter (reuses `he-sales-ui` labels and `render` conventions) |

## 4. Pages (flag `he_marketing_cc`, OFF by default; own sidebar group "Marketing Command Center")

Command Center (home) · Campaign Calendar · Content Library · Approval Queue · Audiences · Attribution · Reviews & UGC ·
Support Workspace · Agents (registry + kill switches) · Draft Queue · Launch Gate. With the flag off: no sidebar group, no link, every
panel an inert "disabled" shell (same proof as `sales-wiring-ext20j.spec.js`).

## 5. Safety invariants (each one has a test)

1. Flag OFF by default; flag read once at load; storage errors fail closed (off).
2. No network call, no `fetch`, no `XMLHttpRequest`, no `sendBeacon` in any MCC file.
3. Forbidden actions (`send`, `publish`, `spend`, `discount`, `purchase_order`, `provider_call`, `production_write`, `delete_customer_data`)
   are refused for **every** role including `owner`, from this module; they exist only as refusals.
4. `ai_agent` cannot approve, enable, resume, or lift a kill switch.
5. Every state change writes an audit entry; the trail is append-only and tamper-evident.
6. Kill switch: global kill stops every agent and queue run; per-agent kill stops that agent; both are checked **before** any work.
7. Approval is bound to a fingerprint of the exact content; any change voids it; a suppressed or unconsented recipient cannot be approved.
8. Claim firewall on every draft; unapproved or unknown facts (prices, claims, legal text) block a draft instead of being filled in.
9. Failures are explicit: retries are bounded, then `DEAD_LETTER`; an unknown state is shown as `UNKNOWN`, never as fine.
10. Every provider integration shows `UNCONFIGURED` and names the owner step.

## 6. Out of scope (needs the owner, a provider or a separate approved task)

Real email/SMS sending, ad accounts, Shopify or website data, a real database (a draft SQL file would be a separate reviewed item),
real segments or customers, real performance numbers, approved claims and prices, legal copy, consent capture, deploying anything.

## 7. Build order

WP0 plan + log (this) → WP1 governance + audit → WP2 registry → WP3 queue + jobs → WP4 content/calendar, audience, attribution, UGC,
support → WP5 readiness → WP6 pages + wiring + tool updates → WP7 docs + owner guide + launch gate → WP8 full test run, draft PR.
