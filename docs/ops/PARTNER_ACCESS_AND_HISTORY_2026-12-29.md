# Partner access and record history (Dec 29, 2026): permissions matrix and routes review

Status: **PROPOSED · OWNER DECISION REQUIRED.** Nothing here is built, installed, granted or enforced. No account, role, session or switch was changed. Developed and tested only on a throwaway local database with made-up data.
Related: `FIRST_MONTH_OPERATIONS_PACK_2026-12-29.md` (section 6), `sql/drafts/62_*`, `sql/drafts/64_*`, `sql/local-test/people_levels_test.sh`, `sql/local-test/access_pause_existing_session_test.sh`, `ROLE_PERMISSION_MATRIX.md`.

## 1. What the owner asked (Dec 29)

- The partner should have almost equal day-to-day access: orders, inventory, support, finance and purchasing as the agreed role permits.
- She must **not** be able to shut the system down, demote, remove or lock out the owner, revoke his access, disconnect him, or change the protected primary administrator and the security and access settings.
- "My history" means the **record history** shown by the existing inspector (press Space on an order, lot or other item: who changed or created what). It does not mean private chats.
- **The exact rule is not settled** (see the question in section 5). Nothing is filtered or hidden until it is.

Boundaries that hold whatever the answer: the full audit trail is kept, current operational values are not changed, and a restricted dashboard role is an **application permission design**. It does not decide who owns the company, does not give the owner a guarantee against lawful company or platform recovery, and no legal ownership or authority is assumed here. Whether the owner is formally part of the company, and its current registration, tax and bank details, are documentary checks that have not been inspected.

## 2. Today (verified in code and local models; production policies are UNVERIFIED until Query D is run)

- The owner and an **Administrator** have the same database rights today (`is_owner_or_admin()` accepts both). An existing Administrator must not be used as the restricted partner role.
- Roles that exist in the database: owner, administrator, employee. The `manager` word and the four-level rules are drafts 62 and 64, not installed.
- Stock, purchasing, supplier and money writes are owner-or-administrator only; orders, tasks, returns, documents and inquiries are open to any active staff (Oct 7 matrix, with a local model).
- Switching an account off takes effect at the database on the very next request, even for a sign-in already open: the helper checks `is_active` and `deleted_at` every time. Shown on a throwaway database, 11 of 11 checks (`access_pause_existing_session_test.sh`). **Not shown:** the sign-in provider's own session lifetime, and production's own policy bodies.
- Draft 64 (tested locally, 93 of 93 checks) already refuses: touching an owner account, the emergency account, an agent account, changing or suspending your own account, and making anyone an owner.

## 3. Permissions matrix (PROPOSED)

Columns: **Owner** = the protected primary administrator; **Partner** = proposed restricted role; **Staff** = ordinary employee. "Enforced?" says what exists today.

| Capability | Owner | Partner | Staff | Enforced today? |
|---|---|---|---|---|
| Orders: view, enter, correct, returns | Yes | Yes | Yes | Yes (any active staff) |
| Pick, pack, ship, shipment records | Yes | Yes | Yes | Yes (any active staff) |
| Customer questions, tasks, documents | Yes | Yes | Yes | Yes |
| Inventory: view | Yes | Yes | Yes | Yes |
| Inventory and stock changes, receiving, adjustments | Yes | Yes (agreed) | No | Owner or Administrator only. **A partner role needs new rules.** |
| Purchasing, suppliers, purchase orders | Yes | Yes (agreed) | Read only | Same gap |
| Finance: expenses, accounting, tax records | Yes | Yes (agreed) | No | Same gap |
| Quality, recalls, adverse events, legal holds | Yes | Yes | By task | Owner/Administrator write today |
| Add employee, change an employee's level | Yes | **No** (first month) | No | Draft 64 (not installed) |
| Pause or switch off any account | Yes | Staff only, never the owner | No | Draft 64 (not installed); database refuses at once (local model) |
| Remove, demote, lock out or change the owner | **Nobody** (owner changes it himself) | **No** | No | Draft 64 refuses (local model) |
| Change the protected primary administrator, security and access settings, two-step sign-in | Yes | **No** | No | Not built as a separate rule |
| Shut the system down or change System mode, Feature Flags, agent switches | Yes | **No** | No | **Not enforced in the database**; some are only hidden |
| Revoke or end the owner's sessions | Yes | **No** | No | No rule today |
| Backups, restore, connections to outside services | Yes | **No** | No | Not enforced by the dashboard |
| Record history (inspector, activity page, exports) | Yes, all | **OPEN QUESTION** | See question | See section 4 |
| Audit trail itself | Complete, never edited or deleted | Same | Same | Written by a database trigger; nobody edits it |

Not a permission but a promise: no role change deletes, hides or rewrites a record. Operational values stay as they are.

## 4. Every route to history, and what would have to change (nothing is changed yet)

If history were ever restricted, hiding a screen is not enough. These are all the ways to the same data, found by reading the code:

| # | Route | What it is | Where it lives |
|---|---|---|---|
| 1 | **Record inspector** (Space, or "View history") | Full change history of one record, read page by page | `openInspectorFor` in `assets/owner-login-app.js`, calls `employee_activity` |
| 2 | **Employee Activity page** (the audit log) | All changes with person, role, area, action, filters | `assets/app/he-audit.js`, same function |
| 3 | **Activity export (CSV)** | Up to 20,000 changes with names, account numbers and what changed | `exportActivityCsv` |
| 4 | **Home note "What administrators changed"** | Owner-only summary, same data | `loadAdminChanges`, only for the owner role |
| 5 | **Search and the "people" summaries** (weekly report, daily summary) | Activity rows feed the people index and reports | `HE.reports` week report, people index |
| 6 | **The database function** `employee_activity(...)` | The one source behind routes 1 to 5. Its own access check is **not in the repository** (only its search path is, draft 68) | Production only. UNVERIFIED. |
| 7 | **The `audit_log` table itself** | In the local model any signed-in person can read it directly; production's policy is UNVERIFIED | Query D |
| 8 | **Backups and restore copies** | Contain the full table | Outside the dashboard |
| 9 | **The provider consoles** (database, hosting, Shopify) | Whoever holds those accounts can read everything | Outside the dashboard |

**What this means:** a real restriction would have to be enforced inside the database (the function in route 6 and the policy in route 7), with routes 1 to 5 then simply returning less. A hidden menu entry would leave routes 6 and 7 open. Routes 8 and 9 are not controlled by any dashboard role, and the design must not pretend otherwise.

## 5. The exact question for the owner (one, plain)

When you say the partner should not see "your history", which of these do you want?

- **A (suggested):** everyone with access can see the history of the business records (orders, stock, invoices), including the owner's changes, so each person is accountable for what they did; only the **sign-in and session history** and the owner-only security pages are owner-only.
- **B:** the partner can see what **employees** did, but not what **you** did.
- **C:** only the owner (the primary administrator) can open the record history at all.

Each has a cost: B and C make the partner unable to see why a record changed, which matters if she is asked to approve money or stock decisions, and they need a database change plus a review before anything live. Whichever you choose, the audit trail itself stays complete and nothing is deleted.

## 6. What can be done now, without that answer (all local)

1. Keep the matrix above as the review document. 2. Keep the two local test scripts green. 3. Draft, but do not install, the database rules for a partner role (a fifth level, or the manager level with explicit limits), test them on the throwaway copy, and have them reviewed separately before any live step. 4. Write the Query D listing the owner would run read-only to learn the real policy on `audit_log` and the function in route 6.

Not done, and not to be done without the answer: actor-based filtering of history, hiding any history, changing anyone's access.
