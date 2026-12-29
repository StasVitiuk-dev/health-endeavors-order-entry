// Ops batch 1 (Dec 29): Business Continuity statuses are set by hand, so an old "Degraded" note must
// not read as a new incident and "Operational" must not read as proof. The calendar's last real sync
// is shown with a warning when it is old: an empty calendar is then NOT proof of no events.
// Synthetic data only. Nothing here changes any status.

const { test, expect, login, gotoPage } = require('../helpers/dashboard');
test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'desktop', 'wording and data logic; run once'); });

const DAY = 86400000;
const iso = (daysAgo) => new Date(Date.now() - daysAgo * DAY).toISOString();
const row = (page, id) => page.locator(`#continuityWrap .approvalRow[data-id="${id}"]`);

test.describe('manual statuses and calendar freshness', () => {
  test.beforeEach(async ({ backend }) => {
    backend.tables.service_status = [
      { id: 'svc-g', service_name: 'GitHub Actions', category: 'infra', status: 'degraded', notes: 'SYNTHETIC old note: minutes reset on the 1st', updated_at: iso(100) },
      { id: 'svc-c', service_name: 'Apple Calendar Sync', category: 'sync', status: 'operational', notes: null, updated_at: iso(99) },
    ];
    backend.tables.ai_decision_log = [];
  });

  test('every status says it was set by hand, with its date and age, and is not monitored', async ({ page, backend }) => {
    backend.tables.calendar_events = [];
    await login(page); await gotoPage(page, 'continuityPanel');
    await expect(page.locator('#continuityPanel > p.hint').first()).toContainText('set by hand and is not monitored');
    const g = row(page, 'svc-g');
    await expect(g.locator('[data-status-set]')).toContainText('Set by hand on');
    await expect(g.locator('[data-status-set]')).toContainText('Nothing checks this status automatically');
    await expect(g.locator('[data-status-set]')).toContainText(/ago/);
    await expect(g).toContainText('SYNTHETIC old note');          // the old note is kept, not hidden or cleared
  });

  test('a calendar that last synced 99 days ago is flagged stale, not healthy', async ({ page, backend }) => {
    backend.tables.calendar_events = [{ id: 'e1', event_uid: 'u1', title: 'SYNTHETIC event', start_time: iso(98), synced_at: iso(99) }];
    await login(page); await gotoPage(page, 'continuityPanel');
    const sig = row(page, 'svc-c').locator('[data-calendar-fresh]');
    await expect(sig).toHaveAttribute('data-calendar-fresh', 'stale');
    await expect(sig).toContainText('Last real sync');
    await expect(sig).toContainText('not proof that there are no events');
  });

  test('a recent sync carries no stale warning', async ({ page, backend }) => {
    backend.tables.calendar_events = [{ id: 'e1', event_uid: 'u1', title: 'SYNTHETIC event', start_time: iso(0), synced_at: iso(1) }];
    await login(page); await gotoPage(page, 'continuityPanel');
    const sig = row(page, 'svc-c').locator('[data-calendar-fresh]');
    await expect(sig).toHaveAttribute('data-calendar-fresh', 'recent');
    await expect(sig).not.toContainText('not proof');
  });

  test('no sync recorded says freshness is unknown, never healthy', async ({ page, backend }) => {
    backend.tables.calendar_events = [];
    await login(page); await gotoPage(page, 'continuityPanel');
    const sig = row(page, 'svc-c').locator('[data-calendar-fresh]');
    await expect(sig).toHaveAttribute('data-calendar-fresh', 'unknown');
    await expect(sig).toContainText('Calendar freshness is unknown');
  });
});
