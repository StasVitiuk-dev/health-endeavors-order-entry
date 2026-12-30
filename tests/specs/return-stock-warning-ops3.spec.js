// OPS3 (Dec 29): a return puts bottles back on the shelf whether or not the order's bottles were ever taken off. Receiving a
// return now says what it will do to the shelf and asks first when that is doubtful: no "Take" record on the order line, or
// another return for the same line already received. A line with a Take record, or Stock per order switched off, is never
// stopped (only the effect is said). The database's own once-only rules are unchanged. Synthetic data; mocked network.
// The wording is a pure function (assets/inventory/he-order-stock.js returnStockWarning / duplicateReturnText).

const { test, expect, login, gotoPage } = require('../helpers/dashboard');
const { enableWrites } = require('../helpers/stateful-backend');
const M = require('../../assets/inventory/he-order-stock.js');
const { installStockFunctions } = require('../helpers/stock-functions-mock');

const A = 'prod-syn-a';
const on = (page) => page.addInitScript(() => { try { localStorage.setItem('he_order_stock', 'on'); } catch (e) {} });

test.describe('the words (no browser)', () => {
  test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'pure function; run once'); });

  test('no Take record: asks, shows the shelf before and after, and says what to do instead', () => {
    const w = M.returnStockWarning({ ledger: 'none', quantity: 3, sku: 'SYN-A', shelf: 20 });
    expect(w.needsConfirm).toBe(true);
    expect(w.text).toContain('no "Take" record');
    expect(w.text).toContain('20 becomes 23');
    expect(w.text).toContain('press Take on the order first');
    expect(w.text).toContain('Discard');
  });
  test('a Take record: nothing to ask, nothing to say', () => {
    const w = M.returnStockWarning({ ledger: 'taken', quantity: 3, sku: 'SYN-A', shelf: 17 });
    expect(w.needsConfirm).toBe(false);
    expect(w.note).toBe('');
  });
  test('Stock per order off: never asks; says it could not check', () => {
    const w = M.returnStockWarning({ ledger: 'unknown', quantity: 3, sku: 'SYN-A', shelf: 20 });
    expect(w.needsConfirm).toBe(false);
    expect(w.note).toContain('not checked against a Take record');
  });
  test('a manual stock change that mentions the order is shown, and still asks (it may be a different sale)', () => {
    const w = M.returnStockWarning({ ledger: 'none', quantity: 2, sku: 'SYN-A', shelf: 10, adjustments: [{ change_amount: -2, reason: 'Sold order SYN-1001', adjusted_at: '2026-12-20T10:00:00Z' }] });
    expect(w.needsConfirm).toBe(true);
    expect(w.text).toContain('-2 on 2026-12-20');
    expect(w.text).toContain('SYN-1001');
  });
  test('another return for the same line already received: asks, even with a Take record', () => {
    const w = M.returnStockWarning({ ledger: 'taken', quantity: 3, sku: 'SYN-A', shelf: 17, earlier: [{ status: 'received', received_at: '2026-12-21T09:00:00Z' }] });
    expect(w.needsConfirm).toBe(true);
    expect(w.text).toContain('already received on 2026-12-21');
    expect(w.text).toContain('twice');
  });
  test('damaged: says Damaged, not Available; nonsense input never throws', () => {
    expect(M.returnStockWarning({ ledger: 'none', quantity: 1, sku: 'SYN-A', shelf: 0, bucket: 'damaged' }).text).toContain('into Damaged');
    expect(() => M.returnStockWarning(null)).not.toThrow();
    expect(M.duplicateReturnText([])).toBe('');
    expect(M.duplicateReturnText([{ status: 'received' }])).toContain('already received');
  });
});

