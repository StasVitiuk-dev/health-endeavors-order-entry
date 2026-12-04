// Wiring of the three preview subsystems into the live dashboard, each behind its own default-OFF flag:
//   he_marketing_cc (Marketing Command Center), he_customer_accounts (Customer Accounts support views), he_wholesale_portal (Wholesale Partner Portal preview).
// 1. Flags OFF (the default): no sidebar group, no link, every panel is only an inert DISABLED shell with nothing built behind it.
// 2. Flag ON: the group and its pages appear and render made-up data, with names on controls, headings, tables with headers, unique ids, AA contrast (light + dark),
//    no sideways scroll on a phone, and no Trusted Types or console errors. A few real clicks prove the gate, the kill switch and a refusal work in the browser.
const { test, expect, login, gotoPage, unfoldSidebar } = require('../helpers/dashboard');
const { unnamedControls, contrastFailures } = require('../helpers/a11y-audit');

const SETS = {
  mcc: { flag: 'he_marketing_cc', group: 'Marketing', ids: ['mccCommandPanel', 'mccCalendarPanel', 'mccLibraryPanel', 'mccQueuePanel', 'mccAudiencesPanel', 'mccAttributionPanel', 'mccUgcPanel', 'mccSupportPanel', 'mccAgentsPanel', 'mccLaunchPanel'] },
  ca: { flag: 'he_customer_accounts', group: 'Customer Accounts', ids: ['caLookupPanel', 'caConsentPanel', 'caDuplicatesPanel', 'caChecklistPanel'] },
  wp: { flag: 'he_wholesale_portal', group: 'Wholesale Portal', ids: ['wpLandingPanel', 'wpInvitationsPanel', 'wpReviewPanel', 'wpRolesAuditPanel', 'wpDecisionsPanel'] },
};
const ALL_IDS = [].concat(...Object.values(SETS).map(s => s.ids));
const enable = (page, keys) => page.addInitScript(ks => { try { ks.forEach(k => localStorage.setItem(k, 'on')); } catch (e) { /* storage blocked: the page stays off, which is the safe default */ } }, keys);
const watch = (page) => { const errors = []; page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push(String(e))); return errors; };

test('flags OFF (default): no group, no links, and every panel is an inert DISABLED shell', async ({ page, backend }) => {
  const errors = watch(page); await login(page);
  for (const s of Object.values(SETS)) await expect(page.locator(`#sidebarGroups .groupToggle[data-group="${s.group}"]`)).toHaveCount(0);
  await expect(page.locator(ALL_IDS.map(i => `#sidebarGroups .sidebarLink[data-page="${i}"]`).join(', '))).toHaveCount(0);
  await page.waitForFunction(() => document.body.dataset.loaded === 'all');
  for (const id of ALL_IDS) { await expect(page.locator(`section#${id}`)).toHaveCount(1); await expect(page.locator(`section#${id}.activePage`)).toHaveCount(0); await expect(page.locator(`section#${id} .mccPage`)).toHaveAttribute('data-state', 'DISABLED'); }
  expect(await page.locator('#mccCommandPanel [data-label], #wpLandingPanel table, #caLookupPanel table').count()).toBe(0);
  await expect(page.locator('main.contentArea > section.panel.activePage')).toHaveCount(1);
  expect(errors.join('\n')).not.toMatch(/Trusted Type|require-trusted-types|Refused to|TypeError|ReferenceError/i);
});

for (const [name, s] of Object.entries(SETS)) {
  test(`${name}: flag ON shows only that group; every page opens, draws a heading and made-up data, with no errors`, async ({ page, backend }) => {
    test.setTimeout(180000);
    const errors = watch(page); await enable(page, [s.flag]); await login(page);
    await expect(page.locator(`#sidebarGroups .groupToggle[data-group="${s.group}"]`)).toHaveCount(1);
    for (const o of Object.values(SETS)) if (o !== s) await expect(page.locator(`#sidebarGroups .groupToggle[data-group="${o.group}"]`)).toHaveCount(0);
    for (const id of s.ids) {
      await gotoPage(page, id);
      await expect(page.locator(`#${id} .mccPage`)).toHaveAttribute('data-state', 'OK');
      await expect(page.locator(`#${id} .mccTitle`)).toBeVisible();
      await expect(page.locator(`#${id}`)).toContainText(/preview|made-up|fixture|example/i);
    }
    expect(errors.join('\n')).not.toMatch(/Trusted Type|require-trusted-types|Refused to|TypeError|ReferenceError/i);
  });
}

