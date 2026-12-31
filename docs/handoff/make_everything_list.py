#!/usr/bin/env python3
"""Builds ONE plain-English file listing everything the Health Endeavors dashboard does, is planned to do, and has not finished.
Run from the repository root:  python3 docs/handoff/make_everything_list.py
Reads: docs/handoff/function_matrix.json (the catalog), owner-login.html (screen lead texts), docs/ops/sql/MANIFEST.json (draft titles),
docs/ops/OWNER_OUTSTANDING_AND_CONTINUATION_2026-12-31.md (open questions). Writes: docs/handoff/EVERYTHING_THE_DASHBOARD_DOES_AND_PLANS.md
Contains no secret, no confidential figure, no customer data (the catalog is redacted)."""
import json, re, collections, subprocess, datetime, os
ROOT = os.getcwd()
rows = json.load(open('docs/handoff/function_matrix.json'))['rows']
man = json.load(open('docs/ops/sql/MANIFEST.json'))['changes']
html = open('owner-login.html').read()
head = subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True).stdout.strip()
by = collections.defaultdict(list)
for r in rows: by[r['tier']].append(r)
def clean(t, n=330):
    t = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', t or '')).strip()
    return t if len(t) <= n else t[:n].rsplit(' ', 1)[0] + ' ...'
lead = {}
for sid, body in re.findall(r'<section class="panel"[^>]*id="([A-Za-z0-9_]+)"[^>]*>(.*?)</section>', html, re.S):
    h2 = re.search(r'<h2[^>]*>(.*?)</h2>', body, re.S); p = re.search(r'<p class="hint[^"]*"[^>]*>(.*?)</p>', body, re.S)
    lead[sid] = (clean(h2.group(1), 90) if h2 else sid, clean(p.group(1), 300) if p else '')
out = []; w = out.append
w('# Everything the Health Endeavors dashboard does, is planned to do, and has not finished\n')
w('Snapshot: Dec 31, 2026 · repository commit `%s` (branch `claude/ops-first-batch`, built on public `main` `9505124d`; nothing merged) · written for the owner, and for pasting into another AI assistant (for example ChatGPT) so it knows the whole picture.\n' % head)
w('**How to read this.** Every item says what state it is in. The words mean exactly this:\n')
w('- **WORKING (tested)**: the code exists and has automatic tests against made-up data. It is NOT the same as "live and verified in production": a lot of it sits behind switches that are OFF.\n- **BUILT LOCALLY, NOT MERGED**: tested on the development branch only; not on the live site.\n- **DRAFT, NOT INSTALLED**: a database change written and tested on a local model, waiting for the owner\'s approval to be run in the live database.\n- **PREVIEW / MOCK**: a screen with made-up data to show the idea; it does nothing real.\n- **PLANNED / NOT BUILT**: decided or wanted, no code yet.\n- **MISSING / LOST**: should exist and does not, or was lost.\n- **DEFERRED**: deliberately put off by the owner.\n')
w('## 0. The business and the rules (for any assistant reading this)\n')
w('- Health Endeavors sells skincare through a Shopify store (**not set up yet**: store, payments, shipping and tax have not started) and by hand (wholesale, in person). The dashboard is the owner\'s private internal tool: a set of static web pages on GitHub Pages talking to a production Supabase database (public sign-in key plus the signed-in person\'s session; the database\'s row-level security protects the data).\n- Two people will use it in the first month: the **owner** (Stas, no coding background, sole approver) and a **partner** (an Administrator account with almost owner rights, but she cannot shut the system down, demote or lock out the owner, and she sees employees\' changes but not the owner\'s; reported done in production Nov 25, not re-verified).\n- Lab and partner facts (filling date of sellable bottles, SKU, final ingredient list) are expected **after Jan 3, 2027**. That is **not a launch date**.\n- Standing rules: no production access by the assistant, no secrets in files or chat, no sends to customers, no merge or deploy without the owner, no history rewrite, no visibility change, synthetic data only, **confidential selling figures never in the repository**, English only, no lot numbers for now. Shopify Order Sync stays OFF.\n- Nothing on this list is live because it is on this list.\n')
cnt = collections.Counter(r['cls'] for r in rows)
w('Catalog size: %d rows (%d screens, %d feature switches, %d agents, %d hidden or cross-cutting functions, %d JavaScript files, %d database files, %d tables, %d database functions, %d outside systems, %d decisions and corrections). The full machine-readable list with every column is `docs/handoff/function_matrix.csv` / `.json`.\n' % (len(rows), len(by['page']), len(by['switch']), len(by['agent']), len(by['curated']), len(by['module']), len(by['sql']), len(by['table']), len(by['rpc']), len(by['external']), len(by['decision'])))
# ---- 1 daily use
w('## 1. What the two people do every day (the first-week route, as tested)\n')
w('1. Sign in; choose the menu **4. Two-person daily** (Feature Flags, then Menu).\n2. **Orders & Revenue → New order**: type a paid sale (wholesale, in person, or "Shopify (by hand)" with its short Shopify number) on the manual order page.\n3. **Stock per order**: Select order, Find the order, Take (press twice). The list shows a Stock column (Taken / Not taken yet / Given back / Partly taken / Cannot verify). Built locally Dec 31, not merged.\n4. Pack and ship (packing slips only when that switch is on; labels come from Shopify).\n5. **Money and status check** once a day against Shopify: leave orders as they are; write a reminder on Home for every cancelled, refunded or newly paid order; a cancellation or refund is **not** evidence that bottles came back.\n6. **Returns** (own menu line): log a return for a whole order line, Approve, Mark Received (the page asks first if the order was never Taken or the line already came back).\n7. Check Inventory against the shelf; read Customer Inquiries; Tasks; Home checks. History: Employee Activity (and Space on a record).\n')
# ---- 2 screens
w('## 2. Screens (110 sections of the main page)\n')
def pid(r):
    m = re.search(r'\(([A-Za-z0-9_]+)\)\s*$', r['name']); return m.group(1) if m else ''
