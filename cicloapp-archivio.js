/* MALANOMAX CICLOAPP · archivio dei percorsi (17/12/2026)
   - I percorsi stanno nel magazzino grande del browser (IndexedDB), non più nel cassetto piccolo (localStorage, ~2,5 milioni di caratteri).
   - Al primo avvio sposta da solo cicloapp.archivio e cicloapp.percorso da localStorage a IndexedDB.
   - Se l'utente sceglie una cartella del PC, ogni percorso viene scritto anche lì (percorsi/*.json per l'app, gpx/*.gpx da aprire con altre app)
     e all'avvio l'archivio si ricompone anche dai file della cartella (per esempio dopo aver cancellato i dati di Chrome).
   Usato da index.html (partenza) e pedala.html (pedalata). */
(function(){
  'use strict';
  var DB = 'cicloapp', ST = 'kv', PROVA = /prova/i.test(location.pathname);
  var dbP = null;
  function db(){
    if (dbP) return dbP;
    dbP = new Promise(function(ok, ko){
      try {
        var r = indexedDB.open(DB, 1);
        r.onupgradeneeded = function(){ r.result.createObjectStore(ST); };
        r.onsuccess = function(){ ok(r.result); };
        r.onerror = function(){ ko(r.error); };
      } catch(e){ ko(e); }
    });
    return dbP;
  }
  function idbGet(k){ return db().then(function(d){ return new Promise(function(ok, ko){ var t = d.transaction(ST, 'readonly').objectStore(ST).get(k); t.onsuccess = function(){ ok(t.result); }; t.onerror = function(){ ko(t.error); }; }); }); }
  function idbSet(k, v){ return db().then(function(d){ return new Promise(function(ok, ko){ var tx = d.transaction(ST, 'readwrite'); tx.objectStore(ST).put(v, k); tx.oncomplete = function(){ ok(true); }; tx.onerror = function(){ ko(tx.error); }; }); }); }
  function idbDel(k){ return db().then(function(d){ return new Promise(function(ok){ var tx = d.transaction(ST, 'readwrite'); tx.objectStore(ST).delete(k); tx.oncomplete = function(){ ok(true); }; tx.onerror = function(){ ok(false); }; }); }); }
  function lsGet(k){ try { var v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch(e){ return null; } }
  function lsDel(k){ try { localStorage.removeItem(k); } catch(e){} }

  var A = { list: [], idb: true, cartella: null, stato: 'no', nomeCartella: '' };
  var MAX = 200;

  // ---------- cartella del PC (File System Access: Chrome ed Edge) ----------
  A.puoCartella = typeof window.showDirectoryPicker === 'function';
  function safe(s){ return String(s || 'percorso').replace(/[\\\/:*?"<>|#&'%]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'percorso'; }
  function fileBase(r){ return safe(r.nome) + ' [' + String(r.key).replace(/[^a-zA-Z0-9_-]/g, '') + ']'; }
  async function perm(h, chiedi){
    if (!h) return 'no';
    try {
      var o = { mode: 'readwrite' }, p = await h.queryPermission(o);
      if (p === 'granted') return 'ok';
      if (chiedi) { p = await h.requestPermission(o); if (p === 'granted') return 'ok'; }
      return 'chiedi';
    } catch(e){ return 'chiedi'; }
  }
  async function sub(h, n){ return h.getDirectoryHandle(n, { create: true }); }
  async function scrivi(dir, nome, testo){
    var fh = await dir.getFileHandle(nome, { create: true }), w = await fh.createWritable();
    await w.write(testo); await w.close();
  }
  function gpx(r){
    var e = function(s){ return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
    var pts = (r.raw || []).map(function(p){ return '<trkpt lat="' + p[1] + '" lon="' + p[2] + '"><ele>' + p[3] + '</ele></trkpt>'; }).join('\n');
    return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="MALANOMAX RULLIN" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>' + e(r.nome || 'Percorso') + '</name><trkseg>\n' + pts + '\n</trkseg></trk>\n</gpx>\n';
  }
  async function scriviPercorso(r){
    if (A.stato !== 'ok' || !A.cartella) return;
    var b = fileBase(r);
    await scrivi(await sub(A.cartella, 'percorsi'), b + '.json', JSON.stringify(r));
    await scrivi(await sub(A.cartella, 'gpx'), b + '.gpx', gpx(r));
  }
  async function togliPercorso(r){
    if (A.stato !== 'ok' || !A.cartella) return;
    var b = fileBase(r);
    try { await (await sub(A.cartella, 'percorsi')).removeEntry(b + '.json'); } catch(e){}
    try { await (await sub(A.cartella, 'gpx')).removeEntry(b + '.gpx'); } catch(e){}
  }
  // legge i percorsi della cartella e aggiunge quelli che il browser non ha
  async function leggiCartella(){
    if (A.stato !== 'ok' || !A.cartella) return 0;
    var d = await sub(A.cartella, 'percorsi'), n = 0, have = {};
    A.list.forEach(function(x){ have[x.key] = 1; });
    for await (var ent of d.values()) {
      if (ent.kind !== 'file' || !/\.json$/i.test(ent.name)) continue;
      try {
        var r = JSON.parse(await (await ent.getFile()).text());
        if (r && r.key && r.raw && r.raw.length > 1 && !have[r.key]) { A.list.push(r); have[r.key] = 1; n++; }
      } catch(e){}
    }
    if (n) { A.list.sort(function(a, b){ return (a.agg || 0) - (b.agg || 0); }); await idbSet('archivio', A.list); }
    return n;
  }
  // scrive nella cartella i percorsi che non ci sono ancora
  async function allineaCartella(){
    if (A.stato !== 'ok' || !A.cartella) return;
    var d = await sub(A.cartella, 'percorsi'), ci = {};
    for await (var ent of d.values()) ci[ent.name] = 1;
    for (var i = 0; i < A.list.length; i++) { var r = A.list[i]; if (!ci[fileBase(r) + '.json']) { try { await scriviPercorso(r); } catch(e){} } }
  }
  A.scegliCartella = async function(){
    if (!A.puoCartella) throw new Error('questo browser non permette di scegliere una cartella: usa Chrome o Edge');
    var h = await window.showDirectoryPicker({ id: 'cicloapp-archivio', mode: 'readwrite', startIn: 'documents' });
    // se la cartella scelta non è già quella dell'archivio, ne creo una dentro
    if (!/archivio/i.test(h.name)) { try { h = await h.getDirectoryHandle('CICLOAPP archivio'); } catch(e){ h = await h.getDirectoryHandle('RULLIN archivio', { create: true }); } }   // chi ha già la cartella col nome vecchio tiene quella
    A.cartella = h; A.nomeCartella = h.name; A.stato = await perm(h, true);
    await idbSet('cartella', h);
    if (A.stato === 'ok') { await leggiCartella(); await allineaCartella(); }
    return A.stato;
  };
  // da chiamare con un clic dell'utente, quando Chrome chiede di nuovo il permesso
  A.riattivaCartella = async function(){
    A.stato = await perm(A.cartella, true);
    if (A.stato === 'ok') { await leggiCartella(); await allineaCartella(); }
    return A.stato;
  };
  A.scollegaCartella = async function(){ A.cartella = null; A.stato = 'no'; A.nomeCartella = ''; await idbDel('cartella'); };

  // ---------- archivio ----------
  A.salva = function(list){
    A.list = list.slice(-MAX);
    var p = A.idb ? idbSet('archivio', A.list).catch(function(){ return false; }) : Promise.resolve(false);
    return p;
  };
  A.aggiungi = function(r){
    r.agg = Date.now();
    var L = A.list.filter(function(x){ return x.key !== r.key; }); L.push(r);
    var p = A.salva(L);
    scriviPercorso(r).catch(function(){});
    return p;
  };
  A.togli = function(key){
    var i = A.list.findIndex(function(x){ return x.key === key; });
    if (i < 0) return null;
    var r = A.list[i], L = A.list.slice(); L.splice(i, 1);
    A.salva(L); togliPercorso(r).catch(function(){});
    return { r: r, i: i };
  };
  A.rimetti = function(r, i){
    var L = A.list.slice(); L.splice(Math.min(i, L.length), 0, r);
    A.salva(L); scriviPercorso(r).catch(function(){});
  };
  // percorso scelto nella partenza e letto dalla pedalata
  A.setPercorso = function(p){
    if (!A.idb) { try { if (p) localStorage.setItem('cicloapp.percorso', JSON.stringify(p)); else localStorage.removeItem('cicloapp.percorso'); return Promise.resolve(true); } catch(e){ return Promise.resolve(false); } }
    return (p ? idbSet('percorso', p) : idbDel('percorso')).then(function(){ if (!PROVA) lsDel('cicloapp.percorso'); return true; }).catch(function(){ return false; });
  };
  A.getPercorso = function(){
    return (A.idb ? idbGet('percorso').catch(function(){ return null; }) : Promise.resolve(null)).then(function(p){ return p || lsGet('cicloapp.percorso'); });
  };
  // uscite fatte: restano piccole in localStorage; con la cartella ne tengo una copia
  A.uscite = function(U){
    if (A.stato !== 'ok' || !A.cartella) return;
    scrivi(A.cartella, 'uscite.json', JSON.stringify(U, null, 1)).catch(function(){});
  };

  // ---------- avvio: carico l'archivio e sposto i dati vecchi ----------
  A.pronto = (async function(){
    // chiedo a Chrome di non cancellare mai da solo questi dati (spazio pieno del disco, pulizia automatica)
    try { if (navigator.storage && navigator.storage.persist) { A.persistente = await navigator.storage.persisted() || await navigator.storage.persist(); } } catch(e){}
    try {
      var L = await idbGet('archivio');
      var vecchio = lsGet('cicloapp.archivio');
      if (Array.isArray(vecchio) && vecchio.length) {
        var have = {}; (L || []).forEach(function(x){ have[x.key] = 1; });
        L = (L || []).concat(vecchio.filter(function(x){ return x && x.key && !have[x.key]; }));
        await idbSet('archivio', L);
        if (!PROVA) lsDel('cicloapp.archivio');
      }
      A.list = Array.isArray(L) ? L : [];
      var vp = lsGet('cicloapp.percorso');
      if (vp && !(await idbGet('percorso'))) await idbSet('percorso', vp);
      if (vp && !PROVA) lsDel('cicloapp.percorso');
    } catch(e) {
      // niente IndexedDB (rarissimo): resto sul cassetto piccolo come prima
      A.idb = false; A.list = lsGet('cicloapp.archivio') || [];
      A.salva = function(list){ A.list = list.slice(-MAX); try { localStorage.setItem('cicloapp.archivio', JSON.stringify(A.list)); return Promise.resolve(true); } catch(e){ return Promise.resolve(false); } };
    }
    try {
      var h = await idbGet('cartella');
      if (h) { A.cartella = h; A.nomeCartella = h.name; A.stato = await perm(h, false); if (A.stato === 'ok') { await leggiCartella(); allineaCartella().catch(function(){}); } }
    } catch(e){}
    return A;
  })();
  window.CicloArch = A;
})();
