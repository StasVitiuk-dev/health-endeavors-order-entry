# Owner packet L9: the rollback practice and the backup restore drill (one page)

Status: **PROPOSED** · written Dec 4, 2026 · launch checklist item **L9** (planned Sun Dec 6) · nothing in this packet changes
how the live dashboard behaves. Detail lives in `LAUNCH_DAY_ROLLBACK_PRACTICE.md` and `RECOVERY_AND_BACKUP_READINESS.md` section 4;
this page is the order of the day, so you do not have to read them first. Claude guides one step at a time and never touches production.

## Why these two drills

* **Rollback practice:** proves that "going back to the previous version" really takes minutes, before a real problem.
* **Restore drill:** a backup that has never been restored is a hope, not a backup (launch must-have 7).
They are different: rollback brings back the **previous version of the dashboard**; restore brings back **data**.

## Order of the day (about 75 minutes in total; each part can be done on a different day)

| # | What | Time | You need | Stop and tell Claude if |
|---|---|---|---|---|
| 0 | **Level 1 restore check** (read-only, no risk): GitHub → the private backups repository → Actions → the monthly restore test → its newest run: date and green or red. Do not open logs | 1 min | GitHub signed in | it is red, older than about 5 weeks, or you cannot find it |
| 1 | **Rollback practice, part 1** (undo a merged pull request) with Claude | 10 min | GitHub signed in | any button is missing |
| 2 | **Rollback practice, part 2** (switch off, pause: look, do not change System mode) | 2 min | the dashboard | a page shows an error |
| 3 | Tick **"You practised going back to the previous version once"** on the dashboard's "Ready to launch" page (its preview switch is under Feature Flags) | 1 min | the dashboard | — |
| 4 | **Restore drill, Level 2** (restore the newest backup into a throwaway project, read three checks, delete the project) | 45 min | Supabase owner sign-in | Supabase shows a price you did not expect |

The database part of the rollback practice (undoing a database step) is **not** done today: it waits for the schedule sitting
(draft 82), as written in the practice guide.

## Part 1, step by step (rollback practice)

1. Tell Claude: **"start the rollback practice"**. Claude opens a *practice pull request* that adds one line to the practice log. Notes only.
2. You **Approve** and **Merge** it as usual. **Write down the time** (A): ____.
3. Tell Claude: **"revert the practice pull request"**. Claude opens a pull request named "Revert …". You **Approve** and **Merge** it
   (never with GitHub's bypass). **Write down the time** (B): ____.
4. Claude compares the two versions and says whether the files on `main` are exactly what they were before step 2. **Write down the time** (C): ____.

**Pass:** A to B is about 5 minutes, and Claude confirms no difference. **Fail or slow:** tell Claude the times; we find what made it slow.
Send me A, B and C and I record them in the practice log.

## Part 4, the restore drill (Level 2): the three things that matter

1. **Never press "Restore" next to a backup.** That restores over production. You choose **Restore to new project** instead.
2. **Cost:** a new Supabase project can add a charge while it exists. Read the price on screen before you confirm; if it is not what you expected, stop.
3. **Delete the throwaway project at the end** and check the name on the confirmation screen is the throwaway one, never production.
The full numbered steps, with the three read-only checks to run in the new project, are in `RECOVERY_AND_BACKUP_READINESS.md` section 4.
Menu names may differ from the guide (Supabase renames things): send a screenshot and I find the new place.

**Send Claude afterwards:** the backup date you restored; minutes from start to "ready" and to "checked"; the results of the three read-only checks
(`01_READONLY_B_data_health.sql`, `04_READONLY_E_stock_reconciliation.sql`, `05_READONLY_F_daily_integrity_check.sql`) from the new project, and Query B from production;
anything that looked missing. Files in Storage are **not** in these backups, so this drill proves the database only (it is written down; not a surprise).

## What this proves, and what it does not

* Proves: you can go back to a previous version in minutes; a real backup restores, how long that takes, and that the main checks read right on the copy.
* Does not prove: the Storage files, a restore **over** production, or that Shopify data would match (Shopify keeps its own records).

## After you finish

Claude updates `LAUNCH_CRITICAL_CHECKLIST.md` (L9), the practice log, `LAUNCH_READINESS_MATRIX.md` (B7, B8) and the project record, each with your dated times.
