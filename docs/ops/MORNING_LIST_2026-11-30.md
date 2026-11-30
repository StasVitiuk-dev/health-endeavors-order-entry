# Your list for Monday afternoon, Nov 30, 2026 (from 2 PM Central)

Status: CURRENT · written Mon Nov 30, early morning, while Claude worked alone. It replaces
`MORNING_LIST_2026-11-29.md` (kept for its details). **Nothing here was merged, installed, switched on or sent by
Claude.** Plan and dates: `LAUNCH_PLAN_DEC13.md`. Readiness: `LAUNCH_READINESS_MATRIX.md`.

**Where things stand:** #170 to #173 merged by you on Nov 30 (no bypass). Nothing is installed or switched on.
Overnight, Claude found and fixed two problems in the guides for your sittings before you ran them (below), and
brought four launch guides up to date.

**Update, 4:20 PM:** section 1 is done: you merged #174, #176 and #175 (no bypass). Query C version 4 is on `main`.
The Rollo printer arrived: connecting its app to Shopify is not needed (`PRINTING_GUIDE.md`, Nov 30 section).

## 1. Merge (5 minutes; each is documents and tests only, nothing on the live dashboard changes)

Same clicks for each: **Files changed → Review changes → Approve → Submit review**, then **Merge pull request →
Confirm merge**. Merge only the ones Claude has said are green.

1. **#174** (records of yesterday's merges).
2. **#176** (Query C version 4, and drafts/80 and 82 in the sitting guides). **Merge it before you run Query C.** Query C used to stop
   with an error if any one of four tables was missing; none of the four was ever confirmed to exist. Version 4
   says "table not found" instead and carries on; with all four present it gives exactly the same answer.
3. **#175** (launch-week guides): the test-order checklist, the restore drill, the
   launch-day checklist, the Shopify guide, the accountant email and this list.

## 2. Ten minutes: Query C and the switch look (both only read; change nothing)

Tell Claude **"ready for Query C"**. Claude checks the file is version 4, then guides you one step at a time
(`QUERY_C_OWNER_RUN_GUIDE.md`). Then the `feature_flags` look (`LAUNCH_PLAN_2_WEEKS.md`, step 0 "`feature_flags` look").
Send the results as the guide says. What decides the next step: whether anything other than the planned steps writes
stock (section 6), and whether the Shopify Order Sync switch row exists once, off.

## 3. Messages to send today (5 minutes each; the deciding items for the launch date)

| To | What | Why today |
|---|---|---|
| The lab | The final ingredient list, and **the date the filled bottles are ready** | No bottles, no launch; this is the latest unknown |
| Your business partner | The SKU (exactly as on the label) | Shopify product, stickers and stock all use it |
| Your accountant | `ACCOUNTANT_QUESTIONS_2026-11-30.md`: copy the email, add your business name and address | Sales tax must be right at launch; answers by Thu Dec 3 |
| Shopify | Start **Settings → Payments** (`SHOPIFY_STORE_SETUP_GUIDE.md`, D) if not started | Shopify's checks take 1–3 days; needed by Fri Dec 4 |

## 4. When you have time this week (each its own sitting; Claude guides)

| When (plan) | What | Guide |
|---|---|---|
| Wed Dec 2 | Stock sitting 1: R1–R5, switches, PO guard (drafts 10, 21, 17) | `LAUNCH_PLAN_2_WEEKS.md`, sitting S3; item 20 |
| Thu Dec 3 | Stock sitting 2: stock per order (76), then request keys (19, 27) | item 23; item 21 |
| Fri Dec 4 | Shopify orders saved once and stock when paid (78, then 80) | item 24, sitting 1 (updated Nov 30) |
| Sun Dec 6 | Undo practice (15 min); backup restore drill (level 1 in 1 minute, level 2 about 45) | `LAUNCH_DAY_ROLLBACK_PRACTICE.md`; `RECOVERY_AND_BACKUP_READINESS.md` §4 (rewritten Nov 30) |
| Mon Dec 7 | The read-only Shopify app and the order program, switch off | item 24, "Step 2" |
| Tue Dec 8 | The 15-minute schedule (82) | item 24, "Step 3" |
| Wed Dec 9 / Thu Dec 10 | Fake-card order; one real small order, refunded | `TEST_ORDER_CHECKLIST.md` (rewritten Nov 30) |

## 5. Still open from before (no change overnight)

- Screenshot references: upload the 20 `.png` files to `claude/screenshot-refs-ci` (the red "Screenshots" check).
- The outside Customer Notification Agent: before the test order, either **switch it off** in the backups repository (1 minute, reversible; `CUSTOMER_MESSAGING_MAP.md` §2, first paragraph) or send the evidence listed there.
- Optional: GitHub Support removal of the old email commit (details in chat only).
