// OPS4 (Dec 30): the order program's run report names a Shopify order that disagrees with a hand-typed copy (drafts/84 answers
// skipped = needs_review and writes nothing). Before this, an unknown "skipped" answer was counted as nothing and the owner
// would never have heard of it. Made-up Shopify replies and a stand-in database; nothing leaves the machine.
const { test, expect } = require('@playwright/test');
const path = require('path');
const { pathToFileURL } = require('url');

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });
const CORE = pathToFileURL(path.join(__dirname, '..', '..', 'docs', 'ops', 'edge-drafts', 'shopify-orders-sync', 'sync-core.mjs')).href;

const node = (n, name) => ({ id: 'gid://shopify/Order/58320049' + n, name, createdAt: '2026-12-30T09:00:00Z', updatedAt: '2026-12-30T10:00:00Z', cancelledAt: null, test: false,
  displayFinancialStatus: 'PAID', currencyCode: 'USD', subtotalPriceSet: { shopMoney: { amount: '10.00' } }, totalShippingPriceSet: { shopMoney: { amount: '0.00' } },
  totalTaxSet: { shopMoney: { amount: '0.00' } }, totalPriceSet: { shopMoney: { amount: '10.00' } },
  lineItems: { nodes: [{ id: 'gid://shopify/LineItem/' + n, sku: 'SYN-A', name: 'SYNTHETIC', quantity: 3, currentQuantity: 3, originalUnitPriceSet: { shopMoney: { amount: '3.00' } } }], pageInfo: { hasNextPage: false } } });

async function run(answers) {
  const { runSync } = await import(CORE);
  const nodes = Object.keys(answers).map((k, i) => node(1000 + i, k));
  const seen = [];
  const out = await runSync({
    now: '2026-12-30T12:00:00Z',
    fetchJson: async () => ({ status: 200, body: { data: { orders: { nodes, pageInfo: { hasNextPage: false, endCursor: null } } } } }),
    db: { syncSwitchOn: async () => true, rpc: async (fn, args) => { seen.push(args.p_order.order_number); return answers[args.p_order.order_number]; } },
  });
  return { out, seen };
}

test('a review answer is counted, named with its reasons, and never counted as created', async () => {
  const { out } = await run({ '#4001': { skipped: 'needs_review', reasons: ['lines_differ', 'total_differs'], copy: 'HE-1' }, '#4002': { created: true, lines_added: 1 } });
  expect(out.needs_review).toEqual(['#4001 (lines_differ, total_differs)']);
  expect(out.created).toBe(1);
  expect(out.problems.join(' ')).toContain('match a hand-typed copy but disagree');
  expect(out.problems.join(' ')).toContain('#4001 (lines_differ, total_differs)');
  expect(out.problems.join(' ')).toContain('NOTHING was saved or linked');
});
test('two copies and a store prefix are named too; an answer with no reasons still says so', async () => {
  const { out } = await run({ '#4003': { skipped: 'needs_review', reasons: ['two_copies'] }, 'HE4004': { skipped: 'needs_review', reasons: ['order_name_not_plain_digits'] }, '#4005': { skipped: 'needs_review' } });
  expect(out.needs_review).toEqual(['#4003 (two_copies)', 'HE4004 (order_name_not_plain_digits)', '#4005 (to look at)']);
  expect(out.created).toBe(0);
});
test('nothing to review: the report has no review line', async () => {
  const { out } = await run({ '#4006': { created: true, lines_added: 1 } });
  expect(out.needs_review).toEqual([]);
  expect(out.problems.join(' ')).not.toContain('hand-typed copy');
});
