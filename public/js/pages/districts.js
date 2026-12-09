/* District Explorer: a ranked list of the 12 districts, and a detail page for each one (#/districts/<slug>). */
import { h, icon, api, fmt, scopeLabel, chartCard, simpleCard, deltaChip, yearColor, SERIES, THEME_COLOR, dataTable } from '../util.js';
import { lineChart, barChart } from '../charts.js';
import { themeArt } from '../art.js';
import { pageHead, kpi, placeCard, placeModal, sortableTable } from '../shared.js';

export default function districts(root, ctx) {
  return ctx.params[0] ? detail(root, ctx) : list(root, ctx);
}

const themeBadge = (theme) => h('span', { class: 'badge' }, h('i', { style: { background: THEME_COLOR[theme] } }), theme);
const stat = (label, value) => h('div', {}, h('small', {}, label), h('b', {}, value));

/* ---------- list ---------- */
async function list(root, { meta }) {
  const d = await api('/api/districts');
  const rows = d.districts;
  let q = '', sort = 'total', theme = 'all', view = 'cards';

  const sorters = {
    total: ['Most visits', (a, b) => b.total - a.total],
    growth: ['Fastest growth', (a, b) => (b.growth?.total ?? -Infinity) - (a.growth?.total ?? -Infinity)],
    revenuePerVisit: ['Highest revenue per visit', (a, b) => b.revenuePerVisit - a.revenuePerVisit],
    foreignShare: ['Highest foreign share', (a, b) => b.foreignShare - a.foreignShare],
    occupancy: ['Highest hotel occupancy', (a, b) => b.occupancy - a.occupancy],
    name: ['Name, A to Z', (a, b) => a.name.localeCompare(b.name)]
  };
  const themes = [...new Set(rows.map((r) => r.theme))];
  const shown = () => rows
    .filter((r) => theme === 'all' || r.theme === theme)
    .filter((r) => !q || [r.name, r.region, r.category, ...r.attractions].join(' ').toLowerCase().includes(q.toLowerCase()))
    .sort(sorters[sort][1]);

  root.append(pageHead('District Explorer', `Compare Telangana’s districts and open any one for its monthly pattern and destinations · ${scopeLabel(meta)}`));

  root.append(h('div', { class: 'grid' }, chartCard({
    className: 'span-12', title: 'Visits by district', subtitle: 'Select a bar to open the district',
    legendItems: themes.map((t) => ({ label: t, color: THEME_COLOR[t] })),
    draw: (el) => barChart(el, { horizontal: true, data: rows.map((r) => ({ label: r.name, value: r.total, color: THEME_COLOR[r.theme], slug: r.slug, note: `${fmt.pct(r.share, 1)} of state visits` })), valueFormat: fmt.compact, valueLabel: 'Visits', labelChars: 24, onClick: (r) => { location.hash = `#/districts/${r.slug}`; }, ariaLabel: 'Visits by district' }),
    table: () => dataTable([{ label: 'District', key: 'name', text: true }, { label: 'Visits', key: 'total', format: fmt.int }, { label: 'Share', key: 'share', format: (v) => fmt.pct(v, 1) }], rows)
  })));

  const body = h('div');
  const count = h('p', { class: 'card-sub', role: 'status' });
  const paint = () => {
    const items = shown();
    count.textContent = `${items.length} of ${rows.length} districts`;
    body.innerHTML = '';
    if (!items.length) { body.append(h('div', { class: 'empty' }, 'No districts match your search.')); return; }
    if (view === 'table') {
      body.append(sortableTable([
        { key: 'rank', label: '#' }, { key: 'name', label: 'District', text: true, get: (r) => h('a', { href: `#/districts/${r.slug}` }, r.name), sortValue: (r) => r.name },
        { key: 'region', label: 'Region', text: true }, { key: 'theme', label: 'Theme', text: true },
        { key: 'total', label: 'Visits', format: fmt.int }, { key: 'share', label: 'Share', format: (v) => fmt.pct(v, 1) },
        { key: 'foreignShare', label: 'Foreign share', format: (v) => fmt.pct(v, 2) },
        { key: 'revenuePerVisit', label: 'Revenue / visit', format: fmt.inr },
        { key: 'occupancy', label: 'Occupancy', format: (v) => fmt.pct(v, 1) },
        { key: 'growth', label: 'Growth', get: (r) => (r.growth ? r.growth.total : null), format: (v) => fmt.signed(v, 1) }
      ], items, { sortKey: sort === 'name' ? 'name' : 'total' }));
      return;
    }
    body.append(h('div', { class: 'district-grid' }, items.map((r) => h('a', { class: 'district-card', href: `#/districts/${r.slug}` },
      h('div', { style: { height: '112px', borderRadius: '12px', overflow: 'hidden', position: 'relative' } }, themeArt(r.theme, r.slug), h('span', { class: 'art-badge' }, themeBadge(r.theme))),
      h('div', { class: 'dc-top' }, h('div', {}, h('div', { class: 'dc-name' }, r.name), h('div', { class: 'card-sub' }, r.region)), h('span', { class: 'dc-rank' }, `#${r.rank}`)),
      h('div', { class: 'dc-stats' }, stat('Visits', fmt.compact(r.total)), stat('Share of state', fmt.pct(r.share, 1)), stat('Foreign share', fmt.pct(r.foreignShare, 2)), stat('Revenue / visit', fmt.inr(r.revenuePerVisit))),
      h('p', { class: 'dc-attr' }, r.attractions.slice(0, 3).join(' · ')),
      r.growth ? h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, deltaChip(r.growth.total), h('span', { class: 'card-sub' }, r.growth.label)) : null))));
  };

  const search = h('input', { class: 'input', type: 'search', placeholder: 'Search districts or attractions', 'aria-label': 'Search districts', oninput: (e) => { q = e.target.value; paint(); } });
  const sortSel = h('select', { class: 'input', 'aria-label': 'Sort districts', onchange: (e) => { sort = e.target.value; paint(); } }, Object.entries(sorters).map(([k, [label]]) => h('option', { value: k }, label)));
  const themeSel = h('select', { class: 'input', 'aria-label': 'Theme', onchange: (e) => { theme = e.target.value; paint(); } }, h('option', { value: 'all' }, 'All themes'), themes.map((t) => h('option', { value: t }, t)));
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'View' }, [['cards', 'Cards'], ['table', 'Table']].map(([id, label]) =>
    h('button', { type: 'button', 'aria-pressed': String(view === id), onclick: (e) => { view = id; seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); paint(); } }, label)));

  root.append(h('div', { class: 'toolbar' },
    h('label', { class: 'field grow' }, 'Search', h('div', { class: 'search' }, icon('search', 18), search)),
    h('label', { class: 'field' }, 'Theme', themeSel), h('label', { class: 'field' }, 'Sort by', sortSel), h('div', { class: 'field' }, 'View', seg)),
  count, h('div', { style: { height: '10px' } }), body);
  paint();
}

