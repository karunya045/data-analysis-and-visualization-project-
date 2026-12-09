'use strict';
/**
 * Telangana Tourism dashboard server.
 * Plain Node.js, no packages to install:   node server.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

/* Load .env (KEY=VALUE per line) without overriding real environment variables. */
try {
  const env = fs.readFileSync(path.join(__dirname, '.env'), 'utf8');
  for (const line of env.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch { /* no .env file */ }

const analytics = require('./backend/analytics');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
};

function sendJSON(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(data) });
  res.end(data);
}

function sendCSV(res, name, body) {
  res.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${name}"`,
    'Cache-Control': 'no-store'
  });
  res.end('﻿' + body);
}

function handleAPI(req, res, url) {
  const route = url.pathname.replace(/^\/api\//, '').replace(/\/+$/, '');
  const q = Object.fromEntries(url.searchParams);

  if (route === 'health') return sendJSON(res, 200, { ok: true });
  if (route === 'config') {
    const key = process.env.GEOAPIFY_API_KEY || '';
    return sendJSON(res, 200, {
      geoapifyKey: key,
      hasKey: Boolean(key),
      mapStyle: process.env.GEOAPIFY_MAP_STYLE || 'osm-bright',
      center: { lat: 17.95, lng: 79.0 },
      zoom: 7
    });
  }
  if (route === 'meta') return sendJSON(res, 200, analytics.meta());
  if (route === 'quality') return sendJSON(res, 200, analytics.quality());

  if (route === 'places') return sendJSON(res, 200, analytics.placesPayload(q));

  const f = analytics.normalizeFilter(q);
  const simple = {
    summary: analytics.summary, trends: analytics.trends, districts: analytics.districts, themes: analytics.themes,
    regions: analytics.regions, categories: analytics.categories, heatmap: analytics.heatmap,
    scatter: analytics.occupancyScatter, insights: analytics.insights, report: analytics.report
  };
  if (Object.hasOwn(simple, route)) return sendJSON(res, 200, simple[route](f));

  const detail = route.match(/^districts\/([a-z0-9-]+)$/);
  if (detail) return sendJSON(res, 200, analytics.districtDetail(detail[1], f));

  const exp = route.match(/^export\/(monthly|districts|records)\.csv$/);
  if (exp) {
    const tag = `${f.year === 'all' ? '2024-2025' : f.year}${f.region === 'all' ? '' : '-' + f.region.split(' ')[0].toLowerCase()}`;
    return sendCSV(res, `telangana-tourism-${exp[1]}-${tag}.csv`, analytics.csv[exp[1]](f));
  }
  return sendJSON(res, 404, { error: `No such endpoint: /api/${route}` });
}

function handleStatic(req, res, url) {
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end('Bad request'); }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep) || path.basename(file).startsWith('.')) { res.writeHead(403); return res.end('Forbidden'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      // Unknown path with no file extension: single-page app, serve the shell.
      if (!path.extname(rel)) return handleStatic(req, res, new URL('/', 'http://x'));
      res.writeHead(404, { 'Content-Type': MIME['.txt'] });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); }
  catch { return sendJSON(res, 400, { error: 'Invalid URL' }); }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end('Method not allowed'); }
  try {
    if (url.pathname.startsWith('/api/')) return handleAPI(req, res, url);
    return handleStatic(req, res, url);
  } catch (e) {
    const status = e.status || 500;
    if (status === 500) console.error(e);
    return sendJSON(res, status, { error: status === 500 ? 'Something went wrong on the server.' : e.message });
  }
});

server.listen(PORT, () => {
  console.log(`Telangana Tourism dashboard running at http://localhost:${PORT}`);
  console.log(process.env.GEOAPIFY_API_KEY ? 'Geoapify key loaded.' : 'No GEOAPIFY_API_KEY set: the map will show markers without map tiles. See README.md.');
});
