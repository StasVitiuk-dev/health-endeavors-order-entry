#!/usr/bin/env python3
"""Builds the function catalog (function_matrix.json / .csv, FUNCTION_CATALOG.md, BRANCH_MAP.md) from the repository.

Read-only: it reads git objects and files, writes only into docs/handoff/. No network, no production, no secrets.
Usage (from the repository root):  python3 docs/handoff/build_catalog.py [--main-repo PATH]
--main-repo points at the checkout that holds the other local branches (used only for the branch map).
Evidence date is passed in EVIDENCE_DATE below. Rows labelled 'curated' are written by hand in curated.py
(the hidden and cross-cutting functions); every other row is derived from the files themselves.
"""
import csv, json, os, re, subprocess, sys, glob, hashlib
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
import curated  # noqa: E402

EVIDENCE_DATE = '2026-12-29'
MAIN_REPO = ROOT
for i, a in enumerate(sys.argv):
    if a == '--main-repo': MAIN_REPO = sys.argv[i + 1]

def git(*args, repo=ROOT):
    r = subprocess.run(['git', '-C', repo] + list(args), capture_output=True, text=True)
    return r.stdout

def read(p):
    try:
        with open(os.path.join(ROOT, p), encoding='utf-8', errors='replace') as f: return f.read()
    except OSError: return ''

HEAD = git('rev-parse', '--short', 'HEAD').strip()
BRANCH = git('rev-parse', '--abbrev-ref', 'HEAD').strip()
MAIN_SHA = git('rev-parse', '--short', 'origin/main').strip()
PACK_BRANCH = 'claude/mid-jan-launch-pack'
PACK_PRESENT = bool(git('rev-parse', '--verify', '--quiet', PACK_BRANCH, repo=MAIN_REPO).strip())
# Dec 30: the local, never-pushed branch above was lost with the earlier cloud container. When it is absent, its rows are CARRIED OVER
# unchanged from the last committed catalog (they cannot be regenerated), and BRANCH_MAP says so.
CARRIED = []
if not PACK_PRESENT:
    try:
        with open(os.path.join(HERE, 'function_matrix.json')) as _f:
            CARRIED = [r for r in json.load(_f)['rows'] if str(r.get('branch_commit', '')).startswith(PACK_BRANCH)]
    except (OSError, ValueError, KeyError):
        CARRIED = []

on_main = set(git('ls-tree', '-r', '--name-only', 'origin/main').split('\n'))
pack_changed = set(git('diff', '--name-only', 'origin/main', PACK_BRANCH, repo=MAIN_REPO).split('\n')) - {''}
batch_changed = set(git('diff', '--name-only', 'origin/main', 'HEAD').split('\n')) - {''}
pack_tree = set(git('ls-tree', '-r', '--name-only', PACK_BRANCH, repo=MAIN_REPO).split('\n'))

specs = {}
for p in glob.glob(os.path.join(ROOT, 'tests', 'specs', '*.js')):
    specs[os.path.basename(p)] = open(p, encoding='utf-8', errors='replace').read()
docs = {}
for p in glob.glob(os.path.join(ROOT, 'docs', '**', '*.md'), recursive=True):
    docs[os.path.relpath(p, ROOT)] = open(p, encoding='utf-8', errors='replace').read()

rows = []
def add(**kw):
    base = dict(id='', tier='', name='', cls='', purpose='', example='', reach='', roles_enforcement='', data='', dependencies='',
                switch='', switch_scope='', persistence='', external_effects='', impl_state='', installed_state='',
                enabled_state='', tested_state='', used_state='', evidence='', tests='', docs='', branch_commit='',
                evidence_date=EVIDENCE_DATE, confidence='')
    base.update(kw)
    for k in ('impl_state', 'installed_state', 'enabled_state', 'tested_state', 'used_state'):   # never leave a state column blank
        if not str(base.get(k, '')).strip(): base[k] = 'UNKNOWN (not assessed for this row)'
    rows.append(base)

# ---------------------------------------------------------------- production install facts (owner-run, dated)
INSTALLED = {  # draft id -> (date, source)
    '10': 'Dec 2', '21': 'Dec 2', '17': 'Dec 2', '76': 'Dec 2', '19': 'Dec 2', '27': 'Dec 2', '78': 'Dec 2', '80': 'Dec 2',
    '72': 'Nov 27', '50': 'Nov 27', '74': 'Nov 27', '68': 'Nov 26', '70': 'Nov 26'}
