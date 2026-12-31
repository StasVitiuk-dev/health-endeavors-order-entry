# Where to look first: the current pages of docs/ops

Status: **CURRENT** · written Dec 4, 2026 · this folder holds about 290 pages written since October; many were replaced by newer ones.
This page lists the ones to read **first**, by topic, and (generated, below) the ones that say they are replaced.
`tests/tools/docs-index.js` and `tests/specs/docs-index.spec.js` keep it honest: a link to a missing or replaced page fails the tests.

**The three status pages live one folder up** (`docs/`): `PROJECT_RECORD.md` (everything, with evidence labels and the daily history),
`health-endeavors-current-state.md` (the short summary) and `health-endeavors-progress.md` (progress per area). The standing rules are in
`CLAUDE.md` at the top of the repository. If a page below disagrees with those four, the newest dated entry in `PROJECT_RECORD.md` wins: tell Claude.

<!-- BEGIN CURATED -->

## 0. Start here for the Dec 29 handoff and the first month

The complete function catalog, the architecture and source-of-truth map, the branch map, the transfer map and the test status are in the folder docs/handoff (open START_HERE.md there first; function_matrix.csv is the machine-readable list). These three pages are the first-month pack:

| Read | What it is |
|---|---|
| `FIRST_MONTH_OPERATIONS_PACK_2026-12-29.md` | What the first local batch changed, the readiness matrix (built, installed, enabled, tested, blocked), the stop and recovery runbook, the refund / return / damaged rules, the approval checklist |
| `PARTNER_ACCESS_AND_HISTORY_2026-12-29.md` | The partner permissions matrix, the decided history rule (employees' changes yes, the owner's no), the ten leakage paths and the local model results |
| `PRIVACY_REMEDIATION_PLAN_2026-12-29.md` | The plan (no figures, nothing started) for keeping confidential figures confidential on current `main` and in old Git history |
| `OWNER_PROTECTION_AND_PRIVATE_HISTORY.md` | The redacted Nov 25 evidence: nobody below the owner can change an owner account, and the history functions already hide owner entries from administrators |
| `../handoff/EVERYTHING_THE_DASHBOARD_DOES_AND_PLANS.md` | ONE plain-English file with everything the dashboard does, is planned to do and has not finished (screens, switches, agents, functions, database drafts, missing, lost, deferred, open questions), written to paste into another assistant |
| `OWNER_OUTSTANDING_AND_CONTINUATION_2026-12-31.md` | The ONE list of what waits on the owner, the completed / blocked / remaining split, and how a new session resumes |
| `MENU_ORGANIZED_2026-12-31.md` | The existing Two-person daily menu organised (6 daily lines, 4 folded groups, old menu kept as 4a, 73 preview screens tagged Preview); local, not merged |
| `SCREEN_FIXES_2026-12-31.md` | The four small screen fixes (Select order, plain stock line, Stock column, Returns in the menu), what each does not do, evidence, rollback |
| `FEATURE_STATUS_SUMMARY_2026-12-30.md` | The feature catalog in four groups (implemented and tested, draft or uninstalled, missing or lost, deferred) and only the open owner, lab and partner questions with recommendations |
| `FIRST_WEEK_DAILY_GUIDE_2026-12-30.md` | One short English guide for the two people: order to packing, payment and status check, physical returns, stop conditions, where history lives |
| `FIRST_WEEK_REVIEW_FINDINGS_2026-12-30.md` | Confusing or missing controls found with made-up records (screenshots listed), with separate proposals; no code changed |
| `RELEASE_READINESS_CHECKLIST_2026-12-30.md` | The one release checklist: scope freeze, remaining defects, tests and CI on the exact commit, model versus real gaps, owner-only steps with rollback and hours, deployment time versus ready to sell |
| `RETURNS_ONE_RECEIPT_PER_LINE_2026-12-30.md` | PROPOSED: the database guard (drafts/86, rollback 87) so a whole order line can be received back once; races, rollback, parked rules |
| `FIRST_MONTH_MANUAL_COPY_FIX_2026-12-29.md` | PROPOSED: the database step (drafts/84, rollback 85) so a hand-typed Shopify copy follows Shopify's status; displayed number versus internal id; tests; preflight, install and rollback notes; open owner questions |
| `FIRST_MONTH_WORKFLOW_REHEARSAL_2026-12-29.md` | The hand workflow rehearsed with made-up data (Shopify copy typed by hand then imported twice, unpaid to paid, cancellation, refund, full-line return): what works, three real gaps, the small fix built and the rest proposed |
| `TEST_NETWORK_WALL_2026-12-29.md` | Which two tests tried the production database address (all refused), and the second wall that now refuses and names any stray test connection |
| `TWO_PERSON_DAILY_GUIDE_2026-12-29.md` | A one-page plain-English daily guide for the two people (draft for the owner to correct) |
| `FIRST_MONTH_SETUP_AND_DAILY_FLOW_2026-12-29.md` | Shopify setup dependencies, wholesale payment (pending), the simple daily flow, and why no lot prefill is built yet |

