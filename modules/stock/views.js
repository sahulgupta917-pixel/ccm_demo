// Stock pages: pipeline board, transfer record, stock levels, movement log and store settings.

// colour class for a stage (see the stage colours in globals.css)
const stgCls = (s) => 's-' + String(s).toLowerCase();
const trChip = (t) => {
  const k = t.status === 'Received' && t.issues ? 's-issue' : stgCls(t.status);
  return `<span class="chip st-chip ${k}">${t.status}${t.status === 'Received' && t.issues ? ' · with differences' : ''}</span>`;
};
const trSince = (t) => (t.history[t.history.length - 1] || {}).at || t.createdAt;
const trLate = (t) =>
  t.neededBy && !['Received', ...TR_CLOSED].includes(t.status) && days(t.neededBy) < 0;
const storeLabel = (id) => {
  const s = storeOf(id);
  return s ? E(s.name) + (s.city ? ` <span class="mut">· ${E(s.city)}</span>` : '') : E(id);
};
// what has to happen next, and who does it
function trNext(t) {
  const mine = isStoreUser();
  return {
    Requested: mine ? 'Waiting for warehouse approval' : 'Check stock and approve',
    Approved: mine ? 'Approved · being packed' : 'Pick and pack',
    Packed: mine ? 'Packed · leaving soon' : 'Ready to dispatch',
    Dispatched: mine ? 'On the way · confirm when it arrives' : 'On the way · store to confirm',
    Received: t.issues ? 'Received with differences' : 'Received in full',
    Rejected: 'Rejected' + (t.rejectReason ? ': ' + t.rejectReason : ''),
    Cancelled: 'Cancelled',
  }[t.status];
}
const trActionMine = (t) =>
  isStoreUser()
    ? t.status === 'Dispatched'
    : ['Requested', 'Approved', 'Packed'].includes(t.status);

function stockOpen(no) {
  S.curTr = no;
  if (location.hash === '#stock-transfer') render();
  else location.hash = '#stock-transfer';
}

// ---------- main page ----------
V.stock = () => {
  if (!canSeeStock())
    return '<div class="card p-5">Stock is available to Admin, CEO and store managers.</div>';
  const tabs = [
    ['pipeline', 'Pipeline', 'conveyor_belt'],
    ['levels', 'Stock levels', 'inventory'],
    ['moves', 'Movements', 'swap_horiz'],
  ].concat(stockAdmin() ? [['stores', 'Stores', 'storefront']] : []);
  const tab = tabs.some((x) => x[0] === S.stockTab) ? S.stockTab : 'pipeline';
  const head = `<div class="flex flex-wrap items-center gap-2 mb-3"><div><div class="mut">${isStoreUser() ? storeLabel(myStoreId()) : 'Warehouse → ' + S.stock.stores.length + ' stores'}</div><h1 class="text-xl font-bold">Stock</h1></div><span class="flex-1"></span>
${stockAdmin() ? `<button class="btn" onclick="stockSupplyModal()"><span class="ms">add_box</span>Receive from supplier</button>` : ''}
<button class="btn btn-p" onclick="stockRequestModal()"><span class="ms">add</span>Request stock</button></div>
<div class="st-tabs mb-3">${tabs
    .map(
      ([k, l, ic]) =>
        `<button class="st-tab ${k === tab ? 'on' : ''}" onclick="S.stockTab='${k}';render()"><span class="ms">${ic}</span>${l}</button>`
    )
    .join('')}</div>`;
  return (
    head +
    { pipeline: stockPipeline, levels: stockLevels, moves: stockMoves, stores: stockStores }[tab]()
  );
};

