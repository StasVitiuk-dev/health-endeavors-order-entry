// DRAFT (2026-11-28). NOT DEPLOYED. Only for R9 path B (docs/ops/R9_SHOPIFY_ORDERS_DESIGN.md): if the
// owner keeps today's order import (path A), this program is never used. The core of the Shopify order
// sync; runs inside a Supabase Edge Function (index.ts) once the owner approves drafts/78 and this
// program; tested locally with made-up Shopify replies (docs/ops/sql/local-test/shopify_orders_test.mjs).
//
// What it does, and nothing else:
//   1 asks Shopify (GraphQL Admin API, READ-ONLY queries) for the orders created or changed recently,
//     with their lines (id, SKU, name, quantity, price) and totals; NO customer details are asked for
//   2 hands each order to save_shopify_order() (drafts/78), which writes it once: the order by
//     Shopify's order id, each line by Shopify's line id; running twice changes nothing
// It never sends a mutation, never changes stock (that is the stock-per-order step, drafts/76) and
// never logs the access key. Access scope needed: read_orders, nothing else (a write_ scope stops it: accessKeyFrom).
// It obeys the dashboard's own "Shopify Order Sync" switch (feature_flags.shopify_order_sync): while that
// is off, or missing, or cannot be read, it asks Shopify nothing and writes nothing. System mode
// "Emergency" turns that switch off, so Emergency stops this program too.
//
// Pure apart from what it is given: fetchJson (to Shopify), db.rpc (to Supabase), sleep and now.
// Works in Deno (the Edge Function) and in Node (the test).

export const API_VERSION = '2026-10';
export const MAX_PAGES = 20;          // 20 pages x 50 = 1,000 orders per run at most
export const PAGE_SIZE = 50;
export const MAX_LINES = 100;         // lines asked per order; an order with more is reported, not half-saved

export const ORDERS_QUERY = `query Orders($first: Int!, $after: String, $query: String) {
  orders(first: $first, after: $after, query: $query, sortKey: UPDATED_AT, reverse: true) {
    nodes {
      id name createdAt updatedAt cancelledAt test displayFinancialStatus currencyCode
      subtotalPriceSet { shopMoney { amount } }
      totalShippingPriceSet { shopMoney { amount } }
      totalTaxSet { shopMoney { amount } }
      totalPriceSet { shopMoney { amount } }
      lineItems(first: ${MAX_LINES}) {
        nodes { id sku name quantity currentQuantity originalUnitPriceSet { shopMoney { amount } } }
        pageInfo { hasNextPage }
      }
    }
    pageInfo { hasNextPage endCursor }
  }
}`;

// "41.9" -> "41.90"; anything else -> null. Fractions of a cent are not real money.
export function money(v) {
  const s = v == null ? '' : String(v).trim();
  if (!/^-?\d{1,10}(\.\d{1,4})?$/.test(s)) return null;
  const n = Number(s);
  const c = Math.round(n * 100);
  if (Math.abs(n * 100 - c) > 1e-6) return null;
  return (c < 0 ? '-' : '') + (Math.abs(c) / 100).toFixed(2);
}
const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const amt = (set) => money(isObj(set) && isObj(set.shopMoney) ? set.shopMoney.amount : null);
const ORDER_ID = /^gid:\/\/shopify\/Order\/\d{1,20}$/;
const LINE_ID = /^gid:\/\/shopify\/LineItem\/\d{1,20}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

// Shopify's financial status in the dashboard's words; a cancelled order says "cancelled" whatever was paid.
export function statusOf(n) {
  if (typeof n.cancelledAt === 'string' && n.cancelledAt) return 'cancelled';
  const s = String(n.displayFinancialStatus || 'pending').toLowerCase();
  return /^[a-z_]{1,30}$/.test(s) ? s : 'pending';
}

