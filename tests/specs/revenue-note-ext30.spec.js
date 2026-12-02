// Nov 30 (launch plan must-have 5, the owner's go/no-go choice): behind the preview switch he_revenue_note
// (off), every revenue figure says what today's rule still includes (sales tax, unpaid orders, partly refunded
// orders that may count in full; docs/ops/REVENUE_REPORTING_PROPOSAL_2026-11-29.md). Text only: no figure
// changes. Off: every label is exactly as before. Synthetic data only.
const { test, expect, login, gotoPage } = require('../helpers/dashboard');

test.use({ timezoneId: 'America/Chicago', locale: 'en-US' });
test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'labels and arithmetic; run once'); });

const NOTE = "today's rule: includes sales tax and unpaid orders; partly refunded orders may count in full";
const order = (id, total, placedAt, status = 'paid') => ({ id, order_number: id.toUpperCase(), total, tax_total: '0.00', currency: 'USD', status,
  placed_at: placedAt, deleted_at: null, source: 'manual', raw_data: null, customer_name: 'SYNTHETIC', created_at: placedAt });
const switchOn = (page) => page.addInitScript(() => { try { localStorage.setItem('he_revenue_note', 'on'); } catch (e) {} });

// a paid order, a partly refunded one (counted in full by today's rule), a pending one (counted), a refunded one (left out)
function orders(at) {
  return [order('r-paid', '36.99', at), order('r-part', '36.99', at, 'partially_refunded'), order('r-pend', '36.99', at, 'pending'), order('r-ref', '36.99', at, 'refunded')];
}

for (const on of [false, true]) {
  const name = on ? 'switch ON' : 'switch OFF (default)';

  test(`${name}: Home and Orders revenue ${on ? 'say' : 'do not say'} today's rule; the figures are the same`, async ({ page, backend }) => {
    if (on) await switchOn(page);
    const now = new Date().toISOString();
    backend.tables.orders = orders(now);
    await login(page);
    const home = page.locator('#attentionPanel .stat', { hasText: "Today's revenue" });
    await expect(home.locator('.num')).toHaveText('$110.97', { timeout: 15000 });
    if (on) await expect(home.locator('.lbl')).toHaveText("Today's revenue (" + NOTE + ')');
    else await expect(home.locator('.lbl')).toHaveText("Today's revenue");
    await gotoPage(page, 'ordersPanel');
    const ord = page.locator('#orderStats .stat').nth(1);
    await expect(ord.locator('.num')).toHaveText('$110.97', { timeout: 15000 });
    if (on) await expect(ord.locator('.lbl')).toHaveText('Total revenue (cancelled and refunded excluded) (' + NOTE + ')');
    else await expect(ord.locator('.lbl')).toHaveText('Total revenue (cancelled and refunded excluded)');
  });

  test(`${name}: Daily Summary and Accounting revenue ${on ? 'say' : 'do not say'} today's rule; Tax Records unchanged`, async ({ page, backend }) => {
    if (on) await switchOn(page);
    await page.clock.setFixedTime(new Date('2026-06-15T17:00:00Z'));
    backend.tables.orders = orders('2026-06-14T17:00:00Z');
    backend.tables.expenses = [];
    await login(page);
    await gotoPage(page, 'dailySummaryPanel');
    const daily = page.locator('#dailySummaryStats .stat').nth(1);
    await expect(daily.locator('.lbl')).toHaveText(on ? 'Revenue (' + NOTE + ')' : 'Revenue', { timeout: 15000 });
    const dailyNum = await daily.locator('.num').textContent();
    await gotoPage(page, 'accountingPanel');
    await page.locator('#accountingPanel button[data-range="all"]').click();
    const acct = page.locator('#acctStats .stat').first();
    await expect(acct.locator('.lbl')).toHaveText(on ? 'Revenue (' + NOTE + ')' : 'Revenue', { timeout: 15000 });
    const acctNum = await acct.locator('.num').textContent();
    await gotoPage(page, 'taxRecordsPanel');
    const tax = page.locator('#taxStats .stat').first();
    await expect(tax.locator('.lbl')).toHaveText('Revenue', { timeout: 15000 });
    expect(dailyNum).toMatch(/^\$/);
    expect(acctNum).toMatch(/^\$/);
  });
}

test('the figures are identical with the switch off and on (Home, Daily Summary, Accounting, same data)', async ({ page, backend }) => {
  await page.clock.setFixedTime(new Date('2026-06-15T17:00:00Z'));
  backend.tables.orders = [...orders('2026-06-14T17:00:00Z'), ...orders('2026-06-15T16:00:00Z').map(o => ({ ...o, id: o.id + '-t', order_number: o.order_number + '-T' }))];
  backend.tables.expenses = [];
  await login(page);
  const read = async () => {
    const home = await page.locator('#attentionPanel .stat', { hasText: "Today's revenue" }).locator('.num').textContent();
    await gotoPage(page, 'dailySummaryPanel');
    const daily = await page.locator('#dailySummaryStats .stat').nth(1).locator('.num').textContent();
    await gotoPage(page, 'accountingPanel');
    await page.locator('#accountingPanel button[data-range="all"]').click();
    // wait for the "All time" figure itself (both days = $221.94); the page first shows the previous range, so "visible" alone can read the old number (flaked once under load, Dec 2)
    await expect(page.locator('#acctStats .stat').first().locator('.num')).toHaveText('$221.94', { timeout: 15000 });
    const acct = await page.locator('#acctStats .stat').first().locator('.num').textContent();
    return { home, daily, acct };
  };
  await expect(page.locator('#attentionPanel .stat', { hasText: "Today's revenue" }).locator('.num')).toHaveText('$110.97', { timeout: 15000 });
  const off = await read();
  await page.evaluate(() => localStorage.setItem('he_revenue_note', 'on'));
  await page.reload();
  await expect(page.locator('#attentionPanel .stat', { hasText: "Today's revenue" }).locator('.lbl')).toContainText(NOTE, { timeout: 15000 });
  const on = await read();
  await expect(page.locator('#acctStats .stat').first().locator('.lbl')).toContainText(NOTE);
  expect(on).toEqual(off);
});
