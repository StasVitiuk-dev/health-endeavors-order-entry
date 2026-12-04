// PREVIEW PAGES — SHARED DOM HELPERS for the Marketing Command Center, Customer Accounts and Wholesale Partner Portal pages.
// Builds elements ONLY through the dashboard's injected safe builder h() (createElement + setAttribute + text nodes): no innerHTML, no HTML strings, no inline
// handlers (listeners are added in code), no inline styles, no network, no storage. Dual-mode (Node require + browser HE.mcc namespace).
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-dom'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const LABEL_TEXT = { SIMULATED: 'Fixture', UNKNOWN: 'Unknown', OWNER_INPUT_REQUIRED: 'Owner decision needed', PLACEHOLDER: 'Placeholder', SUPPLIED_BY_PERSON: 'Typed in by a person', UNCONFIGURED: 'Not connected' };
  // Plain-English words for the codes the engines return, so a refusal never shows as a bare code.
  const CODE_TEXT = { ROLE_NOT_ALLOWED: 'Your role is not allowed to do this.', UNKNOWN_ROLE: 'Your role is not recognised, so nothing is allowed.', FLAG_OFF: 'This preview is switched off.', KILLED: 'The kill switch is engaged.',
    GLOBAL_KILL: 'The kill switch is engaged.', AGENT_KILLED: 'That agent is killed.', FORBIDDEN_ACTION: 'This action can never be done from the dashboard.', NOT_APPROVABLE: 'It cannot be approved yet; see what is blocking it.',
    NOT_IN_REVIEW: 'It has to be submitted for review first.', NOTE_REQUIRED: 'A short written note is required.', NO_EVIDENCE: 'Evidence (a written note) is required.', SENSITIVE_TEXT: 'That text looks like it contains sensitive information, which is not allowed here.',
    NOT_ENABLED: 'That agent is OFF; the owner must enable it first.', AGENT_PAUSED: 'That agent is paused.', BAD_STATE: 'It is not in a state where that can be done.', UNKNOWN_ITEM: 'Not found.', INVALID: 'Some details are missing or not valid.',
    CODE_MUST_BE_FOUR_DIGITS: 'A code is exactly four digits.', CODE_TOO_GUESSABLE: 'That code is too easy to guess.', CODE_ALREADY_ACTIVE: 'That code is already in use by an active invitation.', BAD_LIFETIME: 'The lifetime must be 1 to 60 days.',
    LABEL_REQUIRED_MAX_60: 'A short label (up to 60 characters) is required.', INVITATION_NOT_ACTIVE: 'That invitation is no longer active.', INVITE_REQUIRED: 'An invitation is required.', EMAIL_NOT_VERIFIED_OR_BAD_STATE: 'The business email must be verified first.',
    DEPENDS_ON: 'Other decisions must be made first.', REASON_REQUIRED: 'Pick a reason first.', NEED_TIME: 'The time is missing.', UNCONFIGURED: 'Not connected yet.', RATE_LIMITED: 'Too many tries; please wait.', LOCKED_OUT: 'Too many tries; please wait.',
    GLOBAL_COOLDOWN: 'A pause is in effect after too many wrong tries.', WRITTEN_REFERENCE_REQUIRED: 'A written reference of at least 20 characters is required.', NOT_READY: 'It is not ready; see what is blocking it.' };
  const codeText = (c) => CODE_TEXT[c] || String(c || 'Not done').toLowerCase().replace(/_/g, ' ');
  const txt = (x) => (x == null || x === '') ? '—' : String(x);
  const WORDS = {
    OFF: 'Off', ENABLED_DRAFT_ONLY: 'On (drafts only)', PAUSED: 'Paused (a person must restart it)', KILLED: 'Stopped (kill switch)', DISABLED: 'Disabled (the page switch is off)',
    UNKNOWN: 'Unknown (nothing is connected)', OK: 'OK', NEEDS_PERSON: 'Needs a person', RETRYING: 'Waiting to retry', RETRY_WAITING: 'Waiting to retry', NEVER_RUN: 'Never run',
    MANUAL_ONLY: 'Manual only', TEMPLATE_ONLY: 'Templates only (no outside service)', UNCONFIGURED: 'Not set up',
    DRAFT: 'Draft', BLOCKED: 'Blocked (something is missing)', IN_REVIEW: 'In review', CHANGES_REQUESTED: 'Changes requested', APPROVED_FOR_MANUAL_USE: 'Approved for a person to do by hand',
    MARKED_DONE_BY_PERSON: 'Marked done by a person', REJECTED: 'Rejected', DISMISSED: 'Dismissed', FINDING_OPEN: 'Finding to read', FAILED: 'Failed', DEAD_LETTER: 'Gave up (needs a person)',
    OWNER_INPUT_REQUIRED: 'Waiting for the owner', OWNER_DECISION: 'Owner decision needed', PLANNED: 'Planned', DONE: 'Done'
  };

  // Returns the helper set bound to one h() builder.
  let uid = 0;   // shared by every page set, so generated ids are unique across the whole document
  function make(h, isNode) {
    if (typeof h !== 'function') throw new Error('he-mcc-dom: inject the h() DOM builder');
    const nodeLike = typeof isNode === 'function' ? isNode : (x) => typeof Node !== 'undefined' && x instanceof Node;
    const D = {
      txt, codeText,
      // A page shell: one <section> with a heading and a one-line plain-English purpose.
      page(id, title, intro, ...kids) {
        return h('section', { class: 'mccPage', 'data-mcc-page': id, 'data-state': 'OK' }, h('h2', { class: 'mccTitle', tabindex: '-1' }, title), intro ? h('p', { class: 'mccIntro' }, intro) : null, ...kids);
      },
      // The off/blocked shell shown when a preview is not switched on or has been killed. No data is built behind it.
      shell(id, title, state, note) {
        return h('section', { class: 'mccPage', 'data-mcc-page': id, 'data-state': state }, h('h2', { class: 'mccTitle', tabindex: '-1' }, title), h('p', { class: 'mccState', 'data-state': state, role: 'status' }, note));
      },
      banner(text, kind) { return h('p', { class: 'mccBanner mccBanner-' + (kind || 'info'), role: kind === 'stop' ? 'alert' : 'note' }, text); },
      h3: (t) => h('h3', { class: 'mccH3' }, t),
      p: (t, cls) => h('p', { class: cls || 'mccP' }, t),
      note: (t) => h('p', { class: 'mccNote' }, t),
      badge(text, tone) { return h('span', { class: 'mccBadge mccBadge-' + (tone || 'plain') }, txt(text)); },
      // Key/value list. Rows: { k, v, label? } where label tells the reader what kind of value it is (fixture, unknown, owner decision…).
      kv(rows) {
        const cells = []; for (const r of (rows || [])) cells.push(h('dt', null, r.k), h('dd', { 'data-label': r.label || null }, txt(r.v), r.label && LABEL_TEXT[r.label] ? h('span', { class: 'mccTag' }, ' · ' + LABEL_TEXT[r.label]) : null));
        return h('dl', { class: 'mccKv' }, cells);
      },
      // A status code in plain words for a person who does not read code. Unknown codes still read sensibly (capital letter, spaces).
      say(code) {
        if (code == null || code === '') return '—';
        const c = String(code); if (WORDS[c]) return WORDS[c];
        return /^[A-Z][A-Z0-9_]*$/.test(c) ? c.charAt(0) + c.slice(1).toLowerCase().replace(/_/g, ' ') : c;
      },
      list(items) { return h('ul', { class: 'mccList' }, (items || []).map(i => h('li', null, i))); },
      // A real table with a caption and header cells. cols: [{key, label}], rows: objects (primitive values only).
      table(caption, cols, rows, emptyText) {
        const body = (rows || []);
        if (!body.length) return h('p', { class: 'mccEmpty' }, emptyText || 'Nothing here yet.');
        // The hint is shown only on a phone (CSS), where a wide table scrolls sideways inside its box.
        return h('div', { class: 'mccTableBox' },
          h('p', { class: 'mccScrollHint' }, 'Swipe sideways to see every column.'),
          h('div', { class: 'mccTableWrap', role: 'region', 'aria-label': caption, tabindex: '0' },
            h('table', { class: 'mccTable' }, h('caption', null, caption),
              h('thead', null, h('tr', null, cols.map(c => h('th', { scope: 'col' }, c.label)))),
              h('tbody', null, body.map(r => h('tr', null, cols.map((c, i) => (i === 0 ? h('th', { scope: 'row' }, txt(r[c.key])) : h('td', null, r[c.key] && nodeLike(r[c.key]) ? r[c.key] : txt(r[c.key]))))))))
          )
        );
      },
      // Buttons never submit a form and never use inline handlers.
      btn(label, onClick, opts) {
        const o = opts || {};
        const b = h('button', { type: 'button', class: 'mccBtn' + (o.danger ? ' mccBtn-danger deny' : '') + (o.quiet ? ' mccBtn-quiet secondary' : ''), disabled: o.disabled === true, title: o.title || null, 'aria-label': o.aria || null }, label);
        if (typeof onClick === 'function' && !o.disabled) b.addEventListener('click', onClick);
        return b;
      },
      id: (p) => 'mcc-' + (p || 'f') + '-' + (++uid),
      // A labelled control. `control` is built by the caller; the label is tied to it by id.
      field(label, control, hint) {
        const id = control.getAttribute('id') || D.id('field'); control.setAttribute('id', id);
        return h('div', { class: 'mccField' }, h('label', { for: id }, label), control, hint ? h('span', { class: 'mccHint' }, hint) : null);
      },
      input(attrs) { return h('input', Object.assign({ type: 'text', class: 'mccInput', autocomplete: 'off' }, attrs || {})); },
      select(options, value, attrs) {
        const s = h('select', Object.assign({ class: 'mccInput' }, attrs || {}), options.map(o => { const v = typeof o === 'string' ? o : o.value; const l = typeof o === 'string' ? o : o.label; return h('option', { value: v, selected: v === value }, l); }));
        return s;
      },
      textarea(attrs) { return h('textarea', Object.assign({ class: 'mccInput', rows: '3' }, attrs || {})); },
      // A permanent polite status line for the result of an action.
      status(text, tone) { return h('p', { class: 'mccStatus mccStatus-' + (tone || 'info'), role: 'status', 'aria-live': 'polite' }, text || ''); },
      row: (...kids) => h('div', { class: 'mccRow' }, ...kids),
      group: (...kids) => h('div', { class: 'mccGroup' }, ...kids),
      details(summary, ...kids) { return h('details', { class: 'mccDetails' }, h('summary', null, summary), ...kids); },
    };
    return D;
  }
  return { make, LABEL_TEXT, CODE_TEXT, codeText, txt };
}));
