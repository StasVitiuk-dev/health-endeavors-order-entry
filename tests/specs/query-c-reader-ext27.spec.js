// Query C reader (tests/tools/query-c-reader.js): the owner's Query C file -> one plain
// answer to "does anything else already change stock, so R1-R5 must wait?".
// Node-only. The base file is the REAL output of Query C (docs/ops/sql/02_READONLY_C_agents.sql)
// run on the local throwaway database with docs/ops/sql/local-test/query_c_mock_test.sql
// (made-up agents, a timer job, a stock writer, a disabled restock trigger). No production data.
// Nov 27, 2026.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { test, expect } = require('@playwright/test');
const { read, format, fields } = require('../tools/query-c-reader');

test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });

const FILE = path.join(__dirname, '..', 'fixtures', 'query-c', 'local-mock-output.csv');
const REAL = fs.readFileSync(FILE, 'utf8');
const lines = REAL.trim().split('\n');
const HEAD = lines[0];
const body = lines.slice(1);
const csv = (rows) => [HEAD].concat(rows).join('\n') + '\n';
const without = (...pats) => body.filter(l => !pats.some(p => p.test(l)));
// replace one row of the CLEAN answer (defined below)
const replace = (pat, line) => CLEAN.map(l => (pat.test(l) ? line : l));
const levels = (res, level) => res.findings.filter(f => f.level === level).map(f => f.item);

// The planted dangers removed: what a clean production answer looks like.
const CLEAN = without(/^5 scheduled jobs,agent4-retail-wholesale,/, /^5 scheduled jobs,agent6-notify,/, /^6 stock writers,public\.agent4_run,/,
  /^6 stock writers,public\.legacy_restock,/, /^7 triggers,returns\.legacy_restock_trg,/)
  .map(l => (/^6 stock writers,\(functions that call a stock writer\)/.test(l) ? l.replace(/public\.agent_wrapper -> agent4_run, /, '').replace(/, public\.agent_wrapper -> agent4_run/, '') : l));

test('the real local output: STOP for exactly the two planted paths into stock; the reviewed functions are not counted', () => {
  expect(HEAD).toBe('section,item,result');
  const r = read(REAL);
  expect(r.verdict).toBe('STOP');
  expect(levels(r, 'STOP').sort()).toEqual(['agent4-retail-wholesale', 'public.agent4_run']);
  expect(levels(r, 'REVIEW')).toEqual(expect.arrayContaining(['agent6-notify', 'public.legacy_restock', 'returns.legacy_restock_trg']));
  // draft 10's own functions are the intended path: never STOP, never REVIEW
  const flagged = r.findings.filter(f => f.level !== 'NOTE').map(f => f.item + ' ' + f.what).join('\n');
  expect(flagged).not.toMatch(/receive_purchase_order|quarantine_recall|delete_unused_product|_he_apply_stock_change/);
  expect(r.findings.find(f => f.level === 'NOTE' && /reviewed stock functions/.test(f.what))).toBeTruthy();
  expect(r.privacy).toEqual([]);                     // the query masked the agent's e-mail
  expect(format(r)).toMatch(/^Query C — STOP:/);
});

test('with the planted dangers removed the answer is CLEAR, and says what comes next', () => {
  const r = read(csv(CLEAN));
  expect(levels(r, 'STOP')).toEqual([]);
  expect(levels(r, 'UNKNOWN')).toEqual([]);
  expect(levels(r, 'REVIEW')).toEqual([]);
  expect(r.verdict).toBe('CLEAR');
  expect(r.headline).toMatch(/your approval, then draft 10/);
});

test('a missing or cut-short file is UNKNOWN, never clear', () => {
  for (const s of ['5 scheduled jobs', '6 stock writers', '7 triggers', '8 direct writes']) {
    const r = read(csv(CLEAN.filter(l => !l.startsWith(s + ','))));
    expect(r.verdict, 'without ' + s).toBe('UNKNOWN');
  }
  expect(read(csv(CLEAN.slice(0, 40))).verdict).toBe('UNKNOWN');                       // only the first rows
  expect(read(csv(CLEAN.filter(l => !/\(pg_cron installed\)|\(total\)/.test(l)))).verdict).toBe('UNKNOWN');
  expect(read(csv(CLEAN.filter(l => !/^8 direct writes,anon on inventory,/.test(l)))).verdict).toBe('UNKNOWN');
  expect(read('').verdict).toBe('UNKNOWN');
  expect(read('section,check_name,result\n1,x,0\n').verdict).toBe('UNKNOWN');           // another query's file
  expect(read(csv(CLEAN.concat(['11 extra,x,y']))).verdict).toBe('UNKNOWN');              // an edited file
  expect(read(csv(replace(/^7 triggers,orders\.orders_audit,/, '7 triggers,orders.orders_audit,garbled')))).toMatchObject({ verdict: 'UNKNOWN' });
});

