// Dec 1, 2026: Emergency when the database has no system_mode table (and no agent_controls table).
// Neither table has ever been confirmed in production by a read-only look: Query C (version 4) prints "table not
// found" for them, and on the copy shaped like production both are missing. The launch runbooks
// (QUERY_C_OWNER_RUN_GUIDE.md "Sitting card", TEST_ORDER_CHECKLIST.md check 8, LAUNCH_CRITICAL_CHECKLIST.md) state
// what happens then; this spec proves it on the page with the mock database answering exactly as Supabase does for a
// missing table (404, PGRST205). Synthetic data only.
//   1 the page says plainly that the system mode could not be loaded; no mode banner is shown
//   2 Emergency (password + confirmation) still switches Shopify Order Sync OFF, the one thing the order import obeys
//   3 the page does NOT report success. It first says Emergency was not confirmed (the mode could not be recorded) and
//     that Agent #7 could not be paused; then the page reloads the mode, which fails again, and the error box ends on
//     "Could not load system mode: Could not find the table 'public.system_mode' …" (found Dec 1: that reload replaces
//     the Emergency message in the box; every message is also shown as a red notice). It never says that Order Sync
//     was switched off: the proof is the Shopify Order Sync switch shown OFF on Feature Flags. No success message, no
//     Emergency banner
//   4 choosing Normal afterwards fails with a plain error and touches nothing: Shopify Order Sync stays OFF until the
//     owner switches it on by hand (Feature Flags), exactly as the test order's check 8 says
const { test, expect, login, gotoPage, OWNER_USER } = require('../helpers/dashboard');

const writes = (backend, table) => backend.tableWrites().filter(r => r.table === table);

function seed(backend) {
  backend.tables.feature_flags = [{ id: 'ff-1', flag_key: 'shopify_order_sync', label: 'SYNTHETIC Shopify Order Sync', description: 'SYNTHETIC flag', enabled: true }];
  backend.missingTables = ['system_mode', 'agent_controls'];
}
// every text the page's error box shows, in order (it keeps only the latest; a reload can replace a message)
async function recordErrors(page) {
  await page.addInitScript(() => {
    window.__dashErrors = [];
    document.addEventListener('DOMContentLoaded', () => {
      const el = document.getElementById('dashError'); if (!el) return;
      new MutationObserver(() => { if (el.textContent) window.__dashErrors.push(el.textContent); }).observe(el, { childList: true, characterData: true, subtree: true });
    });
  });
}
const errorsSeen = (page) => page.evaluate(() => window.__dashErrors.join('\n---\n'));
async function openFlags(page) {
  await gotoPage(page, 'flagsPanel');
  await page.waitForLoadState('networkidle');
  const overlay = page.locator('#inspectorOverlay');
  if (await overlay.evaluate(el => el.classList.contains('open'))) await page.click('#insCloseBtn');
}
async function confirmPassword(page) {
  await expect(page.locator('#reauthOverlay')).toBeVisible();
  await page.fill('#reauthPassword', OWNER_USER.password);
  await page.click('#reauthConfirmBtn');
  await expect(page.locator('#reauthOverlay')).toBeHidden();
}
async function chooseMode(page, mode) {
  await page.selectOption('#systemModeSelect', mode);
  if (mode === 'EMERGENCY') page.once('dialog', d => d.accept());
  await page.click('#systemModeChangeBtn');
  await confirmPassword(page);
}

test.describe('Emergency without the system_mode and agent_controls tables', () => {
  test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'one browser size is enough: no layout is checked'); });

  test('the page says the mode could not be loaded, and shows no mode banner', async ({ page, backend }) => {
    seed(backend);
    await login(page);
    await openFlags(page);
    await expect(page.locator('#dashError')).toContainText('Could not load system mode');
    await expect(page.locator('#systemModeBanner')).toBeHidden();
    await expect(page.locator('#systemModeSelect')).toHaveValue('NORMAL');   // treated as Normal
  });

  test('Emergency still switches Shopify Order Sync off, and says what it could not do (no success message)', async ({ page, backend }) => {
    seed(backend);
    await recordErrors(page);
    await login(page);
    await openFlags(page);
    await chooseMode(page, 'EMERGENCY');
    await expect.poll(() => writes(backend, 'feature_flags').length).toBeGreaterThan(0);
    // the switch the order import reads is off in the database
    expect(backend.tables.feature_flags[0].enabled).toBe(false);
    expect(writes(backend, 'feature_flags').every(w => w.body.enabled === false)).toBe(true);
    // what the page said, in order: the Emergency outcome, then the reload of the mode failing again
    await expect.poll(() => errorsSeen(page)).toContain('Emergency mode was NOT confirmed');
    const seen = await errorsSeen(page);
    expect(seen).toContain('The mode could not be recorded');
    expect(seen).toContain('Agent #7 (Customer Service) could NOT be paused');
    expect(seen).not.toContain('Shopify Order Sync could NOT be switched off');
    expect(seen).not.toContain('switched off anyway');   // the sync is off, but no message says so
    expect(seen.indexOf('Emergency mode was NOT confirmed')).toBeLessThan(seen.lastIndexOf('Could not load system mode'));
    // the box ends on the failed reload of the mode (the Emergency message is replaced there)
    await expect(page.locator('#dashError')).toContainText('Could not load system mode');
    await expect(page.locator('.toast', { hasText: 'System mode changed to' })).toHaveCount(0);
    await expect(page.locator('#systemModeBanner')).toBeHidden();
    // the Feature Flags page shows the switch off after the reload the handler does
    await expect(page.locator('.flagRow[data-id="ff-1"] .flagToggle')).not.toBeChecked();
  });

  test('Normal afterwards fails plainly and changes nothing: Order Sync stays off until switched on by hand', async ({ page, backend }) => {
    seed(backend);
    await recordErrors(page);
    await login(page);
    await openFlags(page);
    await chooseMode(page, 'EMERGENCY');
    await expect.poll(() => backend.tables.feature_flags[0].enabled).toBe(false);
    const before = writes(backend, 'feature_flags').length;
    await chooseMode(page, 'NORMAL');
    await expect.poll(() => errorsSeen(page)).toContain('Could not change system mode');
    await page.waitForTimeout(300);
    expect(writes(backend, 'feature_flags').length).toBe(before);
    expect(backend.tables.feature_flags[0].enabled).toBe(false);
  });
});
