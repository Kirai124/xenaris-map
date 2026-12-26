// Ersetzt server.py: beantwortet die Anfragen der Karte aus dem lokalen Speicher bzw. von GitHub.
importScripts('db.js');
const VERSION = 'v15';
const SHELL = ['./', 'index.html', 'karte.html', 'db.js', 'sync.js', 'bridge.js', 'stadt.js', 'stadtbau.js', 'manifest.webmanifest', 'icons/192.png', 'icons/512.png',
  'lib/leaflet.css', 'lib/leaflet.js', 'lib/marked.min.js', 'lib/fonts.css'];
const TYPES = { json: 'application/json', md: 'text/plain; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };
const LISTS = { 'api/pins': 'places', 'api/borders': 'borders', 'api/symbols': 'symbols', 'api/layers': 'layers', 'api/stadt': 'stadt' };
const TIERS = { kontinent: 'continent', continent: 'continent', gebiet: 'region', region: 'region', reich: 'region', ort: 'place', place: 'place', stadt: 'place', detail: 'detail' };

self.addEventListener('install', e => e.waitUntil(caches.open('app-' + VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('app-') && n !== 'app-' + VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));

const json = (o, status = 200) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const fail = s => new Response('', { status: s });
async function file(kind, path) {
  try {
    const b = await read(kind, path);
    if (!b) return fail(404);
    return new Response(b, { headers: { 'Content-Type': TYPES[path.split('.').pop().toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch (e) { return fail(e.status === 0 ? 504 : 502); }
}

const unq = s => s.trim().replace(/^["']+|["']+$/g, '');
function frontmatter(t) {
  const m = t.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n?/), d = {};
  if (!m) return [d, t];
  let key = null;
  for (const line of m[1].split(/\r?\n/)) {
    if (/^\s*-\s/.test(line)) { if (Array.isArray(d[key])) d[key].push(unq(line.slice(line.indexOf('-') + 1))); continue; }
    const k = line.match(/^([^:#]+):\s*(.*)$/);
    if (!k) continue;
    key = k[1].trim().toLowerCase(); const v = k[2].trim();
    d[key] = v.startsWith('[') && !v.startsWith('[[') ? v.replace(/^\[|\]$/g, '').split(',').filter(x => x.trim()).map(unq) : v === '' ? [] : unq(v);
  }
  return [d, t.slice(m[0].length)];
}
function firstPar(body) {
  for (let p of body.split(/\r?\n\s*\n/)) {
    p = p.trim();
    if (!p || /^(#|!\[|>|\||-|\*|`)/.test(p)) continue;
    return p.replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g, (m, a, b) => b || a).replace(/[*_`]/g, '').slice(0, 240);
  }
  return '';
}
const str = v => typeof v === 'string' ? v : '';
const num = v => { const n = parseFloat(str(v).replace(',', '.')); return str(v).trim() && isFinite(n) ? n : null; };
async function notes() {
  const head = await get('kv', 'head:vault');
  if (!head) return [];
  const memo = await get('kv', 'notes');
  if (memo && memo.commit === head.commit) return memo.list;
  const list = []; let complete = true;
  await Promise.all((await entries('files', 'vault:')).filter(([p]) => /\.md$/i.test(p) && !/(^|\/)\./.test(p)).map(async ([p, f]) => {
    const b = await get('blobs', f.sha), name = p.split('/').pop().slice(0, -3);
    if (!b) complete = false;
    const [d, body] = frontmatter(b ? new TextDecoder().decode(b) : '');
    let x = num(d.x), y = num(d.y), tier = null;
    if (x === null || y === null) x = y = null; else tier = TIERS[str(d.ebene).toLowerCase()] || 'place';
    const al = [d.aliases, d.aliase].find(a => a && a.length) || [], img = str(d.bild).replace(/^!?\[\[|\]\]$/g, '').split('|')[0].trim();
    list.push({ id: p.slice(0, -3), name, aliases: Array.isArray(al) ? al : [al], tier, x, y, kind: str(d.art), summary: str(d.kurztext) || firstPar(body),
      image: img ? 'file/' + encodeURIComponent(img.split('/').pop()) : '', file: 'vault/' + p });
  }));
  list.sort((a, b) => a.id < b.id ? -1 : 1);
  if (complete) await put('kv', 'notes', { commit: head.commit, list });
  return list;
}
const tell = async m => (await self.clients.matchAll()).forEach(c => c.postMessage(m));
async function post(req, p, q) {
  const body = await req.arrayBuffer();
  if (LISTS[p]) {
    let l; try { l = JSON.parse(new TextDecoder().decode(body)); } catch (e) { return fail(400); }
    if (!Array.isArray(l)) return fail(400);
    await write('karte', listFile(p, q), new TextEncoder().encode(JSON.stringify(l, null, 1)).buffer);
  } else if (p === 'api/state') {
    await write('karte', 'data/party.json', body);
  } else if (p === 'api/upload') {
    const name = (q.get('name') || 'bild.png').split(/[\\/]/).pop().replace(/[^A-Za-z0-9._-]/g, '_'), dot = name.lastIndexOf('.'), stem = name.slice(0, dot), ext = name.slice(dot);
    if (dot < 0 || !/^\.(png|jpe?g|webp|gif|svg)$/i.test(ext)) return fail(400);
    let fn = name;
    for (let i = 1; await get('files', 'karte:img/' + fn) || await get('dirty', 'karte:img/' + fn); i++) fn = `${stem}-${i}${ext}`;
    await write('karte', 'img/' + fn, body);
    tell('dirty');
    return json({ path: 'img/' + fn });
  } else return fail(404);
  tell('dirty');
  return json({ ok: true });
}
function listFile(p, q) {
  const l = (q.get('layer') || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  return `data/${LISTS[p]}${l && l !== 'oberwelt' ? '-' + l : ''}.json`;
}
async function answer(req, p, q) {
  if (req.method === 'POST') return post(req, p, q);
  if (LISTS[p]) { const r = await file('karte', listFile(p, q)); return r.ok ? r : json([]); }
  if (p === 'api/notes') return json(await notes());
  if (p.startsWith('vault/')) return file('vault', p.slice(6));
  if (p.startsWith('file/')) {
    const want = p.slice(5).normalize('NFC').toLowerCase(), hit = (await entries('files', 'vault:')).find(([k]) => k.split('/').pop().normalize('NFC').toLowerCase() === want);
    return hit ? file('vault', hit[0]) : fail(404);
  }
  if (/^(tiles[^/]*|img|data)\//.test(p)) return file('karte', p);
  const c = await caches.open('app-' + VERSION);
  return await c.match(req, { ignoreSearch: true }) || fetch(req);
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), scope = new URL(self.registration.scope);
  if (u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname)) return;
  const p = decodeURIComponent(u.pathname.slice(scope.pathname.length));
  if (p.startsWith('elfisch')) return;
  e.respondWith(answer(e.request, p, u.searchParams).catch(() => fail(500)));
});
