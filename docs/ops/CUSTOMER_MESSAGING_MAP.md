# Who sends each customer message, and how a message is never sent twice (Nov 29, 2026)

Status: **CURRENT for what is in this repository; UNVERIFIED for everything outside it** (marked). Nothing in
this repository sends an email or a text today. Claude never opens the private backups repository, and never
tests with real buyers.

The owner's point (Nov 29 review): "the importer itself having no messaging code and no database messaging
triggers does not establish that external workflows cannot send mail." Correct. This page separates the two.

## 1. The map

| Message | Sent by | State | How it is sent only once |
|---|---|---|---|
| Order confirmation (Shopify order) | **Shopify** itself (Settings → Notifications) | UNVERIFIED: the store is not launched; which notifications are on is the owner's Shopify setting | Shopify sends one per order event |
| Shipping confirmation / tracking (Shopify order) | **Shopify** itself, when the order is fulfilled in Shopify | UNVERIFIED (as above) | One per fulfilment, by Shopify |
| Shipping confirmation when **another app** marks a Shopify order shipped (for example the Rollo printer app's own shipping service) | **Shopify** itself, on that app's fulfilment | **Not connected** (Nov 30: the Rollo app offered to connect; recommendation: don't, postage stays Shopify Shipping; `PRINTING_GUIDE.md`) | One per fulfilment, by Shopify. Use one place to buy labels only, so an order is never handled twice |
| Refund / cancellation notice (Shopify order) | **Shopify** itself, if the "notify customer" box is ticked when refunding/cancelling | UNVERIFIED (as above) | One per action, by Shopify; the box is a person's choice each time |
| Shipping email for a hand-entered (non-Shopify) order | the dashboard's Customer Emails drafts (#108) | **built, sends nothing**: drafts to copy; real sending needs draft 56, an email service and the owner's approval (R10) | One per order (#108); Shopify and marketplace buyers never get it |
| Store / wholesale campaigns | the dashboard's Store Campaigns (draft 56 rules) | **built, sends nothing** (draft 56 not installed, no email service) | Database rules in draft 56: one outbox line per address and campaign, 90-day gap per store, do-not-email list |
| Replies to customer questions | Customer Service Agent | switched off; it only **drafts**; a person sends | A person sends, once |
| **"Customer Notification Agent"** | a job in the **private backups repository** (seen **enabled** in the owner's Nov 29 screenshot) | **UNVERIFIED.** The repository's own record (Nov 24) says agent #6 "only logs what it would email"; that is a REPORTED description of an earlier version, not proof of what the enabled job does today | **Unknown** |
| Anything from the new Shopify order program (path B) | — | sends nothing: it reads Shopify with read-only queries, asks for and keeps no customer email, name or address, and writes only orders and their lines (tested: `shopify_orders_rehearsal_test.mjs` section F; wrapper test: only two addresses) | — |

## 2. What the owner or the authorized maintainer supplies about the Customer Notification Agent

**Fastest way to close it (added Nov 30; about 1 minute, reversible):** switch the job off until after launch. GitHub →
the private backups repository → **Actions** → the "Customer Notification Agent" workflow in the left list → the
**⋯** menu (top right) → **Disable workflow**. Screenshot the workflow page showing it disabled; send only that. Turning
it back on later is the same menu → **Enable workflow**. Nothing is deleted. Shopify's own emails are not affected.
Customers then hear only from Shopify at launch, which is what launch must-have 6 asks for.

**Or keep it on, with evidence** (only if you want it running at launch):

Claude does not open the backups repository. To close this item, the owner (or whoever maintains that repository)
looks and sends these, **without any secret values**:

1. The job's **name, file and schedule** (Actions → the workflow → its `.yml` file name and its `schedule:` line).
2. The **names** (never the values) of the secrets the job uses, e.g. anything like `RESEND_…`, `SENDGRID_…`,
   `MAILGUN_…`, `POSTMARK_…`, `TWILIO_…`, `SMTP_…`, `GMAIL_…`. No email/SMS secret = it cannot send by itself.
3. The **last 3 run logs**: does any line say "sent", "would send", "dry run", or name an address? (Screenshot with
   addresses blurred.)
4. **Where it reads recipients from** (which table or Shopify field).
5. Whether it has a **"log only" / dry-run setting**, and its current value.
6. If any email service account exists: its **sent count** for the last 30 days (a screenshot of the number only).

Until then the launch plan treats it as **"could send: unknown"**: before the first real order, it is either
proven log-only by items 2–3, or switched off by the owner (one click, reversible).

## 3. Testing messages (synthetic data and an isolated capture only)

- **Never real buyers.** The fake-card test order (launch step 4) uses the **owner's own email** as the customer,
  so any message Shopify or an outside job sends lands in the owner's own inbox: that inbox is the capture.
- **The dashboard's drafts** are tested locally with made-up addresses; the Customer Emails page shows exactly who
  would get a message without sending it (`staging-rehearsal-ext25.spec.js`: the shipping email never goes to a
  Shopify order).
- **Imports never message anyone** (tested): the rehearsal checks that no table besides orders, their lines, the
  history log and the stock records gets a row, and that the production-shape database has no message table.
- **What is not tested anywhere yet:** Shopify's own notifications (owner's Shopify settings) and the outside job
  above. Both are checked at the test order, with the owner's own email.