OWNER_SCREEN_NOT_INSTALLED = {'46', '32', '42', '40', '54', '62', '64', '48'}   # Dec 29 owner-read screen, plus "several other steps"
ownerscreen_on = {'he_backups_page', 'he_launch_page', 'he_order_slips', 'he_real_profit', 'he_invoice_preview'}

def installed_for(ids):
    if not ids: return 'n/a (no database step named)'
    out = []
    for i in ids:
        if i in INSTALLED: out.append('drafts/%s INSTALLED %s (production change log, owner-run)' % (i, INSTALLED[i]))
        elif i in OWNER_SCREEN_NOT_INSTALLED: out.append('drafts/%s NOT INSTALLED (owner screen Dec 29)' % i)
        else: out.append('drafts/%s not in the production change log (as of Dec 2 log): treat as NOT INSTALLED; owner check needed' % i)
    return '; '.join(out)

# ---------------------------------------------------------------- tier P: pages
html = read('owner-login.html')
cfg = read('assets/app/he-config.js')
import html as _html
sections = []
for mm in re.finditer(r'<section class="panel[^"]*" id="(\w+)">(?=(.{0,500}))', html, re.S):
    h2 = re.search(r'<h2[^>]*>([^<]+)</h2>', mm.group(2))
    title = _html.unescape(h2.group(1).strip()) if h2 else re.sub(r'(?<!^)(?=[A-Z])', ' ', mm.group(1).replace('Panel', '')).title() + ' (panel filled in by its module; name derived from its id)'
    sections.append((mm.group(1), title))
PREFIX_SWITCH = [('sales', 'he_sales_growth'), ('mcc', 'he_marketing_cc'), ('ca', 'he_customer_accounts'), ('wp', 'he_wholesale_portal'), ('storeCampaigns', 'he_store_campaigns'),
                 ('customerEmails', 'he_customer_emails'), ('contentHelper', 'he_content_helper'), ('reviews', 'he_review_inbox'), ('people', 'he_people_page'), ('launch', 'he_launch_page'), ('backups', 'he_backups_page')]
labels = dict(re.findall(r"\{ id: '(\w+Panel)', label: '([^']+)'", cfg))
groups = {}
cur = None
for line in cfg.split('\n'):
    m = re.search(r"\{ label: '([^']+)', color:", line)
    if m: cur = m.group(1)
    m = re.search(r"\{ id: '(\w+Panel)', label: '([^']+)' \}", line)
    if m and cur: groups.setdefault(m.group(1), cur)
gated = {}
for m in re.finditer(r"if \((\w+)\(\)\)[^;\n]*pages\.push\(\{ id: '(\w+)', label: '([^']+)'", cfg):
    gated[m.group(2)] = (m.group(1), m.group(3))
