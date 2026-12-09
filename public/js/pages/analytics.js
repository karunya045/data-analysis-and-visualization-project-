/* Tourism Analytics: visitors, revenue, districts and hotel demand, in four tabs. */
import { h, api, getMeta, fmt, scopeLabel, chartCard, simpleCard, dataTable, SERIES, THEME_COLOR, REGION_COLOR, COLORS, yearColor } from '../util.js';
import { lineChart, barChart, donut, heatmap, scatter, tipHTML } from '../charts.js';
import { pageHead, sortableTable } from '../shared.js';

const regKey = (n) => n.split(' ')[0].toLowerCase();
const croreInt = (v) => `₹${Math.round(v).toLocaleString('en-US')} Cr`;
const grid = (...cards) => h('div', { class: 'grid' }, cards);

export default async function analytics(root, { query, meta }) {
  const [tr, dist, themes, regions, heat, sc] = await Promise.all([
    api('/api/trends'), api('/api/districts'), api('/api/themes'), api('/api/regions'), api('/api/heatmap'), api('/api/scatter')
  ]);
  const yrs = tr.series;
  const ds = dist.districts;
  const themeOf = new Map(ds.map((d) => [d.name, d.theme]));

  root.append(pageHead('Tourism Analytics', `Domestic and foreign visits, revenue, districts and hotel demand · ${scopeLabel(meta)}`));

  /* ---------- tab panels ---------- */
  const yearLines = (field, scale = 1) => yrs.map((y) => ({ label: String(y.year), color: yearColor(y.year), values: y.months.map((m) => m[field] / scale) }));
  const yearLegend = yrs.map((y) => ({ label: String(y.year), color: yearColor(y.year), line: true }));
  const monthTable = (field, format, scale = 1) => () => dataTable(
    [{ label: 'Month', key: 'm' }, ...yrs.map((y) => ({ label: String(y.year), key: `y${y.year}`, format }))],
    tr.months.map((m, i) => ({ m, ...Object.fromEntries(yrs.map((y) => [`y${y.year}`, y.months[i][field] / scale])) })));

  const donutCard = ({ title, subtitle, className, data, center, valueFormat }) => chartCard({
    className, title, subtitle,
    legendItems: data.map((d) => ({ label: d.label, color: d.color })),
    draw: (el) => donut(el, { data, size: 210, center, valueFormat, ariaLabel: title }),
    table: () => dataTable([{ label: 'Name', key: 'label', text: true }, { label: 'Value', key: 'value', format: valueFormat }], data)
  });

  const panels = {
    visitors: () => {
      const total = themes.themes.reduce((s, t) => s + t.total, 0);
      const fshare = yrs.map((y) => ({ label: String(y.year), color: yearColor(y.year), values: y.months.map((m) => m.foreignShare) }));
      return [
        grid(
          chartCard({ className: 'span-6', title: 'Domestic visits by month', subtitle: 'Domestic tourist visits', legendItems: yearLegend,
            draw: (el) => lineChart(el, { x: tr.months, series: yearLines('domestic'), height: 270, area: yrs.length === 1, ariaLabel: 'Domestic visits by month' }),
            table: monthTable('domestic', fmt.int) }),
          chartCard({ className: 'span-6', title: 'Foreign visits by month', subtitle: 'Foreign tourist visits', legendItems: yearLegend,
            draw: (el) => lineChart(el, { x: tr.months, series: yearLines('foreign'), height: 270, area: yrs.length === 1, ariaLabel: 'Foreign visits by month' }),
            table: monthTable('foreign', fmt.int) })),
        grid(
          chartCard({ className: 'span-8', title: 'Foreign share of visits', subtitle: 'Foreign visits as a percentage of all visits, by month', legendItems: yearLegend,
            draw: (el) => lineChart(el, { x: tr.months, series: fshare, height: 260, yFormat: (v) => `${v.toFixed(2)}%`, valueFormat: (v) => `${v.toFixed(2)}%`, marginLeft: 56, ariaLabel: 'Foreign share by month' }),
            table: monthTable('foreignShare', (v) => fmt.pct(v, 2)),
            foot: 'Foreign visitors are a small share of the total, so domestic demand shapes the overall seasonal pattern.' }),
          donutCard({ className: 'span-4', title: 'Visits by tourism theme', subtitle: 'Share of all visits',
            data: themes.themes.map((t) => ({ label: t.label, value: t.total, color: THEME_COLOR[t.label] })),
            center: { value: fmt.compact(total), label: 'visits' }, valueFormat: fmt.compact })),
        grid(
          chartCard({ className: 'span-6', title: 'Visits by region', subtitle: 'Total visits, all districts in the region',
            draw: (el) => barChart(el, { horizontal: true, data: regions.regions.map((r) => ({ label: r.label, value: r.total, color: REGION_COLOR[regKey(r.label)], note: `${fmt.pct(r.share, 1)} of visits · ${r.districts} districts` })), valueFormat: fmt.compact, valueLabel: 'Visits', ariaLabel: 'Visits by region' }),
            table: () => dataTable([{ label: 'Region', key: 'label', text: true }, { label: 'Visits', key: 'total', format: fmt.int }, { label: 'Share', key: 'share', format: (v) => fmt.pct(v, 1) }], regions.regions) }),
          (() => {
            const rows = [...ds].sort((a, b) => b.foreignShare - a.foreignShare);
            return chartCard({ className: 'span-6', title: 'Foreign share by district', subtitle: 'Percent of each district’s visits that are foreign',
              draw: (el) => barChart(el, { horizontal: true, data: rows.map((d) => ({ label: d.name, value: d.foreignShare, color: SERIES.foreign, note: `${fmt.int(d.foreign)} foreign visits` })), valueFormat: (v) => fmt.pct(v, 2), axisFormat: (v) => `${v}%`, valueLabel: 'Foreign share', labelChars: 22, ariaLabel: 'Foreign share by district' }),
              table: () => dataTable([{ label: 'District', key: 'name', text: true }, { label: 'Foreign visits', key: 'foreign', format: fmt.int }, { label: 'Foreign share', key: 'foreignShare', format: (v) => fmt.pct(v, 2) }], rows) });
          })())
      ];
    },

    revenue: () => {
      const totalRev = themes.themes.reduce((s, t) => s + t.revenue, 0);
      const byRev = [...ds].sort((a, b) => b.revenue - a.revenue);
      const byRpv = [...ds].sort((a, b) => b.revenuePerVisit - a.revenuePerVisit);
      return [
        grid(
          chartCard({ className: 'span-8', title: 'Estimated revenue by month', subtitle: 'Crore rupees (1 crore = 100 lakhs)', legendItems: yearLegend,
            draw: (el) => lineChart(el, { x: tr.months, series: yearLines('revenue', 100), height: 280, yFormat: (v) => `₹${Math.round(v)}`, valueFormat: croreInt, marginLeft: 56, area: yrs.length === 1, ariaLabel: 'Estimated revenue by month' }),
            table: monthTable('revenue', (v) => fmt.crore(v * 100, 1), 100) }),
          donutCard({ className: 'span-4', title: 'Revenue by tourism theme', subtitle: 'Share of estimated revenue',
            data: themes.themes.map((t) => ({ label: t.label, value: t.revenue, color: THEME_COLOR[t.label] })),
            center: { value: fmt.crore(totalRev, 0), label: 'revenue' }, valueFormat: (v) => fmt.crore(v, 0) })),
        grid(
          chartCard({ className: 'span-6', title: 'Revenue by district', subtitle: 'Estimated revenue, crore rupees',
            draw: (el) => barChart(el, { horizontal: true, data: byRev.map((d) => ({ label: d.name, value: d.revenue / 100, color: THEME_COLOR[d.theme], note: `${fmt.lakhs(d.revenue)}` })), valueFormat: croreInt, axisFormat: (v) => `₹${v}`, valueLabel: 'Revenue', labelChars: 22, ariaLabel: 'Revenue by district' }),
            table: () => dataTable([{ label: 'District', key: 'name', text: true }, { label: 'Revenue (lakhs)', key: 'revenue', format: (v) => v.toLocaleString('en-US', { maximumFractionDigits: 2 }) }], byRev) }),
          chartCard({ className: 'span-6', title: 'Revenue per visit', subtitle: 'Estimated revenue divided by visits, in rupees',
            draw: (el) => barChart(el, { horizontal: true, data: byRpv.map((d) => ({ label: d.name, value: d.revenuePerVisit, color: THEME_COLOR[d.theme], note: `${fmt.int(d.total)} visits` })), valueFormat: fmt.inr, axisFormat: (v) => `₹${fmt.compact(v)}`, valueLabel: 'Per visit', labelChars: 22, ariaLabel: 'Revenue per visit by district' }),
            table: () => dataTable([{ label: 'District', key: 'name', text: true }, { label: 'Revenue per visit', key: 'revenuePerVisit', format: fmt.inr }], byRpv),
            legendItems: Object.entries(THEME_COLOR).map(([label, color]) => ({ label, color })) }))
      ];
    },

    districts: () => {
      let mode = 'global';
      const chartEl = h('div', { class: 'chart' });
      const drawHeat = () => heatmap(chartEl, { rows: heat.rows, cols: heat.columns, matrix: heat.matrix, normalize: mode, ariaLabel: 'Visits by district and month' });
      const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Colour scale' },
        [['global', 'Compare districts'], ['row', 'Seasonality inside each district']].map(([id, label]) =>
          h('button', { type: 'button', 'aria-pressed': String(mode === id), onclick: (e) => {
            mode = id;
            seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
            drawHeat();
          } }, label)));
      queueMicrotask(drawHeat);
      const cols = [
        { key: 'rank', label: '#', format: (v) => v },
        { key: 'name', label: 'District', text: true },
        { key: 'region', label: 'Region', text: true },
        { key: 'theme', label: 'Theme', text: true },
        { key: 'total', label: 'Visits', format: fmt.int },
        { key: 'share', label: 'Share', format: (v) => fmt.pct(v, 1) },
        { key: 'foreignShare', label: 'Foreign share', format: (v) => fmt.pct(v, 2) },
        { key: 'revenue', label: 'Revenue (Cr)', get: (r) => r.revenue / 100, format: (v) => v.toLocaleString('en-US', { maximumFractionDigits: 0 }) },
        { key: 'revenuePerVisit', label: 'Revenue / visit', format: fmt.inr },
        { key: 'occupancy', label: 'Hotel occupancy', format: (v) => fmt.pct(v, 1) },
        { key: 'growth', label: 'Growth', get: (r) => (r.growth ? r.growth.total : null), format: (v) => fmt.signed(v, 1) }
      ];
      return [
        grid(simpleCard({ className: 'span-12', title: 'Visits by district and month', subtitle: mode === 'global' ? 'Darker means more visits' : 'Darker means a busier month for that district', tools: seg, body: chartEl,
          foot: 'Switch the colour scale to see each district’s own busy and quiet months, or to compare districts with one another.' })),
        grid(simpleCard({ className: 'span-12', title: 'All districts', subtitle: 'Select a column heading to sort', body: sortableTable(cols, ds, { sortKey: 'total' }) }))
      ];
    },

    hotels: () => {
      const points = sc.points.map((p) => ({ x: p.visits, y: p.occupancy, color: THEME_COLOR[themeOf.get(p.district)], label: `${p.district} · ${p.label}`, district: p.district }));
      const byOcc = [...ds].sort((a, b) => b.occupancy - a.occupancy);
      return [
        grid(
          chartCard({ className: 'span-8', title: 'Hotel occupancy against visits', subtitle: `${fmt.int(points.length)} district-months · dashed line is the straight-line trend`,
            legendItems: Object.entries(THEME_COLOR).map(([label, color]) => ({ label, color })),
            draw: (el) => scatter(el, { points, height: 340, xTitle: 'Visits in the month', yTitle: 'Hotel occupancy', ariaLabel: 'Hotel occupancy against monthly visits',
              tipFor: (p) => tipHTML(p.label, [{ label: 'Visits', value: fmt.int(p.x) }, { label: 'Hotel occupancy', value: `${p.y}%` }]) }),
            table: () => dataTable([{ label: 'District and month', key: 'label', text: true }, { label: 'Visits', key: 'x', format: fmt.int }, { label: 'Occupancy', key: 'y', format: (v) => `${v}%` }], points),
            foot: sc.correlation !== null ? `Correlation r = ${sc.correlation}. Months with more visitors tend to have fuller hotels, but both rise in the same seasons, so this does not prove one causes the other.` : null }),
          chartCard({ className: 'span-4', title: 'Average hotel occupancy', subtitle: 'By district',
            draw: (el) => barChart(el, { horizontal: true, data: byOcc.map((d) => ({ label: d.name, value: d.occupancy, color: THEME_COLOR[d.theme] })), valueFormat: (v) => `${v.toFixed(1)}%`, axisFormat: (v) => `${v}%`, valueLabel: 'Occupancy', labelChars: 20, ariaLabel: 'Average hotel occupancy by district' }),
            table: () => dataTable([{ label: 'District', key: 'name', text: true }, { label: 'Occupancy', key: 'occupancy', format: (v) => fmt.pct(v, 1) }], byOcc) }))
      ];
    }
  };

  /* ---------- tabs ---------- */
  const order = [['visitors', 'Visitors'], ['revenue', 'Revenue'], ['districts', 'Districts'], ['hotels', 'Hotels and demand']];
  let current = panels[query.tab] ? query.tab : 'visitors';
  const tablist = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Analytics sections' });
  const panel = h('div', { role: 'tabpanel' });
  const show = (id) => {
    current = id;
    for (const b of tablist.children) b.setAttribute('aria-selected', String(b.dataset.tab === id));
    panel.innerHTML = '';
    panel.append(...panels[id]());
  };
  for (const [id, label] of order) tablist.append(h('button', { type: 'button', role: 'tab', dataset: { tab: id }, 'aria-selected': 'false', onclick: () => show(id) }, label));
  root.append(tablist, panel);
  show(current);
}
