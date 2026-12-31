// OPS5 (Dec 31): four small screen fixes from the first-week review (docs/ops/FIRST_WEEK_REVIEW_FINDINGS_2026-12-30.md).
//   F2  Orders list: a labelled "Select order" button that ONLY fills in and focuses Stock per order. It writes nothing, never presses
//       Find or Take. Delete keeps its wording, its red look and its re-sign-in step.
//   F3  The line beside New order keeps three things apart (this browser's switch / does the database part answer / a full Take is
//       NOT verified from this screen) and never reassures from a switch alone.
//   F5  Returns is its own line in the Two-person daily menu (same page, same permissions).
//   F6  A Stock column on the Orders list from the stock records for exactly that order's id: Taken / Given back / Partly taken /
//       Not taken yet / Cannot verify. An error, a cut-short read, no lines, or a record that belongs to another order is "Cannot verify",
//       never "Not taken yet".
// Synthetic data, mocked network. Nothing here writes to any real system.
const { test, expect, login, gotoPage } = require('../helpers/dashboard');
const MENU = require('../../assets/views/he-menu-layouts.js');

const id = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const on = (page) => page.addInitScript(() => { try { localStorage.setItem('he_order_stock', 'on'); } catch (e) {} });
const order = (n, num, status) => ({ id: id(n), order_number: num, customer_name: 'SYNTHETIC ' + num, placed_at: '2026-12-29T15:00:00Z', status: status || 'paid', channel: 'wholesale', total: 10 * n, currency: 'USD', deleted_at: null });
function seed(backend, extra) {
  backend.tables.orders = [order(1, 'SYN-5001'), order(2, 'SYN-5002'), order(3, 'SYN-5003'), order(4, 'SYN-5004'), order(5, 'SYN-5005'), order(6, 'SYN-5006')];
  backend.tables.order_items = [
    { id: id(11), order_id: id(1), sku: 'SYN-A', product_name: 'SYNTHETIC A', quantity: 2 },
    { id: id(21), order_id: id(2), sku: 'SYN-A', product_name: 'SYNTHETIC A', quantity: 1 },
    { id: id(31), order_id: id(3), sku: 'SYN-A', product_name: 'SYNTHETIC A', quantity: 1 }, { id: id(32), order_id: id(3), sku: 'SYN-B', product_name: 'SYNTHETIC B', quantity: 1 },
    { id: id(41), order_id: id(4), sku: 'SYN-A', product_name: 'SYNTHETIC A', quantity: 1 },
    { id: id(51), order_id: id(5), sku: 'SYN-A', product_name: 'SYNTHETIC A', quantity: 1 },
    // order 6 has no lines at all
  ];
  backend.tables.order_stock_moves = [
    { order_id: id(1), order_item_id: id(11), kind: 'take', quantity: 2 },                                         // 1: taken
    { order_id: id(3), order_item_id: id(31), kind: 'take', quantity: 1 },                                         // 3: partly (one of two lines)
    { order_id: id(4), order_item_id: id(41), kind: 'take', quantity: 1 }, { order_id: id(4), order_item_id: id(41), kind: 'give_back', quantity: 1 },   // 4: given back
    { order_id: id(5), order_item_id: id(21), kind: 'take', quantity: 1 },                                         // 5: a record that points at ORDER 2's line: does not belong
  ];
  if (extra) extra(backend);
}
const states = (page) => page.locator('#ordersTableWrap td[data-ostate]').evaluateAll(tds => Object.fromEntries(tds.map(td => [td.getAttribute('data-ostate'), td.textContent.trim()])));
// every write to a stock or order table, and any call of the take / give-back functions (the page makes other, read-only function calls on load)
const writes = (backend) => backend.tableWrites().filter(r => ['order_stock_moves', 'inventory', 'inventory_adjustments', 'orders', 'returns'].includes(r.table))
  .concat(backend.requests.filter(r => r.rpc === 'take_order_stock' || r.rpc === 'give_back_order_stock'));

test.describe('F5: Returns in the Two-person daily menu (no browser)', () => {
  test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'pure; run once'); });
  const TODAY = [{ label: 'Sales', color: '#f00', pages: [{ id: 'ordersPanel', label: 'Orders & Revenue' }, { id: 'returnsPanel', label: 'Returns' }] }];
  test('Returns is its own line after Orders, with the existing destination; the other layouts are unchanged', () => {
    const d = MENU.build('e', TODAY).groups.find(g => g.label === 'Sales').pages;   // layout e is the Two-person menu as it was when Returns was added (Dec 31); the reorganised d is tested in menu-organized-ops6
    expect(d.map(p => p.id)).toEqual(['ordersPanel', 'returnsPanel']);
    expect(d.every(p => p.tabs.length === 1)).toBe(true);
    const a = MENU.build('a', TODAY).groups.find(g => g.label === 'Sales').pages;
    expect(a.map(p => p.id)).toEqual(['ordersPanel']);
    expect(a[0].tabs.map(t => t.id)).toEqual(['ordersPanel', 'returnsPanel']);
    expect(['a', 'b', 'c', 'e'].map(k => MENU.count(MENU.build(k, TODAY)))).toEqual([1, 1, 1, 2]);
  });
});

