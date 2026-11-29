// Returns and corrections on the Returns page (owner's rules of Nov 22, D-ops-5),
// the last screens on drafts/40, behind the he_receiving_store switch (not on the
// Feature Flags page). Customer returns wait "awaiting inspection" until the owner
// inspects them (opened or used skincare is never restocked); returns to a
// supplier wait for the owner's approval; the owner corrects a wrong stock
// movement with a reason, as a new linked movement. Runs the page against a REAL
// throwaway Postgres with drafts/40 (and drafts/44 for staff) installed; skips
// where it is not running. All data is made up.
const fs = require('fs');
const path = require('path');
const { test, expect, login, gotoPage } = require('../helpers/dashboard');
const { pgBridge, pgAvailable } = require('../helpers/pg-bridge');
const { unnamedControls } = require('../helpers/a11y-audit');

const DRAFTS = path.resolve(__dirname, '..', '..', 'docs', 'ops', 'sql', 'drafts');
const INSTALL = path.join(DRAFTS, '40_DRAFT_partial_receiving_returns.sql');
const STAFF_PO = fs.readFileSync(path.join(DRAFTS, '44_DRAFT_staff_read_purchase_orders.sql'), 'utf8');
const TABLES = ['orders', 'order_items', 'products', 'purchase_orders', 'purchase_order_items', 'supplier_returns', 'customer_return_inspections', 'stock_movements'];
const RPCS = ['record_customer_return', 'decide_customer_return', 'submit_supplier_return', 'decide_supplier_return', 'correct_stock_movement'];
const P = '00000000-0000-4000-8000-0000000006b1', SUP = '00000000-0000-4000-8000-0000000006c1', PO = '00000000-0000-4000-8000-0000000006d1', IT = '00000000-0000-4000-8000-0000000006d2';
const ORD = '00000000-0000-4000-8000-0000000006e1', OI = '00000000-0000-4000-8000-0000000006e2';
const SEED = "insert into products (id, name, sku) values ('" + P + "','SYNTHETIC Honey Milk 8 oz','SYN-RTN-A');" +
  "insert into inventory (product_id, available, damaged) values ('" + P + "', 5, 0);" +
  "insert into suppliers (id, name, supplier_type, is_active) values ('" + SUP + "','SYN Lotion Lab','lab',true);" +
  "insert into purchase_orders (id, po_number, supplier_id, status, payment_status, created_at) values ('" + PO + "','SYN-PO-060','" + SUP + "','received','unpaid', now());" +
  "insert into purchase_order_items (id, purchase_order_id, product_id, sku, description, quantity, unit_cost, quantity_received) values ('" + IT + "','" + PO + "','" + P + "','SYN-RTN-A','Honey Milk 8 oz',10,4.25,10);" +
  "insert into orders (id, channel, status, order_number, placed_at) values ('" + ORD + "','synthetic','paid','SYN-RTN-1001', now());" +
  "insert into order_items (id, order_id, sku, product_name, quantity, unit_price, line_total) values ('" + OI + "','" + ORD + "','SYN-RTN-A','Honey Milk 8 oz',3,18.5,55.5);";
async function on(page) { await page.addInitScript(() => { try { localStorage.setItem('he_receiving_store', 'on'); } catch (e) {} }); }
async function open(page) { await gotoPage(page, 'returnsPanel'); await expect(page.locator('#stockReturnsHost .stockReturns')).toHaveCount(1); }
const needPg = () => test.skip(!pgAvailable(), 'needs the local throwaway Postgres (not available here, e.g. GitHub CI)');
const msg = (page) => page.locator('#stockReturnsHost [data-rtnmessage]');
async function customerReturn(page, qty) {
  const host = page.locator('#stockReturnsHost');
  await host.locator('#rtnCrLine').selectOption(OI);
  await host.locator('#rtnCrQty').fill(String(qty));
  await host.locator('form[data-rtnform="cr"] button[type="submit"]').click();
}
async function supplierReturn(page, f) {
  const host = page.locator('#stockReturnsHost');
  await host.locator('#rtnSrLine').selectOption(IT);
  await host.locator('#rtnSrQty').fill(String(f.qty));
  await host.locator('#rtnSrFrom').selectOption(f.from);
  await host.locator('#rtnSrReason').fill(f.reason);
  if (f.replacement) await host.locator('#rtnSrRepl').check();
  await host.locator('form[data-rtnform="sr"] button[type="submit"]').click();
}

