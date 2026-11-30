// The acceptance journey on the dashboard's own pages, against a REAL throwaway PostgreSQL (Nov 29, owner's review):
// a paid Shopify order saved by the order program (drafts/78) takes its bottles off stock once, by itself (the owner's
// rule "when paid", drafts/80, on drafts/76); the owner finds it on Orders → Stock per order ("Taken off stock"), prints
// its packing slip, Shopify cancels it, the next import says "cancelled" and changes no stock, and the owner's Give back
// returns the bottles once. Runs only where the local Postgres runs (skips on GitHub, saying so). All data is made up;
// window.print is replaced, so nothing reaches a printer.
const fs = require('fs');
const path = require('path');
const { test, expect, login, gotoPage } = require('../helpers/dashboard');
const { pgBridge, pgAvailable } = require('../helpers/pg-bridge');

const DRAFTS = path.resolve(__dirname, '..', '..', 'docs', 'ops', 'sql', 'drafts');
const read = (f) => fs.readFileSync(path.join(DRAFTS, f), 'utf8');
const SERVICE = 'service' + '_role';
const SKU = 'SYN-SF-COCOA-258';
const order = (status, stamp, extra) => JSON.stringify(Object.assign({ external_order_id: 'gid://shopify/Order/9301', order_number: '#3301', status,
  currency: 'USD', subtotal: 73.98, shipping_total: 0, tax_total: 0, total: 73.98, placed_at: '2026-12-10T15:00:00Z', shopify_updated_at: stamp,
  lines: [{ external_line_id: 'gid://shopify/LineItem/93010', sku: SKU, product_name: 'SYNTHETIC Sea Foam Cocoa Lotion 258 mL', quantity: 2, unit_price: 36.99, line_total: 73.98 }] }, extra || {}));
const save = (o) => "begin; set local role " + SERVICE + "; select public.save_shopify_order('" + o.replace(/'/g, "''") + "'::jsonb); commit;";

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'desktop only (one database journey)'); });

test('paid order → stock taken once by itself → Orders shows it → packing slip → cancelled → Give back once', async ({ page, backend }) => {
  test.skip(!pgAvailable(), 'needs the local throwaway Postgres (not available here, e.g. GitHub CI)');
  const bridge = await pgBridge(page, {
    tables: ['orders', 'order_items', 'order_stock_moves'],
    rpcs: ['take_order_stock', 'give_back_order_stock'],
    install: path.join(DRAFTS, '76_DRAFT_order_stock_moves.sql'),
    setupSql: "grant usage on schema public to " + SERVICE + "; grant select, insert, update, delete on public.orders, public.order_items to " + SERVICE + ";" +
      " grant select, insert, update on public.products, public.inventory, public.inventory_adjustments to " + SERVICE + ";" +
      " alter default privileges in schema public grant execute on functions to " + SERVICE + ";" +
      " insert into products (id, sku, name, status) values (gen_random_uuid(), '" + SKU + "', 'SYNTHETIC Sea Foam Cocoa Lotion', 'active');" +
      " insert into inventory (product_id, available) select id, 10 from products where sku = '" + SKU + "';",
  });
  try {
    await bridge.query(read('78_DRAFT_shopify_orders.sql'));
    await bridge.query(read('80_DRAFT_paid_order_stock.sql'));
    const shelf = async () => Number(await bridge.query("select available from inventory i join products p on p.id = i.product_id where p.sku = '" + SKU + "'"));
    const moves = async () => await bridge.query("select coalesce(string_agg(kind || ':' || quantity, ',' order by moved_at, kind), '') from order_stock_moves");

    // 1. the order program saves the paid order (three times, as repeated imports would): 2 bottles taken once
    for (let i = 0; i < 3; i++) await bridge.query(save(order('paid', '2026-12-10T15:00:00Z')));
    expect([await shelf(), await moves()]).toEqual([8, 'take:2']);

    // 2. the owner sees it on Orders → Stock per order, already taken; nothing left to press but Give back
    await page.addInitScript(() => { try { localStorage.setItem('he_order_stock', 'on'); localStorage.setItem('he_order_slips', 'on'); } catch (e) {} window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
    await login(page);
    await gotoPage(page, 'ordersPanel');
    const host = page.locator('#orderStockHost');
    await host.locator('#osOrder').fill('3301');
    await host.locator('#osOrder').press('Enter');
    const card = host.locator('[data-osorder]');
    await expect(card).toHaveAttribute('data-osstate', 'taken');
    await expect(card).toContainText('Order #3301');
    await expect(card).toContainText('2 bottles');
    await expect(host.locator('button[data-os="take"]')).toHaveCount(0);

    // 3. its packing slip (4 x 6) carries the line and the quantity, no prices
    const row = page.locator('#ordersTableWrap tr', { hasText: '#3301' });
    if (await row.count()) {
      await row.locator('[data-slip="4x6"]').click();
      const slip = page.locator('#invoicePrintHost');
      await expect(slip.locator('tbody tr').first()).toContainText(SKU);
      await expect(slip.locator('tbody tr').first().locator('td.labelQty')).toHaveText('2');
      expect(await page.evaluate(() => window.__printed || 0)).toBe(1);
    } else {
      test.info().annotations.push({ type: 'packing slip', description: 'the Orders list read is not answered by the database bridge; the slip is covered by order-slips-ext22.spec.js' });
    }

    // 4. Shopify cancels it; the next import (and a late older one) change no stock: nothing comes back by itself
    await bridge.query(save(order('cancelled', '2026-12-11T09:00:00Z', { lines: [{ external_line_id: 'gid://shopify/LineItem/93010', sku: SKU, product_name: 'SYNTHETIC Sea Foam Cocoa Lotion 258 mL', quantity: 0, unit_price: 36.99, line_total: 0 }] })));
    await bridge.query(save(order('paid', '2026-12-10T15:00:00Z')));
    expect([await bridge.query("select status from orders where external_order_id = 'gid://shopify/Order/9301'"), await shelf(), await moves()]).toEqual(['cancelled', 8, 'take:2']);

    // 5. the owner gives the bottles back on the page, once (two presses: the button asks again first)
    await host.locator('#osOrder').fill('3301');
    await host.locator('#osOrder').press('Enter');
    const back = host.locator('button[data-os="back"]');
    await back.click(); await back.click();
    await expect(card).toHaveAttribute('data-osstate', 'given_back');
    await expect(host.locator('button[data-os]')).toHaveCount(0);
    expect([await shelf(), await moves()]).toEqual([10, 'take:2,give_back:2']);
  } finally {
    await bridge.close();
  }
});
