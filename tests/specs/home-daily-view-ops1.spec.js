// Ops batch 1 (Dec 29): the owner's Home puts the business tiles first; the system tiles (paused agents,
// AI spend, active sessions) sit in a "System details" fold that opens by itself when one needs a look.
// Next-step copy is plain English: no query names or file paths on the first screen. Same data, same
// access: nothing is removed. Synthetic data only.

const { test, expect, login } = require('../helpers/dashboard');
test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'layout logic; run once'); });

test('business tiles come first and the system tiles are inside a System details fold', async ({ page }) => {
  await login(page);
  const wrap = page.locator('#businessHealthStats');
  await expect(wrap.locator('> .stat, > button.stat').first()).toContainText("Today's orders");
  const labels = await wrap.locator('> .stat .lbl, > button.stat .lbl').allInnerTexts();
  expect(labels.slice(0, 5)).toEqual(["Today's orders", 'Overdue tasks', 'Pending approvals', 'Open high/critical incidents', expect.stringMatching(/revenue/i)]);
  const fold = wrap.locator('details.sysDetails');
  await expect(fold).toHaveCount(1);
  for (const name of ['Paused agents', 'AI spend this month', 'Active sessions']) {
    await expect(wrap.locator('> .stat', { hasText: name })).toHaveCount(0);          // not a top-level tile any more
    await expect(fold.locator('.stat', { hasText: name })).toHaveCount(1);             // still there, same data
  }
});

test('the fold stays closed when nothing needs a look', async ({ page }) => {
  await login(page);
  const fold = page.locator('#businessHealthStats details.sysDetails');
  await expect(fold).toHaveAttribute('data-sysdetails', 'ok');
  await expect(fold).not.toHaveAttribute('open', /.*/);
  await expect(fold.locator('summary')).toContainText('System details (agents, AI spend, sessions)');
  await expect(fold.locator('summary')).not.toContainText('needs a look');
});

test('the fold opens by itself, and says so, when the agent switches cannot be read', async ({ page }) => {
  await page.route(url => new URL(url).pathname.endsWith('/rest/v1/agent_controls'), route =>
    route.request().method() === 'GET' ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"SYNTHETIC outage"}' }) : route.fallback());
  await login(page);
  const fold = page.locator('#businessHealthStats details.sysDetails');
  await expect(fold).toHaveAttribute('data-sysdetails', 'look');
  await expect(fold).toHaveAttribute('open', /.*/);
  await expect(fold.locator('summary')).toContainText('something here needs a look');
  await expect(fold.locator('.stat', { hasText: 'Paused agents (switches could not be read)' })).toBeVisible();
});

test('the next-step lines say it in plain English: no query names or file paths', async ({ page }) => {
  await login(page);
  await expect(page.locator('#attnChecksWrap')).not.toContainText('Checking…');
  const lines = await page.locator('#attnChecksWrap .attnAction').allTextContents();
  expect(lines.length).toBeGreaterThan(0);
  for (const t of lines) expect(t, t).not.toMatch(/Query [A-Z]\b|docs\/ops\/|\.md\b|\bV[12]\b/);
  // the administrator detail is still there, one click away, in "Why is this here?"
  const why = await page.locator('#attnChecksWrap').evaluate(el => el.textContent);
  expect(why).toMatch(/Query C, V2/);
  expect(why).toMatch(/PRODUCTION_READONLY_VERIFICATION_EXT10\.md/);
});

test('tiles inside the System details fold do not animate (motion on collapsed content never finishes)', async ({ page }) => {
  await login(page);
  // the tiles are drawn a moment after sign-in: wait for them, or the list below can be empty (seen once in a loaded full run)
  await expect(page.locator('#businessHealthStats details.sysDetails .stat').first()).toBeAttached();
  const names = await page.locator('#businessHealthStats details.sysDetails .stat, #businessHealthStats details.sysDetails .num').evaluateAll(els => els.map(e => getComputedStyle(e).animationName));
  expect(names.length).toBeGreaterThan(0);
  expect(names.every(n => n === 'none')).toBe(true);
});
