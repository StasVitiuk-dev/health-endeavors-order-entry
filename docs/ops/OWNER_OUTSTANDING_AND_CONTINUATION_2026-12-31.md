# Owner outstanding list and continuation file (current state, Dec 31, 2026)

Status: **CURRENT.** This is the ONE list of what is waiting on the owner, plus what a new session needs to continue. Other pages point here instead of repeating it. Nothing below is approved by this page: **no approval** has been given to merge the privacy scrub, install any draft, deploy, change live data or settings, or send anything.

## 1. Where things stand

- **Branch:** `claude/ops-first-batch` (built on public `main` `9505124d`), never merged. Last pushed commit: **`51572e7`** (CI green: all required jobs; informational screenshots red by design) (pushed Dec 31 as the owner-allowed backup; never to `main`). Local commits after it: see section 5. Pushing: the owner settled the account name on Dec 31 (item 1); a push of this one backup branch is allowed again after the required checks and the confidential-data scan, and nothing else.
- **CI for exactly `af1df71` (the current batch, pushed):** every required job passed (static / SQL / docs, local database suite, browser shards 1 to 6); only the informational screenshot job is red, by design, as below.
- **CI for exactly `97506fe`:** every required job passed: static / SQL / docs job, local database suite, browser shards 1 to 6 (run `52874282718`). The only red job, **Screenshots (informational)**, is `continue-on-error` by design: its reference pictures were made on another machine than GitHub's, so every page differs by a few pixels of text (the login screen 2,724 pixels, ratio 0.01). The six browser shards exclude screenshot comparisons. It cannot be fixed by code; a maintainer would make new reference pictures on GitHub's machine with the workflow's `update_screenshots` option and review them in a pull request. Links are in the batch report and `docs/handoff/TEST_STATUS.md`.
- **Production:** untouched by this work. Drafts installed by the owner earlier (10, 17, 19, 21, 27, 50, 68, 70, 72, 74, 76, 78, 80) are as reported in the owner's change logs; **84, 86 and everything else are not installed.**
- **Shopify Order Sync stays OFF.** Matching of a hand-typed copy is **fail-closed**: any disagreement or ambiguity returns `needs_review` and writes nothing (tests: `manual_copy_follows_shopify_test.sh`, 85 checks). The Shopify **order-number prefix or suffix and the store scope are UNCONFIRMED**; orders with a prefix or suffix are refused for matching, never matched by guess, and a second store is not supported.

## 2. Completed, blocked, remaining

**Completed (development only, local, tested):** whole-line return guard drafts 86/87 (atomic, races, rollback); hardened draft 84/85; corrected daily guides (cancellation or refund is not evidence of returned bottles; no automatic Give back; no deleting orders to fix revenue; reminders, not Tasks); first-week guide and review; release checklist; recovery bundle tools and verified v1 bundle; four screen fixes (Select order, plain stock line, Stock column, Returns in the menu: `SCREEN_FIXES_2026-12-31.md`); versioned corrected bundle v2.

**Blocked (cannot proceed without the owner):** anything that needs approval (scrub merge, installs, merge, deploy); anything that needs the lab or partner (after Jan 3, 2027; not a date).

**Menu batch (separate):** built and tested locally; see section 5 and `MENU_ORGANIZED_2026-12-31.md`. Open small questions for the owner: where Tasks should sit, and that Backups & Printouts sits under Reports.

**Remaining (development, no approval needed):** keep tests green; answer owner questions; prepare the pull request text only if asked.

## 3. Owner outstanding list (concise; each is the owner's own decision or action)

