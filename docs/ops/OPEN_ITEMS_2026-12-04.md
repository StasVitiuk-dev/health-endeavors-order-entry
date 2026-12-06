# What got done, and what is left (the night of Dec 3–4, 2026)

Status: **CURRENT** (a point-in-time summary; the daily history stays in `docs/PROJECT_RECORD.md`) · written Dec 4, 2026, after the owner's request
to fix the audit findings overnight ("how much is done in general, and how much is left"). Everything here is checked against the repository
or against a result I ran; where something needs a person or a provider, it says so.

## 1. Your six requests, one by one

| # | You asked | Where it stands | Done by | What is left, and who |
|---|---|---|---|---|
| 1 | The order path has never run end to end | **Cannot be closed tonight.** It needs the Shopify store, the read-only Shopify app, the order program and the schedule, which exist only after L8, L10 and L11. What I could do: the whole database side, including the stand-in rehearsal of the Shopify → database path (repeats, refunds, cancellations, Emergency stop, no messaging), was **re-run in full on current `main`: 82 steps passed, 0 failed (10 minutes, QUICK mode)** | local run, Dec 4 | **Owner:** L8 payments, L10, L11, then the test order (L12) with `TEST_ORDER_CHECKLIST.md`. Claude then reads the answers |
| 2 | Restore and rollback drills not done | **Prepared; needs your hands.** One order of the day, with stop conditions and what to send back | `OWNER_PREFLIGHT_L9_DRILLS.md` (#204) | **Owner:** about 75 minutes, any day before Dec 7 |
| 2b | Half-done checks (task buttons v2, the Nov 24 tools) | **Prepared; needs your hands.** The five open task-button checks with a read-only history query (tested on a throwaway copy), and a one-look check for each of the ten Nov 24 tools | `OWNER_LIVE_CHECKS_SHEET.md` (#204) | **Owner:** about 30 minutes |
| 3 | Four stale status pages | **Fixed.** Matrix, ledger, production change log (the Dec 2 entry was missing), status manifest, launch checklist, progress header; no percentage moved | #201 | nothing |
| 4 | Nothing watches production; phone load time; faster tests | *Monitoring:* guide written (free uptime monitor, status-page e-mails, what to do in the first two minutes). *Load time:* measured in a lab: sign-in form visible at about 1.6 s with the processor 4x slower; the cost is the download (885 KB over 167 files, about 4.5 s on a slow link, estimated) and a size budget test now guards it. *Tests:* browser tests run in six groups instead of four (measured: slowest group 21 min instead of 23; the groups were uneven, so the recorded test times were refreshed from the real logs to even them out, expected about 17 min) | #205, #203, #202, #208 (all merged) | **Owner:** about 25 minutes to create the monitor; 5-minute stopwatch test on the iPhone. **Claude:** nothing blocked |
| 5 | Archive the superseded documents | **Index instead of a move.** 47 pages mark themselves replaced and have 343 references from other pages, tests and tools, so moving them risked broken links for the same benefit. `docs/ops/INDEX.md` lists the 40 pages to read first and a generated, test-guarded list of the replaced ones | #207 (merged); the new pages are added to the index in the same pull request as this page | nothing |
| 6 | Settle the revenue labelling | **Recommendation written.** Turn on the built, off-by-default label before the first real order (no figure changes); send the accountant questions (L6); the four-figure rule is built only after the answers and your approval (money logic is ask-first) | #206 (open) | **Owner:** yes to the label; the accountant's answers; later, approval to build the rule |

## 2. How much is done in general (counted, not guessed)

* **Launch checklist (L1–L15):** 5 done (L1–L5), 3 ready for you (L6 accountant and tax registration, L8 Shopify payments, L9 drills), 7 blocked behind those or behind other people (L7 product facts, L10–L15).
* **Second night (Dec 4 to 5, #213–#217, five small fixes):** all merged by you; no pull request open. Whole-cent money on the manual order form, a customer name of only spaces refused, per-page tab titles with named tables, error and saved messages announced to screen readers, and no sideways scroll on narrow phones. Details in `PROJECT_RECORD.md` (Dec 5 row). Nothing here changes the list of what is left for you: L8 Shopify payments, then L6 (accountant, Illinois sales tax), then L7 (product facts).
* **This night's list (#200–#211, 12 pull requests):** all merged by you, and **no pull request was open at the end of the night**. Every one passed its checks; the only red check is "Screenshots (informational)", which is always red here. The last four: #208 (refreshed test times, so the six browser groups finish together), #209 (this page), #210 (a guard test: every database step must add its switches OFF explicitly, because production defaults a new switch to ON), #211 (a have-ready checklist for Shopify payments).
* **Percentages:** unchanged on purpose. Under the frozen counting rules nothing is switched on or exercised end to end yet, so tonight's work counts as preparation and records.

## 3. Still yours (nothing here can be done by Claude)

| Item | Time | Sheet |
|---|---|---|
| **L6** accountant e-mail and Illinois sales tax registration (due Dec 3) | 30–60 min | `ACCOUNTANT_QUESTIONS_2026-11-30.md`, `ILLINOIS_SALES_TAX_REGISTRATION_GUIDE.md` |
| **L8** Shopify payments (start by Dec 4; Shopify's review takes 1–3 days) | 10 min plus waiting | `SHOPIFY_STORE_SETUP_GUIDE.md` section D |
| **L7** product facts: SKU, final ingredient list, **the date sellable bottles are filled** | outside people | partner and lab |
| L9 drills | 75 min | `OWNER_PREFLIGHT_L9_DRILLS.md` |
| Live checks (task buttons, Nov 24 tools) | 30 min | `OWNER_LIVE_CHECKS_SHEET.md` |
| Monitoring setup | 25 min | `MONITORING_SETUP_GUIDE.md` |
| Phone stopwatch test | 5 min | `PERFORMANCE_MEASUREMENT_2026-12-04.md` section 5 |
| Revenue label yes/no, accountant answers | minutes | `REVENUE_REPORTING_PROPOSAL_2026-11-29.md` section 6 |
| Decisions D01, D04/D05, G01–G03 (none needed for Dec 13) | minutes each | `OWNER_DECISION_BRIEF_2026-12-04.md` |
| Five storage questions (G12) | 10 min | `MCC_STORAGE_DESIGN.md` section 7 |
| Hand accessibility check of the preview pages (G18) | 10 min | `MCC_OWNER_GUIDE.md` |

## 4. Still Claude's (small, none urgent)

1. (Done in this pull request) the docs index lists tonight's new pages.
2. Keep the recorded test durations (`tests/ci-durations.json`) fresh: done from real GitHub logs in #208; repeat the same one-file change now and then as tests are added.
3. Decide, with you, whether to stop the duplicate CI runs (every push to a `claude/**` branch with an open PR runs the whole suite twice, once for the branch and once merged with `main`). It would halve the load but removes a safety signal.
4. Build the four-figure revenue rule behind an off switch, **only** after the accountant's answers and your approval.
5. Split the 1 MB main program page by page, **only** if the phone stopwatch test says it is slow.
6. The nightly-backup "heartbeat" needs a step in the private backups repository (off-limits to Claude): yours or whoever maintains it.

## 5. My advice for the next days

Launch freeze: **L6, L8, L7**, then the test order. The preview areas, the storage design and the decision list wait until retail is live.
