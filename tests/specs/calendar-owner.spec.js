// Calendar page as the owner sees it: Day / Week / Month views, moving
// between dates, the per-calendar filter chips and per-event notes. The
// browser clock is frozen at 10am Central on Monday, June 15, 2026. Verifies
// existing behaviour; synthetic data only (the mock answers every request).

const { test, expect, login, gotoPage, OWNER_USER } = require('../helpers/dashboard');

test.use({ timezoneId: 'America/Chicago', locale: 'en-US' });

const NOW = new Date('2026-06-15T15:00:00Z');
const EVENTS = [
  { id: 'ce-1', uid: 'uid-work', calendar_name: 'SYNTHETIC Work', summary: 'SYNTHETIC standup', location: null, starts_at: '2026-06-15T14:00:00Z', ends_at: '2026-06-15T14:30:00Z', all_day: false },
  { id: 'ce-2', uid: 'uid-home', calendar_name: 'SYNTHETIC Home', summary: 'SYNTHETIC dinner', location: 'SYNTHETIC place', starts_at: '2026-06-15T23:00:00Z', ends_at: null, all_day: false },
  { id: 'ce-3', uid: 'uid-later', calendar_name: 'SYNTHETIC Work', summary: 'SYNTHETIC review', location: null, starts_at: '2026-06-18T15:00:00Z', ends_at: null, all_day: false },
];

const lastEventQuery = backend => backend.requests.filter(r => r.table === 'calendar_events' && r.params.some(([k]) => k === 'starts_at')).pop();

test.beforeEach(async ({ page, backend }) => {
  backend.tables.calendar_events = EVENTS;
  backend.tables.calendar_notes = [];
  await page.clock.setFixedTime(NOW);
  await login(page);
  await gotoPage(page, 'calendarPanel');
  await page.locator('#calViewToggle button[data-calview="day"]').click();
  await expect(page.locator('#calBody')).toContainText('SYNTHETIC standup');
  // the events shown can still be the week's while the Day view's own reload is on its way (GitHub,
  // Nov 26: a test typed into the box just before that reload redrew it); wait for it to land
  await page.waitForLoadState('networkidle');
});

test('Day view lists today\'s events with their calendar; later days are not shown', async ({ page }) => {
  await expect(page.locator('#calBody')).toContainText('SYNTHETIC dinner');
  await expect(page.locator('#calBody')).toContainText('SYNTHETIC place');
  await expect(page.locator('#calBody')).not.toContainText('SYNTHETIC review');
});

test('Week view shows the rest of the week too, and the choice is remembered after a reload', async ({ page }) => {
  await page.locator('#calViewToggle button[data-calview="week"]').click();
  await expect(page.locator('#calBody')).toContainText('SYNTHETIC review');
  await page.reload();
  await expect(page.locator('#dash')).toBeVisible();
  await expect(page.locator('#calViewToggle button[data-calview="week"]')).not.toHaveClass(/secondary/);
});

test('Month view shows a grid with the month label; next/today move the dates asked for', async ({ page, backend }) => {
  await page.locator('#calViewToggle button[data-calview="month"]').click();
  await expect(page.locator('#calMonthLabel')).toContainText('June 2026');
  await page.click('#calNextBtn');
  await expect(page.locator('#calMonthLabel')).toContainText('July 2026');
  // The July grid starts in the last days of June or on July 1, never in early June.
  const julyFrom = () => (lastEventQuery(backend).params.find(([k, v]) => k === 'starts_at' && v.startsWith('gte.')) || [])[1];
  await expect.poll(julyFrom).toMatch(/^gte\.2026-(06-(2|3)|07-)/);
  await page.click('#calTodayBtn');
  await expect(page.locator('#calMonthLabel')).toContainText('June 2026');
});

test('a calendar chip hides and shows that calendar\'s events', async ({ page }) => {
  const chip = page.locator('#calFilters .calChipBtn', { hasText: 'SYNTHETIC Home' });
  await chip.click();
  await expect(page.locator('#calBody')).not.toContainText('SYNTHETIC dinner');
  await expect(page.locator('#calBody')).toContainText('SYNTHETIC standup');
  await chip.click();
  await expect(page.locator('#calBody')).toContainText('SYNTHETIC dinner');
});

