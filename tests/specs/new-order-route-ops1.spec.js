// Ops batch 1 (Dec 29): a clear "New order" route from Orders & Revenue to the existing
// manual-order tool. The tool itself is not changed: it is a separate page that may ask
// for its own sign-in, and it records the order only (no automatic stock deduction while the
// "Stock per order" step is OFF). The text must never promise otherwise.
// Synthetic data only; everything is mocked.

const fs = require('fs');
const path = require('path');
const { test, expect, login, gotoPage } = require('../helpers/dashboard');

// The manual page loads Google Fonts (blocked by the mock, harmless).
test.afterEach(({ backend }) => { backend.blocked = backend.blocked.filter(u => !u.startsWith('https://fonts.googleapis.com/')); });

test('Orders & Revenue shows a New order link to the existing manual-order page', async ({ page }) => {
  await login(page);
  await gotoPage(page, 'ordersPanel');
  const link = page.locator('#ordersPanel #newOrderLink');
  await expect(link).toBeVisible();
  await expect(link).toHaveText('New order');
  await expect(link).toHaveAttribute('href', 'manual-order-entry.html');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
  // The target is the real manual-order form that ships with the site, not a new copy.
  const target = fs.readFileSync(path.join(__dirname, '..', '..', 'manual-order-entry.html'), 'utf8');
  expect(target).toContain('New manual order');
});

test('the wording names the separate page and sign-in and does not promise automatic stock deduction', async ({ page }) => {
  await login(page);
  await gotoPage(page, 'ordersPanel');
  const text = (await page.locator('#newOrderBox').innerText()).replace(/\s+/g, ' ');
  expect(text).toMatch(/separate page: if it asks you to sign in/);
  expect(text).toMatch(/records the order only/);
  expect(text).toMatch(/Stock per order/);
  expect(text).toMatch(/switch is OFF, change the stock yourself/);
  expect(text).toMatch(/one place only/);
  expect(text).not.toMatch(/automatic(ally)? (take|deduct|remove)/i);
});

test('the link opens the manual-order page in a new tab and leaves the dashboard open', async ({ page }) => {
  await login(page);
  await gotoPage(page, 'ordersPanel');
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.click('#newOrderLink')]);
  await popup.waitForLoadState();
  await expect(popup).toHaveURL(/manual-order-entry\.html$/);
  // Same browser storage as the dashboard, so the page may already be signed in; either
  // the sign-in card or the "New manual order" form must show (never a blank page).
  await expect(popup.locator('#loginView, #appView').and(popup.locator(':visible')).first()).toBeVisible();
  await popup.close();
  await expect(page.locator('#ordersPanel.activePage')).toBeVisible();
});

test('the New order box fits the screen without sideways scrolling', async ({ page }) => {
  await login(page);
  await gotoPage(page, 'ordersPanel');
  const box = await page.locator('#newOrderBox').boundingBox();
  const vw = page.viewportSize().width;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vw + 1);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
