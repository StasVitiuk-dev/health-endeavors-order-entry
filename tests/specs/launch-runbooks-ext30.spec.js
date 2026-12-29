// Dec 1, 2026: the launch-critical checklist and its runbooks (LAUNCH_CRITICAL_CHECKLIST.md). Guards what the owner
// relies on at a sitting, without a database: the feature_flags look printed in the Query C sitting card is the same
// query the launch plan (and owner_readonly_checks_test.sh) checks; every file the checklist and the new runbooks
// name exists; the Rollo runbook's expected pictures exist and are 4 x 6 (2:3); Query E's first and last lines are the
// ones the Dec 2 card names; the test order's evidence queries are single, read-only statements and keep no customer
// detail; PR #180 stays out of the launch-critical lines.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..', '..');
const OPS = path.join(ROOT, 'docs', 'ops');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const sqlBlocks = (text) => [...text.matchAll(/^```sql\n([\s\S]*?)^```/gm)].map(m => m[1]);

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });

test('the feature_flags look in the Query C sitting card is the launch plan\'s, word for word', () => {
  const pick = (t) => sqlBlocks(t).find(b => b.includes('as order_sync_switch'));
  const card = pick(read('docs/ops/QUERY_C_OWNER_RUN_GUIDE.md'));
  const plan = pick(read('docs/ops/LAUNCH_PLAN_2_WEEKS.md'));
  expect(card).toBeTruthy();
  expect(card).toBe(plan);
});

test('every file the checklist and the new runbooks name exists', () => {
  const docs = ['docs/ops/LAUNCH_CRITICAL_CHECKLIST.md', 'docs/ops/PRINTING_GUIDE.md', 'docs/ops/TEST_ORDER_CHECKLIST.md', 'docs/ops/QUERY_C_OWNER_RUN_GUIDE.md'];
  const missing = [];
  let named = 0;
  for (const d of docs) {
    for (const m of read(d).matchAll(/`([A-Za-z0-9_./-]+\.(?:md|sql|mjs|js|sh|png))`/g)) {
      const name = m[1];
      const candidates = [path.join(ROOT, name), path.join(OPS, name), path.join(OPS, 'sql-review', name), path.join(OPS, 'sql', name),
        path.join(OPS, 'sql', 'local-test', name), path.join(OPS, 'sql', 'drafts', name), path.join(ROOT, 'tests', 'tools', name), path.join(ROOT, 'tests', 'specs', name)];
      named++;
      if (!candidates.some(c => fs.existsSync(c))) missing.push(d + ': ' + name);
    }
  }
  expect(missing).toEqual([]);
  expect(named).toBeGreaterThan(20);
});

test('the Rollo runbook\'s expected pictures exist and have the 4 x 6 shape', () => {
  for (const f of ['rollo-4x6-test-page.png', 'rollo-4x6-synthetic-slip.png']) {
    const b = fs.readFileSync(path.join(OPS, 'print-expected', f));
    expect(b.slice(1, 4).toString()).toBe('PNG');
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
    expect(Math.abs(w / h - 4 / 6)).toBeLessThan(0.01);
  }
  const guide = read('docs/ops/PRINTING_GUIDE.md');
  expect(guide).toMatch(/Never buy a label for this test/);
  expect(guide).toMatch(/SYN-preview/);
});

test('Query E\'s first and last lines are the ones the Dec 2 sitting card names', () => {
  const lines = read('docs/ops/sql/04_READONLY_E_stock_reconciliation.sql').trimEnd().split('\n');
  expect(lines[0].startsWith('-- ===')).toBe(true);
  expect(lines[lines.length - 1].trim().endsWith("'none');")).toBe(true);
  expect(read('docs/ops/sql-review/ITEM_20_STOCK_STEPS_R1_R5.md')).toMatch(/the last ends with `'none'\);`/);
});