test('switch OFF (the default): the Returns page is unchanged', async ({ page }) => {
  await login(page); await gotoPage(page, 'returnsPanel');
  await expect(page.locator('#stockReturnsHost')).toBeEmpty();
});

test('switch ON but not installed (production today): says so and saves nothing', async ({ page }, ti) => {
  test.skip(ti.project.name !== 'desktop', 'run once');
  await page.route(/\/rest\/v1\/(supplier_returns|customer_return_inspections|stock_movements|rpc\/(record_customer|decide_customer|submit_supplier|decide_supplier|correct_stock))/, r => r.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ code: 'PGRST205', message: "Could not find the table 'public.supplier_returns' in the schema cache" }) }));
  await on(page); await login(page); await open(page);
  await expect(page.locator('#stockReturnsHost [data-rtnnote]')).toContainText('not installed in the database yet');
  await expect(page.locator('#stockReturnsHost form')).toHaveCount(0);
});

test('a shop with many orders: the returns screen asks only for the lines of the orders it shows, 150 orders at a time, page by page (Nov 29)', async ({}, ti) => {
  test.skip(ti.project.name !== 'desktop', 'Node-only; run once');
  const R = require('../../assets/inventory/he-receiving-store.js');
  const uid = (p, n) => '00000000-0000-4000-' + p + '-' + String(n).padStart(12, '0');
  // made-up database: 400 recent orders with one line each, the newest also with 2,500 more lines, and
  // 3,000 lines of orders older than the 200 the screen shows (stored first, as an old shop's would be)
  const orders = [], items = [];
  for (let n = 0; n < 3000; n++) items.push({ id: uid('9000', n), order_id: uid('7000', 999), sku: 'SYN-OLD', product_name: 'old', quantity: 1 });
  for (let n = 0; n < 400; n++) {
    orders.push({ id: uid('8000', n), order_number: '#' + (5000 + n), status: 'paid', deleted_at: null, placed_at: new Date(Date.UTC(2026, 10, 1) + n * 60000).toISOString() });
    items.push({ id: uid('a000', n), order_id: uid('8000', n), sku: 'SYN-' + n, product_name: 'SYNTHETIC ' + n, quantity: 1 });
  }
  for (let n = 0; n < 2500; n++) items.push({ id: uid('b000', n), order_id: uid('8000', 399), sku: 'SYN-BIG', product_name: 'SYNTHETIC big', quantity: 1 });
  const tables = { orders, order_items: items };
  const asked = [];
  const client = { from: (t) => { const q = { t, f: [] };
    const chain = { select: () => chain, eq: () => chain,
      in: (k, v) => { q.f.push(r => v.includes(r[k])); q.inCount = v.length; return chain; },
      gt: (k, v) => { q.f.push(r => r[k] > v); q.after = v; return chain; },
      order: (k, o) => { q.ord = [k, o && o.ascending === false]; return chain; },
      limit: async (n) => {
        asked.push({ t, inCount: q.inCount, after: q.after });
        let rows = (tables[t] || []).filter(r => q.f.every(f => f(r)));
        if (q.ord) rows = rows.slice().sort((a, b) => (a[q.ord[0]] < b[q.ord[0]] ? -1 : a[q.ord[0]] > b[q.ord[0]] ? 1 : 0) * (q.ord[1] ? -1 : 1));
        return { data: rows.slice(0, Math.min(n, perReply)), error: null };
      } };
    return chain; }, rpc: async () => ({ data: null, error: null }) };
  let perReply = Infinity;
  const L = await R.createStore({ client, enabled: true, role: 'owner' }).loadReturns();
  expect(L.ok).toBe(true);
  // the 200 newest orders are shown, each with its own line; the newest also with its 2,500 more
  expect(L.orderLines.filter(l => l.sku !== 'SYN-BIG').length).toBe(200);
  expect(L.orderLines.filter(l => l.sku === 'SYN-BIG').length).toBe(2500);
  expect(L.orderLines.some(l => l.sku === 'SYN-OLD')).toBe(false);
  const reads = asked.filter(a => a.t === 'order_items');
  expect(Math.max(...reads.map(a => a.inCount))).toBeLessThanOrEqual(150);   // the address stays short
  expect(reads.some(a => a.after != null)).toBe(true);                         // it paged past one full read
  // a server that hands over fewer rows per reply than asked (here 300; Supabase's default is 1,000): still every line
  perReply = 300;
  const L2 = await R.createStore({ client, enabled: true, role: 'owner' }).loadReturns();
  expect([L2.ok, L2.orderLines.filter(l => l.sku === 'SYN-BIG').length, L2.orderLines.length]).toEqual([true, 2500, 2700]);
});

