# First-month operations pack (Dec 29, 2026): two people, Shopify and direct sales

Status update (Dec 29-30, night): the branch described here was later **pushed to GitHub as a backup** (owner approval; not merged, not deployed) and **passed GitHub CI** on commit `1fd49109`; older statements below that say "local" describe where each change was first made. See `docs/handoff/TEST_STATUS.md` for the dated record.

Status: **CURRENT** for what is in this branch; **PROPOSED** where marked. Nothing here is installed, switched on or deployed; the branch is pushed as a backup and is not merged.
Authority: the owner's Dec 29 instruction to start bounded pre-Jan-3 development. First-month users: the owner and the partner. Sales: Shopify and local-store/direct from the start. Lab and partner product facts are expected after Jan 3, 2027; that is **not** a launch date. Selling figures are provisional test figures and are kept out of the repository.
Related: `LAUNCH_READINESS_MATRIX.md`, `LAUNCH_CRITICAL_CHECKLIST.md`, `OPERATIONS_ASSURANCE_AUDIT_2026-12-09.md`, `REVENUE_REPORTING_PROPOSAL_2026-11-29.md`, `CUSTOMER_MESSAGING_MAP.md`, `sql/drafts/62_*`, `sql/drafts/64_*`.

## 1. What this batch changed (all behind nothing live; all reversible)

| # | Change | Where | Live effect if merged |
|---|---|---|---|
| 1 | **New order** button on Orders & Revenue, linking to the existing Manual Order Entry page, with plain wording: separate page, may ask you to sign in, records the order only, stock is not taken while "Stock per order" is OFF, enter each sale in one place | `owner-login.html`, `assets/owner-login.css` | A visible link and text. Nothing is written, nothing is switched. |
| 2 | **Two-person daily** menu: a 4th choice in the existing menu picker (Feature Flags, Menu). Home, Orders (with Returns), Inventory, Customer Inquiries, Tasks first; Quality, Recalls, Adverse Events, Documents one click away; Employee Activity, Active Sessions, Backups & Printouts, Business Continuity together under Admin | `assets/views/he-menu-layouts.js` | **None by default**: the default stays layout 1. Someone chooses it in the picker; choosing "Today's menu" or another layout undoes it. |
| 3 | **Dated, hand-set statuses.** Business Continuity says every status is set by hand and not monitored; each row shows the date and age and says it is not proof of a problem or of a working service. The calendar's last real sync is flagged when over 7 days old ("an empty calendar is not proof of no events"); no sync recorded says "freshness is unknown" | `owner-login.html`, `assets/owner-login-app.js` (Business Continuity only) | Wording only. No status is changed and no old alert or note is cleared. |
| 4 | **Accounting wording.** Says it is an estimate, not cash received, not a complete ledger; partial refunds are still counted in full; Real profit is a different calculation; neither rule is accountant-approved; Invoice preview is made-up examples and cannot record a payment | `owner-login.html` | Wording only. No calculation changed. |

Not done in this batch (deliberately): a clearer name for "Employee Activity" (it would touch many tests and a label that your own Dec 29 reading already identifies as the audit log; proposed, see section 7), the Orders "alert age" for the old Home alerts (see section 4), and anything that installs or enables a switch.

## 2. Readiness matrix: built / installed / enabled / tested / blocked

Evidence labels: **LOCAL** = in this branch or on `main` and tested locally; **OWNER SCREEN** = the owner's own reading of the live dashboard on Dec 29; **DEC 2** = owner-run production evidence from Dec 2; **UNVERIFIED**.

