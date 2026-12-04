# Wholesale Partner Portal: landing-page and interface contract (Dec 3, 2026)

Status: **PROPOSED** (for the website work to confirm). The website is a separate project; the dashboard owns only internal review tooling. Nothing here changes either.

## 1. The four zones on one permanent page (`/wholesale`, one standard QR and one URL identical on every brochure and card)

The page must keep these four zones **visibly separate and labelled**, so a visitor always knows which one they are in.

| Zone | What the visitor sees | Label that must appear | Who owns it | Pricing shown |
|---|---|---|---|---|
| **1. Public retail** | Normal retail products and prices (the rest of the store) | none (it is the normal store) | Website / Shopify | **Retail only. Always.** |
| **2. Wholesale preview** | Short explanation of the wholesale program; after a valid **invite code**, an **indicative preview price list** | **"PREVIEW: indicative, not an offer, subject to approval. Not an account."** | Website (content set by the owner) | Preview placeholders only; **never final, never account pricing** |
| **3. Application** | The partner application form (section 3), reached from zone 2 | "Apply to become a retail partner. Applying does not create an account or an order." | Website → human review (dashboard, preview) | none |
| **4. Approved-partner sign-in** | A link to **Shopify Customer Accounts** sign-in | "Approved partners: sign in with your Shopify account." | Shopify (future) | Wholesale prices **only after sign-in**, enforced by Shopify company / location / catalog assignment |

Rules: zone 1 is never replaced or hidden. Zones 2 and 3 never offer "add to cart", checkout, payment terms or ordering. Zone 4 is a link to Shopify's own sign-in; the website builds **no custom authentication** and the
dashboard builds none. The QR and the URL are the **same on all print**; nothing on the page depends on which card or brochure a visitor holds.

## 2. The handwritten invite code (per prospect; the owner writes it on the card by hand)

The flow: `invite code → wholesale PREVIEW → business-email verification + store details → provisional account / order-request DRAFT → human approval → B2B account and ordering in Shopify`.

- The code is **four digits, handwritten by the owner for one in-person prospect**. It **identifies that prospect** and **opens zone 2 and zone 3 only**. It is **never** an account, a session, a token, a price key, a checkout key, a payment-terms key
  or a way to see another store. No cookie or session may be created because a code was entered; zone 2 is a view, not a login. The code must not be treated as a secret **or** as security.
- **Unique among active invitations; expires** (PROPOSED 14 days, configurable 1 to 60); **single use** (submitting the application consumes it and ties it to that one store); **revocable** by the owner at any time.
  The invitation ledger is the dashboard's (preview); the **website host must do the real check server-side** against whatever list the owner maintains (D05).
- **Rate limiting is the website host's job, server-side:** proposed five wrong tries in ten minutes per client then a fifteen-minute pause, **and** a global limit of thirty wrong tries in an hour across all clients, after which the gate cools
  down and the owner is told. Ten thousand possible codes make blind guessing the real risk.
- **Identical public refusal** for wrong, expired, used, revoked and locked-out: "That code is not active." No hint which.
- **Audit events** the website emits (the dashboard preview shows the same set): `invite_created`, `invite_revoked`, `invite_expired`, `invite_consumed`, `gate_ok`, `gate_wrong`, `gate_locked_out`, `gate_global_cooldown`, `gate_refused_killed`,
  `gate_unconfigured`, `application_started`, `application_submitted`. Never log a wrong value, only that "a wrong four-digit try" happened.
- A **kill switch** must exist: one switch that turns zone 2 off (the page then shows zones 1, 3 and 4 only; zone 3 stays reachable without a code only if the owner decides so, D21). The owner can engage it at any time.
- **Business-email verification** happens on the website or in Shopify (the applicant proves control of the address). Nothing in the dashboard sends mail. An application is not eligible for approval until verified.
- An optional **referral** field ("who sent you", a campaign name) is free text for people to read; it never affects access or price.

## 3. Application fields (the form the website shows; the dashboard preview validates the same set)

Business or store name · buyer name · buyer email · store website or social link · location (city, region, country) · store type (a list) · projected order (free text) · notes (free text, optional) · referral (optional) ·
privacy notice acknowledged (required) · permission to contact about the application (required) · marketing consent (separate, optional, unchecked by default).
**Not collected in the preview:** tax IDs, resale certificates, bank or card details, government IDs, passwords, anything about health. (Resale and tax documents are collected later, in Shopify, if at all.)

## 4. What the dashboard shows and does (internal, preview, fixtures only)

An invitation ledger, a review queue for staff (request more information, reject, or **approve in principle: the owner only**), onboarding status, and an audit trail. The furthest it goes is `READY_FOR_SHOPIFY_ASSIGNMENT`: a **person** then creates the
company and location in Shopify, assigns the catalog and price list, and invites the buyer. The dashboard never creates a company, assigns a catalog, sets a price, takes an order or sends a message.

## 5. Future hand-off (NOT built)

Approved applicant → a person creates the company, location and buyer in Shopify (B2B) → Shopify Customer Accounts sign-in → the buyer sees the assigned catalog and prices. Which Shopify plan and features this needs is an
owner decision (`WP_OWNER_DECISIONS.md`, D01). The website and the dashboard exchange nothing automatically in this design.

## 6. Questions for the website work to answer (write the answers back here)

1. Where is the invite code checked, where is the server-side per-client and global rate limit enforced, and where does the owner's list of active invitations live (the dashboard's ledger is a preview, not the source)?
2. How does the form's submission reach a human (an email to a business mailbox, a Shopify form, another route)? Whatever it is, it must not auto-approve anything.
3. Which privacy notice does zone 3 link to, and who owns it?
4. What does zone 4 link to before Shopify Customer Accounts is configured (a "coming soon" note)?
5. Accessibility checks for the page and the form.
