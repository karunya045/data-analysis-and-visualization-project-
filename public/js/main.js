/* App shell: sidebar navigation, global filters and a small hash router. */
import { h, $, icon, state, setFilter, onFilter, getMeta, api, errorBox, skeleton } from './util.js';
import { initWarp } from './warp.js';
import { tip } from './charts.js';

const ROUTES = [
  { id: 'dashboard', label: 'Dashboard Overview', icon: 'dashboard', title: 'Dashboard Overview', load: () => import('./pages/dashboard.js') },
  { id: 'analytics', label: 'Tourism Analytics', icon: 'chart', title: 'Tourism Analytics', load: () => import('./pages/analytics.js') },
  { id: 'map', label: 'Interactive Tourism Map', icon: 'map', title: 'Interactive Tourism Map', load: () => import('./pages/map.js') },
  { id: 'districts', label: 'District Explorer', icon: 'districts', title: 'District Explorer', load: () => import('./pages/districts.js') },
  { id: 'destinations', label: 'Tourist Destinations', icon: 'places', title: 'Tourist Destinations', load: () => import('./pages/destinations.js') },
  { id: 'trends', label: 'Trends and Insights', icon: 'trend', title: 'Trends and Insights', load: () => import('./pages/trends.js') },
  { id: 'reports', label: 'Reports', icon: 'report', title: 'Reports', load: () => import('./pages/reports.js') },
  { id: 'about', label: 'About the Project', icon: 'info', title: 'About the Project', load: () => import('./pages/about.js') }
];

const app = $('#app'), view = $('#view');
let cleanup = null, token = 0, meta = null, current = null;

/* ---------- navigation ---------- */
const nav = $('#nav');
for (const r of ROUTES) nav.append(h('a', { href: `#/${r.id}`, dataset: { route: r.id }, title: r.label }, icon(r.icon, 22), h('span', {}, r.label)));

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const [id = 'dashboard', ...rest] = pathPart.split('/').filter(Boolean);
  return { id: id || 'dashboard', params: rest, query: Object.fromEntries(new URLSearchParams(queryPart)) };
}

async function render(opts = {}) {
  const { id, params, query } = parseHash();
  const route = ROUTES.find((r) => r.id === id) || ROUTES[0];
  current = route;
  const my = ++token;
  for (const a of nav.children) { if (a.dataset.route === route.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  $('#page-title').textContent = route.title;
  document.title = `${route.title} · Telangana Tourism Analytics`;
  closeMenu();
  tip.hide();
  if (cleanup) { try { cleanup(); } catch { /* ignore */ } cleanup = null; }
  view.innerHTML = '';
  view.append(skeleton(2, 160));
  try {
    const mod = await route.load();
    if (my !== token) return;
    const root = h('div', { class: 'page' });
    const result = await mod.default(root, { params, query, meta, route });
    if (my !== token) { if (typeof result === 'function') result(); return; }
    view.innerHTML = '';
    view.append(root);
    cleanup = typeof result === 'function' ? result : null;
    if (mod.afterMount) mod.afterMount(root);
    if (!opts.keepScroll) window.scrollTo({ top: 0 });
    if (!opts.silent) view.focus({ preventScroll: true });
  } catch (e) {
    if (my !== token) return;
    console.error(e);
    view.innerHTML = '';
    view.append(errorBox(e));
  }
}

/* ---------- sidebar and menu ---------- */
const collapseBtn = $('#collapse'), menuBtn = $('#menu'), scrim = $('#scrim');
collapseBtn.append(icon('chevronLeft', 18));
menuBtn.append(icon('menu', 22));
function setCollapsed(v) {
  app.classList.toggle('collapsed', v);
  collapseBtn.setAttribute('aria-pressed', String(v));
  collapseBtn.setAttribute('aria-label', v ? 'Expand sidebar' : 'Collapse sidebar');
  try { localStorage.setItem('tt-collapsed', v ? '1' : '0'); } catch { /* ignore */ }
  setTimeout(() => window.dispatchEvent(new Event('resize')), 260);
}
collapseBtn.addEventListener('click', () => setCollapsed(!app.classList.contains('collapsed')));
try { if (localStorage.getItem('tt-collapsed') === '1') setCollapsed(true); } catch { /* ignore */ }
function openMenu() { app.classList.add('menu-open'); scrim.hidden = false; menuBtn.setAttribute('aria-expanded', 'true'); }
function closeMenu() { app.classList.remove('menu-open'); scrim.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); }
menuBtn.addEventListener('click', () => (app.classList.contains('menu-open') ? closeMenu() : openMenu()));
scrim.addEventListener('click', closeMenu);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

/* ---------- filters ---------- */
function buildFilters() {
  const f = $('#filters');
  f.innerHTML = '';
  const yearSel = h('select', { id: 'f-year', 'aria-label': 'Year' },
    h('option', { value: 'all' }, `All years (${meta.years[0]}–${meta.years[meta.years.length - 1]})`),
    meta.years.map((y) => h('option', { value: String(y) }, String(y))));
  const regionSel = h('select', { id: 'f-region', 'aria-label': 'Region' },
    h('option', { value: 'all' }, 'All of Telangana'),
    meta.regions.map((r) => h('option', { value: r.key }, r.name)));
  yearSel.value = String(state.year);
  regionSel.value = state.region;
  yearSel.addEventListener('change', () => setFilter({ year: yearSel.value === 'all' ? 'all' : Number(yearSel.value) }));
  regionSel.addEventListener('change', () => setFilter({ region: regionSel.value }));
  f.append(h('label', { class: 'select-wrap' }, icon('calendar', 18), yearSel), h('label', { class: 'select-wrap' }, icon('pin', 18), regionSel));
}

/* ---------- boot ---------- */
async function boot() {
  try {
    meta = await getMeta();
    if (state.year !== 'all' && !meta.years.includes(Number(state.year))) state.year = 'all';
    state.year = state.year === 'all' ? 'all' : Number(state.year);
    if (state.region !== 'all' && !meta.regions.some((r) => r.key === state.region)) state.region = 'all';
    buildFilters();
    api('/api/quality', { filters: false }).then((q) => { $('#foot-data').textContent = `Data: ${q.sourceOfTruth} · ${q.checks[0].detail.split('.')[0]}`; }).catch(() => {});
  } catch (e) {
    view.innerHTML = '';
    view.append(errorBox(e));
    return;
  }
  onFilter(() => render({ keepScroll: true, silent: true }));
  window.addEventListener('hashchange', () => render());
  render();
}
boot();
initWarp();
