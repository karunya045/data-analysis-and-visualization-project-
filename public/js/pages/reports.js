/* Reports: printable summary, tables, findings, data-quality checks and CSV downloads. */
import { h, icon, api, fmt, scopeLabel, state, simpleCard, dataTable } from '../util.js';
import { pageHead, sortableTable, insightCard } from '../shared.js';

export default async function reports(root, { meta }) {
  const r = await api('/api/report');
  const s = r.summary;
  const qs = `year=${encodeURIComponent(state.year)}&region=${encodeURIComponent(state.region)}`;
  const dl = (what, label) => h('a', { class: 'btn btn-line btn-sm', href: `/api/export/${what}.csv?${qs}`, download: '' }, icon('download', 16), label);

  root.append(
    pageHead('Reports', `A summary you can print or save as PDF, with the tables behind it · ${scopeLabel(meta)}`,
      h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
        h('button', { class: 'btn btn-solid btn-sm', type: 'button', onclick: () => window.print() }, icon('print', 16), 'Print or save as PDF'),
        dl('monthly', 'Monthly CSV'), dl('districts', 'Districts CSV'), dl('records', 'Full data CSV'))),
    h('div', { class: 'print-only', style: { marginBottom: '12px' } },
      h('h1', {}, 'Telangana Tourism Data Analysis report'),
      h('p', {}, `${scopeLabel(meta)} · generated ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`)));

  /* summary */
  const row = (k, v) => [h('dt', {}, k), h('dd', {}, v)];
  root.append(h('div', { class: 'grid' },
    simpleCard({
      className: 'span-6', title: 'Summary', subtitle: `${s.scope}, ${s.period}`,
      body: h('dl', { class: 'kv' },
        row('Total visits', fmt.int(s.totals.total)),
        row('Domestic visits', `${fmt.int(s.totals.domestic)} (${fmt.pct(s.shares.domestic, 2)})`),
        row('Foreign visits', `${fmt.int(s.totals.foreign)} (${fmt.pct(s.shares.foreign, 2)})`),
        row('Estimated revenue', `${fmt.crore(s.totals.revenueLakhs, 2)} (${fmt.lakhs(s.totals.revenueLakhs)})`),
        row('Revenue per visit', fmt.inr(s.revenuePerVisit)),
        row('Average hotel occupancy', fmt.pct(s.occupancy, 1)),
        row('Average visits per month', fmt.int(s.avgMonthly)),
        row('Busiest month', `${s.peakMonth.label} (${fmt.int(s.peakMonth.total)})`),
        row('Quietest month', `${s.lowMonth.label} (${fmt.int(s.lowMonth.total)})`),
        row('Top district', `${s.topDistrict.name} (${fmt.pct(s.topDistrict.share, 1)} of visits)`),
        s.growth ? row(`Growth, ${s.growth.label}`, `visits ${fmt.signed(s.growth.total, 2)}, domestic ${fmt.signed(s.growth.domestic, 2)}, foreign ${fmt.signed(s.growth.foreign, 2)}, revenue ${fmt.signed(s.growth.revenue, 2)}`) : null)
    }),
    simpleCard({
      className: 'span-6', title: 'By year', subtitle: 'Totals for each calendar year',
      body: dataTable([
        { label: 'Year', key: 'year' }, { label: 'Visits', key: 'total', format: fmt.int }, { label: 'Domestic', key: 'domestic', format: fmt.int },
        { label: 'Foreign', key: 'foreign', format: fmt.int }, { label: 'Revenue (Cr)', key: 'revenue', format: (v) => (v / 100).toLocaleString('en-US', { maximumFractionDigits: 0 }) },
        { label: 'Growth', key: 'growth', format: (v) => (v === null ? '–' : fmt.signed(v, 2)) }
      ], r.annual)
    })));

  /* districts */
  root.append(h('div', { class: 'grid' }, simpleCard({
    className: 'span-12', title: 'District ranking', subtitle: 'Select a column heading to sort',
    body: sortableTable([
      { key: 'rank', label: '#' },
      { key: 'name', label: 'District', text: true },
      { key: 'region', label: 'Region', text: true },
      { key: 'total', label: 'Visits', format: fmt.int },
      { key: 'domestic', label: 'Domestic', format: fmt.int },
      { key: 'foreign', label: 'Foreign', format: fmt.int },
      { key: 'share', label: 'Share', format: (v) => fmt.pct(v, 1) },
      { key: 'revenue', label: 'Revenue (lakhs)', format: (v) => v.toLocaleString('en-US', { maximumFractionDigits: 2 }) },
      { key: 'revenuePerVisit', label: 'Revenue / visit', format: fmt.inr },
      { key: 'occupancy', label: 'Occupancy', format: (v) => fmt.pct(v, 1) },
      { key: 'growth', label: 'Growth', get: (d) => (d.growth ? d.growth.total : null), format: (v) => fmt.signed(v, 1) }
    ], r.districts, { sortKey: 'rank', dir: 'asc' })
  })));

  /* monthly */
  const sum = (k) => r.monthly.reduce((a, m) => a + m[k], 0);
  root.append(h('div', { class: 'grid' }, simpleCard({
    className: 'span-12', title: 'Monthly figures', subtitle: 'Every month in the selected period',
    body: h('div', { style: { maxHeight: '420px', overflow: 'auto' } }, dataTable([
      { label: 'Month', key: 'label', text: true }, { label: 'Domestic', key: 'domestic', format: fmt.int }, { label: 'Foreign', key: 'foreign', format: fmt.int },
      { label: 'Total', key: 'total', format: fmt.int }, { label: 'Revenue (lakhs)', key: 'revenue', format: (v) => v.toLocaleString('en-US', { maximumFractionDigits: 2 }) },
      { label: 'Occupancy', key: 'occupancy', format: (v) => fmt.pct(v, 1) }
    ], r.monthly, { foot: ['Total', fmt.int(sum('domestic')), fmt.int(sum('foreign')), fmt.int(sum('total')), sum('revenue').toLocaleString('en-US', { maximumFractionDigits: 2 }), ''] }))
  })));

  /* findings */
  root.append(h('div', { class: 'page-head', style: { marginTop: '8px' } }, h('h2', { style: { fontSize: '22px' } }, 'Key findings')),
    h('div', { class: 'insights' }, r.insights.map(insightCard)));

  /* data quality */
  root.append(h('div', { class: 'grid', style: { marginTop: '20px' } }, simpleCard({
    className: 'span-12', title: 'Data quality checks', subtitle: `Source of truth: ${r.quality.sourceOfTruth}`,
    body: h('div', { class: 'checks' }, r.quality.checks.map((c) =>
      h('div', { class: `check ${c.status}` }, h('span', { class: 'dot', 'aria-hidden': 'true' }, c.status === 'pass' ? '✓' : '!'),
        h('div', {}, h('b', {}, c.title), h('span', {}, c.detail)))))
  })));
}
