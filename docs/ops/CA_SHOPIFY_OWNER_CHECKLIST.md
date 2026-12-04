# Customer Accounts: the owner's Shopify checklist (Dec 3, 2026)

Status: **PROPOSED** · steps are yours; Claude never opens or changes Shopify. Shopify renames menus now and then: **verify every setting name on the day** and send a
screenshot if one differs. Nothing here is urgent for the Dec 13 launch: **guest checkout is all the launch needs**. Customer accounts are optional and can wait.
The same list is in the dashboard (preview) as "Accounts Setup Checklist" with each item's status. Rules: no passwords, codes or keys in chat or in this repository.

| # | Step | Who | Status |
|---|---|---|---|
| C01 | Decide: accounts are **optional** and **guest checkout stays on**. | owner | OWNER DECISION |
| C02 | Choose the account type Shopify offers on your plan (Shopify-hosted customer accounts are the usual choice; verify what is available and what each does). | owner | OWNER DECISION |
| C03 | In Shopify admin (Settings → Customer accounts, or Checkout; verify the name): set accounts to **optional**, never "required". | owner | NOT STARTED |
| C04 | Make sure sign-in and order emails come from `orders@` with the domain authenticated (`EMAIL_SENDER_SETTINGS_GUIDE.md`, step 4; `BUSINESS_EMAIL_PLAN.md`). | owner + provider | NOT STARTED |
| C05 | Ask the website work to add the account link and menu (the website owns it; `CA_WEBSITE_INTERFACE_CONTRACT.md`). | owner → website | NOT STARTED |
| C06 | Decide what sign-up collects. Name and email are enough. **No health questionnaire, no skin concern, no allergy or condition fields, ever**; check any form or app you add. | owner | OWNER DECISION |
| C07 | Marketing consent: checkbox unchecked by default; decide single or double opt-in; wording reviewed by a lawyer. | owner + lawyer | LEGAL REVIEW |
| C08 | Update the privacy policy and terms for accounts; decide who answers "export" and "delete my data" requests and how fast. | owner + lawyer | LEGAL REVIEW |
| C09 | Decide whether staff will ever see real customers in the dashboard. If yes: a separate, approved, **read-only** connection task (no tokens in the repository). Until then the dashboard shows fixtures only. | owner | OWNER DECISION |
| C10 | Staff access in Shopify: each person their own login, least access, 2-step sign-in on. | owner | NOT STARTED |
| C11 | Decide who merges duplicate profiles in Shopify and follows the steps on the Duplicates page (keep the stricter consent, check open orders and returns first). | owner | OWNER DECISION |
| C12 | Support playbook: what a person asks to confirm a customer's identity before sharing order details (never ask for a password or code). | owner | OWNER DECISION |
| C13 | Decide how long support notes and the access log are kept. | owner | OWNER DECISION |
| C14 | Fraud and abuse protection for sign-up (Shopify's own protections; decide if more is needed). | owner + provider | OWNER DECISION |
| C15 | Test plan before turning accounts on: a guest can still buy; an account can be created, signed in and sees an order; the account pages pass the accessibility check. | owner + website | NOT STARTED |
| C16 | Rollback: how to switch accounts back to off or guest-only, written down before you turn them on. | owner | NOT STARTED |
