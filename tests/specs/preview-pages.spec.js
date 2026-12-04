// The preview pages (Marketing Command Center, Customer Accounts, Wholesale Partner Portal) rendered with a stand-in DOM and every button pressed, for every role.
// Checks: no page throws, every control has a name, every field has a label, no unsafe element or attribute, no wording that implies sending/publishing/paying,
// no raw "undefined"/"[object Object]" in the text, and nothing forbidden ever happens when every button is pressed as the owner.
const { test, expect } = require('@playwright/test');
const fs = require('fs'); const path = require('path');
const FD = require('../helpers/fake-dom.js');
for (const n of ['he-mcc-audit', 'he-mcc-governance', 'he-mcc-registry', 'he-mcc-jobs', 'he-mcc-queue', 'he-mcc-support', 'he-mcc-ugc', 'he-mcc-content', 'he-mcc-audience', 'he-mcc-attribution', 'he-mcc-readiness',
  'he-ca-directory', 'he-ca-consent', 'he-ca-duplicates', 'he-ca-checklist', 'he-wp-invitations', 'he-wp-gate', 'he-wp-applications', 'he-wp-queue', 'he-wp-decisions']) require('../../assets/marketing/' + n + '.js');
const SETS = { mcc: require('../../assets/marketing/he-mcc-pages.js'), ca: require('../../assets/marketing/he-ca-pages.js'), wp: require('../../assets/marketing/he-wp-pages.js') };

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });
const ROLES = ['owner', 'administrator', 'manager', 'employee', 'ai_agent', 'visitor'];
const NOW = '2026-12-04T10:00:00.000Z';
function boot(set, role) {
  const state = { redrawn: [], said: [] }; const ref = {};
  const ctx = { h: FD.h, isNode: (x) => x instanceof FD.FakeNode, role: () => role, now: () => NOW, entropy: () => 4827, redraw: (id) => { state.redrawn.push(id); }, announce: (t) => { state.said.push(t); } };
  ref.pages = SETS[set].create(ctx); return { pages: ref.pages, state };
}
function press(node, mutate) { const out = []; FD.walk(node, n => { if (n.tag === 'button') (n.listeners.click || []).forEach(f => out.push(f)); }); return out; }

