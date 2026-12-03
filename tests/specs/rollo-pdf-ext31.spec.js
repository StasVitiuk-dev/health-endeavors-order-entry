// Dec 2, 2026: Rollo 4 x 6 labels as a PDF (assets/print/he-pdf.js). Safari ignores a web page's "print on 4 x 6"
// request (the owner's Mac: Letter every time, the left side cut off, a blank second label), so the dashboard can also
// hand over the label as a PDF that carries its own exact size. Checks: the file is a valid one-page 4 x 6 PDF (every
// table entry points at its object); long slips continue on a second label; special characters cannot break the file;
// the two buttons download a real PDF; nothing is sent anywhere. Made-up data only.
const { test, expect, login, gotoPage } = require('../helpers/dashboard');
const { seedBusiness } = require('../fixtures/business-data');
const HEPdf = require('../../assets/print/he-pdf.js');

const validate = (str) => {
  expect(str.startsWith('%PDF-1.4\n')).toBe(true);
  expect(str.trimEnd().endsWith('%%EOF')).toBe(true);
  const start = Number(str.match(/startxref\n(\d+)\n%%EOF/)[1]);
  expect(str.slice(start, start + 4)).toBe('xref');
  const count = Number(str.slice(start).match(/xref\n0 (\d+)\n/)[1]);
  const entries = [...str.slice(start).matchAll(/(\d{10}) 00000 n /g)].map(m => Number(m[1]));
  expect(entries.length).toBe(count - 1);
  entries.forEach((off, i) => expect(str.slice(off, off + String(i + 1).length + 7)).toBe((i + 1) + ' 0 obj\n'));
  for (const m of str.matchAll(/\/Length (\d+) >>\nstream\n/g)) {
    const from = m.index + m[0].length;
    expect(str.slice(from + Number(m[1]), from + Number(m[1]) + 10)).toBe('\nendstream');
  }
  return { pages: (str.match(/\/Type \/Page /g) || []).length, boxes: [...str.matchAll(/\/MediaBox \[0 0 (\d+) (\d+)\]/g)].map(m => m[1] + 'x' + m[2]) };
};

test.describe('Rollo 4 x 6 PDF', () => {
  test('the printer test page is one valid 4 x 6 PDF with the frame, the 1-inch square and the words', () => {
    const t = HEPdf.testPage();
    const v = validate(t);
    expect(v.pages).toBe(1);
    expect(v.boxes).toEqual(['288x432']);
    expect(t).toContain('printer test page');
    expect(t).toContain('1 inch');
    // the frame is a rectangle drawn at least 0.15 in (11 pt) inside every edge, so a printer's own margin cannot cut it
    const m = t.match(/1\.5 w ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+) re S/);
    const [x, y, w, h] = m.slice(1).map(Number);
    expect(x).toBeGreaterThanOrEqual(11); expect(y).toBeGreaterThanOrEqual(11);
    expect(x + w).toBeLessThanOrEqual(288 - 11); expect(y + h).toBeLessThanOrEqual(432 - 11);
    // the square is exactly 72 x 72 points = 1 inch
    expect(t).toMatch(/1 w [\d.]+ [\d.]+ 72 72 re S/);
  });
  test('a packing slip keeps the dashboard\'s own paging: a long order continues on a second 4 x 6 label', () => {
    const rows = n => Array.from({ length: n }, (_, i) => ({ sku: 'SYN-' + i, description: 'Made-up item ' + i, quantity: i + 1 }));
    const one = HEPdf.packingSlip({ number: 'SYN-1001', customer: 'Synthetic Customer', date: '2026-12-02' }, { pages: [{ pageNo: 1, totalPages: 1, headings: ['SKU', 'Qty', 'Lot'], rows: rows(2) }] });
    expect(validate(one).pages).toBe(1);
    expect(one).toContain('Order SYN-1001');
    expect(one).toContain('Packed by:');
    expect(one).toContain('Thank you for choosing Health Endeavors.');
    const two = HEPdf.packingSlip({ number: 'SYN-1002' }, { pages: [{ pageNo: 1, totalPages: 2, headings: ['SKU', 'Qty', 'Lot'], rows: rows(7) }, { pageNo: 2, totalPages: 2, headings: ['SKU', 'Qty', 'Lot'], rows: rows(3) }] });
    const v = validate(two);
    expect(v.pages).toBe(2); expect(v.boxes).toEqual(['288x432', '288x432']);
    expect(two).toContain('Page 2 of 2');
    // the closing lines are only on the last label
    expect((two.match(/Packed by:/g) || []).length).toBe(1);
  });
  test('brackets, backslashes and odd letters cannot break the file; the dash, the cross and the dot print as themselves', () => {
    const s = HEPdf.packingSlip({ number: 'A(1)\\B', customer: 'Zoé — “q” 中' }, { pages: [{ pageNo: 1, totalPages: 1, headings: ['SKU', 'Qty', 'Lot'], rows: [{ sku: 'X(Y)', description: 'a\\b × 2', quantity: 3 }] }] });
    validate(s);
    expect(s).toContain('Order A\\(1\\)\\\\B');
    expect(HEPdf.enc('—')).toBe('\x97'); expect(HEPdf.enc('×')).toBe('\xD7'); expect(HEPdf.enc('中')).toBe('?');
  });
  test('the page loads the PDF maker and the two buttons download real PDFs (no print window, nothing sent)', async ({ page, backend, browserName }, ti) => {
    test.skip(ti.project.name !== 'desktop' || browserName !== 'chromium', 'downloads: run once, in Chromium');
    seedBusiness(backend);
    await page.addInitScript(() => { try { localStorage.setItem('he_order_slips', 'on'); } catch (e) {} window.__printed = 0; window.print = () => { window.__printed++; }; });
    await login(page);
    await gotoPage(page, 'ordersPanel');
    await expect(page.locator('#ordersTableWrap tr[data-id="o1"]')).toBeVisible();
    expect(await page.evaluate(() => typeof window.HEPdf)).toBe('object');
    const read = async (d) => { const chunks = []; for await (const c of await d.createReadStream()) chunks.push(c); return Buffer.concat(chunks).toString('latin1'); };
    let [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#orderSlipsHost [data-pdftest="4x6"]').click()]);
    expect(dl.suggestedFilename()).toBe('Rollo-test-page-4x6.pdf');
    let body = await read(dl);
    expect(validate(body).boxes).toEqual(['288x432']);
    await expect(page.locator('#orderSlipsHost [data-slipmessage]')).toContainText('Downloaded Rollo-test-page-4x6.pdf');
    [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#ordersTableWrap tr[data-id="o1"] [data-slippdf="4x6"]').click()]);
    expect(dl.suggestedFilename()).toMatch(/^Packing-slip-.*-4x6\.pdf$/);
    body = await read(dl);
    expect(validate(body).boxes[0]).toBe('288x432');
    expect(body).toContain('Order SYN-1001');
    expect(await page.evaluate(() => window.__printed)).toBe(0);      // no print window was opened
  });
});
