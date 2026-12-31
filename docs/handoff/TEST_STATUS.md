# Test status for the local operations batch and the handoff (Dec 29, 2026)

All tests use made-up data and a mocked network. Nothing here touched production.

## CURRENT STATUS (read this first)

- **Branch:** `claude/ops-first-batch`, built on `origin/main` `9505124d`, **pushed to GitHub as a backup only** (owner approval "yes u can push", Dec 29). Not merged, no pull request, nothing deployed.
- **GitHub CI, commit `1fd49109` (run 52505619860):** static / SQL / docs job **passed**; database suite **passed**; all six browser shards **passed** (4,340 passed, 990 skipped = 5,330 tests, **0 failed**; skips: 128 desktop-only + 862 iPhone-only). The only red job is "Screenshots (informational)", which is `continue-on-error` by design (explained below).
- **Local full run 4, same code as `1fd49109`** (all 5,330 tests, desktop and iPhone size, local throwaway Postgres running): **4,396 passed, 933 skipped, 1 failed** in 53 minutes. The one failure is the Returns page on iPhone (explained below).
- **Skips:** a test that only makes sense on a desktop screen is skipped at iPhone size and the other way round (that is the 128 + 862 on CI). There are **no** `test.fixme` markers. **7** tests are marked `test.fail` (known problems kept visible): they count as "passed" when they fail as expected.
- **Why local and CI skip counts differ (933 vs 990):** 57 more tests ran locally because the local run had the throwaway PostgreSQL available (those database tests say "not available here, e.g. GitHub CI" and skip on GitHub). On GitHub the same database checks run in the separate **database suite** job, which passed.

### The Returns-on-iPhone failure (`visual-details-ext21.spec.js:55`) - FIXED in the branch (batch 2, below)

- Cause measured: at 390px the "Find order" button sat beside the "Older order number" box and squeezed it to 187px; with the wider font used in this container the hint text (about 149px, more with a wider font) no longer fitted. A narrower CI font hid it. Fix: the box asks for 190px, so the button wraps underneath and the box takes the full row; nothing else moved. Checked at 320, 360, 390, 430 and 768px, with a wider-than-real text measure, and from the keyboard (Tab, Enter searches, focus ring). The original visual assertion is unchanged and passes; the new tests fail without the fix. Screenshots: `shots3/returns-find-before|after-320|390.png`.

### The red "Screenshots (informational)" job

It compares screenshots of every page with reference pictures. The CI file says the references must be made on ubuntu-24.04 with the pinned browser; they were not, so the job fails on every page, **including the unchanged login screen**. It is marked `continue-on-error`, never blocks a merge, and is unrelated to these changes.

### Blocked network notices - TRACED (batch 2)

Two tests (both in `attention-checks.spec.js`, the Home checks card freshness tests that move the fake clock) made refused connection attempts to the production database address; all refused, nothing reached production. A second wall now refuses and names any such attempt. Details: `docs/ops/TEST_NETWORK_WALL_2026-12-29.md`.

## Batch 2 (Dec 29, night): network wall, Returns field, workflow rehearsal

