# Dashboard load time: first measurement and a size budget (Dec 4, 2026)

Status: **CURRENT** · requested by the owner (audit idea: "measure phone load time once") · the numbers below are **LAB**
numbers made on a development machine with a slowed processor, **not a real phone**. A real-phone check is still open
(section 5). Tool: `tests/tools/measure-load.js`. Budget: `tests/specs/perf-budget.spec.js`.

## 1. What the first load costs

The sign-in page `owner-login.html` names **162 script tags** in its head (one 1 MB program, `assets/owner-login-app.js`,
and 160 smaller files), plus stylesheets: **167 files, 2,894 KB raw, 885 KB when compressed** (gzip, as GitHub Pages serves).

Measured in Chromium with the iPhone 13 profile and the tests' offline mock (median of 5 runs after one warm-up):

| | Processor full speed | Processor 4x slower (phone-like) |
|---|---|---|
| First paint | 584 ms | 1,216 ms |
| DOM ready | 622 ms | 1,450 ms |
| Load event | 630 ms | 1,501 ms |
| Sign-in form visible | 678 ms | 1,646 ms |
| Time spent running scripts | 42 ms | 233 ms |
| Requests | 169 | 169 |

**What this says.** Running the code is cheap even on a slowed processor (a quarter of a second). The cost is **getting
the files**: the mock hands files over instantly, so the table has no download time in it. Estimated download of 885 KB:

| Connection | Download of everything (estimate) |
|---|---|
| Slow 4G (1.6 Mbit/s) | about 4.5 s |
| Ordinary 4G (10 Mbit/s) | about 0.7 s |
| Wi-Fi (50 Mbit/s) | about 0.15 s |

Add the processor time from the table above. So a **first visit on a poor mobile signal is roughly 6 seconds**; on Wi-Fi or
ordinary 4G it is about 2 seconds. Later visits reuse the cached files (every script address carries a `?v=` version), so
they are much faster. The page also loads the Supabase library from a pinned CDN address; that is not in these numbers.

## 2. Findings

1. **No code problem.** Script run time is small. Nothing here says the 1 MB program is slow to *run*.
2. **Size and file count are the lever**, and only on a first visit over a weak connection.
3. All scripts are plain (not `defer`red) in the page head, so the sign-in form waits for them. Because running them is
   cheap, `defer` alone would gain little; I do not recommend changing it without the tests that guard script order.
4. **Cache time cannot be set** on GitHub Pages; I believe it allows about 10 minutes before the browser asks again, which
   costs a quick "not changed" answer per file. I could not verify that from here: check it once in Safari's network view.

## 3. Options, in the order I would consider them (none is needed for the Dec 13 launch)

| Option | Possible gain | Cost and risk |
|---|---|---|
| **Keep as is, and hold the budget (done below)** | none, but it cannot get worse | none |
| Load page scripts only when a page is first opened | smaller first load; maybe half | a design change to every page; needs the module map and many tests; do one page at a time |
| Join the small files into a few bundles | far fewer requests; a bit smaller | needs a build step the project does not have; several tests read the source files directly |
| Shrink (minify) the 1 MB program | roughly a fifth less to download | the tests that read the source would need changing; hard to debug later |

My suggestion: take the real-phone measurement first (section 5). If a first visit on the owner's own phone and signal feels
fine, do nothing more before launch.

## 4. The size budget (done)

`tests/specs/perf-budget.spec.js` now fails a pull request if, for `owner-login.html`: the main program exceeds
**1,130,000 bytes** (1,028,512 today), the first-load download exceeds **1,000,000 bytes gzipped** (905,922 today), or the
page has more than **175 script tags** (162 today). About 10% headroom, so normal work passes, and growth has to be
discussed. It measures bytes and counts, not seconds (seconds are too unsteady for a test). Raising a number needs the
owner's okay and a line in this page.

## 5. What is still open: one real-phone measurement (owner, 5 minutes)

On the iPhone, **on mobile data (Wi-Fi off)**, open the dashboard address in a **Private tab** (so nothing is cached),
start a stopwatch when you tap Go, and stop when the sign-in box appears. Do it three times and send the three times. Then
once more **on Wi-Fi**. Under about 6 seconds on mobile data is acceptable for a staff tool; over 10 seconds, tell me and
I will propose the first option in section 3. Record the answer here.

## 6. How to repeat the lab measurement

`node tests/tools/measure-load.js 5` (takes about two minutes; set `HE_CHROMIUM` if your browser is not the default).
It never contacts Supabase, Shopify or the live site.

## 7. Honest limits

One machine, instant local files, an approximate processor slowdown, and no real phone. It is good for before/after
comparisons and for the budget, not as a promise about any particular phone or signal.