test('the test order evidence queries are single read-only statements and select no customer detail', () => {
  const blocks = sqlBlocks(read('docs/ops/TEST_ORDER_CHECKLIST.md'));
  expect(blocks.length).toBeGreaterThanOrEqual(3);
  for (const b of blocks) {
    const body = b.split('\n').filter(l => !/^\s*--/.test(l)).join('\n').replace(/'[^']*'/g, "''");
    expect(body.split(';').filter(x => x.trim()).length).toBe(1);
    expect(body).not.toMatch(/\b(insert|update|delete|create|alter|drop|grant|revoke|truncate)\b/i);
    expect(body).not.toMatch(/customer_(name|email)|raw_data|address/i);
  }
});

test('PR #180 (records) stays out of the launch-critical lines', () => {
  const t = read('docs/ops/LAUNCH_CRITICAL_CHECKLIST.md');
  const rows = t.split('\n').filter(l => /^\| \*\*L\d+\*\*/.test(l));
  expect(rows.length).toBe(15);
  expect(rows.some(r => r.includes('#180'))).toBe(false);
  expect(t).toMatch(/\*\*#180 (is|was) record-only,\s+not launch-critical\*\*/);
  // every line has a state
  // Dec 29: "MOSTLY DONE (date)" is an allowed state too (L9 says it since the Dec 6 records PR; that PR was docs-only, so this test
  // did not run and the failure sat unnoticed on main until the first push of the Dec 29 branch to GitHub).
  expect(rows.every(r => /\*\*(READY|BLOCKED|DONE|MOSTLY DONE)\b/.test(r) || /NOT LAUNCH-CRITICAL/.test(r))).toBe(true);
});

// Dec 1 (evening): Emergency without the system_mode table. Every launch runbook that tells the owner to use Emergency
// also says what happens when that table is missing (Query C prints "table not found" for it), and the page and
// program messages they quote are the code's own words (proven on the page by emergency-no-mode-table-ext30.spec.js).
test('runbooks that send the owner to Emergency say what happens without system_mode, quoting the code\'s own words', () => {
  const runbooks = ['docs/ops/TEST_ORDER_CHECKLIST.md', 'docs/ops/LAUNCH_DAY_CHECKLIST.md', 'docs/ops/LAUNCH_DAY_ROLLBACK_PRACTICE.md',
    'docs/ops/sql-review/ITEM_24_SHOPIFY_ORDERS_PATH_B.md', 'docs/ops/QUERY_C_OWNER_RUN_GUIDE.md', 'docs/ops/LAUNCH_PLAN_DEC13.md'];
  const silent = runbooks.filter(f => /\*\*Emergency\*\*/.test(read(f)) && !/system_mode/.test(read(f)));
  expect(silent).toEqual([]);
  const app = read('assets/owner-login-app.js');
  const core = read('docs/ops/edge-drafts/shopify-orders-sync/sync-core.mjs');
  // the words the runbooks quote, and where the code says them
  expect(app).toContain("' mode was NOT confirmed: '");   // shown as "Emergency mode was NOT confirmed: …"
  expect(app).toContain("'The mode could not be recorded ('");
  expect(app).toContain("'Agent #7 (Customer Service) could NOT be paused'");
  expect(app).toContain("'Could not load system mode: '");
  expect(app).toContain("'Could not change system mode: '");
  expect(core).toContain("The Shopify Order Sync switch is off (or could not be read): nothing was asked or written.");
  for (const f of ['docs/ops/TEST_ORDER_CHECKLIST.md', 'docs/ops/QUERY_C_OWNER_RUN_GUIDE.md']) {
    const t = read(f).replace(/\s+/g, ' ');   // the guides wrap long lines
    expect(t).toContain('Emergency mode was NOT confirmed');
    expect(t).toContain('Could not load system mode');
  }
  expect(read('docs/ops/TEST_ORDER_CHECKLIST.md').replace(/\s+/g, ' ')).toContain('The Shopify Order Sync switch is off (or could not be read): nothing was asked or written.');
});

// Dec 1: the one-page owner preflight packet for L1 (Query C + the feature_flags look). It must carry the same query as
// the launch plan, the same stop rules as the reader, and name the file by its real first/last lines and size.
test('the L1 preflight packet matches the plan\'s query, the reader\'s stop rule and Query C\'s own first and last lines', () => {
  const packet = read('docs/ops/OWNER_PREFLIGHT_L1_QUERY_C.md');
  const pick = (t) => sqlBlocks(t).find(b => b.includes('as order_sync_switch'));
  expect(pick(packet)).toBe(pick(read('docs/ops/LAUNCH_PLAN_2_WEEKS.md')));
  const q = read('docs/ops/sql/02_READONLY_C_agents.sql').trimEnd().split('\n');
  expect(packet).toContain('`order by 1, 2;`');
  expect(q[q.length - 1].trim()).toBe('order by 1, 2;');
  expect(packet).toContain('**' + q.length + ' lines**');
  // the reader stops only for these; anon rights with row rules on are REVIEW (query-c-reader.js)
  const reader = read('tests/tools/query-c-reader.js');
  expect(reader).toMatch(/writes\.length && \/\^OFF\/\.test\(f\.row_security\)\) add\('STOP'/);
  expect(reader).toMatch(/writes\.length && anon\) add\('REVIEW'/);
  expect(packet).toMatch(/\*\*any\*\* write `true` with `row_security=off`/);
  expect(packet).toMatch(/`anon` with any write `true` while `row_security=on`/);
  const guide = read('docs/ops/QUERY_C_OWNER_RUN_GUIDE.md');
  expect(guide).toMatch(/\*\*any\*\* write `true` with `row_security=off`/);
  expect(guide).not.toMatch(/`anon` with any `true`, or any stock table/);
});

// Dec 1 (night): the owner preflight packets for the database sittings (L2, L4, L5). Every file named in them has the
// line count and fingerprint the file really has, every undo file named exists, and every SQL check printed in them is
// one statement taken word for word from the reviewed item it summarizes (so a packet can never print an untested check).
const crypto = require('crypto');
const DRAFTS = path.join(ROOT, 'docs', 'ops', 'sql', 'drafts');
const draftInfo = (f) => { const b = fs.readFileSync(path.join(DRAFTS, f)); return { lines: b.toString('utf8').split('\n').length - 1, sha: crypto.createHash('sha256').update(b).digest('hex').slice(0, 16) }; };

for (const [packet, items] of [
  ['docs/ops/OWNER_PREFLIGHT_L2_STOCK_SESSION.md', ['docs/ops/sql-review/ITEM_20_STOCK_STEPS_R1_R5.md']],
  ['docs/ops/OWNER_PREFLIGHT_L4_L5_DATABASE_SITTINGS.md', ['docs/ops/sql-review/ITEM_21_REQUEST_KEYS.md', 'docs/ops/sql-review/ITEM_23_STOCK_PER_ORDER.md', 'docs/ops/sql-review/ITEM_24_SHOPIFY_ORDERS_PATH_B.md']],
]) {
  test(`${path.basename(packet)}: files, line counts and fingerprints are the real ones; checks are the reviewed items' own`, () => {
    const text = read(packet);
    const wrong = [];
    let rows = 0;
    for (const line of text.split('\n')) {
      // a file with its own line count and fingerprint: `NN_DRAFT_….sql` … | 618 | `7fd83dde8009f018` |, or an undo "(51 lines, `f72332a5dd33f643`)"
      const m = line.match(/`(\d{2}_DRAFT_[A-Za-z0-9_]+\.sql)`/);
      if (!m) continue;
      const file = m[1];
      expect(fs.existsSync(path.join(DRAFTS, file))).toBe(true);
      const info = draftInfo(file);
      const own = line.match(new RegExp('`' + file + '`[^|]*\\|\\s*(\\d+)\\s*\\|\\s*`([0-9a-f]{16})`'));
      if (own) { rows++; if (Number(own[1]) !== info.lines || own[2] !== info.sha) wrong.push(file + ' says ' + own[1] + '/' + own[2] + ', is ' + info.lines + '/' + info.sha); }
      for (const u of line.matchAll(/`(\d{2}_DRAFT_[A-Za-z0-9_]+\.sql)`\s*\((\d+) lines, `([0-9a-f]{16})`\)/g)) {
        rows++;
        const ui = draftInfo(u[1]);
        if (Number(u[2]) !== ui.lines || u[3] !== ui.sha) wrong.push(u[1] + ' says ' + u[2] + '/' + u[3] + ', is ' + ui.lines + '/' + ui.sha);
      }
    }
    expect(wrong).toEqual([]);
    expect(rows).toBeGreaterThanOrEqual(3);
    // every printed SQL check is one statement and appears word for word in a reviewed item
    const source = items.map(read).join('\n');
    const blocks = sqlBlocks(text);
    expect(blocks.length).toBeGreaterThanOrEqual(3);
    for (const b of blocks) {
      expect(source).toContain(b.trimEnd());
      const body = b.split('\n').filter(l => !/^\s*--/.test(l)).join('\n').replace(/'[^']*'/g, "''");
      expect(body.split(';').filter(x => x.trim()).length).toBe(1);
      expect(body).not.toMatch(/\b(insert|update|delete|create|alter|drop|grant|revoke|truncate)\b/i);
    }
  });
}

test('the L2 packet names Query E by its real size and the three files\' real last SQL line', () => {
  const t = read('docs/ops/OWNER_PREFLIGHT_L2_STOCK_SESSION.md');
  const e = read('docs/ops/sql/04_READONLY_E_stock_reconciliation.sql').trimEnd().split('\n');
  expect(t).toContain(e.length + ' lines');
  expect(e[e.length - 1].trim().endsWith("'none');")).toBe(true);
  for (const f of ['10_DRAFT_stock_functions.sql', '17_DRAFT_po_line_delete_guard.sql', '21_DRAFT_stock_function_switches.sql']) {
    const code = fs.readFileSync(path.join(DRAFTS, f), 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('--'));
    expect(code[code.length - 1]).toBe('commit;');
  }
  // the order of installing and of undoing, and the one thing that must stay off
  expect(t).toMatch(/Order of undoing: \*\*18, then 22, then 11\*\*/);
  expect(t).toMatch(/Don't turn\s+any on today/);
});

// Dec 2 (night, local dry-run): the undo files 77, 79 and 81 refuse a SECOND run with a red "Nothing to undo" error (and change
// nothing); 20, 28 (and 18, 22, 11) accept a second run quietly. The L4/L5 packet must say so, or the owner meets a red ERROR
// that the packet's own stop rule ("a red ERROR") tells them to stop on.
test('the L4/L5 packet tells the owner that undo files 77, 79 and 81 are run once and answer "Nothing to undo" the second time', () => {
  const t = read('docs/ops/OWNER_PREFLIGHT_L4_L5_DATABASE_SITTINGS.md');
  for (const f of ['77_DRAFT_rollback_order_stock_moves.sql', '79_DRAFT_rollback_shopify_orders.sql', '81_DRAFT_rollback_paid_order_stock.sql']) {
    expect(fs.readFileSync(path.join(DRAFTS, f), 'utf8')).toMatch(/raise exception 'Nothing to undo:/);
  }
  expect(t).toMatch(/run \*\*77 once\*\*/);
  expect(t).toMatch(/Run each \*\*once\*\*: a second run of 81 or 79/);
  expect(t).toMatch(/Nothing to undo/);
  expect(t).not.toMatch(/each harmless twice/);
});

// Dec 2 (night): the reviewed undo files 11, 22 and 28 say "Turn it off on Feature Switches first"; the menu page is called
// "Feature Flags" (owner-login.html). The SQL files are frozen (fingerprints in the packets), so the packets say they are the same page.
test('the packets tell the owner that "Feature Switches" in an undo refusal is the page called Feature Flags', () => {
  for (const f of ['11_DRAFT_rollback_stock_functions.sql', '22_DRAFT_rollback_stock_function_switches.sql', '28_DRAFT_rollback_request_keys_switch.sql']) {
    expect(fs.readFileSync(path.join(DRAFTS, f), 'utf8')).toMatch(/Turn it off on Feature Switches first/);
  }
  expect(fs.readFileSync(path.join(ROOT, 'owner-login.html'), 'utf8')).toMatch(/<h2>Feature Flags<\/h2>/);
  expect(read('docs/ops/OWNER_PREFLIGHT_L2_STOCK_SESSION.md')).toMatch(/Feature Switches first".{0,60}\*\*Feature Flags\*\*/s);
  expect(read('docs/ops/OWNER_PREFLIGHT_L4_L5_DATABASE_SITTINGS.md')).toMatch(/"Feature Switches", the page is called \*\*Feature Flags\*\*/);
});

// Dec 2 (night): the single morning packet only orders the read-only looks; it must agree with the pages it points to.
test('the owner morning packet: real file sizes, the same stop rules as the L1 packet, the order switch as the safest stop, no SQL of its own', () => {
  const t = read('docs/ops/OWNER_PREFLIGHT_MORNING_PACKET.md');
  const lines = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').length - 1;
  expect(t).toContain('(' + lines('docs/ops/sql/02_READONLY_C_agents.sql') + ' lines)');
  expect(t).toContain('(' + lines('docs/ops/sql/04_READONLY_E_stock_reconciliation.sql') + ' lines)');
  expect(sqlBlocks(t).length).toBe(0);                       // every statement stays in the one page that owns it
  expect(t).not.toMatch(/\b(insert into|update public|delete from|create table|alter table|drop )/i);
  const l1 = read('docs/ops/OWNER_PREFLIGHT_L1_QUERY_C.md');
  expect(l1).toContain('exactly `shopify_order_sync=false`');
  expect(t).toMatch(/`order_sync_switch` empty, `true`, or two switches/);
  // the safest stop is the switch, proven by reloading the page; Emergency is second
  expect(t).toMatch(/safest stop is that switch itself, \*\*not\*\* Emergency mode/);
  expect(t).toMatch(/\*\*Reload\*\* Feature Flags and check that the switch shows \*\*off\*\*/);
  expect(t).toMatch(/Emergency mode is optional, second/);
  // every blocker it names exists in the log
  const log = read('docs/ops/OVERNIGHT_LAUNCH_LOG_2026-12-01.md');
  for (const b of t.match(/\*\*B-\d+\*\*/g)) expect(log).toContain('| ' + b.replace(/\*/g, '') + ' |');
  // the steps it names exist in the real dashboard and the real confirm text
  expect(fs.readFileSync(path.join(ROOT, 'assets', 'owner-login-app.js'), 'utf8')).toContain("'\\n\\nTurn it ON anyway?'");
});

// Dec 2 (night): the page's warning on the Shopify Order Sync switch is older than the plan. The test order's first step says what the owner will see.
test('TEST_ORDER_CHECKLIST step 1 quotes the real warning start and confirm text of the Shopify Order Sync switch', () => {
  const cfg = fs.readFileSync(path.join(ROOT, 'assets', 'app', 'he-config.js'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'assets', 'owner-login-app.js'), 'utf8');
  expect(cfg).toContain('shopify_order_sync: \'Kept off on purpose. Blocked until launch checks');
  expect(app).toContain('Turn it ON anyway?');
  const t = read('docs/ops/TEST_ORDER_CHECKLIST.md');
  expect(t).toContain('"Kept off on purpose. Blocked until launch checks …"');
  expect(t).toContain('**"Turn it ON anyway?"**');
});

test('the launch-day pages point to the one safest-stop procedure (the Shopify Order Sync switch, proven by reloading Feature Flags)', () => {
  for (const f of ['docs/ops/LAUNCH_DAY_ROLLBACK_PRACTICE.md', 'docs/ops/LAUNCH_DAY_CHECKLIST.md']) {
    expect(read(f)).toMatch(/OWNER_PREFLIGHT_MORNING_PACKET\.md` section 3/);
  }
  expect(read('docs/ops/OWNER_PREFLIGHT_MORNING_PACKET.md')).toMatch(/## 3\. The safest way to stop orders/);
});
