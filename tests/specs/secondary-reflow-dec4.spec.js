// Dec 4: the older pages reflow on a very narrow screen (WCAG 1.4.10: 320 px is 400% zoom; 280 px is a folded phone):
// the page itself never scrolls sideways. Found by a width probe: dashboard.html overflowed by 65 px at 320 px (the
// header's buttons and the activity times), the manual order page by 17 px at 280 px (the signed-in email). Synthetic data only.
const { test, expect, login } = require('../helpers/dashboard');
test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'sets its own viewport; run once'); });

const PAGES = ['/search.html', '/dashboard.html', '/manual-order-entry.html', '/index.html', '/change-password.html'];
for (const width of [280, 320, 360]) {
  test(`${width} px: no older page scrolls sideways`, async ({ page, backend }) => {
    test.setTimeout(120000);
    const now = new Date().toISOString();
    backend.rpc.global_search = [{ result_type: 'customer', label: 'SYNTHETIC Customer One', subtitle: 'SYNTHETIC subtitle' }];
    Object.assign(backend.tables, {
      owner_dashboard_summary: [{ system_mode: 'NORMAL', open_incidents: 0, critical_incidents: 0, open_tasks: 1, overdue_tasks: 0, open_alerts: 0, security_changes_last_24h: 0 }],
      owner_dashboard_recent_activity: [{ item_type: 'task', label: 'SYNTHETIC task with a fairly long name to wrap', status: 'in_progress', created_at: now }],
      ai_decision_log: [], business_rules: [] });
    await login(page);
    await page.setViewportSize({ width, height: 800 });
    const bad = [];
    for (const f of PAGES) {
      await page.goto(f);
      await page.waitForTimeout(500);
      const over = await page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth);
      if (over > 1) bad.push(`${f} +${over}px`);
    }
    expect(bad).toEqual([]);
  });
}

// Dec 4: the "Recent activity" and "AI spending" cards touched each other (no gap between stacked cards).
test('dashboard.html: stacked cards have a gap between them', async ({ page, backend }) => {
  Object.assign(backend.tables, { owner_dashboard_summary: [{ system_mode: 'NORMAL', open_incidents: 0, critical_incidents: 0, open_tasks: 0, overdue_tasks: 0, open_alerts: 0, security_changes_last_24h: 0 }], owner_dashboard_recent_activity: [], ai_decision_log: [], business_rules: [] });
  await login(page);
  await page.goto('/dashboard.html');
  await expect(page.locator('.card').nth(1)).toBeVisible();
  const gap = await page.evaluate(() => { const c = [...document.querySelectorAll('.card')]; return c[1].getBoundingClientRect().top - c[0].getBoundingClientRect().bottom; });
  expect(gap).toBeGreaterThanOrEqual(8);
});
