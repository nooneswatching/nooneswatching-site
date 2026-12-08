// The layout tool's reads and writes of src/work.mjs. work.mjs stays the source of truth
// and keeps its comments and helpers: the tool only rewrites one project's `assets: [...]`,
// `cover` and `layout: [...]`, and appends to or removes from `singles`. One piece is one
// line in both lists, and this file parses those lines, so keep them one per line.
// catalogueFrom() and applySave() work on file contents, so the same code serves the dev
// server (files on disk, below) and the Vercel function (api/layout.js: files from GitHub).
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { execFile } from 'node:child_process';

const ASSET_LINE = /^(\s*)\[(\w+\((?:[^()]|\([^()]*\))*\))\s*,\s*'((?:[^'\\]|\\.)*)'(?:\s*,\s*'((?:[^'\\]|\\.)*)')?(?:\s*,\s*(\{.*\}))?\s*\],?\s*(\/\/.*)?$/;
const MEDIA_ID = /\b(img|vid|todo)\('([^']+)'/;
const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

export function parseAssetLine(line) {
  const m = ASSET_LINE.exec(line);
  if (!m) return null;
  const id = MEDIA_ID.exec(m[2]);
  return { indent: m[1], media: m[2], id: id ? id[2] : null, kind: id ? id[1] : null, title: m[3], caption: m[4] || '', opts: m[5] || null };
}

// the project block and its lists, as line indexes
function locate(lines, projectId) {
  const idAt = lines.findIndex((l) => new RegExp(`^    id: '${projectId}'[,\\s]`).test(l));
  if (idAt < 0) throw new Error(`no project with id ${projectId} in src/work.mjs`);
  let start = idAt; while (start > 0 && lines[start] !== '  {') start--;
  let end = lines.findIndex((l, i) => i > idAt && l === '  },'); if (end < 0) throw new Error('project block has no closing  },');
  const within = (pred) => lines.findIndex((l, i) => i > start && i < end && pred(l));
  const assetsOpen = within((l) => l.startsWith('    assets: ['));
  const assetsClose = lines.findIndex((l, i) => i > assetsOpen && i < end && l === '    ],');
  if (assetsOpen < 0 || assetsClose < 0) throw new Error('project has no assets: [ ... ], block');
  const cover = within((l) => l.startsWith('    cover: '));
  const layoutOpen = within((l) => l.startsWith('    layout: ['));
  const layoutClose = layoutOpen < 0 ? -1 : lines.findIndex((l, i) => i > layoutOpen && i < end && l === '    ],');
  return { start, end, assetsOpen, assetsClose, cover, layoutOpen, layoutClose };
}
function singlesRange(lines) {
  const open = lines.findIndex((l) => l.startsWith('export const singles = ['));
  const close = lines.findIndex((l, i) => i > open && l === '];');
  if (open < 0 || close < 0) throw new Error('no singles list');
  return { open, close };
}

// files: [{ dir: 'img' | 'video', name }] for static/assets/img and static/assets/video
export async function catalogueFrom({ work: workSrc, manifest, files }) {
  const work = await import(`data:text/javascript;base64,${Buffer.from(workSrc).toString('base64')}`);
  const cat = work.buildCatalogue(manifest, { placeholders: true });
  // media files nothing refers to yet; without manifest sizes they still need `npm run media`
  const known = new Set([...cat.assets.map((a) => a.id), 'AGzsB6H28fPQW2ZNTdGj0kZCqZs', 'GD3vUS9JXVVwY5rzJ312DTkuM']);   // the last two: favicon, og image
  const unused = [];
  for (const { dir, name } of [...files].sort((a, b) => a.dir.localeCompare(b.dir) || a.name.localeCompare(b.name))) {
    const m = /^(.+)\.(jpg|jpeg|png|webp|gif|mp4)$/i.exec(name); if (!m || known.has(m[1])) continue;
    const dims = manifest[m[1]] || {};
    unused.push({ id: m[1], type: dir === 'video' ? 'video' : 'image', ext: m[2], src: `/assets/${dir}/${name}`, width: dims.width || null, height: dims.height || null, needsMedia: !manifest[m[1]] });
  }
  return { ...cat, unused, placeholdersShown: true };
}

export async function readCatalogue(root) {
  return catalogueFrom({ work: await readFile(join(root, 'src/work.mjs'), 'utf8'), manifest: await readManifest(root), files: await listFiles(root) });
}
const readManifest = async (root) => JSON.parse(await readFile(join(root, 'src/media-manifest.json'), 'utf8'));
async function listFiles(root) {
  const files = [];
  for (const dir of ['img', 'video']) for (const name of await readdir(join(root, 'static/assets', dir))) files.push({ dir, name });
  return files;
}

