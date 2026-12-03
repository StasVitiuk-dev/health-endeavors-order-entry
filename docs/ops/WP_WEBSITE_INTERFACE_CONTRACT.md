# Wholesale Partner Portal: landing-page and interface contract (Dec 3, 2026)

Status: **PROPOSED** (for the website work to confirm). The website is a separate project; the dashboard owns only internal review tooling. Nothing here changes either.

## 1. The four zones on one permanent page (`/wholesale`, one standard QR on all print)

The page must keep these four zones **visibly separate and labelled**, so a visitor always knows which one they are in.

| Zone | What the visitor sees | Label that must appear | Who owns it | Pricing shown |
|---|---|---|---|---|
| **1. Public retail** | Normal retail products and prices (the rest of the store) | none (it is the normal store) | Website / Shopify | **Retail only. Always.** |
| **2. Wholesale preview** | Short explanation of the wholesale program; after the shared four-digit code, an **indicative preview price list** | **"PREVIEW: indicative, not an offer, subject to approval. Not an account."** | Website (content set by the owner) | Preview placeholders only; **never final, never account pricing** |
| **3. Application** | The partner application form (see section 3) | "Apply to become a retail partner. Applying does not create an account or an order." | Website → human review (dashboard, preview) | none |
| **4. Approved-partner sign-in** | A link to **Shopify Customer Accounts** sign-in | "Approved partners: sign in with your Shopify account." | Shopify (future) | Wholesale prices **only after sign-in**, enforced by Shopify company/location/catalog assignment |

Rules: zone 1 is never replaced or hidden. Zone 2 and 3 never offer an "add to cart", checkout, payment terms or ordering. Zone 4 is a link to Shopify's own sign-in; the website builds **no custom authentication** and the
dashboard builds none.

## 2. The printed code (one shared four-digit code, convenience only)

- It is **non-secret and non-security**: assume it is public once printed. It may reveal **zone 2's preview list** and lead to the form. It **never** unlocks zone 4, an account, real company or customer data,
  checkout, payment terms, ordering or the final catalog.
- No token, cookie or session is created because the code was entered; zone 2 is a view, not a login. Do not store the code in a place that looks like a secret.
- **Rate limiting is the website host's job, server-side** (a browser cannot enforce it). Proposed: five wrong tries in ten minutes, then fifteen minutes' pause, per client; the dashboard preview models these rules.
- **Audit events** the website should emit (and the dashboard preview shows): `gate_ok`, `gate_wrong`, `gate_locked_out`, `gate_refused_killed`, `gate_unconfigured`. Never log the wrong value, only "a wrong four-digit try".
- A **kill switch** must exist: one switch that turns zone 2 off (the page then shows zones 1, 3 and 4 only). The owner can engage it at any time.
- An optional **referral** field ("who sent you" or a campaign name) is free text for people to read. It must never affect access or price.

## 3. Application fields (the form the website shows; the dashboard preview validates the same set)

Business or store name · buyer name · buyer email · store website or social link · location (city, region, country) · store type (a list) · projected order (free text) · notes (free text, optional) · referral (optional) ·
privacy notice acknowledged (required) · permission to contact about the application (required) · marketing consent (separate, optional, unchecked by default).
**Not collected in the preview:** tax IDs, resale certificates, bank or card details, government IDs, passwords, anything about health. (Resale and tax documents are collected later, in Shopify, if at all.)

## 4. What the dashboard shows and does (internal, preview, fixtures only)

A review queue for staff: request more information, reject, or **approve in principle (the owner only)**; onboarding status; an audit trail. The furthest it goes is `READY_FOR_SHOPIFY_ASSIGNMENT`: a **person** then creates the
company and location in Shopify, assigns the catalog and price list, and invites the buyer. The dashboard never creates a company, assigns a catalog, sets a price, takes an order or sends a message.

## 5. Future hand-off (NOT built)

Approved applicant → a person creates the company, location and buyer in Shopify (B2B) → Shopify Customer Accounts sign-in → the buyer sees the assigned catalog and prices. Which Shopify plan and features this needs is an
owner decision (`WP_OWNER_DECISIONS.md`, D01). The website and the dashboard exchange nothing automatically in this design.

## 6. Questions for the website work to answer (write the answers back here)

1. Where is the four-digit code checked, and where is the server-side rate limit enforced?
2. How does the form's submission reach a human (an email to a business mailbox, a Shopify form, another route)? Whatever it is, it must not auto-approve anything.
3. Which privacy notice does zone 3 link to, and who owns it?
4. What does zone 4 link to before Shopify Customer Accounts is configured (a "coming soon" note)?
5. Accessibility checks for the page and the form.
