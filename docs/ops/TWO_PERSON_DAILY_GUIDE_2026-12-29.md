# Daily guide for two people (plain English, Dec 29, 2026)

Status: **PROPOSED**: a draft for the owner to read and correct. It describes how to use the dashboard **as it is today** (nothing new is installed or switched on). It is not a launch date and not a promise that any feature is live. If a screen looks different from this guide, trust the screen and tell Claude.

**Who this is for:** the owner, who does the daily work, and the partner, who needs access but will rarely use it.

## Before you start

- Sign in on the dashboard page. The menu on the left is short. The **Two-person daily** menu (choose it under Feature Flags, then Menu) puts the everyday pages first; choosing "Today's menu" or another layout undoes it.
- Nothing is sent to customers from the dashboard. Customers hear only from Shopify, once the store is set up.
- Today **Shopify is not set up** (store, payments, shipping and tax have not started). So sales are entered by hand, once each, and stock is counted by hand.

## Each day, in order

1. **Home.** Look at the first tiles: today's orders, overdue tasks, pending approvals, open incidents, revenue. Press any tile that is coloured. Open "System details" only if the heading says something needs a look.
2. **Customer questions.** Open Customer Inquiries. Answer anything waiting. The dashboard never sends a reply for you: copy it and send it yourself.
3. **Tasks.** Open Tasks. Finish or move what is due.
4. **A sale.** Go to Orders & Revenue and press **New order**. It opens the manual order page in a new tab (sign in there if it asks). Enter the customer, the item and quantity, and press Save. Enter each sale **once**. For a sale that came through Shopify, choose the sale type "Shopify (by hand)" and type its Shopify order number (digits); this is built but not live until the owner approves it, and until then enter Shopify sales as the other types and keep a list of their Shopify numbers.
5. **Stock.** After saving a sale, change the stock yourself on the Inventory page (the status line beside New order says stock is not taken automatically yet). No lot numbers for now (you start with one production batch per product): keep the lab's batch code on file, and when a second batch arrives tell Claude before the two are mixed.
6. **Pack and ship.** Print the packing slip from the order (Orders). Buy the shipping label in Shopify Shipping once the store exists. Note the tracking number on the order.
7. **A return or refund.** A refund is money only: it does **not** bring a bottle back. A physical return is recorded on the Returns page, one whole order line at a time (partial units are not supported yet: add a Task with the order number, the units and their condition, and decide each unit by hand). A bottle that is damaged or held is **never** put back into saleable stock.
8. **End of day.** Check that the count on Inventory matches the shelf for anything you sold or received today.

## Things you should not do

- Do not switch on any feature that saves records, any stock or import switch, or any agent. Ask first.
- Do not type the same sale in two places. If Shopify later sends orders automatically, tell the owner **before** turning that on, so hand-typed orders are not counted twice.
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