test('a note being typed survives the calendar redrawing itself (Refresh, or the sign-in load reaching the calendar); the guard still compares with the note shown', async ({ page, backend }) => {
  backend.tables.calendar_notes = [{ event_uid: 'uid-work', note: 'SYNTHETIC first note' }];
  // a fresh load, so the saved note is shown. Wait for its notes to arrive: waiting for the
  // network to go quiet returns at once when it already was (full run on 19a4bc5, Nov 26: the
  // event was opened before the slow reload had read the note)
  const notesRead = page.waitForResponse(r => r.url().includes('/rest/v1/calendar_notes') && r.request().method() === 'GET');
  await page.locator('#calTodayBtn').click();
  await notesRead;
  // the next reload is held back until the note has been typed, then let through
  let release; const held = new Promise(r => { release = r; });
  let heldOnce = false;
  await page.route('**/rest/v1/calendar_events?*', async route => { if (!heldOnce) { heldOnce = true; await held; } await route.fallback(); });
  await page.locator('#calBody .calEvent[data-uid="uid-work"] .eTitle').click();
  const box = page.locator('.calNoteBox[data-noteuid="uid-work"]');
  await expect(box.locator('.calNoteText')).toHaveValue('SYNTHETIC first note');
  await page.locator('#refreshBtn').click();                                               // Refresh: the calendar reloads, the event stays open
  await expect.poll(() => heldOnce).toBe(true);
  await box.locator('.calNoteText').fill('SYNTHETIC first note, and bring the samples');
  await box.evaluate(el => el.setAttribute('data-test-old', '1'));
  release();
  await expect(page.locator('.calNoteBox[data-noteuid="uid-work"]:not([data-test-old])')).toHaveCount(1);   // the box was drawn again
  await expect(box.locator('.calNoteText')).toHaveValue('SYNTHETIC first note, and bring the samples');
  await expect(box.locator('.calNoteText')).toBeFocused();
  // the note was changed elsewhere meanwhile: the save is still refused, nothing is overwritten
  backend.tables.calendar_notes = [{ event_uid: 'uid-work', note: 'SYNTHETIC changed in another tab' }];
  await box.locator('.calNoteSave').click();
  await expect(page.locator('#dashError')).toContainText('changed or added somewhere else');
  expect(backend.tables.calendar_notes[0].note).toBe('SYNTHETIC changed in another tab');
  // as the message says, the refreshed calendar then shows the other version (not this text
  // again with the old guard, which refused every later save), and saving from it works
  await expect(box.locator('.calNoteText')).toHaveValue('SYNTHETIC changed in another tab');
  await box.locator('.calNoteText').fill('SYNTHETIC changed in another tab, and samples');
  await box.locator('.calNoteSave').click();
  await expect.poll(() => backend.tables.calendar_notes[0].note).toBe('SYNTHETIC changed in another tab, and samples');
});

test('notes that could not be read are said so; a missing notes table stays quiet (Nov 29)', async ({ page, backend }) => {
  backend.tables.calendar_notes = [{ event_uid: 'uid-work', note: 'SYNTHETIC first note' }];
  // a real failure: the events still show, and the page says the notes are missing
  await page.route(/\/rest\/v1\/calendar_notes\?/, (route) => route.request().method() === 'GET'
    ? route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ code: 'XX000', message: 'synthetic failure' }) })
    : route.fallback());
  await page.click('#refreshBtn');
  await expect(page.locator('#calBody')).toContainText('SYNTHETIC standup');
  await expect(page.locator('#dashError')).toContainText('Some calendar notes could not be read');
  // the notes table not installed (as the calendar allows): no message
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.evaluate(() => { const e = document.getElementById('dashError'); e.style.display = 'none'; e.textContent = ''; });
  await page.route(/\/rest\/v1\/calendar_notes\?/, (route) => route.request().method() === 'GET'
    ? route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST205', message: "Could not find the table 'public.calendar_notes' in the schema cache" }) })
    : route.fallback());
  const read = page.waitForResponse(r => r.url().includes('/rest/v1/calendar_notes') && r.request().method() === 'GET');
  await page.click('#refreshBtn');
  await read;
  await page.waitForLoadState('networkidle');
  await expect(page.locator('#calBody')).toContainText('SYNTHETIC standup');
  await expect(page.locator('#dashError')).not.toContainText('calendar notes');
});

test('saving a note on an event stores it by the event\'s id (so it survives the sync)', async ({ page, backend }) => {
  await page.locator('#calBody .calEvent[data-uid="uid-work"] .eTitle').click();
  const box = page.locator('.calNoteBox[data-noteuid="uid-work"]');
  await expect(box).toBeVisible();
  await box.locator('.calNoteText').fill('SYNTHETIC bring notes');
  await box.locator('.calNoteSave').click();
  await expect.poll(() => backend.tableWrites().filter(r => r.table === 'calendar_notes').length).toBe(1);
  const [w] = backend.tableWrites().filter(r => r.table === 'calendar_notes');
  expect(Object.keys(w.body).sort()).toEqual(['created_by', 'event_uid', 'note', 'updated_at']);
  expect(w.body).toMatchObject({ event_uid: 'uid-work', note: 'SYNTHETIC bring notes', created_by: OWNER_USER.id });
  // EXT9: a new note is a plain insert (an upsert silently replaced a note saved elsewhere).
  expect(w.method).toBe('POST');
  expect(new URLSearchParams(w.query).get('on_conflict')).toBeNull();
  // The synced events themselves are never written to.
  expect(backend.tableWrites().filter(r => r.table === 'calendar_events')).toEqual([]);
});

