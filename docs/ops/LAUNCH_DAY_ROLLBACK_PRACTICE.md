# Going back fast: the launch-day rollback guide and a practice run

Written November 26, 2026, at the owner's request ("a launch-day rollback practice run, so going
back takes 2 minutes if something looks wrong"). Status: **PROPOSED**; the practice run has not
happened yet. Related: `docs/ops/RECOVERY_AND_BACKUP_READINESS.md` (backups and the restore drill,
a different thing: that one brings back **data**; this guide brings back the **previous version**).

## The one rule when something looks wrong

1. **Stop.** Don't change anything else.
2. **Take a screenshot** and send it to Claude.
3. **Do the first response for that kind of change** (the table below). Every pull request's
   "Rollback steps" section names which kind it is.
4. Then Claude finds the cause, and the fix comes as a new pull request, tested first.

## What kind of change, and how to go back

| Kind of change | First response (the "2 minutes") | Back to exactly as before | Total |
|---|---|---|---|
| **A new feature behind a switch** (most new pages) | Feature Flags → turn its switch **off**. Off always works, right away | Done; the code can stay | **under 1 minute** |
| **An AI agent or the Shopify order sync misbehaving** | Feature Flags → System mode → **No AI** (records the mode and pauses Agent #7; other agents pause only if they read the mode) or **Emergency** (also turns Shopify Order Sync off) → Change mode. For the order sync alone, the **Shopify Order Sync** switch is the direct stop (the safest first move, with its proof: `OWNER_PREFLIGHT_MORNING_PACKET.md` section 3). If Query C said "table system_mode not found": the mode cannot be recorded, so No AI does nothing useful and Emergency only turns the sync switch off (with error messages; `TEST_ORDER_CHECKLIST.md`, check 8) | Switch back to Normal once Claude has found the cause; without the `system_mode` table, switch Shopify Order Sync back on by hand | **under 1 minute** |
| **A dashboard change without a switch** (a merged pull request) | Tell Claude **"revert #N"**. Claude (`healthendeavors-claude`) opens the revert pull request; you **Approve** and **Merge** it the normal way (never with GitHub's bypass: owner rule of Nov 29). **Don't press GitHub's Revert button yourself** (Nov 30): that pull request would be opened by your own account, and GitHub's rules need someone other than its author to approve it, so it could never be merged. The switches and undo files above need no merge, which is why they come first | GitHub publishes the old version in **1–5 minutes**; then a hard refresh (Cmd+Shift+R) | **about 5 minutes (Claude's pull request + your 2 clicks) + 1–5 minutes of waiting** |
| **A database step** (one of the numbered drafts) | Open that step's **undo file** (named in the step's guide; usually the next number, for example 71 undoes 70) and run it in Supabase, then the read-only check in its guide | Done; the step can be done again later | **2–5 minutes** |
| **The website theme** (once the store is live) | Shopify → Online Store → Themes → the previous theme → **Publish** | Done | **about 1 minute** (to be practised on the development theme once the website is approved) |

Honest about the 2 minutes: switching something off or pausing the agents is instant. Undoing a
code change takes about 2 minutes of clicking, and then GitHub needs 1–5 minutes to put the old
version on the live site. That wait cannot be made shorter from here, which is why new features
come behind a switch.

## The practice run (about 20 minutes, with Claude, once before launch)

Nothing in it changes how the live dashboard behaves.

### Part 1. Undo a merged pull request (about 10 minutes)

1. Claude opens a **practice pull request** that adds one line to the practice log at the end of
   this file. Notes only.
2. You merge it the usual way. **Write down the time.**
3. Tell Claude **"revert the practice pull request"**. Claude opens a pull request named "Revert …"
   (from `healthendeavors-claude`; a revert you open yourself could not be approved, Nov 30). You
   **Approve** and **Merge** it the normal way (never with GitHub's bypass: owner rule of Nov 29). In
   a real emergency the merge does not have to wait for the 30-minute checks; the switches and undo
   files come first anyway because they need no merge. **Write down the time.**
4. Claude confirms that the files on `main` are exactly what they were before step 2 (a
   comparison of the two versions shows no difference). **Write down the time.**

Goal: step 2 to step 3 in **about 5 minutes**.

### Part 2. Switch off and pause (about 2 minutes, nothing really changes)

1. Feature Flags → under "Preview features", turn one preview on, look at it, turn it off. Until
   database step 50 (shared settings) is installed, these only affect your own browser; after it,
   the page says they are shared with every phone and computer, so a practice switch is seen by
   everyone for that minute.
2. Find **System mode** at the top of Feature Flags and read the four choices. **Don't change it
   in practice**: No AI really pauses the agents that run every hour. Knowing where it is, is the
   practice. (If the page shows "Could not load system mode", the `system_mode` table is missing, as Query C may
   say: then the stop for orders is the **Shopify Order Sync** switch on the same page.)

### Part 3. Undo a database step (about 5 minutes, at the schedule sitting)

**Changed Nov 30:** not on step 19 any more. Step 19 (file 70) is installed since Nov 26 and its table may
already hold the backup job's report lines, which its undo (file 71) would delete. Instead, at the schedule
sitting (path B step 3, file 82, Tue Dec 8 in the plan), with Shopify Order Sync still **off**: install the
schedule (file 82), undo it (file 83), install it again (file 82), each followed by its read-only check. The
undo removes only the job; with the switch off the job calls nothing and holds no data. **Write down the
minutes.** Claude already runs every undo file on a
throwaway copy of the database in every full test run; this is the one practice on the real one.

### Part 4. The website theme (later)

When the website's development theme exists: publish the previous theme, then the new one again.
Not before the website repository and the Shopify development theme are approved.

## On launch day

- Before anything is merged: Claude writes down the **last good version** (its short code, for
  example `c60e07e`) in the pull request, so "back to before" is never a guess.
- New things go live behind a switch that is **off**; you turn it on, look, and leave it on.
- If anything looks different from what was tested: the one rule at the top.

## Practice log

After the practice, mark **"You practised going back to the previous version once"** on the dashboard's
"Ready to launch" page (preview switch "Ready to launch").

| Date | Part | Start | Done | Minutes | Notes |
|---|---|---|---|---|---|
| Dec 6, 2026 | Part 1: undo a merged pull request (#219 merged, #220 reverts it) | 5:03:13 PM CT (#219 merged) | 5:06:51 PM CT (#220 merged) | 3 min 38 s | Goal about 5 minutes: met. Files on `main` after the revert are identical to before #219 (0 differing lines against `7aac645`). Claude opened the revert pull request before being asked, which saved about a minute; in a real emergency allow 1-2 minutes more. |
| Dec 6, 2026 | Part 2: preview switch on and off; System mode looked at, not changed | 5:11 PM CT | 5:12 PM CT | about 1 min | Reorder planning (owner and administrators only) turned on then off; the count went 4 of 39, 5 of 39, 4 of 39. Switches are shared (database step 50 installed). System mode loaded and read "Normal"; the four choices were read; nothing was changed. |
