// MARKETING COMMAND CENTER (MCC) — DASHBOARD PREVIEW PAGES (draft-only; fixtures only).
// Nine pages, shown only when the preview flag is on. They run the engines in memory inside this browser tab. Nothing is sent, published, scheduled, spent or connected:
// "approved" means "approved for a person to do by hand". Every agent starts OFF; the signed-in person's real role decides what each button may do.
// Built only with the injected safe builder h(). Dual-mode (browser HE.mcc namespace; Node require for tests that supply a fake h).
(function (root, factory) {
  'use strict';
  const req = (typeof require === 'function' && typeof module !== 'undefined' && module.exports);
  const m = (n) => req ? require('./' + n + '.js') : (root && root.HE && root.HE.mcc && root.HE.mcc[n]);
  const api = factory({ dom: m('he-mcc-dom'), demo: m('he-mcc-demo'), gov: m('he-mcc-governance'), reg: m('he-mcc-registry'), jobs: m('he-mcc-jobs'), content: m('he-mcc-content'), aud: m('he-mcc-audience'),
    attr: m('he-mcc-attribution'), ugc: m('he-mcc-ugc'), sup: m('he-mcc-support'), rd: m('he-mcc-readiness') });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && root.HE) { (root.HE.mcc = root.HE.mcc || {})['he-mcc-pages'] = api; }
}(typeof globalThis !== 'undefined' ? globalThis : this, function (M) {
  'use strict';
  const PAGES = [
    { id: 'mccCommandPanel', label: 'Marketing Command Center' },
    { id: 'mccCalendarPanel', label: 'Campaign Calendar' },
    { id: 'mccLibraryPanel', label: 'Content Library' },
    { id: 'mccQueuePanel', label: 'Drafts & Approvals' },
    { id: 'mccAudiencesPanel', label: 'Audiences' },
    { id: 'mccAttributionPanel', label: 'Attribution' },
    { id: 'mccUgcPanel', label: 'Reviews & UGC Permission' },
    { id: 'mccSupportPanel', label: 'Support Workspace' },
    { id: 'mccAgentsPanel', label: 'Marketing Agents' },
    { id: 'mccLaunchPanel', label: 'Marketing Launch Gate' },
  ];
  const TITLES = PAGES.reduce((a, p) => { a[p.id] = p.label; return a; }, {});
  const GUARANTEES = ['Nothing is sent, published, scheduled, posted or spent from here.', 'Every agent starts OFF and can only draft, monitor, classify or recommend.', 'Anything the owner has not supplied (a fact, a price, a claim, consent) shows as a visible placeholder and blocks approval.',
    'Approval belongs to the owner and means "approved for a person to do by hand".', 'Editing a draft after approval cancels the approval.', 'Every action, including every refusal, is written to a tamper-evident audit trail.'];

  function create(ctx) {
    const h = ctx.h; const D = M.dom.make(h, ctx.isNode);
    let world = null; const msgs = {}; let reply = null; let link = null;
    const W = () => world || (world = M.demo.buildMcc(ctx.now()));
    const actor = () => ({ role: String(ctx.role() || 'visitor'), id: 'signed-in' });
    const now = () => ctx.now();
    const say = (page, res, okText) => { const ok = !!(res && res.ok); const text = ok ? okText : 'Not done. ' + M.dom.codeText(res && (res.code || res.reason)) + (res && res.blockers ? ' Blocking: ' + res.blockers.join(', ') + '.' : '') + (res && res.problems ? ' (' + res.problems.join(', ') + ')' : ''); msgs[page] = { tone: ok ? 'good' : 'bad', text }; ctx.announce(text); ctx.redraw(page); return ok; };
    const statusLine = (page) => { const s = msgs[page]; return D.status(s ? s.text : '', s ? s.tone : 'info'); };
    const head = () => [D.banner('PREVIEW with made-up data. Draft-only: nothing is sent, published, scheduled or spent, and no provider is connected.', 'preview')];
    const killed = () => W().reg.gstate().globalKill;

    function command() {
      const w = W(); const P = 'mccCommandPanel'; const a = actor(); const reg = w.reg; const counts = w.queue.counts(); const gs = w.board.summary(); const agents = reg.agents();
      const kids = [...head(), killed() ? D.banner('GLOBAL KILL SWITCH ENGAGED: every agent and every action is refused until the owner lifts it.', 'stop') : D.banner('Global kill switch is off.', 'ok'),
        D.row(D.btn(killed() ? 'Lift global kill (owner)' : 'Pull the global kill switch', () => { const r = killed() ? reg.liftKillAll(a, now()) : reg.killAll(a, now()); say(P, r, killed() ? 'Global kill lifted.' : 'Global kill engaged: everything stopped.'); }, { danger: !killed(), quiet: killed() })), statusLine(P),
        D.h3('At a glance'), D.kv([{ k: 'Agents enabled (of ' + agents.length + ')', v: agents.filter(x => x.state === 'ENABLED_DRAFT_ONLY').length }, { k: 'Drafts waiting for the owner', v: w.queue.waitingForOwner().length },
          { k: 'Drafts blocked (missing facts or claims)', v: counts.BLOCKED }, { k: 'Open findings to read', v: counts.FINDING_OPEN }, { k: 'Launch gates still open', v: gs.open + ' of ' + gs.total, label: 'OWNER_INPUT_REQUIRED' }, { k: 'Real performance figures', v: 'None (nothing is connected)', label: 'UNKNOWN' }]),
        D.h3('What this preview guarantees'), D.list(GUARANTEES),
        D.h3('Pages'), D.list(PAGES.slice(1).map(p => p.label))];
      const au = a.role === 'owner' || a.role === 'administrator' ? w.trail.verify() : null;
      kids.push(D.h3('Audit trail'));
      if (!au) kids.push(D.status('The audit trail is shown to the owner and administrators only.', 'info'));
      else kids.push(D.kv([{ k: 'Entries', v: w.trail.all().length }, { k: 'Chain intact', v: au.ok ? 'Yes' : 'NO: tampering suspected' }]), D.table('Latest audit entries', [{ key: 'at', label: 'When' }, { key: 'who', label: 'Who' }, { key: 'action', label: 'Action' }, { key: 'target', label: 'Target' }, { key: 'outcome', label: 'Result' }, { key: 'code', label: 'Code' }],
        w.trail.all().slice(-20).reverse().map(e => ({ at: String(e.at || '').replace('T', ' ').slice(0, 19), who: (e.actor && e.actor.role) || '—', action: e.action, target: e.target, outcome: e.outcome, code: e.code }))));
      return D.page(P, TITLES[P], 'One place to see what the marketing helpers are doing, and one switch to stop them all.', ...kids);
    }

    function calendar() {
      const w = W(); const P = 'mccCalendarPanel'; const a = actor(); const slots = w.ws.slots();
      const date = D.input({ type: 'date', value: now().slice(0, 10) }), ch = D.select(M.content.CHANNELS, 'organic_social'), topic = D.input({ maxlength: '80' });
      const items = w.ws.items(); const it = D.select([{ value: '', label: '(no content yet)' }].concat(items.map(i => ({ value: i.id, label: i.title }))), '');
      return D.page(P, TITLES[P], 'A plan of what a person intends to do, and when. A slot is a note; nothing is scheduled with any service.', ...head(), D.note('At most ' + M.content.DEFAULT_MAX_PER_CHANNEL_PER_DAY + ' slot per channel per day by default (a proposed limit the owner can change).'),
        D.table('Planned slots', [{ key: 'date', label: 'Date' }, { key: 'channel', label: 'Channel' }, { key: 'topic', label: 'Topic' }, { key: 'status', label: 'Status' }, { key: 'blk', label: 'Ready?' }, { key: 'act', label: 'Action' }],
          slots.map(s => { const b = w.ws.blockers(s.id, now()); return { date: s.date, channel: s.channel, topic: s.topic || (s.itemId || '—'), status: D.say(s.status), blk: b.length ? 'Not ready: ' + b.join(', ') : 'Ready for a person', act: s.status === 'PLANNED' ? h('span', null, D.btn('Done by hand', () => say(P, w.ws.markSlotDone(a, s.id, 'done by a person', now()), 'Noted as done by a person. The dashboard did nothing.'), { quiet: true, aria: 'Mark ' + s.id + ' done by hand' }), D.btn('Cancel', () => say(P, w.ws.cancelSlot(a, s.id, now()), 'Slot cancelled.'), { quiet: true, aria: 'Cancel ' + s.id })) : '—' }; }), 'No slots yet.'),
        D.h3('Add a slot'), D.field('Date', date), D.field('Channel', ch), D.field('Topic (short note)', topic), D.field('Content from the library (optional)', it),
        D.row(D.btn('Add slot', () => say(P, w.ws.addSlot(a, { date: date.value, channel: ch.value, topic: topic.value, itemId: it.value || undefined }, now()), 'Slot added. Nothing was scheduled anywhere.'))), statusLine(P));
    }

    function library() {
      const w = W(); const P = 'mccLibraryPanel'; const a = actor(); const items = w.ws.items(); const c = w.ws.itemCounts();
      const title = D.input({ maxlength: '100' }), type = D.select(M.content.TYPES, 'post'), ch = D.select(M.content.CHANNELS, 'organic_social'), subject = D.input({ maxlength: '150' }), body = D.textarea({ maxlength: '2000' });
      return D.page(P, TITLES[P], 'Drafts and ideas kept in one place, checked for health and result claims before anyone can approve them.', ...head(),
        D.kv(Object.keys(c).filter(k => c[k]).map(k => ({ k, v: c[k] }))),
        D.table('Content items', [{ key: 'title', label: 'Title' }, { key: 'type', label: 'Type' }, { key: 'channel', label: 'Channel' }, { key: 'status', label: 'Status' }, { key: 'why', label: 'Blocked by' }, { key: 'act', label: 'Action' }],
          items.map(i => ({ title: i.title, type: i.type, channel: i.channel, status: D.say(i.status), why: i.status === 'BLOCKED' ? [(i.unknownFacts || []).length ? 'missing facts' : null, !i.claimsOk ? 'a claim' : null, 'placeholder text'].filter(Boolean).join(', ') : '—',
            act: h('span', null, i.status === 'DRAFT' ? D.btn('Submit for review', () => say(P, w.ws.submitItem(a, i.id, now()), 'Submitted for the owner.'), { quiet: true, aria: 'Submit ' + i.title }) : null, i.status === 'IN_REVIEW' ? D.btn('Approve (owner)', () => say(P, w.ws.approveItem(a, i.id, now()), 'Approved for a person to use by hand.'), { aria: 'Approve ' + i.title }) : null, D.btn('Archive', () => say(P, w.ws.archiveItem(a, i.id, now()), 'Archived.'), { quiet: true, aria: 'Archive ' + i.title })) })), 'Nothing here yet.'),
        D.h3('Add a draft'), D.field('Title', title), D.field('Type', type), D.field('Channel', ch), D.field('Subject (emails)', subject), D.field('Text', body, 'Do not state a result, a price, a health claim or a date unless the owner has approved it.'),
        D.row(D.btn('Add draft', () => say(P, w.ws.addItem(a, { type: type.value, channel: ch.value, title: title.value, subject: subject.value, body: body.value }, now()), 'Draft added.'))), statusLine(P));
    }

    function queue() {
      const w = W(); const P = 'mccQueuePanel'; const a = actor(); const list = w.queue.list(); const note = D.input({ maxlength: '300', 'aria-label': 'Note' });
      const job = D.select(M.jobs.JOB_TYPES.map(j => ({ value: j.id, label: j.label + ' (' + j.produces.toLowerCase() + ')' })), 'welcome_email');
      const kids = [...head(), D.banner('Approve = "a person may now do this by hand". It does not send, schedule or post anything.', 'info'), statusLine(P),
        D.h3('Ask an agent for a draft or a finding'), D.field('What', job, 'The agent must be enabled first (Marketing Agents page). Facts the owner has not supplied appear as placeholders and block approval.'),
        D.row(D.btn('Ask', () => say(P, w.queue.enqueue(a, job.value, {}, now()), 'Requested. See the result below.'))), D.field('Note for an action below (changes requested, mark done)', note)];
      if (!list.length) kids.push(D.p('Nothing yet.', 'mccEmpty'));
      for (const i of list) {
        const p = i.payload || {}; const ready = i.kind === 'DRAFT' ? w.queue.readiness(i.id) : [];
        const btns = [];
        if (i.kind === 'DRAFT') {
          if (['DRAFT', 'CHANGES_REQUESTED'].includes(i.status)) btns.push(D.btn('Submit for review', () => say(P, w.queue.submit(a, i.id, now()), 'Submitted.'), { quiet: true }));
          if (i.status === 'IN_REVIEW') btns.push(D.btn('Approve (owner)', () => say(P, w.queue.approve(a, i.id, now()), 'Approved for a person to do by hand. Nothing was sent.')), D.btn('Request changes', () => say(P, w.queue.requestChanges(a, i.id, note.value, now()), 'Changes requested.'), { quiet: true }), D.btn('Reject', () => say(P, w.queue.reject(a, i.id, now()), 'Rejected.'), { danger: true }));
          if (i.status === 'APPROVED_FOR_MANUAL_USE') btns.push(D.btn('A person did this by hand', () => say(P, w.queue.markDone(a, i.id, note.value || 'done by hand', now()), 'Recorded. The dashboard did nothing itself.'), { quiet: true }));
          if (['FAILED', 'DEAD_LETTER'].includes(i.status)) btns.push(D.btn('Retry', () => say(P, w.queue.retry(a, i.id, now()), 'Retried.'), { quiet: true }));
        } else if (i.status === 'FINDING_OPEN') btns.push(D.btn('Acknowledge', () => say(P, w.queue.acknowledge(a, i.id, now()), 'Acknowledged.'), { quiet: true }), D.btn('Dismiss', () => say(P, w.queue.dismiss(a, i.id, now()), 'Dismissed.'), { quiet: true }));
        kids.push(D.group(D.h3(i.id + ': ' + i.jobType.replace(/_/g, ' ')), D.kv([{ k: 'Status', v: D.say(i.status) }, { k: 'Agent', v: i.agentId }, i.lastError ? { k: 'Last error', v: i.lastError } : null].filter(Boolean)),
          i.kind === 'DRAFT' ? D.group(D.p('Subject: ' + M.dom.txt(p.subject)), h('pre', { class: 'mccPre', tabindex: '0' }, String(p.body || '')), (p.unknownFacts || []).length ? D.banner('Missing facts the owner must supply: ' + p.unknownFacts.join(', '), 'warn') : null, !p.claimsOk ? D.banner('A health or result claim was found. Remove it.', 'stop') : null,
            ready.length ? D.note('Cannot be used yet: ' + ready.join(', ')) : null) : D.group(D.p(M.dom.txt(p.title)), D.note(M.dom.txt(p.note)), (p.items || []).length ? D.list(p.items.map(x => (typeof x === 'string' ? x : [x.id, x.label || x.issue, x.status].filter(Boolean).join(' · ')))) : null),
          D.row(...btns)));
      }
      return D.page(P, TITLES[P], 'Everything the helpers produced waits here for a person. Drafts can be approved by the owner; findings are only read.', ...kids);
    }

    function audiences() {
      const w = W(); const P = 'mccAudiencesPanel'; const a = actor(); const list = w.audiences.all();
      return D.page(P, TITLES[P], 'Who a message could go to, described in words. No customer list exists here, so every size is unknown.', ...head(), statusLine(P),
        ...list.map(s => D.group(D.h3(s.name), D.p(w.audiences.describe(s.id)), D.kv([{ k: 'Status', v: D.say(s.status) }, { k: 'Size', v: s.size, label: 'UNKNOWN' }, { k: 'Minimum size', v: s.minSize == null ? '—' : s.minSize, label: s.minSize == null ? 'OWNER_INPUT_REQUIRED' : null }, { k: 'Needs consent', v: s.consentNeeded.replace(/_/g, ' ').toLowerCase() }, { k: 'Always excludes', v: s.suppression.join(', ').toLowerCase().replace(/_/g, ' ') }]),
          D.p('Before it could ever be used: ' + w.audiences.eligibilityGate(s.id).join(', ').toLowerCase().replace(/_/g, ' ')), D.row(D.btn('Approve the definition (owner)', () => say(P, w.audiences.approve(a, s.id, now()), 'Definition approved. It still cannot be used without consent and a list source.'), { quiet: true, aria: 'Approve the definition of ' + s.name })))));
    }

    function attribution() {
      const w = W(); const P = 'mccAttributionPanel'; const sc = M.attr.scorecard({});
      const base = D.input({ value: 'https://example.com/' }), channel = D.select(M.attr.CHANNELS, 'email'), campaign = D.input({ maxlength: '60' }), content = D.input({ maxlength: '60' }), check = D.input({ 'aria-label': 'A link to check' });
      const res = link ? (link.ok ? D.banner(link.url, 'ok') : D.banner('Cannot build: ' + (link.reason || link.code || (link.problems || []).join(', ')), 'warn')) : null;
      return D.page(P, TITLES[P], 'Tag links so the owner can later see which channel brought a visit. No figures exist yet: every number is Unknown until a source is connected.', ...head(),
        D.h3('Link builder (text only)'), D.field('Page address (https)', base), D.field('Channel', channel), D.field('Campaign name', campaign), D.field('Content label (optional)', content),
        D.row(D.btn('Build the tagged link', () => { link = M.attr.buildLink({ base: base.value, channel: channel.value, campaign: campaign.value, content: content.value }); ctx.announce(link.ok ? 'Link built.' : 'Could not build.'); ctx.redraw(P); })), res, D.note('Nothing is opened, shortened or registered. Copy the text by hand.'),
        D.h3('Check an existing link'), D.field('Link', check), D.row(D.btn('Check', () => { const v = M.attr.validateLink(check.value); link = { ok: v.ok, url: v.ok ? 'This link is tagged correctly.' : '', problems: v.problems }; ctx.redraw(P); }, { quiet: true })),
        D.h3('Channel scorecard'), D.table('Scorecard', [{ key: 'channel', label: 'Channel' }, { key: 'sessions', label: 'Visits' }, { key: 'orders', label: 'Orders' }, { key: 'revenue', label: 'Revenue' }, { key: 'spend', label: 'Spend' }], sc.rows), D.note(sc.note),
        D.h3('Data sources (none connected)'), D.table('Sources', [{ key: 'name', label: 'Source' }, { key: 'status', label: 'Status' }, { key: 'ownerStep', label: 'What it needs' }], M.attr.INTEGRATIONS));
    }

    function ugc() {
      const w = W(); const P = 'mccUgcPanel'; const a = actor(); const list = w.ugc.all(); const evidence = D.input({ maxlength: '300', 'aria-label': 'Evidence of permission' });
      return D.page(P, TITLES[P], 'A review or customer photo can only be reused with the customer\'s written permission, for a stated use, until a stated date.', ...head(), D.note('Requests are drafts for a person to send by hand; nothing is contacted. A withdrawal is honoured at once.'), D.field('Evidence of permission (what the customer wrote, and where it is kept)', evidence), statusLine(P),
        D.table('Permission records', [{ key: 'item', label: 'Item' }, { key: 'text', label: 'Text (synthetic)' }, { key: 'status', label: 'Status' }, { key: 'use', label: 'May it be used on the website?' }, { key: 'act', label: 'Action' }],
          list.map(r => { const c = w.ugc.canUse(r.id, { use: 'website', channel: 'website' }, now()); return { item: r.itemId, text: r.text, status: D.say(w.ugc.effectiveStatus(r.id, now())), use: c.ok ? 'Yes' : 'No: ' + c.why.join(', '),
            act: h('span', null, r.status === 'REQUESTED' ? D.btn('Record permission (owner)', () => say(P, w.ugc.grant(a, r.id, { evidence: evidence.value, expiresAt: new Date(Date.parse(now()) + 180 * 86400000).toISOString(), uses: ['website'], channels: ['website'] }, now()), 'Permission recorded, for the website, for 180 days (a placeholder length the owner decides).'), { quiet: true, aria: 'Record permission for ' + r.itemId }) : null, r.status === 'REQUESTED' ? D.btn('Customer said no', () => say(P, w.ugc.deny(a, r.id, now()), 'Recorded as denied.'), { quiet: true, aria: 'Record a refusal for ' + r.itemId }) : null, r.status === 'GRANTED' ? D.btn('Withdrawn', () => say(P, w.ugc.revoke(a, r.id, now()), 'Permission withdrawn. It can no longer be used.'), { danger: true, aria: 'Withdraw permission for ' + r.itemId }) : null) }; }), 'No requests yet.'));
    }

    function support() {
      const w = W(); const P = 'mccSupportPanel'; const a = actor(); const q = D.textarea({ maxlength: '500', 'aria-label': 'A customer question' }); q.value = 'Where is my order?';
      const kids = [...head(), D.banner('Drafts for a person to read, change and send by hand. Nothing is sent. A skin reaction, allergy, refund or complaint is always for a person.', 'info'), D.h3('Approved answers'),
        D.table('Knowledge base', [{ key: 'topic', label: 'Topic' }, { key: 'question', label: 'Question' }, { key: 'status', label: 'Status' }, { key: 'source', label: 'Source' }], w.kb.all().map(x => ({ topic: x.topic, question: x.question, status: D.say(x.status), source: x.source + (x.synthetic ? ' (fixture)' : '') })), 'No answers yet.'),
        D.h3('Draft a reply'), D.field('Customer question (paste a made-up one; no real customer details)', q), D.row(D.btn('Draft a reply', () => { reply = M.sup.draftReply(q.value, w.kb.approved(), null); ctx.announce('Draft prepared.'); ctx.redraw(P); }))];
      if (reply) kids.push(D.group(D.h3('Suggested route: ' + reply.route), D.kv([{ k: 'Topic', v: reply.classification.topic }, { k: 'Person-only topic', v: reply.classification.personOnly ? 'Yes' : 'No' }, { k: 'Safety question', v: reply.classification.safety ? 'Yes: owner now' : 'No' }, { k: 'Status', v: reply.status }]), h('pre', { class: 'mccPre', tabindex: '0' }, reply.body)));
      return D.page(P, TITLES[P], 'Questions customers ask, the answers the owner has approved, and a reply a person can use.', ...kids);
    }

    function agents() {
      const w = W(); const P = 'mccAgentsPanel'; const a = actor(); const list = w.reg.agents();
      return D.page(P, TITLES[P], 'Fourteen helpers. Each has a purpose, an owner, an approval rule, a state and a stop button. All start OFF.', ...head(), statusLine(P),
        ...list.map(g => { const run = w.reg.run(g.id); return D.group(D.h3(g.name), D.p(g.purpose), D.kv([{ k: 'State', v: D.say(g.state) }, { k: 'Health', v: D.say(w.reg.health(g.id)) }, { k: 'May do', v: g.caps.join(', ') }, { k: 'Reads', v: g.reads.join(', ').toLowerCase().replace(/_/g, ' ') }, { k: 'Produces', v: g.produces.join(', ').toLowerCase() }, { k: 'Owner', v: g.owner }, { k: 'Approval', v: g.approvalGate.replace(/_/g, ' ').toLowerCase() }, { k: 'Schedule', v: D.say(g.schedule.cadence) + ' (no schedule is running)' }, { k: 'Provider', v: D.say(g.provider) + (g.providerNeeds ? ' — ' + g.providerNeeds : ''), label: 'UNCONFIGURED' }, { k: 'Last run', v: run.lastRunAt || 'never', label: run.lastRunAt ? null : 'UNKNOWN' }, { k: 'Run status', v: D.say(run.status) + (run.retryAfterMin ? ' (a retry would wait ' + run.retryAfterMin + ' minutes)' : '') }, { k: 'Failures in a row', v: run.consecutiveFailures + ' (the 3rd pauses the helper and asks a person)' }, run.lastError ? { k: 'Last error', v: run.lastError } : null].filter(Boolean)),
          D.row(g.state === 'OFF' ? D.btn('Enable (owner)', () => say(P, w.reg.enable(a, g.id, now()), g.name + ' enabled (draft only).'), { quiet: true, aria: 'Enable ' + g.name }) : null, g.state === 'ENABLED_DRAFT_ONLY' ? D.btn('Pause', () => say(P, w.reg.pause(a, g.id, now(), 'paused by a person'), 'Paused.'), { quiet: true, aria: 'Pause ' + g.name }) : null,
            g.state === 'PAUSED' ? D.btn('Resume', () => say(P, w.reg.resume(a, g.id, now()), 'Resumed.'), { quiet: true, aria: 'Resume ' + g.name }) : null, g.state !== 'KILLED' ? D.btn('Kill', () => say(P, w.reg.kill(a, g.id, now()), 'Killed.'), { danger: true, aria: 'Kill ' + g.name }) : D.btn('Lift kill (owner)', () => say(P, w.reg.liftKill(a, g.id, now()), 'Kill lifted; the agent is OFF.'), { quiet: true, aria: 'Lift the kill on ' + g.name })),
          g.state === 'ENABLED_DRAFT_ONLY' && (a.role === 'owner' || a.role === 'administrator') ? D.row(D.btn('Show a simulated failure (fixture)', () => say(P, w.reg.recordRun(g.id, { ok: false, error: 'simulated failure (fixture)' }, now()), 'A simulated failure was recorded. No helper actually ran.'), { quiet: true, aria: 'Show a simulated failure for ' + g.name }), D.btn('Show a simulated good run (fixture)', () => say(P, w.reg.recordRun(g.id, { ok: true }, now()), 'A simulated good run was recorded. No helper actually ran.'), { quiet: true, aria: 'Show a simulated good run for ' + g.name })) : null,
          D.details('History (' + w.reg.history(g.id).length + ')', D.list(w.reg.history(g.id).slice(-8).reverse().map(e => String(e.at || '').slice(0, 19).replace('T', ' ') + ' · ' + e.action + ' · ' + e.outcome + ' · ' + (e.actor && e.actor.role))))); }));
    }

    function launch() {
      const w = W(); const P = 'mccLaunchPanel'; const a = actor(); const s = w.board.summary(); const note = D.input({ maxlength: '300', 'aria-label': 'Evidence' });
      return D.page(P, TITLES[P], 'Everything that must be decided, supplied or reviewed by a person before any marketing helper does real work.', ...head(), D.kv([{ k: 'Gates', v: s.total }, { k: 'Done', v: s.counts.DONE }, { k: 'Owner decision', v: s.counts.OWNER_DECISION }, { k: 'Legal review', v: s.counts.LEGAL_REVIEW }, { k: 'A provider is needed', v: s.counts.PROVIDER_REQUIRED }, { k: 'Ready to go live', v: s.canGoLive ? 'Yes' : 'No' }]), D.note(s.note),
        D.field('Evidence note (what was decided or checked, and where it is written; at least 10 characters)', note), statusLine(P),
        D.table('Launch gates', [{ key: 'id', label: 'Gate' }, { key: 'area', label: 'Area' }, { key: 'label', label: 'What' }, { key: 'who', label: 'Who' }, { key: 'status', label: 'Status' }, { key: 'needs', label: 'What is needed' }, { key: 'act', label: 'Action' }],
          w.board.gates().map(g => ({ id: g.id, area: g.area, label: g.label, who: g.who, status: D.say(g.status) + (g.evidence ? ': ' + g.evidence : ''), needs: g.needs, act: D.btn('Mark done (owner)', () => say(P, w.board.setStatus(a, g.id, 'DONE', note.value, now()), g.id + ' recorded as done.'), { quiet: true, aria: 'Mark ' + g.id + ' done' }) }))));
    }

    const RENDER = { mccCommandPanel: command, mccCalendarPanel: calendar, mccLibraryPanel: library, mccQueuePanel: queue, mccAudiencesPanel: audiences, mccAttributionPanel: attribution, mccUgcPanel: ugc, mccSupportPanel: support, mccAgentsPanel: agents, mccLaunchPanel: launch };
    return { PAGES, TITLES, render(id) { const f = RENDER[id]; if (!f) throw new Error('he-mcc-pages: unknown page ' + id); return f(); }, reset() { world = null; reply = null; link = null; } };
  }
  return { PAGES, TITLES, GUARANTEES, create };
}));
