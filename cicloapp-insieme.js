/* RULLIN · pedalare insieme (29/12/2026).
   Decisioni di Max: si vede chiunque sia in quel punto; ognuno va al suo passo; ognuno vede solo i propri watt; pallini sulla mappa, che si può allargare;
   avatar al massimo 3 (il proprio e i 2 più vicini) e solo a distanza davvero visibile. Nel 3D stanno dentro il mondo; in Foto e Satellite nel riquadro del proprio avatar (1.6.1, Max 29/12: papà pedala in Foto). Nel 3D Minimo e sui PC lenti uno solo.
   Per tutti gli iscritti dalla 1.7.0 (Max, 29/12): la traccia è quella, niente zona di casa nascosta e niente avvisi. Chi ha «Condividi col mio coach: no» vede gli altri ma non si fa vedere.
   Rete: Firebase, nodo strada/<codice della strada>/<riquadro>/<persona>; il codice lo dà il ponte solo agli iscritti (localStorage rullin.strada): senza non si legge niente. È lo stesso collegamento di cicloapp-diretta.js. Watt e battiti non partono mai. Chi arriva passa da arriva({id,n,a,la,lo,h,v,t}): nome, avatar, posto, direzione in gradi, velocità in m/s, ora.
   La pagina della pedalata dà mappa, percorso e avatar con window.cicloPonte. */