## 1. The launch (Dec 13) and what you do next

| Read | What it is |
|---|---|
| `LAUNCH_CRITICAL_CHECKLIST.md` | The one action list (L1 to L15): who does what, when, rollback, and what is done or blocked |
| `LAUNCH_READINESS_MATRIX.md` | The evidence for each item (built, tested, installed, verified) |
| `READINESS_LEDGER.md` | How the percentages are counted (the rules are frozen) |
| `LAUNCH_PLAN_DEC13.md` | The plan, the must-haves and the go / no-go lines |
| `SHOPIFY_STORE_SETUP_GUIDE.md` | Click-by-click store setup (payments first) |
| `ACCOUNTANT_QUESTIONS_2026-11-30.md` | The e-mail to the accountant (tax and revenue questions) |
| `ILLINOIS_SALES_TAX_REGISTRATION_GUIDE.md` | Registering for Illinois sales tax, step by step |
| `TEST_ORDER_CHECKLIST.md` | The fake-card test order and the one real small order |
| `LAUNCH_DAY_ROLLBACK_PRACTICE.md` | Going back to the previous version in minutes |
| `LAUNCH_DAY_CHECKLIST.md` | The launch day itself |
| `OPEN_ITEMS_2026-12-04.md` | What got done the night of Dec 3–4 and exactly what is left, counted, with who does it |
| `PROJECT_AUDIT_2026-12-04.md` | The whole-project audit: ratings, unfinished and forgotten items, opinion, ideas |

## 2. Owner sittings (one page each, in the order done)

`OWNER_PREFLIGHT_MORNING_PACKET.md` (the read-only morning and the safest way to stop orders) ·
`OWNER_PREFLIGHT_L1_QUERY_C.md` · `OWNER_PREFLIGHT_L2_STOCK_SESSION.md` · `OWNER_PREFLIGHT_L4_L5_DATABASE_SITTINGS.md`.
To do next: `OWNER_PREFLIGHT_L9_DRILLS.md` (rollback practice and backup restore drill) and `OWNER_LIVE_CHECKS_SHEET.md` (the old half-done live checks).
Decisions already made by the owner: `OWNER_DECISION_2026-11-29_LAUNCH_PRODUCT.md` and `OWNER_DECISION_2026-11-29_STOCK_WHEN_PAID.md`.

## 3. What is installed in production, and how to go back

| Read | What it is |
|---|---|
| `PRODUCTION_CHANGE_LOG.md` | Every change made in production, with who ran it, the answers and the undo |
| `RECOVERY_AND_BACKUP_READINESS.md` | Backups, what is proven, the safe restore drill |
| `BACKUPS_AND_PRINTOUTS.md` | Printed backups and the day pack |
| `PRINTING_GUIDE.md` | The Brother (Letter) and the Rollo (4x6) printers |
| `CUSTOMER_MESSAGING_MAP.md` | Who sends customers what (the dashboard sends nothing) |
| `REVENUE_REPORTING_PROPOSAL_2026-11-29.md` | The revenue figures, what they include, and the accountant questions |

Database steps: the numbered files are in `docs/ops/sql/drafts/` (each with an undo file) and the click-by-click guides in `docs/ops/sql-review/`.
The machine-checked status of each step is `STATUS_MANIFEST_EXT14.json`.

## 4. Tests, CI and safety

| Read | What it is |
|---|---|
| `CI_GUIDE_EXT14.md` | What GitHub checks on every pull request (and how the browser tests are split) |
| `SECURITY_INCIDENT_RUNBOOK_EXT18.md` | What to do if something looks wrong |
| `AUTH_SESSION_SECURITY_EXT18.md` | Sign-in and sessions |
| `DATABASE_SECURITY_EXT18.md` | Who can read and write what in the database |
| `PERFORMANCE_AND_RESOURCES.md` | Size and speed notes |
| `PERFORMANCE_MEASUREMENT_2026-12-04.md` | First load-time measurement, the size budget, and the 5-minute phone test |
| `MONITORING_SETUP_GUIDE.md` | A free uptime alert and the providers' status pages, step by step |

The tests are described in `tests/README.md` (top of the repository).

## 5. The three preview areas of Dec 3 (all switched off)