function seed(backend, { moves = [], extraReturns = [], adjustments = [] } = {}) {
  const invA = { product_id: A, available: 20, reserved: 0, damaged: 0, sample: 0, wholesale: 0, promotional: 0, returned: 0, recalled: 0, low_stock_threshold: null };
  Object.assign(backend.tables, {
    products: [{ id: A, name: 'SYNTHETIC product A', sku: 'SYN-A', is_active: true, status: 'active', cost: 2, retail_price: 10, wholesale_price: 6, packaging_info: null, inventory: invA, inventory_lots: [] }],
    inventory: [invA], inventory_lots: [], inventory_adjustments: adjustments, quality_checks: [], recalls: [],
    order_stock_moves: moves,
    returns: [{
      id: 'return-syn-1', order_id: 'order-syn-1', order_item_id: 'oi-syn-1', reason: 'damaged', status: 'approved', product_condition: 'resalable',
      disposition: null, refund_amount: null, approved_at: '2026-09-21T00:00:00Z', received_at: null, refunded_at: null, notes: null,
      created_at: '2026-09-20T00:00:00Z', orders: { order_number: 'SYN-1001', customer_name: 'SYNTHETIC Customer' },
      order_items: { product_name: 'SYNTHETIC product A', sku: 'SYN-A', quantity: 3 },
    }, ...extraReturns],
    orders: [],
  });
  enableWrites(backend, ['inventory', 'inventory_adjustments', 'returns']);
}
const shelf = (b) => b.tables.inventory.find(r => r.product_id === A).available;
async function openReturns(page) {
  await gotoPage(page, 'returnsPanel');
  await expect(page.locator('.markReceivedBtn').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  if (await page.locator('#inspectorOverlay').evaluate(el => el.classList.contains('open'))) await page.click('#insCloseBtn');
}
async function receive(page, answer) {
  const seen = [];
  page.once('dialog', async d => { seen.push(d.message()); if (answer) await d.accept(); else await d.dismiss(); });
  await page.selectOption('.dispositionSelect', 'restock_available');
  await page.click('.markReceivedBtn');
  return seen;
}

test.describe('Returns: Mark Received', () => {
  test('Stock per order ON, no Take record: asks; Cancel changes nothing', async ({ page, backend }) => {
    seed(backend); await on(page); await login(page); await openReturns(page);
    const seen = await receive(page, false);
    await expect.poll(() => seen.length).toBe(1);
    expect(seen[0]).toContain('no "Take" record');
    expect(seen[0]).toContain('20 becomes 23');
    await page.waitForTimeout(400);
    expect(shelf(backend)).toBe(20);
    expect(backend.tables.returns[0].status).toBe('approved');
    expect(backend.tables.inventory_adjustments).toEqual([]);
  });
  test('Stock per order ON, no Take record: OK adds the bottles once (a second press adds nothing)', async ({ page, backend }) => {
    seed(backend); await on(page); await login(page); await openReturns(page);
    await receive(page, true);
    await expect.poll(() => shelf(backend)).toBe(23);
    expect(backend.tables.returns[0].status).toBe('received');
    await page.waitForTimeout(500);
    expect(shelf(backend)).toBe(23);
    expect(backend.tables.inventory_adjustments).toHaveLength(1);
  });
  test('a Take record exists: no question, the bottles go back', async ({ page, backend }) => {
    seed(backend, { moves: [{ order_id: 'order-syn-1', order_item_id: 'oi-syn-1', kind: 'take', quantity: 3, moved_at: '2026-09-20T00:00:00Z' }] });
    await on(page); await login(page); await openReturns(page);
    let asked = false; page.on('dialog', d => { asked = true; d.dismiss(); });
    await page.selectOption('.dispositionSelect', 'restock_available');
    await page.click('.markReceivedBtn');
    await expect.poll(() => shelf(backend)).toBe(23);
    expect(asked).toBe(false);
  });
  test('Stock per order OFF (as shipped): no question; the returns that worked before still work', async ({ page, backend }) => {
    seed(backend); await login(page); await openReturns(page);
    let asked = false; page.on('dialog', d => { asked = true; d.dismiss(); });
    await page.selectOption('.dispositionSelect', 'restock_available');
    await page.click('.markReceivedBtn');
    await expect.poll(() => shelf(backend)).toBe(23);
    expect(asked).toBe(false);
  });
  test('"Discard" never asks and adds nothing', async ({ page, backend }) => {
    seed(backend); await on(page); await login(page); await openReturns(page);
    let asked = false; page.on('dialog', d => { asked = true; d.dismiss(); });
    await page.selectOption('.dispositionSelect', 'discard');
    await page.click('.markReceivedBtn');
    await expect.poll(() => backend.tables.returns[0].status).toBe('received');
    expect(asked).toBe(false);
    expect(shelf(backend)).toBe(20);
  });
  test('a second return for the same line was already received: asks, even with a Take record', async ({ page, backend }) => {
    seed(backend, {
      moves: [{ order_id: 'order-syn-1', order_item_id: 'oi-syn-1', kind: 'take', quantity: 3 }],
      extraReturns: [{ id: 'return-syn-0', order_id: 'order-syn-1', order_item_id: 'oi-syn-1', reason: 'damaged', status: 'received', disposition: 'restock_available', received_at: '2026-12-21T09:00:00Z', created_at: '2026-12-20T00:00:00Z', orders: { order_number: 'SYN-1001', customer_name: 'SYNTHETIC Customer' }, order_items: { product_name: 'SYNTHETIC product A', sku: 'SYN-A', quantity: 3 } }],
    });
    await on(page); await login(page); await openReturns(page);
    const seen = [];
    page.once('dialog', async d => { seen.push(d.message()); await d.dismiss(); });
    await page.locator('[data-return-id="return-syn-1"] .dispositionSelect').selectOption('restock_available');
    await page.locator('[data-return-id="return-syn-1"] .markReceivedBtn').click();
    await expect.poll(() => seen.length).toBe(1);
    expect(seen[0]).toContain('already received on 2026-12-21');
    await page.waitForTimeout(400);
    expect(shelf(backend)).toBe(20);
  });
  test('a manual stock change that names the order is shown in the question', async ({ page, backend }) => {
    seed(backend, { adjustments: [{ id: 'adj1', product_id: A, bucket: 'available', change_amount: -3, reason: 'Sold: order SYN-1001', adjusted_at: '2026-12-20T10:00:00Z' }] });
    await on(page); await login(page); await openReturns(page);
    const seen = await receive(page, false);
    await expect.poll(() => seen.length).toBe(1);
    expect(seen[0]).toContain('A manual stock change that mentions this order was found: -3 on 2026-12-20');
  });
});

test.describe('Returns: logging a new return for a line that already has one', () => {
  test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'form logic; run once'); });
  test('asks first; Cancel logs nothing, OK logs it', async ({ page, backend }) => {
    seed(backend, { extraReturns: [] });
    backend.tables.orders = [{ id: 'order-syn-1', order_number: 'SYN-1001', customer_name: 'SYNTHETIC Customer', status: 'paid', deleted_at: null, placed_at: '2026-09-01T00:00:00Z', channel: 'wholesale' }];
    backend.tables.order_items = [{ id: 'oi-syn-1', order_id: 'order-syn-1', sku: 'SYN-A', product_name: 'SYNTHETIC product A', quantity: 3 }];
    enableWrites(backend, ['returns']);
    await login(page); await openReturns(page);
    await page.selectOption('#retOrder', 'order-syn-1');
    await expect(page.locator('#retOrderItem')).toBeEnabled();
    await page.selectOption('#retOrderItem', 'oi-syn-1');
    await page.selectOption('#retReason', { index: 1 });
    const seen = [];
    page.once('dialog', async d => { seen.push(d.message()); await d.dismiss(); });
    await page.click('#logReturnForm button[type=submit]');
    await expect.poll(() => seen.length).toBe(1);
    expect(seen[0]).toContain('already has a return (approved)');
    await page.waitForTimeout(400);
    expect(backend.tables.returns).toHaveLength(1);
    page.once('dialog', d => d.accept());
    await page.click('#logReturnForm button[type=submit]');
    await expect.poll(() => backend.tables.returns.length).toBe(2);
  });
});