(function(){
  'use strict';
  var P = null, G = {}, POOL = [], MOSTRA = [], LENTI = { via: 120, tieni: 135, dietro: -5, foto: 60 }, SC = null, SONDA = null, SCADE = 15000;
  var rad = Math.PI / 180, clamp = function(x, a, b){ return Math.max(a, Math.min(b, x)); }, ang = function(a, b){ return ((a - b) % 360 + 540) % 360 - 180; };

  // ---------- dove sono gli altri ----------
  function arriva(o){ var g = G[o.id]; if (!g) g = G[o.id] = { id: o.id, lat: 0 }; g.n = o.n; g.a = o.a; g.la = o.la; g.lo = o.lo; g.h = o.h; g.v = o.v; g.t = o.t || Date.now(); aggancia(g); if (g.d != null && g.s == null) g.s = g.d; }
  function via(id){ var g = G[id]; if (g && g.pal) g.pal.remove(); delete G[id]; }
  // il suo posto lungo il MIO percorso: entro 12 m dalla mia strada e nella stessa direzione (o in quella opposta). Se il percorso ripassa, vale il passaggio più vicino a me.
  function aggancia(g){ var W = P.LEN, me = P.stato().dist, kx = 111320 * Math.cos(g.la * rad), best = null, bs = 1e9;
    var prova = function(d){ var p = P.at(d), q = Math.hypot((p.lon - g.lo) * kx, (p.lat - g.la) * 110540); return q; };
    for (var d = 0; d <= W; d += 20) { var q = prova(d); if (q > 32) continue; for (var e = Math.max(0, d - 10); e <= Math.min(W, d + 10); e += 1) { var z = prova(e); if (z > 12) continue; var c = Math.abs(ang(g.h, P.headAt(e))), s = z * 3 + Math.abs(e - me) * .02 + (c < 60 ? 0 : c > 120 ? 6 : 1e6); if (s < bs) { bs = s; best = [e, c > 120]; } } }
    if (best && bs < 1e5) { if (g.d == null || Math.abs(g.s - best[0]) > 60) g.s = null; g.d = best[0]; g.contro = best[1]; } else { g.d = g.s = null; } }

  // quanto è avanti o dietro (Max, 29/12): tempo di chi insegue per arrivare dove sta l'altro; da fermi i metri. Si aggiorna una volta al secondo
  function distacco(g, S){ if (g.s == null || g.contro) return ''; var m = g.s - S.dist, a = Math.abs(m), v = m > 0 ? (S.corre ? S.v : 0) : g.v, dove = m > 0 ? ' avanti' : ' dietro'; if (a < 3) return 'di fianco';
    g.vm = v > 1.5 ? (g.vm ? g.vm + (v - g.vm) * .3 : v) : 0; if (!g.vm) return (a < 1000 ? Math.round(a) + ' m' : (a / 1000).toFixed(1).replace('.', ',') + ' km') + dove; var t = Math.round(a / g.vm); return (t < 60 ? Math.max(1, t) + ' s' : t < 3600 ? Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2) : Math.floor(t / 3600) + ' h ' + Math.floor(t % 3600 / 60)) + dove; }
  function scritte(ora){ if (ora - ts < 1000) return; ts = ora; var S = P.stato(); for (var k in G) { var d = distacco(G[k], S); G[k].dt = d; G[k].tx = G[k].n + (d ? ' · ' + d : ''); }
    // elenco in fondo alla minimappa: i 3 più vicini sulla mia strada (8 con la mappa allargata), dal più avanti al più dietro
    var b = document.getElementById('insL'), mc = document.getElementById('mapClip'), H = mc.clientHeight, bassa = H < 170, tanti = clamp(Math.floor((H - (bassa ? 50 : 138) - 9) / 25), 1, document.getElementById('mapBox').classList.contains('grande') ? 8 : 3), E = Object.keys(G).map(function(k){ return G[k]; }).filter(function(g){ return g.dt; }).sort(function(p, q){ return Math.abs(p.s - S.dist) - Math.abs(q.s - S.dist); }).slice(0, tanti).sort(function(p, q){ return q.s - p.s; }), h = E.map(function(g){ return g.id + g.tx; }).join('|');
    mc.classList.toggle('bassa', bassa);   // mappa bassa (tablet, telefono, finestra piccola): pulsanti in fila e meno righe, così l'elenco non li copre
    if (b && b.f !== h) { b.f = h; b.textContent = ''; b.hidden = !E.length; E.forEach(function(g){ var r = document.createElement('div'), n = document.createElement('b'), t = document.createElement('span'); r.style.setProperty('--c', colore(g.id)); n.textContent = g.n; t.textContent = g.dt; r.appendChild(n); r.appendChild(t); b.appendChild(r); }); document.getElementById('mmAttr').style.bottom = (E.length ? b.offsetHeight + 2 : 2) + 'px'; } }
  var ts = 0;

  // ---------- pallini sulla mappa ----------
  var COL = ['#19b5fe', '#ffc400', '#2ecc71', '#b36bff', '#ff8a3d', '#ff5fa2', '#00d1b2'], colore = function(id){ var g = G[id]; if (!g) return COL[0]; if (g.col == null) { var u = COL.map(function(){ return 0; }); for (var k in G) if (G[k].col != null) u[G[k].col]++; g.col = u.indexOf(Math.min.apply(null, u)); } return COL[g.col]; };
  function pallino(g){ var d = document.createElement('div'); d.className = 'insP'; d.style.setProperty('--c', colore(g.id)); d.innerHTML = '<i></i><span></span>'; d.lastChild.textContent = g.n; return L.marker([g.la, g.lo], { icon: L.divIcon({ html: d, className: '', iconSize: [0, 0] }), interactive: false, keyboard: false, zIndexOffset: 500 }).addTo(P.map); }
  function mappa(ora){ for (var k in G) { var g = G[k]; if (ora - g.t > SCADE) { via(k); continue; }
      var la, lo; if (g.s != null) { var p = P.at(g.s); la = p.lat; lo = p.lon; } else { var m = g.v * Math.min(4, (ora - g.t) / 1000); la = g.la + m * Math.cos(g.h * rad) / 110540; lo = g.lo + m * Math.sin(g.h * rad) / (111320 * Math.cos(g.la * rad)); }
      if (!g.pal) g.pal = pallino(g); g.pal.setLatLng([la, lo]); }
    // i nomi non si coprono: prima i più vicini, chi non ci sta resta solo pallino
    var r = P.giro() * rad, me = P.stato().dist, m0 = P.at(me), box = [], L0 = Object.keys(G).map(function(k){ return G[k]; }); L0.forEach(function(q){ var ll = q.pal.getLatLng(); q.lon = Math.hypot((ll.lng - m0.lon) * .7, ll.lat - m0.lat); }); L0.sort(function(p, q){ return p.lon - q.lon; });
    L0.forEach(function(q){ var c = P.map.latLngToContainerPoint(q.pal.getLatLng()), x = c.x * Math.cos(r) - c.y * Math.sin(r), y = c.x * Math.sin(r) + c.y * Math.cos(r), e = q.pal.getElement(), n = e && e.querySelector('span'); if (!n) return; var w = q.n.length * 9 + 30, si = !box.some(function(b){ return x < b[0] + b[2] && x + w > b[0] && Math.abs(y - b[1]) < 22; }); if (si) box.push([x, y, w]); n.style.visibility = si ? '' : 'hidden'; });
    document.getElementById('map').style.setProperty('--giro', (-P.giro()).toFixed(1) + 'deg'); }

  // ---------- avatar nel 3D: i 2 più vicini ----------
  function togliTutti(){ POOL.forEach(function(o){ if (o.g) { o.g.osp = null; o.g = null; } o.W.visible = false; }); }
  function targa(n){ var T = THREE, c = document.createElement('canvas'), x = c.getContext('2d'), f = 'italic 800 52px "Barlow Condensed",Arial,sans-serif'; x.font = f; var w = Math.ceil(x.measureText(n).width) + 48; c.width = w; c.height = 76; x.font = f; x.fillStyle = 'rgba(12,15,15,.82)'; if (x.roundRect) { x.beginPath(); x.roundRect(0, 0, w, 76, 18); x.fill(); } else x.fillRect(0, 0, w, 76); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(n, 24, 41);
    var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.minFilter = T.LinearFilter; var s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.userData.r = w / 76; s.position.y = 2.02; return s; }
  function butta(o){ try { if (o.W.parent) o.W.parent.remove(o.W); o.A.libera(); } catch(e){} }
  function prendi(g){ var o = POOL.find(function(q){ return !q.g && q.a === g.a; }); if (!o) { if (POOL.length >= 3) { var i = POOL.findIndex(function(q){ return !q.g; }); if (i < 0) return null; butta(POOL.splice(i, 1)[0]); }
      if (POOL.some(function(q){ return !q.A.pronto && !q.A.rotto; })) return null;   // uno alla volta: due caricamenti insieme farebbero scattare l'immagine
      o = { a: g.a, W: new THREE.Group() }; o.W.rotation.order = 'YXZ'; o.W.visible = false; o.A = P.ospite(g.a, SC.rd); o.W.add(o.A.root); SC.sc.add(o.W); POOL.push(o); }
    var tx = g.tx || g.n; if (o.n !== tx) { if (o.S) { o.W.remove(o.S); o.S.material.map.dispose(); o.S.material.dispose(); } o.S = targa(tx); o.W.add(o.S); o.n = tx; } o.g = g; g.osp = o; g.lat = null; return o; }
  // dove si disegnano gli altri: nel mondo 3D, oppure (Foto e Satellite) nella scena del proprio avatar
  function scena(S){ var C = window.Ciclo3D, D, m; if (S.v3d) { if (!C || !C.ready || !C.posto) return null; D = C.dbg(); return { t: '3d', rd: D.rd, sc: D.sc, cam: D.cam }; } m = P.mio(); return m && m.scena && S.avOn ? { t: S.nav > .5 ? 'sat' : 'foto', rd: m.rd, sc: m.scena, cam: m.cam } : null; }
  // Foto e Satellite: da vicino accanto a me in metri veri, da lontano dove la foto o la mappa fanno vedere quel punto della strada
  function postoVista(g, S, W){ var T = THREE, cam = SC.cam, h = S.hs * rad, p0 = P.at(S.dist), p = P.at(g.s), kx = 111320 * Math.cos(p0.lat * rad), dx = (p.lon - p0.lon) * kx, dz = (p.lat - p0.lat) * 110540, f = dx * Math.sin(h) + dz * Math.cos(h), r = dx * Math.cos(h) - dz * Math.sin(h) - (g.contro ? 2.6 : 0), hg = (P.headAt(g.s) + (g.contro ? 180 : 0)) * rad, dy = P.quota(g.s) - P.quota(S.dist);
    if (f < -3 || Math.abs(r) > (f + 5) * .8) return false; var q, k, vic = new T.Vector3(r, clamp(dy, -.15 * Math.abs(f), .15 * Math.abs(f)), -f), nx, ny, z;
    if (SC.t === 'foto') { var fz = f + 4, asp = cam.aspect || 1.8; nx = r / fz; ny = (dy - 2.4) / fz * asp; z = fz / (Math.tan(cam.fov * Math.PI / 360) * asp); k = clamp((f - 5) / 10, 0, 1); }
    else { var nv = P.nav(); if (!nv) return false; if (!SONDA || SONDA.m !== nv) { SONDA = L.marker([p.lat, p.lon], { icon: L.divIcon({ html: '', className: '', iconSize: [0, 0] }), interactive: false, keyboard: false }).addTo(nv); SONDA.m = nv; } SONDA.setLatLng([p.lat, p.lon]); var e = SONDA.getElement().getBoundingClientRect(), c = SC.rd.domElement.getBoundingClientRect(); if (!c.width) return false; nx = (e.left - c.left) / c.width * 2 - 1; ny = 1 - (e.top - c.top) / c.height * 2; z = 5.6 + Math.max(0, f) * .3; k = clamp((f - 2) / 8, 0, 1); }
    q = new T.Vector3(nx, ny, .5).unproject(cam).sub(cam.position).normalize(); q.multiplyScalar(z / Math.max(.2, q.dot(cam.getWorldDirection(new T.Vector3())))).add(cam.position); W.position.copy(vic).lerp(q, k); /* se sullo schermo finisce dietro di me si sposta di lato quanto basta per vederlo */
    { var zc = q.copy(W.position).sub(cam.position).dot(cam.getWorldDirection(new T.Vector3())), lar = Math.max(3, zc) * Math.tan(cam.fov * Math.PI / 360) * (cam.aspect || 1.8), sx = q.copy(W.position).setY(W.position.y + 1).project(cam).x, mio = new T.Vector3(0, 1, 0).project(cam).x, d = sx - mio, serve = .09 + .5 / lar; if (!g.lato) g.lato = d > .06 ? 1 : -1; else if (d > .12) g.lato = 1; else if (d < -.12) g.lato = -1;
      var vuole = g.contro ? 0 : g.lato * Math.max(0, serve - d * g.lato); g.sx = g.sx == null ? vuole : g.sx + (vuole - g.sx) * .06; W.position.x += g.sx * lar; }
    W.rotation.y = -(hg - h); W.rotation.x = clamp(dy / Math.max(8, Math.abs(f)), -.15, .15); return true; }
  // chi mi incrocia passa in pochi secondi: prima chi va nella mia direzione; chi è già disegnato non si cambia per pochi metri
  function conto(g){ return Math.abs(g.gap) - (g.osp ? 4 : 0) + (g.contro ? 60 : 0); }
  function avatar(dt, ora){ var S = P.stato(), N = scena(S), k; if (!N) { if (MOSTRA.length) { togliTutti(); MOSTRA = []; } return; }
    if (SC && SC.sc !== N.sc) { POOL.forEach(function(o){ if (o.g) o.g.osp = null; butta(o); }); POOL = []; MOSTRA = []; } SC = N;
    var quanti = S.liv === 'minimo' || (SC.t !== '3d' && S.liv !== 'pieno') ? 1 : 2;
    for (k in G) { var g = G[k]; g.vis = false; if (g.s == null) continue; g.gap = g.s - S.dist; var lim = SC.t !== '3d' ? LENTI.foto + (g.osp ? 8 : 0) : g.osp ? LENTI.tieni : LENTI.via; g.vis = g.gap > LENTI.dietro && g.gap < lim; }
    MOSTRA = Object.keys(G).map(function(k){ return G[k]; }).filter(function(g){ return g.vis; }).sort(function(a, b){ return conto(a) - conto(b); }).slice(0, quanti);
    POOL.forEach(function(o){ if (o.g && MOSTRA.indexOf(o.g) < 0) { o.g.osp = null; o.g = null; o.W.visible = false; } });
    var pre = MOSTRA.slice().sort(function(a, b){ return a.gap - b.gap; });
    MOSTRA.forEach(function(g){ var o = g.osp || prendi(g); if (!o) return; if (g.tx && o.n !== g.tx) { var vs = o.S; o.S = targa(g.tx); o.S.position.copy(vs.position); o.W.remove(vs); vs.material.map.dispose(); vs.material.dispose(); o.W.add(o.S); o.n = g.tx; } if (!o.A.pronto) { o.W.visible = false; return; }
      // accanto e mai uno dentro l'altro: chi mi affianca si sposta a sinistra, il secondo ancora di più se è attaccato al primo
      g.lar = g.gap < (g.lar ? 9 : 7);   // la telecamera sta a destra: da vicino si vede solo se è ben a sinistra, da più lontano se sta sulla mia linea
      var me = g.lar ? 1.5 : 0, alt = pre[0] !== g && pre[0] ? clamp(1 - Math.max(0, g.gap - pre[0].gap - 2.6) / 3, 0, 1) * .85 : 0, vuoi = g.contro ? 0 : me + alt; g.lat = g.lat == null ? vuoi : g.lat + clamp(vuoi - g.lat, -.7 * dt, .7 * dt);
      var h; if (SC.t === '3d') { var p = Ciclo3D.posto(g.s, g.lat, g.contro); h = p.h; o.W.position.set(p.x, p.y, p.z); o.W.rotation.y = -h; o.W.rotation.x = p.p; o.W.visible = true; } else { h = (P.headAt(g.s) + (g.contro ? 180 : 0)) * rad; o.W.visible = postoVista(g, S, o.W); if (!o.W.visible) return; }
      var dc = Math.max(4, o.W.position.distanceTo(SC.cam.position)), q = clamp(dc * .030, .2, 1.5); o.S.scale.set(q * o.S.userData.r, q, 1); o.S.position.y = 1.86 + q * .7 + (pre[1] === g ? q * 1.25 : 0); o.S.center.x = g.contro ? .5 : SC.t !== '3d' ? (g.lato > 0 ? .1 : .9) : (g.lar ? .75 : g.gap < 32 ? -.12 : .5);   // da vicino il nome va a sinistra, se no finisce sotto il mio
      o.A.passo(dt, { v: g.v, h: h / rad }); });
  }

  // ---------- mappa grande ----------
  function grande(si){ var b = document.getElementById('mapBox'), t = document.getElementById('insG'); b.classList.toggle('grande', si); t.setAttribute('aria-pressed', String(si)); t.setAttribute('aria-label', si ? 'Mappa piccola' : 'Mappa grande'); t.title = si ? 'Torna alla mappa piccola' : 'Mappa grande: vedi chi pedala attorno a te'; t.textContent = si ? 'Chiudi' : 'Allarga'; setTimeout(function(){ P.map.invalidateSize(); P.zoom(si ? 13 : 15); }, 60); }
  function monta(){ var s = document.createElement('style'); s.textContent = '#insL{position:absolute;left:0;right:0;bottom:0;z-index:600;padding:4px 10px 5px;background:rgba(12,15,15,.86);color:#fff;pointer-events:none}#insL[hidden]{display:none}#insL div{display:flex;align-items:center;gap:8px;font:800 18px/25px Muli,Arial,sans-serif}#insL div:before{content:"";flex:none;width:11px;height:11px;border-radius:50%;background:var(--c);border:2px solid #fff}#insL b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#insL span{white-space:nowrap;font-variant-numeric:tabular-nums}.insP{position:absolute;left:0;top:0;transform:rotate(var(--giro,0deg))}.insP i{position:absolute;left:-9px;top:-9px;width:12px;height:12px;border-radius:50%;border:3px solid #fff;background:var(--c);box-shadow:0 1px 5px rgba(0,0,0,.6)}.insP span{position:absolute;left:12px;top:-10px;padding:0 7px;border-radius:6px;background:rgba(12,15,15,.85);color:#fff;font:800 13px/20px Muli,Arial,sans-serif;white-space:nowrap}#mapBox.grande{width:min(480px,33vw);z-index:60}#mapBox.grande #mapClip{flex:none;height:min(380px,calc(100vh - var(--topH,58px) - 190px))}#mapBox.grande>#assist,#mapBox.grande>#segB,#mapBox.grande>#cred{display:none}#mapBox.grande .insP span{font-size:15px;line-height:23px}#mapClip.bassa #mmZ{flex-direction:row;left:4px;top:4px}#mapClip.bassa #mmN{display:none}#mmZ #insG{width:auto;height:30px;padding:0 9px;font:800 14px/1 Muli,Arial,sans-serif;text-transform:none;letter-spacing:0;align-self:flex-start}#mmZ #insG[aria-pressed=true]{background:#f43316}@media(max-width:1100px){#mapBox.grande{width:min(560px,calc(100vw - 24px))}}';
    document.head.appendChild(s); var li = document.createElement('div'); li.id = 'insL'; li.hidden = true; document.getElementById('mapClip').appendChild(li); var b = document.createElement('button'); b.type = 'button'; b.id = 'insG'; document.getElementById('mmZ').appendChild(b); b.addEventListener('click', function(e){ e.stopPropagation(); grande(!document.getElementById('mapBox').classList.contains('grande')); b.blur(); }); b.textContent = 'Allarga'; b.title = 'Mappa grande: vedi chi pedala attorno a te'; b.setAttribute('aria-label', 'Mappa grande'); b.setAttribute('aria-pressed', 'false'); }

  // ---------- rete ----------
  var app = null, db = null, uid = null, mia = null, ASC = {}, mand = 0, nTent = 0, scarto = 0, ultimo = null, mosso = Date.now();
  function leggi(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
  function chi(){ try { return (JSON.parse(leggi('cicloapp.strava') || '{}') || {}).athlete || {}; } catch(e){ return {}; } }
  function acceso(){ return !!chi().id; }
  function codice(){ var c = leggi('rullin.strada') || ''; return /^[\w-]{30,60}$/.test(c) ? c : ''; }
  function zitto(p){ if (p && p.catch) p.catch(function(){}); }
  function cella(i, j){ return i + '_' + j; }   // riquadri di 0,05 gradi: circa 5,5 x 4 km
  function collega(){ if (db || !window.firebase || !firebase.app) return; try { app = firebase.app('atleta'); var u = app.auth().currentUser; if (!u) return; uid = u.uid; db = app.database(); db.ref('.info/serverTimeOffset').on('value', function(s){ scarto = +s.val() || 0; }); } catch(e){ db = null; } }
  function ascolta(i, j){ var vuoi = {}; for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) vuoi[cella(i + a, j + b)] = 1;
    Object.keys(ASC).forEach(function(c){ if (vuoi[c]) return; ASC[c].off(); delete ASC[c]; for (var k in G) if (G[k].c === c) via(k); });
    Object.keys(vuoi).forEach(function(c){ if (ASC[c]) return; var r = ASC[c] = db.ref('strada/' + codice() + '/' + c), su = function(s){ var o = s.val(), id = s.key; if (!o || id === uid || typeof o.la !== 'number') return; var t = o.u - scarto; if (Date.now() - t > SCADE) return; arriva({ id: id, n: String(o.n || 'Ciclista').slice(0, 20), a: String(o.a || 'max'), la: o.la, lo: o.lo, h: +o.h || 0, v: +o.v || 0, t: t }); if (G[id]) G[id].c = c; };
      r.on('child_added', su, function(e){ if (window.CicloInsieme) CicloInsieme.errore = e.message; }); r.on('child_changed', su); r.on('child_removed', function(s){ if (G[s.key] && G[s.key].c === c) via(s.key); }); }); }
  function esci(){ if (mia) { zitto(mia.r.onDisconnect().cancel()); zitto(mia.r.remove()); mia = null; } }
  // si manda ogni 2 s con qualcuno vicino, se no ogni 6; da fermi ogni 6, per 10 minuti, anche prima di partire (dopo 15 s senza notizie si sparisce)
  function rete(ora){ if (!acceso() || !codice()) return; collega(); if (!db) return; var S = P.stato(); if (S.corre) mosso = ora; var fermo = !S.corre && ora - mosso > 600000; if (S.finita || fermo) esci(); if (S.finita) return;
    var p = P.at(S.dist), i = Math.floor(p.lat * 20), j = Math.floor(p.lon * 20), c = cella(i, j); if (ultimo !== c) { ultimo = c; ascolta(i, j); }
    if (fermo || S.prep) return; if (leggi('rulli.diretta') === '0') { esci(); return; }   // chi non condivide vede gli altri ma non si fa vedere
    var vic = Object.keys(G).some(function(k){ var g = G[k]; return Math.hypot((g.la - p.lat) * 110540, (g.lo - p.lon) * 78000) < 1500; }); if (ora - mand < (vic && S.corre ? 1900 : 5900)) return; mand = ora;
    if (!mia || mia.c !== c) { esci(); mia = { c: c, r: db.ref('strada/' + codice() + '/' + c + '/' + uid) }; zitto(mia.r.onDisconnect().remove()); }
    zitto(mia.r.set({ n: String(chi().firstname || 'Ciclista').slice(0, 20), a: String(S.av || 'max').slice(0, 20), la: +p.lat.toFixed(5), lo: +p.lon.toFixed(5), h: Math.round((P.headAt(S.dist) % 360 + 360) % 360), v: S.corre ? +S.v.toFixed(1) : 0, u: firebase.database.ServerValue.TIMESTAMP })); }

  // ---------- giro ----------
  var tm = 0, tf = 0, tu = 0;
  function tick(){ if (!P) return; var ora = Date.now(), nu = performance.now(), dt = Math.min(1, (nu - (tu || nu)) / 1000); tu = nu; if (ora - tf > 1000) { tf = ora; rete(ora); }
    // tra un dato e l'altro (2 s) si va avanti alla velocità dell'altro, e la differenza si recupera piano: niente salti
    for (var k in G) { var g = G[k]; if (g.d == null) continue; var se = g.contro ? -1 : 1, atteso = g.d + se * g.v * Math.min(5, (ora - g.t) / 1000); if (g.s == null) g.s = atteso; g.s = clamp(g.s + se * g.v * dt + (atteso - g.s - se * g.v * dt) * Math.min(1, dt * .8), 0, P.LEN); }
    scritte(ora); if (ora - tm > 250) { tm = ora; mappa(ora); } avatar(dt, ora); }
  window.CicloInsieme = { avvia: function(p){ if (!acceso()) return; P = p; monta(); }, tick: tick, grande: grande, stato: function(){ return { tutti: Object.keys(G).map(function(k){ var g = G[k]; return [g.n, g.s == null ? null : Math.round(g.s - P.stato().dist), !!g.osp && g.osp.W.visible]; }), pool: POOL.length, rete: !!db, mando: !!mia }; } };
})();