test('each kind of second path into stock is a STOP', () => {
  const job = 'agent9,schedule=* * * * *; active=true; last_run=never; last_status=none; runs_7d=0; not_succeeded_7d=0; calls=public.agent9; edge_function=none; uses_http=false; reaches stock=true';
  expect(read(csv(CLEAN.concat(['5 scheduled jobs,' + job]))).verdict).toBe('STOP');
  expect(read(csv(CLEAN.concat(['5 scheduled jobs,' + job.replace('active=true', 'active=false')]))).verdict).toBe('REVIEW');   // paused
  const trig = '7 triggers,orders.auto_reserve,state=enabled; function=public.reserve; writes stock=true';
  expect(read(csv(CLEAN.concat([trig]))).verdict).toBe('STOP');
  const fn = (anon, fired, kind) => '6 stock writers,public.x,kind=' + kind + '; security_definer=true; anon_can_execute=' + anon + '; authenticated_can_execute=true; fired_by_triggers=' + fired + '; called_by_jobs=none; called_via_wrapper_by_jobs=none; checks_caller=false';
  expect(read(csv(CLEAN.concat([fn(true, 'none', 'callable')]))).verdict).toBe('STOP');
  expect(read(csv(CLEAN.concat([fn(false, 'orders.t (enabled)', 'trigger function')]))).verdict).toBe('STOP');
  // a trigger function cannot be called on its own: "anon may execute" does not make it a STOP
  expect(read(csv(CLEAN.concat([fn(true, 'none', 'trigger function')]))).verdict).toBe('REVIEW');
  const r = read(csv(CLEAN.concat([fn(false, 'none', 'callable')])));
  expect(r.verdict).toBe('REVIEW');
  expect(r.findings.find(f => f.item === 'public.x').what).toMatch(/does NOT check who is calling/);
  const noRls = read(csv(replace(/^8 direct writes,authenticated on inventory,/, '8 direct writes,authenticated on inventory,insert=true; update=true; delete=true; row_security=OFF')));
  expect(noRls.verdict).toBe('STOP');
  const anon = read(csv(replace(/^8 direct writes,anon on inventory,/, '8 direct writes,anon on inventory,insert=true; update=false; delete=false; row_security=on')));
  expect(anon.verdict).toBe('REVIEW');
});

test('Shopify order sync ON is flagged; the plain context is noted, never made green or red', () => {
  const on = read(csv(replace(/^4 shopify sync,flag shopify_order_sync,/, '4 shopify sync,flag shopify_order_sync,ON')));
  expect(on.verdict).toBe('REVIEW');
  const r = read(csv(CLEAN));
  expect(levels(r, 'NOTE')).toEqual(expect.arrayContaining(['system mode', 'products', 'feature_flags']));
});

test('Query C version 4 (Nov 30): a missing switches table or switch row is REVIEW, missing agent tables a note', () => {
  // the lines version 4 prints when a table is missing (real output of the file on a copy without them)
  const noFlags = CLEAN.filter(l => !/^2 switches,flag /.test(l))
    .map(l => (/^4 shopify sync,flag shopify_order_sync,/.test(l) ? '4 shopify sync,flag shopify_order_sync,table feature_flags not found' : l))
    .concat(['2 switches,feature_flags,table not found']);
  const r = read(csv(noFlags));
  expect(r.verdict).toBe('REVIEW');
  expect(r.findings.find(f => f.item === 'feature_flags' && f.level === 'REVIEW').what).toMatch(/drafts 21 and 27/);
  const noRow = read(csv(replace(/^4 shopify sync,flag shopify_order_sync,/, '4 shopify sync,flag shopify_order_sync,flag row not found')));
  expect(noRow.verdict).toBe('REVIEW');
  expect(levels(noRow, 'REVIEW')).toEqual(['flag shopify_order_sync']);
  const noAgents = CLEAN.filter(l => !/^1 agents,|^4 shopify sync,ai_decision_log /.test(l))
    .concat(['1 agents,agent_controls,table not found', '4 shopify sync,ai_decision_log,table not found']);
  const a = read(csv(noAgents));
  expect(a.verdict).toBe('CLEAR');                       // not about stock: noted, never a blocker
  expect(levels(a, 'NOTE')).toEqual(expect.arrayContaining(['agent_controls', 'ai_decision_log']));
  // the switch line itself cut from the file: not answered
  expect(read(csv(CLEAN.filter(l => !/^4 shopify sync,flag shopify_order_sync,/.test(l)))).verdict).toBe('UNKNOWN');
});