// One Shopify order -> { row } for save_shopify_order(), or { error } naming what is wrong (nothing is saved).
export function mapOrder(n) {
  if (!isObj(n) || typeof n.id !== 'string' || !ORDER_ID.test(n.id)) return { error: 'an order without a readable id' };
  const label = typeof n.name === 'string' && n.name ? n.name.slice(0, 40) : n.id;
  const totals = { subtotal: amt(n.subtotalPriceSet), shipping_total: amt(n.totalShippingPriceSet), tax_total: amt(n.totalTaxSet), total: amt(n.totalPriceSet) };
  if (Object.values(totals).some(v => v == null)) return { error: 'order ' + label + ' has an unreadable amount' };
  if (typeof n.createdAt !== 'string' || isNaN(Date.parse(n.createdAt))) return { error: 'order ' + label + ' has no readable date' };
  // when Shopify last changed it (Nov 29): the database keeps the newest and never lets an older snapshot (a late or
  // overlapping run) overwrite it; without it the order is not saved
  if (typeof n.updatedAt !== 'string' || !ISO.test(n.updatedAt) || isNaN(Date.parse(n.updatedAt))) return { error: 'order ' + label + ' has no readable "last changed" time' };
  if (typeof n.currencyCode !== 'string' || !/^[A-Z]{3}$/.test(n.currencyCode)) return { error: 'order ' + label + ' has no readable currency' };
  const li = n.lineItems;
  if (!isObj(li) || !Array.isArray(li.nodes)) return { error: 'order ' + label + ' has no readable lines' };
  if (li.pageInfo && li.pageInfo.hasNextPage) return { error: 'order ' + label + ' has more than ' + MAX_LINES + ' lines; not saved, look at it in Shopify' };
  const lines = [];
  for (const l of li.nodes) {
    if (!isObj(l) || typeof l.id !== 'string' || !LINE_ID.test(l.id)) return { error: 'order ' + label + ' has a line without a readable id' };
    // what will ship: Shopify's current quantity leaves out units removed by an edit or refunded
    const q = Number.isInteger(l.currentQuantity) ? l.currentQuantity : l.quantity;
    const unit = amt(l.originalUnitPriceSet);
    if (!Number.isInteger(q) || q < 0 || q > 100000 || unit == null) return { error: 'order ' + label + ' has a line with an unreadable quantity or price' };
    lines.push({ external_line_id: l.id, sku: typeof l.sku === 'string' ? l.sku.trim().slice(0, 80) : null,
      product_name: typeof l.name === 'string' ? l.name.slice(0, 200) : null, quantity: q, unit_price: unit,
      line_total: money((Math.round(Number(unit) * 100) * q) / 100) });
  }
  return { row: Object.assign({ external_order_id: n.id, order_number: label, placed_at: n.createdAt, shopify_updated_at: n.updatedAt, status: statusOf(n),
    currency: n.currencyCode, lines }, totals), test: n.test === true };
}

// How far back a run looks: 3 days normally. After a pause longer than that (the switch off, Emergency, the
// schedule stopped), a run started by hand with {"days": N} in its body looks N days back instead (1 to 60),
// so the orders of the pause come in. Anything else in the body is ignored: the normal 3 days.
export function daysFrom(body) {
  const d = isObj(body) ? body.days : undefined;
  return Number.isInteger(d) && d >= 1 && d <= 60 ? d : undefined;
}

// Nov 30: apps made in Shopify's Dev Dashboard (the only kind a store can create since 2026) have no lasting
// key: each run trades the app's client ID and secret for a key that lasts 24 hours (Shopify's "client
// credentials grant"). This checks Shopify's answer: a key, read_orders granted, and NO write_ permission of
// any kind (the program must be unable to change the store, whatever the app was given). Never returns or
// says the key or the secret in a message.
export function accessKeyFrom(status, body) {
  if (status === 400 || status === 401 || status === 403) {
    throw new Error('Shopify refused the app\'s client ID or secret (' + status + '). Check that the app is installed on the store and the two secrets match the Dev Dashboard.');
  }
  if (status !== 200 || !isObj(body) || typeof body.access_token !== 'string' || !body.access_token) {
    throw new Error('Shopify gave no access key (' + status + ').');
  }
  const scopes = typeof body.scope === 'string' ? body.scope.split(',').map(x => x.trim()).filter(Boolean) : [];
  const writes = scopes.filter(x => /^write_/.test(x));
  if (writes.length) throw new Error('Stopped: the Shopify app may change the store (' + writes.join(', ') + '). It must have only read_orders.');
  if (!scopes.includes('read_orders')) throw new Error('Stopped: the Shopify app does not have read_orders.');
  return body.access_token;
}

