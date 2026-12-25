// Verbindet die Karte mit dem Abgleich: Status oben links, automatisch holen und hochladen.
{
  const box = document.createElement('div');
  box.id = 'sync';
  box.innerHTML = '<button type="button" id="syb"><i></i><span></span></button><div id="sym" hidden><p></p><button type="button" id="syn">Jetzt abgleichen</button><a href="index.html#einstellungen">Einstellungen</a></div>';
  document.body.append(box);
  const q = s => box.querySelector(s);
  let state = '', timer, wait = 0, running = false, again = false, open = 0;
  const show = (s, text, long) => { state = s; box.dataset.s = s; q('span').textContent = text; q('p').textContent = long || text; };
  q('#syb').onclick = () => { q('#sym').hidden = !q('#sym').hidden; };
  q('#syn').onclick = () => run();
  const busy = () => document.querySelector('dialog[open]') || (typeof anyMode === 'function' && anyMode());

  // Party-Marker und Messwerte wandern mit
  const KEY = /^x(party.*|ms|sf|sh)$/, ls = Object.getPrototypeOf(localStorage), rawSet = ls.setItem, rawDel = ls.removeItem;
  const pack = () => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k => KEY.test(k)).sort().map(k => [k, localStorage[k]])), null, 1);
  let last = pack(), st;
  const changed = k => { if (!KEY.test(k)) return; clearTimeout(st); st = setTimeout(async () => { const s = pack(); if (s === last) return; const r = await fetch('api/state', { method: 'POST', body: s }).catch(() => null); if (r && r.ok) last = s; }, 400); };
  ls.setItem = function (k, v) { rawSet.call(this, k, v); changed(k); };
  ls.removeItem = function (k) { rawDel.call(this, k); changed(k); };
  async function takeState() {
    const b = await read('karte', 'data/party.json'); if (!b) return;
    let o; try { o = JSON.parse(dec(b)); } catch (e) { return; }
    const s = JSON.stringify(o, null, 1); if (s === pack()) { last = s; return; }
    Object.keys(localStorage).filter(k => KEY.test(k) && !(k in o)).forEach(k => rawDel.call(localStorage, k));
    Object.entries(o).forEach(([k, v]) => KEY.test(k) && rawSet.call(localStorage, k, String(v)));
    last = pack();
    if (pm) { map.removeLayer(pm); pm = null; party = null; }
    loadParty();
    [['ms', 1.6], ['sf', 20], ['sh', 32]].forEach(([i, d]) => $(i).value = localStorage.getItem('x' + i) || d);
  }
  const ask = path => new Promise(ok => {
    const d = document.createElement('dialog'), n = { 'places.json': 'Orte', 'borders.json': 'Grenzen', 'symbols.json': 'Symbole', 'party.json': 'Gruppen-Marker', 'layers.json': 'Liste der Stadtkarten' }[path.split('/').pop()] || path;
    d.innerHTML = '<h3>Zwei Versionen</h3><p></p><div class="row"><button type="button" value="mine">Von diesem Gerät</button><button type="button" class="sec" value="theirs">Von GitHub</button></div>';
    d.querySelector('p').textContent = n + ': Du hast auf zwei Geräten dasselbe geändert. Welche Version soll bleiben? Die GitHub-Version findest du danach immer noch im Verlauf des Repos.';
    d.oncancel = e => e.preventDefault();
    d.onclick = e => { if (e.target.value) { d.close(); d.remove(); ok(e.target.value); } };
    document.body.append(d); d.showModal();
  });
  let stale = false;
  async function redraw() {
    if (busy()) { stale = true; return; } // nicht mitten in einer Eingabe neu zeichnen
    stale = false; $('card').classList.remove('on'); await load(true); await takeState();
  }
  async function run() {
    clearTimeout(timer);
    if (running) { again = true; return; }
    running = true;
    const go = async () => {
      open = (await entries('dirty', 'karte:')).length;
      show('go', open ? 'Speichert …' : 'Gleicht ab …');
      const a = await push(ask), b = await pull('karte'), c = await pull('vault');
      if (c) await preload('vault', isNote, (i, n) => show('go', `Artikel ${i}/${n}`));
      if (a || b || c) await redraw();
      open = (await entries('dirty', 'karte:')).length;
      wait = 0;
      const n = await preload('karte', () => true, (i, n) => show('go', `Lädt für offline ${i}/${n}`)) + await preload('vault', isImg, (i, n) => show('go', `Bilder ${i}/${n}`));
      if (a || b || c || n) await sweep();
      show('ok', 'Aktuell', 'Alles auf GitHub gespeichert. Karte und Artikel sind auch ohne Internet da.');
    };
    try {
      await (navigator.locks ? navigator.locks.request('xenaris-sync', go) : go());
    } catch (e) {
      open = (await entries('dirty', 'karte:')).length;
      const w = open ? `${open} ${open === 1 ? 'Änderung wartet' : 'Änderungen warten'}` : '';
      if (e.status === 0) show('off', w ? 'Offline · ' + w : 'Offline', w ? w + ' auf Internet. Sie sind auf diesem Gerät sicher.' : 'Kein Internet. Du siehst den letzten Stand.');
      else if (e.status === 401) show('err', 'Schlüssel abgelaufen', 'GitHub nimmt den Schlüssel nicht mehr an. Trag in den Einstellungen einen neuen ein. ' + w);
      else if (e.status === 403 || e.status === 404) show('err', 'Kein Zugriff', 'Der Schlüssel darf nicht auf das Repo zugreifen oder dort nicht schreiben. ' + w);
      else if (e.status === 429) show('off', 'GitHub-Pause', 'GitHub bremst gerade. Es geht gleich von allein weiter. ' + w);
      else { show('err', 'Fehler', (e.message || e) + '. ' + w); console.error(e); }
      wait = Math.min((wait || 5000) * 2, e.status === 429 ? 300000 : 60000);
      timer = setTimeout(run, wait);
    }
    running = false;
    if (again) { again = false; run(); }
  }
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data !== 'dirty') return;
    open++; show('go', 'Speichert …'); clearTimeout(timer); timer = setTimeout(run, 1500);
  });
  addEventListener('online', run);
  addEventListener('focus', () => { if (!running && state !== 'go') run(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && open) run(); });
  addEventListener('beforeunload', e => { if (open && navigator.onLine) e.preventDefault(); });
  setInterval(() => { if (stale && !busy()) redraw(); if (!document.hidden && state === 'ok' && !running) run(); }, 60000);
  setInterval(() => { if (stale && !busy()) redraw(); }, 2000);
  navigator.storage && navigator.storage.persist && navigator.storage.persist();
  takeState().finally(run);
}