test('the sidebar page lists match the page modules, so a page can never be added in one place only', async ({ page, backend }, ti) => {
  test.skip(ti.project.name !== 'desktop', 'data check; run once');
  await enable(page, Object.values(SETS).map(s => s.flag)); await login(page); await unfoldSidebar(page);
  const r = await page.evaluate(() => {
    const m = window.HE.mcc; const mods = { mcc: m['he-mcc-pages'], ca: m['he-ca-pages'], wp: m['he-wp-pages'] };
    const links = {}; document.querySelectorAll('#sidebarGroups .sidebarLink[data-page]').forEach(a => { links[a.getAttribute('data-page')] = a.textContent.trim(); });
    const out = {}; for (const [k, v] of Object.entries(mods)) out[k] = v.PAGES.map(p => ({ id: p.id, label: p.label, link: links[p.id] || null, section: !!document.getElementById(p.id) }));
    return out;
  });
  for (const [k, rows] of Object.entries(r)) { expect(rows.map(x => x.id), k).toEqual(SETS[k].ids); for (const x of rows) { expect(x.section, x.id).toBe(true); expect(x.link, x.id).toContain(x.label); } }
});

test('every preview page: controls have names, one heading, tables have headers, ids unique, no more than one h2 per page', async ({ page, backend }, ti) => {
  test.skip(ti.project.name !== 'desktop', 'markup; run once'); test.setTimeout(240000);
  await enable(page, Object.values(SETS).map(s => s.flag)); await login(page);
  const problems = [];
  for (const id of ALL_IDS) {
    await gotoPage(page, id);
    (await page.locator(`section#${id}`).evaluate(unnamedControls)).forEach(b => problems.push(`${id} unnamed: ${b}`));
    const r = await page.evaluate(pid => { const sec = document.getElementById(pid); const vis = el => el.getClientRects().length > 0;
      return { h2: [...sec.querySelectorAll('h2')].filter(vis).length, bare: [...sec.querySelectorAll('table')].filter(vis).filter(t => !t.querySelector('th') || !t.querySelector('caption')).length,
        noType: [...sec.querySelectorAll('button')].filter(b => b.getAttribute('type') !== 'button').length, inlineStyle: sec.querySelectorAll('[style]').length }; }, id);
    if (r.h2 !== 1) problems.push(`${id}: ${r.h2} visible h2`); if (r.bare) problems.push(`${id}: ${r.bare} table(s) without th/caption`); if (r.noType) problems.push(`${id}: button without type`); if (r.inlineStyle) problems.push(`${id}: inline style`);
  }
  const dup = await page.evaluate(() => { const seen = {}; document.querySelectorAll('[id]').forEach(e => { seen[e.id] = (seen[e.id] || 0) + 1; }); return Object.entries(seen).filter(([, n]) => n > 1).map(([k, n]) => `${k} x${n}`); });
  expect(problems).toEqual([]); expect(dup).toEqual([]);
});

for (const scheme of ['light', 'dark']) {
  test(`every preview page: text meets AA contrast (${scheme})`, async ({ page, backend }, ti) => {
    test.skip(ti.project.name !== 'desktop', 'colours; run once'); test.setTimeout(240000);
    await page.emulateMedia({ colorScheme: scheme }); await enable(page, Object.values(SETS).map(s => s.flag)); await login(page);
    const bad = new Map();
    for (const id of ALL_IDS) { await gotoPage(page, id); (await page.locator(`section#${id}`).evaluate(contrastFailures)).forEach(f => { if (!bad.has(f)) bad.set(f, `${id}: ${f}`); }); }
    expect([...bad.values()]).toEqual([]);
  });
}

