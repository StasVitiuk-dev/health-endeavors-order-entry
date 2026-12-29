# First-month setup dependencies and the simple daily flow (Dec 29, 2026)

Status: **PROPOSED** except where marked **CURRENT**. Nothing here was connected, changed or sent. English only (owner decision, Dec 29: no translation layer or language selector). Related: `FIRST_MONTH_OPERATIONS_PACK_2026-12-29.md`, `PARTNER_ACCESS_AND_HISTORY_2026-12-29.md`, `LAUNCH_CRITICAL_CHECKLIST.md`.

## 1. Shopify: where it stands and what depends on what

**CURRENT (owner, Dec 29):** the Shopify account was opened months ago, but the store and the payment setup have essentially not started. So **no real checkout and no order import exist**. The dashboard's import (path B) is written but not installed, and Order Sync is off. The public website is handled separately in its own private workspace and repository.

Dependency checklist (each is an owner or documentary step; none was started, opened, transferred, accepted or connected here):

1. **Business identity.** The company name exactly as registered, active registration, and the tax identification and business bank details, checked against the actual documents. Not inspected. Who may act for the company is a documentary question, not decided here. No new company is created and no account is transferred.
2. **Store set-up.** The store itself, its plan (the B2B/wholesale feature has not been verified), legal pages, shipping zones, and a checkout test with a fake card before any real order.
3. **Products.** Product list, SKUs that match the dashboard exactly, and only **approved** facts (ingredients, wording, claims). Facts from the lab arrive after Jan 3, 2027 and are not a launch date. Earlier product history is context, not approval of any formula, claim or stock.
4. **Payments, shipping and tax.** Payment provider, shipping rates and labels, and sales-tax registration and collection. All undecided. Selling figures stay provisional test figures and are not entered in the store or this repository.
5. **Safe connection, last.** A read-only link from Shopify to the dashboard, a throwaway rehearsal of duplicate imports and retries, one fake-card order, then one real small order refunded, each shown to the owner before the next. Until then Shopify sales are entered by hand and each sale once.

## 2. Wholesale payment

**OWNER DECISION PENDING.** No invoice credit, payment terms, deposit or minimum has been chosen or built. The dashboard records a wholesale order but chooses no terms. Opening minimum, case size, shipping and taxes stay unconfirmed.

## 3. Roles in daily work

The owner packs, ships and does the daily work. The partner needs access but will rarely operate it. So there is **one** pick, pack and ship flow, not two, and no daily staff administration. Staff tools stay under Admin.

## 4. The simple first-month flow (what exists, and what does not)

| Step | Where | Status |
|---|---|---|
| See what needs doing | Home: business tiles first (orders, overdue tasks, approvals, incidents, revenue); system details folded away | **CURRENT in this branch** |
| New order | Orders & Revenue, "New order" button, then the Manual Order Entry page | **CURRENT in this branch** (link only; the entry page itself is unchanged) |
| Pick and pack | Orders: slips and scan tools | Exists; not rehearsed with a real order slip (open item) |
| Ship | Shipment records and the label bought in Shopify Shipping | Shopify side not set up yet |
| Stock | Inventory (adjust by hand while Stock per order is not proven) | **CURRENT** |
| Customer questions and tasks | Customer Inquiries and Tasks, next to each other in the menu | **CURRENT** (Two-person daily menu choice) |
| Quality and returns | Quality Control, Recalls, Adverse Events, Returns | Kept one click away |
| Advanced (agents, AI, sessions, audit, backups) | Admin and the "System details" fold | Kept, not removed |

Not built, and why: an **"orders to pack" count** on Home needs a clear definition of "paid and not yet shipped" that matches the real shipment records; it is proposed, not faked.

## 5. Lot numbers: NOT USED for now (owner decision, Dec 29)

The owner decided that lot numbers are **not used at the start**: the business begins with a small number of bottles from one production batch per product, so per-order lot typing is not worth it yet. Nothing is removed: the batch-on-order step (drafts/54), batch stickers, quality holds and recalls stay available and dormant.

What keeps it safe without lot numbers: (1) keep the lab's batch or lot code for each product on file (a document, not typed on every order); (2) while there is only one production batch of a product, every bottle sold since it arrived came from it, so a problem is traceable by date; (3) **when a second batch of the same product arrives, tell the owner and Claude first**, so lot tracking can start before two batches are mixed on the shelf; (4) a held or quarantined bottle is still never sold. A current-lot prefill was not built, and now is not needed. The safe flow for later (pre-select the single saleable, not-held, not-expired lot, one confirmation, always changeable, never release a held lot) stays described in the earlier version of this page in git history and in `docs/handoff/FUNCTION_CATALOG.md` rows H-053 and H-056.
