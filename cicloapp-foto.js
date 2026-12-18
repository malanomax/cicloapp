/* MALANOMAX CICLOAPP · foto dei percorsi salvate sul PC (18/12/2026)
   - Le foto Mapillary (licenza aperta CC BY-SA) si tengono nel magazzino del browser (IndexedDB «cicloapp-foto»):
     la volta dopo la pedalata le prende da qui, senza scaricarle di nuovo.
   - Si salvano da sole mentre si pedala, oppure tutte prima di partire con «Scarica il percorso».
   - Per ogni percorso (chiave dell'archivio) si ricorda: le foto scelte (una ogni 5 m in salita, 8 m in pianura, 12 m in discesa),
     quante sono già salvate, quanto spazio occupano. Le immagini di Google Street View NON si salvano (lo vietano le condizioni di Google).
   - Limite di spazio: quando si supera, si cancellano le foto dei percorsi usati meno di recente.
   Usato da index.html (partenza: simbolo, percentuale, cancella) e pedala.html (usa e salva le foto). */
(function(){
  'use strict';
  var DB = 'cicloapp-foto', LIMITE = 20e9; // 18/12: 20 GB (Max: spazio non è un problema)
  var dbP = null;
  function db(){
    if (dbP) return dbP;
    dbP = new Promise(function(ok, ko){
      try {
        var r = indexedDB.open(DB, 1);
        r.onupgradeneeded = function(){ var d = r.result; d.createObjectStore('img'); d.createObjectStore('perc'); };
        r.onsuccess = function(){ ok(r.result); };
        r.onerror = function(){ ko(r.error); };
      } catch(e){ ko(e); }
    });
    return dbP;
  }
  function req(store, mode, fn){
    return db().then(function(d){ return new Promise(function(ok, ko){
      var tx = d.transaction(store, mode), st = tx.objectStore(store), out;
      var r = fn(st); if (r) r.onsuccess = function(){ out = r.result; };
      tx.oncomplete = function(){ ok(out); }; tx.onerror = function(){ ko(tx.error); }; tx.onabort = function(){ ko(tx.error); };
    }); });
  }
  function getP(k){ return req('perc', 'readonly', function(s){ return s.get(k); }); }
  function setP(k, v){ return req('perc', 'readwrite', function(s){ s.put(v, k); }); }
  function nuovo(k){ return { key: k, nome: '', sel: [], have: {}, n: 0, bytes: 0, t: Date.now() }; }

  var F = { ok: typeof indexedDB !== 'undefined' };

  // una foto per id: { b: Blob, big: true/false } o null
  F.get = function(id){
    if (!F.ok || !id) return Promise.resolve(null);
    return req('img', 'readonly', function(s){ return s.get(String(id)); }).catch(function(){ return null; });
  };

  // ----- salvataggio a gruppi (una scrittura al secondo, non una per foto) -----
  var coda = [], timer = null;
  F.put = function(id, blob, big, key){
    if (!F.ok || !id || !blob || !blob.size) return;
    coda.push({ id: String(id), b: blob, big: !!big, key: key || '' });
    if (!timer) timer = setTimeout(scarica, 800);
  };
  // una scrittura alla volta (due insieme si rubavano il conteggio del percorso)
  var catena = Promise.resolve();
  function scarica(){ timer = null; catena = catena.then(scrivi1, scrivi1); return catena; }
  function scrivi1(){
    var q = coda; coda = []; if (!q.length) return Promise.resolve();
    var perKey = {};
    return db().then(function(d){ return new Promise(function(ok){
      var tx = d.transaction(['img', 'perc'], 'readwrite'), im = tx.objectStore('img'), pc = tx.objectStore('perc');
      q.forEach(function(x){
        var g = im.get(x.id);
        g.onsuccess = function(){
          var o = g.result;
          if (o && o.big && !x.big) { o.r = o.r || []; if (x.key && o.r.indexOf(x.key) < 0) { o.r.push(x.key); im.put(o, x.id); } perKey[x.key] = perKey[x.key] || []; perKey[x.key].push([x.id, o.b.size]); return; } // tengo la grande
          var r = (o && o.r) || []; if (x.key && r.indexOf(x.key) < 0) r.push(x.key);
          im.put({ b: x.b, big: x.big, r: r, t: Date.now() }, x.id);
          if (x.key) { perKey[x.key] = perKey[x.key] || []; perKey[x.key].push([x.id, x.b.size, o ? o.b.size : 0]); }
        };
      });
      tx.oncomplete = function(){ ok(); }; tx.onerror = function(){ ok(); }; tx.onabort = function(){ ok(); };
    }); }).then(function(){
      var keys = Object.keys(perKey).filter(Boolean);
      return Promise.all(keys.map(function(k){
        return getP(k).then(function(p){
          p = p || nuovo(k);
          perKey[k].forEach(function(e){ var id = e[0]; if (!p.have[id]) { p.have[id] = 1; p.n++; p.bytes += e[1]; } else if (e[2]) p.bytes += e[1] - e[2]; });
          p.t = Date.now(); return setP(k, p);
        });
      }));
    }).then(function(){ if (coda.length && !timer) timer = setTimeout(scarica, 800); pota(); }).catch(function(){});
  }
  F.flush = function(){ if (timer) { clearTimeout(timer); timer = null; } return scarica(); };

  // foto scelte per il percorso (calcolate dalla pedalata dopo la ricerca): servono per la percentuale
  F.setSel = function(key, ids, nome, km, cov){
    if (!F.ok || !key) return Promise.resolve();
    return getP(key).then(function(p){
      p = p || nuovo(key); var s = {}; (p.sel || []).forEach(function(i){ s[i] = 1; }); ids.forEach(function(i){ s[String(i)] = 1; });
      p.sel = Object.keys(s); if (nome) p.nome = nome; if (km) p.km = km; if (cov != null) p.cov = cov; p.t = Date.now(); return setP(key, p);
    }).catch(function(){});
  };
  function info(p){
    if (!p) return null;
    var sel = p.sel || [], c = 0; for (var i = 0; i < sel.length; i++) if (p.have[sel[i]]) c++;
    return { key: p.key, nome: p.nome, cov: p.cov != null ? p.cov : null, km: p.km || null, foto: p.n, bytes: p.bytes, scelte: sel.length, salvate: c, pct: sel.length ? Math.round(c / sel.length * 100) : null, t: p.t };
  }
  F.info = function(key){ if (!F.ok) return Promise.resolve(null); return getP(key).then(info).catch(function(){ return null; }); };
  F.mancanti = function(key, ids){ return getP(key).then(function(p){ var h = (p && p.have) || {}; return ids.filter(function(i){ return !h[String(i)]; }); }).catch(function(){ return ids; }); };
  F.tutti = function(){
    if (!F.ok) return Promise.resolve({});
    return db().then(function(d){ return new Promise(function(ok){
      var out = {}, c = d.transaction('perc', 'readonly').objectStore('perc').openCursor();
      c.onsuccess = function(){ var x = c.result; if (!x) return ok(out); var i = info(x.value); if (i && (i.foto || i.cov != null)) out[x.key] = i; x.continue(); };
      c.onerror = function(){ ok(out); };
    }); }).catch(function(){ return {}; });
  };

  // cancella le foto di un percorso (quelle usate anche da altri percorsi restano)
  F.cancella = function(key){
    if (!F.ok) return Promise.resolve(0);
    var liberati = 0;
    return getP(key).then(function(p){
      if (!p) return 0;
      var ids = Object.keys(p.have || {});
      return db().then(function(d){ return new Promise(function(ok){
        var tx = d.transaction(['img', 'perc'], 'readwrite'), im = tx.objectStore('img');
        ids.forEach(function(id){ var g = im.get(id); g.onsuccess = function(){ var o = g.result; if (!o) return; o.r = (o.r || []).filter(function(k){ return k !== key; });
          if (o.r.length) im.put(o, id); else { liberati += o.b.size; im.delete(id); } }; });
        tx.objectStore('perc').delete(key);
        tx.oncomplete = function(){ ok(liberati); }; tx.onerror = function(){ ok(liberati); };
      }); });
    }).catch(function(){ return liberati; });
  };

  // spazio occupato in tutto; se supera il limite tolgo i percorsi usati meno di recente
  F.spazio = function(){ return F.tutti().then(function(T){ var b = 0; for (var k in T) b += T[k].bytes; return b; }); };
  var potando = false; F.inUso = '';
  function pota(){
    if (potando) return Promise.resolve(); potando = true;
    return F.tutti().then(function(T){
      var L = Object.keys(T).map(function(k){ return T[k]; }), tot = L.reduce(function(s, x){ return s + x.bytes; }, 0);
      L.sort(function(a, b){ return a.t - b.t; });
      var via = [];
      for (var i = 0; i < L.length && tot > LIMITE; i++) { if (L[i].key === F.inUso) continue; via.push(L[i].key); tot -= L[i].bytes; }
      return via.reduce(function(p, k){ return p.then(function(){ return F.cancella(k); }); }, Promise.resolve());
    }).catch(function(){}).then(function(){ potando = false; });
  }

  // distanza tra le foto da tenere: 5 m in salita (oltre il 3%), 12 m in discesa (sotto il −2%), 8 m in pianura
  F.passo = function(pend){ return pend > 3 ? 5 : pend < -2 ? 12 : 8; };
  F.mb = function(b){ return b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB'; };

  // chiede a Chrome di non cancellare da solo questi dati
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch(e){}
  window.CicloFoto = F;
})();
