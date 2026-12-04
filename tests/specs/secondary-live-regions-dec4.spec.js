// Dec 4: the message boxes on the secondary pages are announced by screen readers
// (errors as alerts, "Saved" and password results as polite status). Before, a person using a
// screen reader got no sound when a sign-in failed or an order was saved. Static check of the page files.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const read = f => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');
const tag = (html, id) => (html.match(new RegExp('<div id="' + id + '"[^>]*>')) || [''])[0];

for (const f of ['manual-order-entry.html', 'index.html']) {
  test(`${f}: error boxes are alerts and the saved box is a status`, () => {
    const html = read(f);
    expect(tag(html, 'loginError')).toContain('role="alert"');
    expect(tag(html, 'formMsg')).toContain('role="alert"');
    expect(tag(html, 'successMsg')).toContain('role="status"');
  });
}
test('change-password.html: the result message is a status', () => {
  expect(tag(read('change-password.html'), 'loginMsg')).toContain('role="status"');
});
