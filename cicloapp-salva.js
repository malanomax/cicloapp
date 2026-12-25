/* MALANOMAX CICLOAPP · uscita al sicuro e registro dei guai (25/12/2026)
   - Mentre si pedala, ogni 10 secondi i dati nuovi dell'uscita vanno nel magazzino del browser (IndexedDB «cicloapp-salva»): se la pagina
     si blocca, si chiude o il PC si spegne, alla riapertura si può riprendere. Si tengono le ultime 3 uscite non salvate, al massimo 7 giorni.
   - Il registro dei guai (localStorage cicloapp.registro, ultime 120 righe) resta anche dopo aver chiuso la pagina. In console: cicloRegistro().
   Usato da index.html (partenza: avviso) e pedala.html (pedalata). Se il magazzino non va, l'app funziona come prima. */
(function(){
  'use strict';
  var dbP = null, S = {}, GG = 7 * 864e5;
  function db(){ return dbP || (dbP = new Promise(function(ok, ko){ var r = indexedDB.open('cicloapp-salva', 1);
    r.onupgradeneeded = function(){ r.result.createObjectStore('uscite'); r.result.createObjectStore('pezzi'); };
    r.onsuccess = function(){ ok(r.result); }; r.onerror = function(){ ko(r.error); }; }).catch(function(e){ dbP = null; throw e; })); }
  function tx(modo, f){ return db().then(function(d){ return new Promise(function(ok, ko){ var t = d.transaction(['uscite', 'pezzi'], modo), out = { v: null };
    f(t.objectStore('uscite'), t.objectStore('pezzi'), out); t.oncomplete = function(){ ok(out.v); }; t.onerror = t.onabort = function(){ ko(t.error); }; }); }); }
  var tutti = function(id){ return IDBKeyRange.bound([id, 0], [id, 1e9]); };
  // u: dati dell'uscita senza i secondi (id = ora di partenza); da: primo secondo nuovo; nuovi: secondi da aggiungere
  S.scrivi = function(u, da, nuovi){ return tx('readwrite', function(U, P){ U.put(u, u.id); if (da === 0) P.delete(tutti(u.id)); if (nuovi.length) P.put(nuovi, [u.id, da]); }); };
  S.butta = function(id){ return tx('readwrite', function(U, P){ U.delete(id); P.delete(tutti(id)); }).catch(function(){}); };
  S.elenco = function(){ return tx('readonly', function(U, P, o){ var r = U.getAll(); r.onsuccess = function(){ o.v = r.result; }; }).then(function(L){
    L.sort(function(a, b){ return b.agg - a.agg; }); var via = L.filter(function(u, i){ return i > 2 || Date.now() - u.agg > GG; });
    via.forEach(function(u){ S.butta(u.id); }); return L.filter(function(u){ return via.indexOf(u) < 0; }); }).catch(function(){ return []; }); };
  S.leggi = function(id){ return tx('readonly', function(U, P, o){ o.v = { u: null, rec: [] }; U.get(id).onsuccess = function(e){ o.v.u = e.target.result; };
    P.getAll(tutti(id)).onsuccess = function(e){ e.target.result.forEach(function(p){ o.v.rec = o.v.rec.concat(p); }); }; }).then(function(v){ if (!v.u) return null; v.u.rec = v.rec; return v.u; }); };
  // riapre la pedalata sul suo percorso: la pagina della pedalata vede il segno e rimette tutto a posto
  S.apri = function(u, pagina){ return CicloArch.setPercorso(u.perc).then(function(){ try { sessionStorage.setItem('cicloapp.recupera', JSON.stringify({ id: u.id, t: Date.now() })); } catch(e){} location.href = pagina + (u.perc ? '?percorso=1' : ''); }); };
  S.daRecuperare = function(){ try { var o = JSON.parse(sessionStorage.getItem('cicloapp.recupera') || 'null'); if (o && Date.now() - o.t < 60000) return o.id; } catch(e){} return null; };
  S.recuperata = function(){ setTimeout(function(){ try { sessionStorage.removeItem('cicloapp.recupera'); } catch(e){} }, 8000); };
  function testo(u){ var s = Math.round(u.time), z = function(n){ return String(n).padStart(2, '0'); }, h = Math.floor(s / 3600);
    return (h ? h + ':' + z(Math.floor(s % 3600 / 60)) : Math.floor(s / 60)) + ':' + z(s % 60) + ' · ' + (u.rideDist / 1000).toFixed(1).replace('.', ',') + ' km'; }
  // avviso con «Riprendila» e «Buttala» (la seconda chiede conferma)
  S.avviso = function(u, riprendi){ var v = document.getElementById('recAvv'); if (v) v.remove(); var b = document.createElement('div'); b.id = 'recAvv'; b.setAttribute('role', 'alertdialog'); b.setAttribute('aria-labelledby', 'recTit');
    b.style.cssText = 'position:fixed;z-index:9000;left:50%;top:104px;transform:translateX(-50%);width:min(430px,calc(100vw - 32px));box-sizing:border-box;padding:18px;border-radius:12px;background:#16191c;color:#fff;border:1px solid #3a4046;border-left:5px solid #ffc400;box-shadow:0 12px 40px rgba(0,0,0,.6);font:600 16px/1.4 Muli,sans-serif';
    b.innerHTML = '<div id="recTit" style="font-size:19px;font-weight:800">La tua ultima pedalata non è salvata</div><div id="recNom" style="margin:6px 0 2px;overflow-wrap:anywhere"></div><div style="color:#ffc400;font-weight:800">' + testo(u) + '</div><div style="display:flex;gap:10px;margin-top:14px"><button id="recSi" style="flex:1;padding:12px;border:0;border-radius:8px;background:#ff3d14;color:#fff;font:800 16px Muli,sans-serif;cursor:pointer">Riprendila</button><button id="recNo" style="padding:12px 16px;border:1px solid #5a6269;border-radius:8px;background:transparent;color:#fff;font:700 15px Muli,sans-serif;cursor:pointer">Buttala</button></div>';
    document.body.appendChild(b); b.querySelector('#recNom').textContent = u.nome || 'Percorso';
    b.querySelector('#recSi').onclick = function(){ b.remove(); riprendi(u); };
    b.querySelector('#recNo').onclick = function(e){ if (e.target.dataset.ok) { S.butta(u.id); b.remove(); return; } e.target.dataset.ok = 1; e.target.textContent = 'Sicuro? Buttala'; };
    return b; };
  // ---------- registro dei guai ----------
  var K = 'cicloapp.registro', nErr = 0;
  function leggiR(){ try { return JSON.parse(localStorage.getItem(K) || '[]') || []; } catch(e){ return []; } }
  S.registra = function(tipo, msg){ if (tipo === 'errore' && ++nErr > 40) return; try { var L = leggiR(); L.push([new Date().toISOString(), tipo, String(msg).slice(0, 400)]); while (L.length > 120) L.shift(); localStorage.setItem(K, JSON.stringify(L)); } catch(e){} };
  window.cicloRegistro = leggiR;
  addEventListener('error', function(e){ if (e.message) S.registra('errore', e.message + ' @' + (e.lineno || '') + ' ' + ((e.error && e.error.stack) || '')); });
  addEventListener('unhandledrejection', function(e){ S.registra('errore', 'promessa: ' + ((e.reason && (e.reason.stack || e.reason.message)) || e.reason)); });
  window.CicloSalva = S;
})();
