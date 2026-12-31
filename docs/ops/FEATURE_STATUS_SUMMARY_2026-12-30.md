# Feature status in four groups, and only the open questions (Dec 30, 2026)

Status: **CURRENT** summary of the handoff catalog (`docs/handoff/function_matrix.csv`, 601 rows; start at `docs/handoff/START_HERE.md`). Nothing is live because of this page. Lab and partner information is **expected after Jan 3, 2027**; that is not a promised launch date.

## 1. Implemented and tested (code exists and has tests; most of it is behind switches that are OFF)

| What | Count | Honest meaning |
|---|---|---|
| Working screens on `main` | 37 (30 always present, 7 behind a gate: backups, content helper, customer emails, launch, people, reviews, store campaigns) | Tested against made-up data with a mocked network; live behaviour depends on what the owner installed and switched on |
| Preview switches | 39 (all default OFF) | Built and tested; they change nothing until switched on |
| Operational agents | 10 listed; #4 and #5 do real work, #6 is a dry run | As reported by the owner Dec 29; not re-verified |
| Database tables and functions the code uses | 54 tables, 20 functions | Modelled locally |
| **Built this week on the branch, tested, NOT merged** | New order link; Two-person daily menu; dated hand-set status labels; Accounting wording; Home System details fold; manual page "Shopify (by hand)"; Returns older-order box fit; Returns questions | Local tests and GitHub CI on the branch; reaches the live site only after the owner merges |
| Test harness | Network wall for test browsers; confidential-figures guard; catalog guard | Active in CI on the branch |

## 2. Draft or uninstalled (written and tested on a local database; waiting for the owner)

- **Already installed in production by the owner (reported):** drafts 10, 17, 19, 21, 27, 50, 68, 70, 72, 74, 76, 78, 80, all with their switches off (Dec 2, Nov 26 and Nov 27 change logs).
- **Not installed (24 change drafts):** 13, 23, 25, 29, 32, 34, 36, 38, 40, 42, 44, 46, 48, 52, 54, 56, 58, 60, 62, 64, 66, 82, and the two written this week: **84** (a hand-typed Shopify copy follows Shopify; defensive review) and **86** (one received return per order line; atomic). Each has a rollback file. None is needed to start the first week, except as noted in section 4.
- The People page, the partner/add-employee steps and the account helper are built and tested but need drafts 62/64 and a separate helper: not installed.

## 3. Missing or lost (be clear about which)

| Item | State |
|---|---|
| The local branch `claude/mid-jan-launch-pack` (20 commits: 5 marketing mock engines, the Launch Readiness mock page, retailer governance engines, about 59 docs, 15 tests) | **LOST Dec 30**: it was never pushed and the cloud container that held it was replaced. The catalog keeps 7 descriptive rows; the files are gone from this workspace |
| A button that creates a Task | **Missing** (only reminders can be added) |
| A control that changes an order's status; a Take button on each order row; a "taken" column | **Missing** (proposals in `FIRST_WEEK_REVIEW_FINDINGS_2026-12-30.md`) |
| Partial returns; partial-refund amounts; automatic restock on cancellation (deliberately none) | **Not supported** |
| Batch/lot expiry watch; lot deduction; two-step sign-in (MFA) | **Approved or wanted, not built** |
| The Nov 24 to 25 local handoff items the owner reported (not transferred) | **Not accessible** from here |
| The private backups repository | Off limits by rule |

## 4. Deferred on purpose

Lot numbers (owner: not for now); wholesale payment status (owner: undecided); the preview portals and marketing/sales-growth screens (73 preview screens, mock data only; no new portals); Shopify automatic import (stays OFF until a separate approved rehearsal); a second Shopify store; voice stage 2 (paid, free-form); the public website (separate project).

## 5. Open questions and launch blockers

There is now **one** list, kept current in `OWNER_OUTSTANDING_AND_CONTINUATION_2026-12-31.md` (owner decisions, lab and partner facts, launch blockers, with my recommendation and what can wait).
