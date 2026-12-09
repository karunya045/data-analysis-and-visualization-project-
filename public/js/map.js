/* A small slippy map: Geoapify raster tiles, pan and zoom (mouse, touch, pinch, keyboard), HTML markers,
   district bubbles and a route line. Uses d3-zoom and the Web Mercator maths, no map library to install.
   Without an API key the tiles are skipped and a lat/long grid is drawn so markers still make sense. */
import { h, icon, iconHTML, CAT_COLOR, esc } from './util.js';
import { tip } from './charts.js';

const d3 = window.d3;
const TAU = 2 * Math.PI;
const proj = d3.geoMercator().scale(1 / TAU).translate([0, 0]);
const MARKER_ICON = { historic: 'fort', religious: 'temple', nature: 'leaf' };

export class TileMap {
  constructor(container, opts = {}) {
    this.o = { key: '', style: 'osm-bright', center: { lat: 17.95, lng: 79.0 }, zoom: 7, minZoom: 5, maxZoom: 17, wheel: true, pageScroll: false, ...opts };
    this.el = container;
    this.el.classList.add('tilemap');
    this.el.tabIndex = 0;
    this.el.setAttribute('role', 'application');
    this.el.setAttribute('aria-label', 'Interactive map of Telangana. Use arrow keys to pan and plus or minus to zoom.');
    if (this.o.pageScroll) this.el.style.touchAction = 'pan-y';
    this.tilesEl = h('div', { class: 'tiles' });
    this.svg = d3.select(this.el).append('svg').attr('class', 'overlay');
    this.grat = this.svg.append('g').attr('class', 'grat');
    this.bubbleG = this.svg.append('g');
    this.routeG = this.svg.append('g');
    this.markersEl = h('div', { class: 'markers' });
    this.el.prepend(this.tilesEl);
    this.el.append(this.markersEl);
    this.tiles = new Map();
    this.markers = new Map();
    this.bubbles = [];
    this.route = null;
    this.t = d3.zoomIdentity;
    this.w = this.el.clientWidth || 800;
    this.h = this.el.clientHeight || 500;
    this.zoomB = d3.zoom()
      .scaleExtent([256 * 2 ** this.o.minZoom, 256 * 2 ** this.o.maxZoom])
      .filter((e) => (e.type === 'wheel' ? (this.o.wheel || e.ctrlKey) : !e.ctrlKey && !e.button))
      .on('zoom', (e) => { this.t = e.transform; this.draw(); });
    d3.select(this.el).call(this.zoomB).on('dblclick.zoom', null);
    d3.select(this.el).on('dblclick.zoom', (e) => { if (e.target === this.el || e.target.closest('.tiles, svg')) this.zoomBy(2, d3.pointer(e, this.el)); });
    this.el.addEventListener('keydown', (e) => {
      const step = 80;
      const map = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
      if (map[e.key]) { e.preventDefault(); d3.select(this.el).call(this.zoomB.translateBy, map[e.key][0] / this.t.k, map[e.key][1] / this.t.k); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); this.zoomBy(1.6); }
      else if (e.key === '-' || e.key === '_') { e.preventDefault(); this.zoomBy(1 / 1.6); }
    });
    this.ro = new ResizeObserver(() => {
      if (!this.el.isConnected) { this.ro.disconnect(); return; }
      const w = this.el.clientWidth, hh = this.el.clientHeight;
      if (!w || !hh || (Math.abs(w - this.w) < 2 && Math.abs(hh - this.h) < 2)) return;
      // keep the same centre when the box changes size
      const c = this.centre();
      this.w = w; this.h = hh;
      this.setView(c.lng, c.lat, c.zoom, false);
    });
    this.ro.observe(this.el);
    this.setView(this.o.center.lng, this.o.center.lat, this.o.zoom, false);
  }

  /* ----- view ----- */
  px(lng, lat) { return this.t.apply(proj([lng, lat])); }
  centre() {
    const [ux, uy] = this.t.invert([this.w / 2, this.h / 2]);
    const [lng, lat] = proj.invert([ux, uy]);
    return { lng, lat, zoom: Math.log2(this.t.k / 256) };
  }
  transformFor(lng, lat, zoom) {
    const k = 256 * 2 ** zoom;
    const [cx, cy] = proj([lng, lat]);
    return d3.zoomIdentity.translate(this.w / 2, this.h / 2).scale(k).translate(-cx, -cy);
  }
  setView(lng, lat, zoom, animate = true) {
    const w = this.el.clientWidth, hh = this.el.clientHeight;
    if (w && hh) { this.w = w; this.h = hh; }
    const t = this.transformFor(lng, lat, Math.max(this.o.minZoom, Math.min(this.o.maxZoom, zoom)));
    const sel = d3.select(this.el);
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) sel.transition().duration(650).call(this.zoomB.transform, t);
    else sel.call(this.zoomB.transform, t);
  }
  flyTo(lat, lng, zoom = 11) { this.setView(lng, lat, zoom, true); }
  zoomBy(f, p) { d3.select(this.el).transition().duration(220).call(this.zoomB.scaleBy, f, p || [this.w / 2, this.h / 2]); }
  fit(points, { padding = 60, maxZoom = 12, animate = true } = {}) {
    if (!points.length) return;
    const us = points.map((p) => proj([p.lng, p.lat]));
    const [x0, x1] = d3.extent(us, (u) => u[0]), [y0, y1] = d3.extent(us, (u) => u[1]);
    const dx = Math.max(x1 - x0, 1e-6), dy = Math.max(y1 - y0, 1e-6);
    const kFit = Math.min((this.w - padding * 2) / dx, (this.h - padding * 2) / dy);
    const zoom = Math.min(maxZoom, Math.max(this.o.minZoom, Math.log2(kFit / 256)));
    const [lng, lat] = proj.invert([(x0 + x1) / 2, (y0 + y1) / 2]);
    this.setView(lng, lat, zoom, animate);
  }

  /* ----- layers ----- */
  setMarkers(items, { small = false, onSelect } = {}) {
    this.markersEl.innerHTML = '';
    this.markers.clear();
    for (const it of items) {
      const b = h('button', { type: 'button', class: `marker ${it.category}${small ? ' sm' : ''}`, 'aria-label': `${it.name}, ${it.district}`, dataset: { id: it.id } });
      b.innerHTML = iconHTML(MARKER_ICON[it.category] || 'pin', small ? 14 : 18);
      b.addEventListener('click', (e) => { e.stopPropagation(); onSelect && onSelect(it); });
      b.addEventListener('pointerenter', (e) => tip.show(`<b>${esc(it.name)}</b><div class="tt-note">${esc(it.district)} · ${esc(it.categoryLabel || it.category)}</div>`, e));
      b.addEventListener('pointermove', (e) => tip.move(e));
      b.addEventListener('pointerleave', () => tip.hide());
      b.addEventListener('focus', () => b.classList.add('focus'));
      this.markersEl.append(b);
      this.markers.set(it.id, { el: b, it });
    }
    this.draw();
  }
  setActive(id) {
    for (const [mid, m] of this.markers) m.el.classList.toggle('active', mid === id);
    const a = this.markers.get(id);
    if (a) this.markersEl.append(a.el); // bring to front
  }
  setBubbles(items) { this.bubbles = items; this.draw(); }
  setRoute(coords) { this.route = coords; this.draw(); }

  /* ----- drawing ----- */
  draw() {
    this.drawTiles();
    this.drawGrid();
    const { w, h: hh } = { w: this.w, h: this.h };
    for (const { el, it } of this.markers.values()) {
      const [x, y] = this.px(it.lng, it.lat);
      const vis = x > -40 && x < w + 40 && y > -40 && y < hh + 40;
      el.style.display = vis ? '' : 'none';
      if (vis) { el.style.left = `${x}px`; el.style.top = `${y}px`; }
    }
    const bs = this.bubbleG.selectAll('g.bubble').data(this.bubbles, (d) => d.id);
    const enter = bs.enter().append('g').attr('class', 'bubble');
    enter.append('circle').attr('stroke', '#fff').attr('stroke-width', 2);
    enter.append('text').attr('class', 'bubble-label').attr('text-anchor', 'middle');
    const all = enter.merge(bs);
    bs.exit().remove();
    all.attr('transform', (d) => { const [x, y] = this.px(d.lng, d.lat); return `translate(${x},${y})`; });
    all.select('circle').attr('r', (d) => d.r).attr('fill', (d) => d.color).attr('fill-opacity', 0.42);
    all.select('text').attr('dy', (d) => d.r + 13).text((d) => d.label || '');
    const rg = this.routeG.selectAll('path').data(this.route ? [this.route] : []);
    rg.exit().remove();
    rg.enter().append('path').attr('fill', 'none').attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round').merge(rg)
      .attr('stroke', '#0f2a43').attr('stroke-width', 5).attr('stroke-opacity', 0.85)
      .attr('d', (c) => d3.line()(c.map(([lng, lat]) => this.px(lng, lat))));
  }

  drawTiles() {
    if (!this.o.key) return;
    const k = this.t.k;
    const z = Math.max(this.o.minZoom, Math.min(this.o.maxZoom, Math.round(Math.log2(k / 256))));
    const n = 2 ** z, size = k / n;
    const x0 = Math.floor(((-this.t.x) / k + 0.5) * n), x1 = Math.floor(((this.w - this.t.x) / k + 0.5) * n);
    const y0 = Math.max(0, Math.floor(((-this.t.y) / k + 0.5) * n)), y1 = Math.min(n - 1, Math.floor(((this.h - this.t.y) / k + 0.5) * n));
    const want = new Set();
    const retina = window.devicePixelRatio > 1.4;
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const wx = ((tx % n) + n) % n;
        const id = `${z}/${tx}/${ty}`;
        want.add(id);
        let img = this.tiles.get(id);
        if (!img) {
          img = new Image();
          img.alt = '';
          img.draggable = false;
          img.dataset.z = z;
          img.style.opacity = 0;
          img.onload = () => { img.style.opacity = 1; img.dataset.ok = 1; this.prune(); };
          img.onerror = () => { img.dataset.err = 1; this.tileError(); };
          img.src = `https://maps.geoapify.com/v1/tile/${this.o.style}/${z}/${wx}/${ty}${retina ? '@2x' : ''}.png?apiKey=${encodeURIComponent(this.o.key)}`;
          this.tilesEl.append(img);
          this.tiles.set(id, img);
        }
        img.style.left = `${this.t.x + k * (tx / n - 0.5)}px`;
        img.style.top = `${this.t.y + k * (ty / n - 0.5)}px`;
        img.style.width = img.style.height = `${Math.ceil(size) + 1}px`;
      }
    }
    this.wanted = want;
    this.prune();
  }
  /** Drop tiles that are off-screen or from another zoom once the current zoom has loaded. */
  prune() {
    if (!this.wanted) return;
    let ready = true;
    for (const id of this.wanted) { const im = this.tiles.get(id); if (im && !im.dataset.ok && !im.dataset.err) ready = false; }
    for (const [id, im] of this.tiles) {
      if (this.wanted.has(id)) continue;
      if (ready || !im.dataset.ok) { im.remove(); this.tiles.delete(id); }
    }
  }
  tileError() {
    if (this._warned) return;
    this._warned = true;
    this.o.onTileError && this.o.onTileError();
  }

  drawGrid() {
    if (this.o.key) { this.grat.selectAll('*').remove(); return; }
    const zoom = Math.log2(this.t.k / 256);
    const step = zoom < 6.5 ? 2 : zoom < 8 ? 1 : zoom < 10 ? 0.5 : 0.1;
    const [lngA] = proj.invert(this.t.invert([0, 0])), [lngB, latB] = proj.invert(this.t.invert([this.w, this.h]));
    const [, latA] = proj.invert(this.t.invert([0, 0]));
    const lngs = d3.range(Math.floor(lngA / step) * step, lngB + step, step);
    const lats = d3.range(Math.floor(latB / step) * step, latA + step, step);
    this.grat.selectAll('*').remove();
    lngs.forEach((lng) => { const x = this.px(lng, 17)[0]; this.grat.append('line').attr('x1', x).attr('x2', x).attr('y1', 0).attr('y2', this.h); this.grat.append('text').attr('x', x + 4).attr('y', this.h - 6).text(`${lng.toFixed(step < 1 ? 1 : 0)}°E`); });
    lats.forEach((lat) => { const y = this.px(79, lat)[1]; this.grat.append('line').attr('x1', 0).attr('x2', this.w).attr('y1', y).attr('y2', y); this.grat.append('text').attr('x', 6).attr('y', y - 4).text(`${lat.toFixed(step < 1 ? 1 : 0)}°N`); });
  }

  destroy() { this.ro.disconnect(); tip.hide(); }
}

