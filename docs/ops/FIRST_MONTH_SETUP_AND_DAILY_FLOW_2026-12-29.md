# First-month setup dependencies and the simple daily flow (Dec 29, 2026)

Status: **PROPOSED** except where marked **CURRENT**. Nothing here was connected, changed or sent. English only (owner decision, Dec 29: no translation layer or language selector). Related: `FIRST_MONTH_OPERATIONS_PACK_2026-12-29.md`, `PARTNER_ACCESS_AND_HISTORY_2026-12-29.md`, `LAUNCH_CRITICAL_CHECKLIST.md`.

## 1. Shopify: where it stands and what depends on what

**CURRENT (owner, Dec 29):** the Shopify account was opened months ago, but the store and the payment setup have essentially not started. So **no real checkout and no order import exist**. The dashboard's import (path B) is written but not installed, and Order Sync is off. The public website is handled separately in its own private workspace and repository.

Dependency checklist (each is an owner or documentary step; none was started, opened, transferred, accepted or connected here):

1. **Business identity.** The company name exactly as registered, active registration, and the tax identification and business bank details, checked against the actual documents. Not inspected. The owner is not yet formally added to the company; his authority to act for it is a documentary question. No new company is created and no account is transferred.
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

## 5. Lot numbers: one confirmation, not repeated typing (BLOCKED, with a safe preview)

Wish: avoid retyping lot numbers; keep traceability, quality holds and audit.

**What the code and data can support today:** the batch-on-order feature (drafts/54, not installed, switch off) records a lot per order from a typed or scanned value. The screen code handles no concept of a "current lot", a hold, or a release. Whether a lot is held, expired or the only saleable one for a product is **not known to that code**, and the saleable-stock definition is still pending.

**So no prefill is built.** Doing it now would risk suggesting a lot that is on hold. A button that appears to work but cannot know this is not acceptable.

**The safe flow to build after the dependency exists** (a preview, not working software):
1. Pack the order. The dashboard looks up the product's lots.
2. If exactly **one** lot is saleable, not held, not expired and has enough quantity, it is **pre-selected and shown** with its number, expiry and quantity: "Lot XXXX will be recorded. Change it if the bottle in your hand is different."
3. One confirmation records the lot link. The person can always change it, and a changed lot is recorded as changed.
4. If there is **no** such lot, or **more than one**, nothing is prefilled: the person picks, and a held lot cannot be picked at all.
5. A held lot is never released here. Release stays a separate, audited step.

**Blocked on:** installing and rehearsing drafts/54, a reliable per-lot hold and expiry state, and the saleable-stock rule from the lab and owner. Until then, note the lot on each order by hand.
