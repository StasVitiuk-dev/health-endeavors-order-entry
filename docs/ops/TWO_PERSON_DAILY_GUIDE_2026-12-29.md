# Daily guide for two people (plain English, Dec 29, 2026)

Status: **PROPOSED**: a draft for the owner to read and correct. It describes how to use the dashboard **as it is today** (nothing new is installed or switched on). It is not a launch date and not a promise that any feature is live. If a screen looks different from this guide, trust the screen and tell Claude.

**Corrected Dec 29, late:** the first version said "enter paid orders and press Take" was enough. It is not: see step 9 and the unsupported cases there.

**Who this is for:** the owner, who does the daily work, and the partner, who needs access but will rarely use it.

## Before you start

- Sign in on the dashboard page. The menu on the left is short. The **Two-person daily** menu (choose it under Feature Flags, then Menu) puts the everyday pages first; choosing "Today's menu" or another layout undoes it.
- Nothing is sent to customers from the dashboard. Customers hear only from Shopify, once the store is set up.
- Today **Shopify is not set up** (store, payments, shipping and tax have not started). So sales are entered by hand, once each, and stock is counted by hand.

## Each day, in order

1. **Home.** Look at the first tiles: today's orders, overdue tasks, pending approvals, open incidents, revenue. Press any tile that is coloured. Open "System details" only if the heading says something needs a look.
2. **Customer questions.** Open Customer Inquiries. Answer anything waiting. The dashboard never sends a reply for you: copy it and send it yourself.
3. **Tasks.** Open Tasks. Finish or move what is due.
4. **A sale.** Go to Orders & Revenue and press **New order**. It opens the manual order page in a new tab (sign in there if it asks). Enter the customer, the item and quantity, and press Save. Enter each sale **once**, and only **after it is paid** (see step 9 for why). For a sale that came through Shopify, choose the sale type "Shopify (by hand)" and type its Shopify order number: the **short number after # on the Shopify order page** (for example 1042), **not** Shopify's long internal id. This sale type is built but not live until the owner approves it; until then enter Shopify sales as the other types and keep a list of their Shopify numbers.
5. **Stock.** After saving a sale, take its bottles off stock: on Orders, **Stock per order**, find the order and press **Take** (twice, it asks to confirm) once. If that switch is not on yet, change the stock yourself on the Inventory page (the status line beside New order says stock is not taken automatically). No lot numbers for now (you start with one production batch per product): keep the lab's batch code on file, and when a second batch arrives tell Claude before the two are mixed.
6. **Pack and ship.** Print the packing slip from the order (Orders). Buy the shipping label in Shopify Shipping once the store exists. Note the tracking number on the order.
7. **A return or refund.** A refund is money only: it does **not** bring a bottle back. A physical return is recorded on the Returns page, one whole order line at a time (partial units are not supported yet: add a Task with the order number, the units and their condition, and decide each unit by hand). A bottle that is damaged or held is **never** put back into saleable stock.
8. **End of day.** Check that the count on Inventory matches the shelf for anything you sold or received today.
9. **Reconcile with Shopify (about 3 minutes, every day once the store is open).** "Enter paid orders and press Take" is **not enough on its own**: a sale you typed in is a separate copy, and **nothing tells it what happened to the real order in Shopify afterwards**, and the dashboard has no way to change an order's status. So once a day, open Shopify's order list for today (you do this yourself in Shopify) and look at every order that was **cancelled, refunded or changed to paid** since yesterday. For each one that you copied by hand, do exactly one of these:
   - **Cancelled before it shipped:** on Orders, Stock per order, press **Give back** (once), then delete the copy (Orders, recycle bin keeps it). The sale stops counting and the bottles return to stock.
   - **Customer sends bottles back (any refund with a physical return):** do **not** press Give back. Log it on Returns and press **Mark Received** with the right outcome. If the order was never **Taken**, the page now asks before adding bottles (see the box below). The copy keeps counting as revenue until you delete it; delete it only if the whole sale is reversed.
   - **Refund with no bottles coming back (goodwill refund):** nothing in the dashboard records it. Write it on a Task with the order number and amount for the accountant.
   - **It was "pending" when you typed it and is now paid:** the copy cannot be changed. Give back its stock if you pressed Take, delete the copy, and enter the sale again as Paid.
   **Not supported yet (say so, do not guess):** partial refunds (the copy keeps the full amount: note the difference on a Task); exchanges; a Shopify order edited after you typed it; and the automatic update of a hand-typed copy from Shopify (**proposed** as `drafts/84`, needs the owner's approval; see `FIRST_MONTH_MANUAL_COPY_FIX_2026-12-29.md`).
   **When a return asks a question:** receiving a return puts bottles back on the shelf even if the order's bottles were never taken off. The page now shows the shelf before and after and asks first when there is no Take record for the order line, or when another return for the same line was already received. Press OK only if you really lowered the stock by hand for that sale, or if it is a different bottle; otherwise Cancel and press Take first (or choose Discard).

## Things you should not do

- Do not switch on any feature that saves records, any stock or import switch, or any agent. Ask first.
- Do not type the same sale in two places. **Keep Shopify Order Sync switched OFF while you copy Shopify sales in by hand**: today the automatic import does not recognise a hand-typed copy and would save the order a second time and take its bottles a second time (found Dec 29, reproduced on a local model; the fix is proposed, not installed). Tell the owner before turning the import on.
- Do not use an Administrator account as the "partner" role without the owner's decision: today it has owner-level rights.
- Do not share passwords. Each person has their own account.

## When something looks wrong

- A red or amber check on Home: open it and read "Why is this here?".
- A message that says "this changed since you opened it": reload and try again; nothing was lost.
- A mistake in an order: use the recycle bin (deleted orders can be restored); never delete a record to hide a mistake.
- For anything serious (wrong stock, wrong money, a customer safety report): record it as an Incident or Adverse Event the same day, with the order and the lot, and tell the owner.
- **There is no single "stop everything" button.** The real steps, in order of scope, are in `FIRST_MONTH_OPERATIONS_PACK_2026-12-29.md` section 7.

## What the partner can do

Open anything to stay informed. The agreed role is almost equal to the owner for ordinary business work, including adding employees once the People steps are installed (never stronger than the owner's account); she cannot shut the system down or change the owner's access. The record history (press Space on a record) shows employees' changes but not the owner's; the project record reports this already in place since Nov 25 (not re-verified on Dec 29; see `PARTNER_ACCESS_AND_HISTORY_2026-12-29.md`).
