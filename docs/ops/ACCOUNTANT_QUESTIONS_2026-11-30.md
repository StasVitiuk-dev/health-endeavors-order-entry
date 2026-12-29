# Questions for the accountant, ready to send (Nov 30, 2026)

Status: **CURRENT · OWNER DECISION REQUIRED** (the answers). A send-ready copy of the questions that are still open
in two pages: `REVENUE_REPORTING_PROPOSAL_2026-11-29.md` §5 (revenue) and `TAX_SETUP_QUESTIONS_2026-11-16.md`
(sales tax). Those two pages stay the authoritative record; when the answers come back, Claude writes them there with
the date. Launch plan: tax answers by **Thu Dec 3** (`LAUNCH_PLAN_DEC13.md`, risks).

**No accountant yet (Dec 3)?** Registering for Illinois sales tax does not need one: `ILLINOIS_SALES_TAX_REGISTRATION_GUIDE.md` (free, online, 1 to 2 business days; start by Fri Dec 4). The questions below then go to whoever you choose (a local accountant or enrolled agent), by Dec 11.

**How to use it:** copy the message below into an email to your accountant. Add your business name and address
yourself; they are deliberately not in this public repository. "I don't know yet" is a fine answer to any question.
Don't send account numbers, passwords or bank details in either direction.

**If no answer comes by go/no-go (Fri Dec 11):** sales tax cannot be collected correctly without the registration
and the rate (must-have 5: no launch without them). Revenue can launch on today's rule, with every revenue figure
saying what it includes (Feature Flags → "Revenue: show what it includes"; must-have 5, your choice in writing).

---

**Subject:** Health Endeavors: 9 short questions before we start selling online (mid-December)

Hello,

We plan to start selling online in mid-December 2026. Before then I need a few answers so that our sales tax and our
revenue reports are right. Short answers are perfect.

**How we sell:**
- One product at launch: a body lotion at the provisional retail test figure (kept out of this repository). More products may follow.
- Sold through our Shopify online store. Shopify calculates and collects sales tax at checkout.
- Shipped by us from one location in Illinois. No store and no pickup. Shipping is free at launch.
- Our own dashboard keeps the orders and reports; it never charges, refunds or moves money.

**Sales tax**
1. **Registration:** are we registered to collect Illinois sales tax? If not, can you register us, or tell us what to
   file, before mid-December?
2. **Which rate:** as an Illinois seller shipping from one Illinois location, do we charge the combined rate of the
   place we ship **from**? Our reading of IDOR bulletin FY 2026-13 is "yes, origin". Please confirm, and give the
   combined rate and the date it applies from.
3. **The product:** is a cosmetic body lotion general merchandise at the high rate (IDOR Q&A 761: lotions and similar
   grooming products)? Nothing we sell is prescription-only.
4. **Shipping:** when we start charging for shipping and the buyer cannot pick up, is the shipping charge taxable?
5. **Other states:** if we ship to customers in other states, at what point do we need to collect their sales tax?

**Revenue reports**
6. **Refunds:** do they belong to the month of the **refund**, or the month of the **sale**?
7. **Gross sales:** is it product plus any shipping charged, **without** sales tax?
8. **Unpaid orders:** are orders that are only "pending" or "authorized" (not yet paid) left out of revenue until
   they are paid?
9. **Source of truth:** for refunds of online orders, may we treat Shopify's records as the source of truth, and our
   Returns page only as the record of bottles coming back (so a refund is never counted twice)?

Thank you,
[your name]

---

## After the answers (for Claude)

| Answer | Goes to | What it unlocks |
|---|---|---|
| 1 (registration) | `TAX_SETUP_QUESTIONS` "new"; launch matrix C8 | must-have 5; Shopify tax settings (owner) |
| 2 (rate, date) | `TAX_SETUP_QUESTIONS` 4 and 5; the confirm-tax-rate screen (owner types it; nothing in this repository) | drafts/46 (tax rates) after launch; invoices later |
| 3 | `TAX_SETUP_QUESTIONS` 6 | confirms the general rate |
| 4 | `TAX_SETUP_QUESTIONS` 10 (retail) | only once shipping is charged |
| 5 | `TAX_SETUP_QUESTIONS` 3 | out-of-state sales |
| 6–9 | `REVENUE_REPORTING_PROPOSAL` §5 (questions 1, 2, 3, 5) | the revenue fix (§4), or the label stays |

Question 4 of the revenue proposal (partly paid orders) is left out on purpose: it is rare and has a safe default
(count only what was paid). Ask it later if it ever happens.
