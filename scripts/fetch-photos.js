#!/usr/bin/env node
'use strict';
/**
 * npm run photos: downloads a lead photo for each place from Wikipedia (images hosted on Wikimedia Commons)
 * into public/images/places/<id>.jpg|png and writes public/images/places/CREDITS.md.
 *
 * Needs internet access and Node 18+. Existing photos are never overwritten.
 * Photos on Wikipedia carry different licences (mostly Creative Commons). The CREDITS.md file links to each
 * source page so you can check the licence and credit the photographer in your report.
 */
const fs = require('fs');
const path = require('path');

const places = require('../backend/data/places.json').places;
const dir = path.join(__dirname, '..', 'public', 'images', 'places');
fs.mkdirSync(dir, { recursive: true });

/* Wikipedia article for each place. If one is missing or has no photo, a search by name is tried. */
const TITLE = {
  'charminar': 'Charminar', 'golconda-fort': 'Golconda', 'qutb-shahi-tombs': 'Qutb Shahi Tombs', 'chowmahalla-palace': 'Chowmahalla Palace',
  'salar-jung-museum': 'Salar Jung Museum', 'hussain-sagar': 'Hussain Sagar', 'yadadri-temple': 'Yadagirigutta Temple', 'bhongir-fort': 'Bhongir Fort',
  'kolanupaka': 'Kolanupaka', 'bhadrachalam-temple': 'Bhadrachalam', 'parnasala': 'Parnasala', 'kinnerasani': 'Kinnerasani Wildlife Sanctuary',
  'ramappa-temple': 'Ramappa Temple', 'medaram': 'Medaram', 'laknavaram': 'Laknavaram Lake', 'bogatha': 'Bogatha Waterfalls',
  'warangal-fort': 'Warangal Fort', 'thousand-pillar-temple': 'Thousand Pillar Temple', 'bhadrakali-temple': 'Bhadrakali Temple, Warangal',
  'alampur': 'Alampur, Telangana', 'gadwal-fort': 'Gadwal Fort', 'beechupally': 'Beechupally', 'elgandal-fort': 'Elgandal Fort', 'kondagattu': 'Kondagattu',
  'lower-manair-dam': 'Lower Manair Dam', 'nagarjuna-sagar': 'Nagarjuna Sagar Dam', 'nagarjunakonda': 'Nagarjunakonda', 'devarakonda-fort': 'Devarakonda Fort',
  'chaya-someswara': 'Chaya Someswara Temple', 'kuntala-falls': 'Kuntala Waterfall', 'pochera-falls': 'Pochera Falls', 'kawal-tiger-reserve': 'Kawal Tiger Reserve',
  'basar-saraswati': 'Basar, Telangana', 'nirmal-fort': 'Nirmal Fort', 'medak-fort': 'Medak Fort', 'medak-cathedral': 'Medak Cathedral',
  'pocharam': 'Pocharam Wildlife Sanctuary', 'nizamabad-fort': 'Nizamabad Fort', 'dichpally': 'Dichpally Ramalayam', 'alisagar': 'Alisagar',
  'amrabad': 'Amrabad Tiger Reserve', 'saleshwaram': 'Saleshwaram', 'mallela-theertham': 'Mallela Theertham'
};

const API = 'https://en.wikipedia.org/w/api.php';
const UA = { 'User-Agent': 'TelanganaTourismStudentProject/1.0 (B.Tech coursework; contact: your-email@example.com)' };

async function json(url) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function lookup(params) {
  const q = new URLSearchParams({ action: 'query', format: 'json', prop: 'pageimages', piprop: 'thumbnail|name', pithumbsize: '1100', redirects: '1', origin: '*', ...params });
  const j = await json(`${API}?${q}`);
  const pages = Object.values(j.query?.pages || {}).filter((p) => p.thumbnail).sort((a, b) => (a.index || 0) - (b.index || 0));
  return pages[0] || null;
}

async function findPhoto(place) {
  const title = TITLE[place.id] || place.name;
  let page = await lookup({ titles: title }).catch(() => null);
  if (!page) page = await lookup({ generator: 'search', gsrsearch: `${place.name} ${place.district} Telangana`, gsrlimit: '3' }).catch(() => null);
  return page;
}

(async () => {
  const credits = [];
  let got = 0, skipped = 0;
  const failed = [];
  for (const p of places) {
    const have = fs.readdirSync(dir).find((f) => f.replace(/\.(jpe?g|png|webp)$/i, '') === p.id);
    if (have) { skipped++; continue; }
    try {
      const page = await findPhoto(p);
      if (!page) { failed.push(p); console.log(`  none  ${p.name}`); continue; }
      const r = await fetch(page.thumbnail.source, { headers: UA });
      if (!r.ok) throw new Error(`image HTTP ${r.status}`);
      const type = r.headers.get('content-type') || '';
      const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg';
      fs.writeFileSync(path.join(dir, `${p.id}.${ext}`), Buffer.from(await r.arrayBuffer()));
      const file = page.pageimage ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(page.pageimage)}` : '';
      credits.push(`- **${p.name}** (${p.id}.${ext}): Wikipedia article "${page.title}" https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}${file ? ` · photo file page (licence and author): ${file}` : ''}`);
      got++;
      console.log(`  ok    ${p.name}`);
    } catch (e) {
      failed.push(p);
      console.log(`  fail  ${p.name}: ${e.message}`);
    }
    await new Promise((res) => setTimeout(res, 250));
  }
  if (credits.length) {
    const f = path.join(dir, 'CREDITS.md');
    const head = fs.existsSync(f) ? '' : '# Photo credits\n\nPhotos come from Wikipedia and Wikimedia Commons. Open each file page to read the licence and the photographer, and credit them as it requires.\n\n';
    fs.appendFileSync(f, head + credits.join('\n') + '\n');
  }
  console.log(`\nDownloaded ${got}, already had ${skipped}, not found ${failed.length}.`);
  if (failed.length) console.log('Add these by hand (npm run images shows the file names):\n  ' + failed.map((p) => p.id).join(', '));
  console.log('Reload the website to see the photos. Keep CREDITS.md and credit the photographers in your report.');
})();
