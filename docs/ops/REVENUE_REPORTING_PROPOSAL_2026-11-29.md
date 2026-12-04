# Revenue reporting: gross sales, refunds, net sales and payment status (proposal, Nov 29, 2026)

Status: **PROPOSED · OWNER + ACCOUNTANT DECISION REQUIRED.** Nothing here is built into a live page, nothing changes
today's money rule, and nothing moves money. Until a decision, the financial reports **cannot be called accurate**
for refunded or unpaid orders (the owner's Nov 29 review, point 5). Existing tests that match today's rule prove only
that the code does what today's rule says, not that the rule is right.

Related: `N4_DECISION_ONE_PAGE.md` (the refund question, open since Oct 10), `N4-refunds-accounting-map.md`,
review item 24 "Findings".

## 1. Today's rule (CURRENT, `assets/owner-login-helpers.js`, `classifyOrderStatus`)

An order counts as revenue, **at its full original total**, unless its status is "cancelled" or "refunded" (in
full). Everything else counts: "paid", "partially_refunded", **"pending", "authorized", "voided", "expired"**.

**Two problems this causes (found Nov 29 in the staging rehearsal, section H and C):**

1. **A partial refund still shows the full total.** Shopify keeps an order's original total after a partial
   refund; the dashboard counts all of it.
2. **Money never received counts as revenue.** "pending" (not paid yet), "authorized" (card held, not charged),
   "voided" (hold released, without the order being cancelled) and "expired" (the hold ran out) all count.

Also unclear for the accountant: the order total **includes sales tax** (money collected for the state, not
earned) and shipping charged (zero at launch: free shipping, provisional).

## 2. The four separate figures (proposal)

| Figure | Meaning | Comes from |
|---|---|---|
| **Gross sales** | the value of orders whose money was actually taken (paid, then perhaps partly or fully refunded), product price + shipping charged, **before** refunds, **without** sales tax | Shopify: original subtotal + shipping, for statuses paid / partially_refunded / refunded |
| **Refunds** | money given back, in the period it was given back (or the sale's period: accountant's choice, N4) | Shopify's refunded amount per order (not saved today: needs one more column) |
| **Net sales** | gross sales − refunds | calculated |
| **Not revenue: shown apart** | pending / authorized / partially_paid (waiting, "needs review"); voided / expired (never received); cancelled | the status |

Sales tax collected is shown on Tax Records as **owed to the state**, never in gross or net sales.

## 3. Worked examples (one lotion at $36.99, free shipping, made-up tax 0 for simplicity)

| Order | What happened | Today's dashboard | Proposed: gross / refunds / net | Shown as |
|---|---|---|---|---|
| A | 2 bottles, paid | $73.98 | $73.98 / $0 / **$73.98** | paid |
| B | 3 bottles paid, 1 refunded later | **$110.97** (too high) | $110.97 / $36.99 / **$73.98** | partly refunded |
| C | 1 bottle paid, refunded in full | $0 | $36.99 / $36.99 / **$0** | refunded |
| D | 1 bottle, card held, never charged, hold expired | **$36.99** (never received) | $0 / $0 / **$0** | expired: not revenue |
| E | 1 bottle, payment still pending | **$36.99** | $0 / $0 / $0, listed under "waiting" ($36.99) | needs review |
| F | 1 bottle paid, then cancelled and refunded | $0 | $36.99 / $36.99 / **$0** | cancelled |
| **Total** | | **$258.93** | **$258.93 / $110.97 / $147.96**, plus $36.99 waiting | |

Today's figure ($258.93) is **$110.97 higher** than the proposed net sales ($147.96) for these six orders.

## 3b. Until then: the label option (Nov 30, built, switch off)

Launch plan must-have 5 allows launching on today's rule **if** every revenue figure says so plainly (the
owner's go/no-go choice). Built behind the preview switch **Revenue: show what it includes** (`he_revenue_note`,
off): Home, Orders, Daily Summary and Accounting add "(today's rule: includes sales tax and unpaid orders; partly
refunded orders may count in full)" to the revenue label. **No figure changes** (proven: the same data shows the
same figures with the switch off and on, `tests/specs/revenue-note-ext30.spec.js`). Tax Records is unchanged (it
already shows sales tax apart). Once the accountant's answer changes the rule (section 4), the label goes away.

