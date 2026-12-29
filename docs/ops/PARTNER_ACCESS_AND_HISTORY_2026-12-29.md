# Partner access and record history (Dec 29, 2026): permissions matrix and routes review

Status: **the history scope is DECIDED, and the project record reports it already in place in production since Nov 25 (section 2c); everything else here is PROPOSED.** This page changes no account, role or switch. No account, role, session or switch was changed. Developed and tested only on a throwaway local database with made-up data.
Related: `FIRST_MONTH_OPERATIONS_PACK_2026-12-29.md` (section 6), `sql/drafts/62_*`, `sql/drafts/64_*`, `sql/local-test/people_levels_test.sh`, `sql/local-test/access_pause_existing_session_test.sh`, `ROLE_PERMISSION_MATRIX.md`.

## 1. What the owner asked (Dec 29)

- The partner should have almost equal day-to-day access: orders, inventory, support, finance and purchasing as the agreed role permits.
- She must **not** be able to shut the system down, demote, remove or lock out the owner, revoke his access, disconnect him, or change the protected primary administrator and the security and access settings.
- "My history" means the **record history** shown by the existing inspector (press Space on an order, lot or other item: who changed or created what). It does not mean private chats.
- **The history rule was decided on Dec 29** (section 5): she sees employees' changes but not his. Per `docs/PROJECT_RECORD.md` row T4 (the owner's second read-only look, Nov 25) production's `employee_activity` already leaves out owner entries for administrators and `employee_activity_people` leaves out owner accounts; the emergency account was confirmed, so its entries are hidden too. I could not re-verify that on Dec 29.

Boundaries that hold whatever the answer: the full audit trail is kept, current operational values are not changed, and a restricted dashboard role is an **application permission design**. It does not decide who owns the company, does not give the owner a guarantee against lawful company or platform recovery, and no legal ownership or authority is assumed here. Who may act for the company, and its current registration, tax and bank details, are documentary checks that have not been inspected.

## 2. Today (verified in code and local models; production policies are UNVERIFIED until Query D is run)

- The owner and an **Administrator** have the same database rights today (`is_owner_or_admin()` accepts both). An existing Administrator must not be used as the restricted partner role.
- Roles that exist in the database: owner, administrator, employee. The `manager` word and the four-level rules are drafts 62 and 64, not installed.
- Stock, purchasing, supplier and money writes are owner-or-administrator only; orders, tasks, returns, documents and inquiries are open to any active staff (Oct 7 matrix, with a local model).
- Switching an account off takes effect at the database on the very next request, even for a sign-in already open: the helper checks `is_active` and `deleted_at` every time. Shown on a throwaway database, 11 of 11 checks (`access_pause_existing_session_test.sh`). **Not shown:** the sign-in provider's own session lifetime, and production's own policy bodies.
- Draft 64 (tested locally, 93 of 93 checks) already refuses: touching an owner account, the emergency account, an agent account, changing or suspending your own account, and making anyone an owner.

## 2b. Recovered earlier decision (reconciled Dec 29; see `OWNER_DECISION_2026-11-24_ADMINISTRATOR_NEAR_OWNER.md`)

On Nov 24 the owner already decided: the partner keeps an **Administrator** account with almost owner power, except she must not shut the system down (System mode, owner-only on the page), must not read **the owner's own history** on Employee Activity, and must not do anything with the owner's accounts; she may add and approve people, release legal holds, restore backups, set the AI spend limit. Status of each piece: System mode owner-only is built on the page; "administrators do not see the owner's entries" (plan piece 4) is **decided but NOT BUILT** in code or drafts; a rule stopping an administrator from touching owner accounts is covered by FIX 2 (installed Oct 18) and draft 64 (not installed). A **People / New Employee page** with its helper program exists (`assets/views/he-people.js`, `edge-drafts/people-accounts`), behind the switch `he_people_page`, tested locally, not installed. So option **B** below is the Nov 24 intent; the Dec 29 question is whether that intent also covers the record inspector and exports, and whether it should be database-enforced. See `docs/handoff/FUNCTION_CATALOG.md` rows H-020, H-021, H-070, Z-001.

