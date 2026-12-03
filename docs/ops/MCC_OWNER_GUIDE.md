# Marketing, Customer Accounts and Wholesale Portal previews: owner guide (Dec 3, 2026)

Status: **CURRENT** · everything described here is a **preview with made-up data**, **switched off by default**, and **connected to nothing**.
Written for Stas. Plan documents: `MCC_FOUNDATION_PLAN.md`, `CA_DASHBOARD_PLAN.md`, `WP_PORTAL_PLAN.md`. Full traceable list of what is done and what is waiting for you: `MCC_HANDOFF_CHECKLIST.md`. Night log: `MCC_OVERNIGHT_LOG_2026-12-03.md`.

## 1. What this is, in plain words

On the night of Dec 2 to 3 you asked for three things to be prepared in the dashboard without touching anything live:

1. **Marketing Command Center** (the "Marketing" group): a place to plan content, keep drafts, approve them by hand, define audiences, tag links, record permission to reuse reviews, draft support replies, and watch 14 helpers that can only draft or point things out.
2. **Customer Accounts support views** (the "Customer Accounts" group): internal screens for your team for the day Shopify's *optional* customer accounts exist. Look up a customer (masked), see what they agreed to, spot possible duplicates, and a checklist of what you must set in Shopify.
3. **Wholesale Partner Portal preview** (the "Wholesale Portal" group): the invitation-code idea you described. One standard QR and `/wholesale` address on every brochure and card; you handwrite a different four-digit code for each store you hand one to; the code opens a labelled preview and an application; a person reviews; the real wholesale account and ordering happen later in Shopify.

All three use **invented example data only**. Nothing is sent, published, scheduled, spent, priced, ordered or connected. No login or account is created. Nothing is saved: closing or reloading the page starts the example over.

## 2. How to look at it (about 10 minutes)

1. Open the dashboard in a **Private Window** after the pull request is merged (until then it does not exist on the live site).
2. Open **Feature Flags** and switch on the one you want to see, then reload: *Marketing Command Center*, *Customer Accounts support views*, *Wholesale Partner Portal preview*. (Each switch is stored in this browser only. Switching it off and reloading makes the pages disappear again.) The example world contains four made-up invitation codes: `4827` (active), `7315` (already used), `5903` (revoked) and `6248` (expired); the owner sees them on the *Wholesale Invitations* page.
3. A new group appears in the sidebar. Open its pages one at a time. Every page says it is a preview.

Suggested tour:

| Group | Try this | What you should see |
|---|---|---|
| Wholesale Portal | *Wholesale Landing Preview*: type `4827`, press **Open the preview** | The four labelled zones, then a preview list with `[PRICE — owner decides]` placeholders and "No account, session or login was created". Type `0042` instead: "That code is not active." Press the kill switch and try again: "This page is not available right now." |
| Wholesale Portal | *Wholesale Invitations* (owner): create a code, then revoke it | Codes must be four digits, not easy patterns, and different from every active code. Lifetime 1 to 60 days (14 proposed). |
| Wholesale Portal | Submit the application form (made-up data), mark the email as verified, then open *Wholesale Applications* | A person must start the review; only you can approve; "approved in principle" is not an account, a price or an order. |
| Marketing | *Marketing Agents*: every helper is OFF. Enable one, then open *Drafts & Approvals* | Drafts with missing facts show visible placeholders and cannot be approved. Approve one: "Approved for a person to do by hand. Nothing was sent." |
| Marketing | *Marketing Command Center*: pull the global kill switch, then try to ask for a draft | Everything is refused until you lift it. |
| Customer Accounts | *Account Support Lookup*: look up `avery.stone@example.com` for "order question" | A masked profile. Only the owner and administrators can reveal one field, and every reveal is logged. |

## 3. The promises the code keeps (each one has an automated test)

* **Off by default.** With a switch off there is no link and no page; the page shows a plain "switched off" note and builds nothing.
* **Nothing leaves the page.** No network, no storage, no email, no Shopify, no Supabase. A scan test fails the build if such code is ever added.
* **Helpers only draft, watch, sort or recommend.** They cannot approve, enable themselves, lift a kill switch, or touch money, orders, discounts or customers.
* **"Approved" means "a person may now do this by hand".** There is no "sent", "published", "scheduled", "spent" or "ordered" state anywhere.
* **Nothing is invented.** Facts you have not supplied appear as `[... owner to supply]` and block approval. Prices, claims, legal wording and consent are never made up. Every number that would need a real source says Unknown.
* **Every action, including every refusal, is written to a tamper-evident audit trail.**
* **No health information.** Forms and notes refuse health words, card numbers, passwords and tax or bank details.
* **A four-digit code never grants anything.** It identifies one in-person prospect and opens only the preview and the application. No session, token, account, checkout or other store's data is ever created. A wrong, expired, used or revoked code all get the same neutral answer. After 5 wrong tries from one visitor the page pauses for 15 minutes; after 30 wrong tries from everyone it pauses for 30 minutes (proposed numbers; the real limit must run on the website host).