## 4. What it would take (each a separate approval; nothing started without it)

1. **The importer saves the refunded amount** (Shopify `totalRefundedSet`, and the refund dates if the accountant
   wants refunds by refund date): one more column on `orders`, a small change to drafts/78 before it is installed.
2. **The money rule becomes the four figures** (`classifyOrderStatus` and the pages that use it: Accounting, Tax
   Records, Daily Summary, the Home tile, Orders), behind a switch that is **off**, so the owner sees both side by
   side before choosing. Reversible: switch off = today's rule.
3. **Tests written before the change, from the table above** (each must fail on today's rule):
   - order B counts $73.98 net, $110.97 gross, $36.99 refunds;
   - orders D (expired), and voided, count $0 and appear under "not revenue";
   - order E (pending) counts $0 and appears under "waiting";
   - a refund is never subtracted twice (a refund recorded on Returns **and** by Shopify for the same order: N4
     follow-up 2, which source wins);
   - sales tax never appears in gross or net sales;
   - the same six orders give the same figures on every page (the existing one-rule-everywhere test).

## 5. Questions for the accountant (the owner forwards; one answer each)

Send-ready email with these and the open sales tax questions (Nov 30): `ACCOUNTANT_QUESTIONS_2026-11-30.md`.

1. Refunds in the month of the **refund**, or the month of the **sale**? (N4)
2. Is **gross sales** product + shipping charged, without sales tax? (Shipping is $0 at launch.)
3. "Pending" and "authorized": not revenue until paid? (Recommended: yes.)
4. Partly paid orders (`partially_paid`, rare): count only the part paid?
5. Once Shopify is connected, **Shopify is the source of truth for refunds** of Shopify orders, and the Returns page
   records only the bottles coming back? (Recommended: yes, so a refund is never counted twice.)

**Importing a refund status is not issuing a refund.** The dashboard never refunds, charges or moves money; refunds
are done in Shopify by the owner. The importer only reads what Shopify already did.

## 6. Recommendation and what is needed (Dec 4, 2026; from the project audit, item B4)

Claude's suggestion, for the owner to accept or change. Nothing below has been started.

**For launch (Dec 13):**
1. **Turn on the label** (Feature Flags → **Revenue: show what it includes**, `he_revenue_note`) **before the first real order.** It
   changes no figure (proven by `revenue-note-ext30.spec.js`); it only makes every revenue figure say what it includes. This is the
   option the launch plan already allows (must-have 5), and it is a switch you can turn off again.
2. **Send the accountant questions** (`ACCOUNTANT_QUESTIONS_2026-11-30.md`, launch item **L6**, due Dec 3): questions 6 and 7 there are the
   revenue ones (refund month; what gross sales includes). Section 5 above has the other three (pending and authorized orders; partly
   paid; Shopify as the source of truth for refunds). One short answer each is enough.
3. **Until the answers arrive, call the revenue figures "orders placed", not accounting figures.** Do not give them to a tax preparer as revenue.

**After launch (needs your explicit approval; money logic is on the "ask first" list in `CLAUDE.md`):**
4. When the accountant has answered, approve section 4, steps 1 to 3 (save the refunded amount; the four figures behind a switch that is off;
   tests written first from the worked examples above). I build them behind the off switch and show you both rules side by side before you choose.
   Reversible: switch off = today's rule.

**Where this stands (Dec 4):** the label is built and off; the accountant questions are written and not yet sent; no rule has changed.
**What I need from you:** (a) your yes to turn on the label before the first real order, (b) the accountant's answers, (c) later, your approval of step 4.
