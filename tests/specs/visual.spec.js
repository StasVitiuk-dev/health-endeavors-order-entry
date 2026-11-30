// Screenshot baselines of the main pages, at desktop and iPhone size, with
// synthetic data and a frozen clock. They catch layout and style changes, for
// example when the CSS is moved into its own file.
//
// Screenshots depend on the fonts AND on the browser build. Nov 27 (night): the saved images
// were made with a newer Chrome on a developer machine, while CI uses the Chromium that
// package-lock's Playwright pins (ubuntu-24.04), so every comparison differed by a few pixels
// of text. The reference images must be made in CI: Actions → "Dashboard CI" → Run workflow
// with "update_screenshots" → download the "screenshots-<commit>" file → look at every
// picture → commit them in a pull request. Never enlarge the tolerance to hide a difference.

const { test, expect, login, gotoPage } = require('../helpers/dashboard');
const { NOW, seedBusiness } = require('../fixtures/business-data');

test.use({ timezoneId: 'America/Chicago', locale: 'en-US' });

const PAGES = ['attentionPanel', 'ordersPanel', 'inventoryPanel', 'returnsPanel', 'expensesPanel', 'accountingPanel', 'taxRecordsPanel', 'tasksPanel'];

async function settle(page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  // Let number animations and toasts finish.
  await page.waitForTimeout(1500);
  await page.mouse.move(0, 0);
}

// Nov 29 (owner's review): record the exact rendering environment on every run, so a difference in the pictures can
// be traced to the browser build or to the font the machine actually used. It compares nothing and changes nothing;
// it prints one line per element: which font FILE the browser drew the text with (Chrome DevTools protocol).
test('rendering environment (diagnostic: browser version and the fonts actually used)', async ({ page, browser }, testInfo) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/owner-login.html');
  await expect(page.locator('#loginForm')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const out = { project: testInfo.project.name, browser: browser.version(), platform: process.platform,
    cssFontFamily: await page.evaluate(() => getComputedStyle(document.body).fontFamily), fonts: {} };
  for (const sel of ['#loginForm h1, #loginForm h2, .loginCard h1, h1', '#loginForm label', '#loginForm button']) {
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
    if (!nodeId) { out.fonts[sel] = 'not found'; continue; }
    const r = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    out.fonts[sel] = r.fonts.map(f => f.familyName + (f.postScriptName ? ' (' + f.postScriptName + ')' : '') + ' x' + f.glyphCount);
  }
  console.log('RENDERING-ENVIRONMENT ' + JSON.stringify(out));
  // on GitHub, also as a notice on the run's summary page (a workflow command; nothing else)
  if (process.env.GITHUB_ACTIONS) console.log('::notice title=Rendering environment (' + out.project + ')::' + JSON.stringify(out));
  testInfo.annotations.push({ type: 'rendering-environment', description: JSON.stringify(out) });
});

test('login screen', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('/owner-login.html');
  await expect(page.locator('#loginForm')).toBeVisible();
  await expect(page).toHaveScreenshot('login.png', { animations: 'disabled' });
});

test.describe('pages', () => {
  test.beforeEach(async ({ page, backend }) => {
    seedBusiness(backend);
    // The shared task fixtures use dates relative to the real "now"; pin
    // them to the frozen clock so the Tasks screenshot never drifts.
    backend.tables.tasks.forEach((t, i) => {
      t.due_at = new Date(NOW.getTime() + (i - 2) * 86400000).toISOString();
      t.created_at = new Date(NOW.getTime() - 5 * 86400000).toISOString();
    });
    await page.clock.setFixedTime(NOW);
    await login(page);
    await settle(page);
  });

  for (const id of PAGES) {
    test(id, async ({ page }) => {
      await gotoPage(page, id);
      await settle(page);
      await expect(page.locator(`section#${id}`)).toHaveScreenshot(`${id}.png`, { animations: 'disabled', caret: 'hide' });
    });
  }

  test('dark theme: Orders', async ({ page }) => {
    await page.click('#themeBtn');
    await page.click('#themeBtn');
    await gotoPage(page, 'ordersPanel');
    await settle(page);
    await expect(page).toHaveScreenshot('orders-dark.png', { animations: 'disabled', caret: 'hide' });
  });
});
