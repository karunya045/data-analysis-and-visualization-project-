/* Interactive Tourism Map: Geoapify tiles, filterable markers, place panel, district bubbles and road routes. */
import { h, icon, api, getConfig, fmt, whenSized, CAT_COLOR, THEME_COLOR, COLORS } from '../util.js';
import { TileMap, routeBetween, mapControls, attribution, categoryLegend } from '../map.js';
import { placeArt } from '../art.js';
import { catBadge, directionsURL, placeModal } from '../shared.js';

const MARKER_ICON = { historic: 'fort', religious: 'temple', nature: 'leaf' };
const HYDERABAD = { lat: 17.385, lng: 78.4867 };
const duration = (min) => (min >= 60 ? `${Math.floor(min / 60)} h ${Math.round(min % 60)} min` : `${Math.round(min)} min`);

export default async function mapPage(root, { query, meta }) {
  const [config, pl, dist] = await Promise.all([getConfig(), api('/api/places', { filters: false }), api('/api/districts')]);
  const catLabel = (id) => meta.placeCategories.find((c) => c.id === id).label;
  const all = pl.places.map((p) => ({ ...p, categoryLabel: catLabel(p.category) }));
  const maxVisits = Math.max(...dist.districts.map((d) => d.total));
  const bubbles = dist.districts.map((d) => ({
    id: d.slug, lat: d.lat, lng: d.lng, label: d.name, color: THEME_COLOR[d.theme],
    r: 10 + 34 * Math.sqrt(d.total / maxVisits)
  }));

  const f = { q: '', cats: new Set(meta.placeCategories.map((c) => c.id)), district: meta.districts.some((d) => d.slug === query.district) ? query.district : 'all', bubbles: false };
  let map = null, active = null;

  const filtered = () => {
    const needle = f.q.trim().toLowerCase();
    return all.filter((p) => f.cats.has(p.category)
      && (f.district === 'all' || p.districtSlug === f.district)
      && (!needle || [p.name, p.district, ...p.tags].join(' ').toLowerCase().includes(needle)));
  };

  /* ---------- sidebar ---------- */
  const search = h('input', { class: 'input', type: 'search', placeholder: 'Search places, districts or tags', 'aria-label': 'Search places', oninput: (e) => { f.q = e.target.value; refresh(true); } });
  const distSel = h('select', { class: 'input', 'aria-label': 'District', onchange: (e) => { f.district = e.target.value; refresh(true); } },
    h('option', { value: 'all' }, 'All districts'), meta.districts.map((d) => h('option', { value: d.slug }, d.name)));
  distSel.value = f.district;

  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Place types' }, meta.placeCategories.map((c) =>
    h('button', {
      class: 'chip', type: 'button', 'aria-pressed': 'true',
      onclick: (e) => {
        if (f.cats.has(c.id)) f.cats.delete(c.id); else f.cats.add(c.id);
        e.currentTarget.setAttribute('aria-pressed', String(f.cats.has(c.id)));
        refresh(true);
      }
    }, h('i', { style: { background: CAT_COLOR[c.id] } }), c.label)));

  const bubbleBtn = h('button', {
    class: 'chip', type: 'button', 'aria-pressed': 'false', title: 'Circle size shows each district’s total visits',
    onclick: (e) => { f.bubbles = !f.bubbles; e.currentTarget.setAttribute('aria-pressed', String(f.bubbles)); if (map) map.setBubbles(f.bubbles ? bubbles : []); }
  }, h('i', { style: { background: COLORS.teal } }), 'District visit bubbles');

  const count = h('p', { class: 'card-sub', role: 'status' });
  const list = h('div', { class: 'map-list' });
  const side = h('aside', { class: 'card map-side', 'aria-label': 'Places' },
    h('div', { class: 'toolbar-v' }, h('div', { class: 'search' }, icon('search', 18), search), distSel, chips, bubbleBtn, count), list);

  /* ---------- map stage and place panel ---------- */
  const mapEl = h('div');
  mapEl.style.cssText = 'position:absolute;inset:0';
  const panel = h('div', { class: 'place-panel', hidden: true, role: 'region', 'aria-label': 'Place details' });
  const notice = h('div', { class: 'map-notice', hidden: true, role: 'status' });
  const stage = h('div', { class: 'map-stage' }, mapEl, panel, notice);
  root.append(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Interactive Tourism Map'),
    h('p', {}, 'Historic, religious and nature destinations across Telangana. Select a marker or a place in the list to read about it, get directions or draw a road route.'))),
  h('div', { class: 'map-page' }, side, stage));

  if (!config.hasKey) {
    notice.hidden = false;
    notice.replaceChildren('Map tiles are switched off because no Geoapify key is set. Add ', h('code', {}, 'GEOAPIFY_API_KEY=your_key'), ' to the ', h('code', {}, '.env'), ' file and restart the server. Markers and the coordinate grid still work.');
  }
  let legendEl = null;

  /* ---------- behaviour ---------- */
  function renderList() {
    const items = filtered();
    count.textContent = `${items.length} of ${all.length} places`;
    list.innerHTML = '';
    if (!items.length) { list.append(h('div', { class: 'empty' }, 'No places match. Try a different search or turn a place type back on.')); return; }
    for (const p of items) {
      list.append(h('button', { class: 'map-item', type: 'button', 'aria-current': String(active?.id === p.id), dataset: { id: p.id }, onclick: () => select(p) },
        h('span', { style: { width: '34px', height: '34px', borderRadius: '10px', background: CAT_COLOR[p.category], color: '#fff', display: 'grid', placeItems: 'center' } }, icon(MARKER_ICON[p.category], 18)),
        h('span', {}, h('span', { class: 'mi-name' }, p.name), h('span', { class: 'mi-meta' }, `${p.district} · ${p.categoryLabel}`))));
    }
  }

  function refresh(refit) {
    const items = filtered();
    if (active && !items.some((p) => p.id === active.id)) closePanel();
    renderList();
    if (!map) return;
    map.setMarkers(items, { onSelect: select });
    if (active) map.setActive(active.id);
    if (refit && items.length) map.fit(items, { padding: 70, maxZoom: items.length === 1 ? 11 : 10 });
  }

  function closePanel() {
    active = null;
    panel.hidden = true;
    panel.innerHTML = '';
    if (legendEl) legendEl.hidden = false;
    if (map) { map.setActive(null); map.setRoute(null); }
    for (const b of list.children) b.setAttribute?.('aria-current', 'false');
  }

  function select(p) {
    active = p;
    for (const b of list.children) {
      const on = b.dataset?.id === p.id;
      b.setAttribute?.('aria-current', String(on));
      if (on) b.scrollIntoView({ block: 'nearest' });
    }
    if (map) { map.setRoute(null); map.setActive(p.id); map.flyTo(p.lat, p.lng, 11); }
    showPanel(p);
  }

  function showPanel(p) {
    const routeBox = h('div', { class: 'route-box', hidden: true, role: 'status' });
    const routeBtns = config.hasKey ? [
      h('button', { class: 'btn btn-line btn-sm', type: 'button', onclick: () => route(p, HYDERABAD, 'From Hyderabad', routeBox) }, icon('route', 16), 'Route from Hyderabad'),
      h('button', { class: 'btn btn-line btn-sm', type: 'button', onclick: () => fromMe(p, routeBox) }, icon('locate', 16), 'From my location')
    ] : [];
    panel.hidden = false;
    if (legendEl) legendEl.hidden = true;
    panel.replaceChildren(
      h('button', { class: 'icon-btn close', type: 'button', 'aria-label': 'Close place details', onclick: closePanel }, icon('close', 18)),
      h('div', { style: { position: 'relative' } }, placeArt(p, { eager: true }), h('span', { class: 'art-badge' }, catBadge(meta, p.category))),
      h('div', { class: 'pp-body' },
        h('div', {}, h('h3', {}, p.name), h('p', { class: 'card-sub' }, `${p.district} · ${p.region}`)),
        h('p', {}, p.summary),
        h('div', { class: 'tags' }, p.tags.map((t) => h('span', { class: 'tag' }, t))),
        h('div', { class: 'pp-facts' },
          h('div', {}, 'District visits', h('b', {}, fmt.compact(p.districtVisits))),
          h('div', {}, 'District rank', h('b', {}, `#${p.districtRank} of ${dist.districts.length}`))),
        routeBox,
        h('div', { class: 'pp-actions' },
          h('button', { class: 'btn btn-solid btn-sm', type: 'button', onclick: () => placeModal(meta, p) }, 'Full details'),
          h('a', { class: 'btn btn-line btn-sm', href: directionsURL(p), target: '_blank', rel: 'noopener' }, icon('external', 16), 'Directions'),
          routeBtns)));
  }

  async function route(p, from, label, box) {
    box.hidden = false;
    box.textContent = 'Finding the route…';
    try {
      const r = await routeBetween(from, { lat: p.lat, lng: p.lng }, config.geoapifyKey);
      if (active?.id !== p.id) return;
      map.setRoute(r.coords);
      map.fit([from, { lat: p.lat, lng: p.lng }, ...r.coords.filter((_, i) => i % 10 === 0).map(([lng, lat]) => ({ lng, lat }))], { padding: 80, maxZoom: 11 });
      box.textContent = `${label}: ${r.km.toFixed(0)} km, about ${duration(r.minutes)} by road.`;
    } catch (e) {
      box.textContent = `Could not draw a route: ${e.message}`;
    }
  }

  function fromMe(p, box) {
    if (!navigator.geolocation) { box.hidden = false; box.textContent = 'Your browser cannot share its location.'; return; }
    box.hidden = false;
    box.textContent = 'Waiting for your location…';
    navigator.geolocation.getCurrentPosition(
      (pos) => route(p, { lat: pos.coords.latitude, lng: pos.coords.longitude }, 'From your location', box),
      () => { box.textContent = 'Location permission was denied, so no route could be drawn.'; },
      { timeout: 10000 });
  }

  renderList();

  /* ---------- create the map once the box has a size ---------- */
  const stop = whenSized(mapEl, () => {
    map = new TileMap(mapEl, {
      key: config.geoapifyKey, style: config.mapStyle, center: config.center, zoom: 7,
      onTileError: () => { notice.hidden = false; notice.textContent = 'Geoapify did not return map tiles. Check that the API key in .env is valid and under its request limit.'; }
    });
    legendEl = categoryLegend(meta.placeCategories);
    stage.append(mapControls(map, { onLocate: () => { closePanel(); map.fit(filtered(), { padding: 70, maxZoom: 10 }); } }), legendEl, attribution(Boolean(config.geoapifyKey)));
    const items = filtered();
    map.setMarkers(items, { onSelect: select });
    map.fit(items, { padding: 60, maxZoom: 10, animate: false });
    const want = all.find((p) => p.id === query.place);
    if (want) setTimeout(() => select(want), 120);
  });

  return () => { stop(); if (map) map.destroy(); };
}

