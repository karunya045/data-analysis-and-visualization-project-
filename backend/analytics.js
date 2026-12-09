'use strict';
/**
 * All numbers shown on the site are computed here from backend/data/records.json.
 * Every function takes the same filter: { year: 'all' | 2024 | 2025, region: 'all' | <region name> }.
 */
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, 'data');
const read = (name) => JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8'));

const records = read('records.json');
const districtMeta = read('districts.json');
const placesDoc = read('places.json');
const quality = read('quality.json');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const YEARS = [...new Set(records.map((r) => r.year))].sort();
const REGIONS = [...new Set(records.map((r) => r.region))].sort();
const regionKey = (r) => r.split(' ')[0].toLowerCase();
const metaByName = new Map(districtMeta.map((d) => [d.name, d]));
const metaBySlug = new Map(districtMeta.map((d) => [d.slug, d]));

for (const p of placesDoc.places) {
  if (!metaByName.has(p.district)) console.warn(`[places.json] "${p.id}" uses unknown district "${p.district}"`);
}

/* ---------- helpers ---------- */
const round = (n, d = 2) => (n === null || n === undefined || !Number.isFinite(n) ? null : Math.round(n * 10 ** d) / 10 ** d);
const pctChange = (now, before) => (before ? round(((now - before) / before) * 100, 2) : null);
const fmtInt = (n) => Math.round(n).toLocaleString('en-US');
const fmtCompact = (n) => (n >= 1e6 ? `${round(n / 1e6, 2)}M` : n >= 1e3 ? `${round(n / 1e3, 1)}K` : String(Math.round(n)));
const fmtPct = (n, d = 1) => `${n >= 0 ? '+' : '−'}${Math.abs(round(n, d))}%`;
const inr = (n) => `₹${fmtInt(n)}`;

function badRequest(message) { const e = new Error(message); e.status = 400; return e; }

function normalizeFilter(q = {}) {
  let year = 'all';
  if (q.year && q.year !== 'all') {
    year = Number(q.year);
    if (!YEARS.includes(year)) throw badRequest(`Unknown year "${q.year}". Use ${YEARS.join(', ')} or all.`);
  }
  let region = 'all';
  if (q.region && q.region !== 'all') {
    const hit = REGIONS.find((r) => r === q.region || regionKey(r) === String(q.region).toLowerCase());
    if (!hit) throw badRequest(`Unknown region "${q.region}". Use ${REGIONS.map(regionKey).join(', ')} or all.`);
    region = hit;
  }
  return { year, region };
}

const select = (f, extra = {}) =>
  records.filter((r) =>
    (f.year === 'all' || r.year === f.year) &&
    (f.region === 'all' || r.region === f.region) &&
    (!extra.district || r.district === extra.district));

const selectYear = (f, year, extra = {}) => select({ ...f, year }, extra);

function agg(rows) {
  let domestic = 0, foreign = 0, total = 0, revenue = 0, occ = 0;
  for (const r of rows) { domestic += r.domestic; foreign += r.foreign; total += r.total; revenue += r.revenue; occ += r.occupancy; }
  return {
    domestic, foreign, total,
    revenue: round(revenue, 2),
    occupancy: rows.length ? round(occ / rows.length, 1) : null,
    foreignShare: total ? round((foreign / total) * 100, 3) : null,
    revenuePerVisit: total ? round((revenue * 1e5) / total, 0) : null
  };
}

/** The two years a growth figure compares: latest vs the one before it. */
function growthPair(f) {
  if (f.year === 'all') return YEARS.length > 1 ? { cur: YEARS[YEARS.length - 1], prev: YEARS[YEARS.length - 2] } : null;
  const prev = f.year - 1;
  return YEARS.includes(prev) ? { cur: f.year, prev } : null;
}

function growthOf(f, extra = {}) {
  const pair = growthPair(f);
  if (!pair) return null;
  const a = agg(selectYear(f, pair.cur, extra));
  const b = agg(selectYear(f, pair.prev, extra));
  return {
    label: `${pair.cur} vs ${pair.prev}`,
    total: pctChange(a.total, b.total),
    domestic: pctChange(a.domestic, b.domestic),
    foreign: pctChange(a.foreign, b.foreign),
    revenue: pctChange(a.revenue, b.revenue)
  };
}