fn2key = dict(re.findall(r"function (\w+On)\(\)\s*\{\s*try \{ return [^;]*getItem\('(he_\w+)'\)", cfg))
menu_mod = None
page_rows = {}
seen = set()
n = 0
for sid, title in sections:
    if sid in seen: continue
    seen.add(sid); n += 1
    g = groups.get(sid, '')
    sw = ''
    if sid in gated: sw = fn2key.get(gated[sid][0], gated[sid][0])
    else:
        for pre, key in PREFIX_SWITCH:
            if re.match(r'^%s[A-Z]' % pre, sid) or sid == pre + 'Panel': sw = key; break
    in_menu = ('sidebar group "%s"' % g) if g else ('menu entry added only when its switch is on (%s)' % sw if sw else 'not a menu entry (opened from another page, a tab, or search)')
    add(id='P-%03d' % n, tier='page', name=title.strip() + ' (' + sid + ')', cls=('D' if sid.startswith(('sales', 'mcc', 'ca', 'wp')) and re.match(r'^(sales|mcc|ca|wp)[A-Z]', sid) else 'A'),
        purpose='Page/section "%s" in owner-login.html.' % title.strip(),
        reach='Sidebar: %s. Search box and palette find it by name. Direct link: owner-login.html#page=%s. Go-to key: see H-004 (only some pages).' % (in_menu, sid),
        roles_enforcement='Page is shown to any signed-in dashboard user; what a role can READ or WRITE is decided by database row rules (see ROLE_PERMISSION_MATRIX.md); production policy bodies UNVERIFIED (Query D never run). Some pages add a page-side owner/administrator check (convenience only).',
        data='see tables/RPC rows (T-*) and page loader in owner-login-app.js (PAGE_LOADERS)',
        switch=sw or 'none (always present)', switch_scope=('shared across devices via shared_settings (installed Nov 27) with browser fallback' if sw else 'n/a'),
        persistence='page state: last page remembered per browser (he_last_page)', external_effects='none from the page itself unless stated on its row',
        impl_state='A: on main (code), gated page' if sw else 'A: on main (code)', installed_state='n/a (static page code); data features may need database steps',
        enabled_state=('switch OFF by default; Dec 29 owner screen: ON for %s' % sw if sw in ownerscreen_on else ('switch OFF by default; current state UNKNOWN' if sw else 'present for every signed-in user')),
        tested_state='see tests column', used_state='UNKNOWN unless stated by owner (PROJECT_RECORD live checks)',
        evidence='owner-login.html section#%s; assets/app/he-config.js SIDEBAR_GROUPS' % sid,
        tests=', '.join(sorted(k for k, v in specs.items() if sid in v)[:5]), docs='', branch_commit='main %s' % MAIN_SHA, confidence='verified in repo (code); live state unknown')
    page_rows[sid] = title

# ---------------------------------------------------------------- tier S: switches
fl_pat = re.compile(r"\{ key: '(he_\w+)', name: '([^']+)', where: '([^']*)', what: '((?:[^'\\]|\\.)*)'")
fl = fl_pat.findall(cfg)
s = 0
for key, name, where, what in fl:
    s += 1
    everyone = key in re.findall(r"'(he_\w+)'", re.search(r'SWITCH_EVERYONE = Object.freeze\(\[(.*?)\]\)', cfg, re.S).group(1))
    add(id='S-%03d' % s, tier='switch', name='Preview switch: %s (%s)' % (name, key), cls='D' if re.search(r'Example data|made-up|simulated|preview', what, re.I) else 'A',
        purpose=what.replace("\\'", "'"), reach='Feature Flags page (preview section), then: %s' % where,
        roles_enforcement='Switch can be changed by owner and administrators (shared settings); %s' % ('every employee can SEE the feature when on' if everyone else 'feature shown to owner and administrators only'),
        data='shared_settings (key per switch) when drafts/50 is read; browser localStorage fallback', switch=key,
        switch_scope='shared across devices (database, drafts/50 INSTALLED Nov 27) with browser fallback; SHARED_SETTINGS_LIVE=true in he-config.js',
        persistence='saved in the database for every device; falls back to this browser if the table cannot be read', external_effects='none (previews never send, price, publish or move money; per he-config comments)',
        impl_state='A: on main (code)', installed_state='n/a (page code)', enabled_state=('ON in the owner view on Dec 29 [OWNER SCREEN]' if key in ownerscreen_on else 'default OFF; current state UNKNOWN'),
        tested_state='see tests', used_state='UNKNOWN', evidence='assets/app/he-config.js (flag list); Feature Flags page',
        tests=', '.join(sorted(k for k, v in specs.items() if key in v)[:5]), branch_commit='main %s' % MAIN_SHA, confidence='verified in repo; live value unknown except 5 owner-screen items')
rs = read('assets/views/he-record-switches.js')
for m in re.finditer(r"\{ key: '(he_\w+)', launch: (true|false), name: '([^']+)', where: '([^']*)', draft: '([^']*)', probe: '(\w+)'", rs):
    key, launch, name, where, draft, probe = m.groups(); s += 1
    ids = re.findall(r'drafts/(\d+)', draft)
    add(id='S-%03d' % s, tier='switch', name='Record switch: %s (%s)' % (name, key), cls='C', purpose='A feature that saves real records; needs its database step first.',
        reach='Feature Flags page, section "features that save real records" (owner and administrators). Where used: %s' % where,
        roles_enforcement='Switch: owner and administrators. Writes: enforced by the database step\'s own row rules (not by the switch).', data='table probe: %s' % probe,
        dependencies=draft, switch=key, switch_scope='shared across devices (drafts/50) with browser fallback', persistence='database',
        impl_state='C: coded draft + page code; page code on main', installed_state=installed_for(ids), enabled_state='default OFF; current UNKNOWN (Dec 29 owner screen: stock per order installed but OFF)',
        tested_state='local throwaway-database tests (docs/ops/sql/local-test); not run on production', used_state='NOT USED in production (switch off)',
        evidence='assets/views/he-record-switches.js; docs/ops/sql/drafts/', branch_commit='main %s' % MAIN_SHA, confidence='verified in repo; install state from change log + owner screen',
        external_effects='none; writes records only once enabled and installed' + ('; launch-required (counted by the Ready to launch panel)' if launch == 'true' else ''))
