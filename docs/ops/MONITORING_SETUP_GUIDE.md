# Hearing about an outage first: a free uptime alert, step by step (about 25 minutes)

Status: **PROPOSED** · written Dec 4, 2026 · from the project audit (`PROJECT_AUDIT_2026-12-04.md`, "no eyes on production").
**Owner action:** creating the account and typing the alert address are yours (they need your sign-in and your phone number or
mailbox). Claude never creates accounts and never needs a password. Prices and limits below were read from the providers'
own pages on Dec 4, 2026 and **must be re-checked on the day** (they change). Nothing here touches the dashboard's code or the database.

## 1. What we want to hear about, and why

| # | Question the alert answers | What it watches | If it goes red |
|---|---|---|---|
| 1 | "Is the dashboard page up?" | the dashboard address (GitHub Pages) | Staff cannot sign in. Check GitHub's own status first; nothing is wrong with your data |
| 2 | "Is the database service up?" | Supabase's own status page, for your region and the products you use | Orders, stock and sign-in may fail. Use the safest stop (section 4) before anyone enters new orders |
| 3 | "Is the store up?" (**after launch**) | the shop's public address | Customers cannot buy. Shopify's own status page first |

Why not one big tool: a monitor that checks "is the address answering" tells you quickly; the providers' own status pages tell you **why** and
when it is fixed. Using both costs nothing.

## 2. Setup (one time)

**Part A: the dashboard address (a free uptime monitor)**
1. Choose a free uptime monitor. The one I checked is **UptimeRobot**: its own pages say the free plan has up to **50 monitors**, checks every
   **5 minutes**, and **e-mail** alerts (text-message and phone-call alerts are extra). Any similar service works; if its free plan has
   changed, pick another or accept the paid price **only if you choose to**.
2. Create the account with the business e-mail address you use for orders (not a personal one) and turn on its two-step sign-in.
3. Add a monitor: type **HTTP(s)**, name **Dashboard**, address = your live dashboard address, interval 5 minutes.
   Ask for an alert after **2 failed checks in a row** if the tool offers it (so one blip does not wake you).
4. Add the alert contact: your business e-mail **and** your phone number (e-mail to your phone is fine). Add a **second person** later (section 5).
5. **Test the alert:** pause the monitor and resume it, or use the tool's "send test alert"; confirm the message really arrives on your phone.
   An alert you have never received is not an alert.

**Part B: the database service (the provider's own status page)**
1. Open Supabase's status page (`status.supabase.com`). Supabase moved it to a new service in Oct 2026; existing e-mail subscribers were re-enrolled,
   but text-message and webhook alerts did **not** carry over (their changelog says only e-mail, RSS and Slack are offered now).
2. **Subscribe by e-mail** with the same business address. The new page lets you **pick the products and the region** your project uses, so you are
   not told about things that cannot affect you. (Your region is in the project's settings; tell Claude if you want help reading it.)
3. Also open the dashboard's own **Backups & Printouts → Backup status** and the Home page's backup line now and then: a green nightly backup is
   the other thing worth hearing about when it **stops** (see section 5).

**Part C: GitHub Pages** (the dashboard's host): subscribe by e-mail on GitHub's own status page (`githubstatus.com`). *(I have not re-read GitHub's page today:
confirm the subscribe button on the day.)*

**Part D (after launch):** add a monitor for the shop's public address, and subscribe to Shopify's status page.

## 3. What not to do

* Do **not** put the database's keys, or any password, into the monitoring tool. Part A and B need only public addresses and your own e-mail.
* Do **not** set the check interval below what the free plan allows just to pay for more.
* Do **not** point a monitor at a page that signs someone in or creates data.

## 4. When an alert arrives (the first two minutes)

1. Read it. Open the provider's status page (GitHub, then Supabase). If they say they have an incident, **wait**: it is theirs. Tell Claude.
2. If both say fine: take a screenshot of the failing page, tell Claude, and do **nothing else** (the one rule in `LAUNCH_DAY_ROLLBACK_PRACTICE.md`).
3. If orders are arriving while the database is unhealthy: turn **Shopify Order Sync** off (Feature Flags), or use the safest stop in
   `OWNER_PREFLIGHT_MORNING_PACKET.md`, so no order is half-saved. Switching it back on is a separate decision after the all-clear.

## 5. Gaps this does not close (honest list)

* **A silent backup failure.** The nightly backup runs in the private backups repository (off-limits to Claude). A "heartbeat" check (the job pings a
  monitor each night and you are alerted if it does **not**) would close this, but it needs a step added **in that repository**, by you or whoever
  maintains it. Until then, look at the backup line on Home each morning.
* **A second person.** Alerts reach only you. Add a trusted second contact when you name one (audit idea 5).
* **Slow, not down.** A 5-minute "up" check will not notice a page that loads in 20 seconds; the size budget (`PERFORMANCE_MEASUREMENT_2026-12-04.md`) is the guard for that.
* **Database health from your project specifically.** I found no documented public per-project health address, so the status page (part B) is the honest option today.

## 6. Record the evidence

After setup, tell Claude: the monitoring tool, what it watches, the alert contacts (kinds only, not addresses), the date, and that the test alert arrived.
Claude records it in `LAUNCH_READINESS_MATRIX.md` and the project record.

## 7. Sources read on Dec 4, 2026 (re-check on the day)

* UptimeRobot, free plan and alerts: https://uptimerobot.com/ (its own pages; I found no 2026-dated pricing page, so confirm the numbers)
* Supabase, status page move and subscription options: https://supabase.com/changelog/status-page-migration
