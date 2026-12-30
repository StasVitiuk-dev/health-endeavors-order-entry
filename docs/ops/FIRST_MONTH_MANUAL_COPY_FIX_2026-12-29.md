# Proposed fix: a hand-typed Shopify copy follows Shopify (drafts/84, rollback drafts/85)

Status: **PROPOSED** · written and tested on a local throwaway database only · Dec 29, 2026 · **NOT INSTALLED, needs the owner's written approval** (a production change: it replaces one database function).
Nothing in production, Shopify or any real order was touched.

## 1. The question that came first: internal Shopify id or displayed order number?

They are **not** interchangeable, and the existing order program never treats them as the same thing.

| Name in this project | What it is | Example (made up) | Where it comes from |
|---|---|---|---|
| `external_order_id` of an imported order | Shopify's **internal id**: `gid://shopify/Order/<long number>` | `gid://shopify/Order/5832004913157` | `id` in the order program's Shopify query (`sync-core.mjs`, `ORDERS_QUERY`: `id name createdAt ...`) |
| `order_number` of an imported order | The order number Shopify **displays** (its `name`) | `#1042` | `name` in the same query |
| `external_order_id` of a hand-typed copy | The displayed number the person typed (digits after #) | `1042` | the manual page's "Shopify order number" box |

`drafts/78` compared a hand-typed copy's digits with the **digits at the end of the internal id** (and the order number with `#1042`, which a hand-typed copy never has, its own number being automatic). With real ids that never matches. The earlier tests hid this by using the same number for both. Reproduced: with a realistic id the import saves a **second order** and takes the bottles **a second time** (local test, PART 1).

Not verified against live Shopify (no Shopify access, as instructed): the format of a real store's order names. Shopify lets a store add a prefix or suffix to its order numbers; the fix therefore matches only the plain default form `#digits`. A name with a prefix or suffix is **refused** if it contains the digits of a hand-typed copy.

## 2. What `drafts/84` changes (one function; no table, column, index, schedule, switch or permission)

`save_shopify_order(jsonb)` is replaced by `drafts/78`'s text plus a few lines:

1. **Find the copy by the displayed number.** The order's name must be plain `#digits` (3 to 20 digits). Candidates are live hand-typed copies (source manual, channel shopify) with those digits. Never the internal id.
2. **Link only when everything agrees (hardened Dec 30).** Exactly one live copy; no other saved order already carrying that displayed name under a different Shopify id (displayed numbers are unique only within one store, so a second store or a reused number is caught); the **same currency**; the **same total** (to the cent); an **order date within 2 days**; the **same products and quantities** on the lines. Then, and only then, the copy's `external_order_id` becomes Shopify's internal id: the link is remembered and a second Shopify order with the same displayed number can never take it too.
3. **Any disagreement or ambiguity goes to review and writes nothing:** the answer is `skipped = needs_review` with the reasons (`two_copies`, `order_name_not_plain_digits`, `displayed_number_already_used`, `currency_differs`, `total_differs`, `date_differs`, `lines_differ`). **No link, no second order, no stock movement, no change to the copy.** The order program's run report now names it ("N Shopify order(s) match a hand-typed copy but disagree... NOTHING was saved or linked"), at every run until a person resolves it. A copy the owner deleted on the dashboard is never brought back.
4. **Then only the status follows.** A linked copy takes Shopify's status (pending → paid, cancelled, refunded, partially refunded) and the "last changed" time. Its customer, email, lines, totals, order number, raw note, who entered it and when are never touched. A different Shopify total after the link is only reported (`total_differs: true`).
5. **The old internal-id comparison no longer looks at hand-typed copies** (a copy with displayed number 777777 is never confused with an unrelated order whose internal id is 777777).
6. **Stock: unchanged rules.** A copy that becomes paid goes through the same once-only "stock when paid" step as every Shopify order (`drafts/80`): bottles already taken (the owner's Take) are never taken again. **A cancellation or a refund never puts bottles back by itself**, and is no evidence that bottles came back (Give back after a physical check, or Returns, as today). Automatic restocking stays off.

**Store scope.** The order program talks to one Shopify store. The displayed number is unique per store only; the system now refuses (rather than guesses) when a displayed name is already used by another saved order. A second store would need the shop's domain added to the match (parked).

**Keep Shopify Order Sync OFF** until a separate, owner-approved installation and rehearsal: installing `drafts/84` does not switch anything on.

## 3. Tests (all local, made-up data, realistic ids)

`docs/ops/sql/local-test/manual_copy_follows_shopify_test.sh`: **85 checks pass**.

| Case | Result |
|---|---|
| Before: realistic ids | two orders, bottles taken twice (the real gap) |
| Link, then 3 repeats | one order, one line, stock once; customer, email, entered-by, note, dates, number, totals exactly as typed |
| Out of order (newer first, older later) | the older snapshot is ignored (`older_than_saved`) |
| 8 imports at the same moment | one order, linked once, stock once |
| Unpaid → paid | pending stays pending, nothing taken; paid takes once; repeats take nothing; the owner's Take afterwards finds the line done |
| Cancellation | status cancelled, not counted as revenue (the dashboard's own rule), **no restock**, no give-back record; Give back once restores, a second press does nothing |
| Full refund / partial refund | refunded (not counted) / partially refunded (counted); lines untouched; no restock |
| Different total, currency, date, lines, SKU or quantity before the link | `needs_review`; nothing changes: orders, lines, stock records, shelf, history log and stock history are identical before and after (checked as a whole-state fingerprint) |
| Different total after the link | reported, not written |
| Notes and stock when a copy IS linked, then cancelled, then refunded | customer, email, raw note, who entered it, dates, totals, lines, a return's note and every stock record unchanged; only the status moves; no give-back record |
| Ambiguity | two copies, a prefixed name, a used displayed number: `needs_review`; a deleted copy is not brought back; a different number is a normal new order and leaves the copy alone |
| Internal id equals another copy's displayed number | not linked |
| Normal imported orders | unchanged (also: the five existing Shopify test files, 59 + 33 + 55 + 44 + 21 checks, pass with this function in place of `drafts/78`'s: `shopify_tests_with_draft84.sh`) |
| Install | safe to run twice; refuses a function that is not exactly `drafts/78`'s text (md5 fingerprint `2fadd0f36ef5eca6e036fe91be1d7f1d`); visitors and signed-in people still cannot run it |
| Rollback `drafts/85` | restores `drafts/78`'s text exactly (md5 checked), comment empty, rights as before; refuses when 84 is not installed; 84 installs again afterwards |

## 4. Preflight, install and rollback notes (for the owner, later, only after approval)

- **Preflight (read-only, in Supabase's SQL editor):** `select md5(prosrc) from pg_proc where proname = 'save_shopify_order';` must show `2fadd0f36ef5eca6e036fe91be1d7f1d` (the text of `drafts/78` as written in this repository). Anything else: **do not install**; send the value. The install file checks the same thing itself and stops, changing nothing.
- **Before installing:** switch Shopify Order Sync OFF (it should already be off), and make sure no import run is in progress.
- **Install:** run `docs/ops/sql/drafts/84_DRAFT_manual_copy_follows_shopify.sql` once. It is one transaction: it either completes or changes nothing.
- **Check afterwards:** `select obj_description('public.save_shopify_order(jsonb)'::regprocedure, 'pg_proc');` starts with `Health Endeavors drafts/84`.
- **Rollback:** run `docs/ops/sql/drafts/85_DRAFT_rollback_manual_copy_follows_shopify.sql`. Orders already linked keep their Shopify id and status; nothing else changes.
- **Not done by this file:** turning Shopify Order Sync on, adding the 15-minute schedule (`drafts/82`), or any other draft.

## 5. Still proposed, parked for the owner

1. Approve a **separate** installation and rehearsal of `drafts/84` (and when). Not requested now.
2. **How a review is resolved** (not built, owner decision). Options: (a) the owner-run SQL that links one named copy to one named Shopify order after a person checked them; (b) a person deletes the hand-typed copy so the next import creates the real order (its bottles are then taken by the paid-order step; if the copy's bottles were taken, look at the shelf and press Give back yourself first). Recommended: **stop typing Shopify sales by hand once the import is on**, so no review arises.
3. A copy that is **paid** but was never Taken will be taken automatically at its first import (the same rule as every Shopify order). Confirm that is wanted for hand-typed copies.
4. Should a different Shopify total after the link ever overwrite a typed one? Proposed: **no**, report only.
5. Does the store use an order-number prefix or suffix? If yes, those orders will always go to review (never matched wrongly); say so and a rule is needed.
6. Partial refund: only the status follows; the refunded amount is not recorded here (accountant question open).
7. A durable review queue (a table row the owner sees on Home) instead of the run report: needs the production shape of the attention table; not built.
