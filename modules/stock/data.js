// Stock: one warehouse supplying eight stores.
// A store asks for stock (a transfer), and the transfer moves through
//   Requested → Approved → Packed → Dispatched → Received
// Stock only changes at two points: it leaves the warehouse on Dispatch and arrives at the store on Receive.
// Between Approved and Dispatch it is "reserved", so the warehouse can't promise the same units twice.

const TR_STAGES = ['Requested', 'Approved', 'Packed', 'Dispatched', 'Received'];
const TR_CLOSED = ['Rejected', 'Cancelled'];
const TR_ICON = {
  Requested: 'pending_actions',
  Approved: 'task_alt',
  Packed: 'inventory_2',
  Dispatched: 'local_shipping',
  Received: 'store',
  Rejected: 'block',
  Cancelled: 'cancel',
};
const WH = 'wh';

function stockInit() {
  const st = (S.stock = S.stock || {});
  st.warehouse = st.warehouse || { id: WH, name: 'Main Warehouse', city: '' };
  st.stores =
    st.stores ||
    Array.from({ length: 8 }, (_, i) => ({
      id: 's' + (i + 1),
      name: 'Store ' + (i + 1),
      city: '',
    }));
  st.lowAt = st.lowAt ?? 10;
  st.moves = st.moves || [];
  st.seq = st.seq || 1000;
  if (!st.levels) {
    // demo stock: plenty in the warehouse, a mix of healthy and low counts in the stores
    st.levels = { [WH]: {} };
    stockProducts().forEach((p, pi) => {
      st.levels[WH][p.code] = 120 + ((pi * 37) % 90);
      st.stores.forEach((s, si) => {
        st.levels[s.id] = st.levels[s.id] || {};
        st.levels[s.id][p.code] = (pi * 7 + si * 11) % 34;
      });
    });
  }
  if (!st.transfers) {
    st.transfers = [];
    stockSeedTransfers();
  }
  // a demo store manager login, so the store side can be tried straight away
  if (!S.users.some((u) => u.role === 'store'))
    S.users.push({
      id: 'u-store1',
      name: 'Ravi Kumar',
      username: 'store1',
      password: 'store123',
      role: 'store',
      storeId: 's1',
      ownerCode: 'ST1',
      active: true,
    });
}

// ---------- lookups ----------
const stockProducts = () => (S.products || []).filter((p) => p.active !== false);
const productName = (c) => (S.products.find((p) => p.code === c) || { name: c }).name;
const allLocations = () => [S.stock.warehouse, ...S.stock.stores];
const locName = (id) => (allLocations().find((l) => l.id === id) || { name: id }).name;
const storeOf = (id) => S.stock.stores.find((s) => s.id === id);
const qtyAt = (loc, c) => Number((S.stock.levels[loc] || {})[c] || 0);
const trOf = (no) => S.stock.transfers.find((t) => t.no === no);
const trUnits = (t, k = 'req') => t.items.reduce((a, i) => a + Number(i[k] || 0), 0);
// units promised to stores (Approved / Packed) but still physically in the warehouse
const reservedQty = (c, except) =>
  S.stock.transfers
    .filter((t) => ['Approved', 'Packed'].includes(t.status) && t.no !== except)
    .reduce(
      (a, t) => a + t.items.filter((i) => i.c === c).reduce((b, i) => b + Number(i.ok || 0), 0),
      0
    );
const whAvailable = (c, except) => Math.max(0, qtyAt(WH, c) - reservedQty(c, except));
const inTransitQty = (c, store) =>
  S.stock.transfers
    .filter((t) => t.status === 'Dispatched' && (!store || t.store === store))
    .reduce(
      (a, t) => a + t.items.filter((i) => i.c === c).reduce((b, i) => b + Number(i.sent || 0), 0),
      0
    );
const isLow = (store, c) => qtyAt(store, c) < S.stock.lowAt;

// ---------- who can do what ----------
const stockUser = () => S.users.find((u) => u.id === S.authUser) || {};
const isStoreUser = () => stockUser().role === 'store';
const myStoreId = () => (isStoreUser() ? stockUser().storeId : null);
const stockAdmin = () => ['admin', 'ceo'].includes(stockUser().role);
const canSeeStock = () => stockAdmin() || isStoreUser();
const visibleTransfers = () =>
  S.stock.transfers.filter((t) => !isStoreUser() || t.store === myStoreId());

// ---------- changing stock ----------
function moveStock(loc, c, n, why, ref) {
  const lv = (S.stock.levels[loc] = S.stock.levels[loc] || {});
  lv[c] = Math.max(0, Number(lv[c] || 0) + n);
  S.stock.moves.unshift({
    at: Date.now(),
    loc,
    c,
    n,
    why,
    ref: ref || '',
    by: stockUser().name || '',
  });
  S.stock.moves = S.stock.moves.slice(0, 1500);
}
function trLog(t, status, note) {
  t.status = status;
  t.history.push({ s: status, at: Date.now(), by: stockUser().name || '', note: note || '' });
  t.updatedAt = Date.now();
}

