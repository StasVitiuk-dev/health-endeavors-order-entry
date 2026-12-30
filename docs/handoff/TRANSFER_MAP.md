# Transfer map: where each piece of knowledge lives (Dec 29, 2026)

Labels: **MAIN** present on `origin/main` (`9505124d`); **WORKSPACE** only in this cloud workspace; **LOCAL BRANCH** committed on a local branch that is not pushed; **UNTRACKED** a file not committed; **ARTIFACT** an attachment the owner gave in chat; **CHAT-ONLY** only in conversation; **UNAVAILABLE** not accessible to this session.

## What was and was not accessible

| Source | Access in this session |
|---|---|
| Repository files on `origin/main`, all local branches, worktrees, stash (empty), uncommitted work (none) in the owner checkout | Read |
| GitHub pull-request, CI and branch state (read through the GitHub API) | Read, Dec 29 |
| This conversation: the compacted summary plus the owner messages in this session (Dec 24-29) | Read. **The raw earlier transcript was not re-read line by line**; a path to it exists in the session notes but I relied on the summary and repo records. Anything lost in compaction is marked below |
| Earlier chats on other days or other surfaces (the owner's Nov 24-25 chat, the website session, the separate sales Duet app, other Claude sessions) | **UNAVAILABLE** |
| The owner's local "Nov 24-25 dashboard handoff" and any files on the owner's computer | **UNAVAILABLE** (their content was reported by the owner on Dec 29; a repo copy of the key decisions exists in `docs/ops/CHAT_HANDOFF_2026-11-24_25.md`) |
| The private backups repository, production Supabase, Shopify, GitHub Settings, secrets, customer or employee records, backups | **Not opened, by rule** |
| Owner-attached lab PDFs, bottle photos, TikTok screenshots, Safari screenshots | ARTIFACTS seen only in chat; not stored in the repo on purpose (private/public repo rule) |

## Transfer table

| Item | Where it is now | Gap |
|---|---|---|
| All dashboard code, drafts, tests, 337 docs | MAIN | none |
| The owner's Nov 24-25 decisions (hierarchy, admin near-owner, voice stage plan, declined PO drafts) | MAIN (`OWNER_DECISION_2026-11-24_...`, `CHAT_HANDOFF_2026-11-24_25.md`) + the owner's local file (UNAVAILABLE) | "Auto PO drafts declined" and "batch-expiry watch not selected" are owner-reported Dec 29; no accessible document states them. Recorded in the catalog as H-055, H-056 |
| Sept 29 PROJECT_RECORD features | MAIN | older "Live" labels are history; today's live state is unknown (catalog class column) |
| The 20 mock/doc commits (`mid-jan-launch-pack`) | **LOST Dec 30** (was a local branch, never pushed; the cloud container that held it was replaced). Not recoverable from here. Catalog rows describing it are carried over | exists only on this machine's checkout of the workspace; if the container is lost they are lost. **Owner decision needed** whether to push them (not done) |
| This session's work (`claude/ops-first-batch`) | **PUSHED to GitHub as a backup (owner approval, Dec 29)**; not merged, not on `main`; also in a worktree under the session scratchpad | the remote copy removes the container-loss risk for this branch; the handoff bundle zip is the portable copy |
| Screenshots before/after and test logs | WORKSPACE (scratchpad) | not in the repo; listed with paths in the reply and `TEST_STATUS.md` |
| Owner answers Dec 25-29 (English only, wholesale payment pending, Shopify not started, first-month users, partner access wishes, history-rule question, voice/PWA recollections) | the pushed branch `ops-first-batch` (pack, partner doc, setup doc, catalog Z/K rows) | on GitHub in the branch, not on `main` until the owner merges it. Company-ownership details are **deliberately not written** (public repo) |
| Dec 11 and Dec 14 PROJECT_RECORD rows, Dec 9 audit, M01-M42 pack | LOCAL BRANCH `mid-jan-launch-pack` (and parts on main) | the `current-state` doc on main stops at Dec 8-9 |
| The old "Customer Notification Agent" workflow in the private backups repo | UNAVAILABLE | whether it is disabled is unknown |
| Production state (switches, installed steps beyond the change log, agent runs, backups) | owner's database and screens | only what the owner showed on dated screens is recorded; everything else UNKNOWN |
| Website (separate private Safari session/repo) and the Duet store-sales tracker/CRM | UNAVAILABLE here; only the contract text (`docs/INTEGRATION_CONTRACT.md`, proposed) is in this repo | no website reply exists |
| Lab facts, partner facts, selling figures | owner/lab/partner; TEST-v1 figures kept OUT of the repo | pending after Jan 3, 2027 |

## Hidden functions missing from earlier handoffs and audits (now in the catalog)

People/New Employee page and its helper draft (H-070); Space-inspector and activity CSV export (H-020/H-021); Ask the dashboard voice stage 1 (H-063); batch on each order drafts/54 (H-053); "Customers first", hand-offs and cross-device snoozes (H-064); saved views, pins, themes, shared menu layouts (H-007..H-010, H-026); recycle bin (H-024); re-check password and stale-save protection (H-030/H-031); drop-off receipt, delivery watch and scan (H-045); cycle count, reorder planning, product import (H-054); money matching, reconciliation, channel money (H-081); Sales & Growth 61 preview pages and the Marketing, Customer Accounts and Wholesale preview areas (H-090..H-093); backup status, recovery drill, nightly check draft (H-067).

## Duplicates, contradictions and likely compaction losses

See the `K-` rows. In short: switch scope (shared since Nov 27), "Add employee unbuilt" (wrong), "voice unbuilt" (wrong), audit coverage 18 vs 39 tables, CI "green", "store exists", date conflicts, and the Customer Notification Agent being agent #6 (dry run). Likely lost through compaction and worth confirming with the owner only if needed: the exact Nov 24 SOP opt-in rule (K-010), the four retailer decisions (unanswered), and which preview switches were on before Dec 29.

## Ownership uncertainty

Work by earlier sessions on other branches cannot be attributed from commit messages alone; all dashboard commits here are authored under the same automated account. The owner approves and merges everything. The partner's and the owner's legal and company roles are **not** established by any file here.