test('personal data in the file is pointed out before it is shared', () => {
  const leak = read(csv(replace(/^1 agents,agent #06,/, '1 agents,agent #06,switch=off; last_run_at=never recorded; last_run_status=error; switch_changed_at=unknown; last_error=failed for jane.doe@example.com')));
  expect(leak.privacy.length).toBe(1);
  expect(format(leak)).toMatch(/PRIVATE DATA/);
});

test('result cells: "; " splits fields, but the masked agent error stays whole', () => {
  expect(fields('a=1; calls=x, y; reaches stock=true')).toEqual({ a: '1', calls: 'x, y', 'reaches stock': 'true' });
  expect(fields('switch=off; last_error=failed; retried; gave up').last_error).toBe('failed; retried; gave up');
  expect(fields(null)).toEqual({});
});

test('from the command line: exit 1 for STOP or UNKNOWN, 0 otherwise; the file is only read', () => {
  const tool = path.join(__dirname, '..', 'tools', 'query-c-reader.js');
  const before = fs.statSync(FILE).mtimeMs;
  let code = 0, out = '';
  try { out = execFileSync(process.execPath, [tool, FILE], { encoding: 'utf8' }); } catch (e) { code = e.status; out = e.stdout; }
  expect(code).toBe(1);
  expect(out).toMatch(/Query C — STOP/);
  expect(fs.statSync(FILE).mtimeMs).toBe(before);
  const tmp = path.join(require('os').tmpdir(), 'qc-clean-' + process.pid + '.csv');
  fs.writeFileSync(tmp, csv(CLEAN));
  try { expect(execFileSync(process.execPath, [tool, tmp, '--json'], { encoding: 'utf8' })).toMatch(/"verdict": "CLEAR"/); } finally { fs.unlinkSync(tmp); }
});

// Dec 2 (night): every row of the L1 packet's Fine / REVIEW / STOP table (docs/ops/OWNER_PREFLIGHT_L1_QUERY_C.md) is planted
// on the clean answer, and the reader must answer with the tier the packet prints.
test('the L1 packet table: each planted condition gets the tier the packet promises', () => {
  const fn = (opts) => '6 stock writers,public.x,kind=callable; security_definer=true; anon_can_execute=false; authenticated_can_execute=true; fired_by_triggers=none; called_by_jobs=' + (opts.jobs || 'none') + '; called_via_wrapper_by_jobs=none; checks_caller=true';
  // Fine
  expect(read(csv(CLEAN)).verdict).toBe('CLEAR');
  expect(read(csv(replace(/^4 shopify sync,orders that came from Shopify/, '4 shopify sync,orders that came from Shopify (including deleted),3'))).verdict).toBe('CLEAR');   // information
  expect(read(csv(replace(/^0 counts,products,/, '0 counts,products,12'))).verdict).toBe('CLEAR');
  expect(read(csv(replace(/^2 switches,system mode,/, '2 switches,system mode,table system_mode not found'))).verdict).toBe('CLEAR');
  // REVIEW
  // Query C prints the switch twice (sections 2 and 4), as `ON` / `off`
  const syncOn = CLEAN.map(l => (/^2 switches,flag shopify_order_sync,/.test(l) ? '2 switches,flag shopify_order_sync,ON' : /^4 shopify sync,flag shopify_order_sync,/.test(l) ? '4 shopify sync,flag shopify_order_sync,ON' : l));
  expect(read(csv(syncOn)).verdict).toBe('REVIEW');
  expect(read(csv(replace(/^2 switches,system mode,/, '2 switches,system mode,EMERGENCY since 2026-12-01T10:00:00+00:00'))).verdict).toBe('REVIEW');
  const edge = '5 scheduled jobs,jobX,schedule=* * * * *; active=true; last_run=never; last_status=none; runs_7d=0; not_succeeded_7d=0; calls=none; edge_function=some-program; uses_http=true; reaches stock=false';
  expect(read(csv(CLEAN.concat([edge]))).verdict).toBe('REVIEW');
  const disabledTrig = '7 triggers,orders.old_restock,state=DISABLED; function=public.restock; writes stock=true';
  expect(read(csv(CLEAN.concat([disabledTrig]))).verdict).toBe('REVIEW');
  // STOP
  expect(read(csv(CLEAN.concat([fn({ jobs: 'agent9' })]))).verdict).toBe('STOP');
  expect(read(csv(CLEAN.concat([fn({})]))).verdict).toBe('REVIEW');   // a stock writer that exists, signed-in callable, nothing fires it
});

test('the L1 packet and the guide state the tiers the reader really uses (ON in capitals, a mode that is not normal, ON agents as a note)', () => {
  const packet = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'ops', 'OWNER_PREFLIGHT_L1_QUERY_C.md'), 'utf8');
  const guide = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'ops', 'QUERY_C_OWNER_RUN_GUIDE.md'), 'utf8');
  expect(packet).toMatch(/`ON` \(it must be off until launch\)/);
  expect(packet).toMatch(/`EMERGENCY since …`[^|]*the reader answers REVIEW/);
  expect(packet).toMatch(/listed as a note\)[^|]*\|[^|]*the reader lists every ON agent as a note and cannot judge its job/);
  expect(guide).toMatch(/`shopify_order_sync` \*\*ON\*\*[^|]*"EMERGENCY since …"/);
  // the SQL prints the switch as ON / off
  expect(fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'ops', 'sql', '02_READONLY_C_agents.sql'), 'utf8')).toMatch(/then 'ON' when/);
});

