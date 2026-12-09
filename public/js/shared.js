/* Pieces used by more than one page. */
import { h, icon, fmt, deltaChip, openModal, CAT_COLOR } from './util.js';
import { placeArt } from './art.js';

export function pageHead(title, desc, tools) {
  return h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, title), desc && h('p', {}, desc)), tools && h('div', { class: 'no-print' }, tools));
}

export function kpi({ iconName, tone, label, value, small, delta, deltaNote, sub, href }) {
  const body = h('div', { class: 'kpi-body' },
    h('div', { class: 'kpi-label' }, label),
    h('div', { class: 'kpi-value num' }, value, small && h('small', {}, ` ${small}`)),
    delta !== undefined && delta !== null
      ? h('div', { class: 'kpi-row' }, deltaChip(delta), deltaNote && h('span', { class: 'kpi-sub' }, deltaNote))
      : null,
    sub && h('div', { class: 'kpi-sub' }, sub));
  const attrs = { class: `kpi${href ? ' link' : ''}` };
  if (href) attrs.href = href;
  return h(href ? 'a' : 'div', attrs, h('div', { class: `kpi-icon ${tone}` }, icon(iconName, 24)), body);
}

export function catLabel(meta, id) { return meta.placeCategories.find((c) => c.id === id)?.label || id; }
export function catBadge(meta, id) { return h('span', { class: `badge ${id}` }, h('i'), catLabel(meta, id)); }
export const directionsURL = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;

export function insightCard(i) {
  return h('article', { class: `insight ${i.tone || ''}` }, h('h4', {}, i.title), h('p', {}, i.text));
}

export function placeCard(meta, p, onOpen) {
  return h('button', { class: 'place-card', type: 'button', onclick: () => onOpen(p), 'aria-label': `${p.name}, ${p.district}. Open details` },
    h('div', { style: { position: 'relative' } }, placeArt(p), h('span', { class: 'art-badge' }, catBadge(meta, p.category))),
    h('div', { class: 'pc-body' },
      h('h3', {}, p.name),
      h('p', {}, p.summary),
      h('div', { class: 'tags' }, p.tags.slice(0, 3).map((t) => h('span', { class: 'tag' }, t))),
      h('div', { class: 'pc-meta' }, h('span', {}, p.district), h('span', {}, `District rank #${p.districtRank}`))));
}

export function placeModal(meta, p) {
  const accuracy = p.coord === 'landmark' ? 'Landmark position (about 1 km)' : 'Approximate position (a few km)';
  const content = [
    h('div', { style: { position: 'relative' } }, placeArt(p, { eager: true }), h('span', { class: 'art-badge' }, catBadge(meta, p.category))),
    h('div', { class: 'modal-body' },
      h('div', {}, h('h2', {}, p.name), h('p', { class: 'card-sub', style: { fontSize: '15px' } }, `${p.district} · ${p.region}`)),
      h('p', { style: { fontSize: '16px' } }, p.summary),
      h('p', { class: 'prose' }, p.history),
      h('div', { class: 'tags' }, p.tags.map((t) => h('span', { class: 'tag' }, t))),
      h('div', { class: 'facts-row' },
        h('div', {}, 'District visits (all years)', h('b', {}, fmt.compact(p.districtVisits))),
        h('div', {}, 'District rank', h('b', {}, `#${p.districtRank} of 12`)),
        h('div', {}, 'Share of state visits', h('b', {}, fmt.pct(p.districtShare, 1))),
        h('div', {}, 'Location', h('b', { style: { fontSize: '13px', fontFamily: 'var(--font-body)', fontWeight: 600 } }, `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`), accuracy)),
      h('p', { class: 'card-sub' }, 'Visit figures are for the whole district. The dataset does not record visits for individual sites.'),
      h('div', { class: 'pp-actions' },
        h('a', { class: 'btn btn-solid', href: `#/map?place=${p.id}` }, icon('map', 18), 'Show on map'),
        h('a', { class: 'btn btn-line', href: `#/districts/${p.districtSlug}` }, icon('districts', 18), `${p.district} district`),
        h('a', { class: 'btn btn-line', href: directionsURL(p), target: '_blank', rel: 'noopener' }, icon('route', 18), 'Get directions')))
  ];
  return openModal(content);
}

/** Download a text file generated in the browser. */
export function downloadText(name, text, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Table whose column headers sort it. columns: [{ key, label, get?(row), format?(value), text?, sortValue?(row) }]
 * Every column needs a unique key. Click a header to sort; click again to reverse.
 */
export function sortableTable(columns, rows, { sortKey, dir = 'desc', foot } = {}) {
  let key = sortKey || columns[0].key;
  let d = dir;
  const wrap = h('div', { class: 'table-wrap' });
  const raw = (c, r) => (c.get ? c.get(r) : r[c.key]);
  const draw = () => {
    const col = columns.find((c) => c.key === key) || columns[0];
    const val = (r) => (col.sortValue ? col.sortValue(r) : raw(col, r));
    const sorted = [...rows].sort((a, b) => {
      const x = val(a), y = val(b);
      const r = typeof x === 'string' || typeof y === 'string'
        ? String(x ?? '').localeCompare(String(y ?? ''))
        : (x ?? -Infinity) - (y ?? -Infinity);
      return d === 'asc' ? r : -r;
    });
    const head = columns.map((c) => h('th', { class: c.text ? 'text' : '', 'aria-sort': c.key === key ? (d === 'asc' ? 'ascending' : 'descending') : 'none' },
      h('button', {
        type: 'button', title: `Sort by ${c.label}`,
        onclick: () => { if (key === c.key) d = d === 'asc' ? 'desc' : 'asc'; else { key = c.key; d = c.text ? 'asc' : 'desc'; } draw(); }
      }, c.label, c.key === key ? icon(d === 'asc' ? 'arrowUp' : 'arrowDown', 12) : null)));
    const body = sorted.map((r) => h('tr', {}, columns.map((c) => {
      const v = raw(c, r);
      return h('td', { class: c.text ? 'text' : '' }, v instanceof Node ? v : (v === null || v === undefined ? '–' : (c.format ? c.format(v) : v)));
    })));
    const tbl = h('table', { class: 'data' }, h('thead', {}, h('tr', {}, head)), h('tbody', {}, body));
    if (foot) tbl.append(h('tfoot', {}, h('tr', {}, foot.map((f) => h('td', {}, f)))));
    wrap.innerHTML = '';
    wrap.append(tbl);
  };
  draw();
  return wrap;
}

export { CAT_COLOR };
