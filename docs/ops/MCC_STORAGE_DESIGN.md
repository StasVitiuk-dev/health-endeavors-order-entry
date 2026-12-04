# Marketing Command Center: how it would be saved later (design, nothing built)

Status: **PROPOSED** · written Dec 4, 2026 · answers decision **G12** ("where the trail is stored") in `MCC_HANDOFF_CHECKLIST.md`.
This page is a design to review. **No table, SQL file, setting or code was created, and nothing is stored today.**
Today the preview pages keep everything in the open browser tab and lose it on reload (made-up data only).

## 1. Why a design first, not SQL

The repository's database drafts (`docs/ops/sql/drafts/`) are written for one approved change at a time, with a
manifest entry, a local throwaway-database test and a rollback. Writing SQL before the owner decides *where* things
live would lock in choices that are the owner's (`OWNER DECISION REQUIRED` below). Once the questions in section 7
are answered, the SQL, its test and its rollback are a small, mechanical follow-up (section 8).

## 2. What would be saved, and what never would

| Saved (proposed) | Source in the preview code | Why save it |
|---|---|---|
| **Audit trail** | `he-mcc-audit.js`: one line for every allowed *and* refused action (when, who, role, action, target, result, code, short detail) | So "who approved what, and who was refused" survives a reload and cannot be edited |
| **Drafts and approvals** | `he-mcc-queue.js`: a draft (kind, status, text, which facts were missing), and its approval (who, when, fingerprint of the exact text approved) | So work is not lost, and an approval can never silently apply to changed text |
| **Switch and kill-switch state** | `he-mcc-governance.js` / `he-mcc-registry.js`: page switch, global kill, each helper's state (OFF / ON drafts only / PAUSED / KILLED), who changed it, when | So "OFF" and "killed" survive a reload and a stop cannot be undone by refreshing |
| **Launch-gate and owner-decision answers** | `he-mcc-readiness.js` (G01–G20), `he-wp-decisions.js` (D01–D23): status, the owner's note, who, when | So decisions are written down once, with evidence |

**Never saved (by design, unchanged):** real customer data, e-mail addresses, health information, payment or card
data, passwords, API keys or any secret, provider tokens, wholesale prices, product claims the owner has not
approved. The preview engines already refuse sensitive text in notes; storage must keep that refusal. Customer
Accounts (CA) saves **nothing**: Shopify stays the source of truth. Wholesale invitations and applications are **not
designed here** because where they live depends on decisions D04, D05 and D01 (section 6).

## 3. Proposed tables (names are placeholders)

All four are new, empty on install, and prefixed `mkt_` so they can never be confused with the shop's own tables.

1. `mkt_audit`: **append-only**. Columns: id, sequence number, `at` (the database's clock, not the browser's), actor id,
   role at the time, action, target, outcome (`ALLOWED` / `DENIED` / `INFO` / `FAILED`), code, short detail (length
   capped, no free text from customers), `prev_hash`, `hash`.
2. `mkt_drafts`: one row per draft: id, kind, status, the draft text, the list of missing facts, created/updated
   stamps, who asked for it, and the approval (approved by, approved at, **fingerprint of the approved text**).
3. `mkt_controls`: one row per switch (page, global kill, each helper): state, changed by, changed at, reason.
4. `mkt_decisions`: one row per launch gate or owner decision: id, status, the owner's note (length-capped), who, when.

## 4. Rules the database itself would enforce (not only the page)

The preview pages are the *first* line of defence; storage must not depend on them.

* **No edit, no delete on the audit trail.** Updates and deletes are refused for every role, the owner included. A
  correction is a new line that points at the old one.
* **A real fingerprint.** The preview's chain uses a small non-cryptographic fingerprint (the code says so in its first
  lines). Stored lines would be chained with SHA-256, computed **by the database** on insert, so a client cannot supply
  its own hash; a "verify the chain" function recomputes it.
