// Dec 4: each dashboard page names itself in the browser tab and history list (WCAG 2.4.2 "Page Titled").
// It used to be the same "Health Endeavors — Owner Dashboard" on every page. Synthetic data only.
const { test, expect, login, gotoPage } = require('../helpers/dashboard');
test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'title logic; run once'); });

test('the tab title names the open page, and every page has its own', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);
  const seen = new Map();
  for (const id of ['ordersPanel', 'inventoryPanel', 'tasksPanel', 'expensesPanel', 'flagsPanel']) {
    await gotoPage(page, id);
    const t = await page.title();
    expect(t, id).toMatch(/ — Health Endeavors$/);
    expect(t.length, id).toBeGreaterThan(' — Health Endeavors'.length);
    expect(seen.has(t), `${id} repeats the title of ${seen.get(t)}`).toBe(false);
    seen.set(t, id);
  }
  await gotoPage(page, 'ordersPanel');
  expect(await page.title()).toBe('Orders & Revenue — Health Endeavors');
});

// Dec 4: every visible table is named, and headings do not skip a level (2 -> 4).
test('tables on Tasks and Feature Flags have names; Expenses and Feature Requests headings do not skip a level', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);
  for (const id of ['tasksPanel', 'flagsPanel']) {
    await gotoPage(page, id); await page.waitForTimeout(150);
    const unnamed = await page.evaluate(() => [...document.querySelectorAll('table')].filter(t => t.getBoundingClientRect().width > 0)
      .filter(t => !t.querySelector('caption') && !t.getAttribute('aria-label') && !t.getAttribute('aria-labelledby')).map(t => (t.closest('[id]') || {}).id));
    expect(unnamed, id).toEqual([]);
  }
  for (const id of ['expensesPanel', 'featureRequestsPanel']) {
    await gotoPage(page, id); await page.waitForTimeout(150);
    const levels = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')].filter(h => h.getBoundingClientRect().width > 0)
      .map(h => +(h.getAttribute('aria-level') || h.tagName[1])));
    expect(levels.some((l, i) => i && l - levels[i - 1] > 1), id + ' ' + levels).toBe(false);
  }
});
