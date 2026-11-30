# Security finding: the Claude session's GitHub credential is an admin (X6-17)

**Status:** CURRENT, OPEN, OWNER DECISION REQUIRED. First seen 2026-10-07 (extension 6), re-checked read-only 2026-10-07 (extension 7). Severity: **High** (process risk; nothing bad has happened). Backlog item X6-17.

**What Claude did with these rights: nothing.** No settings, ruleset, collaborator, Pages, secrets or environment page was opened for writing; no merge, approval, direct push to `main`, force push or branch deletion. Every change went to a `claude/...` branch. No "test write" was tried to probe permissions.

## 1. What was observed (read-only GitHub API calls)

| Check | Expected (CLAUDE.md, `claude-access-verification.md`) | Observed 2026-10-07 |
|---|---|---|
| Account the session acts as (`GET /user`) | `stasvitiuk-reos` (collaborator) | **`StasVitiuk-dev`** (the owner's own account) |
| Permissions on this repository (`GET /repos/...`) | push = true, admin = false, maintain = false | **admin = true, maintain = true**, push = true |
| Ruleset `protect-main` (`GET /repos/.../rulesets/24159982`) | PR required, 1 approval, code-owner review, last push approved by someone else, stale approvals dismissed, no force push, no deletion; bypass: repository admin | Same rules, and the bypass list has the **Repository admin** role with mode **always**. GitHub reports **`current_user_can_bypass: "always"`** for this session |

## 2. Why it is dangerous

- **The review rule does not apply to this session.** `protect-main` requires a pull request approved by the code owner. Because the session *is* the code owner and an admin with "always" bypass, GitHub would accept a direct push to `main`, a merge of an unreviewed PR, or a change to the ruleset itself.
- **Merging to `main` is the live deploy.** GitHub Pages publishes `main` in 1–5 minutes, so a mistaken or manipulated session could change the live dashboard with no human in the loop.
- **The only thing stopping it is written instructions** (CLAUDE.md and each session's rules). That is a single layer. A prompt-injection in a PR comment, issue or file, or a plain mistake, would meet no technical barrier.
- **Approval is meaningless when author and approver are the same account.** "The last push must be approved by someone else" cannot hold if Claude's pushes are made as the owner.
- **Blast radius beyond this repository.** An owner-account credential may reach every repository the owner can (for example the private backups repository, which holds production-secret workflows). This session's tool scope limits it to one repository, but the credential itself is broader.
- **Audit trail is blurred.** Commits and actions by Claude appear under the owner's name, so the history cannot show which changes a person made.

## 3. Minimum privilege actually needed

Claude's work here needs only:

| Need | Permission |
|---|---|
| Read code, issues, PRs, checks | Read |
| Push `claude/...` branches | Write (push) to non-protected branches |
| Open / update pull requests and issues, comment | Write (pull requests, issues) |
| **Not needed** | Admin, Maintain, ruleset bypass, merge to `main`, settings, Pages, secrets, environments, collaborators, deleting branches, other repositories |

That is the "Write" collaborator role on this one repository, **as a separate account** (`stasvitiuk-reos`), never the owner's account.

## 4. Remediation (owner only; one of these, best first)

1. **Connect Claude with the collaborator account.** In claude.ai → Settings → Connectors → GitHub (and the Claude GitHub App installation), sign in as `stasvitiuk-reos`, not `StasVitiuk-dev`. Keep `stasvitiuk-reos` at the **Write** role on this repository only.
2. **Also harden the ruleset (recommended even after step 1).** In GitHub → this repository → Settings → Rules → `protect-main`: change the Repository admin bypass from "always" to **"for pull requests only"**, or remove it, so even an admin cannot push straight to `main`. Keep code-owner review on. (This is a settings change: Claude must not make it.)
3. **If neither can be done soon:** treat every Claude session as able to deploy. Read each session's final report for "Main changed: NO" and check the `main` commit history after each overnight session.

Nothing here needs a secret to be shared with Claude. Never paste tokens or recovery codes into a chat.

## 5. How to verify the fix (read-only, Claude can do this at the start of any session)

1. `GET /user` → login is `stasvitiuk-reos`.
2. `GET /repos/StasVitiuk-dev/health-endeavors-order-entry` → `permissions.admin = false`, `maintain = false`, `push = true`.
3. `GET /repos/StasVitiuk-dev/health-endeavors-order-entry/rulesets/24159982` → `current_user_can_bypass` is `"never"` (or the field is absent), and the rules above are unchanged.
4. Record the result in `docs/security/claude-access-verification.md` through a normal PR, and mark X6-17 DONE in the backlog.

## 6. Related

- `docs/security/claude-access-verification.md` (the first access record, which found `stasvitiuk-reos` with push only; it has not been edited)
- `docs/ops/OWNER_DECISIONS_NEXT.md` (X6-17 row), `docs/ops/PRODUCTION_READINESS_MATRIX.md`, `docs/ops/READINESS_GATE.md`

## 7. Re-check, Nov 28, 2026 (still OPEN)

Read-only re-check in a cloud session: the GitHub connection still acts as **`StasVitiuk-dev`** (the owner's
own account), not `stasvitiuk-reos`. Commits are authored "Claude", but every pull request the session opens
shows the owner as its author.

**What this means in practice (seen Nov 27–28):** GitHub never lets the author of a pull request approve it,
so the owner cannot give the one approval `protect-main` requires on Claude's pull requests. The merge page
shows "Merging is blocked", and the only way through is the admin box "Merge without waiting for requirements
to be met (bypass rules)". #157 was merged that way, with no review recorded. The safeguard "the last push
must be approved by someone else" therefore does nothing for Claude's work today.

**What Claude does meanwhile:** unchanged from section 1. It merges nothing, approves nothing and never uses
the bypass. It posts "Ready" only once every check has passed, so the owner knows when a bypass merge is
reasonable.

**The fix is still remediation 1 in section 4:** connect Claude with `stasvitiuk-reos`. After that the
owner's own **Approve** button works on Claude's pull requests, and the bypass is no longer needed.

## 8. Owner rule of Nov 29, 2026 (CURRENT): never bypass

The owner, after reviewing the work with Codex: **"Never bypass GitHub protections. Earlier replies told me to tick the
bypass box; that conflicts with my project rules."** Required checks, approvals and branch protection are never
weakened to get a merge through; Claude never merges its own pull requests and never pushes to `main`.

- **Re-checked Nov 29 (`get_me`):** the session still acts as `StasVitiuk-dev`, the owner's own account. Every pull
  request it opens (#168 included) is therefore authored by the owner, and GitHub does not let an author approve
  their own pull request. So **no pull request of Claude's can be merged without a bypass until this is fixed.**
- **The fix (owner action, about 5 minutes):** connect Claude to GitHub as `stasvitiuk-reos` (remediation 1 in
  section 4; claude.ai → Settings → Connectors → GitHub, signed in as `stasvitiuk-reos`). Then Claude's pull
  requests are authored by `stasvitiuk-reos`, the owner's own **Approve** (code owner) is offered, and the normal
  merge button works with every rule in place.
- **Until then:** pull requests wait, green and ready; Claude's documents give no bypass instruction. Every older
  document that did is marked superseded (Merge guide for #36, the Nov 24–25 hand-off, the two-week build tracker,
  the next-session checklist, the Nov 28 morning list, the launch-day rollback practice).

## 9. Owner correction of Nov 29, 2026, evening: not the Real Estate account (OWNER DECISION REQUIRED)

The owner: "reps account its not healtendeavors project its different my project about real estate so why u need it
here?" `stasvitiuk-reos` is the owner's **Real Estate OS** account. `CLAUDE.md` currently names it as the account
Claude works as here (and notes it is also used for Real Estate OS); using one account for both projects goes
against the rule that the two projects stay completely separate. **So section 8's fix is withdrawn: Claude does not
recommend `stasvitiuk-reos` for Health Endeavors.** The conflict between `CLAUDE.md` and the owner's words is
recorded here; `CLAUDE.md` changes only through a pull request the owner approves.

What the merge rules need: the person who **approves** (the owner, the code owner) must be a different GitHub
account from the one that **pushes**. Any account other than `StasVitiuk-dev` works for that.

- **Recommended (A):** a **new GitHub account used only for Health Endeavors** (free; needs its own email address,
  e.g. a new Health Endeavors mailbox). The owner invites it to this repository only, role **Write** (not Admin),
  never to the backups repository or any Real Estate repository, then connects Claude with it (claude.ai → Settings
  → Connectors → GitHub). About 15 minutes. Then `CLAUDE.md` is updated in a pull request.
- **(B)** keep `stasvitiuk-reos` as `CLAUDE.md` says today: works technically, but one account would reach both
  projects. Not recommended.

Until the owner decides, nothing is merged and no account, access or permission is changed by Claude.

**Owner decision, same evening (CURRENT):** "lets keep using this account for healthendeavors only ill transfer my
real estate project to another GitHub account". So: `stasvitiuk-reos` becomes the **Health Endeavors-only** account
(role Write on this repository only), and the owner moves the Real Estate project to another GitHub account within a
few days. Until that move, the account can still see Real Estate repositories; Claude never opens them (CLAUDE.md
rule). Each step (checking the role, reconnecting) is the owner's own action. `CLAUDE.md`'s line "also used for
Real Estate OS" is corrected in a pull request once the move is done.

**Verified read-only, Nov 29, ~9:30 PM Central (before proposing any reconnection):**

| Question | Answer (source) |
|---|---|
| Account this session acts as | `StasVitiuk-dev` (GitHub `get_me`) |
| Author of pull request #168 | `StasVitiuk-dev` (the pull request) |
| Collaborators on this repository | **only `StasVitiuk-dev`, role admin** (collaborators list) |
| `stasvitiuk-reos` on this repository | **not a collaborator at all** (it would need an invitation first) |
| Reviewer the rules require | the code owner `@StasVitiuk-dev`, and the last push approved by someone other than its pusher (ruleset `protect-main`) |

So the owner's choice needs **two separate access changes, each with its own approval and each done by the owner**:
(1) invite `stasvitiuk-reos` to this repository with the **Write** role (not Admin, not Maintain), and it accepts;
(2) connect Claude to GitHub with it (claude.ai → Settings → Connectors → GitHub). An account name alone isolates
nothing: until the Real Estate project is moved, that account still reaches the Real Estate repositories, and
(as far as known) the Claude GitHub connection is one per Claude login, so other Claude chats would use it too.
Claude never opens a Real Estate repository. Neither change is a reason to bypass review: after (1) and (2), Claude's
pull requests are authored by `stasvitiuk-reos`, the owner approves as code owner, and every rule stays on.

## 10. Resolved, Mon Nov 30, 2026, about 12:10 AM Central (CURRENT)

The owner chose option A of section 9 after all ("can we just create 3th account … real estate in reos and health
endeavors 2 accounts"). Done by the owner, step by step, each step checked:

| Account | Role | Evidence |
|---|---|---|
| `StasVitiuk-dev` (owner) | admin of this repository; code owner; the approver. Also an owner of the Real Estate organization (added during the change; optional to remove later, a Real Estate matter) | collaborators list; organization People page |
| `healthendeavors-claude` (new, Health Endeavors only) | **write** on this repository only; two-step login on; Claude is connected with it | collaborators list; `get_me` = `healthendeavors-claude`; repositories visible to the session: only this one, push yes |
| `stasvitiuk-reos` (Real Estate only) | owner of the Real Estate organization again; **no access to this repository** (removed) | collaborators list after removal: `StasVitiuk-dev` admin, `healthendeavors-claude` write |

The Real Estate repository was never opened, moved or changed by Claude; its name appears only as the owner's
screenshots showed it. A public repository stays readable by everyone, so its name can still appear in another
account's "recently visited" list; that is not access. Merging now works without bypass: Claude's pull requests are
opened and pushed by `healthendeavors-claude`, the owner approves as code owner, every rule stays on. #168 and #169
were opened while Claude still acted as `StasVitiuk-dev`, so they are re-opened from the same branches by
`healthendeavors-claude` (nothing lost; the old ones are closed with a link).