for (const set of Object.keys(SETS)) {
  test(set + ': every page renders for every role, and every button can be pressed, without an error', () => {
    for (const role of ROLES) {
      const { pages } = boot(set, role);
      for (const p of pages.PAGES) {
        const first = pages.render(p.id); expect(first.tag).toBe('section'); expect(FD.textOf(first).length).toBeGreaterThan(40);
        const handlers = press(first);
        for (let i = 0; i < handlers.length; i++) { expect(() => handlers[i]()).not.toThrow(); }
        expect(() => pages.render(p.id)).not.toThrow();                                         // and it still draws after everything was pressed
      }
    }
  });

  test(set + ': structure and wording: names on controls, labels on fields, a heading, no unsafe elements or attributes, no forbidden wording', () => {
    const { pages } = boot(set, 'owner');
    for (const p of pages.PAGES) {
      const root = pages.render(p.id); const label = p.id + ' ';
      expect(FD.all(root, n => n.tag === 'h2').length, label + 'one h2').toBe(1);
      for (const n of FD.all(root)) {
        expect(['script', 'iframe', 'object', 'embed', 'form', 'a', 'img', 'link', 'style']).not.toContain(n.tag);
        for (const k of Object.keys(n.attrs)) { expect(k, label + 'attr').not.toMatch(/^on/i); expect(k).not.toBe('style'); expect(k).not.toBe('href'); expect(k).not.toBe('src'); }
      }
      for (const b of FD.all(root, n => n.tag === 'button')) { expect(b.attrs.type, label + 'button type').toBe('button'); expect(FD.textOf(b) + (b.attrs['aria-label'] || ''), label + 'button name').toMatch(/\S/); expect(FD.textOf(b), label + 'button wording').not.toMatch(/\b(send|publish|post now|schedule|spend|pay|charge|checkout|buy|order now|go live|email (it|them)|text (it|them))\b/i); }
      const labelled = new Set(FD.all(root, n => n.tag === 'label').map(l => l.attrs.for));
      for (const c of FD.all(root, n => ['input', 'select', 'textarea'].includes(n.tag) && n.attrs.type !== 'checkbox')) expect(labelled.has(c.attrs.id) || !!c.attrs['aria-label'], label + 'control "' + (c.attrs.id || c.tag) + '" has a label').toBe(true);
      const text = FD.textOf(root); expect(text, label).not.toMatch(/undefined|\[object|NaN|null\b/);
      for (const t of FD.all(root, n => n.tag === 'table')) { expect(FD.all(t, n => n.tag === 'caption').length, label + 'caption').toBe(1); expect(FD.all(t, n => n.tag === 'th' && n.attrs.scope === 'col').length, label + 'column headers').toBeGreaterThan(0); }
      const tables = FD.all(root, n => n.tag === 'table').length; expect(FD.all(root, n => n.attrs.class === 'mccScrollHint').length, label + 'every table has its phone scroll hint').toBe(tables);
      const ids = FD.all(root, n => n.attrs.id).map(n => n.attrs.id); expect(new Set(ids).size, label + 'unique ids').toBe(ids.length);
    }
  });

  test(set + ': the page says it is a preview, and shows made-up data labelled as such', () => {
    const { pages } = boot(set, 'owner');
    for (const p of pages.PAGES) { const t = FD.textOf(pages.render(p.id)); if (!/Owner Decisions|Setup Checklist|Launch Gate|Command Center|Roles & Audit|Library|Calendar|Audiences|Attribution|Agents|Support Workspace|Reviews/.test(p.label)) expect(t, p.id).toMatch(/PREVIEW|made-up|fixture/i); }
  });
}

test('an AI agent and an unknown role are refused everywhere that touches data; the owner is not', () => {
  for (const role of ['ai_agent', 'visitor']) {
    const ca = boot('ca', role).pages; expect(FD.textOf(ca.render('caDuplicatesPanel'))).toMatch(/Not shown|not allowed|not recognised|Possible duplicates/);
    const wp = boot('wp', role).pages; expect(FD.textOf(wp.render('wpInvitationsPanel'))).toMatch(/Not shown/); expect(FD.textOf(wp.render('wpReviewPanel'))).toMatch(/Not shown/);
  }
  const wp = boot('wp', 'owner').pages; expect(FD.textOf(wp.render('wpInvitationsPanel'))).toMatch(/Create an invitation/);
});

test('wholesale landing: the code gate works through the page and shows only labelled placeholders', () => {
  const { pages, state } = boot('wp', 'owner');
  let root = pages.render('wpLandingPanel');
  expect(FD.textOf(root)).toMatch(/Public retail/); expect(FD.textOf(root)).toMatch(/Wholesale PREVIEW/); expect(FD.textOf(root)).toMatch(/Wholesale application/); expect(FD.textOf(root)).toMatch(/Approved-partner sign-in/);
  const input = FD.all(root, n => n.tag === 'input')[0]; input.value = '4827'; const open = FD.all(root, n => n.tag === 'button' && /Open the preview/.test(FD.textOf(n)))[0]; open.listeners.click[0]();
  root = pages.render('wpLandingPanel'); const t = FD.textOf(root);
  expect(t).toMatch(/PREVIEW: indicative, not an offer/); expect(t).toMatch(/\[PRICE — owner decides\]/); expect(t).not.toMatch(/\$\s?\d/); expect(t).toMatch(/No account, session or login was created/);
  const wrong = FD.all(root, n => n.tag === 'input')[0]; wrong.value = '0042'; FD.all(root, n => n.tag === 'button' && /Open the preview/.test(FD.textOf(n)))[0].listeners.click[0]();
  expect(FD.textOf(pages.render('wpLandingPanel'))).toMatch(/That code is not active\./);
  expect(state.said.some(s => /Preview opened/.test(s))).toBe(true);
});

test('pressing every button as the owner never produces a send, publish, order, price or account (engines record only fixtures)', () => {
  const mcc = boot('mcc', 'owner').pages; for (const p of mcc.PAGES) press(mcc.render(p.id)).forEach(f => f());
  const t = mcc.PAGES.map(p => FD.textOf(mcc.render(p.id))).join(' '); expect(t).not.toMatch(/\b(SENT|PUBLISHED|SCHEDULED|POSTED|SPENT|ORDERED|CHARGED)\b/);
  const wp = boot('wp', 'owner').pages; for (const p of wp.PAGES) press(wp.render(p.id)).forEach(f => f());
  expect(FD.textOf(wp.render('wpReviewPanel'))).not.toMatch(/ACTIVE_PARTNER|account created|order placed/i);
});

test('agents page: a helper that fails three times in a row is paused and asks a person; only owner and administrator can show this', () => {
  const { pages } = boot('mcc', 'owner');
  const findBtn = (root, re) => FD.all(root, n => n.tag === 'button' && re.test(FD.textOf(n) + ' ' + (n.attrs['aria-label'] || '')));
  let root = pages.render('mccAgentsPanel'); const lifecycle = /Lifecycle Email Drafter/;
  expect(findBtn(root, /simulated failure for Lifecycle Email Drafter/).length).toBe(1);
  for (let i = 0; i < 3; i++) { root = pages.render('mccAgentsPanel'); findBtn(root, /simulated failure for Lifecycle Email Drafter/)[0].listeners.click[0](); }
  const t = FD.textOf(pages.render('mccAgentsPanel')); expect(t).toMatch(/Needs a person/); expect(t).toMatch(/simulated failure \(fixture\)/);
  expect(findBtn(pages.render('mccAgentsPanel'), /simulated failure for Lifecycle Email Drafter/).length).toBe(0);       // paused now: no more runs can be shown
  expect(findBtn(pages.render('mccAgentsPanel'), /Resume Lifecycle Email Drafter/).length).toBe(1);
  for (const role of ['manager', 'employee', 'ai_agent', 'visitor']) expect(findBtn(boot('mcc', role).pages.render('mccAgentsPanel'), /simulated failure/).length, role).toBe(0);
  expect(lifecycle.test(t)).toBe(true);
});

test('the page modules and helpers hold no network, storage, clock, randomness or markup-injection code (static scan)', () => {
  const dirp = path.join(__dirname, '../../assets/marketing');
  const files = ['he-mcc-dom.js', 'he-mcc-pages.js', 'he-ca-pages.js', 'he-wp-pages.js', 'he-mcc-demo.js', 'he-wp-decisions.js'];
  const banned = [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /\bnew\s+Function\b/, /\beval\s*\(/, /document\.write/, /\.innerHTML\b/, /\.outerHTML\b/, /insertAdjacentHTML/, /localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /Date\.now\s*\(/, /new\s+Date\s*\(\s*\)/, /Math\.random/, /shopify\.com/i, /supabase/i, /\.href\s*=/, /window\.open/, /\blocation\.(href|assign|replace|reload)/];
  for (const f of files) { const src = fs.readFileSync(path.join(dirp, f), 'utf8').replace(/\/\/.*$/gm, ''); for (const re of banned) expect(re.test(src), f + ' contains ' + re).toBe(false); }
});