| # | Needed from the owner | My recommendation | Can wait? |
|---|---|---|---|
| 1 | ~~GitHub identity conflict~~ **RESOLVED Dec 31 (naming only):** Claude works as `healthendeavors-claude` for Health Endeavors; `stasvitiuk-reos` is the Real Estate OS account. `CLAUDE.md` on the branch already says so (since Nov 30); the stale copy in the main checkout was corrected locally. No new permission, connection, merge, deploy, live action or history change was approved | Nothing more. Older pages that still say "reconnect as `stasvitiuk-reos`" (the Oct to Nov 2026 unblock and extension pages) are history, superseded by the Nov 30 note in `docs/security/claude-access-verification.md` | Done |
| 2 | Approve (or not) the **privacy scrub merge** (nothing approved so far) and decide about old Git history | Approve the scrub; decide history later with advice | Scrub: soon; history: yes |
| 3 | Approve **installing `drafts/86`** (stops double return restocks) after your own preflight | After the merge, one sitting | Yes, before many returns |
| 4 | Approve a **separate rehearsal, then installation, of `drafts/84`** | Rehearse on a throwaway copy first | Yes |
| 5 | **Shopify store facts: order-number prefix/suffix? one store only?** | Tell me before any rehearsal | Yes (sync stays OFF) |
| 6 | **Lab and partner:** filling date of sellable bottles, SKU, final ingredient list (expected after Jan 3, 2027; not a launch date) | One message to the lab with those three fields | **No** (blocks selling) |
| 7 | **Shopify payments** not started (review 1 to 3 days); **sales tax registration**; accountant answers (revenue wording, partial refunds) | Start payments now; they do not depend on the lab | **No** (long lead) |
| 8 | **Customer Notification Agent:** prove log-only or switch off | Switch off for the first week | **No** (before the test order) |
| 9 | **The lost branch `claude/mid-jan-launch-pack`** (20 never-pushed commits): is there any copy? Was anything from it shared? | Treat as **unrecovered**; never-pushed does not prove nothing was disclosed elsewhere. Do not rebuild its optional engines unless you ask | Yes |
| 10 | Wholesale payment (when a wholesale order counts as paid) | Decide before the first wholesale order | Yes |
| 11 | Partner access steps (drafts 62/64 and the account helper) and partner's legal authority | Install after the merge; write authority down before real money | Before launch |
| 12 | Remaining screen proposals not built: task creation (F1), status control (F8), history link on each order (F9) | Leave for now | Yes |
| 13 | Read the package (`RELEASE_READINESS_CHECKLIST_2026-12-30.md`, hours estimate 20 to 30 owner hours in total) | Read first, then decide items 2 to 4 | — |

Earlier unresolved items stay tracked here: the privacy scrub and history (2); the 20-commit branch (9); Shopify prefix/suffix/store scope (5); lab and partner facts (6); payments and tax (7); the informational screenshot job (needs a maintainer action, section 1).

## 4. Continuation: how a new session resumes (no production access is needed for any step)

1. **Code:** the authoritative copy is the GitHub branch `claude/ops-first-batch` (last push `97506fe`) plus the local commits listed in section 5; a **recovery bundle** (`docs/handoff/make_recovery_bundle.js`, verified by `verify_recovery_bundle.js`) holds the whole tree and a redacted-base patch. Bundle v1 (commit `97506fe`) is preserved; v2 corrects `counts.patch_bytes` (bytes, not characters). Both come from the owner's saved copies if the session's disk is gone.
2. **Environment:** `npm ci`; the browser tests use a pre-installed Chromium through a small wrapper config (the repository's own command needs a browser download); database tests need a throwaway PostgreSQL 16 built from `docs/ops/sql/local-test/01_REAL_SHAPE_schema_for_local_tests.sql` as database `he_real` (see `tests/README.md` and the headers of the `*_test.sh` scripts). `unshare -rn` is available to run checks with the network off.
3. **Rules that always apply** (`CLAUDE.md`): no production access, no secrets, no sends, no merge or deploy, no history rewrite, no visibility change; push only where the owner has authorised it; keep Shopify Order Sync OFF; synthetic data only; confidential selling figures never in the repository (a fingerprint test enforces it).
4. **Where things are written:** `docs/handoff/START_HERE.md` (map), `docs/handoff/TEST_STATUS.md` (evidence), `docs/ops/INDEX.md` (pages), `docs/PROJECT_RECORD.md` (history).
5. **First actions for a new session:** read this page; the identity is settled (item 1); run `npm run docs:check` and the Node-only specs; push only the backup branch `claude/ops-first-batch`, after the checks and the confidential-data scan, never to `main`.

## 5. Commits after `97506fe`

**Current batch (pushed, CI green on `af1df71`):**
- `561bdd1` four small screen fixes; recovery bundle v2 tooling; this owner list
- `2bf2793` stray-connection race closed in the test harness; the everything-file
- `943647b` wall page without the real host name; final regression results
- `d58dc15` owner list and continuation (local commits listed)
- `af1df71` owner settled the account name; owner list updated

**Menu batch (pushed with `51572e7`; CI green):** the existing "4. Two-person daily" menu organised into 6 daily lines and 4 folded groups, with the old menu kept as "4a". Details: `MENU_ORGANIZED_2026-12-31.md`. Status: code and tests built; full regression **4,504 passed, 945 skipped, 1 failed** (5,450 tests, both sizes, database available, network wall in place), commit `b19433c`, no refused network connection. The one failure, `pages-data` "a product with no stock record yet gets one", is a timing flake in the test that **also fails on the commit before this batch** (`97506fe`: 1 run in 12 alone, twice): a number typed just before the table redraws is lost. The test now waits for the table to settle (40 of 40 repeat runs pass, was about 1 in 12 failing); the whole `pages-data` spec was re-run after the change. The full 5,450 run was not repeated after that one test-only fix.. Recovery bundle for it: v3 (v2 is the current batch only).

Nothing here is merged, installed or live.