test.describe('F5 in the page', () => {
  test('the menu line Returns opens the Returns page', async ({ page, backend }) => {
    seed(backend);
    await page.addInitScript(() => { try { localStorage.setItem('he_menu_layout', 'e'); } catch (e) {} });
    await login(page);
    await page.waitForLoadState('networkidle');
    const w = page.viewportSize().width;
    if (w < 700) await page.click('#menuToggleBtn');
    await page.locator('nav, #sidebar, .sidebar').getByText('Returns', { exact: true }).first().click();
    await expect(page.locator('#returnsPanel')).toBeVisible();
  });
});

test.describe('F3: the line beside New order', () => {
  const line = (page) => page.locator('#newOrderStatus');
  test('switch off: says so and sends the person to Inventory', async ({ page, backend }) => {
    seed(backend); await login(page); await gotoPage(page, 'ordersPanel');
    await expect(line(page)).toContainText('switched off in this browser');
    await expect(line(page)).toContainText('take its bottles off stock yourself');
  });
  test('on, and the database part answers: still says a full Take is not verified from this screen', async ({ page, backend }) => {
    seed(backend); await on(page); await login(page); await gotoPage(page, 'ordersPanel');
    await expect(line(page)).toContainText('its database part answers');
    await expect(line(page)).toContainText('has not been verified from this screen');
    await expect(line(page)).not.toContainText(/is working|is ready|verified end to end/i);
  });
  test('on, but the database part is not installed: says NOT installed and what to do instead', async ({ page, backend }) => {
    seed(backend); await on(page);
    await page.context().route(/\/rest\/v1\/order_stock_moves\?/, r => r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST205', message: "Could not find the table 'public.order_stock_moves' in the schema cache" }) }));
    await login(page); await gotoPage(page, 'ordersPanel');
    await expect(line(page)).toContainText('NOT installed');
    await expect(line(page)).toContainText('adjust the stock in Inventory yourself');
  });
  test('on, but it cannot be checked (an error that says nothing about the table): says so, does not reassure', async ({ page, backend }) => {
    seed(backend); await on(page);
    await page.context().route(/\/rest\/v1\/order_stock_moves\?/, r => r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"synthetic outage"}' }));
    await login(page); await gotoPage(page, 'ordersPanel');
    await expect(line(page)).toContainText('could not check its database part');
    await expect(line(page)).toContainText('Do not rely on it');
  });
});

test.describe('F6: the Stock column (from the stock records for that exact order)', () => {
  test('Taken / Partly taken / Given back / Not taken yet / Cannot verify, each for the right reason', async ({ page, backend }) => {
    seed(backend); await on(page); await login(page); await gotoPage(page, 'ordersPanel');
    await expect.poll(async () => (await states(page))[id(1)]).toBe('Taken');
    const s = await states(page);
    expect(s[id(1)]).toBe('Taken');
    expect(s[id(2)]).toBe('Not taken yet');           // reads succeeded, it has a line, no record for it
    expect(s[id(3)]).toBe('Partly taken');
    expect(s[id(4)]).toBe('Given back');
    expect(s[id(5)]).toBe('Cannot verify');           // a record for this order points at ANOTHER order's line: ambiguous
    expect(s[id(6)]).toBe('Cannot verify');           // no lines: nothing to take, no basis for any claim
  });
  test('the stock-record read fails: EVERY order says Cannot verify, none says Not taken yet', async ({ page, backend }) => {
    seed(backend); await on(page);
    await page.context().route(/\/rest\/v1\/order_stock_moves\?.*order_id=in/, r => r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"synthetic"}' }));
    await login(page); await gotoPage(page, 'ordersPanel');
    await expect.poll(async () => Object.values(await states(page)).length).toBeGreaterThan(0);
    await page.waitForTimeout(600);
    expect(Object.values(await states(page)).every(v => v === 'Cannot verify')).toBe(true);
  });
  test('the order-lines read fails: Cannot verify everywhere (the records alone are not enough to say "not taken")', async ({ page, backend }) => {
    seed(backend); await on(page);
    await page.context().route(/\/rest\/v1\/order_items\?.*order_id=in/, r => r.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"synthetic"}' }));
    await login(page); await gotoPage(page, 'ordersPanel');
    await page.waitForTimeout(800);
    expect(Object.values(await states(page)).every(v => v === 'Cannot verify')).toBe(true);
  });
  test('an order identified by a number that two orders share is never matched by number (ids only)', async ({ page, backend }) => {
    seed(backend, b => { b.tables.orders[1].order_number = 'SYN-5001'; });   // two orders now show the same number
    await on(page); await login(page); await gotoPage(page, 'ordersPanel');
    await expect.poll(async () => (await states(page))[id(1)]).toBe('Taken');
    expect((await states(page))[id(2)]).toBe('Not taken yet');               // order 1's record never leaks onto order 2
  });
  test('an employee or the switch being off: no Stock column and no Select order button', async ({ page, backend }) => {
    seed(backend); await login(page); await gotoPage(page, 'ordersPanel');
    await expect(page.locator('#ordersTableWrap td[data-ostate]')).toHaveCount(0);
    await expect(page.locator('#ordersTableWrap [data-selectorder]')).toHaveCount(0);
  });
  test('an employee (switch on): no column, no button (they cannot change stock)', async ({ page, backend }) => {
    seed(backend); backend.tables.profiles[0].role = 'employee'; await on(page); await login(page); await gotoPage(page, 'ordersPanel');
    await expect(page.locator('#ordersTableWrap td[data-ostate]')).toHaveCount(0);
    await expect(page.locator('#ordersTableWrap [data-selectorder]')).toHaveCount(0);
  });
});

test.describe('F2: Select order only fills in and focuses; Delete is unchanged', () => {
  test('it fills in the number, moves the cursor there, and writes NOTHING (also pressed twice)', async ({ page, backend }) => {
    seed(backend); await on(page); await login(page); await gotoPage(page, 'ordersPanel');
    const row = page.locator('#ordersTableWrap tr[data-id="' + id(2) + '"]');
    const btn = row.locator('[data-selectorder]');
    await expect(btn).toHaveText('Select order');
    await expect(btn).toHaveAttribute('aria-label', /nothing is taken off stock/);
    await btn.click(); await btn.click();
    await expect(page.locator('#osOrder')).toHaveValue('SYN-5002');
    await expect(page.locator('#osOrder')).toBeFocused();
    expect(writes(backend)).toEqual([]);                                                       // no write, no take, no give back
    await expect(page.locator('#orderStockHost button[data-os="take"]')).toHaveCount(0);       // no order found, nothing to press
    expect(backend.tables.order_stock_moves.length).toBe(5);                                 // unchanged (the 5 seeded records)
  });
  test('selecting another order clears a previously found one (a Take button can never belong to the wrong order)', async ({ page, backend }) => {
    seed(backend);
    backend.rpc.take_order_stock = () => { throw new Error('must not be called'); };
    await on(page); await login(page); await gotoPage(page, 'ordersPanel');
    await page.locator('#osOrder').fill('SYN-5002'); await page.locator('#osOrder').press('Enter');
    await expect(page.locator('#orderStockHost button[data-os="take"]')).toBeVisible();
    await page.locator('#ordersTableWrap tr[data-id="' + id(3) + '"] [data-selectorder]').click();
    await expect(page.locator('#osOrder')).toHaveValue('SYN-5003');
    await expect(page.locator('#orderStockHost button[data-os="take"]')).toHaveCount(0);
    expect(writes(backend)).toEqual([]);
  });
  test('keyboard: Tab reaches Select order, Enter fills in the box and moves focus there', async ({ page, backend }) => {
    seed(backend); await on(page); await login(page); await gotoPage(page, 'ordersPanel');
    const btn = page.locator('#ordersTableWrap tr[data-id="' + id(1) + '"] [data-selectorder]');
    await btn.focus(); await expect(btn).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#osOrder')).toBeFocused();
    await expect(page.locator('#osOrder')).toHaveValue('SYN-5001');
  });
  test('Delete keeps its word, its red look and its own re-sign-in step; it is a separate button from Select order', async ({ page, backend }) => {
    seed(backend); await on(page); await login(page); await gotoPage(page, 'ordersPanel');
    const row = page.locator('#ordersTableWrap tr[data-id="' + id(2) + '"]');
    await expect(row.locator('.deleteOrderBtn')).toHaveText('Delete');
    await expect(row.locator('.deleteOrderBtn')).toHaveClass(/deny/);
    expect(await row.locator('.deleteOrderBtn').evaluate(e => getComputedStyle(e).backgroundColor)).not.toBe(await row.locator('[data-selectorder]').evaluate(e => getComputedStyle(e).backgroundColor));
    await row.locator('[data-selectorder]').click();
    expect(backend.tables.orders.every(o => !o.deleted_at)).toBe(true);                         // selecting never deletes
  });
});

test.describe('layouts at the current size (390 and 1100)', () => {
  test('the Orders list with the Stock column and Select order has no sideways scrolling and tap targets of 24px or more', async ({ page, backend }) => {
    seed(backend); await on(page); await login(page); await gotoPage(page, 'ordersPanel');
    await expect.poll(async () => (await states(page))[id(1)]).toBe('Taken');
    const m = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, small: [...document.querySelectorAll('#ordersTableWrap [data-selectorder], #ordersTableWrap .deleteOrderBtn')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 24).length }));
    expect(m.over).toBeLessThanOrEqual(0);
    expect(m.small).toBe(0);
  });
});