// Dec 2 (night): after the L4 and L5 sittings Query C lists the per-order stock functions (drafts 76 and 80). They are the reviewed path
// (no REVIEW), but a reviewed function that visitors can call, a trigger fires or a job calls is still a STOP.
test('the per-order stock functions of drafts 76 and 80 are the intended path, but never exempt from the STOP rules', () => {
  const row = (name, o) => '6 stock writers,public.' + name + ',kind=callable; security_definer=true; anon_can_execute=' + (o.anon || 'false') + '; authenticated_can_execute=' + (o.auth || 'true') + '; fired_by_triggers=' + (o.fired || 'none') + '; called_by_jobs=' + (o.jobs || 'none') + '; called_via_wrapper_by_jobs=none; checks_caller=true';
  for (const name of ['_he_order_stock', 'take_order_stock', 'give_back_order_stock', '_he_paid_order_stock', '_he_apply_stock_change']) {
    const ok = read(csv(CLEAN.concat([row(name, {})])));
    expect(ok.verdict).toBe('CLEAR');
    expect(ok.findings.find(f => f.level === 'NOTE' && /reviewed stock functions/.test(f.what) && f.item.includes(name))).toBeTruthy();
    expect(read(csv(CLEAN.concat([row(name, { anon: 'true' })]))).verdict).toBe('STOP');
    expect(read(csv(CLEAN.concat([row(name, { fired: 'orders.t (enabled)' })]))).verdict).toBe('STOP');
    expect(read(csv(CLEAN.concat([row(name, { jobs: 'agent9' })]))).verdict).toBe('STOP');
  }
  // a function that is not one of the reviewed ones keeps the old answer
  expect(read(csv(CLEAN.concat([row('some_other_writer', {})]))).verdict).toBe('REVIEW');
  // the wrapper pair of drafts 80 (save_shopify_order -> _he_paid_order_stock) is no longer listed for review
  const wrapped = CLEAN.map(l => (/^6 stock writers,\(functions that call a stock writer\)/.test(l) ? '6 stock writers,(functions that call a stock writer),public.save_shopify_order -> _he_paid_order_stock, public.take_order_stock -> _he_order_stock' : l));
  expect(read(csv(wrapped)).verdict).toBe('CLEAR');
});

test('the L1 packet says that the reader counts the per-order functions as reviewed once installed, and still stops on visitors, triggers and jobs', () => {
  const packet = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'ops', 'OWNER_PREFLIGHT_L1_QUERY_C.md'), 'utf8');
  expect(packet).toMatch(/per-order ones of drafts 76 and 80 as reviewed; it still answers STOP if visitors can call one, a trigger fires one or a job calls one/);
  const reader = fs.readFileSync(path.join(__dirname, '..', 'tools', 'query-c-reader.js'), 'utf8');
  for (const f of ['_he_order_stock', 'take_order_stock', 'give_back_order_stock', '_he_paid_order_stock', 'save_shopify_order']) expect(reader).toContain("'" + f + "'");
});