test('phone: no sideways scrolling and buttons are a usable size on every preview page', async ({ page, backend }, ti) => {
  test.skip(ti.project.name === 'desktop', 'phone only'); test.setTimeout(240000);
  await enable(page, Object.values(SETS).map(s => s.flag)); await login(page);
  const problems = [];
  for (const id of ALL_IDS) {
    await gotoPage(page, id);
    const r = await page.evaluate(pid => { const sec = document.getElementById(pid); const small = [...sec.querySelectorAll('button')].filter(b => { const x = b.getBoundingClientRect(); return x.width > 0 && (x.height < 36); }).length;
      return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, small }; }, id);
    if (r.over > 1) problems.push(`${id}: page scrolls sideways by ${r.over}px`); if (r.small) problems.push(`${id}: ${r.small} small button(s)`);
  }
  expect(problems).toEqual([]);
});

test('wholesale landing in the browser: a right code opens the labelled preview, a wrong one gets the neutral message, the kill switch stops it', async ({ page, backend }, ti) => {
  test.skip(ti.project.name !== 'desktop', 'run once'); const errors = watch(page);
  await enable(page, [SETS.wp.flag]); await login(page); await gotoPage(page, 'wpLandingPanel');
  const host = page.locator('#wpLandingPanel');
  await expect(host).toContainText('Public retail'); await expect(host).toContainText('Approved-partner sign-in');
  await host.getByLabel('Four-digit code').fill('0042'); await host.getByRole('button', { name: 'Open the preview' }).click();
  await expect(host).toContainText('That code is not active.');
  await host.getByLabel('Four-digit code').fill('4827'); await host.getByRole('button', { name: 'Open the preview' }).click();
  await expect(host).toContainText('PREVIEW: indicative, not an offer, subject to approval. Not an account.'); await expect(host).toContainText('[PRICE — owner decides]'); await expect(host).not.toContainText(/\$\s?\d/);
  await expect(host).toContainText('No account, session or login was created');
  await host.getByRole('button', { name: 'Pull the kill switch' }).click(); await expect(host).toContainText('KILL SWITCH ENGAGED');
  await host.getByLabel('Four-digit code').fill('4827'); await host.getByRole('button', { name: 'Open the preview' }).click(); await expect(host).toContainText('This page is not available right now.');
  await host.getByRole('button', { name: 'Lift kill switch (owner)' }).click(); await expect(host).toContainText('Kill switch is off');
  expect(await page.evaluate(() => { try { return Object.keys(localStorage).filter(k => /wholesale|invite|code/i.test(k) && k !== 'he_wholesale_portal').length; } catch (e) { return 0; } })).toBe(0);   // nothing saved
  expect(errors.join('\n')).not.toMatch(/Trusted Type|require-trusted-types|Refused to|TypeError|ReferenceError/i);
});

test('keyboard: the code opens with Enter, every control is reachable with Tab, and focus returns to the page heading after a change', async ({ page, backend }, ti) => {
  test.skip(ti.project.name !== 'desktop', 'run once');
  await enable(page, [SETS.wp.flag]); await login(page); await gotoPage(page, 'wpLandingPanel');
  const host = page.locator('#wpLandingPanel'); const field = host.getByLabel('Four-digit code'); await field.fill('4827'); await field.press('Enter');
  await expect(host).toContainText('PREVIEW: indicative, not an offer');
  expect(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('mccTitle'))).toBe(true);        // focus is not lost when the page redraws
  const reachable = await page.evaluate(() => { const sec = document.getElementById('wpLandingPanel'); return [...sec.querySelectorAll('button, input, select, textarea, [tabindex="0"]')].filter(e => e.getClientRects().length && e.tabIndex < 0).length; });
  expect(reachable).toBe(0);                                                                                                             // nothing interactive is taken out of the Tab order
  await host.getByRole('button', { name: 'Pull the kill switch' }).focus(); await page.keyboard.press('Enter'); await expect(host).toContainText('KILL SWITCH ENGAGED');
});