always = [r for r in by['page'] if r['cls'] == 'A' and 'gated' not in r['impl_state']]
gated = [r for r in by['page'] if r['cls'] == 'A' and 'gated' in r['impl_state']]
prev = [r for r in by['page'] if r['cls'] == 'D']
w('### 2a. Working screens, always present (%d)  [WORKING (tested)]\n' % len(always))
for r in always:
    t, p = lead.get(pid(r), (r['name'], ''))
    g = re.search(r'sidebar group "([^"]+)"', r['reach']); w('- **%s** (%s)%s: %s' % (t, pid(r), ' [menu group: %s]' % g.group(1) if g else '', p or ''))
w('\n### 2b. Working screens behind a switch or gate (%d)  [WORKING (tested), OFF until switched on]\n' % len(gated))
for r in gated: w('- **%s**' % re.sub(r' \(panel filled.*', '', r['name']))
w('\n### 2c. Preview / mock screens (%d)  [PREVIEW / MOCK: made-up data, do nothing real; deferred, no new portals]\n' % len(prev))
grp = collections.defaultdict(list)
for r in prev: grp[re.search(r'(he_[a-z_]+)', r['impl_state'] + ' ' + r['switch'] + ' ' + r['reach'] + ' ' + r['name']).group(1) if re.search(r'(he_[a-z_]+)', r['impl_state'] + ' ' + r['switch'] + ' ' + r['reach'] + ' ' + r['name']) else 'other'].append(re.sub(r' \(panel filled.*', '', r['name']))
NAMES = {'he_sales_growth': 'Sales & Growth workbench', 'he_marketing_cc': 'Marketing command center', 'he_customer_accounts': 'Customer accounts and consent', 'he_wholesale_portal': 'Wholesale portal'}
for k, v in grp.items(): w('- **%s** (%d mock screens, switch %s): %s' % (NAMES.get(k, k), len(v), k, '; '.join(v)))
# ---- 3 switches
w('\n## 3. Feature switches (%d)\n' % len(by['switch']))
w('Preview switches are saved per browser or shared across devices (shared since Nov 27), all default OFF. Record switches turn on screens that need a database step to be installed first.\n')
for r in by['switch']:
    state = 'DRAFT, NOT INSTALLED (needs its database step)' if r['cls'] == 'C' else 'PREVIEW / MOCK' if r['cls'] == 'D' else 'WORKING (tested), default OFF'
    w('- **%s** [%s]: %s' % (re.sub(r'^(Preview|Record) switch: ', '', r['name']), state, clean(r['purpose'], 220)))
# ---- 4 agents
w('\n## 4. Agents (operational agents run in the database, outside this repository; the dashboard shows and controls them)\n')
for r in by['agent']: w('- **%s**: %s Owner screen Dec 29: %s' % (r['name'], clean(r['purpose'], 220), clean(r['enabled_state'], 160)))
w('\nNo new agents are planned. Agent #6 (Customer Notification) is a **dry run**: it writes what it would email and sends nothing; no email provider is connected.\n')
# ---- 5 hidden functions
w('## 5. Cross-cutting and hidden functions (%d)\n' % len(by['curated']))
for r in by['curated']:
    tag = {'A': 'WORKING (tested)', 'B': 'BUILT LOCALLY, NOT MERGED', 'C': 'DRAFT, NOT INSTALLED', 'D': 'PREVIEW / MOCK', 'E': 'PLANNED / NOT BUILT', 'F': 'PROPOSED', 'G': 'NOTE', 'H': 'MISSING / NOT TRANSFERRED'}.get(r['cls'], r['cls'])
    w('- **%s** [%s]: %s' % (r['name'], tag, clean(r['purpose'], 240)))
