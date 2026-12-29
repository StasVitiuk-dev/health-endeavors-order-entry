# Test network wall: which tests tried the production database address, and the second wall

Status: **CURRENT** · Dec 29, 2026 · branch `claude/ops-first-batch` (pushed as a backup only; not merged).
Evidence: **LOCAL** (this cloud container). Nothing contacted production: every attempt below was refused, by this container's network proxy or by a refusing server on 127.0.0.1 that forwards nothing.

## The question

During full local test runs the container's proxy logged blocked connection attempts to the production database host. The tests are supposed to answer every request in the browser with made-up data (`tests/helpers/mock-supabase.js`), so none should ever reach the network.

## How it was traced (no production contact)

A tiny refusing server on this machine (`403` to every connection, logging the host and the time) was put in front of the browser, and the tests were run through it. Attempts were matched to tests by time, then re-run one test at a time with repeats.

## Finding

- **Exactly two tests**, both in `tests/specs/attention-checks.spec.js` (the Home "Checks card" freshness tests): "says when it checked; after 15 minutes it says the results may be out of date" (line 138; 29 refused attempts in 8 repeated runs) and "coming back to a tab with stale results re-runs them by itself" (line 163; 9 in 8 runs). The other four tests of the file gave 0. Attempts come in bursts (up to 12 at the same millisecond) and in my runs only when several tests ran at the same time (3 workers); one single-worker run gave none (one try only).
- What these two tests share: they move the page's fake clock forward 16 or 20 minutes (`page.clock.fastForward`).
- **Not the cause:** the pages' `rel="preconnect"` hints to the database host (removing them left the attempts unchanged).
- **Not proven:** the exact mechanism inside the browser. All page requests (including these tests') are answered by the mock before the network, so these are connections the browser opened on its own. It is UNVERIFIED whether the same two tests open a connection on GitHub's machines (no proxy there); if they do, at most a connection attempt to the database address would leave the runner, with no request body and no data.

## What was built (second wall)

- `tests/helpers/network-sink.js` and the shared fixture in `tests/helpers/dashboard.js`: every browser window of every test now connects through a refusing server on 127.0.0.1 that records the host and the **test name**. After each test the fixture fails the test if anything was refused, with the message "UNEXPECTED NETWORK CONNECTION in test <name>: the browser tried to open <host> outside the mock. It was refused locally and nothing left this machine." A connection that arrives after its test finished is reported by test name when the worker ends (this late-arrival path was written but is not exercised by a test).
- Two specs that open their own window (`frame-csp-ext18`, `shared-settings-two-devices-ext26`) were pointed at it too; `tests/specs/network-guard-ops2.spec.js` proves the wall (a stray connection is refused and named; a spec that opens a window without it fails a static check). No test was weakened and no network protection was bypassed; the mock itself is unchanged.
- Result: a full run of 5,343 tests (desktop and iPhone) with the wall in place produced **no** refused connection at all, and the two tests above, run 8 times each, produced none either. So with the wall the attempts no longer appear, and any that did would be refused locally and named.

## Not covered / limits

- Windows opened by a spec through the plain `@playwright/test` import without the shared fixture are not behind the wall (they have no mock either); the static check flags hand-opened windows in specs.
- The browser's own background traffic (Google services at browser start) is outside the test windows and is still refused by the container's proxy; it is not a dashboard request.

## Rollback

Remove the `netSink`, `proxy` and `netGuard` lines in `tests/helpers/dashboard.js`, the `proxy: ...` arguments in the two specs, and the files `tests/helpers/network-sink.js` and `tests/specs/network-guard-ops2.spec.js`. Nothing outside the tests changes.
