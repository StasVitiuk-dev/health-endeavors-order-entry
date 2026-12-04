# Owner live checks: the half-done checks, in one 30-minute sitting

Status: **PROPOSED** · written Dec 4, 2026 · closes two old open items from the audit (`PROJECT_AUDIT_2026-12-04.md` section 3):
**(A)** the task-button checks still open since Sept 29 (5 of the original 9), and **(B)** the live check of the tools merged on
Nov 24 (PR #61–#85). Nothing here changes data except one throwaway task. Every preview switch you turn on, you turn off again
(the switches are **shared by every device** since step 50, so a switch left on shows for everyone). Send Claude a screenshot
for any line that does not match; do **not** fix anything by hand.

Rules for the whole sitting: stop at the first surprise, screenshot, tell Claude. Never paste passwords or keys.

## A. Task buttons (about 10 minutes): the five open checks

Use an obviously named throwaway task if the Tasks page lets you add one; otherwise use a real open task you do not mind marking done.
Do this on the **computer** first.

| # | Check | What you do | Expected |
|---|---|---|---|
| A1 | **Mark in progress** | On Tasks, find the open task → press **Mark in progress** | The task moves to In progress at once, **no** pop-up |
| A2 | **Refresh keeps it** | Reload the page (Cmd+R) | The task is still In progress |
| A3 | **Cancel does nothing** | Press **Mark done** → in the pop-up press **Cancel** | The task stays In progress; nothing changes |
| A4 | **Mark done asks first** | Press **Mark done** → **OK** | The task becomes Done; one pop-up only |
| A5 | **The history was written** | Supabase → SQL Editor → paste the query below → Run | Two newest rows for this task: `UPDATE`, `open → in_progress`, then `in_progress → done` |
| A6 | **iPhone** | Repeat A1–A4 on the iPhone (use a second task if you like) | Same results; buttons easy to press; nothing hidden under the keyboard |
| A7 | **An administrator account** | Sign in as an administrator (not the owner) and press **Mark in progress** on a task | It works the same; an employee-level account sees only what its role allows |

Read-only query for A5 (it only reads; run it in the production SQL Editor; I tested it on a throwaway copy of the real table layout):

```sql
select changed_at, action, record_id,
       old_data->>'status' as was, new_data->>'status' as now
from audit_log
where table_name = 'tasks'
order by changed_at desc
limit 5;
```

If A5 shows no rows for your task, **stop** and tell Claude: that would mean changes are not being recorded.

## B. The Nov 24 tools (about 20 minutes): one look each

For each tool: turn its switch **on** (Feature Flags → Preview features), open the page, check the line, turn the switch **off** again.
Nothing here sends, posts or prints anything unless you press a print button on purpose.

| # | Tool and where | What to look for (expected) |
|---|---|---|
| B1 | **A shorter menu** (everyone, no switch; Feature Flags → Menu) | The side menu is short (about 16 lines); same-topic pages sit inside one another; every page you use is still reachable |
| B2 | **Packaging cost per box type** (Accounting → Real profit; switch **Real profit**) | The estimates form accepts up to four boxes (name, bottles that fit, cost); with none typed the old single amount still works. *Real box sizes and costs are yours to type later.* |
| B3 | **Day pack** and **Client list to print** (Backups & Printouts; switch **Backups & Printouts**) | Choose a day: its orders with items, its clients once each, exact totals; the client list shows count of orders and total per client. Reads only |
| B4 | **Agents at a glance** (AI Agent Activity page) | Counts (working, paused, off on purpose, need a look) and one line per agent with state and last run. Read-only, no switch |
| B5 | **Morning summary to copy** (Home → Needs your attention; switch **One attention feed**) | One press copies a short summary; nothing is sent |
| B6 | **Content Helper** (Sales; switch **Content Helper**) | Type a product and a story: several ready drafts in three tones; a wording check; nothing is posted |
| B7 | **Customer Emails** (Sales; switch **Customer Emails**) | Four kinds of email, approve once, an exact list of who would get it; **nothing is sent** (sending needs a later step) |
| B8 | **Store Campaigns** and **Store finder** (Sales; switch **Store Campaigns**) | One email for stores, wording checked, approve once; the finder scores a pasted list with every point explained; nothing is looked up or sent |
| B9 | **Fill in from a receipt** (Expenses; switch **Fill in from a receipt**) | Receipt text turns into the expense fields for you to confirm; nothing is saved until you press Save |
| B10 | **Daily print link** (Backups & Printouts) | Opening the link prints yesterday's day pack **once** per day on that browser; a second opening the same morning prints nothing. *Skip if the Brother is not on* |

**Scoring:** write **OK**, **Different** (screenshot) or **Skipped** beside each line and send it. **Different** is not a failure of you: it is
exactly what this sitting is for.

## After you finish

Claude records the results in `PROJECT_RECORD.md`, `health-endeavors-progress.md` (rows 5 and 13) and the live-check table, turning
"**[PENDING]**" into dated evidence, and opens one fix pull request per real difference (tested first, never by hand).

## What this does not cover

Real customer email or ads (nothing sends yet), the preview areas of Dec 3 (the marketing, customer-accounts and wholesale
previews are covered by their own 10-minute accessibility check in `MCC_OWNER_GUIDE.md`), and the order path (the test order, L12).