| Area | Built | Installed in production | Enabled | Tested end to end | Blocked on |
|---|---|---|---|---|---|
| Manual order entry | Yes (`manual-order-entry.html`, retry-safe) | n/a (page) | Live page; now reachable from Orders | Local tests only | Stock is not taken by it (see /76 below); no field for a Shopify order number (section 5) |
| Stock per order (/76) | Yes | **Installed, OFF** (Dec 2) | No | Throwaway-database rehearsal only | Owner decision and a rehearsal before switching on |
| Atomic stock functions (/10, /19) | Yes | **Installed, all OFF** (Dec 2) | No | Throwaway-database only | Same |
| Batch per order (/54) | Yes (screen code and SQL) | **Not installed** | No | Local throwaway database only | Owner decision whether needed on day one; printed batch stickers |
| Tax rates (/46), invoice payments (/32), saved money differences (/42), deliveries and supplier returns (/40) | Yes | **Not installed** | No | Local throwaway database only | Owner decisions; accountant on rules |
| People levels (/62, /64) | Yes (drafts) | **Not installed** | No | Local only | Security review (section 6) |
| Shopify order import (path B) | Written | **Not installed**; Order Sync OFF | No | Simulator only | Store, app, secrets, a real test order. **Not ready.** |
| Agents #4 and #5 | Yes | Yes | **Enabled** and do real customer-linking and shipment-record work (OWNER SCREEN, Dec 29) | Last runs Dec 28-29, success (OWNER SCREEN) | Nothing; keep watching |
| Agent #6 | Yes | Yes | Runs as a **dry run with no email provider connected** (OWNER SCREEN) | Same | Only #6 is dry-run. Do not describe #4 or #5 that way. |
| Agents #2, #3, #7, #8 | Yes | n/a | **Unknown**; screen says the switch is not enforced (OWNER SCREEN) | No | Not proven off or on |
| Backups | Nightly job (reported) | Reported | UNKNOWN on the live Backups page (OWNER SCREEN); recaps reach Dec 28 | Restore drill into a throwaway project, Dec 6 | Current backup proof; Storage files and Auth settings not covered |
| Returns | Yes | Yes | Yes | Local tests | **Full order-line quantity only; no partial units** (OWNER SCREEN). See section 5. |

Whether the Shopify store exists, payments are verified and tax is registered is **UNVERIFIED** from the repository.

## 3. Current CI and test evidence (no all-green claim)

