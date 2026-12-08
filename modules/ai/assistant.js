// Demo AI assistant ("Ask AI"): a side panel with a fixed set of questions.
// No AI service is connected. Each answer is worked out from the CRM data this user can see,
// then shown like a chat reply. Typed questions are matched to the closest fixed question.

const AI_QUESTIONS = [
  {
    id: 'pipeline',
    q: 'Summarise my pipeline',
    icon: 'insights',
    keys: ['summar', 'pipeline', 'overview', 'how am i'],
  },
  {
    id: 'focus',
    q: 'What should I focus on today?',
    icon: 'today',
    keys: ['focus', 'today', 'priorit', 'what should', 'to do', 'todo'],
  },
  {
    id: 'closing',
    q: 'Which deals close this month?',
    icon: 'event',
    keys: ['close', 'closing', 'this month', 'month'],
  },
  {
    id: 'risk',
    q: 'Which deals need attention?',
    icon: 'warning',
    keys: ['risk', 'attention', 'overdue deal', 'stuck', 'slipping', 'problem'],
  },
  {
    id: 'top',
    q: 'What are my biggest open deals?',
    icon: 'leaderboard',
    keys: ['biggest', 'largest', 'top deal', 'top', 'big'],
  },
  {
    id: 'quotes',
    q: 'Which quotes are waiting on someone?',
    icon: 'request_quote',
    keys: ['quote', 'approval', 'waiting', 'pending'],
  },
  {
    id: 'email',
    q: 'Draft a follow-up email for my top deal',
    icon: 'mail',
    keys: ['email', 'mail', 'draft', 'write', 'follow'],
  },
  {
    id: 'forecast',
    q: "What's our forecast this quarter?",
    icon: 'trending_up',
    keys: ['forecast', 'quarter', 'predict', 'expect'],
    admin: true,
  },
  {
    id: 'reps',
    q: 'How is each rep doing against target?',
    icon: 'groups',
    keys: ['rep', 'target', 'team', 'leaderboard', 'perform'],
    admin: true,
  },
  {
    id: 'invoices',
    q: 'Which invoices are overdue?',
    icon: 'receipt_long',
    keys: ['invoice', 'payment', 'overdue', 'unpaid', 'collect'],
    admin: true,
  },
];

let aiChat = [],
  aiBusy = false;

const aiIsLead = () => ['admin', 'ceo'].includes(S.role);
const aiQuestions = () => AI_QUESTIONS.filter((x) => !x.admin || aiIsLead());
const aiOpen = () => visibleOpps().filter((o) => !o.lost && o.stage < 5);
const aiWeighted = (list) => list.reduce((a, o) => a + (+o.amount || 0) * (PR[o.stage] / 100), 0);
const aiSum = (list) => list.reduce((a, o) => a + (+o.amount || 0), 0);
const aiWho = () => (S.role === 'rep' ? 'your' : 'the team’s');
const aiOppLink = (o) => `<a class="ai-link" onclick="aiGo('opp',${o.id})">${E(o.name)}</a>`;
const aiPlural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const aiDaysTxt = (d) =>
  d === 0
    ? 'today'
    : d < 0
      ? `${-d} day${d === -1 ? '' : 's'} overdue`
      : `in ${d} day${d === 1 ? '' : 's'}`;

function aiGo(kind, id) {
  if (innerWidth < 900) aiToggle(false);
  if (kind === 'opp') nav('opp-detail', id);
  else if (kind === 'quote') openQuoteRecord(id);
  else if (kind === 'invoice') openInvoice(id);
  else if (kind === 'rep') openRep(id);
}

