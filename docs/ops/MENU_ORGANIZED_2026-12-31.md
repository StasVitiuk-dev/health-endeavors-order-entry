# The Two-person daily menu, organised (Dec 31, 2026)

Status: **BUILT LOCALLY, tested, NOT merged** (development only; nothing installed, deployed or switched). Owner request of Dec 31. Existing pages only: no new module, no new page, no switch changed, nothing removed.

## What you see

Pick it under Feature Flags, then Menu: **4. Two-person daily**. The menu you had before is still there as **4a. Two-person daily (earlier version)**, and "Today's menu" (every page on its own line) is unchanged.

| Part | Lines | Folded? |
|---|---|---|
| **Daily** | Needs Your Attention (Home), Orders & Revenue, Inventory, Customer questions (opens Customer Inquiries), Expenses, Returns | no, always shown |
| **Business records** | Suppliers, Purchase Orders, Documents, Procedures (SOPs), Calendar | yes |
| **Reports** | Daily Summary (with Report History as its second button), Accounting (with Tax Records), Backups & Printouts (shown only when its switch is on) | yes |
| **Quality & issues** | Quality Control, Incidents, Evidence Locker, Adverse Event Reports, Recalls, Legal Holds | yes |
| **Settings & security** | Feature Flags (with Business Rules and Feature Requests), Employee Activity (with Active Sessions), Approval Queue (with Tasks), People (when its switch is on), AI Agent Activity, Business Continuity | yes |

- **New order, Select order, stock and packing slips stay on the Orders page** (the New order link, the Select order button, Stock per order and the slip buttons). They have no menu line of their own.
- **Folded groups still show their counts.** A folded group shows the total of everything inside it on its heading (for example the open tasks on "Settings & security"); open it and the counts sit on the lines. Search still looks through every page, and a link to a page inside a folded group opens the group.
- **Preview screens:** the 73 preview screens (Sales & Growth 54, Marketing 10, Customer Accounts 4, Wholesale Portal 5) are unchanged: they appear only when their own switch is on, each in its own folded group, now with a small **Preview** tag. "Today's menu" shows them too, with the same tag.
- Folded group headings are now a proper tap size (36 px high; they were 15 px), in every menu.

## Decisions for you (small; nothing blocks)

1. **Tasks** was not in your list. I put it as the second button of Approval Queue (as in the earlier menu). Say if you want it on its own line in Daily.
2. **Backups & Printouts** is one page. You listed weekly printouts under Reports and backup/continuity under Settings: it sits under **Reports**, and Business Continuity sits under Settings & security.
3. **AI Agent Activity** and **Feature Requests** were not named: they sit in Settings & security.

## What is unchanged on purpose

Who can open which page and what they can change (the database decides, as before); history privacy; Audit, Backups and Employee Activity keep operating (only their menu position moved); every shared switch; every function. The menu choice is kept per browser and, when the shared settings step is installed, saved for every device by the owner or an administrator only.

## Tests

`tests/specs/menu-organized-ops6.spec.js` (no browser: structure, nothing lost incl. all 73 preview screens, "4a" equals the old menu; in the page at 390 and 1100: first look, keyboard Enter/Space, every page reachable, direct links into folded groups, Back/Forward, counts on folded headings, search and the way back, 73 preview screens tagged, an employee sees the same menu and nothing is written, no sideways scroll). The older menu specs now test the earlier version as layout `e`. Results: `docs/handoff/TEST_STATUS.md` (Batch 6). Pictures: before and after at 390 and 1100 in the screenshot package.

## Rollback

Choose **4a. Two-person daily (earlier version)** or "Today's menu" in the picker (no code change). To remove the code: revert the OPS6 changes in `assets/views/he-menu-layouts.js` (layout `d` back to the content now in `e`, then delete `e`), the Preview tag and folded-group lines in `assets/owner-login-app.js`, `preview: true` in `assets/app/he-config.js`, and the `.previewTag`/`.groupToggle` lines in `assets/owner-login.css`.

## Known limits

Local only; not seen on the live site. The menu names "Customer questions" for the page that is still titled Customer Inquiries. Opening a page from a folded group on a phone works the same as before (the menu closes).
