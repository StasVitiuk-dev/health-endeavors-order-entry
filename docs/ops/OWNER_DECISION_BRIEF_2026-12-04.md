# Owner decision brief: the six decisions that unblock the preview areas (one page)

Status: **PROPOSED** · written Dec 4, 2026 · every recommendation below is a suggestion for **you** to accept, change or
reject; nothing is decided until you say so, and nothing here is built, installed or paid for.
Full lists: `WP_OWNER_DECISIONS.md` (D01–D23), `MCC_OWNER_GUIDE.md` section 5 (G01–G20), `CA_SHOPIFY_OWNER_CHECKLIST.md`.

## First, what matters for the Dec 13 retail launch

**None of the six decisions below is needed for the Dec 13 retail launch.** Wholesale is explicitly not needed for
it (`WP_OWNER_DECISIONS.md`), and the marketing gates only matter before marketing helpers do real work. The
launch-critical items are the ones in `LAUNCH_CRITICAL_CHECKLIST.md`: **L6** (accountant email, tax registration),
**L7** (product facts from the partner and lab), **L8** (Shopify payments, started by Fri Dec 4) and **L9**
(rollback practice, Sun Dec 6). If time is short, do those first and leave this page for later.

## The six decisions

| # | Decision | What I could not check from here | My suggestion (yours to change) | Why |
|---|---|---|---|---|
| **D01** | Shopify plan and wholesale (B2B) eligibility | Which plan includes companies, locations, catalogs and price lists, and what it costs today. The Shopify help pages are not reachable from my session, and plans change. | Look at your own plan's page in Shopify and write down, in one line, whether B2B is included. **Do not change your plan yet.** | The preview already works with no prices at all; paying for a bigger plan only makes sense once you have real wholesale prospects. |
| **D04** | How the handwritten four-digit invite codes work | Nothing: it is your policy | Accept what the preview already models: a code is unique among active codes, single use, **14 days** by default, written by you for one prospect you met in person; treat a code as an *identifier*, never as security; the preview list behind a code shows placeholders only. | Four digits are easy to guess, so the code must never be what protects anything. |
| **D05** | Where the code is checked and rate-limited | Whether the website host can do it | **Do not build it yet.** When you have a first real prospect list, the website project checks codes on its own server (never in the browser), with a limit per visitor and a global limit, and keeps the list of active invitations. Until then the QR code can point to a plain "wholesale enquiry" page with no code logic. | A browser cannot rate-limit. Building the gate before D01 is answered risks building the wrong thing. |
| **G01** | Approved product facts (names, ingredient list, how to use) | The facts: they come from the lab and partner (same as L7) | Answer it the same day L7 is answered; one source of truth. | Until approved, every email draft stays BLOCKED by design. |
| **G02** | The list of allowed claims | What is legally allowed to say | Ask a lawyer (or your regulatory contact) before approving any claim. I will never write or approve a claim for you. | A wrong claim is a legal and trust risk. |
| **G03** | Prices and offers | Offers, discounts, bundles | The retail launch price is already decided: **the provisional retail test figure (kept out of this repository) with free shipping** (`OWNER_DECISION_2026-11-29_LAUNCH_PRODUCT.md`). Decide offers separately, and only after launch week. **No wholesale price exists anywhere in the repository and I will not invent one.** | One decision at a time keeps launch simple. |

## Answers received (Dec 6, 2026)

* **D04: ACCEPTED as proposed** (unique among active codes, single use, 14 days by default, written by the owner for one prospect met in person; a code is an identifier, never security).
* **D01: plan is Shopify Basic at $39 per month** (owner's screenshot of the plan page, Dec 6). Whether this plan includes companies, locations, catalogs and wholesale pricing (B2B) is **not verified**; it is still the owner's to check under Settings, Plan.
* **D05:** nothing needed from the owner; still "do not build yet".

## What happens after you answer

* Say, in chat, for example: "D04 accepted as proposed" or "D01: my plan includes B2B / does not include B2B".
* I record each answer in the right document (never only in chat) and close the matching item on the dashboard
  pages only when you tick it there yourself, with a note.
* An answer never switches anything on. The three preview switches stay OFF until you decide separately.

## Honest limits of this page

I could not verify Shopify plan features or current Shopify help pages from this session (the help site is outside
its allowed network list), so D01 is a question for you, not an answer. Legal wording (G02) is for a lawyer.