function stockSeedTransfers() {
  const P = stockProducts();
  if (!P.length) return;
  const mk = (store, status, daysAgo, lines) => {
    const t = {
      no: 'TR-' + ++S.stock.seq,
      store,
      items: lines.map(([pi, q]) => ({ c: P[pi % P.length].code, req: q })),
      note: '',
      neededBy: D(5 - daysAgo),
      createdAt: Date.now() - daysAgo * 864e5,
      createdBy: 'Store manager',
      history: [],
      status: 'Requested',
    };
    const steps = TR_STAGES.slice(0, TR_STAGES.indexOf(status) + 1);
    steps.forEach((s, k) => {
      if (s === 'Approved') t.items.forEach((i) => (i.ok = i.req));
      if (s === 'Packed' || s === 'Dispatched') t.items.forEach((i) => (i.sent = i.ok));
      if (s === 'Dispatched')
        t.dispatch = { vehicle: 'KA 01 AB 4521', driver: 'Suresh', phone: '' };
      if (s === 'Received') t.items.forEach((i) => (i.got = i.sent));
      t.history.push({
        s,
        at: t.createdAt + k * 6 * 36e5,
        by: s === 'Requested' || s === 'Received' ? 'Store manager' : 'Sara Chen',
        note: '',
      });
      t.status = s;
    });
    S.stock.transfers.push(t);
  };
  mk('s3', 'Received', 6, [
    [0, 10],
    [3, 6],
  ]);
  mk('s5', 'Dispatched', 2, [
    [1, 4],
    [4, 12],
  ]);
  mk('s2', 'Packed', 1, [[3, 8]]);
  mk('s4', 'Approved', 1, [
    [0, 15],
    [5, 5],
  ]);
  mk('s1', 'Requested', 0, [
    [2, 6],
    [4, 10],
  ]);
  mk('s7', 'Requested', 0, [[0, 20]]);
  // the dispatched one has already left the warehouse
  S.stock.transfers
    .filter((t) => t.status === 'Dispatched')
    .forEach((t) => t.items.forEach((i) => (S.stock.levels[WH][i.c] -= i.sent)));
}

// ---------- pipeline actions ----------
function stockRequest(e) {
  e.preventDefault();
  const f = e.target,
    store = isStoreUser() ? myStoreId() : f.store.value,
    codes = [...f.querySelectorAll('[name=c]')].map((x) => x.value),
    qtys = [...f.querySelectorAll('[name=q]')].map((x) => Math.floor(Number(x.value) || 0)),
    items = [];
  codes.forEach((c, k) => {
    if (!c || qtys[k] <= 0) return;
    const same = items.find((i) => i.c === c);
    same ? (same.req += qtys[k]) : items.push({ c, req: qtys[k] });
  });
  if (!storeOf(store)) return toast('Choose a store');
  if (!items.length) return toast('Add at least one product with a quantity');
  const t = {
    no: 'TR-' + ++S.stock.seq,
    store,
    items,
    note: f.note.value.trim(),
    neededBy: f.neededBy.value,
    createdAt: Date.now(),
    createdBy: stockUser().name,
    history: [],
  };
  trLog(t, 'Requested', t.note);
  S.stock.transfers.push(t);
  $('#modal').innerHTML = '';
  save();
  toast(`${t.no} sent to the warehouse`);
  stockOpen(t.no);
}

function stockApprove(e, no) {
  e.preventDefault();
  const t = trOf(no);
  if (!t || t.status !== 'Requested' || !stockAdmin()) return;
  const f = e.target;
  let short = [];
  t.items.forEach((i, k) => {
    const v = Math.max(0, Math.floor(Number(f['ok' + k].value) || 0));
    i.ok = Math.min(v, i.req);
  });
  // check the warehouse can cover everything being promised
  const need = {};
  t.items.forEach((i) => (need[i.c] = (need[i.c] || 0) + i.ok));
  Object.entries(need).forEach(([c, n]) => {
    if (n > whAvailable(c, no)) short.push(`${productName(c)} (only ${whAvailable(c, no)} free)`);
  });
  if (short.length) return toast('Not enough in the warehouse: ' + short.join(', '));
  if (!trUnits(t, 'ok')) return toast('Approve at least one unit, or reject the request');
  const cut = t.items.some((i) => i.ok < i.req);
  trLog(t, 'Approved', f.note.value.trim() || (cut ? 'Approved with reduced quantities' : ''));
  save();
  toast(`${no} approved · stock reserved in the warehouse`);
  render();
}

function stockReject(no) {
  const t = trOf(no);
  if (!t || !['Requested', 'Approved'].includes(t.status) || !stockAdmin()) return;
  const why = prompt(`Reason for rejecting ${no}?`);
  if (why === null) return;
  if (!why.trim()) return toast('Add a reason so the store knows why');
  t.rejectReason = why.trim();
  trLog(t, 'Rejected', why.trim());
  save();
  toast(`${no} rejected`);
  render();
}

