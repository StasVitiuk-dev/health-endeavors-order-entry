// Second safety wall for the dashboard tests (OPS2, Dec 29).
//
// mock-supabase.js answers every request the PAGE makes, in the browser, before it can reach the network. This
// file covers what that cannot see: a connection the browser itself opens outside the page's request path.
// Every test's browser context is pointed at a tiny server on this machine (127.0.0.1, a free port) that
// REFUSES every connection and writes down the host and the name of the test that made it. Nothing is
// forwarded anywhere, so nothing can reach production, even on a machine with a real internet connection.
// After each test the shared fixture (dashboard.js) fails the test, by name, if the list is not empty.
//
// How the test name arrives: Playwright sends the context's proxy "user name" with every refused request
// (after a 407 challenge); the user name is the test's id, which this file maps back to the test's title.
// No secret is involved: the "password" is the word x and the server accepts nothing.

const net = require('net');

function startSink() {
  const hits = [];            // { tag, target } in arrival order
  const titles = new Map();   // tag -> readable test name
  const sockets = new Set();
  const server = net.createServer(socket => {
    sockets.add(socket); socket.on('close', () => sockets.delete(socket)); socket.on('error', () => {});
    let buf = '';
    socket.on('data', d => {
      buf += d.toString('latin1');
      const end = buf.indexOf('\r\n\r\n');
      if (end < 0) return;
      const head = buf.slice(0, end);
      const first = head.split('\r\n')[0];
      const auth = (head.match(/^Proxy-Authorization:\s*Basic\s+(\S+)/im) || [])[1];
      if (!auth) {
        // First contact carries no name yet: ask for one (this is not a refusal of the test, only the handshake).
        return socket.end('HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="he-test-sink"\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
      }
      let tag = '';
      try { tag = decodeURIComponent(Buffer.from(auth, 'base64').toString().split(':')[0]); } catch (e) { tag = '?'; }
      hits.push({ tag, target: first.replace(/ HTTP\/\d\.\d$/, '') });
      socket.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
    });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => {
    const port = server.address().port;
    resolve({
      port,
      // The proxy setting for one test's browser context.
      proxyFor(testInfo) {
        const tag = testInfo.testId;
        titles.set(tag, testInfo.titlePath.slice(1).join(' › ') + ' [' + testInfo.project.name + ']');
        return { server: 'http://127.0.0.1:' + port, username: encodeURIComponent(tag), password: 'x' };
      },
      // The refused connections of one test (and forget them).
      take(testInfo) {
        const mine = []; for (let i = hits.length - 1; i >= 0; i--) if (hits[i].tag === testInfo.testId) mine.unshift(hits.splice(i, 1)[0].target);
        return mine;
      },
      // The same list without forgetting it (for a test that is checking the wall itself).
      peek(testInfo) { return hits.filter(h => h.tag === testInfo.testId).map(h => h.target); },
      describe(testInfo) { return titles.get(testInfo.testId) || testInfo.title; },
      // What arrived and was never claimed by a test's own check: a connection that came in AFTER its test finished
      // (for example a request still in flight when the browser window closed). Named by test title.
      leftovers() { return hits.map(h => (titles.get(h.tag) || h.tag) + ' -> ' + h.target); },
      close() { for (const s of sockets) s.destroy(); return new Promise(r => server.close(() => r())); },
    });
  }));
}

module.exports = { startSink };
