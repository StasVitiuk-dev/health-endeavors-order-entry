#!/usr/bin/env node
// Local load-time measurement for the owner dashboard (LAB numbers, not a real phone).
//
//   node tests/tools/measure-load.js [runs]          (default 5 runs per setting; prints a table and a JSON line)
//   HE_CHROMIUM=/path/to/chromium node tests/tools/measure-load.js     (use a specific browser binary)
//
// What it does: opens /owner-login.html in Chromium with the iPhone 13 profile and the same offline mock the tests use
// (tests/helpers/mock-supabase.js, synthetic data, nothing reaches the network), once with the processor at full speed
// and once slowed 4x (the usual stand-in for a mid-range phone). It reports, per setting, the median of:
//   first paint, first contentful paint, DOMContentLoaded, load event, script time (CDP), and the sign-in form visible.
// It also adds up what a visitor would DOWNLOAD (gzip, as GitHub Pages serves) for every script and stylesheet the page
// names, and what that costs on a slow mobile link (1.6 Mbit/s, the common "slow 4G" figure) as an estimate.
//
// Honest limits: the mock serves files from disk instantly, so network time is ESTIMATED, not measured; the CPU
// slowdown is an approximation; one machine, no real device. Use it to compare before/after and to watch a budget,
// not as a promise about any phone. Never connects to Supabase, Shopify or the live site.
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('@playwright/test');
const { installMocks } = require('../helpers/mock-supabase');
const { transfer } = require('../helpers/page-weight');

const ROOT = path.resolve(__dirname, '..', '..');
const RUNS = Math.max(1, parseInt(process.argv[2] || '5', 10));
const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const ms = (n) => (n == null ? '-' : Math.round(n) + ' ms');

async function once(browser, cpuRate) {
  const context = await browser.newContext({ ...devices['iPhone 13'], baseURL: 'http://dashboard.test', serviceWorkers: 'block', timezoneId: 'America/Chicago', locale: 'en-US' });
  const page = await context.newPage();
  await installMocks(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  if (cpuRate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuRate });
  await page.goto('/owner-login.html', { waitUntil: 'load' });
  const sign = await page.waitForSelector('input[type="password"]', { state: 'visible', timeout: 60000 }).then(() => page.evaluate(() => Math.round(performance.now()))).catch(() => null);
  const t = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] || {};
    const paint = Object.fromEntries(performance.getEntriesByType('paint').map(p => [p.name, p.startTime]));
    return { dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd, fp: paint['first-paint'], fcp: paint['first-contentful-paint'], requests: performance.getEntriesByType('resource').length };
  });
  const metrics = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  await context.close();
  return { ...t, signInVisible: sign, scriptMs: (metrics.ScriptDuration || 0) * 1000, taskMs: (metrics.TaskDuration || 0) * 1000 };
}

(async () => {
  const exe = process.env.HE_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
  const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
  const out = { when: new Date().toISOString().slice(0, 10), page: 'owner-login.html', transfer: transfer('owner-login.html'), runs: RUNS, settings: {} };
  for (const [name, rate] of [['processor full speed', 1], ['processor 4x slower (phone-like)', 4]]) {
    const rows = []; await once(browser, rate);            // one warm-up run, discarded
    for (let i = 0; i < RUNS; i++) rows.push(await once(browser, rate));
    const pick = (k) => median(rows.map(r => r[k]).filter(v => v != null));
    out.settings[name] = { firstPaint: pick('fp'), firstContentfulPaint: pick('fcp'), domContentLoaded: pick('dcl'), load: pick('load'), signInVisible: pick('signInVisible'), scriptTime: pick('scriptMs'), requests: pick('requests') };
  }
  await browser.close();
  const tr = out.transfer;
  console.log(`Page: ${out.page}   runs per setting: ${RUNS} (median)   date: ${out.when}`);
  console.log(`Download: ${tr.files} files, ${tr.scriptTags} script tags, ${(tr.rawBytes / 1024).toFixed(0)} KB raw, ${(tr.gzipBytes / 1024).toFixed(0)} KB gzip; estimated ${tr.slowLinkSeconds} s of transfer on a 1.6 Mbit/s link (before any script runs)`);
  for (const [name, s] of Object.entries(out.settings)) {
    console.log(`\n${name}`);
    console.log(`  first paint ${ms(s.firstPaint)} · first content ${ms(s.firstContentfulPaint)} · DOM ready ${ms(s.domContentLoaded)} · load ${ms(s.load)} · sign-in form visible ${ms(s.signInVisible)} · script time ${ms(s.scriptTime)} · ${s.requests} requests`);
  }
  console.log('\nJSON ' + JSON.stringify(out));
})().catch(e => { console.error('measure-load failed:', e.message); process.exit(1); });
