// LOCAL TEST ONLY (2026-12-01). Never contacts Shopify or Supabase; nothing is sent to anyone. All data SYNTHETIC.
// The Dec 9-10 test order (docs/ops/TEST_ORDER_CHECKLIST.md), run on a throwaway copy shaped like production with the
// launch steps installed (72 50 74 68 70, then 10 21 17 76 78 80), using the real order program core (sync-core.mjs)
// and made-up Shopify answers. The owner's read-only evidence queries E1 and E2 are read out of the checklist itself
// (by their content), so a checklist edit that breaks one fails here. Proves the "Expected" lines of the checklist:
//   0 the baseline: no Shopify order yet; the opening count has its history line (E2: available = history_total)
//   1 the fake-card order (Shopify's test flag on) arrives once, every field as Shopify sent it, 1 bottle taken by itself
//   2 more runs, one after another and at the same moment: nothing new (E1 unchanged, created 0, stock_taken 0)
//   3 the cancel and the owner's give back: cancelled, taken 1, given back 1, the count back to the opening count
//   4 the real order and its full refund: refunded, still one order, the taken line held at 1 bottle, the run says so
//   5 a non-zero shipping total is saved to the cent (the field the Nov 30 documentation check could not settle)
//   6 the duplicate check: an order the old import saved under the plain number is not saved again (same_number 1);
//     a planted second copy under the same number makes E1 show same_number 2 (the check can fail)
//   7 Emergency's effect on the import (check 8): with Shopify Order Sync off a run is skipped with the words E3 quotes and
//     saves nothing; switched back on by hand, the order placed during the stop comes in once
//   8 Query E (04_READONLY_E_stock_reconciliation.sql) finds no stock-vs-history difference at the end
// Usage: node test_order_runbook_test.mjs -h /var/tmp/hepg -p 5499 -U postgres
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from '../../edge-drafts/shopify-orders-sync/sync-core.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONN = process.argv.slice(2);
if (CONN.join(' ').match(/supabase\.co|pooler\.supabase/)) { console.log('Refusing: local or CI database only.'); process.exit(99); }
const DB = 'he_test_order_runbook';
const CHECKLIST = path.join(HERE, '..', '..', 'TEST_ORDER_CHECKLIST.md');
const QUERY_E = path.join(HERE, '..', '04_READONLY_E_stock_reconciliation.sql');
let pass = 0, fail = 0;
const ok = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + ': expected ' + w + ', got ' + g); } };
const has = (name, got, want) => { const g = String(got); if (g.includes(want)) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + ': expected to find [' + want + '] in [' + g.slice(0, 300) + ']'); } };
const run = (db, sql) => { try { return execFileSync('psql', CONN.concat(['-d', db, '-qtAX', '-v', 'ON_ERROR_STOP=1', '-c', sql]), { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim(); } catch (e) { return 'ERROR ' + String(e.stderr || e.message).trim(); } };
const q = (sql) => run(DB, sql);
const qfile = (f) => { try { return execFileSync('psql', CONN.concat(['-d', DB, '-qtAX', '-v', 'ON_ERROR_STOP=1', '-f', f]), { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim(); } catch (e) { return 'ERROR ' + String(e.stderr || e.message).trim(); } };
const lit = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const SERVICE = 'service' + '_role';
const as = (role, sql, who) => q('begin; set local role ' + role + ';' + (who ? " set local request.jwt.claim.sub = '" + who + "';" : '') + ' ' + sql + '; commit;')
  .split('\n').filter(l => !/^(BEGIN|COMMIT|SET)$/.test(l)).join('\n');

// the ```sql block of the checklist that contains a pattern, written to a file (by content, never by position)
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'he-test-order-'));
const block = (pat) => {
  const lines = fs.readFileSync(CHECKLIST, 'utf8').split('\n'); let inside = false, buf = [];
  for (const l of lines) {
    if (/^```sql/.test(l)) { inside = true; buf = []; continue; }
    if (/^```/.test(l) && inside) { inside = false; if (buf.join('\n').includes(pat)) { const f = path.join(TMP, 'b.sql'); fs.writeFileSync(f, buf.join('\n') + '\n'); return f; } continue; }
    if (inside) buf.push(l);
  }
  return null;
};
const E1 = () => { const f = block('as same_number'); return f ? qfile(f) : 'NO E1 BLOCK'; };
const E2 = () => { const f = block('as history_total'); return f ? qfile(f) : 'NO E2 BLOCK'; };

const OWNER = '00000000-0000-4000-8000-0000000000d9';
const SKU = 'SYN-SF-COCOA-258';
const OPENING = 12;
const money = (a) => ({ shopMoney: { amount: a } });
let stampN = 0;
const stamp = () => new Date(Date.parse('2026-12-09T15:00:00Z') + (stampN++) * 60000).toISOString();
// a Shopify order as the Admin API (2026-10) answers it; made up, one line of the launch product
const order = (n, o) => {
  o = o || {};
  const qty = o.qty || 1, ship = o.ship || '0.00', tax = o.tax || '0.00';
  const sub = (Math.round(3699 * qty) / 100).toFixed(2);
  const total = ((Math.round(3699 * qty) + Math.round(Number(ship) * 100) + Math.round(Number(tax) * 100)) / 100).toFixed(2);
  return { id: 'gid://shopify/Order/' + (900000 + n), name: '#' + n, createdAt: o.created || '2026-12-09T15:00:00Z', updatedAt: stamp(),
    cancelledAt: o.cancelled ? '2026-12-10T15:00:00Z' : null, test: o.test === true, displayFinancialStatus: o.status || 'PAID', currencyCode: 'USD',
    subtotalPriceSet: money(sub), totalShippingPriceSet: money(ship), totalTaxSet: money(tax), totalPriceSet: money(total),
    lineItems: { nodes: [{ id: 'gid://shopify/LineItem/' + (900000 + n) + '1', sku: SKU, name: 'SYNTHETIC Sea Foam Cocoa Lotion 258 mL', quantity: qty,
      currentQuantity: o.current === undefined ? qty : o.current, originalUnitPriceSet: money('36.99') }], pageInfo: { hasNextPage: false } } };
};
const serviceDb = () => ({ async syncSwitchOn() {
  const v = as(SERVICE, "select enabled from public.feature_flags where flag_key = 'shopify_order_sync'");
  if (v.startsWith('ERROR')) throw new Error(v);
  return v === 't';
}, async rpc(name, args) {
  const out = as(SERVICE, 'select public.' + name + '(' + lit(JSON.stringify(args.p_order)) + '::jsonb)');
  if (out.startsWith('ERROR')) throw new Error(out.replace(/^ERROR\s+(ERROR:\s+)?/, '').split('\n')[0]);
  return JSON.parse(out);
} });
const shop = (list) => async () => ({ status: 200, body: { data: { orders: { nodes: list, pageInfo: { hasNextPage: false, endCursor: null } } } } });
const sync = (list) => C.runSync({ fetchJson: shop(list), db: serviceDb(), sleep: async () => {}, now: '2026-12-10T18:00:00Z' });
const idOf = (n) => q("select id from orders where external_order_id = 'gid://shopify/Order/" + (900000 + n) + "'");
const giveBack = (n) => as('authenticated', "select public.give_back_order_stock('" + idOf(n) + "')", OWNER);
const avail = () => Number(q("select i.available from inventory i join products p on p.id = i.product_id where p.sku = '" + SKU + "'"));

(async () => {
  console.log('The test order runbook (TEST_ORDER_CHECKLIST.md) on a copy shaped like production (throwaway database ' + DB + ')');
  const build = (() => { try { return execFileSync('bash', [path.join(HERE, 'production_shape_install_test.sh')].concat(CONN), { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
    env: Object.assign({}, process.env, { HE_PS_KEEP: '1', HE_PS_DB: DB, HE_PS_ORDER: '72 50 74 68 70 10 21 17 76 78 80' }) }); } catch (e) { return String(e.stdout || '') + String(e.stderr || e.message); } })();
  has('the launch steps (up to drafts/80) install on the production-shape copy', build.trim().split('\n').pop(), ', failed 0');
  // the opening count as the owner enters it on Dec 8 (Inventory, with its history line), the owner's profile, the switch on
  q("insert into profiles (id, email, role, is_active, deleted_at, account_number) values ('" + OWNER + "','owner-d9@example.test','owner',true,null,'900000001')");
  // STAND-IN for production's own row rules on these tables (the owner reads and changes them on the Orders and
  // Inventory pages today; the production-shape copy has row rules on but no rule, like the real-shape schema's
  // local_owner_admin). Only where a table has no rule at all.
  q("do $$ declare t text; begin foreach t in array array['orders','order_items','products','inventory','inventory_adjustments'] loop " +
    "if not exists (select 1 from pg_policy where polrelid = ('public.' || t)::regclass) then " +
    "execute format('create policy local_owner_admin on public.%I for all to authenticated using (public.is_owner_or_admin()) with check (public.is_owner_or_admin())', t); end if; end loop; end $$");
  q("insert into products (id, sku, name, status) values (gen_random_uuid(),'" + SKU + "','SYNTHETIC Sea Foam Cocoa Lotion','active')");
  q("insert into inventory (product_id, available) select id, " + OPENING + " from products where sku = '" + SKU + "'");
  q("insert into inventory_adjustments (product_id, bucket, change_amount, reason) select id, 'available', " + OPENING + ", 'Opening count (filled bottles)' from products where sku = '" + SKU + "'");

  console.log(' 0. the baseline (before step 1)');
  ok('E1 is in the checklist and answers nothing yet', E1(), '');
  ok('E2: available = history_total = the opening count; no order moves', E2(), SKU + '|12|12|0|0');
  ok('with the switch off, a run asks nothing and writes nothing', (await sync([order(1001, { test: true })])).skipped !== undefined && E1() === '', true);
  q("update feature_flags set enabled = true where flag_key = 'shopify_order_sync'");

  console.log(' 1. the fake-card order (Shopify test payments; 1 bottle, free shipping)');
  const tax = '2.31';
  const fake = order(1001, { test: true, tax });
  const r1 = await sync([fake]);
  ok('E3 (the run report): created 1, test_orders 1, stock_taken 1, no problems', [r1.ok, r1.created, r1.test_orders, r1.stock_taken, r1.problems], [true, 1, 1, 1, []]);
  ok('E1: "#1001 | paid | USD | 36.99 | 0.00 | <tax> | <total> | 1 | 1 | 1 | 1 | 0"', E1(), '#1001|paid|USD|36.99|0.00|' + tax + '|39.30|1|1|1|1|0');
  ok('  the line as Shopify sent it (SKU, name, 1, 36.99, 36.99); no customer details kept',
     q("select i.sku || '|' || i.product_name || '|' || i.quantity || '|' || i.unit_price || '|' || i.line_total || '|' || coalesce(o.customer_name, '-') || '|' || coalesce(o.customer_email, '-') || '|' || o.placed_at from order_items i join orders o on o.id = i.order_id where o.order_number = '#1001'"),
     SKU + '|SYNTHETIC Sea Foam Cocoa Lotion 258 mL|1|36.99|36.99|-|-|2026-12-09 15:00:00+00');
  ok('E2: available one less (11), history_total the same, one order take', E2(), SKU + '|11|11|1|0');

  console.log(' 2. more runs: nothing new');
  const again = [];
  for (let i = 0; i < 3; i++) again.push(await sync([fake]));
  again.push(...await Promise.all([0, 1].map(() => sync([fake]))));
  ok('3 runs one after another and 2 at the same moment: created 0 and stock_taken 0 each time', again.map(r => [r.created, r.stock_taken]), [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]);
  ok('E1 unchanged (still one order, taken once)', E1(), '#1001|paid|USD|36.99|0.00|' + tax + '|39.30|1|1|1|1|0');
  ok('E2 unchanged', E2(), SKU + '|11|11|1|0');
  const shipped = Object.assign({}, fake, { updatedAt: stamp() });   // Shopify: fulfilled; still paid
  await sync([shipped]);
  ok('a "shipped" snapshot of the same order takes nothing more', E2(), SKU + '|11|11|1|0');

  console.log(' 3. putting things back: cancel in Shopify, then Give back (pressed twice)');
  const rc = await sync([Object.assign(order(1001, { test: true, tax, cancelled: true }), { updatedAt: stamp() })]);
  ok('the cancel arrives: E1 says cancelled, taken 1, given_back 0 (nothing back by itself)', E1(), '#1001|cancelled|USD|36.99|0.00|' + tax + '|39.30|1|1|1|1|0');
  ok('  and E2 still 11 (the owner\'s rule: no stock back by itself)', [E2(), rc.stock_taken], [SKU + '|11|11|1|0', 0]);
  has('Give back, first press', giveBack(1001), '"lines_changed": 1');
  has('Give back, second press: nothing changed', giveBack(1001), '"lines_already_done": 1');
  ok('E1: cancelled, taken 1, given_back 1', E1(), '#1001|cancelled|USD|36.99|0.00|' + tax + '|39.30|1|1|1|1|1');
  ok('E2: available = history_total = the opening count again', E2(), SKU + '|12|12|1|1');

  console.log(' 4. the real small order, then a full refund in Shopify');
  const real = order(1002, { tax });
  const r2 = await sync([real]);
  ok('the real order: created 1, test_orders 0, stock_taken 1', [r2.created, r2.test_orders, r2.stock_taken], [1, 0, 1]);
  ok('E1 shows it first: paid, 1 bottle, taken 1', E1().split('\n')[0], '#1002|paid|USD|36.99|0.00|' + tax + '|39.30|1|1|1|1|0');
  const refunded = Object.assign(order(1002, { tax, status: 'REFUNDED', current: 0 }), { updatedAt: stamp() });
  const r3 = await sync([refunded]);
  ok('after the full refund: E1 says refunded, still one order, bottles still 1 (taken when paid, held), taken 1', E1().split('\n')[0], '#1002|refunded|USD|36.99|0.00|' + tax + '|39.30|1|1|1|1|0');
  has('  and the run report says why the line was held', r3.problems.join(' | '), 'Shopify changed 1 order line(s) whose stock was already taken');
  ok('  nothing back by itself (E2: 11)', E2(), SKU + '|11|11|2|1');
  has('the bottle never left: Give back once', giveBack(1002), '"lines_changed": 1');
  ok('E2: back to the opening count, history equal', E2(), SKU + '|12|12|2|2');
  ok('revenue by today\'s rule: the refunded and the cancelled orders are out', q("select count(*) from orders where order_number in ('#1001','#1002') and status not in ('cancelled','refunded')"), '0');

  console.log(' 5. shipping and tax totals to the cent');
  await sync([order(1003, { ship: '7.45', tax: '3.06', qty: 2 })]);
  ok('an order with $7.45 shipping and $3.06 tax: subtotal 73.98, shipping 7.45, tax 3.06, total 84.49; 2 bottles taken', E1().split('\n')[0], '#1003|paid|USD|73.98|7.45|3.06|84.49|1|1|2|1|0');

  console.log(' 6. the duplicate check');
  q("insert into orders (channel, external_order_id, order_number, status, currency, subtotal, shipping_total, tax_total, total, placed_at, source) values ('shopify', '901004', '#1004', 'paid', 'USD', 36.99, 0, 0, 36.99, '2026-12-10T10:00:00Z', 'old import')");
  const r4 = await sync([order(1004, { created: '2026-12-10T10:00:00Z' })]);
  has('an order the old import saved under the plain number is not saved again, and the run says so', r4.other_import.join(','), '#1004');
  ok('  one order with that number (the old import\'s; E1 shows only Shopify ids, so it is not listed)', q("select count(*) from orders where order_number = '#1004'"), '1');
  q("insert into orders (channel, external_order_id, order_number, status, currency, subtotal, shipping_total, tax_total, total, placed_at, source) values ('manual', null, '#1003', 'paid', 'USD', 1, 0, 0, 1, now(), 'planted')");
  ok('a planted second copy under the same number: E1 shows same_number 2 (the check can fail)', E1().split('\n').find(l => l.startsWith('#1003|')).split('|')[7], '2');
  q("update orders set deleted_at = now() where source = 'planted'");

  console.log(' 7. Emergency (check 8): what the page does to the import is switch Shopify Order Sync off');
  const e2 = () => E2().split('|').map(Number).slice(1);   // [available, history_total, order_takes, order_give_backs]
  const before = e2();
  q("update feature_flags set enabled = false where flag_key = 'shopify_order_sync'");
  const during = order(1009, { tax, created: '2026-12-10T17:00:00Z' });
  const rOff = await sync([during]);
  ok('E3 while the switch is off: skipped, with the words the checklist quotes', rOff.skipped, 'The Shopify Order Sync switch is off (or could not be read): nothing was asked or written.');
  ok('  an order placed during the stop is not saved, and no stock moves', [q("select count(*) from orders where order_number = '#1009'"), e2()], ['0', before]);
  q("update feature_flags set enabled = true where flag_key = 'shopify_order_sync'");
  const rBack = await sync([during]); await sync([during]);
  ok('switched back on by hand: the order of the stop comes in once (E1 first row), its bottle taken once',
     [rBack.created, E1().split('\n')[0], e2()], [1, '#1009|paid|USD|36.99|0.00|' + tax + '|39.30|1|1|1|1|0', [before[0] - 1, before[1] - 1, before[2] + 1, before[3]]]);

  console.log(' 8. Query E at the end');
  const e = qfile(QUERY_E);
  ok('Query E: no product bucket whose stock differs from its history, none below zero, no history without a product',
     ['product buckets whose stock differs from the sum of their history', 'any bucket below zero', 'history rows for a product that no longer exists']
       .map(k => (e.split('\n').find(l => l.includes(k)) || '').split('|').pop()), ['0', '0', '0']);

  fs.rmSync(TMP, { recursive: true, force: true });
  run('postgres', 'drop database if exists ' + DB + ' with (force)');
  console.log('passed ' + pass + ', failed ' + fail);
  process.exit(fail ? 1 : 0);
})();