// ---------- answers: each returns HTML built from live data ----------
const AI_ANSWERS = {
  pipeline() {
    const open = aiOpen(),
      won = visibleOpps().filter((o) => !o.lost && o.stage === 5),
      lost = visibleOpps().filter((o) => o.lost);
    if (!open.length) return `<p>There are no open deals in ${aiWho()} pipeline right now.</p>`;
    const max = Math.max(
      ...ST.slice(0, 5).map((_, i) => aiSum(open.filter((o) => o.stage === i))),
      1
    );
    const rows = ST.slice(0, 5)
      .map((s, i) => {
        const l = open.filter((o) => o.stage === i),
          v = aiSum(l);
        return `<div class="ai-bar"><span>${s}</span><div><i style="width:${Math.max(2, (v / max) * 100)}%"></i></div><b>${M(v)}</b><span class="mut">${l.length}</span></div>`;
      })
      .join('');
    const big = open.slice().sort((a, b) => b.amount - a.amount)[0];
    return `<p>You have <b>${aiPlural(open.length, 'open deal')}</b> worth <b>${M(aiSum(open))}</b>. Weighted by stage probability, that's about <b>${M(aiWeighted(open))}</b>.</p>
<div class="ai-bars">${rows}</div>
<p>So far: <b>${aiPlural(won.length, 'deal')} won</b> (${M(aiSum(won))})${lost.length ? ` and ${lost.length} lost` : ''}. The biggest open deal is ${aiOppLink(big)} at ${M(big.amount)} in ${ST[big.stage]}.</p>`;
  },

  focus() {
    const open = aiOpen(),
      items = [];
    open
      .filter((o) => days(o.close) < 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 2)
      .forEach((o) =>
        items.push(`Update the close date on ${aiOppLink(o)}: it was due ${fd(o.close)}.`)
      );
    (S.tasks || [])
      .filter((t) => /today|tomorrow/i.test(t.due) && visibleOpps().some((o) => o.id == t.opp))
      .slice(0, 3)
      .forEach((t) => {
        const o = S.opps.find((x) => x.id == t.opp);
        items.push(
          `${E(t.t)} <span class="mut">(${E(t.due)}${o ? ' · ' + aiOppLink(o) : ''})</span>`
        );
      });
    open
      .filter((o) => o.stage >= 3 && days(o.close) >= 0 && days(o.close) <= 14)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 2)
      .forEach((o) =>
        items.push(
          `Push ${aiOppLink(o)} over the line: ${M(o.amount)} in ${ST[o.stage]}, closing ${aiDaysTxt(days(o.close))}.`
        )
      );
    const pend = aiVisibleQuotes().filter((q) => String(q.status).startsWith('Pending'));
    if (pend.length && aiIsLead())
      items.push(
        `Review ${aiPlural(pend.length, 'quote')} waiting for approval in <a class="ai-link" onclick="nav('approvals')">Approvals</a>.`
      );
    if (aiIsLead() && typeof invBalance === 'function') {
      const od = aiOverdueInvoices();
      if (od.length)
        items.push(
          `Chase ${aiPlural(od.length, 'overdue invoice')} worth ${M(od.reduce((a, i) => a + invBalance(i), 0))}.`
        );
    }
    open
      .filter((o) => !String(o.next || '').trim())
      .slice(0, 1)
      .forEach((o) => items.push(`Add a next step to ${aiOppLink(o)}. It doesn't have one yet.`));
    if (!items.length)
      return '<p>Nothing urgent today. A good moment to add new opportunities or follow up on leads.</p>';
    return `<p>Here's what I'd do first today:</p><ol class="ai-list">${items
      .slice(0, 6)
      .map((x) => `<li>${x}</li>`)
      .join('')}</ol>`;
  },

  closing() {
    const now = new Date(),
      ym = now.toISOString().slice(0, 7),
      list = aiOpen()
        .filter((o) => String(o.close).slice(0, 7) === ym)
        .sort((a, b) => String(a.close).localeCompare(String(b.close)));
    const month = now.toLocaleString('en-IN', { month: 'long' });
    if (!list.length) return `<p>No open deals are set to close in ${month}.</p>`;
    return `<p><b>${aiPlural(list.length, 'deal')}</b> worth <b>${M(aiSum(list))}</b> ${list.length === 1 ? 'is' : 'are'} set to close in ${month} (weighted ${M(aiWeighted(list))}):</p>
<ul class="ai-list">${list.map((o) => `<li>${aiOppLink(o)} · ${M(o.amount)} · ${ST[o.stage]} · <span class="${days(o.close) < 0 ? 'ai-bad' : 'mut'}">${fd(o.close)} (${aiDaysTxt(days(o.close))})</span></li>`).join('')}</ul>`;
  },

  risk() {
    const flagged = aiOpen()
      .map((o) => {
        const why = [];
        if (days(o.close) < 0) why.push(`close date passed (${fd(o.close)})`);
        if (['High', 'Medium'].includes(o.risk)) why.push(`${o.risk.toLowerCase()} risk`);
        if (!String(o.next || '').trim()) why.push('no next step');
        if (o.stage <= 1 && o.amount >= 200000) why.push('large deal still early');
        return { o, why };
      })
      .filter((x) => x.why.length)
      .sort((a, b) => b.why.length - a.why.length || b.o.amount - a.o.amount);
    if (!flagged.length)
      return '<p>All open deals look healthy: close dates ahead, next steps set and no risk flags.</p>';
    return `<p><b>${aiPlural(flagged.length, 'deal')}</b> worth <b>${M(aiSum(flagged.map((x) => x.o)))}</b> need attention:</p>
<ul class="ai-list">${flagged
      .slice(0, 8)
      .map(
        ({ o, why }) =>
          `<li>${aiOppLink(o)} · ${M(o.amount)}<div class="mut">${why.join(' · ')}</div></li>`
      )
      .join(
        ''
      )}</ul>${flagged.length > 8 ? `<p class="mut">…and ${flagged.length - 8} more.</p>` : ''}`;
  },

  top() {
    const list = aiOpen()
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
    if (!list.length) return '<p>There are no open deals yet.</p>';
    const total = aiSum(aiOpen());
    return `<p>The ${list.length} biggest open deals make up <b>${Math.round((aiSum(list) / total) * 100)}%</b> of ${aiWho()} open pipeline:</p>
<ol class="ai-list">${list.map((o) => `<li>${aiOppLink(o)} · <b>${M(o.amount)}</b> · ${ST[o.stage]} (${PR[o.stage]}%)${S.role !== 'rep' ? ` · ${E(OWN[o.owner] || o.owner)}` : ''}</li>`).join('')}</ol>`;
  },

  quotes() {
    const qs = aiVisibleQuotes(),
      groups = [
        ['Waiting for approval', qs.filter((q) => String(q.status).startsWith('Pending'))],
        [
          'Sent, waiting for the client',
          qs.filter((q) => q.status === 'Sent to client' && !(q.customer && q.customer.status)),
        ],
        [
          'Accepted by the client, not paid yet',
          qs.filter((q) => q.customer && q.customer.status === 'Accepted' && q.status !== 'Paid'),
        ],
        ['Drafts not submitted', qs.filter((q) => q.status === 'Draft')],
      ].filter(([, l]) => l.length);
    if (!groups.length) return '<p>No quotes are waiting on anyone right now.</p>';
    return groups
      .map(
        ([t, l]) =>
          `<p><b>${t}</b> (${l.length})</p><ul class="ai-list">${l
            .slice(0, 5)
            .map((q) => {
              const o = S.opps.find((x) => x.id == q.opp);
              return `<li><a class="ai-link" onclick="aiGo('quote','${E(q.no)}')">${E(q.no)}</a> · ${M(quoteTotal(q))}${o ? ' · ' + E(o.account) : ''}</li>`;
            })
            .join('')}</ul>`
      )
      .join('');
  },

  email() {
    const o = aiOpen().sort((a, b) => b.amount - a.amount)[0];
    if (!o) return '<p>There is no open deal to write about yet.</p>';
    const c = (S.contacts || []).find((x) => (Array.isArray(x) ? x[2] : x.account) === o.account),
      first = c ? String(Array.isArray(c) ? c[0] : c.name).split(' ')[0] : 'there',
      me = (S.users.find((u) => u.id === S.authUser) || {}).name || 'Your account manager',
      step =
        o.stage <= 1
          ? 'set up a short call to understand your requirements in more detail'
          : o.stage === 2
            ? 'walk you through the proposed solution and answer any questions from your team'
            : 'go over the proposal and agree the next steps to get this started',
      body = `Subject: ${o.account} – next steps

Hi ${first},

Thank you for your time so far on ${o.name.replace(/^.*? - /, '')}. I wanted to follow up and see how things are moving on your side.

I'd be glad to ${step}. Would you have 30 minutes this week or early next week?
${o.next ? `\nOn our side, the next step is: ${o.next}.\n` : ''}
Looking forward to hearing from you.

Best regards,
${me}`;
    return `<p>Here's a follow-up for ${aiOppLink(o)} (${M(o.amount)}, ${ST[o.stage]})${c ? ` to <b>${E(Array.isArray(c) ? c[0] : c.name)}</b>` : ''}:</p>
<pre class="ai-draft">${E(body)}</pre><button class="btn text-xs mt-2" onclick="aiCopy(this)"><span class="ms">content_copy</span>Copy email</button>`;
  },

  forecast() {
    const now = new Date(),
      q0 = Math.floor(now.getMonth() / 3) * 3,
      start = new Date(now.getFullYear(), q0, 1),
      end = new Date(now.getFullYear(), q0 + 3, 0),
      inQ = (o) => {
        const d = new Date(o.close + 'T00:00');
        return d >= start && d <= end;
      },
      label = `${start.toLocaleString('en-IN', { month: 'short' })}–${end.toLocaleString('en-IN', { month: 'short' })} ${end.getFullYear()}`,
      won = visibleOpps().filter((o) => !o.lost && o.stage === 5 && inQ(o)),
      open = aiOpen().filter(inQ),
      commit = open.filter((o) => o.stage >= 3),
      best = aiSum(won) + aiSum(open),
      likely = aiSum(won) + aiWeighted(open);
    return `<p>For this quarter (<b>${label}</b>):</p>
<div class="ai-kpis"><div><span class="mut">Won so far</span><b>${M(aiSum(won))}</b></div><div><span class="mut">Likely</span><b>${M(likely)}</b></div><div><span class="mut">Best case</span><b>${M(best)}</b></div></div>
<p><b>Likely</b> adds each open deal closing this quarter, weighted by its stage probability. <b>Best case</b> assumes every one of them is won.</p>
<p>${commit.length ? `The ${aiPlural(commit.length, 'deal')} in Negotiation or later (${M(aiSum(commit))}) are the ones to watch most closely.` : 'No deals closing this quarter are in Negotiation yet.'}</p>`;
  },

  reps() {
    const reps = S.users.filter((u) => u.role === 'rep' && u.active !== false);
    if (!reps.length || typeof repStats !== 'function')
      return '<p>There are no reps set up yet.</p>';
    const stats = reps.map(repStats).sort((a, b) => b.attain - a.attain);
    const rows = stats
      .map(
        (r) =>
          `<div class="ai-bar"><span><a class="ai-link" onclick="aiGo('rep','${E(r.user.ownerCode)}')">${E(r.user.name)}</a></span><div><i style="width:${Math.min(100, Math.max(2, r.attain))}%"></i></div><b>${Math.round(r.attain)}%</b><span class="mut">${M(r.won)}</span></div>`
      )
      .join('');
    const lead = stats[0],
      low = stats[stats.length - 1];
    return `<p>Revenue won against each rep's target:</p><div class="ai-bars">${rows}</div>
<p><b>${E(lead.user.name)}</b> is ahead at ${Math.round(lead.attain)}% of target.${stats.length > 1 ? ` <b>${E(low.user.name)}</b> is furthest behind at ${Math.round(low.attain)}%, with ${M(low.pipeline)} still open in their pipeline.` : ''}</p>`;
  },

  invoices() {
    if (!canSeeInvoices()) return '<p>Invoices are visible to Admin and CEO only.</p>';
    const od = aiOverdueInvoices().sort((a, b) => invOverdueDays(b) - invOverdueDays(a)),
      open = (S.invoices || []).filter((i) => invIsOpen(i));
    if (!od.length)
      return `<p>No invoices are overdue.${open.length ? ` ${aiPlural(open.length, 'invoice')} worth ${M(open.reduce((a, i) => a + invBalance(i), 0))} ${open.length === 1 ? 'is' : 'are'} still open but within terms.` : ''}</p>`;
    return `<p><b>${aiPlural(od.length, 'invoice')}</b> ${od.length === 1 ? 'is' : 'are'} overdue, with <b>${M(od.reduce((a, i) => a + invBalance(i), 0))}</b> still to collect:</p>
<ul class="ai-list">${od.map((i) => `<li><a class="ai-link" onclick="aiGo('invoice','${E(i.id)}')">${E(i.no || i.id)}</a> · ${M(invBalance(i))} · <span class="ai-bad">${invOverdueDays(i)} days late</span></li>`).join('')}</ul>`;
  },
};

