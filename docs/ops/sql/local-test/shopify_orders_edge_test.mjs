// LOCAL TEST ONLY (2026-11-29). Never contacts Shopify or Supabase.
// R9 path B: runs the Edge Function wrapper itself (docs/ops/edge-drafts/shopify-orders-sync/index.ts), turned
// into plain JavaScript with the repository's own TypeScript, with a stand-in for Supabase's Deno runtime and
// a recording stand-in for the network. Proves what the wrapper adds around the tested core: who may start it,
// the key it asks Shopify for each run (Nov 30) and that an app able to change the store is refused,
// which secrets it needs, the exact addresses and keys it uses (and that it uses no others), the Emergency
// switch read through Supabase, and that no key ever appears in an answer.
// Usage: node shopify_orders_edge_test.mjs        (no database needed)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..', '..', '..', '..');
const DIR = path.join(REPO, 'docs', 'ops', 'edge-drafts', 'shopify-orders-sync');
const ts = createRequire(import.meta.url)(path.join(REPO, 'node_modules', 'typescript'));
let pass = 0, fail = 0;
const ok = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + ': expected ' + w + ', got ' + g); } };

// made-up values only
const SHOP = 'synthetic-store.myshopify.com', BASE = 'https://synthetic-project.supabase.invalid';
const TOKEN = 'SYNTHETIC-24h-key-' + 'x'.repeat(24), CLIENT_ID = 'SYNTHETIC-client-id-' + 'c'.repeat(12), CLIENT_SECRET = 'SYNTHETIC-client-secret-' + 's'.repeat(24), SERVICE_KEY = 'SYNTHETIC-service-key-' + 'y'.repeat(24), TRIGGER = 'SYNTHETIC-trigger-' + 'z'.repeat(24);
const ENV = {};
const setEnv = (o) => { for (const k of Object.keys(ENV)) delete ENV[k]; Object.assign(ENV, o); };
const fullEnv = () => ({ SHOPIFY_STORE_DOMAIN: SHOP, SHOPIFY_CLIENT_ID: CLIENT_ID, SHOPIFY_CLIENT_SECRET: CLIENT_SECRET, SYNC_TRIGGER_SECRET: TRIGGER, SUPABASE_URL: BASE, SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY });

// the network, recorded: Supabase (the switch, the save function) and Shopify; any other address is refused
let net = [], switchOn = false, shopifyStatus = 200;
// Shopify's answer to the key request (Nov 30: the client credentials grant); changed per check below
let keyStatus = 200, keyAnswer = { access_token: TOKEN, scope: 'read_orders', expires_in: 86399 };
const order = { id: 'gid://shopify/Order/8001', name: '#3001', createdAt: '2026-12-10T15:00:00Z', updatedAt: '2026-12-10T15:00:00Z', cancelledAt: null, test: false, displayFinancialStatus: 'PAID', currencyCode: 'USD',
  subtotalPriceSet: { shopMoney: { amount: '36.99' } }, totalShippingPriceSet: { shopMoney: { amount: '0.00' } }, totalTaxSet: { shopMoney: { amount: '0.00' } }, totalPriceSet: { shopMoney: { amount: '36.99' } },
  lineItems: { nodes: [{ id: 'gid://shopify/LineItem/80010', sku: 'SYN-SF-COCOA-258', name: 'SYNTHETIC Sea Foam', quantity: 1, currentQuantity: 1, originalUnitPriceSet: { shopMoney: { amount: '36.99' } } }], pageInfo: { hasNextPage: false } } };