// OPS4 (Dec 30): the database rule (drafts/86, modelled in the mock) is the real guard; the page only says what it said.
test.describe('Returns: the database refuses a second receipt for a line (drafts/86 modelled)', () => {
  test('the page says the database\'s own sentence and nothing moves', async ({ page, backend }) => {
    seed(backend, {
      moves: [{ order_id: 'order-syn-1', order_item_id: 'oi-syn-1', kind: 'take', quantity: 3 }],
      extraReturns: [{ id: 'return-syn-0', order_id: 'order-syn-1', order_item_id: 'oi-syn-1', reason: 'damaged', status: 'received', disposition: 'restock_available', received_at: '2026-12-21T09:00:00Z', created_at: '2026-12-20T00:00:00Z', orders: { order_number: 'SYN-1001', customer_name: 'SYNTHETIC Customer' }, order_items: { product_name: 'SYNTHETIC product A', sku: 'SYN-A', quantity: 3 } }],
    });
    backend.tables.order_items = [{ id: 'oi-syn-1', order_id: 'order-syn-1', sku: 'SYN-A', product_name: 'SYNTHETIC product A', quantity: 3 }];
    backend.tables.orders = [{ id: 'order-syn-1', order_number: 'SYN-1001' }];
    backend.tables.feature_flags = [{ id: 'ff1', flag_key: 'stock_fn_return', label: 'r', description: 'SYNTHETIC', enabled: true }];
    installStockFunctions(backend, { oneReceiptPerLine: true });
    backend.allowUnguardedState = true;
    await on(page); await login(page); await openReturns(page);
    page.on('dialog', d => d.accept());          // the page's own question first (answered OK)
    await page.locator('[data-return-id="return-syn-1"] .dispositionSelect').selectOption('restock_available');
    await page.locator('[data-return-id="return-syn-1"] .markReceivedBtn').click();
    await expect(page.locator('#dashError')).toContainText('That order line already came back');
    await expect(page.locator('#dashError')).toContainText('Nothing was changed');
    expect(shelf(backend)).toBe(20);
    expect(backend.tables.returns.find(r => r.id === 'return-syn-1').status).toBe('approved');
    expect(backend.tables.inventory_adjustments).toEqual([]);
  });
});