function groupRows(rows, keyFn) {
  const m = new Map();
  for (const r of rows) { const k = keyFn(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return m;
}

const timelineOf = (rows) =>
  [...groupRows(rows, (r) => `${r.year}-${String(r.monthNum).padStart(2, '0')}`)]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, rs]) => ({ key, year: rs[0].year, monthNum: rs[0].monthNum, month: rs[0].month, label: `${rs[0].month} ${rs[0].year}`, ...agg(rs) }));

/* ---------- API functions ---------- */
function meta() {
  return {
    years: YEARS,
    months: MONTHS,
    regions: REGIONS.map((name) => ({ key: regionKey(name), name })),
    districts: districtMeta.map(({ name, slug, region, theme, category }) => ({ name, slug, region, theme, category })),
    placeCategories: placesDoc.categories
  };
}

function summary(f) {
  const rows = select(f);
  const a = agg(rows);
  const tl = timelineOf(rows);
  const byDistrict = [...groupRows(rows, (r) => r.district)]
    .map(([name, rs]) => ({ name, ...agg(rs) }))
    .sort((x, y) => y.total - x.total);
  const top = byDistrict[0];
  const peak = tl.reduce((m, x) => (x.total > m.total ? x : m), tl[0]);
  const low = tl.reduce((m, x) => (x.total < m.total ? x : m), tl[0]);
  const m = metaByName.get(top.name);
  return {
    filter: f,
    period: f.year === 'all' ? `${YEARS[0]}–${YEARS[YEARS.length - 1]}` : String(f.year),
    scope: f.region === 'all' ? 'Telangana' : f.region,
    totals: { total: a.total, domestic: a.domestic, foreign: a.foreign, revenueLakhs: a.revenue, revenueCrore: round(a.revenue / 100, 2) },
    shares: { domestic: round(100 - a.foreignShare, 3), foreign: a.foreignShare },
    months: tl.length,
    avgMonthly: tl.length ? Math.round(a.total / tl.length) : 0,
    revenuePerVisit: a.revenuePerVisit,
    occupancy: a.occupancy,
    growth: growthOf(f),
    topDistrict: { name: top.name, slug: m.slug, total: top.total, share: round((top.total / a.total) * 100, 1), attractions: m.attractions, theme: m.theme },
    peakMonth: { label: peak.label, total: peak.total },
    lowMonth: { label: low.label, total: low.total },
    districtCount: byDistrict.length
  };
}

function trends(f) {
  const rows = select(f);
  const years = f.year === 'all' ? YEARS : [f.year];
  const series = years.map((year) => ({
    year,
    months: MONTHS.map((month, i) => ({ month, monthNum: i + 1, ...agg(rows.filter((r) => r.year === year && r.monthNum === i + 1)) }))
  }));
  const timeline = timelineOf(rows);
  let yoy = null;
  if (years.length === 2) {
    const [a, b] = series;
    yoy = MONTHS.map((month, i) => ({
      month,
      total: pctChange(b.months[i].total, a.months[i].total),
      domestic: pctChange(b.months[i].domestic, a.months[i].domestic),
      foreign: pctChange(b.months[i].foreign, a.months[i].foreign),
      label: `${b.year} vs ${a.year}`
    }));
  }
  const monthMean = (i) => { const v = series.map((s) => s.months[i].total); return v.reduce((x, y) => x + y, 0) / v.length; };
  const overall = MONTHS.reduce((s, _, i) => s + monthMean(i), 0) / 12;
  const seasonality = MONTHS.map((month, i) => ({ month, average: Math.round(monthMean(i)), index: round((monthMean(i) / overall) * 100, 1) }));
  return { filter: f, months: MONTHS, series, timeline, yoy, seasonality };
}

function districtRows(f) {
  const rows = select(f);
  const state = agg(rows);
  const list = [...groupRows(rows, (r) => r.district)].map(([name, rs]) => {
    const m = metaByName.get(name);
    const a = agg(rs);
    return {
      slug: m.slug, name, region: m.region, theme: m.theme, category: m.category,
      lat: m.lat, lng: m.lng, attractions: m.attractions, significance: m.significance,
      ...a,
      share: round((a.total / state.total) * 100, 2),
      avgMonthly: Math.round(a.total / (rs.length / (f.year === 'all' ? YEARS.length : 1) / 1)) && Math.round(a.total / new Set(rs.map((r) => `${r.year}-${r.monthNum}`)).size),
      growth: growthOf(f, { district: name })
    };
  });
  list.sort((x, y) => y.total - x.total);
  list.forEach((d, i) => { d.rank = i + 1; });
  return { list, state };
}

