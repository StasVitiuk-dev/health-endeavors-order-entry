# START HERE: Health Endeavors dashboard handoff (version 1, Dec 29, 2026)

Status: **CURRENT** for the evidence date Dec 29, 2026. Redacted: no secrets, keys, customer or employee data, private costs, prices, formulas or company details. Local only: nothing here was pushed, merged or deployed. Read `CLAUDE.md` (standing rules) first; this handoff does not replace it.

Where this was made: the isolated local branch `claude/ops-first-batch` (worktree outside the main checkout), built on `origin/main` `9505124d` (PR #224, Dec 8). The owner's original checkout and its 20 unpushed commits on `claude/mid-jan-launch-pack` were not touched. This handoff is **not** the older `docs/ops/START_HERE_EXT14.md` (kept, historical).

## 1. What the dashboard is, in four lines

1. Static web pages (GitHub Pages, published from `main`) plus one large program file and many small modules under `assets/`. No server of our own.
2. Data and sign-in are in the production Supabase project. The pages use only the public key plus the signed-in person's session; **row-level security** in the database decides who can read or write what.
3. Shopify will be the storefront, payments and customer-facing stock; the dashboard holds lots, quality, returns handling, records and the audit trail. Today the Shopify store and payments have not started, so **no real checkout and no order import exist**.
4. Almost every new capability ships **switched off** (a switch on the Feature Flags page, shared across devices since Nov 27) and many need a database step that only the owner installs.

## 2. Source-of-truth map

| Question | Authoritative place |
|---|---|
| Standing rules | `CLAUDE.md` |
| What exists and what state it is in | this catalog (`function_matrix.csv` / `.json`, `FUNCTION_CATALOG.md`), then `docs/PROJECT_RECORD.md` (history), `docs/health-endeavors-current-state.md`, `docs/health-endeavors-progress.md` |
| What is installed in production | `docs/ops/PRODUCTION_CHANGE_LOG.md` (owner-run changes only), plus dated owner screens |
| Who may do what | `docs/ops/ROLE_PERMISSION_MATRIX.md` (local model), `docs/ops/OWNER_DECISION_2026-11-24_ADMINISTRATOR_NEAR_OWNER.md`, `docs/ops/PARTNER_ACCESS_AND_HISTORY_2026-12-29.md` |
| Launch checklist and matrix | `docs/ops/LAUNCH_CRITICAL_CHECKLIST.md`, `LAUNCH_READINESS_MATRIX.md` |
| First-month plan (this batch) | `docs/ops/FIRST_MONTH_OPERATIONS_PACK_2026-12-29.md`, `FIRST_MONTH_SETUP_AND_DAILY_FLOW_2026-12-29.md` |

## 3. Counts (generated; see `function_matrix.csv`)

590 catalog rows: 110 page sections, 44 switches, 174 code modules, 85 database files, 54 tables and 20 database functions the code touches, 10 operational agents, 65 hidden or cross-cutting functions, 9 outside systems, 19 decisions, contradictions and evidence notes. **83 rows have at least one state column marked "UNKNOWN (not assessed for this row)"**: that is honest, not missing; closing them needs production checks or deeper reading. A drift test (`tests/specs/handoff-catalog-ops1.spec.js`) fails when a new file, page, SQL file or agent has no row. Class letters: A live/main code, B built locally unpushed, C coded draft not installed, D mock/preview, E approved plan not built, F proposed idea, G superseded/declined, H chat-only or not transferred. **Installed, enabled, tested and used are separate columns; no row has a single "done" badge.**

## 4. ALL-function index (by ID range)

- `P-001..P-110` pages and sections. 35 are real working pages; about 75 are preview panels (Sales & Growth 61, Marketing Command Center 10, Customer Accounts 4, Wholesale Partner Portal 5) that only appear when their switch is on and show made-up data.
- `S-001..S-044` switches (39 preview switches + 5 record switches); `H-xxx` rows say what each does.
- `H-001..H-097` hidden and cross-cutting functions: search, command palette, shortcuts, pins, themes, menu layouts, Space record inspector, Employee Activity, audit, recycle bin, saved views, re-check password, stale-save protection, sessions, System mode, manual entry and retry, incomplete orders, printing, scanning, stock, lots, batches, exports, voice, attention feed, tasks, compliance, backups, People page, roles, previews.
- `M-001..M-174` every JavaScript file with its own header purpose.
- `D-` database drafts, rollbacks and read-only queries; `T-` tables and functions the code uses; `G-01..G-10` operational agents.
- `X-001..X-009` outside systems; `Z-` and `K-` decisions and contradictions.

## 5. Branch, worktree and commit map (full list in `BRANCH_MAP.md`)

| Where | Commit | What |
|---|---|---|
| `origin/main` | `9505124d` (Dec 8) | the live dashboard code and docs; no open pull requests |
| `claude/mid-jan-launch-pack` (owner checkout) | `d8e23072` (Dec 14), 20 commits ahead, never pushed, never through CI | 59 docs, 15 tests, 5 mock engines, a Launch Readiness mock page. **Preserved unchanged. Do not merge it to transfer knowledge.** |
| `claude/ops-first-batch` (this worktree) | see `git log` | first small operations batch plus this handoff: New order button, Two-person daily menu choice, hand-set status labels, Accounting wording, Home System details fold, plain next-step wording, docs, one new database model test |
| about 44 other local `claude/*` branches | various | old pull-request and record branches; most merged or superseded (squash merges still show as "ahead"). `claude/sweet-hamilton-5ty3zp` is an old diverged session branch, left untouched |

## 6. What exists vs what may be built

- **Exists and live-capable (A):** the pages in the owner view, search/palette/shortcuts/inspector/audit/recycle bin, manual order entry, inventory, purchasing, returns, quality/recall/adverse events, tasks/calendar/approvals, accounting/tax/expenses, reports/printing, Business Continuity, Ready to launch panel.
- **Coded draft, not installed (C):** tax rates, invoice payments, saved money differences, supplier deliveries, batch per order, parcels/drop-off, People levels, nightly integrity check, saved email campaigns, schedule for Shopify import, and more (see `D-` rows).
- **Installed but off:** stock functions, per-order stock, request keys, Shopify order saving and stock-when-paid (owner-run Dec 2).
- **Preview/mock (D):** Sales & Growth, Marketing Command Center, Customer Accounts, Wholesale Partner Portal, Store Campaigns, Customer Emails, Content Helper, Reviews, invoice/reconcile/export previews.
- **Decided, not built (E):** two-step sign-in; Ask the dashboard stage 2 (paid, deferred).
- **Proposed (F):** an access pause that ends sessions as a screen; a partial-return feature; an "orders to pack" tile; current-lot prefill (blocked on hold/expiry data); the integration contract with the website team.
- **Declined (G):** automatic low-stock purchase-order drafts.

## 7. Test and CI status (evidence date Dec 29)

- **GitHub:** `main` only runs Pages build/deploy. The last merged **code** pull request with all six browser shards green was #217 (Dec 5). #218 to #224 were docs-only, so the browser and database suites were skipped. The database suite never runs on GitHub (needs a local PostgreSQL). "Screenshots (informational)" is often red by design. **No all-green claim is made.**
- **This batch:** GitHub CI on the pushed branch (commit `1fd49109`, run 52505619860) passed all six browser shards, the database suite and the static job; only the informational screenshots job is red (it fails on every page, including unchanged ones). `TEST_STATUS.md` has the full record, including my wrong first "0 failed" claim and the failures that were fixed.
- **Database models (local throwaway PostgreSQL 16):** `people_levels_test.sh` 93 passed, 0 failed; `access_pause_existing_session_test.sh` 11 passed; `manual_then_import_gap_test.sh` 8 passed; `owner_history_hidden_model_test.sh` 19 passed (all models, not production).
- Static gates run on this branch: docs check, inline-styles, DOM sinks, secret scan, status manifest, SQL lint: all passed on Dec 29 (re-run listed in `TEST_STATUS.md`).

## 8. Unresolved facts (do not assume)

- Production policy bodies (Query D never run), who may call `employee_activity`, whether the audit covers 18 or 39 tables (K-005).
- Which preview switches are on now (only five are known from the owner's Dec 29 screen) and whether any stock/import switch has ever been turned on (all OFF per owner screen).
- Backups: UNKNOWN on the live page (Dec 29); restore proof is the Dec 6 drill only; Storage files, Auth settings and secrets are outside the drill.
- Whether the old Customer Notification workflow in the private backups repository is disabled (agent #6 itself is a dry run).
- Shopify: store, payments, tax, shipping not started. Wholesale payment: undecided. Lab and partner facts: expected after Jan 3, 2027, which is **not** a delivery or launch date. Selling figures are provisional test figures kept out of the repo.
- Record history rule: decided Nov 25 and again Dec 29 (the partner sees employees' changes, not the owner's; both owner-role accounts, the regular one and the emergency one, are hidden). `docs/PROJECT_RECORD.md` row T4 reports it **already done in production** (the owner's read-only look, Nov 25); not re-verified Dec 29. My earlier "not built" statements were wrong (K-015). Residual leaks are in `PARTNER_ACCESS_AND_HISTORY_2026-12-29.md` section 5.

## 9. Safe startup subset (what to use first)

Home (business tiles, Needs your attention), Orders & Revenue with **New order**, Inventory (manual counts), Customer Inquiries, Tasks, Returns, Quality/Recalls/Adverse Events as needed, and under Admin: Employee Activity (keep available), Active Sessions, Backups & Printouts, Business Continuity. Leave every preview, agent and stock/import switch as it is. Never run a database step, Shopify change or send without the owner approving that exact step.

## 10. How to read and regenerate

- Machine-readable: `function_matrix.csv` and `function_matrix.json` (same rows, 25 columns). Human: `FUNCTION_CATALOG.md` (rich rows for hidden functions, agents, outside systems and decisions; one line per module/SQL/table/switch).
- Regenerate: `python3 docs/handoff/build_catalog.py --main-repo <owner checkout>` (read-only). Hand-written rows live in `curated.py`. Checksums: `CHECKSUMS.txt`. Transfer gaps: `TRANSFER_MAP.md`.
