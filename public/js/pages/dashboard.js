import { h, icon, api, getMeta, getConfig, fmt, scopeLabel, legend, chartCard, simpleCard, dataTable, whenSized, yearColor, SERIES, THEME_COLOR, CAT_COLOR, COLORS } from '../util.js';
import { lineChart, barChart, sparkline } from '../charts.js';
import { heroSVG, placeArt } from '../art.js';
import { TileMap, mapControls, attribution, categoryLegend } from '../map.js';
import { kpi, catBadge, directionsURL, insightCard, placeModal } from '../shared.js';

export default async function dashboard(root) {
  const [meta, config, s, tr, dist, themes, ins, places] = await Promise.all([
    getMeta(), getConfig(), api('/api/summary'), api('/api/trends'), api('/api/districts'), api('/api/themes'),
    api('/api/insights'), api('/api/places', { filters: false })
  ]);
  const cleanups = [];
  const g = s.growth;
  const gnote = g ? g.label : null;

  /* hero */
  root.append(h('section', { class: 'hero' },
    h('div', { class: 'hero-copy' },
      h('span', { class: 'hero-scope' }, icon('pin', 15), scopeLabel(meta)),
      h('h1', {}, 'Explore Telangana Tourism Through Data'),
      h('p', {}, 'Visitor counts show when tourists come, where they go and what draws them. Paired with an interactive map, they turn twelve districts and forty-three destinations into something you can compare and explore. Use the filters above to change the year or region.'),
      h('div', { class: 'hero-actions' },
        h('a', { class: 'btn btn-primary', href: '#/map' }, icon('map', 18), 'Open the map'),
        h('a', { class: 'btn btn-ghost', href: '#/districts' }, icon('districts', 18), 'Browse districts'),
        h('a', { class: 'btn btn-ghost', href: '#/trends' }, icon('trend', 18), 'See the trends'))),
    h('div', { class: 'hero-art', html: heroSVG() })));

  /* KPI cards */
  root.append(h('div', { class: 'kpis' },
    kpi({ iconName: 'users', tone: 'teal', label: 'Total tourist visits', value: fmt.int(s.totals.total), delta: g?.total, deltaNote: gnote, sub: g ? null : s.period }),
    kpi({ iconName: 'home', tone: 'blue', label: 'Domestic tourist visits', value: fmt.int(s.totals.domestic), delta: g?.domestic, deltaNote: gnote, sub: `${fmt.pct(s.shares.domestic, 2)} of all visits` }),
    kpi({ iconName: 'plane', tone: 'rose', label: 'Foreign tourist visits', value: fmt.int(s.totals.foreign), delta: g?.foreign, deltaNote: gnote, sub: `${fmt.pct(s.shares.foreign, 2)} of all visits` }),
    kpi({ iconName: 'rupee', tone: 'saffron', label: 'Estimated revenue', value: fmt.crore(s.totals.revenueLakhs, 0), delta: g?.revenue, deltaNote: gnote, sub: `${fmt.lakhs(s.totals.revenueLakhs)}` }),
    kpi({ iconName: 'star', tone: 'green', label: 'Top district', value: s.topDistrict.name, delta: null, sub: `${fmt.int(s.topDistrict.total)} visits · ${fmt.pct(s.topDistrict.share, 1)} of total`, href: `#/districts/${s.topDistrict.slug}` })));

  /* monthly footfall + composition */
  const yrs = tr.series;
  const monthly = chartCard({
    className: 'span-8', title: 'Monthly tourist footfall', subtitle: `Total visits per month · ${scopeLabel(meta)}`,
    legendItems: yrs.map((y) => ({ label: String(y.year), color: yearColor(y.year), line: true })),
    draw: (el) => lineChart(el, { x: tr.months, series: yrs.map((y) => ({ label: String(y.year), color: yearColor(y.year), values: y.months.map((m) => m.total) })), height: 290, area: yrs.length === 1, ariaLabel: 'Monthly tourist visits by year' }),
    table: () => dataTable([{ label: 'Month', key: 'm' }, ...yrs.map((y) => ({ label: String(y.year), key: `y${y.year}`, format: fmt.int }))],
      tr.months.map((m, i) => ({ m, ...Object.fromEntries(yrs.map((y) => [`y${y.year}`, y.months[i].total])) })))
  });
  const fMonthly = tr.timeline.map((t) => t.foreign);
  const nth = Math.round(100 / s.shares.foreign);
  const comp = simpleCard({
    title: 'Domestic and foreign visitors', subtitle: 'Share of all visits', className: 'span-4',
    body: h('div', {},
      h('div', { class: 'stat-pair' },
        h('div', { class: 'sp dom' }, h('small', {}, 'Domestic'), h('b', {}, fmt.compact(s.totals.domestic)), h('small', {}, fmt.pct(s.shares.domestic, 2))),
        h('div', { class: 'sp for' }, h('small', {}, 'Foreign'), h('b', {}, fmt.compact(s.totals.foreign)), h('small', {}, fmt.pct(s.shares.foreign, 2)))),
      h('div', { class: 'ratio-bar', role: 'img', 'aria-label': `Domestic ${s.shares.domestic}%, foreign ${s.shares.foreign}%` },
        h('i', { style: { width: `${s.shares.domestic}%`, background: SERIES.domestic } }),
        h('i', { style: { width: `${Math.max(s.shares.foreign, 0.6)}%`, background: SERIES.foreign } })),
      h('p', { class: 'card-sub', style: { marginTop: '10px' } }, `About 1 in ${fmt.int(nth)} visits comes from abroad.`),
      h('p', { class: 'card-sub', style: { marginTop: '14px', fontWeight: 600, color: 'var(--ink-2)' } }, 'Foreign visits by month'),
      (() => { const d = h('div', { class: 'spark chart' }); queueMicrotask(() => sparkline(d, { values: fMonthly, color: SERIES.foreign, height: 52 })); return d; })(),
      h('p', { class: 'card-sub' }, `${tr.timeline[0].label} to ${tr.timeline[tr.timeline.length - 1].label}`))
  });
  root.append(h('div', { class: 'grid' }, monthly, comp));

  /* top districts bar + map */
  const top5 = dist.districts.slice(0, 5);
  const barCard = chartCard({
    className: 'span-5', title: 'Visitors by district (top 5)', subtitle: 'Total visits · select a bar to open the district',
    legendItems: [...new Set(top5.map((d) => d.theme))].map((t) => ({ label: t, color: THEME_COLOR[t] })),
    draw: (el) => barChart(el, { horizontal: true, data: top5.map((d) => ({ label: d.name, value: d.total, color: THEME_COLOR[d.theme], slug: d.slug, note: `${fmt.pct(d.share, 1)} of state visits` })), valueFormat: fmt.compact, labelChars: 22, onClick: (d) => { location.hash = `#/districts/${d.slug}`; }, ariaLabel: 'Top five districts by visits', valueLabel: 'Visits' }),
    table: () => dataTable([{ label: 'District', key: 'name', text: true }, { label: 'Visits', key: 'total', format: fmt.int }, { label: 'Share', key: 'share', format: (v) => fmt.pct(v, 1) }], top5)
  });
  const mapBox = h('div', { class: 'map-stage small' });
  const mapEl = h('div');
  mapEl.style.cssText = 'position:absolute;inset:0';
  mapBox.append(mapEl);
  const mapCard = h('section', { class: 'card flush span-7' },
    h('div', { class: 'card-head', style: { padding: '20px 22px 0' } },
      h('div', {}, h('h2', { class: 'card-title' }, 'Interactive map of Telangana'), h('p', { class: 'card-sub' }, `${places.places.length} destinations across ${dist.districts.length} districts`)),
      h('a', { class: 'btn btn-line btn-sm', href: '#/map' }, 'Open full map')),
    h('div', { style: { padding: '0 22px 22px', flex: 1, display: 'flex' } }, mapBox));
  root.append(h('div', { class: 'grid' }, barCard, mapCard));
  const stop = whenSized(mapEl, () => {
    const map = new TileMap(mapEl, { key: config.geoapifyKey, style: config.mapStyle, center: config.center, zoom: 6.4, wheel: false, pageScroll: true });
    map.setMarkers(places.places.map((p) => ({ ...p, categoryLabel: meta.placeCategories.find((c) => c.id === p.category).label })), { small: true, onSelect: (p) => placeModal(meta, places.places.find((x) => x.id === p.id)) });
    map.fit(places.places, { padding: 34, animate: false });
    mapBox.append(mapControls(map, { onLocate: () => map.fit(places.places, { padding: 34 }) }), categoryLegend(meta.placeCategories), attribution(Boolean(config.geoapifyKey)));
    cleanups.push(() => map.destroy());
  });
  cleanups.push(stop);

  /* top destinations, themes, featured place */
  const firstPlace = (d) => places.places.find((p) => p.district === d.name);
  const list = h('ol', { class: 'rank-list' }, top5.map((d) => {
    const p = firstPlace(d);
    return h('li', {}, h('a', { class: 'rank-item', href: `#/districts/${d.slug}` },
      h('span', { class: 'rank-n' }, d.rank),
      h('span', { class: 'rank-thumb' }, p ? placeArt(p) : null),
      h('span', { style: { minWidth: 0 } }, h('span', { class: 'rank-name' }, d.name), h('span', { class: 'rank-meta' }, d.attractions.slice(0, 2).join(', '))),
      h('span', { class: 'rank-val' }, fmt.compact(d.total), h('small', {}, `${fmt.pct(d.share, 1)} of total`))));
  }));
  const top5Card = simpleCard({ title: 'Top 5 destinations by district', subtitle: 'Ranked by total visits, with headline attractions', className: 'span-5', body: list });

  const placesByCat = (id) => places.places.filter((p) => p.category === id).length;
  const themeCard = simpleCard({
    title: 'Visits by tourism theme', subtitle: 'Each district has one main theme', className: 'span-3',
    body: h('div', { class: 'theme-list' }, themes.themes.map((t) => h('div', { class: 'theme-row' },
      h('div', { class: 'top' }, h('span', { class: 'sw' }, h('i', { style: { background: THEME_COLOR[t.label] } }), t.label), h('span', { class: 'num' }, fmt.pct(t.share, 1))),
      h('div', { class: 'meter' }, h('i', { style: { width: `${t.share}%`, background: THEME_COLOR[t.label] } })),
      h('small', { class: 'card-sub' }, `${fmt.compact(t.total)} visits · ${t.districts} districts`)))),
    foot: h('span', {}, `Mapped places: ${meta.placeCategories.map((c) => `${placesByCat(c.id)} ${c.label.toLowerCase()}`).join(', ')}.`)
  });

  const featuredList = [...places.places].sort((a, b) => a.districtRank - b.districtRank).filter((p, i, arr) => arr.findIndex((q) => q.district === p.district) === i).slice(0, 8);
  let fi = 0;
  const featuredBody = h('div', { class: 'featured' });
  const paintFeatured = () => {
    const p = featuredList[fi];
    featuredBody.innerHTML = '';
    featuredBody.append(placeArt(p, { eager: true }),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } }, h('h3', {}, p.name), catBadge(meta, p.category)),
      h('p', { class: 'card-sub' }, p.district),
      h('p', { style: { margin: '8px 0 12px', color: 'var(--ink-2)', fontSize: '14px' } }, p.summary),
      h('div', { class: 'pp-actions' },
        h('button', { class: 'btn btn-solid btn-sm', type: 'button', onclick: () => placeModal(meta, p) }, 'Read more'),
        h('a', { class: 'btn btn-line btn-sm', href: directionsURL(p), target: '_blank', rel: 'noopener' }, icon('route', 16), 'Get directions')));
  };
  paintFeatured();
  const featCard = simpleCard({
    title: 'Featured place', subtitle: 'From the busiest districts', className: 'span-4',
    tools: h('div', { class: 'seg' },
      h('button', { type: 'button', 'aria-label': 'Previous place', onclick: () => { fi = (fi + featuredList.length - 1) % featuredList.length; paintFeatured(); } }, '‹'),
      h('button', { type: 'button', 'aria-label': 'Next place', onclick: () => { fi = (fi + 1) % featuredList.length; paintFeatured(); } }, '›')),
    body: featuredBody
  });
  root.append(h('div', { class: 'grid' }, top5Card, themeCard, featCard));

  /* insights */
  const pick = ['growth', 'seasonality', 'concentration', 'foreign-growth'].map((id) => ins.insights.find((i) => i.id === id)).filter(Boolean).slice(0, 3);
  root.append(h('div', { class: 'page-head', style: { marginTop: '8px' } }, h('div', {}, h('h2', { style: { fontSize: '22px' } }, 'What the data says'), h('p', {}, 'Generated from the numbers above for the current filters.'))),
    h('div', { class: 'insights' }, (pick.length ? pick : ins.insights.slice(0, 3)).map(insightCard)),
    h('p', { style: { marginTop: '14px' } }, h('a', { href: '#/trends' }, 'See all trends and insights')));

  return () => cleanups.forEach((fn) => fn());
}
