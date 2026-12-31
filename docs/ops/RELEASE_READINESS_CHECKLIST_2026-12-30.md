# Release readiness checklist (scope frozen Dec 30, 2026)

Status: **PROPOSED** · development only · nothing here is installed, merged or deployed, and nothing is approved by this page.
It is one list, in order: what is frozen, what is still wrong in the code, what the tests prove (and do not), what only the owner can do, how each step is undone, and how long each step takes. **Being deployed is not being ready to sell**: they are separated in section 7.

**Frozen at commit:** `aa88386` on branch `claude/ops-first-batch` (built on `main` `9505124d`; GitHub CI for that exact commit: all required jobs passed on `aa88386`; commits after it change documents and recovery tools only, and their own CI runs are listed in `docs/handoff/TEST_STATUS.md`).
Hours are **my estimates, not commitments**; "owner" means the owner's own hands-on time, "Claude" means development time in this kind of session, "elapsed" includes waiting on others.

## 1. Scope freeze

From now on this branch takes **only** fixes for defects found by items in this page. No new screen, menu, agent, portal, switch or report. The daily dashboard stays as it is: the two people see the same short menu, the **New order** link, Stock per order, and Returns, with two plain questions added (Returns).

Frozen content (all local; none installed or merged):

| Part | What | State |
|---|---|---|
| Pages | New order link; Two-person daily menu; dated hand-set status labels; Accounting wording; Home System details fold; manual page "Shopify (by hand)" (needs the displayed number); Returns older-order box fit; Returns questions (see section 2) | built, tested, **not merged** |
| Tests | Network wall for test browsers; confidential-figures guard; handoff catalog guard; a failing launch-runbook test fixed (it fails on `main` itself) | built, tested |
| Database drafts (proposed) | **84/85** a hand-typed Shopify copy follows Shopify's status (defensive review); **86/87** one received return per order line (atomic) | written, tested on a local model, **NOT INSTALLED** |
| Docs | handoff folder, partner access, daily guide (corrected), rehearsal, fix pages, privacy plan | current |

## 2. Remaining code defects and known limits (none is hidden)

| # | Item | Effect | Plan |
|---|---|---|---|
| C1 | The dashboard cannot change an order's status; revenue counts pending orders (its rule) | Revenue and order count can be higher than Shopify's until `drafts/84` is installed | labelled; the daily guide has one reminder per difference (the dashboard cannot create Tasks); install 84 (section 5) |
| C2 | Returns are whole-line only; partial refunds and partial returns unsupported | Partial refund stays at full amount; partial units go in a reminder | disclosed; owner decision D-ops-5 |
| C3 | Return questions use the browser's plain question box | Works on desktop and iPhone; cannot be styled | accepted |
| C4 | The review of a mismatching Shopify order is only in the order program's run report | Easy to miss | durable queue parked (needs the production shape of the attention table) |
| C5 | The test network wall covers windows opened through the shared setup; the static check flags hand-opened windows | Small | accepted |
| C6 | Screenshots (informational) job is red on GitHub | None; reference pictures were made on another machine | accepted (never blocks) |
| C7 | The earlier 20-commit branch `claude/mid-jan-launch-pack` was local and never pushed, and **no longer exists** (lost with the earlier cloud container, Dec 30). It contained confidential figures, so nothing leaked through it | Its mock engines and 59 docs are gone from this workspace; the handoff catalog rows describing it are carried over | owner decides whether anything from it must be recreated (the owner may hold copies); never push such files unscrubbed |
| C8 | `main` and old Git history still contain the confidential selling figures (public repo) | Exposure continues until the owner approves the scrub merge and decides the history question | `PRIVACY_REMEDIATION_PLAN_2026-12-29.md` (owner approval needed) |

No known failing test on the frozen commit other than what section 3 lists.

## 3. Tests and CI on the exact final commit