function districts(f) {
  const { list, state } = districtRows(f);
  return { filter: f, state: { ...state, share: 100 }, districts: list };
}

function districtDetail(slug, f) {
  const m = metaBySlug.get(slug);
  if (!m) { const e = new Error(`Unknown district "${slug}"`); e.status = 404; throw e; }
  const { list, state } = districtRows({ year: f.year, region: 'all' });
  const row = list.find((d) => d.name === m.name);
  const years = f.year === 'all' ? YEARS : [f.year];
  const rows = records.filter((r) => r.district === m.name && (f.year === 'all' || r.year === f.year));
  const series = years.map((year) => ({
    year,
    months: MONTHS.map((month, i) => ({ month, monthNum: i + 1, ...agg(rows.filter((r) => r.year === year && r.monthNum === i + 1)) }))
  }));
  return {
    filter: f, district: row, state: { ...state }, ofDistricts: list.length, series,
    places: placesList({ district: m.name })
  };
}

function groupSummary(f, keyFn, labelFn = (k) => k) {
  const rows = select(f);
  const total = agg(rows).total;
  return [...groupRows(rows, keyFn)]
    .map(([k, rs]) => ({ key: k, label: labelFn(k), ...agg(rs), share: round((agg(rs).total / total) * 100, 2), districts: new Set(rs.map((r) => r.district)).size }))
    .sort((a, b) => b.total - a.total);
}

const themes = (f) => ({ filter: f, themes: groupSummary(f, (r) => metaByName.get(r.district).theme) });
const regions = (f) => ({ filter: f, regions: groupSummary(f, (r) => r.region) });
const categories = (f) => ({ filter: f, categories: groupSummary(f, (r) => r.category) });