/** Driving route between two points using the Geoapify Routing API. */
export async function routeBetween(from, to, key) {
  const url = `https://api.geoapify.com/v1/routing?waypoints=${from.lat},${from.lng}|${to.lat},${to.lng}&mode=drive&apiKey=${encodeURIComponent(key)}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Routing failed (${r.status})`);
  const j = await r.json();
  const f = j.features && j.features[0];
  if (!f) throw new Error('No route found');
  const c = f.geometry.coordinates;
  const coords = typeof c[0][0] === 'number' ? c : c.flat(1);
  return { coords, km: f.properties.distance / 1000, minutes: f.properties.time / 60 };
}

export function mapControls(map, { onLocate } = {}) {
  const btn = (name, label, fn) => h('button', { type: 'button', 'aria-label': label, title: label, onclick: fn }, icon(name, 18));
  return h('div', { class: 'map-controls no-print' },
    btn('plus', 'Zoom in', () => map.zoomBy(1.6)),
    btn('minus', 'Zoom out', () => map.zoomBy(1 / 1.6)),
    btn('locate', 'Fit all of Telangana', () => onLocate && onLocate()));
}

export function attribution(hasKey) {
  return h('div', { class: 'map-attrib' }, hasKey
    ? [h('a', { href: 'https://www.geoapify.com/', target: '_blank', rel: 'noopener' }, 'Powered by Geoapify'), ' · © ', h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, 'OpenStreetMap'), ' contributors']
    : 'Map tiles load once a Geoapify key is set');
}

export function categoryLegend(cats) {
  return h('div', { class: 'map-legend' }, cats.map((c) => h('span', {}, h('i', { style: { background: CAT_COLOR[c.id], borderRadius: c.id === 'nature' ? '50%' : c.id === 'historic' ? '3px' : '50% 50% 50% 2px' } }), c.label)));
}