test('marketing in the browser: an agent starts OFF, the owner approves by hand, nothing says sent; the global kill switch refuses everything', async ({ page, backend }, ti) => {
  test.skip(ti.project.name !== 'desktop', 'run once'); const errors = watch(page);
  await enable(page, [SETS.mcc.flag]); await login(page); await gotoPage(page, 'mccAgentsPanel');
  await expect(page.locator('#mccAgentsPanel')).toContainText('Lifecycle Email Drafter'); await expect(page.locator('#mccAgentsPanel')).toContainText('UNCONFIGURED');
  await gotoPage(page, 'mccQueuePanel');
  const q = page.locator('#mccQueuePanel'); await expect(q).toContainText('Missing facts the owner must supply');
  await q.getByRole('button', { name: 'Approve (owner)' }).first().click();
  await expect(q.locator('.mccStatus')).toContainText('Approved for a person to do by hand. Nothing was sent.');
  await expect(q).not.toContainText(/\bSENT\b|\bPUBLISHED\b/);
  await gotoPage(page, 'mccCommandPanel');
  const c = page.locator('#mccCommandPanel'); await c.getByRole('button', { name: 'Pull the global kill switch' }).click(); await expect(c).toContainText('GLOBAL KILL SWITCH ENGAGED');
  await gotoPage(page, 'mccQueuePanel'); await page.locator('#mccQueuePanel').getByRole('button', { name: 'Ask' }).click(); await expect(page.locator('#mccQueuePanel .mccStatus')).toContainText('The kill switch is engaged.');
  expect(errors.join('\n')).not.toMatch(/Trusted Type|require-trusted-types|Refused to|TypeError|ReferenceError/i);
});

test('customer accounts in the browser: lookup needs the whole value and a reason, details are masked, nothing can be merged or changed', async ({ page, backend }, ti) => {
  test.skip(ti.project.name !== 'desktop', 'run once'); const errors = watch(page);
  await enable(page, [SETS.ca.flag]); await login(page); await gotoPage(page, 'caLookupPanel');
  const host = page.locator('#caLookupPanel'); await host.getByLabel('Exact value').fill('avery'); await host.getByRole('button', { name: 'Look up' }).click(); await expect(host.locator('.mccStatus')).toContainText(/Not done|0 match/);
  await host.getByLabel('Exact value').fill('avery.stone@example.com'); await host.getByRole('button', { name: 'Look up' }).click();
  await expect(host).toContainText('a***@example.com'); await expect(host.locator('.mccKv').first()).not.toContainText('avery.stone@example.com'); await expect(host).toContainText('Fixture');
  await expect(host.getByRole('button', { name: /merge|delete|edit|export|send/i })).toHaveCount(0);
  await gotoPage(page, 'caDuplicatesPanel'); await expect(page.locator('#caDuplicatesPanel')).toContainText('It never merges'); await expect(page.locator('#caDuplicatesPanel').getByRole('button', { name: /^merge/i })).toHaveCount(0);
  expect(errors.join('\n')).not.toMatch(/Trusted Type|require-trusted-types|Refused to|TypeError|ReferenceError/i);
});

test('the signed-in role really decides in the browser: an employee is refused approval, reveal, invitations and the audit trail', async ({ page, backend }, ti) => {
  test.skip(ti.project.name !== 'desktop', 'run once'); const errors = watch(page);
  backend.tables.profiles[0].role = 'employee';
  await enable(page, Object.values(SETS).map(s => s.flag)); await login(page);
  await gotoPage(page, 'mccQueuePanel'); const q = page.locator('#mccQueuePanel');
  await q.getByRole('button', { name: 'Approve (owner)' }).first().click(); await expect(q.locator('.mccStatus')).toContainText('Your role is not allowed to do this.');
  await expect(q).not.toContainText('Approved for a person to do by hand');
  await gotoPage(page, 'mccCommandPanel'); await expect(page.locator('#mccCommandPanel')).toContainText('shown to the owner and administrators only');
  await gotoPage(page, 'caLookupPanel'); const c = page.locator('#caLookupPanel'); await c.getByLabel('Exact value').fill('avery.stone@example.com'); await c.getByRole('button', { name: 'Look up' }).click();
  await expect(c).toContainText('a***@example.com'); await c.getByRole('button', { name: /Reveal/ }).first().click(); await expect(c.locator('.mccStatus')).toContainText('Your role is not allowed to do this.'); await expect(c).not.toContainText('Revealed email');
  await gotoPage(page, 'wpInvitationsPanel'); await expect(page.locator('#wpInvitationsPanel')).toContainText('Not shown'); await expect(page.locator('#wpInvitationsPanel').getByRole('button', { name: 'Create invitation' })).toHaveCount(0);
  await gotoPage(page, 'wpRolesAuditPanel'); await expect(page.locator('#wpRolesAuditPanel')).toContainText('Not shown');
  expect(errors.join('\n')).not.toMatch(/Trusted Type|require-trusted-types|Refused to|TypeError|ReferenceError/i);
});