## 2c. Already decided on Nov 25 (found Dec 29 in `OWNER_PROTECTION_AND_PRIVATE_HISTORY.md`; read it before anything below)

That page (Part B) already records the boundary, and it matches the Dec 29 answer: **history entries made by an owner account (the owner and the emergency account) are shown to the owner only**; entries by administrators, managers, employees and agents are shown to the owner and administrators; the business records themselves keep their current values for everyone who may see them; **an administrator sees no trace of an owner entry, no "changed by the owner" line and no "N hidden" count** (owner decision, Nov 25); the underlying history is never deleted or rewritten. It also lists the paths and the production facts found by the owner's read-only look of Nov 25: the `audit_log` table is **owner-only** (live check Nov 24); `employee_activity` (3,467 characters) and `employee_activity_people` **run with raised rights and decide on their own who sees what**; `global_search` runs with the asker's rights; `list_my_sessions` answers for the asker. The planned fix is one added condition inside the two functions (leave out entries by an owner account unless the asker is an owner), kept exactly as they are otherwise, **after a second read-only look at their current text**. That second look **was done on Nov 25, and `PROJECT_RECORD.md` row T4 reports that the functions already behave as decided, so no draft was needed** (the emergency account was confirmed in the same look). So the rule is decided, documented and reported **done in production**; I could not re-verify it on Dec 29. The dated evidence in `OWNER_PROTECTION_AND_PRIVATE_HISTORY.md` (owner-run, read-only, Nov 25): the first look (about 2:50 pm Central) found the functions run with raised rights; the second look (about 4:14 pm) read their text: `employee_activity` answers only an **active owner or administrator** (an employee, even a manager, gets nothing), leaves out every entry whose author's account has the role owner, and shows only the history areas an administrator manages; search, filters, paging and the CSV all come from that one filtered answer; `employee_activity_people` leaves owner accounts out; and an evening look found one emergency account with the owner role, active, so its entries are hidden too. Drafts 68/69 (search path hardening) were installed on Nov 26. The text of the functions is summarised there, not copied, because the repository is public. Consequences for this page: (1) "both Owner accounts are mine" is already the rule (the owner's confirmation on Dec 29 matches); (2) my table's direct-table path (leak 1) is closed in production by the owner-only rule, and the real enforcement point is the two functions; (3) the "neutral gap marker" idea in leak 3 is **superseded** (and the Nov 25 look found the functions already do the main filtering): the decided rule is "nothing at all"; (4) because the functions run with raised rights, the fails-open trap in the local model (an invoker rule cannot read the owner's account row) does not apply to them; the local model still shows what the filter must check; (5) Part A of that page records that a suspended account's already-open page keeps its provider sign-in for up to about an hour, while the database refuses it at once (matches the local model).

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
| Add employee, change an employee's level | Yes | **Yes, from the start (owner, Dec 29), but only employees (and managers once that level exists): never an Administrator or an Owner. Nobody is stronger than the owner's account.** | No | People page + drafts 62/64 + helper are built and tested locally but **NOT INSTALLED**, so today nobody can add an account from the dashboard. Installing them is an owner step after review |
| Pause or switch off any account | Yes | Staff only, never the owner | No | Draft 64 (not installed); database refuses at once (local model) |
| Remove, demote, lock out or change the owner | **Nobody** (owner changes it himself) | **No** | No | Draft 64 refuses (local model) |
| Change the protected primary administrator, security and access settings, two-step sign-in | Yes | **No** | No | Not built as a separate rule |
| Shut the system down or change System mode, Feature Flags, agent switches | Yes | **No** | No | **Not enforced in the database**; some are only hidden |
| Revoke or end the owner's sessions | Yes | **No** | No | No rule today |
| Backups, restore, connections to outside services | Yes | **No** | No | Not enforced by the dashboard |
| Record history (inspector, activity page, exports) | Yes, all | **Employees', her own and agents' changes only; not the owner's** (decided; REPORTED in place since Nov 25, not re-verified Dec 29) | Nothing: the function answers only an active owner or administrator (Nov 25 look) | See sections 4 and 5 |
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

