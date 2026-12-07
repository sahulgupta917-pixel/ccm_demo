// Stock access: store managers only ever see the Stock pages for their own store.
// Admin and CEO get a Stock tab next to the rest of the CRM. Reps don't see stock.
// Loaded last, so this wrapper is the outermost render.

const STOCK_VIEWS = ['stock', 'stock-transfer'];
const renderBeforeStock = render;
render = function () {
  const u = S.users.find((x) => x.id === S.authUser);
  const storeMode = !!(
    S.authUser &&
    u &&
    u.active !== false &&
    u.role === 'store' &&
    !clientRoute()
  );
  document.body.classList.toggle('store-mode', storeMode);
  if (!storeMode) {
    // anyone else trying a stock page without access goes home
    if (
      S.authUser &&
      STOCK_VIEWS.includes(location.hash.slice(1)) &&
      !canSeeStock() &&
      !clientRoute()
    )
      history.replaceState(null, '', '#home');
    const r = renderBeforeStock.apply(this, arguments);
    stockNavLink();
    return r;
  }
  S.role = 'store';
  S.mine = false;
  let v = location.hash.slice(1);
  if (!STOCK_VIEWS.includes(v)) {
    history.replaceState(null, '', '#stock');
    v = 'stock';
  }
  const h = document.querySelector('header');
  if (h) h.style.display = '';
  const app = $('#app');
  app.className = 'p-3 md:p-4 max-w-[1500px] mx-auto';
  app.innerHTML = V[v]();
  const n = $('#nav');
  if (n)
    n.innerHTML = `<a href="#stock" class="px-3 py-2 font-semibold whitespace-nowrap" style="border-bottom:3px solid var(--pr);color:var(--pr)">Stock${stockBadge()}</a><span class="flex-1"></span><span class="mut self-center px-2">${E(u.name)} · ${roleTitle(u)}</span><a href="#" class="px-3 py-2 mut" onclick="logoutUser();return false">Sign out</a>`;
  const avatar = $('#user-avatar');
  if (avatar) {
    avatar.textContent = initials(u.name);
    avatar.title = u.name;
  }
  if (typeof syncFab === 'function') syncFab();
};

// Number on the Stock tab: what is waiting on this person
function stockBadge() {
  const ts = visibleTransfers(),
    n = isStoreUser()
      ? ts.filter((t) => t.status === 'Dispatched').length
      : ts.filter((t) => ['Requested', 'Approved', 'Packed'].includes(t.status)).length;
  return n ? `<span class="st-badge" title="Waiting on you">${n}</span>` : '';
}
function stockNavLink() {
  const n = $('#nav');
  if (!n || !S.authUser || !stockAdmin() || clientRoute() || n.querySelector('[data-stock-nav]'))
    return;
  const v = location.hash.slice(1),
    on = STOCK_VIEWS.includes(v),
    a = document.createElement('a');
  a.href = '#stock';
  a.dataset.stockNav = '1';
  a.className = 'px-3 py-2 font-semibold whitespace-nowrap';
  a.style.cssText = on ? 'border-bottom:3px solid var(--pr);color:var(--pr)' : 'color:var(--mut)';
  a.innerHTML = 'Stock' + stockBadge();
  if (on)
    n.querySelectorAll('a').forEach((x) => {
      x.style.borderBottom = '';
      x.style.color = 'var(--mut)';
    });
  const spacer = n.querySelector('.flex-1');
  spacer ? n.insertBefore(a, spacer) : n.appendChild(a);
}

// Store managers can't open CRM sections from links or the keyboard either
const navBeforeStock = nav;
nav = function (v) {
  if (isStoreUser() && !STOCK_VIEWS.includes(v)) return;
  return navBeforeStock.apply(this, arguments);
};

addEventListener('hashchange', () => render());
// another tab (a store or the warehouse) changed a transfer: refresh the stock page
addEventListener('storage', (e) => {
  if (e.key === KEY && STOCK_VIEWS.includes(location.hash.slice(1))) setTimeout(() => render(), 0);
});
try {
  render();
} catch (e) {}
