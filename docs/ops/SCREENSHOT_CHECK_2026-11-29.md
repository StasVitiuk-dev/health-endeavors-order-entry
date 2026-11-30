# The red "Screenshots" check: what it is, what is proven, what is left (Nov 29, 2026)

Status: **CURRENT. The check is still red. Nothing was replaced, no tolerance was changed, nothing was bypassed.**
The physical printing result the owner confirmed (Rollo 4×6 and Brother Letter) is **done** and is not affected:
this check takes pictures of the screen only, never of a print.

## What the check does

`tests/specs/visual.spec.js` takes 20 pictures with made-up data and a frozen clock (8 pages, the login screen and
dark-mode Orders; desktop and iPhone size) and compares them with the reference pictures in
`tests/specs/visual.spec.js-snapshots/` (last made **Nov 25**, commit `5a96410`). On GitHub it runs as
"Screenshots (informational)"; it is allowed to fail without stopping the other checks, which is why it can stay red.

## What GitHub reports (run 1044, commit `7522f7f`, Nov 29)

**All 20 pictures differ**, on every page and at both sizes, the login screen included. Typical: 1–5% of the pixels,
and heights a few pixels off (iPhone Orders 1736 → 1744 px, Accounting 1148 → 1107 px, Tasks 977 → 981 px).

## What is proven (Nov 29)

1. **Same code, same pictures, in the browser the references were made with.** The same 20 comparisons run in this
   session with today's code (branch head `5280a53`): **20 of 20 match the Nov 25 references exactly.** So
   nothing that changed on the pages since Nov 25 (59 lines of `owner-login.html`, 14 lines of CSS) shows up in
   these 20 pictures.
2. **The browser is different.** The references were made in this cloud container with **Chrome 153**
   (`/opt/pw-browsers`, revision 1243). GitHub uses the Chromium that the project's lock file pins: Playwright
   1.56.1, revision 1194, **Chromium 141.0.7390.37**. Different versions draw text a little differently (letter
   widths, line heights), which moves every line by a pixel or so and changes heights: exactly the pattern above.
3. This is the cause the test file itself already names (Nov 27 note at the top of `visual.spec.js`): reference
   pictures must be made **in GitHub's browser**, not on another machine.

**Conclusion: rendering drift from the browser version, not an intended appearance change.** That is a strong
inference from (1) and (2), but it is **not yet checked picture by picture in GitHub's browser**, so the check stays
red and the references stay unchanged until it is.

## What is left (one of these, the owner chooses)

- **A. (about 1 minute, recommended)** Download the pictures GitHub already made in its own browser on Nov 29: open
  https://github.com/StasVitiuk-dev/health-endeavors-order-entry/actions/runs/46313727406 → scroll to **Artifacts** →
  `screenshots-6725963…` (2.6 MB, made-up data only, available until **Dec 6**) → the chat does not accept .zip files (owner, Nov 29), so: double-click the .zip on the Mac to open it, open the folder `tests/specs/visual.spec.js-snapshots`, and attach the **20 .png pictures** in the chat (several at a time is fine). The file's fingerprint the owner read on GitHub, `sha256:494c6864…09ab3e`, matches the one GitHub's API reports for this artifact.
  Claude then compares each of the 20 new pictures with the old one, writes one line per picture (text-only
  difference, or a real change and which), and commits only pictures it can justify, in a pull request you review.
- **B.** Allow this session to download Google's Chrome for Testing 141.0.7390.37 (the same build GitHub uses) into
  its scratch folder, to reproduce GitHub's pictures here. This session's safety check refused that download on
  Nov 29, so it needs your explicit yes.

Why Claude cannot fetch the GitHub file itself: the download is served from a storage address this session's
network does not allow (it answers 403). Asking to widen the network is a change you approve, not one Claude makes.

## Afterwards

Once the references are made in GitHub's browser and justified, the check turns green and again catches real look
changes. Then: whenever Playwright (and so its Chromium) is updated in the lock file, the references are remade the
same way in the same pull request.

## Picture-by-picture review (Nov 29, evening; GitHub's own Nov 29 pictures, sent by the owner)

The owner sent the pictures GitHub made in its own browser (run 46313727406). Their sizes equal the sizes in GitHub's
failure log (e.g. iPhone Accounting 358 × 1107, log: "received 1107"; reference 1148), so they are GitHub's renderings.

| Picture | Reference (Nov 25) vs GitHub | Verdict |
|---|---|---|
| Accounting, desktop and iPhone | same title, text, 4 tiles ($100.00 / $30.00 / $70.00 / $0.00), sections, colours, layout | **text drawing only** |
| Business health, desktop | same 8 tiles (red "2 Overdue tasks"), same 3 checks and buttons | **text drawing only** |
| Expenses, desktop | same 4 expenses, amounts, dates, buttons | **text drawing only** |
| Tax Records, desktop | same 5 tiles ($180.00 / $130.00 / $45.50 / $4.50 / $14.00) and category table | **text drawing only** |
| Business health iPhone, Tax iPhone, Expenses iPhone | same tiles, numbers, checks, rows as their desktop pictures | **text drawing only** |
| Returns, desktop and iPhone | same tiles (4 total, 4 open, 0 refunded) and the same "Log a new return" form | **text drawing only** |
| Tasks, desktop and iPhone | same 4 tasks, priorities, dates, red overdue rows, buttons | **text drawing only** |
| Orders, desktop and iPhone; Orders dark, desktop and iPhone | same 5 orders, statuses, totals ($380.00), recycle bin entry; dark colours unchanged | **text drawing only** |
| Inventory, desktop and iPhone | same tiles (2 products, 1 low-stock alert) and "Add a product" form | **text drawing only** |
| Login, desktop and iPhone | same sign-in card, fields, button and link | **text drawing only** |

**All 20 reviewed (Nov 29, ~9 PM Central): text drawing only, no page change.** Same code produced the Nov 25
references exactly in the container's browser (20 of 20 match), which confirms that only the machine differs.

**Root cause, refined:** the references were drawn with the **Inter** font, which is installed in the cloud container
that made them (`fc-match sans-serif` → Inter). GitHub's machine has no Inter, so the page's font list
(`-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif`) falls back to an Arial-like font; the
browser version (Chrome 153 vs Chromium 141) adds small differences. Text wraps differently, so heights move by a few
pixels. **No intended or unintended change to the pages** is visible in any picture reviewed. (On the owner's Mac the
dashboard uses Apple's system font, which neither set shows.)

**Next:** only 5 of the 20 reached this session as files (the others were shown, not saved; the tallest one was converted
to JPG), so the exact files come in through GitHub instead: the owner uploads the 20 `.png` files from the unzipped
folder to the branch `claude/screenshot-refs-ci` (folder `tests/specs/visual.spec.js-snapshots`); Claude opens the pull
request. Then the references are replaced **with GitHub's own pictures, in one pull request**,
each line of this table as its justification, and GitHub's Screenshots check itself proves the files are exact (it turns
green only if they equal what GitHub draws). No tolerance is changed.

