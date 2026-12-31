// OPS6 (Dec 31): the existing "4. Two-person daily" menu, organised (owner request, Dec 31). Development only.
//   Daily (always open): Home, Orders, Inventory, Customer questions, Expenses, Returns.
//   Folded groups: Business records, Reports, Quality & issues, Settings & security (they still show their counts).
//   New order, Select order / stock and packing stay on the Orders page (no menu line of their own). Existing pages only.
//   "4a" is the menu as it was before, kept as a way back. The 73 preview screens stay reachable and are marked Preview.
// Synthetic data, mocked network. Reads only.
const M = require('../../assets/views/he-menu-layouts.js');
const { test, expect, login, gotoPage, openMenuIfMobile } = require('../helpers/dashboard');

const node = (ti) => test.skip(ti.project.name !== 'desktop', 'Node-only; run once');
const pages = (g, ids) => ({ label: g.label, color: g.color, collapsible: g.collapsible, pages: ids.map(([id, label]) => ({ id, label })) });
const TODAY = [
  pages({ label: 'Overview', color: '#1f7a8c' }, [['attentionPanel', 'Needs Your Attention'], ['dailySummaryPanel', 'Daily Summary'], ['reportHistoryPanel', 'Report History'], ['calendarPanel', 'Calendar']]),
  pages({ label: 'Sales', color: '#b8734a' }, [['ordersPanel', 'Orders & Revenue']]),
  pages({ label: 'Inventory', color: '#8a6d3b' }, [['inventoryPanel', 'Inventory'], ['returnsPanel', 'Returns'], ['suppliersPanel', 'Suppliers'], ['purchaseOrdersPanel', 'Purchase Orders'], ['qualityControlPanel', 'Quality Control']]),
  pages({ label: 'Finance', color: '#2f7d4f' }, [['expensesPanel', 'Expenses'], ['accountingPanel', 'Accounting'], ['taxRecordsPanel', 'Tax Records']]),
  pages({ label: 'Operations', color: '#3f6fa8' }, [['tasksPanel', 'Tasks'], ['incidentsPanel', 'Incidents'], ['evidenceLockerPanel', 'Evidence Locker'], ['documentsPanel', 'Documents']]),
  pages({ label: 'Customers & AI', color: '#7a5aa8' }, [['inquiriesPanel', 'Customer Inquiries'], ['aiPanel', 'AI Agent Activity']]),
  pages({ label: 'Admin', color: '#9c5a72' }, [['flagsPanel', 'Feature Flags'], ['businessRulesPanel', 'Business Rules'], ['approvalsPanel', 'Approval Queue'], ['sessionsPanel', 'Active Sessions'], ['activityPanel', 'Employee Activity'], ['sopsPanel', 'Procedures (SOPs)'], ['featureRequestsPanel', 'Feature Requests']]),
  pages({ label: 'Compliance', color: '#8a6d6d', collapsible: true }, [['recallsPanel', 'Recalls'], ['adverseEventsPanel', 'Adverse Event Reports'], ['legalHoldsPanel', 'Legal Holds'], ['continuityPanel', 'Business Continuity']]),
];
// pages that appear only behind a switch, as the real config adds them
const GATED = [
  ['Operations', ['backupsPanel', 'Backups & Printouts']], ['Sales', ['storeCampaignsPanel', 'Store Campaigns']], ['Sales', ['customerEmailsPanel', 'Customer Emails']],
  ['Sales', ['contentHelperPanel', 'Content Helper']], ['Sales', ['reviewsPanel', 'Reviews']], ['Admin', ['peoplePanel', 'People']], ['Overview', ['launchPanel', 'Ready to launch']],
];
const withGated = (today) => today.map(g => Object.assign({}, g, { pages: g.pages.concat(GATED.filter(x => x[0] === g.label).map(x => ({ id: x[1][0], label: x[1][1] }))) }));
const PREVIEW = {
  'Sales & Growth': Array.from({ length: 54 }, (_, i) => 'salesMock' + i + 'Panel'),
  Marketing: Array.from({ length: 10 }, (_, i) => 'mccMock' + i + 'Panel'),
  'Customer Accounts': Array.from({ length: 4 }, (_, i) => 'caMock' + i + 'Panel'),
  'Wholesale Portal': Array.from({ length: 5 }, (_, i) => 'wpMock' + i + 'Panel'),
};
const previewGroups = () => Object.entries(PREVIEW).map(([label, ids]) => ({ label, color: '#6a7f3f', collapsible: true, preview: true, pages: ids.map(id => ({ id, label: id })) }));
const idsOf = (layout) => [].concat(...layout.groups.map(g => [].concat(...g.pages.map(p => p.tabs.map(t => t.id)))));

