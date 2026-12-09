#!/usr/bin/env node
'use strict';
/**
 * Build the cleaned JSON files the backend serves.
 *
 *   node scripts/build-data.js
 *
 * Input  : backend/data/raw/*.csv   (your cleaned tourism files)
 * Output : backend/data/records.json   one row per district per month
 *          backend/data/trends.json    state-wide monthly series (sum of districts)
 *          backend/data/districts.json district profile + map position + theme
 *          backend/data/quality.json   reconciliation checks between the raw files
 *
 * The district-by-month file is the source of truth. The other two raw files
 * are only used to cross-check it.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const RAW = path.join(ROOT, 'backend', 'data', 'raw');
const OUT = path.join(ROOT, 'backend', 'data');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Approximate district-town positions, used for the district explorer and map fallback. */
const DISTRICT_META = {
  'Hyderabad': { slug: 'hyderabad', lat: 17.3850, lng: 78.4867 },
  'Yadadri Bhuvanagiri': { slug: 'yadadri-bhuvanagiri', lat: 17.5147, lng: 78.8886 },
  'Bhadradri Kothagudem': { slug: 'bhadradri-kothagudem', lat: 17.5500, lng: 80.6167 },
  'Mulugu': { slug: 'mulugu', lat: 18.1923, lng: 79.9421 },
  'Hanamkonda & Warangal': { slug: 'hanamkonda-warangal', lat: 17.9689, lng: 79.5941 },
  'Jogulamba Gadwal': { slug: 'jogulamba-gadwal', lat: 16.2350, lng: 77.8000 },
  'Karimnagar': { slug: 'karimnagar', lat: 18.4386, lng: 79.1288 },
  'Nalgonda': { slug: 'nalgonda', lat: 17.0575, lng: 79.2690 },
  'Adilabad & Nirmal': { slug: 'adilabad-nirmal', lat: 19.3800, lng: 78.4500 },
  'Medak': { slug: 'medak', lat: 18.0453, lng: 78.2639 },
  'Nizamabad': { slug: 'nizamabad', lat: 18.6725, lng: 78.0941 },
  'Nagarkurnool': { slug: 'nagarkurnool', lat: 16.4833, lng: 78.3167 }
};

/** Primary theme = the first label in the category string. */
function themeOf(category) {
  const first = category.split('&')[0].split(',')[0].trim().toLowerCase();
  if (first.includes('heritage') || first.includes('unesco')) return 'Heritage';
  if (first.includes('spiritual') || first.includes('pilgrimage')) return 'Pilgrimage & Spiritual';
  if (first.includes('nature') || first.includes('wildlife')) return 'Nature & Wildlife';
  throw new Error(`No theme rule for category "${category}"`);
}

