// LOCAL STAGING REHEARSAL (2026-11-30). Never contacts Shopify or Supabase; nothing is sent to anyone.
// R9 path B as the owner asked on Nov 30 ("prepare and verify it in staging first"): the real order program
// core (docs/ops/edge-drafts/shopify-orders-sync/sync-core.mjs) against MADE-UP Shopify replies, writing
// through drafts/78 as the database's own service role, on a throwaway copy of the production-shape
// database, with drafts/76 (stock per order) installed. Every order is SYNTHETIC.
// It proves, with the owner's own launch product shape (one lotion at $36.99, free shipping):
//   A repeated imports (one after another and at the same moment) never duplicate an order, a line,
//     a money total (counted with the dashboard's own rule, loaded from assets/owner-login-helpers.js),
//     a history-log entry or a stock change
//   B stock moves only when the owner presses Take / Give back, each once; imports never move stock
//   C partial and full refunds, before and after the stock was taken
//   D cancellations, before and after the stock was taken; the bottles come back once
//   E the Emergency stop (the dashboard's Shopify Order Sync switch off): nothing asked, nothing written;
//     orders placed during the stop come in once, later
//   F no customer messaging: the program talks only to (made-up) Shopify with read-only queries and to the
//     two database calls it needs; no other table in the database gets a row; no customer details are kept
//   G undo (drafts/79) keeps every order, line and total
// Usage: node shopify_orders_rehearsal_test.mjs -h /var/tmp/hepg -p 5499 -U postgres   (source db: he_real)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from '../../edge-drafts/shopify-orders-sync/sync-core.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..', '..', '..', '..');
const CONN = process.argv.slice(2);
const SRC = 'he_real', DB = 'he_shopify_rehearsal';
const D = (f) => path.join(HERE, '..', 'drafts', f);
let pass = 0, fail = 0;
const ok = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + ': expected ' + w + ', got ' + g); } };
const has = (name, got, want) => { const g = String(got); if (g.includes(want)) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + ': expected to find [' + want + '] in [' + g.slice(0, 240) + ']'); } };
const note = (s) => console.log('  note ' + s);
const run = (db, sql) => { try { return execFileSync('psql', CONN.concat(['-d', db, '-qtAX', '-v', 'ON_ERROR_STOP=1', '-c', sql]), { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim(); } catch (e) { return 'ERROR ' + String(e.stderr || e.message).trim(); } };
const q = (sql) => run(DB, sql);
const file = (f) => { try { execFileSync('psql', CONN.concat(['-d', DB, '-qX', '-v', 'ON_ERROR_STOP=1', '-f', f]), { stdio: 'pipe' }); return 0; } catch (e) { return e.status || 1; } };
const lit = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const SERVICE = 'service' + '_role';   // the database's own service key, as the Edge Function uses it
const as = (role, sql, who) => q('begin; set local role ' + role + ';' + (who ? " set local request.jwt.claim.sub = '" + who + "';" : '') + ' ' + sql + '; commit;')
  .split('\n').filter(l => !/^(BEGIN|COMMIT|SET)$/.test(l)).join('\n');
const OWNER = '00000000-0000-4000-8000-0000000079a1';
const SKU = 'SYN-SF-COCOA-258';

// The dashboard's own money rule (Accounting, Daily Summary, Tax Records): an order counts as revenue unless it is
// cancelled, or refunded in full. Loaded from the page's helper file itself, so the rehearsal counts as the page does.
const helpersSrc = fs.readFileSync(path.join(REPO, 'assets', 'owner-login-helpers.js'), 'utf8');
const sandbox = { window: {} }; vm.runInNewContext(helpersSrc, sandbox);
const { classifyOrderStatus } = sandbox.window.HE.helpers;
const counted = (status) => { const c = classifyOrderStatus(status); return !(c.isCancelled || (c.isRefund && !c.isPartialRefund)); };

// what the dashboard would show for Shopify orders: how many, their revenue, lines, units, and the stock
function picture() {
  const rows = q("select coalesce(string_agg(status || '|' || total, ';' order by external_order_id), '') from orders where channel = 'shopify' and deleted_at is null");
  const orders = rows ? rows.split(';').map(r => { const [status, total] = r.split('|'); return { status, total: Number(total) }; }) : [];
  const revenue = Math.round(orders.filter(o => counted(o.status)).reduce((s, o) => s + o.total, 0) * 100) / 100;
  return { orders: orders.length, revenue,
    lines: Number(q("select count(*) from order_items oi join orders o on o.id = oi.order_id where o.channel = 'shopify'")),
    units: Number(q("select coalesce(sum(oi.quantity), 0) from order_items oi join orders o on o.id = oi.order_id where o.channel = 'shopify'")),
    on_shelf: Number(q("select i.available from inventory i join products p on p.id = i.product_id where p.sku = '" + SKU + "'")),
    stock_moves: Number(q('select count(*) from order_stock_moves')),
    history_entries: Number(q("select count(*) from audit_log where table_name in ('orders', 'order_items')")) };
}
// every table in the database with its number of rows: proves nothing else (no message, no queue) is written
const allTables = () => q("select string_agg(table_name || '=' || (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from public.%I', table_name), false, true, '')))[1]::text, ',' order by table_name)" +
  " from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'");
const changedTables = (a, b) => { const A = Object.fromEntries(a.split(',').map(x => x.split('='))), B = Object.fromEntries(b.split(',').map(x => x.split('=')));
  return Object.keys(B).filter(k => A[k] !== B[k]).sort(); };

// the database side the program talks to, recording every call it makes
function serviceDb(log) {
  return { async syncSwitchOn() {
    if (log) log.push('read the Shopify Order Sync switch');
    const v = as(SERVICE, "select enabled from public.feature_flags where flag_key = 'shopify_order_sync'");
    if (v.startsWith('ERROR')) throw new Error(v);
    return v === 't';
  }, async rpc(name, args) {
    if (log) log.push('call ' + name);
    const out = as(SERVICE, 'select public.' + name + '(' + lit(JSON.stringify(args.p_order)) + '::jsonb)');
    if (out.startsWith('ERROR')) throw new Error(out.replace(/^ERROR\s+(ERROR:\s+)?/, '').split('\n')[0]);
    return JSON.parse(out);
  } };
}

// ---- made-up Shopify (the owner's launch shape: $36.99, free shipping, no tax in these examples) ----------
const money = (a) => ({ shopMoney: { amount: a } });
// qty = units ordered; current = units still to ship (Shopify's currentQuantity: less after a refund or edit)
const line = (id, qty, current) => ({ id: 'gid://shopify/LineItem/' + id, sku: SKU, name: 'SYNTHETIC Sea Foam Cocoa Lotion 258 mL', quantity: qty,
  currentQuantity: current === undefined ? qty : current, originalUnitPriceSet: money('36.99') });
const order = (id, name, qty, extra, current) => {
  const total = (Math.round(36.99 * 100) * qty / 100).toFixed(2);
  return Object.assign({ id: 'gid://shopify/Order/' + id, name, createdAt: '2026-12-10T15:00:00Z', cancelledAt: null, test: false,
    displayFinancialStatus: 'PAID', currencyCode: 'USD', subtotalPriceSet: money(total), totalShippingPriceSet: money('0.00'), totalTaxSet: money('0.00'),
    totalPriceSet: money(total), lineItems: { nodes: [line(id * 10, qty, current)], pageInfo: { hasNextPage: false } } }, extra || {});
};
function fakeShopify(list) {
  const calls = [];
  const fn = async (payload) => {
    calls.push(payload);
    const v = payload.variables || {}; const start = v.after ? Number(v.after) : 0, size = 2;
    const more = start + size < list.length;
    return { status: 200, body: { data: { orders: { nodes: list.slice(start, start + size), pageInfo: { hasNextPage: more, endCursor: more ? String(start + size) : null } } } } };
  };
  return { fn, calls };
}
const sync = (shop, log, extra) => C.runSync(Object.assign({ fetchJson: shop.fn, db: serviceDb(log), sleep: async () => {}, now: '2026-12-11T12:00:00Z' }, extra || {}));
const take = (oid) => JSON.parse(as('authenticated', "select public.take_order_stock('" + oid + "')", OWNER));
const giveBack = (oid) => JSON.parse(as('authenticated', "select public.give_back_order_stock('" + oid + "')", OWNER));
const idOf = (n) => q("select id from orders where external_order_id = 'gid://shopify/Order/" + n + "'");
const statusOf = (n) => q("select status || ' ' || total from orders where external_order_id = 'gid://shopify/Order/" + n + "'");
const qtyOf = (n) => q("select string_agg(quantity::text, ',') from order_items oi join orders o on o.id = oi.order_id where o.external_order_id = 'gid://shopify/Order/" + n + "'");

(async () => {
  console.log('R9 path B staging rehearsal (drafts/76 + 78 + 79, the order program; made-up Shopify; throwaway database ' + DB + ')');
  run('postgres', 'drop database if exists ' + DB + ' with (force)');
  run('postgres', 'create database ' + DB + ' template ' + SRC);
  q('grant usage on schema public to ' + SERVICE + '; grant select, insert, update, delete on public.orders, public.order_items to ' + SERVICE +
    '; alter default privileges in schema public grant execute on functions to ' + SERVICE);
  q("insert into profiles (id, email, role, is_active, deleted_at, account_number) values ('" + OWNER + "','o79@example.test','owner',true,null,'790000001');" +
    " insert into products (id, sku, name, status) values (gen_random_uuid(),'" + SKU + "','SYNTHETIC Sea Foam Cocoa Lotion','active');" +
    " insert into inventory (product_id, available) select id, 100 from products where sku = '" + SKU + "'");
  // STAND-IN for production's switches table (as in production_shape_install_test.sh): the switch starts OFF, as before launch
  q("create table if not exists public.feature_flags (id uuid primary key default gen_random_uuid(), flag_key text not null, label text, description text, enabled boolean not null default false);" +
    " insert into public.feature_flags (flag_key, label, enabled) values ('shopify_order_sync', 'Shopify order sync', false);" +
    ' grant select on public.feature_flags to ' + SERVICE);
  ok('drafts/76 (stock per order) and drafts/78 (Shopify orders) install on the production-shape copy', [file(D('76_DRAFT_order_stock_moves.sql')), file(D('78_DRAFT_shopify_orders.sql'))], [0, 0]);
  const tablesAtStart = allTables();
  const calls = [];   // every database call the program makes, over the whole rehearsal
  const shopCalls = [];

  console.log(' A. repeated imports never duplicate orders, lines, money or history');
  q("update public.feature_flags set enabled = true where flag_key = 'shopify_order_sync'");
  const SHOP = [order(7001, '#2001', 2), order(7002, '#2002', 1), order(7003, '#2003', 3), order(7004, '#2004', 1, { test: true })];
  let S = fakeShopify(SHOP); const r1 = await sync(S, calls); shopCalls.push(...S.calls);
  ok('the first run saves 4 orders and 4 lines (one is a Shopify test order, counted as such)', [r1.created, r1.lines_added, r1.test_orders, r1.refused], [4, 4, 1, 0]);
  const first = picture();
  ok('  the dashboard would show 4 orders, $258.93 revenue, 7 bottles ordered, 100 on the shelf (imports never move stock)',
     [first.orders, first.revenue, first.units, first.on_shelf, first.stock_moves], [4, 258.93, 7, 100, 0]);
  for (let i = 0; i < 5; i++) { S = fakeShopify(SHOP); await sync(S, calls); shopCalls.push(...S.calls); }
  const many = await Promise.all([0, 1, 2].map(() => { const s = fakeShopify(SHOP); shopCalls.push(s.calls); return sync(s, calls); }));
  ok('5 more runs one after another and 3 at the same moment create, add and change nothing',
     many.map(r => [r.created, r.lines_added, r.lines_changed]), [[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
  ok('  the dashboard picture is exactly the same: orders, revenue, lines, bottles, shelf, stock moves, history entries', picture(), first);

  console.log(' B. stock moves only when the owner presses Take / Give back, each once');
  ok('the owner takes #2001 (2 bottles) and #2002 (1 bottle) off stock', [take(idOf(7001)).lines_changed, take(idOf(7002)).lines_changed], [1, 1]);
  ok('  97 on the shelf, 2 stock moves', [picture().on_shelf, picture().stock_moves], [97, 2]);
  ok('pressing Take again (a second click, a second device) changes nothing', [take(idOf(7001)).lines_already_done, picture().on_shelf], [1, 97]);
  for (let i = 0; i < 3; i++) await sync(fakeShopify(SHOP), calls);
  ok('3 more imports: still 97 on the shelf and 2 stock moves; the money is unchanged', [picture().on_shelf, picture().stock_moves, picture().revenue], [97, 2, 258.93]);

  console.log(' C. refunds');
  // #2003 (3 bottles, stock NOT taken yet): 1 bottle refunded. Shopify keeps the order total and lowers what will ship.
  const partial = order(7003, '#2003', 3, { displayFinancialStatus: 'PARTIALLY_REFUNDED' }, 2);
  const rP = await sync(fakeShopify([partial]), calls);
  ok('a partial refund before the stock was taken: status "partially_refunded", 2 bottles left to ship (the line follows Shopify)',
     [rP.lines_changed, statusOf(7003), qtyOf(7003)], [1, 'partially_refunded 110.97', '2']);
  ok('  money: the dashboard still counts the order\'s full $110.97 (today\'s rule, N4 option A: a partial refund is "needs review")',
     picture().revenue, 258.93);
  note('FINDING (owner/accountant decision N4, already open): a partial refund is not subtracted from revenue; the order stays at its full total.');
  // #2001 (2 bottles, stock TAKEN): 1 bottle refunded after it was taken
  const partialTaken = order(7001, '#2001', 2, { displayFinancialStatus: 'PARTIALLY_REFUNDED' }, 1);
  const rPT = await sync(fakeShopify([partialTaken]), calls);
  ok('a partial refund after the stock was taken: the line is held at 2 (never rewritten under a stock move), and the run says so',
     [rPT.held, qtyOf(7001), statusOf(7001)], [['#2001: ' + SKU], '2', 'partially_refunded 73.98']);
  ok('  no bottle comes back by itself (97 on the shelf): a returned bottle comes back through Returns, once', picture().on_shelf, 97);
  // #2002 (1 bottle, stock TAKEN): refunded in full, not cancelled (e.g. it arrived damaged)
  const full = order(7002, '#2002', 1, { displayFinancialStatus: 'REFUNDED' }, 0);
  const rF = await sync(fakeShopify([full]), calls);
  ok('a full refund: status "refunded"; the line is held (its stock was taken)', [statusOf(7002), qtyOf(7002), rF.held.length], ['refunded 36.99', '1', 1]);
  ok('  money: the order leaves the revenue ($258.93 - $36.99 = $221.94)', picture().revenue, 221.94);
  const afterRefunds = picture();
  for (let i = 0; i < 3; i++) await sync(fakeShopify([partial, partialTaken, full]), calls);
  ok('the same refunds imported 3 more times: nothing changes (money, stock, lines, history)', picture(), afterRefunds);

  console.log(' D. cancellations');
  const SHOP2 = [order(7005, '#2005', 1), order(7006, '#2006', 2)];
  await sync(fakeShopify(SHOP2), calls);
  ok('#2005 (1 bottle) taken off stock: 96 on the shelf', [take(idOf(7005)).lines_changed, picture().on_shelf], [1, 96]);
  const cancelled = [order(7005, '#2005', 1, { cancelledAt: '2026-12-11T09:00:00Z', displayFinancialStatus: 'REFUNDED' }, 0),
                     order(7006, '#2006', 2, { cancelledAt: '2026-12-11T09:05:00Z', displayFinancialStatus: 'VOIDED' }, 0)];
  const rC = await sync(fakeShopify(cancelled), calls);
  ok('both cancelled in Shopify: status "cancelled" whatever was paid; #2005\'s line held (stock taken), #2006\'s line now 0',
     [statusOf(7005), statusOf(7006), qtyOf(7005), qtyOf(7006), rC.held], ['cancelled 36.99', 'cancelled 73.98', '1', '0', ['#2005: ' + SKU]]);
  ok('  money: cancelled orders are not revenue (unchanged $221.94)', picture().revenue, 221.94);
  ok('the owner gives #2005 back: 97 on the shelf', [giveBack(idOf(7005)).lines_changed, picture().on_shelf], [1, 97]);
  ok('  pressing Give back again changes nothing', [giveBack(idOf(7005)).lines_already_done, picture().on_shelf], [1, 97]);
  ok('  pressing Take again on the cancelled order cannot take it a second time', [take(idOf(7005)).lines_already_done, picture().on_shelf], [1, 97]);
  ok('#2006 was cancelled before its stock was taken: Take finds nothing to take (0 bottles left)', [take(idOf(7006)).lines_changed, picture().on_shelf], [0, 97]);
  const afterCancel = picture();
  for (let i = 0; i < 3; i++) await sync(fakeShopify(cancelled), calls);
  ok('the cancellations imported 3 more times: nothing changes', picture(), afterCancel);

  console.log(' E. the Emergency stop');
  q("update public.feature_flags set enabled = false where flag_key = 'shopify_order_sync'");   // what System mode → Emergency does (admin-pages.spec.js)
  const during = [order(7007, '#2007', 1)];
  const stops = [];
  for (let i = 0; i < 3; i++) { const s = fakeShopify(during); stops.push([(await sync(s, calls)).skipped ? 'skipped' : 'ran', s.calls.length]); }
  ok('while Emergency is on, 3 runs ask Shopify nothing and write nothing', [stops, picture()], [[['skipped', 0], ['skipped', 0], ['skipped', 0]], afterCancel]);
  q("update public.feature_flags set enabled = true where flag_key = 'shopify_order_sync'");
  const rBack = await sync(fakeShopify(during), calls);
  ok('switched back on: the order placed during the stop comes in once', [rBack.created, Number(q("select count(*) from orders where external_order_id = 'gid://shopify/Order/7007'"))], [1, 1]);
  const rCatch = await sync(fakeShopify(SHOP.concat(SHOP2, during)), calls, { sinceDays: C.daysFrom({ days: 10 }) });
  ok('a catch-up run looking 10 days back brings nothing twice', [rCatch.created, rCatch.lines_added], [0, 0]);

  console.log(' F. no customer messaging, no customer details, nothing else written');
  ok('every question to Shopify was a read-only query (no mutation), and asked for no customer details',
     [shopCalls.flat().every(p => /^query /.test(p.query) && !/mutation/i.test(p.query)), /customer|email|phone|address|billing|card/i.test(C.ORDERS_QUERY)], [true, false]);
  ok('the program made only two kinds of database call: read the switch, save an order', [...new Set(calls)].sort(), ['call save_shopify_order', 'read the Shopify Order Sync switch']);
  ok('no customer detail was kept on any order', q("select count(*) from orders where channel = 'shopify' and (customer_name is not null or customer_email is not null or raw_data is not null)"), '0');
  ok('the only tables that got new rows: orders, their lines, the history log, and the stock records of the owner\'s own Take / Give back presses (no message, no queue, nothing else)',
     changedTables(tablesAtStart, allTables()), ['audit_log', 'inventory_adjustments', 'order_items', 'order_stock_moves', 'orders']);
  ok('  and the database has no message or email table at all in its production shape', q("select count(*) from information_schema.tables where table_schema = 'public' and table_name ~ 'mail|notif|message|outbox|sms'"), '0');

  console.log(' G. undo (drafts/79) keeps every order, line and total');
  const beforeUndo = picture();
  ok('drafts/79 runs; the program can no longer write', [file(D('79_DRAFT_rollback_shopify_orders.sql')), q("select count(*) from pg_proc where proname = 'save_shopify_order'")], [0, '0']);
  const pAfter = picture();
  ok('  orders, lines, money and stock are as they were (the undo itself writes no history)', [pAfter.orders, pAfter.lines, pAfter.units, pAfter.revenue, pAfter.on_shelf, pAfter.stock_moves],
     [beforeUndo.orders, beforeUndo.lines, beforeUndo.units, beforeUndo.revenue, beforeUndo.on_shelf, beforeUndo.stock_moves]);
  ok('  a run after the undo saves nothing and says why', (await sync(fakeShopify([order(7008, '#2008', 1)]), calls)).problems[0].includes('save_shopify_order'), true);
  ok('installing again works and finds everything in place', [file(D('78_DRAFT_shopify_orders.sql')), (await sync(fakeShopify(SHOP), calls)).created], [0, 0]);

  console.log(' H. statuses the money rule does not know (reported, not changed: money logic needs the owner)');
  await sync(fakeShopify([order(7009, '#2009', 1, { displayFinancialStatus: 'EXPIRED' }), order(7010, '#2010', 1, { displayFinancialStatus: 'PENDING' })]), calls);
  ok('an order whose payment expired (not cancelled) is saved as "expired"; one still waiting for payment as "pending"', [statusOf(7009), statusOf(7010)], ['expired 36.99', 'pending 36.99']);
  ok('  the dashboard\'s money rule would count both as revenue today', [counted('expired'), counted('pending'), counted('voided')], [true, true, true]);
  note('FINDING (money logic, owner decision): "expired", "voided" (when not also cancelled) and "pending" orders are counted as revenue by today\'s rule.');

  run('postgres', 'drop database if exists ' + DB + ' with (force)');
  console.log('path B rehearsal: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); run('postgres', 'drop database if exists ' + DB + ' with (force)'); process.exit(2); });