test.describe('the organised Two-person daily menu (no browser)', () => {
  test('six daily lines, then four folded groups; every line opens an existing page', ({}, ti) => {
    node(ti);
    const L = M.build('d', withGated(TODAY));
    expect(L.groups.map(g => g.label)).toEqual(['Daily', 'Business records', 'Reports', 'Quality & issues', 'Settings & security', 'Overview', 'Sales']);
    const by = Object.fromEntries(L.groups.map(g => [g.label, g]));
    expect(by.Daily.pages.map(p => p.label)).toEqual(['Needs Your Attention', 'Orders & Revenue', 'Inventory', 'Customer questions', 'Expenses', 'Returns']);
    expect(by.Daily.collapsible).toBe(false);
    expect(by['Business records'].pages.map(p => p.id)).toEqual(['suppliersPanel', 'purchaseOrdersPanel', 'documentsPanel', 'sopsPanel', 'calendarPanel']);
    expect(by.Reports.pages.map(p => p.tabs.map(t => t.id))).toEqual([['dailySummaryPanel', 'reportHistoryPanel'], ['accountingPanel', 'taxRecordsPanel'], ['backupsPanel']]);
    expect(by['Quality & issues'].pages.map(p => p.id)).toEqual(['qualityControlPanel', 'incidentsPanel', 'evidenceLockerPanel', 'adverseEventsPanel', 'recallsPanel', 'legalHoldsPanel']);
    expect(by['Settings & security'].pages.map(p => p.tabs.map(t => t.id))).toEqual([
      ['flagsPanel', 'businessRulesPanel', 'featureRequestsPanel'], ['activityPanel', 'sessionsPanel'], ['approvalsPanel', 'tasksPanel'], ['peoplePanel'], ['aiPanel'], ['continuityPanel']]);
    for (const g of ['Business records', 'Reports', 'Quality & issues', 'Settings & security']) expect(by[g].collapsible, g).toBe(true);
    // the menu line is "Customer questions"; the page it opens still has its own name
    expect(by.Daily.pages[3].tabs).toEqual([{ id: 'inquiriesPanel', label: 'Customer Inquiries' }]);
    // a page behind a switch that this layout does not place stays where it is today (nothing can go missing)
    expect(by.Sales.pages.map(p => p.id)).toEqual(['storeCampaignsPanel', 'customerEmailsPanel', 'contentHelperPanel', 'reviewsPanel']);
    expect(by.Overview.pages.map(p => p.id)).toEqual(['launchPanel']);
  });

  test('nothing is lost: every page of today\'s menu, the pages behind switches and all 73 preview screens are in it exactly once', ({}, ti) => {
    node(ti);
    const all = withGated(TODAY).concat(previewGroups());
    const want = [].concat(...all.map(g => g.pages.map(p => p.id))).sort();
    expect(want).toHaveLength(30 + 7 + 73);
    for (const k of ['d', 'e']) expect(idsOf(M.build(k, all)).slice().sort(), k).toEqual(want);
    // the preview screens keep their folded groups and carry the Preview mark
    const L = M.build('d', all);
    const previews = L.groups.filter(g => g.preview === true);
    expect(previews.map(g => g.label)).toEqual(['Sales & Growth', 'Marketing', 'Customer Accounts', 'Wholesale Portal']);
    expect(previews.map(g => g.pages.length)).toEqual([54, 10, 4, 5]);
    expect(previews.every(g => g.collapsible === true)).toBe(true);
    expect(L.groups.filter(g => g.preview !== true && !g.pages.length)).toEqual([]);
    expect(L.groups.filter(g => g.preview !== true).every(g => g.preview === undefined)).toBe(true);
  });

  test('"4a" is the menu as it was before; the other menus did not change; the picker lists both', ({}, ti) => {
    node(ti);
    const e = M.build('e', TODAY);
    expect(e.name).toBe('4a. Two-person daily (earlier version)');
    expect(e.groups.map(g => g.label)).toEqual(['Overview', 'Sales', 'Inventory', 'Customers & AI', 'Operations', 'Finance', 'Admin']);
    expect(e.groups.find(g => g.label === 'Sales').pages.map(p => p.id)).toEqual(['ordersPanel', 'returnsPanel']);
    expect(e.groups.every(g => g.collapsible === false)).toBe(true);
    expect([16, 10, 6]).toEqual(['a', 'b', 'c'].map(k => M.count(M.build(k, TODAY))));
    expect(M.choices().map(c => c.name).slice(-2)).toEqual(['4. Two-person daily', '4a. Two-person daily (earlier version)']);
    expect(M.fromStored('d')).toBe('d'); expect(M.fromStored('e')).toBe('e'); expect(M.fromShared({ layout: 'e' })).toBe('e');
  });
});

