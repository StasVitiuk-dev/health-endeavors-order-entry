# First-week daily guide: order to packing, money, and returns (two people)

Status: **PROPOSED** · Dec 30, 2026 · reviewed on the dashboard as it is today, with made-up records, at desktop (1100 px) and phone (390 px) width. Nothing new is installed. It is not a launch date. Where a screen differs from this page, trust the screen and tell Claude.
It replaces nothing: `TWO_PERSON_DAILY_GUIDE_2026-12-29.md` has the longer reasons; this page is the version to keep open.

**No lot numbers are asked for anywhere on this route** (checked: the order form has no lot field). Keep the lab's batch code on file; do not type it on orders.

## Before you start (once)

Sign in. Choose the menu **4. Two-person daily** (Feature Flags, then Menu); The six daily lines are Home, Orders, Inventory, Customer questions, Expenses and **Returns**; the rest is in four folded groups (Business records, Reports, Quality & issues, Settings & security) with their counts on the heading ([menu page](MENU_ORGANIZED_2026-12-31.md)). The menu as it was before is "4a". On a phone, open the menu with the ☰ button.

## 1. A sale arrives and is paid
1. **Orders & Revenue** (menu, Sales) then **New order** (blue button, top of the page). It opens the manual order page in a new tab.
2. Fill in customer, item, quantity, price. Choose sale type **Shopify (by hand)** only for a Shopify sale; then type its **short number after #** (for example 1042). Enter a sale **only after it is paid**, once.
3. Press **Save**. *Expected:* a green "Saved — order M-…" line. *Stop if:* a red message says nothing was saved; do not retype it until you have looked at Orders (it may be saved).

## 2. Take its bottles off stock
1. **Orders & Revenue**. In the list, press **Select order** on the order (it only fills in the number in the **Stock per order** box; it takes nothing off stock), or type the number yourself. Press **Find the order**. The list's **Stock** column says Taken, Not taken yet, Given back, Partly taken, or **Cannot verify** (when the stock records cannot be read or do not match the order; never read Cannot verify as Not taken).
2. Press **Take**, then press again to confirm. *Expected:* a line says the bottles were taken; Inventory goes down by that amount.
3. *Stop if:* it names a SKU it does not know or says the stock is too low: nothing changed; tell the owner. Never press Take twice "to be sure": a second press changes nothing, but it is a sign you are guessing.

## 3. Pack and ship
Print the packing slip from the order **if the Packing slips switch is on** (Feature Flags; it is off today, so the button is not on the order). Buy the label in Shopify. Write the tracking number where you keep it. *Today there is no dashboard control for tracking.*

## 4. Money and status: does the dashboard agree with Shopify? (once a day, 3 minutes)
A cancellation or refund in Shopify is **only about money and status**. It is **not evidence that any bottle came back**.
1. In Shopify, look at orders **cancelled, refunded, or newly paid** since yesterday.
2. For each one you copied by hand: **leave the order alone** (never delete or retype an order to fix revenue). On **Home**, at the bottom of "Needs your attention", type a reminder: order number, what Shopify says, amount, date, and press **Add**.
3. *Expected:* the reminder appears in the list. *Why:* the dashboard cannot change an order's status today, so its revenue and order count may be higher than Shopify's; your reminders are the record until the owner approves the proposed status update.
4. **Partial refund:** the order keeps its full amount here; the refunded part exists only in your reminder. Not supported yet.

## 5. Bottles: only from what you can see
- **Cancelled, never shipped, you can see the bottles:** on **Stock per order**, find the order, press **Give back** (twice). Not because Shopify says cancelled.
- **A customer sent bottles back:** **Returns** (menu line under Sales). Choose the order (or type an older number and **Find order**), the item, the reason, **Log return**. When the parcel arrives and you have looked at it: **Approve**, choose the outcome (**Restock to Available**, **Move to Damaged**, or **Discard**), **Mark Received**. *Expected:* a green "Return received — N added back".
- **A question box appears** ("There is no Take record…" or "Another return… was already received"): read the numbers. Press **OK** only if you really lowered the stock by hand for that sale, or it is a different bottle. Otherwise **Cancel**, press **Take** on the order first, or choose **Discard**.
- **Refunded but nothing came back:** do not touch stock; add a reminder and ask the owner.
- One order line comes back **once**. Partial units are not supported: inspect, adjust stock by hand with a written reason, and add a reminder.

## 6. End of day
Open **Inventory**: the count should match the shelf for what you sold or received today. If not, stop and write down which product and by how much; do not adjust to "make it match" without knowing why.

## Stop conditions (stop and tell the owner)
A red message about stock or money; a number you cannot explain; the same order appearing twice; any screen asking for a password or key you did not expect; any button you are not sure of. There is no single stop-everything button; `FIRST_MONTH_OPERATIONS_PACK_2026-12-29.md` section 7 lists the real steps.

## Where the full history lives
**Employee Activity** (menu, Admin): every change, who did it and when; search by an order number or name. On any record, hover and press **Space** to inspect it. Owners' own entries are hidden from administrators by design (reported in place since Nov 25; not re-verified). Deleted orders can be restored from the recycle bin on Orders.

## What this page does not promise
Shopify automatic import, status updates and the database guard against double returns are **proposed drafts, not installed** (`RELEASE_READINESS_CHECKLIST_2026-12-30.md`). Keep Shopify Order Sync **OFF**. Findings about confusing or missing controls, with screenshots and separate proposals: `FIRST_WEEK_REVIEW_FINDINGS_2026-12-30.md`.