test('a shop with many return checks: "can come back" counts every check of the lines shown, not only the newest 200 (Nov 29)', async ({}, ti) => {
  test.skip(ti.project.name !== 'desktop', 'Node-only; run once');
  const R = require('../../assets/inventory/he-receiving-store.js');
  const uid = (p, n) => '00000000-0000-4000-' + p + '-' + String(n).padStart(12, '0');
  // made-up database: two recent orders; #6001's line (2 sold) came back in full long ago (its check is older than
  // the 200 newest), #6002's line (3 sold) had 1 come back recently; 250 newer checks are of older orders' lines,
  // and one cancelled check of #6002 does not count
  const A = uid('a100', 1), B = uid('a100', 2);
  const orders = [
    { id: uid('8100', 1), order_number: '#6001', status: 'paid', deleted_at: null, placed_at: '2026-11-20T10:00:00Z' },
    { id: uid('8100', 2), order_number: '#6002', status: 'paid', deleted_at: null, placed_at: '2026-11-21T10:00:00Z' }];
  const order_items = [
    { id: A, order_id: uid('8100', 1), sku: 'SYN-A', product_name: 'SYNTHETIC A', quantity: 2 },
    { id: B, order_id: uid('8100', 2), sku: 'SYN-B', product_name: 'SYNTHETIC B', quantity: 3 }];
  const at = (m) => new Date(Date.UTC(2026, 10, 1) + m * 60000).toISOString();
  const checks = [{ id: uid('c100', 0), order_item_id: A, quantity: 2, status: 'decided', received_at: at(0) }];
  for (let n = 1; n <= 250; n++) checks.push({ id: uid('c100', n), order_item_id: uid('9100', n), quantity: 1, status: 'decided', received_at: at(n) });
  checks.push({ id: uid('c100', 300), order_item_id: B, quantity: 1, status: 'awaiting_inspection', received_at: at(300) });
  checks.push({ id: uid('c100', 301), order_item_id: B, quantity: 2, status: 'cancelled', received_at: at(301) });
  const tables = { orders, order_items, customer_return_inspections: checks };
  const client = { from: (t) => { const q = { f: [] };
    const chain = { select: () => chain, eq: () => chain,
      in: (k, v) => { q.f.push(r => v.includes(r[k])); return chain; },
      gt: (k, v) => { q.f.push(r => r[k] > v); return chain; },
      order: (k, o) => { q.ord = [k, o && o.ascending === false]; return chain; },
      limit: async (n) => {
        let rows = (tables[t] || []).filter(r => q.f.every(f => f(r)));
        if (q.ord) rows = rows.slice().sort((a, b) => (a[q.ord[0]] < b[q.ord[0]] ? -1 : a[q.ord[0]] > b[q.ord[0]] ? 1 : 0) * (q.ord[1] ? -1 : 1));
        return { data: rows.slice(0, n), error: null };
      } };
    return chain; }, rpc: async () => ({ data: null, error: null }) };
  const L = await R.createStore({ client, enabled: true, role: 'owner' }).loadReturns();
  expect(L.ok).toBe(true);
  expect(L.orderLines.map(l => [l.order, l.sold, l.canReturn])).toEqual([['#6001', 2, 0], ['#6002', 3, 2]]);
  // the list of return checks itself still shows the newest 200
  expect(L.customerReturns.length).toBe(200);
  // a check that could not be read stops the screen instead of showing a number that may be too high
  const failing = Object.assign({}, client, { from: (t) => t === 'customer_return_inspections'
    ? { select: () => failing.from(t), in: () => failing.from(t), order: () => failing.from(t), gt: () => failing.from(t), eq: () => failing.from(t),
        limit: async () => ({ data: null, error: { message: 'synthetic failure' } }) }
    : client.from(t) });
  const L2 = await R.createStore({ client: failing, enabled: true, role: 'owner' }).loadReturns();
  expect(L2.ok).toBe(false);
});

