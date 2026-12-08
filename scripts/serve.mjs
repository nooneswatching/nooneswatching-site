// Zero-dependency local server for ./dist with Vercel-style clean URLs.
//   node scripts/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCatalogue, saveProject } from './layout-store.mjs';

const ROOT = fileURLToPath(new URL('../dist/', import.meta.url)); // fileURLToPath: the folder path may contain spaces
const SRC = fileURLToPath(new URL('../', import.meta.url));
const PORT = Number(process.argv[2] || process.env.PORT || 3000);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};
// Mirrors vercel.json: old Framer-era URLs and the lightbox deep links.
const REDIRECTS = {
  '/Projects': '/?f=projects', '/projects': '/?f=projects', '/projects/': '/?f=projects', '/index': '/list',
  '/projects/frame-v4': '/work/frameio-v4-launch', '/projects/adidas_boston-marathon': '/work/boston-marathon',
  '/projects/think-with-google': '/work/machine-learning-fairness', '/projects/pixel': '/work/pixel-5a',
  '/projects/gotcha': '/work/gotcha', '/projects/don-julio': '/work/don-julio',
};
const REWRITES = [[/^\/work\/([^/]+)\/\d+$/, '/work/$1']];

async function resolve(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  const candidates = clean.endsWith('/') ? [join(clean, 'index.html')] : [clean, `${clean}.html`, join(clean, 'index.html')];
  for (const c of candidates) {
    try { const p = join(ROOT, c); if ((await stat(p)).isFile()) return p; } catch {}
  }
  return null;
}

// ---- /__layout: the case study layout tool (dev only, scripts/layout-tool.html) --------
// GET /__layout        the tool
// GET /__layout/data   the catalogue as the site sees it (work.mjs re-imported each time,
//                      placeholders included) plus media files nothing refers to
// POST /__layout/save  one project's pieces, cover and layout -> src/work.mjs, then rebuild
//                      (scripts/layout-store.mjs)
const json = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };

createServer(async (req, res) => {
  let path = new URL(req.url, 'http://x').pathname;
  if (path === '/__layout') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(await readFile(join(SRC, 'scripts/layout-tool.html'))); }
  if (path === '/__layout/data') { try { return json(res, 200, await readCatalogue(SRC)); } catch (e) { return json(res, 500, { error: e.message }); } }
  if (req.method === 'POST' && path === '/__layout/save') {
    let b = ''; req.on('data', (c) => { b += c; });
    req.on('end', async () => { try { const body = JSON.parse(b); const out = await saveProject(SRC, body); console.log(`[layout] saved ${body.project}, rebuilt`); json(res, 200, out); } catch (e) { console.error(`[layout] ${e.message}`); json(res, 500, { error: e.message }); } });
    return;
  }
  // ?bench in main.js posts frame-time results here; they show up in this server's log
  if (req.method === 'POST' && path === '/__bench') { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => { console.log(`[bench] ${b}`); res.writeHead(204); res.end(); }); return; }
  if (REDIRECTS[path]) { res.writeHead(308, { Location: REDIRECTS[path] }); return res.end(); }
  for (const [re, to] of REWRITES) path = path.replace(re, to);
  const file = await resolve(path);
  if (!file) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end(`404: ${path}`); }
  const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
  const size = (await stat(file)).size;
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (range) {
    // Safari needs byte ranges to play video
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Number(range[2]) : size - 1;
    const buf = (await readFile(file)).subarray(start, end + 1);
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': buf.length });
    return res.end(buf);
  }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes' });
  res.end(await readFile(file));
}).on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy. Try: npm run dev -- 3001` : e.message);
  process.exit(1);
}).listen(PORT, () => console.log(`\n  NO/ONES/WATCHING running at http://localhost:${PORT}\n  (Ctrl+C to stop)\n`));
