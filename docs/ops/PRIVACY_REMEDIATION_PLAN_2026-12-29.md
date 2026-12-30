# Privacy remediation plan: keeping confidential figures confidential (Dec 29, 2026)

Status: **PROPOSED · OWNER DECISION REQUIRED.** This page is a plan only. It contains **no confidential figures**. Nothing was rewritten, deleted, merged or changed on GitHub, and no repository setting was touched.

## 1. What is confidential, and what was found

Owner rule (Dec 29): provisional selling figures, lab order and jar costs, and similar business figures stay private. This repository is **public**, and GitHub Pages serves its files, so a figure written in a document or test is readable by anyone.

| Category | Where it was (on `main`, Dec 29) | How sensitive |
|---|---|---|
| Provisional retail test figure, and multiples of it used in worked examples and test data | 13 documents and 6 tests or local test scripts | medium (it will become public when the store opens) |
| An old launch-price plan and an old wholesale plan figure | 2 documents | medium |
| Lab order cost, a per-bucket price, jar and kit costs | 1 handoff document (Nov 7) | **high** (private cost data) |
| Competitor price ranges | 1 decision document | low (public market information; left in) |
| Lab quote terms (quantities, lead time, tiers; no amounts were found) | 3 current documents | low to medium; left in place, owner may decide |

No ingredient list, formula, lab name, address, personal phone number or bank detail was found in the tracked files (sweep of Dec 29; the one phone number found belongs to a public tax office).

## 2. How long it has been public (counts only)

- The first public commit containing any of these figures is **Nov 25, 2026**.
- The retail figure appears in **18** commits of `main`'s history; the lab and jar costs in **5**.
- The repository is public, with **0 forks, 0 stars and 0 watchers** on Dec 29 (GitHub's own count). That is good news but not proof nobody cloned or read it; anyone can have viewed or cloned it without leaving a trace.

## 3. What is already done (in the pushed branch `claude/ops-first-batch`, not on `main`)

1. The retail figure, its multiples, the old plan prices and the lab and jar costs were **removed from the current files**; tests now use a clearly made-up round price.
2. A guard test (`tests/specs/no-selling-figures-ops1.spec.js`) fails if the retail figure family or the test wholesale figure reappears in any text file. It stores only fingerprints, not the figures, and it fails on `main` today (as intended).
3. The branch passed GitHub CI. **None of this protects anyone until the owner merges the branch**, because `main` and the public site still hold the old text.

## 4. Options (nothing is started)

| Step | What it does | What it does not do | Risk / cost | Reversible |
|---|---|---|---|---|
| A. Review and merge the scrub branch (the normal merge) | Removes the figures from current `main` files within minutes of the merge, and from the published site | Old commits keep them | none beyond the usual review | yes |
| B. (Dec 30: moot, the 20 unpushed commits were lost with the earlier cloud container; if anything from them is recreated, scrub it first) Also scrub the 20 unpushed local commits **before** they are ever pushed | Keeps the same text from re-entering | n/a | small | yes |
| C. Learn the real exposure | Ask GitHub (owner's account) for the repository traffic and clone statistics, and search for forks, mirrors and cached copies | Cannot prove nobody saw it | none | n/a |
| D. Rewrite history (remove the figures from all old commits) | Old commits no longer show them on GitHub's main history | Does not remove existing clones, forks, caches or search-engine copies; GitHub keeps cached views of old commits and pull-request pages until its support purges them | **high**: needs a force push to a protected branch (an admin would have to lift the ruleset for a moment); every commit id changes, so branch names, PR links and the commit ids quoted in the docs break; every open branch (234 remote branches, including this backup) must be redone; easy to get wrong | **no** (a backup of the old history would have to be kept privately first) |
| E. Make the repository private | Stops new public viewing and cloning at once | Past copies remain; the live dashboard site is served by GitHub Pages, which for a private repository needs a paid GitHub plan (the owner's plan was not checked) or the site goes down | medium: the dashboard could stop being reachable | yes |
| F. Keep confidential figures only in a private place (owner's private notes or the private backups repository's docs) and leave a placeholder here | The rule going forward | n/a | none | yes |

## 5. Recommended order (for the owner to approve step by step)

1. **A and F first** (merge the scrub; keep private figures private from now on). Lowest risk, fixes the current files and the site.
2. **B** before anything from the older branch is pushed.
3. **C** (learn the exposure). If the lab cost figures were viewed or copied by someone who matters, decide on D with GitHub Support's help for the cached views; if not, the realistic view is that the retail figure becomes public at launch anyway and the cost figures stay a low, known exposure.
4. **D and E** only if the owner decides the exposure justifies the risk. Not recommended before C. Do not combine D with other changes.

## 6. Questions for the owner (the smallest set)

1. May the scrub branch be reviewed for merging (step A)? Nothing happens until you merge it.
2. Which figures count as confidential beyond selling prices and lab costs (for example lab quote quantities and lead times)? Default: only prices and costs.
3. Do you want step C (exposure check) done, and who holds the GitHub account for it? Default: not yet.

## 7. Ongoing safeguards

- The fingerprint test above (extend it only by adding fingerprints, never the figures).
- Before every push: run the secret scan, the fingerprint test and `git diff origin/main..HEAD` on added lines for money amounts.
- New private figures go into the owner's private notes, never into this repository; documents say "kept out of this repository".