test.describe('against a real database with drafts/40 installed', () => {
  test.beforeEach(needPg);

  test('owner: a customer return is inspected before restocking, a supplier return is approved, a wrong movement is corrected', async ({ page }) => {
    const db = await pgBridge(page, { install: INSTALL, tables: TABLES, rpcs: RPCS, role: 'owner', setupSql: SEED });
    // stock and the purchase-order line read in ONE query, and waited for
    const read = () => db.query("select i.available||'/'||i.damaged||' '||p.quantity_received from inventory i, purchase_order_items p where i.product_id = '" + P + "' and p.id = '" + IT + "'");
    const settled = (want) => expect.poll(read, { timeout: 5000 }).toBe(want);
    try {
      await on(page); await login(page); await open(page);
      const host = page.locator('#stockReturnsHost');
      await expect(host.locator('.stockReturns')).toHaveAttribute('data-rtnmode', 'stored');
      await expect(host.locator('#rtnCrLine option[value="' + OI + '"]')).toHaveText('SYN-RTN-1001 · SYN-RTN-A — sold 3, can come back 3');

      // 1. customer return: recorded, not for sale, no stock change
      await customerReturn(page, 4);
      await expect(msg(page)).toContainText('Only 3 unit(s) of that order line have not been returned yet.');
      await customerReturn(page, 2);
      await expect(msg(page)).toContainText('Recorded: awaiting inspection, not for sale.');
      await expect(host.locator('[data-rtncrwaiting]')).toHaveAttribute('data-rtncrwaiting', '1');
      await expect(host.locator('[data-rtncr]')).toContainText('SYN-RTN-1001 · SYN-RTN-A: 2 unit(s) awaiting inspection');
      await expect(host.locator('#rtnCrLine option[value="' + OI + '"]')).toHaveText('SYN-RTN-1001 · SYN-RTN-A — sold 3, can come back 1');
      await settled('5/0 10');

      // 2. inspection: opened skincare is never restocked; every unit needs an outcome
      const crId = await db.query('select id from customer_return_inspections');
      await host.locator('[data-rtnact="inspect-open"]').click();
      await expect(page.locator('#rtnOpened-' + crId)).toBeFocused();
      await page.locator('#rtnOpened-' + crId).selectOption('yes'); await page.locator('#rtnUsed-' + crId).selectOption('no');
      await page.locator('#rtnRestock-' + crId).fill('2');
      await host.locator('form[data-rtnform="inspect"] button[type="submit"]').click();
      await expect(msg(page)).toContainText('Opened or used skincare cannot be restocked');
      await page.locator('#rtnOpened-' + crId).selectOption('no');
      await page.locator('#rtnRestock-' + crId).fill('1');
      await host.locator('form[data-rtnform="inspect"] button[type="submit"]').click();
      await expect(msg(page)).toContainText('Every returned unit needs an outcome: 2 unit(s) came back.');
      await page.locator('#rtnDamaged-' + crId).fill('1');
      await host.locator('form[data-rtnform="inspect"] button[type="submit"]').click();
      await expect(msg(page)).toContainText('Inspection recorded.');
      await expect(host.locator('[data-rtncrwaiting]')).toHaveAttribute('data-rtncrwaiting', '0');
      await settled('6/1 10');
      await expect(host.locator('[data-rtnmoves]')).toHaveAttribute('data-rtnmoves', '2');

      // 3. return to the supplier with a replacement expected: stock moves only on approval
      await supplierReturn(page, { qty: 3, from: 'available', reason: 'abc', replacement: true });
      await expect(msg(page)).toContainText('Say why they go back');
      await page.locator('#rtnSrReason').fill('Wrong scent batch');
      await host.locator('form[data-rtnform="sr"] button[type="submit"]').click();
      await expect(msg(page)).toContainText('Return to the supplier recorded. It waits for the owner or an administrator (or a manager other than you).');
      await expect(host.locator('[data-rtnsr]')).toContainText('SYN-PO-060 · SYN-RTN-A: 3 unit(s) from Available');
      await expect(host.locator('[data-rtnsr]')).toContainText('Wrong scent batch · replacement expected');
      await settled('6/1 10');
      await host.locator('[data-rtnact="sr-approve"]').click();
      await expect(msg(page)).toContainText('Approved: stock is reduced.');
      await settled('3/1 7');
      expect(await db.query("select status from purchase_orders where id = '" + PO + "'")).toBe('ordered');   // 3 to come again

      // 4. correction: the newest movement (the supplier return, -3) is reversed by a linked movement
      const moveId = await db.query("select id from stock_movements where source_kind = 'supplier_return'");
      const row = host.locator('[data-rtnmove="' + moveId + '"]');
      await row.locator('[data-rtnact="fix-open"]').click();
      await expect(page.locator('#rtnFixWhy-' + moveId)).toBeFocused();
      await row.locator('form[data-rtnform="fix"] button[type="submit"]').click();
      await expect(msg(page)).toContainText('Say why it is corrected');
      await page.locator('#rtnFixWhy-' + moveId).fill('Approved by mistake');
      await host.locator('form[data-rtnform="fix"] button[type="submit"]').click();
      await expect(msg(page)).toContainText('Corrected by a linked movement.');
      await expect(row).toContainText('corrected');
      await expect(row.locator('[data-rtnact="fix-open"]')).toHaveCount(0);
      // the correction itself is never corrected again
      const fixId = await db.query("select id from stock_movements where corrects = " + moveId);
      await expect(host.locator('[data-rtnmove="' + fixId + '"]')).toContainText('Correction of movement ' + moveId + ': Approved by mistake');
      await expect(host.locator('[data-rtnmove="' + fixId + '"] [data-rtnact="fix-open"]')).toHaveCount(0);
      await expect.poll(() => db.query("select available||'/'||damaged from inventory where product_id = '" + P + "'"), { timeout: 5000 }).toBe('6/1');
      expect(await db.query('select count(*) from stock_movements')).toBe('4');
      expect(await host.evaluate(unnamedControls)).toEqual([]);
    } finally { await db.close(); }
  });

  test('a return recorded by mistake is cancelled: it stays on the record, no stock moves, and the units can come back again', async ({ page }) => {
    const db = await pgBridge(page, { install: INSTALL, tables: TABLES, rpcs: RPCS, role: 'owner', setupSql: SEED });
    try {
      await on(page); await login(page); await open(page);
      const host = page.locator('#stockReturnsHost');
      await customerReturn(page, 2);
      await expect(host.locator('#rtnCrLine option[value="' + OI + '"]')).toContainText('can come back 1');
      await host.locator('[data-rtnact="cr-cancel"]').click();
      await expect(msg(page)).toContainText('Cancelled. It stays on the record; no stock changed.');
      await expect(host.locator('[data-rtncrwaiting]')).toHaveAttribute('data-rtncrwaiting', '0');
      await expect(host.locator('#rtnCrLine option[value="' + OI + '"]')).toContainText('can come back 3');
      await supplierReturn(page, { qty: 2, from: 'available', reason: 'Recorded on the wrong order' });
      await host.locator('[data-rtnact="sr-cancel"]').click();
      await expect(msg(page)).toContainText('Cancelled.');
      await expect(host.locator('[data-rtnsrwaiting]')).toHaveAttribute('data-rtnsrwaiting', '0');
      expect(await db.query("select (select string_agg(status, ',') from customer_return_inspections)||' '||(select string_agg(status, ',') from supplier_returns)")).toBe('cancelled cancelled');
      expect(await db.query("select i.available||'/'||i.damaged||' '||p.quantity_received||' '||(select count(*) from stock_movements) from inventory i, purchase_order_items p where i.product_id = '" + P + "' and p.id = '" + IT + "'")).toBe('5/0 10 0');
      // a cancelled return offers nothing more to press
      await expect(host.locator('[data-rtnact="cr-cancel"], [data-rtnact="sr-cancel"], [data-rtnact="inspect-open"], [data-rtnact="sr-approve"]')).toHaveCount(0);
    } finally { await db.close(); }
  });

  test('a double click and a retry after a lost reply record a customer return once', async ({ page }) => {
    const db = await pgBridge(page, { install: INSTALL, tables: TABLES, rpcs: RPCS, role: 'owner', setupSql: SEED, dropReplyOnce: ['record_customer_return'] });
    try {
      await on(page); await login(page); await open(page);
      const host = page.locator('#stockReturnsHost');
      await host.locator('#rtnCrLine').selectOption(OI);
      await host.locator('#rtnCrQty').fill('1');
      await host.locator('form[data-rtnform="cr"] button[type="submit"]').dblclick();
      await expect(msg(page)).toContainText('cannot tell whether it was recorded');
      await host.locator('form[data-rtnform="cr"] button[type="submit"]').click();
      await expect(msg(page)).toContainText('Already recorded. Nothing changed.');
      expect(await db.query('select count(*) from customer_return_inspections')).toBe('1');
    } finally { await db.close(); }
  });

  test('staff (with drafts/44): record both kinds of return; no approving, no inspecting, no stock movements; the database refuses when the page is fooled', async ({ page, backend }, ti) => {
    test.skip(ti.project.name !== 'desktop', 'run once');
    const db = await pgBridge(page, { install: INSTALL, tables: TABLES, rpcs: RPCS, role: 'employee', setupSql: SEED + STAFF_PO });
    try {
      backend.tables.profiles.find(p => p.role === 'owner').role = 'employee';
      await on(page); await login(page); await open(page);
      const host = page.locator('#stockReturnsHost');
      await customerReturn(page, 1);
      await expect(msg(page)).toContainText('Recorded: awaiting inspection');
      await supplierReturn(page, { qty: 2, from: 'damaged', reason: 'Cracked jars' });
      await expect(msg(page)).toContainText('It waits for the owner or an administrator (or a manager other than you).');
      await expect(host).toContainText('Your returns to suppliers waiting for the owner or an administrator');
      await expect(host.locator('[data-rtnact="sr-approve"]')).toHaveCount(0);
      await expect(host.locator('[data-rtnact="inspect-open"]')).toHaveCount(0);
      await expect(host.locator('[data-rtnmoves]')).toHaveCount(0);
      // staff can cancel what they recorded by mistake
      await expect(host.locator('[data-rtnact="cr-cancel"]')).toHaveCount(1);
      await customerReturn(page, 1);
      // wait until the second one is recorded and listed: a Cancel pressed while it was still
      // being saved was drawn over by that save (full run on 19a4bc5, Nov 26, under heavy load)
      await expect(host.locator('[data-rtnact="cr-cancel"]')).toHaveCount(2);
      await host.locator('[data-rtnact="cr-cancel"]').first().click();
      await expect(msg(page)).toContainText('Cancelled.');
      expect(await db.query("select count(*) filter (where status = 'cancelled')||'/'||count(*) from customer_return_inspections")).toBe('1/2');
      // the page now believes this person is the owner; the database knows better
      backend.tables.profiles.find(p => p.role === 'employee').role = 'owner';
      await page.reload(); await expect(page.locator('#dash')).toBeVisible(); await open(page);
      await host.locator('[data-rtnact="sr-approve"]').click();
      await expect(msg(page)).toContainText('Only the owner or an administrator can approve or reject a return to the supplier.');
      expect(await db.query('select status from supplier_returns')).toBe('submitted');
      expect(await db.query("select available||'/'||damaged from inventory where product_id = '" + P + "'")).toBe('5/0');
    } finally { await db.close(); }
  });
});

test('at phone size the returns forms fit without sideways scrolling', async ({ page }, ti) => {
  test.skip(ti.project.name !== 'iphone', 'phone only');
  needPg();
  const db = await pgBridge(page, { install: INSTALL, tables: TABLES, rpcs: RPCS, role: 'owner', setupSql: SEED });
  try {
    await on(page); await login(page); await open(page);
    await customerReturn(page, 1);
    await page.locator('#stockReturnsHost [data-rtnact="inspect-open"]').click();
    await expect(page.locator('#stockReturnsHost form[data-rtnform="inspect"]')).toBeVisible();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(0);
  } finally { await db.close(); }
});
