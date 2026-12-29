// Ops batch 1 (Dec 29, owner: "yes add the Shopify sale type and number box"): the Manual Order Entry page can record a
// Shopify sale copied by hand. Sale type "Shopify sale (copied by hand)" shows a required box for the Shopify order
// number (digits), saved in the Shopify-id column with channel "shopify". The page's own automatic order number (which
// also drives its retry recovery) is untouched. A later automatic import then skips that order instead of counting it
// twice (proved on the local database model: docs/ops/sql/local-test/manual_then_import_gap_test.sh).
// Other sale types save exactly what they saved before. Synthetic data only; everything is mocked.

const { test, expect, OWNER_USER } = require('../helpers/dashboard');
const { enableWrites } = require('../helpers/stateful-backend');

test.use({ timezoneId: 'America/Chicago', locale: 'en-US' });
test.beforeEach(({}, testInfo) => { test.skip(testInfo.project.name !== 'desktop', 'order entry logic; run once'); });
test.afterEach(({ backend }) => { backend.blocked = backend.blocked.filter(u => !u.startsWith('https://fonts.googleapis.com/')); });

async function signIn(page, file = 'manual-order-entry.html') {
  await page.goto('/' + file);
  await page.fill('#loginEmail', OWNER_USER.email);
  await page.fill('#loginPassword', OWNER_USER.password);
  await page.click('#loginBtn');
  await expect(page.locator('#appView')).toBeVisible();
}
async function fillOrder(page, type) {
  await page.selectOption('#channel', type);
  await page.fill('#customerName', 'SYNTHETIC Walk-in');
  await page.fill('.item-row .item-name', 'SYNTHETIC Lotion');
  await page.fill('.item-row .item-qty', '2');
  await page.fill('.item-row .item-price', '10');
}
const save = page => page.click('#orderForm button[type=submit]');
function setup(backend) { backend.tables.orders = []; backend.tables.order_items = []; enableWrites(backend, ['orders', 'order_items']); }

for (const file of ['manual-order-entry.html', 'index.html']) {
  test(`${file}: the Shopify sale type shows a required number box; other types hide it`, async ({ page, backend }) => {
    setup(backend);
    await signIn(page, file);
    await expect(page.locator('#shopifyNumberField')).toBeHidden();
    await page.selectOption('#channel', 'shopify');
    await expect(page.locator('#shopifyNumberField')).toBeVisible();
    await expect(page.locator('#shopifyOrderNumber')).toHaveAttribute('required', '');
    await page.selectOption('#channel', 'wholesale');
    await expect(page.locator('#shopifyNumberField')).toBeHidden();
    await expect(page.locator('#shopifyOrderNumber')).not.toHaveAttribute('required', '');
  });
}

test('a Shopify sale saves channel shopify, the digits in the Shopify-id column, and its own automatic order number', async ({ page, backend }) => {
  setup(backend);
  await signIn(page);
  await fillOrder(page, 'shopify');
  await page.fill('#shopifyOrderNumber', '#1042');                       // a leading # is accepted and dropped
  await save(page);
  await expect(page.locator('#successMsg')).toContainText('Saved — order M-');
  expect(backend.tables.orders).toHaveLength(1);
  const o = backend.tables.orders[0];
  expect(o.channel).toBe('shopify');
  expect(o.external_order_id).toBe('1042');
  expect(o.source).toBe('manual');
  expect(o.order_number).toMatch(/^M-/);                                  // the page's own number, so retry recovery is unchanged
  expect(backend.tables.order_items).toHaveLength(1);
});

test('a missing or wrong Shopify number is refused before anything is saved', async ({ page, backend }) => {
  setup(backend);
  await signIn(page);
  await fillOrder(page, 'shopify');
  // browsers block an empty required box first; a typed wrong value reaches the page's own check
  for (const bad of ['10', 'abc', '12 34', '1'.repeat(21)]) {
    await page.fill('#shopifyOrderNumber', bad);
    await page.evaluate(() => document.getElementById('orderForm').requestSubmit());
    await expect(page.locator('#formMsg')).toContainText('digits only');
    expect(backend.tables.orders).toHaveLength(0);
  }
});

test('the same Shopify order is never entered twice', async ({ page, backend }) => {
  setup(backend);
  backend.tables.orders = [{ id: 'o-1', order_number: 'M-EARLIER', channel: 'shopify', external_order_id: '1042', deleted_at: null, total: 20, customer_name: 'SYNTHETIC Earlier' }];
  await signIn(page);
  await fillOrder(page, 'shopify');
  await page.fill('#shopifyOrderNumber', '1042');
  await save(page);
  await expect(page.locator('#formMsg')).toContainText('already in the dashboard');
  await expect(page.locator('#formMsg')).toContainText('M-EARLIER');
  expect(backend.tables.orders).toHaveLength(1);
});

test('other sale types save exactly what they saved before: no Shopify column, no extra field', async ({ page, backend }) => {
  setup(backend);
  await signIn(page);
  await fillOrder(page, 'wholesale');
  await save(page);
  await expect(page.locator('#successMsg')).toContainText('Saved — order M-');
  const o = backend.tables.orders[0];
  expect(o.channel).toBe('wholesale');
  expect('external_order_id' in o).toBe(false);
});

test('after a save the Shopify box is cleared and hidden again', async ({ page, backend }) => {
  setup(backend);
  await signIn(page);
  await fillOrder(page, 'shopify');
  await page.fill('#shopifyOrderNumber', '2001');
  await save(page);
  await expect(page.locator('#successMsg')).toContainText('Saved');
  await expect(page.locator('#shopifyOrderNumber')).toHaveValue('');
  await expect(page.locator('#shopifyNumberField')).toBeHidden();
});

// Dec 29 rehearsal (docs/ops/FIRST_MONTH_WORKFLOW_REHEARSAL_2026-12-29.md): a hand-typed Shopify copy is skipped by the
// import, so it never follows Shopify's later status. The page says so, but only when it matters.
test('the Shopify box warns to enter a sale once it is paid, only for a Shopify sale that is not Paid', async ({ page, backend }) => {
  setup(backend);
  await signIn(page);
  const hint = page.locator('#shopifyStatusHint');
  await expect(hint).toBeHidden();                                  // no Shopify type yet
  await page.selectOption('#channel', 'shopify');
  await expect(hint).toBeHidden();                                  // Paid (the default): nothing to warn about
  await page.selectOption('#status', 'pending');
  await expect(hint).toBeVisible();
  await expect(hint).toContainText('once it is paid');
  await expect(hint).toContainText('never updates this copy');
  await page.selectOption('#status', 'paid');
  await expect(hint).toBeHidden();
  await page.selectOption('#status', 'cancelled');
  await expect(hint).toBeVisible();
  await page.selectOption('#channel', 'wholesale');                 // another sale type: no hint
  await expect(hint).toBeHidden();
});
