// R9 path B (Nov 29): the order program's Edge Function wrapper (docs/ops/edge-drafts/shopify-orders-sync/index.ts),
// run with a stand-in for Supabase's runtime and a recording stand-in for the network
// (docs/ops/sql/local-test/shopify_orders_edge_test.mjs; it needs the repository's TypeScript, which the browser
// jobs install and the database job does not). Proves who may start the program, which secrets it needs, the
// exact addresses and keys it uses and no others, the Emergency switch, and that no key appears in an answer.
// Made-up keys only; no network.
const { test, expect } = require('@playwright/test');
const path = require('path');
const { spawnSync } = require('child_process');

test('the Shopify order program\'s wrapper: who may start it, its secrets, its only addresses, Emergency, no key in any answer', async ({}, ti) => {
  test.skip(ti.project.name !== 'desktop', 'Node-only; run once');
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', '..', 'docs', 'ops', 'sql', 'local-test', 'shopify_orders_edge_test.mjs')], { encoding: 'utf8' });
  expect(r.stdout).toMatch(/shopify orders edge wrapper: \d+ passed, 0 failed/);
  expect(r.status, r.stdout + r.stderr).toBe(0);
});