for k in re.findall(r"'(stock_fn_\w+|[a-z_]*stock[a-z_]*_fn)'", cfg)[:0]: pass

# ---------------------------------------------------------------- tier M: modules (every JS file)
header_re = re.compile(r'^(?://[^\n]*\n)+', re.M)
js_files = sorted(set([f for f in on_main if f.startswith('assets/') and f.endswith('.js')] + [f for f in batch_changed if f.startswith('assets/') and f.endswith('.js')]))
pack_only = sorted(f for f in pack_tree if f.startswith('assets/') and f.endswith('.js') and f not in on_main)
m_i = 0
cfg_all = cfg + read('assets/owner-login-app.js')
def header_of(text):
    m = re.match(r'(?:\s*/\*.*?\*/\s*)?((?://[^\n]*\n)+)', text, re.S)
    if not m: return ''
    lines = [l.lstrip('/ ').strip() for l in m.group(1).split('\n') if l.strip()]
    return ' '.join(lines)[:420]
for f in js_files + pack_only:
    m_i += 1
    is_pack = f in pack_only
    text = read(f) if not is_pack else git('show', '%s:%s' % (PACK_BRANCH, f), repo=MAIN_REPO)
    head = header_of(text)
    base = os.path.basename(f)[:-3]
    mock = bool(re.search(r'made-up|mock|synthetic|simulat|preview|example data|PROPOSED', head, re.I)) or '/marketing/' in f or '/he-wp-' in f
    cls = 'B' if is_pack else ('D' if mock else 'A')
    if f in batch_changed and f in on_main and not is_pack: impl = 'A: on main; modified in this local batch (B)'
    elif is_pack: impl = 'B: built locally, unpushed (branch %s)' % PACK_BRANCH
    else: impl = ('D: preview/mock module on main' if mock else 'A: on main')
    drafts = sorted(set(re.findall(r'drafts/(\d+)', head + text[:6000])))
    t = sorted(k for k, v in specs.items() if base in v or f in v)
    d = sorted(k for k, v in docs.items() if base in v)
    add(id='M-%03d' % m_i, tier='module', name=f, cls=cls, purpose=head or '(no header comment; see file)',
        reach='Loaded by %s' % ('owner-login.html' if ('assets/' + os.path.basename(f)) in html or f in html else 'another page or by owner-login-app.js (see file)'),
        roles_enforcement='Pure code: enforcement is by the database rows it is handed to (see T rows) and by the app that calls it',
        data=', '.join(sorted(set(re.findall(r"\.from\('(\w+)'\)", text)))[:8]) or 'none directly (pure)' if not re.search(r"\.rpc\(", text) else ', '.join(sorted(set(re.findall(r"\.from\('(\w+)'\)", text)))[:6] + ['rpc:' + x for x in sorted(set(re.findall(r"\.rpc\('(\w+)'", text)))[:6]]),
        dependencies=('database steps named in header: ' + ', '.join('drafts/' + x for x in drafts)) if drafts else '', switch='see Feature Flags / switch rows (best effort, not linked automatically)',
        switch_scope='see S rows', persistence='per its page', external_effects='sends nothing unless its header says so; see X rows',
        impl_state=impl, installed_state=installed_for(drafts) if drafts else 'n/a (code only)', enabled_state='depends on its switch (see S rows); default OFF for previews',
        tested_state=('%d spec file(s) mention it' % len(t)) if t else 'no spec mentions this file name (may be tested through the page)', used_state='UNKNOWN',
        evidence=f, tests=', '.join(t[:4]), docs=', '.join(d[:3]), branch_commit=('%s %s' % (PACK_BRANCH, git('rev-parse', '--short', PACK_BRANCH, repo=MAIN_REPO).strip())) if is_pack else ('%s %s' % (BRANCH, HEAD) if f in batch_changed else 'main %s' % MAIN_SHA),
        confidence='purpose from file header (verified in repo); live state unknown')

