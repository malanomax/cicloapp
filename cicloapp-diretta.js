/* RULLIN · diretta col coach e statistiche d'uso (26/12/2026)
   - Diretta: ogni 2 s la pedalata in corso va su Firebase (progetto «rullin», Belgio) e la vede solo il coach (coach.html). Si cancella a fine giro
     o quando la pagina si chiude. Si accende e si spegne nel Menu → Altro. I messaggi del coach compaiono sullo schermo.
   - Statistiche: una riga per ogni apertura (minuti, km, funzioni, sensori, problemi). 27/12/2026: con «Condividi col mio coach» acceso E l'avviso della
     partenza letto («Ho capito», rullin.avviso1) c'è anche l'ID Strava e il percorso, con un codice diverso da quello anonimo di prima, così le righe vecchie restano anonime.
     Senza: come prima, solo un codice a caso. Watt e battiti non si salvano mai.
   - Segnala: un tocco salva il punto del percorso dove manca qualcosa nel 3D (nodo segn), lo vede solo il coach.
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
  // quello che si può legare alla persona: solo se condivide e ha letto l'avviso
  function noto(){ return on && leggi('rullin.avviso1') === '1'; }
  function idS(){ try { return String((((JSON.parse(leggi('cicloapp.strava') || '{}') || {}).athlete || {}).id) || '').replace(/\D/g, '').slice(0, 15); } catch(e){ return ''; } }
  var codN = leggi(KC + 'N'); if (!codN) { codN = Array.from(crypto.getRandomValues(new Uint8Array(9))).map(function(b){ return b.toString(36).padStart(2, '0'); }).join('').slice(0, 14); salva(KC + 'N', codN); }
  var PC = (function(){ var u = navigator.userAgent, s = /iPad|Macintosh.*Mobile/.test(u) ? 'iPad' : /iPhone/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /Linux|CrOS/.test(u) ? 'Linux' : 'altro', v = (u.match(/(Edg|OPR|Bluefy|Chrome|Firefox|Version)\/(\d+)/) || []), n = { Edg: 'Edge', OPR: 'Opera', Version: 'Safari' }[v[1]] || v[1] || '';
    return (s + ' · ' + n + ' ' + (v[2] || '') + ' · ' + (navigator.hardwareConcurrency || '?') + ' core' + (navigator.deviceMemory ? ' · ' + navigator.deviceMemory + ' GB' : '')).slice(0, 60); })(), GP = null;
  function scheda(){ if (GP !== null) return GP; GP = ''; try { var g = document.createElement('canvas').getContext('webgl'), e = g && g.getExtension('WEBGL_debug_renderer_info'); if (g) { GP = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)).replace(/^ANGLE \(|\)$/g, '').replace(/Direct3D.*$/, '').replace(/^[^,]*, /, '').slice(0, 60); var l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); } } catch(e){} return GP; }
  function pulito(t){ return String(t).replace(/https?:\/\/\S+/g, '[link]').replace(/[A-Za-z0-9_\-]{26,}/g, '[codice]').replace(/(watt|battit\w*|bpm|FTP|peso)([^\d]{0,3})\d+/gi, '$1$2…').replace(/\d+(\s?)(W|bpm|kg)\b/g, '…$1$2'); }
  function righe(){ var L = document.getElementById('logList'); return L ? [].map.call(L.children, function(d){ return d.textContent; }) : []; }
  var inizio = new Date().toISOString(), FP = [0, 0, 0];
  function errori(){ var o = []; try { (window.cicloRegistro ? window.cicloRegistro() : []).forEach(function(q){ if (q[0] >= inizio && q[1] !== 'stato') { var t = pulito(q[1] === 'errore' ? q[2] : q[1] + ': ' + q[2]).slice(0, 60); if (o.indexOf(t) < 0) o.push(t); } }); } catch(e){} return o.slice(-3); }
  // 02/01/2027: fluidità e memoria ogni 2 minuti (le ultime 14 righe), per capire cosa succede prima che si perda la scheda grafica
  function stati(){ try { var L = (window.cicloRegistro ? window.cicloRegistro() : []).filter(function(q){ return q[0] >= inizio && q[1] === 'stato'; }).slice(-14); return L.length ? '\n--- fluidità e memoria ---\n' + L.map(function(q){ return String(q[2]).split(' · 3D ')[0].slice(0, 84); }).join('\n') : ''; } catch(e){ return ''; } }
  var riga = null, S = { erg: 0, bo: 0, eb: 0, ma: 0, gg: 0, f3: 0 }, viste = {}, ultS = '';
  function stat(){ if (!db || !uid || !conn) return; var D = dati(); if (!D) return;
    var no = noto(), xx = no ? codN : cod; if (D.time < stat.t - 5 || (stat.x && stat.x !== xx)) { riga = null; ultS = ''; S = { erg: 0, bo: 0, eb: 0, ma: 0, gg: 0, f3: 0 }; viste = {}; FP = [0, 0, 0]; } stat.t = D.time; stat.x = xx;   // giro ripetuto: riga nuova
    if (!riga) riga = db.ref('stat').push(); var t = new Date(), z = function(n){ return String(n).padStart(2, '0'); };
    if (!stat.g) { stat.g = t.getFullYear() + '-' + z(t.getMonth() + 1) + '-' + z(t.getDate()); stat.o = t.getHours(); }
    var ti = D.recW >= 30 ? 4 : D.time < 5 ? 1 : D.rideDist < 1000 ? 2 : 3, vi = Object.keys(viste).sort(function(a, b){ return viste[b] - viste[a]; })[0] || D.vista;
    var gn = +leggi('rulli.gn') || 0; if (gn > 0) { S.gg += gn; salva('rulli.gn', '0'); }   // 29/12/2026: riquadri Street View aperti davvero; quelli di una pagina chiusa subito passano alla riga dopo
    var o = { x: xx, g: stat.g, o: stat.o, ti: ti, mn: num(D.time / 60, 1), km: num(D.rideDist / 1000, 2), fo: String(D.fonte || 'demo').slice(0, 10), vi: vi, gg: S.gg, erg: S.erg, bo: S.bo, eb: S.eb, ma: S.ma, f3: S.f3, av: String(D.av || '').slice(0, 20), vo: D.voci ? 1 : 0, li: String(D.liv || '').slice(0, 10), er: num(D.errori), bp: S.bp || 0, ek: num(D.ebKm, 1), ed: num(D.ebDa, 1), fs: num(D.fotoS, 1), fn: num(D.fotoNo), fr: num(D.fotoErr), b: String(window.CICLOAPP_BUILD || '').slice(0, 60) };
    ricorda(D); var R = righe(), nm = S.sen || {}, E = errori(), te = function(k, v){ if (v) o[k] = String(v).slice(0, 60); }, an = function(v){ return no ? v : String(v || '').replace(/[\s_\-:#]*\S*\d\S*/g, '').trim(); };   // senza nome: solo la marca, senza i numeri che riconoscono il sensore
    te('sr', an(nm.rl)); te('sp', an(nm.pm)); te('sc', an(nm.cs)); te('sh', an(nm.hr)); te('sm', an(nm.cm)); te('vm', nm.cv); te('pc', PC); if (no) te('gp', scheda()); te('e1', E[E.length - 1]); te('e2', E[E.length - 2]); te('e3', E[E.length - 3]);
    o.cd = R.filter(function(t){ return /collegamento perso/.test(t); }).length; if (S.co) o.co = S.co; if (FP[0] > 20) { o.fp = num(FP[1] / FP[0]); o.fl = FP[2]; } o.fi = D.finita ? 1 : 0; o.sa = (D.salvata ? 1 : 0) + (D.icu ? 2 : 0);
    if (no) { te('si', idS()); te('pr', D.nome); }
    var j = JSON.stringify(o); if (j === ultS) return; ultS = j; zitto(riga.set(o));
    // il Registro parte solo se qualcosa è andato storto: ogni 5 minuti e alla fine
    if (no && riga.key && (o.er > 0 || o.cd > 0 || o.co === 1 || o.f3 || E.length) && (D.finita || !stat.r || Date.now() - stat.r > 300000)) { stat.r = Date.now(); zitto(db.ref('reg/' + riga.key).set({ x: xx, g: stat.g, t: (pulito(R.slice(0, 60).join('\n')).slice(0, 3700) + stati()).slice(0, 5000) })); } }
  // 02/01/2027: nomi dei sensori visti durante il giro: se la fascia si scollega alla fine non sparisce dall'elenco del Coach
  function ricorda(D){ var n = D.sen || {}, s = S.sen || (S.sen = {}); Object.keys(n).forEach(function(k){ if (n[k]) s[k] = n[k]; }); }
  function conta(){ var D = dati(); if (!D) return; ricorda(D); if (D.core > (S.co || 0)) S.co = D.core; if (D.corre && window.cicloFPS && !document.hidden) { var fq = window.cicloFPS().fps; FP[0]++; FP[1] += fq; if (fq < (D.liv === 'minimo' || window.cicloFPS().piano ? 14 : 25)) FP[2]++; } if (D.corre) { viste[D.vista] = (viste[D.vista] || 0) + 1; if (D.erg) S.erg = 1; if (D.boost) { S.bo = 1; S.bp = num(D.boostP); } if (D.ebike) S.eb = 1; if (D.marce) S.ma = 1; }
    if (conta.v === '3d' && D.vista === 'sat' && D.corre) S.f3 = 1; conta.v = D.vista; }

  // ---------- pulsanti ----------
  function cambia(){ on = !on; salva(K, on ? '1' : '0'); if (on) { chiusa = false; mandato = 0; collega(); if (conn) quandoCade(); } else togli(); ui(); }
  function ui(){ var c = document.getElementById('snDir'), b = document.getElementById('dirBtn'); if (c) { c.hidden = !on; c.className = 'sn' + (conn ? ' on' : ''); c.textContent = conn ? '● Coach' : '○ Coach'; }
    if (b) { b.setAttribute('aria-pressed', String(on)); b.textContent = 'Condividi col mio coach: ' + (on ? 'sì' : 'no'); } }
  function monta(){ var s = document.getElementById('sens'), n = document.getElementById('mNote'); if (!s || !n || document.getElementById('snDir')) return !!document.getElementById('snDir');
    var st = document.createElement('style'); st.textContent = '#dirMsg{position:fixed;z-index:8000;left:50%;top:88px;transform:translateX(-50%);max-width:min(760px,calc(100vw - 32px));padding:14px 26px 18px;border-radius:14px;background:#f43316;color:#fff;text-align:center;box-shadow:0 14px 50px rgba(0,0,0,.55);pointer-events:none}#dirMsg[hidden]{display:none}#dirMsg small{display:block;font-size:15px;opacity:.9}#dirMsg b{display:block;font:800 italic 44px/1.05 var(--display);overflow-wrap:anywhere}#dirMsg.su{animation:dirSu .35s ease-out}@keyframes dirSu{from{opacity:0;transform:translate(-50%,-24px)}}@media(max-width:700px){#dirMsg b{font-size:28px}}#sens #snDir{cursor:pointer}'; document.head.appendChild(st);
    var c = document.createElement('button'); c.type = 'button'; c.id = 'snDir'; c.title = 'Il tuo coach vede questa pedalata. Clic: apre il Menu, dove puoi spegnerla'; s.appendChild(c);
    c.addEventListener('click', function(){ var d = document.getElementById('drawer'), t = document.querySelector('#mTab [data-t=alt]'); if (d.hidden) document.getElementById('setBtn').click(); if (t) t.click(); var q = document.getElementById('dirBox'); if (q) q.scrollIntoView({ block: 'nearest' }); });
    var m = document.createElement('div'); m.className = 'mbox'; m.id = 'dirBox'; m.dataset.s = 'alt'; m.innerHTML = '<b class="d">📡 Diretta col coach</b><button type="button" id="dirBtn" class="sw"></button><div style="font-size:14px;color:#cfd6d6">Con <b>sì</b>, Max vede in diretta dove sei, watt, battiti e velocità, e può scriverti. A fine giro la diretta si cancella.</div><div style="font-size:14px;color:#cfd6d6">Con <b>sì</b> ti vedono anche gli altri iscritti che pedalano vicino a te: nome, avatar e posto sulla strada. <b>Non vedono watt e battiti.</b></div><div style="font-size:13px;color:var(--mut)">Con <b>sì</b> resta salvato anche chi ha pedalato, su quale percorso, minuti, km, funzioni usate e cosa non ha funzionato: così Max può aiutarti. Watt e battiti non vengono salvati.<br>Con <b>no</b> contiamo solo minuti, km, funzioni e problemi, senza il tuo nome. <a href="privacy.html" target="_blank" rel="noopener" style="color:#cfd6d6">Privacy</a></div>';
    n.parentNode.insertBefore(m, n); m.querySelector('#dirBtn').addEventListener('click', cambia); ui(); segMonta(s); return true; }

  // ---------- «Segnala» (idea di Max, 27/12/2026, stile Waze): un tocco e il punto è salvato ----------
  var KQ = 'rullin.segn', SC = ['Manca un monumento', 'Manca acqua o un ponte', 'La strada è sbagliata', 'Altro'], Q = [], segP = null, segT = 0, segU = 0, chiesto = false; try { Q = (JSON.parse(leggi(KQ) || '[]') || []).filter(function(q){ return !q.v && Date.now() - q.t < 14 * 864e5; }); Q.forEach(function(q){ q.p = 0; q.nu = 0; }); } catch(e){}
  function segScrivi(){ salva(KQ, JSON.stringify(Q.filter(function(q){ return !q.v; }).slice(-40))); }
  function kmT(q){ return q.km.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function segMonta(s){ var st = document.createElement('style'); st.textContent = '#sens #segB{min-height:36px;padding:4px 16px;font-size:16px;background:#ffc400;border-color:#ffc400;color:#111}#sens #segB:hover{color:#111;border-color:#fff}#segP{position:fixed;z-index:7000;left:50%;bottom:24px;transform:translateX(-50%);width:min(640px,calc(100vw - 24px));box-sizing:border-box;padding:18px 20px;border-radius:16px;background:#16191a;border:2px solid #ffc400;color:#fff;box-shadow:0 18px 60px rgba(0,0,0,.6);font:600 17px/1.4 Muli,Arial,sans-serif}#mapBox>#segB{display:block;width:100%;flex:none;margin:10px 0 0;min-height:52px;border-radius:12px;border:1px solid #ffc400;background:#ffc400;color:#111;font:800 italic 22px/1 var(--display);text-transform:uppercase;letter-spacing:.5px;cursor:pointer;pointer-events:auto;box-shadow:0 6px 18px rgba(0,0,0,.35)}#mapBox>#segB:hover{background:#ffd54a}@media(max-height:700px){#mapBox>#segB{min-height:40px;font-size:18px;margin-top:6px}}@media(min-width:701px){#segP:not(.den){left:auto;right:16px;bottom:16px;transform:none;width:min(430px,calc(100vw - 24px))}}#segP.den{position:static;transform:none;width:auto;margin:14px 0 4px;box-shadow:none;text-align:left}#segP[hidden]{display:none}#segP h3{margin:0 0 4px;font:800 italic 28px/1.05 var(--display);text-transform:uppercase}#segP p{margin:0 0 12px;color:#cfd6d6;font-size:16px}#segP .gr{display:grid;grid-template-columns:1fr 1fr;gap:10px}#segP button{min-height:60px;border-radius:12px;border:1px solid #465050;background:#262c2c;color:#fff;font:800 18px/1.15 Muli,Arial,sans-serif;padding:8px 12px;cursor:pointer;text-transform:none;letter-spacing:0;font-style:normal;box-shadow:none}#segP button:hover,#segP button:focus-visible{border-color:#ffc400;outline:0}#segP .pi{display:flex;justify-content:space-between;gap:10px;margin-top:12px}#segP .pi button{min-height:46px;background:none;font-size:16px}#segP .pi .si{background:#1fae5b;border-color:#1fae5b}#segP label{display:block;margin:10px 0;font-size:15px;color:#cfd6d6}#segP input{display:block;width:100%;box-sizing:border-box;margin-top:4px;min-height:46px;border-radius:9px;border:1px solid #465050;background:#0d1010;color:#fff;font:16px Muli,Arial,sans-serif;padding:0 14px}@media(max-width:480px){#segP button{min-height:54px;font-size:16px}#sens #segB{min-height:32px;font-size:14px}}'; document.head.appendChild(st);
    var b = document.createElement('button'); b.type = 'button'; b.id = 'segB'; b.className = 'sn'; b.textContent = '📍 Segnala'; b.title = 'Manca un monumento, un ponte, un canale? Un clic e Max lo sa'; b.addEventListener('click', function(e){ e.stopPropagation(); segnala(); b.blur(); });
    // sul computer a destra, sotto Boost/E-bike (Max, 27/12); su telefono e iPad, dove non c'è posto, accanto ai sensori
    var mq = window.matchMedia('(min-width:1101px),(min-width:701px) and (max-height:520px)'), metti = function(){ var a = document.getElementById('assist'), m = document.getElementById('mapBox'); if (mq.matches && a && m && a.parentNode === m) { b.className = ''; m.insertBefore(b, a.nextSibling); } else { b.className = 'sn'; s.appendChild(b); } }; metti(); if (mq.addEventListener) mq.addEventListener('change', metti); }
  function pan(h, in_){ if (!segP) { segP = document.createElement('div'); segP.id = 'segP'; segP.setAttribute('role', 'dialog'); segP.setAttribute('aria-label', 'Segnala'); segP.addEventListener('keydown', function(e){ e.stopPropagation(); if (e.key === 'Escape') segP.hidden = true; }); document.body.appendChild(segP); } var ho = in_ || document.body; if (segP.parentNode !== ho) ho.appendChild(segP); segP.className = in_ ? 'den' : ''; segP.innerHTML = h; segP.hidden = false; clearTimeout(segT); return segP; }
  function segnala(){ var D = dati(); if (!D || Date.now() - segU < 1500) return; segU = Date.now(); var a = D.at(Math.max(0, Math.min(D.LEN, D.dist))), c = D.at(Math.max(0, Math.min(D.LEN, D.dist + 12))), hd = (Math.atan2((c.lon - a.lon) * Math.cos(a.lat * Math.PI / 180), c.lat - a.lat) * 180 / Math.PI + 360) % 360, no = noto();
    var q = { t: Date.now(), la: num(a.lat, 5), lo: num(a.lon, 5), km: num(D.dist / 1000, 2), hd: num(hd), c: 0, vi: D.vista, b: String(window.CICLOAPP_BUILD || '').slice(0, 60), nu: 1 }; if (no) { q.si = idS(); q.pr = String(D.nome || '').slice(0, 120); } Q.push(q); chiesto = false; segScrivi();
    var P = pan('<h3>Segnato! Cosa manca?</h3><p>Al km ' + kmT(q) + '. Se non scegli, va bene lo stesso.</p><div class="gr"></div><div class="pi"><button type="button" class="an">Annulla</button></div>'), G = P.querySelector('.gr');
    SC.forEach(function(t, i){ var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = function(){ q.c = i + 1; q.ok = 1; segScrivi(); fatto(); }; G.appendChild(b); });
    P.querySelector('.an').onclick = function(){ Q.splice(Q.indexOf(q), 1); segScrivi(); P.hidden = true; clearTimeout(segT); }; segT = setTimeout(function(){ q.ok = 1; segScrivi(); fatto(); }, 12000); }
  function fatto(){ var P = pan('<h3>Grazie!</h3><p style="margin:0">Max lo riceve e guarda se si può aggiungere.</p>'); segT = setTimeout(function(){ P.hidden = true; }, 2200); }
  // a fine giro: il nome del monumento, se lo sa
  function nomi(){ var L = Q.filter(function(q){ return q.nu && (q.c === 1 || q.c === 4) && !q.n; }).slice(-4); if (!L.length) return; var P = pan('<h3>Come si chiama?</h3><p>Hai segnalato qualcosa. Se sai il nome scrivilo, se no premi «Salta».</p><div class="ca"></div><div class="pi"><button type="button" class="an">Salta</button><button type="button" class="si">Invia</button></div>', document.getElementById('fin')), C = P.querySelector('.ca');
    var I = L.map(function(q){ var l = document.createElement('label'), i = document.createElement('input'); l.textContent = SC[q.c - 1] + ' · km ' + kmT(q); i.maxLength = 80; i.placeholder = 'Per esempio: castello del Valentino'; l.appendChild(i); C.appendChild(l); return i; });
    P.querySelector('.an').onclick = function(){ L.forEach(function(q){ q.nu = 0; }); P.hidden = true; }; P.querySelector('.si').onclick = function(){ var n = 0; L.forEach(function(q, k){ q.nu = 0; var v = I[k].value.trim().slice(0, 80); if (v) { q.n = v; q.v = 0; q.p = 0; n++; } }); segScrivi(); if (n) fatto(); else P.hidden = true; }; }
  function segManda(){ var D = dati(); if (D && D.finita && !chiesto && (!segP || segP.hidden) && Q.some(function(q){ return q.nu; })) { chiesto = true; nomi(); } if (D && !D.finita && D.corre) chiesto = false;
    if (!db || !uid || !conn) return; Q.forEach(function(q){ if (q.v || q.p || !(q.ok || Date.now() - q.t > 20000)) return; if (q.no && Date.now() - q.no < 60000) return; q.p = 1; var o = { u: uid, t: q.t, la: q.la, lo: q.lo, km: q.km, hd: q.hd, c: q.c, vi: q.vi, b: q.b }; if (q.n) o.n = q.n; if (q.si) o.si = q.si; if (q.pr) o.pr = q.pr; var rf = q.k ? db.ref('segn/' + q.k) : db.ref('segn').push();
      rf.set(o).then(function(){ q.k = rf.key; q.v = 1; q.p = 0; segScrivi(); }).catch(function(){ q.p = 0; q.no = Date.now(); }); }); }
  var g = 0, tic = setInterval(function(){ try { if (!monta()) return; g++; if (g === 8) collega(); conta(); manda(); segManda(); if (g % 30 === 10 || (fineT && g % 5 === 0)) stat(); } catch(e){ if (!tic.e) { tic.e = 1; log('Diretta: ' + e.message); } } }, 1000);
  window.CicloDiretta = { subito: stat, stato: function(){ return { on: on, conn: conn, uid: uid ? uid.slice(0, 4) + '…' : null, partita: partita, codice: cod.slice(0, 4) + '…' }; } };
})();