// pieces: [{ id, title, caption }] in order (ids from the project, from singles, or unused
// media); cover: id; layout: the `layout: [...]` code or null to remove it;
// removed: ids leaving the project (they become singles). Returns the new work.mjs.
export function applySave(workSrc, cat, { project: projectId, pieces, cover, layout, removed = [] }) {
  let lines = workSrc.split('\n');
  const proj = cat.projects.find((p) => p.id === projectId);
  if (!proj) throw new Error(`unknown project ${projectId}`);
  if (!pieces.length) throw new Error('a project needs at least one piece');
  if (!pieces.some((p) => p.id === cover)) throw new Error('the cover must be one of the pieces');

  const loc = locate(lines, projectId);
  const sr = singlesRange(lines);
  const projLines = Object.fromEntries(lines.slice(loc.assetsOpen + 1, loc.assetsClose).map((l) => [parseAssetLine(l)?.id, l]).filter(([id]) => id));
  const singleLines = Object.fromEntries(lines.slice(sr.open + 1, sr.close).map((l) => [parseAssetLine(l)?.id, l]).filter(([id]) => id));
  const unused = Object.fromEntries(cat.unused.map((u) => [u.id, u]));

  // the project's new lines
  const movedFromSingles = [];
  const newAssets = pieces.map(({ id, title, caption }) => {
    let media;
    if (projLines[id]) media = parseAssetLine(projLines[id]).media;
    else if (singleLines[id]) { media = parseAssetLine(singleLines[id]).media; movedFromSingles.push(id); }
    else if (unused[id]) media = unused[id].type === 'video' ? `vid(${q(id)})` : `img(${q(id)}${unused[id].ext.toLowerCase() === 'jpg' ? '' : `, ${q(unused[id].ext.toLowerCase())}`})`;
    else throw new Error(`${id} is not a piece of this project, a single or an unused file`);
    return `      [${media}, ${q(title || id)}${caption ? `, ${q(caption)}` : ''}],`;
  });
  // pieces leaving the project become singles with the project's client, year and disciplines
  const toSingles = removed.filter((id) => projLines[id] && !pieces.some((p) => p.id === id)).map((id) => {
    const a = parseAssetLine(projLines[id]);
    return `  [${a.media}, ${q(a.title)}, ${q(a.caption)}, { client: ${q(proj.client)}, year: ${proj.year}, disciplines: [${proj.disciplines.map(q).join(', ')}], projectId: ${q(projectId)} }],`;
  });

  // splice from the bottom up so earlier indexes hold
  const edits = [];
  if (loc.layoutOpen >= 0) edits.push([loc.layoutOpen, loc.layoutClose - loc.layoutOpen + 1, layout ? layout.trimEnd().split('\n').map((l) => `    ${l}`) : []]);
  else if (layout) edits.push([loc.cover + 1, 0, layout.trimEnd().split('\n').map((l) => `    ${l}`)]);
  edits.push([loc.cover, 1, [`    cover: ${q(cover)},`]]);
  edits.push([loc.assetsOpen + 1, loc.assetsClose - loc.assetsOpen - 1, newAssets]);
  const singlesOut = lines.slice(sr.open + 1, sr.close).filter((l) => { const a = parseAssetLine(l); return !(a && movedFromSingles.includes(a.id)); }).concat(toSingles);
  edits.push([sr.open + 1, sr.close - sr.open - 1, singlesOut]);
  for (const [at, count, add] of edits.sort((a, b) => b[0] - a[0])) lines.splice(at, count, ...add);
  const added = pieces.filter((p) => unused[p.id]).map((p) => p.id);
  return { work: lines.join('\n'), added, movedFromSingles, toSingles: toSingles.length };
}

// on disk (the dev server): write work.mjs, make media for new files, rebuild dist/
export async function saveProject(root, body) {
  const file = join(root, 'src/work.mjs');
  const cat = await readCatalogue(root);
  const { work, ...out } = applySave(await readFile(file, 'utf8'), cat, body);
  await writeFile(file, work);
  // media for files that were unused (thumbs, posters, proxies, sizes): needs ffmpeg, so a failure only warns
  let mediaNote = null;
  if (out.added.length) {
    try { await run(root, ['scripts/media.mjs']); } catch (e) { mediaNote = `new files added; run npm run media (it failed here: ${e.message.split('\n')[0]})`; }
  }
  await run(root, ['build.mjs']);
  return { ok: true, ...out, mediaNote };
}

const run = (cwd, args) => new Promise((ok, no) => execFile(process.execPath, args, { cwd }, (err, out, errOut) => (err ? no(new Error(errOut || err.message)) : ok(out))));
