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

## Exact cause, measured (Nov 29, evening; replaces the earlier partial explanations)

Earlier replies named the browser version first and the font second. Measured since then, in both environments, with
a diagnostic test that asks the browser which **font file** it drew the text with (Chrome DevTools
`CSS.getPlatformFontsForNode`; branch `claude/screenshot-refs-ci`, commit `7384192`, run 46343447128):

| | References (made Nov 23–25) and every run in this cloud container | GitHub's Screenshots job |
|---|---|---|
| OS | Ubuntu 24.04.5 LTS, fontconfig 2.15.0 | GitHub runner image `ubuntu-24.04` (image version 20261111.635) |
| Browser | Chrome for Testing **153.0.8010.12** (`/opt/pw-browsers`) | Chromium **141.0.7390.37**, Playwright build v1194 (pinned by package-lock, Playwright 1.56.1) |
| Fonts installed | includes **Inter 4.0** (`fonts-inter`) and Liberation | from `playwright install --with-deps`: fonts-liberation, fonts-noto-color-emoji, fonts-freefont-ttf, fonts-ipafont, fonts-wqy-zenhei, fonts-tlwg-loma, fonts-unifont (no Inter) |
| Font actually drawn (login heading / labels / button) | **Inter SemiBold / Inter Medium / Inter Medium** | **Liberation Sans Bold / Liberation Sans / Liberation Sans** |

The page asks for `-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif`
(**the intended application font is the device's own system font**: San Francisco on the owner's Mac and iPhone, the
devices on which the Aurora look was approved on Nov 23). Neither Linux machine has it, so each falls back to a
different font: Inter (with a semibold weight) here, Liberation Sans (an Arial-metric font, bold) on GitHub.
**Main cause: the fallback font differs** (shape, width and weight of every letter). **Second cause: the browser
version differs** (153 vs 141); its share cannot be separated without running Chromium 141 with Inter, which was not
done (the download of that browser was refused in this session). Neither is a change to the pages.

## Evidence per picture (GitHub's own log, run 46343447128, compared with the Nov 25 references)

| Picture | Desktop: size expected → received; pixels differing (ratio) | iPhone: size expected → received; pixels differing (ratio) |
|---|---|---|
| Login | same 1100×800; 2,724 (0.01) | same; 3,167 (0.01) |
| Business health | 832×1675 → 832×1655; 25,532 (0.02) | 358×2525 → 358×2473; 13,702 (0.02) |
| Orders | 832×726 → 832×721; 20,489 (0.04) | 358×1736 → 358×1744; 8,946 (0.02) |
| Inventory | 832×1604 → 832×1600; 7,745 (0.01) | 358×2149 → 358×2097; 7,170 (0.01) |
| Returns | same; 7,416 (0.01) | 358×1821 → 358×1805; 12,281 (0.02) |
| Expenses | 832×1419 → 832×1416; 11,715 (0.01) | 358×1737 → 358×1739; 11,388 (0.02) |
| Accounting | 832×920 → 832×939; 20,829 (0.03) | 358×1148 → 358×1107; 18,165 (0.05) |
| Tax Records | 832×1585 → 832×1602; 18,549 (0.02) | 358×1987 → 358×1971; 15,371 (0.03) |
| Tasks | 832×507 → 832×503; 13,316 (0.04) | 358×977 → 358×981; 11,887 (0.04) |
| Orders, dark | same; 33,285 (0.04) | same; 10,208 (0.04) |

Original expected / actual / diff images: artifact of the failing runs (e.g. run 46335835522, artifact 15340380512,
`screenshots-bf984efd…`, 122 MB, kept 7 days); GitHub's own new pictures: run 46313727406, artifact 15330956709,
`screenshots-6725963…`, digest `sha256:494c6864e5c054fe5f5ba5a9647616415a10bb834e3f8af8f68421c71d09ab3e` (the owner
read the same digest on GitHub), kept until Dec 6. Both downloads are blocked from this session (network).

## What is done, and what is still missing (kept apart)

- **Visual review: DONE for all 20.** The owner sent all 20 pictures in chat (Nov 29). Each shows the same page,
  numbers, rows, buttons, colours and layout as its reference; only the lettering differs (table below). Chat copies
  can be resized or converted (one arrived as JPG), so they are used **for review only, never as reference files**.
- **Exact files: MISSING.** New reference files must be GitHub's own bytes (the artifact above). The one way that keeps
  the bytes exact without a new network permission: the owner uploads the 20 `.png` files from the unzipped artifact to
  the branch `claude/screenshot-refs-ci` (folder `tests/specs/visual.spec.js-snapshots`). This is a real need for
  exact bytes, not a second copy of the review.
  **Nov 30 (evening): a second way, without the owner uploading.** A Claude session can download GitHub's own
  files when its network allows GitHub's artifact storage host. The latest run's artifact (run 46530856105,
  artifact 15431047466, kept 7 days) is served from `productionresultssa6.blob.core.windows.net`, which was refused
  here. The owner approved a personal cloud environment, `health-endeavors-order-entry`, that allows only that host
  (package managers stay allowed). The running session could not move onto it, and starting a helper session on it
  was refused by the session's safety check, so nothing was downloaded. Next: a session started on that environment
  (the owner picks it in the environment menu) fetches the `-actual.png` files byte for byte, then the references
  are replaced in a pull request as described here. Other runs' artifacts may be served from another storage host.
- **Test environment chosen:** GitHub's Screenshots job (Ubuntu 24.04 runner + the Chromium pinned by package-lock +
  the fonts `--with-deps` installs) is the **only** environment that makes or compares reference pictures. Local runs
  are not authoritative for pictures. The diagnostic line records browser and fonts on every run, so a future runner
  image or Playwright update that changes the font is visible at once (the references are then remade the same way,
  in the same pull request). The device font (San Francisco) cannot be rendered on Linux at all; the look on the
  owner's devices is checked on the devices (done for printing; the approved look on Nov 23).
- **Acceptance rule:** the references are replaced only because the review above shows the differences are lettering
  only (accepted: environment, not design). A green check after the upload then proves only that the files are exact;
  it is not, by itself, the proof that the design is unchanged. No tolerance is changed.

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
