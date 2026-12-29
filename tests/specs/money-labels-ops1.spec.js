// Ops batch 1 (Dec 29): the Accounting page explains what its numbers are and are not. Wording only:
// no calculation is changed here, and no accounting rule is chosen (that is the owner's and the
// accountant's decision). Synthetic data only.

const { test, expect, login, gotoPage } = require('../helpers/dashboard');
test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'wording; run once'); });

test('Accounting says it is an estimate, not cash received or a ledger, and that Real profit differs', async ({ page }) => {
  await login(page); await gotoPage(page, 'accountingPanel');
  const lead = page.locator('#accountingPanel .hintLead').first();
  await expect(lead).toContainText('not cash received');
  await expect(lead).toContainText('not a complete ledger');
  await expect(lead).toContainText('Partial refunds are still counted in full');
  const def = page.locator('#acctDefinitions');
  await def.evaluate(el => { const d = el.closest('details'); if (d) d.open = true; });
  await expect(def).toContainText('whether or not its money has arrived');
  await expect(def).toContainText('not verified profit');
  await expect(def).toContainText('different calculation');
  await expect(def).toContainText('has not approved either rule');
  await expect(def).toContainText('cannot record a payment');
});

test('the wording never claims verified profit, cash received or a complete ledger', async ({ page }) => {
  await login(page); await gotoPage(page, 'accountingPanel');
  const all = (await page.locator('#accountingPanel details.hintMore, #accountingPanel .hintLead').first().evaluate(() => document.querySelector('#accountingPanel').innerText)).replace(/\s+/g, ' ');
  expect(all).not.toMatch(/\bverified profit\b(?! )/);   // only ever as "not verified profit"
  expect(all).not.toMatch(/\bis (the )?cash received\b/i);
  expect(all).not.toMatch(/complete ledger(?<!not a complete ledger)/i);
});
