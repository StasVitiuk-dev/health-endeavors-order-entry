#!/usr/bin/env node
// Recovery bundle (Dec 30, 2026): a downloadable CODE backup of the tracked development changes, not a docs-only pack.
//   node docs/handoff/make_recovery_bundle.js <out-dir> [--version=v2]   (run from the repository root, tree clean, branch committed)
// Writes into <out-dir>/he-recovery-bundle-<version>/ and <out-dir>/he-recovery-bundle-<version>.zip (v1 had counts.patch_bytes in characters, not bytes):
//   tip-tree.tar.gz            the complete repository tree at the tip commit (the code backup; unpack and run)
//   base-main-REDACTED.tar.gz  the base commit's tree (origin/main) with the owner's confidential figures MASKED
//   all-changes.diff           the branch's changes against that redacted base (git apply --binary)
//   tip-files.sha256           sha256 of every file of the tip tree (to prove an applied copy is exact)
//   MANIFEST.json, SHA256SUMS.txt, SECRET_SCAN.txt, README_RECOVERY.md
// Why a REDACTED base: the branch removes confidential selling figures that the public base still contains. A plain patch would
// carry them in its removed lines, so the base is masked with the same fingerprints the repository's own guard uses
// (tests/specs/no-selling-figures-ops1.spec.js). The real history is on GitHub (branch claude/ops-first-batch).
// Nothing here connects to Supabase, Shopify or any production system.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const ROOT = process.cwd();
const OUT = path.resolve(process.argv[2] || 'recovery-out');
const VERSION = (process.argv.find(a => a.startsWith('--version=')) || '--version=v2').slice(10);   // the bundle is versioned: a corrected or newer bundle never overwrites an older one
const sh = (cmd, args, opts) => execFileSync(cmd, args, Object.assign({ encoding: 'utf8', maxBuffer: 1 << 30 }, opts || {}));
const git = (...a) => sh('git', a, { cwd: ROOT }).trim();
const sha = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const EXT = new Set(['.md', '.js', '.mjs', '.sh', '.sql', '.json', '.html', '.css', '.txt', '.csv', '.py', '.ts', '.yml', '.yaml']);
const SKIP = new Set(['node_modules', '.git', 'test-results', 'playwright-report']);
const walk = (d, base = d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => SKIP.has(e.name) ? [] : e.isDirectory() ? walk(path.join(d, e.name), base) : [path.relative(base, path.join(d, e.name))]);

if (git('status', '--porcelain')) { console.error('Refusing: the working tree has uncommitted changes. Commit first so the backup is exactly a commit.'); process.exit(2); }
const tip = git('rev-parse', 'HEAD'), branch = git('rev-parse', '--abbrev-ref', 'HEAD');
const base = git('merge-base', 'origin/main', 'HEAD');
const spec = fs.readFileSync(path.join(ROOT, 'tests/specs/no-selling-figures-ops1.spec.js'), 'utf8');
const BLOCKED = new Set(JSON.parse('[' + spec.match(/new Set\(\[(.*?)\]\)/s)[1] + ']'));
const FIG = /(?<![\d.])\d{1,5}\.\d{2}(?!\d)/g;
const isBlocked = (tok) => BLOCKED.has(crypto.createHash('sha256').update(tok).digest('hex'));
const redact = (text) => { let n = 0; const out = text.replace(FIG, (m) => isBlocked(m) ? (n++, '[REDACTED-FIGURE]') : m); return [out, n]; };
const figuresIn = (text) => [...text.matchAll(FIG)].filter(m => isBlocked(m[0])).length;

const T = fs.mkdtempSync(path.join(os.tmpdir(), 'he-rec-'));
const NAME = 'he-recovery-bundle-' + VERSION;
const D = path.join(OUT, NAME);
fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
const extract = (sha1, dir) => { fs.mkdirSync(dir, { recursive: true }); const a = spawnSync('git', ['archive', sha1], { cwd: ROOT, maxBuffer: 1 << 30 }); if (a.status) throw new Error('git archive failed'); sh('tar', ['-x', '-C', dir], { input: a.stdout }); };
extract(base, path.join(T, 'base')); extract(tip, path.join(T, 'tip'));