function stockPipeline() {
  const q = (S.stockQ || '').trim().toLowerCase(),
    fStore = isStoreUser() ? '' : S.stockStore || '',
    all = visibleTransfers().filter(
      (t) =>
        (!fStore || t.store === fStore) &&
        (!q ||
          (t.no + ' ' + locName(t.store) + ' ' + t.items.map((i) => productName(i.c)).join(' '))
            .toLowerCase()
            .includes(q))
    ),
    open = all.filter((t) => !TR_CLOSED.includes(t.status)),
    recentCut = Date.now() - 14 * 864e5;

  // what needs attention right now
  const todo = isStoreUser()
    ? [
        [
          open.filter((t) => t.status === 'Dispatched').length,
          'on the way to you · confirm when it arrives',
          'local_shipping',
          'dispatched',
        ],
        [
          S.stock.stores.length && stockProducts().filter((p) => isLow(myStoreId(), p.code)).length,
          'products running low in your store',
          'warning',
          'late',
        ],
      ]
    : [
        [
          open.filter((t) => t.status === 'Requested').length,
          'requests waiting for approval',
          'pending_actions',
          'requested',
        ],
        [
          open.filter((t) => t.status === 'Approved').length,
          'to pick and pack',
          'inventory_2',
          'approved',
        ],
        [
          open.filter((t) => t.status === 'Packed').length,
          'ready to dispatch',
          'local_shipping',
          'packed',
        ],
        [open.filter(trLate).length, 'past their needed-by date', 'schedule', 'late'],
      ];
  const attention = todo
    .filter(([n]) => n)
    .map(
      ([n, l, ic, k]) =>
        `<span class="st-todo s-${k}"><span class="ms">${ic}</span><b>${n}</b> ${l}</span>`
    )
    .join('');

  const strip = `<div class="st-strip mb-3">${TR_STAGES.map((s, k) => {
    const ts = open.filter((t) => t.status === s && (s !== 'Received' || trSince(t) > recentCut));
    return `<div class="st-step ${stgCls(s)}"><span class="ms st-ic">${TR_ICON[s]}</span><div><div class="st-step-n">${ts.length}</div><div class="mut text-xs">${s}${s === 'Received' ? ' · 14 days' : ''}</div></div>${k < TR_STAGES.length - 1 ? '<span class="ms st-arrow" aria-hidden="true">chevron_right</span>' : ''}</div>`;
  }).join('')}</div>`;

  const filters = `<div class="flex flex-wrap items-center gap-2 mb-3">${
    isStoreUser()
      ? ''
      : `<select class="inp" style="width:auto" aria-label="Store" onchange="S.stockStore=this.value;render()"><option value="">All stores</option>${S.stock.stores
          .map(
            (s) =>
              `<option value="${s.id}" ${s.id === fStore ? 'selected' : ''}>${E(s.name)}</option>`
          )
          .join('')}</select>`
  }<input class="inp" id="st-q" style="width:240px" placeholder="Search transfer no. or product" value="${E(S.stockQ || '')}" oninput="S.stockQ=this.value;clearTimeout(window.stq);window.stq=setTimeout(()=>{render();const i=$('#st-q');i.focus();i.setSelectionRange(99,99)},250)"><span class="flex-1"></span>${attention ? `<div class="flex flex-wrap gap-2">${attention}</div>` : ''}</div>`;

  const card = (t) =>
    `<div class="tr-card ${stgCls(t.status)} ${trActionMine(t) ? 'mine' : ''}" onclick="stockOpen('${t.no}')">
<div class="flex items-center gap-2"><b>${t.no}</b>${trLate(t) ? '<span class="chip st-chip s-late">Late</span>' : ''}${t.issues ? '<span class="chip st-chip s-issue">Differences</span>' : ''}<span class="flex-1"></span><span class="mut text-xs" title="In this stage since">${ago(trSince(t))}</span></div>
<div class="text-sm mt-1">${isStoreUser() ? E(locName(WH)) + ' → you' : storeLabel(t.store)}</div>
<div class="mut text-xs">${t.items.length} product${t.items.length === 1 ? '' : 's'} · ${trUnits(t, t.status === 'Requested' ? 'req' : t.status === 'Received' ? 'got' : 'ok')} units${t.neededBy && t.status !== 'Received' ? ' · needed ' + fd(t.neededBy) : ''}</div>
<div class="tr-next">${trActionMine(t) ? '<span class="ms">arrow_forward</span>' : ''}${E(trNext(t))}</div></div>`;

  const board = `<div class="tr-board">${TR_STAGES.map((s) => {
    let ts = open.filter((t) => t.status === s).sort((a, b) => trSince(a) - trSince(b));
    let more = '';
    if (s === 'Received') {
      ts = ts.sort((a, b) => trSince(b) - trSince(a));
      const old = ts.filter((t) => trSince(t) <= recentCut).length;
      if (!S.stockAllRcv) ts = ts.filter((t) => trSince(t) > recentCut);
      if (old)
        more = `<button class="btn w-full justify-center text-xs" onclick="S.stockAllRcv=!S.stockAllRcv;render()">${S.stockAllRcv ? 'Show last 14 days only' : `Show ${old} older`}</button>`;
    }
    return `<section class="tr-col card ${stgCls(s)}"><div class="tr-col-head"><span class="st-dot"></span><b>${s}</b><span class="chip">${ts.length}</span></div><div class="tr-col-body">${ts.map(card).join('') || '<div class="tr-empty mut">Nothing here</div>'}${more}</div></section>`;
  }).join('')}</div>`;

  const closed = all.filter((t) => TR_CLOSED.includes(t.status));
  const closedList = closed.length
    ? `<details class="mt-3"><summary class="mut cursor-pointer">${closed.length} rejected or cancelled</summary><div class="mt-2">${table(
        ['Transfer', 'Store', 'Status', 'Reason', 'When'],
        closed
          .sort((a, b) => trSince(b) - trSince(a))
          .map(
            (t) =>
              `<tr class="r" onclick="stockOpen('${t.no}')"><td><b>${t.no}</b></td><td>${storeLabel(t.store)}</td><td>${trChip(t)}</td><td>${E((t.history[t.history.length - 1] || {}).note || '—')}</td><td>${ago(trSince(t))}</td></tr>`
          )
          .join('')
      )}</div></details>`
    : '';
  return strip + filters + board + closedList;
}

