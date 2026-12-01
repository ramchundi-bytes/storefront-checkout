// Live status board: plays simulated customer orders through the released checkout code.

const CATALOG = [
  ['desk-lamp', 4999], ['notebook', 1299], ['ceramic-mug', 1899], ['backpack', 8999], ['water-bottle', 2499],
  ['headphones', 12999], ['pen-set', 899], ['throw-blanket', 5949], ['phone-stand', 1749], ['candle', 2295],
];
const PROMO_MIX = [['WELCOME10', 0.12], ['SAVE20', 0.08], ['TAKE15', 0.04], ['FREESHIP', 0.04]];
const WINDOW = 120;
const INCIDENT_AT = 0.02;

const $ = (id) => document.getElementById(id);
const money = (cents) => '$' + Math.round(cents / 100).toLocaleString('en-US');
const params = new URLSearchParams(location.search);

// ?clock=02:05 starts the board's clock at that time (it then runs at normal speed).
const clockOffset = (() => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(params.get('clock') ?? '');
  if (!match) return 0;
  const start = new Date();
  start.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return start.getTime() - Date.now();
})();
const now = () => new Date(Date.now() + clockOffset);
const hhmmss = (date) => date.toTimeString().slice(0, 8);

const state = { completed: 0, failed: 0, revenue: 0, lost: 0, recent: [], incidentSince: null, order: 1000 };
let app = null;
let release = null;

function randomOrder() {
  const lines = Math.random() < 0.7 ? 1 : 2;
  const items = [];
  for (let i = 0; i < lines; i++) {
    const [sku, unitPrice] = CATALOG[Math.floor(Math.random() * CATALOG.length)];
    const roll = Math.random();
    items.push({ sku, unitPrice, quantity: roll < 0.7 ? 1 : roll < 0.9 ? 2 : roll < 0.97 ? 3 : 6 });
  }
  let promoCode;
  let roll = Math.random();
  for (const [code, share] of PROMO_MIX) {
    if (roll < share) { promoCode = code; break; }
    roll -= share;
  }
  return { id: 'A' + ++state.order, items, promoCode };
}

function event(kind, text) {
  const item = document.createElement('li');
  item.innerHTML = `<time>${hhmmss(now())}</time><span class="${kind}"></span>`;
  item.lastChild.textContent = text;
  $('events').prepend(item);
  while ($('events').children.length > 6) $('events').lastChild.remove();
}

function placeOrder() {
  if (!app) return;
  const order = randomOrder();
  const cart = order.items.map((item) => `${item.quantity} × ${item.sku}`).join(', ') + (order.promoCode ? ` · ${order.promoCode}` : '');
  let ok = true;
  let amount = 0;
  let message = '';
  try {
    amount = app.checkout(order).total;
  } catch (error) {
    ok = false;
    message = error.message;
    try {
      const total = app.priceOrder(order).total;
      amount = Number.isFinite(total) && total > 0 ? Math.round(total) : 0;
    } catch { amount = 0; }
    if (!amount) amount = order.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  }
  if (ok) { state.completed++; state.revenue += amount; } else { state.failed++; state.lost += amount; }
  state.recent.push(ok);
  if (state.recent.length > WINDOW) state.recent.shift();

  const row = document.createElement('li');
  if (!ok) row.className = 'bad';
  row.innerHTML = `<span class="${ok ? 'mark-ok' : 'mark-bad'}">${ok ? '✓' : '✕'}</span><span>${order.id}</span><span class="cart"></span><span class="amount"></span>`;
  row.children[2].textContent = ok ? cart : `${cart} — ${message}`;
  row.children[3].textContent = ok ? money(amount) : 'declined';
  $('feed').prepend(row);
  while ($('feed').children.length > 7) $('feed').lastChild.remove();
  render();
}

function render() {
  $('completed').textContent = state.completed.toLocaleString('en-US');
  $('failed').textContent = state.failed.toLocaleString('en-US');
  $('revenue').textContent = money(state.revenue);
  $('lost').textContent = money(state.lost);
  $('failed-tile').classList.toggle('on', state.failed > 0);
  $('lost-tile').classList.toggle('on', state.lost > 0);

  const dots = $('dots');
  if (dots.children.length !== WINDOW) dots.innerHTML = '<i></i>'.repeat(WINDOW);
  const pad = WINDOW - state.recent.length;
  for (let i = 0; i < WINDOW; i++) {
    dots.children[i].className = i < pad ? '' : state.recent[i - pad] ? 'ok' : 'bad';
  }

  // Health looks at the newest 40 orders, so the board reacts within seconds of a release.
  const latest = state.recent.slice(-40);
  const failing = latest.filter((ok) => !ok).length;
  const rate = latest.length ? failing / latest.length : 0;
  $('rate').textContent = `${Math.round(rate * 100)}% failing`;
  $('rate').classList.toggle('bad', rate > INCIDENT_AT);

  if (rate > INCIDENT_AT && latest.length >= 10 && !state.incidentSince) {
    state.incidentSince = now();
    event('bad', `Checkout errors detected: ${Math.round(rate * 100)}% of orders are failing.`);
  } else if (state.incidentSince && latest.length === 40 && failing === 0) {
    const minutes = Math.max(1, Math.round((now() - state.incidentSince) / 60000));
    event('ok', `Recovered. Checkout was failing for about ${minutes} minute${minutes === 1 ? '' : 's'}.`);
    state.incidentSince = null;
    $('timer').hidden = true;
  }
  const incident = Boolean(state.incidentSince);
  $('status').className = 'status ' + (incident ? 'incident' : 'ok');
  $('status-title').textContent = incident ? 'Checkout errors: customers can’t pay' : 'Checkout is healthy';
  $('status-detail').textContent = incident
    ? `${Math.round(rate * 100)}% of recent orders are being declined.`
    : 'Orders are completing normally.';
}

function tick() {
  $('clock').textContent = hhmmss(now());
  if (state.incidentSince) {
    const seconds = Math.floor((now() - state.incidentSince) / 1000);
    $('timer').hidden = false;
    $('timer').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  }
}

/** Loads the released checkout code; a new release replaces it while the board keeps running. */
async function checkRelease() {
  let version = null;
  try {
    const response = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (response.ok) version = await response.json();
  } catch { /* offline or a local run without a build */ }
  const sha = version?.sha ?? 'local';
  if (sha === release) return;
  const base = version ? `../app-${sha}` : '../src';
  try {
    const [checkoutModule, pricingModule] = await Promise.all([import(`${base}/checkout.js`), import(`${base}/pricing.js`)]);
    const first = release === null;
    app = { checkout: checkoutModule.checkout, priceOrder: pricingModule.priceOrder };
    release = sha;
    $('release').textContent = `release ${sha}`;
    event('info', first ? `Board connected. Running release ${sha}.` : `Release ${sha} deployed${version?.message ? `: “${version.message}”` : ''}.`);
  } catch (error) {
    console.error('Could not load release', sha, error);
  }
}

await checkRelease();
render();
tick();
setInterval(tick, 1000);
setInterval(checkRelease, 8000);
(function loop() {
  placeOrder();
  setTimeout(loop, 250 + Math.random() * 450);
})();
