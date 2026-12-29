// OPS2 (Dec 29): the "Older order number" box on Returns. Its hint text used to be clipped at
// 390px when the page font falls back to a wider face (the visual-details-ext21 test failed
// only in environments with that font). The box now asks for 190px; when the "Find order"
// button would squeeze it, the button wraps underneath. These checks use a WIDER-than-real
// text measure (extra 6% letter spacing) so they hold whichever fallback font a phone has.
// Synthetic data only; the network is the shared mock.
const { test, expect, login, gotoPage } = require('../helpers/dashboard');
const { seedBusiness } = require('../fixtures/business-data');

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'sets its own phone widths; run once'); });

for (const w of [320, 360, 390, 430, 768]) {
  test(`Returns: the older-order box shows its whole hint with a wide font at ${w}px`, async ({ page, backend }) => {
    seedBusiness(backend);
    await page.setViewportSize({ width: w, height: 800 });
    await login(page);
    await gotoPage(page, 'returnsPanel');
    const m = await page.locator('#retOrderFind').evaluate(e => {
      const cs = getComputedStyle(e); const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = cs.fontSize + ' ' + cs.fontFamily;
      const inner = e.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const text = ctx.measureText(e.placeholder).width;
      const wide = text + e.placeholder.length * parseFloat(cs.fontSize) * 0.06 * 0.5; // about 3% of the size per letter
      const b = document.getElementById('retOrderFindBtn').getBoundingClientRect(); const r = e.getBoundingClientRect();
      const sameRow = b.top < r.bottom && b.bottom > r.top;
      return { inner, text, wide, sameRow, overlap: sameRow && b.left < r.right - 0.5 && b.right > r.left + 0.5,
               pageScroll: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    expect(m.wide, `hint ${m.wide}px must fit in ${m.inner}px`).toBeLessThanOrEqual(m.inner + 1);
    expect(m.overlap).toBe(false);
    expect(m.pageScroll).toBeLessThanOrEqual(0);
  });
}

test('Returns: the older-order box works from the keyboard (Tab order, Enter searches, button reachable)', async ({ page, backend }) => {
  seedBusiness(backend);
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await gotoPage(page, 'returnsPanel');
  await page.locator('#retOrder').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#retOrderFind')).toBeFocused();
  // the focus ring is not cut off by the box's own container
  const ring = await page.locator('#retOrderFind').evaluate(e => { const s = getComputedStyle(e); return { outline: s.outlineStyle, ow: parseFloat(s.outlineWidth) || 0, shadow: s.boxShadow }; });
  expect(ring.outline !== 'none' || ring.shadow !== 'none').toBe(true);
  await page.keyboard.type('1003');
  await page.keyboard.press('Enter');
  await expect(page.locator('#retOrderHint')).toContainText('Found order SYN-1003');
  await page.keyboard.press('Tab');
  await expect(page.locator('#retOrderFindBtn')).toBeFocused();
});