* **The database's clock** stamps every line, never the browser's.
* **Approval is bound to the text.** The fingerprint of the approved text is stored with the approval; a changed text
  voids it (as the preview already does). Approving needs the owner role, checked by the database.
* **Approved never means sent.** There is no "sent", "published" or "spent" status anywhere in the design, matching the
  preview. If the owner later wants one, that is a separate decision (see section 7).
* **Role check inside the database** (the repository's existing helper functions for owner / administrator / active
  staff), with row-level security on, nothing for the anonymous visitor, and no direct table writes from the page:
  writes go through small functions that apply the same rules as the preview engines. SECURITY INVOKER, as the
  project rule says.
* **Who can do and see what:** exactly the roles table in `MCC_OWNER_GUIDE.md` section 4 (owner, administrator, manager,
  employee, AI helper), checked again by the database. In particular only the owner approves or enables a helper, and
  an AI helper can only draft or flag. Whether managers and employees may *read the audit trail* is not decided in the
  preview beyond what its pages show today; the owner chooses (section 7, question 5).
* **Kill switch honoured server-side:** when the global kill is on, every write function refuses (except the owner
  lifting it), exactly like the engines.

## 5. Retention and privacy (OWNER DECISION REQUIRED)

* How long to keep audit lines. Proposal: keep them for the life of the business (they are small and hold no customer
  data); the owner may prefer a fixed period agreed with the accountant or lawyer.
* Drafts hold marketing text only. Proposal: archive (never hard-delete) rejected and finished drafts after a period
  the owner picks.
* Backups: the new tables would be covered by the existing backup routine only if the owner adds them to it; this must
  be decided and tested before any real use.

## 6. What is deliberately left out

* **Wholesale invitations and applications.** The handwritten four-digit codes, their rate limits and the "gate" are
  meant to run on the **website host**, not in the dashboard (D05). Whether their ledger is kept in this database or
  by the website's own store, and whether Shopify B2B is available on the owner's plan (D01), are open. Saving them
  here first would be guessing.
* **Customer Accounts.** Nothing saved; Shopify is the source of truth and the dashboard only reads masked fixtures
  (made-up data) today.
* **Any connection to a provider** (e-mail, ads, analytics). Out of scope until G05–G09.

## 7. Questions only the owner can answer (OWNER DECISION REQUIRED)

1. **Where is it stored?** (a) In the existing production database, in new `mkt_` tables, behind the same sign-in the
   dashboard already uses; (b) a separate, new database project for marketing (more separation, more cost and upkeep);
   (c) not stored at all for now (keep the preview as a rehearsal only). *Recommendation: (c) until the launch gates
   G01–G03 are decided, then (a); (b) only if the owner wants marketing fully separated from orders and money.*
2. **Retention** (section 5).
3. **Backups:** include the new tables in the backup routine? (Recommended: yes, before any real use.)
4. **Does the owner ever want a recorded "sent / published" status?** Today the design says no: a person does the
   action by hand elsewhere and marks it done.
5. **Who may read the saved audit trail** besides the owner and administrators (managers? nobody else?). The preview
   shows it to the owner and administrators only.

## 8. What would happen after the owner answers

1. One reviewed draft SQL file for the chosen option, with its manifest entry, a rollback file and a local test on a
   throwaway database (never the live one), following the repository's existing database-draft conventions.
2. The test would prove: visitors see nothing; staff cannot write directly; nobody can edit or delete an audit
   line; a tampered line is detected by the verify function; an approval does not survive a text change; the kill
   switch refuses writes; a refused action is still recorded.
3. The owner reviews the SQL, its test result and the rollback, and runs it in Supabase himself. Claude does not run
   SQL against production.
4. Only then would a small page change read and write through the new functions, still behind the three OFF switches.

## 9. Rollback of this page

This page is documentation only. Reverting its pull request removes it; nothing else refers to it except the open
item G12 in `MCC_HANDOFF_CHECKLIST.md`.
