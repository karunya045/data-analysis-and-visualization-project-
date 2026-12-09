/* Place imagery. If a photo exists (public/images/places/<id>.jpg|jpeg|png|webp) the API returns its path
   and it is shown; otherwise a drawn scene for the place type is used, so no card is ever empty. */
import { h } from './util.js';

const hash = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0); };
const rnd = (seed, n) => { const v = Math.sin(seed * 9301 + n * 49297) * 233280; return v - Math.floor(v); };

function fortScene(seed, gid) {
  const sunX = 80 + rnd(seed, 1) * 240, sunR = 22 + rnd(seed, 2) * 10;
  const towerH = 100 + rnd(seed, 3) * 30;
  let merl = '';
  for (let x = 20; x < 380; x += 18) merl += `<rect x="${x}" y="150" width="10" height="9"/>`;
  const tower = (x, w) => {
    let m = '';
    for (let i = 0; i < w; i += 14) m += `<rect x="${x + i}" y="${240 - towerH - 10}" width="8" height="10"/>`;
    return `<rect x="${x}" y="${240 - towerH}" width="${w}" height="${towerH}"/>${m}`;
  };
  return `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c3a6e"/><stop offset=".6" stop-color="#c9784a"/><stop offset="1" stop-color="#f4c070"/></linearGradient></defs>
  <rect width="400" height="240" fill="url(#${gid})"/>
  <circle cx="${sunX}" cy="150" r="${sunR}" fill="#fde7b0" opacity=".9"/>
  <path d="M0 200 Q100 170 200 195 T400 185 V240 H0Z" fill="#8c4a3a" opacity=".55"/>
  <g fill="#10284a">${tower(34, 56)}${tower(310, 56)}<rect x="20" y="159" width="360" height="81"/>${merl}
  <rect x="170" y="120" width="60" height="120"/><rect x="176" y="112" width="8" height="10"/><rect x="196" y="112" width="8" height="10"/><rect x="216" y="112" width="8" height="10"/></g>
  <path d="M182 240v-34a18 18 0 0 1 36 0v34z" fill="#f4c070" opacity=".85"/>`;
}
function templeScene(seed, gid) {
  const tiers = 6 + Math.floor(rnd(seed, 4) * 2);
  let t = '';
  for (let i = 0; i < tiers; i++) {
    const w = 150 - i * (110 / tiers), y = 190 - i * 20;
    t += `<rect x="${200 - w / 2}" y="${y}" width="${w}" height="18" rx="2"/>`;
    t += `<rect x="${200 - w / 2 + 6}" y="${y + 4}" width="${w - 12}" height="3" fill="#f2b45a" opacity=".55"/>`;
  }
  const top = 190 - tiers * 20;
  return `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d2a4f"/><stop offset=".55" stop-color="#d9733a"/><stop offset="1" stop-color="#f8cf7a"/></linearGradient></defs>
  <rect width="400" height="240" fill="url(#${gid})"/>
  <circle cx="${70 + rnd(seed, 5) * 260}" cy="${70 + rnd(seed, 6) * 30}" r="26" fill="#fff1c9" opacity=".85"/>
  <g fill="#3a1425">${t}<rect x="140" y="208" width="120" height="32"/><rect x="40" y="214" width="80" height="26"/><rect x="280" y="214" width="80" height="26"/>
  <ellipse cx="200" cy="${top - 4}" rx="9" ry="7"/><rect x="199" y="${top - 22}" width="2" height="14"/></g>
  <path d="M182 240v-18a18 18 0 0 1 36 0v18z" fill="#f2b45a" opacity=".9"/>`;
}
function natureScene(seed, gid) {
  const ph = (n, amp, base) => { let d = `M0 ${base}`; for (let x = 0; x <= 400; x += 20) d += ` L${x} ${base - Math.sin(x / 70 + n + seed % 7) * amp - rnd(seed, n + x) * 8}`; return `${d} V240 H0Z`; };
  return `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9ed8d0"/><stop offset="1" stop-color="#f3efc9"/></linearGradient></defs>
  <rect width="400" height="240" fill="url(#${gid})"/>
  <circle cx="${300 + rnd(seed, 7) * 60}" cy="52" r="22" fill="#fff8d6"/>
  <path d="${ph(1, 22, 150)}" fill="#6fae9c"/><path d="${ph(2.5, 18, 175)}" fill="#3f8f78"/><path d="${ph(4, 12, 195)}" fill="#1f6e5a"/>
  <rect y="205" width="400" height="35" fill="#0a8f86" opacity=".85"/>
  <g stroke="#bfeee8" stroke-width="2" stroke-linecap="round" opacity=".8"><path d="M40 218h60M150 224h80M270 216h70M90 230h50"/></g>`;
}

