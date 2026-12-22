// Lokaler Speicher (IndexedDB) und GitHub-Zugriff. Wird von der Seite und vom Service Worker benutzt.
const GH = 'https://api.github.com';
let _db;
function db() {
  return _db ||= new Promise((ok, no) => {
    const r = indexedDB.open('xenaris', 1);
    r.onupgradeneeded = () => ['kv', 'blobs', 'files', 'dirty'].forEach(s => r.result.createObjectStore(s));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { _db = null; no(r.error); };
  });
}
// fn bekommt die Stores und arbeitet in einer einzigen Transaktion
async function tx(stores, mode, fn) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction(stores, mode), out = fn(...stores.map(s => t.objectStore(s)));
    t.oncomplete = () => ok(out instanceof IDBRequest ? out.result : out);
    t.onerror = t.onabort = () => no(t.error);
  });
}
const get = (s, k) => tx([s], 'readonly', o => o.get(k));
const put = (s, k, v) => tx([s], 'readwrite', o => { o.put(v, k); });
async function entries(s, prefix) {
  const range = prefix ? IDBKeyRange.bound(prefix, prefix + '\uffff') : undefined;
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction([s], 'readonly'), k = t.objectStore(s).getAllKeys(range), v = t.objectStore(s).getAll(range);
    t.oncomplete = () => ok(k.result.map((x, i) => [x.slice((prefix || '').length), v.result[i]]));
    t.onerror = () => no(t.error);
  });
}
class GhError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
async function gh(path, opt = {}) {
  const cfg = opt.cfg || await get('kv', 'cfg');
  let r;
  try {
    r = await fetch(GH + path, {
      method: opt.method || 'GET', cache: 'no-store', body: opt.body && JSON.stringify(opt.body),
      headers: { Authorization: 'Bearer ' + cfg.token, Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
    });
  } catch (e) { throw new GhError(0, 'offline'); }
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    const limit = r.status === 429 || (r.status === 403 && (r.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(j.message || '')));
    throw new GhError(limit ? 429 : r.status, j.message || r.statusText);
  }
  return opt.raw ? r.arrayBuffer() : r.json();
}
const repoOf = (cfg, kind) => cfg[kind].repo, dirOf = (cfg, kind) => cfg[kind].dir ? cfg[kind].dir + '/' : '';
async function blob(kind, sha) {
  let b = await get('blobs', sha);
  if (b) return b;
  const cfg = await get('kv', 'cfg');
  b = await gh(`/repos/${repoOf(cfg, kind)}/git/blobs/${sha}`, { cfg, raw: true });
  await put('blobs', sha, b);
  return b;
}
// Aktueller Inhalt einer Datei: erst eigene, noch nicht hochgeladene Änderung, dann GitHub-Stand
async function read(kind, path) {
  const d = await get('dirty', kind + ':' + path);
  if (d) return d.data;
  const f = await get('files', kind + ':' + path);
  return f ? blob(kind, f.sha) : null;
}
async function write(kind, path, data) {
  const k = kind + ':' + path;
  await tx(['files', 'dirty'], 'readwrite', (files, dirty) => {
    const f = files.get(k), d = dirty.get(k);
    d.onsuccess = () => dirty.put({ data, base: d.result ? d.result.base : f.result ? f.result.sha : null, t: Date.now() + Math.random() }, k);
  });
}
async function blobSha(data) {
  const b = new Uint8Array(data), h = new TextEncoder().encode(`blob ${b.length}\0`), a = new Uint8Array(h.length + b.length);
  a.set(h); a.set(b, h.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', a))].map(x => x.toString(16).padStart(2, '0')).join('');
}