function parseCSV(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const readCSV = (name) => parseCSV(fs.readFileSync(path.join(RAW, name), 'utf8').replace(/^﻿/, ''));
const round2 = (n) => Math.round(n * 100) / 100;
const writeJSON = (name, data, indent = 2) =>
  fs.writeFileSync(path.join(OUT, name), JSON.stringify(data, null, indent) + '\n');

/* ---------- 1. district x month records ---------- */
const rows = readCSV('telangana_tourism_2024_2025.csv');
const head = rows[0];
const col = (n) => { const i = head.indexOf(n); if (i < 0) throw new Error(`Missing column ${n}`); return i; };
const C = Object.fromEntries(head.map((h) => [h, col(h)]));

const records = rows.slice(1).map((r) => ({
  year: Number(r[C.Year]),
  month: r[C.Month],
  monthNum: Number(r[C.Month_Number]),
  district: r[C.District],
  region: r[C.Region],
  category: r[C.Tourism_Category],
  domestic: Number(r[C.Domestic_Visitors]),
  foreign: Number(r[C.Foreign_Visitors]),
  total: Number(r[C.Total_Visitors]),
  occupancy: Number(r[C['Avg_Hotel_Occupancy_%']]),
  revenue: Number(r[C.Est_Revenue_Lakhs_INR])
}));

const problems = [];
const seen = new Set();
for (const r of records) {
  for (const k of ['year', 'monthNum', 'domestic', 'foreign', 'total', 'occupancy', 'revenue']) {
    if (!Number.isFinite(r[k])) problems.push(`Non-numeric ${k} in ${r.district} ${r.month} ${r.year}`);
  }
  if (r.domestic + r.foreign !== r.total) problems.push(`Total mismatch in ${r.district} ${r.month} ${r.year}`);
  if (MONTHS[r.monthNum - 1] !== r.month) problems.push(`Month name/number mismatch in ${r.district} ${r.month} ${r.year}`);
  if (!DISTRICT_META[r.district]) problems.push(`No map position for district "${r.district}"`);
  const key = `${r.year}-${r.monthNum}-${r.district}`;
  if (seen.has(key)) problems.push(`Duplicate row ${key}`);
  seen.add(key);
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

/* ---------- 2. district profiles ---------- */
const districts = [];
for (const name of [...new Set(records.map((r) => r.district))]) {
  const first = rows.slice(1).find((r) => r[C.District] === name);
  const attractions = first[C.Key_Tourist_Attractions].split(/,\s*(?![^()]*\))/).map((s) => s.trim()).filter(Boolean);
  districts.push({
    name,
    ...DISTRICT_META[name],
    region: first[C.Region],
    category: first[C.Tourism_Category],
    theme: themeOf(first[C.Tourism_Category]),
    attractions,
    significance: first[C.Historical_Significance]
  });
}

/* ---------- 3. state-wide monthly trends ---------- */
const byKey = new Map();
for (const r of records) {
  const k = `${r.year}-${r.monthNum}`;
  const t = byKey.get(k) || { year: r.year, monthNum: r.monthNum, month: r.month, domestic: 0, foreign: 0, total: 0, revenue: 0, occ: 0, n: 0 };
  t.domestic += r.domestic; t.foreign += r.foreign; t.total += r.total; t.revenue += r.revenue; t.occ += r.occupancy; t.n++;
  byKey.set(k, t);
}
const trends = [...byKey.values()]
  .sort((a, b) => a.year - b.year || a.monthNum - b.monthNum)
  .map((t) => ({
    year: t.year, monthNum: t.monthNum, month: t.month,
    domestic: t.domestic, foreign: t.foreign, total: t.total,
    revenue: round2(t.revenue), occupancy: round2(t.occ / t.n)
  }));

/* ---------- 4. cross-checks against the other raw files ---------- */
const checks = [];
const add = (id, title, status, detail) => checks.push({ id, title, status, detail });

add('rows', 'District file is complete', 'pass',
  `${records.length} rows = ${districts.length} districts x ${trends.length} months. No missing values, no duplicate district-months, and domestic + foreign equals total on every row.`);

// monthly file (two stacked year blocks with TOTAL rows in between)
const mrows = readCSV('monthly_visitor_trends.csv');
const monthly = [];
const yearTotals = {};
let y = 2024;
for (const r of mrows.slice(1)) {
  const label = r[0] || '';
  if (/^TOTAL \((\d{4})\)/.test(label)) {
    const yr = Number(label.match(/\((\d{4})\)/)[1]);
    yearTotals[yr] = { domestic: Number(r[2]), foreign: Number(r[3]), total: Number(r[4]), revenue: Number(r[5]) };
    y = yr + 1;
    continue;
  }
  if (r[1] && Number.isFinite(Number(r[1])) && r[2] !== '') {
    monthly.push({ year: y, monthNum: Number(r[1]), domestic: Number(r[2]), foreign: Number(r[3]), total: Number(r[4]), revenue: Number(r[5]) });
  }
}
let maxVisitDiff = 0, maxRevDiff = 0, matched = 0;
for (const m of monthly) {
  const t = trends.find((x) => x.year === m.year && x.monthNum === m.monthNum);
  if (!t) continue;
  matched++;
  maxVisitDiff = Math.max(maxVisitDiff, Math.abs(t.total - m.total), Math.abs(t.domestic - m.domestic), Math.abs(t.foreign - m.foreign));
  maxRevDiff = Math.max(maxRevDiff, Math.abs(t.revenue - m.revenue));
}
add('monthly', 'District rows add up to the monthly file',
  matched === 24 && maxVisitDiff === 0 && maxRevDiff < 0.02 ? 'pass' : 'warn',
  `Compared ${matched} months. Largest difference: ${maxVisitDiff} visits, ${round2(maxRevDiff)} lakhs.`);

let totalsOk = true;
for (const yr of Object.keys(yearTotals)) {
  const sum = monthly.filter((m) => m.year === Number(yr)).reduce((s, m) => s + m.total, 0);
  if (sum !== yearTotals[yr].total) totalsOk = false;
}
add('totals', 'Yearly TOTAL rows match their months', totalsOk ? 'pass' : 'warn',
  `The monthly file stores a TOTAL row under each year. Those rows are excluded from every calculation here so nothing is counted twice.`);

// place comparison file
const prows = readCSV('web_app_place_comparisons.csv');
const placeFile = [];
for (const r of prows.slice(1)) {
  if (!/^\d+$/.test(r[0])) break;
  placeFile.push({ district: r[1], footfall: Number(r[5]), revenue: Number(r[6]) });
}
const dTotals = new Map();
for (const r of records) dTotals.set(r.district, (dTotals.get(r.district) || 0) + r.total);
const ratios = placeFile.map((p) => p.footfall / dTotals.get(p.district));
const rankOf = (obj) => [...obj].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
const sameRank = JSON.stringify(rankOf(placeFile.map((p) => [p.district, p.footfall]))) === JSON.stringify(rankOf([...dTotals]));
const ratioMin = Math.min(...ratios), ratioMax = Math.max(...ratios);
const placeSum = placeFile.reduce((s, p) => s + p.footfall, 0);
const distSum = [...dTotals.values()].reduce((s, v) => s + v, 0);
add('places', 'Place comparison file uses a different scale',
  Math.abs(ratioMax - 1) < 0.01 ? 'pass' : 'warn',
  `Its district footfall is ${ratioMin.toFixed(2)}x to ${ratioMax.toFixed(2)}x the district file (${placeSum.toLocaleString('en-US')} vs ${distSum.toLocaleString('en-US')} in total). ` +
  `The district ranking is ${sameRank ? 'identical' : 'different'}. This site uses the district file because it reconciles exactly with the monthly file, and uses the place file only for category wording.`);

const quality = {
  generatedAt: new Date().toISOString(),
  sourceOfTruth: 'telangana_tourism_2024_2025.csv',
  checks,
  placeFileScale: { min: round2(ratioMin), max: round2(ratioMax) }
};

writeJSON('records.json', records, 0);
fs.writeFileSync(path.join(OUT, 'records.json'), '[\n' + records.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
writeJSON('districts.json', districts);
writeJSON('trends.json', trends);
writeJSON('quality.json', quality);

const sum = (k) => records.reduce((s, r) => s + r[k], 0);
console.log(`records.json   ${records.length} rows`);
console.log(`districts.json ${districts.length} districts`);
console.log(`trends.json    ${trends.length} months`);
console.log(`Totals: ${sum('total').toLocaleString('en-US')} visits | ${sum('domestic').toLocaleString('en-US')} domestic | ${sum('foreign').toLocaleString('en-US')} foreign | ${round2(sum('revenue')).toLocaleString('en-US')} lakhs`);
for (const c of checks) console.log(`[${c.status}] ${c.title}: ${c.detail}`);
