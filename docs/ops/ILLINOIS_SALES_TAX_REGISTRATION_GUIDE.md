# Illinois sales tax registration: do it yourself, click by click (Dec 3, 2026)

Status: **PROPOSED** · written for the owner, who asked "what accountant?" (Dec 3): there is no accountant yet. This page is the
no-accountant way to finish launch must-have 5 (tax registration, blocker B-5). It is **not tax advice**: the rate, what is taxable
and when to file still need an accountant's or the state's answer (`ACCOUNTANT_QUESTIONS_2026-11-30.md`, `TAX_SETUP_QUESTIONS_2026-11-16.md`).
Claude never does this step: it is done on the state's own site, by the owner, with the owner's own details. Nothing goes in chat or in this repository
(no EIN, no Social Security number, no passwords).

## Why it matters for the launch

Shopify can only collect Illinois sales tax correctly once the business is **registered** with the Illinois Department of Revenue (IDOR).
Per IDOR's pages (read through a search, Dec 3), you must register **before you make sales**, it **costs nothing**, and the online way takes
**about 1 to 2 business days**; a paper form takes **4 to 6 weeks** (too slow for Dec 13). So start by **Fri Dec 4**: approval by about **Tue Dec 8**,
before the test orders (Dec 9). If it is late, the launch checklist's fallback applies (no launch without the registration and the rate, must-have 5).

## Steps (about 30 to 45 minutes)

1. Open **MyTax Illinois** (the state's online portal; search "MyTax Illinois" and use the address that ends in `illinois.gov`).
2. On its home page choose **Register a New Business (Form REG-1)**.
3. Fill in the form with the business's own details exactly as they are registered (legal name, address, federal tax number (EIN), owners).
   Have ready what you will also need for Shopify Payments (section D of `SHOPIFY_STORE_SETUP_GUIDE.md`). If a question is unclear, **stop and send Claude a
   screenshot of that question** (never of the numbers you typed).
4. Where it asks what you sell or which taxes: the business **sells goods to customers (retail sales / sales and use tax)**. If the form lets you choose the
   kind of business, say online retail of a body lotion. Do not guess other tax types.
5. Submit and **screenshot the confirmation page** (cover the numbers) for Claude.
6. After approval (1 to 2 business days), log back in to MyTax Illinois: the **Certificate of Registration** is under the **ST-1 Sales/Use Tax** panel.
   Save a PDF in the business folder. Selling goods requires you to have it.
7. Tell Claude "registered". Claude then updates the records and the Shopify tax steps (`SHOPIFY_STORE_SETUP_GUIDE.md`, section F).

If you get stuck, IDOR's Central Registration Division: phone 217-785-3707, email the registration help address on the state's page (as published on the IDOR registration pages).

## What this does not answer (still needs an accountant or the state)

- which rate to charge (the combined rate of the place you ship from, as we read bulletin FY 2026-13; to be confirmed),
- whether a body lotion is taxed at the general rate (we think so; to be confirmed),
- whether shipping is taxable once charged,
- sales to other states.

A short **one-hour call with a local accountant or enrolled agent** is the cheapest way to confirm these four. The questions are ready to send in
`ACCOUNTANT_QUESTIONS_2026-11-30.md` (answers wanted by Dec 11).

## Sources (IDOR, found by search on Dec 3; the pages themselves could not be opened from Claude's workspace, so read them before relying on the details)

- Business Registration: https://tax.illinois.gov/businesses/registration.html
- MyTax Illinois: https://tax.illinois.gov/programs/mytax.html
- Pub-113, Registering your Business: https://tax.illinois.gov/research/publications/pubs/retailers-overview-of-sales-and-use-tax/registering-your-business.html
- How to Register your Illinois Business (PIO-117): https://tax.illinois.gov/content/dam/soi/en/web/tax/businesses/documents/pio-117.pdf
