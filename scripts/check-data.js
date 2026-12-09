#!/usr/bin/env node
'use strict';
/**
 * npm test: checks the data files and runs every analytics function for every filter.
 * Exits with a non-zero code if anything is wrong.
 */
const path = require('path');
const fs = require('fs');
const analytics = require('../backend/analytics');

const DATA = path.join(__dirname, '..', 'backend', 'data');
const read = (n) => JSON.parse(fs.readFileSync(path.join(DATA, n), 'utf8'));
const records = read('records.json');
const districts = read('districts.json');
const places = read('places.json');
const trends = read('trends.json');

let failed = 0, passed = 0;
function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`  ok    ${name}`); } else { failed++; console.error(`  FAIL  ${name} ${detail}`); }
}
const sum = (a, k) => a.reduce((s, r) => s + r[k], 0);

console.log('Data');
check('288 district-month rows', records.length === 288, `(got ${records.length})`);
check('domestic + foreign = total on every row', records.every((r) => r.domestic + r.foreign === r.total));
check('no duplicate district-months', new Set(records.map((r) => `${r.year}-${r.monthNum}-${r.district}`)).size === records.length);
check('trends.json adds up to records.json', sum(trends, 'total') === sum(records, 'total') && sum(trends, 'foreign') === sum(records, 'foreign'));
check('every record district has a profile', records.every((r) => districts.some((d) => d.name === r.district)));

console.log('Places');
const ids = places.places.map((p) => p.id);
check('place ids are unique', new Set(ids).size === ids.length);
check('every place belongs to a known district', places.places.every((p) => districts.some((d) => d.name === p.district)));
check('every place has a valid category', places.places.every((p) => places.categories.some((c) => c.id === p.category)));
check('every place is inside Telangana’s bounding box', places.places.every((p) => p.lat > 15.8 && p.lat < 19.95 && p.lng > 77.2 && p.lng < 81.4));
check('every place has a summary and history', places.places.every((p) => p.summary && p.history));
check('every district has at least one place', districts.every((d) => places.places.some((p) => p.district === d.name)));

console.log('Analytics');
const meta = analytics.meta();
const filters = [{}];
for (const y of ['all', ...meta.years]) for (const r of ['all', ...meta.regions.map((x) => x.key)]) filters.push({ year: y, region: r });
let calls = 0;
for (const q of filters) {
  const f = analytics.normalizeFilter(q);
  for (const fn of ['summary', 'trends', 'districts', 'themes', 'regions', 'categories', 'heatmap', 'occupancyScatter', 'insights', 'report']) {
    try { analytics[fn](f); calls++; } catch (e) { check(`${fn} for ${JSON.stringify(q)}`, false, e.message); }
  }
}
check(`all functions run for ${filters.length} filter combinations (${calls} calls)`, true);

const all = analytics.summary(analytics.normalizeFilter({}));
check('summary total matches the records', all.totals.total === sum(records, 'total'));
check('summary domestic + foreign = total', all.totals.domestic + all.totals.foreign === all.totals.total);
const parts = analytics.districts(analytics.normalizeFilter({})).districts;
check('district totals add up to the state total', sum(parts, 'total') === all.totals.total);
check('district shares add up to 100%', Math.abs(sum(parts, 'share') - 100) < 0.1);
for (const y of meta.years) {
  const s = analytics.summary(analytics.normalizeFilter({ year: y }));
  check(`${y} total matches the records`, s.totals.total === sum(records.filter((r) => r.year === y), 'total'));
}
for (const slug of districts.map((d) => d.slug)) {
  try { analytics.districtDetail(slug, analytics.normalizeFilter({})); } catch (e) { check(`district detail ${slug}`, false, e.message); }
}
check('every district detail loads', true);
let rejected = false;
try { analytics.normalizeFilter({ year: '1999' }); } catch { rejected = true; }
check('an unknown year is rejected', rejected);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
