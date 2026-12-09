/* Shared helpers: DOM builder, formatters, filter state, API client, icons and card builders. */

export const COLORS = {
  teal: '#0a8f86', saffron: '#e58a1f', blue: '#3f6fcf', rose: '#c8407e', slate: '#8aa0bf',
  ink: '#0f2a43', grid: '#e1e9e5'
};
/** Colour follows the entity everywhere it appears. */
export const SERIES = { domestic: COLORS.teal, foreign: COLORS.rose, y2024: COLORS.slate, y2025: COLORS.blue };
export const CAT_COLOR = { historic: COLORS.blue, religious: COLORS.saffron, nature: COLORS.teal };
export const THEME_COLOR = { 'Heritage': COLORS.blue, 'Pilgrimage & Spiritual': COLORS.saffron, 'Nature & Wildlife': COLORS.teal };
export const REGION_COLOR = { central: COLORS.teal, eastern: COLORS.blue, southern: COLORS.saffron, northern: COLORS.rose };
export const yearColor = (y) => (y === 2024 ? COLORS.slate : y === 2025 ? COLORS.blue : COLORS.rose);

/* ---------- DOM ---------- */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  const add = (c) => {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) return c.forEach(add);
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  };
  kids.forEach(add);
  return el;
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Icons (24px, stroke) ---------- */
const ICON = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.8"/><rect x="14" y="3" width="7" height="5" rx="1.8"/><rect x="14" y="12" width="7" height="9" rx="1.8"/><rect x="3" y="16" width="7" height="5" rx="1.8"/>',
  chart: '<path d="M4 20V11M10 20V4M16 20v-6M22 20H2"/>',
  map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  districts: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.5l9 5 9-5"/><path d="M3 17l9 5 9-5"/>',
  places: '<path d="M3 21h18M5 21V10M9.5 21V10M14.5 21V10M19 21V10M2.5 10L12 4l9.5 6z"/>',
  trend: '<path d="M3 17l6-6 4 4 8-9"/><path d="M15 6h6v6"/>',
  report: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  chevronLeft: '<path d="M15 5l-7 7 7 7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  pin: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18.5 14.8c1.6.8 2.6 2.5 3 5.2"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>',
  plane: '<path d="M21 3L3 10.5l6.5 2.5 2.5 6.5z"/><path d="M9.5 13L21 3"/>',
  rupee: '<path d="M7 5h10M7 9h10M7 5c6 0 6 8 0 8h-.5l7 7"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  locate: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
  print: '<path d="M7 9V3h10v6"/><path d="M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  fort: '<path d="M4 21V8h3v2.5h2.5V8h5v2.5H17V8h3v13z"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>',
  temple: '<path d="M12 3l2.5 3.5h-5zM8.5 6.5h7L17 10H7zM6 10h12l1.5 4h-15zM4.5 14V21h15v-7"/>',
  leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19l8-8"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>'
};
export function icon(name, size = 20, extra = '') {
  const s = document.createElement('span');
  s.style.display = 'inline-grid';
  s.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${ICON[name] || ''}</svg>`;
  return s.firstElementChild ? s.firstElementChild : s;
}
export const iconHTML = (name, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name] || ''}</svg>`;

/* ---------- Formatters ---------- */
const trim0 = (s) => s.replace(/\.0+$|(\.\d*?)0+$/, '$1');
export const fmt = {
  int: (n) => (n === null || n === undefined || !Number.isFinite(n) ? '–' : Math.round(n).toLocaleString('en-US')),
  compact: (n) => {
    if (n === null || n === undefined || !Number.isFinite(n)) return '–';
    const a = Math.abs(n);
    if (a >= 1e6) return trim0((n / 1e6).toFixed(2)) + 'M';
    if (a >= 1e3) return trim0((n / (a >= 1e5 ? 1e3 : 1e3)).toFixed(a >= 1e5 ? 0 : 1)) + 'K';
    return String(Math.round(n));
  },
  pct: (n, d = 1) => (n === null || n === undefined ? '–' : `${Number(n).toFixed(d)}%`),
  signed: (n, d = 1) => (n === null || n === undefined ? '–' : `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(d)}%`),
  crore: (lakhs, d = 0) => `₹${(lakhs / 100).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })} Cr`,
  lakhs: (n) => `${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} lakhs`,
  inr: (n) => `₹${Math.round(n).toLocaleString('en-US')}`,
  dec: (n, d = 1) => Number(n).toFixed(d)
};

/* ---------- Filter state ---------- */
export const state = { year: 'all', region: 'all' };
const listeners = new Set();
try {
  const saved = JSON.parse(localStorage.getItem('tt-filters') || 'null');
  if (saved) Object.assign(state, saved);
} catch { /* storage unavailable */ }
export function setFilter(patch) {
  Object.assign(state, patch);
  try { localStorage.setItem('tt-filters', JSON.stringify(state)); } catch { /* ignore */ }
  listeners.forEach((fn) => fn(state));
}
export const onFilter = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const scopeLabel = (meta) => {
  const r = state.region === 'all' ? 'All of Telangana' : (meta?.regions.find((x) => x.key === state.region)?.name || state.region);
  const y = state.year === 'all' ? '2024–2025' : state.year;
  return `${r} · ${y}`;
};

/* ---------- API ---------- */
const cache = new Map();
export async function api(path, { filters = true, params = {} } = {}) {
  const q = new URLSearchParams();
  if (filters) { q.set('year', state.year); q.set('region', state.region); }
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, v);
  const url = `${path}${q.toString() ? '?' + q : ''}`;
  if (cache.has(url)) return cache.get(url);
  const p = fetch(url).then(async (r) => {
    if (!r.ok) {
      let msg = `Request failed (${r.status})`;
      try { msg = (await r.json()).error || msg; } catch { /* not json */ }
      throw new Error(msg);
    }
    return r.json();
  });
  cache.set(url, p);
  p.catch(() => cache.delete(url));
  return p;
}
export const getMeta = () => api('/api/meta', { filters: false });
export const getConfig = () => api('/api/config', { filters: false });