const SCENES = { historic: fortScene, religious: templeScene, nature: natureScene };

export function sceneSVG(category, id) {
  const seed = hash(id || category);
  const gid = `g${seed}`;
  const fn = SCENES[category] || natureScene;
  return `<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${fn(seed, gid)}</svg>`;
}

/** Element showing a place photo if it exists, else the drawn scene. */
export function placeArt(place, { eager = false } = {}) {
  const wrap = h('div', { class: 'art', html: sceneSVG(place.category, place.id) });
  if (place.image) {
    const img = new Image();
    img.alt = `${place.name}, ${place.district}`;
    img.decoding = 'async';
    if (!eager) img.loading = 'lazy';
    img.onerror = () => img.remove();
    img.src = place.image;
    wrap.append(img);
  }
  return wrap;
}

/** Scene for a district card thumbnail based on its theme. */
export function themeArt(theme, id) {
  const cat = theme === 'Pilgrimage & Spiritual' ? 'religious' : theme === 'Nature & Wildlife' ? 'nature' : 'historic';
  return h('div', { class: 'art', html: sceneSVG(cat, id) });
}

/** Hero skyline: fort ramparts, a four-minaret gateway, a temple gopuram and a lake. Original drawing. */
export function heroSVG() {
  const merlons = (x0, x1, y) => { let s = ''; for (let x = x0; x < x1; x += 16) s += `<rect x="${x}" y="${y}" width="9" height="9"/>`; return s; };
  let tiers = '';
  for (let i = 0; i < 7; i++) { const w = 120 - i * 14; tiers += `<rect x="${760 - w / 2}" y="${250 - i * 20}" width="${w}" height="17" rx="2"/>`; }
  return `<svg viewBox="0 0 900 360" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="hs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b4f43" stop-opacity="0"/><stop offset=".75" stop-color="#f2b45a" stop-opacity=".35"/><stop offset="1" stop-color="#f2b45a" stop-opacity=".7"/></linearGradient>
  </defs>
  <rect width="900" height="360" fill="url(#hs)"/>
  <circle cx="600" cy="200" r="64" fill="#fde7b0" opacity=".5"/>
  <g fill="#052a23" opacity=".92">
    <path d="M0 300 Q120 255 260 285 T520 270 T900 290 V360 H0Z" opacity=".5"/>
    <rect x="30" y="250" width="330" height="110"/>${merlons(30, 360, 241)}
    <rect x="30" y="200" width="50" height="60"/>${merlons(30, 80, 191)}
    <rect x="310" y="196" width="50" height="64"/>${merlons(310, 360, 187)}
    <path d="M120 360v-70a40 40 0 0 1 80 0v70z" fill="#f2b45a" opacity=".55"/>
    <rect x="400" y="205" width="150" height="155"/><path d="M425 360v-90a50 50 0 0 1 100 0v90z" fill="#0b4f43"/>
    <rect x="390" y="150" width="16" height="130"/><rect x="544" y="150" width="16" height="130"/><rect x="394" y="165" width="8" height="130" opacity="0"/>
    <circle cx="398" cy="146" r="9"/><circle cx="552" cy="146" r="9"/><rect x="396" y="124" width="4" height="14"/><rect x="550" y="124" width="4" height="14"/>
    <rect x="360" y="170" width="16" height="110" opacity=".0"/>
    <rect x="410" y="196" width="130" height="14"/><path d="M450 196a25 25 0 0 1 50 0z"/>
    ${tiers}
    <ellipse cx="760" cy="104" rx="10" ry="8"/><rect x="759" y="78" width="2" height="18"/>
    <rect x="640" y="300" width="240" height="60"/>
  </g>
  <rect y="322" width="900" height="38" fill="#0a8f86" opacity=".55"/>
  <g stroke="#bfeee8" stroke-width="2" stroke-linecap="round" opacity=".6"><path d="M60 336h90M240 344h120M430 334h80M610 346h110M760 336h70"/></g>
  </svg>`;
}