globalThis.fetch = async (url, init) => {
  const u = String(url), h = Object.fromEntries(Object.entries((init && init.headers) || {}).map(([k, v]) => [k.toLowerCase(), v]));
  const raw = init && init.body ? String(init.body) : null;
  const body = raw === null ? null : (/^\s*[{[]/.test(raw) ? JSON.parse(raw) : Object.fromEntries(new URLSearchParams(raw)));
  net.push({ url: u, method: (init && init.method) || 'GET', headers: h, body });
  if (u === BASE + '/rest/v1/feature_flags?flag_key=eq.shopify_order_sync&select=enabled') return Response.json([{ enabled: switchOn }]);
  if (u === BASE + '/rest/v1/rpc/save_shopify_order') return Response.json({ order: body.p_order.order_number, created: true, lines_added: 1, lines_changed: 0, lines_held: [] });
  if (u === 'https://' + SHOP + '/admin/oauth/access_token') return keyStatus === 200 ? Response.json(keyAnswer) : Response.json({ error: 'invalid_client' }, { status: keyStatus });
  if (u === 'https://' + SHOP + '/admin/api/2026-10/graphql.json') {
    if (shopifyStatus !== 200) return new Response('', { status: shopifyStatus });
    return Response.json({ data: { orders: { nodes: [order], pageInfo: { hasNextPage: false, endCursor: null } } } });
  }
  throw new Error('refused: an address the program must never contact: ' + u);
};

// Supabase's runtime, as far as the wrapper uses it
let handler = null;
globalThis.Deno = { env: { get: (k) => ENV[k] }, serve: (h) => { handler = h; } };

(async () => {
  console.log('Shopify order sync, the Edge Function wrapper (index.ts; made-up keys; no network)');
  const src = fs.readFileSync(path.join(DIR, 'index.ts'), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
    .replace("'./sync-core.mjs'", JSON.stringify(pathToFileURL(path.join(DIR, 'sync-core.mjs')).href));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'he-edge-'));
  const out = path.join(tmp, 'index.mjs'); fs.writeFileSync(out, js);
  await import(pathToFileURL(out).href);
  fs.rmSync(tmp, { recursive: true, force: true });
  ok('the wrapper compiles with the repository\'s TypeScript and registers one handler', typeof handler, 'function');
  const call = async (opts) => {
    net = [];
    const o = opts || {};
    const res = await handler(new Request('https://' + 'synthetic-project.functions.invalid/shopify-orders-sync', { method: o.method || 'POST',
      headers: Object.assign({ 'content-type': 'application/json' }, o.secret === undefined ? { 'x-sync-secret': TRIGGER } : (o.secret === null ? {} : { 'x-sync-secret': o.secret })),
      body: (o.method || 'POST') === 'POST' ? JSON.stringify(o.body === undefined ? {} : o.body) : undefined }));
    const text = await res.text();
    return { status: res.status, text, json: (() => { try { return JSON.parse(text); } catch { return null; } })() };
  };

  console.log(' 1. who may start it');
  setEnv(fullEnv());
  let r = await call({ method: 'GET' });
  ok('anything but POST: 404, and nothing is contacted', [r.status, net.length], [404, 0]);
  r = await call({ secret: null });
  ok('no trigger secret: 403, and nothing is contacted', [r.status, net.length], [403, 0]);
  r = await call({ secret: TRIGGER.slice(0, -1) + 'Q' });
  ok('a wrong trigger secret (same length): 403, and nothing is contacted', [r.status, net.length], [403, 0]);

  console.log(' 2. the secrets it needs');
  for (const missing of ['SHOPIFY_STORE_DOMAIN', 'SHOPIFY_CLIENT_ID', 'SHOPIFY_CLIENT_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) {
    const e = fullEnv(); delete e[missing]; setEnv(e);
    r = await call();
    ok('without ' + missing + ': "not configured", and nothing is contacted', [r.status, r.json && r.json.error, net.length], [500, 'The sync is not configured (a secret is missing).', 0]);
  }
  { const e = fullEnv(); delete e.SYNC_TRIGGER_SECRET; setEnv(e); }
  r = await call({ secret: '' });
  ok('without SYNC_TRIGGER_SECRET nobody can start it, even with an empty secret: 403, nothing contacted', [r.status, net.length], [403, 0]);
  setEnv(Object.assign(fullEnv(), { SHOPIFY_STORE_DOMAIN: 'evil.example.com' }));
  r = await call();
  ok('a store address that is not a myshopify.com address is refused before any request', [r.status, net.length], [500, 0]);

  console.log(' 3. the Emergency switch, read through Supabase with the service key');
  setEnv(fullEnv()); switchOn = false;
  r = await call();
  ok('switch off: it reads the switch once and asks Shopify nothing (not even for a key)',
     [r.status, r.json && typeof r.json.skipped, net.map(n => n.url)], [200, 'string', [BASE + '/rest/v1/feature_flags?flag_key=eq.shopify_order_sync&select=enabled']]);
  ok('  the switch is read with the service key (server side only)', [net[0].headers.apikey, net[0].headers.authorization], [SERVICE_KEY, 'Bearer ' + SERVICE_KEY]);

  console.log(' 4. a run: the exact addresses and keys');
  switchOn = true;
  r = await call();
  ok('switch on: one order seen and saved', [r.status, r.json.orders_seen, r.json.created], [200, 1, 1]);
  const keyReq = net.filter(n => n.url === 'https://' + SHOP + '/admin/oauth/access_token');
  const shop = net.filter(n => n.url.includes(SHOP + '/admin/api/')), rpc = net.filter(n => n.url.endsWith('/rpc/save_shopify_order'));
  ok('one key request per run, first, by POST, as a form (the client credentials grant)',
     [keyReq.length, net.findIndex(n => n === keyReq[0]) < net.findIndex(n => n === shop[0]), keyReq[0].method, keyReq[0].headers['content-type']], [1, true, 'POST', 'application/x-www-form-urlencoded']);
  ok('  it sends exactly grant_type, client_id and client_secret (no scope: Shopify ignores it)', [Object.keys(keyReq[0].body).sort(), keyReq[0].body.grant_type, keyReq[0].body.client_id === CLIENT_ID, keyReq[0].body.client_secret === CLIENT_SECRET], [['client_id', 'client_secret', 'grant_type'], 'client_credentials', true, true]);
  ok('Shopify is asked at its Admin GraphQL address (API version 2026-10), with the 24-hour key in its own header, by POST',
     [shop.length, shop[0].method, shop[0].headers['x-shopify-access-token']], [1, 'POST', TOKEN]);
  ok('  the client secret is sent only to the key address, never with a question', shop.some(n => JSON.stringify(n).includes(CLIENT_SECRET)), false);
  ok('  the question is a read-only query', [/^query /.test(shop[0].body.query), /mutation/i.test(shop[0].body.query)], [true, false]);
  ok('the order is saved only through save_shopify_order, with the service key', [rpc.length, rpc[0].headers.authorization, Object.keys(rpc[0].body)], [1, 'Bearer ' + SERVICE_KEY, ['p_order']]);
  ok('no other address was contacted (only Supabase and the store)', [...new Set(net.map(n => new URL(n.url).host))].sort(), [new URL(BASE).host, SHOP].sort());
  r = await call({ body: { days: 10 } });
  ok('a catch-up start with {"days": 10} asks Shopify for the changes since a date', /^updated_at:>='/.test(net.find(n => n.url.includes(SHOP + '/admin/api/')).body.variables.query), true);
  const since = Date.parse(net.find(n => n.url.includes(SHOP + '/admin/api/')).body.variables.query.match(/'(.+)'/)[1]);
  ok('  10 days back (to the minute)', Math.round((Date.now() - since) / 86400000), 10);

  console.log(' 5. failures say what happened, never a key');
  shopifyStatus = 401;
  r = await call();
  ok('a revoked or wrong Shopify key: 502 and a plain message', [r.status, r.json.error], [502, 'Shopify refused the access key (401). Check that the app has the read_orders scope.']);
  ok('  no key, secret or service key appears in any answer', [TOKEN, CLIENT_SECRET, SERVICE_KEY, TRIGGER].some(k => r.text.includes(k)), false);
  shopifyStatus = 200;

  console.log(' 6. the app must be read-only (Nov 30: Dev Dashboard app, client credentials grant)');
  keyStatus = 401;
  r = await call();
  ok('a wrong client ID or secret: 502, a plain message, no question asked and nothing saved',
     [r.status, r.json.error, net.filter(n => n.url.includes('/admin/api/') || n.url.endsWith('/rpc/save_shopify_order')).length],
     [502, 'Shopify refused the app\'s client ID or secret (401). Check that the app is installed on the store and the two secrets match the Dev Dashboard.', 0]);
  ok('  no key or secret appears in the answer', [TOKEN, CLIENT_ID, CLIENT_SECRET, SERVICE_KEY, TRIGGER].some(k => r.text.includes(k)), false);
  keyStatus = 200;
  for (const [scope, word] of [['read_orders,write_orders', 'write_orders'], ['write_products,read_orders', 'write_products'], ['read_orders, write_inventory', 'write_inventory']]) {
    keyAnswer = { access_token: TOKEN, scope, expires_in: 86399 };
    r = await call();
    ok('an app that may change the store (' + scope + '): stopped before any question, nothing saved',
       [r.status, r.json.error, net.filter(n => n.url.includes('/admin/api/') || n.url.endsWith('/rpc/save_shopify_order')).length],
       [502, 'Stopped: the Shopify app may change the store (' + word + '). It must have only read_orders.', 0]);
  }
  keyAnswer = { access_token: TOKEN, scope: 'read_products', expires_in: 86399 };
  r = await call();
  ok('an app without read_orders: stopped before any question', [r.status, r.json.error, net.filter(n => n.url.includes('/admin/api/')).length], [502, 'Stopped: the Shopify app does not have read_orders.', 0]);
  keyAnswer = { scope: 'read_orders', expires_in: 86399 };
  r = await call();
  ok('an answer without a key: stopped before any question', [r.status, r.json.error, net.filter(n => n.url.includes('/admin/api/')).length], [502, 'Shopify gave no access key (200).', 0]);
  keyAnswer = { access_token: TOKEN, scope: 'read_orders', expires_in: 86399 };
  r = await call();
  ok('the right app again: the run works', [r.status, r.json.orders_seen], [200, 1]);

  console.log('shopify orders edge wrapper: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