// EXT9: two tabs (or two people) editing the same note or event never
// silently overwrite each other.
test.describe('calendar edits made elsewhere are never overwritten', () => {
  test('a note added in another tab meanwhile: this one is refused, nothing overwritten, the text is kept in the message', async ({ page, backend }) => {
    await page.context().route(/\/rest\/v1\/calendar_notes(\?|$)/, r => r.request().method() === 'POST'
      ? r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ code: '23505', message: 'duplicate key value violates unique constraint "calendar_notes_event_uid_key"' }) })
      : r.fallback());
    await page.locator('#calBody .calEvent[data-uid="uid-work"] .eTitle').click();
    const box = page.locator('.calNoteBox[data-noteuid="uid-work"]');
    await box.locator('.calNoteText').fill('SYNTHETIC mine');
    await box.locator('.calNoteSave').click();
    await expect(page.locator('#dashError')).toContainText('changed or added somewhere else');
    await expect(page.locator('#dashError')).toContainText('SYNTHETIC mine');
  });

  test('editing an existing note only applies while it is still the text shown', async ({ page, backend }) => {
    backend.tables.calendar_notes = [{ id: 'cn-1', event_uid: 'uid-work', note: 'SYNTHETIC old note' }];
    await page.reload();
    await gotoPage(page, 'calendarPanel');
    await page.locator('#calBody .calEvent[data-uid="uid-work"] .eTitle').click();
    const box = page.locator('.calNoteBox[data-noteuid="uid-work"]');
    await expect(box.locator('.calNoteText')).toHaveValue('SYNTHETIC old note');
    await box.locator('.calNoteText').fill('SYNTHETIC edited');
    await box.locator('.calNoteSave').click();
    await expect.poll(() => backend.tableWrites().filter(r => r.table === 'calendar_notes').length).toBe(1);
    const [w] = backend.tableWrites().filter(r => r.table === 'calendar_notes');
    expect(w.method).toBe('PATCH');
    expect(w.body).toMatchObject({ note: 'SYNTHETIC edited' });
    const p = new URLSearchParams(w.query);
    expect(p.get('event_uid')).toBe('eq.uid-work');
    expect(p.get('note')).toBe('eq.SYNTHETIC old note');
  });
});

// EXT20J-post-TT: the per-calendar colours (event bar, month dot, filter swatch)
// are applied through the CSS object model from data-cal-color, hex-guarded —
// the old static .u-bg-colorforcalendar-* classes were invalid CSS (leftover
// template-literal text) and never painted anything. VISUAL CHANGE — owner
// review before merge.
test('calendar colours: event bars and filter swatches get a real background colour', async ({ page }) => {
  // Day view is already open (beforeEach). The event bar carries a hex and a painted colour.
  const bar = page.locator('#calBody .calEvent[data-uid="uid-work"] .eBar');
  await expect(bar).toHaveAttribute('data-cal-color', /^#[0-9a-fA-F]{3,8}$/);
  const barBg = await bar.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(barBg).not.toBe('rgba(0, 0, 0, 0)');
  expect(barBg).not.toBe('transparent');
  // An active (not "off") filter chip swatch is painted too.
  const swatch = page.locator('#calFilters .calChipBtn:not(.off) .swatch').first();
  await expect(swatch).toHaveAttribute('data-cal-color', /^#[0-9a-fA-F]{3,8}$/);
  const swBg = await swatch.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(swBg).not.toBe('rgba(0, 0, 0, 0)');
  // Month view: the per-event dots are painted as well.
  await page.locator('#calViewToggle button[data-calview="month"]').click();
  const dot = page.locator('#calBody .calChip .cDot').first();
  await expect(dot).toHaveAttribute('data-cal-color', /^#[0-9a-fA-F]{3,8}$/);
  const dotBg = await dot.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(dotBg).not.toBe('rgba(0, 0, 0, 0)');
});

test('calendar CSS carries no leftover template-literal residue (the old colour bug)', () => {
  const fs = require('fs');
  const path = require('path');
  const css = fs.readFileSync(path.resolve(__dirname, '..', '..', 'assets', 'owner-login.css'), 'utf8');
  expect(css).not.toContain('colorForCalendar(');
  expect(css).not.toContain("' + ");
  expect(css).not.toContain('u-bg-colorforcalendar');
});
