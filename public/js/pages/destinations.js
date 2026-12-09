/* Tourist Destinations: searchable, filterable gallery of every mapped place. */
import { h, icon, api, fmt, CAT_COLOR } from '../util.js';
import { pageHead, placeCard, placeModal } from '../shared.js';

export default async function destinations(root, { meta, query }) {
  const pl = await api('/api/places', { filters: false });
  const places = pl.places;
  const districtNames = [...new Set(places.map((p) => p.district))];
  const withPhoto = places.filter((p) => p.image).length;
  let q = query.q || '', cat = meta.placeCategories.some((c) => c.id === query.category) ? query.category : 'all', district = districtNames.includes(query.district) ? query.district : 'all', sort = 'visits';

  const sorters = {
    visits: ['Busiest districts first', (a, b) => a.districtRank - b.districtRank || a.name.localeCompare(b.name)],
    name: ['Name, A to Z', (a, b) => a.name.localeCompare(b.name)],
    district: ['District, A to Z', (a, b) => a.district.localeCompare(b.district) || a.name.localeCompare(b.name)]
  };
  const shown = () => places
    .filter((p) => cat === 'all' || p.category === cat)
    .filter((p) => district === 'all' || p.district === district)
    .filter((p) => !q || [p.name, p.district, p.summary, ...p.tags].join(' ').toLowerCase().includes(q.toLowerCase()))
    .sort(sorters[sort][1]);

  root.append(pageHead('Tourist Destinations', `${places.length} historic, religious and nature destinations across ${districtNames.length} districts. Select a card for its history, visit figures and directions.`));

  const gridEl = h('div', { class: 'places-grid' });
  const count = h('p', { class: 'card-sub', role: 'status' });
  const paint = () => {
    const items = shown();
    count.textContent = `Showing ${items.length} of ${places.length} places`;
    gridEl.innerHTML = '';
    emptyEl.hidden = items.length > 0;
    gridEl.hidden = items.length === 0;
    gridEl.append(...items.map((p) => placeCard(meta, p, (pp) => placeModal(meta, pp))));
  };

  const search = h('input', { class: 'input', type: 'search', value: q, placeholder: 'Search by name, district or tag', 'aria-label': 'Search destinations', oninput: (e) => { q = e.target.value; paint(); } });
  const distSel = h('select', { class: 'input', 'aria-label': 'District', onchange: (e) => { district = e.target.value; paint(); } }, h('option', { value: 'all' }, 'All districts'), districtNames.map((n) => h('option', { value: n }, n)));
  distSel.value = district;
  const sortSel = h('select', { class: 'input', 'aria-label': 'Sort', onchange: (e) => { sort = e.target.value; paint(); } }, Object.entries(sorters).map(([k, [label]]) => h('option', { value: k }, label)));

  const catCount = (id) => places.filter((p) => p.category === id).length;
  const chipRow = h('div', { class: 'chips', role: 'group', 'aria-label': 'Place type' },
    [{ id: 'all', label: 'All', n: places.length }, ...meta.placeCategories.map((c) => ({ id: c.id, label: c.label, n: catCount(c.id) }))].map((c) =>
      h('button', { class: 'chip', type: 'button', 'aria-pressed': String(cat === c.id), onclick: () => {
        cat = c.id;
        chipRow.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === cat)));
        paint();
      }, dataset: { id: c.id } }, c.id !== 'all' ? h('i', { style: { background: CAT_COLOR[c.id] } }) : null, `${c.label} (${c.n})`)));

  root.append(h('div', { class: 'toolbar' },
    h('label', { class: 'field grow' }, 'Search', h('div', { class: 'search' }, icon('search', 18), search)),
    h('label', { class: 'field' }, 'District', distSel), h('label', { class: 'field' }, 'Sort by', sortSel)),
  chipRow, h('div', { style: { height: '10px' } }), count, h('div', { style: { height: '14px' } }));

  const emptyEl = h('div', { class: 'empty', hidden: true }, 'No destinations match. Clear the search or choose another district or place type.');
  const holder = h('div', {}, gridEl, emptyEl);
  root.append(holder);
  paint();

  const missing = places.length - withPhoto;
  if (missing > 0) {
    root.append(h('p', { class: 'note', style: { marginTop: '20px' } },
      `${withPhoto} of ${places.length} places have a photograph. The others show an illustrated card. To add a photo, save it as `, h('code', {}, 'public/images/places/<place-id>.jpg'),
      ' (for example charminar.jpg) and reload. Run ', h('code', {}, 'npm run photos'), ' to download them, or ', h('code', {}, 'npm run images'), ' to list the file names still needed.'));
  }
}
