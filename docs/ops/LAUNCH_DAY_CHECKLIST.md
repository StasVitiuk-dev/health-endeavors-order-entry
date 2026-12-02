# Launch day: the go/no-go list and what to watch

Status: **PROPOSED** · written 2026-11-27 for launch-plan days 13–14 (`LAUNCH_PLAN_2_WEEKS.md`); updated Mon Nov 30
(path B and stock when paid, both decided; dates now in `LAUNCH_PLAN_DEC13.md`); go/no-go lines aligned with
`LAUNCH_PLAN_DEC13.md` §4 on Nov 30 (night).
Related: the Launch page in the dashboard (Overview → Ready to launch; it appears in the menu once the preview
switch **Ready to launch** is on, on Feature Flags), `TEST_ORDER_CHECKLIST.md`,
`LAUNCH_DAY_ROLLBACK_PRACTICE.md`, `RECOVERY_AND_BACKUP_READINESS.md`.

**What Claude can and cannot see.** Claude has no access to your live database, store or email. On
launch day Claude knows only what you send: screenshots, numbers, a downloaded file. Everything below
that says "check" is a check **you** do; Claude reads what you send and says what it means.

## The day before: go or no-go (about 20 minutes)

Go only when **every** line is a yes. A line you decide to launch without is written down in the chat
with your reason, so the choice is on record.

| # | Question | Where to look | Yes when |
|---|---|---|---|
| 1 | Is every line on the Launch page ready? | Overview → Ready to launch | "15 of 15 ready", or the open ones are the lines you chose to waive (written down) |
| 2 | Did the test order pass every check? | `TEST_ORDER_CHECKLIST.md` | All checks passed, order number and date in the chat |
| 3 | Is there a recent backup that was restored once? | Backups & Printouts; `RECOVERY_AND_BACKUP_READINESS.md` §4 | The nightly backup is green within the last 7 days; the restore drill done (level 2), or at least level 1 with your written reason |
| 4 | Did you practise going back once? | `LAUNCH_DAY_ROLLBACK_PRACTICE.md` | The practice log has your times |
| 5 | Are the stock steps installed (R1–R5), stock per order (drafts/76), stock when paid (drafts/80), the request keys, the order program and its schedule (drafts/82)? | Feature Flags → "Features that save real records"; each step's read-only check | Installed and checked; **Stock per order** on. You don't press Take for Shopify orders: a paid order takes its bottles by itself (your rule of Nov 29) |
| 5b | The nightly "everything adds up" check (drafts 23, 25, 29; [item 22](sql-review/ITEM_22_NIGHTLY_CHECK.md)) | — | **Not required for launch** (after launch, recommended soon after; `LAUNCH_PLAN_DEC13.md` §1). Not a no-go line |
| 6 | Can you collect sales tax correctly? | Your Illinois registration; Shopify → Settings → Taxes and duties | Registered, and Shopify charges the rate your accountant confirmed (`ACCOUNTANT_QUESTIONS_2026-11-30.md`). The dashboard's own tax rates (drafts/46) are for invoices, after launch |
| 7 | Are the store's own pages live (privacy, terms, returns, shipping)? | The store | All four open |
| 8 | Have you chosen which agents run on day one? | AI Agent Activity | Few, and you know which |
| 9 | Is two-step sign-in on for the accounts behind the dashboard? | Each service's security settings | On (the last line, on purpose) |
| 10 | Is the outside Customer Notification Agent proven log-only, or off? | `CUSTOMER_MESSAGING_MAP.md` | The evidence listed there, or the agent switched off; customers get only Shopify's own emails |
| 11 | Revenue: corrected, or the label on? | Feature Flags → "Revenue: show what it includes" | Your accountant's answers are built in, **or** you accept today's rule in writing and the label switch is on |
| 12 | Are the filled bottles counted into stock, with the same SKU in Shopify and on the dashboard? | Inventory; Shopify → Products | The count matches the bottles on the shelf; the SKU is identical in both; Shopify: Track quantity on, Continue selling when out of stock off |
| 13 | Do the legal pages, the shipping policy and the product page say the same? | The store | Free shipping, the same return rules, no medical claims |

If any answer is no and you don't waive it: **no-go**, and the plan moves by the days that line needs.

## Launch morning (about 15 minutes)

1. Feature Flags → System mode: **Normal**. (If Query C said "table system_mode not found", the page shows "Could not
   load system mode" and treats the mode as Normal: nothing to do.)
2. The switches you chose are on (Packing slips; Stock per order; "Revenue: show what it includes" if you chose
   line 11's label); everything else stays off.
3. Feature Flags → **Shopify Order Sync on**. Since Nov 29 the order path is **path B** (the new program; the old
   import in the backups repository stays **Disabled**: never both at once, or order lines are written twice).
   Within 15 minutes the schedule (drafts/82) starts the program; while the switch is off the schedule calls
   nothing.
4. You publish the store in Shopify.
5. Send Claude one screenshot of Home and one of Feature Flags. Claude confirms what it sees.

## During the day: every hour or so (2 minutes each)

| Look at | Fine when | If not |
|---|---|---|
| Home / Needs Your Attention | Nothing new, or something you understand | Screenshot to Claude |
| Orders | Each Shopify order appears **once**, with the right items | Stop: Emergency (below) |
| Inventory | Stock went down by exactly what was sold, **by itself when the order is paid** (your rule of Nov 29; drafts/80), once per line; a refund gives nothing back by itself | Stop: Emergency |
| Customer Inquiries | Answered, or on your list | Answer, or ask Claude for a draft |

## Stop rules (any one is enough)

- An order appears twice, or with the wrong items or amounts.
- Stock moves when nothing was sold, or moves twice.
- A customer receives something you did not approve.
- A page shows an error you have not seen before.

**What to do:** Feature Flags → System mode → **Emergency** (under a minute). On the page it does two things:
turns **Shopify Order Sync** off and pauses **Agent #7** (Customer Service). Other agents run outside the dashboard and
pause only if they read the mode themselves; the rule-based agents (#1 invoices, #4, #5, #6) keep running, and nobody
is signed out. **Then check that Shopify Order Sync shows off** (reload Feature Flags). If Query C said "table
system_mode not found" (or `agent_controls` not found), Emergency still switches Shopify Order Sync off, but it says
"Emergency mode was NOT confirmed", that Agent #7 could not be paused, and then "Could not load system mode"; the
quickest stop is then the **Shopify Order Sync** switch itself (proven: `tests/specs/emergency-no-mode-table-ext30.spec.js`; the steps and the proof to look for: `OWNER_PREFLIGHT_MORNING_PACKET.md` section 3). Then a screenshot to Claude. The store can stay open; orders wait in
Shopify and are brought in once the cause is found (with path B, a pause longer than 3 days needs one
catch-up run: review item 24, "After a pause"). The schedule keeps running but calls nothing while the switch
is off; to stop it completely, run drafts/83 (item 24, undo step 2). Going back to the previous version:
`LAUNCH_DAY_ROLLBACK_PRACTICE.md`.

## End of the day (5 minutes)

1. Report History: today's recap has the day's orders and revenue.
2. Orders → **Stock per order**: the list "Not taken off stock yet" holds only orders **not paid yet** (they are
   taken by themselves once paid). A **paid** order in that list means an unknown SKU or too few bottles: don't
   press anything; send Claude a screenshot (the order is named with the reason).
3. The daily print at 12:02 AM opens the day pack; check the paper the next morning (it says "opened
   for printing", never "printed").
4. Tell Claude: number of orders, anything odd. Claude writes the day into `docs/PROJECT_RECORD.md`.
