/* 25/12/2026 sera: quote di case e strade laterali allineate alla strada lungo tutto il giro */
/* 20/12/2026 19:20: 3D vario e spezzato (strumenti-prova/patch-3d-vario.py) — pubblicato */
/* MALANOMAX CICLOAPP · Vista 3D (17/12/2026; v2: mare/laghi, orizzonte, bordo strada, alberi per zona, ombre)
   Mondo 3D costruito senza foto:
   - terreno dalle altitudini Terrarium (AWS, gratis), a pezzi di 500 m attorno alla bici;
   - colori dalle foto satellitari Esri World Imagery stese sul terreno;
   - strada dalla traccia (larga 4,5 m, righe bianche ai bordi), terreno spianato sotto e ai lati;
   - case, boschi e noccioleti da OpenStreetMap (Overpass);
   - telecamera uguale a quella dell'avatar, così il ciclista sta sulla strada.
   Uso: Ciclo3D.init({canvas,RAW,LEN,sm,log,status}) e poi Ciclo3D.tick(dist,heading) a ogni fotogramma. */
(function () {
  'use strict';
  const C3 = { ready: false };
  window.Ciclo3D = C3;
  function vtAfter(...a) { const t = performance.now(); try { return vtAfter__(...a); } finally { pf('mare e quartieri dopo una tessera', performance.now() - t); } }
  function segBuild(...a) { const t = performance.now(); try { return segBuild__(...a); } finally { pf('segmenti', performance.now() - t); } }
  function brBuild(...a) { const t = performance.now(); try { return brBuild__(...a); } finally { pf('ponti', performance.now() - t); } }
  function roadsideFigo(...a) { const t = performance.now(); try { return roadsideFigo__(...a); } finally { pf('bordo strada di un pezzo', performance.now() - t); } }
  function srAddTile(...a) { const t = performance.now(); try { return srAddTile__(...a); } finally { pf('strade laterali di una tessera', performance.now() - t); } }
  // 20/12/2026: misure dei lavori (C3.prof()); oltre 30 ms una riga nel Registro (max 3 per tipo)
  const PF = {}; let pfLog = () => {};
  function pf(n, ms) { const p = PF[n] || (PF[n] = { n: 0, max: 0, tot: 0, slow: 0 }); p.n++; p.tot += ms; if (ms > p.max) p.max = ms; if (ms > 30) { p.slow++; if (p.slow <= 3) pfLog('3D: lavoro lungo ' + Math.round(ms) + ' ms (' + n + ')'); } }
  C3.prof = () => { const o = {}; Object.keys(PF).sort((a, b) => PF[b].max - PF[a].max).forEach(k => { const p = PF[k]; o[k] = { volte: p.n, max_ms: Math.round(p.max), media_ms: +(p.tot / p.n).toFixed(1), oltre_30ms: p.slow }; }); return o; };
  const YT = { t: 0 }, yld = async () => { if (performance.now() - YT.t > 6) { await new Promise(r => setTimeout(r, 0)); YT.t = performance.now(); } }; // fette di lavoro: ~6 ms poi si lascia disegnare
  const CH = 500;          // lato di un pezzo di terreno (m)
  const VIEW = 3200;       // raggio dei pezzi tenuti attorno alla bici (m)
  const ROAD_W = 4.5;      // larghezza della strada (m)
  const RIDE_BD = 1.15;    // il ciclista sta a 1,15 m dal bordo destro (con 4,5 m di strada: 1,1 m a destra del centro, come prima)
  const HW = [];           // metà larghezza della strada del giro, campione per campione (Max, 25/12: «le superstrade sono come le normali»)
  const hwOf = i => HW[i] || ROAD_W / 2;
  const DEM_Z = 12, SAT_NEAR = 16, SAT_FAR = 13;
  let T, rd, sc, sH, cam, cv, log = () => {}, status = () => {};
  let lat0, lon0, KX, KZ, e0 = 0, bias = null;
  const RX = [], RZ = [], RY = [], RD = [];   // campioni della strada ogni 3 m
  const DUP = [];                             // 1 = punto di un ripasso appoggiato su un passaggio di prima (niente doppioni)
  const BR = [];                              // 1 = punto del percorso su un ponte (da OpenFreeMap)
  const STRIPS = [];                          // bordi erbosi (si rifanno senza i ponti)
  const hash = new Map(), HC = 40;            // celle di 40 m con i campioni vicini
  const hashC = new Map(), HCC = 250;         // celle di 250 m (campioni ogni 30 m) per «vicino al percorso»
  const chunks = new Map(), queue = [];
  let building = 0, lastPlan = 0, sun, decoBy = new Map(), mTerrainFallback;
  const X = lon => (lon - lon0) * KX, Z = lat => -(lat - lat0) * KZ;
  const LON = x => lon0 + x / KX, LAT = z => lat0 - z / KZ;
  const lon2tx = (lon, z) => (lon + 180) / 360 * 2 ** z;
  const lat2ty = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };

  // ---------- altitudini (Terrarium, 256x256 per tessera) ----------
  const dem = new Map();
  function demTile(tx, ty, z) {
    z = z || DEM_Z; const k = z + '/' + tx + '/' + ty; if (dem.has(k)) return dem.get(k);
    const p = new Promise(res => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, 256, 256).data, h = new Float32Array(65536);
          for (let i = 0; i < 65536; i++) h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; p.h = h; } catch (e) { p.h = null; } res(); };
      im.onerror = () => { p.h = null; res(); };
      im.src = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${tx}/${ty}.png`;
    });
    dem.set(k, p); return p;
  }
  function demPix(gx, gy, z) { const tx = Math.floor(gx / 256), ty = Math.floor(gy / 256), t = dem.get(z + '/' + tx + '/' + ty); if (!t || !t.h) return null; return t.h[(gy - ty * 256) * 256 + (gx - tx * 256)]; }
  function demH(lat, lon, z) {
    z = z || DEM_Z; const fx = lon2tx(lon, z) * 256 - 0.5, fy = lat2ty(lat, z) * 256 - 0.5, x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y;
    const a = demPix(x, y, z), b = demPix(x + 1, y, z), c = demPix(x, y + 1, z), d = demPix(x + 1, y + 1, z);
    if (a == null || b == null || c == null || d == null) return null;
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  }
  // 25/12/2026 sera (Max: «le case di seconda fila paiono in salita rispetto alla strada, idem le strade che incrocio»):
  // 1) quote ammorbidite (~35 m): la mappa delle quote vede tetti e chiome e faceva gobbe finte
  const GK = [-2, -1, 0, 1, 2].map(v => Math.exp(-v * v / (2 * 1.3 * 1.3)));
  function demPixS(gx, gy) { const t = dem.get(DEM_Z + '/' + Math.floor(gx / 256) + '/' + Math.floor(gy / 256)); if (!t || !t.h) return null; if (!t.s) t.s = new Float32Array(65536).fill(NaN);
    const k = (gy & 255) * 256 + (gx & 255); if (t.s[k] === t.s[k]) return t.s[k]; let a = 0, w = 0, ok = true;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const h = demPix(gx + i, gy + j, DEM_Z); if (h == null) { ok = false; continue; } const q = GK[i + 2] * GK[j + 2]; a += h * q; w += q; }
    a /= w; if (ok) t.s[k] = a; return a; }
  function demS(lat, lon) { const fx = lon2tx(lon, DEM_Z) * 256 - 0.5, fy = lat2ty(lat, DEM_Z) * 256 - 0.5, x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y, a = demPixS(x, y), b = demPixS(x + 1, y), c = demPixS(x, y + 1), d = demPixS(x + 1, y + 1);
    if (a == null || b == null || c == null || d == null) return null; return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v; }
  // 2) differenza tra quota del terreno e quota della traccia misurata lungo TUTTO il giro (prima un numero solo, dai primi 9 km); lontano dalla strada torna quella media
  const LBD = new Map(), lbN = new Map(); let lbP = null;
  function lbReady() { if (lbP) return lbP; const S = new Set(), n = 256; for (let i = 0; i < RX.length; i += 30) { const gx = lon2tx(LON(RX[i]), DEM_Z), gy = lat2ty(LAT(RZ[i]), DEM_Z); for (const a of [-3, 3]) for (const b of [-3, 3]) S.add(Math.floor(gx + a / n) + ',' + Math.floor(gy + b / n)); }
    const all = Promise.all([...S].map(k => { const [a, b] = k.split(',').map(Number); return demTile(a, b); }));
    return lbP = Promise.race([all, new Promise(r => setTimeout(r, 8000))]).then(lbBuild); }
  function lbBuild() { const D = []; for (let i = 0; i < RX.length; i += 10) { const h = BR[i] ? null : demS(LAT(RZ[i]), LON(RX[i])); D.push(h == null ? null : h - e0 - RY[i]); }
    for (let k = 0; k < D.length; k++) { const L = []; for (let j = Math.max(0, k - 3); j <= Math.min(D.length - 1, k + 3); j++) if (D[j] != null) L.push(D[j]); if (L.length) { L.sort((a, b) => a - b); LBD.set(k * 10, L[L.length >> 1]); } }
    lbN.clear(); if (bias == null) computeBias(); let m = 0; LBD.forEach(v => { m = Math.max(m, Math.abs(v - (bias || 0))); }); log('3D: terreno allineato alla strada lungo tutto il giro (correzione massima ' + m.toFixed(1) + ' m)'); }
  function lbNode(i, j) { const k = i + ',' + j; let v = lbN.get(k); if (v !== undefined) return v; const x = i * 50, z = j * 50, cx = Math.floor(x / HCC), cz = Math.floor(z / HCC); let a = 2e-8 * (bias || 0), w = 2e-8;
    for (let p = -4; p <= 4; p++) for (let q = -4; q <= 4; q++) { const l = hashC.get((cx + p) + ',' + (cz + q)); if (!l) continue; for (const n of l) { const d = LBD.get(n); if (d === undefined) continue; const r2 = (RX[n] - x) ** 2 + (RZ[n] - z) ** 2; if (r2 > 1e6) continue;
      const t = 1 - r2 / 1e6, g = t * t / Math.pow(r2 + 900, 1.5); a += g * d; w += g; } }
    v = a / w; lbN.set(k, v); return v; }
  function LB(x, z) { if (!LBD.size) return bias || 0; const fx = x / 50, fz = z / 50, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; return (lbNode(i, j) * (1 - u) + lbNode(i + 1, j) * u) * (1 - v) + (lbNode(i, j + 1) * (1 - u) + lbNode(i + 1, j + 1) * u) * v; }
  // 3) piazze (Max: «le piazze di Carignano erano in pendenza»): un piano solo, alla quota della strada che ci passa accanto; attorno si raccorda in 20 m
  const pzH = new Map(), pzS = new Set(); let pzT = 0;
  function pzAdd(P, cx, cz, off) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; P.forEach(p => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }); if (b - a > 260 || d - c > 260 || (b - a) * (d - c) < 80) return null;
    const Q = { P, a, b, c, d, off: off || 0.35 }; for (let i = Math.floor((a - 20) / 100); i <= Math.floor((b + 20) / 100); i++) for (let j = Math.floor((c - 20) / 100); j <= Math.floor((d + 20) / 100); j++) { const k = i + ',' + j; let l = pzH.get(k); if (!l) pzH.set(k, l = []); l.push(Q); }
    for (let i = Math.floor((a - 20) / CH); i <= Math.floor((b + 20) / CH); i++) for (let j = Math.floor((c - 20) / CH); j <= Math.floor((d + 20) / CH); j++) pzS.add(i + ',' + j);
    pzRun(); return Q; }
  function pzRun() { if (!pzT) pzT = setTimeout(() => { pzT = 0; let n = 0; pzS.forEach(k => { if (chunks.has(k + '…')) vtRedo.add(k); else if (chunks.has(k)) { dropChunk(k); n++; } }); pzS.clear(); if (n) plan(true); }, 400); }   // il terreno lì sotto si rifà col piano
  function pzDist(x, z, P) { if (pip(x, z, P)) return 0; let m = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ex = P[i][0] - P[j][0], ez = P[i][1] - P[j][1], t = Math.max(0, Math.min(1, ((x - P[j][0]) * ex + (z - P[j][1]) * ez) / (ex * ex + ez * ez || 1))); m = Math.min(m, Math.hypot(P[j][0] + ex * t - x, P[j][1] + ez * t - z)); } return m; }
  function pzPlane(Q) { if (Q.q !== undefined) return Q.q; const S = []; let str = true;
    for (let i = Math.floor((Q.a - 25) / HC); i <= Math.floor((Q.b + 25) / HC); i++) for (let j = Math.floor((Q.c - 25) / HC); j <= Math.floor((Q.d + 25) / HC); j++) { const l = hash.get(i + ',' + j); if (l) for (const k of l) if (!BR[k] && pzDist(RX[k], RZ[k], Q.P) < 25) S.push([RX[k], RZ[k], RY[k] - Q.off]); }
    if (S.length < 4) { S.length = 0; str = false; const st = Math.max(4, (Q.b - Q.a + Q.d - Q.c) / 24); for (let x = Q.a; x <= Q.b; x += st) for (let z = Q.c; z <= Q.d; z += st) { const h = pip(x, z, Q.P) ? demS(LAT(z), LON(x)) : null; if (h != null) S.push([x, z, h - LB(x, z) - e0]); } }
    const n = S.length; if (n < 4) return null; let x = 0, z = 0, y = 0; S.forEach(p => { x += p[0]; z += p[1]; y += p[2]; }); x /= n; z /= n; y /= n; let xx = n * 25, zz = n * 25, xz = 0, xy = 0, zy = 0; S.forEach(p => { const u = p[0] - x, v = p[1] - z, w = p[2] - y; xx += u * u; zz += v * v; xz += u * v; xy += u * w; zy += v * w; });
    const D = xx * zz - xz * xz; let A = (xy * zz - zy * xz) / D, B = (zy * xx - xy * xz) / D; const g = Math.hypot(A, B), G = str ? 0.08 : 0.02; if (g > G) { A *= G / g; B *= G / g; }
    let R = 0; if (str) S.forEach(p => { R = Math.max(R, Math.abs(y + A * (p[0] - x) + B * (p[1] - z) - p[2])); });
    const q = R > 1.2 ? null : { x, z, y, A, B }; if (LBD.size) Q.q = q; return q; }   // strada che sale forte lungo la piazza: resta il terreno normale
  function pzMax(x, z) { const l = pzH.get(Math.floor(x / 100) + ',' + Math.floor(z / 100)); let v = 1e9; if (l) for (const Q of l) { if (Q.off !== 0.35 || x < Q.a || x > Q.b || z < Q.c || z > Q.d || !pip(x, z, Q.P)) continue; const q = pzPlane(Q); if (q) v = Math.min(v, q.y + q.A * (x - q.x) + q.B * (z - q.z)); } return v; }
  function pzPad(x, z, y) { const l = pzH.get(Math.floor(x / 100) + ',' + Math.floor(z / 100)); if (!l) return y; let best = 20, bq = null; for (const Q of l) { if (x < Q.a - 20 || x > Q.b + 20 || z < Q.c - 20 || z > Q.d + 20) continue; const d = pzDist(x, z, Q.P); if (d < best) { const q = pzPlane(Q); if (q) { best = d; bq = q; } } }
    if (!bq) return y; const t = best / 20, s = t * t * (3 - 2 * t), h = bq.y + bq.A * (x - bq.x) + bq.B * (z - bq.z); return h + (y - h) * s; }
  function demFor(x0, z0, x1, z1) { // promesse delle tessere che coprono il riquadro
    const a = Math.floor(lon2tx(LON(x0 - 160), DEM_Z)), b = Math.floor(lon2tx(LON(x1 + 160), DEM_Z)), c = Math.floor(lat2ty(LAT(z0 - 160), DEM_Z)), d = Math.floor(lat2ty(LAT(z1 + 160), DEM_Z));
    const L = []; for (let tx = a; tx <= b; tx++) for (let ty = c; ty <= d; ty++) L.push(demTile(tx, ty)); return Promise.all(L);
  }

  // ---------- strada: campioni, celle, distanza ----------
  function hAdd(m, c, k, i) { const key = Math.floor(RX[i] / c) + ',' + Math.floor(RZ[i] / c); let l = m.get(key); if (!l) m.set(key, l = []); l.push(i); }
  function nearRoad(x, z, maxR) { // {r, y} del campione più vicino entro maxR
    const cx = Math.floor(x / HC), cz = Math.floor(z / HC), n = Math.ceil(maxR / HC); let best = maxR * maxR, bi = -1;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const l = hash.get((cx + i) + ',' + (cz + j)); if (!l) continue;
      for (const k of l) { const dx = RX[k] - x, dz = RZ[k] - z, q = dx * dx + dz * dz; if (q < best) { best = q; bi = k; } } }
    if (bi < 0) return null;
    // distanza dal segmento (bi-1,bi,bi+1) per non avere i «denti» tra un campione e l'altro
    let r = Math.sqrt(best), y = RY[bi];
    for (const k of [bi - 1, bi]) { if (k < 0 || k + 1 >= RX.length) continue; const ax = RX[k], az = RZ[k], bx = RX[k + 1] - ax, bz = RZ[k + 1] - az, L2 = bx * bx + bz * bz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / L2)), px = ax + bx * t - x, pz = az + bz * t - z, q = Math.sqrt(px * px + pz * pz);
      if (q < r) { r = q; y = RY[k] + (RY[k + 1] - RY[k]) * t; } }
    return { r, y, k: bi, w: HW[bi] || ROAD_W / 2 };
  }
  function nearRoute(x, z, maxR) { const cx = Math.floor(x / HCC), cz = Math.floor(z / HCC), n = Math.ceil(maxR / HCC);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const l = hashC.get((cx + i) + ',' + (cz + j)); if (!l) continue;
      for (const k of l) { const dx = RX[k] - x, dz = RZ[k] - z; if (dx * dx + dz * dz < maxR * maxR) return true; } }
    return false; }
  // altezza del terreno: altitudine vera, spianata vicino alla strada
  // ---------- FIUMI E LAGHI (Max, 25/12/2026: «il Po al ponte di Carignano a destra è verde») ----------
  // l'acqua stava alla quota più bassa di tutta la riva e il terreno (con la foto dal satellite) la copriva. Ora il livello si prende dalla riva vicina e sotto l'acqua il terreno scende sempre.
  const waH = new Map();
  function waAdd(P) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; P.forEach(p => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }); const Q = { P, a, b, c, d }; if (b - a > 9000 || d - c > 9000) return Q;
    for (let i = Math.floor((a - 12) / 100); i <= Math.floor((b + 12) / 100); i++) for (let j = Math.floor((c - 12) / 100); j <= Math.floor((d + 12) / 100); j++) { const k = i + ',' + j; let l = waH.get(k); if (!l) waH.set(k, l = []); l.push(Q); }
    for (let i = Math.floor((a - 12) / CH); i <= Math.floor((b + 12) / CH); i++) for (let j = Math.floor((c - 12) / CH); j <= Math.floor((d + 12) / CH); j++) if (nearRoute((i + 0.5) * CH, (j + 0.5) * CH, 650)) pzS.add(i + ',' + j);
    pzRun(); if (BR.some(Boolean)) { clearTimeout(BRG.t); BRG.t = setTimeout(brBuild, 800); } return Q; }
  function waY(Q) { if (Q.y !== undefined) return Q.y; const val = t => { const h = demS(LAT(t[1]), LON(t[0])); return h == null ? null : h - LB(t[0], t[1]) - e0; };
    let S = Q.P.filter(p => nearRoute(p[0], p[1], 700)).map(val).filter(v => v != null); if (S.length < 4) S = Q.P.map(val).filter(v => v != null); if (!S.length) return null;
    S.sort((p, q) => p - q); let y = S[Math.floor(S.length * 0.2)];
    for (let i = Math.floor((Q.a - 25) / HC); i <= Math.floor((Q.b + 25) / HC); i++) for (let j = Math.floor((Q.c - 25) / HC); j <= Math.floor((Q.d + 25) / HC); j++) { const l = hash.get(i + ',' + j); if (l) for (const k of l) { const m = RY[k] - (BR[k] ? 2.5 : 0.9); if (m < y && pzDist(RX[k], RZ[k], Q.P) < 20) y = m; } }   // sempre sotto la strada e sotto i ponti
    if (LBD.size) Q.y = y; return y; }
  function waPad(x, z, y) { const l = waH.get(Math.floor(x / 100) + ',' + Math.floor(z / 100)); if (!l) return y; let best = 12, w = null; for (const Q of l) { if (x < Q.a - 12 || x > Q.b + 12 || z < Q.c - 12 || z > Q.d + 12) continue; const d = pzDist(x, z, Q.P); if (d < best) { const v = waY(Q); if (v != null) { best = d; w = v; } } }
    if (w == null) return y; if (best === 0) return Math.min(y, w - 0.8); return Math.max(Math.min(y, w + 0.25 + best * 0.6), w + 0.25 - Math.max(0, best - 6) * 0.3); }   // riva che scende dolce fino all'acqua
  // le strade che passano sotto un ponte del giro scendono in trincea: 6,2 m sotto la strada nel punto dell'incrocio, raccordo di 130 m per parte, scarpate ai lati
  const TRN = new Map(), TRB = [];
  function trnY(x, z, y) { if (!TRB.some(b => Math.abs(x - b.x) < 205 && Math.abs(z - b.z) < 205)) return y; const cx = Math.floor(x / 20), cz = Math.floor(z / 20); let v = y; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const l = TRN.get((cx + i) + ',' + (cz + j)); if (l) for (const p of l) { const d = segD(x, z, [p[0], p[1]], [p[2], p[3]]), c = p[6] < y ? y + (p[6] - y) * p[5] : y; v = Math.min(v, c + Math.max(0, d - p[4] - 8.8) * 0.65); } } return v; }
  function trnBuild(runs) { const old = new Set(); TRN.forEach(l => l.forEach(p => old.add(Math.floor(p[0] / CH) + ',' + Math.floor(p[1] / CH)))); const vecchi = JSON.stringify([...TRN.values()].reduce((a, l) => a + l.length, 0)); TRN.clear(); TRB.length = 0; let n = 0; const ck = new Set();
    for (const [a, b] of runs) { const seeds = []; for (let i = a; i <= b; i++) { const cx = Math.floor(RX[i] / 20), cz = Math.floor(RZ[i] / 20), [dx, dz] = segDir(i); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const l = SR.cell.get((cx + u) + ',' + (cz + v)); if (l) for (const p of l) { if (p[5] || p[4] < 2.6) continue; const mx = (p[0] + p[2]) / 2, mz = (p[1] + p[3]) / 2, L = Math.hypot(p[2] - p[0], p[3] - p[1]) || 1, ux = (p[2] - p[0]) / L, uz = (p[3] - p[1]) / L; if (Math.hypot(mx - RX[i], mz - RZ[i]) > 3.5 || Math.abs(ux * dx + uz * dz) > 0.75) continue; if (!seeds.some(s => Math.abs((mx - s.x) * s.uz - (mz - s.z) * s.ux) < 4)) seeds.push({ x: mx, z: mz, ux, uz, hw: p[4], y: RY[i] - 6.2 }); } } }
      const ym = seeds.reduce((v, s) => Math.min(v, s.y), 1e9); seeds.forEach(s => { s.y = ym; TRB.push(s); }); for (const s of seeds) for (let u = Math.floor((s.x - 160) / 20); u <= Math.floor((s.x + 160) / 20); u++) for (let v = Math.floor((s.z - 160) / 20); v <= Math.floor((s.z + 160) / 20); v++) { const l = SR.cell.get(u + ',' + v); if (l) for (const p of l) { if (p[5] || p[4] < s.hw - 1.2) continue; const mx = (p[0] + p[2]) / 2 - s.x, mz = (p[1] + p[3]) / 2 - s.z, al = Math.abs(mx * s.ux + mz * s.uz), lt = Math.abs(mx * s.uz - mz * s.ux), L = Math.hypot(p[2] - p[0], p[3] - p[1]) || 1; if (al > 158 || lt > 4 + al * al / 900 || Math.abs((p[2] - p[0]) / L * s.ux + (p[3] - p[1]) / L * s.uz) < 0.85) continue;
          const t = Math.max(0, Math.min(1, (al - 28) / 130)), f = 1 - t * t * (3 - 2 * t); const k = u + ',' + v; let q = TRN.get(k); if (!q) TRN.set(k, q = []); q.push([p[0], p[1], p[2], p[3], p[4], f, s.y]); n++; for (const o of [-25, 25]) for (const w of [-25, 25]) ck.add(Math.floor((p[0] + o) / CH) + ',' + Math.floor((p[1] + w) / CH)); } } }
    if (String(n) !== vecchi) { old.forEach(k => ck.add(k)); ck.forEach(k => pzS.add(k)); pzRun(); } return n; }
  function terrainY(x, z) { let y = terrainY0(x, z); if (pzH.size) y = Math.min(y, pzMax(x, z)); if (TRN.size) { const nr = nearRoad(x, z, 9.5); if (!nr || BR[nr.k]) y = trnY(x, z, y); } return y; }
  function terrainY0(x, z) {
    const h = demH(LAT(z), LON(x)), sea = isSea(x, z, h), lb = LB(x, z); let base = h == null ? null : (sea ? Math.min(h, -3) - (bias || 0) - e0 : (hs => hs == null ? h : hs)(demS(LAT(z), LON(x))) - lb - e0);
    if (base != null && !sea) { const pm = plainAt(Math.floor(x / CH), Math.floor(z / CH)); if (pm != null) { const cap = pm - lb - e0 + 1.5; if (base > cap) base = cap + (base - cap) * 0.08; } if (base < seaY() + 0.3) base = seaY() + 0.3; }   // la terra non va mai sotto il mare
    if (sea && base != null && base < seaY() + 1.2) { const dB = nearBuilding(x, z, 45); if (dB < 45) { const land = seaY() + 1.2, t = Math.max(0, Math.min(1, (dB - 25) / 20)); base = land + (Math.max(base, seaY() - 3) - land) * t * t * (3 - 2 * t); } }
    if (base != null) { if (!sea) base = waPad(x, z, pzPad(x, z, base)); base = monPad(x, z, base); }
    const nr = nearRoad(x, z, 40);
    if (!nr) return base == null ? fallbackY(x, z) : base;
    const flat = (nr.r < ROAD_W / 2 + 12 ? roadMinY(x, z, ROAD_W / 2 + 12, nr.y) : nr.y) - 0.35; if (base == null) return flat;
    if (BR[nr.k]) return Math.min(base, flat - 1.5);        // ponte: sotto resta la valle (o il fiume)
    if (nr.r < 9.5) return flat;                 // fascia piatta: copre anche i triangoli del terreno a cavallo della strada
    const t = Math.min(1, (nr.r - 9.5) / 28.5), s = t * t * (3 - 2 * t);
    return flat + (base - flat) * s;
  }
  const seaY = () => -(bias || 0) - e0;   // quota del mare nel mondo 3D

  // ===== OPENFREEMAP (19/12/2026): tessere vettoriali di OpenStreetMap (gratis, senza chiave, file statici) =====
  // case (con altezza), boschi, frutteti, vigneti, laghi e MARE (poligoni «ocean»). Overpass resta solo come riserva e per siepi/piazze.
  let VTL = null; const VTZ = 14, OZ = 10;
  async function vtLib() { if (VTL) return VTL; VTL = (async () => {
      const tj = await fetch('https://tiles.openfreemap.org/planet').then(r => r.json());
      const VectorTile = (await import('https://cdn.jsdelivr.net/npm/@mapbox/vector-tile@2.0.3/+esm')).VectorTile;
      const Pbf = (await import('https://cdn.jsdelivr.net/npm/pbf@4.0.1/+esm')).default;
      return { url: tj.tiles[0], VectorTile, Pbf }; })(); try { return await VTL; } catch (e) { VTL = null; throw e; } }
  async function vtTile(z, x, y) { const L = await vtLib(); const r = await fetch(L.url.replace('{z}', z).replace('{x}', x).replace('{y}', y));
    if (!r.ok) throw new Error('tessera ' + r.status); return new L.VectorTile(new L.Pbf(await r.arrayBuffer())); }
  // anelli di un oggetto della tessera in coordinate del mondo 3D: [[poligono = [anello esterno, buchi…]], …]
  function vtPolys(f, z, x, y) { const g = f.toGeoJSON(x, y, z).geometry; if (!g) return [];
    const one = rings => rings.map(R => R.map(c => [X(c[0]), Z(c[1])]));
    return g.type === 'Polygon' ? [one(g.coordinates)] : g.type === 'MultiPolygon' ? g.coordinates.map(one) : []; }
  // --- mare: poligoni ocean delle tessere z10 attorno al percorso ---
  const ocean = new Map();   // 'x,y' z10 → [{a,b,c,d,R}] anelli con riquadro
  let oceanOK = false;
  const ocean14 = new Map();   // mare preciso dalle tessere z14 lungo la strada
  function oceanAt(x, z) { const lo = LON(x), la = LAT(z), k14 = Math.floor(lon2tx(lo, VTZ)) + ',' + Math.floor(lat2ty(la, VTZ)), L14 = ocean14.get(k14), k = Math.floor(lon2tx(lo, OZ)) + ',' + Math.floor(lat2ty(la, OZ)); if (L14 === undefined && nearRoute(x, z, 900)) return undefined;   // vicino alla strada solo la tessera precisa (la z10 è troppo grossolana: allagava il centro di Cervia)
    const L = L14 !== undefined ? L14 : ocean.get(k); if (L === undefined) return undefined;
    let ins = false; for (const r of L) { if (x < r.a || x > r.b || z < r.c || z > r.d) continue; if (pip(x, z, r.R)) ins = !ins; } return ins; }
  function isSea(x, z, h) {
    if (h == null) return false;
    { const nr = nearRoad(x, z, 26); if (nr && nr.r < 25) return false; }   // si pedala sempre sulla terra
    const o = oceanAt(x, z);
    if (o === undefined) return h < -4 && !nearRoute(x, z, 400);   // tessera del mare non ancora arrivata: la bonifica (0…−3 m) resta terra
    return o;
  }
  async function loadOcean() {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < RX.length; i += 50) { a = Math.min(a, RX[i]); b = Math.max(b, RX[i]); c = Math.min(c, RZ[i]); d = Math.max(d, RZ[i]); }
    const M = 42000, x0 = Math.floor(lon2tx(LON(a - M), OZ)), x1 = Math.floor(lon2tx(LON(b + M), OZ)), y0 = Math.floor(lat2ty(LAT(c - M), OZ)), y1 = Math.floor(lat2ty(LAT(d + M), OZ)), jobs = [];
    for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) jobs.push((async () => { const vt = await vtTile(OZ, tx, ty); const L = [], W = vt.layers.water;
      if (W) for (let i = 0; i < W.length; i++) { const f = W.feature(i); if (f.properties.class !== 'ocean') continue;
        vtPolys(f, OZ, tx, ty).forEach(P => P.forEach(R => { let ra = 1e9, rb = -1e9, rc = 1e9, rd = -1e9; R.forEach(p => { ra = Math.min(ra, p[0]); rb = Math.max(rb, p[0]); rc = Math.min(rc, p[1]); rd = Math.max(rd, p[1]); }); L.push({ a: ra, b: rb, c: rc, d: rd, R }); })); }
      ocean.set(tx + ',' + ty, L); })().catch(e => log('3D: mare non caricato per una tessera (' + e.message + ')')));
    await Promise.all(jobs); oceanOK = true; window.__MARE = ocean.size;
    log(`3D: mare da OpenFreeMap (${ocean.size} tessere)`);
    let rf = 0; [...chunks.keys()].forEach(k => { const ch = chunks.get(k); if (ch && !ch.pending && seaNow(ch.ci, ch.cj) !== !!ch.sea) { dropChunk(k); rf++; } });
    horAt = null; if (rf) plan(true);
  }
  // vicino al mare (entro ~3 km): niente fiori a chiazze sul lungomare, per celle di 250 m
  const nsC = new Map();
  function nearSea(x, z) { const k = Math.floor(x / 250) + ',' + Math.floor(z / 250); if (nsC.has(k)) return nsC.get(k); let r = false, all = true;
    for (const R of [0, 1000, 2000, 3000]) for (let a = 0; a < 8 && !r; a++) { const xx = x + Math.cos(a * 0.785) * R, zz = z + Math.sin(a * 0.785) * R, o = oceanAt(xx, zz);
      if (o === undefined) { all = false; const h = demH(LAT(zz), LON(xx)); if (h != null && h < -4) r = true; } else if (o) r = true; }
    if (all || r) nsC.set(k, r); return r; }
  // --- case, boschi, frutteti, vigneti, laghi da una tessera z14 → stessi oggetti di Overpass ---
  const vtDone = new Set(); let vtId = 9e15;
  async function vtLoadTile(tx, ty, touched) { const vt = await vtTile(VTZ, tx, ty);
    const near = (P, R) => { for (let i = 0; i < P.length; i += Math.max(1, Math.floor(P.length / 12))) if (nearRoute(P[i][0], P[i][1], R)) return true; return false; };
    const way = (P, tags) => osmElement({ type: 'way', id: ++vtId, geometry: P.map(p => ({ lat: LAT(p[1]), lon: LON(p[0]) })), tags }, touched);
    // 19/12 sera: chiese dai punti «place_of_worship» di OpenFreeMap (prima solo da Overpass): la casa che contiene il punto diventa chiesa
    const PW = []; try { const PO = vt.layers.poi; if (PO) for (let i = 0; i < PO.length; i++) { const f = PO.feature(i); if (f.properties.class !== 'place_of_worship') continue; const g = f.toGeoJSON(tx, ty, VTZ).geometry; if (g && g.type === 'Point') PW.push([X(g.coordinates[0]), Z(g.coordinates[1])]); } } catch (e) {}
    const B = vt.layers.building; if (B) for (let i = 0; i < B.length; i++) { await yld(); const f = B.feature(i), rh = f.properties.render_height;
      vtPolys(f, VTZ, tx, ty).forEach(P => { const R = P[0]; if (R.length < 4) return; let cx = 0, cz = 0; R.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= R.length; cz /= R.length;
        const isCh = PW.length && PW.some(p => Math.abs(p[0] - cx) < 60 && Math.abs(p[1] - cz) < 60 && pip(p[0], p[1], R));
        if (!nearRoute(cx, cz, 220)) { if (nearRoute(cx, cz, 800)) farAdd(R, cx, cz, isCh ? Math.max(rh || 0, 14) : rh, touched); return; } const tg = { building: isCh ? 'church' : 'yes' }; if (rh && rh !== 5) tg.height = String(rh); way(R, tg); }); }
    // piazze e zone pedonali (poligoni del livello transportation)
    try { const TRp = vt.layers.transportation; if (TRp) for (let i = 0; i < TRp.length; i++) { await yld(); const f = TRp.feature(i); if (f.type !== 3) continue; vtPolys(f, VTZ, tx, ty).forEach(P => { if (P[0].length > 3 && near(P[0], 220)) way(P[0], { highway: 'pedestrian', area: 'yes' }); }); } } catch (e) {}
    const LC = vt.layers.landcover; if (LC) for (let i = 0; i < LC.length; i++) { await yld(); const f = LC.feature(i), c = f.properties.class, sc = f.properties.subclass;
      const tg = c === 'wood' ? { natural: 'wood' } : sc === 'orchard' ? { landuse: 'orchard' } : sc === 'vineyard' ? { landuse: 'vineyard' } : null; if (!tg) continue;
      vtPolys(f, VTZ, tx, ty).forEach(P => { if (near(P[0], 450)) way(P[0], tg); }); }
    const O14 = [], ring = R => { let ra = 1e9, rb = -1e9, rc = 1e9, rd = -1e9; R.forEach(p => { ra = Math.min(ra, p[0]); rb = Math.max(rb, p[0]); rc = Math.min(rc, p[1]); rd = Math.max(rd, p[1]); }); return { a: ra, b: rb, c: rc, d: rd, R }; };
    let nu = 0; const LU = vt.layers.landuse; if (LU) for (let i = 0; i < LU.length; i++) { await yld(); const f = LU.feature(i); if (!/^(residential|commercial|retail|industrial)$/.test(f.properties.class)) continue;
      vtPolys(f, VTZ, tx, ty).forEach(P => { const r = ring(P[0]); if (r.b - r.a < 3) return; for (let i2 = Math.floor(r.a / 250); i2 <= Math.floor(r.b / 250); i2++) for (let j2 = Math.floor(r.c / 250); j2 <= Math.floor(r.d / 250); j2++) { const kk = i2 + ',' + j2; let l = urbH.get(kk); if (!l) urbH.set(kk, l = []); l.push(r); } nu++; }); }
    const WA = vt.layers.water; if (WA) for (let i = 0; i < WA.length; i++) { await yld(); const f = WA.feature(i), c = f.properties.class; if (c === 'ocean') { vtPolys(f, VTZ, tx, ty).forEach(P => P.forEach(R => O14.push(ring(R)))); continue; } if (c === 'swimming_pool') continue;
      vtPolys(f, VTZ, tx, ty).forEach(P => { if (near(P[0], 900)) way(P[0], { natural: 'water' }); }); }
    try { srAddTile(vt, tx, ty, touched); } catch (e) { log('3D strade laterali: ' + e.message); }
    try { const PL = vt.layers.place; if (PL) for (let i = 0; i < PL.length; i++) { const f = PL.feature(i), pr = f.properties; if (!/^(city|town|village|suburb|hamlet)$/.test(pr.class)) continue; const nm = pr['name:it'] || pr.name; if (!nm) continue;   // 22/12: nomi per i cartelli di inizio/fine paese
      const g = f.toGeoJSON(tx, ty, VTZ).geometry; if (!g || g.type !== 'Point') continue; const x = X(g.coordinates[0]), z = Z(g.coordinates[1]); if (!nearRoute(x, z, 3000) || JX.pl.some(q => q.n === nm && Math.hypot(q.x - x, q.z - z) < 500)) continue; JX.pl.push({ x, z, n: nm, c: pr.class }); jxSoon(); } } catch (e) {}
    try { const PO = vt.layers.poi; if (PO) for (let i = 0; i < PO.length; i++) { const f = PO.feature(i); if (f.properties.class !== 'fuel') continue; const g = f.toGeoJSON(tx, ty, VTZ).geometry; if (g && g.type === 'Point') fuelAdd(X(g.coordinates[0]), Z(g.coordinates[1])); } } catch (e) {}
    vtAfter(tx, ty, O14, nu);
  }
  // dopo una tessera z14: mare preciso (rifaccio i pezzi di costa lì sotto) e zone urbane (erba rifatta)
  const urbH = new Map(), vtRedo = new Set();
  function seaNow(ci, cj) { const x0 = ci * CH, z0 = cj * CH; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const xx = x0 + i * CH / 8, zz = z0 + j * CH / 8; if (isSea(xx, zz, demH(LAT(zz), LON(xx)))) return true; } return false; }
  function urbanAt(x, z) { const l = urbH.get(Math.floor(x / 250) + ',' + Math.floor(z / 250)); if (!l) return false; for (const r of l) if (x >= r.a && x <= r.b && z >= r.c && z <= r.d && pip(x, z, r.R)) return true; return false; }
  function vtAfter__(tx, ty, O14, nu) { const k = tx + ',' + ty, had = ocean.size > 0; ocean14.set(k, O14); nsC.clear();
    const n = 2 ** VTZ, lonA = tx / n * 360 - 180, lonB = (tx + 1) / n * 360 - 180, latA = Math.atan(Math.sinh(Math.PI * (1 - 2 * ty / n))) * 180 / Math.PI, latB = Math.atan(Math.sinh(Math.PI * (1 - 2 * (ty + 1) / n))) * 180 / Math.PI;
    const xa = X(lonA), xb = X(lonB), za = Z(latA), zb = Z(latB); let rf = 0;
    [...chunks.keys()].forEach(kc => { const ch = chunks.get(kc); if (kc.endsWith('…')) { const [ci, cj] = kc.slice(0, -1).split(',').map(Number), x0 = ci * CH, z0 = cj * CH; if (!(x0 > xb || x0 + CH < xa || z0 > zb || z0 + CH < za)) vtRedo.add(kc.slice(0, -1)); return; }   // in costruzione: lo rifaccio appena finito
      if (!ch || ch.pending) return; const x0 = ch.ci * CH, z0 = ch.cj * CH; if (x0 > xb || x0 + CH < xa || z0 > zb || z0 + CH < za) return;
      if (seaNow(ch.ci, ch.cj) !== !!ch.sea) { dropChunk(kc); rf++; } });   // rifaccio solo se il mare nel pezzo cambia davvero (prima sparivano pezzi di continuo)
    if (rf) plan(true);
    if (nu) { grassP.forEach(im => { if (im) { sc.remove(im); im.dispose && im.dispose(); } }); grassP.clear();   // l'erba si rifà senza i quartieri
      chunks.forEach(ch => { if (!ch || ch.pending || !ch.near || !ch.mesh || ch.urbT) return; const x0 = ch.ci * CH, z0 = ch.cj * CH; if (x0 > xb || x0 + CH < xa || z0 > zb || z0 + CH < za) return; if (urbFrac(x0, z0) <= 0.35) return; ch.urbT = 1;
        chunkTexture(x0, z0, SAT_NEAR, 1024).then(t => { if (!t) return; const m = ch.mesh.material; if (m.map) m.map.dispose(); m.map = t; if (m.userData.urb) m.userData.urb.value = t.urb; m.color.set(0xffffff); m.needsUpdate = true; }); }); }
  }
  function urbFrac(x0, z0) { let n = 0; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) if (urbanAt(x0 + (i + 0.5) * CH / 6, z0 + (j + 0.5) * CH / 6)) n++; return n / 36; }
  async function vtSeg(sg, touched) { const T2 = new Set();
    for (let i = sg.a; i <= sg.b; i += 15) for (const [dx, dz] of [[0, 0], [900, 0], [-900, 0], [0, 900], [0, -900]]) { const lo = LON(RX[i] + dx), la = LAT(RZ[i] + dz); T2.add(Math.floor(lon2tx(lo, VTZ)) + ',' + Math.floor(lat2ty(la, VTZ))); }
    const todo = [...T2].filter(k => !vtDone.has(k)); let ok = true;
    for (let q = 0; q < todo.length; q += 6) await Promise.all(todo.slice(q, q + 6).map(async k => { const [tx, ty] = k.split(',').map(Number);
      try { await vtLoadTile(tx, ty, touched); vtDone.add(k); } catch (e) { ok = false; log('3D: tessera OpenFreeMap ' + k + ' non arrivata (' + e.message + ')'); } }));
    return ok; }
  // quota più bassa della strada in un pezzo di terreno (il mare non deve mai coprirla)
  function roadMinChunk(x0, z0) { let m = Infinity; for (let i = Math.floor((x0 - 20) / HCC); i <= Math.floor((x0 + CH + 20) / HCC); i++) for (let j = Math.floor((z0 - 20) / HCC); j <= Math.floor((z0 + CH + 20) / HCC); j++) { const l = hashC.get(i + ',' + j); if (l) for (const k of l) if (RX[k] > x0 - 20 && RX[k] < x0 + CH + 20 && RZ[k] > z0 - 20 && RZ[k] < z0 + CH + 20) m = Math.min(m, RY[k]); } return m; }
  // pianura bassa (pezzo di 500 m con quote tutte sotto 35 m e meno di 30 m di dislivello): il terreno non sale oltre 1,5 m sopra il punto più basso
  const plainMap = new Map();
  function plainAt(ci, cj) { const k = ci + ',' + cj; if (plainMap.has(k)) return plainMap.get(k); const x0 = ci * CH, z0 = cj * CH; let mn = 1e9, mx = -1e9;
    for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) { const xx = x0 + i * CH / 8, zz = z0 + j * CH / 8, h = demH(LAT(zz), LON(xx)); if (h == null) return null; if (h < 0.5 || oceanAt(xx, zz)) continue; mn = Math.min(mn, h); mx = Math.max(mx, h); }   // solo terraferma (niente spiaggia né mare)
    const v = mn < 1e9 && mx < 35 && mx - mn < 30 ? mn : null; plainMap.set(k, v); return v; }
  // case vicine (celle di 50 m): servono a capire che sulla costa lì c'è terra anche se le altitudini dicono mare
  const bldHash = new Map();
  function nearBuilding(x, z, maxR) { const cx = Math.floor(x / 50), cz = Math.floor(z / 50); let best = 1e9;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = bldHash.get((cx + i) + ',' + (cz + j)); if (!l) continue;
      for (const b of l) { const d = Math.hypot(b[0] - x, b[1] - z) - b[2]; if (d < best) best = d; } }
    return Math.max(0, best); }
  // quota più bassa della strada lì vicino (incroci e ripassaggi): il terreno non deve mai coprirla
  function roadMinY(x, z, R, y) { const cx = Math.floor(x / HC), cz = Math.floor(z / HC); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = hash.get((cx + a) + ',' + (cz + b)); if (l) for (const k of l) if (RY[k] < y && (RX[k] - x) ** 2 + (RZ[k] - z) ** 2 < R * R) y = RY[k]; } return y; }
  function fallbackY(x, z) { const nr = nearRoad(x, z, 600); return nr ? nr.y - 0.25 : 0; }

  // ---------- foto satellitari sul terreno ----------
  const sat = new Map();
  function satImg(z, tx, ty) { const k = z + '/' + tx + '/' + ty; if (sat.has(k)) return sat.get(k);
    const p = new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null);
      im.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`; });
    sat.set(k, p); if (sat.size > 220) sat.delete(sat.keys().next().value); return p; }   // 25/12/2026: al massimo 220 riquadri tenuti (prima si accumulavano per tutto il giro)
  async function chunkTexture(x0, z0, zoom, size) {
    const la0 = LAT(z0), la1 = LAT(z0 + CH), lo0 = LON(x0), lo1 = LON(x0 + CH);
    const gx0 = lon2tx(lo0, zoom) * 256, gx1 = lon2tx(lo1, zoom) * 256, gy0 = lat2ty(la0, zoom) * 256, gy1 = lat2ty(la1, zoom) * 256;
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.fillStyle = '#6f7d4e'; g.fillRect(0, 0, size, size);
    const sx = size / (gx1 - gx0), sy = size / (gy1 - gy0), L = [];
    for (let tx = Math.floor(gx0 / 256); tx <= Math.floor(gx1 / 256); tx++) for (let ty = Math.floor(gy0 / 256); ty <= Math.floor(gy1 / 256); ty++)
      L.push(satImg(zoom, tx, ty).then(im => { if (im) g.drawImage(im, (tx * 256 - gx0) * sx, (ty * 256 - gy0) * sy, 256 * sx + 0.6, 256 * sy + 0.6); }));
    await Promise.all(L); g.filter = urbFrac(x0, z0) > 0.35 ? 'saturate(0.3) sepia(0.18) contrast(0.9) brightness(1.4)' : 'saturate(1.25) contrast(1.08) brightness(1.03)'; g.drawImage(c, 0, 0); g.filter = 'none';
    try { g.getImageData(0, 0, 1, 1); } catch (e) { return null; } // tessere senza permesso CORS: niente foto
    const t = new T.CanvasTexture(c); t.anisotropy = Math.min(4, rd.capabilities.getMaxAnisotropy()); t.encoding = T.sRGBEncoding; t.urb = urbFrac(x0, z0) > 0.35 ? 1 : 0; return t;
  }

  // ---------- un pezzo di terreno ----------
  async function buildChunk(ci, cj) {
    const x0 = ci * CH, z0 = cj * CH, near = nearRoute(x0 + CH / 2, z0 + CH / 2, 650);
    await demFor(x0, z0, x0 + CH, z0 + CH);
    if (bias == null) computeBias(); await lbReady();
    const n = near ? 81 : 11, st = CH / (n - 1), V = n * n;
    const pos = new Float32Array((V + 4 * n) * 3), uv = new Float32Array((V + 4 * n) * 2), idx = [];
    for (let j = 0; j < n; j++) { if (j % 10 === 9) await new Promise(r => setTimeout(r, 0)); for (let i = 0; i < n; i++) { const k = j * n + i, x = x0 + i * st, z = z0 + j * st;
      pos[k * 3] = x; pos[k * 3 + 1] = terrainY(x, z); pos[k * 3 + 2] = z; uv[k * 2] = i / (n - 1); uv[k * 2 + 1] = 1 - j / (n - 1); } }
    const _tb = performance.now();
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
    // bordi verso il basso (niente fessure tra pezzi con dettaglio diverso)
    const edges = [[...Array(n).keys()].map(i => i), [...Array(n).keys()].map(i => (n - 1) * n + i), [...Array(n).keys()].map(j => j * n), [...Array(n).keys()].map(j => j * n + n - 1)];
    let s = V; edges.forEach((E, e) => { const b0 = s; E.forEach(k => { pos[s * 3] = pos[k * 3]; pos[s * 3 + 1] = pos[k * 3 + 1] - 12; pos[s * 3 + 2] = pos[k * 3 + 2]; uv[s * 2] = uv[k * 2]; uv[s * 2 + 1] = uv[k * 2 + 1]; s++; });
      for (let q = 0; q < n - 1; q++) { const a = E[q], b = E[q + 1], c = b0 + q, d = b0 + q + 1; if (e === 0 || e === 3) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); } });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const mat = new T.MeshLambertMaterial({ color: 0x7d8c55, side: T.DoubleSide }); detailize(mat);
    const mesh = new T.Mesh(geo, mat); mesh.receiveShadow = true; const grp = new T.Group(); grp.add(mesh); sc.add(grp);
    const ch = { grp, mesh, near, ci, cj, deco: false }; chunks.set(ci + ',' + cj, ch);
    // mare: piano d'acqua a quota 0 se nel pezzo c'è terreno sotto 0,5 m
    let sea = false; for (let j = 0; j < 9 && !sea; j++) for (let i = 0; i < 9; i++) { const xx = x0 + i * CH / 8, zz = z0 + j * CH / 8, h = demH(LAT(zz), LON(xx)); if (h != null && h < 0) ch.lowLand = true; if (isSea(xx, zz, h)) { sea = true; break; } }
    // 19/12: acqua solo sui quadretti di 15 m dove c'è davvero mare (prima un piano su tutto il pezzo allagava la città), sempre sotto la strada
    if (sea) { const N = 32, st2 = CH / N, yW = Math.min(seaY(), roadMinChunk(x0, z0) - 0.8), S = [];
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const xx = x0 + i * st2, zz = z0 + j * st2; S.push(isSea(xx, zz, demH(LAT(zz), LON(xx))) ? 1 : 0); }
      const WP = [], WU = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; if (!(S[a] || S[a + 1] || S[a + N + 1] || S[a + N + 2])) continue;
        const xa = x0 + i * st2, za = z0 + j * st2, xb = xa + st2, zb = za + st2; WP.push(xa, yW, za, xa, yW, zb, xb, yW, za, xb, yW, za, xa, yW, zb, xb, yW, zb);
        WU.push(i / N, j / N, i / N, (j + 1) / N, (i + 1) / N, j / N, (i + 1) / N, j / N, i / N, (j + 1) / N, (i + 1) / N, (j + 1) / N); }
      if (WP.length) { const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(WP, 3)); wg.setAttribute('uv', new T.Float32BufferAttribute(WU, 2)); wg.computeVertexNormals();
        const w = new T.Mesh(wg, waterMat()); w.receiveShadow = true; grp.add(w); } }
    ch.sea = sea; ch.seaNear = sea || [[-1500, 0], [1500, 0], [0, -1500], [0, 1500], [-1000, -1000], [1000, 1000], [-1000, 1000], [1000, -1000]].some(([dx, dz]) => { const h = demH(LAT(z0 + CH / 2 + dz), LON(x0 + CH / 2 + dx)); return isSea(x0 + CH / 2 + dx, z0 + CH / 2 + dz, h); });
    if (near) roadside(ch, x0, z0);
    chunkTexture(x0, z0, near ? SAT_NEAR : SAT_FAR, near ? 1024 : 256).then(t => { if (!t || !chunks.has(ci + ',' + cj)) return; mat.map = t; mat.userData.urb.value = t.urb; mat.color.set(0xffffff); mat.needsUpdate = true; });
    if (near) decoQ.add(ch);
    pf('pezzo di terreno', performance.now() - _tb);
    return ch;
  }
  // bordo strada di questo pezzo: paletti ogni 50 m e guardrail dove il terreno scende ripido o nelle curve in collina
  function roadside(ch, x0, z0) {
    const idx = []; for (let i = 0; i < RX.length; i++) if (!DUP[i] && !BR[i] && RX[i] >= x0 && RX[i] < x0 + CH && RZ[i] >= z0 && RZ[i] < z0 + CH) idx.push(i);
    if (!idx.length) return;
    const posts = [], rails = []; let w = ROAD_W / 2;
    const dirAt = i => { const a = Math.max(0, i - 2), b = Math.min(RX.length - 1, i + 2); let dx = RX[b] - RX[a], dz = RZ[b] - RZ[a]; const L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };
    idx.forEach(i => { w = hwOf(i); const [dx, dz] = dirAt(i), nx = -dz, nz = dx;
      [-1, 1].forEach(sd => { const ox = RX[i] + nx * sd * (w + 9), oz = RZ[i] + nz * sd * (w + 9), h = demH(LAT(oz), LON(ox));
        const drop = h != null && (h - LB(ox, oz) - e0) < RY[i] - 2.5;
        if (drop && !onSide(RX[i] + nx * sd * (w + 0.5), RZ[i] + nz * sd * (w + 0.5), 0.5)) rails.push([i, sd]);
        else if (Math.round(RD[i]) % 50 < 3 && offRoad(RX[i] + nx * sd * (w + 0.7), RZ[i] + nz * sd * (w + 0.7), 0.4) && !JX.rings.some(r => Math.hypot(RX[i] + nx * sd * (w + 0.7) - r.cx, RZ[i] + nz * sd * (w + 0.7) - r.cz) < r.R + 3.5)) posts.push([RX[i] + nx * sd * (w + 0.7), RY[i], RZ[i] + nz * sd * (w + 0.7), i, sd]); }); });
    const m = new T.Matrix4(), q = new T.Quaternion();
    if (posts.length) { const pw = new T.InstancedMesh(new T.BoxGeometry(0.11, 1.0, 0.11), new T.MeshLambertMaterial({ color: 0xf2f2ee }), posts.length), pb = new T.InstancedMesh(new T.BoxGeometry(0.115, 0.22, 0.115), new T.MeshLambertMaterial({ color: 0x1a1a1a }), posts.length);
      posts.forEach((p, k) => { m.compose(new T.Vector3(p[0], p[1] + 0.45, p[2]), q, new T.Vector3(1, 1, 1)); pw.setMatrixAt(k, m); m.compose(new T.Vector3(p[0], p[1] + 0.85, p[2]), q, new T.Vector3(1, 1, 1)); pb.setMatrixAt(k, m); });
      pw.castShadow = true; pw.userData.posts = pb.userData.posts = posts; ch.grp.add(pw, pb); }
    if (rails.length) { // nastro metallico tra campioni vicini dello stesso lato
      const P = [], set = new Set(rails.map(r => r[0] + ':' + r[1])), rp = [];
      rails.forEach(([i, sd]) => { if (!set.has((i + 1) + ':' + sd)) return; const a = [i, i + 1].map(k => { w = hwOf(k); const [dx, dz] = dirAt(k); return [RX[k] - dz * sd * (w + 0.5), RY[k], RZ[k] + dx * sd * (w + 0.5)]; });
        const [p, r] = a; P.push(p[0], p[1] + 0.45, p[2], r[0], r[1] + 0.45, r[2], r[0], r[1] + 0.78, r[2], p[0], p[1] + 0.45, p[2], r[0], r[1] + 0.78, r[2], p[0], p[1] + 0.78, p[2]);
        if (Math.round(RD[i]) % 4 < 3) rp.push(p); });
      if (P.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
        const rm = new T.Mesh(g, new T.MeshPhongMaterial({ color: 0xb9bec2, specular: 0x888888, shininess: 40, side: T.DoubleSide })); rm.castShadow = true; ch.grp.add(rm); }
      if (rp.length) { const pm = new T.InstancedMesh(new T.BoxGeometry(0.09, 0.8, 0.09), new T.MeshLambertMaterial({ color: 0x8e9396 }), rp.length);
        rp.forEach((p, k) => { m.compose(new T.Vector3(p[0], p[1] + 0.4, p[2]), q, new T.Vector3(1, 1, 1)); pm.setMatrixAt(k, m); }); ch.grp.add(pm); } }
  }
  // 25/12/2026: si libera solo ciò che nessun altro usa (alberi, pali e materiali in comune restano: prima si cancellavano e si ricaricavano a ogni pezzo tolto, con uno scatto)
  // e si liberano anche i gruppi di oggetti ripetuti (InstancedMesh), che prima restavano nella scheda grafica.
  function dropChunk(k) { const ch = chunks.get(k); if (!ch) return; chunks.delete(k); if (!ch.grp) return; sc.remove(ch.grp); const G = new Set(), M = new Set();
    const vedi = o => { if (o.geometry) G.add(o.geometry); if (o.material) [].concat(o.material).forEach(m => { M.add(m); if (m.map) M.add(m.map); }); if (o.customDepthMaterial) M.add(o.customDepthMaterial); }; sc.traverse(vedi);
    ch.grp.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !G.has(o.geometry)) o.geometry.dispose();
      if (o.material) [].concat(o.material).forEach(m => { if (M.has(m)) return; if (m.map && !M.has(m.map)) m.map.dispose(); m.dispose(); }); }); }
  function computeBias() { // differenza media tra altitudine della traccia e quella del terreno, dove c'è
    const L = []; for (let i = 0; i < RX.length; i += 10) { const h = demH(LAT(RZ[i]), LON(RX[i])); if (h != null) L.push(h - e0 - RY[i]); if (L.length > 300) break; }
    if (L.length < 5) return; L.sort((a, b) => a - b); bias = L[L.length >> 1]; log('3D: altitudine del terreno allineata alla traccia (' + bias.toFixed(1) + ' m)'); }

  // ---------- case, boschi, noccioleti (OpenStreetMap) ----------
  const geoCrown = () => new T.IcosahedronGeometry(1, 1), geoTrunk = () => new T.CylinderGeometry(0.12, 0.18, 1, 6);
  // forme degli alberi: f(scala) → altezza tronco, centro chioma, scala chioma; hsl(caso) → colore
  const TREE = {
    lat: { geo: geoCrown, f: s => ({ tH: 3.5 * s, cy: 3.5 * s + 2.5 * s, sx: 2.8 * s, sy: 2.9 * s }), hsl: c => [0.27 + c * 0.06, 0.45, 0.18 + c * 0.07] },
    pop: { geo: geoCrown, f: s => ({ tH: 3 * s, cy: 3 * s + 6 * s, sx: 1.3 * s, sy: 6.5 * s }), hsl: c => [0.22 + c * 0.04, 0.4, 0.26 + c * 0.05] },
    cyp: { geo: geoCrown, f: s => ({ tH: 0.8 * s, cy: 0.8 * s + 5 * s, sx: 0.9 * s, sy: 5.3 * s }), hsl: c => [0.3, 0.4, 0.13 + c * 0.04] },
    orch: { geo: geoCrown, f: s => ({ tH: 1.0 * s, cy: 1.0 * s + 1.1 * s, sx: 1.7 * s, sy: 1.2 * s }), hsl: c => [0.24 + c * 0.04, 0.45, 0.28 + c * 0.06] },
    con: { geo: () => new T.ConeGeometry(1, 1, 8), f: s => ({ tH: 1.2 * s, cy: 1.2 * s + 6 * s, sx: 2.3 * s, sy: 12 * s }), hsl: c => [0.36 + c * 0.04, 0.35, 0.14 + c * 0.05] },
    pine: { geo: geoCrown, f: s => ({ tH: 7 * s, cy: 7 * s + 1.4 * s, sx: 3.6 * s, sy: 1.5 * s }), hsl: c => [0.25 + c * 0.04, 0.35, 0.2 + c * 0.05] },
    palm: { geo: () => new T.ConeGeometry(1, 1, 7, 1, true), f: s => ({ tH: 6.5 * s, cy: 6.5 * s + 0.3 * s, sx: 2.6 * s, sy: -0.9 * s }), hsl: c => [0.22 + c * 0.03, 0.5, 0.25] },
  };
  // acqua: blu con riflessi, la trama si muove piano (onde)
  let _water = null;
  let _pz = null;
  function piazzaMat() { if (_pz) return _pz; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#6f6763'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) for (let x = (y / 16 % 2) * 8; x < 264; x += 16) { const v = Math.random() * 40 - 20; g.fillStyle = 'rgb(' + (150 + v | 0) + ',' + (128 + v * 0.8 | 0) + ',' + (118 + v * 0.7 | 0) + ')'; g.beginPath(); g.ellipse(x, y + 8, 7, 6.5, 0, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(230,225,215,.7)'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 250);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 8;
    return _pz = new T.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); }
  function waterMat() { if (_water) return _water; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#2f6f97'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { const l = 120 + Math.random() * 110 | 0; g.fillStyle = `rgba(${l},${l + 20},${l + 35},${0.08 + Math.random() * 0.18})`; g.fillRect(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 18, 1.5); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(30, 30); t.encoding = T.sRGBEncoding;
    return _water = new T.MeshPhongMaterial({ map: t, color: 0xffffff, specular: 0x9fc4e0, shininess: 70, transparent: true, opacity: 0.94 }); }
  function pip(px, pz, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > pz) !== (b[1] > pz) && px < (b[0] - a[0]) * (pz - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function bucket(x, z) { const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); let b = decoBy.get(k); if (!b) decoBy.set(k, b = { trees: [], bld: [] }); return b; }
  // a tratti di ~6 km (prima quello dove sei, poi quelli avanti), con più server e nuovi tentativi; risposte tenute in cache nel browser
  const OSM_SRV = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
  const seenOSM = new Set(); let osmSegs = [], osmBusy = false, nb = 0, nt = 0;
  async function osmFetch(q) {
    let cache = null; try { cache = await caches.open('cicloapp-osm'); } catch (e) {}
    const key = 'https://cicloapp.osm/' + encodeURIComponent(q);
    if (cache) { try { const h = await cache.match(key); if (h) return await h.json(); } catch (e) {} }
    for (let round = 0; round < 4; round++) {
      for (const url of OSM_SRV) {
        try { const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
          if (!r.ok) continue; const t = await r.text(); if (t[0] !== '{') continue; const j = JSON.parse(t); if (j.remark && /error/i.test(j.remark) && !(j.elements || []).length) continue;
          if (cache) { try { await cache.put(key, new Response(t, { headers: { 'Content-Type': 'application/json' } })); } catch (e) {} }
          return j; } catch (e) {} }
      await new Promise(r => setTimeout(r, 8000 * (round + 1)));
    }
    return null;
  }
  function osmPlan() { // tratti di percorso, ordinati partendo da dove sei
    if (!osmSegs.length) { const L = 2000; for (let i = 0; i < RX.length; i += L) osmSegs.push({ a: i, b: Math.min(RX.length - 1, i + L), done: false }); }
  }
  let osmX3 = Promise.resolve();
  async function loadOSM() {
    osmPlan(); if (osmBusy) return; osmBusy = true;
    try {
      for (;;) {
        // tratto più vicino alla bici non ancora caricato (prima avanti, poi indietro)
        let cur = 0, bd = 1e18; for (let i = 0; i < RX.length; i += 20) { const dx = RX[i] - C3.pos.x, dz = RZ[i] - C3.pos.z, q = dx * dx + dz * dz; if (q < bd) { bd = q; cur = i; } }
        const todo = osmSegs.filter(s => !s.done); if (!todo.length) break;
        todo.sort((s1, s2) => { const f = s => s.b < cur ? (cur - s.b) * 3 : Math.max(0, s.a - cur); return f(s1) - f(s2); });
        const sg = todo[0]; sg.done = true;
        const step = Math.max(1, Math.floor((sg.b - sg.a) / 150)), pts = [];
        for (let i = sg.a; i <= sg.b; i += step) pts.push(LAT(RZ[i]).toFixed(5) + ',' + LON(RX[i]).toFixed(5));
        const line = pts.join(',');
        const q = `[out:json][timeout:60];(way["building"](around:220,${line});way["landuse"~"^(forest|orchard)$"](around:450,${line});way["natural"="wood"](around:450,${line});way["natural"="water"](around:900,${line});way["waterway"="riverbank"](around:900,${line}););out geom;`;
        if (!nb && !nt) status('Carico case e boschi…');
        const touched = new Set();
        const vtOK = await vtSeg(sg, touched);   // OpenFreeMap: case, boschi, frutteti, vigneti, laghi
        if (!vtOK) { // riserva: Overpass come prima
          const j = await osmFetch(q);
          if (!j) { log('3D: case non arrivate per un tratto (riprovo più tardi)'); sg.done = false; status(''); setTimeout(() => { osmBusy = false; loadOSM(); }, 30000); return; }
          for (const el of j.elements || []) { await yld(); if (seenOSM.has(el.id)) continue; seenOSM.add(el.id); osmElement(el, touched); } }
        // siepi (e vigneti se si usa Overpass) in sottofondo: se Overpass è giù, il paese c'è lo stesso
        { const q2 = vtOK ? `[out:json][timeout:60];way["barrier"="hedge"](around:60,${line});out geom;` : `[out:json][timeout:60];(way["landuse"="vineyard"](around:450,${line});way["barrier"="hedge"](around:60,${line}););out geom;`;
          osmX3 = osmX3.then(async () => { const j2 = await osmFetch(q2); if (!j2) return; const t2 = new Set();
            for (const el of j2.elements || []) { if (seenOSM.has(el.id)) continue; seenOSM.add(el.id); osmElement(el, t2); }
            t2.forEach(k => { const ch = chunks.get(k); if (ch && !ch.sea && ch.near) decoQ.add(ch); }); }).catch(() => {}); }
        // piazze (e, solo con Overpass, edifici fatti di più pezzi): in coda, senza fermare il caricamento delle case
        { const q3 = `[out:json][timeout:60];(${vtOK ? '' : `relation["building"](around:220,${line});`}way["highway"="pedestrian"]["area"="yes"](around:220,${line});way["place"="square"](around:220,${line});relation["place"="square"](around:220,${line});relation["highway"="pedestrian"](around:220,${line}););out geom;`;
          osmX3 = osmX3.then(async () => { const j3 = await osmFetch(q3); if (!j3) return; const t3 = new Set();
            for (const el of j3.elements || []) { const k = el.type[0] + el.id; if (seenOSM.has(k)) continue; seenOSM.add(k); osmElement(el, t3); }
            t3.forEach(k => { const ch = chunks.get(k); if (ch && !ch.sea && ch.near) decoQ.add(ch); }); }).catch(() => {}); }
        { const q4 = `[out:json][timeout:60];(node["highway"="traffic_signals"](around:18,${line});node["amenity"="fuel"](around:70,${line});way["amenity"="fuel"](around:70,${line}););out center;`;
          osmX3 = osmX3.then(async () => { const j4 = await osmFetch(q4); if (!j4) return;
            for (const el of j4.elements || []) { const la = el.lat != null ? el.lat : el.center && el.center.lat, lo = el.lon != null ? el.lon : el.center && el.center.lon; if (la == null) continue;
              const tg = el.tags || {}; if (tg.highway === 'traffic_signals') semAdd(X(lo), Z(la)); else if (tg.amenity === 'fuel') fuelAdd(X(lo), Z(la)); } }).catch(() => {}); }
        status('');
        let rebuilt = 0;
        touched.forEach(k => { const ch = chunks.get(k); if (!ch) return; if (ch.sea) { dropChunk(k); rebuilt++; } else if (ch.near) decoQ.add(ch); });
        if (rebuilt) plan(true);
      }
      log(`3D: OpenStreetMap completo, ${nb} case, ${nt} alberi`);
    } finally { osmBusy = false; }
  }
  function osmElement(el, touched) {
    if (el.type === 'relation' && el.members) { el.members.filter(m => m.role === 'outer' && m.geometry && m.geometry.length > 2).forEach(m => osmElement({ type: 'way', id: el.id, geometry: m.geometry, tags: el.tags }, touched)); return; }   // edifici fatti di più pezzi (chiese, palazzi grandi)
    if (!el.geometry || el.geometry.length < 3) return;
    const P = el.geometry.map(g => [X(g.lon), Z(g.lat)]), tg = el.tags || {};
    if (tg.building) { let cx = 0, cz = 0; P.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= P.length; cz /= P.length;
      const lv = parseFloat(tg['building:levels']) || (tg.building === 'garage' || tg.building === 'shed' || tg.building === 'roof' ? 1 : 2), h = parseFloat(tg.height) || lv * 3 + 0.5;
      const _ch = /^(church|chapel|cathedral)$/.test(tg.building) || tg.amenity === 'place_of_worship'; bucket(cx, cz).bld.push({ P, cx, cz, h: _ch ? Math.max(h, 11) : h, lv: parseFloat(tg['building:levels']) || 0, ty: _ch ? 'church' : tg.building, farm: !_ch && /farm|barn|shed|greenhouse|agricultural/.test(tg.building) });
      { let rr = 0; P.forEach(p => { rr = Math.max(rr, Math.hypot(p[0] - cx, p[1] - cz)); }); const hk = Math.floor(cx / 50) + ',' + Math.floor(cz / 50); let l = bldHash.get(hk); if (!l) bldHash.set(hk, l = []); l.push([cx, cz, rr, P]); } touched.add(Math.floor(cx / CH) + ',' + Math.floor(cz / CH)); nb++; return; }
    if (tg.place === 'square' || (tg.highway === 'pedestrian' && (tg.area === 'yes' || el.type === 'way' && P.length > 3 && P[0][0] === P[P.length - 1][0] && P[0][1] === P[P.length - 1][1]))) { let cx = 0, cz = 0; P.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= P.length; cz /= P.length;   // piazze
      const bk = bucket(cx, cz); (bk.piazze = bk.piazze || []).push({ P, cx, cz, pz: pzAdd(P, cx, cz) }); touched.add(Math.floor(cx / CH) + ',' + Math.floor(cz / CH)); return; }
    if (tg.natural === 'water' || tg.waterway === 'riverbank') { let cx = 0, cz = 0; P.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= P.length; cz /= P.length;
      // l'acqua si aggancia al punto della riva più vicino alla strada (prima al centro: di un fiume lungo il centro è lontano e l'acqua non si disegnava)
      let lx = cx, lz = cz, ld = 1e9; for (const R of [120, 300, 700, 1200]) { P.forEach(p => { const nr = nearRoad(p[0], p[1], R); if (nr && nr.r < ld) { ld = nr.r; lx = p[0]; lz = p[1]; } }); if (ld < 1e9) break; }
      bucket(lx, lz).lakes = (bucket(lx, lz).lakes || []).concat([{ P, wa: waAdd(P) }]); touched.add(Math.floor(lx / CH) + ',' + Math.floor(lz / CH)); return; }
    if (tg.barrier === 'hedge') { for (let k = 0; k < P.length - 1; k++) { const a = P[k], c = P[k + 1], L = Math.hypot(c[0] - a[0], c[1] - a[1]); for (let s = 0; s < L; s += 1.1) { const x = a[0] + (c[0] - a[0]) * s / L, z = a[1] + (c[1] - a[1]) * s / L, nr = nearRoad(x, z, 60);
        if (nr && nr.r < ROAD_W / 2 + 1.5) continue; const bk = bucket(x, z); (bk.hedge = bk.hedge || []).push({ x, z, c: hsh(x * 0.37 + z) }); touched.add(Math.floor(x / CH) + ',' + Math.floor(z / CH)); } } return; }
    if (tg.landuse === 'vineyard') { const ob = obb(P.slice(0, -1).length > 2 ? P.slice(0, -1) : P), co = Math.cos(ob.ang), si = Math.sin(ob.ang);
      for (let w = -ob.Wd / 2 + 1.2; w < ob.Wd / 2; w += 2.6) for (let u = -ob.L / 2 + 0.6; u < ob.L / 2; u += 1.1) { const x = ob.cx + u * co - w * si, z = ob.cz + u * si + w * co;
        if (!pip(x, z, P)) continue; const nr = nearRoad(x, z, 400); if (!nr || nr.r < ROAD_W / 2 + 2.5) continue; const bk = bucket(x, z); bk.vines = bk.vines || []; if (bk.vines.length > 9000) continue;
        bk.vines.push({ x, z, a: ob.ang, c: hsh(x + z * 1.3), post: Math.abs(u / 5.5 - Math.round(u / 5.5)) < 0.1 }); touched.add(Math.floor(x / CH) + ',' + Math.floor(z / CH)); }
      return; }
    const orch = tg.landuse === 'orchard', sp = orch ? 6 : 13, needle = /needle/.test(tg.leaf_type || '');
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; P.forEach(p => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); });
    let seed = (el.id % 9973) + 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let x = a; x <= b; x += sp) for (let z = c; z <= d; z += sp) {
      const px = x + (orch ? 0 : (rnd() - 0.5) * sp * 0.8), pz = z + (orch ? 0 : (rnd() - 0.5) * sp * 0.8);
      if (!pip(px, pz, P)) continue; if (!orch && rnd() < 0.3) continue; const nr = nearRoad(px, pz, 400); if (!nr || nr.r < ROAD_W / 2 + 3) continue;
      const bk = bucket(px, pz); if (bk.trees.length > 2500) continue; bk.trees.push({ x: px, z: pz, o: orch, n: needle, s: 0.8 + rnd() * 0.45, c: rnd() }); nt++;
      touched.add(Math.floor(px / CH) + ',' + Math.floor(pz / CH)); }
  }
  function* addDecoG(ch) {
    roadsideFigo(ch); yield; const b = decoBy.get(ch.ci + ',' + ch.cj); if (!b) return; ch.deco = true;
    const OLD = ch.decoObjs || [], NEW = []; ch._NEW = NEW; // i nuovi si mettono tutti insieme alla fine, al posto dei vecchi
    if (b.trees.length) {
      // tipo di albero secondo il posto: noccioli (frutteti), abeti (sopra 1100 m o aghifoglie), pini e qualche palma vicino al mare, latifoglie con pioppi e cipressi in pianura
      const by = {}; b.trees.forEach(t => { const h = demH(LAT(t.z), LON(t.x)); if (h != null && h < 0.3) return; if (inTown(t.x, t.z)) return; if (monLib(t.x, t.z)) return; if (onSide(t.x, t.z, 1.2) || !offRoad(t.x, t.z, 0.7)) return; let k;
        if (t.o) k = 'orch'; else if (t.n || (h != null && h > 1100)) k = 'con';
        else if (ch.seaNear && h != null && h < 220) k = t.c < 0.12 && h < 25 ? 'palm' : 'pine';
        else k = t.c < 0.07 ? 'cyp' : t.c < 0.15 ? 'pop' : 'lat';
        (by[k] = by[k] || []).push(t); });
      const m = new T.Matrix4(), q = new T.Quaternion(), col = new T.Color(), all = [];
      Object.keys(by).forEach(k => { const L = by[k], cr = new T.InstancedMesh(treeGeo(k), leafMat(k), L.length); if (k !== 'palm') cr.customDepthMaterial = leafDepth(k); cr.frustumCulled = false;
        L.forEach((t, i) => { const y = terrainY(t.x, t.z), f = TREE[k].f(t.s); all.push([t.x, y, t.z, f.tH, t.s]);
          m.compose(new T.Vector3(t.x, y + f.cy, t.z), q, new T.Vector3(f.sx, f.sy, f.sx)); cr.setMatrixAt(i, m); col.setHSL(...TREE[k].hsl(t.c)); if (k !== 'palm') col.multiplyScalar(1.7); cr.setColorAt(i, col); });
        cr.castShadow = true; NEW.push(cr);
        if (k !== 'palm') { cr.userData.hi = true; const lo = new T.InstancedMesh(loGeo(k), leafMat(k), L.length); lo.instanceMatrix.array.set(cr.instanceMatrix.array); if (cr.instanceColor) lo.instanceColor = new T.InstancedBufferAttribute(cr.instanceColor.array.slice(), 3); lo.frustumCulled = false; lo.userData.lo = true; lo.visible = false; NEW.push(lo); } });
      const tr = new T.InstancedMesh(geoTrunk(), new T.MeshLambertMaterial({ color: 0x5a4330 }), all.length);
      all.forEach(([x, y, z, tH, s], i) => { m.compose(new T.Vector3(x, y + tH / 2, z), q, new T.Vector3(s, tH, s)); tr.setMatrixAt(i, m); });
      tr.castShadow = true; tr.frustumCulled = false; tr.userData.hi = true; NEW.push(tr);
    }
    yield;
    if (b.vines || b.hedge) { const m4 = new T.Matrix4(), q4 = new T.Quaternion(), e4 = new T.Euler(), col = new T.Color(), V = (b.vines || []).filter(v => offRoad(v.x, v.z, 1)), Hh = (b.hedge || []).filter(v => offRoad(v.x, v.z, 0.7)), S = shared();
      const all = V.map(v => [v.x, v.z, 0.75, 0.62, 0.95, v.c, 0.22]).concat(Hh.map(h => [h.x, h.z, 1.05, 0.95, 0.9, h.c, 0.27]));
      if (all.length) { const vm = new T.InstancedMesh(treeGeo('vine'), leafMat('vine'), all.length);
        all.forEach(([x, z, s, fy, yc, c, hue], i) => { const y = terrainY(x, z); e4.set(0, c * 6.28, 0); q4.setFromEuler(e4); m4.compose(new T.Vector3(x, y + yc * s, z), q4, new T.Vector3(s * 0.75, s * fy, s * 0.75)); vm.setMatrixAt(i, m4); col.setHSL(hue + c * 0.05, 0.45, 0.24 + c * 0.08); col.multiplyScalar(1.7); vm.setColorAt(i, col); });
        vm.castShadow = vm.receiveShadow = true; vm.customDepthMaterial = leafDepth('vine'); vm.frustumCulled = false; vm.userData.hi = true; NEW.push(vm); }
      const posts = V.filter(v => v.post); if (posts.length) { const pm = new T.InstancedMesh(S.fpost, S.wood, posts.length); posts.forEach((v, i) => { m4.compose(new T.Vector3(v.x, terrainY(v.x, v.z) + 0.75, v.z), q4.identity(), new T.Vector3(0.7, 1.35, 0.7)); pm.setMatrixAt(i, m4); }); pm.frustumCulled = false; pm.castShadow = true; NEW.push(pm); } }
    if (b.piazze) for (const Q of b.piazze) { (() => { // piazze: pavimento in porfido sul terreno, lampioni, panchine e qualche persona
      const pts = Q.P[0][0] === Q.P[Q.P.length - 1][0] && Q.P[0][1] === Q.P[Q.P.length - 1][1] ? Q.P.slice(0, -1) : Q.P; if (pts.length < 3) return;
      let tri; try { tri = T.ShapeUtils.triangulateShape(pts.map(p => new T.Vector2(p[0], p[1])), []); } catch (e) { return; } if (!tri.length) return;
      const pq = Q.pz && pzPlane(Q.pz), piY = (x, z) => pq ? pq.y + pq.A * (x - pq.x) + pq.B * (z - pq.z) + 0.08 : terrainY(x, z) + 0.06;
      const Pp = [], Uv = []; tri.forEach(t => [t[0], t[2], t[1]].forEach(k => { const [x, z] = pts[k]; Pp.push(x, piY(x, z), z); Uv.push(x / 4, z / 4); }));
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(Pp, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Uv, 2)); g.computeVertexNormals();
      const ms = new T.Mesh(g, piazzaMat()); ms.receiveShadow = true; NEW.push(ms);
      let a = 1e9, bb = -1e9, c = 1e9, d = -1e9; pts.forEach(p => { a = Math.min(a, p[0]); bb = Math.max(bb, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); });
      const S = shared(), lamps = [], benches = [], ppl = []; let seed = Math.floor(Q.cx * 7 + Q.cz * 13) % 9973 + 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const free = (x, z) => pip(x, z, pts) && offRoad(x, z, 0.8) && !onSide(x, z, 0.8) && nearBuilding(x, z, 4) > 1.2;
      const area = (bb - a) * (d - c), nL = Math.min(8, Math.max(1, Math.round(area / 400))), nB = Math.min(8, Math.round(area / 300)), nP = Math.min(30, Math.round(area / 70));
      for (let i = 0, t = 0; i < nL && t < 200; t++) { const x = a + rnd() * (bb - a), z = c + rnd() * (d - c); if (free(x, z)) { lamps.push([x, piY(x, z), z]); i++; } }
      for (let i = 0, t = 0; i < nB && t < 200; t++) { const x = a + rnd() * (bb - a), z = c + rnd() * (d - c); if (free(x, z)) { benches.push([x, piY(x, z), z, rnd() * 6.283]); i++; } }
      for (let i = 0, t = 0; i < nP && t < 300; t++) { const x = a + rnd() * (bb - a), z = c + rnd() * (d - c); if (free(x, z)) { ppl.push({ x, y: piY(x, z), z, a: rnd() * 6.283, wave: 0.08 }); i++; } }
      const m4 = new T.Matrix4(), q4 = new T.Quaternion(), one = new T.Vector3(1, 1, 1);
      if (lamps.length) { const pl = new T.InstancedMesh(S.pole, S.dark, lamps.length), hd = new T.InstancedMesh(S.head, S.lamp, lamps.length); lamps.forEach(([x, y, z], k) => { m4.compose(new T.Vector3(x, y + 3.25, z), q4.identity(), new T.Vector3(1, 0.7, 1)); pl.setMatrixAt(k, m4); m4.compose(new T.Vector3(x, y + 4.6, z), q4.identity(), new T.Vector3(1.4, 1.4, 0.8)); hd.setMatrixAt(k, m4); });
        [pl, hd].forEach(o => { o.castShadow = true; o.frustumCulled = false; NEW.push(o); }); }
      if (benches.length) { const bg = new T.BoxGeometry(1.8, 0.45, 0.5), bm = new T.InstancedMesh(bg, S.wood, benches.length), e4 = new T.Euler(); benches.forEach(([x, y, z, r], k) => { e4.set(0, r, 0); q4.setFromEuler(e4); m4.compose(new T.Vector3(x, y + 0.25, z), q4, one); bm.setMatrixAt(k, m4); }); bm.castShadow = true; bm.frustumCulled = false; NEW.push(bm); }
      if (ppl.length && VITA.ok) crowdMeshes(ppl).forEach(o => { NEW.push(o); });
    })(); yield; }
    if (b.lakes) b.lakes.forEach(L => { // laghi e fiumi larghi: superficie d'acqua alla quota più bassa della riva
      const pts = L.P[0][0] === L.P[L.P.length - 1][0] && L.P[0][1] === L.P[L.P.length - 1][1] ? L.P.slice(0, -1) : L.P; if (pts.length < 3) return;
      const y = waY(L.wa); if (y == null) return;
      const tri = T.ShapeUtils.triangulateShape(pts.map(p => new T.Vector2(p[0], p[1])), []), P = [];
      tri.forEach(t => [t[0], t[2], t[1]].forEach(k => P.push(pts[k][0], y + 0.15, pts[k][1])));
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
      const uv = []; for (let i = 0; i < P.length; i += 3) uv.push(P[i] / 12, P[i + 2] / 12); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      const w = new T.Mesh(g, waterMat()); w.receiveShadow = true; NEW.push(w); });
    yield;
    if (b.far && b.far.length) { try { farMesh(ch, b.far); } catch (e) { log('3D paesi: ' + e.message); } }
    yield;
    if (b.bld.length) {
      const W = { P: [], U: [], C: [] }, WS = [0, 1, 2, 3, 4, 5].map(() => ({ P: [], U: [], C: [] })), GS = [0, 1, 2].map(() => ({ P: [], U: [], C: [] })), R = { P: [], U: [], C: [] }, Gd = { P: [], U: [], C: [] }, Xd = { P: [], U: [], C: [] }, col = new T.Color();
      for (let bi = 0; bi < b.bld.length; bi++) { houseGeo(b.bld[bi], bi, W, R, col, Gd, Xd, WS, GS); if (bi % 10 === 9) yield; }
      for (const [G, m] of [[W, wallMat()], ...WS.map((G, k) => [G, wallMatS(k)]), ...GS.map((G, k) => [G, shopMat(k)]), [R, roofMat()], [Gd, groundMat()], [Xd, detailMat()]]) { if (!G.P.length) continue; const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(G.P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(G.U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(G.C, 3)); g.computeVertexNormals();
        const ms = new T.Mesh(g, m); ms.castShadow = ms.receiveShadow = true; NEW.push(ms); yield; }
    }
    ch._NEW = null;
    if (chunks.get(ch.ci + ',' + ch.cj) !== ch) { NEW.forEach(o => { if (o.geometry) o.geometry.dispose(); }); return; } // pezzo tolto intanto
    OLD.forEach(o => { ch.grp.remove(o); o.geometry.dispose(); o.material.dispose(); });
    NEW.forEach(o => ch.grp.add(o)); ch.decoObjs = NEW;
  }
  function addDeco(ch) { const g = addDecoG(ch); while (!g.next().done); }
  // rettangolo più piccolo che contiene la pianta (per muri dritti e tetto a due falde)
  function obb(P) { let best = null;
    for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length], ang = Math.atan2(c[1] - a[1], c[0] - a[0]), co = Math.cos(ang), si = Math.sin(ang);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { const u = p[0] * co + p[1] * si, w = -p[0] * si + p[1] * co; x0 = Math.min(x0, u); x1 = Math.max(x1, u); z0 = Math.min(z0, w); z1 = Math.max(z1, w); }
      const ar = (x1 - x0) * (z1 - z0); if (!best || ar < best.ar) best = { ar, ang, u: (x0 + x1) / 2, w: (z0 + z1) / 2, L: x1 - x0, Wd: z1 - z0 }; }
    if (best.Wd > best.L) { best.ang += Math.PI / 2; [best.L, best.Wd] = [best.Wd, best.L]; const u = best.u; best.u = -best.w; best.w = u; }
    const co = Math.cos(best.ang), si = Math.sin(best.ang); best.cx = best.u * co - best.w * si; best.cz = best.u * si + best.w * co; return best; }
  function roadThrough(o, co, si, hl, hw) { const R = Math.hypot(hl, hw) + ROAD_W, m = ROAD_W / 2 + 0.3;
    for (let a = Math.floor((o.cx - R) / HC); a <= Math.floor((o.cx + R) / HC); a++) for (let b = Math.floor((o.cz - R) / HC); b <= Math.floor((o.cz + R) / HC); b++) { const l = hash.get(a + ',' + b); if (l) for (const k of l) { const dx = RX[k] - o.cx, dz = RZ[k] - o.cz, u = dx * co + dz * si, w = -dx * si + dz * co; if (Math.abs(u) < hl + m && Math.abs(w) < hw + m) return true; } }
    return false; }
  // case di riviera (entro ~3 km dal mare): intonaci chiari, tetti piani, palazzine e hotel
  const RIVIERA = ['#f4f1ea', '#ece6d8', '#f6ecd6', '#e6edf0', '#f2dcc8', '#dde8e0', '#f7f2e4', '#efe3cf', '#e4e9ee', '#f3e7d9'];
  const PLASTER = ['#e8c15e', '#e39a72', '#d9844f', '#efe1c2', '#c76a52', '#f2d2a6', '#b5c2a0', '#e4cc92', '#d39a52', '#f3ede2', '#c4ab92', '#e7ad9b', '#dcb36a', '#cfd4c8', '#e9c9a3', '#b9785c'];
  function houseGeo(B, bi, W0, R, col, Gd0, Xd, WS, GS) { if (monNear(B.cx, B.cz)) return; if (!B._z) { B._z = 1; try { zpCasa(B); } catch (e) {} }
    const pts = B.P[0][0] === B.P[B.P.length - 1][0] && B.P[0][1] === B.P[B.P.length - 1][1] ? B.P.slice(0, -1) : B.P; if (pts.length < 3) return;
    const o = obb(pts); if (o.L < 2 || o.Wd < 2) return;
    const church = B.ty === 'church', big = o.ar > 700 && !church, co = Math.cos(o.ang), si = Math.sin(o.ang), hl = o.L / 2, hw = o.Wd / 2;
    const hb = hsh(B.cx * 0.137 + B.cz * 0.713), riv = !church && !B.farm && !big && nearSea(B.cx, B.cz), rivF = [2, 3, 4, 5, 3, 6, 4, 2, 7, 3][Math.floor(hb * 10) % 10], condo = !church && !big && (B.lv >= 4 || B.ty === 'apartments' || (riv && (B.h === 6.5 ? rivF : B.h / 2.9) >= 3.5)), sty = church ? 5 : B.farm ? 4 : condo ? 3 : hb < 0.4 ? 0 : hb < 0.68 ? 1 : 2;
    const W = WS && !big ? WS[sty] : W0, nR = nearRoad(o.cx, o.cz, 25), Gd = WS && !church && !B.farm && !big && !condo && nR && nR.r < 16 && hsh(hb * 31) < 0.3 ? GS[Math.floor(hsh(hb * 5) * 3)] : Gd0, wsp = condo ? 3.2 : church ? 4.5 : 2.6 + hsh(hb * 7) * 1.0;
    const at = (u, w) => [o.cx + u * co - w * si, o.cz + u * si + w * co];
    const cs = [at(-hl, -hw), at(hl, -hw), at(hl, hw), at(-hl, hw)];
    // niente case sopra la strada (OSM a volte le disegna a cavallo del bordo)
    if ([...cs, [o.cx, o.cz]].some(c => { const nr = nearRoad(c[0], c[1], 8); return nr && nr.r < ROAD_W / 2 + 0.3; })) return;
    if (roadThrough(o, co, si, hl, hw)) return;   // 19/12: anche se la strada taglia la casa a metà
    const base = Math.max(Math.min(...cs.map(c => terrainY(c[0], c[1]))) - 0.3, seaY() + 0.2), hW = big ? Math.max(5, Math.min(B.h, 9)) : riv && B.h === 6.5 ? rivF * 2.9 + 0.4 : Math.max(2.8, B.h - 0.5) * (B.h === 6.5 ? [0.62, 1, 1.25, 0.85, 1.5, 1, 0.75][bi % 7] : 1), top = base + 0.3 + hW;
    const pitch = riv ? 0.04 : big ? 0.12 : condo ? 0.28 : 0.5, ov = riv ? 0.2 : big ? 0.3 : 0.45, ridge = top + hw * pitch;
    const wc = new T.Color(B.wc ? B.wc : church ? '#efe2c8' : big ? '#c9c6bf' : B.farm ? '#f4ece2' : (riv ? RIVIERA[Math.floor(hb * 997) % RIVIERA.length] : PLASTER[Math.floor(hb * 997) % PLASTER.length])).convertSRGBToLinear(), rc = new T.Color(big ? '#8d8f90' : riv ? ['#b8b2a6', '#c9c3b8', '#a9a49b'][bi % 3] : ['#b9583a', '#a8492f', '#c47a52', '#9c5b44', '#b56a4a'][bi % 5]).multiplyScalar(0.9 + (bi % 4) * 0.05);
    const quad = (G, a, b, c, d, ua, va, ub, vb, cc) => { // a-b in basso, c-d in alto
      [[a, ua, va], [b, ub, va], [c, ub, vb], [a, ua, va], [c, ub, vb], [d, ua, vb]].forEach(([p, u, v]) => { G.P.push(p[0], p[1], p[2]); G.U.push(u, v); G.C.push(cc.r, cc.g, cc.b); }); };
    const small = !big && !B.farm && !church, gTop = base + 3.3, cc2 = new T.Color();
    // muri: piano terra con portone e finestra con inferriata, sopra una finestra ogni 3 m e un piano ogni 2,9 m
    for (let i = 0; i < 4; i++) { const p = cs[i], q = cs[(i + 1) % 4], len = Math.hypot(q[0] - p[0], q[1] - p[1]), nb = Math.max(1, Math.round(len / wsp)); col.copy(wc).multiplyScalar(0.86 + 0.14 * Math.abs(Math.cos(Math.atan2(q[1] - p[1], q[0] - p[0]) - 0.8)));
      if (small && top - gTop > 0.6) { quad(Gd, [p[0], base, p[1]], [q[0], base, q[1]], [q[0], gTop, q[1]], [p[0], gTop, p[1]], 0, 0, nb / 2, 1, col);
        quad(W, [p[0], gTop, p[1]], [q[0], gTop, q[1]], [q[0], top, q[1]], [p[0], top, p[1]], 0, 0, nb, (top - gTop) / 2.9, col); }
      else if (small) quad(Gd, [p[0], base, p[1]], [q[0], base, q[1]], [q[0], top, q[1]], [p[0], top, p[1]], 0, 0, nb / 2, (top - base) / 3.3, col);
      else quad(W, [p[0], base, p[1]], [q[0], base, q[1]], [q[0], top, q[1]], [p[0], top, p[1]], 0, 0, nb, church ? 1 : hW / 2.9, col);
      // balconi sui lati lunghi, a finestre alterne, su ogni piano sopra il terreno
      const floors = Math.floor((top - gTop) / 2.9 + 0.2);
      if (small && Xd && (i === 0 || i === 2) && floors > 0 && (condo || bi % 3 !== 0)) { const u = [(q[0] - p[0]) / len, (q[1] - p[1]) / len]; let n = [-u[1], u[0]]; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; if (n[0] * (mx - o.cx) + n[1] * (mz - o.cz) < 0) n = [-n[0], -n[1]];
        cc2.copy(wc).multiplyScalar(0.8); const iron = new T.Color('#2b2b2b');
        for (let f = 0; f < floors; f++) for (let k = condo ? 0 : 1; k < nb; k += condo ? 1 : 2) { const t = (k + 0.5) / nb, c = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], y = gTop + f * 2.9 + 0.06;
          addBox(Xd, [c[0] + n[0] * 0.45, c[1] + n[1] * 0.45], y, u, n, 1.7, 0.12, 0.9, cc2);
          addBox(Xd, [c[0] + n[0] * 0.88, c[1] + n[1] * 0.88], y + 0.95, u, n, 1.7, 0.05, 0.05, iron);
          for (let b = -0.8; b <= 0.81; b += 0.2) addBox(Xd, [c[0] + n[0] * 0.88 + u[0] * b, c[1] + n[1] * 0.88 + u[1] * b], y + 0.5, u, n, 0.03, 0.9, 0.03, iron);
          [-0.83, 0.83].forEach(b => addBox(Xd, [c[0] + n[0] * 0.45 + u[0] * b, c[1] + n[1] * 0.45 + u[1] * b], y + 0.95, u, n, 0.05, 0.05, 0.9, iron)); } }
    }
    if (church && Xd) { const s = Math.min(4.6, Math.max(3, hw * 1.1)), U = [co, si], N = [-si, co], c = at(hl - s / 2 - 0.2, hw + s / 2 - 0.4), th = top + 9 + hsh(hb * 3) * 6, cc = new T.Color().copy(wc).multiplyScalar(0.92), dk = new T.Color('#2a2622');
      addBox(Xd, c, base + (th - base) / 2, U, N, s, th - base, s, cc);
      [[U, N], [N, U]].forEach(([a, b]) => [-1, 1].forEach(sg => addBox(Xd, [c[0] + b[0] * sg * s / 2, c[1] + b[1] * sg * s / 2], th - 2.2, a, b, s * 0.45, 2.2, 0.14, dk)));
      addBox(Xd, c, th + 0.15, U, N, s + 0.4, 0.3, s + 0.4, cc);
      const ap = [c[0], th + 0.3 + s * 0.9, c[1]], q4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c[0] + U[0] * a * s / 2 + N[0] * b * s / 2, th + 0.3, c[1] + U[1] * a * s / 2 + N[1] * b * s / 2]);
      col.copy(rc); for (let k = 0; k < 4; k++) { const p = q4[k], q = q4[(k + 1) % 4]; R.P.push(p[0], p[1], p[2], q[0], q[1], q[2], ap[0], ap[1], ap[2]); R.U.push(0, 0, 1, 0, 0.5, 1); R.C.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b); } }
    // timpani sui lati corti
    [[cs[3], cs[0]], [cs[1], cs[2]]].forEach(([p, q]) => { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; col.copy(wc).multiplyScalar(0.9);
      [[p, 0, 0], [q, 1, 0], [m, 0.5, hw * pitch / 2.9]].forEach(([c, u, v], k) => { const y = k < 2 ? top : ridge; W.P.push(c[0], y, c[1]); W.U.push(0.05, 0.5); W.C.push(col.r, col.g, col.b); }); });
    // tetto a due falde, con la gronda che sporge
    const e = (u, w) => at(u, w), sl = Math.hypot(hw + ov, (hw + ov) * pitch);
    const r1 = e(-hl - ov, 0), r2 = e(hl + ov, 0), a1 = e(-hl - ov, -hw - ov), a2 = e(hl + ov, -hw - ov), b1 = e(-hl - ov, hw + ov), b2 = e(hl + ov, hw + ov), ye = top - ov * pitch;
    col.copy(rc); quad(R, [a1[0], ye, a1[1]], [a2[0], ye, a2[1]], [r2[0], ridge, r2[1]], [r1[0], ridge, r1[1]], 0, 0, (o.L + 2 * ov) / 1.2, sl / 0.45, col);
    col.copy(rc).multiplyScalar(0.82); quad(R, [b2[0], ye, b2[1]], [b1[0], ye, b1[1]], [r1[0], ridge, r1[1]], [r2[0], ridge, r2[1]], 0, 0, (o.L + 2 * ov) / 1.2, sl / 0.45, col);
    if (small && Xd) { const U = [co, si], N = [-si, co];
      // grondaie
      [-1, 1].forEach(s => addBox(Xd, at(0, s * (hw + ov)), ye - 0.06, U, N, o.L + 2 * ov, 0.12, 0.14, new T.Color('#7d5b46')));
      // comignolo
      const wq = hw * 0.25, cy = ridge - wq * pitch + 0.45; cc2.copy(wc).multiplyScalar(0.78);
      if (!riv) addBox(Xd, at(hl * (bi % 2 ? 0.45 : -0.35), wq), cy, U, N, 0.55, 1.7, 0.55, cc2);
      if (!riv) addBox(Xd, at(hl * (bi % 2 ? 0.45 : -0.35), wq), cy + 0.9, U, N, 0.8, 0.12, 0.8, new T.Color('#6e6a64')); }
  }
  let _wm = null, _rm = null;
  function wallMat() { if (_wm) return _wm; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 500; i++) { const v = 225 + Math.random() * 30 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
    g.fillStyle = '#4b5a46'; g.fillRect(34, 34, 12, 54); g.fillRect(82, 34, 12, 54);    // persiane verdi
    g.fillStyle = '#2d3439'; g.fillRect(46, 36, 36, 50);                                  // vetro
    g.fillStyle = '#f4f1ea'; g.fillRect(44, 86, 40, 5); g.fillRect(62, 36, 3, 50);         // davanzale e montante
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 120, 128, 8);                            // zoccolo/marcapiano
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    return _wm = new T.MeshLambertMaterial({ map: t, vertexColors: true, side: T.DoubleSide }); }
  // ---------- facciate diverse (19/12/2026): 0 persiane verdi, 1 persiane marroni, 2 cornici in pietra, 3 condominio, 4 mattoni (cascine), 5 chiesa ----------
  const _wms = [];
  function wallMatS(k) { if (_wms[k]) return _wms[k]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const noise = (n, a, b) => { for (let i = 0; i < n; i++) { const v = a + Math.random() * (b - a) | 0; g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); } };
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
    if (k === 4) { g.fillStyle = '#a4553a'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 8) for (let x = (y / 8 % 2) * 8; x < 128; x += 16) { const v = Math.random() * 30 - 15; g.fillStyle = 'rgb(' + (168 + v | 0) + ',' + (84 + v * .6 | 0) + ',' + (58 + v * .4 | 0) + ')'; g.fillRect(x + 1, y + 1, 14, 6); }
      g.fillStyle = '#e8e0d0'; g.fillRect(44, 40, 40, 4); g.fillStyle = '#5a3a24'; g.fillRect(46, 44, 36, 40); g.fillStyle = '#2b2f33'; g.fillRect(50, 48, 28, 32); g.fillStyle = '#5a3a24'; g.fillRect(63, 48, 2, 32); g.fillStyle = '#d8d0c0'; g.fillRect(44, 84, 40, 4); }
    else noise(600, 222, 255);
    if (k === 0 || k === 1) { g.fillStyle = k ? '#6b4a2e' : '#4b5a46'; g.fillRect(34, 34, 12, 54); g.fillRect(82, 34, 12, 54); g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 38; y < 86; y += 5) { g.fillRect(35, y, 10, 1); g.fillRect(83, y, 10, 1); }
      g.fillStyle = '#2d3439'; g.fillRect(46, 36, 36, 50); g.fillStyle = '#f4f1ea'; g.fillRect(44, 86, 40, 5); g.fillRect(62, 36, 3, 50); }
    if (k === 2) { g.fillStyle = '#e4ddd0'; g.fillRect(38, 26, 52, 70); g.fillStyle = '#d2c9b8'; g.beginPath(); g.moveTo(34, 28); g.lineTo(64, 14); g.lineTo(94, 28); g.closePath(); g.fill();
      g.fillStyle = '#8e989b'; g.fillRect(28, 32, 10, 58); g.fillRect(90, 32, 10, 58); g.fillStyle = '#2a3036'; g.fillRect(44, 32, 40, 58); g.fillStyle = '#ece6da'; g.fillRect(63, 32, 3, 58); g.fillRect(44, 58, 40, 2); g.fillRect(36, 92, 56, 6); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 118, 128, 6); }
    if (k === 3) { g.fillStyle = '#c9cccc'; g.fillRect(26, 26, 76, 10); g.fillStyle = '#d6d9da'; g.fillRect(26, 36, 76, 52); g.fillStyle = '#34404a'; g.fillRect(30, 40, 68, 44); g.fillStyle = '#b8bcbd'; g.fillRect(30, 40, 68, 16); g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 42; y < 56; y += 3) g.fillRect(30, y, 68, 1);
      g.fillStyle = '#d6d9da'; g.fillRect(63, 40, 3, 44); g.fillStyle = '#e2e2de'; g.fillRect(24, 88, 80, 4); }
    if (k === 5) { g.fillStyle = '#2b2a2c'; g.fillRect(52, 34, 24, 70); g.beginPath(); g.arc(64, 34, 12, Math.PI, 0); g.fill(); g.fillStyle = '#6d5f8a'; g.fillRect(55, 40, 18, 60); g.fillStyle = 'rgba(255,220,120,.35)'; g.fillRect(55, 40, 9, 60);
      g.fillStyle = '#ddd3bf'; g.fillRect(48, 104, 32, 4); g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(0, 0, 4, 128); g.fillRect(124, 0, 4, 128); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    return _wms[k] = new T.MeshLambertMaterial({ map: t, vertexColors: true, side: T.DoubleSide }); }
  const _shm = [];
  function shopMat(k) { if (_shm[k]) return _shm[k]; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), aw = ['#c8102e', '#2e7d4a', '#1f4fa8'][k], sg = ['#efe9dd', '#2b2b2b', '#efe9dd'][k];
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 700; i++) { const v = 222 + Math.random() * 33 | 0; g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(Math.random() * 256, Math.random() * 128, 2, 2); }
    // metà sinistra: negozio con vetrina e tenda
    g.fillStyle = '#3a3330'; g.fillRect(10, 40, 108, 80); g.fillStyle = '#9fb1bb'; g.fillRect(14, 44, 70, 70); g.fillStyle = 'rgba(255,214,150,.55)'; g.fillRect(14, 70, 70, 44);
    g.fillStyle = '#5a4a3c'; g.fillRect(90, 48, 24, 72); g.fillStyle = '#9fb1bb'; g.fillRect(94, 52, 16, 40);
    for (let s = 0; s < 9; s++) { g.fillStyle = s % 2 ? '#f4f1ea' : aw; g.beginPath(); g.moveTo(6 + s * 13, 18); g.lineTo(19 + s * 13, 18); g.lineTo(21 + s * 13, 38); g.lineTo(4 + s * 13, 38); g.closePath(); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(4, 38, 120, 3); g.fillStyle = sg; g.fillRect(8, 4, 112, 12); g.fillStyle = aw; g.fillRect(8, 14, 112, 2);
    // metà destra: portone di casa e finestra con inferriata
    g.fillStyle = '#e9e4da'; g.fillRect(166, 22, 52, 106); g.fillStyle = '#5b3a22'; g.fillRect(172, 30, 40, 98); g.beginPath(); g.arc(192, 30, 20, Math.PI, 0); g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(176, 40, 14, 36); g.fillRect(194, 40, 14, 36); g.fillRect(176, 84, 14, 36); g.fillRect(194, 84, 14, 36);
    g.fillStyle = 'rgba(95,88,80,.6)'; g.fillRect(0, 118, 256, 10);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    return _shm[k] = new T.MeshLambertMaterial({ map: t, vertexColors: true, side: T.DoubleSide }); }
  function roofMat() { if (_rm) return _rm; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 16) { g.fillStyle = 'rgba(70,20,10,.35)'; g.fillRect(0, y + 13, 64, 3); for (let x = (y / 16 % 2) * 8; x < 64; x += 16) { g.fillStyle = 'rgba(60,20,10,.25)'; g.fillRect(x, y, 2, 14); } }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    return _rm = new T.MeshLambertMaterial({ map: t, vertexColors: true, side: T.DoubleSide }); }

  // ---------- strada ----------
  // ---------- LARGHEZZA DELLA STRADA secondo il tipo (OpenFreeMap, livello transportation), 25/12/2026 ----------
  const ROADG = { pos: null, geo: null, st: [] };
  function nor(i) { const n = RX.length, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = RX[b] - RX[a], dz = RZ[b] - RZ[a], L = Math.hypot(dx, dz) || 1; return [-dz / L, dx / L]; }
  function roadFill() { const p = ROADG.pos; for (let i = 0; i < RX.length; i++) { const [nx, nz] = nor(i), w = hwOf(i), y = RY[i] + 0.04; let o = i * 18; for (const q of [-w, -w + 0.36, -0.18, 0.18, w - 0.36, w]) { p[o++] = RX[i] + nx * q; p[o++] = y; p[o++] = RZ[i] + nz * q; } } }
  function stripFill(p, sd) { for (let i = 0; i < RX.length; i++) { const [nx, nz] = nor(i), w = hwOf(i) * sd, v = (hwOf(i) + 3.5) * sd; p.set([RX[i] + nx * w, RY[i] - 0.02, RZ[i] + nz * w, RX[i] + nx * v, RY[i] - 0.24, RZ[i] + nz * v], i * 6); } }
  // larghezza (m) per tipo: superstrada 10,5 · statale 9 · provinciale 7,5 · comunale importante 6,5 · via 5,5 · stradine 4,5
  const HWC = { motorway: 11, trunk: 10.5, primary: 9, secondary: 7.5, tertiary: 6.5, minor: 5.5, service: 4.5, track: 4.5, path: 4.5 }, HWP = { service: 3, track: 4, path: 6 };
  const HT = [], HS = [], HB = []; let hwT = 0;   // tipo, bontà dell'aggancio, spazio fino alle case
  function hwTile(TR, tx, ty) { let n = 0; for (let q = 0; q < TR.length; q++) { const f = TR.feature(q), pr = f.properties, W = HWC[pr.class]; if (!W || f.type !== 2) continue; const ww = pr.ramp == 1 && W > 6.5 ? 6.5 : W, pen = HWP[pr.class] || 0, g = f.toGeoJSON(tx, ty, VTZ).geometry; if (!g) continue;
      for (const Ln of g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []) for (let k = 0; k + 1 < Ln.length; k++) { const ax = X(Ln[k][0]), az = Z(Ln[k][1]), bx = X(Ln[k + 1][0]), bz = Z(Ln[k + 1][1]), L = Math.hypot(bx - ax, bz - az); if (L < 0.2) continue; const ux = (bx - ax) / L, uz = (bz - az) / L;
        for (let i = Math.floor((Math.min(ax, bx) - 12) / HC); i <= Math.floor((Math.max(ax, bx) + 12) / HC); i++) for (let j = Math.floor((Math.min(az, bz) - 12) / HC); j <= Math.floor((Math.max(az, bz) + 12) / HC); j++) { const l = hash.get(i + ',' + j); if (l) for (const c of l) { const t = (RX[c] - ax) * ux + (RZ[c] - az) * uz; if (t < -2 || t > L + 2) continue; const d = Math.abs((RX[c] - ax) * uz - (RZ[c] - az) * ux) + pen; if (d > 12 || d >= (HS[c] === undefined ? 99 : HS[c])) continue; const [dx, dz] = segDir(c); if (Math.abs(ux * dx + uz * dz) < 0.8) continue; HS[c] = d; HT[c] = ww; n++; } } } }
    // spazio fino alle case, per i punti di questa tessera (la strada non entra mai nei muri)
    const m = 2 ** VTZ, xa = X(tx / m * 360 - 180) - 30, xb = X((tx + 1) / m * 360 - 180) + 30, la = v => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / m))) * 180 / Math.PI, za = Z(la(ty)) - 30, zb = Z(la(ty + 1)) + 30;
    for (let i = 0; i < RX.length; i++) if (RX[i] > xa && RX[i] < xb && RZ[i] > za && RZ[i] < zb) HB[i] = nearBldPoly(RX[i], RZ[i]) - 0.6;
    if (n) { clearTimeout(hwT); hwT = setTimeout(hwGo, 350); } }
  let hwB = false; function hwGo() { if (hwB) { clearTimeout(hwT); hwT = setTimeout(hwGo, 200); return; } hwB = true; hwApply().catch(e => log('3D larghezza strada: ' + e.message)).finally(() => { hwB = false; }); }
  async function hwApply() { const N = RX.length, A = new Float32Array(N), C = new Float32Array(N), B = new Float32Array(N); let last = -99, lv = ROAD_W;
    for (let i = 0; i < N; i++) { if (i % 500 === 499) await yld(); if (HT[i] !== undefined) { lv = HT[i]; last = i; } let v = i - last < 40 ? lv : ROAD_W; if (HT[i] === undefined && i - last >= 40) for (let k = 1; k < 40 && i + k < N; k++) if (HT[i + k] !== undefined) { v = HT[i + k]; break; }
      const a = Math.max(0, i - 170), b = Math.min(N - 1, i + 170); if (v > 6.5 && Math.abs(RY[b] - RY[a]) / ((b - a) * 3) > 0.04) v = 6.5;   // salite vere: anche le statali sono strette
      if (v > 7.5 && urbanAt(RX[i], RZ[i])) v = 7.5; A[i] = v / 2;
      let c = HB[i] === undefined ? 9 : HB[i]; if (ZP.on && i < ZP.i0 + 210) c = 0; C[i] = Math.max(ROAD_W / 2, c); }
    for (let i = 0; i < N; i++) { if (i % 300 === 299) await yld(); const L = []; for (let k = Math.max(0, i - 12); k <= Math.min(N - 1, i + 12); k += 2) L.push(A[k]); L.sort((p, q) => p - q); let c = 9; for (let k = Math.max(0, i - 8); k <= Math.min(N - 1, i + 8); k++) c = Math.min(c, C[k]); B[i] = Math.min(L[L.length >> 1], c); }   // via i cambi di un attimo, poi raccordo dolce
    let mv = 0; const ck = new Set(), gp = new Set(); let S = 0, n = 0; for (let k = 0; k <= Math.min(N - 1, 8); k++) { S += B[k]; n++; }
    for (let i = 0; i < N; i++) { const v = S / n; if (Math.abs(v - hwOf(i)) > 0.08) { mv++; ck.add(Math.floor(RX[i] / CH) + ',' + Math.floor(RZ[i] / CH)); gp.add(Math.floor(i / GP)); } HW[i] = v; if (i + 9 < N) { S += B[i + 9]; n++; } if (i - 8 >= 0) { S -= B[i - 8]; n--; } }
    if (!mv) return; if (ROADG.geo) { roadFill(); ROADG.geo.attributes.position.needsUpdate = true; ROADG.st.forEach(([g, p, sd]) => { stripFill(p, sd); g.attributes.position.needsUpdate = true; }); }
    ck.forEach(k => pzS.add(k)); pzRun(); POLE_C.clear(); if (gJob && gp.has(gJob.p)) gJob = null; gp.forEach(p => { const im = grassP.get(p); if (im) { sc.remove(im); im.dispose && im.dispose(); } grassP.delete(p); });
    if (JX.c.length || JX.rings.length) jxSoon(); if (SEG.sem.length || SEG.fuel.length) segSoon(); if (BR.some(Boolean)) { clearTimeout(BRG.t); BRG.t = setTimeout(brBuild, 300); }
    log('3D: larghezza della strada secondo il tipo (da ' + (2 * B.reduce((p, q) => Math.min(p, q), 99)).toFixed(1) + ' a ' + (2 * B.reduce((p, q) => Math.max(p, q), 0)).toFixed(1) + ' m)'); }
  function buildRoad() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d');
    g.fillStyle = '#46494c'; g.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 90; i++) { const v = 50 + Math.random() * 40 | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 2) + ',.2)'; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 1024, 10 + Math.random() * 40, 20 + Math.random() * 80, 0, 0, 7); g.fill(); }
    [70, 186].forEach(x => { const gr = g.createLinearGradient(x - 38, 0, x + 38, 0); gr.addColorStop(0, 'rgba(18,18,20,0)'); gr.addColorStop(.5, 'rgba(18,18,20,.25)'); gr.addColorStop(1, 'rgba(18,18,20,0)'); g.fillStyle = gr; g.fillRect(x - 38, 0, 76, 1024); });
    for (let i = 0; i < 24000; i++) { const v = 55 + Math.random() * 100 | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (.2 + Math.random() * .35) + ')'; g.fillRect(Math.random() * 256, Math.random() * 1024, 1 + Math.random(), 1 + Math.random()); }
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(28,29,31,.45)'; g.fillRect(30 + Math.random() * 170, Math.random() * 950, 20 + Math.random() * 50, 30 + Math.random() * 90); }
    g.strokeStyle = 'rgba(16,16,18,.6)'; g.lineWidth = 1; for (let i = 0; i < 16; i++) { let x = Math.random() * 256, y = Math.random() * 1024; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (Math.random() - .5) * 14; y += Math.random() * 14; g.lineTo(x, y); } g.stroke(); }
    const line = (x0, w, y0, y1) => { for (let y = y0; y < y1; y += 2) { g.fillStyle = 'rgba(238,238,230,' + (.55 + Math.random() * .4) + ')'; g.fillRect(x0 + Math.random() * .8, y, w, 2); } for (let i = 0; i < (y1 - y0) / 5; i++) { g.fillStyle = 'rgba(70,72,74,.65)'; g.fillRect(x0 + Math.random() * w, y0 + Math.random() * (y1 - y0), 2, 2); } };
    line(10, 7, 0, 1024); line(239, 7, 0, 1024); line(124, 7, 0, 440); // righe consumate
    const tex = new T.CanvasTexture(c); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = Math.min(8, rd.capabilities.getMaxAnisotropy()); tex.encoding = T.sRGBEncoding;
    // 6 punti per sezione: righe ai bordi e in mezzo sempre della stessa misura, si allarga solo l'asfalto
    const n = RX.length, pos = new Float32Array(n * 6 * 3), uv = new Float32Array(n * 6 * 2), idx = [];
    for (let i = 0; i < n; i++) { uv.set([0, RD[i] / 9, 0.08, RD[i] / 9, 0.46, RD[i] / 9, 0.54, RD[i] / 9, 0.92, RD[i] / 9, 1, RD[i] / 9], i * 12);
      if (i < n - 1 && !(DUP[i] && DUP[i + 1])) for (let c = 0; c < 5; c++) { const k = i * 6 + c; idx.push(k, k + 6, k + 1, k + 1, k + 6, k + 7); } }
    ROADG.pos = pos; ROADG.st = []; roadFill();
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); ROADG.geo = geo;
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ map: tex, normalMap: normalFrom(c, 3.5), roughness: 0.86, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide }));
    m.frustumCulled = false; m.receiveShadow = true; sc.add(m);
    // erba ai lati (3,5 m per parte), più nitida della foto satellitare
    const gc = document.createElement('canvas'); gc.width = gc.height = 256; const gg = gc.getContext('2d'); gg.fillStyle = '#58722f'; gg.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 70; i++) { gg.fillStyle = 'hsla(' + (68 + Math.random() * 28) + ',' + (35 + Math.random() * 18) + '%,' + (24 + Math.random() * 16) + '%,.35)'; gg.beginPath(); gg.ellipse(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 30, 8 + Math.random() * 30, 0, 0, 7); gg.fill(); }
    for (let i = 0; i < 11000; i++) { gg.fillStyle = 'hsl(' + (62 + Math.random() * 40) + ',' + (38 + Math.random() * 20) + '%,' + (16 + Math.random() * 32) + '%)'; gg.fillRect(Math.random() * 256, Math.random() * 256, 1, 2 + Math.random() * 5); }
    for (let i = 0; i < 250; i++) { gg.fillStyle = 'rgba(110,90,60,.5)'; gg.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
    for (let i = 0; i < 70; i++) { gg.fillStyle = Math.random() < .5 ? '#f2e36b' : '#f4f2ea'; gg.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
    const gt = new T.CanvasTexture(gc); gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.encoding = T.sRGBEncoding; gt.anisotropy = Math.min(8, rd.capabilities.getMaxAnisotropy());
    [-1, 1].forEach(sd => { const gp = new Float32Array(n * 2 * 3), gu = new Float32Array(n * 2 * 2), gi = [];
      for (let i = 0; i < n; i++) { gu.set([0, RD[i] / 3, 1.2, RD[i] / 3], i * 4);
        if (i < n - 1 && !(DUP[i] && DUP[i + 1])) { const k = i * 2; gi.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
      stripFill(gp, sd); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(gp, 3)); g.setAttribute('uv', new T.BufferAttribute(gu, 2)); g.setIndex(gi); g.computeVertexNormals(); ROADG.st.push([g, gp, sd]);
      const gmat = new T.MeshLambertMaterial({ map: gt, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
      gmat.onBeforeCompile = s => { s.uniforms.uAlt = SNOW; s.uniforms.dTex = { value: detailTex() }; s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        s.fragmentShader = 'uniform float uAlt; uniform sampler2D dTex; varying vec3 vWp;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float n1 = texture2D(dTex, vWp.xz * 0.31).r, n2 = texture2D(dTex, vWp.xz * 0.05).g; float sn = smoothstep(1950.0, 2550.0, vWp.y + uAlt + (n2 - 0.5) * 260.0) * (0.55 + 0.45 * smoothstep(0.05, 0.7, vUv.x)) * smoothstep(0.25, 0.55, n1 + 0.35);\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99) * (0.8 + 0.2 * n1), clamp(sn * 1.3, 0.0, 0.97)); }'); };
      gmat.customProgramCacheKey = () => 'bordoNeve';
      const gm = new T.Mesh(g, gmat); gm.frustumCulled = false; gm.receiveShadow = true; sc.add(gm); STRIPS.push(g); });
  }

  function normalFrom(c, k) { const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, o = document.createElement('canvas'); o.width = w; o.height = h; const og = o.getContext('2d'), im = og.createImageData(w, h), d = im.data;
    const L = (x, y) => s[((((y + h) % h) * w) + ((x + w) % w)) * 4];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (L(x + 1, y) - L(x - 1, y)) * k / 255, dy = (L(x, y + 1) - L(x, y - 1)) * k / 255, n = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4; d[i] = (-dx * n * .5 + .5) * 255; d[i + 1] = (dy * n * .5 + .5) * 255; d[i + 2] = n * 255; d[i + 3] = 255; }
    og.putImageData(im, 0, 0); const t = new T.CanvasTexture(o); t.wrapS = t.wrapT = T.RepeatWrapping; return t; }

  // ---------- cielo ----------
  function buildSky() {
    const sd = new T.Vector3(-160, 140, 90).normalize();
    const mat = new T.ShaderMaterial({ uniforms: { sunDir: { value: sd }, time: { value: 0 } }, depthWrite: false, side: T.BackSide, fog: false,
      vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform vec3 sunDir; uniform float time; varying vec3 vD;\nfloat h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}\nfloat fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n2(p);p*=2.03;a*=.5;}return v;}\nvoid main(){\n#include <logdepthbuf_fragment>\n vec3 d=normalize(vD); float y=max(d.y,0.); vec3 zen=vec3(.17,.40,.74), hor=vec3(.80,.866,.93); vec3 col=mix(hor,zen,pow(y,.5)); float s=max(dot(d,sunDir),0.); col+=vec3(1.,.86,.62)*pow(s,8.)*.22+vec3(1.,.96,.88)*pow(s,700.)*1.5;\n if(d.y>.005){ vec2 uv=d.xz/(d.y+.1)*1.4+vec2(time*.003,0.); float c=smoothstep(.5,.8,fb(uv))*smoothstep(0.,.2,d.y); vec3 cc=mix(vec3(.74,.77,.82),vec3(1.),smoothstep(.45,.85,fb(uv*1.7+3.)))*(.95+.12*s); col=mix(col,cc,c*.9);} if(d.y<0.) col=hor;\n gl_FragColor=linearToOutputTexel(vec4(pow(col,vec3(2.2)),1.));}'
    });
    const sky = new T.Mesh(new T.SphereGeometry(50000, 32, 16), mat); sky.renderOrder = -1; sky.frustumCulled = false; sH.add(sky); C3.sky = sky;
  }

  // ---------- orizzonte: colline e montagne fino a ~36 km, maglia di 600 m, colori dall'altitudine ----------
  let hor = null, horAt = null, horBusy = false;
  async function buildHorizon(cx, cz) {
    if (horBusy) return; horBusy = true; horAt = { x: cx, z: cz };
    const Z9 = 9, N = 121, SP = 600, H = (N - 1) * SP / 2;
    const a = Math.floor(lon2tx(LON(cx - H), Z9)), b = Math.floor(lon2tx(LON(cx + H), Z9)), c = Math.floor(lat2ty(LAT(cz - H), Z9)), d = Math.floor(lat2ty(LAT(cz + H), Z9)), L = [];
    for (let tx = a; tx <= b; tx++) for (let ty = c; ty <= d; ty++) L.push(demTile(tx, ty, Z9)); await Promise.all(L);
    const pos = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3), idx = [], cc = new T.Color();
    const C = [[-1, '#3d7297'], [0, '#3d7297'], [1.5, '#c9bf96'], [40, '#7f8f55'], [400, '#667a44'], [1100, '#566640'], [1800, '#7a7362'], [2500, '#9a9894'], [3000, '#f2f3f5']].map(([h, c]) => [h, new T.Color(c)]);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = cx - H + i * SP, z = cz - H + j * SP, h = demH(LAT(z), LON(x), Z9);
      const sea = isSea(x, z, h), hh = h == null ? 0 : (sea ? Math.min(h, -1) : Math.max(h, 1)); pos[k * 3] = x; pos[k * 3 + 1] = (sea ? seaY() - 4 : hh - (bias || 0) - e0) - 8; pos[k * 3 + 2] = z;
      let q = 0; while (q < C.length - 2 && hh > C[q + 1][0]) q++; const t = Math.max(0, Math.min(1, (hh - C[q][0]) / (C[q + 1][0] - C[q][0]))); cc.copy(C[q][1]).lerp(C[q + 1][1], t); col.set([cc.r, cc.g, cc.b], k * 3); }
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const p = j * N + i; idx.push(p, p + N, p + 1, p + 1, p + N, p + N + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true }));
    if (hor) { sH.remove(hor); hor.geometry.dispose(); hor.material.dispose(); } hor = m; sH.add(hor);
    // mare lontano: un piano grande a quota 0
    if (!C3.farSea) { C3.farSea = new T.Mesh(new T.PlaneGeometry(80000, 80000), new T.MeshLambertMaterial({ color: 0x3d7297 })); C3.farSea.rotation.x = -Math.PI / 2; sH.add(C3.farSea); }
    C3.farSea.position.set(cx, seaY() - 9.5, cz);   // sotto la pianura dell'orizzonte (8 m più giù), sopra il mare (12 m più giù)
    horBusy = false;
  }

  // ======== 3D FIGO (18/12/2026): effetti, erba 3D, terreno con dettaglio, alberi a foglie, siepi, vigneti, case da paese, arredo della strada ========
  const FX = { comp: null, time: { value: 0 }, t0: performance.now(), cw: 0, ch: 0 };
  // 25/12/2026: livello Leggero (deciso da Max): stesso mondo, disegno più povero. Si cambia al volo, senza ricostruire niente.
  let LEG = false; const LP = { pr: 0.75, min: 0.5, det: 420, alb: 1100, vista: 2300, erba: 0, ombre: 0, fx: 0 };
  C3.livello = q => { if (q !== undefined) { LEG = q === 'leggero'; if (sun) sun.castShadow = !LEG || !!LP.ombre; if (LEG && !LP.erba) { gJob = null; grassP.forEach(im => { if (im) { sc.remove(im); im.dispose(); } }); grassP.clear(); }
      if (rd) { FX.pr = LEG ? LP.pr : Math.min(1.3, devicePixelRatio || 1); rd.setPixelRatio(FX.pr); if (FX.comp && FX.comp.setPixelRatio) FX.comp.setPixelRatio(FX.pr); } if (rd && !LEG) figoFX(); FX.cw = 0; FX.ft = 0; FX.fc = 0; lodT = 0; } return LEG ? 'leggero' : 'pieno'; };
  C3.LP = LP;
  const J3 = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/';
  const hsh = n => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
  function loadJS(u) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = u; s.onload = res; s.onerror = () => rej(new Error('non carico ' + u)); document.head.appendChild(s); }); }
  // librerie degli effetti: scaricate solo quando si usa il 3D
  async function figoFX() { if (FX.car) return; FX.car = 1;
    try {
      for (const f of ['shaders/CopyShader.js', 'postprocessing/EffectComposer.js', 'postprocessing/ShaderPass.js', 'postprocessing/RenderPass.js', 'shaders/LuminosityHighPassShader.js', 'postprocessing/UnrealBloomPass.js', 'shaders/GammaCorrectionShader.js']) await loadJS(J3 + f);
      const r = cv.getBoundingClientRect(), pr = rd.getPixelRatio(), W = Math.max(2, r.width * pr | 0), H = Math.max(2, r.height * pr | 0);
      const rt = rd.capabilities.isWebGL2 ? new T.WebGLMultisampleRenderTarget(W, H, { format: T.RGBAFormat, samples: 4 }) : new T.WebGLRenderTarget(W, H, { format: T.RGBAFormat });
      const comp = new T.EffectComposer(rd, rt);
      const p1 = new T.RenderPass(sH, cam), p2 = new T.RenderPass(sc, cam); p2.clear = false; p2.clearDepth = true;
      const bloom = new T.UnrealBloomPass(new T.Vector2(W, H), 0.3, 0.5, 0.82);
      const grade = new T.ShaderPass({ uniforms: { tDiffuse: { value: null }, sat: { value: 1.08 }, vig: { value: 0.30 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform sampler2D tDiffuse; uniform float sat, vig; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(.2126,.7152,.0722)); c.rgb = mix(vec3(l), c.rgb, sat); vec2 d = vUv - .5; c.rgb *= 1. - vig * dot(d, d) * 2.2; gl_FragColor = c; }' });
      const gam = new T.ShaderPass(T.GammaCorrectionShader);
      [p1, p2, bloom, grade, gam].forEach(p => comp.addPass(p));
      comp.setSize(r.width, r.height); FX.cw = r.width; FX.ch = r.height;
      FX.comp = comp; FX.bloom = bloom; FX.grade = grade; log('3D: effetti attivi');
    } catch (e) { log('3D: effetti non attivi (' + e.message + ')'); FX.comp = null; }
  }
  // ---------- leggerezza: si disegna solo ciò che è davanti, alberi semplici da lontano, ombre solo vicino, risoluzione automatica ----------
  let lodT = 0; const _loGeo = {};
  function loGeo(k) { const s = k === 'con' ? 'cone' : 'sphere'; return _loGeo[s] || (_loGeo[s] = s === 'cone' ? new T.ConeGeometry(0.75, 1, 7, 1) : new T.IcosahedronGeometry(0.85, 1)); }
  function figoLOD() {
    if (!FX.fr) { FX.fr = new T.Frustum(); FX.pm = new T.Matrix4(); }
    cam.updateMatrixWorld(); FX.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); FX.fr.setFromProjectionMatrix(FX.pm);
    const now = performance.now(), doLod = now - lodT > 400; if (doLod) lodT = now;
    chunks.forEach(ch => { if (!ch.grp) return; if (!ch.box) ch.box = new T.Box3(new T.Vector3(ch.ci * CH, -1e4, ch.cj * CH), new T.Vector3(ch.ci * CH + CH, 1e4, ch.cj * CH + CH));
      const d = Math.hypot((ch.ci + 0.5) * CH - cam.position.x, (ch.cj + 0.5) * CH - cam.position.z);
      ch.grp.visible = d < 450 || ((!LEG || d < LP.vista) && FX.fr.intersectsBox(ch.box));
      if (doLod && ch.decoObjs) { const near = d < (LEG ? LP.det : 420), sh = d < 300; ch.decoObjs.forEach(o => { if (o.userData.hi) { o.visible = near; o.castShadow = sh; } else if (o.userData.lo) o.visible = !near && (!LEG || d < LP.alb); }); } });
  }
  function figoPerf() { FX.fc = (FX.fc || 0) + 1; const now = performance.now(); if (!FX.ft) { FX.ft = now; FX.pr = rd.getPixelRatio(); return; }
    if (now - FX.ft < 2500) return; const fps = FX.fc * 1000 / (now - FX.ft); FX.fc = 0; FX.ft = now; FX.fps = Math.round(fps);
    let pr = FX.pr; const max = Math.min(1.3, devicePixelRatio || 1); if (LEG) { if (fps < 27 && pr > LP.min) pr = Math.max(LP.min, pr - 0.05); else if (fps > 50 && pr < LP.pr) pr = Math.min(LP.pr, pr + 0.05); } else if (fps < 50 && pr > 1) pr = Math.max(1, pr - 0.1); else if (fps > 58.5 && pr < max) pr = Math.min(max, pr + 0.1);
    if (Math.abs(pr - FX.pr) > 0.01) { FX.pr = pr; rd.setPixelRatio(pr); if (FX.comp && FX.comp.setPixelRatio) FX.comp.setPixelRatio(pr); FX.cw = 0; } }
  C3.perf = () => ({ fps: FX.fps, risoluzione: FX.pr });
  function figoRender() {
    FX.time.value = (performance.now() - FX.t0) / 1000; figoLOD(); figoPerf();
    if (FX.comp && FX.on !== false && (!LEG || LP.fx)) { const r = cv.getBoundingClientRect(); if (r.width && (r.width !== FX.cw || r.height !== FX.ch)) { FX.cw = r.width; FX.ch = r.height; FX.comp.setSize(r.width, r.height); } FX.comp.render(); }
    else { rd.clear(); rd.render(sH, cam); rd.clearDepth(); rd.render(sc, cam); }
  }
  // ---------- erba 3D: ciuffi istanziati vicino alla strada, mossi dal vento ----------
  let grassMat = null, grassGeo = null; const grassP = new Map(); const GP = 10;
  function grassMaterial() { if (grassMat) return grassMat;
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    for (let i = 0; i < 300; i++) { const x = Math.random() * 256, h = 45 + Math.random() * 80, w = 1.5 + Math.random() * 2.5, bend = (Math.random() - .5) * 30;
      g.fillStyle = 'hsl(' + (72 + Math.random() * 30) + ',' + (40 + Math.random() * 20) + '%,' + (32 + Math.random() * 30) + '%)';
      g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x + bend * .3, 128 - h * .6, x + bend, 128 - h); g.quadraticCurveTo(x + bend * .3 + w * .3, 128 - h * .6, x + w, 128); g.fill(); }
    g.globalCompositeOperation = 'source-atop'; const gr = g.createLinearGradient(0, 128, 0, 40); gr.addColorStop(0, 'rgba(10,20,0,.55)'); gr.addColorStop(1, 'rgba(10,20,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    grassMat = new T.MeshLambertMaterial({ map: t, alphaTest: 0.45, side: T.DoubleSide });
    grassMat.onBeforeCompile = sh => { sh.uniforms.time = FX.time; sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float ph = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.27;\n transformed.x += sin(time * 1.9 + ph) * 0.09 * uv.y * uv.y; transformed.z += cos(time * 1.4 + ph) * 0.05 * uv.y * uv.y;\n#endif'); };
    grassMat.customProgramCacheKey = () => 'erbaFigo';
    return grassMat; }
  function grassGeometry() { if (grassGeo) return grassGeo; const P = [], N = [], U = [];
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, dx = Math.cos(a) * 0.3, dz = Math.sin(a) * 0.3;
      [[-dx, 0, -dz, 0, 0], [dx, 0, dz, 1, 0], [dx, 0.28, dz, 1, 1], [-dx, 0, -dz, 0, 0], [dx, 0.28, dz, 1, 1], [-dx, 0.28, -dz, 0, 1]].forEach(q => { P.push(q[0], q[1], q[2]); N.push(0, 1, 0); U.push(q[3], q[4]); }); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return grassGeo = g; }
  function stripY(i, off, x, z) { const w0 = hwOf(i); return off < w0 + 3.5 ? RY[i] - 0.02 - 0.22 * (off - w0) / 3.5 : terrainY(x, z); }
let gJob = null;
  function grassJob(p) { const i0 = p * GP, i1 = Math.min(RX.length - 1, i0 + GP); if (i0 >= RX.length - 1) return null; let seed = p * 7919 + 13; return { p, i: i0, i1, L: [], rnd: () => (seed = seed * 16807 % 2147483647) / 2147483647 }; }
  // l'erba di un tratto si costruisce a pezzetti (al massimo ~2,5 ms per fotogramma), così non scatta
  function grassStep(J, budget) { const t0 = performance.now(), rnd = J.rnd, L = J.L;
    while (J.i < J.i1) { const i = J.i; if (DUP[i] || BR[i]) { J.i++; continue; } let dx = RX[i + 1] - RX[i], dz = RZ[i + 1] - RZ[i]; const Ls = Math.hypot(dx, dz) || 1; dx /= Ls; dz /= Ls;
      for (let k = 0; k < 150; k++) { const sd = rnd() < 0.5 ? -1 : 1, u = rnd(), off = hwOf(i) + 0.2 + Math.pow(rnd(), 1.7) * 17;
        const x = RX[i] + dx * u * Ls - dz * sd * off, z = RZ[i] + dz * u * Ls + dx * sd * off;
        if (urbanAt(x, z)) continue;
        if (townSide(i, sd) && off < hwOf(i) + 2.6) continue;
        const nr = nearRoad(x, z, 8); if (nr && nr.r < nr.w + 0.15) continue; if (onSide(x, z, 0.2)) continue;
        if (nearBuilding(x, z, 4) < 1.2) continue; const h = demH(LAT(z), LON(x)); if (h != null && h < 0.3) continue;
        if (RY[i] + e0 < 2080 + rnd() * 200) L.push([x, stripY(i, off, x, z), z, rnd() * 6.283, 0.55 + rnd() * 0.6, rnd()]); }
      J.i++; if (performance.now() - t0 > budget) return false; }
    return true; }
  function grassMesh(L) { if (!L.length) return null;
    const im = new T.InstancedMesh(grassGeometry(), grassMaterial(), L.length), m = new T.Matrix4(), q = new T.Quaternion(), col = new T.Color(), ax = new T.Vector3(0, 1, 0);
    L.forEach((g, k) => { q.setFromAxisAngle(ax, g[3]); m.compose(new T.Vector3(g[0], g[1] - 0.03, g[2]), q, new T.Vector3(g[4], g[4] * (0.8 + g[5] * 0.6), g[4])); im.setMatrixAt(k, m);
      col.setHSL(0.14 + g[5] * 0.08, 0.32, 0.52 + g[5] * 0.16); im.setColorAt(k, col); });
    im.frustumCulled = false; im.receiveShadow = true; sc.add(im); return im; }
  function grassTick(dist) { if (LEG && !LP.erba) return;
    const pc = Math.floor(dist / 3 / GP), want = new Set();
    for (let p = pc - 2; p <= pc + 7; p++) if (p >= 0) want.add(p);
    if (gJob && !want.has(gJob.p)) gJob = null;
    if (!gJob) { let best = null; want.forEach(p => { if (!grassP.has(p) && (best == null || Math.abs(p - pc) < Math.abs(best - pc))) best = p; }); if (best != null) gJob = grassJob(best) || { p: best, done: true, L: [] }; }
    if (gJob) { const done = gJob.done || grassStep(gJob, 2.5); if (done) { grassP.set(gJob.p, grassMesh(gJob.L)); gJob = null; } }
    grassP.forEach((im, p) => { if (!want.has(p)) { if (im) { sc.remove(im); im.dispose && im.dispose(); } grassP.delete(p); } }); }
  // alberi e arredo di un pezzo: uno alla volta, il più vicino per primo (niente blocchi quando arriva OpenStreetMap)
  const decoQ = new Set(); let decoT = 0;
  let decoJob = null;
  function decoTick() { const now = performance.now();
    if (decoJob) { let r; do { const t1 = performance.now(); r = decoJob.next(); pf('case e alberi: un pezzetto', performance.now() - t1); } while (!r.done && performance.now() - now < 4); if (r.done) decoJob = null; return; }
    if (!decoQ.size || now - decoT < 60) return; decoT = now;
    let best = null, bd = 1e18; decoQ.forEach(ch => { const d = Math.hypot((ch.ci + 0.5) * CH - C3.pos.x, (ch.cj + 0.5) * CH - C3.pos.z); if (d < bd) { bd = d; best = ch; } });
    decoQ.delete(best); if (chunks.get(best.ci + ',' + best.cj) === best) decoJob = addDecoG(best); }
  // niente oggetti sulla strada (nei tornanti il punto a lato di un tratto può cadere su un altro tratto)
  // niente alberi in paese: a meno di 5 m da una casa, o con almeno 4 case entro 45 m
  function inTown(x, z) { if (nearBuilding(x, z, 8) < 5) return true; const cx = Math.floor(x / 50), cz = Math.floor(z / 50); let n = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = bldHash.get((cx + i) + ',' + (cz + j)); if (!l) continue; for (const q of l) if (Math.hypot(q[0] - x, q[1] - z) < 45 && ++n >= 4) return true; }
    return false; }
  function offRoad(x, z, m) { const nr = nearRoad(x, z, 5.6 + m + 3); return !nr || nr.r > nr.w + m; }
  // ---------- terreno: dettaglio vicino (erba/terra) e roccia dove è ripido, sopra il colore del satellite ----------
  let _dTex = null;
  function detailTex() { if (_dTex) return _dTex; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = 'rgb(133,133,133)'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) { const v = 95 + Math.random() * 80 | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.5)'; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 3); }
    for (let i = 0; i < 60; i++) { const v = 105 + Math.random() * 55 | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.25)'; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 26, 0, 7); g.fill(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return _dTex = t; }
  const SNOW = { value: 0 };   // quota sul mare = y del mondo + SNOW (neve sopra i 2.000 m)
  function detailize(mat) {
    const uUrb = mat.userData.urb = { value: 0 };
    mat.onBeforeCompile = sh => { sh.uniforms.dTex = { value: detailTex() }; sh.uniforms.uUrb = uUrb;
      sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform sampler2D dTex; uniform float uAlt; uniform float uUrb; varying vec3 vWp;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float dd = length(vWp - cameraPosition); float fd = clamp(1.0 - dd / 500.0, 0.0, 1.0);\n vec3 pc = diffuseColor.rgb; float pl = dot(pc, vec3(0.2126, 0.7152, 0.0722)); vec3 pb = mix(vec3(0.150, 0.190, 0.070), vec3(0.215, 0.200, 0.170), uUrb); float pe = mix(0.05, 0.10, uUrb);\n vec3 ph = (pc + pb * pe / 0.18) / (pl + pe); float pt = 0.105 + 0.25 * pl / (pl + 0.22); pt = mix(pt, mix(0.175, 0.20, uUrb), 0.45 * clamp(1.0 - dd / 160.0, 0.0, 1.0));\n diffuseColor.rgb = mix(pc, ph * pt, mix(0.55, 1.0, clamp(1.0 - (dd - 400.0) / 1600.0, 0.0, 1.0)));\n vec3 d1 = texture2D(dTex, vWp.xz * 0.37).rgb, d2 = texture2D(dTex, vWp.xz * 0.043).rgb;\n diffuseColor.rgb *= mix(vec3(1.0), (d1 * 0.55 + d2 * 0.45) * 1.92, 0.25 + 0.5 * fd);\n vec3 fn = normalize(cross(dFdx(vWp), dFdy(vWp))); float rock = smoothstep(0.82, 0.62, abs(fn.y));\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.39, 0.34) * d1 * 1.92, rock * 0.7);\n float alt = vWp.y + uAlt; float nz = (d2.r - 0.5) * 300.0 + (d1.g - 0.5) * 80.0; float sn = smoothstep(1950.0, 2750.0, alt + nz) * smoothstep(0.3, 0.72, abs(fn.y));\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.98) * (0.78 + 0.22 * d1.r), clamp(sn * 1.2, 0.0, 0.96)); }'); sh.uniforms.uAlt = SNOW; };
    mat.customProgramCacheKey = () => 'terraFigo'; }
  // ---------- alberi: chiome fatte di ciuffi di foglie ----------
  const _leafTex = {}, _treeGeo = {}, _leafMat = {}, _leafDepth = {};
  function leafTex(kind) { if (_leafTex[kind]) return _leafTex[kind]; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const n = kind === 'needle' ? 650 : 420;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 112, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, l = 40 + Math.random() * 52;
      g.fillStyle = 'hsl(' + (85 + Math.random() * 25) + ',' + (22 + Math.random() * 18) + '%,' + l + '%)'; g.save(); g.translate(x, y); g.rotate(Math.random() * 6.283);
      if (kind === 'needle') g.fillRect(-1, -10, 2, 20); else { g.beginPath(); g.ellipse(0, 0, 4 + Math.random() * 3, 8 + Math.random() * 4, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-0.5, -7, 1, 14); }
      g.restore(); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return _leafTex[kind] = t; }
  function cardsCrown(shape, n, sz, seed0) {
    const P = [], N = [], U = []; let seed = seed0 || (1234 + n); const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { let x, y, z, o;
      if (shape === 'cone') { y = rnd() - 0.5; const rr = (0.5 - y) * (0.55 + 0.4 * Math.sqrt(rnd())), a = rnd() * 6.283; x = Math.cos(a) * rr; z = Math.sin(a) * rr; o = new T.Vector3(x, 0.45, z).normalize(); }
      else { const d = new T.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize(), r = 0.45 + 0.5 * Math.sqrt(rnd()); x = d.x * r; y = d.y * r; z = d.z * r; o = d; }
      const dn = new T.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(1.2).add(o).normalize();
      const a = new T.Vector3().crossVectors(dn, Math.abs(dn.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0)).normalize(), b = new T.Vector3().crossVectors(dn, a), s = sz * (0.8 + rnd() * 0.5);
      [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].forEach(([p, q, u, w]) => { P.push(x + (a.x * p + b.x * q) * s, y + (a.y * p + b.y * q) * s, z + (a.z * p + b.z * q) * s); N.push(o.x, o.y, o.z); U.push(u, w); }); }
    // nucleo pieno, così non si vede attraverso la chioma
    let core = shape === 'cone' ? new T.ConeGeometry(0.62, 0.95, 7, 1) : new T.IcosahedronGeometry(0.7, 0); if (core.index) core = core.toNonIndexed();
    const cp = core.attributes.position, cn = core.attributes.normal, cu = core.attributes.uv;
    for (let i = 0; i < cp.count; i++) { P.push(cp.getX(i), cp.getY(i) - (shape === 'cone' ? 0.03 : 0), cp.getZ(i)); N.push(cn.getX(i), cn.getY(i), cn.getZ(i)); U.push(cu ? cu.getX(i) * 3 : 0, cu ? cu.getY(i) * 3 : 0); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); return g; }
  const TREE_CARDS = { lat: ['sphere', 26, 0.72], orch: ['sphere', 16, 0.74], pop: ['sphere', 28, 0.6], cyp: ['sphere', 22, 0.55], pine: ['sphere', 26, 0.72], con: ['cone', 36, 0.45], bush: ['sphere', 16, 0.72], vine: ['sphere', 8, 0.8] };
  function treeGeo(k) { if (k === 'palm') return TREE.palm.geo(); if (!_treeGeo[k]) { const d = TREE_CARDS[k]; _treeGeo[k] = cardsCrown(d[0], d[1], d[2], 777 + d[1]); } return _treeGeo[k]; }
  const leafKind = k => k === 'con' || k === 'pine' ? 'needle' : 'broad';
  function leafMat(k) { if (k === 'palm') return new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide }); const kind = leafKind(k);
    return _leafMat[kind] || (_leafMat[kind] = new T.MeshLambertMaterial({ map: leafTex(kind), alphaTest: 0.5, side: T.DoubleSide })); }
  function leafDepth(k) { const kind = leafKind(k); return _leafDepth[kind] || (_leafDepth[kind] = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: leafTex(kind), alphaTest: 0.5 })); }
  // ---------- paese o campagna (per lato della strada) ----------
  const townC = new Map();
  function segD(px, pz, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / L)); return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t); }
  function nearBldPoly(x, z) { const cx = Math.floor(x / 50), cz = Math.floor(z / 50); let best = 1e9;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = bldHash.get((cx + i) + ',' + (cz + j)); if (!l) continue;
      for (const b of l) { if (!b[3] || Math.hypot(b[0] - x, b[1] - z) - b[2] > best) continue; const P = b[3]; if (pip(x, z, P)) return 0; for (let k = 0; k < P.length - 1; k++) best = Math.min(best, segD(x, z, P[k], P[k + 1])); } }
    return best; }
  function townSide(i, sd) { const key = i * 2 + (sd > 0 ? 1 : 0); if (townC.has(key)) return townC.get(key);
    const a = Math.max(0, i - 1), b = Math.min(RX.length - 1, i + 1); let dx = RX[b] - RX[a], dz = RZ[b] - RZ[a]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const off = ROAD_W / 2 + 5, px = RX[i] - dz * sd * off, pz = RZ[i] + dx * sd * off, v = nearBldPoly(px, pz) < 5 || urbanAt(px, pz); return v; }
  // ---------- cartelli di curva (calcolati una volta) ----------
  const SIGNS = [];
  function findCurves() { const dirv = (a, b) => { const dx = RX[b] - RX[a], dz = RZ[b] - RZ[a], L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };
    let last = -1e9; for (let i = 8; i < RX.length - 8; i++) { const A = dirv(i - 8, i), B = dirv(i, i + 8), cr = A[0] * B[1] - A[1] * B[0], an = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1])));
      if (an > 0.6 && i - last > 60) { const s = i - 12; if (s > 2) SIGNS.push({ i: s, right: cr > 0 }); last = i; } } }
  const _sTex = {};
  function signTex(right) { const k = right ? 'r' : 'l'; if (_sTex[k]) return _sTex[k]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.lineJoin = 'round'; g.beginPath(); g.moveTo(64, 8); g.lineTo(122, 112); g.lineTo(6, 112); g.closePath(); g.fillStyle = '#c8102e'; g.fill(); g.beginPath(); g.moveTo(64, 30); g.lineTo(104, 101); g.lineTo(24, 101); g.closePath(); g.fillStyle = '#f7f7f2'; g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 7; g.beginPath(); const s = right ? 1 : -1; g.moveTo(64 - s * 8, 96); g.lineTo(64 - s * 8, 74); g.quadraticCurveTo(64 - s * 8, 58, 64 + s * 10, 56); g.stroke();
    g.fillStyle = '#111'; g.beginPath(); g.moveTo(64 + s * 22, 56); g.lineTo(64 + s * 8, 46); g.lineTo(64 + s * 8, 66); g.closePath(); g.fill();
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return _sTex[k] = t; }
  // ---------- materiali e forme dell'arredo ----------
  let _walk = null; const SH = {};
  function walkMat() { if (_walk) return _walk; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#b9b5ac'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2500; i++) { const v = 150 + Math.random() * 60 | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 4) + ',.5)'; g.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5); }
    g.fillStyle = 'rgba(90,88,82,.5)'; for (let x = 0; x < 128; x += 43) g.fillRect(x, 0, 2, 128); for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 128, 2);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4; return _walk = new T.MeshLambertMaterial({ map: t, side: T.DoubleSide }); }
  function shared() { if (SH.ok) return SH; SH.ok = true;
    SH.pole = new T.CylinderGeometry(0.06, 0.09, 6.5, 8); SH.arm = new T.BoxGeometry(0.07, 0.07, 1.5); SH.head = new T.BoxGeometry(0.28, 0.12, 0.55);
    SH.dark = new T.MeshLambertMaterial({ color: 0x3a3d40 }); SH.lamp = new T.MeshLambertMaterial({ color: 0xfff4d6, emissive: 0x806a40 });
    SH.fpost = new T.BoxGeometry(0.1, 1.25, 0.1); SH.rail = new T.BoxGeometry(1, 0.08, 0.05); SH.wood = new T.MeshLambertMaterial({ color: 0x7a5c3e });
    SH.spole = new T.CylinderGeometry(0.035, 0.035, 2.4, 6); SH.grey = new T.MeshLambertMaterial({ color: 0x9aa0a4 }); SH.plate = new T.PlaneGeometry(0.9, 0.9);
    return SH; }
  // ---------- bordo strada «figo»: marciapiedi e lampioni in paese, siepi, recinzioni e cespugli in campagna, cartelli di curva ----------
  function roadsideFigo__(ch) {
    (ch.figoObjs || []).forEach(o => { ch.grp.remove(o); if (o.isInstancedMesh && o.dispose) o.dispose(); if (o.userData.own) o.geometry.dispose(); }); ch.figoObjs = [];
    const x0 = ch.ci * CH, z0 = ch.cj * CH, idx = []; for (let i = 0; i < RX.length; i++) if (RX[i] >= x0 && RX[i] < x0 + CH && RZ[i] >= z0 && RZ[i] < z0 + CH) idx.push(i);
    ch.grp.children.forEach(o => { if (!o.userData.posts) return; const z0m = new T.Matrix4().makeScale(0, 0, 0); let upd = false; o.userData.posts.forEach((p, k) => { if (townSide(p[3], p[4]) || onSide(p[0], p[2], 0.4)) { o.setMatrixAt(k, z0m); upd = true; } }); if (upd) o.instanceMatrix.needsUpdate = true; });
    try { srChunk(ch, o => { ch.grp.add(o); ch.figoObjs.push(o); }); } catch (e) { log('3D strade laterali: ' + e.message); }
    if (!idx.length) return; let w = ROAD_W / 2; const S = shared(), add = o => { ch.grp.add(o); ch.figoObjs.push(o); };
    const walk = [], lamps = [], bushes = [], fposts = [], rails = [];
    const dirAt = i => { const a = Math.max(0, i - 2), b = Math.min(RX.length - 1, i + 2); let dx = RX[b] - RX[a], dz = RZ[b] - RZ[a]; const L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };
    idx.forEach(i => { if (DUP[i] || BR[i]) return; w = hwOf(i); const w1 = hwOf(i + 1), [dx, dz] = dirAt(i), nx = -dz, nz = dx;
      [-1, 1].forEach(sd => { const P = (off, u) => [RX[i] + nx * sd * off + dx * (u || 0), RZ[i] + nz * sd * off + dz * (u || 0)];
        if (townSide(i, sd)) {
          if (i + 1 < RX.length && !zpPark(i, sd) && offRoad(RX[i] + nx * sd * (w + 0.9), RZ[i] + nz * sd * (w + 0.9), 0.3) && !onSide(RX[i] + nx * sd * (w + 0.9), RZ[i] + nz * sd * (w + 0.9), 1.0)) { const [ex, ez] = dirAt(i + 1), mx = -ez, mz = ex, y0 = RY[i] + 0.04, y1 = RY[i + 1] + 0.04, a0 = [RX[i] + nx * sd * w, RZ[i] + nz * sd * w], a1 = [RX[i + 1] + mx * sd * w1, RZ[i + 1] + mz * sd * w1], b0 = [RX[i] + nx * sd * (w + 1.8), RZ[i] + nz * sd * (w + 1.8)], b1 = [RX[i + 1] + mx * sd * (w1 + 1.8), RZ[i + 1] + mz * sd * (w1 + 1.8)];
            walk.push([a0, a1, b1, b0, y0, y1, RD[i]]); }
          if (Math.round(RD[i]) % 30 < 3 && (Math.floor(RD[i] / 30) % 2 ? 1 : -1) === sd) { const p = P(w + 1.3); if (!zpPark(i, sd) && offRoad(p[0], p[1], 0.8) && !onSide(p[0], p[1], 0.8)) lamps.push([p[0], RY[i] + 0.16, p[1], nx * sd, nz * sd]); }
          return; }
        const sg = Math.floor(RD[i] / 70), hv = hsh(sg * 2 + (sd > 0 ? 1 : 0) + 0.5);
        const ok = (x, z) => RY[i] + e0 < 2000 && offRoad(x, z, 1.2) && !onSide(x, z, 1.0) && nearBuilding(x, z, 6) > 2 && !((h => h != null && h < 0.3)(demH(LAT(z), LON(x))));
        if (hv < 0.12) { [0, 1.5].forEach(u => { const p = P(w + 2.7, u); if (ok(p[0], p[1])) bushes.push([p[0], stripY(i, w + 2.7, p[0], p[1]), p[1], 0.95 + hsh(i * 3.1 + u) * 0.3, 0.8, hsh(i + u)]); }); }
        else if (hv < 0.22) { const p = P(w + 4.3); if (ok(p[0], p[1])) { const y = terrainY(p[0], p[1]); fposts.push([p[0], y, p[1]]);
            if (i + 1 < RX.length) { const [ex, ez] = dirAt(i + 1), q = [RX[i + 1] - ez * sd * (w + 4.3), RZ[i + 1] + ex * sd * (w + 4.3)], yq = terrainY(q[0], q[1]); if (offRoad(q[0], q[1], 1.2) && !onSide(q[0], q[1], 1.0)) rails.push([p[0], y, p[1], q[0], yq, q[1]]); } } }
        if (hsh(i * 3 + sd * 1.7) < 0.04) { const off = w + 3.5 + hsh(i * 7 + sd) * 10, p = P(off, hsh(i * 5) * 3); if (ok(p[0], p[1])) bushes.push([p[0], stripY(i, off, p[0], p[1]), p[1], 0.45 + hsh(i * 9 + sd) * 0.6, 0.75, hsh(i * 11)]); }
      }); });
    if (walk.length) { const Pp = [], Uu = [], q = (a, b, c, d, ua, ub, va, vb) => { [[a, ua, va], [b, ub, va], [c, ub, vb], [a, ua, va], [c, ub, vb], [d, ua, vb]].forEach(([p, u, v]) => { Pp.push(p[0], p[1], p[2]); Uu.push(u, v); }); };
      walk.forEach(([a0, a1, b1, b0, y0, y1, d]) => { const h = 0.15, v0 = d / 1.6, v1 = (d + 3) / 1.6;
        q([a0[0], y0 + h, a0[1]], [a1[0], y1 + h, a1[1]], [b1[0], y1 + h, b1[1]], [b0[0], y0 + h, b0[1]], v0, v1, 0, 1.4);
        q([a0[0], y0 - 0.05, a0[1]], [a1[0], y1 - 0.05, a1[1]], [a1[0], y1 + h, a1[1]], [a0[0], y0 + h, a0[1]], v0, v1, 0, 0.12);
        q([b0[0], y0 - 0.45, b0[1]], [b1[0], y1 - 0.45, b1[1]], [b1[0], y1 + h, b1[1]], [b0[0], y0 + h, b0[1]], v0, v1, 0, 0.3); });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(Pp, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Uu, 2)); g.computeVertexNormals();
      const ms = new T.Mesh(g, walkMat()); ms.receiveShadow = true; ms.frustumCulled = false; ms.userData.own = true; add(ms); }
    const m = new T.Matrix4(), qt = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1);
    if (lamps.length) { const pl = new T.InstancedMesh(S.pole, S.dark, lamps.length), ar = new T.InstancedMesh(S.arm, S.dark, lamps.length), hd = new T.InstancedMesh(S.head, S.lamp, lamps.length);
      lamps.forEach(([x, y, z, ox, oz], k) => { const ang = Math.atan2(-ox, -oz); e.set(0, ang, 0); qt.setFromEuler(e);
        m.compose(new T.Vector3(x, y + 3.25, z), qt, one); pl.setMatrixAt(k, m); m.compose(new T.Vector3(x - ox * 0.7, y + 6.45, z - oz * 0.7), qt, one); ar.setMatrixAt(k, m); m.compose(new T.Vector3(x - ox * 1.4, y + 6.38, z - oz * 1.4), qt, one); hd.setMatrixAt(k, m); });
      [pl, ar, hd].forEach(o => { o.castShadow = true; o.frustumCulled = false; add(o); }); }
    if (bushes.length) { const bm = new T.InstancedMesh(treeGeo('bush'), leafMat('bush'), bushes.length), col = new T.Color();
      bushes.forEach(([x, y, z, s, fy, c], k) => { e.set(0, c * 6.28, 0); qt.setFromEuler(e); m.compose(new T.Vector3(x, y + s * fy * 0.75, z), qt, new T.Vector3(s, s * fy, s)); bm.setMatrixAt(k, m); col.setHSL(0.25 + c * 0.06, 0.42, 0.22 + c * 0.08); col.multiplyScalar(1.7); bm.setColorAt(k, col); });
      bm.castShadow = bm.receiveShadow = true; bm.customDepthMaterial = leafDepth('bush'); bm.frustumCulled = false; add(bm); }
    if (fposts.length) { const fp = new T.InstancedMesh(S.fpost, S.wood, fposts.length); fposts.forEach(([x, y, z], k) => { m.compose(new T.Vector3(x, y + 0.55, z), qt.identity(), one); fp.setMatrixAt(k, m); }); fp.castShadow = true; fp.frustumCulled = false; add(fp); }
    if (rails.length) { const rl = new T.InstancedMesh(S.rail, S.wood, rails.length * 2); rails.forEach(([ax, ay, az, bx, by, bz], k) => { const L = Math.hypot(bx - ax, bz - az); e.set(0, Math.atan2(-(bz - az), bx - ax), Math.atan2(by - ay, L)); qt.setFromEuler(e);
        [0.55, 1.0].forEach((hh, j) => { m.compose(new T.Vector3((ax + bx) / 2, (ay + by) / 2 + hh, (az + bz) / 2), qt, new T.Vector3(L, 1, 1)); rl.setMatrixAt(k * 2 + j, m); }); });
      rl.castShadow = true; rl.frustumCulled = false; add(rl); }
    try { vitaChunk(ch, idx, add); } catch (e) { log('3D vita: ' + e.message); }
    try { varieta(ch, idx, add); } catch (e) { log('3D varietà: ' + e.message); }
    SIGNS.filter(s => idx.includes(s.i)).forEach(s => { const i = s.i; w = hwOf(i); const [dx, dz] = dirAt(i), x = RX[i] - dz * (w + 1.0), z = RZ[i] + dx * (w + 1.0), y = RY[i]; if (!offRoad(x, z, 0.6)) return;
      const po = new T.Mesh(S.spole, S.grey); po.position.set(x, y + 1.2, z); po.castShadow = true; add(po);
      const pl = new T.Mesh(S.plate, new T.MeshLambertMaterial({ map: signTex(s.right), alphaTest: 0.5, side: T.DoubleSide })); { const yw = Math.atan2(-dx, -dz); pl.position.set(x + Math.sin(yw) * 0.06, y + 2.25, z + Math.cos(yw) * 0.06); pl.rotation.y = yw; } pl.castShadow = true; add(pl); });
  }
  // ---------- case: piano terra con portoni, balconi, comignoli, grondaie ----------
  let _gm = null, _xm = null;
  function groundMat() { if (_gm) return _gm; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 900; i++) { const v = 222 + Math.random() * 33 | 0; g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(Math.random() * 256, Math.random() * 128, 2, 2); }
    g.fillStyle = 'rgba(95,88,80,.6)'; g.fillRect(0, 110, 256, 18);
    g.fillStyle = '#e9e4da'; g.fillRect(38, 22, 52, 106); g.fillStyle = '#5b3a22'; g.fillRect(44, 30, 40, 98); g.beginPath(); g.arc(64, 30, 20, Math.PI, 0); g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(48, 40, 14, 36); g.fillRect(66, 40, 14, 36); g.fillRect(48, 84, 14, 36); g.fillRect(66, 84, 14, 36); g.fillStyle = '#c9a54a'; g.fillRect(77, 78, 3, 6);
    g.fillStyle = '#4b5a46'; g.fillRect(160, 30, 10, 56); g.fillRect(214, 30, 10, 56); g.fillStyle = '#2d3439'; g.fillRect(170, 32, 44, 52); g.strokeStyle = '#1a1a1a'; g.lineWidth = 2;
    for (let x = 176; x < 214; x += 8) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x, 84); g.stroke(); } g.fillStyle = '#f4f1ea'; g.fillRect(166, 84, 52, 5);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    return _gm = new T.MeshLambertMaterial({ map: t, vertexColors: true, side: T.DoubleSide }); }
  function detailMat() { return _xm || (_xm = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); }
  // scatola orientata: centro c, assi u (lungo il muro) e n (verso fuori), misure su u, y, n
  function addBox(G, c, cy, u, n, su, sy, sn, cc) { const hu = su / 2, hn = sn / 2, hy = sy / 2;
    const V = (a, b, d) => [c[0] + u[0] * a + n[0] * d, cy + b, c[1] + u[1] * a + n[1] * d];
    const p = [V(-hu, -hy, -hn), V(hu, -hy, -hn), V(hu, -hy, hn), V(-hu, -hy, hn), V(-hu, hy, -hn), V(hu, hy, -hn), V(hu, hy, hn), V(-hu, hy, hn)];
    [[0, 1, 2, 3], [7, 6, 5, 4], [3, 2, 6, 7], [1, 0, 4, 5], [0, 3, 7, 4], [2, 1, 5, 6]].forEach(f => { [f[0], f[1], f[2], f[0], f[2], f[3]].forEach(k => { G.P.push(p[k][0], p[k][1], p[k][2]); G.U.push(0, 0); G.C.push(cc.r, cc.g, cc.b); }); }); }

  // ---------- VARIETÀ (20/12/2026): pali della linea con i fili, rotoballe nei campi, piloni votivi, cassonetti in paese ----------
  // Tutto in UNA sola geometria per pezzo (un solo disegno per la scheda grafica), costruita col bordo strada del pezzo.
  let VARIO = true; try { VARIO = localStorage.getItem('rulli.3dvario') !== '0'; } catch (e) {}
  C3.vario = () => VARIO;
  function lbRD(d) { let lo = 0, hi = RD.length; while (lo < hi) { const m = (lo + hi) >> 1; if (RD[m] < d) lo = m + 1; else hi = m; } return lo; }
  function vDir(i) { const a = Math.max(0, i - 2), b = Math.min(RX.length - 1, i + 2); let dx = RX[b] - RX[a], dz = RZ[b] - RZ[a]; const L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; }
  function vOk(x, z, m) { if (!offRoad(x, z, m) || onSide(x, z, 1.0) || inTown(x, z)) return false; const h = demH(LAT(z), LON(x)); return !(h != null && h < 0.3) && (h == null || h < 1900); }
  // cilindro sdraiato (rotoballa): asse orizzontale (ax, az)
  function addCyl(G, cx, cy, cz, ax, az, r, len, cc, cap) { const N = 12, sx = -az, sz = ax, hl = len / 2, ring = [];
    for (let k = 0; k <= N; k++) { const a = k / N * Math.PI * 2, o = [sx * Math.sin(a) * r, Math.cos(a) * r, sz * Math.sin(a) * r]; ring.push(o); }
    const put = (p, c) => { G.P.push(p[0], p[1], p[2]); G.U.push(0, 0); G.C.push(c.r, c.g, c.b); };
    const A = o => [cx - ax * hl + o[0], cy + o[1], cz - az * hl + o[2]], B = o => [cx + ax * hl + o[0], cy + o[1], cz + az * hl + o[2]];
    for (let k = 0; k < N; k++) { const o0 = ring[k], o1 = ring[k + 1]; [A(o0), B(o0), B(o1), A(o0), B(o1), A(o1)].forEach(p => put(p, cc));
      [[cx - ax * hl, cy, cz - az * hl], A(o1), A(o0)].forEach(p => put(p, cap)); [[cx + ax * hl, cy, cz + az * hl], B(o0), B(o1)].forEach(p => put(p, cap)); } }
  // filo tra due punti con un po' di pancia: nastro a croce, 4 tratti
  function addWire(G, a, b, sag, cc) { const S = 4, P = []; for (let k = 0; k <= S; k++) { const t = k / S; P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, px = -dz / L * 0.018, pz = dx / L * 0.018, put = p => { G.P.push(p[0], p[1], p[2]); G.U.push(0, 0); G.C.push(cc.r, cc.g, cc.b); };
    for (let k = 0; k < S; k++) { const p = P[k], q = P[k + 1];
      [[p[0], p[1] - 0.018, p[2]], [q[0], q[1] - 0.018, q[2]], [q[0], q[1] + 0.018, q[2]], [p[0], p[1] - 0.018, p[2]], [q[0], q[1] + 0.018, q[2]], [p[0], p[1] + 0.018, p[2]]].forEach(put);
      [[p[0] - px, p[1], p[2] - pz], [q[0] - px, q[1], q[2] - pz], [q[0] + px, q[1], q[2] + pz], [p[0] - px, p[1], p[2] - pz], [q[0] + px, q[1], q[2] + pz], [p[0] + px, p[1], p[2] + pz]].forEach(put); } }
  // palo della linea (tratti di 400 m su un lato, uno ogni 45 m): stessa posizione chiunque lo chieda, così i fili si attaccano anche tra pezzi diversi
  const POLE_C = new Map();
  function poleAt(k) { if (POLE_C.has(k)) return POLE_C.get(k); let r = null; const i = lbRD(k * 45);
    if (i < RX.length - 1 && !DUP[i] && !BR[i]) { const seg = Math.floor(RD[i] / 400), on = hsh(seg * 3.7 + 1.1) < 0.4, sd = hsh(seg * 5.3 + 0.2) < 0.5 ? -1 : 1;
      if (on && !townSide(i, sd)) { const [dx, dz] = vDir(i), nx = -dz * sd, nz = dx * sd, off = hwOf(i) + 5.5 + hsh(k * 1.3) * 1.2, x = RX[i] + nx * off, z = RZ[i] + nz * off;
        if (vOk(x, z, 3) && nearBuilding(x, z, 6) > 2) r = { x, z, y: terrainY(x, z), u: [dx, dz], n: [nx, nz] }; } }
    POLE_C.set(k, r); return r; }
  function varieta(ch, idx, add) {
    if (!VARIO || !idx.length) return; let w = ROAD_W / 2; const G = { P: [], U: [], C: [] }, x0 = ch.ci * CH, z0 = ch.cj * CH, inCh = (x, z) => x >= x0 && x < x0 + CH && z >= z0 && z < z0 + CH;
    const C = h => new T.Color(h), cPole = C(0x5f5244), cBar = C(0x4c4238), cIns = C(0xe8e6df), cWire = C(0x2a2c2e);
    const ks = new Set(); idx.forEach(i => ks.add(Math.floor(RD[i] / 45)));
    ks.forEach(k => { const p = poleAt(k); if (!p || !inCh(p.x, p.z)) return;
      addBox(G, [p.x, p.z], p.y + 3.6, p.u, p.n, 0.22, 7.2, 0.22, cPole); addBox(G, [p.x, p.z], p.y + 6.75, p.u, p.n, 0.12, 0.1, 1.3, cBar);
      [-0.55, 0.55].forEach(o => addBox(G, [p.x + p.n[0] * o, p.z + p.n[1] * o], p.y + 6.88, p.u, p.n, 0.07, 0.16, 0.07, cIns));
      const q = poleAt(k + 1); if (q && Math.hypot(q.x - p.x, q.z - p.z) < 70) [-0.55, 0.55].forEach(o => addWire(G, [p.x + p.n[0] * o, p.y + 6.96, p.z + p.n[1] * o], [q.x + q.n[0] * o, q.y + 6.96, q.z + q.n[1] * o], 0.55, cWire)); });
    const done = new Set();
    idx.forEach(i => { if (DUP[i] || BR[i]) return; w = hwOf(i); const [dx, dz] = vDir(i);
      [-1, 1].forEach(sd => { const nx = -dz * sd, nz = dx * sd;
        // rotoballe: gruppi di 3–7 nei campi, a 12–34 m dalla strada (9% dei tratti di 70 m per lato)
        const s70 = Math.floor(RD[i] / 70), kB = 'b' + s70 + sd;
        if (!done.has(kB) && hsh(s70 * 7.1 + sd * 2.3) < 0.09 && !townSide(i, sd)) { done.add(kB); const off = w + 12 + hsh(s70 * 3.3 + sd) * 22, cx = RX[i] + nx * off, cz = RZ[i] + nz * off;
          const n = 3 + Math.floor(hsh(s70 * 1.9 + sd) * 5), kind = hsh(s70 * 4.4 + sd), col = kind < 0.2 ? C(0xe6e7e1) : kind < 0.3 ? C(0x34502f) : null;
          for (let j = 0; j < n; j++) { const a = hsh(s70 * 11 + j * 3.1 + sd) * 6.283, rr = 1.6 + hsh(s70 * 13 + j * 7.7) * 5, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
            if (!inCh(x, z) || !vOk(x, z, 6) || nearBuilding(x, z, 10) < 6) continue; const y = terrainY(x, z), yaw = hsh(s70 * 17 + j) * 6.283;
            const cc = col || new T.Color().setHSL(0.105 + hsh(j * 5.1 + s70) * 0.02, 0.48, 0.52 + hsh(j * 2.7) * 0.1), cap = cc.clone().multiplyScalar(0.82);
            addCyl(G, x, y + 0.72, z, Math.cos(yaw), Math.sin(yaw), 0.72, 1.2, cc, cap); } }
        // pilone votivo (tipico del Piemonte): uno ogni tanto a bordo strada, in campagna (18% dei tratti di 600 m)
        const s6 = Math.floor((RD[i] + 300) / 600), kP = 'p' + s6;
        if (!done.has(kP) && sd === (hsh(s6 * 2.9) < 0.5 ? -1 : 1) && hsh(s6 * 9.7 + 0.4) < 0.18 && Math.abs(RD[i] - (s6 * 600)) < 3 && !townSide(i, sd)) {
          const x = RX[i] + nx * (w + 1.9), z = RZ[i] + nz * (w + 1.9); if (inCh(x, z) && vOk(x, z, 1.2) && nearBuilding(x, z, 5) > 3) { done.add(kP); const y = terrainY(x, z), u = [dx, dz], n = [nx, nz];
            addBox(G, [x, z], y + 1.0, u, n, 0.78, 2.0, 0.78, C(0xe9dfc8)); addBox(G, [x - nx * 0.4, z - nz * 0.4], y + 1.35, u, n, 0.42, 0.55, 0.05, C(0x3a5f95));
            addBox(G, [x - nx * 0.43, z - nz * 0.43], y + 1.35, u, n, 0.26, 0.36, 0.03, C(0xd9b25a)); addBox(G, [x, z], y + 2.08, u, n, 1.0, 0.14, 1.0, C(0x93402c)); addBox(G, [x, z], y + 2.2, u, n, 0.62, 0.12, 0.62, C(0x7d3524)); } }
        // cassonetti in paese: gruppi di 2–3 ogni ~140 m (45% dei tratti), dietro il marciapiede
        const s14 = Math.floor(RD[i] / 140), kC = 'c' + s14 + sd;
        if (!done.has(kC) && hsh(s14 * 2.3 + sd * 0.7) < 0.45 && townSide(i, sd)) { done.add(kC); const x = RX[i] + nx * (w + 2.35), z = RZ[i] + nz * (w + 2.35);
          if (inCh(x, z) && offRoad(x, z, 1.4) && !onSide(x, z, 1.2) && nearBuilding(x, z, 3) > 1.0) { const y = terrainY(x, z), u = [dx, dz], n = [nx, nz], cols = [0x2e7d32, 0xf2c230, 0x2b5fae, 0x6d6f70, 0x7b5230], m = 2 + (hsh(s14 * 5.5) < 0.5 ? 1 : 0);
            const c0 = Math.floor(hsh(s14 * 3.3) * cols.length); for (let j = 0; j < m; j++) { const o = (j - (m - 1) / 2) * 1.6, bx = x + dx * o, bz = z + dz * o, cc = C(cols[(c0 + j * 2) % cols.length]); // colori tutti diversi, uno staccato dall'altro
              addBox(G, [bx, bz], y + 0.62, u, n, 1.05, 1.18, 0.85, cc); addBox(G, [bx, bz], y + 1.25, u, n, 1.12, 0.1, 0.95, cc.clone().multiplyScalar(0.6)); addBox(G, [bx - nx * 0.3, bz - nz * 0.3], y + 1.05, u, n, 0.5, 0.06, 0.06, C(0x222222)); } } }
      }); });
    if (!G.P.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(G.P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(G.U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(G.C, 3)); g.computeVertexNormals();
    const ms = new T.Mesh(g, detailMat()); ms.castShadow = ms.receiveShadow = true; ms.userData.own = true; add(ms);
  }

  // ---------- VITA (19/12/2026): pubblico (paesi, cime, fine segmenti ⭐), transenne, bandiere, archi, fiori ----------
  const VITA = { cime: [], fin: [], ok: false };
  function vitaInit(o) {
    // cime: punto più alto entro ±450 m, con almeno 40 m di salita nei 3 km prima
    const N = RY.length, W = 150;
    for (let i = W; i < N - 5; i++) { let top = true; for (let k = Math.max(0, i - W); k <= Math.min(N - 1, i + W); k++) if (RY[k] > RY[i]) { top = false; break; } if (!top) continue;
      let mn = RY[i]; for (let k = Math.max(0, i - 1000); k < i; k++) mn = Math.min(mn, RY[k]); if (RY[i] - mn >= 40 && (!VITA.cime.length || i - VITA.cime[VITA.cime.length - 1] > W)) VITA.cime.push(i); }
    try { ((o && o.segs) || []).forEach(q => { const i = Math.round(q.a / 3); if (i > 0 && i < N) VITA.fin.push(i); }); } catch (e) {}
    VITA.ok = true; vitaGLB(); log('3D: pubblico — cime ' + VITA.cime.length + ', fine segmenti ' + VITA.fin.length);
  }
  // quota della strada più alta lì vicino (dove il percorso ripassa due volte con quote GPS diverse)
  function vY(x, z, y) { const cx = Math.floor(x / HC), cz = Math.floor(z / HC); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = hash.get((cx + i) + ',' + (cz + j)); if (l) for (const k of l) if (RY[k] > y && Math.hypot(RX[k] - x, RZ[k] - z) < ROAD_W / 2 + 4) y = RY[k]; } return y; }
  C3.vita = () => VITA;
  // persone vere (MakeHuman CC0, 8 pose già cotte, colori per zona) da immagini/pubblico.glb; finché non arriva si usano le figure semplici
  async function vitaGLB() { try { if (!T.GLTFLoader) await loadJS(J3 + 'loaders/GLTFLoader.js');
      const url = window.CICLO3D_PUBBLICO || 'immagini/pubblico.glb?v=2026-12-19';
      const g = await new Promise((res, rej) => new T.GLTFLoader().load(url, res, null, rej)); const L = {};
      g.scene.traverse(o => { if (o.isMesh) L[o.name] = o.geometry; });
      const N = ['p_m_giu', 'p_m_fianchi', 'p_f_giu', 'p_f_fianchi', 'p_m_saluta', 'p_f_saluta', 'p_m_esulta', 'p_f_esulta'];
      if (N.some(n => !L[n])) throw new Error('figure mancanti');
      VITA.geo = N.map(n => L[n]); log('3D: pubblico con persone vere');
      chunks.forEach(ch => { if (ch.grp && ch.figoObjs) roadsideFigo(ch); });
    } catch (e) { log('3D: pubblico semplice (' + e.message + ')'); } }
  let _hm = null;
  function humanMat() { if (_hm) return _hm; const m = new T.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = s => { s.uniforms.uT = FX.time;
      s.vertexShader = 'uniform float uT; attribute vec3 iSkin, iShirt, iPants, iHair; attribute vec2 iWave;\n' + s.vertexShader
        .replace('#include <color_vertex>', 'vColor = color.r > .5 && color.g > .5 ? iHair : color.r > .5 ? iSkin : color.g > .5 ? iShirt : color.b > .5 ? iPants : vec3(.08);')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += iWave.x * max(0., sin(uT * 5. + iWave.y * 9.)) * .06;'); };
    return _hm = m; }
  // 0 uomo braccia giù, 1 uomo mani sui fianchi, 2-3 donna, 4-5 saluto (uomo/donna), 6-7 esulta
  function crowdMeshes(L) { if (!VITA.geo) return [crowdMesh(L)]; const by = VITA.geo.map(() => []);
    L.forEach(p => { const r = hsh(p.x * 0.53 + p.z * 0.29), sx = hsh(r * 41) < 0.5 ? 1 : 0, wave = hsh(r * 31) < p.wave;
      const k = wave ? (hsh(r * 17) < 0.55 ? 4 : 6) + sx : sx * 2 + (hsh(r * 23) < 0.7 ? 0 : 1); by[k].push({ x: p.x, y: p.y, z: p.z, a: p.a, wave: wave ? 1 : 0 }); });
    return by.map((l, k) => l.length ? crowdMesh(l, VITA.geo[k], humanMat()) : null).filter(Boolean); }
  function vitaZone(i) { for (const c of VITA.cime) if (i > c - 55 && i < c + 8) return { t: 'cima', k: c }; for (const f of VITA.fin) if (i > f - 55 && i < f + 8) return { t: 'fin', k: f }; return null; }
  // --- una persona (scatole), colori e braccio che saluta nello shader ---
  let _pp = null;
  function personGeo() { if (_pp) return _pp; const P = [], Nn = [], A = [], R = [];
    const put = (geo, x, y, z, part, arm, sx, sz) => { const g = geo.toNonIndexed(); if (sx) g.scale(sx, 1, sz || sx); g.translate(x, y, z); const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let k = 0; k < p.length; k++) { P.push(p[k]); Nn.push(n[k]); } for (let k = 0; k < p.length / 3; k++) { A.push(part); R.push(arm); } g.dispose(); geo.dispose(); };
    const cyl = (r0, r1, h) => new T.CylinderGeometry(r0, r1, h, 9), sph = r => new T.SphereGeometry(r, 10, 8);
    put(cyl(0.075, 0.06, 0.8), -0.09, 0.46, 0, 2, 0); put(cyl(0.075, 0.06, 0.8), 0.09, 0.46, 0, 2, 0);          // gambe
    put(new T.BoxGeometry(0.11, 0.07, 0.25), -0.09, 0.035, 0.04, 4, 0); put(new T.BoxGeometry(0.11, 0.07, 0.25), 0.09, 0.035, 0.04, 4, 0); // scarpe
    put(cyl(0.2, 0.17, 0.56), 0, 1.13, 0, 1, 0, 1, 0.62); put(sph(0.2), 0, 1.4, 0, 1, 0, 1, 0.62);                  // busto e spalle
    put(cyl(0.18, 0.17, 0.14), 0, 0.86, 0, 2, 0, 1, 0.7);                                                            // bacino
    put(cyl(0.05, 0.042, 0.58), -0.25, 1.12, 0, 1, 0); put(cyl(0.05, 0.042, 0.58), 0.25, 1.12, 0, 1, 1);           // braccia
    put(sph(0.05), -0.25, 0.8, 0, 0, 0); put(sph(0.05), 0.25, 0.8, 0, 0, 1);                                         // mani
    put(cyl(0.05, 0.055, 0.1), 0, 1.55, 0, 0, 0); put(sph(0.115), 0, 1.68, 0, 0, 0, 0.9, 1);                         // collo e testa
    put(new T.SphereGeometry(0.122, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, 1.69, -0.008, 3, 0, 0.92, 1.02);   // capelli / cappellino
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3));
    g.setAttribute('part', new T.Float32BufferAttribute(A, 1)); g.setAttribute('arm', new T.Float32BufferAttribute(R, 1)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(P.length), 3));
    return _pp = g; }
  let _pm = null;
  function personMat() { if (_pm) return _pm; const m = new T.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = s => { s.uniforms.uT = FX.time;
      s.vertexShader = 'uniform float uT; attribute float part, arm; attribute vec3 iSkin, iShirt, iPants, iHair; attribute vec2 iWave;\n' + s.vertexShader
        .replace('#include <color_vertex>', '#include <color_vertex>\n vColor = part < .5 ? iSkin : part < 1.5 ? iShirt : part < 2.5 ? iPants : part < 3.5 ? iHair : vec3(.12);')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n if (arm > .5 && iWave.x > 0.) { float a = iWave.x * (2.2 + .45 * sin(uT * 7. + iWave.y * 6.283)); vec2 q = transformed.xy - vec2(.25, 1.4); transformed.xy = vec2(.25, 1.4) + vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); }\n transformed.y += iWave.x * max(0., sin(uT * 5. + iWave.y * 9.)) * .05;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>'); };
    return _pm = m; }
  const PAL = { shirt: [0xd7262e, 0xffffff, 0x1f4fa8, 0xf2c230, 0xf07c22, 0x2e8b4a, 0x222222, 0xe85a9a, 0x6cc0e6, 0x8a2be2, 0xc8102e, 0xf5f0e6],
    pants: [0x2c4a78, 0x1d2430, 0x1a1a1a, 0xb9a27c, 0x6b6f73, 0x3a5a8a, 0x5a4636], skin: [0xf1c9a5, 0xe0ac85, 0xc68863, 0x8d5a3b, 0xf6d6bc], hair: [0x2b1d14, 0x14110f, 0x6b4a2b, 0xc9a35a, 0x9a9a9a, 0xd7262e, 0xffffff, 0x1f4fa8] };
  function crowdMesh(L, G, M) { const g = (G || personGeo()).clone(), n = L.length;
    const at = k => new T.InstancedBufferAttribute(new Float32Array(n * k), k); const sk = at(3), sh = at(3), pa = at(3), ha = at(3), wv = at(2), c = new T.Color();
    const mesh = new T.InstancedMesh(g, M || personMat(), n), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    L.forEach((p, k) => { const r = hsh(p.x * 0.37 + p.z * 1.13), pick = (arr, s) => c.setHex(arr[Math.floor(hsh(r * 97 + s) * arr.length) % arr.length]).convertSRGBToLinear();
      pick(PAL.skin, 1); sk.setXYZ(k, c.r, c.g, c.b); pick(PAL.shirt, 2); sh.setXYZ(k, c.r, c.g, c.b); pick(PAL.pants, 3); pa.setXYZ(k, c.r, c.g, c.b);
      if (hsh(r * 13) < 0.3) pick(PAL.shirt, 5); else pick(PAL.hair.slice(0, 5), 4); ha.setXYZ(k, c.r, c.g, c.b);
      wv.setXY(k, hsh(r * 31) < p.wave ? 0.85 + hsh(r * 7) * 0.3 : 0, hsh(r * 53));
      e.set(0, p.a + (hsh(r * 3) - 0.5) * 0.7, 0); q.setFromEuler(e); const s = 0.9 + hsh(r * 19) * 0.2; m.compose(new T.Vector3(p.x, p.y, p.z), q, new T.Vector3(s, s, s)); mesh.setMatrixAt(k, m); });
    g.setAttribute('iSkin', sk); g.setAttribute('iShirt', sh); g.setAttribute('iPants', pa); g.setAttribute('iHair', ha); g.setAttribute('iWave', wv);
    mesh.castShadow = true; mesh.frustumCulled = false; mesh.userData.own = true; return mesh; }
  // --- transenne, bandiere, arco ---
  let _tr = null;
  function barrierGeo() { if (_tr) return _tr; const P = [], Nn = []; const box = (w, h, d, x, y, z) => { const g = new T.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z); P.push(...g.attributes.position.array); Nn.push(...g.attributes.normal.array); g.dispose(); };
    box(2.3, 0.05, 0.05, 0, 1.08, 0); box(2.3, 0.05, 0.05, 0, 0.32, 0); [-1.15, 1.15].forEach(x => { box(0.05, 1.1, 0.05, x, 0.55, 0); box(0.05, 0.04, 0.6, x, 0.02, 0); });
    for (let x = -1.0; x <= 1.01; x += 0.16) box(0.025, 0.76, 0.025, x, 0.7, 0);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); return _tr = g; }
  const _vt = {};
  function bannerTex(txt, bg, fg) { const k = txt + bg; if (_vt[k]) return _vt[k]; const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 128); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 112, 1024, 16); g.fillStyle = fg; g.font = 'italic 900 78px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 512, 62);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return _vt[k] = t; }
  let _fm = null;
  function flagMat() { if (_fm) return _fm; const m = new T.MeshLambertMaterial({ vertexColors: false, side: T.DoubleSide });
    m.onBeforeCompile = s => { s.uniforms.uT = FX.time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float u = uv.x; transformed.z += sin(uT * 4. + u * 6. + position.y * 2.) * .12 * u;'); };
    return _fm = m; }
  const FLAGS = [[0xd7262e, 0xffffff], [0x009246, 0xffffff, 0xce2b37], [0x1f4fa8, 0xf2c230], [0xf07c22, 0x222222], [0xffffff, 0xd7262e], [0xf2c230, 0x1d2430]];
  function flagTex(k) { const key = 'f' + k; if (_vt[key]) return _vt[key]; const c = document.createElement('canvas'); c.width = 96; c.height = 64; const g = c.getContext('2d'), cols = FLAGS[k % FLAGS.length];
    cols.forEach((h, j) => { g.fillStyle = '#' + h.toString(16).padStart(6, '0'); g.fillRect(j * 96 / cols.length, 0, 96 / cols.length + 1, 64); });
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return _vt[key] = t; }
  // --- fiori nell'erba (croci di due quadrati con trasparenza) ---
  let _fl = null;
  function flowerAssets() { if (_fl) return _fl; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.strokeStyle = '#3f6a26'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { const x = 8 + i * 9 + Math.random() * 4; g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + 3, 40, x + (Math.random() - .5) * 6, 18 + Math.random() * 20); g.stroke(); }
    for (let i = 0; i < 9; i++) { const x = 6 + Math.random() * 52, y = 12 + Math.random() * 30; g.fillStyle = '#ffffff'; for (let a = 0; a < 5; a++) { g.beginPath(); g.arc(x + Math.cos(a * 1.257) * 3, y + Math.sin(a * 1.257) * 3, 2.6, 0, 7); g.fill(); } g.fillStyle = '#f2c230'; g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
    const a = new T.PlaneGeometry(0.55, 0.42), b = a.clone(); a.translate(0, 0.21, 0); b.translate(0, 0.21, 0); b.rotateY(Math.PI / 2);
    const P = [...a.toNonIndexed().attributes.position.array, ...b.toNonIndexed().attributes.position.array], U = [...a.toNonIndexed().attributes.uv.array, ...b.toNonIndexed().attributes.uv.array];
    const g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g2.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g2.computeVertexNormals();
    return _fl = { g: g2, m: new T.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: T.DoubleSide }) }; }
  const FCOL = [0xffffff, 0xf2d43a, 0xe0453a, 0xb07ad8, 0xf29ac0, 0xffffff, 0xf2d43a];
  function vitaChunk(ch, idx, add) {
    if (!VITA.ok || !idx.length) return; let w = ROAD_W / 2; const people = [], bars = [], flags = [], arcs = [], flowers = [];
    const dirAt = i => { const a = Math.max(0, i - 2), b = Math.min(RX.length - 1, i + 2); let dx = RX[b] - RX[a], dz = RZ[b] - RZ[a]; const L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };
    idx.forEach(i => { w = hwOf(i); const [dx, dz] = dirAt(i), nx = -dz, nz = dx, zn = vitaZone(i);
      if (zn && i === zn.k) arcs.push({ i, t: zn.t });
      [-1, 1].forEach(sd => { const P = (off, u) => [RX[i] + nx * sd * off + dx * (u || 0), RZ[i] + nz * sd * off + dz * (u || 0)], face = Math.atan2(-nx * sd, -nz * sd);
        const town = townSide(i, sd), free = (x, z, m) => offRoad(x, z, m) && !onSide(x, z, m) && nearBuilding(x, z, 4) > 0.6;
        if (zn) { // tifo: transenna e due-tre file di persone
          if (i % 1 === 0) { const p = P(w + 0.55, 0); if (free(p[0], p[1], 0.4)) bars.push([p[0], town ? vY(p[0], p[1], RY[i]) + 0.19 : stripY(i, w + 0.55, p[0], p[1]), p[1], Math.atan2(-dz, dx)]); }
          for (let r = 0; r < 3; r++) for (let u = 0; u < 3; u++) { if (hsh(i * 7.1 + sd * 3 + r * 11 + u * 5) < 0.18) continue; const off = w + 1.05 + r * 0.62 + hsh(i + r + u) * 0.2, p = P(off, u * 1.0 - 1 + hsh(i * 3 + u) * 0.4);
            if (free(p[0], p[1], 0.8)) people.push({ x: p[0], y: town ? vY(p[0], p[1], RY[i]) + 0.19 : stripY(i, off, p[0], p[1]), z: p[1], a: face, wave: 0.55 }); }
          if (i % 7 === 0) { const p = P(w + 2.9, 0.5); if (free(p[0], p[1], 1.5)) flags.push([p[0], town ? vY(p[0], p[1], RY[i]) + 0.19 : stripY(i, w + 2.9, p[0], p[1]), p[1], Math.atan2(-dz, dx), i]); }
          return; }
        if (DUP[i] || BR[i] || zpPark(i, sd)) return;
        if (town) { // paese: gruppetti sul marciapiede
          if (hsh(i * 2.3 + sd * 5.7) < 0.2) { const nG = 1 + Math.floor(hsh(i * 4.1 + sd) * 3); for (let u = 0; u < nG; u++) { const off = w + 0.9 + hsh(i * 9 + u) * 0.6, p = P(off, u * 0.55);
              if (free(p[0], p[1], 0.6)) people.push({ x: p[0], y: vY(p[0], p[1], RY[i]) + 0.19, z: p[1], a: face + (u ? (hsh(u + i) - 0.5) * 1.6 : 0), wave: 0.3 }); } }
          return; }
        // campagna: chiazze di fiori nel bordo erboso
        const patch = RY[i] + e0 > 2100 || nearSea(RX[i], RZ[i]) ? 1 : hsh(Math.floor(RD[i] / 25) * 2 + (sd > 0 ? 1 : 0) + 0.3); if (patch < 0.45) { const nf = 2 + Math.floor(hsh(i * 1.7 + sd) * 4);
          for (let u = 0; u < nf; u++) { const off = w + 0.5 + hsh(i * 5 + u * 3 + sd) * 3, p = P(off, hsh(i * 7 + u) * 3 - 1.5); if (offRoad(p[0], p[1], 0.3) && !onSide(p[0], p[1], 0.3) && nearBuilding(p[0], p[1], 4) > 1.5) flowers.push([p[0], stripY(i, off, p[0], p[1]), p[1], hsh(i * 11 + u), FCOL[Math.floor(patch * 100 + u) % FCOL.length]]); } }
        // qualche tifoso anche in salita (pendenza > 5%)
        if (i > 3 && (RY[i] - RY[i - 3]) / 9 > 0.05 && hsh(i * 3.3 + sd * 1.1) < 0.025) { const off = w + 1.4, p = P(off); if (free(p[0], p[1], 0.8)) people.push({ x: p[0], y: stripY(i, off, p[0], p[1]), z: p[1], a: face, wave: 0.7 }); }
      }); });
    const m = new T.Matrix4(), qt = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1), col = new T.Color();
    if (people.length) crowdMeshes(people).forEach(add);
    if (bars.length) { const bm = new T.InstancedMesh(barrierGeo(), SH.grey || new T.MeshLambertMaterial({ color: 0x9aa0a4 }), bars.length);
      bars.forEach(([x, y, z, a], k) => { e.set(0, a, 0); qt.setFromEuler(e); m.compose(new T.Vector3(x, y, z), qt, one); bm.setMatrixAt(k, m); }); bm.castShadow = true; bm.frustumCulled = false; add(bm); }
    flags.forEach(([x, y, z, a, i]) => { const po = new T.Mesh(shared().spole, shared().grey); po.scale.y = 1.9; po.position.set(x, y + 2.25, z); po.castShadow = true; add(po);
      const fg = new T.Mesh(new T.PlaneGeometry(1.2, 0.8, 8, 1), flagMat().clone()); fg.material.map = flagTex(Math.floor(hsh(i) * 60)); fg.material.onBeforeCompile = flagMat().onBeforeCompile;
      fg.geometry.translate(0.6, 0, 0); fg.position.set(x, y + 4.0, z); fg.rotation.y = a; fg.userData.own = true; add(fg); });
    arcs.forEach(({ i, t }) => { const [dx, dz] = dirAt(i), nx = -dz, nz = dx, y = RY[i], span = 2 * hwOf(i) + 2.2, txt = t === 'cima' ? 'GPM · MALANOMAX | CICLOAPP' : '⭐ FINE SEGMENTO · CICLOAPP';
      const red = new T.MeshLambertMaterial({ color: 0xc8102e }); [-1, 1].forEach(sd => { const p = new T.Mesh(new T.BoxGeometry(0.7, 5.2, 0.7), red); p.position.set(RX[i] + nx * sd * span / 2, y + 2.6, RZ[i] + nz * sd * span / 2); p.castShadow = true; p.userData.own = true; add(p); });
      const bm = new T.MeshLambertMaterial({ map: bannerTex(txt, '#111111', '#ffffff') }), beam = new T.Mesh(new T.BoxGeometry(span + 0.7, 1.1, 0.5), [red, red, red, red, bm, bm]);
      beam.position.set(RX[i], y + 5.6, RZ[i]); beam.rotation.y = Math.atan2(-nz, nx); beam.castShadow = true; beam.userData.own = true; add(beam); });
    if (flowers.length) { const F = flowerAssets(), fm = new T.InstancedMesh(F.g, F.m, flowers.length);
      flowers.forEach(([x, y, z, r, c], k) => { e.set(0, r * 6.283, 0); qt.setFromEuler(e); const s = 0.7 + r * 0.6; m.compose(new T.Vector3(x, y, z), qt, new T.Vector3(s, s, s)); fm.setMatrixAt(k, m); col.setHex(c); fm.setColorAt(k, col); });
      fm.frustumCulled = false; add(fm); }
  }

  // ---------- monumenti riconoscibili (19/12/2026): fatti a mano, alla quota vera (q = metri s.l.m. del piede) ----------
  const MON = [{ nome: 'Superga', lat: 45.08087, lon: 7.76799, q: 669, r: 80, lib: 170, vista: 260, pad: { q: 664.5, a: -96, b: 62, c: -44, d: 44, m: 42 }, fn: () => buildSuperga() },
    { nome: 'Mole Antonelliana', lat: 45.06903, lon: 7.69326, q: 240, r: 45, fn: () => buildMole() },
    { nome: 'Sacra di San Michele', lat: 45.09770, lon: 7.34315, q: 955, r: 70, fn: () => buildSacra() }];
  function monInit() { MON.forEach(M => { M.x = X(M.lon); M.z = Z(M.lat); }); }
  function monNear(x, z) { for (const M of MON) if (M.x != null && Math.hypot(x - M.x, z - M.z) < M.r) return true; return false; }
  // 23/12/2026: niente alberi attorno a Superga (la coprivano dalla strada) e inquadratura che si allarga quando il monumento e' davanti e vicino
  function monLib(x, z) { for (const M of MON) if (M.lib && M.x != null && Math.hypot(x - M.x, z - M.z) < M.lib) return true; return false; }
  let lgT = 0; C3.largo = 0;
  function monLargo(bx, bz, fx, fz) { let w = 0; for (const M of MON) { if (!M.vista || M.x == null || !M.grp) continue; const dx = M.x - bx, dz = M.z - bz, d = Math.hypot(dx, dz), c = (dx * fx + dz * fz) / (d || 1);
      if (d < M.vista && c > 0.6) w = Math.max(w, Math.min(1, (M.vista - d) / 80) * Math.min(1, (c - 0.6) / 0.2)); }
    const t = performance.now(), dt = Math.min(0.1, (t - lgT) / 1000); lgT = t; C3.largo += (w - C3.largo) * Math.min(1, dt * 1.2); if (C3.largo < 0.002 && !w) C3.largo = 0; return C3.largo; }
  // terreno spianato sotto il monumento e il suo piazzale (rettangolo a..b, c..d attorno al centro, raccordo di m metri)
  // il piano sta 0,9 m sopra il punto piu' vicino della strada pedalata (entro 170 m), altrimenti alla quota p.q
  function padY(M) { if (M.py === undefined) { let b = 170 * 170, k = -1; for (let i = 0; i < RX.length; i++) { const q = (RX[i] - M.x) ** 2 + (RZ[i] - M.z) ** 2; if (q < b) { b = q; k = i; } } M.py = k < 0 ? null : RY[k] + 0.9; }
    return M.py == null ? M.pad.q - (bias || 0) - e0 : M.py; }
  function monPad(x, z, y) { for (const M of MON) { const p = M.pad; if (!p || M.x == null) continue; const dx = x - M.x, dz = z - M.z, r = Math.hypot(Math.max(p.a - dx, 0, dx - p.b), Math.max(p.c - dz, 0, dz - p.d)); if (r >= p.m) continue;
      const t = r / p.m, s = t * t * (3 - 2 * t), q = padY(M); return q + (y - q) * s; } return y; }
  function monTick() { MON.forEach(M => { if (M.x == null) return; const d = Math.hypot(M.x - C3.pos.x, M.z - C3.pos.z);
      if (!M.grp && d < 30000) { M.grp = M.fn(); M.grp.position.set(M.x, M.q - (bias || 0) - e0, M.z); sc.add(M.grp); log('3D: monumento ' + M.nome); }
      if (M.grp && !M.dem && bias != null && M.pad) { M.grp.position.y = padY(M); M.dem = true; }
      if (M.grp && !M.dem && bias != null) { let mn = 1e9; for (const [a, b] of [[0, 0], [15, 0], [-15, 0], [0, 15], [0, -15]]) { const h = demH(LAT(M.z + b), LON(M.x + a)); if (h != null) mn = Math.min(mn, h - LB(M.x + a, M.z + b) - e0); }
        M.grp.position.y = mn < 1e8 ? mn - 0.5 : M.q - bias - e0; M.dem = mn < 1e8; } }); }
  const monMat = c => new T.MeshLambertMaterial({ color: new T.Color(c).convertSRGBToLinear() });
  function monAdd(G) { return (geo, mat, x, y, z, ry) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.castShadow = m.receiveShadow = true; G.add(m); return m; }; }
  // costolature su una cupola (ellissoide di raggio r e altezza r*sy con base a y0)
  function monRibs(add, mat, n, r, sy, y0, th, cx, cz) { for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, P = [];
      for (let i = 0; i <= 12; i++) { const f = i / 12 * Math.PI / 2 * 0.96; P.push(new T.Vector3((cx || 0) + Math.cos(a) * Math.cos(f) * (r + 0.15), y0 + Math.sin(f) * r * sy, (cz || 0) + Math.sin(a) * Math.cos(f) * (r + 0.15))); }
      add(new T.TubeGeometry(new T.CatmullRomCurve3(P), 16, th, 5), mat, 0, 0, 0); } }
  function buildSuperga() { const G = new T.Group(), add = monAdd(G);
    const stone = monMat('#d9bf8a'), light = monMat('#efe4cb'), dark = monMat('#3a3530'), dome = monMat('#9fa9a2'), rib = monMat('#e4dcc7'), roof = monMat('#9a5a45'), win = monMat('#4a4640'), gold = monMat('#c9a54a'), gravel = monMat('#cdbf9f');
    // la facciata guarda a ovest (verso Torino): davanti = -x
    add(new T.BoxGeometry(46, 13, 60), stone, 34, 6.5, 0); add(new T.BoxGeometry(47, 1, 61), roof, 34, 13.4, 0);   // convento dietro
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) for (let f = 0; f < 2; f++) add(new T.BoxGeometry(2.2, 2.6, 0.3), win, 14 + i * 5, 3.5 + f * 5, s * 30.1);
    add(new T.BoxGeometry(14, 22, 52), stone, -2, 11, 0);                                                          // corpo tra i campanili
    add(new T.CylinderGeometry(17, 17, 24, 40), stone, 0, 12, 0); add(new T.CylinderGeometry(18, 18, 1.4, 40), light, 0, 24.5, 0);   // chiesa rotonda e cornicione
    add(new T.CylinderGeometry(11.5, 11.5, 13, 40), stone, 0, 31.5, 0);                                             // tamburo
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; add(new T.BoxGeometry(0.9, 12, 0.9), light, Math.cos(a) * 11.9, 31.5, Math.sin(a) * 11.9); if (k % 2) add(new T.BoxGeometry(1.8, 5, 0.4), win, Math.cos(a + 0.2) * 11.6, 32, Math.sin(a + 0.2) * 11.6, Math.PI / 2 - a - 0.2); }
    add(new T.CylinderGeometry(12.3, 12.3, 1, 40), light, 0, 38.3, 0);
    const dg = new T.SphereGeometry(12, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2); dg.scale(1, 1.45, 1); add(dg, dome, 0, 38.5, 0);   // cupola
    monRibs(add, rib, 16, 12, 1.45, 38.5, 0.28);
    add(new T.CylinderGeometry(2.4, 2.6, 6, 16), light, 0, 57, 0); add(new T.ConeGeometry(2.8, 3.5, 16), dome, 0, 61.7, 0); add(new T.SphereGeometry(0.7, 10, 8), gold, 0, 63.8, 0);   // lanterna
    add(new T.BoxGeometry(0.25, 3, 0.25), dark, 0, 65.8, 0); add(new T.BoxGeometry(1.4, 0.25, 0.25), dark, 0, 66.3, 0);
    for (const s of [-1, 1]) { const z = s * 22; add(new T.BoxGeometry(8, 34, 8), stone, 4, 17, z); add(new T.BoxGeometry(8.8, 1, 8.8), light, 4, 34.5, z);   // campanili
      add(new T.BoxGeometry(6.5, 9, 6.5), stone, 4, 39.5, z); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(new T.BoxGeometry(dz ? 2.4 : 0.3, 5.5, dz ? 0.3 : 2.4), dark, 4 + dx * 3.3, 39.5, z + dz * 3.3);
      const cap = new T.SphereGeometry(3.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 1.4, 1); add(cap, dome, 4, 44, z); add(new T.ConeGeometry(0.9, 4, 10), dome, 4, 50.8, z); add(new T.BoxGeometry(0.2, 2, 0.2), dark, 4, 53.5, z); }
    add(new T.BoxGeometry(66, 16, 58), stone, 24, -8, 0);   // fondamenta: il terreno scende, prima restava sospesa
    add(new T.BoxGeometry(16, 1.6, 30), light, -24, 0.8, 0);                                                        // gradini
    for (let i = 0; i < 8; i++) add(new T.CylinderGeometry(0.85, 0.95, 14, 14), light, -29, 8.6, -11.6 + i * 3.31);   // pronao con 8 colonne
    for (const z of [-11.6, -8.3, 8.3, 11.6]) add(new T.CylinderGeometry(0.85, 0.95, 14, 14), light, -23.5, 8.6, z);
    add(new T.BoxGeometry(14, 2.2, 28), light, -24, 16.7, 0); add(new T.BoxGeometry(0.4, 8, 4), dark, -17.2, 5.6, 0);
    const sh = new T.Shape(); sh.moveTo(-14.5, 0); sh.lineTo(14.5, 0); sh.lineTo(0, 6.5); sh.closePath(); const pg = new T.ExtrudeGeometry(sh, { depth: 14, bevelEnabled: false }); pg.rotateY(Math.PI / 2); add(pg, light, -31, 17.8, 0);   // frontone
    add(new T.BoxGeometry(150, 3, 80), gravel, -16, -1.25, 0);   // piazzale piatto tutto attorno alla chiesa, a filo del terreno spianato
    add(new T.BoxGeometry(56, 0.12, 9), light, -60, 0.3, 0);                                                       // piazzale davanti
    for (const s of [-1, 1]) { add(new T.BoxGeometry(150, 0.9, 0.6), light, -16, 0.7, s * 39.7); add(new T.BoxGeometry(0.6, 0.9, 32), light, -90.7, 0.7, s * 24);
      for (let i = 0; i < 4; i++) { add(new T.CylinderGeometry(0.09, 0.12, 5, 8), dark, -84 + i * 16, 2.7, s * 30); add(new T.SphereGeometry(0.32, 10, 8), light, -84 + i * 16, 5.3, s * 30); } }   // muretti
    return G; }
  function buildMole() { const G = new T.Group(), add = monAdd(G);
    const stone = monMat('#d6c7a6'), light = monMat('#ece3cf'), dome = monMat('#8e989e'), rib = monMat('#c9ccc6'), dark = monMat('#3a3632'), gold = monMat('#d4b04a');
    add(new T.BoxGeometry(40, 30, 40), stone, 0, 15, 0);                                                            // basamento
    for (const [ux, uz] of [[1, 0], [0, 1]]) for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const t = -18 + i * 3.6; add(new T.CylinderGeometry(0.55, 0.6, 9, 10), light, ux ? s * 20.6 : t, 24, uz ? s * 20.6 : t);
      for (let f = 0; f < 2; f++) add(new T.BoxGeometry(ux ? 0.3 : 1.6, 3.2, ux ? 1.6 : 0.3), dark, ux ? s * 20.2 : t + 1.8, 6 + f * 8, uz ? s * 20.2 : t + 1.8); }
    add(new T.BoxGeometry(42, 2, 42), light, 0, 30, 0); add(new T.BoxGeometry(36, 9, 36), stone, 0, 35.5, 0); add(new T.BoxGeometry(37.5, 1.2, 37.5), light, 0, 40.4, 0);
    const prof = []; for (let i = 0; i <= 14; i++) { const t = i / 14; prof.push(new T.Vector2(Math.max(4.5, 25 * Math.pow(1 - t, 0.62)), t * 62)); }
    const dg = new T.LatheGeometry(prof, 4); dg.rotateY(Math.PI / 4); add(dg, dome, 0, 41, 0);                      // cupola a padiglione
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const P = prof.map(p => new T.Vector3(dx * p.x * 0.707, 41 + p.y, dz * p.x * 0.707)); add(new T.TubeGeometry(new T.CatmullRomCurve3(P), 20, 0.5, 5), rib, 0, 0, 0); }
    add(new T.BoxGeometry(10, 3, 10), light, 0, 104.5, 0); add(new T.BoxGeometry(8, 9, 8), stone, 0, 110.5, 0);   // lanterna a due piani
    for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) add(new T.CylinderGeometry(0.35, 0.35, 9, 8), light, dx * 4.6, 110.5, dz * 4.6);
    add(new T.BoxGeometry(9.5, 1.2, 9.5), light, 0, 115.6, 0); add(new T.BoxGeometry(6, 7, 6), stone, 0, 119.8, 0); add(new T.BoxGeometry(7, 1, 7), light, 0, 123.7, 0);
    add(new T.CylinderGeometry(0.5, 2.6, 40, 12), rib, 0, 144, 0); add(new T.SphereGeometry(0.9, 10, 8), gold, 0, 165, 0);   // guglia e stella
    for (let k = 0; k < 5; k++) { const sp = add(new T.BoxGeometry(0.25, 2.6, 0.25), gold, 0, 165, 0); sp.rotation.z = k / 5 * Math.PI; }
    return G; }
  function buildSacra() { const G = new T.Group(), add = monAdd(G);
    const rock = monMat('#7c7466'), stone = monMat('#8d8272'), dstone = monMat('#6f665a'), roof = monMat('#5b5650'), dark = monMat('#2c2925');
    const r = new T.DodecahedronGeometry(30, 1); r.scale(1.3, 0.75, 1); add(r, rock, 0, -6, 0);                   // sperone di roccia
    add(new T.BoxGeometry(44, 26, 26), stone, 0, 23, 0); add(new T.BoxGeometry(46, 1.5, 28), dstone, 0, 36.5, 0);  // chiesa sul monte
    const rf = new T.CylinderGeometry(0.1, 15, 9, 4, 1); rf.rotateY(Math.PI / 4); rf.scale(1.55, 1, 0.95); add(rf, roof, 0, 41.5, 0);
    add(new T.CylinderGeometry(9, 10, 30, 7), dstone, 24, 15, 0);                                                   // abside sul lato della valle
    for (let i = 0; i < 6; i++) add(new T.BoxGeometry(0.4, 5, 1.6), dark, -22.2, 20 + (i % 2) * 8, -9 + (i >> 1) * 9);
    add(new T.BoxGeometry(9, 44, 9), stone, -14, 22, -16); add(new T.ConeGeometry(7, 9, 4), roof, -14, 48.5, -16, Math.PI / 4);   // campanile
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(new T.BoxGeometry(dz ? 2.2 : 0.3, 4, dz ? 0.3 : 2.2), dark, -14 + dx * 4.6, 39, -16 + dz * 4.6);
    add(new T.BoxGeometry(18, 16, 14), dstone, -30, 8, 12); add(new T.CylinderGeometry(4, 4.5, 22, 10), stone, 30, 12, 18);   // monastero nuovo e torre della Bell'Alda
    return G; }
  // ---------- PAESI PIENI (19/12/2026 sera): case da 220 a 800 m dal percorso, semplici (muri + tetto), una sola forma per pezzo ----------
  function farAdd(R, cx, cz, rh, touched) { const bk = bucket(cx, cz); bk.far = bk.far || []; if (bk.far.length > 6000) return; let rr = 0; R.forEach(p => { rr = Math.max(rr, Math.hypot(p[0] - cx, p[1] - cz)); });
    if (rr < 1.5) return; bk.far.push({ P: R, cx, cz, h: rh && rh !== 5 ? Math.min(rh, 60) : 6.5 });
    const hk = Math.floor(cx / 50) + ',' + Math.floor(cz / 50); let l = bldHash.get(hk); if (!l) bldHash.set(hk, l = []); l.push([cx, cz, rr, R]); if (touched) touched.add(Math.floor(cx / CH) + ',' + Math.floor(cz / CH)); }
  function farMesh(ch, L) { const P = [], C = [], wc = new T.Color(), rc = new T.Color();
    for (const B of L) { if (monNear(B.cx, B.cz)) continue; let pts = B.P[0][0] === B.P[B.P.length - 1][0] && B.P[0][1] === B.P[B.P.length - 1][1] ? B.P.slice(0, -1) : B.P.slice(); if (pts.length < 3) continue;
      const y0 = terrainY(B.cx, B.cz) - 0.4, y1 = y0 + 0.4 + B.h, hb = hsh(B.cx * 0.137 + B.cz * 0.713), riv = nearSea(B.cx, B.cz);
      wc.set(riv ? RIVIERA[Math.floor(hb * 997) % RIVIERA.length] : PLASTER[Math.floor(hb * 997) % PLASTER.length]).convertSRGBToLinear(); rc.set(riv || B.h > 14 ? '#8f8c86' : (hb < 0.5 ? '#a4532f' : '#b8643a')).convertSRGBToLinear();
      for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], sh = 0.82 + 0.18 * Math.abs(Math.sin(Math.atan2(b[1] - a[1], b[0] - a[0]) + 0.7));
        [[a, y0], [b, y0], [b, y1], [a, y0], [b, y1], [a, y1]].forEach(([p, y]) => { P.push(p[0], y, p[1]); C.push(wc.r * sh, wc.g * sh, wc.b * sh); }); }
      let tri; try { tri = T.ShapeUtils.triangulateShape(pts.map(p => new T.Vector2(p[0], p[1])), []); } catch (e) { tri = []; }
      const ry = y1 + (riv || B.h > 14 ? 0.05 : 0.6); tri.forEach(t => t.forEach(i => { P.push(pts[i][0], ry, pts[i][1]); C.push(rc.r, rc.g, rc.b); })); }
    if (!P.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
    const ms = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); ms.receiveShadow = true; if (ch._NEW) ch._NEW.push(ms); else { ch.grp.add(ms); ch.decoObjs.push(ms); } }
  // ---------- ZONA DI PARTENZA del percorso di prova (Carignano, 19/12/2026 sera), fatta a mano ----------
  // riferimento: foto Mapillary 2015 (utente cesaregerbino, CC BY-SA) + OpenStreetMap: condomini rosso mattone e beige a 3 piani con sottotetto,
  // muretto con siepe davanti, auto parcheggiate a destra, rotonda con aiuola (anello OSM di raggio ~9,4 m)
  const ZP = { la: 44.91071, lo: 7.67219, rla: 44.910949, rlo: 7.673006, on: false };
  let _carG = null;
  function carGeos() { if (_carG) return _carG; const sh = new T.Shape(), L = 2.05;
    sh.moveTo(-L, 0.34); sh.lineTo(-1.62, 0.34); sh.absarc(-1.3, 0.34, 0.38, Math.PI, 0, true); sh.lineTo(0.98, 0.34); sh.absarc(1.3, 0.34, 0.38, Math.PI, 0, true); sh.lineTo(L, 0.34);
    sh.lineTo(L, 0.62); sh.quadraticCurveTo(L, 0.84, 1.8, 0.88); sh.lineTo(1.05, 1.0); sh.quadraticCurveTo(0.6, 1.4, 0.3, 1.44); sh.lineTo(-0.7, 1.43); sh.quadraticCurveTo(-1.05, 1.38, -1.3, 1.02);
    sh.lineTo(-1.85, 0.96); sh.quadraticCurveTo(-L, 0.94, -L, 0.75); sh.lineTo(-L, 0.34);
    const ex = (shape, depth, bev) => { const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals(); return g; };
    const body = ex(sh, 1.62, 0.03);
    const wn = new T.Shape(); wn.moveTo(-1.36, 1.0); wn.quadraticCurveTo(-1.1, 1.4, -0.7, 1.43); wn.lineTo(0.3, 1.43); wn.quadraticCurveTo(0.66, 1.42, 1.12, 0.98); wn.lineTo(-1.36, 1.0);
    const glass = ex(wn, 1.70, 0.03);
    _carG = { body, glass, tyre: new T.CylinderGeometry(0.32, 0.32, 0.22, 18), rim: new T.CylinderGeometry(0.2, 0.2, 0.02, 14), lampR: new T.BoxGeometry(0.34, 0.12, 0.04), lampF: new T.BoxGeometry(0.3, 0.1, 0.04),
      wheels: [[-0.78, 1.3], [0.78, 1.3], [-0.78, -1.3], [0.78, -1.3]], box: new T.BoxGeometry(1, 1, 1), plate: new T.PlaneGeometry(0.52, 0.12), arch: new T.CylinderGeometry(0.4, 0.4, 0.2, 18, 1, true, 0, Math.PI),
      mDark: new T.MeshLambertMaterial({ color: 0x202224 }), mPlate: (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 30; const g = c.getContext('2d'); g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 128, 30); g.fillStyle = '#1f4fbf'; g.fillRect(0, 0, 14, 30); g.fillRect(114, 0, 14, 30); g.fillStyle = '#111'; g.font = 'bold 20px monospace'; g.textAlign = 'center'; g.fillText('CL 019 MX', 64, 22); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return new T.MeshLambertMaterial({ map: t }); })(), mGlass: new T.MeshPhongMaterial({ color: 0x1a2227, shininess: 100, specular: 0x888888 }), mTyre: new T.MeshLambertMaterial({ color: 0x141414 }),
      mRim: new T.MeshPhongMaterial({ color: 0xbfc3c6, shininess: 60 }), mRed: new T.MeshBasicMaterial({ color: 0xb3161c }), mWhite: new T.MeshBasicMaterial({ color: 0xf3f1e6 }) };
    return _carG; }
  function zpPark(i, sd) { return ZP.on && sd > 0 && i >= ZP.i0 - 2 && i <= ZP.i0 + 16; }
  function zpCasa(B) { if (!ZP.on) return; const dx = B.cx - ZP.x, dz = B.cz - ZP.z; if (Math.hypot(dx, dz) > 95 || B.cx > ZP.x - 4 || B.ty === 'church') return;
    B.ty = 'apartments'; B.lv = 4; B.h = 11.8; B.wc = hsh(B.cx * 0.3 + B.cz) < 0.5 ? '#a9583c' : '#e3cfac'; }
  function zpBuild() { // solo la PARTENZA (primi 600 m del giro): se il giro finisce dove parte, l'arrivo non conta (prima prendeva il punto d'arrivo, al contrario)
    const zx = X(ZP.lo), zz = Z(ZP.la); let i0 = -1, bd = 15; for (let i = 0; i < Math.min(RX.length - 4, 200); i++) { const d = Math.hypot(RX[i] - zx, RZ[i] - zz); if (d < bd && segDir(i)[1] < -0.7) { bd = d; i0 = i; } } if (i0 < 0) return;   /* e solo dove il giro va verso nord, nella via del parcheggio (il giro nocciole fa prima 10 m indietro) */ ZP.on = true; ZP.x = RX[i0]; ZP.z = RZ[i0]; ZP.i0 = i0;
    setTimeout(zpObjs, 12000); setTimeout(zpObjs, 45000); }   // muretti, auto e rotonda quando case e strade laterali sono arrivate
  function zpObjs() { const i0 = ZP.i0; if (ZP.grp) { sc.remove(ZP.grp); ZP.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    ZP.why = { ws: 0, wb: 0, cs: 0, cb: 0, run: (ZP.why ? ZP.why.run : 0) + 1 }; const G = new T.Group(); ZP.grp = G; const _g = 0, w = ROAD_W / 2, m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1);
    // muretto con siepe a sinistra (dopo il marciapiede) per i primi ~45 m
    const wallG = new T.BoxGeometry(1, 0.55, 0.28), hedG = new T.BoxGeometry(1, 1.05, 0.75), walls = [], heds = [];
    for (let i = Math.max(0, i0 - 3); i < Math.min(RX.length - 1, i0 + 15); i++) { const [dx, dz] = segDir(i), off = w + 2.25, x = RX[i] + dz * off, z = RZ[i] - dx * off, x2 = RX[i + 1] + dz * off, z2 = RZ[i + 1] - dx * off;
      if (onSide((x + x2) / 2, (z + z2) / 2, 0.6)) { ZP.why.ws++; continue; } if (nearBldPoly((x + x2) / 2, (z + z2) / 2) < 0.5) { ZP.why.wb++; continue; } const L = Math.hypot(x2 - x, z2 - z) + 0.05, yaw = Math.atan2(-(z2 - z), x2 - x), y = RY[i] + 0.19;
      e.set(0, yaw, 0); q.setFromEuler(e); walls.push([(x + x2) / 2, y + 0.27, (z + z2) / 2, q.clone(), L]); heds.push([(x + x2) / 2, y + 0.55 + 0.52, (z + z2) / 2, q.clone(), L]); }
    const mk = (geo, mat, L, cast) => { if (!L.length) return; const im = new T.InstancedMesh(geo, mat, L.length); L.forEach(([x, y, z, qq, sx], k) => { m.compose(v.set(x, y, z), qq, new T.Vector3(sx, 1, 1)); im.setMatrixAt(k, m); }); im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; G.add(im); };
    mk(wallG, new T.MeshLambertMaterial({ color: 0xb9b4aa }), walls, true); mk(hedG, new T.MeshLambertMaterial({ color: 0x3f6b2e }), heds, true);
    // lato destro: parcheggio a pettine (posti di traverso, 2,5 m), poi cordolo e marciapiede; dove c'è una casa troppo vicina resta una corsia stretta senza posti
    const cars = [];
    { const PA = [], SW = [], LN = [], q4 = (A, a, b, c, d) => A.push(...a, ...b, ...c, ...a, ...c, ...d), qU = [], sU = [];
      const deep = i => { const [dx, dz] = segDir(i), x = RX[i] - dz * (w + 5.6), z = RZ[i] + dx * (w + 5.6); return nearBldPoly(x, z) > 0.6 && !onSide(x, z, 0.5) ? 5.2 : 2.4; };
      for (let i = Math.max(0, i0 - 2); i <= Math.min(RX.length - 2, i0 + 16); i++) { const [dx, dz] = segDir(i), [ex, ez] = segDir(i + 1), P = (k, o, y) => [RX[k] - (k === i ? dz : ez) * o, y, RZ[k] + (k === i ? dx : ex) * o];
        const y0 = RY[i] + 0.04, y1 = RY[i + 1] + 0.04, D = Math.min(deep(i), deep(i + 1));
        q4(PA, P(i, w - 0.05, y0), P(i + 1, w - 0.05, y1), P(i + 1, w + D, y1), P(i, w + D, y0));
        q4(SW, P(i, w + D, y0 + 0.15), P(i + 1, w + D, y1 + 0.15), P(i + 1, w + D + 1.8, y1 + 0.15), P(i, w + D + 1.8, y0 + 0.15)); [RD[i] / 1.6, 0, RD[i + 1] / 1.6, 0, RD[i + 1] / 1.6, 1.4, RD[i] / 1.6, 0, RD[i + 1] / 1.6, 1.4, RD[i] / 1.6, 1.4].forEach(u => sU.push(u));
        q4(SW, P(i, w + D, y0 - 0.05), P(i + 1, w + D, y1 - 0.05), P(i + 1, w + D, y1 + 0.15), P(i, w + D, y0 + 0.15)); [0, 0, 1, 0, 1, 0.12, 0, 0, 1, 0.12, 0, 0.12].forEach(u => sU.push(u));
        if (D > 5 && i >= i0 && i < i0 + 15) { // righe dei posti e auto, ogni 2,5 m lungo la via
          for (let t = Math.ceil(RD[i] / 2.5) * 2.5; t < RD[i + 1]; t += 2.5) { const f = (t - RD[i]) / 3, x0 = RX[i] + (RX[i + 1] - RX[i]) * f, z0 = RZ[i] + (RZ[i + 1] - RZ[i]) * f, y = y0 + (y1 - y0) * f, th = 0.06;
            const A = [x0 - dz * (w + 0.4), y + 0.012, z0 + dx * (w + 0.4)], B = [x0 - dz * (w + D - 0.1), y + 0.012, z0 + dx * (w + D - 0.1)];
            q4(LN, [A[0] - dx * th, A[1], A[2] - dz * th], [B[0] - dx * th, B[1], B[2] - dz * th], [B[0] + dx * th, B[1], B[2] + dz * th], [A[0] + dx * th, A[1], A[2] + dz * th]);
            const xc = x0 + dx * 1.25 - dz * (w + 2.75), zc = z0 + dz * 1.25 + dx * (w + 2.75);
            const dd = t - RD[i0], slot = [15, 27.5, 40].some(v => Math.abs(dd - v) < 1.2) && !cars.some(c => Math.abs(c[5] - dd) < 8);
            if (slot && Math.hypot(xc - RX[0], zc - RZ[0]) > 12 && !onSide(xc, zc, 1.0) && nearBldPoly(xc, zc) > 2.4) cars.push([xc, y, zc, Math.atan2(-dz, dx), Math.floor(hsh(t * 1.3) * 6), dd]); } } }
      const mesh = (A, U, mat) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(A, 3)); if (U) g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); const ms = new T.Mesh(g, mat); ms.receiveShadow = true; ms.frustumCulled = false; G.add(ms); };
      mesh(PA, null, new T.MeshLambertMaterial({ color: 0x55585b, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      mesh(SW, sU, walkMat()); if (LN.length) mesh(LN, null, new T.MeshBasicMaterial({ color: 0xe9e9e2, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); }
    if (cars.length) { const CG = carGeos(), CC = [0xd6d6d3, 0xf2f2ef, 0x2a2c30, 0x9ea3a8, 0x6d7278, 0x2b3a55, 0xe9e7e1, 0x7a1f22];
      cars.forEach(([x, y, z, yaw, c], n) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = yaw; const bm = new T.MeshPhongMaterial({ color: CC[Math.floor(hsh(x * 0.37 + z * 1.1) * CC.length)], shininess: 80, specular: 0x666666 });
        const b = new T.Mesh(CG.body, bm), gl = new T.Mesh(CG.glass, CG.mGlass); [b, gl].forEach(o => { o.castShadow = true; g.add(o); });
        CG.wheels.forEach(([wx, wz]) => { const t = new T.Mesh(CG.tyre, CG.mTyre); t.rotation.z = Math.PI / 2; t.position.set(wx, 0.32, wz); g.add(t); const r = new T.Mesh(CG.rim, CG.mRim); r.rotation.z = Math.PI / 2; r.position.set(wx + Math.sign(wx) * 0.115, 0.32, wz); g.add(r); });
        [[0, 0.5, 2.07, 1.78, 0.26, 0.16], [0, 0.5, -2.07, 1.78, 0.26, 0.16], [-0.84, 0.36, 0, 0.06, 0.12, 2.2], [0.84, 0.36, 0, 0.06, 0.12, 2.2]].forEach(([px, py, pz, sx, sy, sz]) => { const o = new T.Mesh(CG.box, CG.mDark); o.scale.set(sx, sy, sz); o.position.set(px, py, pz); g.add(o); });
        [-1, 1].forEach(sd => { const m2 = new T.Mesh(CG.box, bm); m2.scale.set(0.2, 0.1, 0.12); m2.position.set(sd * 0.92, 1.02, 0.78); g.add(m2); });
        [[2.16, 0], [-2.16, Math.PI]].forEach(([pz, ry]) => { const pl = new T.Mesh(CG.plate, CG.mPlate); pl.position.set(0, 0.5, pz); pl.rotation.y = ry; g.add(pl); });
        [-0.58, 0.58].forEach(a => { const l = new T.Mesh(CG.lampR, CG.mRed); l.position.set(a, 0.8, -2.1); g.add(l); const f = new T.Mesh(CG.lampF, CG.mWhite); f.position.set(a, 0.7, 2.1); g.add(f); }); G.add(g); }); }
    // rotonda: aiuola con cordolo, prato, cespugli e fiori; cartelli di dare precedenza e rotatoria all'ingresso
    { const cx = X(ZP.rlo), cz = Z(ZP.rla); let dmin = 1e9, ic = -1; for (let i = i0; i < Math.min(RX.length, i0 + 150); i++) { const d = Math.hypot(RX[i] - cx, RZ[i] - cz); if (d < dmin) { dmin = d; ic = i; } }
      if (dmin < 30) { const ri = Math.max(1.2, Math.min(6.5, dmin - w - 0.5)), y = RY[ic] + 0.04;
        const curb = new T.Mesh(new T.CylinderGeometry(ri, ri, 0.22, 40, 1, true), new T.MeshLambertMaterial({ color: 0xd9d6cf, side: T.DoubleSide })); curb.position.set(cx, y + 0.11, cz); G.add(curb);
        const gr = new T.Mesh(new T.CircleGeometry(ri - 0.05, 40), new T.MeshLambertMaterial({ color: 0x5f8a3a })); gr.rotation.x = -Math.PI / 2; gr.position.set(cx, y + 0.2, cz); gr.receiveShadow = true; G.add(gr);
        const bush = new T.InstancedMesh(treeGeo('bush'), leafMat('bush'), 7), col = new T.Color(); for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, r = k ? ri * 0.55 : 0, s = k ? 0.8 : 1.3; e.set(0, a, 0); q.setFromEuler(e); m.compose(v.set(cx + Math.cos(a) * r, y + 0.2 + s * 0.5, cz + Math.sin(a) * r), q, new T.Vector3(s, s * 0.8, s)); bush.setMatrixAt(k, m); col.setHSL(0.26, 0.45, 0.3); col.multiplyScalar(1.6); bush.setColorAt(k, col); }
        bush.castShadow = true; G.add(bush);
        const fl = new T.InstancedMesh(new T.SphereGeometry(0.16, 6, 4), new T.MeshLambertMaterial({ color: 0xffffff }), 40); for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283, r = ri - 0.6 - hsh(k) * 0.5; m.compose(v.set(cx + Math.cos(a) * r, y + 0.32, cz + Math.sin(a) * r), q.identity(), one); fl.setMatrixAt(k, m); fl.setColorAt(k, col.set([0xf2c94c, 0xe85d75, 0xf4f1ea, 0xff8c42][k % 4])); } G.add(fl);
        // ingresso: primo punto a meno di 20 m dal centro
        let ie = -1; for (let i = i0; i <= ic; i++) if (Math.hypot(RX[i] - cx, RZ[i] - cz) < 20) { ie = Math.max(i0, i - 1); break; }
        if (ie >= 0) { const [dx, dz] = segDir(ie), x = RX[ie] - dz * (w + 0.9), z = RZ[ie] + dx * (w + 0.9), yy = RY[ie], yaw = Math.atan2(-dx, -dz), S = shared();
          const po = new T.Mesh(S.spole, S.grey); po.position.set(x, yy + 1.2, z); G.add(po);
          const tx = (kind) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
            if (kind) { g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fillStyle = '#1f5fbf'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 9; for (let k = 0; k < 3; k++) { const a0 = k * 2.094 + 0.3; g.beginPath(); g.arc(64, 64, 30, a0, a0 + 1.4); g.stroke(); const a1 = a0 + 1.4, ax = 64 + Math.cos(a1) * 30, ay = 64 + Math.sin(a1) * 30; g.beginPath(); g.moveTo(ax + Math.cos(a1) * 12, ay + Math.sin(a1) * 12); g.lineTo(ax - Math.cos(a1) * 12, ay - Math.sin(a1) * 12); g.lineTo(ax - Math.sin(a1) * 14, ay + Math.cos(a1) * 14); g.closePath(); g.fillStyle = '#fff'; g.fill(); } }
            else { g.beginPath(); g.moveTo(6, 14); g.lineTo(122, 14); g.lineTo(64, 116); g.closePath(); g.fillStyle = '#c8102e'; g.fill(); g.beginPath(); g.moveTo(30, 28); g.lineTo(98, 28); g.lineTo(64, 90); g.closePath(); g.fillStyle = '#f7f7f2'; g.fill(); }
            const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return new T.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: T.DoubleSide }); };
          [[2.25, 1], [1.45, 0]].forEach(([h, k]) => { const pl = new T.Mesh(S.plate, tx(k)); pl.scale.setScalar(k ? 0.75 : 0.9); pl.position.set(x + Math.sin(yaw) * 0.06, yy + h, z + Math.cos(yaw) * 0.06); pl.rotation.y = yaw; G.add(pl); }); } } }
    ZP.why.walls = walls.length; ZP.why.cars = cars.length; sc.add(G); log('3D: zona di partenza fatta a mano (Carignano) ' + JSON.stringify(ZP.why)); }
  // ---------- PONTI (19/12/2026 sera): dove il percorso passa su un ponte di OpenStreetMap: impalcato, parapetti, ringhiere e piloni fino alla valle vera ----------
  const BRG = { grp: null, t: 0 };
  function brMark(lines) { const w = ROAD_W / 2; let n = 0;
    for (const Ln of lines) for (let k = 0; k + 1 < Ln.length; k++) { const ax = X(Ln[k][0]), az = Z(Ln[k][1]), bx = X(Ln[k + 1][0]), bz = Z(Ln[k + 1][1]), L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let t = 0; t <= L; t += 2) { const x = ax + ux * t, z = az + uz * t, i = segNearIdx(x, z, w + 5); if (i < 0) continue; const [dx, dz] = segDir(i); if (Math.abs(ux * dx + uz * dz) < 0.8) continue;
        if (!BR[i]) { BR[i] = 1; n++; } } }
    if (n) { clearTimeout(BRG.t); BRG.t = setTimeout(brBuild, 800); } }
  function baseY(x, z) { const h = demH(LAT(z), LON(x)); return h == null ? null : h - LB(x, z) - e0; }
  function brBuild__() { if (!sc) return; const N = RX.length;
    // buchi di 1-2 punti chiusi, ponticelli sotto i 12 m tolti
    for (let i = 1; i < N - 2; i++) if (!BR[i] && BR[i - 1] && (BR[i + 1] || BR[i + 2])) BR[i] = 1;
    const runs = []; for (let i = 0; i < N; i++) { if (!BR[i]) continue; let j = i; while (j + 1 < N && BR[j + 1]) j++; if ((j - i) * 3 < 12) { for (let k = i; k <= j; k++) BR[k] = 0; } else runs.push([i, j]); i = j; }
    // bordi erbosi rifatti senza i ponti
    stripIdx();
    if (BRG.grp) { sc.remove(BRG.grp); BRG.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } const G = new T.Group(); BRG.grp = G;
    const mC = new T.MeshLambertMaterial({ color: 0xb9b6ae }), mS = new T.MeshLambertMaterial({ color: 0x8a959c }), mR = new T.MeshPhongMaterial({ color: 0x5e6a72, specular: 0x666666, shininess: 30 });
    let w = ROAD_W / 2; const P = { c: [], s: [], r: [] }, quad = (A, a, b, c, d) => A.push(...a, ...b, ...c, ...a, ...c, ...d);
    const box = (A, cx, cy, cz, sx, sy, sz, yaw) => { const co = Math.cos(yaw), si = Math.sin(yaw), V = [];
      for (const [u, v, h] of [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]) { const lx = u * sx / 2, lz = v * sz / 2; V.push([cx + lx * co + lz * si, cy + h * sy / 2, cz - lx * si + lz * co]); }
      [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7], [3, 2, 1, 0]].forEach(f => quad(A, V[f[0]], V[f[1]], V[f[2]], V[f[3]])); };
    // trave tra due punti qualsiasi (sezione sw x sh)
    const beam = (A, p, q, sw, sh) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, f = d.map(v => v / L), hz = Math.hypot(f[0], f[2]), s = hz > 0.05 ? [-f[2] / hz, 0, f[0] / hz] : [1, 0, 0], u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
      const V = (o, i, j) => [0, 1, 2].map(k => o[k] + s[k] * i * sw / 2 + u[k] * j * sh / 2), C = [p, q].map(o => [V(o, -1, -1), V(o, 1, -1), V(o, 1, 1), V(o, -1, 1)]); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; quad(A, C[0][k], C[0][n], C[1][n], C[1][k]); } };
    const acqua = (a, b) => { for (let i = a; i <= b; i++) { const l = waH.get(Math.floor(RX[i] / 100) + ',' + Math.floor(RZ[i] / 100)); if (l && l.some(Q => pip(RX[i], RZ[i], Q.P))) return true; } return false; };
    trnBuild(runs); let nb = 0, nArc = 0;
    runs.forEach(([a, b]) => { nb++; const arc = (b - a) * 3 >= 60 && acqua(a, b), nSp = arc ? Math.max(1, Math.round((b - a) * 3 / 55)) : 0;
      if (arc) { nArc++; const at = t => { const f = a + (b - a) * t, i = Math.min(b - 1, Math.floor(f)), v = f - i; let [dx, dz] = segDir(i); const [ex, ez] = segDir(i + 1); dx += (ex - dx) * v; dz += (ez - dz) * v; const L = Math.hypot(dx, dz) || 1; return { x: RX[i] + (RX[i + 1] - RX[i]) * v, z: RZ[i] + (RZ[i + 1] - RZ[i]) * v, y: RY[i] + (RY[i + 1] - RY[i]) * v, nx: -dz / L, nz: dx / L, w: hwOf(i) + 1.0 }; };
        const sp = (b - a) * 3 / nSp, H = Math.max(6.8, Math.min(10, sp * 0.16)), NS = 16;
        for (let s = 0; s < nSp; s++) { const pt = (k, sd) => { const u = k / NS, o = at((s + u) / nSp); return [o.x + o.nx * sd * o.w, o.y + 0.25 + H * 4 * u * (1 - u), o.z + o.nz * sd * o.w, o.y]; };
          for (let k = 0; k < NS; k++) [-1, 1].forEach(sd => { const p = pt(k, sd), q = pt(k + 1, sd); beam(P.c, p, q, 0.62, 0.85); if (k > 1 && k < NS - 1) beam(P.c, [p[0], p[3] + 0.2, p[2]], [p[0], p[1] - 0.3, p[2]], 0.17, 0.17); });
          for (let k = 2; k <= NS - 2; k++) { const p = pt(k, -1), q = pt(k, 1); if (p[1] - p[3] > 5.6 && k % 2 === 0) beam(P.c, [p[0], p[1], p[2]], [q[0], q[1], q[2]], 0.42, 0.5); } }
        for (let i = a; i < b; i++) [-1, 1].forEach(sd => { const [n0x, n0z] = nor(i), [n1x, n1z] = nor(i + 1), w0 = hwOf(i) + 1.0, w1 = hwOf(i + 1) + 1.0; beam(P.c, [RX[i] + n0x * sd * w0, RY[i] - 0.15, RZ[i] + n0z * sd * w0], [RX[i + 1] + n1x * sd * w1, RY[i + 1] - 0.15, RZ[i + 1] + n1z * sd * w1], 0.7, 1.0); }); } const a0 = Math.max(0, a - 1), b0 = Math.min(N - 1, b + 1);
      for (let i = a0; i < b0; i++) { w = hwOf(i); const [dx, dz] = segDir(i), [ex, ez] = segDir(i + 1), n0 = [-dz, dx], n1 = [-ez, ex], y0 = RY[i] + 0.04, y1 = RY[i + 1] + 0.04;
        [-1, 1].forEach(sd => { const p = o => [RX[i] + n0[0] * sd * o, RZ[i] + n0[1] * sd * o], q = o => [RX[i + 1] + n1[0] * sd * o, RZ[i + 1] + n1[1] * sd * o];
          const A0 = p(w), A1 = p(w + 0.55), B0 = q(w), B1 = q(w + 0.55);
          // cordolo in cemento (sopra e fuori) e trave laterale sotto l'impalcato
          quad(P.c, [A0[0], y0 + 0.35, A0[1]], [B0[0], y1 + 0.35, B0[1]], [B1[0], y1 + 0.35, B1[1]], [A1[0], y0 + 0.35, A1[1]]);
          quad(P.c, [A0[0], y0 - 0.02, A0[1]], [B0[0], y1 - 0.02, B0[1]], [B0[0], y1 + 0.35, B0[1]], [A0[0], y0 + 0.35, A0[1]]);
          quad(P.c, [A1[0], y0 - 1.5, A1[1]], [B1[0], y1 - 1.5, B1[1]], [B1[0], y1 + 0.35, B1[1]], [A1[0], y0 + 0.35, A1[1]]);
          // ringhiera: corrimano e montanti
          const R0 = p(w + 0.35), R1 = q(w + 0.35); quad(P.r, [R0[0], y0 + 1.12, R0[1]], [R1[0], y1 + 1.12, R1[1]], [R1[0], y1 + 1.2, R1[1]], [R0[0], y0 + 1.2, R0[1]]);
          quad(P.r, [R0[0], y0 + 0.7, R0[1]], [R1[0], y1 + 0.7, R1[1]], [R1[0], y1 + 0.75, R1[1]], [R0[0], y0 + 0.75, R0[1]]);
          if (i % 1 === 0) box(P.r, R0[0], y0 + 0.77, R0[1], 0.07, 0.85, 0.07, 0); });
        // sotto dell'impalcato
        const L0 = [RX[i] - n0[0] * (w + 0.55), RZ[i] - n0[1] * (w + 0.55)], L1 = [RX[i + 1] - n1[0] * (w + 0.55), RZ[i + 1] - n1[1] * (w + 0.55)], Q0 = [RX[i] + n0[0] * (w + 0.55), RZ[i] + n0[1] * (w + 0.55)], Q1 = [RX[i + 1] + n1[0] * (w + 0.55), RZ[i + 1] + n1[1] * (w + 0.55)];
        quad(P.c, [L0[0], y0 - 1.5, L0[1]], [Q0[0], y0 - 1.5, Q0[1]], [Q1[0], y1 - 1.5, Q1[1]], [L1[0], y1 - 1.5, L1[1]]);
        quad(P.c, [L0[0], y0 - 0.02, L0[1]], [L1[0], y1 - 0.02, L1[1]], [Q1[0], y1 - 0.02, Q1[1]], [Q0[0], y0 - 0.02, Q0[1]]); }
      // piloni ogni ~30 m (non alle teste), a coppie
      const len = (b - a) * 3, np = arc ? nSp - 1 : Math.max(0, Math.round(len / 30) - 1);
      for (let k = 1; k <= np; k++) { const i = a + Math.round((b - a) * k / (np + 1)); w = hwOf(i); const [dx, dz] = segDir(i), yaw = Math.atan2(dx, dz), top = RY[i] - 1.5;
        [-1, 1].forEach(sd => { const x = RX[i] - dz * sd * (w - 0.6), z = RZ[i] + dx * sd * (w - 0.6), by = baseY(x, z), bot = Math.min(top - 1, by == null ? top - 8 : by - 1.5);
          if (top - bot > 0.5) box(P.s, x, (top + bot) / 2, z, 1.1, top - bot, 1.1, yaw); });
        box(P.s, RX[i], top - 0.45, RZ[i], 2 * w + 1.6, 0.9, 1.4, Math.atan2(dx, dz)); } });
    [[P.c, mC], [P.s, mS], [P.r, mR]].forEach(([A, m]) => { if (!A.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(A, 3)); g.computeVertexNormals();
      const ms = new T.Mesh(g, m); m.side = T.DoubleSide; ms.castShadow = ms.receiveShadow = true; ms.frustumCulled = false; G.add(ms); });
    sc.add(G);
    // pezzi di terreno sotto i ponti rifatti con la valle vera
    if (LBD.size && runs.length) { LBD.clear(); lbBuild(); }   // coi ponti trovati la quota si rimisura senza di loro (sotto resta la valle)
    const ks = new Set(); runs.forEach(([a, b]) => { for (let i = a; i <= b; i += 3) for (const [ox, oz] of [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]]) ks.add(Math.floor((RX[i] + ox) / CH) + ',' + Math.floor((RZ[i] + oz) / CH)); });
    let rf = 0; ks.forEach(k => { const ch = chunks.get(k); if (ch && !ch.pending) { dropChunk(k); rf++; } }); if (rf) plan(true);
    if (nb) log('3D: ' + nb + ' ponti sul percorso' + (nArc ? ', ' + nArc + ' con le arcate' : '')); }
  // ---------- STRADE LATERALI (19/12/2026 sera): le altre strade da OpenFreeMap (livello transportation), fino a 300 m dal percorso ----------
  // non si pedalano: asfalto (o sterrato) appoggiato sul terreno, sotto la strada del percorso agli incroci; marciapiedi e arredo si interrompono dove entrano
  const SRW = { motorway: 11, trunk: 10.5, primary: 9, secondary: 7.5, tertiary: 6.5, minor: 5.5, service: 3.5, track: 3, path: 1.6 };
  const SR = { byCh: new Map(), cell: new Map() };
  function srAddTile__(vt, tx, ty, touched) { const TR = vt.layers.transportation; if (!TR) return; const w = ROAD_W / 2; try { for (let i = 0; i < RX.length; i++) if (BR[i] && Math.floor(lon2tx(LON(RX[i]), VTZ)) === tx && Math.floor(lat2ty(LAT(RZ[i]), VTZ)) === ty) { clearTimeout(BRG.t); BRG.t = setTimeout(brBuild, 800); break; } hwTile(TR, tx, ty); } catch (e) { log('3D larghezza strada: ' + e.message); }
    for (let n = 0; n < TR.length; n++) { const f = TR.feature(n), pr = f.properties, hw0 = SRW[pr.class]; if (!hw0) continue; if (pr.brunnel === 'tunnel') continue;
      const g = f.toGeoJSON(tx, ty, VTZ).geometry; if (!g) continue; const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      if (pr.brunnel === 'bridge') { if (pr.class !== 'path') brMark(lines); continue; }
      const hw = hw0 / 2, kind = pr.class === 'track' ? 1 : pr.class === 'path' ? 2 : 0;
      if (kind === 0) for (const Ln of lines) if (Ln.length > 6) { const ax = X(Ln[0][0]), az = Z(Ln[0][1]), bx = X(Ln[Ln.length - 1][0]), bz = Z(Ln[Ln.length - 1][1]); if (Math.hypot(ax - bx, az - bz) < 1.5) {   // 22/12: anello chiuso = rotonda
        let cx = 0, cz = 0; Ln.forEach(p => { cx += X(p[0]); cz += Z(p[1]); }); cx /= Ln.length; cz /= Ln.length; let rs = 0, mn = 1e9, mxr = 0; Ln.forEach(p => { const r = Math.hypot(X(p[0]) - cx, Z(p[1]) - cz); rs += r; mn = Math.min(mn, r); mxr = Math.max(mxr, r); });
        const Rr = rs / Ln.length; if (Rr >= 5 && Rr <= 40 && mxr - mn < Rr * 0.4 && nearRoute(cx, cz, Rr + 10)) rgAdd(cx, cz, Rr); } }
      for (const Ln of lines) for (let k = 0; k + 1 < Ln.length; k++) { const ax = X(Ln[k][0]), az = Z(Ln[k][1]), bx = X(Ln[k + 1][0]), bz = Z(Ln[k + 1][1]), L = Math.hypot(bx - ax, bz - az); if (L < 0.2) continue;
        const ux = (bx - ax) / L, uz = (bz - az) / L, np = Math.ceil(L / 4);
        for (let q = 0; q < np; q++) { const t0 = q / np * L, t1 = (q + 1) / np * L, x0 = ax + ux * t0, z0 = az + uz * t0, x1 = ax + ux * t1, z1 = az + uz * t1, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
          if (!nearRoute(mx, mz, 300)) continue;
          if (kind === 2 && urbanAt(mx, mz)) continue;   // in paese i sentieri sono marciapiedi e piste: niente strisce di terra
          const lim = kind ? w + 10 : w + hw + 1.5, nr = nearRoad(mx, mz, lim + 1.5); if (nr && nr.r < lim) { const i = segNearIdx(mx, mz, lim + 3); if (i >= 0) { const [dx, dz] = segDir(i); if (Math.abs(ux * dx + uz * dz) > 0.75) continue; } }   // è la strada del percorso: c'è già
          if (nr && nr.r < lim && kind !== 2) jxCand(mx, mz, ux, uz, hw, kind);   // 22/12: sbocco sul percorso
          const pc = [x0, z0, x1, z1, hw, kind], ck = Math.floor(mx / CH) + ',' + Math.floor(mz / CH); let l = SR.byCh.get(ck); if (!l) SR.byCh.set(ck, l = []); l.push(pc); if (touched) touched.add(ck);
          const ek = Math.floor(mx / 20) + ',' + Math.floor(mz / 20); let e = SR.cell.get(ek); if (!e) SR.cell.set(ek, e = []); e.push(pc); } } } }
  // un punto è sopra una strada laterale? (per non mettere marciapiedi, siepi, paletti e persone in mezzo al suo sbocco)
  function onSide(x, z, m) { const cx = Math.floor(x / 20), cz = Math.floor(z / 20);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = SR.cell.get((cx + a) + ',' + (cz + b)); if (l) for (const p of l) if (segD(x, z, [p[0], p[1]], [p[2], p[3]]) < p[4] + m) return true; }
    return jxOn(x, z, m); }
  let _srM = null;
  function srMats() { if (_srM) return _srM; const mk = (base, dots, a) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 2600; i++) { const v = dots[0] + Math.random() * dots[1] | 0; g.fillStyle = 'rgba(' + v + ',' + (v - a) + ',' + (v - 2 * a) + ',.45)'; g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random(), 1 + Math.random()); }
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4;
      return new T.MeshLambertMaterial({ map: t, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -1.5 }); };
    _srM = [mk('#4f5254', [50, 90], 0), mk('#9c8b6c', [110, 80], 8), mk('#8a7658', [90, 70], 10)]; [1.5, 1.2, 1].forEach((f, k) => { _srM[k].polygonOffsetFactor = _srM[k].polygonOffsetUnits = -f; }); return _srM; }   // dove si incrociano vince l'asfalto
  function srY(x, z) { const nr = nearRoad(x, z, 12.5); if (nr && nr.r < 10.25 && !BR[nr.k]) return nr.y + 0.02 - 0.3 * Math.max(0, nr.r - nr.w) / (10.25 - nr.w); return terrainY(x, z) + 0.2; }
  function srChunk(ch, add) { const l = SR.byCh.get(ch.ci + ',' + ch.cj); if (!l || !l.length) return; const P = [[], [], []], U = [[], [], []];
    // vicino alla strada del giro ogni pezzo si taglia a fettine e si tengono solo quelle fuori dall'asfalto: le sterrate si fermano al bordo, le strade laterali entrano di 40 cm (lì c'è il raccordo)
    const l2 = []; for (const p of l) { const [x0, z0, x1, z1, hw, kind] = p, nr = nearRoad((x0 + x1) / 2, (z0 + z1) / 2, 5.6 + hw + 4); if (!nr) { l2.push(p); continue; }
      const L = Math.hypot(x1 - x0, z1 - z0) || 1, px = -(z1 - z0) / L * hw, pz = (x1 - x0) / L * hw, n = Math.max(2, Math.ceil(L / 0.5)), at = t => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t], via = (x, z, m) => { const q = nearRoad(x, z, 6.6); return q && !BR[q.k] && q.r < q.w + m; };
      const fuori = k => { const a = at(k / n), b = at((k + 1) / n), c = at((k + 0.5) / n); if (!kind) return !via(c[0], c[1], -0.4); return !via(c[0], c[1], 0.05) && ![a, b].some(q => via(q[0] + px, q[1] + pz, 0.05) || via(q[0] - px, q[1] - pz, 0.05)); };
      for (let k = 0; k < n; k++) { if (!fuori(k)) continue; let j = k; while (j + 1 < n && fuori(j + 1)) j++; const a = at(k / n), b = at((j + 1) / n); l2.push([a[0], a[1], b[0], b[1], hw, kind, kind > 0 || k > 0, kind > 0 || j + 1 < n]); k = j; } }
    for (const [x0, z0, x1, z1, hw, kind, t0, t1] of l2) { const L = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / L, uz = (z1 - z0) / L, nx = -uz * hw, nz = ux * hw, ex = ux * 0.35, ez = uz * 0.35;
      const A = t0 ? [x0, z0] : [x0 - ex, z0 - ez], B = t1 ? [x1, z1] : [x1 + ex, z1 + ez], pts = [[A[0] - nx, A[1] - nz], [A[0] + nx, A[1] + nz], [B[0] + nx, B[1] + nz], [B[0] - nx, B[1] - nz]].map(p => [p[0], srY(p[0], p[1]), p[1]]);
      const v0 = (x0 * 0.7 + z0 * 0.3) / 4, v1 = v0 + L / 4, uw = hw / 2;
      [[0, 0, v0], [1, uw, v0], [2, uw, v1], [0, 0, v0], [2, uw, v1], [3, 0, v1]].forEach(([k, u, v]) => { P[kind].push(...pts[k]); U[kind].push(u, v); }); }
    { const Wl = [], Gr = [], qd = (A, a, b, c, d) => A.push(...a, ...b, ...c, ...a, ...c, ...d); let n = 0;
      for (const [x0, z0, x1, z1, hw, kind] of l) { n++; if (kind || hw < 3.6) continue; const nr = nearRoad((x0 + x1) / 2, (z0 + z1) / 2, 18); if (nr && !BR[nr.k]) continue; const L = Math.hypot(x1 - x0, z1 - z0) || 1, px = -(z1 - z0) / L, pz = (x1 - x0) / L, at = (x, z, o, h) => { const X2 = x + px * o, Z2 = z + pz * o; return [X2, srY(X2, Z2) + h, Z2]; };
        const striscia = (o, s) => qd(Wl, at(x0, z0, o - s, 0.03), at(x0, z0, o + s, 0.03), at(x1, z1, o + s, 0.03), at(x1, z1, o - s, 0.03)); striscia(hw - 0.35, 0.08); striscia(0.35 - hw, 0.08); if (Math.floor((x0 * pz - z0 * px) / 4) % 3 === 0) striscia(0, 0.07);
        if (hw >= 5.2) [-1, 1].forEach(sd => { const o = sd * (hw + 0.45); qd(Gr, at(x0, z0, o, 0.4), at(x1, z1, o, 0.4), at(x1, z1, o, 0.74), at(x0, z0, o, 0.74)); const c = at(x0, z0, o + sd * 0.06, 0), ex = (x1 - x0) / L * 0.07, ez = (z1 - z0) / L * 0.07; qd(Gr, [c[0] - ex, c[1] - 0.2, c[2] - ez], [c[0] + ex, c[1] - 0.2, c[2] + ez], [c[0] + ex, c[1] + 0.7, c[2] + ez], [c[0] - ex, c[1] + 0.7, c[2] - ez]); }); }
      if (!srChunk.m) srChunk.m = [new T.MeshLambertMaterial({ color: 0xdededa, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2.6, polygonOffsetUnits: -2.6 }), new T.MeshLambertMaterial({ color: 0x9aa1a6, side: T.DoubleSide })];
      [Wl, Gr].forEach((A, k) => { if (!A.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(A, 3)); g.computeVertexNormals(); const N = g.attributes.normal; if (!k) for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); const ms = new T.Mesh(g, srChunk.m[k]); ms.frustumCulled = false; ms.receiveShadow = true; ms.userData.own = true; add(ms); }); }
    const M = srMats(); P.forEach((pp, kind) => { if (!pp.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pp, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U[kind], 2)); g.computeVertexNormals();
      const ms = new T.Mesh(g, M[kind]); ms.receiveShadow = true; ms.frustumCulled = false; ms.userData.own = true; add(ms); }); }
  // ---------- INCROCI e ROTONDE (22/12/2026): raccordo d'asfalto agli sbocchi (niente erba agli angoli), riga di dare precedenza e cartelli;
  // rotonde vere dagli anelli chiusi di OpenFreeMap: anello d'asfalto, isola con cordolo e prato, righe, cartelli all'ingresso ----------
  const JX = { c: [], rings: [], pl: [], cell: new Map(), grp: null, t: 0, why: {} };
  function jxCell(x, z, r) { const k = Math.floor(x / 20) + ',' + Math.floor(z / 20); let l = JX.cell.get(k); if (!l) JX.cell.set(k, l = []); l.push([x, z, r]); }
  function jxOn(x, z, m) { for (const r of JX.rings) if (Math.hypot(x - r.cx, z - r.cz) < r.R + 3.5 + m) return true;
    const cx = Math.floor(x / 20), cz = Math.floor(z / 20); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = JX.cell.get((cx + a) + ',' + (cz + b)); if (l) for (const q of l) if (Math.hypot(x - q[0], z - q[1]) < q[2] + m) return true; }
    return false; }
  function jxSoon() { clearTimeout(JX.t); JX.t = setTimeout(() => { try { jxBuild(); } catch (e) { log('3D incroci: ' + e.message); } }, 1500); }
  function jxCand(mx, mz, ux, uz, hw, kind) { const w = ROAD_W / 2, i = segNearIdx(mx, mz, w + hw + 6); if (i < 0 || DUP[i] || BR[i]) return; const [dx, dz] = segDir(i), nx = -dz, nz = dx;
    const sd = ((mx - RX[i]) * nx + (mz - RZ[i]) * nz) >= 0 ? 1 : -1; let sx = ux, sz = uz; if ((sx * nx + sz * nz) * sd < 0) { sx = -sx; sz = -sz; } if (Math.abs(sx * dx + sz * dz) > 0.75) return;
    for (const c of JX.c) if (c.sd === sd && Math.abs(c.i - i) < 6 && Math.hypot(RX[c.i] - RX[i], RZ[c.i] - RZ[i]) < 10) { if (hw > c.hw) { c.hw = hw; c.kind = kind; } return; }
    let jx = RX[i], jz = RZ[i]; const den = sx * dz - sz * dx; if (Math.abs(den) > 0.25) { const a = ((RX[i] - mx) * dz - (RZ[i] - mz) * dx) / den; const qx = mx + sx * a, qz = mz + sz * a; if (Math.hypot(qx - RX[i], qz - RZ[i]) < 6) { jx = qx; jz = qz; } }
    JX.c.push({ i, sd, sx, sz, hw, kind, jx, jz }); jxCell(jx + sx * (w + 1.5), jz + sz * (w + 1.5), hw + Math.min(4, 1.5 + hw * 0.6) + 0.5); jxSoon(); }
  function rgAdd(cx, cz, R) { if (JX.rings.some(r => Math.hypot(r.cx - cx, r.cz - cz) < 6)) return; if (ZP.on && Math.hypot(X(ZP.rlo) - cx, Z(ZP.rla) - cz) < 18) return;
    JX.rings.push({ cx, cz, R }); jxSoon(); }
  let _jxM = null;
  function jxMats() { if (_jxM) return _jxM; const sm = srMats(); const ring = sm[0].clone(); ring.polygonOffsetFactor = -2.4; ring.polygonOffsetUnits = -2.4; const mouth = [sm[0].clone(), sm[1].clone()]; mouth.forEach(mm => { mm.polygonOffsetFactor = -2.2; mm.polygonOffsetUnits = -2.2; });
    const white = new T.MeshLambertMaterial({ color: 0xeeeee6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const sign = kind => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      if (kind === 'rot') { g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fillStyle = '#1f5fbf'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 9; for (let k = 0; k < 3; k++) { const a0 = k * 2.094 + 0.3, a1 = a0 + 1.4; g.beginPath(); g.arc(64, 64, 30, a0, a1); g.stroke();
          const ax = 64 + Math.cos(a1) * 30, ay = 64 + Math.sin(a1) * 30, tx = -Math.sin(a1), ty = Math.cos(a1); g.beginPath(); g.moveTo(ax + tx * 12, ay + ty * 12); g.lineTo(ax - ty * 10, ay + tx * 10); g.lineTo(ax + ty * 10, ay - tx * 10); g.closePath(); g.fillStyle = '#fff'; g.fill(); } }
      else if (kind === 'prec') { g.beginPath(); g.moveTo(6, 14); g.lineTo(122, 14); g.lineTo(64, 116); g.closePath(); g.fillStyle = '#c8102e'; g.fill(); g.beginPath(); g.moveTo(30, 28); g.lineTo(98, 28); g.lineTo(64, 90); g.closePath(); g.fillStyle = '#f7f7f2'; g.fill(); }
      else { g.beginPath(); g.moveTo(64, 8); g.lineTo(122, 112); g.lineTo(6, 112); g.closePath(); g.fillStyle = '#c8102e'; g.fill(); g.beginPath(); g.moveTo(64, 30); g.lineTo(102, 98); g.lineTo(26, 98); g.closePath(); g.fillStyle = '#f7f7f2'; g.fill();
        g.fillStyle = '#151515'; g.fillRect(58, 44, 12, 48); g.fillRect(44, 62, 40, 7); }
      const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return new T.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: T.DoubleSide }); };
    return _jxM = { ring, mouth, white, rot: sign('rot'), prec: sign('prec'), inc: sign('inc'), curb: new T.MeshLambertMaterial({ color: 0xd9d6cf, side: T.DoubleSide }), pole: new T.MeshLambertMaterial({ color: 0x9aa0a4 }), grass: new T.MeshLambertMaterial({ color: 0x34561a }) }; }
  // bordi erbosi della strada: non dove si ripassa, sui ponti e dentro le rotonde
  function stripIdx() { const N = RX.length, no = new Uint8Array(N); for (let i = 0; i < N; i++) if (BR[i]) no[i] = 1; for (const r of JX.rings) for (let i = 0; i < N; i++) if (!no[i] && Math.hypot(RX[i] - r.cx, RZ[i] - r.cz) < r.R + 3) no[i] = 1;
    const gi = []; for (let i = 0; i < N - 1; i++) if (!(DUP[i] && DUP[i + 1]) && !no[i] && !no[i + 1]) { const k = i * 2; gi.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } STRIPS.forEach(g => g.setIndex(gi)); }
  // 26/12/2026: via i paletti rimasti sull'asfalto delle rotonde (i pezzi di mondo nascono prima che le rotonde siano note)
  function jxPosts() { const z0m = new T.Matrix4().makeScale(0, 0, 0); chunks.forEach(ch => { if (!ch.grp) return; ch.grp.children.forEach(o => { if (!o.userData.posts) return; let u = false; o.userData.posts.forEach((p, k) => { if (JX.rings.some(r => Math.hypot(p[0] - r.cx, p[2] - r.cz) < r.R + 3.5)) { o.setMatrixAt(k, z0m); u = true; } }); if (u) o.instanceMatrix.needsUpdate = true; }); }); }
  function jxBuild() { if (!sc || !C3.ready) return; if (JX.nr !== JX.rings.length) { JX.nr = JX.rings.length; stripIdx(); jxPosts(); } if (JX.grp) { sc.remove(JX.grp); JX.grp.traverse(o => { if (o.geometry && o.userData.own) o.geometry.dispose(); }); }
    const G = new T.Group(); JX.grp = G; let w = ROAD_W / 2; const M = jxMats(), S = shared(), why = JX.why = { incroci: 0, rotonde: 0, cartelli: 0, saltati: 0 };
    const dash = [], signs = [], IP = new Map(), put = (geo, mt, x, y, z, yaw, s) => { let l = IP.get(mt); if (!l) IP.set(mt, l = { geo, L: [] }); l.L.push([x, y, z, yaw, s]); };   // pali e cartelli istanziati: pochi oggetti da disegnare
    const place = (x, y, z, yaw, mats) => { put(S.spole, M.pole, x, y + 1.2, z, 0, 1); mats.forEach(([mt, h, s]) => put(S.plate, mt, x + Math.sin(yaw) * 0.06, y + h, z + Math.cos(yaw) * 0.06, yaw, s)); signs.push([x, z]); why.cartelli++; };
    const free = (x, z) => !signs.some(p => Math.hypot(p[0] - x, p[1] - z) < 25);
    const inRing = (x, z, e) => JX.rings.some(r => Math.hypot(x - r.cx, z - r.cz) < r.R + 3.5 + e);
    // --- sbocchi delle strade laterali ---
    const P = [[], []];
    for (const c of JX.c) { if (BR[c.i] || BR[c.i - 2] || BR[c.i + 2]) { why.saltati++; continue; } if (inRing(c.jx, c.jz, c.hw + 6)) { why.saltati++; continue; }
      w = hwOf(c.i); const i = c.i, [dx, dz] = segDir(i), nx = -dz * c.sd, nz = dx * c.sd, sx = c.sx, sz = c.sz, px = -sz, pz = sx, hw = c.hw, Rc = Math.min(4, 1.5 + hw * 0.6), det = -sx * dz + dx * sz; if (Math.abs(det) < 0.3) { why.saltati++; continue; }
      const cor = sg => { const rx = nx * w - px * hw * sg, rz = nz * w - pz * hw * sg, b = (rx * -dz + dx * rz) / det, a = (sx * rz - sz * rx) / det; return { a, b, x: c.jx + nx * w + dx * a, z: c.jz + nz * w + dz * a }; };
      const L = cor(1), R = cor(-1); if (Math.abs(L.a) > 14 || Math.abs(R.a) > 14) { why.saltati++; continue; }
      const aw = L.a >= R.a ? 1 : -1, pts = [];
      const side = (C, sg, away, rev) => { const A = [C.x + dx * Rc * away, C.z + dz * Rc * away], B = [c.jx + px * hw * sg + sx * (C.b + Rc), c.jz + pz * hw * sg + sz * (C.b + Rc)], q = [];
        for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; q.push([u * u * A[0] + 2 * u * t * C.x + t * t * B[0], u * u * A[1] + 2 * u * t * C.z + t * t * B[1]]); } return rev ? q.reverse() : q; };
      const qL = side(L, 1, aw, false), qR = side(R, -1, -aw, true);
      const ins = c.kind ? -0.06 : 0.5; if (c.kind) [qL, qR].forEach(q => q.forEach(p => { p[0] += nx * 0.05; p[1] += nz * 0.05; })); pts.push([qL[0][0] - nx * ins, qL[0][1] - nz * ins]); pts.push(...qL); pts.push(...qR); pts.push([qR[qR.length - 1][0] - nx * ins, qR[qR.length - 1][1] - nz * ins]);
      const v2 = pts.map(p => new T.Vector2(p[0], p[1])); let tri; try { tri = T.ShapeUtils.triangulateShape(v2, []); } catch (e) { why.saltati++; continue; }
      const yIn = RY[i] + 0.035, kk = c.kind ? 1 : 0, Y = (p, k) => (k === 0 || k === pts.length - 1) ? yIn : srY(p[0], p[1]) + 0.03;
      tri.forEach(t => t.forEach(k => { const p = pts[k]; P[kk].push(p[0], Y(p, k), p[1]); })); why.incroci++;
      if (c.kind === 0 && hw >= 2.4) { const bE = Math.max(L.b, R.b) + 0.7; for (let u = -hw + 0.4; u <= hw - 0.4; u += 0.8) { const x = c.jx + sx * bE + px * u, z = c.jz + sz * bE + pz * u; dash.push([x, srY(x, z) + 0.06, z, Math.atan2(sx, sz)]); }
        const rx = sz, rz = -sx, sp = [c.jx + sx * (bE + 1.2) + rx * (hw + 0.7), c.jz + sz * (bE + 1.2) + rz * (hw + 0.7)];
        if (offRoad(sp[0], sp[1], 0.5) && free(sp[0], sp[1])) place(sp[0], srY(sp[0], sp[1]), sp[1], Math.atan2(sx, sz), [[M.prec, 2.0, 0.8]]);
        if (hw >= 3) { let k = i; while (k > 0 && RD[i] - RD[k] < 55) k--; if (RD[i] - RD[k] >= 50 && !inRing(RX[k], RZ[k], 20)) { const [ex, ez] = segDir(k), x = RX[k] - ez * (w + 0.9), z = RZ[k] + ex * (w + 0.9);
          if (offRoad(x, z, 0.4) && free(x, z)) place(x, RY[k], z, Math.atan2(-ex, -ez), [[M.inc, 2.1, 0.85]]); } } } }
    P.forEach((pp, k) => { if (!pp.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pp, 3)); const uv = []; for (let j = 0; j < pp.length; j += 3) uv.push(pp[j] / 4, pp[j + 2] / 4); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      const ms = new T.Mesh(g, M.mouth[k]); ms.userData.own = true; ms.receiveShadow = true; ms.frustumCulled = false; G.add(ms); });
    // --- rotonde ---
    for (const r of JX.rings) { let ys = 0, n = 0, first = -1; for (let i = 0; i < RX.length; i += 1) { const d = Math.hypot(RX[i] - r.cx, RZ[i] - r.cz); if (d < r.R + 4) { ys += RY[i]; n++; if (first < 0) first = i; } } if (!n) { why.saltati++; continue; }
      // 25/12/2026 sera: le misure sono quelle vere, ma la traccia GPS taglia la curva e passava sopra l'aiuola. L'aiuola ora è il cerchio più grande che sta nell'anello senza toccare la strada del giro (spostata di lato se serve);
      // asfalto su tutto il disco, alla quota della strada anche quando la rotonda è in pendenza (prima era un piatto orizzontale)
      const Ro = r.R + 3.2, R0 = Math.max(2.5, r.R - 3.2), near = []; for (let i = 0; i < RX.length; i++) if (Math.hypot(RX[i] - r.cx, RZ[i] - r.cz) < Ro + 4) near.push(i);
      let ix = r.cx, iz = r.cz, Ri = 0; const st = Math.max(0.5, R0 / 14); for (let a = -R0; a <= R0; a += st) for (let b = -R0; b <= R0; b += st) { const s = Math.hypot(a, b); let q = R0 - s; if (q <= Ri) continue; for (const k of near) { q = Math.min(q, Math.hypot(RX[k] - r.cx - a, RZ[k] - r.cz - b) - hwOf(k) - 0.9); if (q <= Ri) break; } if (q > Ri) { Ri = q; ix = r.cx + a; iz = r.cz + b; } }
      if (!r.pz) { const C = []; for (let k = 0; k < 24; k++) C.push([r.cx + Math.cos(k / 24 * 6.2832) * Ro, r.cz + Math.sin(k / 24 * 6.2832) * Ro]); r.pz = pzAdd(C, r.cx, r.cz, 0.1) || { P: C, q: null }; }
      const pl = r.pz.a === undefined ? null : pzPlane(r.pz), y0 = ys / n, yR = (x, z) => { const b = pl ? pl.y + pl.A * (x - pl.x) + pl.B * (z - pl.z) + 0.1 : y0, nr = nearRoad(x, z, 12); if (!nr || nr.r > 11) return b + 0.09; const e = nr.w + 0.8, t = Math.max(0, Math.min(1, (nr.r - e) / (11 - e))), q = t * t * (3 - 2 * t); return nr.y + (b - nr.y) * q + 0.09; };
      const disc = (cx, cz, ra, rb, dy, mat, na) => { const nr = Math.max(1, Math.ceil((rb - ra) / 2)), P = [], U = [], I = []; for (let j = 0; j <= nr; j++) for (let k = 0; k <= na; k++) { const a = k / na * 6.2832, q = ra + (rb - ra) * j / nr, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; P.push(x, yR(x, z) + dy, z); U.push(x / 4, z / 4); if (j < nr && k < na) { const o = j * (na + 1) + k; I.push(o, o + 1, o + na + 1, o + 1, o + na + 2, o + na + 1); } }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); const N = new Float32Array(P.length); for (let k = 1; k < N.length; k += 3) N[k] = 1; g.setAttribute('normal', new T.BufferAttribute(N, 3)); mat.side = T.DoubleSide; const ms = new T.Mesh(g, mat); ms.userData.own = true; ms.receiveShadow = true; G.add(ms); };
      disc(r.cx, r.cz, 0, Ro, 0, M.ring, 56); disc(r.cx, r.cz, Ro - 0.4, Ro - 0.25, 0.012, M.white, 72); why.rotonde++;
      if (Ri >= 1.2) { disc(ix, iz, Ri + 0.15, Ri + 0.32, 0.012, M.white, 72); disc(ix, iz, 0, Ri, 0.2, M.grass, 48);
        { const P = []; for (let k = 0; k < 48; k++) { const [a, b] = [k, k + 1].map(q => [ix + Math.cos(q / 48 * 6.2832) * Ri, iz + Math.sin(q / 48 * 6.2832) * Ri]), ya = yR(a[0], a[1]), yb = yR(b[0], b[1]); P.push(a[0], ya - 0.1, a[1], a[0], ya + 0.24, a[1], b[0], yb - 0.1, b[1], b[0], yb - 0.1, b[1], a[0], ya + 0.24, a[1], b[0], yb + 0.24, b[1]); }
          const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const cu = new T.Mesh(g, M.curb); cu.userData.own = true; G.add(cu); }
        const nb = Math.max(1, Math.min(12, Math.round(Ri * 1.5))), bush = new T.InstancedMesh(treeGeo('bush'), leafMat('bush'), nb), mm = new T.Matrix4(), qq = new T.Quaternion(), ee = new T.Euler(), vv = new T.Vector3(), ss = new T.Vector3();
        for (let k = 0; k < nb; k++) { const a = k / nb * 6.283 + hsh(r.cx + k), rr = k ? Ri * (0.35 + 0.3 * hsh(k * 3 + r.cz)) : 0, s = Math.min(k ? 0.7 + hsh(k) * 0.4 : 1.2, Ri * 0.45), x = ix + Math.cos(a) * rr, z = iz + Math.sin(a) * rr; ee.set(0, a, 0); qq.setFromEuler(ee); mm.compose(vv.set(x, yR(x, z) + 0.2 + s * 0.45, z), qq, ss.set(s, s, s)); bush.setMatrixAt(k, mm); bush.setColorAt(k, new T.Color().setHSL(0.27 + hsh(k + r.cx) * 0.06, 0.45, 0.28 + hsh(k * 7) * 0.08)); }
        bush.castShadow = true; bush.frustumCulled = false; G.add(bush); }
      // ingressi del percorso: dare precedenza (righe tratteggiate e cartelli rotatoria + dare precedenza a destra)
      for (let i = Math.max(1, first - 30); i < Math.min(RX.length, first + 400); i++) { const d0 = Math.hypot(RX[i - 1] - r.cx, RZ[i - 1] - r.cz), d1 = Math.hypot(RX[i] - r.cx, RZ[i] - r.cz); if (!(d0 > Ro + 0.5 && d1 <= Ro + 0.5)) continue; w = hwOf(i);
        const [ex, ez] = segDir(i); for (let u = -w + 0.4; u <= w - 0.4; u += 0.8) { const x = RX[i] - ez * u, z = RZ[i] + ex * u; dash.push([x, RY[i] + 0.07, z, Math.atan2(ex, ez)]); }
        let k = i; while (k > 0 && RD[i] - RD[k] < 6) k--; const x = RX[k] - ez * (w + 1.0), z = RZ[k] + ex * (w + 1.0); if (offRoad(x, z, 0.4)) place(x, RY[k], z, Math.atan2(-ex, -ez), [[M.rot, 2.25, 0.75], [M.prec, 1.45, 0.9]]); } }
    if (dash.length) { const im = new T.InstancedMesh(new T.PlaneGeometry(0.5, 0.3), M.white, dash.length), mm = new T.Matrix4(), qq = new T.Quaternion(), ee = new T.Euler(), vv = new T.Vector3(), one = new T.Vector3(1, 1, 1);
      dash.forEach((d, k) => { ee.set(-Math.PI / 2, 0, d[3], 'YXZ'); ee.set(-Math.PI / 2, 0, 0); qq.setFromEuler(new T.Euler(0, d[3], 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0))); mm.compose(vv.set(d[0], d[1], d[2]), qq, one); im.setMatrixAt(k, mm); });
      im.userData.own = true; im.frustumCulled = false; G.add(im); }
    // --- inizio e fine paese: dove il percorso entra ed esce dalle zone abitate (OpenFreeMap), col nome del paese più vicino ---
    // abitato = zona residenziale di OpenFreeMap, oppure vicino a un paese con case entro 35 m (Villastellone: il giro passa ai margini, fuori dalla zona residenziale)
    const PR = { city: 2500, town: 1500, village: 900, suburb: 600, hamlet: 350 }, abit = (x, z) => urbanAt(x, z) || (JX.pl.some(q => Math.hypot(q.x - x, q.z - z) < PR[q.c]) && nearBuilding(x, z, 35) < 35);
    if (JX.pl.length) { const st = [], STEP = 10; let last = -1e9; for (let i = 0; i < RX.length; i++) { if (RD[i] - last < STEP) continue; last = RD[i]; st.push([i, abit(RX[i], RZ[i]) ? 1 : 0]); }
      const seg = []; let a = -1; for (let k = 0; k < st.length; k++) { if (st[k][1] && a < 0) a = k; if ((!st[k][1] || k === st.length - 1) && a >= 0) { seg.push([a, k - (st[k][1] ? 0 : 1)]); a = -1; } }
      const mg = []; seg.forEach(q => { const p = mg[mg.length - 1]; if (p && RD[st[q[0]][0]] - RD[st[p[1]][0]] < 120) p[1] = q[1]; else mg.push([q[0], q[1]]); });
      const pri = { city: 0, town: 0, village: 1, suburb: 2, hamlet: 3 }, txc = new Map(), plate = new T.PlaneGeometry(1, 1);
      const tex = (nm, fine) => { const key = nm + (fine ? '|f' : ''); if (txc.has(key)) return txc.get(key); const c = document.createElement('canvas'); c.width = 512; c.height = 192; const g = c.getContext('2d');
        g.fillStyle = fine ? '#f7f7f4' : '#1f4fa8'; g.fillRect(0, 0, 512, 192); g.strokeStyle = fine ? '#151515' : '#f4f4f0'; g.lineWidth = 10; g.strokeRect(14, 14, 484, 164); g.fillStyle = fine ? '#151515' : '#f7f7f4'; let fs = 92; g.font = 'bold ' + fs + 'px Arial, sans-serif'; const t = nm.toUpperCase();
        while (g.measureText(t).width > 450 && fs > 34) { fs -= 4; g.font = 'bold ' + fs + 'px Arial, sans-serif'; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 100);
        if (fine) { g.strokeStyle = '#c8102e'; g.lineWidth = 16; g.beginPath(); g.moveTo(40, 170); g.lineTo(472, 22); g.stroke(); }
        const tt = new T.CanvasTexture(c); tt.encoding = T.sRGBEncoding; tt.anisotropy = 4; const m = new T.MeshLambertMaterial({ map: tt, side: T.DoubleSide }); txc.set(key, m); return m; };
      why.paesi = 0;
      for (const [a0, a1] of mg) { const i0 = st[a0][0], i1 = st[a1][0]; if (RD[i1] - RD[i0] < 150) continue; const im = st[(a0 + a1) >> 1][0];
        let best = null, bd = 1e9; for (const q of JX.pl) { const d = Math.hypot(q.x - RX[im], q.z - RZ[im]) + pri[q.c] * 400; if (d < bd) { bd = d; best = q; } } if (!best || bd > 3500) continue;
        [[i0, false], [i1, true]].forEach(([i, fine]) => { if (i <= 2 || i >= RX.length - 3) return; w = hwOf(i); const [dx, dz] = segDir(i), x = RX[i] - dz * (w + 1.3), z = RZ[i] + dx * (w + 1.3); if (!offRoad(x, z, 0.5)) return;
          const yy = RY[i], yaw = Math.atan2(-dx, -dz), mt = tex(best.n, fine); [-0.55, 0.55].forEach(o => put(S.spole, M.pole, x + Math.cos(yaw) * o, yy + 1.2, z - Math.sin(yaw) * o, 0, 1));
          const pl = new T.Mesh(plate, mt); pl.userData.own = false; pl.scale.set(1.5, 0.56, 1); pl.position.set(x + Math.sin(yaw) * 0.06, yy + 2.0, z + Math.cos(yaw) * 0.06); pl.rotation.y = yaw; pl.castShadow = true; G.add(pl); signs.push([x, z]); why.paesi++; }); } }
    { const mm = new T.Matrix4(), qq = new T.Quaternion(), ee = new T.Euler(), vv = new T.Vector3(), ss = new T.Vector3();
      IP.forEach((l, mt) => { const im = new T.InstancedMesh(l.geo, mt, l.L.length); l.L.forEach((r, k) => { ee.set(0, r[3], 0); qq.setFromEuler(ee); mm.compose(vv.set(r[0], r[1], r[2]), qq, ss.set(r[4], r[4], r[4])); im.setMatrixAt(k, mm); });
        im.castShadow = true; im.frustumCulled = false; G.add(im); }); }
    why.oggetti = G.children.length; sc.add(G); log('3D: incroci e rotonde ' + JSON.stringify(why)); }
  // ---------- SEMAFORI e BENZINAI (19/12/2026 sera): da OpenStreetMap, semafori sempre verdi, benzinai generici senza marchi ----------
  const SEG = { sem: [], fuel: [], grp: null, t: 0 };
  function segNearIdx(x, z, R) { const cx = Math.floor(x / HC), cz = Math.floor(z / HC); let best = R * R, bi = -1;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = hash.get((cx + a) + ',' + (cz + b)); if (l) for (const k of l) { const q = (RX[k] - x) ** 2 + (RZ[k] - z) ** 2; if (q < best) { best = q; bi = k; } } }
    return bi; }
  function segDir(i) { const a = Math.max(0, i - 3), b = Math.min(RX.length - 1, i + 3); let dx = RX[b] - RX[a], dz = RZ[b] - RZ[a]; const L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; }
  function semAdd(x, z) { if (!C3.ready) return; const i = segNearIdx(x, z, 16); if (i < 0) return; if (SEG.sem.some(p => Math.abs(p.i - i) < 6 || Math.hypot(RX[p.i] - RX[i], RZ[p.i] - RZ[i]) < 12)) return;
    SEG.sem.push({ i }); segSoon(); }
  function fuelAdd(x, z) { if (!C3.ready || monNear(x, z)) return; const i = segNearIdx(x, z, 70); if (i < 0) return; if (SEG.fuel.some(p => Math.hypot(p.x0 - x, p.z0 - z) < 45 || Math.abs(p.i - i) < 15)) return;
    const [dx, dz] = segDir(i), nx = -dz, nz = dx, w = Math.max(hwOf(i), (HT[i] || 0) / 2), sd = ((x - RX[i]) * nx + (z - RZ[i]) * nz) >= 0 ? 1 : -1;
    for (const off of [w + 8, w + 11, w + 14]) { const cx = RX[i] + nx * sd * off, cz = RZ[i] + nz * sd * off;
      if (!offRoad(cx, cz, 6.5) || onSide(cx, cz, 6) || nearBuilding(cx, cz, 8) < 4.5) continue;
      SEG.fuel.push({ i, x0: x, z0: z, x: cx, z: cz, y: RY[i], yaw: Math.atan2(dx, dz) }); segSoon(); return; } }
  function segSoon() { clearTimeout(SEG.t); SEG.t = setTimeout(segBuild, 600); }
  let _segM = null;
  function segMats() { if (_segM) return _segM; const tc = document.createElement('canvas'); tc.width = 128; tc.height = 512; const g = tc.getContext('2d');
    g.fillStyle = '#1d6b3a'; g.fillRect(0, 0, 128, 512); g.fillStyle = '#f4f4ee'; g.fillRect(8, 8, 112, 120); g.fillStyle = '#1d6b3a'; g.font = 'bold 74px sans-serif'; g.textAlign = 'center'; g.fillText('⛽', 64, 100);
    g.fillStyle = '#f4f4ee'; g.font = 'bold 26px sans-serif'; ['BENZINA', 'DIESEL', 'GPL'].forEach((t, k) => { g.fillText(t, 64, 190 + k * 70); g.fillStyle = '#ffd54a'; g.fillRect(14, 210 + k * 70, 100, 24); g.fillStyle = '#1b1b1b'; g.font = 'bold 20px monospace'; g.fillText(['1,8', '1,7', '0,7'][k] + '29', 64, 229 + k * 70); g.fillStyle = '#f4f4ee'; g.font = 'bold 26px sans-serif'; });
    const tt = new T.CanvasTexture(tc); tt.encoding = T.sRGBEncoding;
    return _segM = { pole: new T.MeshLambertMaterial({ color: 0x5d6266 }), box: new T.MeshLambertMaterial({ color: 0x1c1d1f }), off: new T.MeshLambertMaterial({ color: 0x2a2626 }),
      green: new T.MeshBasicMaterial({ color: 0x35ff7a }), white: new T.MeshLambertMaterial({ color: 0xf2f2ee }), stripe: new T.MeshLambertMaterial({ color: 0x1d6b3a }), steel: new T.MeshLambertMaterial({ color: 0xc8ccd0 }),
      pump: new T.MeshLambertMaterial({ color: 0xe9ebe6 }), asph: new T.MeshLambertMaterial({ color: 0x55585b }), totem: new T.MeshLambertMaterial({ map: tt }) }; }
  function segBuild__() { if (!sc) return; if (SEG.grp) { sc.remove(SEG.grp); SEG.grp.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); } const G = new T.Group(); SEG.grp = G; const M = segMats();
    const parts = new Map(), put = (key, geo, mat, x, y, z, yaw, lx, ly, lz, sx, sy, sz) => { let p = parts.get(key); if (!p) parts.set(key, p = { geo, mat, L: [] }); const c = Math.cos(yaw), s2 = Math.sin(yaw);
      p.L.push([x + lx * c + lz * s2, y + ly, z - lx * s2 + lz * c, yaw, sx || 1, sy || 1, sz || 1]); };
    const box = new T.BoxGeometry(1, 1, 1), cyl = new T.CylinderGeometry(0.5, 0.5, 1, 10), disk = new T.CircleGeometry(0.11, 14);
    SEG.sem.forEach(({ i }) => { const w = hwOf(i), [dx, dz] = segDir(i), nx = -dz, nz = dx;
      [1, -1].forEach(sd => { const x = RX[i] + nx * sd * (w + 0.8), z = RZ[i] + nz * sd * (w + 0.8); if (!offRoad(x, z, 0.4)) return; const y = RY[i] + 0.05, yaw = sd > 0 ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz);
        put('sp', cyl, M.pole, x, y, z, yaw, 0, 1.6, 0, 0.11, 3.2, 0.11);
        put('sb', box, M.box, x, y, z, yaw, 0, 3.55, 0.05, 0.34, 0.98, 0.26);
        put('sr', disk, M.off, x, y, z, yaw, 0, 3.85, 0.185); put('sa', disk, M.off, x, y, z, yaw, 0, 3.55, 0.185); put('sg', disk, M.green, x, y, z, yaw, 0, 3.25, 0.185); }); });
    SEG.fuel.forEach(({ x, z, y, yaw }) => { // yaw: asse lungo parallelo alla strada
      put('fa', box, M.asph, x, y, z, yaw, 0, -0.08, 0, 13, 0.24, 18);
      put('fc', box, M.white, x, y, z, yaw, 0, 4.9, 0, 8, 0.55, 12); put('fs', box, M.stripe, x, y, z, yaw, 0, 4.72, 0, 8.06, 0.2, 12.06);
      [[-2.6, -4.2], [2.6, -4.2], [-2.6, 4.2], [2.6, 4.2]].forEach(([a, b]) => put('fp', box, M.steel, x, y, z, yaw, a, 2.3, b, 0.3, 4.6, 0.3));
      [-3, 3].forEach(b => { put('fi', box, M.white, x, y, z, yaw, 0, 0.1, b, 1.1, 0.2, 3.2); [-1, 1].forEach(u => put('fu', box, M.pump, x, y, z, yaw, 0, 1.0, b + u * 0.9, 0.6, 1.6, 0.5)); });
      put('ft', box, M.totem, x, y, z, yaw, -5.8, 2.6, -8.2, 1.1, 5.2, 0.35); });
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sv = new T.Vector3();
    parts.forEach(p => { const im = new T.InstancedMesh(p.geo, p.mat, p.L.length); p.L.forEach((r, k) => { e.set(0, r[3], 0); q.setFromEuler(e); m.compose(v.set(r[0], r[1], r[2]), q, sv.set(r[4], r[5], r[6])); im.setMatrixAt(k, m); });
      im.castShadow = p.mat !== M.green; im.receiveShadow = true; im.frustumCulled = false; G.add(im); });
    sc.add(G); log('3D: ' + SEG.sem.length + ' semafori e ' + SEG.fuel.length + ' benzinai'); }
  // ---------- avvio ----------
  C3.dbg = () => ({ rd, sun, sc, sH, T, cam, ZP, JX, jxBuild, onSide, nearBuilding: (x, z) => nearBldPoly(x, z), RX, RZ }); C3.init = async function (o) {
    if (!window.THREE) throw new Error('Three.js non caricato');
    T = THREE; cv = o.canvas; log = o.log || log; status = o.status || status; pfLog = log;
    const R = o.RAW; lat0 = R[0][1]; lon0 = R[0][2]; KX = 111320 * Math.cos(lat0 * Math.PI / 180); KZ = 110540; e0 = o.sm[0];
    for (let d = 0; d <= o.LEN; d += 3) { const p = o.at(d); RD.push(d); RX.push(X(p.lon)); RZ.push(Z(p.lat)); RY.push(o.sm[Math.min(o.sm.length - 1, Math.round(d))] - e0); }
    for (let i = 0; i < RX.length; i++) { hAdd(hash, HC, null, i); if (i % 10 === 0) hAdd(hashC, HCC, null, i); }
    // dove il percorso ripassa sulla stessa strada (andata e ritorno) il GPS la mette 5–10 m di lato e a quote diverse.
    // 19/12/2026: ogni punto del ripasso si appoggia ESATTAMENTE sul passaggio di prima (entro 14 m, stessa direzione o opposta, almeno 180 m prima).
    // 26/12/2026 (gradino nella rotonda al km 4 delle nocciole): a giri, così la terza passata si appoggia sulla seconda GIÀ raccordata (prima su quella grezza);
    // se l'appoggio cambia strada si raccorda in 60 m (prima saltava anche di 18 m); la quota è una sola anche dove il giro si incrocia entro 5 m (non sui cavalcavia).
    // DUP (strada già disegnata) vale solo dove sotto c'è davvero la strada di prima.
    { const N = RX.length, R = 14, GAP = 20, RAMP = 25, SK = 60, t0 = performance.now(), f32 = () => new Float32Array(N);
      const GX = Float64Array.from(RX), GZ = Float64Array.from(RZ), GY = Float64Array.from(RY); let CX = GX.slice(), CZ = GZ.slice(), CY = GY.slice(), M = new Uint8Array(N), H = hash, giri = 0;
      const dir = i => { const a = Math.max(0, i - 2), b = Math.min(N - 1, i + 2), dx = GX[b] - GX[a], dz = GZ[b] - GZ[a], L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };
      const celle = () => { const h = new Map(); for (let i = 0; i < N; i++) { const k = Math.floor(CX[i] / HC) + ',' + Math.floor(CZ[i] / HC); let l = h.get(k); if (!l) h.set(k, l = []); l.push(i); } return h; };
      const vicini = (x, z, i, f) => { const cx = Math.floor(x / HC), cz = Math.floor(z / HC); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = H.get((cx + a) + ',' + (cz + b)); if (l) for (const k of l) { if (k >= i - SK) break;
          const ax = CX[k], az = CZ[k], ex = CX[k + 1] - ax, ez = CZ[k + 1] - az, L2 = ex * ex + ez * ez; if (L2 < 0.01) continue; const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)), px = ax + ex * t, pz = az + ez * t; f(Math.hypot(px - x, pz - z), px, pz, CY[k] + (CY[k + 1] - CY[k]) * t, ex, ez, Math.sqrt(L2), k); } } };
      const tornante = (i, k, y, d) => d > 6.5 && i - k < 500 && Math.abs(y - GY[i]) > 1.5;   // poca strada in mezzo, di lato e a quota diversa: è il tornante accanto (Trollstigen, Sa Calobra), non un ripasso
      const ss = t => t * t * (3 - 2 * t);
      // riempie i buchi tra i punti fissati: buco corto = passaggio dolce da un valore all'altro, lungo = si torna a zero in lun(valore) campioni
      const riempi = (K, vv, lun) => { let p = -1; for (let i = 0; i <= N; i++) { if (i < N && !K[i]) continue; const a = p, b = i < N ? i : -1; p = i; if (a < 0 && b < 0) return; if (a >= 0 && b === a + 1) continue;
          const la = a < 0 ? 0 : lun(a), lb = b < 0 ? 0 : lun(b), n = (b < 0 ? N : b) - a;
          if (a >= 0 && b >= 0 && n <= la + lb) for (let k = a + 1; k < b; k++) { const w = ss((k - a) / n); vv.forEach(v => { v[k] = v[a] * (1 - w) + v[b] * w; }); }
          else { for (let k = 1; k <= la && a + k < N; k++) { const w = ss(1 - k / (la + 1)); vv.forEach(v => { v[a + k] = v[a] * w; }); } for (let k = 1; k <= lb && b - k >= 0; k++) { const w = ss(1 - k / (lb + 1)); vv.forEach(v => { v[b - k] = v[b] * w; }); } } } };
      for (; giri < 8; giri++) { M = new Uint8Array(N); const OX = f32(), OZ = f32(), OY = f32(), V = new Uint8Array(N), cut = []; let pi = -9, qx = 0, qz = 0;
        for (let i = SK; i < N; i++) { const [di, dj] = dir(i), x = GX[i], z = GZ[i]; let b = R, bx = 0, bz = 0, c = R, cx = 0, cz = 0; const seg = i - pi <= 3;
          vicini(x, z, i, (d, px, pz, py, ex, ez, L, k) => { if (d >= R || tornante(i, k, py, d) || Math.abs((ex * di + ez * dj) / L) < 0.6) return; if (d < b) { b = d; bx = px; bz = pz; } if (seg && d < c && Math.hypot(px - qx, pz - qz) < 7 * (i - pi)) { c = d; cx = px; cz = pz; } });
          if (b >= R) continue; if (seg) { if (c < R && c < b + 4) { bx = cx; bz = cz; } else cut.push(i); }   // resta sulla strada di prima finché può
          M[i] = 1; OX[i] = bx - x; OZ[i] = bz - z; pi = i; qx = bx; qz = bz; }
        cut.forEach(i => { for (let k = Math.max(0, i - 10); k < Math.min(N, i + 10); k++) M[k] = 0; });
        const K = M.slice(); riempi(K, [OX, OZ], () => RAMP);
        const nx = new Float64Array(N), nz = new Float64Array(N), ny = new Float64Array(N); for (let i = 0; i < N; i++) { nx[i] = GX[i] + OX[i]; nz[i] = GZ[i] + OZ[i]; }
        for (let i = SK; i < N; i++) { let b = 5, by = 0; vicini(nx[i], nz[i], i, (d, px, pz, py) => { if (d < b) { b = d; by = py; } }); if (b < 5 && (M[i] || Math.abs(by - GY[i]) < 4)) { V[i] = 1; OY[i] = by - GY[i]; } }
        riempi(V, [OY], i => Math.max(RAMP, Math.min(100, Math.round(Math.abs(OY[i]) * 25))));
        let mv = 0; for (let i = 0; i < N; i++) { ny[i] = GY[i] + OY[i]; mv = Math.max(mv, Math.abs(nx[i] - CX[i]), Math.abs(nz[i] - CZ[i]), Math.abs(ny[i] - CY[i])); }
        CX = nx; CZ = nz; CY = ny; H = celle(); if (mv < 0.02) break; }
      let nfix = 0; for (let i = 0; i < N; i++) { let d = 9; if (M[i]) vicini(CX[i], CZ[i], i, q => { if (q < d) d = q; }); DUP[i] = d < 0.6 ? 1 : 0; nfix += DUP[i]; RX[i] = CX[i]; RZ[i] = CZ[i]; RY[i] = CY[i]; }
      if (nfix || giri) { hash.clear(); hashC.clear(); for (let i = 0; i < N; i++) { hAdd(hash, HC, null, i); if (i % 10 === 0) hAdd(hashC, HCC, null, i); }
        log('3D: strada unita dove il percorso ripassa (' + (nfix * 3 / 1000).toFixed(1) + ' km, ' + (giri + 1) + ' giri, ' + Math.round(performance.now() - t0) + ' ms)'); } }
    rd = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true, alpha: true }); rd.setPixelRatio(Math.min(1.3, devicePixelRatio || 1)); rd.outputEncoding = T.sRGBEncoding; rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = 0.8;
    rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFSoftShadowMap;
    sc = new T.Scene(); sc.fog = new T.Fog(0xc3d4e6, 250, 55000);
    sH = new T.Scene(); sH.fog = sc.fog; sH.add(new T.HemisphereLight(0xc6dcff, 0x4e4a34, 0.55)); { const d = new T.DirectionalLight(0xffe2bc, 1.55); d.position.set(-160, 140, 90); sH.add(d); }
    rd.autoClear = false;
    cam = new T.PerspectiveCamera(42, 1, 0.3, 60000);
    sc.add(new T.HemisphereLight(0xc6dcff, 0x4e4a34, 0.55)); sun = new T.DirectionalLight(0xffe2bc, 1.55); sun.position.set(-160, 140, 90);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sh = sun.shadow.camera; sh.left = sh.bottom = -70; sh.right = sh.top = 70; sh.near = 10; sh.far = 600; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
    sc.add(sun, sun.target);
    buildSky(); buildRoad(); findCurves(); vitaInit(o); monInit(); try { zpBuild(); } catch (e) { log('3D partenza: ' + e.message); }
    sun.shadow.mapSize.set(4096, 4096); { const s2 = sun.shadow.camera; s2.left = s2.bottom = -110; s2.right = s2.top = 110; s2.far = 800; }
    if (LEG) { sun.castShadow = false; rd.setPixelRatio(LP.pr); } else figoFX();   // col Leggero le librerie degli effetti non si scaricano nemmeno
    const rs = () => { const r = cv.getBoundingClientRect(); if (!r.width) return; rd.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); };
    new ResizeObserver(rs).observe(cv); rs();
    status('Costruisco il mondo 3D…');
    C3.ready = true; C3.pos = { x: RX[0], z: RZ[0] };
    plan(true);
    loadOcean().catch(e => log('3D: mare non caricato (' + e.message + ')')); loadOSM();
    log(`3D: strada di ${(o.LEN / 1000).toFixed(1)} km, ${RX.length} punti`);
  };
  function plan(force) { // pezzi da costruire e da togliere attorno alla bici
    const now = performance.now(); if (!force && now - lastPlan < 500) return; lastPlan = now;
    const { x, z } = C3.pos, ci = Math.floor(x / CH), cj = Math.floor(z / CH), n = Math.ceil(VIEW / CH), want = new Set();
    queue.length = 0;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const cx = (ci + i + 0.5) * CH - x, cz = (cj + j + 0.5) * CH - z, d = Math.hypot(cx, cz); if (d > VIEW + CH * 0.7) continue;
      const k = (ci + i) + ',' + (cj + j); want.add(k); if (!chunks.has(k) && !chunks.has(k + '…')) queue.push({ i: ci + i, j: cj + j, d }); }
    queue.sort((a, b) => a.d - b.d);
    chunks.forEach((ch, k) => { if (!k.endsWith('…') && !want.has(k)) { const cx = (ch.ci + 0.5) * CH - x, cz = (ch.cj + 0.5) * CH - z; if (Math.hypot(cx, cz) > VIEW + CH * 2) dropChunk(k); } });
  }
  function pump() { while (building < 3 && queue.length) { const q = queue.shift(), k = q.i + ',' + q.j; if (chunks.has(k) || chunks.has(k + '…')) continue;
      chunks.set(k + '…', { pending: true }); building++;
      buildChunk(q.i, q.j).catch(e => log('3D: ' + e.message)).finally(() => { chunks.delete(k + '…'); building--; if (vtRedo.has(k)) { vtRedo.delete(k); dropChunk(k); plan(true); } if (!queue.length && building === 0) status(''); }); } }
  let roadIdx = 0;
  function roadAt(d) { // punto e altezza della strada alla distanza d (interpolati)
    const i = Math.max(0, Math.min(RD.length - 2, Math.floor(d / 3))), t = Math.max(0, Math.min(1, (d - RD[i]) / 3));
    return { x: RX[i] + (RX[i + 1] - RX[i]) * t, z: RZ[i] + (RZ[i + 1] - RZ[i]) * t, y: RY[i] + (RY[i + 1] - RY[i]) * t, w: hwOf(i) + (hwOf(i + 1) - hwOf(i)) * t }; }
  // stessa telecamera dell'avatar: (0.75, 1.75, 5.6) che guarda (0.05, 1.25, -3) nel sistema del ciclista
  let wt = 0;
  C3.tick = function (dist, head, draw) {
    if (!C3.ready) return; if (draw === undefined) draw = true; SNOW.value = e0 + (bias || 0);
    const p = roadAt(dist), h = head * Math.PI / 180, fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
    const ro = p.w - RIDE_BD, bx = p.x + rx * ro, bz = p.z + rz * ro, by = p.y + 0.04;
    cam.position.set(bx + rx * 0.75 - fx * 5.6, by + 1.75, bz + rz * 0.75 - fz * 5.6);
    cam.lookAt(bx + rx * 0.05 + fx * 3, by + 1.25, bz + rz * 0.05 + fz * 3);
    { const w = monLargo(bx, bz, fx, fz), fv = 42 + 18 * w; if (w) cam.rotateX(0.12 * w); if (Math.abs(cam.fov - fv) > 0.01) { cam.fov = fv; cam.updateProjectionMatrix(); } }   // stessi valori nell'avatar (pedala.html)
    if (C3.sky) C3.sky.position.copy(cam.position);
    C3.pos = { x: bx, z: bz }; plan(false); pump();
    if (bias != null && (!horAt || Math.hypot(bx - horAt.x, bz - horAt.z) > 9000)) buildHorizon(bx, bz);
    if (!draw) return;
    sun.position.set(bx - 160, by + 140, bz + 90); if (C3.sky && C3.sky.material.uniforms) C3.sky.material.uniforms.time.value = performance.now() / 1000; sun.target.position.set(bx, by, bz);
    if (_water) { wt += 1 / 60; _water.map.offset.set(Math.sin(wt * 0.21) * 0.3, wt * 0.012); }
    grassTick(dist); decoTick(); monTick(); figoRender();
  };
  { const tk = C3.tick; C3.tick = function (d, h, dr) { const t0 = performance.now(); if (C3._lt && t0 - C3._lt > 50 && t0 - C3._lt < 2000) pf('scatto: tra due fotogrammi', t0 - C3._lt); C3._lt = t0;
      const r = tk.call(this, d, h, dr); pf('fotogramma 3D (calcolo + invio al disegno)', performance.now() - t0); return r; }; }
  C3.salute = () => ({ geo: rd.info.memory.geometries, tex: rd.info.memory.textures, prog: rd.info.programs ? rd.info.programs.length : 0, pezzi: chunks.size, sat: sat.size, dem: dem.size, fps: FX.fps });
  C3.stato = () => ({ pezzi: [...chunks.keys()].filter(k => !k.endsWith('…')).length, in_coda: queue.length, in_costruzione: building, dem: dem.size, sat: sat.size, bias, alberi_case: [...decoBy.values()].reduce((a, b) => [a[0] + b.trees.length, a[1] + b.bld.length], [0, 0]) });
})();
