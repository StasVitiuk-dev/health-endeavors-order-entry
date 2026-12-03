# Wholesale Partner Portal: owner decisions and checklist (Dec 3, 2026)

Status: **PROPOSED** · each item is a decision or a step **only you, Shopify or a lawyer can make**; nothing here is invented. Shopify renames settings and changes plans: **verify every Shopify name and plan
feature on the day** (send a screenshot if it differs). The same list is in the dashboard preview ("Owner Decisions"). Nothing here is needed for the Dec 13 retail launch.

| # | Decision or step | Who | Why it matters |
|---|---|---|---|
| D01 | Shopify **plan and B2B eligibility**: which plan offers company, location and catalog features, and what they cost. Do not change the plan until this is decided. | owner | Wholesale prices are enforced by Shopify only if the plan supports it |
| D02 | **Catalog and price lists**: which products, which wholesale price per product (the repository holds none), and what the preview list may show | owner | The preview list is public in practice (D04) |
| D03 | **Minimum order quantity** and order increments | owner | Decides who is worth approving |
| D04 | **The handwritten invite codes**: how you choose them, how long they last (proposed 14 days), who may be invited, and what the preview list may show behind a code (assume a code can be passed on) | owner | A code identifies a prospect; it is not security |
| D05 | **Where the code is checked and the per-client and global rate limits are enforced** (server side, at the website host), where your list of active invitations lives, and who builds it | owner + website | A browser cannot rate-limit; four digits are easy to guess |
| D06 | **Payment terms** (pay at order, net terms or none) | owner + accountant | Credit risk |
| D07 | **Credit**: whether any is ever extended, and the rule | owner + accountant | Money exposure |
| D08 | **Tax and resale**: collect resale certificates? how Shopify handles tax-exempt wholesale | owner + accountant | Sales-tax correctness (`ILLINOIS_SALES_TAX_REGISTRATION_GUIDE.md`) |
| D09 | **Shipping**: who pays, which carriers, free-shipping threshold (if any) | owner | Margin |
| D10 | **Returns and damages** terms for wholesale | owner + lawyer | Dispute handling |
| D11 | **Who reviews applications** and how fast (a target response time) | owner | Applicants wait |
| D12 | **Approval rule**: owner only (default), or also an administrator | owner | Approvals are human-only today |
| D13 | **Privacy notice, data retention and "delete my data"** for applicants; where applications are stored | owner + lawyer | Applicants are people |
| D14 | **Brochure and card content**: the exact printed words around the QR and the blank space for a handwritten code; confirm the QR points to `/wholesale` and is identical on all pieces | owner + website | 1,000 printed pieces cannot be edited |
| D15 | **Zone 4 before Shopify is ready**: what the sign-in link says in the meantime | owner + website | Avoid a dead link |
| D16 | **How applications reach a human** (email to a business mailbox, a Shopify form, other) | owner + website | Must not auto-approve |
| D17 | **Shopify setup steps** (person, not Claude): create company and location, assign the catalog, invite the buyer, test sign-in | owner | The real access control |
| D18 | **Accessibility check** of the landing page and form | owner + website | Public page |
| D19 | **Rollback**: how to turn zone 2 off (the kill switch) and the whole page back to retail only | owner + website | Safety |
| D20 | **Print order**: only after D04, D05, D14, D15 are decided | owner | 500 brochures and 500 cards are permanent |
| D21 | **Without a code**: should zone 3 (the application form) be reachable without an invite code, or only with one? And what happens to zone 2 when the kill switch is on? | owner + website | Decides whether strangers can apply |
| D22 | **Business-email verification**: how the applicant proves they own the address (a link emailed by the website or Shopify), and which free-mail addresses you accept | owner + website | Keeps junk and impostors out of the queue |
| D23 | **Your invitation record**: where you note who got which code (a notebook, or the dashboard ledger later) | owner | You hand out codes by hand; you need to know who is who |