function heatmap(f) {
  const rows = select(f);
  const tl = timelineOf(rows);
  const names = [...groupRows(rows, (r) => r.district)].map(([n, rs]) => [n, agg(rs).total]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  const matrix = names.map((n) => tl.map((t) => agg(rows.filter((r) => r.district === n && r.year === t.year && r.monthNum === t.monthNum)).total));
  return { filter: f, columns: tl.map((t) => ({ key: t.key, label: t.label, short: t.month, year: t.year })), rows: names, matrix };
}

function occupancyScatter(f) {
  const rows = select(f);
  const points = rows.map((r) => ({ district: r.district, label: `${r.month} ${r.year}`, visits: r.total, occupancy: r.occupancy }));
  return { filter: f, points, correlation: pearson(points.map((p) => p.visits), points.map((p) => p.occupancy)) };
}

function pearson(xs, ys) {
  const n = xs.length;
  if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxx && syy ? round(sxy / Math.sqrt(sxx * syy), 3) : null;
}

function insights(f) {
  const out = [];
  const s = summary(f);
  const { list } = districtRows(f);
  const t = trends(f);
  const scope = s.scope;

  if (s.growth && s.growth.total !== null) {
    const up = s.growth.total >= 0;
    out.push({
      id: 'growth', tone: up ? 'positive' : 'negative',
      title: `Visits ${up ? 'grew' : 'fell'} ${fmtPct(s.growth.total, 1)} (${s.growth.label})`,
      text: `${scope} recorded ${fmtCompact(s.totals.total)} visits across ${s.period}. Domestic visits changed by ${fmtPct(s.growth.domestic, 1)}, foreign visits by ${fmtPct(s.growth.foreign, 1)} and estimated revenue by ${fmtPct(s.growth.revenue, 1)}.`
    });
    if (s.growth.foreign !== null && s.growth.domestic !== null && Math.abs(s.growth.foreign - s.growth.domestic) > 1) {
      const faster = s.growth.foreign > s.growth.domestic;
      out.push({
        id: 'foreign-growth', tone: faster ? 'positive' : 'neutral',
        title: `Foreign visits grew ${faster ? 'faster' : 'slower'} than domestic visits`,
        text: `${fmtPct(s.growth.foreign, 1)} for foreign tourists against ${fmtPct(s.growth.domestic, 1)} for domestic tourists (${s.growth.label}). Foreign visitors are still a small base, so a few thousand extra arrivals moves the percentage a lot.`
      });
    }
  }

  out.push({
    id: 'mix', tone: 'neutral',
    title: `Foreign tourists make up ${round(s.shares.foreign, 2)}% of visits`,
    text: `About 1 in ${fmtInt(100 / s.shares.foreign)} visits comes from abroad (${fmtInt(s.totals.foreign)} of ${fmtInt(s.totals.total)}). Domestic demand sets the shape of the whole tourism year.`
  });

  const ranked = [...t.seasonality].sort((a, b) => b.index - a.index);
  const [p1, p2, p3] = ranked, trough = ranked[ranked.length - 1];
  out.push({
    id: 'seasonality', tone: 'neutral',
    title: `${p1.month}, ${p2.month} and ${p3.month} are the busiest months`,
    text: `They run at ${p1.index}, ${p2.index} and ${p3.index} on an index where an average month is 100. ${trough.month} is the quietest at ${trough.index}. Plan capacity and promotions around this ${round(p1.index - trough.index, 0)}-point swing.`
  });

  if (list.length >= 3) {
    const top3 = list.slice(0, 3);
    const share = top3.reduce((x, d) => x + d.share, 0);
    out.push({
      id: 'concentration', tone: 'neutral',
      title: `${top3[0].name} leads with ${round(top3[0].share, 1)}% of visits`,
      text: `${top3.map((d) => d.name).join(', ')} together account for ${round(share, 1)}% of ${scope} visits. The ${list.length > 3 ? `other ${list.length - 3} districts share the remaining ${round(100 - share, 1)}%` : 'rest is spread thinly'}.`
    });
    const byRpv = [...list].sort((a, b) => b.revenuePerVisit - a.revenuePerVisit);
    const hi = byRpv[0], lo = byRpv[byRpv.length - 1];
    out.push({
      id: 'revenue', tone: 'neutral',
      title: `${hi.name} earns ${inr(hi.revenuePerVisit)} per visit`,
      text: `That is ${round(hi.revenuePerVisit / lo.revenuePerVisit, 1)} times ${lo.name}, the lowest at ${inr(lo.revenuePerVisit)}. The state average is ${inr(s.revenuePerVisit)}. Revenue per visit is estimated revenue divided by total visits.`
    });
    const byForeign = [...list].sort((a, b) => b.foreignShare - a.foreignShare);
    out.push({
      id: 'foreign-districts', tone: 'neutral',
      title: `${byForeign[0].name} attracts the highest share of foreign tourists`,
      text: `${round(byForeign[0].foreignShare, 2)}% of its visits are foreign, against ${round(byForeign[byForeign.length - 1].foreignShare, 2)}% in ${byForeign[byForeign.length - 1].name}.`
    });
    const withGrowth = list.filter((d) => d.growth && d.growth.total !== null);
    if (withGrowth.length >= 2) {
      const g = [...withGrowth].sort((a, b) => b.growth.total - a.growth.total);
      out.push({
        id: 'growth-districts', tone: 'positive',
        title: `${g[0].name} grew fastest at ${fmtPct(g[0].growth.total, 1)}`,
        text: `Slowest was ${g[g.length - 1].name} at ${fmtPct(g[g.length - 1].growth.total, 1)} (${g[0].growth.label}).`
      });
    }
  }

  const sc = occupancyScatter(f);
  if (sc.correlation !== null) {
    out.push({
      id: 'occupancy', tone: 'neutral',
      title: `Hotel occupancy tracks visitor numbers (r = ${sc.correlation})`,
      text: `Across ${fmtInt(sc.points.length)} district-months, busier months come with fuller hotels. Average occupancy is ${s.occupancy}%. A high correlation does not show cause, since both rise in the same seasons.`
    });
  }
  return { filter: f, insights: out };
}

/** Photo for a place, if one has been added as public/images/places/<id>.(jpg|jpeg|png|webp). */
const IMG_DIR = path.join(__dirname, '..', 'public', 'images', 'places');
function imageFor(id) {
  for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
    if (fs.existsSync(path.join(IMG_DIR, `${id}.${ext}`))) return `/images/places/${id}.${ext}`;
  }
  return null;
}