/* ---------- detail ---------- */
async function detail(root, { params, meta }) {
  const slug = params[0];
  const [d, all] = await Promise.all([api(`/api/districts/${slug}`), api('/api/districts')]);
  const x = d.district, st = d.state;
  const g = x.growth;
  const ranked = all.districts;
  const i = ranked.findIndex((r) => r.slug === slug);
  const prev = ranked[i - 1], next = ranked[i + 1];
  const yrs = d.series;
  const months = meta.months || ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  root.append(
    h('nav', { class: 'breadcrumb', 'aria-label': 'Breadcrumb' }, h('a', { href: '#/districts' }, 'District Explorer'), h('span', {}, '›'), h('span', {}, x.name)),
    h('div', { class: 'page-head' },
      h('div', {}, h('h1', {}, x.name), h('p', {}, x.significance), h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' } }, themeBadge(x.theme), h('span', { class: 'badge' }, x.region), h('span', { class: 'badge' }, x.category))),
      h('div', { class: 'no-print', style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
        prev ? h('a', { class: 'btn btn-line btn-sm', href: `#/districts/${prev.slug}` }, `‹ ${prev.name}`) : null,
        next ? h('a', { class: 'btn btn-line btn-sm', href: `#/districts/${next.slug}` }, `${next.name} ›`) : null,
        h('a', { class: 'btn btn-solid btn-sm', href: `#/map?district=${x.slug}` }, icon('map', 16), 'View on map'))),
    h('div', { class: 'kpis' },
      kpi({ iconName: 'users', tone: 'teal', label: 'Total visits', value: fmt.int(x.total), delta: g?.total, deltaNote: g?.label, sub: `${fmt.pct(x.share, 1)} of Telangana` }),
      kpi({ iconName: 'home', tone: 'blue', label: 'Domestic visits', value: fmt.int(x.domestic), delta: g?.domestic, deltaNote: g?.label }),
      kpi({ iconName: 'plane', tone: 'rose', label: 'Foreign visits', value: fmt.int(x.foreign), delta: g?.foreign, deltaNote: g?.label, sub: `${fmt.pct(x.foreignShare, 2)} of its visits` }),
      kpi({ iconName: 'rupee', tone: 'saffron', label: 'Estimated revenue', value: fmt.crore(x.revenue, 0), delta: g?.revenue, deltaNote: g?.label, sub: fmt.lakhs(x.revenue) }),
      kpi({ iconName: 'star', tone: 'green', label: 'Rank by visits', value: `#${x.rank}`, small: `of ${d.ofDistricts}`, sub: `${fmt.int(x.avgMonthly)} visits a month` })));

  const cmp = (label, a, b, f) => [h('dt', {}, label), h('dd', {}, `${f(a)}`, h('span', { class: 'card-sub' }, `  (Telangana ${f(b)})`))];
  root.append(h('div', { class: 'grid' },
    chartCard({
      className: 'span-8', title: `Monthly visits in ${x.name}`, subtitle: 'Total visits per month',
      legendItems: yrs.map((y) => ({ label: String(y.year), color: yearColor(y.year), line: true })),
      draw: (el) => lineChart(el, { x: months, series: yrs.map((y) => ({ label: String(y.year), color: yearColor(y.year), values: y.months.map((m) => m.total) })), height: 290, area: yrs.length === 1, ariaLabel: `Monthly visits in ${x.name}` }),
      table: () => dataTable([{ label: 'Month', key: 'm' }, ...yrs.map((y) => ({ label: String(y.year), key: `y${y.year}`, format: fmt.int }))], months.map((m, k) => ({ m, ...Object.fromEntries(yrs.map((y) => [`y${y.year}`, y.months[k].total])) })))
    }),
    simpleCard({
      className: 'span-4', title: 'Compared with Telangana', subtitle: 'District figure, then the state figure',
      body: h('div', {},
        h('div', { class: 'stat-pair' },
          h('div', { class: 'sp dom' }, h('small', {}, 'Domestic'), h('b', {}, fmt.compact(x.domestic)), h('small', {}, fmt.pct(100 - x.foreignShare, 2))),
          h('div', { class: 'sp for' }, h('small', {}, 'Foreign'), h('b', {}, fmt.compact(x.foreign)), h('small', {}, fmt.pct(x.foreignShare, 2)))),
        h('div', { class: 'ratio-bar', role: 'img', 'aria-label': `Foreign share ${x.foreignShare}%` },
          h('i', { style: { width: `${100 - x.foreignShare}%`, background: SERIES.domestic } }), h('i', { style: { width: `${Math.max(x.foreignShare, 0.6)}%`, background: SERIES.foreign } })),
        h('dl', { class: 'kv', style: { marginTop: '16px' } },
          cmp('Hotel occupancy', x.occupancy, st.occupancy, (v) => fmt.pct(v, 1)),
          cmp('Revenue per visit', x.revenuePerVisit, st.revenuePerVisit, fmt.inr),
          cmp('Foreign share', x.foreignShare, st.foreignShare, (v) => fmt.pct(v, 2))))
    })));

  root.append(h('div', { class: 'grid' }, simpleCard({
    className: 'span-12', title: 'Headline attractions',
    body: h('div', { class: 'tags' }, x.attractions.map((a) => h('span', { class: 'tag' }, a)))
  })));

  if (d.places.length) {
    root.append(h('div', { class: 'page-head', style: { marginTop: '8px' } }, h('div', {}, h('h2', { style: { fontSize: '22px' } }, `Places to visit in ${x.name}`), h('p', {}, `${d.places.length} mapped destinations. Select one for its history and directions.`))),
      h('div', { class: 'places-grid' }, d.places.map((p) => placeCard(meta, p, (pl) => placeModal(meta, pl)))));
  }
}
