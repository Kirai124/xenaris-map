// Gleicht den lokalen Stand mit GitHub ab. Läuft in der Seite.
const dec = b => new TextDecoder().decode(b), enc8 = s => new TextEncoder().encode(s).buffer;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function b64(buf) { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); }

// Holt den neuesten Stand. true = es gab etwas Neues.
async function pull(kind) {
  const cfg = await get('kv', 'cfg');
  if (!cfg[kind]) return false;
  const repo = repoOf(cfg, kind), dir = dirOf(cfg, kind), old = await get('kv', 'head:' + kind);
  let commit = null, tree = null;
  try { commit = (await gh(`/repos/${repo}/git/ref/heads/${encodeURIComponent(cfg[kind].branch)}`, { cfg })).object.sha; }
  catch (e) { if (e.status !== 409 && !(e.status === 404 && !old)) throw e; } // leeres Repo
  if (old && old.commit === commit) return false;
  let list = [];
  if (commit) {
    tree = (await gh(`/repos/${repo}/git/commits/${commit}`, { cfg })).tree.sha;
    const t = await gh(`/repos/${repo}/git/trees/${tree}?recursive=1`, { cfg });
    if (t.truncated) throw new GhError(1, 'Das Repo hat zu viele Dateien.');
    list = t.tree.filter(x => x.type === 'blob' && x.path.startsWith(dir)).map(x => [x.path.slice(dir.length), { sha: x.sha, size: x.size }]);
  }
  await tx(['files', 'kv'], 'readwrite', (files, kv) => {
    files.delete(IDBKeyRange.bound(kind + ':', kind + ':\uffff'));
    list.forEach(([p, v]) => files.put(v, kind + ':' + p));
    kv.put({ commit, tree }, 'head:' + kind);
  });
  return true;
}

// Zwei Listen mit id zusammenführen. null = derselbe Eintrag wurde auf beiden Seiten geändert.
function merge3(base, mine, theirs) {
  if (![base, mine, theirs].every(l => Array.isArray(l) && l.every(x => x && x.id !== undefined))) return null;
  const m = l => new Map(l.map(x => [x.id, x])), B = m(base), M = m(mine), T = m(theirs), out = [];
  for (const id of new Set([...T.keys(), ...M.keys()])) {
    const b = B.get(id), a = M.get(id), t = T.get(id);
    if (same(a, t) || same(t, b)) { if (a) out.push(a); } else if (same(a, b)) { if (t) out.push(t); } else return null;
  }
  return out;
}

// Lädt eigene Änderungen als einen Commit hoch. ask(pfad) entscheidet Konflikte: 'mine' | 'theirs'.
async function push(ask) {
  const kind = 'karte'; let merged = false;
  for (let round = 0; round < 4; round++) {
    const cfg = await get('kv', 'cfg'), repo = repoOf(cfg, kind), dir = dirOf(cfg, kind);
    if (!(await entries('dirty', kind + ':')).length) return merged;
    if (await pull(kind)) merged = true;
    const send = [];
    for (const [path, d] of await entries('dirty', kind + ':')) {
      const f = await get('files', kind + ':' + path), now = f ? f.sha : null, sha = await blobSha(d.data);
      let data = d.data;
      if (sha === now) { await settle(kind, path, d.t, now, data); continue; }
      if (now !== d.base && now) {
        const theirs = await blob(kind, now); let auto = null;
        if (path.endsWith('.json')) try {
          const base = d.base ? JSON.parse(dec(await blob(kind, d.base))) : [];
          auto = merge3(base, JSON.parse(dec(d.data)), JSON.parse(dec(theirs)));
        } catch (e) { if (e.status === 0) throw e; }
        merged = true;
        if (auto) data = enc8(JSON.stringify(auto, null, 1));
        else if (await ask(path) === 'theirs') { await settle(kind, path, d.t, now, null); continue; }
      }
      send.push({ path, t: d.t, data, sha: await blobSha(data) });
    }
    if (!send.length) continue;
    const head = await get('kv', 'head:' + kind), tree = [];
    for (const s of send) {
      const r = await gh(`/repos/${repo}/git/blobs`, { cfg, method: 'POST', body: { content: b64(s.data), encoding: 'base64' } });
      tree.push({ path: dir + s.path, mode: '100644', type: 'blob', sha: r.sha });
    }
    const t = await gh(`/repos/${repo}/git/trees`, { cfg, method: 'POST', body: { base_tree: head.tree, tree } });
    const names = send.map(s => s.path.split('/').pop()).join(', ');
    const c = await gh(`/repos/${repo}/git/commits`, { cfg, method: 'POST', body: { message: 'Karte: ' + names.slice(0, 120), tree: t.sha, parents: [head.commit] } });
    try { await gh(`/repos/${repo}/git/refs/heads/${encodeURIComponent(cfg[kind].branch)}`, { cfg, method: 'PATCH', body: { sha: c.sha, force: false } }); }
    catch (e) { if (e.status === 422 || e.status === 409) continue; throw e; } // ein anderes Gerät war schneller: neu holen, neu versuchen
    await put('kv', 'head:' + kind, { commit: c.sha, tree: t.sha });
    for (const s of send) {
      await tx(['files', 'blobs'], 'readwrite', (f, b) => { f.put({ sha: s.sha, size: s.data.byteLength }, kind + ':' + s.path); b.put(s.data, s.sha); });
      await settle(kind, s.path, s.t, s.sha, s.data);
    }
  }
  if ((await entries('dirty', kind + ':')).length) throw new GhError(2, 'Noch nicht alles hochgeladen');
  return merged;
}
// Änderung erledigt. Kam währenddessen eine neuere dazu, bleibt sie stehen und baut auf dem neuen Stand auf.
const settle = (kind, path, t, sha) => tx(['dirty'], 'readwrite', o => {
  const k = kind + ':' + path, r = o.get(k);
  r.onsuccess = () => { if (!r.result) return; if (r.result.t === t) o.delete(k); else o.put({ ...r.result, base: sha }, k); };
});

// Lädt fehlende Dateien vorab, damit alles auch ohne Internet da ist.
async function preload(kind, want, onStep) {
  const cfg = await get('kv', 'cfg');
  if (!cfg[kind]) return 0;
  const d = await db(), have = new Set(await new Promise((ok, no) => { const r = d.transaction('blobs').objectStore('blobs').getAllKeys(); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const todo = [...new Map((await entries('files', kind + ':')).filter(([p, f]) => want(p) && !have.has(f.sha)).map(([p, f]) => [f.sha, p])).keys()], n = todo.length;
  let done = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { await blob(kind, todo.shift()); onStep && onStep(++done, n); } }));
  return n;
}
async function sweep() { // alte Versionen wegräumen
  const keep = new Set([...await entries('files'), ...(await entries('dirty')).map(([k, v]) => [k, { sha: v.base }])].map(x => x[1].sha));
  await tx(['blobs'], 'readwrite', o => { const r = o.getAllKeys(); r.onsuccess = () => r.result.forEach(k => keep.has(k) || o.delete(k)); });
}
const isNote = p => /\.md$/i.test(p) && !/(^|\/)\./.test(p), isImg = p => /\.(png|jpe?g|webp|gif|svg)$/i.test(p) && !/(^|\/)\./.test(p);
