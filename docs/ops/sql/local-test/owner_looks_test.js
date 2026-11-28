#!/usr/bin/env node
// LOCAL TEST ONLY (2026-11-28). Never point this at Supabase.
// The owner's small read-only looks, taken word for word from the pages that give them, run on a throwaway
// copy of the real-shape database: the "before" looks of review items 16, 17 and 23, item 12's open question, the looks on three
// decision pages (one stock count, administrator near owner, owner protection), the two R9 looks
// (does today's import save what stock per order needs; does it change stock by itself), the
// feature_flags look of the launch plan, FIX 3's two looks at the scheduled jobs (with made-up runs) and
// the backup report look (after drafts/70, with made-up reports). Each must run without an error, inside a READ ONLY transaction
// (any write would be refused there), before any draft is installed. A page changed later with a typo
// or a column the database does not have fails here instead of on the owner's evening.
// Usage: node owner_looks_test.js -h /var/tmp/hepg -p 5499 -U postgres   (source db: he_real)
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const CONN = process.argv.slice(2);
const OPS = path.join(__dirname, '..', '..');
const SRC = 'he_real', DB = 'he_owner_looks_test';
// STAND-INS for what production has and the local copy lacks (as in the other local tests): the switches
// table (its columns are the ones the launch plan's look asks about) and Supabase's sign-in table.
const STANDIN = "create table if not exists public.feature_flags (id uuid primary key default gen_random_uuid(), flag_key text not null, label text, description text, enabled boolean not null default false);" +
  " insert into public.feature_flags (flag_key, label, enabled) values ('shopify_order_sync', 'Shopify Order Sync', false);" +
  " create schema if not exists auth; create table if not exists auth.users (id uuid primary key, email text);";