# ---------------------------------------------------------------- tier D: SQL drafts
man = json.load(open(os.path.join(ROOT, 'docs/ops/sql/MANIFEST.json')))
for c in man['changes']:
    did = c['id']; is_rb = c['class'] == 'ROLLBACK'
    add(id='D-%s%s' % ('R' if is_rb else '', did), tier='sql', name=c['file'], cls='C',
        purpose=(c.get('effect') or ('Rollback of drafts/%s' % c.get('rollbackOf', ''))) [:420], reach='Owner pastes it in the database console after written approval (never run by Claude); not reachable from the dashboard',
        roles_enforcement='Defines row rules / functions (SECURITY INVOKER by project rule)', data=(c.get('effect') or '')[:200], dependencies=', '.join('drafts/%s' % x for x in c.get('dependsOn', [])) or 'none',
        impl_state='C: coded draft' + (' (rollback)' if is_rb else ''), installed_state=('rollback file; not applicable' if is_rb else installed_for([did])), enabled_state='n/a (database objects)',
        tested_state='local throwaway-database tests under docs/ops/sql/local-test', used_state='see installed_state', external_effects='none', persistence='database',
        evidence='docs/ops/sql/MANIFEST.json; %s' % c['file'], tests='', docs='docs/ops/PRODUCTION_CHANGE_LOG.md' if did in INSTALLED else '', branch_commit='main %s' % MAIN_SHA,
        confidence='manifest verified in repo; install state per change log (Dec 2) and owner screen (Dec 29)', switch=c.get('step', ''))
for r in man['readonly']:
    add(id='D-RO-%s' % r['id'], tier='sql', name=r['file'], cls='A', purpose=r['purpose'], reach='Owner runs it read-only in the database console', roles_enforcement='owner; reads only',
        impl_state='A: on main (read-only query)', installed_state='n/a', enabled_state='n/a', tested_state='used to build local-test shapes', used_state=r.get('interpret', 'UNKNOWN'),
        evidence='docs/ops/sql/MANIFEST.json', branch_commit='main %s' % MAIN_SHA, confidence='verified in repo', external_effects='none')

# ---------------------------------------------------------------- tier G: operational agents (registry)
reg = []
for blk in re.split(r"\n      \{ num: ", cfg[cfg.index('const AGENT_REGISTRY'):])[1:]:
    mm = re.match(r"(\d+), name: '([^']+)', ai: (true|false)", blk)
    if not mm: continue
    dm = re.search(r"desc: ['\"](.*?)['\"],\n\s*touches: \[(.*?)\]", blk, re.S)
    reg.append((mm.group(1), mm.group(2), mm.group(3), dm.group(1) if dm else '', dm.group(2) if dm else ''))
for num, name, ai, desc, touches in reg:
    add(id='G-%02d' % int(num), tier='agent', name='Operational agent #%s: %s' % (num, name), cls='A', purpose=desc, reach='AI Agent Activity page (Customers & AI group); Home counts',
        roles_enforcement='Pause switch per agent (agent_controls); an agent\'s switch is "enforced" only where the registry says so; #2,#3,#7,#8 showed "switch NOT ENFORCED" on the Dec 29 owner screen',
        data=touches.replace("'", ''), dependencies='runs in the database (pg_cron) or GitHub Actions; see registry status text', switch='agent_controls.enabled (database)', switch_scope='shared (database)',
        persistence='database', external_effects=('Calls a paid AI model' if ai == 'true' else 'no AI cost; writes tasks/records only; sends nothing (#6 labelled dry-run, no email provider)'),
        impl_state='A: on main (registry + dashboard view); the agent code itself runs outside this repo (database jobs / backups-repo workflows: NOT ACCESSIBLE here)',
        installed_state='agent jobs live outside the repo: UNKNOWN from here except owner evidence', enabled_state='Dec 29 owner screen: #4 and #5 Enabled (real record work), #6 dry run, #2/#3/#7/#8 Unknown, #1 switch on trigger unverified, #9/#10 calculated',
        tested_state='dashboard views tested; agent logic NOT in this repo', used_state='#4/#5/#6 last runs Dec 28-29 success [OWNER SCREEN Dec 29]', evidence='assets/app/he-config.js AGENT_REGISTRY',
        branch_commit='main %s' % MAIN_SHA, confidence='registry verified in repo; live state per owner screen only')