| Check | Where | Result |
|---|---|---|
| Static, SQL safety, docs, tools job | GitHub CI | passed on `aa88386` |
| Local database suite (throwaway PostgreSQL) | GitHub CI | passed on `aa88386` |
| Browser suite, 6 shards, desktop and iPhone size | GitHub CI | all six shards passed on `aa88386` |
| Screenshots (informational) | GitHub CI | red by design (C6) |
| Full local run (all specs, both sizes, database available) | this session | 4,450 passed, 940 skipped, 0 failed (5,390 tests), no refused network connection |
| Local database models (drafts 84/85: 85 checks; 86/87: 34; five existing Shopify files with 84's function: 212; rehearsal: 34) | this session | all pass (see the fix pages) |

If any later commit lands, this page's commit and these results must be redone; the checklist item **"CI green on the exact commit that will be merged"** is not satisfied by an earlier run.

## 4. Model versus real: what is proven and what is not

| Area | Proven here | NOT proven (needs real systems) |
|---|---|---|
| Shopify ids | The order program reads Shopify's internal id (`gid://...`) and displayed name (`#1042`) separately (its own query); matching uses the displayed number and refuses disagreement | Real ids and names from the real store (none seen); a store prefix or suffix on order numbers |
| Importing orders | Repeated, out-of-order and simultaneous saves in a PostgreSQL model; stock once | The real Shopify API, rate limits, the real secrets and deploy of the order program; the 15-minute schedule (`drafts/82`) |
| `drafts/84` | 85 model checks incl. review, notes and stock intact | That the **installed** `save_shopify_order` is exactly `drafts/78`'s text (md5 fingerprint, checked by the file itself); behaviour under production row rules and the real service key |
| `drafts/86` | 34 model checks incl. 10 two-person races | Production row rules for the person marking a return (whether every other return of a line is visible to them); the installed `receive_return` text |
| Pages | Mocked-network browser tests at 1100px and 390px | The live site after a merge (GitHub Pages takes 1 to 5 minutes), real sign-in, real data |
| Stock / refunds | Take, Give back, Returns, Discard, manual adjustments in the model | Real products, SKUs and counts; the opening count |
| Partner access and history | Model of the owner-history filter | The live look at policies (read-only Query D) |
| Customers | Nothing is sent from the dashboard; no email provider connected | Shopify's own customer emails (owner sets them up) |

## 5. Steps that only the owner can do, with rollback and time

Order matters. Each approval is the owner's own words; none is given by this page.

| # | Step | Owner does | Claude does | Needs first | Rollback | Owner h | Claude h | Elapsed |
|---|---|---|---|---|---|---|---|---|
| R1 | Read this package; decide the scrub and the parked questions | reads, answers | answers questions, prepares the pull request **only if asked** | — | none (nothing changes) | 1.5 to 2.5 | 0.5 | same day |
| R2 | Approve the privacy scrub merge (plan step A); decide the history question | approves | prepares the scrub review | R1 | the scrub is a normal revert | 0.5 | 1 | same day |
| R3 | Open and review the pull request; merge (this publishes the dashboard) | reviews, merges, hard-refreshes, checks | PR text, screenshots, rollback steps, fixes any review comment | R1, R2, CI green on the final commit | revert the merge (Pages republishes in 1 to 5 min) | 1.5 to 2 | 2 | 1 day |
| R4 | `drafts/86` (one receipt per return line): preflight, install, check | runs the preflight, installs, checks | reads the answers | R3 (recommended), the policy look | `drafts/87` | 0.5 | 0.5 | 1 hour |
| R5 | **Separate rehearsal** of `drafts/84` on a throwaway copy (a new throwaway Supabase project restored from a backup, or a local copy the owner can reach) with a Shopify development store or made-up replies | creates the throwaway project, runs files, reads answers | runbook, expected answers, reads results | R3 | delete the throwaway project | 3 to 4 | 3 | 1 to 2 days |
| R6 | `drafts/84`: preflight (md5), install, check; Shopify Order Sync stays OFF | runs it | reads | R5 passed, owner approval | `drafts/85` | 0.5 | 0.5 | 1 hour |
| R7 | People steps for the partner (drafts 62/64 and the account helper): emergency account check, the partner's own account, add-employee rules | runs files, creates accounts | guides, reads | R3, decision on levels | `drafts/63`, `65`, remove the account | 1.5 to 2 | 1.5 | 1 day |
| R8 | Shopify store, payments, shipping (Rollo), tax, policies, legal pages (`SHOPIFY_STORE_SETUP_GUIDE.md`) | does all of it (Claude never opens the store) | guide, checks the texts | lab facts (SKU, ingredients, filling date) | unpublish the store | 6 to 10 | 1 | payments review 1 to 3 days; the rest 2 to 4 days |
| R9 | Read-only Shopify app, secrets, order program deploy, switch OFF; Customer Notification Agent proven log-only or off | does each step | guides | R6, R8 | remove the app / secrets; switch off | 1 to 1.5 | 1 | 1 day |
| R10 | Schedule (`drafts/82`) and the **opening count** | runs the file; counts bottles | guides | R9 | `drafts/83`; adjustment history stays | 1.5 to 2 | 0.5 | half a day |
| R11 | Fake-card test order end to end, then one real small order, refunded | places both | reads the evidence | R10 | refund in Shopify; Give back or Returns | 2 to 3 | 1 | 1 to 2 days |
| R12 | Go / no-go with the readiness matrix | decides | fills the matrix | R1 to R11 | unpublish; Order Sync switch OFF | 1 | 1 | same day |

Owner totals (hands-on): about **20 to 30 hours**; Claude: about **13 to 14 hours**, in sessions. Calendar time is dominated by waiting (section 7).

## 6. Rollback summary

| If this goes wrong | Do this | Loses |
|---|---|---|
| A merged page change misbehaves | Revert the merge; hard refresh | Nothing in data (pages only) |
| `drafts/86` blocks something legitimate | `drafts/87` (use Discard and a written adjustment meanwhile) | Nothing stored |
| `drafts/84` links or follows wrongly | Shopify Order Sync OFF first; `drafts/85`; linked copies keep their Shopify id and status | Nothing stored; statuses stay as followed |
| Stock number wrong | Do not touch it by guess: stop, look at the shelf, record a written adjustment | — |
| Any doubt | The real stop steps are in `FIRST_MONTH_OPERATIONS_PACK_2026-12-29.md` section 7 (there is no single stop-everything button) | — |

## 7. Deployment time is not "ready to sell"

- **Deployment (technical work only):** merge, install the two drafts and the People steps, deploy the order program, switch on the schedule: about **9 to 13 owner hours over 2 to 4 sittings** (steps R3 to R7, R9 and R10), plus waiting for the browser suite and Pages (minutes).
- **Ready to sell** is gated by things no amount of development can shorten:

| Gate | Who | Expected |
|---|---|---|
| Lab facts: final ingredient list, SKU, **filling date of sellable bottles** | lab and partner | owner says after **Jan 3, 2027**; not a date |
| Shopify payments review | Shopify | 1 to 3 days after the owner starts it (not started) |
| Sales tax registration and the accountant's answers (revenue wording, partial refunds) | owner, accountant | unknown |
| Legal pages and policies; shipping labels | owner | days |
| The opening count of filled bottles | owner | after the lab delivers |
| Fake-card and one real refunded order | owner | 1 to 2 days after the store exists |

So: the **technical** installation can be finished in about **one to two weeks of calendar time** if the owner has the hours and approves each step; **selling** starts only after the external gates above, and cannot honestly be dated until the lab gives the filling date.

## 8. Decision points for the owner (parked, none blocking this checklist)

1. Approve R2 (scrub merge) and say what to do about old history.
2. Approve R3 when ready (Claude opens the pull request only on request).
3. Approve `drafts/86` (R4) and, separately, the rehearsal of `drafts/84` (R5).
4. The rules in `RETURNS_ONE_RECEIPT_PER_LINE_2026-12-30.md` section 5 and `FIRST_MONTH_MANUAL_COPY_FIX_2026-12-29.md` section 5.
5. Does the store use an order-number prefix or suffix? One store only?