function aiVisibleQuotes() {
  const ids = new Set(visibleOpps().map((o) => String(o.id)));
  return (S.quotes || []).filter((q) => ids.has(String(q.opp)));
}
function aiOverdueInvoices() {
  if (typeof invIsOpen !== 'function') return [];
  return (S.invoices || []).filter((i) => invIsOpen(i) && invOverdueDays(i) > 0);
}

// ---------- matching typed questions ----------
function aiMatch(text) {
  const t = text.toLowerCase();
  let best = null,
    score = 0;
  aiQuestions().forEach((x) => {
    const s = x.keys.reduce((a, k) => a + (t.includes(k) ? k.length : 0), 0);
    if (s > score) (best = x), (score = s);
  });
  return best;
}

// ---------- panel ----------
function aiToggle(force) {
  const p = $('#ai-panel'),
    open = force ?? !p.classList.contains('open');
  p.classList.toggle('open', open);
  p.setAttribute('aria-hidden', String(!open));
  $('#ai-btn') && $('#ai-btn').setAttribute('aria-expanded', String(open));
  if (open) {
    aiDraw();
    setTimeout(() => $('#ai-input') && $('#ai-input').focus(), 200);
  }
}
function aiChips() {
  return `<div class="ai-chips">${aiQuestions()
    .map(
      (x) =>
        `<button class="ai-chip" onclick="aiAsk('${x.id}')" ${aiBusy ? 'disabled' : ''}><span class="ms">${x.icon}</span>${E(x.q)}</button>`
    )
    .join('')}</div>`;
}
function aiDraw() {
  const body = $('#ai-body');
  if (!body) return;
  const me = (S.users.find((u) => u.id === S.authUser) || {}).name || '';
  body.innerHTML =
    (aiChat.length
      ? ''
      : `<div class="ai-hello"><div class="ai-orb"><span class="ms">auto_awesome</span></div><b>Hi ${E(me.split(' ')[0])}, ask me about your CRM.</b><p class="mut">Pick a question below. I'll answer from ${S.role === 'rep' ? 'your deals, quotes and tasks' : 'the deals, quotes, invoices and targets you can see'}.</p></div>`) +
    aiChat
      .map((m) =>
        m.who === 'me'
          ? `<div class="ai-msg me">${E(m.text)}</div>`
          : `<div class="ai-msg bot"><span class="ai-av ms">auto_awesome</span><div class="ai-bubble">${m.html}</div></div>`
      )
      .join('') +
    (aiBusy
      ? `<div class="ai-msg bot"><span class="ai-av ms">auto_awesome</span><div class="ai-bubble"><span class="ai-dots"><i></i><i></i><i></i></span></div></div>`
      : '') +
    `<div class="ai-suggest">${aiChat.length ? '<div class="mut text-xs mb-1">Ask another question</div>' : ''}${aiChips()}</div>`;
  body.scrollTop = body.scrollHeight;
}
function aiAsk(id, typed) {
  if (aiBusy) return;
  const x = AI_QUESTIONS.find((q) => q.id === id);
  aiChat.push({ who: 'me', text: typed || (x ? x.q : '') });
  aiBusy = true;
  aiDraw();
  setTimeout(
    () => {
      let html;
      if (!x || (x.admin && !aiIsLead()))
        html = `<p>In this demo I can only answer the questions below. Try one of these:</p>`;
      else
        try {
          html = AI_ANSWERS[x.id]();
        } catch (e) {
          html = '<p>Sorry, I couldn’t work that out from the current data.</p>';
        }
      aiChat.push({ who: 'bot', html });
      aiBusy = false;
      aiDraw();
      // scroll so the start of the answer is in view
      const msgs = document.querySelectorAll('#ai-body .ai-msg.bot');
      const last = msgs[msgs.length - 1];
      if (last) $('#ai-body').scrollTop = last.offsetTop - 70;
    },
    700 + Math.random() * 500
  );
}
function aiSubmit(e) {
  e.preventDefault();
  const i = $('#ai-input'),
    text = i.value.trim();
  if (!text || aiBusy) return;
  i.value = '';
  const m = aiMatch(text);
  aiAsk(m ? m.id : '', text);
}
function aiClear() {
  aiChat = [];
  aiDraw();
}
function aiCopy(btn) {
  const t = btn.previousElementSibling.textContent;
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
    () => toast('Email copied'),
    () => toast('Select the text to copy it')
  );
}

