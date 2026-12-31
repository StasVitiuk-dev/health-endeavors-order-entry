// Stock per order (Nov 28; database step drafts/76, NOT installed): an order takes its
// bottles off the stock count exactly once, and gives them back once when it is
// cancelled. The rules live in the database (take_order_stock / give_back_order_stock:
// all or nothing, lines matched to products by SKU, owner or active administrator only);
// this module only asks, reads, and puts the answers into plain words.
//
//   createStore({ client, enabled })
//     findOrder(text)   one order by its number (exactly one; a deleted one only if no live
//                       order has it, marked deleted: it may give back, never take)
//     forOrder(id)      its lines, and what each line has taken / given back
//     take(id)          take_order_stock(id)
//     giveBack(id)      give_back_order_stock(id)
//   summarize(lines, moves)  per line: taken, given back; and the order's state:
//     'none' | 'taken' | 'given_back' | 'partly' (some lines taken, some not)
//   waiting(orders, moves)   the recent orders that have not taken their stock yet (Nov 28), leaving out
//     cancelled, fully refunded, voided and expired ones, newest first
//     store.openOrder(id)    one order by its id (the waiting list, and the choice when two orders share a number)
//     store.waiting(days)    the same, read from the database (orders of the last `days` days, the newest 50;
//                            `more` says when there may be older ones it did not check)
//
// A second press while one is on its way is refused here ("already being sent"); the
// database refuses a second take anyway. Dual-mode (Node require + HE.inventory).
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.inventory = root.HE.inventory || {})['he-order-stock'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const str = (v) => (typeof v === 'string' ? v : (typeof v === 'number' && isFinite(v) ? String(v) : ''));
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const MAX_LINES = 200;
  const WAITING_MAX = 50;   // orders read for the waiting list
  const MOVES_PER_READ = MAX_LINES * 4;   // 'take' records asked for at once by the waiting list

  function friendlyError(err) {
    const code = err && err.code != null ? String(err.code) : '';
    const msg = err && err.message != null ? String(err.message).slice(0, 400) : '';
    if (code === '42P01' || code === 'PGRST205' || code === 'PGRST202' || code === '42883' || (/does not exist|could not find the (table|function)/i.test(msg) && code !== 'P0002')) {
      return 'Stock per order is not installed in the database yet (drafts/76 needs the owner\'s approval). Nothing was changed.';
    }
    // the database's own sentences already say what happened and that nothing changed
    if (code === 'P0002' || code === '22023' || code === '23514') return msg || 'The database refused. Nothing was changed.';
    if (code === '42501') return /^Only /.test(msg) ? msg + ' Nothing was changed.' : 'You do not have permission to do that. Nothing was changed.';
    if (!code && /fetch|network|timeout|failed/i.test(msg)) return 'Could not reach the database, so it is not known whether the stock changed. Look at the order again before pressing a second time.';
    return 'The database refused: ' + (msg || code || 'no reason given') + '. Nothing was changed.';
  }

  function summarize(lines, moves) {
    const ls = (Array.isArray(lines) ? lines : []).filter(isObj).filter(l => Number(l.quantity) > 0);
    const ms = (Array.isArray(moves) ? moves : []).filter(isObj);
    const took = new Set(ms.filter(m => m.kind === 'take').map(m => str(m.order_item_id)));
    const back = new Set(ms.filter(m => m.kind === 'give_back').map(m => str(m.order_item_id)));
    const rows = ls.map(l => ({ id: str(l.id), sku: str(l.sku), name: str(l.product_name), quantity: Number(l.quantity),
      taken: took.has(str(l.id)), givenBack: back.has(str(l.id)) }));
    const nTaken = rows.filter(r => r.taken).length, nBack = rows.filter(r => r.givenBack).length;
    const state = !rows.length || !nTaken ? 'none' : nBack === nTaken && nTaken === rows.length ? 'given_back' : nTaken === rows.length && !nBack ? 'taken' : 'partly';
    const bottles = rows.reduce((t, r) => t + (Number.isFinite(r.quantity) ? r.quantity : 0), 0);
    return { rows, state, bottles, canTake: rows.length > 0 && rows.some(r => !r.taken), canGiveBack: rows.some(r => r.taken && !r.givenBack) };
  }

  // cancelled, fully refunded, or a payment Shopify voided or let expire (no money taken, nothing ships)
  const notForSale = (status) => { const s = str(status).toLowerCase(); return s.includes('cancel') || (s.includes('refund') && !s.includes('partial')) || s.includes('void') || s.includes('expired'); };
  function waiting(orders, moves) {
    const took = new Set((Array.isArray(moves) ? moves : []).filter(isObj).filter(m => m.kind === 'take').map(m => str(m.order_id)));
    return (Array.isArray(orders) ? orders : []).filter(isObj)
      .filter(o => UUID.test(str(o.id)) && str(o.order_number) && !o.deleted_at && !notForSale(o.status) && !took.has(str(o.id)))
      .sort((a, b) => str(b.placed_at).localeCompare(str(a.placed_at)));
  }

  function createStore(deps) {
    const d = deps || {};
    const client = d.client;
    const enabled = d.enabled !== false;
    const inFlight = new Set();
    const refuse = (message, extra) => Object.assign({ ok: false, message: message }, extra || {});
    function ready(needs) {
      if (!enabled) return refuse('Stock per order is off.', { off: true });
      if (!client || typeof client[needs] !== 'function') return refuse('No database connection was given.');
      return null;
    }
    async function once(key, fn) {
      if (inFlight.has(key)) return refuse('That request is already being sent. Wait for it to finish.', { busy: true });
      inFlight.add(key);
      try { return await fn(); } catch (e) { return refuse(friendlyError(e), { error: true }); } finally { inFlight.delete(key); }
    }
    async function findOrder(text) {
      const r = ready('from'); if (r) return r;
      const n = str(text).trim().slice(0, 60);
      if (!n) return refuse('Type the order number first.');
      const wanted = n.startsWith('#') ? [n, n.slice(1)] : [n, '#' + n];
      return once('find:' + n.toLowerCase(), async function () {
        const res = await client.from('orders').select('id, order_number, customer_name, placed_at, status, channel, deleted_at').in('order_number', wanted).limit(5);
        if (res && res.error) return refuse(friendlyError(res.error));
        const all = (Array.isArray(res && res.data) ? res.data : []).filter(isObj);
        const live = all.filter(o => o.deleted_at == null);
        // a deleted order is found only when no live order has the number: it can give back, never take
        const rows = live.length ? live : all;
        if (!rows.length) return refuse('No order has that number.');
        // two channels can use the same number: list them, so the person chooses (never a guess)
        if (rows.length > 1) return refuse('More than one order has that number. Choose the one you mean:', {
          choices: rows.map(o => ({ id: str(o.id), order_number: str(o.order_number), channel: str(o.channel), placed_at: str(o.placed_at), deleted: o.deleted_at != null })) });
        return { ok: true, order: Object.assign({}, rows[0], { deleted: !live.length }) };
      });
    }
    // one order by its id (the waiting list and the choice above open orders this way, never by number)
    async function openOrder(orderId) {
      const r = ready('from'); if (r) return r;
      if (!UUID.test(str(orderId))) return refuse('Choose the order first.');
      return once('open:' + orderId, async function () {
        const res = await client.from('orders').select('id, order_number, customer_name, placed_at, status, channel, deleted_at').eq('id', orderId).limit(1);
        if (res && res.error) return refuse(friendlyError(res.error));
        const row = (Array.isArray(res && res.data) ? res.data : []).filter(isObj)[0];
        if (!row) return refuse('That order is no longer there.');
        return { ok: true, order: Object.assign({}, row, { deleted: row.deleted_at != null }) };
      });
    }
    async function forOrder(orderId) {
      const r = ready('from'); if (r) return r;
      if (!UUID.test(str(orderId))) return refuse('Choose the order first.');
      return once('forOrder:' + orderId, async function () {
        const li = await client.from('order_items').select('id, sku, product_name, quantity').eq('order_id', orderId).order('id', { ascending: true }).limit(MAX_LINES);
        if (li && li.error) return refuse(friendlyError(li.error));
        const mv = await client.from('order_stock_moves').select('order_item_id, kind, quantity, moved_at').eq('order_id', orderId).limit(MAX_LINES * 2);
        if (mv && mv.error) return refuse(friendlyError(mv.error));
        return Object.assign({ ok: true }, summarize(li && li.data, mv && mv.data));
      });
    }
    async function call(fn, orderId) {
      const r = ready('rpc'); if (r) return r;
      if (!UUID.test(str(orderId))) return refuse('Choose the order first.');
      return once(fn + ':' + orderId, async function () {
        const res = await client.rpc(fn, { p_order_id: orderId });
        if (res && res.error) return refuse(friendlyError(res.error));
        const out = isObj(res && res.data) ? res.data : {};
        return { ok: true, changed: Number(out.lines_changed) || 0, already: Number(out.lines_already_done) || 0, order: str(out.order) };
      });
    }
    async function recentWaiting(days) {
      const r = ready('from'); if (r) return r;
      const d = Number.isInteger(days) && days > 0 && days <= 60 ? days : 14;
      const since = new Date(Date.now() - d * 86400000).toISOString();
      return once('waiting', async function () {
        const o = await client.from('orders').select('id, order_number, status, placed_at, deleted_at').gte('placed_at', since).is('deleted_at', null).order('placed_at', { ascending: false }).limit(WAITING_MAX);
        if (o && o.error) return refuse(friendlyError(o.error));
        const rows = (Array.isArray(o && o.data) ? o.data : []).filter(isObj);
        const ids = rows.map(x => str(x.id)).filter(x => UUID.test(x));
        if (!ids.length) return { ok: true, orders: [] };
        // Each line of an order adds one 'take' record, so a few large orders can fill one read. After each
        // read, ask again only for the orders it did not show, until a read shows none of them: every record
        // belongs to an order still being asked about, so each round leaves at least one order out and the
        // loop ends (at most WAITING_MAX + 1 rounds; usually two). An order is never listed as waiting only
        // because a read was full, whatever number of rows the server hands over per reply.
        const took = [];
        let ask = ids;
        while (ask.length) {
          const m = await client.from('order_stock_moves').select('order_id, kind').in('order_id', ask).eq('kind', 'take').limit(MOVES_PER_READ);
          if (m && m.error) return refuse(friendlyError(m.error));
          const got = (Array.isArray(m && m.data) ? m.data : []).filter(isObj);
          took.push(...got);
          if (!got.length) break;
          const seen = new Set(got.map(x => str(x.order_id)));
          const rest = ask.filter(x => !seen.has(x));
          if (rest.length === ask.length) break;   // a read naming none of them: nothing more to learn
          ask = rest;
        }
        // more: the newest WAITING_MAX orders were read, so older ones of the period were not checked here
        return { ok: true, orders: waiting(rows, took), more: rows.length >= WAITING_MAX };
      });
    }
    // OPS5 (Dec 31): does the database part of Stock per order answer at all? Reads the stock-record table with limit 0 (no rows).
    // true = it answered; false = the table is not there (not installed); null = cannot tell (no right to read, network, anything else).
    // A browser switch alone proves nothing: this is what the New order line uses to say so.
    async function available() {
      try {
        const r = await client.from('order_stock_moves').select('order_item_id').limit(0);
        if (r && !r.error) return true;
        const code = r && r.error && r.error.code != null ? String(r.error.code) : '', msg = r && r.error && r.error.message ? String(r.error.message) : '';
        if (code === '42P01' || code === 'PGRST205' || /does not exist|could not find the table/i.test(msg)) return false;
        return null;
      } catch (e) { return null; }
    }
    // OPS5: the stock state of each order in a LIST, from the stock records for exactly that order id (never the order number).
    //   'taken' | 'given_back' | 'partly' | 'not_taken' | 'unverified'.
    // 'not_taken' is said ONLY when both reads succeeded, were not cut short, the order has lines, and no record points at another
    // order's line. Any error, a cut-short read, a bad id, no lines, or a record that does not belong to the order: 'unverified'
    // ("Cannot verify"). An error is never read as "not taken".
    async function statesFor(orderIds) {
      const ids = [...new Set((Array.isArray(orderIds) ? orderIds : []).map(str).filter(i => UUID.test(i)))];
      const out = {}; (Array.isArray(orderIds) ? orderIds : []).forEach(i => { out[str(i)] = 'unverified'; });
      if (!ids.length || ids.length > 100) return out;
      try {
        const LIM = MOVES_PER_READ, ILIM = 2000;
        const mv = await client.from('order_stock_moves').select('order_id, order_item_id, kind').in('order_id', ids).limit(LIM);
        if (!mv || mv.error || !Array.isArray(mv.data) || mv.data.length >= LIM) return out;
        const it = await client.from('order_items').select('id, order_id, quantity').in('order_id', ids).limit(ILIM);
        if (!it || it.error || !Array.isArray(it.data) || it.data.length >= ILIM) return out;
        const items = it.data.filter(isObj), moves = mv.data.filter(isObj);
        const owner = new Map(items.map(i => [str(i.id), str(i.order_id)]));
        for (const id of ids) {
          const lines = items.filter(i => str(i.order_id) === id && Number(i.quantity) > 0);
          const mine = moves.filter(m => str(m.order_id) === id);
          if (!lines.length) continue;                                                         // nothing to take: no basis, cannot verify
          if (mine.some(m => owner.get(str(m.order_item_id)) !== id)) continue;                // a record that does not belong to this order
          out[id] = (() => { const st = summarize(lines, mine).state; return st === 'none' ? 'not_taken' : st; })();
        }
        return out;
      } catch (e) { return out; }
    }
    // OPS3: has this one order line taken its bottles off stock? true / false, or null when that cannot be read (Returns uses it to decide whether to ask)
    async function lineTaken(itemId) {
      if (!UUID.test(str(itemId)) && !str(itemId)) return null;
      const r = await client.from('order_stock_moves').select('kind').eq('order_item_id', itemId).limit(10);
      if (!r || r.error || !Array.isArray(r.data)) return null;
      return r.data.some(m => m && m.kind === 'take');
    }
    return { findOrder, openOrder, forOrder, lineTaken, available, statesFor, waiting: recentWaiting, take: (id) => call('take_order_stock', id), giveBack: (id) => call('give_back_order_stock', id) };
  }

  // OPS3 (Dec 29): the words for a return that is about to put bottles back on the shelf. A return adds bottles whether or not the
  // order's bottles were ever taken off, so the person is asked first only when that is doubtful (no Take record on an order line;
  // or another return for the same line was already received). A line with a Take record, or Stock per order switched off (nothing
  // can be known), is never stopped: the effect is only said. Pure: the facts come from the page.
  const dayOf = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toISOString().slice(0, 10); };
  function returnStockWarning(f) {
    f = isObj(f) ? f : {};
    const q = Number(f.quantity) > 0 ? Math.floor(Number(f.quantity)) : 0;
    const sku = str(f.sku) || 'this product';
    const damaged = f.bucket === 'damaged';
    const shelf = Number.isFinite(f.shelf) ? Number(f.shelf) : null;
    const earlier = (Array.isArray(f.earlier) ? f.earlier : []).filter(isObj);
    const adj = (Array.isArray(f.adjustments) ? f.adjustments : []).filter(isObj);
    const ledger = ['taken', 'given_back', 'none'].includes(f.ledger) ? f.ledger : 'unknown';
    const effect = 'Receiving puts ' + q + ' back into ' + (damaged ? 'Damaged' : 'Available') + ' for ' + sku
      + (shelf === null ? '.' : ': ' + shelf + ' becomes ' + (shelf + q) + '.');
    const parts = [];
    if (earlier.length) {
      const e = earlier[0];
      parts.push('Another return for this same order line was already received' + (dayOf(e.received_at) ? ' on ' + dayOf(e.received_at) : '') + '. A line can only come back once; receiving this one as well would put its bottles on the shelf twice.');
    }
    if (ledger === 'none') {
      parts.push('There is no "Take" record for this order line, so the dashboard has no sign that its bottles were ever taken off the shelf.');
      if (adj.length) {
        const a = adj[0];
        parts.push('A manual stock change that mentions this order was found: ' + Number(a.change_amount) + (dayOf(a.adjusted_at) ? ' on ' + dayOf(a.adjusted_at) : '') + (str(a.reason) ? ' ("' + str(a.reason).slice(0, 80) + '")' : '') + '. If that was this sale, putting the bottles back is right.');
      }
    }
    const needsConfirm = earlier.length > 0 || ledger === 'none';
    parts.push(effect);
    if (needsConfirm) {
      parts.push(earlier.length
        ? 'Press OK only if this is a different bottle coming back. Otherwise press Cancel.'
        : 'Press OK only if this sale\'s bottles were already lowered by hand. Otherwise press Cancel, press Take on the order first (Orders → Stock per order), or choose Discard.');
    }
    const note = ledger === 'unknown' ? 'Stock per order is off, so this was not checked against a Take record.' : '';
    return { needsConfirm, text: parts.join('\n\n'), note, effect };
  }
  // asked when a return is about to be logged for an order line that already has a return that was not rejected
  function duplicateReturnText(existing) {
    const ex = (Array.isArray(existing) ? existing : []).filter(isObj);
    if (!ex.length) return '';
    const word = { requested: 'waiting for a decision', approved: 'approved', received: 'already received', refunded: 'already refunded', closed: 'closed' };
    const first = ex[0];
    return 'This order line already has a return (' + (word[str(first.status)] || str(first.status) || 'logged') + (ex.length > 1 ? ', and ' + (ex.length - 1) + ' more' : '') + '). A line can only come back once, and a second return would put its bottles on the shelf again.\n\nPress OK only if a different bottle is coming back. Otherwise press Cancel.';
  }

  return { friendlyError, summarize, waiting, createStore, returnStockWarning, duplicateReturnText, MAX_LINES };
}));
