// The layout tool on Vercel (preview deployments only): the same reads and writes as the
// dev server's /__layout/data and /save, but against the deployment's branch on GitHub.
//   GET  /__layout/data    catalogue + unused files, from the branch head (not the build)
//   GET  /__layout/status  { deployed, head }: the tool waits for Vercel to catch up
//   POST /__layout/save    one project -> a commit of src/work.mjs on the branch; Vercel
//                          then rebuilds the preview. Needs the LAYOUT_PASSWORD header.
// Env (Vercel project settings): LAYOUT_GITHUB_TOKEN, a fine-grained token with Contents
// read and write on the repository; LAYOUT_PASSWORD, what the tool asks for before a save.
import { catalogueFrom, applySave } from '../scripts/layout-store.mjs';

const REPO = `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}`;
const BRANCH = process.env.VERCEL_GIT_COMMIT_REF;
const DEPLOYED = process.env.VERCEL_GIT_COMMIT_SHA;
const API = 'https://api.github.com';

async function gh(path, init = {}) {
  const token = process.env.LAYOUT_GITHUB_TOKEN;
  if (!token) throw new Error('LAYOUT_GITHUB_TOKEN is not set in the Vercel project');
  const r = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(init.headers || {}) } });
  if (!r.ok) throw new Error(`GitHub ${r.status} on ${path}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
const file = async (path) => { const f = await gh(`/repos/${REPO}/contents/${path}?ref=${encodeURIComponent(BRANCH)}`); return { text: Buffer.from(f.content, 'base64').toString('utf8'), sha: f.sha }; };
const dir = async (path) => (await gh(`/repos/${REPO}/contents/${path}?ref=${encodeURIComponent(BRANCH)}`)).filter((e) => e.type === 'file').map((e) => e.name);
const head = async () => (await gh(`/repos/${REPO}/commits/${encodeURIComponent(BRANCH)}`)).sha;

async function readAll() {
  const [work, manifest, img, video] = await Promise.all([file('src/work.mjs'), file('src/media-manifest.json'), dir('static/assets/img'), dir('static/assets/video')]);
  const files = [...img.map((name) => ({ dir: 'img', name })), ...video.map((name) => ({ dir: 'video', name }))];
  return { work, cat: await catalogueFrom({ work: work.text, manifest: JSON.parse(manifest.text), files }) };
}

export default async function handler(req, res) {
  const op = new URL(req.url, 'http://x').searchParams.get('op');
  const json = (code, body) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); };
  try {
    if (process.env.VERCEL_ENV === 'production') return json(403, { error: 'the layout tool is for preview branches, not production' });
    if (!BRANCH) return json(500, { error: 'no git branch on this deployment' });
    if (req.method === 'GET' && op === 'data') { const { cat } = await readAll(); return json(200, { ...cat, mode: 'web', repo: REPO, branch: BRANCH, deployed: DEPLOYED }); }
    if (req.method === 'GET' && op === 'status') return json(200, { deployed: DEPLOYED, head: await head() });
    if (req.method === 'POST' && op === 'save') {
      const password = process.env.LAYOUT_PASSWORD;
      if (!password) return json(500, { error: 'LAYOUT_PASSWORD is not set in the Vercel project' });
      if (req.headers['x-layout-key'] !== password) return json(401, { error: 'wrong password' });
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const { work, cat } = await readAll();
      const { work: next, ...out } = applySave(work.text, cat, body);
      if (next === work.text) return json(200, { ok: true, ...out, unchanged: true });
      const title = (cat.projects.find((p) => p.id === body.project) || {}).title || body.project;
      const r = await gh(`/repos/${REPO}/contents/src/work.mjs`, { method: 'PUT', body: JSON.stringify({ message: `Layout: ${title}\n\nSaved from the layout tool on ${BRANCH}.`, content: Buffer.from(next).toString('base64'), sha: work.sha, branch: BRANCH }) });
      const needsMedia = out.added.filter((id) => cat.unused.find((u) => u.id === id)?.needsMedia);
      const mediaNote = needsMedia.length ? `new files added without media outputs: run npm run media locally and commit (${needsMedia.join(', ')})` : null;
      return json(200, { ok: true, ...out, commit: r.commit.sha, url: r.commit.html_url, mediaNote });
    }
    return json(404, { error: 'not found' });
  } catch (e) {
    return json(500, { error: e.message });
  }
}