| Read | What it is |
|---|---|
| `MCC_OWNER_GUIDE.md` | Plain-English tour, roles, what needs your decision |
| `MCC_HANDOFF_CHECKLIST.md` | Everything built, tested, deferred, with the owner approvals needed |
| `MCC_FOUNDATION_PLAN.md` · `MCC_STORAGE_DESIGN.md` | The plan, and how things would be saved later (a design only) |
| `CA_DASHBOARD_PLAN.md` · `CA_SHOPIFY_OWNER_CHECKLIST.md` · `CA_WEBSITE_INTERFACE_CONTRACT.md` | Customer Accounts: the dashboard side, your Shopify steps, the website contract |
| `WP_PORTAL_PLAN.md` · `WP_OWNER_DECISIONS.md` · `WP_WEBSITE_INTERFACE_CONTRACT.md` | Wholesale portal: plan, the 23 decisions, the website contract |
| `OWNER_DECISION_BRIEF_2026-12-04.md` | The six decisions that unblock the previews, with suggestions |

## 6. How the code is organised

`APPLICATION_MODULE_MAP_EXT15.md` (which file does what) · `WRITE_PATH_MATRIX.md` (every place the dashboard writes to the database).

<!-- END CURATED -->

## Pages that say they are replaced or historical

Kept for the record; do not start here. Each carries a notice at its top saying why (most name the page that replaced it). The most recent "start here" style pages from October
(for example the `EXT14`, `EXT19` and `EXT20` pages) describe the platform **as of October**; for the state since then use the three status pages above.

<!-- BEGIN HISTORICAL (generated by tests/tools/docs-index.js --write; do not edit by hand) -->

- `AUTOMATION_AND_AGENT_REVIEW.md`
- `BUILD_TRACKER_2_WEEKS.md`
- `CHAT_HANDOFF_2026-11-24_25.md`
- `CURRENT_PLATFORM_STATE_EXT10.md`
- `CURRENT_PLATFORM_STATE_EXT11.md`
- `CURRENT_PLATFORM_STATE_EXT12.md`
- `CURRENT_PLATFORM_STATE_EXT13.md`
- `CURRENT_PLATFORM_STATE_EXT9.md`
- `DATA_INTEGRITY_RULES_EXT9.md`
- `DEEP_PLATFORM_EXTENSION_10_2026-10-11.md`
- `DEEP_PLATFORM_EXTENSION_11_2026-10-11.md`
- `DEEP_PLATFORM_EXTENSION_4_2026-10-06.md`
- `DEEP_PLATFORM_EXTENSION_5_2026-10-06.md`
- `DEEP_PLATFORM_EXTENSION_6_2026-10-07.md`
- `DEEP_PLATFORM_EXTENSION_7_2026-10-07.md`
- `DEEP_PLATFORM_EXTENSION_8_2026-10-07.md`
- `DEEP_PLATFORM_EXTENSION_9_2026-10-10.md`
- `LAUNCH_PLAN_2_WEEKS.md`
- `LAUNCH_READINESS_2026-10-06.md`
- `MERGE_GUIDE_PR36.md`
- `MORNING_LIST_2026-11-28.md`
- `NEXT_SESSION_CHECKLIST.md`
- `OPERATIONAL_READINESS_CHECKLIST.md`
- `OPERATIONS_RUNBOOK_INDEX_EXT9.md`
- `OPERATOR_TRAINING_EXT12.md`
- `OWNER-REVIEW-PACKAGE.md`
- `OWNER_DECISIONS_NEXT.md`
- `OWNER_DECISION_PACKETS_EXT10.md`
- `OWNER_DECISION_STATUS_EXT12.md`
- `OWNER_REVIEW_2026-10-06.md`
- `OWNER_REVIEW_EXT6_2026-10-07.md`
- `OWNER_UNBLOCK_CENTER_EXT10.md`
- `OWNER_UNBLOCK_CENTER_EXT11.md`
- `OWNER_UNBLOCK_CENTER_EXT12.md`
- `OWNER_UNBLOCK_CENTER_EXT9.md`
- `PRODUCTION_CHANGE_PACKAGE_EXT9.md`
- `PRODUCTION_READINESS_MATRIX.md`
- `PRODUCTION_READONLY_VERIFICATION_EXT9.md`
- `R1-R5-INSTALL-RUNBOOK.md`
- `R1-R5-function-design.md`
- `READINESS_GATE.md`
- `START_HERE_EXT12.md`
- `START_HERE_EXT13.md`
- `UNFINISHED_WORK_EXT10.md`
- `UNFINISHED_WORK_EXT11.md`
- `UNFINISHED_WORK_EXT12.md`
- `pr-merge-order.md`

<!-- END HISTORICAL -->
