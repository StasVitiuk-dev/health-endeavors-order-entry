// Page weight (what a visitor downloads on first load), computed from the files on disk.
// Shared by tests/tools/measure-load.js (the lab measurement) and tests/specs/perf-budget.spec.js (the size budget).
// gzip level 6 stands in for what GitHub Pages serves. No network, no browser.
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..');

// Everything the page asks for on first load: local scripts and stylesheets named in the HTML (the Supabase library
// comes from a pinned CDN address and is served from the mock in tests, so it is counted separately and not here).
function assetList(htmlFile) {
  const html = fs.readFileSync(path.join(ROOT, htmlFile), 'utf8');
  const files = [];
  for (const m of html.matchAll(/<script[^>]+src="([^"?#]+)[^"]*"/g)) if (!/^https?:/.test(m[1])) files.push(m[1]);
  for (const m of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"?#]+)[^"]*"/g)) if (!/^https?:/.test(m[1])) files.push(m[1]);
  return { files, scripts: [...html.matchAll(/<script\b/g)].length };
}

function transfer(htmlFile) {
  const { files, scripts } = assetList(htmlFile);
  let raw = 0, gz = 0, missing = 0;
  for (const f of files) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) { missing++; continue; }
    const b = fs.readFileSync(p); raw += b.length; gz += zlib.gzipSync(b, { level: 6 }).length;
  }
  const html = fs.readFileSync(path.join(ROOT, htmlFile)); const htmlGz = zlib.gzipSync(html).length;
  const total = gz + htmlGz;
  return { files: files.length, scriptTags: scripts, rawBytes: raw + html.length, gzipBytes: total, missing,
    slowLinkSeconds: Math.round((total * 8) / 1.6e6 * 10) / 10 };
}

module.exports = { assetList, transfer, ROOT };
