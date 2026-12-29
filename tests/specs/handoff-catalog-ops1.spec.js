// Ops batch 1 (Dec 29): the function catalog (docs/handoff/function_matrix.json) must not drift from the code.
// Every JavaScript file under assets/, every page section in owner-login.html, every database file in the SQL
// manifest and every operational agent must have a row; every row must carry the separate state columns; no row
// may hold anything that looks like a secret, an email address or a price. If this fails after you add a file,
// regenerate: python3 docs/handoff/build_catalog.py --main-repo <checkout holding the other local branches>
// Node only (no browser, no network). Synthetic: reads files in this repository.

const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'file checks; run once'); });

const matrix = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/handoff/function_matrix.json'), 'utf8'));
const rows = matrix.rows;
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);

test('every JavaScript file under assets/ has a catalog row', () => {
  const have = new Set(rows.filter(r => r.tier === 'module').map(r => r.name));
  const files = walk(path.join(ROOT, 'assets')).filter(f => f.endsWith('.js')).map(f => path.relative(ROOT, f).split(path.sep).join('/'));
  expect(files.length).toBeGreaterThan(100);
  expect(files.filter(f => !have.has(f)), 'files missing from docs/handoff/function_matrix.json (regenerate the catalog)').toEqual([]);
});

test('every page section in owner-login.html has a catalog row', () => {
  const html = fs.readFileSync(path.join(ROOT, 'owner-login.html'), 'utf8');
  const ids = [...html.matchAll(/<section class="panel[^"]*" id="(\w+)"/g)].map(m => m[1]);
  const have = rows.filter(r => r.tier === 'page').map(r => r.name);
  expect(ids.length).toBeGreaterThan(30);
  expect(ids.filter(id => !have.some(n => n.endsWith('(' + id + ')'))), 'sections missing from the catalog').toEqual([]);
});

test('every database file in the manifest and every operational agent has a row', () => {
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/ops/sql/MANIFEST.json'), 'utf8'));
  const sql = new Set(rows.filter(r => r.tier === 'sql').map(r => r.name));
  expect(man.changes.map(c => c.file).filter(f => !sql.has(f))).toEqual([]);
  expect(man.readonly.map(c => c.file).filter(f => !sql.has(f))).toEqual([]);
  const agents = rows.filter(r => r.tier === 'agent');
  expect(agents.map(r => r.id).sort()).toEqual(['G-01', 'G-02', 'G-03', 'G-04', 'G-05', 'G-06', 'G-07', 'G-08', 'G-09', 'G-10']);
});

test('every row says implementation, installed, enabled, tested and used separately, with a class letter', () => {
  const bad = rows.filter(r => !r.id || !r.name || !r.cls || !('installed_state' in r) || !('enabled_state' in r) || !('tested_state' in r) || !('used_state' in r) || !r.impl_state);
  expect(bad.map(r => r.id)).toEqual([]);
  expect(new Set(rows.map(r => r.id)).size, 'duplicate row ids').toBe(rows.length);
  const letters = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'none']);
  expect(rows.filter(r => !letters.has(r.cls)).map(r => r.id + ':' + r.cls)).toEqual([]);
});

test('the catalog and handoff files hold no secrets, email addresses or price figures', () => {
  const files = ['function_matrix.json', 'function_matrix.csv', 'FUNCTION_CATALOG.md', 'START_HERE.md', 'TRANSFER_MAP.md', 'BRANCH_MAP.md', 'TEST_STATUS.md', 'curated.py'];
  for (const f of files) {
    const t = fs.readFileSync(path.join(ROOT, 'docs/handoff', f), 'utf8');
    expect(/\beyJ[A-Za-z0-9_-]{20,}|\bsk_(live|test)_|service_role_key|-----BEGIN/.test(t), f + ' looks like it holds a key').toBe(false);
    const emails = (t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/g) || []).filter(e => !/example\.test$|@@$/.test(e));
    expect(emails, f + ' holds an email address').toEqual([]);
    expect(/\$\d{2,}\.\d{2}\b/.test(t), f + ' holds a price figure').toBe(false);
  }
});

test('the two things that are easy to misstate stay stated correctly', () => {
  const byId = Object.fromEntries(rows.map(r => [r.id, r]));
  expect(byId['H-070'].installed_state).toMatch(/NOT INSTALLED/);          // the People page exists but nothing is installed
  expect(byId['H-020'].roles_enforcement).toMatch(/REPORTS that in production it already leaves out/);   // the history rule: reported in place (Nov 25 record) ...
  expect(byId['H-020'].roles_enforcement).toMatch(/NOT re-verified/);                                    // ... and never presented as verified today
  expect(rows.filter(r => r.tier === 'switch').every(r => /OFF|ON in the owner view|default/i.test(r.enabled_state))).toBe(true);
});