const toggle = (page, label) => page.locator('#sidebarGroups .groupToggle[data-group="' + label + '"]');
const openGroup = async (page, label) => { const t = toggle(page, label); if (await t.getAttribute('aria-expanded') !== 'true') await t.click(); await expect(t).toHaveAttribute('aria-expanded', 'true'); };
const link = (page, id) => page.locator('#sidebarGroups .sidebarLink[data-page="' + id + '"]:not(.searchResultLink)');
const noSideways = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
const FOLDED = ['Business records', 'Reports', 'Quality & issues', 'Settings & security'];

test.describe('on the dashboard (Two-person daily)', () => {
  test.beforeEach(async ({ page }) => { await page.addInitScript(() => { try { localStorage.setItem('he_menu_layout', 'd'); } catch (e) {} }); });

  test('first look: six daily lines open, four groups folded; nothing sideways; every line a comfortable tap target', async ({ page }) => {
    await login(page); await openMenuIfMobile(page);
    for (const id of ['attentionPanel', 'ordersPanel', 'inventoryPanel', 'inquiriesPanel', 'expensesPanel', 'returnsPanel']) await expect(link(page, id), id).toHaveCount(1);
    await expect(page.locator('#sidebarGroups .sidebarGroup').filter({ has: page.locator('.groupLabel:not(.groupToggle)', { hasText: 'Daily' }) }).locator('.sidebarLink')).toHaveText(
      [/Needs Your Attention/, /Orders & Revenue/, /Inventory/, /Customer questions/, /Expenses/, /Returns/]);
    for (const g of FOLDED) { await expect(toggle(page, g), g).toHaveAttribute('aria-expanded', 'false'); }
    await expect(link(page, 'suppliersPanel')).toHaveCount(0);
    expect(await noSideways(page)).toBe(true);
    // the line is a link drawn as a row: its label row is what a finger hits
    // (the menu redraws when counts arrive, so the size is polled, not read once)
    for (const loc of [link(page, 'ordersPanel').first(), toggle(page, 'Reports')]) await expect.poll(() => loc.evaluate(el => el.getBoundingClientRect().height).catch(() => 0)).toBeGreaterThanOrEqual(28);
    // New order, Select order / stock and packing stay on the Orders page: no menu line of their own
    await expect(page.locator('#sidebarGroups [data-page="newOrder"], #sidebarGroups :text("Select order"), #sidebarGroups :text("Packing")')).toHaveCount(0);
    await link(page, 'ordersPanel').click();
    await expect(page.locator('#ordersPanel #newOrderLink')).toBeVisible();
  });

  test('keyboard: a folded group opens with Enter, its first page opens with Enter, and the group stays open', async ({ page }, ti) => {
    test.skip(ti.project.name !== 'desktop', 'keyboard');
    await login(page);
    await toggle(page, 'Business records').focus();
    await page.keyboard.press('Enter');
    await expect(toggle(page, 'Business records')).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle(page, 'Business records')).toBeFocused();
    await link(page, 'purchaseOrdersPanel').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('section#purchaseOrdersPanel')).toHaveClass(/activePage/);
    await expect(toggle(page, 'Business records')).toHaveAttribute('aria-expanded', 'true');
    await expect(link(page, 'purchaseOrdersPanel')).toHaveAttribute('aria-current', 'page');
    // Space also folds it back (a button); the page that is open keeps its group open
    await toggle(page, 'Reports').focus(); await page.keyboard.press('Space');
    await expect(toggle(page, 'Reports')).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Space');
    await expect(toggle(page, 'Reports')).toHaveAttribute('aria-expanded', 'false');
  });

  test('every page is reachable: open the four groups, press every line and every button in the row', async ({ page }) => {
    test.setTimeout(180000);
    await login(page);
    const L = M.build('d', TODAY.concat([]));   // the pages of today's menu (switch-gated pages are not on in this run)
    const seen = [];
    for (const g of L.groups) for (const entry of g.pages) {
      await openMenuIfMobile(page);
      if (g.collapsible && await toggle(page, g.label).getAttribute('aria-expanded') !== 'true') await toggle(page, g.label).click();
      await link(page, entry.id).first().click();
      await expect(page.locator('section#' + entry.id)).toHaveClass(/activePage/);
      for (const t of entry.tabs.slice(1)) {
        await page.locator('#menuTabs [data-menutab="' + t.id + '"]').click();
        await expect(page.locator('section#' + t.id)).toHaveClass(/activePage/);
        seen.push(t.id);
        if (g.collapsible) await expect(toggle(page, g.label)).toHaveAttribute('aria-expanded', 'true');   // the group is still open for the second page
      }
      seen.push(entry.id);
    }
    expect(seen.slice().sort()).toEqual([].concat(...TODAY.map(g => g.pages.map(p => p.id))).sort());
    expect(await noSideways(page)).toBe(true);
  });

  test('direct links: a link to a page inside a folded group opens it, opens the group and lights its line (second button too)', async ({ page }) => {
    await login(page);
    const base = page.url().split('#')[0];
    for (const [id, group, entry] of [['qualityControlPanel', 'Quality & issues', 'qualityControlPanel'], ['reportHistoryPanel', 'Reports', 'dailySummaryPanel'], ['sessionsPanel', 'Settings & security', 'activityPanel'], ['calendarPanel', 'Business records', 'calendarPanel']]) {
      await page.goto(base + '#page=' + id);
      await expect(page.locator('section#' + id)).toHaveClass(/activePage/, { timeout: 20000 });
      await openMenuIfMobile(page);
      await expect(toggle(page, group), id).toHaveAttribute('aria-expanded', 'true');
      await expect(link(page, entry), id).toHaveClass(/active/);
    }
  });

  test('Back and Forward move between pages, including into and out of a folded group', async ({ page }) => {
    await login(page);
    await gotoPage(page, 'ordersPanel');
    await gotoPage(page, 'returnsPanel');
    await openMenuIfMobile(page);
    await openGroup(page, 'Quality & issues');   // (gotoPage unfolds every group; a person opens it by hand)
    await link(page, 'recallsPanel').click();
    await expect(page.locator('section#recallsPanel')).toHaveClass(/activePage/);
    await page.goBack();
    await expect(page.locator('section#returnsPanel')).toHaveClass(/activePage/);
    await page.goBack();
    await expect(page.locator('section#ordersPanel')).toHaveClass(/activePage/);
    await page.goForward(); await page.goForward();
    await expect(page.locator('section#recallsPanel')).toHaveClass(/activePage/);
    await openMenuIfMobile(page);
    await expect(toggle(page, 'Quality & issues')).toHaveAttribute('aria-expanded', 'true');
  });

  test('a count on a page inside a folded group shows on the group, then on its line: nothing that needs attention is hidden', async ({ page }) => {
    await login(page); await openMenuIfMobile(page);
    await expect(toggle(page, 'Settings & security')).toHaveAttribute('aria-expanded', 'false');
    const head = toggle(page, 'Settings & security').locator('.sidebarBadge');
    await expect(head).toHaveCount(1);
    const n = Number(await head.innerText());
    expect(n).toBeGreaterThan(0);                                   // Tasks (inside "Approval Queue") has open items in the mock
    await toggle(page, 'Settings & security').click();
    await expect(link(page, 'approvalsPanel').locator('.sidebarBadge')).toHaveText(String(n));
    await expect(toggle(page, 'Settings & security').locator('.sidebarBadge')).toHaveCount(0);   // shown once: on the line
  });

  test('search still finds every page, including a folded one; the full menu stays one choice away', async ({ page }) => {
    await login(page); await openMenuIfMobile(page);
    await page.fill('#sidebarSearch', 'recall');
    await expect(link(page, 'recallsPanel')).toHaveCount(1);
    await page.fill('#sidebarSearch', '');
    await gotoPage(page, 'flagsPanel');
    await expect(page.locator('[data-menulayoutpicker]')).toHaveAttribute('data-menulayoutpicker', 'd');
    await page.locator('[data-menulayout="today"]').click();
    expect(await page.locator('#sidebarGroups .sidebarLink:not(.searchResultLink)').count()).toBe(26);   // 30 pages; the four Compliance pages are folded in today's menu
    await page.locator('[data-menulayout="e"]').click();
    await expect(page.locator('[data-menulayoutpicker]')).toHaveAttribute('data-menulayoutpicker', 'e');
    await expect(link(page, 'returnsPanel')).toHaveCount(1);                  // the earlier version, as it was
    await expect(page.locator('#sidebarGroups .groupToggle[data-group="Reports"]')).toHaveCount(0);
    await page.locator('[data-menulayout="d"]').click();
    await expect(toggle(page, 'Reports')).toHaveCount(1);
    expect(await page.evaluate(() => localStorage.getItem('he_menu_layout'))).toBe('d');
  });

  test('the 73 preview screens stay recoverable: four folded groups marked Preview, every page there; nothing is written', async ({ page, backend }) => {
    test.setTimeout(120000);
    await page.addInitScript(() => { try { for (const k of ['he_sales_growth', 'he_marketing_cc', 'he_customer_accounts', 'he_wholesale_portal']) localStorage.setItem(k, 'on'); } catch (e) {} });
    await login(page); await openMenuIfMobile(page);
    for (const g of ['Sales & Growth', 'Marketing', 'Customer Accounts', 'Wholesale Portal']) {
      await expect(toggle(page, g), g).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle(page, g).locator('.previewTag'), g).toHaveText('Preview');
      await toggle(page, g).click();
    }
    const n = await page.locator('#sidebarGroups .sidebarGroup').filter({ has: page.locator('.previewTag') }).locator('.sidebarLink').count();
    expect(n).toBe(73);
    expect(await noSideways(page)).toBe(true);
    expect(backend.tableWrites()).toEqual([]);
  });

  test('an employee sees the same menu and no extra page; opening a page writes nothing', async ({ page, backend }) => {
    const me = backend.tables.profiles.find(p => p.role === 'owner'); me.role = 'employee';
    await login(page); await openMenuIfMobile(page);
    for (const g of FOLDED) await expect(toggle(page, g), g).toHaveCount(1);
    await toggle(page, 'Settings & security').click();
    await expect(link(page, 'peoplePanel')).toHaveCount(0);                        // behind its own switch, as before
    await link(page, 'flagsPanel').click();
    await expect(page.locator('section#flagsPanel')).toHaveClass(/activePage/);
    expect(backend.tableWrites()).toEqual([]);
  });

  test('keeps working at both sizes with every group open (no sideways scrolling, no unnamed control)', async ({ page }) => {
    await login(page); await openMenuIfMobile(page);
    for (const g of FOLDED) await toggle(page, g).click();
    expect(await noSideways(page)).toBe(true);
    const unnamed = await page.locator('#sidebarGroups').evaluate(root => [...root.querySelectorAll('button, a')].filter(el => !(el.getAttribute('aria-label') || el.textContent || '').trim()).length);
    expect(unnamed).toBe(0);
    const links = await page.locator('#sidebarGroups .sidebarLink').count();
    expect(links).toBe(24);   // 6 daily + 5 + 2 + 6 + 5 (Backups & Printouts and People are behind their own switches)
  });
});