# ---- 6 database
w('\n## 6. Database changes (drafts), and which are installed\n')
w('Installed in production by the owner (reported, with every switch OFF): Nov 26 to Dec 2.  Everything else is a draft waiting for approval. Each has a rollback file. Titles come from `docs/ops/sql/MANIFEST.json`.\n')
inst = {r['id'].replace('D-', ''): r for r in by['sql'] if r['id'].startswith('D-') and not r['id'].startswith('D-R')}
for c in man:
    if c.get('class') != 'PRODUCTION-CHANGE-DRAFT': continue
    r = inst.get(c['id']); st = (r['installed_state'] if r else '')
    state = 'INSTALLED in production (owner-run)' if 'INSTALLED' in st and 'NOT' not in st else 'DRAFT, NOT INSTALLED'
    w('- **drafts/%s** [%s]: %s. What it does: %s (risk %s; rollback drafts/%s)' % (c['id'], state, c.get('step', ''), clean(c.get('effect', ''), 230), c.get('risk', ''), c.get('rollback', '?')))
w('\nDraft **84** (a hand-typed Shopify copy follows Shopify, with defensive review) and **86** (the database refuses a second received return for one order line) were written this week and tested on a local model only.\n')
w('The code touches %d database tables and %d database functions (all modelled locally; the live schema was never read by the assistant).\n' % (len(by['table']), len(by['rpc'])))
# ---- 7 outside systems
w('## 7. Outside systems and boundaries\n')
for r in by['external']: w('- **%s**: %s' % (r['name'], clean(r['purpose'], 200)))
# ---- 8 unfinished
w('\n## 8. Everything NOT finished\n')
w('**Built locally, not merged (needs the owner to merge, which publishes the live dashboard):** New order link; Two-person daily menu (Returns is its own line); dated hand-set status labels; Accounting wording; Home "System details" fold; manual page "Shopify (by hand)"; Returns older-order box fit; Returns questions before doubtful restocks; Select order button; Stock column; plain New-order stock line; network wall and test guards.\n')
w('**Database drafts not installed:** see section 6 (24 of them, including 84 and 86). The People pages and partner add-employee steps need drafts 62/64 and an account helper.\n')
w('**Planned / not built or proposed:**')
for r in rows:
    if r['cls'] in ('E', 'F') and r['tier'] == 'curated': w('- **%s** [%s]: %s' % (r['name'], 'PLANNED' if r['cls'] == 'E' else 'PROPOSED', clean(r['purpose'], 260)))
w('\n**Missing (honest list):** a button that creates a Task (only reminders can be added); a control that changes an order\'s status (so the dashboard can differ from Shopify; the status update is draft 84); a Take button and stock state on each order (the Stock column and Select order are built locally); partial returns and partial-refund amounts; automatic update of a hand-typed Shopify copy; a durable review queue for orders that disagree with a hand-typed copy; lot deduction and lot prefill (deferred by decision); two-step sign-in (MFA); a batch/lot expiry watch; pause-employee-access that ends existing sessions (proposed; modelled locally).\n')
w('**Lost:** the local branch `claude/mid-jan-launch-pack` (20 never-pushed commits: 5 marketing mock engines, a Launch Readiness mock page, retailer governance engines, about 59 documents, 15 tests) did not survive a change of cloud container. **Unrecovered.** Never being pushed does not prove nothing was shared elsewhere. Its optional engines are not being rebuilt unless the owner asks.\n')
w('**Deferred by the owner:** lot numbers (not for now); wholesale payment status (undecided); preview portals and sales/marketing screens; Shopify automatic import (stays OFF until a separate approved rehearsal); a second Shopify store; voice stage 2; the public website (a separate project; its code never goes in this repository).\n')
# ---- 9 decisions
w('## 9. Decisions, corrections and evidence notes (%d)\n' % len(by['decision']))
for r in by['decision']: w('- **%s** [%s]: %s' % (r['name'], r['cls'], clean(r['purpose'], 300)))
# ---- 10 open questions
txt = open('docs/ops/OWNER_OUTSTANDING_AND_CONTINUATION_2026-12-31.md').read()
a = txt.index('## 3. Owner outstanding list'); b = txt.index('## 4. Continuation')
w('\n## 10. What is waiting on the owner (the one list)\n')
w(txt[a:b].split('\n', 1)[1].strip() + '\n')
w('## 11. If you are an assistant reading this\n')
w('Treat everything above as the current, honest state. Do not claim anything is live, installed or verified unless it says so. Do not ask the owner for passwords, keys or tokens. Do not suggest deleting orders to fix revenue or giving bottles back automatically. Keep Shopify Order Sync OFF. Ask before anything that touches production, customers or money. The authoritative sources are in the repository: `docs/handoff/START_HERE.md`, `docs/handoff/function_matrix.csv`, `docs/ops/INDEX.md`, `docs/ops/OWNER_OUTSTANDING_AND_CONTINUATION_2026-12-31.md`.\n')
open('docs/handoff/EVERYTHING_THE_DASHBOARD_DOES_AND_PLANS.md', 'w').write('\n'.join(out))
print('written', sum(len(x) for x in out), 'chars')
