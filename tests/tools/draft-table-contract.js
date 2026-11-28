#!/usr/bin/env node
// The columns the dashboard reads from tables that only the SQL drafts create, checked against those
// drafts (Nov 28). schema-contract.js compares the page with production's tables as they are today
// (Query A); a table a draft will create is not there yet, so a misspelt column on it would only show
// on the evening the owner installs it. For every .from('t') on a draft-created table, in every file
// under assets/, each column named in .select('…') and in .eq/.in/.order/… must be one the draft's
// create table (or a later draft's add column) defines. Reads files only.
// Usage: node tests/tools/draft-table-contract.js [--json]
'use strict';
const fs = require('fs');
const path = require('path');
const { parseSelect } = require('./schema-contract.js');

const ROOT = path.resolve(__dirname, '..', '..');

// { table: { file, cols: Set } } from SQL text by file name (rollback files are skipped by the caller)
function draftTables(sqlByFile) {
  const tables = {};
  for (const [file, raw] of Object.entries(sqlByFile)) {
    const t = raw.replace(/--[^\n]*/g, '');
    for (const m of t.matchAll(/create table (?:if not exists )?public\.(\w+)\s*\(([\s\S]*?)\n\s*\);/gi)) {
      const cols = new Set([...m[2].matchAll(/^\s*(\w+)\s+\w/gm)].map(x => x[1]).filter(c => !/^(constraint|primary|unique|foreign|check|exclude)$/i.test(c)));
      tables[m[1]] = { file, cols };
    }
  }
  // columns a later draft adds to a draft table
  for (const raw of Object.values(sqlByFile))
    for (const m of raw.replace(/--[^\n]*/g, '').matchAll(/alter table (?:only )?(?:if exists )?public\.(\w+)\s+add column (?:if not exists )?(\w+)/gi))
      if (tables[m[1]]) tables[m[1]].cols.add(m[2]);
  return tables;
}

// [{ file, line, table, col }] from JavaScript text by file name
function uses(jsByFile, tables) {
  const out = [];
  for (const [file, text] of Object.entries(jsByFile)) {
    // names kept in a constant: const TABLE = 'tax_rates', COLS = 'id, rate' (also in a comma list)
    const consts = {};
    for (const c of text.matchAll(/\b([A-Z][A-Z0-9_]*) = '([^'\n]*)'/g)) consts[c[1]] = c[2];
    for (const m of text.matchAll(/\.from\(\s*(?:'(\w+)'|([A-Z][A-Z0-9_]*))\s*\)/g)) {
      const table = m[1] || consts[m[2]];
      if (!table || !tables[table]) continue;
      const line = text.slice(0, m.index).split('\n').length;
      // the rest of this call chain, up to the next statement end or the next .from(
      const tail = text.slice(m.index + m[0].length, m.index + 1200).split(/;\s*\n|\n\s*\n|\.from\(/)[0];
      for (const s of tail.matchAll(/\.select\(\s*(?:'([^']*)'|([A-Z][A-Z0-9_]*))\s*[,)]/g)) {
        const sel = s[1] != null ? s[1] : consts[s[2]];
        if (sel != null) for (const c of parseSelect(sel).cols) out.push({ file, line, table, col: c });
      }
      for (const s of tail.matchAll(/\.(?:eq|neq|gt|gte|lt|lte|in|is|order|ilike|like|not)\(\s*'(\w+)'/g)) out.push({ file, line, table, col: s[1] });
    }
  }
  return out;
}

function check(tables, found) {
  const problems = found.filter(u => !tables[u.table].cols.has(u.col))
    .map(u => u.file + ':' + u.line + ' reads ' + u.table + '.' + u.col + ', but ' + tables[u.table].file + ' does not define that column');
  return { tablesUsed: [...new Set(found.map(u => u.table))].sort(), checked: found.length, problems };
}

function run(root) {
  const R = root || ROOT, D = path.join(R, 'docs', 'ops', 'sql', 'drafts');
  const sql = {};
  for (const f of fs.readdirSync(D).filter(f => /_DRAFT_.*\.sql$/.test(f) && !/rollback/i.test(f))) sql[f] = fs.readFileSync(path.join(D, f), 'utf8');
  const js = {};
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else if (/\.js$/.test(e.name)) js[path.relative(R, p)] = fs.readFileSync(p, 'utf8');
    }
  })(path.join(R, 'assets'));
  const tables = draftTables(sql);
  return Object.assign({ draftTables: Object.keys(tables).length }, check(tables, uses(js, tables)));
}

module.exports = { draftTables, uses, check, run };

if (require.main === module) {
  const r = run();
  if (process.argv.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else {
    console.log('tables the drafts create: ' + r.draftTables + '; read by the dashboard: ' + r.tablesUsed.length + '; column names checked: ' + r.checked);
    console.log(r.problems.length ? 'MISMATCH:\n  ' + r.problems.join('\n  ') : 'every column the dashboard reads is defined by its draft');
  }
  process.exit(r.problems.length ? 1 : 0);
}
