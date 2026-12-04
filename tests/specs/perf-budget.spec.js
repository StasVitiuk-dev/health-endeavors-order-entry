// Size budget for the owner dashboard's first load (Dec 4, 2026).
// Why: the page loads 162 scripts in its head and one 1 MB program; a visitor on a slow mobile link waits for all of
// them before the sign-in form shows (docs/ops/PERFORMANCE_MEASUREMENT_2026-12-04.md). Nothing here measures time (time is
// flaky); it measures BYTES and FILE COUNT, which are exact, so the page cannot quietly keep growing.
// Headroom is about 10% above today's numbers. If a real feature needs more, say so in the pull request, split or lazy-load
// something first, and only then raise the number here with the owner's okay and a line in the measurement page.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { transfer, ROOT } = require('../helpers/page-weight.js');

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });

const BUDGET = {
  mainProgramBytes: 1130000,     // assets/owner-login-app.js, raw (1,028,512 on Dec 4)
  firstLoadGzipBytes: 1000000,   // every script and stylesheet the page names, plus the page itself, gzip level 6 (905,922 on Dec 4)
  scriptTags: 175,               // <script> tags in owner-login.html (162 on Dec 4)
};

test('owner-login.html: first-load weight stays inside the budget', () => {
  const t = transfer('owner-login.html');
  const main = fs.statSync(path.join(ROOT, 'assets', 'owner-login-app.js')).size;
  expect(t.missing, 'a file the page names does not exist').toBe(0);
  expect(main, 'assets/owner-login-app.js grew past its budget: split a page out of it before raising the number').toBeLessThanOrEqual(BUDGET.mainProgramBytes);
  expect(t.gzipBytes, 'first-load download (gzip) grew past its budget: lazy-load or remove something before raising the number').toBeLessThanOrEqual(BUDGET.firstLoadGzipBytes);
  expect(t.scriptTags, 'owner-login.html has more script tags than its budget').toBeLessThanOrEqual(BUDGET.scriptTags);
});

test('the budget itself is honest: it sits above today and not absurdly far above', () => {
  const t = transfer('owner-login.html');
  const main = fs.statSync(path.join(ROOT, 'assets', 'owner-login-app.js')).size;
  // a budget far above reality protects nothing; keep it within 25% of the real numbers
  expect(BUDGET.mainProgramBytes).toBeLessThan(main * 1.25);
  expect(BUDGET.firstLoadGzipBytes).toBeLessThan(t.gzipBytes * 1.25);
  expect(BUDGET.scriptTags).toBeLessThan(t.scriptTags * 1.25);
});