// ---------- one transfer ----------
V['stock-transfer'] = () => {
  const t = trOf(S.curTr);
  if (!t || !canSeeStock() || (isStoreUser() && t.store !== myStoreId()))
    return `<div class="card p-5">Transfer not found. <a class="rep-link" href="#stock">Back to stock</a></div>`;
  const admin = stockAdmin(),
    st = t.status,
    at = (s) => (t.history.filter((h) => h.s === s).slice(-1)[0] || {}).at,
    reached = TR_CLOSED.includes(st) ? -1 : TR_STAGES.indexOf(st);

  const path = `<div class="tr-path mb-4">${TR_STAGES.map((s, k) => {
    const cls = k < reached ? 'done' : k === reached ? 'now' : '';
    return `<div class="tr-path-step ${cls} ${stgCls(s)}"><span class="ms">${k < reached || (k === reached && st === 'Received') ? 'check_circle' : TR_ICON[s]}</span><div><b>${s}</b><div class="mut text-xs">${at(s) ? new Date(at(s)).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—'}</div></div></div>`;
  }).join('')}</div>`;

  // which per-line inputs this stage needs
  const mode =
    st === 'Requested' && admin
      ? 'approve'
      : st === 'Approved' && admin
        ? 'pack'
        : st === 'Dispatched' && (admin || t.store === myStoreId())
          ? 'receive'
          : '';
  const cols = ['Product', 'Requested']
    .concat(st === 'Requested' && admin ? ['Warehouse free', 'Approve'] : [])
    .concat(reached >= 1 ? ['Approved'] : [])
    .concat(reached >= 2 ? ['Sent'] : [])
    .concat(mode === 'pack' ? ['Packed?'] : [])
    .concat(
      mode === 'receive' ? ['Received', 'Problem'] : reached >= 4 ? ['Received', 'Difference'] : []
    );
  const rows = t.items
    .map((i, k) => {
      const free = whAvailable(i.c, t.no),
        diff = (i.got || 0) - (i.sent || 0);
      return `<tr><td><b>${E(productName(i.c))}</b><div class="mut text-xs">${E(i.c)}</div></td><td>${i.req}</td>${
        st === 'Requested' && admin
          ? `<td><span class="chip st-chip ${free >= i.req ? 's-received' : 's-issue'}">${free}</span></td><td><input class="inp" style="width:90px" type="number" min="0" max="${i.req}" name="ok${k}" value="${Math.min(i.req, free)}"></td>`
          : ''
      }${reached >= 1 ? `<td>${i.ok ?? '—'}</td>` : ''}${reached >= 2 ? `<td>${i.sent ?? '—'}</td>` : ''}${
        mode === 'pack'
          ? `<td><input type="checkbox" data-pack-check aria-label="Packed ${E(productName(i.c))}"></td>`
          : ''
      }${
        mode === 'receive'
          ? `<td><input class="inp" style="width:90px" type="number" min="0" name="got${k}" value="${i.sent}"></td><td><select class="inp" style="width:auto" name="issue${k}"><option value="">All good</option><option>Short</option><option>Damaged</option><option>Wrong item</option><option>Extra</option></select></td>`
          : reached >= 4
            ? `<td>${i.got}</td><td>${diff ? `<span class="chip st-chip s-issue">${diff > 0 ? '+' : ''}${diff}${i.issue ? ' · ' + E(i.issue) : ''}</span>` : '<span class="chip st-chip s-received">Match</span>'}</td>`
            : ''
      }</tr>`;
    })
    .join('');
  const itemsTable = `<div class="card overflow-x-auto"><table><thead><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;

  // the action panel for this stage and role
  let action = '';
  if (mode === 'approve')
    action = `<label class="block mt-3">Note for the store <span class="mut">(optional)</span><input class="inp mt-1" name="note" placeholder="e.g. Rest will follow next week"></label>
<div class="flex flex-wrap gap-2 mt-3"><button class="btn btn-p"><span class="ms">task_alt</span>Approve & reserve stock</button><button type="button" class="btn" onclick="stockReject('${t.no}')"><span class="ms">block</span>Reject</button></div>`;
  else if (mode === 'pack')
    action = `<div class="flex flex-wrap gap-2 mt-3"><button type="button" class="btn btn-p" onclick="stockPack('${t.no}')"><span class="ms">inventory_2</span>Mark packed</button><button type="button" class="btn" onclick="stockReject('${t.no}')"><span class="ms">block</span>Reject</button></div><p class="mut text-xs mt-2">Tick each line as it goes into the box.</p>`;
  else if (mode === 'receive')
    action = `<label class="block mt-3">Note <span class="mut">(required if any count is different)</span><input class="inp mt-1" name="note" placeholder="e.g. 2 units damaged in transit"></label>
<div class="flex gap-2 mt-3"><button class="btn btn-p"><span class="ms">store</span>Confirm received</button></div><p class="mut text-xs mt-2">Count what actually arrived. Only received units are added to ${E(locName(t.store))}.</p>`;
  else if (st === 'Packed' && admin)
    action = `<form class="card p-4 mt-3" onsubmit="stockDispatch(event,'${t.no}')"><b>Dispatch</b><div class="grid sm:grid-cols-2 gap-3 mt-2">
<label class="block">Vehicle no.<input class="inp mt-1" name="vehicle" placeholder="KA 01 AB 1234"></label><label class="block">Driver<input class="inp mt-1" name="driver"></label>
<label class="block">Driver phone<input class="inp mt-1" name="phone" type="tel"></label><label class="block">Expected arrival<input class="inp mt-1" name="eta" type="date" value="${D(1)}"></label></div>
<div class="flex gap-2 mt-3"><button class="btn btn-p"><span class="ms">local_shipping</span>Dispatch now</button></div><p class="mut text-xs mt-2">Stock leaves ${E(locName(WH))} when you dispatch.</p></form>`;
  else if (st === 'Requested' && (isStoreUser() || admin))
    action = `<div class="flex gap-2 mt-3"><button class="btn" onclick="stockCancel('${t.no}')"><span class="ms">cancel</span>Cancel request</button></div>`;

  const banner =
    st === 'Rejected'
      ? `<div class="st-banner s-rejected mb-3"><span class="ms">block</span><div>Rejected: ${E(t.rejectReason || '')}</div></div>`
      : st === 'Received' && t.issues
        ? `<div class="st-banner s-issue mb-3"><span class="ms">report</span><div>Received with differences. ${E((t.history.slice(-1)[0] || {}).note || '')}</div></div>`
        : st === 'Received'
          ? `<div class="st-banner s-received mb-3"><span class="ms">verified</span><div>Received in full by ${E((t.history.slice(-1)[0] || {}).by || 'the store')}.</div></div>`
          : `<div class="st-banner ${stgCls(t.status)} mb-3"><span class="ms">info</span><div><b>Next:</b> ${E(trNext(t))}</div></div>`;

  const ship = t.dispatch
    ? `<div class="card p-4 mt-3"><b>Shipment</b><div class="grid sm:grid-cols-4 gap-2 mt-2 text-sm"><div><div class="mut text-xs">Vehicle</div>${E(t.dispatch.vehicle || '—')}</div><div><div class="mut text-xs">Driver</div>${E(t.dispatch.driver || '—')}</div><div><div class="mut text-xs">Phone</div>${t.dispatch.phone ? `<a class="rep-link" href="tel:${E(t.dispatch.phone)}">${E(t.dispatch.phone)}</a>` : '—'}</div><div><div class="mut text-xs">Expected</div>${t.dispatch.eta ? fd(t.dispatch.eta) : '—'}</div></div></div>`
    : '';

  const history = `<div class="card p-4 mt-3"><b>History</b><ol class="tr-hist mt-2">${t.history
    .slice()
    .reverse()
    .map(
      (h) =>
        `<li class="${stgCls(h.s)}"><span class="ms">${TR_ICON[h.s] || 'circle'}</span><div><b>${h.s}</b> · ${E(h.by)} <span class="mut text-xs">${new Date(h.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>${h.note ? `<div class="mut text-sm">${E(h.note)}</div>` : ''}</div></li>`
    )
    .join('')}</ol></div>`;

  const main =
    mode === 'approve'
      ? `<form onsubmit="stockApprove(event,'${t.no}')">${itemsTable}${action}</form>`
      : mode === 'receive'
        ? `<form onsubmit="stockReceive(event,'${t.no}')">${itemsTable}${action}</form>`
        : itemsTable + action;

  return `<a class="rep-link text-sm" href="#stock"><span class="ms" style="font-size:16px;vertical-align:-3px">arrow_back</span> Stock pipeline</a>
<div class="flex flex-wrap items-center gap-2 mt-2 mb-1"><h1 class="text-xl font-bold">${t.no}</h1>${trChip(t)}${trLate(t) ? '<span class="chip st-chip s-late">Past needed-by date</span>' : ''}</div>
<p class="mut mb-3">${E(locName(WH))} → <b style="color:var(--tx)">${storeLabel(t.store)}</b> · requested by ${E(t.createdBy)} ${ago(t.createdAt).toLowerCase()}${t.neededBy ? ' · needed by ' + fd(t.neededBy) : ''}${t.note ? ` · “${E(t.note)}”` : ''}</p>
${TR_CLOSED.includes(st) ? '' : path}${banner}${main}${ship}${history}`;
};

// ---------- stock levels ----------
function stockLevels() {
  const P = stockProducts(),
    low = S.stock.lowAt;
  if (isStoreUser()) {
    const me = myStoreId(),
      lows = P.filter((p) => isLow(me, p.code));
    return (
      `<div class="flex flex-wrap items-center gap-2 mb-2"><p class="mut flex-1">Below ${low} units counts as low.</p>${lows.length ? `<button class="btn btn-p" onclick="stockRequestLow()"><span class="ms">playlist_add</span>Request the ${lows.length} low item${lows.length === 1 ? '' : 's'}</button>` : ''}</div>` +
      table(
        ['Product', 'In my store', 'On the way to me', 'Warehouse free', 'Status'],
        P.map(
          (p) =>
            `<tr><td><b>${E(p.name)}</b><div class="mut text-xs">${E(p.code)}</div></td><td><b>${qtyAt(me, p.code)}</b></td><td>${inTransitQty(p.code, me) || '—'}</td><td>${whAvailable(p.code)}</td><td>${isLow(me, p.code) ? '<span class="chip st-chip s-late">Low</span>' : '<span class="chip st-chip s-received">OK</span>'}</td></tr>`
        ).join('')
      )
    );
  }
  const stores = S.stock.stores,
    cell = (loc, c, extra = '') =>
      `<td class="st-cell ${extra}" title="Click to correct the count" onclick="stockCountModal('${loc}','${E(c)}')">${qtyAt(loc, c)}</td>`;
  return (
    `<p class="mut mb-2">Free = in the warehouse minus what's reserved for approved transfers. Store counts in red are below ${low}. Click any count to correct it after a physical count.</p>` +
    `<div class="card overflow-x-auto"><table class="st-levels"><thead><tr><th>Product</th><th class="st-wh">Warehouse</th><th class="st-wh">Reserved</th><th class="st-wh">Free</th><th>On the way</th>${stores.map((s) => `<th title="${E(s.city || '')}">${E(s.name)}</th>`).join('')}<th>All stores</th></tr></thead><tbody>${P.map(
      (p) =>
        `<tr><td><b>${E(p.name)}</b><div class="mut text-xs">${E(p.code)}</div></td>${cell(WH, p.code, 'st-wh')}<td class="st-wh" style="font-weight:400">${reservedQty(p.code) || '—'}</td><td class="st-wh">${whAvailable(p.code)}</td><td>${inTransitQty(p.code) || '—'}</td>${stores
          .map((s) => cell(s.id, p.code, isLow(s.id, p.code) ? 'st-low' : ''))
          .join('')}<td>${stores.reduce((a, s) => a + qtyAt(s.id, p.code), 0)}</td></tr>`
    ).join('')}</tbody></table></div>`
  );
}

// ---------- movement log ----------
function stockMoves() {
  const me = myStoreId(),
    f = me || S.stockMoveLoc || '',
    list = S.stock.moves.filter((m) => !f || m.loc === f).slice(0, 300);
  return (
    (me
      ? ''
      : `<div class="mb-2"><select class="inp" style="width:auto" aria-label="Location" onchange="S.stockMoveLoc=this.value;render()"><option value="">All locations</option>${allLocations()
          .map(
            (l) => `<option value="${l.id}" ${l.id === f ? 'selected' : ''}>${E(l.name)}</option>`
          )
          .join('')}</select></div>`) +
    table(
      ['When', 'Location', 'Product', 'Change', 'Reason', 'Ref.', 'By'],
      list
        .map(
          (m) =>
            `<tr><td class="whitespace-nowrap">${new Date(m.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td><td>${E(locName(m.loc))}</td><td>${E(productName(m.c))}</td><td><b style="color:${m.n > 0 ? 'var(--ok)' : 'var(--err)'}">${m.n > 0 ? '+' : ''}${m.n}</b></td><td>${E(m.why)}</td><td>${m.ref && trOf(m.ref) ? `<a class="rep-link" onclick="stockOpen('${E(m.ref)}')">${E(m.ref)}</a>` : E(m.ref || '—')}</td><td>${E(m.by)}</td></tr>`
        )
        .join('')
    )
  );
}

// ---------- stores (Admin / CEO) ----------
function stockStores() {
  const mgrs = (id) =>
    S.users
      .filter((u) => u.role === 'store' && u.storeId === id)
      .map((u) => E(u.name) + (u.active === false ? ' <span class="mut">(inactive)</span>' : ''))
      .join(', ') || '<span class="mut">None yet · add one in User accounts</span>';
  const row = (l, isWh) =>
    `<tr><td>${isWh ? '<span class="chip st-chip s-dispatched">Warehouse</span>' : ''}<input class="inp mt-1" name="${isWh ? 'wh_name' : 'name_' + l.id}" value="${E(l.name)}" required></td><td><input class="inp" name="${isWh ? 'wh_city' : 'city_' + l.id}" value="${E(l.city || '')}" placeholder="Area / city"></td><td>${isWh ? '<span class="mut">Admin / CEO</span>' : mgrs(l.id)}</td></tr>`;
  return `<form onsubmit="stockSaveStores(event)"><div class="card overflow-x-auto"><table><thead><tr><th>Name</th><th>Area / city</th><th>Manager</th></tr></thead><tbody>${row(S.stock.warehouse, true)}${S.stock.stores.map((s) => row(s)).join('')}</tbody></table></div>
<label class="block mt-3" style="max-width:320px">Low stock alert below (units, per store)<input class="inp mt-1" type="number" min="0" name="lowAt" value="${S.stock.lowAt}"></label>
<div class="mt-3"><button class="btn btn-p">Save stores</button></div></form>`;
}

// ---------- modals ----------
function stockProductOptions(sel) {
  return stockProducts()
    .map(
      (p) =>
        `<option value="${E(p.code)}" ${p.code === sel ? 'selected' : ''}>${E(p.name)} · free ${whAvailable(p.code)}</option>`
    )
    .join('');
}
function stockLineRow(c = '', q = '') {
  return `<div class="flex gap-2 st-line"><select class="inp" name="c" aria-label="Product"><option value="">Choose product</option>${stockProductOptions(c)}</select><input class="inp" style="width:90px" type="number" min="1" name="q" placeholder="Qty" aria-label="Quantity" value="${q}"><button type="button" class="btn" title="Remove line" aria-label="Remove line" onclick="this.parentNode.remove()"><span class="ms">close</span></button></div>`;
}
function stockRequestModal(lines = [['', '']]) {
  const store = isStoreUser()
    ? `<div class="mut">For <b style="color:var(--tx)">${storeLabel(myStoreId())}</b></div>`
    : `<label class="block">Store<select class="inp mt-1" name="store" required><option value="">Choose store</option>${S.stock.stores
        .map(
          (s) =>
            `<option value="${s.id}" ${s.id === S.stockStore ? 'selected' : ''}>${E(s.name)}</option>`
        )
        .join('')}</select></label>`;
  $('#modal').innerHTML =
    `<div class="fixed inset-0 z-40 grid place-items-center p-4" style="background:rgba(0,0,0,.5)" onclick="if(event.target==this)this.parentNode.innerHTML=''"><form class="card p-5 w-full max-w-lg space-y-3" onsubmit="stockRequest(event)"><h2 class="text-lg font-bold">Request stock from ${E(locName(WH))}</h2>${store}
<div><div class="text-sm mb-1">Products</div><div id="st-lines" class="space-y-2">${lines.map(([c, q]) => stockLineRow(c, q)).join('')}</div><button type="button" class="btn mt-2" onclick="$('#st-lines').insertAdjacentHTML('beforeend',stockLineRow())"><span class="ms">add</span>Add product</button></div>
<label class="block">Needed by<input class="inp mt-1" type="date" name="neededBy" value="${D(3)}"></label>
<label class="block">Note <span class="mut">(optional)</span><input class="inp mt-1" name="note" placeholder="e.g. Weekend sale"></label>
<div class="flex justify-end gap-2"><button type="button" class="btn" onclick="$('#modal').innerHTML=''">Cancel</button><button class="btn btn-p">Send request</button></div></form></div>`;
}
function stockRequestLow() {
  const me = myStoreId(),
    target = Math.max(S.stock.lowAt * 2, 1);
  stockRequestModal(
    stockProducts()
      .filter((p) => isLow(me, p.code))
      .map((p) => [p.code, Math.max(1, target - qtyAt(me, p.code) - inTransitQty(p.code, me))])
  );
}
function stockSupplyModal() {
  $('#modal').innerHTML =
    `<div class="fixed inset-0 z-40 grid place-items-center p-4" style="background:rgba(0,0,0,.5)" onclick="if(event.target==this)this.parentNode.innerHTML=''"><form class="card p-5 w-full max-w-md space-y-3" onsubmit="stockAddSupply(event)"><h2 class="text-lg font-bold">Receive from supplier</h2><p class="mut">Adds stock to ${E(locName(WH))}.</p>
<label class="block">Product<select class="inp mt-1" name="c" required><option value="">Choose product</option>${stockProducts()
      .map((p) => `<option value="${E(p.code)}">${E(p.name)} · now ${qtyAt(WH, p.code)}</option>`)
      .join('')}</select></label>
<label class="block">Quantity received<input class="inp mt-1" type="number" min="1" name="qty" required></label>
<label class="block">Supplier bill / GRN no. <span class="mut">(optional)</span><input class="inp mt-1" name="ref"></label>
<label class="block">Note <span class="mut">(optional)</span><input class="inp mt-1" name="note" placeholder="Supplier name"></label>
<div class="flex justify-end gap-2"><button type="button" class="btn" onclick="$('#modal').innerHTML=''">Cancel</button><button class="btn btn-p">Add to warehouse</button></div></form></div>`;
}
function stockCountModal(loc, c) {
  if (!stockAdmin()) return;
  $('#modal').innerHTML =
    `<div class="fixed inset-0 z-40 grid place-items-center p-4" style="background:rgba(0,0,0,.5)" onclick="if(event.target==this)this.parentNode.innerHTML=''"><form class="card p-5 w-full max-w-md space-y-3" onsubmit="stockSetCount(event,'${loc}','${E(c)}')"><h2 class="text-lg font-bold">Correct stock count</h2><p class="mut">${E(productName(c))} at ${E(locName(loc))} · system count <b>${qtyAt(loc, c)}</b></p>
<label class="block">Counted quantity<input class="inp mt-1" type="number" min="0" name="qty" value="${qtyAt(loc, c)}" required></label>
<label class="block">Reason<input class="inp mt-1" name="note" placeholder="e.g. Monthly stock count" required></label>
<div class="flex justify-end gap-2"><button type="button" class="btn" onclick="$('#modal').innerHTML=''">Cancel</button><button class="btn btn-p">Save count</button></div></form></div>`;
}
