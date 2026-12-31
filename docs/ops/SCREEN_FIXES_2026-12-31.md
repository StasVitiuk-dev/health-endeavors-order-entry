# Four small screen fixes (built locally Dec 31, 2026; not merged, not live)

Status: **BUILT AND TESTED LOCALLY.** From the first-week review (`FIRST_WEEK_REVIEW_FINDINGS_2026-12-30.md`), with the owner's safety refinements. No order-status editor, no Task system, no agent, no portal, no lot entry. Nothing is installed in production and nothing is merged.

| Fix | What changed | What it deliberately does NOT do |
|---|---|---|
| **F2 Select order** | On the Orders list (owner or administrator, Stock per order switched on): a labelled **Select order** button on each row. It fills in the order number of **Stock per order**, clears any order found before (so a Take button can never belong to a different order than the one selected) and puts the cursor in the box | It writes nothing, never presses **Find the order** or **Take**, and is harmless to press twice. **Delete** is unchanged: same word, same red look, same re-sign-in step, a separate button |
| **F3 the line beside New order** | Plain instructions that keep three things apart: (1) this browser's switch; (2) whether the database part answers (a read of the stock-record table with limit 0, no rows read): answers / **NOT installed** / **could not be checked**; (3) a full Take, which is **never claimed verified from this screen** | A browser switch alone is never presented as proof; an error is never turned into reassurance ("Do not rely on it") |
| **F5 Returns in the menu** | **Returns** is its own line under Sales in **4. Two-person daily**, pointing at the existing Returns page | No new page, no new permission: the page decides who may do what, as before. The other menu layouts are unchanged (Returns stays a tab under Orders there) |
| **F6 Stock column** | A **Stock** column on the Orders list (owner or administrator, switch on): **Taken**, **Given back**, **Partly taken**, **Not taken yet**, **Cannot verify**. Read from the stock records for exactly that order's **id** (never its number), together with the order's lines | **Not taken yet** is said only when both reads succeed, were not cut short, the order has lines, and no record points at another order's line. An error, a cut-short read, no lines, a bad id, or a record that does not belong to the order says **Cannot verify**. An error is never read as Not taken |

Not shown to employees (they cannot change stock) and not shown when the switch is off: the Orders list is then exactly as before.

## Evidence (made-up data, mocked network)

- `tests/specs/order-screen-fixes-ops5.spec.js` (both screen sizes): the menu line opens Returns; the New order line in four situations (off; answers; not installed; cannot be checked); the Stock column for Taken / Partly / Given back / Not taken yet / ambiguous / no lines; an error in either read makes **every** order Cannot verify (none says Not taken); two orders that share a number never share a state (ids only); employees and switch-off see no column and no button; **Select order writes nothing** (no write to the order, stock or return tables, no take or give-back call), pressed twice, and clears a previously found order; keyboard (Tab to the button, Enter, focus lands in the box); Delete keeps its word and look and selecting never deletes; no sideways scrolling and tap targets of 24 px or more at 390 and 1100 px.
- Screenshots at 1100 and 390 px (`shots6/` in the delivered archive): menu, Orders top, list with the Stock column, and after Select order.
- The wider regression: see `docs/handoff/TEST_STATUS.md` (batch 5).

## Rollback

Revert the "OPS5" blocks in `assets/owner-login-app.js` (status line, Stock column, Select order), the two functions `available` and `statesFor` in `assets/inventory/he-order-stock.js`, the Sales entry of layout `d` in `assets/views/he-menu-layouts.js`, and the three test edits (`menu-layouts-ext24`, `new-order-route-ops1`, the new spec). No data, setting or database object is involved.

## Known limits

- The Stock column covers the orders shown in the list (the newest 15 of the chosen channel).
- The "database part answers" check reads one table with limit 0; it proves the table is readable by this person, not that a Take works end to end.
- Native question boxes (Returns) are unchanged.
