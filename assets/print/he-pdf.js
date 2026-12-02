// Rollo 4 x 6 labels as a PDF (Dec 2, 2026).
// Safari ignores a web page's "print on 4 x 6" request, so a label printed from Safari comes out on the wrong paper
// (cut off on the left, a blank second label, the size forgotten after every print). A PDF carries its own exact page
// size, so the owner downloads the label as a PDF, opens it in Preview and prints it: the size is always 4 x 6.
// Black text and lines only (a thermal printer prints nothing else), the built-in Helvetica font, no images, no
// network, nothing saved anywhere. Plain script (no module), also loadable from Node for the tests.
(function (root) {
  'use strict';
  var PT = 72;                       // points per inch
  var W = 4 * PT, H = 6 * PT;        // 288 x 432: the Rollo label

  // Unicode characters the labels use -> the PDF "WinAnsi" byte (everything else is shown as "?")
  var WIN = { 0x2014: 0x97, 0x2013: 0x96, 0xD7: 0xD7, 0xB7: 0xB7, 0x2019: 0x92, 0x2018: 0x91, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0xE9: 0xE9 };
  function enc(s) {
    var out = '';
    s = String(s == null ? '' : s);
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i), b = c;
      if (c > 0x7E || c < 0x20) b = WIN[c] || (c >= 0xA0 && c <= 0xFF ? c : 0x3F);
      if (b === 0x28 || b === 0x29 || b === 0x5C) out += '\\' + String.fromCharCode(b);
      else out += String.fromCharCode(b);
    }
    return out;
  }
  // average Helvetica glyph width is about 0.5 em; the bold face is a little wider
  function textWidth(s, size, bold) { return String(s).length * size * (bold ? 0.56 : 0.52); }
  function wrap(s, size, width, bold) {
    var words = String(s == null ? '' : s).split(/\s+/).filter(Boolean), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (cur && textWidth(t, size, bold) > width) { lines.push(cur); cur = w; } else cur = t;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }
  function n(x) { return String(Math.round(x * 100) / 100); }

  // One page: a drawing surface measured from the TOP-left in points (like a screen), converted to PDF's bottom-left.
  function Page() { this.ops = []; this.y = 0; }
  Page.prototype.text = function (x, y, s, size, bold) {
    this.ops.push('BT /' + (bold ? 'F2' : 'F1') + ' ' + n(size) + ' Tf ' + n(x) + ' ' + n(H - y) + ' Td (' + enc(s) + ') Tj ET');
  };
  Page.prototype.textCentered = function (y, s, size, bold) { this.text(Math.max(0, (W - textWidth(s, size, bold)) / 2), y, s, size, bold); };
  Page.prototype.line = function (x1, y1, x2, y2, w) {
    this.ops.push(n(w || 0.75) + ' w ' + n(x1) + ' ' + n(H - y1) + ' m ' + n(x2) + ' ' + n(H - y2) + ' l S');
  };
  Page.prototype.rect = function (x, y, w, h, lw) {
    this.ops.push(n(lw || 0.75) + ' w ' + n(x) + ' ' + n(H - y - h) + ' ' + n(w) + ' ' + n(h) + ' re S');
  };

  // Assemble the file: objects 1 catalog, 2 pages, 3 and 4 the two fonts, then a page + its content stream per page.
  function build(pages) {
    var objs = [];
    function add(body) { objs.push(body); return objs.length; }
    add('<< /Type /Catalog /Pages 2 0 R >>');                                   // 1
    add('PAGES');                                                                // 2 (filled below)
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');       // 3
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');  // 4
    var kids = [];
    pages.forEach(function (p) {
      var stream = p.ops.join('\n');
      var contentNo = objs.length + 2;
      var pageNo = add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + contentNo + ' 0 R >>');
      add('<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream');
      kids.push(pageNo + ' 0 R');
    });
    objs[1] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pages.length + ' >>';
    var out = '%PDF-1.4\n', offsets = [];
    objs.forEach(function (body, i) { offsets.push(out.length); out += (i + 1) + ' 0 obj\n' + body + '\nendobj\n'; });
    var xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offsets.forEach(function (o) { out += ('0000000000' + o).slice(-10) + ' 00000 n \n'; });
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    return out;     // every character is one byte (code 0 to 255)
  }
  function toBytes(str) { var a = new Uint8Array(str.length); for (var i = 0; i < str.length; i++) a[i] = str.charCodeAt(i) & 0xFF; return a; }

  // The printer test page: a frame on all four sides and a 1-inch square (what the web test page shows).
  function testPage() {
    var p = new Page(), m = 14;                       // frame 14 pt (0.19 in) inside the label, well clear of any printer margin
    p.rect(m, m, W - 2 * m, H - 2 * m, 1.5);
    var x = m + 12, y = m + 22;
    p.text(x, y, 'Health Endeavors — printer test page', 11, true); y += 15;
    p.text(x, y, 'Rollo label printer · 4 × 6 inch label (PDF)', 9.5); y += 20;
    wrap('The frame should show on all four sides. If a side is cut off, print again from Preview with Scale 100%.', 9.5, W - 2 * x).forEach(function (l) { p.text(x, y, l, 9.5); y += 12; });
    y += 8;
    p.rect(x, y, PT, PT, 1);
    p.text(x + (PT - textWidth('1 inch', 9.5)) / 2, y + PT / 2 + 3, '1 inch', 9.5); y += PT + 18;
    wrap('The square above should measure exactly 1 inch. If it does not, the scale is not 100%.', 9.5, W - 2 * x).forEach(function (l) { p.text(x, y, l, 9.5); y += 12; });
    y += 6;
    p.text(x, y, 'Black only: this page has no colour.', 9.5);
    return build([p]);
  }

  // A packing slip: `doc.pages` is the dashboard's own paging of the order lines (headings + rows per page).
  function packingSlip(order, doc) {
    var pages = (doc && doc.pages && doc.pages.length ? doc.pages : [{ pageNo: 1, totalPages: 1, headings: ['SKU', 'Qty', 'Lot'], rows: [] }]);
    var num = String(order.number || '');
    var out = pages.map(function (pg) {
      var p = new Page(), m = 18, x = m, right = W - m, y = 26;
      p.textCentered(y, 'HEALTH ENDEAVORS', 11, true); y += 8;
      p.line(m, y, right, y, 1.5); y += 14;
      p.textCentered(y, 'PACKING SLIP', 8, true); y += 22;
      p.textCentered(y, 'Order ' + num, 19, true); y += 15;
      var who = [order.customer ? 'For: ' + order.customer : '', order.date ? 'ordered ' + order.date : ''].filter(Boolean).join(' · ');
      if (who) { wrap(who, 8, W - 2 * m).forEach(function (l) { p.textCentered(y, l, 8); y += 10; }); }
      p.textCentered(y, 'Page ' + pg.pageNo + ' of ' + pg.totalPages + ' · not an invoice, not a shipping label', 7.5); y += 14;
      var heads = pg.headings || ['SKU', 'Qty', 'Lot'];
      var qtyX = right - 74, lotX = right - 40;
      p.text(x, y, String(heads[0] || 'SKU').toUpperCase(), 6.5, true);
      p.text(qtyX, y, String(heads[1] || 'Qty').toUpperCase(), 6.5, true);
      p.text(lotX, y, String(heads[2] || 'Lot').toUpperCase(), 6.5, true); y += 4;
      p.line(m, y, right, y, 1); y += 4;
      (pg.rows || []).forEach(function (r) {
        var lines = [r.sku || '—'].concat(r.description ? wrap(r.description, 8, qtyX - x - 8) : []);
        var top = y + 9;
        p.text(x, top, lines[0], 9.5, true);
        for (var i = 1; i < lines.length; i++) p.text(x, top + i * 10, lines[i], 8);
        p.text(qtyX + 6, top + 3, String(r.quantity), 15, true);
        p.line(lotX, top + 2, right, top + 2, 0.75);
        y = top + Math.max(lines.length * 10, 14) + 4;
        p.line(m, y, right, y, 0.75); y += 3;
      });
      if (pg.pageNo === pg.totalPages) {
        y += 14;
        p.text(x, y, 'Packed by: ________   Checked: [   ]', 8); y += 24;
        p.textCentered(y, 'Thank you for choosing Health Endeavors.', 9.5);
      }
      return p;
    });
    return build(out);
  }

  var api = { W: W, H: H, testPage: testPage, packingSlip: packingSlip, toBytes: toBytes, enc: enc, wrap: wrap };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HEPdf = api;
})(typeof window !== 'undefined' ? window : this);