// One GraphQL call, with retries for Shopify's rate limit (HTTP 429 or THROTTLED): wait, at most 4 times.
async function ask(fetchJson, sleep, query, variables) {
  if (/^\s*mutation\b/i.test(query) || /\bmutation\s*[({]/i.test(query)) throw new Error('refused: the sync only reads');
  for (let attempt = 0; ; attempt++) {
    const r = await fetchJson({ query, variables });
    const throttled = r.status === 429 || (Array.isArray(r.body && r.body.errors) && r.body.errors.some(e => e && e.extensions && e.extensions.code === 'THROTTLED'));
    if (throttled && attempt < 4) { await sleep(1000 * Math.pow(2, attempt)); continue; }
    if (r.status === 401 || r.status === 403) throw new Error('Shopify refused the access key (' + r.status + '). Check that the app has the read_orders scope.');
    if (r.status !== 200) throw new Error('Shopify answered ' + r.status + '.');
    if (Array.isArray(r.body && r.body.errors) && r.body.errors.length) throw new Error('Shopify reported: ' + String(r.body.errors[0] && r.body.errors[0].message || 'an error').slice(0, 200));
    const conn = r.body && r.body.data && r.body.data.orders;
    if (!isObj(conn) || !Array.isArray(conn.nodes)) throw new Error('Shopify answered in an unexpected shape.');
    return conn;
  }
}

// opts: { fetchJson, db: { rpc(name, args), syncSwitchOn() }, sleep, now, sinceDays }
export async function runSync(opts) {
  const o = opts || {};
  let on = false;
  try { on = (await o.db.syncSwitchOn()) === true; } catch (e) { on = false; }
  if (!on) return { ok: true, skipped: 'The Shopify Order Sync switch is off (or could not be read): nothing was asked or written.' };
  const now = o.now ? new Date(o.now) : new Date();
  const days = Number.isInteger(o.sinceDays) && o.sinceDays > 0 && o.sinceDays <= 60 ? o.sinceDays : 3;
  const since = new Date(now.getTime() - days * 86400000).toISOString();
  const sleep = o.sleep || ((ms) => new Promise(r => setTimeout(r, ms)));
  const problems = [];
  const out = { ok: true, since, orders_seen: 0, created: 0, lines_added: 0, lines_changed: 0, held: [], other_import: [], needs_review: [], test_orders: 0, skipped_deleted: 0, older_skipped: 0, refused: 0, stock_taken: 0, stock_not_taken: [], problems };
  let after = null, complete = false;
  for (let page = 0; page < MAX_PAGES; page++) {
    const conn = await ask(o.fetchJson, sleep, ORDERS_QUERY, { first: PAGE_SIZE, after, query: "updated_at:>='" + since + "'" });
    for (const n of conn.nodes) {
      out.orders_seen++;
      const m = mapOrder(n);
      if (m.error) { problems.push(m.error); out.refused++; continue; }
      if (m.test) out.test_orders++;
      let res;
      try { res = await o.db.rpc('save_shopify_order', { p_order: m.row }); }
      catch (e) { problems.push('order ' + m.row.order_number + ' was not saved: ' + String(e && e.message || e).slice(0, 200)); out.refused++; continue; }
      if (res && res.skipped === 'deleted_on_the_dashboard') { out.skipped_deleted++; continue; }
      if (res && res.skipped === 'saved_by_another_import') { out.other_import.push(m.row.order_number); continue; }
      // drafts/84 (proposed): a hand-typed copy and this Shopify order disagree or are ambiguous. Nothing was written for it (no link,
      // no second order, no stock); it is named here at every run until a person resolves it.
      if (res && res.skipped === 'needs_review') { out.needs_review.push(m.row.order_number + ' (' + (Array.isArray(res.reasons) ? res.reasons.join(', ') : 'to look at') + ')'); continue; }
      if (res && res.skipped === 'older_than_saved') { out.older_skipped++; continue; }   // a newer snapshot is already saved
      if (res && res.created) out.created++;
      out.lines_added += Number(res && res.lines_added) || 0;
      out.lines_changed += Number(res && res.lines_changed) || 0;
      if (res && Array.isArray(res.lines_held) && res.lines_held.length) out.held.push(m.row.order_number + ': ' + res.lines_held.join(', '));
      // stock when paid (drafts/80, the owner's rule of Nov 29): taken once, or named here when it could not be
      const st = res && res.stock;
      if (st && st.stock === 'taken') out.stock_taken++;
      if (st && (st.stock === 'not_enough' || st.stock === 'unmatched_sku')) out.stock_not_taken.push(m.row.order_number + ' (' + (st.stock === 'not_enough' ? 'not enough in stock' : 'no product has this SKU') + ': ' + String(st.detail || '').slice(0, 80) + ')');
    }
    if (!(conn.pageInfo && conn.pageInfo.hasNextPage && conn.pageInfo.endCursor)) { complete = true; break; }
    after = conn.pageInfo.endCursor;
  }
  // Newest first (Nov 29): the runs before this one already read the older changes, so a busy stretch of more
  // than MAX_PAGES x PAGE_SIZE changes in the window never keeps the newest orders out (oldest first, every run
  // would read the same oldest ones again). The run's own summary lines come before the per-order lines, so
  // the 20-line cap never drops them.
  const summary = [];
  if (!complete) summary.push('more than ' + (MAX_PAGES * PAGE_SIZE) + ' orders changed since ' + since + '; the newest ' + (MAX_PAGES * PAGE_SIZE) + ' were read (the runs before this one read the older ones; after a pause, look at the oldest orders of that time in Shopify)');
  const problemsPerOrder = problems.splice(0);
  if (out.held.length) problems.push('Shopify changed ' + out.held.length + ' order line(s) whose stock was already taken; they were left as they were (look at them on Orders)');
  if (out.stock_not_taken.length) problems.push(out.stock_not_taken.length + ' paid order(s) could not take their bottles off stock: ' + out.stock_not_taken.slice(0, 5).join('; ') + (out.stock_not_taken.length > 5 ? '; …' : '') + '. They wait on Orders → Stock per order; the next import tries again');
  if (out.needs_review.length) problems.push(out.needs_review.length + ' Shopify order(s) match a hand-typed copy but disagree with it or are ambiguous, so NOTHING was saved or linked for them: ' + out.needs_review.slice(0, 5).join('; ') + (out.needs_review.length > 5 ? '; …' : '') + '. Look at them on Orders; they stay listed here at every run until resolved.');
  if (out.other_import.length) problems.push(out.other_import.length + ' order(s) were already saved by another import (' + out.other_import.slice(0, 5).join(', ') + (out.other_import.length > 5 ? ', …' : '') + '); left as they were. Two imports must never run at once: switch one off');
  out.problems = summary.concat(problems, problemsPerOrder).slice(0, 20);
  return out;
}