# ---------------------------------------------------------------- tier T: tables and RPCs used by the app
alltext = ''
for f in js_files:
    alltext += '\n//FILE ' + f + '\n' + read(f)
tb = {}; rp = {}
cur_file = ''
for line in alltext.split('\n'):
    if line.startswith('//FILE '): cur_file = line[7:]; continue
    for m in re.finditer(r"\.from\('(\w+)'\)", line): tb.setdefault(m.group(1), set()).add(cur_file)
    for m in re.finditer(r"\.rpc\('(\w+)'", line): rp.setdefault(m.group(1), set()).add(cur_file)
t_i = 0
for name in sorted(tb):
    t_i += 1
    add(id='T-%03d' % t_i, tier='table', name='table: %s' % name, cls='A', purpose='Database table the dashboard reads or writes.', reach='Used by: ' + ', '.join(sorted(tb[name])[:5]),
        roles_enforcement='Row rules in the database decide. Local model: see docs/ops/sql/local-test/01_REAL_SHAPE_schema_for_local_tests.sql; production policies UNVERIFIED until Query D',
        data=name, impl_state='A: on main (client code)', installed_state='table existence UNKNOWN from here (Query A of Oct 5 exported the shapes); installed drafts add some', enabled_state='n/a', tested_state='mock backend in tests/helpers/mock-supabase.js',
        used_state='UNKNOWN', evidence=', '.join(sorted(tb[name])[:3]), branch_commit='main %s' % MAIN_SHA, confidence='verified in repo (code search); production state unknown')
for name in sorted(rp):
    t_i += 1
    add(id='T-%03d' % t_i, tier='rpc', name='database function: %s()' % name, cls='A', purpose='Database function the dashboard calls.', reach='Used by: ' + ', '.join(sorted(rp[name])[:5]),
        roles_enforcement='Function-level checks in the database (SECURITY INVOKER by project rule); definitions of older functions are not all in the repo', data=name,
        impl_state='A: on main (client code)', installed_state='UNKNOWN from here unless created by an installed draft', enabled_state='n/a', tested_state='mock backend in tests', used_state='UNKNOWN',
        evidence=', '.join(sorted(rp[name])[:3]), branch_commit='main %s' % MAIN_SHA, confidence='verified in repo (code search); production state unknown')

# ---------------------------------------------------------------- curated rows (hidden / cross-cutting / decisions / external)
for r in curated.ROWS(dict(main=MAIN_SHA, head=HEAD, branch=BRANCH, pack=PACK_BRANCH)):
    add(**r)

# ---------------------------------------------------------------- write outputs
cols = list(rows[0].keys())
_ids = {r['id'] for r in rows}
for _r in CARRIED:
    if _r['id'] not in _ids: rows.append(_r)
with open(os.path.join(HERE, 'function_matrix.json'), 'w') as f:
    json.dump({'evidence_date': EVIDENCE_DATE, 'repo_head': HEAD, 'branch': BRANCH, 'origin_main': MAIN_SHA, 'rows': rows}, f, indent=1, ensure_ascii=False)