- **Full local run on the batch-2 code before the last polish** (5,343 tests, desktop and iPhone, database available): **4,408 passed, 933 skipped, 2 failed**. The 2 failures: (1) my own new test "tiles inside the System details fold do not animate" was flaky (it read the tiles before they were drawn): fixed by waiting for them, then 6 x 15 repeats passed; (2) the Returns iPhone picture changed because of the intended layout fix: baseline updated (desktop unchanged). No refused network connection in the whole run.
- **After the last polish** (manual page rows stack on a phone; shorter placeholder) the 22 spec files that load the manual page plus visual, Home, network wall, Returns field, module map, handoff catalog, docs and privacy-figure specs: **336 passed, 48 skipped, 0 failed**, desktop and iPhone.
- **GitHub CI for batch 2:** commit `e08a2316`: all passed except my new network-wall self-test (shard 3, both screen sizes: the plain probe was not seen on GitHub's headless browser build; reproduced locally with that build). Fixed in `90d4ab8d`, verified on both browser builds: **static / SQL / docs job, database suite and all six browser shards passed**; only "Screenshots (informational)" is red, as before. Docs-only commits after that change nothing in the code.
- Local database rehearsal: `first_month_workflow_rehearsal_test.sh` 31 passed, 0 failed (`docs/ops/FIRST_MONTH_WORKFLOW_REHEARSAL_2026-12-29.md`: three real gaps recorded, one small page fix built).

## Batch 3 (Dec 29, late night): hand-typed copy fix (proposed), Returns warning, corrected guide

- **Local database model:** `manual_copy_follows_shopify_test.sh` **63 passed, 0 failed** (before 84: the real gap with realistic ids; after 84: link, repeat, out of order, 8 at once, unpaid to paid once, cancellation, full and partial refund, local data kept, ambiguity refused, internal id coincidence, fingerprint refusal, rollback 85). The five existing Shopify test files with drafts/84's function in place of drafts/78's (`shopify_tests_with_draft84.sh`): 59 + 33 + 55 + 44 + 21 passed. `first_month_workflow_rehearsal_test.sh` 34 passed (records gaps 0 to 4). `manual_then_import_gap_test.sh` 8 passed (its case B is marked unrealistic).
- **Browser:** `return-stock-warning-ops3.spec.js` 21 passed, 7 skipped by design; they fail without the page change (4 of 14 desktop checks fail with it removed).
- **Full local run** (5,377 tests, desktop and iPhone, database available, the network wall in place) on the code before the last small fixes: **4,434 passed, 940 skipped, 3 failed**; the 3 were new items not yet registered in the project's own guard lists (the two new drafts in `sql-drafts-static`; the Returns page naming the stock-record table directly in `schema-contract` and `schema-drift`). Fixed (the table is now read through the order-stock module, the drafts are listed on purpose); the affected specs, 269 + 429 checks, pass. No refused network connection in the whole run.
- **GitHub CI for batch 3** (commit `687d6961`): the static / SQL / docs job, the database suite and all six browser shards **passed**; only "Screenshots (informational)" is red, as before.
- **What this proves and does not:** all local models and mocked pages; nothing installed or run in production; real Shopify ids were not seen (their shape was taken from the order program's own query).

## Batch 4 (Dec 30): return guard, hardened copy matching, recovery bundle

- **Local database models:** `returns_one_receipt_per_line_test.sh` **34 passed** (incl. 10 two-person races, rollback); `manual_copy_follows_shopify_test.sh` **85 passed** (defensive review: SKU, quantity, currency, total, date, used displayed number; notes and stock intact); five existing Shopify test files with drafts/84's function in place of drafts/78's: **212 passed** (59 + 33 + 55 + 44 + 21); rehearsal 34.
- **Browser and Node specs added:** `return-stock-warning-ops3` (23 incl. the database-refusal model), `shopify-orders-review-ops4` (3: the run report names review cases).
- **Full local run of the final code** (commit `aa88386`, 5,390 tests, both sizes, database available, network wall in place): **4,450 passed, 940 skipped, 0 failed**, no refused network connection.
- **GitHub CI for `aa88386`:** static / SQL / docs job, database suite and all six browser shards **passed**; only "Screenshots (informational)" is red, as before. Documents and recovery tools were added after it (later CI runs follow).
- **Recovery bundle** (`docs/handoff/make_recovery_bundle.js`, verified by `verify_recovery_bundle.js`): 16 checks pass in an isolated clean copy (hashes; tip tree and redacted base + patch both rebuild all 1,452 files byte for byte; no secret or confidential figure; `npm ci`; docs, style, secret, sink, status and SQL gates and 280 Node-only checks with the network switched off). Browser tests and the database tests need Chromium and PostgreSQL 16, which the bundle does not contain.

## Batch 5 (Dec 31): four screen fixes, recovery bundle v2, owner list

- **CI for exactly `97506fe`** (run `52874282718`): static / SQL / docs, database suite and browser shards 1 to 6 **passed**; Screenshots (informational) failed by design (reference pictures made on another machine; 2,724 pixels differ on the unchanged login screen).
- **New spec** `order-screen-fixes-ops5.spec.js` and the updated menu and New order specs: see `docs/ops/SCREEN_FIXES_2026-12-31.md`.
- **Final regression (local, both sizes, 5,424 tests, database available, network wall in place), commit `2bf2793`:** **4,482 passed, 941 skipped, 1 failed**, no refused network connection. The one failure was a document (the wall page quoted the real database host name, which a safety test forbids in docs): fixed in the next commit; the safety, docs, catalog, figures and wall specs were re-run and pass.
- **A stray connection found and fixed on the way:** an earlier full run (commit `561bdd1`: 4,482 passed, 941 skipped, 1 failed) was failed by the wall in a database-backed supplier-documents test: a dozen in-flight reads were released toward the real network when the test removed its routes (refused locally). Fixed in the test harness (pages stopped before routes are removed); 8 stress runs of 48 tests under load: 0 stray connections (before: 3 of 5). See `docs/ops/TEST_NETWORK_WALL_2026-12-29.md`.
- **GitHub CI for the new commits:** pushed Dec 31 after the owner settled the account name; CI for `af1df71` is green (see Batch 6).

## Batch 6 (Dec 31): the Two-person daily menu organised (menu batch, tracked separately)

- **CI for exactly `51572e7`** (current batch + menu batch, pushed Dec 31; run `52913179075`): static / SQL / docs (job 163782668157 is for `af1df71`; for `51572e7` job 163815279638), local database suite (163815767306) and browser shards 1 to 6 (163815767467, 163815767565, 163815767536, 163815767396, 163815767439, 163815767449) **all passed**. Screenshots (informational, job 163815767357) is red by design, as before: login screen 2,724 pixels different, attention page 1730 vs 1711 px high (reference pictures made on another machine).
- **CI for exactly `af1df71`** (current batch, pushed): static / SQL / docs, database suite and browser shards 1 to 6 **passed**; Screenshots (informational) red by design.
- **New spec** `menu-organized-ops6.spec.js` (13 tests per size). Older menu specs now test the earlier version as layout `e`; `order-screen-fixes-ops5` follows. Relevant batch (menu, sidebar, visual, a11y, responsive, modules, preview, nav, search, schema, write-path): 408 passed, 143 skipped before the last two fixes (a wrong line count in my new test, and generated files to refresh); the three affected specs were re-run: 50 passed, 20 skipped.
- **Found and fixed on the way:** (1) a folded group did not open for a page that is the second button of an entry; (2) a folded group's heading did not add up the counts of pages inside such an entry; (3) the folded group headings were 15 px high (now 36 px). 
- **Final regression for the menu batch:** **4,504 passed, 945 skipped, 1 failed** (5,450 tests, both sizes, database available, network wall in place), commit `b19433c`, no refused network connection. The one failure, `pages-data` "a product with no stock record yet gets one", is a timing flake in the test that **also fails on the commit before this batch** (`97506fe`: 1 run in 12 alone, twice): a number typed just before the table redraws is lost. The test now waits for the table to settle (40 of 40 repeat runs pass, was about 1 in 12 failing); the whole `pages-data` spec was re-run after the change. The full 5,450 run was not repeated after that one test-only fix.

## Superseded earlier statements (kept so the history is honest)

| Earlier statement in this file or in chat | Status now |
|---|---|
| "Nothing pushed." | **Superseded.** Pushed to `claude/ops-first-batch` as a backup on Dec 29 (owner approved). Not merged. |
| "The full suite has NOT been run on this branch." | **Superseded.** Run locally several times and on GitHub CI (table below). |
| "No full-suite or database-suite run on GitHub for these changes" / "no CI" | **Superseded.** CI run 52505619860 on `1fd49109` is green except the informational screenshot job. |
| "Full local run: 4340 passed, 0 failed" | **Wrong when said** (a log filter hid the failure line). Correct: see the table below. |
| "Returns on iPhone fails on main too (not mine); probable font difference" | **Superseded (batch 2).** It was a real narrow-width squeeze of the box; fixed in the branch. `main` still has it. |
| Counts "35 working / 75 preview pages" | **Superseded.** 110 screens = 37 working (30 always + 7 gated) + 73 preview. See `START_HERE.md`. |

The older sections below are the record of how the work went; where they disagree with the section above, the section above wins.

## How the tests were run (and the two setup errors)

- The repository's own command `npx playwright test --config tests/playwright.config.js <spec>` could not start in this cloud container: the Playwright version pinned in the repo looks for a browser build that is not installed here ("Executable doesn't exist"). **Two commands failed this way: the first run of the new spec (8 of 8 reported failed) and the single-failure re-run that showed the reason. Both were setup errors, not test failures.**
- Every later run used a small wrapper config that is the repository's own config plus the pre-installed Chromium (`/opt/pw-browsers/chromium`): `HE_REPO=<worktree> npx playwright test --config <wrapper> <spec names>`. The wrapper lives in the session scratchpad and is not part of the repository.
- An early full run (5,303 tests) was started once and **stopped by me after 12 tests** because I was about to change code; a second background subset was stopped for the same reason (exit code 143). Neither is a failure. (**Superseded:** full runs were completed later; see the table below and the current status above.)

## Real failures found while developing, and what was done

| # | What failed | Cause | Fix |
|---|---|---|---|
| 1 | New popup test: sign-in card not visible | My assumption was wrong: the manual page opens already signed in (same browser storage) | Test now accepts either the sign-in card or the order form |
| 2 | **"New order" button text invisible** (found in a screenshot review, not by a test) | A general rule for links inside panels outranked the button colour | CSS selector made specific; contrast tests added (light and dark, ratio at least 4.5) |
| 3 | Two Home tests (fold state; next-step lines) | My assumptions about the mock data and which element held the text | Tests rewritten to seed the unreadable-switch case and to read the next-step element |
| 4 | `modules-ext15`: "module moves byte-identical" and "module map matches the code" | The project's change-control lists: one new function must be named, and the generated module map must be regenerated | Added `paintNewOrderStatus` to the named list; regenerated `APPLICATION_MODULE_MAP_EXT15.md`; both pass (12 of 12) |

## Results (final related subset, desktop and iPhone size)

- 539 tests selected from 36 spec groups (accessibility, layout, menus, navigation, manual order entry, accounting, reports, backups page, sessions, module map, docs, request baseline, empty database, and the four new specs).
- **374 passed, 163 skipped (desktop-only or iPhone-only by design), 2 failed.** The 2 failures are item 4 above; after the fix `modules-ext15` was re-run on its own: **12 passed**. The rest of the subset was not re-run after that one-line list change.
- New specs: `new-order-route-ops1` (12 per size incl. contrast and a status check), `status-evidence-labels-ops1` (4), `money-labels-ops1` (2), `home-daily-view-ops1` (4); the existing `menu-layouts-ext24` was extended to the new layout (38 passed, 6 skipped).
- Static gates on the branch (docs check, inline-styles, DOM sinks, secret scan, status manifest, SQL lint): passed Dec 29 (re-run at packaging; see the reply).
- Local database models (throwaway PostgreSQL 16): `people_levels_test.sh` 93 passed, 0 failed; `access_pause_existing_session_test.sh` 11 passed, 0 failed. `manual_then_import_gap_test.sh` 8 passed (documents the duplicate gap and the order-number mitigation); `owner_history_hidden_model_test.sh` 19 passed (the history rule and its leaks). These are **models of production, not production**.

## Later local work (Dec 29 night)

- Confidential figures scrub: the provisional retail figure, old plan prices and lab costs were removed from the current docs and tests; `no-selling-figures-ops1.spec.js` (fingerprints only) passes here and fails on `main`, as intended. The tests whose data changed were re-run: `order-journey-pg-ext29` and `revenue-note-ext30` (7 passed), and four local database scripts (runbook 34, stock-when-paid 44, order rehearsal 55, edge wrapper 33; all passed after fixing two derived totals).
- Shopify sale type on the manual page: `manual-order-shopify-ops1` plus the existing manual-page specs, 49 passed; the 19 other specs that load the manual page (CSP, reflow, a11y, staging, hard walls, no-live-send...) 190 passed on both screen sizes.
- Real failure found by the full-suite run and fixed: tiles inside the collapsed System details fold animated and the offline-bar chaos test timed out (fixed, guard test added).

## Full-suite runs and GitHub CI (Dec 29, night) - corrected record

I first reported a full local run as "4340 passed, 0 failed". **That was wrong**: I had read the log with a filter that hid the failure line. The correct results (local, mocked network, desktop and iPhone size):

| Run | Commit | Result |
|---|---|---|
| Local full run 1 | `469a8d1b` | 4,340 passed, 961 skipped, **21 failed** |
| Local full run 2 | `73200fd6` | 4,377 passed, 933 skipped, **20 failed** |
| Local full run 4 (final) | `1fd49109` code | **4,396 passed, 933 skipped, 1 failed** (Returns on iPhone, font difference) |
| GitHub CI (first push, browser shards) | `73200fd6` | static/SQL/docs job passed; database suite passed; shard 3 failed (2 tests); the run was then replaced by the next push |
| GitHub CI (second push) | `bb15111f` | static job and database suite passed; shards 1, 4, 5 failed (7 tests, below); shards 2, 3, 6 passed |

**Result on commit `1fd49109` (GitHub CI run 52505619860, the branch after all fixes): all six browser shards passed, the local database suite passed, and the static / SQL safety / docs / tools job passed.** The only red job is "Screenshots (informational)", which is `continue-on-error` by design and fails on **every** page there, including the unchanged login screen (its reference pictures were made on a different machine); it is not caused by these changes. This is the first full browser-suite run on GitHub since PR #217 (Dec 5), and it also shows `main` itself carried the launch-checklist test failure described below.

What failed on the way, and what was done:

1. **Generated files out of date after my edits** (write-path matrix, mutation inventory, write-path inventory document, module map): regenerated with the project's own commands.
2. **Business Health "work tiles open their page"** expected 3 link tiles; my Today's orders link made it 4: reverted that one link.
3. **Page-explanation length rule** (a paragraph over 260 characters, and the "More about this" structure): my Accounting and Business Continuity leads shortened; the extra explanation sits in the "More about this" block.
4. **Secret-pattern scan of test files** matched a word in my catalog test: reworded.
5. **Launch-runbooks test (L9 "MOSTLY DONE")**: **this failure exists on `main` itself** (`9505124d`). The Dec 6 records PRs were docs-only, so the browser suite skipped and nobody saw it. I allowed the "MOSTLY DONE" state in the test.
6. **Screenshot baselines** (`visual.spec`): attention, orders, accounting and dark Orders differ because of the intended UI changes; the other 12 screens matched, which is good evidence nothing else moved. Baselines for those four pages were updated here (desktop and iPhone).
7. **Left as is:** `visual-details-ext21` (Returns on iPhone) fails on `main` too in this environment (not mine). The expected-failure "wanted ..." tests stay expected failures.
8. **Animation timeout** (collapsed System details fold): fixed earlier, guard test added.

Why my own targeted runs missed these: they covered the specs I thought related. Only a full run finds generated-file and cross-page rules, which is why GitHub CI on the pushed branch was the useful check.

## What this does not show

No live check, no production policy check (Query D never run), no real Shopify order, and no CI on the 20 unpushed commits of the other branch (`claude/mid-jan-launch-pack`, kept untouched and unpushed). The CI run proves the code against mocked data only; GitHub's previous full browser-suite run on merged code was PR #217 (Dec 5).

## Screenshots (made-up data, light theme)

Before (`origin/main` worktree) and after (this branch), desktop 1100 px and iPhone 390 px: Home, Orders & Revenue, Business Continuity, Accounting, and the menu with the default layout and the new "Two-person daily" layout. Files are in the session scratchpad folder `shots2/` and in the delivered bundle; they are not committed to the repository.
