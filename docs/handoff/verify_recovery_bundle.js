#!/usr/bin/env node
// Verifies a recovery bundle zip in an isolated clean copy (see make_recovery_bundle.js).
//   node docs/handoff/verify_recovery_bundle.js <he-recovery-bundle.zip> [--no-deps]
// Steps: unzip into a new temp folder; check every hash; unpack the tip tree and compare each file with tip-files.sha256;
// rebuild the tip from the REDACTED base plus the patch in a second folder and compare again; scan for secrets and confidential
// figures; then (unless --no-deps) npm ci in the clean copy and run the static gates and Node-only specs with the network switched
// off where the system allows (unshare). Nothing connects to any production system.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const zip = path.resolve(process.argv[2] || ''); const noDeps = process.argv.includes('--no-deps');
if (!fs.existsSync(zip)) { console.error('usage: verify_recovery_bundle.js <zip>'); process.exit(2); }
let pass = 0, fail = 0; const ok = (n, c, extra) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (extra ? ': ' + extra : '')); } };
const sh = (c, a, o) => spawnSync(c, a, Object.assign({ encoding: 'utf8', maxBuffer: 1 << 30 }, o || {}));
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const walkAll = (d, base = d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === '.git' ? [] : e.isDirectory() ? walkAll(path.join(d, e.name), base) : [path.relative(base, path.join(d, e.name))]);
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'he-verify-'));
console.log('Verifying ' + path.basename(zip) + ' in ' + T);
sh('unzip', ['-q', zip, '-d', T]); const B = path.join(T, fs.readdirSync(T).find(n => n.startsWith('he-recovery-bundle')));
const man = JSON.parse(fs.readFileSync(path.join(B, 'MANIFEST.json'), 'utf8'));
ok('manifest counts.patch_bytes equals the real size of all-changes.diff in bytes', man.counts.patch_bytes === fs.statSync(path.join(B, 'all-changes.diff')).size, man.counts.patch_bytes + ' vs ' + fs.statSync(path.join(B, 'all-changes.diff')).size);
ok('manifest counts.files_at_tip equals the number of lines in tip-files.sha256', man.counts.files_at_tip === fs.readFileSync(path.join(B, 'tip-files.sha256'), 'utf8').trim().split('\n').length);
ok('every bundle file matches the manifest hash', Object.entries(man.files).every(([f, m]) => sha(path.join(B, f)) === m.sha256));
const sums = fs.readFileSync(path.join(B, 'SHA256SUMS.txt'), 'utf8').trim().split('\n').map(l => l.split(/\s{2}/));
ok('SHA256SUMS.txt matches', sums.every(([h, f]) => sha(path.join(B, f)) === h));
const want = new Map(fs.readFileSync(path.join(B, 'tip-files.sha256'), 'utf8').trim().split('\n').map(l => { const i = l.indexOf('  '); return [l.slice(i + 2), l.slice(0, i)]; }));
const cmp = (dir, label) => { const have = new Map(walkAll(dir).map(f => [f, sha(path.join(dir, f))])); const missing = [...want.keys()].filter(f => !have.has(f)), extra = [...have.keys()].filter(f => !want.has(f)), diff = [...want].filter(([f, h]) => have.has(f) && have.get(f) !== h).map(x => x[0]); ok(label + ': same files, same bytes as the tip (' + want.size + ' files)', !missing.length && !extra.length && !diff.length, 'missing ' + missing.length + ', extra ' + extra.length + ', different ' + diff.length + ' ' + [...missing, ...extra, ...diff].slice(0, 3).join(',')); };
// A. the tip tree
const A = path.join(T, 'A'); fs.mkdirSync(A); sh('tar', ['-xzf', path.join(B, 'tip-tree.tar.gz'), '-C', A]); cmp(A, 'unpacked tip tree');
// B. base + patch
const C = path.join(T, 'C'); fs.mkdirSync(C); sh('tar', ['-xzf', path.join(B, 'base-main-REDACTED.tar.gz'), '-C', C]);
const g = (...a) => sh('git', ['-c', 'user.name=verify', '-c', 'user.email=verify@example.invalid', ...a], { cwd: C });
g('init', '-q'); g('add', '-A'); g('commit', '-q', '-m', 'base');
const chk = g('apply', '--binary', '--check', path.join(B, 'all-changes.diff')); ok('the patch applies cleanly to the redacted base (check)', chk.status === 0, chk.stderr.slice(0, 200));
const ap = g('apply', '--binary', path.join(B, 'all-changes.diff')); ok('the patch applied', ap.status === 0, ap.stderr.slice(0, 200)); cmp(C, 'base + patch');
// C. scans
const figs = sh('node', ['-e', `const fs=require('fs'),c=require('crypto');const B=new Set(JSON.parse('['+fs.readFileSync(${JSON.stringify(path.join(A, 'tests/specs/no-selling-figures-ops1.spec.js'))},'utf8').match(/new Set\\(\\[(.*?)\\]\\)/s)[1]+']'));let n=0;for(const f of process.argv.slice(1)){const t=fs.readFileSync(f,'utf8');for(const m of t.matchAll(/(?<![\\d.])\\d{1,5}\\.\\d{2}(?!\\d)/g))if(B.has(c.createHash('sha256').update(m[0]).digest('hex')))n++;}console.log(n)`, path.join(B, 'all-changes.diff'), path.join(B, 'README_RECOVERY.md'), path.join(B, 'MANIFEST.json')]);
ok('no confidential figure in the patch, README or manifest', figs.stdout.trim() === '0', figs.stdout + figs.stderr);
const ss = sh('node', [path.join(A, 'tests/tools/secret-scan.js'), A]); ok('secret scan of the unpacked tree is clean', ss.status === 0, (ss.stdout + ss.stderr).slice(-200));
// D. runs in the clean copy
if (!noDeps) {
  // the repository's tools ask git which files are tracked: give the clean copy a throwaway local repository (no remote)
  sh('git', ['init', '-q'], { cwd: A }); sh('git', ['add', '-A'], { cwd: A });
  const ci = sh('npm', ['ci', '--no-audit', '--no-fund', '--ignore-scripts'], { cwd: A }); ok('npm ci in the clean copy (public npm registry only)', ci.status === 0, (ci.stderr || '').slice(-200));
  const off = sh('unshare', ['-rn', 'true']).status === 0;   // can this system run a command with no network at all?
  const run = (cmd, args) => off ? sh('unshare', ['-rn', cmd, ...args], { cwd: A }) : sh(cmd, args, { cwd: A });
  console.log('  note ' + (off ? 'the next checks run with the network switched OFF (unshare -rn)' : 'this system cannot switch the network off; the checks use a mocked network only'));
  for (const gate of ['docs:check', 'styles:check', 'secrets:scan', 'security:sinks', 'status:check', 'sql:lint']) { const r = run('npm', ['run', '-s', gate]); ok('npm run ' + gate, r.status === 0, (r.stdout + r.stderr).slice(-160)); }
  const specs = ['no-selling-figures-ops1', 'docs-index', 'docs-integrity', 'sql-package-ext14', 'sql-drafts-static', 'handoff-catalog-ops1'].map(s => 'tests/specs/' + s + '.spec.js');
  const t = run('npx', ['playwright', 'test', '--config', 'tests/playwright.config.js', ...specs, '--project=desktop', '--workers=2', '--trace', 'off', '--reporter=line']);
  const out = (t.stdout + t.stderr).replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
  ok('Node-only specs pass in the clean copy', t.status === 0, out.split('\n').filter(l => /passed|failed|Error/.test(l)).slice(-3).join(' | '));
  console.log('  note ' + (out.split('\n').filter(l => /^\s+\d+ (passed|failed|skipped)/.test(l)).join(', ')));
}
fs.rmSync(T, { recursive: true, force: true });
console.log('\npassed: ' + pass + '   failed: ' + fail); process.exit(fail ? 1 : 0);