with open(os.path.join(HERE, 'function_matrix.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=cols); w.writeheader(); [w.writerow(r) for r in rows]

tiers = [('page', 'Pages and sections'), ('curated', 'Hidden and cross-cutting functions'), ('switch', 'Switches'), ('module', 'Code modules (every JavaScript file)'),
         ('agent', 'Operational agents'), ('sql', 'Database drafts and read-only queries'), ('table', 'Database tables the code touches'), ('rpc', 'Database functions the code calls'),
         ('external', 'Integrations, external services and separate systems'), ('decision', 'Decisions, plans and records (not code)')]
with open(os.path.join(HERE, 'FUNCTION_CATALOG.md'), 'w') as f:
    f.write('# Function catalog (generated %s from commit %s on branch %s; origin/main %s)\n\n' % (EVIDENCE_DATE, HEAD, BRANCH, MAIN_SHA))
    f.write('Generated by `docs/handoff/build_catalog.py`. The same rows, with every column, are in `function_matrix.csv` and `function_matrix.json`. Hand-written rows are in `curated.py`. **Class letters:** A live/main code, B built locally unpushed, C coded draft not installed, D mock/demo/preview, E approved plan not built, F proposed idea, G deprecated/superseded, H chat-only or not transferred. Installed, enabled, tested and used are separate: read them separately.\n\n')
    f.write('Row counts: ' + ', '.join('%s %d' % (t, sum(1 for r in rows if r['tier'] == t)) for t, _ in tiers) + '. Total %d.\n\n' % len(rows))
    for t, title in tiers:
        rs_ = [r for r in rows if r['tier'] == t]
        if not rs_: continue
        f.write('## %s (%d)\n\n' % (title, len(rs_)))
        for r in rs_:
            if t in ('module', 'sql', 'table', 'rpc', 'switch'):   # compact: the full columns are in the CSV/JSON
                f.write('- **%s** [%s] %s: %s | impl: %s | installed: %s | enabled: %s | tests: %s\n' % (r['id'], r['cls'], r['name'], (r['purpose'] or '')[:200].replace('\n', ' '), r['impl_state'][:70], r['installed_state'][:90], r['enabled_state'][:70], (r['tests'] or 'none named')[:80]))
                continue
            f.write('### %s %s [%s]\n' % (r['id'], r['name'], r['cls']))
            for k, label in [('purpose', 'Purpose'), ('example', 'Example'), ('reach', 'How to reach'), ('roles_enforcement', 'Roles and enforcement'), ('data', 'Data'), ('dependencies', 'Depends on'),
                             ('switch', 'Switch'), ('switch_scope', 'Switch scope'), ('persistence', 'Persistence'), ('external_effects', 'Outside effects / cost'), ('impl_state', 'Implementation'),
                             ('installed_state', 'Installed'), ('enabled_state', 'Enabled'), ('tested_state', 'Tested'), ('used_state', 'Used'), ('evidence', 'Evidence'), ('tests', 'Tests'), ('docs', 'Docs'),
                             ('branch_commit', 'Branch/commit'), ('confidence', 'Confidence')]:
                if r.get(k): f.write('- **%s:** %s\n' % (label, str(r[k]).replace('\n', ' ')))
        f.write('\n')

# ---------------------------------------------------------------- branch map
with open(os.path.join(HERE, 'BRANCH_MAP.md'), 'w') as f:
    f.write('# Branch, worktree and commit map (generated %s)\n\nRead-only. Nothing was merged, deleted or reset. "Ahead" counts commits not reachable from origin/main; squash-merged branches still show as ahead, so an open-PR list (none open on %s) is the real test.\n\n' % (EVIDENCE_DATE, EVIDENCE_DATE))
    f.write('## Worktrees\n\n```\n' + git('worktree', 'list', repo=MAIN_REPO) + '```\n\n')
    if not PACK_PRESENT:
        f.write('## NOT PRESENT: `%s`\n\nThe local branch `%s` (20 commits, tip d8e23072 when last seen, never pushed) was **lost with the earlier cloud container** (Dec 30). It exists nowhere this workspace can reach. %d catalog rows that came from it are carried over unchanged from the Dec 29 catalog (`branch_commit` starts with the branch name); they cannot be regenerated. The owner holds copies of the handoff bundles that describe it.\n\n' % (PACK_BRANCH, PACK_BRANCH, len(CARRIED)))
    f.write('## Local branches (%s)\n\n| Branch | Tip | Date | Ahead of origin/main | Subject |\n|---|---|---|---|---|\n' % MAIN_REPO.split('/')[-1])
    for b in git('for-each-ref', '--format=%(refname:short)', 'refs/heads', repo=MAIN_REPO).split():
        tip = git('log', '-1', '--format=%h|%ad|%s', '--date=short', b, repo=MAIN_REPO).strip().split('|', 2)
        ahead = git('rev-list', '--count', 'origin/main..%s' % b, repo=MAIN_REPO).strip()
        f.write('| %s | %s | %s | %s | %s |\n' % (b, tip[0], tip[1], ahead, tip[2].replace('|', '/')[:90]))
    nrem = len([x for x in git('for-each-ref', '--format=%(refname:short)', 'refs/remotes', repo=MAIN_REPO).split() if x])
    f.write('\nRemote-tracking branches: %d (old pull-request branches; not individually listed). origin/main = %s.\n' % (nrem, MAIN_SHA))

# ---------------------------------------------------------------- counts block for START_HERE.md (generated; one source of truth)
import collections
def counts_block():
    tier = collections.Counter(r['tier'] for r in rows)
    cls = collections.Counter(r['cls'] for r in rows)
    pg = [r for r in rows if r['tier'] == 'page']
    pg_a = [r for r in pg if r['cls'] == 'A']; pg_d = [r for r in pg if r['cls'] == 'D']
    always = [r for r in pg_a if r['switch'].startswith('none')]
    gated_a = [r for r in pg_a if not r['switch'].startswith('none')]
    bysw = collections.Counter(r['switch'] for r in pg_d)
    html_pages = sorted(f for f in os.listdir(ROOT) if f.endswith('.html'))
    js_files = tier['module']
    L = []
    L.append('Generated by `build_catalog.py` from `function_matrix.json`; do not edit by hand. **%d rows in total.**' % len(rows))
    L.append('')
    L.append('| Tier (row ids) | Rows | What a row is |')
    L.append('|---|---|---|')
    names = [('page', 'P-', 'a page section (panel) in owner-login.html: a screen'), ('switch', 'S-', 'a feature switch'), ('curated', 'H-', 'a hand-written hidden or cross-cutting function'),
             ('module', 'M-', 'one JavaScript file under assets/ (a file, not a screen)'), ('agent', 'G-', 'an operational agent'), ('sql', 'D-', 'a database draft, rollback or read-only query (a file)'),
             ('table', 'T-', 'a database table the code touches'), ('rpc', 'T-', 'a database function the code calls'), ('external', 'X-', 'an outside system or boundary'),
             ('decision', 'Z-/K-', 'a decision, contradiction, correction or evidence note (not code)')]
    for t, pre, what in names: L.append('| %s (`%s`) | %d | %s |' % (t, pre, tier[t], what))
    L.append('')
    L.append('**Files versus screens (they are different counts):** %d JavaScript files; %d static pages (%s); %d database files; and **%d page sections (screens) in owner-login.html**.' % (js_files, len(html_pages), ', '.join(html_pages), tier['sql'], len(pg)))
    L.append('')
    L.append('**The %d screens:** %d working pages (class A) = %d always present + %d that appear only when their switch is on (%s); and %d preview or mock panels (class D) that appear only when their switch is on and show made-up data: %s.' % (
        len(pg), len(pg_a), len(always), len(gated_a), ', '.join(sorted(r['switch'] for r in gated_a)), len(pg_d), '; '.join('%s %d' % (k, v) for k, v in bysw.most_common())))
    L.append('')
    L.append('**Menu lines are a third count:** the full menu lists 30 pages in 8 groups; the default compact menu ("1. A little shorter") shows 16 lines (17 when the Ready to launch page is on, as on the owner\'s Dec 29 screen); the local "Two-person daily" menu (organised Dec 31) shows 24 lines (6 daily + 18 in four folded groups), 26 when Backups & Printouts and People are on; the earlier version is "4a" (15 lines).')
    L.append('')
    L.append('**Class letters (a row\'s own state, not a screen count):** ' + ', '.join('%s %d' % (k, cls[k]) for k in sorted(cls)) + '. A = live/main code, B = built locally, C = coded draft not installed, D = mock/preview, E = approved plan not built, F = proposed idea, G = superseded, declined or evidence note, H = chat-only or not transferred, none = looked for and not found. Totals by class and by tier add up to the same %d rows.' % len(rows))
    return '\n'.join(L)
sh = os.path.join(HERE, 'START_HERE.md')
if os.path.exists(sh):
    t = open(sh).read()
    if '<!-- BEGIN COUNTS -->' in t:
        a = t.index('<!-- BEGIN COUNTS -->') + len('<!-- BEGIN COUNTS -->'); b = t.index('<!-- END COUNTS -->')
        t = t[:a] + '\n' + counts_block() + '\n' + t[b:]
        open(sh, 'w').write(t)

print('rows', len(rows))
