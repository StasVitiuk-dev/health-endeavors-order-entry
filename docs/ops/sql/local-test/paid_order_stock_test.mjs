// LOCAL TEST ONLY (2026-11-29). Never contacts Shopify or Supabase; nothing is sent to anyone. All data SYNTHETIC.
// The owner's rule of Nov 29, 2026 (docs/ops/OWNER_DECISION_2026-11-29_STOCK_WHEN_PAID.md): the available-to-sell
// stock goes down WHEN THE ORDER IS PAID. drafts/80 on top of drafts/76 (stock per order) and drafts/78 (Shopify
// orders), with the real order program core (sync-core.mjs) and made-up Shopify answers, on a throwaway copy of
// the production-shape database. Proves:
//   1 the install: stops without 76 or 78; only the program (service key) may run it
//   2 a paid order takes its bottles once: repeated imports (one after another and at the same moment), the
//     owner's Take button as well, and a later "shipped" snapshot never take them again
//   3 not paid, not taken: pending, authorized, partially_paid, refunded, voided, expired, cancelled; a pending
//     order that is paid later is taken once, then
//   4 too few bottles or an unknown SKU: nothing is taken, the order is still saved and named; the next import
//     after a restock takes it once
//   5 two orders for the last bottle at the same moment: exactly one gets it; the shelf never goes below zero
//   6 refunds and cancellations after payment give nothing back by themselves (owner decision, not invented)
//   7 reconciliation: every bottle that left "available" has exactly one stock record and one history line
//   8 the Emergency stop: no import, no stock change; undo (drafts/81) stops automatic taking and keeps every record
//   9 (Nov 29 review) the overselling boundary: Shopify's own count is the checkout gate, not the dashboard's
//     15-minute import. A SIMULATED Shopify gate (Shopify's documented behaviour with "Track quantity" on and
//     "Continue selling when out of stock" off; to be confirmed at the test order) sells only what it has during
//     a poll window; the import then reaches the same count. With the setting wrong (continue selling on), the
//     dashboard cannot prevent the oversale; it detects it (not enough in stock, named) and the counts disagree.
// Usage: node paid_order_stock_test.mjs -h /var/tmp/hepg -p 5499 -U postgres   (source db: he_real)
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from '../../edge-drafts/shopify-orders-sync/sync-core.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONN = process.argv.slice(2);
const SRC = 'he_real', DB = 'he_paid_stock_test';
const D = (f) => path.join(HERE, '..', 'drafts', f);
let pass = 0, fail = 0;
const ok = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + ': expected ' + w + ', got ' + g); } };
const has = (name, got, want) => { const g = String(got); if (g.includes(want)) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + ': expected to find [' + want + '] in [' + g.slice(0, 240) + ']'); } };
const run = (db, sql) => { try { return execFileSync('psql', CONN.concat(['-d', db, '-qtAX', '-v', 'ON_ERROR_STOP=1', '-c', sql]), { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim(); } catch (e) { return 'ERROR ' + String(e.stderr || e.message).trim(); } };
const q = (sql) => run(DB, sql);
const file = (f) => { try { execFileSync('psql', CONN.concat(['-d', DB, '-qX', '-v', 'ON_ERROR_STOP=1', '-f', f]), { stdio: 'pipe' }); return 0; } catch (e) { return e.status || 1; } };
const lit = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const SERVICE = 'service' + '_role';
const as = (role, sql, who) => q('begin; set local role ' + role + ';' + (who ? " set local request.jwt.claim.sub = '" + who + "';" : '') + ' ' + sql + '; commit;')
  .split('\n').filter(l => !/^(BEGIN|COMMIT|SET)$/.test(l)).join('\n');
const OWNER = '00000000-0000-4000-8000-0000000080a1';
const SKU = 'SYN-SF-COCOA-258';

const shelf = () => Number(q("select i.available from inventory i join products p on p.id = i.product_id where p.sku = '" + SKU + "'"));
let handCorrections = 0;   // the test's own shelf corrections (they write no history line): added up for the reconciliation
const setShelf = (n) => { handCorrections += n - shelf(); q("update inventory set available = " + n + " where product_id = (select id from products where sku = '" + SKU + "')"); };
const takes = (n) => Number(q("select count(*) from order_stock_moves m join orders o on o.id = m.order_id where m.kind = 'take' and o.external_order_id = 'gid://shopify/Order/" + n + "'"));
const idOf = (n) => q("select id from orders where external_order_id = 'gid://shopify/Order/" + n + "'");
const serviceDb = () => ({ async syncSwitchOn() {
  const v = as(SERVICE, "select enabled from public.feature_flags where flag_key = 'shopify_order_sync'");
  if (v.startsWith('ERROR')) throw new Error(v);
  return v === 't';
}, async rpc(name, args) {
  const out = as(SERVICE, 'select public.' + name + '(' + lit(JSON.stringify(args.p_order)) + '::jsonb)');
  if (out.startsWith('ERROR')) throw new Error(out.replace(/^ERROR\s+(ERROR:\s+)?/, '').split('\n')[0]);
  return JSON.parse(out);
} });
const money = (a) => ({ shopMoney: { amount: a } });
let stampN = 0;
const stamp = () => new Date(Date.parse('2026-12-12T10:00:00Z') + (stampN++) * 60000).toISOString();
const order = (id, qty, status, extra, current) => {
  const total = (Math.round(36.99 * 100) * qty / 100).toFixed(2);
  return Object.assign({ id: 'gid://shopify/Order/' + id, name: '#' + (id - 6000), createdAt: '2026-12-12T09:00:00Z', updatedAt: stamp(), cancelledAt: null, test: false,
    displayFinancialStatus: status || 'PAID', currencyCode: 'USD', subtotalPriceSet: money(total), totalShippingPriceSet: money('0.00'), totalTaxSet: money('0.00'), totalPriceSet: money(total),
    lineItems: { nodes: [{ id: 'gid://shopify/LineItem/' + id * 10, sku: SKU, name: 'SYNTHETIC Sea Foam Cocoa Lotion 258 mL', quantity: qty,
      currentQuantity: current === undefined ? qty : current, originalUnitPriceSet: money('36.99') }], pageInfo: { hasNextPage: false } } }, extra || {});
};
const shop = (list) => async () => ({ status: 200, body: { data: { orders: { nodes: list, pageInfo: { hasNextPage: false, endCursor: null } } } } });
const sync = (list) => C.runSync({ fetchJson: shop(list), db: serviceDb(), sleep: async () => {}, now: '2026-12-13T12:00:00Z' });
const take = (n) => as('authenticated', "select public.take_order_stock('" + idOf(n) + "')", OWNER);

(async () => {
  console.log('Stock when paid (drafts/80 on drafts/76 + 78; the order program; made-up Shopify; throwaway database ' + DB + ')');
  run('postgres', 'drop database if exists ' + DB + ' with (force)');
  run('postgres', 'create database ' + DB + ' template ' + SRC);
  q('grant usage on schema public to ' + SERVICE + '; grant select, insert, update, delete on public.orders, public.order_items to ' + SERVICE +
    '; alter default privileges in schema public grant execute on functions to ' + SERVICE);
  q("insert into profiles (id, email, role, is_active, deleted_at, account_number) values ('" + OWNER + "','o80@example.test','owner',true,null,'800000001');" +
    " insert into products (id, sku, name, status) values (gen_random_uuid(),'" + SKU + "','SYNTHETIC Sea Foam Cocoa Lotion','active');" +
    " insert into inventory (product_id, available) select id, 20 from products where sku = '" + SKU + "'");
  q("create table if not exists public.feature_flags (id uuid primary key default gen_random_uuid(), flag_key text not null, label text, description text, enabled boolean not null default false);" +
    " insert into public.feature_flags (flag_key, label, enabled) values ('shopify_order_sync', 'Shopify order sync', true);" +
    ' grant select on public.feature_flags to ' + SERVICE);

  console.log(' 1. the install');
  ok('without drafts/76 and drafts/78, drafts/80 stops and creates nothing', [file(D('80_DRAFT_paid_order_stock.sql')), q("select count(*) from pg_proc where proname = '_he_paid_order_stock'")], [3, '0']);
  ok('drafts/76 and 78 install', [file(D('76_DRAFT_order_stock_moves.sql')), file(D('78_DRAFT_shopify_orders.sql'))], [0, 0]);
  ok('without the service key\'s rights on stock, drafts/80 stops and creates nothing', [file(D('80_DRAFT_paid_order_stock.sql')), q("select count(*) from pg_proc where proname = '_he_paid_order_stock'")], [3, '0']);
  // what Supabase gives its service key on every public table by default (as drafts/78's own precheck assumes for orders)
  q('grant select, insert, update on public.products, public.inventory, public.inventory_adjustments to ' + SERVICE);
  ok('with them, drafts/80 installs', file(D('80_DRAFT_paid_order_stock.sql')), 0);
  ok('  the service key may now add a stock move, and still never change or delete one',
     [q("select has_table_privilege('" + SERVICE + "', 'public.order_stock_moves', 'INSERT')"), q("select has_table_privilege('" + SERVICE + "', 'public.order_stock_moves', 'UPDATE')"), q("select has_table_privilege('" + SERVICE + "', 'public.order_stock_moves', 'DELETE')")], ['t', 'f', 'f']);
  ok('  installing drafts/80 again works', file(D('80_DRAFT_paid_order_stock.sql')), 0);
  has('a visitor cannot run it', as('anon', "select public._he_paid_order_stock(gen_random_uuid())"), 'permission denied');
  has('the owner signed in cannot run it either (only the program)', as('authenticated', "select public._he_paid_order_stock(gen_random_uuid())", OWNER), 'permission denied');

  console.log(' 2. a paid order takes its bottles once');
  const o1 = order(7101, 2, 'PAID');
  const r1 = await sync([o1]);
  ok('a paid order of 2 bottles is imported: 20 → 18 on the shelf, one stock record, and the run counts it', [shelf(), takes(7101), r1.stock_taken], [18, 1, 1]);
  ok('  its record says "when paid (automatic)", with no person', q("select reason || '|' || coalesce(adjusted_by::text, 'none') || '|' || change_amount from inventory_adjustments order by adjusted_at desc limit 1"),
     'Order #1101: taken off stock when paid (automatic)|none|-2');
  for (let i = 0; i < 5; i++) await sync([o1]);
  await Promise.all([0, 1, 2, 3].map(() => sync([o1])));
  ok('5 more imports one after another and 4 at the same moment: still 18, one record', [shelf(), takes(7101)], [18, 1]);
  has('the owner pressing Take as well finds it done', take(7101), '"lines_already_done": 1');
  ok('  still 18', shelf(), 18);
  const shipped = Object.assign({}, o1, { updatedAt: stamp() });   // Shopify: fulfilled (shipped); the payment is still "paid"
  const rShip = await sync([shipped]);
  ok('a later "shipped" snapshot of the same paid order takes nothing more (shipping never moves stock)', [shelf(), takes(7101), rShip.stock_taken], [18, 1, 0]);
  const late = Object.assign({}, o1, { updatedAt: '2026-12-12T09:30:00Z' });   // an older snapshot arriving late
  await sync([late]);
  ok('an older snapshot arriving late takes nothing more', [shelf(), takes(7101)], [18, 1]);

  console.log(' 3. not paid, not taken');
  const notPaid = [['PENDING', 7111], ['AUTHORIZED', 7112], ['PARTIALLY_PAID', 7113], ['REFUNDED', 7114], ['VOIDED', 7115], ['EXPIRED', 7116]];
  await sync(notPaid.map(([s, n]) => order(n, 1, s)).concat([order(7117, 1, 'PAID', { cancelledAt: '2026-12-12T09:10:00Z' })]));
  ok('pending, authorized, partially_paid, refunded, voided, expired and a cancelled order: nothing taken, still 18',
     [shelf(), notPaid.map(([, n]) => takes(n)).concat([takes(7117)])], [18, [0, 0, 0, 0, 0, 0, 0]]);
  ok('  every one of them is saved, with its status', q("select string_agg(status, ',' order by external_order_id) from orders where external_order_id between 'gid://shopify/Order/7111' and 'gid://shopify/Order/7117'"),
     'pending,authorized,partially_paid,refunded,voided,expired,cancelled');
  const paidLater = order(7111, 1, 'PAID');
  await sync([paidLater]); await sync([paidLater]);
  ok('the pending order is paid later: taken once (18 → 17), twice imported', [shelf(), takes(7111)], [17, 1]);
  await sync([order(7118, 3, 'PARTIALLY_REFUNDED', {}, 2)]);
  ok('an order first seen already partly refunded (3 ordered, 2 to ship): the 2 still to ship are taken (17 → 15)', [shelf(), takes(7118), q("select m.quantity from order_stock_moves m join orders o on o.id = m.order_id where o.external_order_id = 'gid://shopify/Order/7118'")], [15, 1, '2']);

  console.log(' 4. too few bottles, or an unknown SKU');
  setShelf(1);
  const big = order(7121, 2, 'PAID');
  const rBig = await sync([big]);
  ok('a paid order of 2 with 1 on the shelf: nothing taken (all or nothing), the order is still saved', [shelf(), takes(7121), Number(q("select count(*) from orders where external_order_id = 'gid://shopify/Order/7121'"))], [1, 0, 1]);
  has('  and the run names it, with what is short', rBig.problems.join(' | '), '#1121 (not enough in stock: ' + SKU + ': needs 2, has 1)');
  setShelf(10);
  await sync([Object.assign({}, big, { updatedAt: stamp() })]);
  ok('after a restock to 10, the next import takes it once (10 → 8)', [shelf(), takes(7121)], [8, 1]);
  const odd = order(7122, 1, 'PAID'); odd.lineItems.nodes[0].sku = 'SYN-NOT-A-PRODUCT';
  const rOdd = await sync([odd]);
  ok('a paid order whose SKU is not a product: saved, nothing taken, named', [shelf(), takes(7122), rOdd.problems.some(p => p.includes('#1122') && p.includes('SYN-NOT-A-PRODUCT'))], [8, 0, true]);

  console.log(' 5. two orders for the last bottle at the same moment');
  setShelf(1);
  const [ra, rb] = await Promise.all([sync([order(7131, 1, 'PAID')]), sync([order(7132, 1, 'PAID')])]);
  ok('exactly one of them gets it; the shelf is 0, never below', [takes(7131) + takes(7132), shelf(), ra.stock_taken + rb.stock_taken], [1, 0, 1]);
  ok('  the other is saved and named as short', [ra.stock_not_taken.length + rb.stock_not_taken.length, Number(q("select count(*) from orders where external_order_id in ('gid://shopify/Order/7131','gid://shopify/Order/7132')"))], [1, 2]);
  setShelf(30);
  const many = [7141, 7142, 7143, 7144, 7145, 7146].map(n => order(n, 2, 'PAID'));
  await Promise.all(many.map(o => sync([o])).concat(many.map(o => sync([o]))));
  ok('6 paid orders of 2, each imported twice, all at the same moment: 12 bottles taken, once each (30 → 18)', [shelf(), many.map(o => takes(Number(o.id.split('/').pop())))], [18, [1, 1, 1, 1, 1, 1]]);

  console.log(' 6. refunds and cancellations after payment give nothing back by themselves');
  const before = shelf();
  await sync([order(7141, 2, 'PARTIALLY_REFUNDED', {}, 1), order(7142, 2, 'REFUNDED', {}, 0), order(7143, 2, 'VOIDED', { cancelledAt: '2026-12-12T11:00:00Z' }, 0)]);
  ok('a partial refund, a full refund and a cancellation of taken orders: the shelf is unchanged (owner decision S2: restocking)', shelf(), before);
  has('  the owner\'s Give back still returns the cancelled one once', as('authenticated', "select public.give_back_order_stock('" + idOf(7143) + "')", OWNER), '"lines_changed": 1');
  ok('  (18 → 20)', shelf(), before + 2);

  console.log(' 7. reconciliation with the stock design');
  ok('every automatic take has exactly one history line of the same size (no take without a record, no record without a take)',
     q("select (select coalesce(sum(quantity), 0) from order_stock_moves where kind = 'take' and moved_by is null) || '=' || (select -coalesce(sum(change_amount), 0) from inventory_adjustments where reason like '%when paid (automatic)%')")
       .split('=').reduce((a, b) => a === b), true);
  ok('  and the shelf explains itself: start 20 + the test\'s hand corrections - every take + every give back = now',
     20 + handCorrections - Number(q("select coalesce(sum(quantity), 0) from order_stock_moves where kind = 'take'")) + Number(q("select coalesce(sum(quantity), 0) from order_stock_moves where kind = 'give_back'")),
     shelf());
  ok('no order line was ever taken twice', q("select count(*) from (select order_item_id from order_stock_moves where kind = 'take' group by 1 having count(*) > 1) d"), '0');

  console.log(' 9. the overselling boundary: Shopify\'s count is the checkout gate; the dashboard detects, it cannot prevent');
  // a stand-in for Shopify's own inventory at checkout (made-up; the real behaviour is confirmed at the test order)
  const gate = (stock, continueSelling) => ({ stock, sold: [], refused: 0,
    checkout(n, qty) { if (!continueSelling && this.stock < qty) { this.refused++; return false; } this.stock -= qty; this.sold.push(order(n, qty, 'PAID')); return true; } });
  setShelf(2);
  const g = gate(2, false);
  [7161, 7162, 7163].forEach(n => g.checkout(n, 1));   // three buyers within one 15-minute window, before any import
  ok('Shopify set right: 3 buyers for 2 bottles within one import window, Shopify sells 2 and refuses 1 (simulated)', [g.sold.length, g.refused, g.stock], [2, 1, 0]);
  const rG = await sync(g.sold);
  ok('  the next import takes those 2 once: the dashboard count equals Shopify\'s (0 = 0), nothing short', [shelf(), g.stock, rG.stock_taken, rG.stock_not_taken.length], [0, 0, 2, 0]);
  setShelf(2);
  const bad = gate(2, true);
  [7171, 7172, 7173].forEach(n => bad.checkout(n, 1));
  ok('Shopify set wrong ("continue selling when out of stock"): 3 sold for 2 bottles; Shopify goes below zero (simulated)', [bad.sold.length, bad.stock], [3, -1]);
  const rB = await sync(bad.sold);
  ok('  the import takes 2, never goes below zero, and names the third as short: the oversale is detected, not prevented',
     [shelf(), rB.stock_taken, rB.stock_not_taken.length, rB.problems.some(p => p.includes('not enough in stock'))], [0, 2, 1, true]);
  ok('  and the two counts disagree (dashboard 0, Shopify -1): the reconciliation check would show it', [shelf() === bad.stock], [false]);
  setShelf(20);   // a fresh count for the sections below

  console.log(' 8. the Emergency stop, and undo');
  q("update public.feature_flags set enabled = false where flag_key = 'shopify_order_sync'");
  const sNow = shelf();
  const rStop = await sync([order(7151, 1, 'PAID')]);
  ok('Emergency (the switch off): the paid order is not imported and nothing is taken', [typeof rStop.skipped, takes(7151), shelf()], ['string', 0, sNow]);
  q("update public.feature_flags set enabled = true where flag_key = 'shopify_order_sync'");
  await sync([order(7151, 1, 'PAID')]);
  ok('  switched back on: it comes in and is taken once', [takes(7151), shelf()], [1, sNow - 1]);
  const movesBefore = q('select count(*) from order_stock_moves'), shelfBefore = shelf();
  ok('drafts/81 runs; the function is gone, and the service key may only read stock moves again',
     [file(D('81_DRAFT_rollback_paid_order_stock.sql')), q("select count(*) from pg_proc where proname = '_he_paid_order_stock'"), q("select has_table_privilege('" + SERVICE + "', 'public.order_stock_moves', 'INSERT')")], [0, '0', 'f']);
  ok('  every stock record and the shelf are as they were', [q('select count(*) from order_stock_moves'), shelf()], [movesBefore, shelfBefore]);
  await sync([order(7152, 1, 'PAID')]);
  ok('  a new paid order is saved and NOT taken (the Take button is the only way again)', [Number(q("select count(*) from orders where external_order_id = 'gid://shopify/Order/7152'")), takes(7152), shelf()], [1, 0, shelfBefore]);
  has('  the Take button still works', take(7152), '"lines_changed": 1');
  ok('  a second undo stops: nothing to undo', file(D('81_DRAFT_rollback_paid_order_stock.sql')), 3);

  run('postgres', 'drop database if exists ' + DB + ' with (force)');
  console.log('stock when paid: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); run('postgres', 'drop database if exists ' + DB + ' with (force)'); process.exit(2); });