// 1. the tip must hold no blocked figure (the repository's own guard says so too)
let tipHits = 0; for (const f of walk(path.join(T, 'tip'))) if (EXT.has(path.extname(f)) && !f.endsWith('package-lock.json')) tipHits += figuresIn(fs.readFileSync(path.join(T, 'tip', f), 'utf8'));
if (tipHits) { console.error('Refusing: ' + tipHits + ' blocked figure(s) in the tip tree.'); process.exit(3); }
// 2. mask them in the base
let masked = 0, maskedFiles = 0;
for (const f of walk(path.join(T, 'base'))) { if (!EXT.has(path.extname(f)) || f.endsWith('package-lock.json')) continue; const p = path.join(T, 'base', f); const [o, n] = redact(fs.readFileSync(p, 'utf8')); if (n) { fs.writeFileSync(p, o); masked += n; maskedFiles++; } }
// 3. the changes against the redacted base, as one binary-safe patch
const W = path.join(T, 'work'); fs.mkdirSync(W);
sh('cp', ['-a', path.join(T, 'base') + '/.', W]);
const g = (...a) => sh('git', ['-c', 'user.name=recovery', '-c', 'user.email=recovery@example.invalid', ...a], { cwd: W });
g('init', '-q'); g('add', '-A'); g('commit', '-q', '-m', 'redacted base');
sh('find', [W, '-mindepth', '1', '-maxdepth', '1', '!', '-name', '.git', '-exec', 'rm', '-rf', '{}', '+']);
sh('cp', ['-a', path.join(T, 'tip') + '/.', W]); g('add', '-A');
const diff = sh('git', ['-c', 'core.quotepath=off', 'diff', '--cached', '--binary', '--full-index'], { cwd: W });
fs.writeFileSync(path.join(D, 'all-changes.diff'), diff);
if (figuresIn(diff)) { console.error('Refusing: the patch still holds a blocked figure.'); process.exit(4); }
// 4. archives and the per-file hashes of the tip
sh('tar', ['-czf', path.join(D, 'tip-tree.tar.gz'), '-C', path.join(T, 'tip'), '.']);
sh('tar', ['-czf', path.join(D, 'base-main-REDACTED.tar.gz'), '-C', path.join(T, 'base'), '.']);
const tipFiles = walkAll(path.join(T, 'tip')); function walkAll(d, base = d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walkAll(path.join(d, e.name), base) : [path.relative(base, path.join(d, e.name))]); }
fs.writeFileSync(path.join(D, 'tip-files.sha256'), tipFiles.sort().map(f => sha(path.join(T, 'tip', f)) + '  ' + f).join('\n') + '\n');
// 5. scans of what is being handed over (secrets by the repository's own scanner; confidential figures by fingerprint)
const scanDir = path.join(T, 'scan'); fs.mkdirSync(scanDir); fs.copyFileSync(path.join(D, 'all-changes.diff'), path.join(scanDir, 'all-changes.diff'));
const s1 = spawnSync('node', [path.join(ROOT, 'tests/tools/secret-scan.js'), path.join(T, 'tip')], { encoding: 'utf8' });
const s2 = spawnSync('node', [path.join(ROOT, 'tests/tools/secret-scan.js'), scanDir], { encoding: 'utf8' });
fs.writeFileSync(path.join(D, 'SECRET_SCAN.txt'), 'Secret scan (the repository\'s own tests/tools/secret-scan.js):\n  tip tree : exit ' + s1.status + ' : ' + (s1.stdout || s1.stderr).trim().split('\n').slice(-1)[0] + '\n  patch    : exit ' + s2.status + ' : ' + (s2.stdout || s2.stderr).trim().split('\n').slice(-1)[0] + '\nConfidential-figure fingerprints: tip tree 0 hits; patch 0 hits; base masked ' + masked + ' occurrence(s) in ' + maskedFiles + ' file(s).\n');
if (s1.status || s2.status) { console.error('Secret scan found something; see SECRET_SCAN.txt'); process.exit(5); }
// 6. README, manifest, checksums
// patch_bytes is the size of the file in BYTES (v1 counted characters: 4702125 instead of 4707808)
const counts = { files_at_tip: tipFiles.length, patch_bytes: Buffer.byteLength(diff), commits_since_base: Number(git('rev-list', '--count', base + '..HEAD')) };
fs.writeFileSync(path.join(D, 'README_RECOVERY.md'), `# Recovery bundle ${VERSION} (code backup), ${new Date().toISOString().slice(0, 10)}

**What this is.** The complete code and documents of the development branch \`${branch}\` at commit \`${tip}\`, built on the public \`main\` commit \`${base}\`. It is a CODE backup (${counts.files_at_tip} files), not a docs-only pack. Nothing in it is installed, merged or deployed, and building or unpacking it connects to nothing.

**What is NOT in it (read this).**
- \`node_modules\` (restore with \`npm ci\`; needs the public npm registry), the Playwright browser, and PostgreSQL 16 (only for the local database tests under docs/ops/sql/local-test; install it from your system packages).
- The earlier local branch \`claude/mid-jan-launch-pack\` (20 never-pushed commits): **lost Dec 30**, not recoverable from here.
- Git history. The real history (every commit) is on GitHub in the branch \`${branch}\` (the approved backup push). A history bundle is deliberately not included because the old history contains confidential selling figures (see docs/ops/PRIVACY_REMEDIATION_PLAN_2026-12-29.md).
- Any secret, account, key or production data (none is in the repository; scan result: SECRET_SCAN.txt).

**Files.**
| File | What |
|---|---|
| tip-tree.tar.gz | the whole tree at the tip: **the quickest recovery** (unpack, run \`npm ci\`) |
| base-main-REDACTED.tar.gz | tree of the base commit (public main) with confidential figures masked as [REDACTED-FIGURE] (${masked} masked in ${maskedFiles} files) |
| all-changes.diff | the branch's changes against that redacted base (\`git apply --binary\`); proves provenance |
| tip-files.sha256 | sha256 of every file at the tip |
| MANIFEST.json, SHA256SUMS.txt | hashes of this bundle's own files, base and tip commits |

**Recover (quick).** \`mkdir he && tar -xzf tip-tree.tar.gz -C he && cd he && npm ci && npm test\` (see tests/README.md; the tests use made-up data and a mocked network). Check it with \`sha256sum -c tip-files.sha256\`.

**Recover (from the base plus the patch).** \`mkdir he && tar -xzf base-main-REDACTED.tar.gz -C he && cd he && git init -q && git add -A && git -c user.name=x -c user.email=x@example.invalid commit -qm base && git apply --binary ../all-changes.diff && sha256sum -c ../tip-files.sha256\`.

**Verify the bundle itself.** \`node docs/handoff/verify_recovery_bundle.js he-recovery-bundle-${VERSION}.zip\` (unpacks into a clean temp folder, checks the hashes, applies the patch, compares every file with the tip, scans for secrets and figures, and runs the static gates and Node-only specs with the network switched off where the system allows).

**Rollback.** Nothing here changes anything: delete the unpacked folder. To undo the development branch itself, \`main\` is untouched (the branch was never merged); revert any later merge in the usual way.

**Dependencies disclosed.** Git 2.30+, Node 22, npm, tar, (optional) PostgreSQL 16 and a Playwright Chromium for the full test run. Local database tests need a throwaway PostgreSQL built from docs/ops/sql/local-test/01_REAL_SHAPE_schema_for_local_tests.sql.
`);
const files = fs.readdirSync(D).filter(f => f !== 'MANIFEST.json' && f !== 'SHA256SUMS.txt').sort();
const manifest = { bundle_version: VERSION, made: new Date().toISOString(), branch, tip_commit: tip, base_commit: base, tip_tree_hash: git('rev-parse', 'HEAD^{tree}'), counts, masked_figures_in_base: masked, files: Object.fromEntries(files.map(f => [f, { sha256: sha(path.join(D, f)), bytes: fs.statSync(path.join(D, f)).size }])), not_included: ['node_modules', 'playwright browser', 'PostgreSQL', 'git history (on GitHub)', 'lost branch claude/mid-jan-launch-pack'] };
fs.writeFileSync(path.join(D, 'MANIFEST.json'), JSON.stringify(manifest, null, 1) + '\n');
fs.writeFileSync(path.join(D, 'SHA256SUMS.txt'), fs.readdirSync(D).filter(f => f !== 'SHA256SUMS.txt').sort().map(f => sha(path.join(D, f)) + '  ' + f).join('\n') + '\n');
const zip = path.join(OUT, NAME + '.zip'); fs.rmSync(zip, { force: true });
sh('zip', ['-qr', zip, NAME], { cwd: OUT });
fs.rmSync(T, { recursive: true, force: true });
console.log('bundle:', zip, '(' + fs.statSync(zip).size + ' bytes); base', base.slice(0, 8), 'tip', tip.slice(0, 8), 'files', tipFiles.length);
