# Proposed fix: one received return per order line (drafts/86, rollback drafts/87)

Status: **PROPOSED** · written and tested on a local throwaway database only · Dec 30, 2026 · **NOT INSTALLED, needs the owner's written approval** (a production change: one trigger and its function on `returns`).
Nothing in production, Shopify or any real order was touched.

## 1. The gap (reproduced)

The Returns rule today is "a whole order line comes back once". Nothing in the database enforces it. Two return records can exist for one order line (the page only asks, `drafts/10`'s `receive_return` checks only its own return), and each can be marked Received with a restock: the same bottles go on the shelf twice. Local model: 20 on the shelf, 5 taken, two returns for a 3-bottle line, both received: **21** (should be 18). A confirmation on the screen cannot stop another person, another tab or a retry.

## 2. What `drafts/86` does (one trigger and its function on `returns`; no table, column, index, schedule or permission)

- Before a return becomes **Received with a restock** (`restock_available` or `restock_damaged`) the trigger takes the **same per-order lock as `drafts/76`** (take, give back, the check on returns), so two people, two tabs or a retry wait for each other and then look again; it refuses, **changing nothing**, if **another** return for the **same order line** was already received. The refusal rolls back the whole step, **including the stock that `receive_return` added just before**, so the shelf never moves.
- A line that a **customer return inspection** (`drafts/40`, if installed) already recorded is refused the same way (the table is only looked at if it exists).
- It works on the **table**, so it also covers the page's own path while the function switch is off, and any other writer.
- **Unchanged:** "Discard" (no stock) is never refused; a return with no order line (old rows) is not blocked; manual stock adjustments are untouched; `drafts/76`'s **Give back exclusion** stays exactly as it is (both checks run, either may refuse). It does **not** read the stock records of `drafts/76`, so missing or unknown stock records change nothing here.
- **History:** the first receipt is recorded as today (the table's own history log). A refused attempt writes nothing (it is rolled back). Nothing already stored is changed: if some line already has two received returns, the install prints a notice naming them and leaves them.
- The refusal is shown on the Returns page in the database's own words: "That order line already came back (another return for it was received on <date>). A line can come back only once, so nothing was changed. If a different bottle is coming back, choose Discard and adjust the stock by hand with a written reason."

## 3. Tests (local, made-up data): `docs/ops/sql/local-test/returns_one_receipt_per_line_test.sh`, **34 checks pass**

| Case | Result |
|---|---|
| Before | the gap: shelf 21 instead of 18 |
| Second return, same line | refused with the sentence and hint `already_received_for_line`; shelf, return status, stock history and log all identical before and after |
| Retry of the same return | "already done"; nothing moves |
| **Two people at the same moment** | 10 of 10 rounds: exactly one receipt, shelf moves once; also with the arrival order reversed |
| Page's own claim path (function switch off) | second claim refused by the database; stays approved |
| Allowed | second return with Discard; a different line of the same order; an old return with no line; one legitimate return on a manually adjusted order; manual adjustments |
| Give back exclusion | a given-back line cannot be restocked by a return; a returned line cannot be given back |
| Customer return inspection | refused with its own sentence |
| Stored duplicates | install succeeds, notice names them, rows unchanged |
| No stock records at all (`drafts/76` absent) | the rule still works |
| Rollback `drafts/87` | trigger and function gone, `drafts/76`'s own trigger still there, old behaviour back; harmless to run twice; `drafts/86` installs again |
| Page (browser model) | the page shows the database's sentence and nothing moves (mock models the rule, `return-stock-warning-ops3.spec.js`) |

## 4. Preflight, install, rollback (for the owner, later, only after approval)

- **Preflight (read-only, SQL editor):** `select order_item_id, count(*) from returns where order_item_id is not null and received_at is not null group by 1 having count(*) > 1;` lists lines that already have two received returns today (information; they are left as they are). `select to_regprocedure('public._he_one_receipt_per_line()');` must be empty.
- **Install:** run `docs/ops/sql/drafts/86_DRAFT_one_receipt_per_return_line.sql` once. One transaction; it stops, changing nothing, if the columns it needs are missing or a function of that name exists that it did not create.
- **Check:** `select tgname from pg_trigger where tgname = 'returns_one_receipt_per_line';` returns one row.
- **Rollback:** run `drafts/87_DRAFT_rollback_one_receipt_per_return_line.sql`. Nothing else changes.

## 5. Known limits and parked business rules (owner decisions)

1. **First return discarded, second return restocked:** refused (the bottle already came back once). Use "Discard" and a written manual adjustment. Proposed default: keep strict.
2. **Partial quantities** (some bottles of a line) are not part of this rule (decision D-ops-5).
3. **Production behaviour of the invoker rule:** the function runs with the caller's rights like every function here. If a return's other records were hidden from the caller by row rules the check could miss them; in the local model every active staff member sees all returns. To be confirmed by the owner's read-only policy look before installing (Query D-style check).
4. **Lock order:** `receive_return` adds stock before the status update (the trigger runs then). A give-back at the same instant on the same order could, rarely, make the database abort one of the two as a deadlock (the same ordering as `drafts/76`'s existing check); the aborted one changes nothing and can be pressed again.
5. **The separate customer-return inspection route** (`drafts/40`) should get the symmetric guard when it is installed (it must also refuse a line already received on Returns). Not drafted here.
6. A refused attempt leaves no history line; if a record of attempts is wanted it needs its own table (owner decision).
