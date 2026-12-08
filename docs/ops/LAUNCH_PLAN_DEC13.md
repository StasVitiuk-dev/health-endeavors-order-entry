# Launch plan: Sun Nov 29 → Sun Dec 13, 2026 (14 calendar days, America/Chicago)

Status: **CURRENT plan · a target, not a promise** (owner's maximum: Dec 13). Written Sun Nov 29, evening. It
replaces the dates of `LAUNCH_PLAN_2_WEEKS.md` (Nov 27 → about Dec 10); that page keeps the exact database steps,
fingerprints and sittings. Readiness per item: `LAUNCH_READINESS_MATRIX.md`. **New optional features are frozen.**

**"Staging ready"** (everything tested on the production-shape copy, merged, reviewed) and **"production approved and
verified"** (installed, switched on and checked by the owner) are different milestones. **Neither authorizes any
production work**: every install, switch, deploy and merge waits for the owner's own approval of that specific step.
Dashboard tests do not prove the business, website, legal or product launch.

## 0. Status — Sun Nov 29, about 9:30 PM Central (no percentages; nothing installed, merged or sent)

**Completed and evidenced (non-production):**
- Stock when paid (the owner's confirmed rule): once per line; repeated, simultaneous, shipped and late updates never
  take again; shortages and unknown SKUs take nothing and are named; overselling boundary documented and simulated
  (`paid_order_stock_test.mjs` 44/44; two deliberate breakages fail it).
- Path B importer: repeats, refunds, cancellations, Emergency stop/resume, stale and out-of-order updates (bug found
  and fixed), interrupted runs, failed calls, unknown SKU, overlap, role refusals, undo keeping records (rehearsal
  55/55, program 59/59, wrapper 21/21, installs 36/36; database suite 79/79 on a clean copy of `c7fa933`).
- The page journeys on the local database: paid order → stock taken by itself → Orders shows it → packing slip →
  cancelled → Give back once; and refunds (full and partial) → stock unchanged → Home revenue by today's rule
  (`order-journey-pg-ext29.spec.js`). This was Tue Dec 1's milestone; done early.
- Screenshot cause measured (font fallback + browser version); all 20 pictures reviewed: lettering only.
- Read-only account check (session, author, collaborators).

**Update, Mon Nov 30, early morning (owner asleep; nothing installed, merged or sent):** #168 and #169 are
re-opened by `healthendeavors-claude` as **#170** and **#171** (same work), so the owner can approve them. Path B
step 3 drafted (`drafts/82`/83, the schedule; 41/41 with stand-ins). Step 2 ready: Shopify no longer lets a store
create "Develop apps" apps, so the program now uses a Dev Dashboard app's 24-hour key and refuses any app that can
change the store (wrapper 33/33); click-by-click guide in item 24. On branch `claude/path-b-steps-2-3`, its pull
request opened after #170 is merged.

**Update, Mon Nov 30, overnight (owner asleep until 2 PM; nothing installed, merged or sent):** #170–#173 merged by the
owner (no bypass). Two problems found in the guides **before** they were used: Query C (the first sitting) would have
stopped with an error if any of four never-confirmed tables was missing (version 4 in **#176**), and the sitting guides
omitted drafts/80 and drafts/82 (added in #176, with a tested read-only check). A new database test runs every owner
after-check exactly as printed (20/20). **#175** brings the test order (Dec 9–10), the restore drill (Dec 6), the
launch-day go/no-go and the Shopify guide up to date, and adds a send-ready accountant email. Owner's next step: merge
#174, #176, #175, then Query C.

**Update, Mon Nov 30, evening (nothing installed or sent):** the owner merged #174, #176, #175 (about 4:15–4:20 PM),
then #177 and #178 (about 5:23 PM), all approved normally. Query C version 4 is on `main` (checksum checked). Done ahead
of Wed Dec 2: the stock-sitting guide re-checked against its files, with the missing check after draft 17 added (#178,
tested 24/24); the Dec 3 guide (draft 76) re-read against its file; Query C run as the owner will run it, on the
production-shape copy (all 11 sections as the guide describes them). The Rollo printer arrived (its test page is still to
do; the app's Shopify link is not needed, `PRINTING_GUIDE.md`). Owner's next step: Query C and the `feature_flags` look
(planned Tue Dec 1; can be done any time).

~~**Still being tested:** GitHub's checks on #168's newest commit~~ (resolved: #168 was closed and replaced by #170, merged
Nov 30).

**Blocked, with the exact owner action:**
1. ~~Merging: the GitHub account for Claude~~ **resolved Mon Nov 30, 12:10 AM**: Claude works as `healthendeavors-claude`
   (write, this repository only); `stasvitiuk-reos` is Real Estate only. Owner action left: approve and merge each
   pull request normally (`docs/security/GITHUB_CREDENTIAL_ADMIN_FINDING_2026-10-07.md` §10).
2. Screenshot references: upload the 20 `.png` files to `claude/screenshot-refs-ci`. Or (Nov 30, evening): a session on the
   approved environment `health-endeavors-order-entry` fetches GitHub's own files (`SCREENSHOT_CHECK_2026-11-29.md`).
3. Product: SKU (partner), final ingredient list and **filling date** of sellable bottles (lab).
4. Money: the five accountant questions (revenue proposal); sales tax registration.
5. Messages: evidence about the outside Customer Notification Agent (**UNVERIFIED** until then).
6. Shopify store setup, its stock settings and payments (later, each with its own approval).

**Deadline risk:** the filling date of sellable bottles is unknown; Shopify payments approval takes 1–3 days; every
merge waits on blocker 1.

## Date labels, audited

- Every date here is **Central time**. Labels written today as "Nov 30" were the UTC date; corrected to **Nov 29**.
- The "Dec 2 bundle" is **#167** (branch `claude/daily-2026-12-02`), built Nov 28–29, **merged Sun Nov 29 evening**.
  The "Dec 3 bundle" is **#168** (branch `claude/daily-2026-12-03`), opened **Sun Nov 29**, not merged. The branch
  names are labels for the planned review day, not the dates the work happened.
- In `LAUNCH_PLAN_2_WEEKS.md`, Day 3 is **Sun Nov 29** and Day 4 **Mon Nov 30** (one cell said "Day 3 (Mon Nov 30)";
  corrected).

## 1. Must-have scope ("launched" = all of these)

1. A customer can buy the lotion in the Shopify store (products, payments, shipping, taxes, policies, legal pages).
2. Every Shopify order arrives on the dashboard **once** (path B, drafts 78 + program + schedule), stale or repeated
   updates never overwrite newer ones.
3. Stock goes down **when the order is paid**, once per line (drafts 76 + 80), never below zero; stock steps R1–R5
   (drafts 10, 21, 17) installed so receiving and adjusting are safe.
4. A packing slip prints (done: printing confirmed); the daily recap prints.
5. Money: revenue figures are either corrected per the accountant's answer, **or** shown with a clear "refunds and
   unpaid orders not yet separated" label (owner's go/no-go choice). Sales tax registration done.
6. Customer messages: only Shopify's own, and the outside Customer Notification Agent proven log-only or off.
7. Safety: rollback practised; one backup restore tested; Emergency stop works (tested in staging; checked once live).
8. Test orders: one fake-card order end to end; one real small order, refunded.

**Deferred until after launch:** invoices (wholesale), Shopify payout matching (draft 42), stock-count approval /
staff POs / partial receiving (34, 44, 40), the nightly integrity check (23, 25, 29; recommended soon after), the
custom website design, email campaigns, extra agents, the import-health view if it does not fit in Dec 1–2, the
non-production Shopify chain (level 3), every optional feature.

## 2. Critical path (what decides the date)

**GitHub reconnect (B1, done) → merge #170 (was #168) → Query C + `feature_flags` look → stock steps → 76 → 78 → 80 → program +
read-only Shopify app → schedule → test order → real small order → go/no-go**, in parallel with
**SKU + final ingredient list → stickers → filled bottles counted → products in Shopify** and **Shopify payments
approved**. The latest of those three chains sets the launch day.

## 3. Day by day

> **Dec 1:** the actions, owners, dates, dependencies, rollback and ready/blocked state now live in
> `LAUNCH_CRITICAL_CHECKLIST.md` (lines L1–L15). The table below is kept as the Nov 29 plan; where they differ, the
> checklist is current.

| Day | Claude (autonomous, non-production) | Owner (each approval separate) | Milestone / acceptance evidence |
|---|---|---|---|
| **Sun Nov 29** | gap fixes (out-of-order guard, stock when paid), records, this plan | — | #168 CI green on its last commit |
| **Mon Nov 30** | #168 evidence on a clean checkout; browser journey on the staging database starts | ~~GitHub account for Claude~~ **done 12:10 AM** (`healthendeavors-claude`, write on this repository only; `stasvitiuk-reos` back to Real Estate only); review and merge #168, then #169; ask partner for the SKU, lab for the final list and the date of filled bottles; download the screenshot set (1 min) | approval of #168 possible without bypass |
| **Tue Dec 1** | browser journey finished (order → Orders → stock when paid → slip → refund/cancel → stock/money); screenshot pictures reviewed one by one | review + merge #168; Query C + `feature_flags` look (read-only, 10 min) | **staging ready** for path B + stock |
| **Wed Dec 2** | guides for the stock sittings re-checked against today's files; import-health view only if small | stock sitting 1: R1–R5 + switches (drafts 10, 21, 17) | read-only checks match |
| **Thu Dec 3** | Shopify store texts updated with the final product facts | stock sitting 2: drafts 76, then 19/27; tax answers; accountant questions sent | read-only checks match |
| **Fri Dec 4** | program deploy steps written for the owner's exact screens (**done early, Mon Nov 30**: item 24 "Step 2", for Shopify's Dev Dashboard app) | path B step 1: drafts 78 + 80; Shopify: products, payments (approval can take 1–3 days) | item 24 check `true…` |
| **Sat Dec 5** | — (buffer) | Shopify: shipping, taxes, policies, legal pages; **SKU and final list must be in by today** | store settings complete |
| **Sun Dec 6** | rollback guide re-checked | rollback practice (15 min); one backup **restore** drill (Claude guides) | rollback and restore evidence |
| **Mon Dec 7** | — | path B step 2: read-only app in Shopify's **Dev Dashboard** + four secrets + deploy (switch **off**); Customer Notification Agent evidence | function deployed, switch off |
| **Tue Dec 8** | — | path B step 3: the schedule (drafts/82, **drafted Mon Nov 30**); stickers on filled bottles; count them into stock | the job is listed and active; while the switch is off it calls nothing (item 24, "Step 3") |
| **Wed Dec 9** | watch | path B step 4: switch on; **fake-card test order** with the owner's own email (`TEST_ORDER_CHECKLIST.md`) | order once, stock −1 once, slip prints |
| **Thu Dec 10** | fix anything the test order shows | one **real small order**, refunded in Shopify | money and stock as expected; Shopify messages only |
| **Fri Dec 11** | launch-day checklist; readiness matrix filled with production evidence | **go / no-go** (below) | every must-have has evidence |
| **Sat Dec 12** | watch orders, stock, money | **launch** (publish the store) — or Sun Dec 13 | — |
| **Sun Dec 13** | watch | latest launch day of the target | — |

## 4. Go / no-go (Fri Dec 11): GO only if every line is yes

1. #170 (was #168) merged normally (no bypass); every install step 1–4 approved, run and checked read-only.
2. Fake-card order: arrived once; stock down once; slip printed; Emergency switch tested once live (pass: Shopify Order
   Sync off and the next run skipped, also when `system_mode` is missing; `TEST_ORDER_CHECKLIST.md`, check 8).
3. Real small order: arrived once; the refund shows correctly; no message except Shopify's own.
4. Customer Notification Agent proven log-only, or switched off.
5. Rollback practised and one restore tested.
6. Filled bottles counted into stock; SKU in Shopify equals the dashboard's.
7. Revenue: corrected, or the owner accepts the labelled limitation in writing.
8. Legal pages, shipping policy and product page say the same (free shipping, no medical claims).

## 5. What Claude can finish now, without waiting

#168 evidence on a clean checkout, the browser journey on the staging database, the screenshot review (once the file
arrives), guides for every sitting re-checked against the exact files, the revenue change prepared behind a switch
(off) **if** the accountant answers, records.

## 6. What could make Dec 13 slip (earliest warning first) and the smallest owner action

| Risk | Effect | Smallest action |
|---|---|---|
| ~~GitHub stays connected as the owner's account~~ | resolved Mon Nov 30, 12:10 AM (`healthendeavors-claude`) | — |
| **No date for filled, stickered bottles** | no sellable stock = no launch, whatever the dashboard does | ask the lab for the final list and the filling date (Mon Nov 30) |
| SKU or final ingredient list late | no product page, no stickers | partner + lab, by Sat Dec 5 at the latest |
| Shopify payments review (1–3 days) | no checkout | start payments setup by Fri Dec 4 |
| Tax registration not ready | cannot collect sales tax correctly | owner/accountant by Thu Dec 3 |
| Accountant does not answer | revenue figures stay overstated for refunds/unpaid orders | accept the labelled limitation at go/no-go |
| A database step surprises us in production | one day lost | each step stops by itself; one buffer day (Sat Dec 5) |
| Owner evenings unavailable | each missed sitting moves its chain one day | the sittings are 15–30 minutes |

## 7. Honest forecast

- **Dashboard core "staging ready": likely by Tue Dec 1**, from work Claude can do alone.
- **Dashboard core "production approved and verified": possible by Thu Dec 10** if GitHub is reconnected Mon Nov 30
  and the owner can do about 8 short sittings.
- **The whole store launch by Dec 13: at risk.** The deciding items are outside the dashboard: filled sellable
  bottles (no date yet), the final ingredient list and SKU, Shopify payments approval, and sales tax registration. If
  the filled bottles cannot be ready by about Dec 8, the honest launch date moves with them; nothing in the dashboard
  can make up for it.

### Dec 6 re-check (evening, Central): Dec 13 can no longer hold; OWNER DECISION REQUIRED on a new target date

This is Claude's reading of the dependency chain above against where things stand today. It is a **PROPOSED** estimate, not a promise, and the date is the owner's decision.

**Where the three deciding chains stand (EVIDENCED in the checklist and the owner's chat):**
- **Shopify payments (L8):** not started; the plan said started by Fri Dec 4. Shopify's check takes 1 to 3 days.
- **Tax registration (L6):** not filed; the plan said Thu Dec 3. The state says about 1 to 2 business days online.
- **Product facts and filled bottles (L7):** the SKU, final ingredient list and filling date are still with the lab, which the owner expects in about a week (around Dec 13). The plan itself said that if the filled bottles are not ready by about Dec 8, the date moves with them.

**What the dashboard side has finished:** the database steps (L1, L2, L4, L5), the rollback practice (3 min 38 s) and a real backup restore, all evidenced. Nothing more on the dashboard can speed up the three chains above.

**Earliest path if the lab facts arrive by Sun Dec 13** (payments started Mon Dec 7 and tax filed that week, in parallel, so they are no longer the longest chain):

| Step | Earliest day |
|---|---|
| L7 facts arrive; products and prices into Shopify; read-only Shopify app (L10) | Sun Dec 13 to Mon Dec 14 |
| Opening count and the schedule (L11) | Mon Dec 14 |
| Fake-card test order (L12) | Tue Dec 15 |
| One real small order, refunded | Wed Dec 16 |
| Go/no-go | Thu Dec 17 |
| **Earliest launch** | **about Fri Dec 18** (Dec 16 to 17 only if two steps share a day) |

Every day the lab facts are later moves the launch one day. If they arrive earlier, the same chain moves earlier by the same amount. The one thing that can move it earlier regardless is starting payments and the tax registration now, so neither becomes the longest chain.

**Owner decision:** pick a new target date (Claude suggests "about Dec 18, firmed up when the lab dates arrive") or keep Dec 13 knowingly. Until then this page's Dec 13 dates are the old plan.


### Dec 8 update: lab quotes received; production lead time moves the earliest launch to about mid-January (OWNER DECISION REQUIRED)

**Evidence (EVIDENCED, from the owner's chat on Dec 8, 2026):** the lab sent two written quotes dated Dec 7 for the two lotions (with and without milk and honey). The owner intends to order **20 gallons of each, in 5-gallon buckets** (4 buckets per lotion, 8 buckets in all, about 40 gallons). Dollar amounts and lab formula codes are deliberately **not** recorded here because this repository is public; the quote PDFs stay with the owner.

**What the quotes say that changes the plan (the lab's own terms):**
- The lab's production clock starts only when it has **all of**: the signed order acknowledgement, the 50% deposit, and every other needed item (such as bottles, caps and labels if the owner supplies them). Bulk production then takes **21 business days**. Orders that the lab fills into bottles take **8 weeks**.
- A production run may come out up to **10% over or under**, so "20 gallons" can arrive as roughly 18 to 22.
- The quotes are **bulk only**. Filling into sellable bottles, bottles, caps and labels are not in them.
- Customer-supplied packaging stored at the lab costs a monthly pallet fee after 6 months.

**Effect on dates (PROPOSED reading, not a promise):** if the order is signed and the deposit paid on Wed Dec 9, 21 business days (skipping Dec 25 and Jan 1) ends about **Fri Jan 8, 2027**. Add the time to fill, label and count sellable bottles. So the earlier "about Dec 18" path above can only hold for the chains that do **not** need product (payments, tax, the read-only Shopify app, a fake-card test). **A real first order cannot ship before the product exists**, so the earliest honest launch is **about mid-January 2027**, and each day the deposit or the signed paper is late moves it one day.

**Open questions to put to the lab before paying (owner side):**
1. The quotes' "valid until" date reads 6/30/2026, which is earlier than the quote date of 12/7/26. This is probably a typo for 2027; get it confirmed in writing.
2. The lowest price tier in each quote starts at 25 gallons, and each lotion is 20 gallons. Ask whether the two lotions count together (about 40 gallons) for the tier, or whether each must be raised to 25 gallons.
3. Whether the lab can fill into sellable bottles, who supplies bottles, caps and labels, and the realistic dates for each.
4. Whether any part of the work can start before every item is in hand.

**Owner decision:** order as planned and move the target to about mid-January, or change the order (size, filling, packaging). Until then the Dec 13 and Dec 18 dates are the old plan.