- `main` is at `9505124d` (PR #224, Dec 8). The only workflow runs on `main` are GitHub Pages "build" and "deploy".
- The browser suite runs on pull requests only. The last merged **code** PR with all six browser shards green was **#217 (Dec 5)**. PRs #218 to #224 were docs-only, so the browser and database suites were skipped by design.
- The local database suite never runs on GitHub (skipped by design); it needs a throwaway local PostgreSQL.
- "Screenshots (informational)" is often red by design.
- The 20 unpushed commits on `claude/mid-jan-launch-pack` have never been through CI.
- This batch's own test results are in the hand-over message, with the exact commands.

## 4. Old alerts and manual statuses: how to read them

- Home alerts such as a Sep 27 deletion alert saying "last 60 minutes" and a Nov 27 overnight-changes alert are **old records**. Their wording was written when they were raised. Read them as history. Nothing in this batch clears, acknowledges or edits any of them. I did not find the source of that "last 60 minutes" wording in the dashboard program, so whether it is stored text is **UNVERIFIED**.
- **Proposed (not built):** show "raised on <date>" beside every alert so an old one cannot read as new.
- Business Continuity statuses are typed by a person. The one Degraded row (GitHub Actions) carries a Sep 19 note about minutes resetting on Oct 1; it is not evidence of a current outage.
- An agent whose switch is "NOT ENFORCED" or whose state is Unknown is **not** healthy and **not** stopped.

## 5. Stock, refunds, returns and double entry (rules for the first month)

Four different events. Never treat one as another.

| Event | Means | Stock |
|---|---|---|
| Cancellation | Order cancelled | Not automatic. Press "give back" once only if the bottles are still yours and saleable. |
| Refund | Money returned | **No stock effect.** A refund does not mean the bottle came back or can be sold. |
| Physical return | Bottle arrives and is inspected | Record it on Returns with its condition and what happens next. Only a saleable result goes back to saleable stock. |
| Damaged or quarantined | Not saleable or on hold | Never goes back to saleable stock. |

Never use "give back" and a Return for the same bottle.

**Entering Shopify sales by hand, then turning import on later.** The manual form has no Shopify order number field (its `order_number` is saved empty), and the import saves each order once by its Shopify number. So an order typed by hand and the same order imported later would look like two orders. Until this is rehearsed on a throwaway copy:
1. Keep Shopify Order Sync **OFF** while Shopify sales are copied in by hand.
2. Write the cut-over point down (the first Shopify order number that will come in by import) and never back-fill older orders by import.
3. **BUILT LOCALLY (owner said yes, Dec 29; not live):** the manual page has a fifth sale type, "Shopify (by hand)", with a required Shopify order number (digits, a leading # is dropped), saved in the Shopify-id column with channel shopify. The page's own automatic order number and its retry recovery are untouched; other sale types save exactly what they saved before; the same Shopify number cannot be entered twice. **Evidence and CORRECTION (Dec 29, late):** 49 manual-page specs passed. The earlier local database result ("a copy carrying the number is skipped by the import, stock once") used the same number for Shopify's internal id and for the displayed order number, which is never true; **with realistic ids the import does NOT recognise the copy** (two orders, stock twice). The fix is a proposed database step `drafts/84` (finds the copy by the displayed number, links it, then only the status follows; 85 local checks): see `FIRST_MONTH_MANUAL_COPY_FIX_2026-12-29.md`. **Until it is installed, keep Shopify Order Sync OFF** and reconcile by hand (`TWO_PERSON_DAILY_GUIDE_2026-12-29.md` step 9). Nothing is live until the owner merges and approves. Hand-typed Shopify sales entered **before** this change have no number and are not matched: note them down before the import is ever switched on.

**Returns, wholesale partial returns (PROPOSED safe exception).** Returns takes a whole order line only. For a wholesale partial return in the first month: (a) do not edit the original line or invent a negative line; (b) record the physical return on Returns only for a full line, otherwise keep it as a reminder (Home, "Add a reminder…"; the dashboard cannot create Tasks) with the order number, units, condition and photo reference; (c) inspect the units; only units judged saleable go back through an Inventory adjustment with a written reason; damaged or doubtful units stay out of saleable stock; (d) handle the money in Shopify or by the owner's decision, never by this task; (e) a dashboard feature for partial units is **OWNER DECISION REQUIRED** and would need its own review.

## 6. Staff access: design review of the existing People drafts (PROPOSED; nothing installed or granted)

What the drafts already do (`62`, `64`): add a "manager" level (62 adds the word, grants nothing); 64 adds four levels, owner-only for the emergency mark, administrators and managers may look after accounts **below** their level, nobody changes or suspends themselves, "suspend" switches an account off and "remove" marks it removed without deleting anything, and everything is recorded in the existing audit log. A sign-in itself is created by a separate small helper at the provider, in a later step. Rollbacks are 63 and 65.

Gaps found while reading them (all **OWNER DECISION or SECURITY REVIEW REQUIRED**):
1. **An access pause must also end existing sign-ins.** The drafts switch the account off in the database, which the database's own checks (for example `is_active_staff()`) can refuse on the next request. They do not by themselves end a session that is already open, and the dashboard's System mode explicitly does not revoke sessions. Whether every protected table and function refuses a suspended account **immediately** has to be proven on a throwaway copy, including for an owner-or-administrator check, before anything relies on it. `people_allow()` mentions ending an account's sessions, but that is a question to a helper program that does not exist yet.
2. **Administrator equals owner today** (`is_owner_or_admin()`). A partner given that level would have owner-level rights. Do not treat it as restricted. A partner role (for example the manager level) needs a written list of what she may and may not do, then a check against the real policies (Query D has never been run).
3. **Add employee** should be owner-only, with a separate named account per person and the smallest rights; it creates no access by itself.
4. **Hide vs enforce.** Hiding "staff administration" from daily navigation is only a menu choice (layout 4 already groups it under Admin). It is not a control. The Pause must be enforced in the database; a button that only hides things is not acceptable and was not built.
5. **Employee Activity is the audit log**, not onboarding. Keep it available whatever is hidden. A clearer label ("Activity history") is proposed, not applied.
6. The screen shows two Owner identities and one Administrator. Which accounts they are, and who owns each, must be reconciled with the owner before the partner is added.

Smallest next step (local only, needs a separate review before any live install): write a throwaway-database test that suspends an account and proves every protected read and write is refused, including with a token issued before the suspension.

## 7. Stop and recovery runbook (there is no single "stop everything")

In increasing scope. Nothing here is automatic and nothing was run.

1. **Stop order import only:** Shopify Order Sync switch OFF (Feature Flags). It does not stop manual entry, other agents, sending jobs or any account.
2. **System mode** (Feature Flags): Limited AI / No AI pauses AI agents (Agent #7 best effort); Emergency also switches Shopify Order Sync off and shows a banner to everyone. Rule-based agents #1, #4, #5, #6 keep running. The page itself says it does not revoke sessions or disable logins.
3. **One person or device:** Active Sessions ends one session at a time.
4. **Stop all writes by one account:** only removing or deactivating that account in the provider's console does this. The written steps do not exist yet. (Gap.)
5. **Agents:** each agent has its own switch on AI Agent Activity. "Switch NOT ENFORCED" means the switch is not proof it is stopped.
6. **Customer messages:** the dashboard sends none. Whether a separate "Customer Notification Agent" in the private backups repository sends anything is UNVERIFIED; the disable steps are in `CUSTOMER_MESSAGING_MAP.md`. Shopify's own emails and checkout are stopped in Shopify.
7. **Recovery:** roll back a code change by re-merging the previous commit (each PR carries its own rollback). Database steps have rollback drafts (for example 11, 20, 55, 63, 65, 77). A restore uses the Dec 6 drill steps; its known gaps are Storage files, Auth settings, secrets, Edge Functions and a sign-in test of the restored copy.

## 8. Owner approval checklist (each item is a separate question; this pack approves none of them)

Before **anything live**: show the owner the tested change, its risks and its rollback, and wait. Nothing below happens without a written yes.
- [ ] Merge this batch (a pull request has not been opened).
- [ ] Choose the "Two-person daily" menu for both users (a menu choice, undone in the picker).
- [ ] Install /76 or /10 and /19 switches on for a rehearsal on a **throwaway copy** first.
- [ ] Decide whether /54 (batch per order) is needed on day one.
- [ ] Decide on the optional Shopify order number field on the manual form.
- [ ] **Partner adds employees from the start (owner decision, Dec 29: yes, never stronger than the owner):** review and install the People steps (drafts 62 and 64) and deploy the account helper (`edge-drafts/people-accounts`), each as its own owner-approved step. The existing Administrator account is the partner's role; the drafts already stop an Administrator from creating or changing an Administrator or an Owner. Check the session-ending gap (an open page keeps its provider sign-in for up to about an hour; the database refuses a switched-off account at once).
- [ ] Decide the partial-return exception above or a future feature.
- [ ] Accountant: revenue and refund rule (see `REVENUE_REPORTING_PROPOSAL_2026-11-29.md`).
- [ ] Resolve the Customer Notification question.
- [ ] Reconcile the two Owner identities and the Administrator.

## 9. After Jan 3 (needs product or terms facts; not started)

Lab: delivery and production dates, quote validity, final ingredient lists, batch and lot codes, allergen statements, wording the owner may use. Partner: store setup, access, her role. Opening minimum, case size, shipping, taxes, saleable stock and delivery stay unconfirmed. Selling figures stay provisional test figures.

## 10. Test scenarios prepared (designs; to run on a throwaway local database, never production)

1. Manual copy then import of the same Shopify order: expect one order, one stock take; today expect **two** unless the cut-over rule is followed (documents the known gap).
2. Same import twice; the same manual order retried after a lost reply: expect one order (retry fingerprint and Shopify id).
3. Two stock changes at once on the same lot: expect no negative and no lost update.
4. Refund without return: no stock change. Return with saleable result: restock once. Return marked damaged: no saleable stock. A second give-back: refused.
5. Batch per order (/54): record a batch, record the same batch again (adds to the count), a wrong scan voided with a reason, then list every order that got a batch.
6. Suspend an account: every protected read and write refused, including with an older token.

Scenarios 1 to 5 exist partly in earlier local suites (`duplicate-import-ext21`, `failure-recovery-ext21`, the returns and batch tests); scenario 6 is new and not written.
