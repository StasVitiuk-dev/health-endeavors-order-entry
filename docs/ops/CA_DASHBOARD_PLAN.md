# Customer Accounts: the dashboard side (plan, Dec 3, 2026)

Status: **CURRENT** (plan) · everything built from it is **preview-only, fixture-only and OFF by default** (flag `he_customer_accounts`).
Owner request: Thu Dec 3, 2026, during the Marketing Command Center run. Checkpoints: `MCC_OVERNIGHT_LOG_2026-12-03.md` (workstream B).
Related: `CA_WEBSITE_INTERFACE_CONTRACT.md` (what the website owns and what the dashboard owns), `CA_SHOPIFY_OWNER_CHECKLIST.md` (the owner's steps in Shopify),
`MCC_FOUNDATION_PLAN.md` (shares the governance rules and the audit trail).

## 0. What this is, and is not

Shopify **optional customer accounts** are for shoppers who want to sign in and see their orders. The dashboard's part is only an **internal
support and audit tool** for the owner's team. It is NOT:
- a second identity system: the dashboard never stores a password, a sign-in code, a token or a session for a shopper, and never signs anyone in;
- a connection to Shopify or to production: it reads **synthetic fixtures** only. Shopify stays the **source of truth** for who a customer is;
- a customer-facing page: the **website owns** the account link, the menu item and everything the shopper sees (`CA_WEBSITE_INTERFACE_CONTRACT.md`);
- a place for health information: no questionnaire, no skin concern, no allergy or condition is collected, stored or shown. Any such field is refused.

**Guest checkout is preserved.** Accounts are optional: the dashboard must work for a customer who has never made an account (a "guest"), and no screen
may treat "no account" as a problem.

## 1. Reconciliation: what exists, what this adds

| Need | Already in the dashboard (kept as is) | Customer Accounts adds |
|---|---|---|
| Customer questions | Customer Inquiries page (`customer_inquiries`, Agent #7 drafts, a person sends) | Nothing to the inquiry flow; a support person can look a customer up while answering |
| Orders | Orders & Revenue page (real `orders` table) | A **fixture** lookup that shows how a customer-and-orders view would look; no real order is read |
| Customers | Agent #4 Retail/Wholesale tags customers (production, REPORTED); `he_customers_first` preview switch | Nothing writes customers; a **read-only** profile view |
| Consent | Marketing consent lives in Shopify (future source) | A visible, honest **consent view** per channel (SUBSCRIBED / UNSUBSCRIBED / NOT_SUBSCRIBED / UNKNOWN), with source and date; changes are **requests**, made in Shopify |
| Audit | Dashboard `audit_log`; MCC tamper-evident trail | An **access log** of every customer lookup and every reveal (who, why, when), visible to the owner and administrator |
| Duplicates | Duplicate watcher for orders (Query F); no customer duplicate view | **Duplicate-profile detection** and an **escalation** record; the merge itself is done by a person in Shopify |
| Shopify setup | `SHOPIFY_STORE_SETUP_GUIDE.md` (store, payments, shipping, taxes, policies) | An **owner checklist** for the optional-accounts configuration (`CA_SHOPIFY_OWNER_CHECKLIST.md`) |

## 2. Pages (flag `he_customer_accounts`, OFF by default; sidebar group "Customer Accounts (preview)")

1. **Account Support Lookup**: find a customer by email, order number, name or Shopify ID (fixtures). A reason is required. Results are masked.
2. **Consent & Access Log**: a customer's consent per channel, and the log of who looked at what.
3. **Duplicates & Merge Escalation**: suspected duplicate profiles and the escalation steps a person follows in Shopify.
4. **Accounts Setup Checklist**: the owner checklist, with what is decided, undecided or needs a provider.

With the flag off: no group, no link, every panel an inert disabled shell (same proof pattern as the Sales & Growth and MCC pages).

## 3. Safety rules (each has a test)

1. Disabled by default; flag read once; storage errors fail closed.
2. No network, no storage, no clock in the engines; no Shopify or production connection of any kind.
3. **Never** (for every role, owner included): edit a customer, merge, delete, export, send a message, change consent, create or reset a login, impersonate.
   The code has no such function; the policy refuses the names.
4. Sensitive data is refused anywhere it appears: passwords, tokens, card numbers, and health fields or health words in a note.
5. Lookup needs a reason and a precise query (a full email, an order number, a Shopify ID, or a full name of at least three characters); there is no "list all
   customers"; more than five matches returns a count and "narrow your search".
6. Results are masked by default; revealing a full email or phone is owner/administrator only, needs a reason, and is logged.
7. An AI agent can never look a customer up or reveal anything. It may only flag duplicate **candidates** from a masked list.
8. Every lookup, reveal, escalation and refusal is written to the audit trail (hash-chained); the access log is read from it.
9. A guest (no account) is a normal, valid customer record.
10. Consent is never assumed: UNKNOWN is shown as UNKNOWN and counts as "may not market".

## 4. Engines (`assets/marketing/he-ca-*.js`; pure; synthetic data)

`he-ca-policy.js` (roles, forbidden actions, sensitive-data guard, masking) · `he-ca-directory.js` (fixtures, lookup, reveal, access log) ·
`he-ca-consent.js` (consent view, may-market gate, change requests) · `he-ca-duplicates.js` (detection, escalation, no merge) ·
`he-ca-checklist.js` (the owner's Shopify checklist) · pages in `he-ca-ui.js`.

## 5. Out of scope (separate approved tasks)

Any real Shopify or production connection (including a read-only one); real customers; storing anything between sessions; customer-facing pages; email or
SMS; merging, editing or deleting customers; consent changes; single sign-on or any dashboard login for shoppers; Shopify configuration (the owner does it).
