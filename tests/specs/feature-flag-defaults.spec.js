// Guard for a production trap found in the Dec 2 read-only look and the Dec 4 audit: in production a NEW row in feature_flags
// defaults to enabled = TRUE (the local copy defaults to false). So every database draft that adds a switch must say
// enabled = false explicitly, or the new feature would switch itself on the moment the draft is installed.
// This reads the drafts (never a database) and fails when a draft inserts a switch without an explicit OFF, or turns one ON.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });

const DIR = path.join(__dirname, '..', '..', 'docs', 'ops', 'sql', 'drafts');
const strip = (sql) => sql.replace(/--[^\n]*/g, '').replace(/'(?:[^']|'')*'/g, "''");   // comments and quoted text out: only words and columns remain

// Returns the problems found in one draft's SQL text.
function flagProblems(sqlText) {
  const problems = [];
  const sql = strip(sqlText);
  const re = /insert\s+into\s+(?:public\.)?feature_flags\s*\(([^)]*)\)([\s\S]*?);/gi;
  let m;
  while ((m = re.exec(sql))) {
    const cols = m[1].split(',').map(s => s.trim().toLowerCase());
    if (!cols.includes('enabled')) problems.push('an insert into feature_flags does not name the enabled column (production would default it to ON)');
    else {
      const body = m[2];
      if (!/\bfalse\b/i.test(body)) problems.push('an insert into feature_flags never says false');
      if (/\btrue\b/i.test(body)) problems.push('an insert into feature_flags says true');
    }
  }
  if (/insert\s+into\s+(?:public\.)?feature_flags\b(?!\s*\()/i.test(sql)) problems.push('an insert into feature_flags has no column list');
  if (/update\s+(?:public\.)?feature_flags\b[^;]*\benabled\s*=\s*true\b/i.test(sql)) problems.push('an update turns a switch ON');
  return problems;
}

test('every database draft adds its switches OFF explicitly and never turns one ON', () => {
  const files = fs.readdirSync(DIR).filter(f => f.endsWith('.sql') && !/rollback/i.test(f));
  expect(files.length).toBeGreaterThan(30);
  let checked = 0;
  for (const f of files) {
    const text = fs.readFileSync(path.join(DIR, f), 'utf8');
    if (!/feature_flags/i.test(text)) continue;
    checked++;
    expect(flagProblems(text), f).toEqual([]);
  }
  expect(checked, 'the guard saw the drafts that touch feature_flags').toBeGreaterThanOrEqual(3);
});

test('the guard itself catches the mistakes it exists for', () => {
  const good = "insert into public.feature_flags (flag_key, label, description, enabled) select 'x', 'X', 'a true story', false where not exists (select 1);";
  expect(flagProblems(good)).toEqual([]);
  expect(flagProblems("insert into public.feature_flags (flag_key, label) values ('x', 'X');").join()).toMatch(/does not name the enabled/);
  expect(flagProblems("insert into feature_flags (flag_key, label, description, enabled) values ('x', 'X', 'd', true);").join()).toMatch(/says true/);
  expect(flagProblems("insert into feature_flags values ('x', 'X');").join()).toMatch(/no column list/);
  expect(flagProblems("update public.feature_flags set enabled = true where flag_key = 'x';").join()).toMatch(/turns a switch ON/);
  expect(flagProblems("-- insert into feature_flags (a) values (1);\nselect 1;")).toEqual([]);   // a comment is not a statement
});
