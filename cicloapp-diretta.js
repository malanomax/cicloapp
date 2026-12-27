/* RULLIN · diretta col coach e statistiche d'uso (26/12/2026)
   - Diretta: ogni 2 s la pedalata in corso va su Firebase (progetto «rullin», Belgio) e la vede solo il coach (coach.html). Si cancella a fine giro
     o quando la pagina si chiude. Si accende e si spegne nel Menu → Altro. I messaggi del coach compaiono sullo schermo.
   - Statistiche: una riga per ogni apertura (minuti, km, funzioni). Niente nome: solo un codice a caso.
   Se Firebase non risponde la pedalata va avanti come prima: qui dentro nessun errore esce. La pagina della pedalata dà i dati con window.cicloLive(). */
(function(){
  'use strict';
  var CFG = window.RULLIN_FB = { apiKey: 'AIzaSyC2YR-Jiu8s1hLPVVc9-xVaJC8Uyy9dhVM', authDomain: 'rullin-1ec0d.firebaseapp.com', databaseURL: 'https://rullin-1ec0d-default-rtdb.europe-west1.firebasedatabase.app',
    projectId: 'rullin-1ec0d', appId: '1:716972816200:web:919505de210c6e04e5657d' };
  var SDK = window.RULLIN_SDK || 'https://cdn.jsdelivr.net/npm/firebase@13.5.1/', K = 'rulli.diretta', KC = 'rulli.codice';
  var leggi = function(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }, salva = function(k, v){ try { localStorage.setItem(k, v); } catch(e){} };
  var on = leggi(K) !== '0', db = null, uid = null, conn = false, partita = false, mandato = 0, giro = null, avviata = 0, fineT = 0, chiusa = false;
  var js = function(u){ return new Promise(function(ok, ko){ var s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = function(){ ko(new Error('non caricato: ' + u)); }; document.head.appendChild(s); }); };
  var log = function(m){ try { var d = window.cicloDati && window.cicloDati(); if (d && d.log) d.log(m); } catch(e){} };
  var num = function(x, d){ x = +x; if (!isFinite(x)) return 0; var p = Math.pow(10, d || 0); return Math.round(x * p) / p; };
  var dati = function(){ try { return window.cicloLive ? window.cicloLive() : null; } catch(e){ return null; } };
  var zitto = function(p){ if (p && p.catch) p.catch(function(){}); };

  // ---------- collegamento ----------
  function collega(){ if (avviata) return; avviata = 1;
    js(SDK + 'firebase-app-compat.js').then(function(){ return js(SDK + 'firebase-auth-compat.js'); }).then(function(){ return js(SDK + 'firebase-database-compat.js'); }).then(function(){
      var app = firebase.initializeApp(CFG, 'atleta'); db = app.database(); var au = app.auth();
      return new Promise(function(ok){ var st = au.onAuthStateChanged(function(u){ st(); ok(u); }); }).then(function(u){ return u || au.signInAnonymously().then(function(r){ return r.user; }); });
    }).then(function(u){ uid = u.uid;
      db.ref('.info/connected').on('value', function(s){ conn = !!s.val(); if (conn) { giro = null; mandato = 0; if (on) quandoCade(); } ui(); });
      db.ref('msg/' + uid).on('child_added', function(s){ var m = s.val(); if (m && m.t && on) messaggio(String(m.t)); zitto(s.ref.remove()); if (m && m.t) { visto = s.key; mandato = 0; } }, function(){});
    }).catch(function(e){ avviata = 0; tenta++; log('Diretta col coach non disponibile: ' + (e && e.message || e)); if (tenta < 4) setTimeout(collega, 60000 * tenta); ui(); }); }
  var tenta = 0, visto = '';
  function quandoCade(){ ['live/', 'track/', 'msg/'].forEach(function(p){ zitto(db.ref(p + uid).onDisconnect().remove()); }); }
  function togli(){ if (!db || !uid) return; ['live/', 'track/', 'msg/'].forEach(function(p){ zitto(db.ref(p + uid).remove()); }); giro = null; }

  // ---------- diretta ----------
  function nome(){ var a = {}; try { a = (JSON.parse(leggi('cicloapp.strava') || '{}') || {}).athlete || {}; } catch(e){} return ((a.firstname || '') + ' ' + (a.lastname || '')).trim().slice(0, 60) || 'Senza nome'; }
  function mio(){ try { return +((JSON.parse(leggi('cicloapp.strava') || '{}') || {}).athlete || {}).id === 692379; } catch(e){ return false; } }
  function enc(v){ v = v < 0 ? ~(v << 1) : v << 1; var t = ''; while (v >= 32) { t += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } return t + String.fromCharCode(v + 63); }
  // percorso per la mappa del coach: al massimo 800 punti e 200 quote
  function traccia(D){ var n = Math.min(800, Math.max(2, Math.round(D.LEN / 20))), q = '', pa = 0, po = 0, z = [], i, p;
    for (i = 0; i <= n; i++) { p = D.at(D.LEN * i / n); var a = Math.round(p.lat * 1e5), o = Math.round(p.lon * 1e5); q += enc(a - pa) + enc(o - po); pa = a; po = o; }
    for (i = 0; i <= 200; i++) z.push(Math.round(D.at(D.LEN * i / 200).ele)); return { q: q, z: z.join(','), l: num(D.LEN) }; }
  function manda(){ if (!on || !db || !uid || !conn) return; var D = dati(); if (!D) return;
    if (chiusa) { if (D.corre && !D.finita) chiusa = false; else return; }
    if (!partita) { if (!D.corre && !(D.time > 0)) return; partita = true; }
    var ora = Date.now(), st = D.finita ? 2 : D.corre ? 1 : 0;
    if (st === 2) { if (!fineT) { fineT = ora; mandato = 0; } if (ora - fineT > 30000) { togli(); partita = false; chiusa = true; return; } } else fineT = 0;
    if (ora - mandato < (st === 1 ? 1900 : 9000)) return; mandato = ora;
    if (!giro) { giro = D.nome; zitto(db.ref('track/' + uid).set(traccia(D))); }
    var o = { n: nome(), p: String(D.nome || 'Percorso').slice(0, 120), l: num(D.LEN), s: st, u: firebase.database.ServerValue.TIMESTAMP, d: num(D.dist), t: num(D.time), k: num(D.rideDist), w: num(D.w), a: num(D.wmed), v: num(D.v, 1), g: num(D.gr, 1), f: num(D.ftp), r: D.vero ? 1 : 0 };
    if (D.h > 0) o.h = num(D.h); if (D.hmed > 0) o.m = num(D.hmed); if (D.c != null && D.c > 0) o.c = num(D.c); if (D.tgt) o.e = num(D.tgt); if (visto) o.x = visto; if (mio()) o.y = 1;   // y: è Max stesso, niente avviso Telegram
    zitto(db.ref('live/' + uid).set(o)); }

  // ---------- messaggio del coach ----------
  function messaggio(t){ var b = document.getElementById('dirMsg'); if (!b) { b = document.createElement('div'); b.id = 'dirMsg'; b.setAttribute('role', 'alert'); document.body.appendChild(b); }
    b.innerHTML = '<small>Il tuo coach</small><b></b>'; b.lastChild.textContent = t.slice(0, 160); b.hidden = false; b.classList.remove('su'); void b.offsetWidth; b.classList.add('su'); clearTimeout(messaggio.t); messaggio.t = setTimeout(function(){ b.hidden = true; }, 14000);
    try { var A = window.AudioContext || window.webkitAudioContext, c = messaggio.c || (messaggio.c = new A()); [0, .18].forEach(function(q, i){ var o = c.createOscillator(), g = c.createGain(); o.frequency.value = i ? 1175 : 880; g.gain.setValueAtTime(.0001, c.currentTime + q); g.gain.exponentialRampToValueAtTime(.16, c.currentTime + q + .02); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + q + .3); o.connect(g); g.connect(c.destination); o.start(c.currentTime + q); o.stop(c.currentTime + q + .32); }); } catch(e){} }

  // ---------- statistiche: una riga per apertura, senza nome ----------
  var cod = leggi(KC); if (!cod) { cod = Array.from(crypto.getRandomValues(new Uint8Array(9))).map(function(b){ return b.toString(36).padStart(2, '0'); }).join('').slice(0, 14); salva(KC, cod); }
  var riga = null, S = { erg: 0, bo: 0, eb: 0, ma: 0, gg: 0, f3: 0 }, viste = {}, ultS = '';
  function stat(){ if (!db || !uid || !conn) return; var D = dati(); if (!D) return;
    if (D.time < stat.t - 5) { riga = null; ultS = ''; S = { erg: 0, bo: 0, eb: 0, ma: 0, gg: 0, f3: 0 }; viste = {}; } stat.t = D.time;   // giro ripetuto: riga nuova
    if (!riga) riga = db.ref('stat').push(); var t = new Date(), z = function(n){ return String(n).padStart(2, '0'); };
    if (!stat.g) { stat.g = t.getFullYear() + '-' + z(t.getMonth() + 1) + '-' + z(t.getDate()); stat.o = t.getHours(); }
    var ti = D.recW >= 30 ? 4 : D.time < 5 ? 1 : D.rideDist < 1000 ? 2 : 3, vi = Object.keys(viste).sort(function(a, b){ return viste[b] - viste[a]; })[0] || D.vista;
    var o = { x: cod, g: stat.g, o: stat.o, ti: ti, mn: num(D.time / 60, 1), km: num(D.rideDist / 1000, 2), fo: String(D.fonte || 'demo').slice(0, 10), vi: vi, gg: S.gg, erg: S.erg, bo: S.bo, eb: S.eb, ma: S.ma, f3: S.f3, av: String(D.av || '').slice(0, 20), vo: D.voci ? 1 : 0, li: String(D.liv || '').slice(0, 10), er: num(D.errori), bp: S.bp || 0, ek: num(D.ebKm, 1), ed: num(D.ebDa, 1), fs: num(D.fotoS, 1), fn: num(D.fotoNo), fr: num(D.fotoErr), b: String(window.CICLOAPP_BUILD || '').slice(0, 60) };
    var j = JSON.stringify(o); if (j === ultS) return; ultS = j; zitto(riga.set(o)); }
  function conta(){ var D = dati(); if (!D) return; if (D.google) S.gg = 2; if (D.corre) { viste[D.vista] = (viste[D.vista] || 0) + 1; if (D.erg) S.erg = 1; if (D.boost) { S.bo = 1; S.bp = num(D.boostP); } if (D.ebike) S.eb = 1; if (D.marce) S.ma = 1; }
    if (conta.v === '3d' && D.vista === 'sat' && D.corre) S.f3 = 1; conta.v = D.vista; }

  // ---------- pulsanti ----------
  function cambia(){ on = !on; salva(K, on ? '1' : '0'); if (on) { chiusa = false; mandato = 0; collega(); if (conn) quandoCade(); } else togli(); ui(); }
  function ui(){ var c = document.getElementById('snDir'), b = document.getElementById('dirBtn'); if (c) { c.hidden = !on; c.className = 'sn' + (conn ? ' on' : ''); c.textContent = conn ? '● Coach' : '○ Coach'; }
    if (b) { b.setAttribute('aria-pressed', String(on)); b.textContent = 'Condividi col mio coach: ' + (on ? 'sì' : 'no'); } }
  function monta(){ var s = document.getElementById('sens'), n = document.getElementById('mNote'); if (!s || !n || document.getElementById('snDir')) return !!document.getElementById('snDir');
    var st = document.createElement('style'); st.textContent = '#dirMsg{position:fixed;z-index:8000;left:50%;top:88px;transform:translateX(-50%);max-width:min(760px,calc(100vw - 32px));padding:14px 26px 18px;border-radius:14px;background:#f43316;color:#fff;text-align:center;box-shadow:0 14px 50px rgba(0,0,0,.55);pointer-events:none}#dirMsg[hidden]{display:none}#dirMsg small{display:block;font-size:15px;opacity:.9}#dirMsg b{display:block;font:800 italic 44px/1.05 var(--display);overflow-wrap:anywhere}#dirMsg.su{animation:dirSu .35s ease-out}@keyframes dirSu{from{opacity:0;transform:translate(-50%,-24px)}}@media(max-width:700px){#dirMsg b{font-size:28px}}#sens #snDir{cursor:pointer}'; document.head.appendChild(st);
    var c = document.createElement('button'); c.type = 'button'; c.id = 'snDir'; c.title = 'Il tuo coach vede questa pedalata. Clic: apre il Menu, dove puoi spegnerla'; s.appendChild(c);
    c.addEventListener('click', function(){ var d = document.getElementById('drawer'), t = document.querySelector('#mTab [data-t=alt]'); if (d.hidden) document.getElementById('setBtn').click(); if (t) t.click(); var q = document.getElementById('dirBox'); if (q) q.scrollIntoView({ block: 'nearest' }); });
    var m = document.createElement('div'); m.className = 'mbox'; m.id = 'dirBox'; m.dataset.s = 'alt'; m.innerHTML = '<b class="d">📡 Diretta col coach</b><button type="button" id="dirBtn" class="sw"></button><div style="font-size:14px;color:#cfd6d6">Con <b>sì</b>, Max vede in diretta dove sei, watt, battiti e velocità, e può scriverti. A fine giro si cancella tutto.</div><div style="font-size:13px;color:var(--mut)">Contiamo anche minuti, km e funzioni usate, senza il tuo nome.</div>';
    n.parentNode.insertBefore(m, n); m.querySelector('#dirBtn').addEventListener('click', cambia); ui(); return true; }
  var g = 0, tic = setInterval(function(){ try { if (!monta()) return; g++; if (g === 8) collega(); conta(); manda(); if (g % 30 === 10 || (fineT && g % 5 === 0)) stat(); } catch(e){ if (!tic.e) { tic.e = 1; log('Diretta: ' + e.message); } } }, 1000);
  window.CicloDiretta = { stato: function(){ return { on: on, conn: conn, uid: uid ? uid.slice(0, 4) + '…' : null, partita: partita, codice: cod.slice(0, 4) + '…' }; } };
})();
