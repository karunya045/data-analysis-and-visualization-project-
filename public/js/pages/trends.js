/* Trends and Insights: growth, the 24-month timeline, seasonality, year-on-year change and written findings. */
import { h, api, fmt, scopeLabel, chartCard, simpleCard, dataTable, SERIES, COLORS } from '../util.js';
import { lineChart, barChart, groupedBars } from '../charts.js';
import { pageHead, kpi, insightCard } from '../shared.js';

export default async function trends(root, { meta }) {
  const [s, tr, dist, ins] = await Promise.all([api('/api/summary'), api('/api/trends'), api('/api/districts'), api('/api/insights')]);
  const g = s.growth;
  const tl = tr.timeline;

  root.append(pageHead('Trends and Insights', `How tourism changes over time and what stands out · ${scopeLabel(meta)}`));

  /* growth strip */
  root.append(h('div', { class: 'kpis' },
    kpi({ iconName: 'trend', tone: 'teal', label: 'Total visits', value: g ? fmt.signed(g.total, 1) : fmt.compact(s.totals.total), delta: g ? g.total : null, deltaNote: g?.label, sub: g ? `${fmt.compact(s.totals.total)} visits in ${s.period}` : 'Growth needs two years of data' }),
    kpi({ iconName: 'home', tone: 'blue', label: 'Domestic visits', value: g ? fmt.signed(g.domestic, 1) : fmt.compact(s.totals.domestic), delta: g ? g.domestic : null, deltaNote: g?.label }),
    kpi({ iconName: 'plane', tone: 'rose', label: 'Foreign visits', value: g ? fmt.signed(g.foreign, 1) : fmt.compact(s.totals.foreign), delta: g ? g.foreign : null, deltaNote: g?.label }),
    kpi({ iconName: 'rupee', tone: 'saffron', label: 'Estimated revenue', value: g ? fmt.signed(g.revenue, 1) : fmt.crore(s.totals.revenueLakhs, 0), delta: g ? g.revenue : null, deltaNote: g?.label }),
    kpi({ iconName: 'calendar', tone: 'green', label: 'Busiest month', value: s.peakMonth.label, sub: `${fmt.int(s.peakMonth.total)} visits · quietest ${s.lowMonth.label}` })));

  /* timeline with a metric switch */
  const metrics = {
    total: { label: 'Total visits', color: COLORS.ink, get: (t) => t.total, fmt: fmt.int, axis: fmt.compact },
    domestic: { label: 'Domestic', color: SERIES.domestic, get: (t) => t.domestic, fmt: fmt.int, axis: fmt.compact },
    foreign: { label: 'Foreign', color: SERIES.foreign, get: (t) => t.foreign, fmt: fmt.int, axis: fmt.compact },
    revenue: { label: 'Revenue', color: COLORS.saffron, get: (t) => t.revenue / 100, fmt: (v) => `₹${Math.round(v).toLocaleString('en-US')} Cr`, axis: (v) => `₹${Math.round(v)}` }
  };
  let metric = 'total';
  const chartEl = h('div', { class: 'chart' });
  const labels = tl.map((t) => `${t.month} ${String(t.year).slice(2)}`);
  const drawTimeline = () => {
    const m = metrics[metric];
    lineChart(chartEl, {
      x: labels, series: [{ label: m.label, color: m.color, values: tl.map(m.get) }], height: 300, area: true,
      yFormat: m.axis, valueFormat: m.fmt, marginLeft: metric === 'revenue' ? 56 : 48, xTickEvery: tl.length > 14 ? 3 : 1,
      titleFor: (i) => tl[i].label, ariaLabel: `${m.label} by month`
    });
  };
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Measure' }, Object.entries(metrics).map(([id, m]) =>
    h('button', { type: 'button', 'aria-pressed': String(metric === id), onclick: (e) => {
      metric = id;
      seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      drawTimeline();
    } }, m.label)));
  queueMicrotask(drawTimeline);
  root.append(h('div', { class: 'grid' }, simpleCard({
    className: 'span-12', title: 'Month-by-month timeline', subtitle: `${tl[0].label} to ${tl[tl.length - 1].label}`, tools: seg, body: chartEl,
    foot: 'Use the switch to move between total, domestic and foreign visits and revenue. Hover for exact values.'
  })));

  /* seasonality + year on year */
  const seas = tr.seasonality;
  const top3 = new Set([...seas].sort((a, b) => b.index - a.index).slice(0, 3).map((x) => x.month));
  const seasonCard = chartCard({
    className: tr.yoy ? 'span-5' : 'span-12', title: 'Seasonality index', subtitle: 'Average month = 100. Highlighted months are the three busiest.',
    draw: (el) => barChart(el, { data: seas.map((x) => ({ label: x.month, value: x.index, color: top3.has(x.month) ? SERIES.domestic : COLORS.slate, note: `${fmt.int(x.average)} visits on average` })), valueFormat: (v) => v.toFixed(0), axisFormat: (v) => v, valueLabel: 'Index', height: 290, ariaLabel: 'Seasonality index by month' }),
    table: () => dataTable([{ label: 'Month', key: 'month' }, { label: 'Average visits', key: 'average', format: fmt.int }, { label: 'Index', key: 'index', format: (v) => v.toFixed(1) }], seas)
  });
  const cards = [seasonCard];
  if (tr.yoy) {
    const y = tr.yoy;
    cards.push(chartCard({
      className: 'span-7', title: 'Year-on-year change by month', subtitle: `${y[0].label}, percent change`,
      legendItems: [{ label: 'Domestic', color: SERIES.domestic }, { label: 'Foreign', color: SERIES.foreign }],
      draw: (el) => groupedBars(el, { categories: y.map((r) => r.month), series: [{ label: 'Domestic', color: SERIES.domestic, values: y.map((r) => r.domestic) }, { label: 'Foreign', color: SERIES.foreign, values: y.map((r) => r.foreign) }], valueFormat: (v) => fmt.signed(v, 1), axisFormat: (v) => `${v}%`, height: 290, ariaLabel: 'Year-on-year change by month' }),
      table: () => dataTable([{ label: 'Month', key: 'month' }, { label: 'Total', key: 'total', format: (v) => fmt.signed(v, 1) }, { label: 'Domestic', key: 'domestic', format: (v) => fmt.signed(v, 1) }, { label: 'Foreign', key: 'foreign', format: (v) => fmt.signed(v, 1) }], y),
      foot: 'Foreign visits start from a small base, so their monthly swings look larger than domestic ones.'
    }));
  } else {
    root.append(h('p', { class: 'note', style: { marginBottom: '20px' } }, 'Choose “All years” in the year filter to see year-on-year change by month.'));
  }
  root.append(h('div', { class: 'grid' }, cards));

  /* district growth */
  const withGrowth = dist.districts.filter((d) => d.growth && d.growth.total !== null).sort((a, b) => b.growth.total - a.growth.total);
  if (withGrowth.length) {
    root.append(h('div', { class: 'grid' }, chartCard({
      className: 'span-12', title: 'Growth by district', subtitle: withGrowth[0].growth.label,
      legendItems: [{ label: 'Growth', color: SERIES.domestic }, { label: 'Decline', color: SERIES.foreign }],
      draw: (el) => barChart(el, { horizontal: true, data: withGrowth.map((d) => ({ label: d.name, value: d.growth.total, color: d.growth.total >= 0 ? SERIES.domestic : SERIES.foreign, note: `${fmt.int(d.total)} visits` })), valueFormat: (v) => fmt.signed(v, 1), axisFormat: (v) => `${v}%`, valueLabel: 'Change in visits', labelChars: 24, ariaLabel: 'Growth in visits by district' }),
      table: () => dataTable([{ label: 'District', key: 'name', text: true }, { label: 'Growth', key: 'g', format: (v) => fmt.signed(v, 1) }], withGrowth.map((d) => ({ name: d.name, g: d.growth.total })))
    })));
  }

  /* written findings */
  root.append(h('div', { class: 'page-head', style: { marginTop: '8px' } }, h('div', {}, h('h2', { style: { fontSize: '22px' } }, 'Key findings'), h('p', {}, 'Written from the numbers for the current filters, so they change when you change the year or region.'))),
    h('div', { class: 'insights' }, ins.insights.map(insightCard)));
}