/* ---------- Navigation ---------- */
export const go = (hash) => { if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };

/* ---------- Cards ---------- */
export function legend(items) {
  return h('div', { class: 'legend' }, items.map((i) => h('span', {}, h('i', { class: i.line ? 'line' : '', style: { background: i.color } }), i.label)));
}

/** Table element from column definitions: [{ label, get(row) | key, align, text }] */
export function dataTable(columns, rows, { foot } = {}) {
  const th = columns.map((c) => h('th', { class: c.text ? 'text' : '' }, c.label));
  const body = rows.map((r) => h('tr', {}, columns.map((c) => {
    const v = c.get ? c.get(r) : r[c.key];
    return h('td', { class: c.text ? 'text' : '' }, v instanceof Node ? v : (c.format ? c.format(v) : v));
  })));
  const tbl = h('table', { class: 'data' }, h('thead', {}, h('tr', {}, th)), h('tbody', {}, body));
  if (foot) tbl.append(h('tfoot', {}, h('tr', {}, foot.map((f) => h('td', {}, f)))));
  return h('div', { class: 'table-wrap' }, tbl);
}

/**
 * A card with a title, optional legend, a chart and a table view of the same numbers.
 * draw(chartEl) renders the chart. table() returns a table element (see dataTable).
 */
export function chartCard({ title, subtitle, className = '', legendItems, draw, table, tools, foot }) {
  const chartEl = h('div', { class: 'chart' });
  const tableEl = h('div', { class: 'table-view', hidden: true });
  let showing = 'chart';
  const toggle = table ? h('button', {
    class: 'icon-btn', type: 'button', 'aria-pressed': 'false', title: 'Show the numbers as a table', 'aria-label': `Show ${title} as a table`,
    onclick: () => {
      showing = showing === 'chart' ? 'table' : 'chart';
      toggle.setAttribute('aria-pressed', String(showing === 'table'));
      toggle.setAttribute('aria-label', showing === 'table' ? `Show ${title} as a chart` : `Show ${title} as a table`);
      chartEl.hidden = showing === 'table';
      if (legendEl) legendEl.hidden = showing === 'table';
      tableEl.hidden = showing === 'chart';
      if (showing === 'table' && !tableEl.firstChild) tableEl.append(table());
      if (showing === 'chart') draw(chartEl);
    }
  }, icon('table', 17)) : null;
  const legendEl = legendItems ? legend(legendItems) : null;
  const card = h('section', { class: `card ${className}` },
    h('div', { class: 'card-head' },
      h('div', {}, h('h2', { class: 'card-title' }, title), subtitle && h('p', { class: 'card-sub' }, subtitle)),
      h('div', { class: 'card-tools no-print' }, tools, toggle)),
    legendEl, h('div', { class: 'card-body' }, chartEl, tableEl), foot && h('div', { class: 'card-foot' }, foot));
  queueMicrotask(() => draw(chartEl));
  return card;
}

export function simpleCard({ title, subtitle, className = '', tools, body, foot }) {
  return h('section', { class: `card ${className}` },
    h('div', { class: 'card-head' },
      h('div', {}, h('h2', { class: 'card-title' }, title), subtitle && h('p', { class: 'card-sub' }, subtitle)),
      tools && h('div', { class: 'card-tools' }, tools)),
    h('div', { class: 'card-body' }, body), foot && h('div', { class: 'card-foot' }, foot));
}

export function deltaChip(v, { suffix = '', goodUp = true } = {}) {
  if (v === null || v === undefined) return null;
  const up = v > 0.05, down = v < -0.05;
  const good = goodUp ? up : down;
  const cls = !up && !down ? 'flat' : good ? 'up' : 'down';
  return h('span', { class: `delta ${cls}` }, icon(up ? 'arrowUp' : down ? 'arrowDown' : 'minus', 13), `${Math.abs(v).toFixed(2)}%${suffix}`);
}

export function errorBox(e) {
  return h('div', { class: 'error-box', role: 'alert' }, h('b', {}, 'This section could not load'), String(e?.message || e), h('p', { style: { marginTop: '6px' } }, 'Check that the server is running (npm start) and reload the page.'));
}
export const skeleton = (n = 1, height = 140) => h('div', { class: 'grid' }, Array.from({ length: n }, () => h('div', { class: 'span-12 skeleton', style: { minHeight: height + 'px' } })));

/* ---------- Modal ---------- */
export function openModal(content, { onClose } = {}) {
  const root = document.getElementById('modal-root');
  const prev = document.activeElement;
  const close = () => {
    root.innerHTML = '';
    document.removeEventListener('keydown', onKey);
    document.body.style.overflow = '';
    onClose?.();
    if (prev && prev.focus) prev.focus();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const closeBtn = h('button', { class: 'icon-btn close', type: 'button', 'aria-label': 'Close', onclick: close }, icon('close', 18));
  const modal = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, closeBtn, content);
  const back = h('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) close(); } }, modal);
  root.innerHTML = '';
  root.append(back);
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', onKey);
  closeBtn.focus();
  return close;
}

/** Run fn once the element is attached and has a real size (pages are mounted after they render). */
export function whenSized(el, fn) {
  const ro = new ResizeObserver(() => {
    if (el.clientWidth > 0 && el.clientHeight > 0) { ro.disconnect(); fn(); }
  });
  ro.observe(el);
  return () => ro.disconnect();
}

export function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
