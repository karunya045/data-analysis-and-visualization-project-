#!/usr/bin/env node
'use strict';
/** npm run images: lists the place photos still missing from public/images/places. */
const fs = require('fs');
const path = require('path');

const places = require('../backend/data/places.json').places;
const dir = path.join(__dirname, '..', 'public', 'images', 'places');
fs.mkdirSync(dir, { recursive: true });
const have = new Set(fs.readdirSync(dir).map((f) => f.replace(/\.(jpe?g|png|webp)$/i, '')));
const missing = places.filter((p) => !have.has(p.id));

console.log(`${places.length - missing.length} of ${places.length} places have a photo in public/images/places\n`);
if (missing.length) {
  console.log('Still needed (save each as <file name>.jpg, .png or .webp):\n');
  for (const p of missing) console.log(`  ${p.id}.jpg`.padEnd(38) + `${p.name}, ${p.district}`);
  console.log('\nUse photos you have the right to use, such as your own or ones with a Creative Commons licence. Credit the source in your report.');
}
