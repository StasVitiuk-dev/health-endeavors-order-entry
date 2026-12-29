// Pure helpers for owner-login.html: formatting, totals, status rules.
// No DOM, no Supabase, no shared state — so they can be read, tested and
// changed on their own. Loaded (with ?v=<content hash>) before the page's
// main script; the page takes them from window.HE.helpers.
// Moved here unchanged from owner-login.html on 2026-10-05 (modularization
// step 2). Unit tests: tests/specs/helpers-unit.spec.js, refund-policy.spec.js.
(function () {
  'use strict';

    // ---------- small helpers ----------
    function esc(s){
      if (s === null || s === undefined) return '';
      // Bidi override/isolate controls (U+202A–202E, U+2066–2069) are dropped:
      // they can make text display reversed ("invoice\u202Efdp.exe" shows as
      // "invoiceexe.pdf") and have no use in business data (SE-09).
      return String(s).replace(/[\u202A-\u202E\u2066-\u2069]/g, '')
        .replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }

    // One CSV cell, quoted. Spreadsheet apps run a cell that starts with
    // = + - @ (or a tab / line break) as a formula, so text like a vendor or
    // person name starting with one of those gets a leading apostrophe and is
    // shown as plain text. Plain numbers and money amounts (including
    // negatives like -$20.00) are left exactly as they are.
    function csvCell(c){
      let s = String(c === null || c === undefined ? '' : c);
      // EXT9: also a leading line feed and the full-width forms (＝＋－＠), which
      // some spreadsheet programs (East Asian locales) also read as formulas.
      if (/^[=+\-@\t\r\n\uFF1D\uFF0B\uFF0D\uFF20]/.test(s) && !/^[-+]?\$?[\d,]+(\.\d+)?%?$/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    }

    function fmtMoney(amount, currency){
      // Round to whole cents first, and never show "-$0.00": a total that is
      // really zero can come out as -0.00000000000000005 in floating point
      // (0.30 − (0.10 + 0.20)), which the formatter prints with a minus (EXT6).
      // (toPrecision(15) first, so 12.345 → 1234.5 → $12.35, not 1234.4999… → $12.34)
      // Half a cent rounds away from zero, as the currency formatter itself does.
      // EXT10 (X10-03): an amount that is present but not a number (NaN, text,
      // Infinity) is unreadable: show "—", never a zero that looks real.
      if (amount !== null && amount !== undefined && amount !== '' && !Number.isFinite(Number(amount))) return '—';
      const c = Number((Number(amount || 0) * 100).toPrecision(15));
      let n = Math.sign(c) * Math.round(Math.abs(c)) / 100;
      if (n === 0 || !isFinite(n)) n = 0;
      try {
        return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD' }).format(n);
      } catch (e) {
        return '$' + n.toFixed(2);
      }
    }

    const CLOSED_WORDS = ['done','complete','completed','resolved','closed','cancelled','canceled','denied','rejected','approved','fulfilled'];

    function isClosedStatus(status){
      if (!status) return false;
      return CLOSED_WORDS.includes(String(status).toLowerCase());
    }

    function isOverdue(due_at, status){
      if (!due_at) return false;
      if (isClosedStatus(status)) return false;
      return new Date(due_at).getTime() < Date.now();
    }

    // Rules whose number must be a whole number inside a range before it can be
    // saved. Checked in the browser before the password prompt, so a bad value
    // never reaches the database or the agents that read it. Only the shipping
    // delay rule is listed for now; others can be added with one line each.
    const BUSINESS_RULE_WHOLE_NUMBER_LIMITS = {
      shipping_delay_threshold_days: { key: 'days', min: 1, max: 365 },
    };
    Object.setPrototypeOf(BUSINESS_RULE_WHOLE_NUMBER_LIMITS, null); // EXT18: the rule key comes from the database

    // Returns an error message if newConfig breaks that rule's limits, or '' if it's fine.
    function businessRuleValueError(ruleKey, label, newConfig){
      const lim = BUSINESS_RULE_WHOLE_NUMBER_LIMITS[ruleKey];
      if (!lim) return '';
      const v = (newConfig && typeof newConfig === 'object' && !Array.isArray(newConfig)) ? newConfig[lim.key] : undefined;
      if (typeof v !== 'number' || !Number.isInteger(v) || v < lim.min || v > lim.max) {
        return '"' + label + '" must be a whole number from ' + lim.min + ' to ' + lim.max + '. Nothing was saved.';
      }
      return '';
    }

    function fmtAccountNumber(n){
      const s = String(n || '');
      return s.length === 9 ? `${s.slice(0,3)}-${s.slice(3,6)}-${s.slice(6)}` : s;
    }

    // ilike treats % and _ as wildcards. Escape them so a typed lot number
    // like "A_1" only ever matches "A_1" (any letter case), never "AB1".
    function likeLiteral(text){
      return String(text).replace(/[\\%_]/g, ch => '\\' + ch);
    }

    function poLinesTotal(po){
      return (po.purchase_order_items || [])
        .reduce((s, l) => s + Number(l.quantity || 0) * Number(l.unit_cost || 0), 0);
    }

    // Rounded to whole cents: this amount is saved as the delivery's expense,
    // and 3 x 0.10 in floating point is 0.30000000000000004 (EXT4). A unit
    // cost with fractions of a cent (0.125) still adds up exactly per line.
    function poGrandTotal(po){
      return Math.round((poLinesTotal(po) + Number(po.shipping_cost || 0) + Number(po.tax || 0)) * 100) / 100;
    }

    function timeAgo(iso){
      if (!iso) return null;
      const ms = Date.now() - new Date(iso).getTime();
      const mins = Math.round(ms / 60000);
      if (mins < 1) return 'just now';
      if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`;
      const hours = Math.round(mins / 60);
      if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
      const days = Math.round(hours / 24);
      return `${days} day${days === 1 ? '' : 's'} ago`;
    }

    function startOfWeekMonday(d){
      const day = d.getDay(); // 0=Sun..6=Sat
      const diff = (day === 0 ? -6 : 1) - day; // shift back to Monday
      const monday = new Date(d);
      monday.setDate(d.getDate() + diff);
      monday.setHours(0, 0, 0, 0);
      return monday;
    }

    // Adds up daily_reports rows into weekly or monthly buckets. Reused for
    // both views — only the grouping key/label functions differ.
    function rollupReports(reports, keyFn, labelFn){
      const groups = new Map();
      reports.forEach(r => {
        const d = new Date(r.report_date + 'T00:00:00');
        const key = keyFn(d);
        if (!groups.has(key)) {
          groups.set(key, {
            sortKey: key, label: labelFn(d), currency: r.currency || 'USD',
            orders_count: 0, revenue: 0, new_inquiries_count: 0,
            tasks_opened_count: 0, incidents_opened_count: 0,
            ai_calls_count: 0, ai_cost: 0,
          });
        }
        const g = groups.get(key);
        // EXT11: a figure missing from one day's report makes that group's
        // total unknown (NaN, shown as "—"), never a smaller number that looks complete.
        const add = f => { const v = r[f]; g[f] = (v === null || v === undefined || String(v).trim() === '') ? NaN : g[f] + Number(v); };
        ['orders_count', 'revenue', 'new_inquiries_count', 'tasks_opened_count', 'incidents_opened_count', 'ai_calls_count', 'ai_cost'].forEach(add);
      });
      return Array.from(groups.values()).sort((a, b) => b.sortKey.localeCompare(a.sortKey));
    }

    // Session & Device Management: turns Supabase's own built-in login-session
    // tracking into something visible and controllable in the dashboard, so a
    // login you don't recognize can be spotted and logged out remotely.
    // Reads a friendly guess at the device/browser from the raw user-agent string
    // Supabase already records — this is a simple heuristic, not exact for every
    // possible browser, but good enough to recognize your own devices at a glance.
    function deviceLabel(ua){
      if (!ua) return 'Unknown device';
      const device = /iPhone/i.test(ua) ? 'iPhone'
        : /iPad/i.test(ua) ? 'iPad'
        : /Android/i.test(ua) ? 'Android device'
        : /Macintosh/i.test(ua) ? 'Mac'
        : /Windows/i.test(ua) ? 'Windows PC'
        : 'Device';
      const browser = /Edg\//.test(ua) ? 'Edge'
        : (/Chrome\//.test(ua) && !/Chromium/.test(ua)) ? 'Chrome'
        : (/Safari\//.test(ua) && !/Chrome\//.test(ua)) ? 'Safari'
        : /Firefox\//.test(ua) ? 'Firefox'
        : '';
      return browser ? `${device} · ${browser}` : device;
    }

    // Adverse Event Reports (FDA / MoCRA)
    function fmtDateOnly(dateStr){
      if (!dateStr) return '—';
      const d = new Date(dateStr + 'T00:00:00');
      if (isNaN(d.getTime())) return '—';
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    }

    // ---------- Returns (tied to Orders, Order Items, and Inventory) ----------
    // Schema note (verified directly against the real table on September 21,
    // 2026, after the first version of this page was found to be built
    // against an assumed schema that didn't match reality): returns links to
    // a specific order_item (its full quantity — no partial-quantity
    // returns), not directly to a product. Its real status flow is
    // requested -> approved/rejected -> received -> refunded -> closed.
    // order_items has no product_id (only sku/product_name copied in at the
    // time of the order), so the automatic Inventory restock below looks up
    // the matching product by SKU. `disposition` is a small additive column
    // added purely to drive that restock — it isn't otherwise part of the
    // original table.
    // The most that can sensibly be refunded for one return: the value of the
    // order line it is for (line_total, or quantity × unit_price). Empty when
    // the line has no price on file, in which case no cap is applied.
    function returnLineValue(item){
      if (!item) return '';
      if (item.line_total !== null && item.line_total !== undefined && item.line_total !== '') return String(Number(item.line_total));
      if (item.unit_price !== null && item.unit_price !== undefined && item.quantity !== null && item.quantity !== undefined) {
        return String(Math.round(Number(item.unit_price) * Number(item.quantity) * 100) / 100);
      }
      return '';
    }

    // Looks for keywords in the status text instead of one exact hardcoded
    // string — safer than guessing exactly how Shopify's sync will spell a
    // status, since no real orders exist yet to check against.
    function classifyOrderStatus(status){
      const s = (status || '').toLowerCase();
      const isCancelled = s.includes('cancel');
      const isRefund = s.includes('refund');
      const isPartialRefund = isRefund && s.includes('partial');
      return { isCancelled, isRefund, isPartialRefund };
    }

    function refundsToSubtract(orders, returnRefunds, policy){
      if (policy !== 'subtract_return_refunds') return 0;
      const excludedIds = new Set((orders || []).filter(o => {
        const c = classifyOrderStatus(o.status);
        return c.isCancelled || (c.isRefund && !c.isPartialRefund);
      }).map(o => o.id));
      return (returnRefunds || []).reduce((sum, r) =>
        excludedIds.has(r.order_id) ? sum : sum + Number(r.refund_amount || 0), 0);
    }

    // Reuses expenses' own existing category list (see the expenses_category_check
    // constraint) rather than inventing a new one. The COGS/Operating split is a
    // starting point for your accountant, not a filed tax position.
    const TAX_CATEGORY_MAP = {
      ingredients:       { group: 'cogs', label: 'Ingredients' },
      packaging:         { group: 'cogs', label: 'Packaging' },
      manufacturing:     { group: 'cogs', label: 'Manufacturing' },
      shipping_supplies: { group: 'operating', label: 'Shipping Supplies' },
      advertising:       { group: 'operating', label: 'Advertising' },
      software:          { group: 'operating', label: 'Software' },
      other:             { group: 'operating', label: 'Other' },
    };
    Object.setPrototypeOf(TAX_CATEGORY_MAP, null); // EXT18: a category such as "constructor" finds nothing

  window.HE = window.HE || {};

    // ---------- moved from owner-login.html on 2026-10-06 (modularization step 3) ----------
    // A browser-level network failure (no reply at all). The request may or
    // may not have reached the database, so the honest advice is "check
    // before retrying", not "try again".
    function isNetworkError(err){
      const m = String((err && err.message) || err || '');
      return /Failed to fetch|NetworkError|Load failed|network|connection/i.test(m) && !(err && err.code);
    }

    // Guard for an on/off column as the page showed it: "on" must still be
    // true; "off" may be false or empty (null).
    function boolGuard(shownOn){ return shownOn ? true : { notIs: true }; }

    // An update/delete that row-level security refuses doesn't error: it
    // just changes nothing. Ask for the changed rows back (.select('id')) and
    // call this, so the page never says "done" when nothing was done.
    function noRowsChanged(data){ return !data || (Array.isArray(data) && data.length === 0); }

    function staleMessage(what){
      return (what || 'That item') + ' was already changed — by someone else, another tab or an agent — or you don\'t have permission to change it. Nothing was overwritten; the list has been refreshed.';
    }

    // Database refusals arrive as technical text ("new row violates
    // row-level security policy for table …", "violates check constraint
    // …", "JWT expired"). Replace the internal part (table, policy and
    // constraint names) with plain words, and say what it means.
    function explainDbError(text){
      // EXT18: a reply of any length is cut to 2,000 characters before the
      // pattern checks below, so a huge error page cannot freeze the tab (several
      // patterns take time that grows with the square of the length).
      const raw = String(text == null ? '' : text);
      let t = raw.slice(0, 2000);
      const isPermission = /row-level security|permission denied for|insufficient_privilege/i.test(t);
      t = t.replace(/new row violates row-level security policy( for table "[^"]*")?/gi, 'not permitted')
           .replace(/permission denied for (table|relation|function|schema|sequence) "?[\w.]+"?/gi, 'not permitted')
           .replace(/(new row for relation "[^"]*" )?violates check constraint "[^"]*"/gi, 'a value the database does not accept')
           .replace(/violates foreign key constraint "[^"]*"( on table "[^"]*")?/gi, 'it is still linked to other records')
           .replace(/duplicate key value violates unique constraint "[^"]*"/gi, 'that value is already used by another record');
      if (isPermission && !/only the Owner or an Administrator/i.test(t)) {
        return t + ' — You don’t have permission for this; only the Owner or an Administrator can do it. Nothing was changed by this step.';
      }
      if (/JWT expired|invalid JWT|PGRST301/i.test(t) && !/sign in again/i.test(t)) {
        return t + ' — Your sign-in has expired. Sign in again, then retry.';
      }
      // A dropped connection ("Failed to fetch" in Chrome, "Load failed" in
      // Safari, "NetworkError" in Firefox) says nothing about whether the
      // database already saved the change. Say so plainly instead of the raw
      // browser text, so nobody assumes "not saved" and does it twice (EXT3).
      if (/Failed to fetch|Load failed|NetworkError when attempting to fetch/i.test(t) && !/may or may not|cannot tell whether/i.test(t)) {
        return t.replace(/:?\s*(TypeError:\s*)?(Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.?)/i, '')
          + ' — The connection dropped before the dashboard heard back, so it cannot tell whether this was saved. Reload the page and check before trying again.';
      }
      // A gateway or hosting problem (502 / 503 / 504) arrives as a whole web
      // page, and a reply cut off half-way arrives as a fragment of data.
      // Neither says whether the database already saved the change, and the
      // raw text means nothing to a person (EXT4).
      const UNKNOWN = ' so the dashboard cannot tell whether this was saved. Wait a minute, reload the page and check before trying again.';
      const html = t.search(/<!DOCTYPE|<html[\s>]|<head[\s>]|<body[\s>]/i);
      if (html !== -1) {
        return t.slice(0, html).replace(/[\s:—-]+$/, '') + ' — The server sent back an error page instead of an answer (it may be briefly unavailable),' + UNKNOWN;
      }
      const fragment = t.search(/[[{]\s*("|\{|\[|$)/);
      // (whether the reply really ends cut off is judged on its true end)
      if (fragment !== -1 && !/[\]}]\s*$/.test(raw.length > 2000 ? raw.slice(-2000) : t.slice(fragment))) {
        return t.slice(0, fragment).replace(/[\s:—-]+$/, '') + ' — The server’s reply was cut off,' + UNKNOWN;
      }
      // The database gave up on this one step and undid it: two changes
      // collided (deadlock), it waited too long (statement timeout), or the
      // record was busy (lock not available). Unlike a dropped connection,
      // these are certain: the step was NOT saved (EXT6). Earlier steps of a
      // multi-step action are reported by the caller, as before.
      if (/deadlock detected|canceling statement due to (statement|lock) timeout|could not obtain lock on row/i.test(t) && !/try again/i.test(t)) {
        const why = /deadlock/i.test(t) ? 'two changes to the same records collided'
          : /lock timeout|could not obtain lock/i.test(t) ? 'the record was busy with another change'
          : 'the database took too long';
        return t.replace(/:?\s*(ERROR:\s*)?(deadlock detected|canceling statement due to (statement|lock) timeout|could not obtain lock on row in relation "[^"]*")\.?/i, '')
          + ' — The database undid this step because ' + why + '. Nothing was changed by this step. Wait a moment, reload the page and try again.';
      }
      if (/Too Many Requests|rate limit/i.test(t) && !/wait a minute/i.test(t)) {
        return t.replace(/:?\s*Too Many Requests\.?/i, '') + ' — The server is busy right now (too many requests). Nothing was changed by this step. Wait a minute, then try again.';
      }
      return t;
    }

    // Uploads: checked before anything is sent. Web pages, scripts and
    // programs could run code when the stored file is opened, and a very
    // large file would only fail after a long upload.
    const UPLOAD_MAX_BYTES = 50 * 1024 * 1024;
    function uploadProblem(file){
      if (!file) return null;
      // An empty (0-byte) file is almost always a failed download or a broken
      // export; storing it would look like a saved receipt with nothing in it.
      if (file.size === 0) return 'That file is empty (0 bytes), so it was not uploaded. Open it on your computer to check it, then try again. Nothing was saved.';
      if (file.size > UPLOAD_MAX_BYTES) return 'That file is ' + Math.ceil(file.size / 1048576) + ' MB; the limit is 50 MB. Nothing was uploaded.';
      if (/\.(html?|xhtml|svg|js|mjs|php|exe|bat|cmd|sh|msi)$/i.test(file.name || '')) {
        return 'Files of that type (web pages, scripts, programs) can’t be uploaded. Save it as a PDF or an image instead. Nothing was uploaded.';
      }
      return null;
    }


    // ---------- moved from owner-login.html on 2026-10-06 (modularization step 2c) ----------
    // Two-press confirmation for actions that are hard to undo: the first
    // press only re-labels the button; a second press within 4 seconds
    // returns true. Same pattern as product Delete.
    function confirmSecondPress(btn, armedLabel){
      if (btn.dataset.armed === '1') { btn.dataset.armed = '0'; return true; }
      const original = btn.dataset.label || btn.textContent;
      btn.dataset.label = original;
      btn.dataset.armed = '1';
      btn.textContent = armedLabel;
      setTimeout(() => {
        if (btn.dataset.armed === '1') { btn.dataset.armed = '0'; btn.textContent = original; }
      }, 4000);
      return false;
    }

    // Time plus a short random part: two uploads of the same name in the same
    // millisecond (two tabs, a fast retry) no longer collide on one path.
    function uploadStamp(){ return Date.now() + '-' + Math.random().toString(36).slice(2, 8); }

    // A storage-safe file name: letters, digits, dot, dash, underscore only
    // (no slashes, so no folders or "../"), no leading dots, and at most 100
    // characters with the extension kept, so very long names can't make the
    // upload fail at the storage limit.
    function safeStorageName(name){
      let n = String(name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '.').replace(/_+/g, '_').replace(/^[._]+/, '');
      if (!n || n === '_') n = 'file';
      if (n.length > 100) {
        const dot = n.lastIndexOf('.');
        const ext = dot > 0 && n.length - dot <= 10 ? n.slice(dot) : '';
        n = n.slice(0, 100 - ext.length) + ext;
      }
      return n;
    }

    // One typed number, checked before anything is saved (X3-05/06, 2026-10-06).
    // Returns '' when fine, otherwise a plain sentence saying what is wrong.
    // Blank is refused unless allowBlank (so a blank never silently becomes
    // 0), and "1e400", NaN, negatives (below min), huge values (above max)
    // and fractions (when integer) are refused instead of being saved or
    // silently cut.
    function numberInputError(raw, opts){
      const o = opts || {};
      const label = o.label || 'That value';
      const text = String(raw === null || raw === undefined ? '' : raw).trim();
      if (text === '') return o.allowBlank ? '' : label + ' is empty. Enter a number.';
      const n = Number(text);
      if (!Number.isFinite(n)) return label + ' must be a plain number: digits and one decimal point only (no $, commas, spaces or words), for example 1200.50.';
      const min = o.min === undefined ? 0 : o.min;
      const max = o.max === undefined ? 1e9 : o.max;
      if (o.minExclusive ? n <= min : n < min) return label + (o.minExclusive ? ' must be more than ' : ' cannot be less than ') + min + '.';
      if (n > max) return label + ' is too large (more than ' + max.toLocaleString('en-US') + ').';
      if (o.integer && !Number.isInteger(n)) return label + ' must be a whole number.';
      // Money: at most this many decimal places (2 = whole cents), so a
      // typo like 10.005 is caught instead of saved as a fraction of a cent.
      if (!o.integer && o.decimals !== undefined) {
        const f = Math.pow(10, o.decimals);
        if (Math.abs(Math.round(n * f) - n * f) > 1e-6) return label + (o.decimals === 2 ? ' can only go down to whole cents (2 decimal places).' : ' can have at most ' + o.decimals + ' decimal places.');
      }
      return '';
    }

    // ---- Date ranges (moved from the page, step 2d, EXT3). All use the
    // viewer's own calendar (Central for the business); "now" can be given
    // so tests can pin the date.
    // Today's date (or the given date) as YYYY-MM-DD on the viewer's own
    // calendar. toISOString() gives the UTC date instead, which in US time
    // zones is already "tomorrow" every evening.
    function localDateString(d){
      const t = d || new Date();
      return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
    }
    // Accounting: start of Today / last 7 days / This Month (local midnight), or null for all time.
    function acctRangeStart(range, now){
      now = now || new Date();
      if (range === 'today') return new Date(now.getFullYear(), now.getMonth(), now.getDate());
      // EXT8: local midnight 7 days ago, for orders AND expenses. It used to
      // be "now minus 7 x 24 h" for orders while expenses took that whole
      // day, so net profit compared two different windows.
      if (range === 'week') return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
      if (range === 'month') return new Date(now.getFullYear(), now.getMonth(), 1);
      return null; // all time
    }
    // Tax Records: This Year / Last Year as [start, end) at local midnight.
    function taxRangeStart(range, now){
      now = now || new Date();
      if (range === 'year') return { start: new Date(now.getFullYear(), 0, 1), end: null };
      if (range === 'lastyear') return { start: new Date(now.getFullYear() - 1, 0, 1), end: new Date(now.getFullYear(), 0, 1) };
      return { start: null, end: null }; // all time
    }

    // Agent error text can quote an e-mail address or a key from a failed
    // call. Shown on screen (and in screenshots people share), so mask them,
    // the same way Query C does, and cap the length (F3-06, EXT3).
    function maskSensitive(text){
      // EXT18: only the first 2,000 characters are examined (and 300 shown), so
      // a huge value cannot freeze the tab.
      const t = String(text === null || text === undefined ? '' : text).slice(0, 2000)
        .replace(/[^\s@:;,()<>]+@[^\s@:;,()<>]+/g, '[email]')
        .replace(/[A-Za-z0-9_.=+\/-]{24,}/g, '[token]');
      return t.length > 300 ? t.slice(0, 300) + '…' : t;
    }

    // EXT7: one key per US state for "Sales tax by state". Shopify sends the
    // full name ("California") and a code ("CA"); other sources may send
    // either, in any case or spacing. Grouping by the raw text split one
    // state into several rows. Outside the US: "Ontario (CA)".
    const US_STATE_CODES = {
      ALABAMA:'AL', ALASKA:'AK', ARIZONA:'AZ', ARKANSAS:'AR', CALIFORNIA:'CA', COLORADO:'CO', CONNECTICUT:'CT', DELAWARE:'DE',
      'DISTRICT OF COLUMBIA':'DC', FLORIDA:'FL', GEORGIA:'GA', HAWAII:'HI', IDAHO:'ID', ILLINOIS:'IL', INDIANA:'IN', IOWA:'IA',
      KANSAS:'KS', KENTUCKY:'KY', LOUISIANA:'LA', MAINE:'ME', MARYLAND:'MD', MASSACHUSETTS:'MA', MICHIGAN:'MI', MINNESOTA:'MN',
      MISSISSIPPI:'MS', MISSOURI:'MO', MONTANA:'MT', NEBRASKA:'NE', NEVADA:'NV', 'NEW HAMPSHIRE':'NH', 'NEW JERSEY':'NJ',
      'NEW MEXICO':'NM', 'NEW YORK':'NY', 'NORTH CAROLINA':'NC', 'NORTH DAKOTA':'ND', OHIO:'OH', OKLAHOMA:'OK', OREGON:'OR',
      PENNSYLVANIA:'PA', 'RHODE ISLAND':'RI', 'SOUTH CAROLINA':'SC', 'SOUTH DAKOTA':'SD', TENNESSEE:'TN', TEXAS:'TX', UTAH:'UT',
      VERMONT:'VT', VIRGINIA:'VA', WASHINGTON:'WA', 'WEST VIRGINIA':'WV', WISCONSIN:'WI', WYOMING:'WY', 'PUERTO RICO':'PR',
    };
    const US_CODES = new Set(Object.values(US_STATE_CODES));
    function taxStateKey(addr){
      if (!addr || typeof addr !== 'object') return null;
      const country = String(addr.country_code || '').trim().toUpperCase();
      const code = String(addr.province_code || '').trim().toUpperCase();
      const name = String(addr.province || '').trim().replace(/\s+/g, ' ');
      if (!code && !name) return null;
      if (country && country !== 'US') return (name || code) + ' (' + country + ')';
      if (US_CODES.has(code)) return code;
      const up = name.toUpperCase();
      if (US_CODES.has(up)) return up;
      return US_STATE_CODES[up] || name;
    }

    // EXT8: "Needs attention" checks. Pure: given what the page could read,
    // returns the findings to show. Each input is { ok: true, rows } or
    // { ok: false, error }; a failed read becomes an UNKNOWN finding (never
    // a silent zero). Levels: critical (data that cannot be right), action
    // (a person must do something), info (worth knowing; includes things
    // switched off on purpose), unknown (could not check).
    const ATTN_BUCKETS = ['available', 'reserved', 'damaged', 'sample', 'wholesale', 'promotional', 'returned', 'recalled'];
    function attentionFindings(inp, nowMs){
      const now = typeof nowMs === 'number' ? nowMs : Date.now();
      const out = [];
      const oldestOf = (rows, col) => rows.reduce((m, r) => (r[col] && (!m || r[col] < m) ? r[col] : m), null);
      function check(key, input, fn){
        if (!input) return;
        if (!input.ok) {
          out.push({ key, level: 'unknown', title: ATTN_TITLES[key] + ': could not check', count: null, oldest: null,
            page: ATTN_PAGES[key], why: 'The dashboard could not read this just now, so it cannot say whether anything is wrong. Not the same as "nothing found".',
            action: 'Press "Check again". If it stays like this, the data may be unreadable for your account: tell the owner.' });
          return;
        }
        const f = fn(input.rows || []);
        if (f && f.count > 0) out.push(Object.assign({ key, title: ATTN_TITLES[key], page: ATTN_PAGES[key], action: ATTN_ACTIONS[key] }, f));
      }
      check('negativeStock', inp.inventory, rows => {
        const bad = rows.filter(r => ATTN_BUCKETS.some(b => r[b] !== null && r[b] !== undefined && Number(r[b]) < 0));
        return { level: 'critical', count: bad.length, oldest: null, why: 'A stock count is below zero, which cannot be true. Something changed stock without a matching check. Look at the product\'s stock history.' };
      });
      check('receivedNotStocked', inp.receivedPOs, rows => {
        const bad = rows.filter(po => (po.purchase_order_items || []).some(l => l.product_id && Number(l.quantity_received || 0) !== Number(l.quantity || 0)));
        return { level: 'critical', count: bad.length, oldest: null, why: 'A purchase order is marked received, but some lines were not (fully) added to stock. Stock and the order disagree.' };
      });
      check('duplicatePoExpense', inp.poExpenses, rows => {
        const byNote = Object.create(null);
        rows.forEach(e => { const k = String(e.note || ''); if (k) byNote[k] = (byNote[k] || 0) + 1; });
        const dups = Object.keys(byNote).filter(k => byNote[k] > 1);
        return { level: 'critical', count: dups.length, oldest: null, why: 'The cost of a purchase order was logged more than once, so expenses are overstated. Delete the extra entry on Expenses.' };
      });
      check('overdueTasks', inp.openTasks, rows => {
        const late = rows.filter(t => t.due_at && Date.parse(t.due_at) < now);
        return { level: 'action', count: late.length, oldest: oldestOf(late, 'due_at'), why: 'Open tasks past their due date.' };
      });
      check('pendingApprovals', inp.pendingApprovals, rows => ({ level: 'action', count: rows.length, oldest: oldestOf(rows, 'created_at'),
        why: 'Requests waiting for your decision. Nothing happens until someone approves or rejects them.' }));
      check('urgentIncidents', inp.openIncidents, rows => {
        const hot = rows.filter(i => ['high', 'critical'].includes(String(i.severity || '').toLowerCase()));
        return { level: 'action', count: hot.length, oldest: oldestOf(hot, 'created_at'), why: 'Open incidents marked high or critical.' };
      });
      check('questionsToReview', inp.waitingQuestions, rows => {
        const r = rows.filter(q => q.status === 'needs_review' || q.status === 'new');
        return { level: 'action', count: r.length, oldest: oldestOf(r, 'created_at'), why: 'Customer questions with no reply sent yet (needs review, or no draft). Replies are never sent automatically.' };
      });
      check('lowStock', inp.inventory, rows => {
        const low = rows.filter(r => r.low_stock_threshold !== null && r.low_stock_threshold !== undefined && Number(r.available || 0) < Number(r.low_stock_threshold));
        return { level: 'action', count: low.length, oldest: null, why: 'Products below the low-stock level you set. Nothing is reordered automatically.' };
      });
      check('lateDeliveries', inp.openPOs, rows => {
        const today = new Date(now); today.setHours(0, 0, 0, 0);
        const late = rows.filter(po => ['ordered', 'shipped'].includes(po.status) && po.expected_at && new Date(po.expected_at + 'T00:00:00') < today);
        return { level: 'action', count: late.length, oldest: oldestOf(late, 'expected_at'), why: 'Ordered or shipped purchase orders past their expected date and not received yet.' };
      });
      check('returnsWaiting', inp.openReturns, rows => {
        const w = rows.filter(r => ['requested', 'approved', 'received'].includes(r.status));
        return { level: 'action', count: w.length, oldest: oldestOf(w, 'created_at'), why: 'Returns waiting for a step: decide (requested), receive (approved) or refund / close (received).' };
      });
      check('ordersWithoutItems', inp.ordersWithoutItems, rows => ({ level: 'action', count: rows.length, oldest: oldestOf(rows, 'placed_at'),
        why: 'Manual orders saved without their items. They count as revenue until finished or deleted (owner decision X6-14).' }));
      check('otherIncidents', inp.openIncidents, rows => {
        const r = rows.filter(i => !['high', 'critical'].includes(String(i.severity || '').toLowerCase()));
        return { level: 'info', count: r.length, oldest: oldestOf(r, 'created_at'), why: 'Other open incidents.' };
      });
      check('unknownServices', inp.services, rows => {
        const u = rows.filter(s => !['operational', 'degraded', 'down'].includes(s.status));
        return { level: 'info', count: u.length, oldest: null, why: 'Services whose status is not set or not recognised. Unknown is not the same as working.' };
      });
      check('servicesDown', inp.services, rows => {
        const d = rows.filter(s => s.status === 'down' || s.status === 'degraded');
        return { level: 'action', count: d.length, oldest: null, why: 'Services you marked down or degraded.' };
      });
      // EXT10b (missions 15/16): products known to be deactivated, when that read worked.
      const inactiveIds = inp.products && inp.products.ok ? new Set((inp.products.rows || []).filter(p => p.is_active === false).map(p => p.id)) : null;
      check('lowStockNotSet', inp.inventory, rows => {
        const unset = rows.filter(r => (r.low_stock_threshold === null || r.low_stock_threshold === undefined) && !(inactiveIds && inactiveIds.has(r.product_id)));
        return { level: 'info', count: unset.length, oldest: null, config: true,
          why: 'CONFIG REQUIRED: these products have no low-stock level, so the dashboard cannot say when they run low. It never guesses one.' };
      });
      if (inp.products) check('retiredWithStock', inp.products.ok ? inp.inventory : inp.products, rows => {
        const held = rows.filter(r => inactiveIds && inactiveIds.has(r.product_id) && ATTN_BUCKETS.some(b => Number(r[b] || 0) > 0));
        return { level: 'info', count: held.length, oldest: null,
          why: 'Deactivated products that still hold stock in some bucket. Not an error by itself: deactivating keeps history and stock.' };
      });
      check('agentsUnhealthy', inp.agentsUnhealthy, rows => ({ level: 'action', count: rows.length, oldest: null,
        why: 'Agents whose last run failed, or that have not run on schedule. ' + rows.map(r => '#' + r.num + ' ' + r.state).join(', ') + '.' }));
      check('agentsUnknown', inp.agentsUnknown, rows => ({ level: 'info', count: rows.length, oldest: null,
        why: 'Agents whose real state the dashboard cannot see (for example they run on GitHub Actions, or the schedule list could not be read). Unknown is not the same as running: ' + rows.map(r => '#' + r.num).join(', ') + '. (Administrator check: the read-only agent check, Query C, V2, or GitHub → Actions.)' }));
      check('agentsPaused', inp.agentsPaused, rows => ({ level: 'info', count: rows.length, oldest: null,
        why: 'Agents switched off. If that was on purpose, nothing is wrong.' }));
      check('orderSyncOff', inp.orderSyncFlag, rows => {
        const f = rows[0];
        return { level: 'info', count: f && f.enabled === false ? 1 : 0, oldest: null,
          why: 'Shopify order sync is off on purpose until the launch checks are done. Intentionally disabled, not broken.' };
      });
      // Backups: what the backup jobs reported (drafts/70, behind "Backup status on Home"),
      // else the dashboard cannot see them at all: always say so.
      const bl = inp.backupLine;
      if (bl && typeof bl === 'object' && typeof bl.title === 'string') {
        const lv = ['critical', 'unknown', 'action', 'info'].includes(bl.level) ? bl.level : 'unknown';
        // an old or failed backup is urgent, not a "data problem": its own badge word
        out.push(Object.assign({ key: 'backups', level: lv, title: bl.title,
          count: null, oldest: null, page: null, why: String(bl.why || ''), action: String(bl.action || '') }, lv === 'critical' ? { badge: 'Urgent' } : {}));
      } else {
        out.push({ key: 'backups', level: 'info', title: ATTN_TITLES.backups, count: null, oldest: null, page: null,
          why: 'The dashboard cannot see the backup jobs. Status: UNKNOWN until you check them (2 minutes, read-only; administrator steps: docs/ops/PRODUCTION_READONLY_VERIFICATION_EXT10.md, V1).',
          action: 'Owner: check that last night\'s backup finished (a two-minute look your administrator can do). The dashboard cannot see it from here.' });
      }
      const rank = { critical: 0, unknown: 1, action: 2, info: 3 };
      return out.sort((a, b) => rank[a.level] - rank[b.level]);
    }
    const ATTN_TITLES = {
      negativeStock: 'Stock below zero', receivedNotStocked: 'Received orders not fully in stock', duplicatePoExpense: 'Purchase-order cost logged twice',
      overdueTasks: 'Overdue tasks', pendingApprovals: 'Approvals waiting', urgentIncidents: 'Urgent incidents open', questionsToReview: 'Customer questions waiting',
      lowStock: 'Low stock', lateDeliveries: 'Late deliveries', returnsWaiting: 'Returns waiting for a step', ordersWithoutItems: 'Orders saved without items',
      otherIncidents: 'Other open incidents', unknownServices: 'Service status unknown', servicesDown: 'Services down or degraded',
      agentsPaused: 'Agents switched off', orderSyncOff: 'Shopify order sync is off', backups: 'Backups: not verified here',
      lowStockNotSet: 'Low-stock level not set', retiredWithStock: 'Deactivated products still holding stock',
      agentsUnhealthy: 'Agents failed or not running on schedule', agentsUnknown: 'Agents in an unknown state',
    };
    // EXT10b (mission 3): the expected next step for each check, in plain words.
    const ATTN_ACTIONS = {
      negativeStock: 'Open Inventory, look at the product\'s stock history, then correct the count with a manual adjustment and a reason.',
      receivedNotStocked: 'Open the purchase order: add the missing stock with a manual adjustment (reason: the PO number). Do not receive it again.',
      duplicatePoExpense: 'Open Expenses and delete the extra copy of the purchase-order cost (it goes to the recycle bin).',
      overdueTasks: 'Finish them, or reopen and change the due date.',
      pendingApprovals: 'Approve or reject each request (your password is asked).',
      urgentIncidents: 'Open each incident, work it, and record what was done.',
      questionsToReview: 'Read each question and its draft; reply outside the dashboard, then mark it handled.',
      lowStock: 'Decide whether to reorder (nothing is ordered automatically).',
      lateDeliveries: 'Contact the supplier, or update the expected date.',
      returnsWaiting: 'Take the next step on each return (approve or reject, receive, refund record or close).',
      ordersWithoutItems: 'Add the missing items to each order, or delete the order if it was a mistake.',
      otherIncidents: 'Review when there is time.',
      unknownServices: 'Set each service\'s status on Continuity (operational, degraded or down).',
      servicesDown: 'Check the service; update its status when it is back.',
      agentsPaused: 'Nothing, if they were switched off on purpose.',
      orderSyncOff: 'Nothing until launch: it is off on purpose.',
      lowStockNotSet: 'Owner decision: set a low-stock level on each product that should have one (Products page), or leave it unset.',
      retiredWithStock: 'Decide: sell it, write it off with a manual adjustment and a reason, or reactivate the product.',
      agentsUnhealthy: 'Open AI Agents, read the last error; do not change data by hand to "catch up" — tell the owner.',
      agentsUnknown: 'Administrator: confirm whether the agents are running (AI Agent Activity shows their last runs). Do not assume they are running.',
    };
    const ATTN_PAGES = {
      negativeStock: 'inventoryPanel', receivedNotStocked: 'purchaseOrdersPanel', duplicatePoExpense: 'expensesPanel', overdueTasks: 'tasksPanel',
      pendingApprovals: 'approvalsPanel', urgentIncidents: 'incidentsPanel', questionsToReview: 'inquiriesPanel', lowStock: 'inventoryPanel',
      lateDeliveries: 'purchaseOrdersPanel', returnsWaiting: 'returnsPanel', ordersWithoutItems: 'accountingPanel', otherIncidents: 'incidentsPanel',
      unknownServices: 'continuityPanel', servicesDown: 'continuityPanel', agentsPaused: 'aiPanel', orderSyncOff: 'flagsPanel', backups: null,
      lowStockNotSet: 'inventoryPanel', retiredWithStock: 'inventoryPanel', agentsUnhealthy: 'aiPanel', agentsUnknown: 'aiPanel',
    };

  // ---- EXT10: request keys (U42) ----
  // A random key for one save attempt (UUID v4 from crypto.getRandomValues).
  function newRequestKey(){
    const b = new Uint8Array(16); crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  // What is being saved, in a stable form (key order does not matter).
  function keyFingerprint(row){
    try { return JSON.stringify(row, Object.keys(row || {}).sort()); } catch (e) { return ''; }
  }
  // A key made from a fixed text, for an action that may happen only once per
  // record: every tab and every retry makes the same key. A 128-bit FNV-1a mix
  // (crypto.subtle is unavailable on plain http test pages), shaped like a UUID.
  function fixedRequestKey(text){
    const parts = [0x811c9dc5, 0x01000193 ^ 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35].map(seed => {
      let h = seed >>> 0;
      for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      return h.toString(16).padStart(8, '0');
    }).join('');
    return parts.slice(0, 8) + '-' + parts.slice(8, 12) + '-8' + parts.slice(13, 16) + '-' + ((parseInt(parts[16], 16) & 3) | 8).toString(16) + parts.slice(17, 20) + '-' + parts.slice(20, 32);
  }

  // ---- EXT10: nightly integrity check states (U43) ----
  // One check: PASS (0 found), WARN (stuck work / probable duplicate), FAIL
  // (points at the wrong thing / impossible value), UNKNOWN (unreadable count).
  function nightlyCheckLevel(row){
    // EXT15 (property test): only a real whole-number count counts. Number('')
    // and Number([]) are 0 and Number(true) is 1, so a blank, a list or a
    // true/false used to read as PASS or WARN; anything else is UNKNOWN now.
    const f = row && row.found;
    const isCount = (typeof f === 'number' && Number.isInteger(f)) || (typeof f === 'string' && /^\s*\d+\s*$/.test(f));
    const n = isCount ? Number(f) : NaN;
    if (row == null || !isCount || !Number.isFinite(n) || n < 0) return 'UNKNOWN';
    if (n === 0) return 'PASS';
    return /points at the wrong thing|impossible value/i.test(String(row.section || '')) ? 'FAIL' : 'WARN';
  }
  // The whole card. lastAttempt / lastOk: newest run and newest successful run.
  function nightlyOverall(lastAttempt, lastOk, results, now, staleMs){
    if (!lastAttempt) return 'NOT VERIFIED';
    if (lastAttempt.status === 'failed') return 'FAIL';
    if (!lastOk) return lastAttempt.status === 'running' ? 'NOT VERIFIED' : 'UNKNOWN';
    const t = new Date(lastOk.started_at).getTime();
    if (!Number.isFinite(t) || now - t > staleMs) return 'STALE';
    const levels = (results || []).map(nightlyCheckLevel);
    if (levels.includes('FAIL')) return 'FAIL';
    if (levels.includes('UNKNOWN') || !levels.length) return 'UNKNOWN';
    if (levels.includes('WARN')) return 'WARN';
    return 'PASS';
  }

  // Bump API when a helper's name or arguments change, so a page that loaded
  // an older copy refuses to start instead of running mixed code.
  window.HE.helpers = Object.freeze({
    API: 9, // EXT10: request-key and nightly-check helpers added
    esc,
    csvCell,
    fmtMoney,
    fmtDateOnly,
    CLOSED_WORDS,
    isClosedStatus,
    isOverdue,
    classifyOrderStatus,
    refundsToSubtract,
    poLinesTotal,
    poGrandTotal,
    likeLiteral,
    returnLineValue,
    fmtAccountNumber,
    deviceLabel,
    timeAgo,
    startOfWeekMonday,
    rollupReports,
    BUSINESS_RULE_WHOLE_NUMBER_LIMITS,
    businessRuleValueError,
    TAX_CATEGORY_MAP,
    isNetworkError,
    boolGuard,
    noRowsChanged,
    staleMessage,
    explainDbError,
    UPLOAD_MAX_BYTES,
    uploadProblem,
    confirmSecondPress,
    uploadStamp,
    safeStorageName,
    numberInputError,
    localDateString,
    acctRangeStart,
    taxRangeStart,
    maskSensitive,
    taxStateKey,
    attentionFindings,
    newRequestKey,
    fixedRequestKey,
    keyFingerprint,
    nightlyCheckLevel,
    nightlyOverall,
  });
})();
