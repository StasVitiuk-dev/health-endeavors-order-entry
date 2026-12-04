# Whole-project audit: what is built, what is unfinished, what was forgotten (Dec 4, 2026)

Status: **CURRENT** (a point-in-time review) · read-only: nothing was changed to produce it · written by Claude at the
owner's request ("check every smallest detail, rate everything, give your opinion and ideas").
Scope: this repository (the internal dashboard, its tests, its database drafts, its documents). The public website is a
separate project and is **REPORTED** only (never verified from here). Ratings are my judgement, 1 to 10, with the
evidence beside them; they are not measurements. Where I could not check something I say so.

## 1. The short version

* **The software is far ahead of the business.** The engineering side is strong: careful, tested, reversible. The part
  that decides whether Health Endeavors can sell on Dec 13 is mostly **outside the code** and mostly waiting on a few
  real-world actions: tax registration, product facts and the filled bottles, Shopify payments and the store, then one
  real test order.
* **Biggest risk to Dec 13:** the launch chain is serial (L6 → L8 → L10 → L11 → L12 → L13 → L14), each step needs the
  one before, and several steps depend on other people (partner, lab, Shopify's 1–3 day payment review). A late L8
  (due today) pushes everything after it.
* **The most useful thing to do next is not more features.** It is to finish that chain, and to bring four status
  documents up to date so the project tells the truth about itself (section 4).

## 2. Ratings

| Area | Rating | Why (evidence) | What would make it a 10 |
|---|---|---|---|
| Engineering quality of what exists | **8.5** | 374 test files; my last full local desktop run was 3,533 passed, 0 unexplained failures after two fixes; 70 database drafts each with a rollback and a throwaway-database test; no TODO or FIXME left in `assets/`; static, secret, regex and unsafe-text gates on every change | Faster tests (see below); the 1 MB main program split up |
| Testing and safety gates | **9** | Tests mock the network and never touch production; CI runs on every pull request; a hidden red on `main` (the real-address safety test) was found and fixed this week | Shorter CI time (30–45 minutes per push this week); remove the always-red "Screenshots" noise |
| Security | **8** | Row-level security, FIX 3 installed (visitors cannot run owner-rights functions), safe-text gate, pinned and hashed libraries, code-owner approval required, Actions locked down, no secrets in the repository | See open items in section 3 (anon table rights, `feature_flags` default, owner as single approver) |
| Process and governance | **9** | One change at a time, owner approves and merges, rollback written for every change, "REPORTED" kept apart from "verified here" | A second trusted person (section 5) |
| Documentation: amount | **8** | 523 tracked documents; handbook, runbooks, owner packets, a record of every day | — |
| Documentation: truth and findability | **5** | 301 files in `docs/ops`, many versioned "EXT" pages marked superseded; **four authoritative pages are stale or disagree** (section 4) | An archive folder, an index, and one update of the four pages |
| Maintainability of the main program | **5** | `assets/owner-login-app.js` is 1,028,512 bytes in 13,913 lines (253 KB gzipped), plus 162 script tags on the page; newer areas (marketing, invoices, inventory) are properly modular | Keep splitting by page; set and test a load-time budget |
| Performance | **? (not measured)** | `PERFORMANCE_AND_RESOURCES.md` records no load time on a real phone; I found none anywhere | One real measurement on the owner's iPhone, then a budget |
| Operations readiness (alerts, monitoring) | **4** | Runbooks and an incident guide exist; I found no uptime or error alerting described in the documents (the nightly integrity check, drafts 23, 25, 29, is built but not installed) | Free uptime alert on the dashboard address and the database; install the nightly check |
| Production readiness for Dec 13 | **4** | Ledger: ≈ 42% overall, ≈ 59% dashboard-only (frozen scoring, Nov 27, now partly out of date); no store, payments or tax registration yet; the Shopify → dashboard order path has **never run end to end** (matrix B13) | The launch chain done and one real order proven |
| The three preview areas (marketing, customer accounts, wholesale) | **8 as foundations, 0 for launch** | Governed, tested, polished, all switches OFF; real value only after decisions D01, D04/D05, G01–G03 and storage (G12) | They are not needed for Dec 13: park them until retail is live |
| Public website | **? (REPORTED 31%)** | Separate project; not verifiable here | — |

## 3. Unfinished or easy to forget (each with where I found it)

**Launch chain and money (highest priority)**
1. **L6 accountant email and Illinois tax registration**: due Thu Dec 3, state READY, not done (`LAUNCH_CRITICAL_CHECKLIST.md`).
2. **L8 Shopify payments** due Fri Dec 4: not started. Shopify's review takes 1–3 days.
3. **L7 product facts**: SKU, final ingredient list, **and the date sellable bottles are filled** (matrix C4: "no date"). Without bottles there is nothing to sell, whatever the software does.
4. **B13: the real chain has never run**: Shopify + the hosted order program + the schedule, together. Only stand-ins and a local copy have been exercised.
5. **B7/L9 restore drill and rollback practice** not done. A nightly backup is green, and the matrix lists a restore as untested ("restore never tested: ?"); a monthly restore test is also green but, per the Dec 2 notes, what it proves has not been looked at.
6. **B4 revenue figures**: the matrix says today's rule *overstates* revenue for refunds and unpaid orders; a labelled option exists but its switch is off. This is a money-accuracy question for the owner and the accountant before real orders arrive.
7. **Rollo printing**: the test page printed; the 1-inch ruler check and a real order-slip PDF are still to check.

**Features merged but never live-checked, or checks left half-done**
8. **Task buttons v2 post-deploy checks**: 4 of 9 done, last touched Sept 29 (tracker row 5). Refresh persistence, the audit row, Cancel, iPhone and a second account are still open, more than two months later.
9. **Growth and owner tools (PR #61–#85, merged Nov 24)**: the tracker still says "live check still to come". I did not find a later record of it, but I did not read every document, so treat this as "to confirm".
10. **Spec items**: 15 of the original 69 are partly done and 8 open (tracker row 1); 51 of 90 Blueprint items (as of Sept 26). I have not re-counted them.

**Technical items**
11. In production, `anon` holds table rights on three inventory tables (guarded by row security that needs a signed-in owner or administrator); the Dec 2 read-only look resolved it as guarded, but it is worth a second look when the roles work is finished.
12. In production a new `feature_flags` row defaults to **enabled = true** (the test copy defaults to false), so every draft that adds a switch must set it to false explicitly. This is an easy mistake for a future change; it deserves a guard test or a database default change (owner approval).
13. Frame protection and similar protections are done in page code because GitHub Pages cannot set response headers. Fine for now; revisit if the dashboard moves to a host that can.

## 4. Where the documents disagree with each other (and with the evidence)

The owner's rule: when records conflict, the verified current state wins and the conflict is written down. Verified
state: on **Dec 2** the owner installed drafts 10, 21, 17 (L2), 76, 19, 27 (L4) and 78, 80 (L5), each checked and
answered as expected (`LAUNCH_CRITICAL_CHECKLIST.md` section 7). Compare:

| Page | Last edited | What it still says |
|---|---|---|
| `LAUNCH_READINESS_MATRIX.md` (called "the one authoritative page") | Dec 1 | Section A rows for stock functions, stock per order, orders saved once, stock when paid and request keys: "production installed: **N**" |
| `READINESS_LEDGER.md` | Nov 28 | R1–R5 "database step installed in production: **no**" |
| `PRODUCTION_CHANGE_LOG.md` | Nov 29 | Does **not** mention the eight Dec 2 installs (no entry for drafts 10, 21, 17, 76, 19, 27, 78, 80) |
| `health-endeavors-progress.md` (header) | header says "Last updated: November 26" while its change log runs to Dec 3 | Percentages frozen by design, but the header misleads |

None of this changes a percentage under the frozen counting rules (switches stay off, nothing exercised end to end),
but each page should show "installed, verified, switched off" with the Dec 2 evidence. **A single docs-only update PR
can fix all four.** I recommend it (I can write it from the dated evidence already in the repository).

## 5. My opinion

**What is excellent.** The way changes are made: small, reviewed, tested on a copy, reversible, owner-approved, with
evidence kept. That discipline is rare and is the reason a non-programmer can safely own this system. The database work
(drafts with rollbacks, throwaway tests, "never run anything unreviewed on production") is better than many funded teams'.

**What worries me.**
1. *Parallel tracks vs a serial finish line.* A lot of effort went into broad foundations (agents, marketing, accounts,
   wholesale, storage designs) while the short list of real-world steps that decide Dec 13 waits on a few people. I built
   some of those foundations at your request, and they are good, but **more code now has a lower return than finishing
   L6–L13.** I would freeze new feature work until the first real order is proven.
2. *Single points of failure.* All approvals and all business knowledge run through one person, plus Claude sessions.
   If you are away for a week during launch, nothing can ship or be fixed safely.
3. *No eyes on production.* If the dashboard or the database stops working at 3 AM you would learn it from a customer.
4. *Documents pulling in different directions* (section 4): the risk is not wrong code, it is a future decision made from
   a stale page.
5. *A 1 MB single program* loaded by every page view, with no measured phone load time. It probably works fine; but
   "probably" is not measured.

**What I would not worry about.** Test volume, security basics, rollback discipline, the preview areas (they are
parked and safe).

## 6. Ideas, in the order I would do them

1. **Launch freeze:** no new features until L6, L8, L7 and one test order are done. Everything below that is not on the
   chain waits. (Free; the biggest lever.)
2. **L6 and L8 this week**, one click at a time with me guiding; I can prepare each as a short checklist with the exact
   screens (guides already exist).
3. **One docs-only PR to bring the four pages in section 4 up to date** (I can do this next without any approval to run
   anything; it only records evidence that already exists).
4. **Free uptime alert** for the dashboard address and the database, so you hear first. (A small owner setup, 15 minutes.)
5. **Name a second trusted person** with read access and a one-page "if the owner is unavailable" sheet (where the
   backups are, who to call, how to stop orders safely: `OWNER_PREFLIGHT_MORNING_PACKET.md` already has the safest stop).
6. **Measure real phone load time once** on the iPhone; if it is slow, split the main program page by page.
7. **Make tests faster:** each push runs 30–45 minutes of browser tests (what I saw this week; they restart on every push). Running only the tests for changed areas on
   pull requests, with the full run nightly and before release, would cut waiting without lowering safety.
8. **Archive the superseded "EXT" documents** into one folder with an index, so the 301 files in `docs/ops` read as a
   short list again (nothing deleted, history kept).
9. **Close the old half-done checks** (task buttons, #61–#85 live check) in one 20-minute owner sitting, or formally
   drop them.
10. **Decide revenue labelling (B4) with the accountant before launch**, and install the nightly integrity check soon after.
11. **After launch:** return to wholesale, marketing and customer accounts, starting with the owner decisions in
    `OWNER_DECISION_BRIEF_2026-12-04.md`.

## 7. What I could not check

* The public website (REPORTED only), Shopify's current plan features and help pages (not reachable from my session),
  anything in the live database beyond the owner's pasted results, and real-device speed.
* I did not re-run the full test suite for this audit; the figures above come from the repository, the last full local
  run and GitHub's results on the merged changes (all green except the informational Screenshots check).