## 4. Who can do what

| Role | Marketing | Customer Accounts | Wholesale |
|---|---|---|---|
| Owner | everything, including approving, enabling helpers, lifting kill switches | lookup, reveal (logged), access log, close checklist items | create invitations, approve applications, close decisions |
| Administrator | draft, edit, reject, pause, retry, pull a kill switch; cannot approve or enable a helper | lookup, reveal (logged), access log, resolve escalations | see full codes, reject, set onboarding steps; cannot approve |
| Manager | draft, edit, reject, pause, pull a kill switch | masked lookup, escalate, acknowledge | review, request information, revoke an invitation, pull the kill switch |
| Employee | draft, edit and ask for changes | masked lookup, escalate, request consent changes | preview only |
| AI helper | draft or flag only | masked list for duplicate flags only | flag only |

(The signed-in person's real role decides. Anything not allowed is refused and logged.)

## 5. What needs a human or provider decision

Nothing here can be finished by Claude. Each list below starts **open**; you close an item by writing what you decided and where it is recorded.

* **Marketing launch gate, G01 to G20** (on the *Marketing Launch Gate* page): approved product facts (G01), the list of allowed claims with a lawyer (G02), prices and offers (G03), legal copy and email footer (G04), an email service and verified domain (G05), where consent is stored (G06), approved audiences (G07), a real analytics source (G08), the support@ mailbox and approved answers (G09), where reviews come from (G10), automation and storage as separate approved tasks (G11, G12), who approves (G13), a kill-switch drill (G14), whether to use an AI model at all (G15), Shopify order emails from orders@ (G16), a tested backup restore (G17), a hand accessibility check (G18), release (G19) and your final review (G20).
* **Customer accounts, C01 to C16** (`CA_SHOPIFY_OWNER_CHECKLIST.md`): accounts optional and guest checkout on, sign-in method, which customer fields to collect (no health questionnaire), privacy and consent wording, who sees what, how duplicates are merged (by a person, in Shopify).
* **Wholesale, D01 to D23** (`WP_OWNER_DECISIONS.md`): Shopify plan and B2B eligibility (D01), catalog and wholesale prices (D02), minimum order (D03), how invitation codes work (D04), where the gate and rate limits run (D05), payment terms, credit, tax and resale, shipping, returns (D06 to D10), who reviews and how fast (D11), privacy and retention (D13), the exact printed words (D14), and the print order only after D04, D05, D14 and D15 (D20).
* **Website side:** the customer-facing account link and menu, the `/wholesale` page itself, the real server-side gate and rate limiting, and the real email check belong to the website project. The contracts are `CA_WEBSITE_INTERFACE_CONTRACT.md` and `WP_WEBSITE_INTERFACE_CONTRACT.md`.

## 6. What is not built (on purpose)

Real sending of email or SMS · posting to social accounts · ad accounts or spend · automated discounts · automatic purchase orders · a database or saved state · scheduled or automatic helper runs · any Shopify, analytics or provider connection · real customers, counts or performance numbers · any login, account, price list, company or catalog for wholesale partners. Each is listed as a launch gate or decision above, and each needs your approval as a separate task.

## 7. How to turn it off or undo it

* **Hide it:** Feature Flags, switch the three off, reload. The pages disappear. (Or clear the browser's site data.)
* **Remove it:** after merging, press **Revert** on the merged pull request in GitHub and merge the new pull request it creates. The previous dashboard returns within 1 to 5 minutes. Nothing in Supabase or Shopify was ever changed, so there is nothing to undo there.

## 8. A 10-minute hand check for accessibility (gate G18)

The automated checks pass; this is the part only a person can do. Turn the three switches on, then for **one page from each group** (for example *Marketing Agents*, *Account Support Lookup*, *Wholesale Landing Preview*):

1. **Keyboard only.** Press Tab repeatedly. You should reach every button and box in a sensible order, always see where you are (a visible outline), and be able to press a button with Enter or Space. In the wholesale code box, Enter should open the preview.
2. **After pressing a button**, the page redraws. Your place should return to the page title, and the result line under the buttons should say what happened in plain words.
3. **Phone (iPhone):** nothing should need sideways scrolling except the wide tables, which scroll inside their own box; buttons should be easy to tap.
4. **Screen reader (VoiceOver: Cmd+F5 on a Mac):** every button and box should be read with a clear name; tables should be read with their column headings.
5. **Dark mode and the three looks:** text should stay readable.

Write what you found (even "all fine") as the evidence note when you close gate G18 on the *Marketing Launch Gate* page. Anything that fails goes back to Claude as a small fix.
