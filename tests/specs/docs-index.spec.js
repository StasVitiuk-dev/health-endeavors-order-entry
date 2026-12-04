// docs/ops/INDEX.md stays truthful (Dec 4, 2026): every page it tells you to read exists and is not marked replaced, and its
// generated list of replaced pages is exactly what the pages themselves say. A new page marked SUPERSEDED/HISTORICAL/DEPRECATED
// at its top, or a curated link that goes stale, fails this test with the one command that fixes the generated part.
const { test, expect } = require('@playwright/test');
const idx = require('../tools/docs-index.js');
test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'Node-only; run once'); });

test('docs/ops/INDEX.md: curated links are live pages and the replaced-pages list is current', () => {
  expect(idx.check()).toEqual([]);
});
test('the index finds the replaced pages it should (a sample the pages themselves declare)', () => {
  const list = idx.replacedPages();
  for (const f of ['START_HERE_EXT13.md', 'CURRENT_PLATFORM_STATE_EXT9.md', 'pr-merge-order.md']) expect(list, f).toContain(f);
  for (const f of ['LAUNCH_CRITICAL_CHECKLIST.md', 'PRODUCTION_CHANGE_LOG.md']) expect(list, f + ' is current').not.toContain(f);
  expect(idx.curatedLinks('<!-- BEGIN CURATED -->\n`A.md` and `B-c.md`\n<!-- END CURATED -->')).toEqual(['A.md', 'B-c.md']);
});