## 5. DECIDED (owner, Nov 25 and again Dec 29): "She can see employees' changes, but not mine." Reported in place; residual leaks to check

**The rule as recorded.** The partner role may open the record history (inspector, activity page, export) for changes made by **employees** (and herself, and automatic agents). Changes **authored by the primary owner** are not shown to that role. The complete audit trail is kept untouched, and no operational record value is changed or hidden: she still sees every current order, stock count and invoice.

**Actor scope to write into the rule (needs the owner to confirm the exact accounts):**

| Actor | Partner role sees their history? |
|---|---|
| Employees (and managers, once that level exists) | Yes |
| The partner herself | Yes (her own) |
| Automatic agents and database jobs (for example agents #4, #5, #6) | Yes, proposed, so automatic changes stay inspectable |
| The primary owner account | **No** |
| The emergency (break-glass) owner account | **No**, proposed (it is an owner identity) |
| Any other account holding the Owner role (the Dec 29 screen shows two Owner identities) | **Needs the owner's answer**: both count as "mine"? (proposed: both are hidden) |
| Other administrators | Needs the owner's answer (proposed: visible) |

**"Who is mine" is answered:** the owner account and the emergency (break-glass) owner account (Nov 25 decision, confirmed Dec 29; whether the Dec 29 screen's two Owner identities are exactly these two is still to be seen on the screen). **Fix on the answer to "who is mine":** the rule must key on a stable account identity plus role at the time of the change, not on a display name; role changes later must not re-expose or hide old entries.

**Leakage paths that could undermine the rule (all to be closed in the database, then tested):**

| # | Path | How the rule could leak | What closing it needs |
|---|---|---|---|
| 1 | The function `employee_activity()` and the table `audit_log` | If the table can be read directly (the local model lets any signed-in user), a filtered screen is bypassed by a direct query | Enforce in the database: restrict the function's rows and the table's read policy; production bodies are not in the repo (Query D) |
| 2 | Inspector, Employee Activity page, CSV export (20,000 rows), Home note, weekly report and search "people" index | Each calls the same function, but the people index and week report build counts and names from the rows; the people chips list every actor | Return the same filtered rows everywhere; filter `employee_activity_people()` too |
| 3 | **Mixed-actor records** | An employee's entry shows "before" values: the value the owner had set. The author is hidden but the earlier value, the time gap between entries and "missing" steps reveal that someone else changed it | Decide whether before-values from hidden authors may be shown (proposed: yes, they are business data she can already see on the record); show a neutral "changed by another account" gap marker or nothing (owner choice) |
| 4 | Row snapshots inside entries | Full old/new row copies can contain `updated_by`, `created_by`, `recorded_by` and similar columns that name the owner even inside an employee's entry | Mask those columns in the partner view, or hide the Raw tab for that role |
| 5 | Operational columns on the records themselves | Orders, batches, tasks, adjustments and notes carry "recorded by" fields on the live record (for example batch scans, `recorded_by`) | Not part of the audit trail; decide per table whether "who recorded this" is shown to her. The rule as decided hides history, not authorship fields on current records |
| 6 | Active Sessions, the Home "What administrators changed" note, owner-only Calendar | Show the owner's sign-ins and actions | Already owner-only by the Nov 24 decision; to be enforced in the database, not only hidden |
| 7 | Exports, saved CSV files and printouts | A file exported by the owner and shared carries everything | Procedure, not software: exports for her must be made from her own role |
| 8 | Backups, restore copies, provider consoles, Shopify | Contain full history regardless of any dashboard role | Outside the dashboard; the design must not claim otherwise |
| 9 | Timing and counts | Totals ("42 changes today") and pagination counts can reveal hidden entries | Count only visible rows for that role |
| 10 | Realtime updates or caches | A cached copy from before the rule | Re-test with a signed-in partner-role session on the throwaway model |

**Local model result (Dec 29, throwaway database, 19 of 19 checks: `sql/local-test/owner_history_hidden_model_test.sh`).** The rule is feasible but has four traps: (1) the obvious row rule that looks the actor up in the accounts table **fails open**, because the partner cannot read the owner's account row, so every row passes; (2) the working version needs a small checking function that may read the accounts table, an exception to the project's "invoker only" rule that needs its own review; (3) a row rule cannot remove the owner's account id from the row copies inside an employee's entry, so direct reads of the audit table must be closed and one reviewed read path used (leak 4); (4) the rule reads the actor's **current** role, so later role changes change what is hidden (storing the role in each entry when it is written would fix that but means changing production's audit function, whose body is not in the repository). The model hides entries by **owner-role actors** (both the primary and the emergency account), so it also hides the owner's entries from every other administrator and from employees, matching the Nov 24 decision; whether that is wanted is covered by the pending "which accounts are mine" answer.

**What is NOT being claimed:** that I re-verified production's behaviour on Dec 29. I wrongly wrote earlier that nothing was filtered and the rule was never built; the project record says otherwise (section 2c). What the Nov 25 look did not cover is listed above: owner ids inside row copies (leak 4), before-values and timing (leak 3), "recorded by" columns (leak 5), and direct reads beyond the two functions.

**To do (read-only, owner-run; nothing is changed):** re-run the owner's second read-only look to confirm the two functions still filter as reported and read their text for leaks 3 to 5; if a leak is found, draft and test a one-line fix on the throwaway model first (the model results below show what to check). The existing-session behaviour for a switched-off account is already modelled (`access_pause_existing_session_test.sh`, 11 of 11).

## 6. What remains (all optional; earlier plan superseded)

The earlier list in this section (draft a new partner role, filter the history, write Query D) is **superseded**: the partner uses her existing Administrator account, the history filter is reported done in production since Nov 25 (section 2c), and the owner has answered the open questions (the second Owner account is the emergency account; she may add employees, never stronger than the owner). What is left:

1. The owner may run the optional read-only re-check in section 7 to confirm the Nov 25 finding still holds.
2. Adding employees needs the People steps (drafts 62 and 64) and the account helper to be installed: a separate, reviewed, owner-run step; not started, not approved here.
3. Leaks 3 to 5 in section 5 (before-values, owner ids in row copies, "recorded by" columns) were not covered by the Nov 25 look; they matter only if the owner wants them closed.

Not done: any change to anyone's access or to production.

## 7. Optional read-only re-check for the owner (changes nothing; run only when convenient)

Purpose: confirm the Nov 25 finding still holds, without anyone reading history entries. It reads only function properties and account counts, no names, emails or business data. Paste into Supabase SQL Editor, press Run, send a screenshot of the result.

```sql
-- READ ONLY. Changes nothing. (1) how the four history functions run, and the length of their text
select p.proname as function_name,
       p.prosecdef as runs_with_raised_rights,
       length(pg_get_functiondef(p.oid)) as text_length
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('employee_activity', 'employee_activity_people', 'global_search', 'list_my_sessions')
order by 1;

-- READ ONLY. Changes nothing. (2) how many accounts have each role, and which are the emergency account
select role::text as role, is_active, is_break_glass, count(*) as accounts
from public.profiles
where deleted_at is null
group by 1, 2, 3
order by 1, 2, 3;
```

What the result means: on Nov 25 the lengths were 3,467 (`employee_activity`), 816 (`employee_activity_people`), 957 (`global_search`) and 602 (`list_my_sessions`), with the first, second and fourth running with raised rights. Drafts 68/69 (Nov 26) changed only a setting, so the lengths should be about the same. **If a length is different, the function was changed after Nov 25; tell Claude and the text will be read again before anyone relies on the rule.** For the accounts: expect exactly one `owner` row with the emergency mark on and one `owner` row without it (or the owner accounts you know of); any other account with the owner role should be explained. The partner's Administrator account should show as `administrator`.
