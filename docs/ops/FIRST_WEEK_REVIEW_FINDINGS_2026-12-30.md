# First-week route review: confusing or missing controls (findings and separate proposals)

Status: **UPDATED Dec 31, 2026.** The Dec 30 review changed no code. On Dec 31 the owner approved four small fixes, **built and tested locally, not merged** (F2, F3, F5, F6: see `SCREEN_FIXES_2026-12-31.md`). The other rows remain proposals. Reviewed with made-up records at 1100 px and 390 px. Screenshots are in the delivered screenshots archive (`shots5/NN-1100.png` and `NN-390.png`: 01 Home, 02 phone menu, 03 Orders and New order, 04 Stock per order, 05 packing slips area, 06 Returns, 07 Tasks, 08 Employee Activity, 09 Inventory, 10 manual order page).

| # | Finding (what a person sees) | Screenshot | Effect on the daily route | Proposal (separate, not built) |
|---|---|---|---|---|
| F1 | **There is no button that creates a Task.** The Tasks page only lists tasks with "Mark done / Mark in progress". Home has a reminder box ("Add a reminder…") instead. | 07, 01 | Earlier guides said "write it on a Task": impossible. Corrected: the guides now say reminder. | Keep reminders as the daily note. If tasks are wanted, a small "New task" form (owner decision) |
| F2 (**built Dec 31**) | **The Orders list offers only a bright red "Delete" button per order.** No status change, no Take, no packing slip on the row. | 03 | Easy to press the wrong button; the route needs the separate Stock per order box | Make Delete quieter (not red) and add "Take stock" on the row that fills the Stock per order box |
| F3 (**built Dec 31**) | The line beside New order reads "Stock per order is switched on in this browser but not proven end to end: check the stock after saving." | 03, 04 | Confusing for a non-programmer | Plain wording: "Press Take on Stock per order after saving; then check the count" |
| F4 | **Packing slips:** no button on any order (the Packing slips switch is off by default). | 05 | The old guide told people to print from Orders | Guide now says "if the switch is on"; owner decides when to switch it on (launch step) |
| F5 (**built Dec 31**) | **Returns is a tab inside Orders & Revenue**, not a menu line in the Two-person menu. | 03, 06 | Found by the tab, not by the menu | Add Returns as its own line in the Two-person daily menu (small change to the menu list) |
| F6 (**built Dec 31**) | **Stock per order is a box above the list** and needs the order number typed in; the list rows do not say which orders have taken their stock. | 03, 04 | One extra step per order | Show "Taken / Not taken" on each row (read-only column) |
| F7 | **Question boxes (Returns) are the browser's plain boxes**, so they cannot be screenshotted and look different on each device. | (text in `FIRST_MONTH_WORKFLOW_REHEARSAL_2026-12-29.md`) | Works, but plain | Keep; or an in-page panel later |
| F8 | **The dashboard cannot change an order's status**, and revenue counts "pending" orders. | 03 | Money view can differ from Shopify | Approve `drafts/84` (status follows Shopify) or add a status control (owner decision) |
| F9 | Employee Activity shows "No changes recorded yet" until something changes; per-record history is Space on the record, which is not discoverable on a phone (no hover). | 08 | History exists but is not obvious on a phone | A "History" link on each order row (owner decision) |
| F10 | Phone layout works: menu via ☰, New order, Stock per order, Returns and the manual page all fit without sideways scrolling. | 01, 02, 04, 06, 10 | None | — |
| F11 | **No lot field is asked anywhere on this route.** | 10 | Matches the owner's decision: no lots for now | — |

Priority for the first week (my recommendation, all optional and each small): F2, F3, F6, then F5. None is needed to start; F1 and F4 are already handled by the guide wording.