// panel markup, added once
document.body.insertAdjacentHTML(
  'beforeend',
  `<aside id="ai-panel" aria-hidden="true" aria-label="Ask AI">
<div class="ai-head"><div class="ai-orb sm"><span class="ms">auto_awesome</span></div><div class="flex-1"><b>Ask AI</b><div class="ai-demo">Demo · answers come from your CRM data</div></div>
<button class="hdr-ic" title="New chat" aria-label="New chat" onclick="aiClear()"><span class="ms">refresh</span></button><button class="hdr-ic" title="Close" aria-label="Close" onclick="aiToggle(false)"><span class="ms">close</span></button></div>
<div id="ai-body"></div>
<form class="ai-foot" onsubmit="aiSubmit(event)"><input id="ai-input" class="inp" placeholder="Ask about deals, quotes, targets…" autocomplete="off"><button class="btn btn-p" aria-label="Send"><span class="ms">send</span></button></form>
</aside>`
);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#ai-panel').classList.contains('open')) aiToggle(false);
});

// Only for signed-in CRM users; a new sign-in starts a new chat.
let aiFor = null;
const renderBeforeAi = render;
render = function () {
  const r = renderBeforeAi.apply(this, arguments);
  const on = !!S.authUser && !clientRoute(),
    b = $('#ai-btn');
  if (b) b.style.display = on ? '' : 'none';
  if (!on) $('#ai-panel').classList.remove('open');
  if (aiFor !== S.authUser) {
    aiFor = S.authUser;
    aiChat = [];
  }
  return r;
};
try {
  render();
} catch (e) {}