// [page, section heading it sits under, how many SQL blocks that section must give]
const LOOKS = [
  ['sql-review/ITEM_16_DRAFTS_62_64_PEOPLE_LEVELS.md', /^## Before/, 1],
  ['sql-review/ITEM_17_PEOPLE_ACCOUNTS_HELPER.md', /^## Before/, 1],
  ['sql-review/ITEM_23_STOCK_PER_ORDER.md', /^## Before running/, 1],
  ['sql-review/ITEM_12_DRAFT_54_ORDER_BATCHES.md', /^## Open question/, 1],
  ['R9_SHOPIFY_ORDERS_DESIGN.md', /^## Questions for the owner/, 2],
  ['LAUNCH_PLAN_2_WEEKS.md', /^## Launch-critical database steps/, 1],
  // decision pages whose only SQL is a read-only look (whole page)
  ['ONE_STOCK_COUNT_DECISION_2026-11-24.md', null, 1],
  ['OWNER_DECISION_2026-11-24_ADMINISTRATOR_NEAR_OWNER.md', null, 1],
  ['OWNER_PROTECTION_AND_PRIVATE_HISTORY.md', null, 2],
];
let pass = 0, fail = 0;
const psql = (db, args, input) => execFileSync('psql', CONN.concat(['-d', db, '-qtAX', '-v', 'ON_ERROR_STOP=1']).concat(args), { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });

function blocks(page, heading) {
  const t = fs.readFileSync(path.join(OPS, page), 'utf8');
  const sec = heading ? (t.split(/\n(?=## )/).find(s => heading.test(s)) || '') : t;
  return [...sec.matchAll(/```sql\n([\s\S]*?)```/g)].map(m => m[1].trim().replace(/;\s*$/, ''));
}
function runReadOnly(sql) {
  try { psql(DB, [], 'begin transaction read only;\n' + sql + ';\nrollback;\n'); return 'ok'; }
  catch (e) { return 'ERROR ' + (String(e.stderr || e.message).match(/ERROR:\s+(.*)/) || [, String(e.message)])[1]; }
}

psql('postgres', ['-c', 'drop database if exists ' + DB + ' with (force)']);
psql('postgres', ['-c', 'create database ' + DB + ' template ' + SRC]);
psql(DB, ['-c', STANDIN]);
console.log('The owner\'s read-only looks, as their pages give them (throwaway database ' + DB + ')');
for (const [page, heading, count] of LOOKS) {
  const b = blocks(page, heading);
  if (b.length !== count) { fail++; console.log('  FAIL ' + page + ': expected ' + count + ' SQL block(s) ' + (heading ? 'under ' + heading : 'on the page') + ', found ' + b.length); continue; }
  b.forEach((sql, i) => {
    const got = runReadOnly(sql);
    if (got === 'ok') { pass++; console.log('  ok   ' + page + (count > 1 ? ' (look ' + (i + 1) + ')' : '') + ': runs, reads only'); }
    else { fail++; console.log('  FAIL ' + page + (count > 1 ? ' (look ' + (i + 1) + ')' : '') + ': ' + got); }
  });
}
// FIX 3's after-checks (PRODUCTION_CHANGE_LOG.md, the 3-hour and the 26-hour look at the six scheduled jobs).
// STAND-IN for the timer's own two tables (pg_cron: only the columns the looks read), with made-up jobs:
// the six watched jobs ran 1 hour ago and succeeded, one of them also failed 2 hours ago, and one old
// run 30 hours ago failed (outside both windows), plus one job the looks do not watch.
{
  const t = fs.readFileSync(path.join(OPS, 'PRODUCTION_CHANGE_LOG.md'), 'utf8');
  const cron = [...t.matchAll(/```sql\n(-- READ-ONLY[^\n]*FIX 3[^\n]*\n[\s\S]*?)```/g)].map(m => m[1].trim().replace(/;\s*$/, ''));
  const jobs = ['check_adverse_event_deadlines', 'check_break_glass_usage', 'check_stale_privacy_deletion_requests', 'detect_unusual_activity', 'escalate_overdue_tasks', 'generate_daily_report'];
  psql(DB, ['-c', "create schema if not exists cron; create table cron.job (jobid bigint primary key, jobname text, command text);" +
    " create table cron.job_run_details (jobid bigint, status text, start_time timestamptz, return_message text);" +
    jobs.map((j, i) => " insert into cron.job values (" + (i + 1) + ", 'job-" + j + "', 'select public." + j + "()'); insert into cron.job_run_details values (" + (i + 1) + ", 'succeeded', now() - interval '1 hour', '1 row');").join('') +
    " insert into cron.job values (9, 'job-other', 'select 1'); insert into cron.job_run_details values (9, 'failed', now() - interval '1 hour', 'SYNTHETIC other');" +
    " insert into cron.job_run_details values (2, 'failed', now() - interval '2 hours', 'SYNTHETIC: permission denied'), (3, 'failed', now() - interval '30 hours', 'SYNTHETIC old');"]);
  if (cron.length !== 2) { fail++; console.log('  FAIL PRODUCTION_CHANGE_LOG.md: expected the 3-hour and the 26-hour FIX 3 looks, found ' + cron.length); }
  else cron.forEach((sql, i) => {
    const ro = runReadOnly(sql);
    let rows = [];
    try { rows = psql(DB, [], sql + ';').trim().split('\n').filter(Boolean).map(l => l.split('|')); } catch (e) { /* reported by ro */ }
    const failed = rows.filter(r => r[1] === 'failed').map(r => r[0] + ': ' + r[4]);
    const ok6 = jobs.every(j => rows.some(r => r[0] === 'job-' + j && r[1] === 'succeeded' && r[4] === ''));
    const good = ro === 'ok' && rows.length === 7 && ok6 && failed.length === 1 && failed[0] === 'job-check_break_glass_usage: SYNTHETIC: permission denied';
    if (good) { pass++; console.log('  ok   PRODUCTION_CHANGE_LOG.md (FIX 3, ' + (i ? '26-hour' : '3-hour') + ' look): reads only; the six jobs each show succeeded, the one failure in the window is named, an older one and an unwatched job are left out'); }
    else { fail++; console.log('  FAIL PRODUCTION_CHANGE_LOG.md (FIX 3 look ' + (i + 1) + '): ' + ro + '; rows ' + JSON.stringify(rows)); }
  });
}
// The backup report look (RECOVERY_AND_BACKUP_READINESS.md, "the morning after the next nightly run"): it
// reads a table drafts/70 creates, so drafts/70 is installed first; made-up reports: last night's backup
// succeeded, an older one failed, a restore test before that.
{
  const t = fs.readFileSync(path.join(OPS, 'RECOVERY_AND_BACKUP_READINESS.md'), 'utf8');
  const sql = ((t.match(/morning after the next nightly run[\s\S]*?```sql\n([\s\S]*?)```/) || [])[1] || '').trim().replace(/;\s*$/, '');
  let got;
  try {
    psql(DB, ['-f', path.join(__dirname, '..', 'drafts', '70_DRAFT_backup_reports.sql')]);
    psql(DB, ['-c', "insert into public.backup_reports (kind, finished_at, ok) values ('nightly_backup', now() - interval '6 hours', true), ('nightly_backup', now() - interval '30 hours', false), ('restore_test', now() - interval '3 days', true);"]);
    const ro = runReadOnly(sql);
    const first = sql ? psql(DB, [], sql + ';').trim().split('\n')[0].split('|') : [];
    got = ro === 'ok' && first[0] === 'nightly_backup' && first[2] === 't' ? 'ok' : ro + ' / first line ' + first.join(' | ');
  } catch (e) { got = 'ERROR ' + String(e.stderr || e.message).split('\n')[0]; }
  if (!sql) { fail++; console.log('  FAIL RECOVERY_AND_BACKUP_READINESS.md: the backup report look was not found'); }
  else if (got === 'ok') { pass++; console.log('  ok   RECOVERY_AND_BACKUP_READINESS.md (backup report, after drafts/70): reads only; its first line is last night\'s backup with true, as the page says'); }
  else { fail++; console.log('  FAIL RECOVERY_AND_BACKUP_READINESS.md (backup report): ' + got); }
}
// the check itself: a write in a look is refused, and a misspelt column is caught (planted)
const planted = [['a look that writes', "update public.products set name = name where false"], ['a misspelt column', "select count(*) filter (where o.placd_at is null) from public.orders o"]];
for (const [what, sql] of planted) {
  const got = runReadOnly(sql);
  if (/^ERROR/.test(got)) { pass++; console.log('  ok   planted: ' + what + ' is caught (' + got.slice(6, 80) + ')'); }
  else { fail++; console.log('  FAIL planted: ' + what + ' was not caught'); }
}
psql('postgres', ['-c', 'drop database if exists ' + DB + ' with (force)']);
console.log('owner looks: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
