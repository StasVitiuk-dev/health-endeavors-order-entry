# Customer Accounts: interface contract between the website and the dashboard (Dec 3, 2026)

Status: **PROPOSED** (for the website work to confirm) · short, one page, no code. Owner's rule: **the website owns the customer-facing account link, menu and
account experience; the dashboard owns only internal support and audit tooling.** Shopify is the source of truth for customers and accounts.
The website is a separate project and repository; nothing here changes it.

## 1. Who owns what

| Thing | Owner | Notes |
|---|---|---|
| "Account" / "Log in" link and menu item in the storefront header or menu | **Website** | Optional: guests must see no prompt that blocks buying |
| Sign-in, sign-up, profile and order-history pages the shopper sees | **Website / Shopify** (Shopify's customer account pages) | The dashboard builds none of it |
| Guest checkout | **Website / Shopify settings** | Must stay available; accounts are never required to buy |
| Copy, design, accessibility of the account experience | **Website** | Needs its own accessibility check |
| Consent wording and checkbox defaults at sign-up and checkout | **Website + owner + lawyer** | Unchecked by default; legal review (OWNER DECISION) |
| Who a customer is (identity, email, addresses, orders, consent) | **Shopify** (source of truth) | The dashboard never becomes a second copy of record |
| Internal support lookup, consent visibility, access log, duplicate escalation | **Dashboard** (preview, fixtures) | Staff only; behind `he_customer_accounts`; OFF by default |
| Merging duplicate profiles | **A person, in Shopify** | The dashboard only records an escalation |

## 2. The identifiers and fields the two sides may share

- **Customer ID:** Shopify's own customer ID, treated as an opaque string. The dashboard never makes up IDs for real customers (fixtures are marked `SYN-`).
- **Order number:** as Shopify shows it.
- **Fields the dashboard may ever hold for support (when a real, approved read-only source exists):** Shopify customer ID, first name and last initial,
  email and phone (masked on screen), account state (guest / account active / invited / unknown), created date, order numbers and dates and statuses,
  marketing consent per channel with its source and date.
- **Never shared, never stored by the dashboard:** passwords, sign-in codes, access or session tokens, card or bank details, government IDs, date of birth,
  and **any health information** (no questionnaire, skin concern, allergy, condition, medication, pregnancy or diagnosis).
- **No free-text health notes:** support notes are scanned and refused if they contain health terms; support staff are told to link the order or inquiry instead.

## 3. What the website must NOT do because of the dashboard

- Must not add a health or skin questionnaire to sign-up, the profile or checkout (the dashboard would refuse to show it; the owner's rule forbids it).
- Must not require an account for checkout.
- Must not send customer data to the dashboard directly; any future data path is a separate, approved, read-only task.

## 4. What the dashboard must NOT do because of the website

- Must not host, link to or imitate any shopper-facing sign-in page.
- Must not sign shoppers in, reset their password, or create a login.
- Must not change a customer, a consent state or an order in Shopify.

## 5. Future events (NOT built; listed so both sides plan for them)

Shopify can notify a connected service when a customer is created or updated. If the owner later approves a read-only connection, the dashboard would
receive only: customer created, customer updated (consent or account state changed). Each would be verified, stored without secrets, and shown in the
support view. This needs a separate reviewed task, an owner decision and no change to the website.

## 6. Questions for the website work to answer (write the answers back in this page)

1. Where will the account link appear (header, menu, footer)? Confirm it does not appear in checkout as a requirement.
2. Which Shopify account type is used (Shopify hosts the pages in the new customer accounts; verify what the store's plan offers on the day).
3. Which fields does sign-up collect? (Name and email are enough; nothing health-related.)
4. What is the unsubscribe and "delete my data" path the shopper sees, and who handles those requests?
5. Which accessibility checks apply to the account pages?
