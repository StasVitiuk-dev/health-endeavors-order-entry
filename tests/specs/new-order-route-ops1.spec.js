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

test('the visible block is the button plus one short stock status; the detail sits in a closed "How this works"', async ({ page }) => {
  await login(page);
  await gotoPage(page, 'ordersPanel');
  const status = (await page.locator('#newOrderStatus').innerText()).replace(/\s+/g, ' ');
  expect(status).toMatch(/Stock is not taken off automatically/);
  expect(status).toMatch(/take its bottles off stock yourself \(Inventory\)/);
  expect(status.length).toBeLessThan(200);                                   // one short line, not prose
  await expect(page.locator('#newOrderHelp')).not.toHaveAttribute('open', /.*/);
  await expect(page.locator('#newOrderHelp p').first()).toBeHidden();         // closed: nothing but the summary shows
  await expect(page.locator('#newOrderHelp summary')).toHaveText('How this works');
  const help = (await page.locator('#newOrderHelp').evaluate(el => el.textContent)).replace(/\s+/g, ' ');
  expect(help).toMatch(/separate|Manual Order Entry page in a new tab/);
  expect(help).toMatch(/sign in, use your usual dashboard email and password/);
  expect(help).toMatch(/enter each sale once/i);
  expect(help).toMatch(/Shopify \(by hand\)/);
  expect(help).toMatch(/type its Shopify order number/);
  await page.locator('#newOrderHelp summary').click();
  await expect(page.locator('#newOrderHelp p').first()).toBeVisible();
});

test('the wording never tells an operator to switch things, and never promises automatic stock or duplicate-free import', async ({ page }) => {
  await login(page);
  await gotoPage(page, 'ordersPanel');
  const all = (await page.locator('#newOrderBox').evaluate(el => el.textContent)).replace(/\s+/g, ' ');
  expect(all).not.toMatch(/keep shopify order import off/i);                  // no "turn it off and nothing doubles" promise
  expect(all).not.toMatch(/switch (it )?(on|off)|turn (it )?(on|off)|toggle/i);
  expect(all).not.toMatch(/automatically (take|deduct|remove)/i);
  expect(all).not.toMatch(/records the order only/i);                         // contradicted the stock line on the same page
  expect(all).not.toMatch(/nothing is counted twice|no duplicates/i);
});

test('when the browser switch for Stock per order is on, the status asks for a check instead of reassuring', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('he_order_stock', 'on'); } catch (e) { /* storage blocked */ } });
  await login(page);
  await gotoPage(page, 'ordersPanel');
  // Dec 31: the line keeps the browser switch, the database part and a full Take apart (details: order-screen-fixes-ops5.spec.js)
  await expect(page.locator('#newOrderStatus')).toContainText(/its database part|database part|page part/);
  await expect(page.locator('#newOrderStatus')).toContainText(/not been verified from this screen|NOT installed|Do not rely on it|could not check/);
  await expect(page.locator('#newOrderStatus')).not.toContainText(/verified end to end|is working|is ready/i);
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

// A screenshot review caught the link text being the same colour as its button (a general
// "links in a panel" rule outranked it). The text must be readable in light and dark themes.
async function contrastOf(page) {
  return page.evaluate(() => {
    const el = document.getElementById('newOrderLink'), cs = getComputedStyle(el);
    const rgb = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m.slice(0, 3); };
    const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const a = lum(rgb(cs.color)), b = lum(rgb(cs.backgroundColor));
    return { ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), color: cs.color, bg: cs.backgroundColor };
  });
}
for (const theme of ['light', 'dark']) {
  test('the New order link text is readable on its button (' + theme + ' theme)', async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await login(page);
    await gotoPage(page, 'ordersPanel');
    const c = await contrastOf(page);
    expect(c.ratio, JSON.stringify(c)).toBeGreaterThanOrEqual(4.5);
  });
}