function stockCancel(no) {
  const t = trOf(no);
  if (!t || t.status !== 'Requested') return;
  if (isStoreUser() && t.store !== myStoreId()) return;
  if (!confirm(`Cancel request ${no}?`)) return;
  trLog(t, 'Cancelled', 'Cancelled by ' + stockUser().name);
  save();
  toast(`${no} cancelled`);
  render();
}

function stockPack(no) {
  const t = trOf(no);
  if (!t || t.status !== 'Approved' || !stockAdmin()) return;
  const boxes = document.querySelectorAll('[data-pack-check]');
  if ([...boxes].some((b) => !b.checked)) return toast('Tick every line once it is packed');
  t.items.forEach((i) => (i.sent = i.ok));
  trLog(t, 'Packed', '');
  save();
  toast(`${no} packed · ready to dispatch`);
  render();
}

function stockDispatch(e, no) {
  e.preventDefault();
  const t = trOf(no);
  if (!t || t.status !== 'Packed' || !stockAdmin()) return;
  const short = t.items.filter((i) => i.sent > qtyAt(WH, i.c));
  if (short.length)
    return toast(
      'The warehouse count is lower than what was packed: ' +
        short.map((i) => productName(i.c)).join(', ')
    );
  const v = Object.fromEntries(new FormData(e.target));
  t.dispatch = {
    vehicle: v.vehicle.trim(),
    driver: v.driver.trim(),
    phone: v.phone.trim(),
    eta: v.eta,
  };
  t.items.forEach(
    (i) => i.sent && moveStock(WH, i.c, -i.sent, 'Sent to ' + locName(t.store), t.no)
  );
  trLog(t, 'Dispatched', v.vehicle ? 'Vehicle ' + v.vehicle.trim() : '');
  save();
  toast(`${no} dispatched to ${locName(t.store)}`);
  render();
}

function stockReceive(e, no) {
  e.preventDefault();
  const t = trOf(no);
  if (!t || t.status !== 'Dispatched') return;
  if (!(stockAdmin() || t.store === myStoreId())) return toast('Only this store can receive it');
  const f = e.target;
  t.items.forEach((i, k) => {
    i.got = Math.max(0, Math.floor(Number(f['got' + k].value) || 0));
    i.issue = (f['issue' + k] || {}).value || '';
  });
  const diff = t.items.filter((i) => i.got !== i.sent);
  if (diff.length && !f.note.value.trim())
    return toast('Some counts differ from what was sent. Add a note on what happened.');
  t.items.forEach((i) => i.got && moveStock(t.store, i.c, i.got, 'Received from warehouse', t.no));
  t.issues = diff.length > 0;
  trLog(t, 'Received', f.note.value.trim());
  save();
  toast(
    t.issues
      ? `${no} received with differences · the warehouse has been told`
      : `${no} received · stock added to ${locName(t.store)}`
  );
  render();
}

// Goods arriving at the warehouse from a supplier, and stock-count corrections (Admin / CEO)
function stockAddSupply(e) {
  e.preventDefault();
  if (!stockAdmin()) return;
  const v = Object.fromEntries(new FormData(e.target)),
    n = Math.floor(Number(v.qty) || 0);
  if (!v.c || n <= 0) return toast('Choose a product and quantity');
  moveStock(
    WH,
    v.c,
    n,
    'From supplier' + (v.note.trim() ? ' · ' + v.note.trim() : ''),
    v.ref.trim()
  );
  $('#modal').innerHTML = '';
  save();
  toast(`${n} × ${productName(v.c)} added to ${locName(WH)}`);
  render();
}
function stockSetCount(e, loc, c) {
  e.preventDefault();
  if (!stockAdmin()) return;
  const v = Object.fromEntries(new FormData(e.target)),
    n = Math.floor(Number(v.qty));
  if (!(n >= 0)) return toast('Enter the counted quantity');
  if (!v.note.trim()) return toast('Add a reason for the correction');
  const d = n - qtyAt(loc, c);
  if (d) moveStock(loc, c, d, 'Count correction · ' + v.note.trim(), '');
  $('#modal').innerHTML = '';
  save();
  toast(d ? `${locName(loc)}: ${productName(c)} set to ${n}` : 'No change');
  render();
}
function stockSaveStores(e) {
  e.preventDefault();
  if (!stockAdmin()) return;
  const f = e.target;
  S.stock.warehouse.name = f.wh_name.value.trim() || S.stock.warehouse.name;
  S.stock.warehouse.city = f.wh_city.value.trim();
  S.stock.stores.forEach((s) => {
    s.name = f['name_' + s.id].value.trim() || s.name;
    s.city = f['city_' + s.id].value.trim();
  });
  S.stock.lowAt = Math.max(0, Math.floor(Number(f.lowAt.value) || 0));
  save();
  toast('Stores saved');
  render();
}

stockInit();
