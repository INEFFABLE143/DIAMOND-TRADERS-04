const get = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d } catch (e) { return d } }, put = (k, v) => { try { localStorage[k] = JSON.stringify(v) } catch (e) { } };
let P = [], cart = get('cart', {}), favs = get('favs', []), me = get('me', {}), mine = get('dtOrders', []), orders = [], view = 'home', q = '', type = '', show = 60;
const ICONS = { menu: 'M4 6h16M4 12h16M4 18h16', home: 'M3 11l9-8 9 8M5 10v11h14V10', search: 'M11 4a7 7 0 100 14 7 7 0 000-14M16 16l5 5', heart: 'M12 20C-4 10 6-1 12 7c6-8 16 3 0 13z', bag: 'M5 8h14l-1 13H6zM9 8a3 3 0 016 0', truck: 'M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 100-4 2 2 0 000 4M17 19a2 2 0 100-4 2 2 0 000 4', phone: 'M5 4h4l2 5-2 1a12 12 0 005 5l1-2 5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2', cup: 'M4 8h13v5a6 6 0 01-13 0zM17 9h2a2 2 0 010 5h-2M8 3v2M12 3v2', candy: 'M8 8h8v8H8zM8 10L3 7v10l5-3M16 10l5-3v10l-5-3', box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10' };
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const post = (u, d) => fetch(u, { method: 'POST', body: JSON.stringify(d) }).then(r => { if (!r.ok) throw r.status; return r.json() });
const find = n => P.find(p => p.n === n), count = () => Object.keys(cart).length;
const step = (p, i) => p.o ? '<button disabled>Out of stock</button>' : cart[p.n] ? `<div class="step"><button data-add="${i}" data-d="-1">−</button><input type="number" min="0" data-qty="${i}" value="${cart[p.n]}"><button data-add="${i}" data-d="1">+</button></div>` : `<button class="go" data-add="${i}" data-d="1">Add to cart</button>`;
const pick = {};
const card = (first, group) => {
  const v = group && first.g ? P.filter(x => x.g === first.g) : [], p = v.length > 1 ? P[pick[first.g]] || first : first, i = P.indexOf(p);
  return `<div class="card">${pic(p)}<button class="fav" data-fav="${i}" aria-label="Favourite">${favs.includes(p.n) ? '♥' : '♡'}</button><b>${esc(p.n)}</b>${v.length > 1 ? `<select data-g="${esc(p.g)}" aria-label="Variety">${v.map(x => `<option value="${P.indexOf(x)}"${x === p ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</select>` : ''}<small>${[p.m && 'MRP ' + esc(p.m), p.w && 'Our rate ' + esc(p.w), unit(p) && 'per ' + esc(unit(p))].filter(Boolean).join(', ')}</small>${step(p, i)}</div>`;
};
const grid = l => l.length ? `<div class="pgrid">${l.slice(0, show).map(p => card(p, type !== '♥' && !q)).join('')}</div>${l.length > show ? '<p><button class="wide" data-more="1">Show more</button></p>' : ''}` : '<p>Nothing here yet.</p>';
function dashboard() {
  const feat = (k, h) => { const l = P.filter(p => p.f === k); return l.length ? `<h3>${h}</h3><div class="pgrid">${l.map(p => card(p)).join('')}</div>` : '' };
  return feat('offer', 'Offers') + feat('new', 'New arrivals') + '<h3>Shop by type</h3><div class="tiles">' + [...new Set(P.map(p => p.t))].map(x => `<button class="t" data-type="${esc(x)}">${svg(/Tea|Coffee|Drink/.test(x) ? 'cup' : /Cand|Choc|Jelly|Gum|Sour/.test(x) ? 'candy' : 'box')}<span>${esc(x)}</span><small>${P.filter(p => p.t === x).length} items</small></button>`).join('') + '</div>';
}
function results() {
  const w = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!w.length && !type) return dashboard();
  const seen = new Set();
  const l = P.filter(p => (!type || (type === '♥' ? favs.includes(p.n) : p.t === type)) && w.every(x => (p.n + ' ' + p.b + ' ' + p.t).toLowerCase().includes(x)))
    .filter(p => w.length || type === '♥' || !p.g || (!seen.has(p.g) && seen.add(p.g)));
  return grid(l);
}
const home = () => `<section class="banner"><img src="logo.png" alt="Diamond Traders"><div><h1>Diamond Traders</h1><p>Wholesale confectionery, gum, biscuits and soft drinks</p></div></section><div class="top"><input id="q" type="search" placeholder="Search products or brands" value="${esc(q)}"><div class="chips">${['', '♥', ...new Set(P.map(p => p.t))].map(x => `<button class="${x === type ? 'on' : ''}" data-type="${esc(x)}">${x === '♥' ? '♥ Favourites' : esc(x || 'Home')}</button>`).join('')}</div></div><div id="res">${results()}</div>`;
function cartView() {
  if (!count()) return '<h2>Your cart is empty</h2><button class="go" data-go="home">Start shopping</button>';
  const f = (k, l, x = '') => `<input name="${k}" placeholder="${l}" aria-label="${l}" value="${esc(me[k])}" ${x}>`;
  return `<h2>Cart</h2>${Object.keys(cart).map(n => { const p = find(n); return `<div class="box line"><div>${esc(n)}<br><small>${esc(unit(p))}</small></div><div style="width:130px">${step(p, P.indexOf(p))}</div></div>` }).join('')}
 <form id="pay" class="box"><h3>Delivery details</h3>${f('shop', 'Shop name', 'required')}${f('phone', '10-digit phone', 'required type="tel" pattern="[0-9]{10}"')}${f('area', 'Area', 'required')}${f('address', 'Address and landmark')}
 <select name="slot"><option>Any time</option><option>Morning</option><option>Afternoon</option><option>Evening</option></select><select name="payment"><option>Cash on delivery</option><option>UPI on delivery</option></select>
 <small>The shop confirms your bill amount after you order.</small><button class="go wide">Place order</button></form>`}
const payBox = () => '<div class="box pay"><h3>QR PAYMENTS ACCEPTED</h3><img src="qr.png" alt="UPI payment QR for Diamond Traders"><p><small>UPI ID: gpay-11265858965@okbizaxis</small></p><button data-copy="1">Copy UPI ID</button> <a href="qr.png" download="diamond-traders-qr.png">Save QR</a><p><small>Pay after the shop confirms your bill amount.</small></p></div>';
let last;
const done = () => last ? `<h2>✅ Order #${last.id} placed</h2>${payBox()}<p><a class="btn go" href="${last.wa}">Send on WhatsApp</a></p><button class="wide" data-go="orders">Track my order</button>` : ordersView();
const STEPS = ['received', 'confirmed', 'packed', 'out', 'delivered'];
function ordersView() { return '<h2>My orders</h2><button data-notify="1">Turn on notifications</button>' + (orders.length ? orders.map(o => `<div class="box"><div class="line"><b>Order #${o.id}</b><b>${esc(o.label)}</b></div>${STEPS.includes(o.status) ? `<div class="track">${STEPS.map((s, i) => `<i class="${i <= STEPS.indexOf(o.status) ? 'd' : ''}"></i>`).join('')}</div>` : ''}<small style="white-space:pre-line">${esc(o.items)}</small><p>${o.amount ? '<b>Bill: ₹' + esc(o.amount.replace('₹', '')) + '</b><br>' : ''}${esc(o.payment)}<br>${o.date ? 'New date: ' + esc(o.date) + '<br>' : ''}${esc(o.note)}</p>${['cancelled', 'delivered'].includes(o.status) ? '' : `<details><summary>QR PAYMENTS ACCEPTED</summary>${payBox()}</details>`}${o.lines.length ? `<button class="go" data-re="${o.id}">Order again</button> ` : ''}${o.canCancel ? `<button data-cancel="${o.id}">Cancel order</button>` : ''}</div>`).join('') : '<p>No orders from this device yet.</p>') }
const help = () => '<h2>Diamond Traders</h2><div class="box">No. 7, 2nd Main, Bilal Nagar, Bangalore 560045<p><a href="tel:+919900029404">Call 9900029404</a></p><p><a href="https://wa.me/919900029404">Chat on WhatsApp</a></p></div><div class="box">You can cancel an order until it is packed.</div>';
let item = '', restoring = false;
function productView() {
  const p = P.find(x => x.n === item); if (!p) return home();
  const vars = p.g ? P.filter(x => x.g === p.g && x !== p) : [], more = P.filter(x => x.b === p.b && x !== p && !vars.includes(x)).slice(0, 6);
  const list = (h, l) => l.length ? `<h3>${h}</h3><div class="pgrid">${l.map(x => card(x)).join('')}</div>` : '';
  return `<div class="box detail">${pic(p)}<h2>${esc(p.n)}</h2><p>${esc(p.b)} · ${esc(p.t)}</p><p>${[p.m && 'MRP ' + esc(p.m), p.w && 'Our rate ' + esc(p.w), unit(p) && 'Sold by ' + esc(unit(p))].filter(Boolean).join(' · ')}</p>${step(p, P.indexOf(p))}<p><button class="wide" data-go="cart">View cart (${count()})</button></p></div>` + list('Other varieties', vars) + list('More from ' + esc(p.b), more);
}
function draw() {
  const key = JSON.stringify([view, type, item]), s = history.state;
  if (!s) history.replaceState({ key, view, type, item, depth: 0 }, '');
  else if (!restoring && s.key !== key) { history.pushState({ key, view, type, item, depth: s.depth + 1 }, ''); scrollTo(0, 0) }
  v.innerHTML = (history.state.depth ? '<button class="back" data-back="1">← Back</button>' : '') + { home, done, cart: cartView, orders: ordersView, help, product: productView }[view]();
  nav.innerHTML = [['menu', 'menu', 'Menu'], ['home', 'home', 'Shop'], ['search', 'search', 'Search'], ['favs', 'heart', 'Favourites'], ['cart', 'bag', 'Cart'], ['orders', 'truck', 'My orders'], ['help', 'phone', 'Help & call']].map(([k, i, l]) => `<button class="${k === view ? 'on' : ''}" data-${k === 'menu' ? 'menu="1"' : `go="${k}"`} title="${l}" aria-label="${l}">${svg(i)}<span>${l}</span>${k === 'cart' && count() ? `<i>${count()}</i>` : ''}</button>`).join('');
}
async function load() { if (!mine.length) return; try { orders = (await post('api/status', { orders: mine })).sort((a, b) => b.id - a.id); if (view === 'orders' && !document.querySelector('details[open]')) draw() } catch (e) { } }
function go(k) {
  nav.classList.remove('open');
  if (k === 'search' || k === 'favs') { view = 'home'; type = k === 'favs' ? '♥' : ''; q = ''; draw(); scrollTo(0, 0); if (k === 'search') document.getElementById('q').focus(); return }
  view = k; draw(); scrollTo(0, 0); if (k === 'orders') load() }
function qty(i, n) { const k = P[i].n; n = Math.max(0, n | 0); n ? cart[k] = n : delete cart[k]; put('cart', cart); const y = scrollY; draw(); scrollTo(0, y) }
async function notify() {
  try {
    if (await Notification.requestPermission() !== 'granted') return alert('Allow notifications in your browser settings.');
    const reg = await navigator.serviceWorker.ready, { key } = await fetch('api/vapid').then(r => r.json());
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) });
    for (const o of mine.slice(-10)) await post('api/subscribe', { id: o.id, token: o.token, sub }); alert('Notifications are on.')
  } catch (e) { alert('Could not turn on notifications. Place an order first. On iPhone, add the app to the Home Screen.') }
}
document.onclick = async e => {
  if (!e.target.closest('#nav')) nav.classList.remove('open');
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.menu) return nav.classList.toggle('open');
  if (d.back) return history.back();
  if (d.go) go(d.go); else if (d.add) qty(d.add, (cart[P[d.add].n] || 0) + +d.d);
  else if (d.fav) { const n = P[d.fav].n; favs = favs.includes(n) ? favs.filter(x => x !== n) : [...favs, n]; put('favs', favs); draw() }
  else if ('type' in d) { type = d.type; show = 60; draw() } else if (d.more) { show += 60; res.innerHTML = results() } else if (d.notify) notify(); else if (d.copy) { navigator.clipboard?.writeText('gpay-11265858965@okbizaxis').then(() => b.textContent = 'Copied').catch(() => { }) }
  else if (d.re) { for (const l of orders.find(o => o.id == d.re).lines) { const p = find(l.n); if (p && !p.o) cart[l.n] = l.q } put('cart', cart); go('cart') }
  else if (d.cancel) {
    const reason = prompt('Cancel order #' + d.cancel + '? Type a reason, then tap OK.'); if (reason === null) return; const o = mine.find(x => x.id == d.cancel);
    try { await post('api/cancel', { id: o.id, token: o.token, reason }) } catch (e) { alert(e === 409 ? 'This order is already being delivered. Please call the shop.' : 'Could not cancel. Please try again.') } load()
  }
};
document.oninput = e => { if (e.target.id === 'q') { q = e.target.value; show = 60; res.innerHTML = results() } else if (e.target.form) { me[e.target.name] = e.target.value; put('me', me) } };
document.onchange = e => { if (e.target.dataset.g) { pick[e.target.dataset.g] = +e.target.value; const y = scrollY; draw(); scrollTo(0, y) } else if (e.target.dataset.qty) qty(e.target.dataset.qty, e.target.value) };
document.onsubmit = async e => {
  e.preventDefault(); const form = e.target, b = form.querySelector('.go'); b.disabled = true;
  const d = Object.fromEntries(new FormData(form)); d.lines = Object.entries(cart).map(([n, x]) => ({ n, q: x, u: unit(find(n)) }));
  try { const o = await post('api/order', d); mine = [...mine, { id: o.id, token: o.token }].slice(-20); put('dtOrders', mine); cart = {}; put('cart', cart); last = { id: o.id, wa: 'https://wa.me/919900029404?text=' + encodeURIComponent(`Order #${o.id}\nShop: ${d.shop}\nArea: ${d.area}\n\n${o.items}`) }; go('done') }
  catch (x) { b.disabled = false; alert(x === 429 ? 'Too many orders. Try again in an hour.' : 'Could not place the order. Check your details and internet.') }
};
fetch('products.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json() }).then(x => { P = x; for (const n in cart) if (!find(n) || find(n).o) delete cart[n]; const h = location.hash.slice(1); view = ['cart', 'orders', 'help'].includes(h) ? h : 'home'; draw(); load() }).catch(e => { console.error(e); v.textContent = 'Could not load the shop. Check your internet and refresh.' })
setInterval(load, 60000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

window.onpopstate = e => { const s = e.state; if (!s || !P.length) return; ({ view, type, item } = s); restoring = true; draw(); restoring = false };
v.addEventListener('click', e => {
  const t = e.target.closest('.card .pic, .card > b'); if (!t) return;
  item = P[t.closest('.card').querySelector('[data-fav]').dataset.fav].n; view = 'product'; draw();
});
