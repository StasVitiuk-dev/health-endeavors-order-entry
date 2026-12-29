// OPS2 (Dec 29): the second safety wall. See tests/helpers/network-sink.js and the auto fixture "netGuard" in
// tests/helpers/dashboard.js. Nothing here leaves the machine: the "outside" address is a made-up name on a
// reserved test domain, and the only server that ever answers is the refusing one on 127.0.0.1.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('../helpers/dashboard');

test('a connection the page does not route through the mock is refused locally and named after this test', async ({ page, backend, netSink }, ti) => {
  await page.goto('/change-password.html');
  // take the mock away on purpose, so the next request is a real browser connection
  await page.context().unroute('**/*');
  await page.evaluate(() => { const i = new Image(); i.src = 'https://probe-host.example.test/pixel.png'; });
  await expect.poll(() => netSink.take(ti).length, { timeout: 8000 }).toBeGreaterThan(0)
    .catch(() => { throw new Error('the refusing server saw nothing: the second wall is not in place'); });
  // (take() also forgets what it returned, so the automatic guard after this test sees a clean list)
  expect(backend.blocked).toEqual([]);   // the mock never saw it: only the second wall did
});

test('the refusal message names the test and the host, and says what to do', async ({ netSink }, ti) => {
  const fake = { testId: ti.testId, titlePath: ti.titlePath, project: ti.project, title: ti.title };
  netSink.proxyFor(fake);
  expect(netSink.describe(fake)).toContain('the refusal message names the test and the host');
});

test('every browser window a spec opens by hand goes through the refusing server too', async () => {
  const dir = __dirname;
  const offenders = [];
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.spec.js'))) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    // a context/browser created by hand (the shared fixture's own context is already walled in)
    const re = /(browser\.newContext\(|chromium\.launch\(|browser\.newPage\()/g;
    let m;
    while ((m = re.exec(text))) {
      const line = text.slice(m.index, text.indexOf('\n', m.index));
      if (!/proxy/.test(line) && f !== 'network-guard-ops2.spec.js') offenders.push(f + ': ' + line.trim().slice(0, 110));
    }
  }
  expect(offenders, 'a spec opens its own browser window without proxy: netSink.proxyFor(testInfo); that window could open a real connection unseen').toEqual([]);
});