function placesList(q = {}) {
  const { list } = districtRows({ year: 'all', region: 'all' });
  const byName = new Map(list.map((d) => [d.name, d]));
  const needle = (q.q || '').trim().toLowerCase();
  return placesDoc.places
    .filter((p) => !q.category || q.category === 'all' || p.category === q.category)
    .filter((p) => !q.district || p.district === q.district || metaByName.get(p.district)?.slug === q.district)
    .filter((p) => !q.region || q.region === 'all' || metaByName.get(p.district)?.region === q.region || regionKey(metaByName.get(p.district)?.region || '') === q.region)
    .filter((p) => !needle || [p.name, p.district, p.summary, p.tags.join(' ')].join(' ').toLowerCase().includes(needle))
    .map((p) => {
      const d = byName.get(p.district);
      const m = metaByName.get(p.district);
      return { ...p, image: imageFor(p.id), districtSlug: m.slug, region: m.region, theme: m.theme, districtVisits: d.total, districtRank: d.rank, districtShare: d.share };
    });
}

function placesPayload(q) {
  return { categories: placesDoc.categories, places: placesList(q) };
}

function report(f) {
  const s = summary(f);
  const annual = YEARS.filter((y) => f.year === 'all' || y === f.year).map((year) => {
    const a = agg(select({ ...f, year }));
    const prev = YEARS.includes(year - 1) ? agg(select({ ...f, year: year - 1 })) : null;
    return { year, ...a, growth: prev ? pctChange(a.total, prev.total) : null };
  });
  return { filter: f, summary: s, annual, districts: districts(f).districts, monthly: timelineOf(select(f)), insights: insights(f).insights, quality };
}

/* ---------- CSV export ---------- */
function toCSV(rows, columns) {
  const esc = (v) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [columns.map((c) => esc(c.title)).join(','), ...rows.map((r) => columns.map((c) => esc(c.get(r))).join(','))].join('\n') + '\n';
}

const csv = {
  monthly: (f) => toCSV(timelineOf(select(f)), [
    { title: 'Year', get: (r) => r.year }, { title: 'Month', get: (r) => r.month },
    { title: 'Domestic visitors', get: (r) => r.domestic }, { title: 'Foreign visitors', get: (r) => r.foreign },
    { title: 'Total visitors', get: (r) => r.total }, { title: 'Estimated revenue (lakhs INR)', get: (r) => r.revenue },
    { title: 'Average hotel occupancy (%)', get: (r) => r.occupancy }
  ]),
  districts: (f) => toCSV(districtRows(f).list, [
    { title: 'Rank', get: (r) => r.rank }, { title: 'District', get: (r) => r.name }, { title: 'Region', get: (r) => r.region },
    { title: 'Theme', get: (r) => r.theme }, { title: 'Total visitors', get: (r) => r.total },
    { title: 'Domestic visitors', get: (r) => r.domestic }, { title: 'Foreign visitors', get: (r) => r.foreign },
    { title: 'Share of visits (%)', get: (r) => r.share }, { title: 'Foreign share (%)', get: (r) => r.foreignShare },
    { title: 'Estimated revenue (lakhs INR)', get: (r) => r.revenue }, { title: 'Revenue per visit (INR)', get: (r) => r.revenuePerVisit },
    { title: 'Average hotel occupancy (%)', get: (r) => r.occupancy }, { title: 'Growth (%)', get: (r) => (r.growth ? r.growth.total : '') }
  ]),
  records: (f) => toCSV(select(f), [
    { title: 'Year', get: (r) => r.year }, { title: 'Month', get: (r) => r.month }, { title: 'District', get: (r) => r.district },
    { title: 'Region', get: (r) => r.region }, { title: 'Category', get: (r) => r.category },
    { title: 'Domestic visitors', get: (r) => r.domestic }, { title: 'Foreign visitors', get: (r) => r.foreign },
    { title: 'Total visitors', get: (r) => r.total }, { title: 'Hotel occupancy (%)', get: (r) => r.occupancy },
    { title: 'Estimated revenue (lakhs INR)', get: (r) => r.revenue }
  ])
};

module.exports = {
  normalizeFilter, meta, summary, trends, districts, districtDetail, themes, regions, categories,
  heatmap, occupancyScatter, insights, placesPayload, placesList, report, csv, quality: () => quality,
  badRequest
};
