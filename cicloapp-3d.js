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
  window.Ciclo3D = C3; const CT = Object.assign({ liv: 2, estate: true }, window.CART || {}), L1 = CT.liv >= 1, L2 = CT.liv >= 2;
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
  function lbBuild() { const D = []; for (let i = 0; i < RX.length; i += 10) { const h = BR[i] || TN[i] ? null : demS(LAT(RZ[i]), LON(RX[i])); D.push(h == null ? null : h - e0 - RY[i]); }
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
  // 02/01/2027: dentro un parcheggio niente striscia d'erba della strada e niente sentieri di terra
  function pkOn(x, z) { const l = pzH.get(Math.floor(x / 100) + ',' + Math.floor(z / 100)); if (l) for (const Q of l) if (Q.pk && x > Q.a && x < Q.b && z > Q.c && z < Q.d && pip(x, z, Q.P)) return true; return false; }
  // edifici della mappa da non disegnare (lat, lon, raggio): quello grigio, mezzo interrato, dietro il piazzale della Maddalena
  const VIAC = [[45.03066, 7.72272, 16]], casaVia = (x, z) => VIAC.some(v => Math.hypot(X(v[1]) - x, Z(v[0]) - z) < v[2]);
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
    pzRun(); if (BR.some(Boolean)) { clearTimeout(BRG.t); BRG.t = setTimeout(brBuild, 800); } if (PL.L.length) plSoon(); return Q; }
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
  // ---------- CANALI, ROGGE E TORRENTI (27/12/2026, Max: «qui ci dovrebbe essere un canale con acqua»): sulla mappa sono linee (livello waterway), non superfici ----------
  // letto scavato nel terreno, striscia d'acqua, sponde (cemento per i canali, erba per gli altri). Sotto le strade passano coperti; dentro i fiumi larghi non si ripetono.
  const CV = { cell: new Map(), byCh: new Map(), n: 0 };
  function cvTile(vt, tx, ty, touched) { const W = vt.layers.waterway; if (!W) return; const KS = new Set();
    for (let n = 0; n < W.length; n++) { const f = W.feature(n), pr = f.properties; if (!/^(canal|river|stream)$/.test(pr.class) || pr.brunnel === 'tunnel' || pr.intermittent === 1) continue;
      const can = pr.class === 'canal', gr = /derivator|naviglio|canal grande|grand canal/i.test(pr.name || ''), hw = gr ? 6 : can ? 2.6 : pr.class === 'river' ? 5 : 1.3;
      const g = f.toGeoJSON(tx, ty, VTZ).geometry, Ls = !g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      for (const Ln of Ls) { const N = []; for (let k = 0; k + 1 < Ln.length; k++) { const ax = X(Ln[k][0]), az = Z(Ln[k][1]), bx = X(Ln[k + 1][0]), bz = Z(Ln[k + 1][1]), L = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.round(L / 8)); for (let q = k ? 1 : 0; q <= m; q++) N.push({ x: ax + (bx - ax) * q / m, z: az + (bz - az) * q / m }); }
        for (let i = 0; i < N.length; i++) { const a = N[Math.max(0, i - 1)], b = N[Math.min(N.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1; N[i].nx = -(b.z - a.z) / L; N[i].nz = (b.x - a.x) / L; N[i].p = N[i - 1]; N[i].q = N[i + 1]; N[i].hw = hw; const nr = nearRoad(N[i].x, N[i].z, 26), bk = can ? 2.6 : 3.4; N[i].bk = nr ? Math.max(1.2, Math.min(bk, nr.r - 9.5 - hw)) : bk; }
        for (let i = 0; i + 1 < N.length; i++) { const a = N[i], b = N[i + 1], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; if (!nearRoute(mx, mz, 320)) continue; if (Math.floor(lon2tx(LON(mx), VTZ)) !== tx || Math.floor(lat2ty(LAT(mz), VTZ)) !== ty) continue;
          const s = { a, b, can }, ck = Math.floor(mx / CH) + ',' + Math.floor(mz / CH); let l = CV.byCh.get(ck); if (!l) CV.byCh.set(ck, l = []); l.push(s); const ek = Math.floor(mx / 20) + ',' + Math.floor(mz / 20); let e = CV.cell.get(ek); if (!e) CV.cell.set(ek, e = []); e.push(s); CV.n++; if (touched) touched.add(ck); for (const o of [-14, 14]) for (const w of [-14, 14]) KS.add(Math.floor((mx + o) / CH) + ',' + Math.floor((mz + w) / CH)); } } }
    if (KS.size) { KS.forEach(k => pzS.add(k)); pzRun(); } }
  function cvFiume(x, z) { const l = waH.get(Math.floor(x / 100) + ',' + Math.floor(z / 100)); return !!l && l.some(Q => x > Q.a && x < Q.b && z > Q.c && z < Q.d && pip(x, z, Q.P)); }
  function cvRaw(n) { if (n.r !== undefined) return n.r; const o = n.hw + n.bk + 1; let y = Math.min(terrainY0(n.x, n.z), terrainY0(n.x + n.nx * o, n.z + n.nz * o), terrainY0(n.x - n.nx * o, n.z - n.nz * o)) - (n.hw > 2 ? 1.15 : 0.6); const nr = nearRoad(n.x, n.z, 14); if (nr) y = Math.min(y, nr.y - (BR[nr.k] ? 2.6 : 1.4)); if (LBD.size) n.r = y; return y; }
  function cvY(n) { if (n.y !== undefined) return n.y; let s = 0, w = 0, m = n; for (let i = 0; i < 4 && m; i++, m = m.p) { s += cvRaw(m) * (4 - i); w += 4 - i; } m = n.q; for (let i = 1; i < 4 && m; i++, m = m.q) { s += cvRaw(m) * (4 - i); w += 4 - i; } const y = Math.min(s / w, cvRaw(n) + 0.3); if (LBD.size) n.y = y; return y; }
  // solo dove il terreno è quasi piano: sui pendii un letto scavato a gradini di 6 m fa buchi e macchie
  function cvRip(n) { if (n.rip !== undefined) return n.rip; const h = (dx, dz) => demS(LAT(n.z + dz), LON(n.x + dx)), a = h(n.nx * 22, n.nz * 22), b = h(-n.nx * 22, -n.nz * 22), c = h(-n.nz * 22, n.nx * 22), d = h(n.nz * 22, -n.nx * 22); if (a == null || b == null || c == null || d == null) return true; return n.rip = Math.abs(a - b) > 5.3 || Math.abs(c - d) > 2.4; }
  function cvNear(x, z, R) { const cx = Math.floor(x / 20), cz = Math.floor(z / 20); let b = null; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = CV.cell.get((cx + i) + ',' + (cz + j)); if (l) for (const s of l) { const ex = s.b.x - s.a.x, ez = s.b.z - s.a.z, t = Math.max(0, Math.min(1, ((x - s.a.x) * ex + (z - s.a.z) * ez) / (ex * ex + ez * ez || 1))), d = Math.hypot(s.a.x + ex * t - x, s.a.z + ez * t - z); if (d < R + s.a.hw + s.a.bk && (!b || d < b.d)) b = { s, t, d }; } } return b; }
  function cvOn(x, z, m) { if (!CV.n) return false; const c = cvNear(x, z, m); return !!c && !cvRip(c.s.a) && !cvRip(c.s.b) && c.d < c.s.a.hw + m; }
  function cvPad(x, z, y, maglia) { const c = cvNear(x, z, maglia ? 4.5 : 0); if (!c || cvRip(c.s.a) || cvRip(c.s.b)) return y; const nr = nearRoad(x, z, 9.5); if (nr && nr.r < 9.5 && !BR[nr.k]) return y; if (cvFiume(x, z)) return y; const { a, b } = c.s, w = cvY(a) + (cvY(b) - cvY(a)) * c.t, hw = a.hw, bk = a.bk + (b.bk - a.bk) * c.t; if (maglia) return c.d < hw + bk + 4.5 ? Math.min(y, w - 0.8) : y;   // la maglia del terreno è di 6 m: si scava largo e piatto, sopra ci sono le sponde (coi gradini bucava l'acqua)
    if (c.d <= hw) return Math.min(y, w - 0.8); return c.d < hw + bk ? Math.min(y, w + 0.12 + (y - w) * (c.d - hw) / bk) : y; }
  // acqua e sponde di un pezzo; le quote del terreno si leggono dalla maglia già fatta, così le sponde la coprono sempre
  let _cvM = null;
  function cvChunk(ch, add) { const l = CV.byCh.get(ch.ci + ',' + ch.cj); if (!l || !ch.mesh) return; const pos = ch.mesh.geometry.attributes.position.array, n = 81, st = CH / 80, x0 = ch.ci * CH, z0 = ch.cj * CH; if (!ch.near) return;
    const gY = (x, z) => { const u = Math.max(0, Math.min(79.999, (x - x0) / st)), v = Math.max(0, Math.min(79.999, (z - z0) / st)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, h = (a, b) => pos[(b * n + a) * 3 + 1]; return s + t <= 1 ? h(i, j) + (h(i + 1, j) - h(i, j)) * s + (h(i, j + 1) - h(i, j)) * t : h(i + 1, j + 1) + (h(i, j + 1) - h(i + 1, j + 1)) * (1 - s) + (h(i + 1, j) - h(i + 1, j + 1)) * (1 - t); };
    const A = [], U = [], B = [], C = [], ce = new T.Color(0x99968a).convertSRGBToLinear(), er = new T.Color(0x5f7036).convertSRGBToLinear(), te = new T.Color(0x7d7350).convertSRGBToLinear();
    const coperto = m => { const nr = nearRoad(m.x, m.z, 9.5); return !!nr && nr.r < nr.w + 1.6 && !BR[nr.k]; };
    for (const { a, b, can } of l) { if (cvFiume((a.x + b.x) / 2, (a.z + b.z) / 2) || cvRip(a) || cvRip(b) || coperto(a) || coperto(b)) continue; const ya = cvY(a), yb = cvY(b), P = (m, o, y) => [m.x + m.nx * o, y, m.z + m.nz * o];
      { const q = [P(a, -a.hw, ya), P(a, a.hw, ya), P(b, b.hw, yb), P(b, -b.hw, yb)]; for (const k of [0, 1, 2, 0, 2, 3]) { A.push(...q[k]); U.push(q[k][0] / 12, q[k][2] / 12); } }
      const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, nx: (a.nx + b.nx) / 2, nz: (a.nz + b.nz) / 2, hw: a.hw, bk: (a.bk + b.bk) / 2 }, ym = (ya + yb) / 2;
      for (const sd of [-1, 1]) { const sez = (m, w) => { const R = m.hw + m.bk, na = o => terrainY(m.x + m.nx * sd * o, m.z + m.nz * sd * o, true), n0 = Math.max(w + 0.2, na(R)), S = [[m.hw - 0.25, w - 0.5], [m.hw, w + 0.12]]; for (let k = 1; k <= 4; k++) S.push([m.hw + m.bk * k / 4, w + 0.12 + (n0 - w) * k / 4]); S.push([R + 3, na(R + 3) + 0.1], [R + 6, na(R + 6) + 0.1], [R + 9, na(R + 9) + 0.08], [R + 11.5, na(R + 11.5) - 0.15]);
          return S.map(([o, y]) => { const x = m.x + m.nx * sd * o, z = m.z + m.nz * sd * o, nr = nearRoad(x, z, 9); return [x, nr && nr.r < nr.w + 0.8 && !BR[nr.k] ? nr.y - 0.3 : o > R && nr && nr.r < 9 && !BR[nr.k] ? gY(x, z) - 0.1 : o > R + 10 ? y : Math.max(y, gY(x, z) + 0.07), z]; }); }, S3 = [sez(a, ya), sez(mid, ym), sez(b, yb)];
        for (let u = 0; u < 2; u++) { const p = S3[u], q = S3[u + 1]; for (let k = 0; k < p.length - 1; k++) { const cc = j => can ? j < 4 ? ce : er : j < 2 ? te : er, c0 = cc(k), c1 = cc(k + 1); for (const [v, c] of sd * (a.nx * (b.z - a.z) - a.nz * (b.x - a.x)) > 0 ? [[p[k], c0], [q[k], c0], [q[k + 1], c1], [p[k], c0], [q[k + 1], c1], [p[k + 1], c1]] : [[p[k], c0], [q[k + 1], c1], [q[k], c0], [p[k], c0], [p[k + 1], c1], [q[k + 1], c1]]) { B.push(...v); C.push(c.r, c.g, c.b); } } } } }
    if (!A.length) return; if (!_cvM) _cvM = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -0.6, polygonOffsetUnits: -0.6 });
    const mk = (P, m, f) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); f(g); const N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute('normal', new T.BufferAttribute(N, 3)); const o = new T.Mesh(g, m); o.receiveShadow = true; o.userData.own = true; add(o); };
    mk(A, cvAcqua(), g => g.setAttribute('uv', new T.Float32BufferAttribute(U, 2))); mk(B, _cvM, g => g.setAttribute('color', new T.Float32BufferAttribute(C, 3))); }
  // ponti e passerelle che si vedono di lato (Max: «manca la passerella sul Po»): solo quelli sopra un fiume o un lago, entro 350 m; quelli del giro e quelli sopra la nostra strada li fanno gli altri blocchi
  const PL = { L: [], grp: null, t: 0 };
  function plTile(TR, tx, ty) { let n = 0; for (let i = 0; i < TR.length; i++) { const f = TR.feature(i), pr = f.properties, rail = pr.class === 'rail'; if (pr.brunnel !== 'bridge' || rail || !SRW[pr.class]) continue;   // i ponti ferroviari li fa rlChunk
      const g = f.toGeoJSON(tx, ty, VTZ).geometry, Ls = !g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      for (const Ln of Ls) { const P = Ln.map(c => [X(c[0]), Z(c[1])]); let L = 0, vic = false; for (let k = 0; k + 1 < P.length; k++) L += Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); for (const p of P) if (nearRoute(p[0], p[1], 350)) vic = true; if (L < 8 || !vic) continue; PL.L.push({ P, hw: rail ? 2.6 : pr.class === 'path' ? 1.7 : SRW[pr.class] / 2, k: pr.class === 'path' ? 1 : 0 }); n++; } }
    if (n) plSoon(); }
  function plSoon() { clearTimeout(PL.t); PL.t = setTimeout(() => { try { plBuild(); } catch (e) { log('3D ponti di lato: ' + e.message); } }, 1500); }
  function plBuild() { if (!sc || !LBD.size) { if (sc && (PL.n = (PL.n || 0) + 1) < 40) plSoon(); return; } const V = PL.L.map(b => ({ P: b.P.slice(), hw: b.hw, k: b.k })), vic = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 2.5;
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) { const a = V[i], b = V[j]; if (a.k !== b.k || Math.abs(a.hw - b.hw) > 0.1) continue; const A = a.P, C = b.P; let N = null; if (vic(A[A.length - 1], C[0])) N = A.concat(C.slice(1)); else if (vic(A[0], C[C.length - 1])) N = C.concat(A.slice(1)); else if (vic(A[0], C[0])) N = A.slice().reverse().concat(C.slice(1)); else if (vic(A[A.length - 1], C[C.length - 1])) N = A.concat(C.slice().reverse().slice(1)); if (N) { a.P = N; V.splice(j, 1); j = i; } }
    { const mz = b => { const P = b.P, L = P.reduce((a, p, k) => k ? a + Math.hypot(p[0] - P[k - 1][0], p[1] - P[k - 1][1]) : 0, 0); let s = 0; for (let k = 1; k < P.length; k++) { const l = Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); if (s + l >= L / 2) { const t = (L / 2 - s) / (l || 1); return [P[k - 1][0] + (P[k][0] - P[k - 1][0]) * t, P[k - 1][1] + (P[k][1] - P[k - 1][1]) * t, L]; } s += l; } return [P[0][0], P[0][1], L]; }; V.forEach(b => { b.m = mz(b); }); V.sort((a, b) => b.hw - a.hw || b.m[2] - a.m[2]);
      for (let i = 0; i < V.length; i++) for (let j = V.length - 1; j > i; j--) { const d = Math.hypot(V[i].m[0] - V[j].m[0], V[i].m[1] - V[j].m[1]); if (d < 14 && Math.abs(V[i].m[2] - V[j].m[2]) < V[i].m[2] * 0.35) { V[i].hw = Math.max(V[i].hw, Math.min(9, d + V[j].hw)); V.splice(j, 1); } } }
    PL.dove = []; const D = [], R = [], quad = (A, a, b, c, d) => A.push(...a, ...b, ...c, ...a, ...c, ...d); let n = 0;
    for (const b of V) { const S = [0]; for (let k = 1; k < b.P.length; k++) S.push(S[k - 1] + Math.hypot(b.P[k][0] - b.P[k - 1][0], b.P[k][1] - b.P[k - 1][1])); const L = S[S.length - 1], at = s => { let k = 1; while (k < S.length - 1 && S[k] < s) k++; const t = (s - S[k - 1]) / (S[k] - S[k - 1] || 1), a = b.P[k - 1], c = b.P[k], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return { x: a[0] + (c[0] - a[0]) * t, z: a[1] + (c[1] - a[1]) * t, nx: -(c[1] - a[1]) / l, nz: (c[0] - a[0]) / l }; };
      let ac = 0, gi = 0, su = 0, m = Math.max(4, Math.ceil(L / 6)), lv = -1e9; const Q = []; for (let k = 0; k <= m; k++) { const p = at(L * k / m); p.w = cvFiume(p.x, p.z); if (p.w) { ac++; const l = waH.get(Math.floor(p.x / 100) + ',' + Math.floor(p.z / 100)); for (const q of l || []) if (pip(p.x, p.z, q.P)) { const y = waY(q); if (y != null) lv = Math.max(lv, y); } } const nr = nearRoad(p.x, p.z, 9); if (nr && nr.r < nr.w + b.hw + 1.2) { p.v = 1; if (BR[nr.k] || BR[nr.k - 4] || BR[nr.k + 4]) { su++; p.ry = RY[nr.k]; } else gi++; } Q.push(p); }
      if (ac * L / m < 18 || (gi && !su) || su > m * 0.4) continue;   // se il giro ci passa sopra o sotto lo fanno gli altri blocchi; se ne sfiora solo la testa si disegna senza quel pezzo
      const y0 = Math.max(lv + 3.4, terrainY(Q[0].x, Q[0].z) + 0.15), y1 = Math.max(lv + 3.4, terrainY(Q[m].x, Q[m].z) + 0.15); if (Math.abs(y1 - y0) > L * 0.05 || Math.max(y0, y1) - lv > 16) continue; n++; (PL.dove = PL.dove || []).push([Q[m >> 1].x, Q[m >> 1].z, Math.round(L), b.k]); const bump = Math.min(2.2, L * 0.018);
      Q.forEach((p, k) => { const t = k / m; p.y = y0 + (y1 - y0) * t + bump * 4 * t * (1 - t); });
      if (su) { const ka = Q.findIndex(p => p.ry !== undefined), de = Q[ka].ry - Q[ka].y; Q.forEach((p, k) => { const f = Math.max(0, 1 - Math.abs(k - ka) / Math.max(4, m * 0.6)); p.y += de * f * f * (3 - 2 * f); if (p.w && !p.v) p.y = Math.max(p.y, lv + 1.9); }); }   // attaccata alla nostra strada
      const pt = (p, o, h) => [p.x + p.nx * o, p.y + h, p.z + p.nz * o], h = b.k ? 0.7 : 1.3, w = b.hw + 0.5;
      for (let k = 0; k < m; k++) { const p = Q[k], q = Q[k + 1]; if (p.v || q.v) continue; quad(D, pt(p, -w, 0), pt(q, -w, 0), pt(q, w, 0), pt(p, w, 0)); quad(D, pt(p, -w, -h), pt(q, -w, -h), pt(q, w, -h), pt(p, w, -h)); for (const s of [-1, 1]) { quad(D, pt(p, s * w, -h), pt(q, s * w, -h), pt(q, s * w, 0.12), pt(p, s * w, 0.12)); for (const [a, c] of [[1.02, 1.12], [0.55, 0.61]]) quad(R, pt(p, s * w, a), pt(q, s * w, a), pt(q, s * w, c), pt(p, s * w, c)); for (let u = 0; u < 3; u++) { const v = { x: p.x + (q.x - p.x) * u / 3, z: p.z + (q.z - p.z) * u / 3, y: p.y + (q.y - p.y) * u / 3, nx: p.nx, nz: p.nz }, e = pt(v, s * w, 0.1), dx = p.nz * 0.05, dz = -p.nx * 0.05; quad(R, [e[0] - dx, e[1], e[2] - dz], [e[0] + dx, e[1], e[2] + dz], [e[0] + dx, e[1] + 1, e[2] + dz], [e[0] - dx, e[1] + 1, e[2] - dz]); } } }
      const np = Math.max(1, Math.round(L / 28)); for (let k = 1; k < np + 1; k++) { const p = Q[Math.min(m, Math.round(m * k / (np + 1)))], q = 0.75, ww = Math.max(0.8, w * 0.7), bt = Math.min(p.w ? lv - 2.5 : terrainY(p.x, p.z) - 1, p.y - h - 0.5), C = [[-ww, -q], [ww, -q], [ww, q], [-ww, q]].map(([o, f]) => [p.x + p.nx * o + p.nz * f, p.z + p.nz * o - p.nx * f]); for (let i = 0; i < 4; i++) { const a = C[i], c = C[(i + 1) % 4]; quad(D, [a[0], bt, a[1]], [c[0], bt, c[1]], [c[0], p.y - h, c[1]], [a[0], p.y - h, a[1]]); } } }
    if (PL.grp) { sc.remove(PL.grp); PL.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); PL.grp = null; } if (!D.length) return; if (!PL.m) PL.m = [new T.MeshLambertMaterial({ color: 0xbdb7aa, side: T.DoubleSide }), new T.MeshLambertMaterial({ color: 0x6a757c, side: T.DoubleSide })];
    const G = new T.Group(); [D, R].forEach((A, k) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(A, 3)); g.computeVertexNormals(); const o = new T.Mesh(g, PL.m[k]); o.castShadow = o.receiveShadow = !k; G.add(o); }); sc.add(G); PL.grp = G; PL.fatti = n; log('3D: ' + n + ' ponti di lato sull’acqua'); }
  let _cvW = null; function cvAcqua() { if (!_cvW) { _cvW = waterMat().clone(); _cvW.side = T.DoubleSide; } return _cvW; }
  function terrainY(x, z, noCv, maglia) { let y = terrainY0(x, z); if (CV.n && !noCv) y = cvPad(x, z, y, maglia); if (pzH.size) y = Math.min(y, pzMax(x, z)); if (TRN.size) { const nr = nearRoad(x, z, 9.5); if (!nr || BR[nr.k]) y = trnY(x, z, y); } if (OV.RIS.size) y = risY(x, z, y); if (RL.L.length) y = rlPad(x, z, y); if (PM.L.length) y = pmPad(x, z, y); return y; }
  function terrainY0(x, z) {
    const h = demH(LAT(z), LON(x)), sea = isSea(x, z, h), lb = LB(x, z); let base = h == null ? null : (sea ? Math.min(h, -3) - (bias || 0) - e0 : (hs => hs == null ? h : hs)(demS(LAT(z), LON(x))) - lb - e0);
    if (base != null && !sea) { const pm = plainAt(Math.floor(x / CH), Math.floor(z / CH)); if (pm != null) { const cap = pm - lb - e0 + 1.5; if (base > cap) base = cap + (base - cap) * 0.08; } if (base < seaY() + 0.3) base = seaY() + 0.3; }   // la terra non va mai sotto il mare
    if (sea && base != null && base < seaY() + 1.2) { const dB = nearBuilding(x, z, 45); if (dB < 45) { const land = seaY() + 1.2, t = Math.max(0, Math.min(1, (dB - 25) / 20)); base = land + (Math.max(base, seaY() - 3) - land) * t * t * (3 - 2 * t); } }
    if (base != null) { if (!sea) base = waPad(x, z, pzPad(x, z, base)); base = monPad(x, z, base); }
    const nr = nearRoad(x, z, 40);
    if (!nr) return base == null ? fallbackY(x, z) : base;
    if (TN[nr.k] === 1 && base != null) return tnY(base, nr);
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
  const vtM = new Map();
  function vtTile(z, x, y) { if (!L2 || z !== VTZ) return vtTile_(z, x, y); const k = x + ',' + y; if (vtM.has(k)) return vtM.get(k); const p = vtTile_(z, x, y); vtM.set(k, p); p.catch(() => vtM.delete(k)); if (vtM.size > 40) vtM.delete(vtM.keys().next().value); return p; }
  let ctT = 0, ctCoda = Promise.resolve(); const ctY = async () => { if (performance.now() - ctT > 2.5) { await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); ctT = performance.now(); } };
  async function vtTile_(z, x, y) { const L = await vtLib(); const r = await fetch(L.url.replace('{z}', z).replace('{x}', x).replace('{y}', y));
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
    const PW = []; try { const PO = vt.layers.poi; if (PO) for (let i = 0; i < PO.length; i++) { const f = PO.feature(i); const pr = f.properties, man = pr.subclass === 'equestrian' || /\b(maneggio|scuderi[ae]|centro ippico|club ippico|circolo ippico|equitazione|horse riding|riding (school|club|centre)|centre équestre|reitstall|reiterhof|hípic[oa])\b/i.test(pr.name || '') && !/restaurant|cafe|bar|lodging|shop|bus|parking/.test(pr.class); if (pr.class !== 'place_of_worship' && !man) continue; const g = f.toGeoJSON(tx, ty, VTZ).geometry; if (!g || g.type !== 'Point') continue; const x = X(g.coordinates[0]), z = Z(g.coordinates[1]); if (man) puntoNuovo('man', x, z, pr.name); else PW.push([x, z, 0, pr.subclass, pr.name]); } } catch (e) {}
    const B = vt.layers.building; if (B) for (let i = 0; i < B.length; i++) { await yld(); const f = B.feature(i), rh = f.properties.render_height;
      vtPolys(f, VTZ, tx, ty).forEach(P => { const R = P[0]; if (R.length < 4) return; let cx = 0, cz = 0; R.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= R.length; cz /= R.length;
        if (PW.length) for (const p of PW) if (!p[2] && pip(p[0], p[1], R)) p[2] = 1;
        const isCh = PW.length && PW.some(p => Math.abs(p[0] - cx) < 60 && Math.abs(p[1] - cz) < 60 && pip(p[0], p[1], R)); if (isCh) { const o = obb(R.slice(0, -1)); if (o.L < 24) puntoNuovo('ch', o.cx, o.cz, (PW.find(p => pip(p[0], p[1], R)) || [])[4], o); }
        if (!nearRoute(cx, cz, 220)) { if (nearRoute(cx, cz, 800)) farAdd(R, cx, cz, isCh ? Math.max(rh || 0, 14) : rh, touched); return; } const tg = { building: isCh ? 'church' : 'yes' }; if (rh && rh !== 5) tg.height = String(rh); way(R, tg); }); }
    for (const p of PW) if (!p[2] && (!p[3] || p[3] === 'christian' || p[3] === 'place_of_worship')) puntoNuovo('ch', p[0], p[1], p[4]);
    // piazze e zone pedonali (poligoni del livello transportation)
    try { const TRp = vt.layers.transportation; if (TRp) for (let i = 0; i < TRp.length; i++) { await yld(); const f = TRp.feature(i); if (f.type !== 3) continue; vtPolys(f, VTZ, tx, ty).forEach(P => { if (P[0].length > 3 && near(P[0], 220)) way(P[0], { highway: 'pedestrian', area: 'yes' }); }); } } catch (e) {}
    const LC = vt.layers.landcover; if (LC) for (let i = 0; i < LC.length; i++) { await yld(); const f = LC.feature(i), c = f.properties.class, sc = f.properties.subclass;
      let tg = c === 'wood' ? { natural: 'wood' } : sc === 'orchard' ? { landuse: 'orchard' } : sc === 'vineyard' ? { landuse: 'vineyard' } : c === 'grass' && (sc === 'park' || sc === 'garden') ? { leisure: 'park' } : null; if (!tg) continue;
      vtPolys(f, VTZ, tx, ty).forEach(P => { if (!near(P[0], 450)) return; if (tg.leisure) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; P[0].forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }); if ((b - a) * (d - c) < 700) return; if (sc === 'park' && inCollina(a, b, c, d, P[0])) { way(P[0], { natural: 'wood' }); return; } pkAdd({ a, b, c, d, R: P[0] }); } way(P[0], tg); }); }
    try { cvTile(vt, tx, ty, touched); } catch (e) { log('3D canali: ' + e.message); }
    const O14 = [], ring = R => { let ra = 1e9, rb = -1e9, rc = 1e9, rd = -1e9; R.forEach(p => { ra = Math.min(ra, p[0]); rb = Math.max(rb, p[0]); rc = Math.min(rc, p[1]); rd = Math.max(rd, p[1]); }); return { a: ra, b: rb, c: rc, d: rd, R }; };
    let nu = 0; const LU = vt.layers.landuse; if (LU) for (let i = 0; i < LU.length; i++) { await yld(); const f = LU.feature(i); if (!/^(residential|commercial|retail|industrial)$/.test(f.properties.class)) continue;
      vtPolys(f, VTZ, tx, ty).forEach(P => { const r = ring(P[0]); r.cl = f.properties.class; if (r.b - r.a < 3) return; for (let i2 = Math.floor(r.a / 250); i2 <= Math.floor(r.b / 250); i2++) for (let j2 = Math.floor(r.c / 250); j2 <= Math.floor(r.d / 250); j2++) { const kk = i2 + ',' + j2; let l = urbH.get(kk); if (!l) urbH.set(kk, l = []); l.push(r); } nu++; }); }
    const WA = vt.layers.water; if (WA) for (let i = 0; i < WA.length; i++) { await yld(); const f = WA.feature(i), c = f.properties.class; if (c === 'ocean') { vtPolys(f, VTZ, tx, ty).forEach(P => P.forEach(R => O14.push(ring(R)))); continue; } if (c === 'swimming_pool') continue;
      vtPolys(f, VTZ, tx, ty).forEach(P => { if (near(P[0], 900)) way(P[0], { natural: 'water' }); }); }
    try { srAddTile(vt, tx, ty, touched); } catch (e) { log('3D strade laterali: ' + e.message); }
    try { const PL = vt.layers.place; if (PL) for (let i = 0; i < PL.length; i++) { const f = PL.feature(i), pr = f.properties; if (!/^(city|town|village|suburb|hamlet)$/.test(pr.class)) continue; const nm = pr['name:it'] || pr.name; if (!nm) continue;   // 22/12: nomi per i cartelli di inizio/fine paese
      const g = f.toGeoJSON(tx, ty, VTZ).geometry; if (!g || g.type !== 'Point') continue; const x = X(g.coordinates[0]), z = Z(g.coordinates[1]); if (!nearRoute(x, z, 3000) || JX.pl.some(q => q.n === nm && Math.hypot(q.x - x, q.z - z) < 500)) continue; JX.pl.push({ x, z, n: nm, c: pr.class }); jxSoon(); } } catch (e) {}
    try { const PO = vt.layers.poi; if (PO) for (let i = 0; i < PO.length; i++) { const f = PO.feature(i); const cl = f.properties.class, sb = f.properties.subclass; if (L2 && cl === 'parking') { const g = f.toGeoJSON(tx, ty, VTZ).geometry; if (g && g.type === 'Point') { const x = X(g.coordinates[0]), z = Z(g.coordinates[1]); if (nearRoute(x, z, 95)) { const bk = bucket(x, z); (bk.pkp = bk.pkp || []).push([x, z]); touched.add(Math.floor(x / CH) + ',' + Math.floor(z / CH)); } } continue; } const FN = cl === 'fuel' ? fuelAdd : cl === 'drinking_water' || sb === 'drinking_water' ? ftAdd : sb === 'supermarket' ? smAdd : cl === 'police' || sb === 'police' ? (x, z) => caAdd(x, z, f.properties.name) : null; if (!FN) continue; const g = f.toGeoJSON(tx, ty, VTZ).geometry; if (g && g.type === 'Point') FN(X(g.coordinates[0]), Z(g.coordinates[1])); } } catch (e) {}
    vtAfter(tx, ty, O14, nu);
  }
  // dopo una tessera z14: mare preciso (rifaccio i pezzi di costa lì sotto) e zone urbane (erba rifatta)
  const urbH = new Map(), vtRedo = new Set();
  function seaNow(ci, cj) { const x0 = ci * CH, z0 = cj * CH; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const xx = x0 + i * CH / 8, zz = z0 + j * CH / 8; if (isSea(xx, zz, demH(LAT(zz), LON(xx)))) return true; } return false; }
  // 27/12/2026 (Max: «parco del Valentino?»): parchi e giardini di città (OpenFreeMap, landcover grass/park e garden): prato, alberi sparsi, niente grigio di quartiere
  const pkH = new Map();
  // 01/01/2027 (Max, Parco della Maddalena): un parco ripido è bosco, non prato di città. Ripido = in media oltre il 12% tra punti a 60 m; il Valentino e i parchi in piano restano prato
  function inCollina(a, b, c, d, R) { if ((b - a) * (d - c) < 15000) return false; let n = 0, s = 0; for (let x = a + 30; x < b; x += Math.max(40, (b - a) / 9)) for (let z = c + 30; z < d; z += Math.max(40, (d - c) / 9)) { if (!pip(x, z, R)) continue; const q = [[-30, 0], [30, 0], [0, -30], [0, 30]].map(e => demH(LAT(z + e[1]), LON(x + e[0]))); if (q.some(e => e == null)) continue; n++; s += Math.hypot(q[1] - q[0], q[3] - q[2]) / 60; } return n >= 3 && s / n > 0.12; }
  function pkAdd(r) { for (let i = Math.floor(r.a / 250); i <= Math.floor(r.b / 250); i++) for (let j = Math.floor(r.c / 250); j <= Math.floor(r.d / 250); j++) { const k = i + ',' + j; let l = pkH.get(k); if (!l) pkH.set(k, l = []); l.push(r); } }
  function parkAt(x, z) { const l = pkH.get(Math.floor(x / 250) + ',' + Math.floor(z / 250)); if (!l) return false; for (const r of l) if (x >= r.a && x <= r.b && z >= r.c && z <= r.d && pip(x, z, r.R)) return true; return false; }
  function urbanAt(x, z) { if (pkH.size && parkAt(x, z)) return false; const l = urbH.get(Math.floor(x / 250) + ',' + Math.floor(z / 250)); if (!l) return false; for (const r of l) if (x >= r.a && x <= r.b && z >= r.c && z <= r.d && pip(x, z, r.R)) return true; return false; }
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
  const CPAL = { prato: [98, 142, 58], pratoC: [126, 160, 74], campo: [194, 168, 92], terra: [150, 112, 74], bosco: [52, 94, 48], paese: [168, 160, 142], roccia: [158, 149, 134], alpe: [114, 142, 68] };
  const lcT = new Map();
  function lcTile(x, y) { const k = x + ',' + y; if (!lcT.has(k)) lcT.set(k, vtTile(VTZ, x, y).then(async vt => { const o = [], LC = vt.layers.landcover, W = vt.layers.water; if (LC) for (let i = 0; i < LC.length; i++) { await ctY(); const f = LC.feature(i), c = f.properties.class; if (c === 'wood' || c === 'rock') vtPolys(f, VTZ, x, y).forEach(P => o.push([c === 'wood' ? 'bosco' : 'roccia', P])); } if (W) for (let i = 0; i < W.length; i++) { const f = W.feature(i); if (f.properties.class !== 'ocean') vtPolys(f, VTZ, x, y).forEach(P => o.push(['acqua', P])); } return o; }).catch(() => [])); return lcT.get(k); }
  async function cartoonize(c, x0, z0, size) {
    const n = size >= 512 ? 256 : 96, k = document.createElement('canvas'); k.width = k.height = n; const g = k.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.filter = 'blur(' + (n / 200).toFixed(2) + 'px)'; g.drawImage(c, 0, 0, n, n); g.filter = 'none';
    const im = g.getImageData(0, 0, n, n), d = im.data, N = Object.keys(CPAL), A = new Uint8Array(n * n), h0 = demH(LAT(z0 + CH / 2), LON(x0 + CH / 2)) || 0, alto = h0 > 1700;
    const UQ = new Uint8Array(1024); for (let a = 0; a < 32; a++) for (let b = 0; b < 32; b++) UQ[a * 32 + b] = urbanAt(x0 + (b + 0.5) * CH / 32, z0 + (a + 0.5) * CH / 32) ? 1 : 0; await ctY();
    for (let i = 0; i < n * n; i++) { if (i % (n * 24) === 0) await ctY(); const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B), s = mx ? (mx - mn) / mx : 0, l = (R + G + B) / 3, u = UQ[Math.floor(Math.floor(i / n) * 32 / n) * 32 + Math.floor((i % n) * 32 / n)];
      let t; if (u) t = G > R * 1.02 && s > 0.16 ? 'prato' : 'paese'; else if (alto) t = s < 0.14 && l > 105 ? 'roccia' : G >= R * 0.97 ? (l < 62 ? 'bosco' : 'alpe') : l > 120 ? 'pratoC' : 'alpe';
      else if (l < 58 && G >= R * 0.92) t = 'bosco'; else if (G >= R * 1.0) t = l > 112 ? 'pratoC' : 'prato'; else if (l > 128) t = 'campo'; else if (R > G * 1.12) t = 'terra'; else t = l > 95 ? 'pratoC' : 'prato'; A[i] = N.indexOf(t); }
    for (let gi = 0; gi < 3; gi++) { const S = A.slice(), q = new Uint8Array(N.length), rr = 2; for (let y = 0; y < n; y++) { if (y % 12 === 0) await ctY(); for (let x = 0; x < n; x++) { q.fill(0); for (let a = -rr; a <= rr; a++) for (let b = -rr; b <= rr; b++) { const xx = Math.min(n - 1, Math.max(0, x + b)), yy = Math.min(n - 1, Math.max(0, y + a)); q[S[yy * n + xx]]++; } let m = 0; for (let v = 1; v < q.length; v++) if (q[v] > q[m]) m = v; A[y * n + x] = m; } } }
    for (let i = 0; i < n * n; i++) { const p = CPAL[N[A[i]]]; d[i * 4] = p[0]; d[i * 4 + 1] = p[1]; d[i * 4 + 2] = p[2]; d[i * 4 + 3] = 255; } g.putImageData(im, 0, 0);
    const o = c.getContext('2d'); o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high'; o.drawImage(k, 0, 0, size, size);
    const f = size / CH, a = Math.floor(lon2tx(LON(x0), VTZ)), b = Math.floor(lon2tx(LON(x0 + CH), VTZ)), e = Math.floor(lat2ty(LAT(z0), VTZ)), h = Math.floor(lat2ty(LAT(z0 + CH), VTZ));
    for (let tx = Math.min(a, b); tx <= Math.max(a, b); tx++) for (let ty = Math.min(e, h); ty <= Math.max(e, h); ty++) for (const [t, P] of await lcTile(tx, ty)) { await ctY(); o.beginPath(); P.forEach(R => R.forEach((p, i) => o[i ? 'lineTo' : 'moveTo']((p[0] - x0) * f, (p[1] - z0) * f))); o.fillStyle = t === 'acqua' ? 'rgb(70,140,170)' : 'rgb(' + CPAL[t].join(',') + ')'; o.fill('evenodd'); } }
  async function chunkTexture(x0, z0, zoom, size) { if (L2 && size === 1024) { size = MIN ? 256 : 512; zoom = SAT_NEAR - 1; }
    const la0 = LAT(z0), la1 = LAT(z0 + CH), lo0 = LON(x0), lo1 = LON(x0 + CH);
    const gx0 = lon2tx(lo0, zoom) * 256, gx1 = lon2tx(lo1, zoom) * 256, gy0 = lat2ty(la0, zoom) * 256, gy1 = lat2ty(la1, zoom) * 256;
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.fillStyle = '#6f7d4e'; g.fillRect(0, 0, size, size);
    const sx = size / (gx1 - gx0), sy = size / (gy1 - gy0), L = [];
    for (let tx = Math.floor(gx0 / 256); tx <= Math.floor(gx1 / 256); tx++) for (let ty = Math.floor(gy0 / 256); ty <= Math.floor(gy1 / 256); ty++)
      L.push(satImg(zoom, tx, ty).then(im => { if (im) g.drawImage(im, (tx * 256 - gx0) * sx, (ty * 256 - gy0) * sy, 256 * sx + 0.6, 256 * sy + 0.6); }));
    await Promise.all(L); g.filter = urbFrac(x0, z0) > 0.35 ? 'saturate(0.3) sepia(0.18) contrast(0.9) brightness(1.4)' : 'saturate(1.25) contrast(1.08) brightness(1.03)'; g.drawImage(c, 0, 0); g.filter = 'none';
    if (L2) try { const mia = ctCoda.then(() => cartoonize(c, x0, z0, size)); ctCoda = mia.catch(() => {}); await mia; } catch (e) { log('3D cartoon: errore ' + e.message); }
    try { g.getImageData(0, 0, 1, 1); } catch (e) { return null; } // tessere senza permesso CORS: niente foto
    const t = new T.CanvasTexture(c); t.anisotropy = Math.min(4, rd.capabilities.getMaxAnisotropy()); t.encoding = T.sRGBEncoding; t.urb = urbFrac(x0, z0) > 0.35 ? 1 : 0; return t;
  }

  // ---------- un pezzo di terreno ----------
  async function buildChunk(ci, cj) {
    const x0 = ci * CH, z0 = cj * CH, near = nearRoute(x0 + CH / 2, z0 + CH / 2, 650);
    await demFor(x0, z0, x0 + CH, z0 + CH);
    if (bias == null) computeBias(); await lbReady(); if (near && RL.L.length) await rlPronto(x0, z0);
    const n = near ? (L2 && !nearRoute(x0 + CH / 2, z0 + CH / 2, 430) && !RL.byCh.has(ci + ',' + cj) ? 41 : 81) : 11, st = CH / (n - 1), V = n * n;
    const pos = new Float32Array((V + 4 * n) * 3), uv = new Float32Array((V + 4 * n) * 2), idx = [];
    for (let j = 0; j < n; j++) { if (j % 10 === 9) await new Promise(r => setTimeout(r, 0)); for (let i = 0; i < n; i++) { const k = j * n + i, x = x0 + i * st, z = z0 + j * st;
      pos[k * 3] = x; pos[k * 3 + 1] = terrainY(x, z, false, true); pos[k * 3 + 2] = z; uv[k * 2] = i / (n - 1); uv[k * 2 + 1] = 1 - j / (n - 1); } }
    const _tb = performance.now();
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { if (near && tnHole(x0 + (i + 0.5) * st, z0 + (j + 0.5) * st)) continue; const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
    const nPi = idx.length;
    // bordi verso il basso (niente fessure tra pezzi con dettaglio diverso)
    const edges = [[...Array(n).keys()].map(i => i), [...Array(n).keys()].map(i => (n - 1) * n + i), [...Array(n).keys()].map(j => j * n), [...Array(n).keys()].map(j => j * n + n - 1)];
    let s = V; edges.forEach((E, e) => { const b0 = s; E.forEach(k => { pos[s * 3] = pos[k * 3]; pos[s * 3 + 1] = pos[k * 3 + 1] - 12; pos[s * 3 + 2] = pos[k * 3 + 2]; uv[s * 2] = uv[k * 2]; uv[s * 2 + 1] = uv[k * 2 + 1]; s++; });
      for (let q = 0; q < n - 1; q++) { const a = E[q], b = E[q + 1], c = b0 + q, d = b0 + q + 1; if (e === 0 || e === 3) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); } });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx.slice(0, nPi)); geo.computeVertexNormals(); { const N = geo.attributes.normal.array; let s2 = V; edges.forEach(E => E.forEach(k => { N[s2 * 3] = N[k * 3]; N[s2 * 3 + 1] = N[k * 3 + 1]; N[s2 * 3 + 2] = N[k * 3 + 2]; s2++; })); } geo.setIndex(idx);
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
    const idx = []; for (let i = 0; i < RX.length; i++) if (!DUP[i] && !BR[i] && !tnEst(i) && RX[i] >= x0 && RX[i] < x0 + CH && RZ[i] >= z0 && RZ[i] < z0 + CH) idx.push(i);
    if (!idx.length) return;
    const posts = [], rails = []; let w = ROAD_W / 2;
    // 02/01/2027: guardrail continuo (prima 3 m di buco a ogni quadro di mondo e pezzetti isolati) e mai dal lato della collina: se a 22 m il terreno sta sopra la strada e accanto non scende davvero, niente guardrail
    const gM = [new Map(), new Map(), new Map()], gK = (m, i, sd, f) => { const k = i * 2 + (sd > 0 ? 1 : 0); let v = gM[m].get(k); if (v === undefined) gM[m].set(k, v = f()); return v; }, gLib = (i, sd) => { if (i < 0 || i >= RX.length || DUP[i] || BR[i] || tnEst(i) || CI[i] || mcFilo(i, sd)) return false; const [dx, dz] = dirAt(i), o = hwOf(i) + 0.5; return !onSide(RX[i] - dz * sd * o, RZ[i] + dx * sd * o, 0.5); };
    const gDrop = (i, sd) => gK(0, i, sd, () => { if (!gLib(i, sd)) return false; const [dx, dz] = dirAt(i), w = hwOf(i), at = r => [RX[i] - dz * sd * (w + r), RZ[i] + dx * sd * (w + r)], q = r => { const [x, z] = at(r), h = demH(LAT(z), LON(x)); return h == null ? null : h - LB(x, z) - e0; }, a = q(9); if (a == null || a >= RY[i] - 2.5) return false; const b = q(22); return b == null || b < RY[i] + 0.5 || Math.min(terrainY(...at(9)), terrainY(...at(14))) < RY[i] - 1.5; });
    const gMu = (i, sd) => !muStra(i, sd) || townSide(i, sd), gUno = (i, sd) => gDrop(i, sd) && gMu(i, sd), gPieno = (i, sd) => gK(1, i, sd, () => gUno(i, sd) || gLib(i, sd) && gMu(i, sd) && (gUno(i - 1, sd) && (gUno(i + 1, sd) || gUno(i + 2, sd)) || gUno(i - 2, sd) && gUno(i + 1, sd))), gRail = (i, sd) => gK(2, i, sd, () => { if (!gPieno(i, sd)) return false; let n = 1; for (let k = 1; k < 4 && gPieno(i - k, sd); k++) n++; for (let k = 1; k < 4 && gPieno(i + k, sd); k++) n++; return n > 3; });
    const dirAt = i => { const a = Math.max(0, i - 2), b = Math.min(RX.length - 1, i + 2); let dx = RX[b] - RX[a], dz = RZ[b] - RZ[a]; const L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };
    idx.forEach(i => { if (CI[i]) return; w = hwOf(i); const [dx, dz] = dirAt(i), nx = -dz, nz = dx;
      [-1, 1].forEach(sd => { if (gRail(i, sd)) rails.push([i, sd]);
        else if (!gDrop(i, sd) && Math.round(RD[i]) % 50 < 3 && offRoad(RX[i] + nx * sd * (w + 0.7), RZ[i] + nz * sd * (w + 0.7), 0.4) && !JX.rings.some(r => Math.hypot(RX[i] + nx * sd * (w + 0.7) - r.cx, RZ[i] + nz * sd * (w + 0.7) - r.cz) < r.R + 3.5)) posts.push([RX[i] + nx * sd * (w + 0.7), RY[i], RZ[i] + nz * sd * (w + 0.7), i, sd]); }); });
    const m = new T.Matrix4(), q = new T.Quaternion();
    if (posts.length) { const pw = new T.InstancedMesh(new T.BoxGeometry(0.11, 1.0, 0.11), new T.MeshLambertMaterial({ color: 0xf2f2ee }), posts.length), pb = new T.InstancedMesh(new T.BoxGeometry(0.115, 0.22, 0.115), new T.MeshLambertMaterial({ color: 0x1a1a1a }), posts.length);
      posts.forEach((p, k) => { m.compose(new T.Vector3(p[0], p[1] + 0.45, p[2]), q, new T.Vector3(1, 1, 1)); pw.setMatrixAt(k, m); m.compose(new T.Vector3(p[0], p[1] + 0.85, p[2]), q, new T.Vector3(1, 1, 1)); pb.setMatrixAt(k, m); });
      pw.castShadow = true; pw.userData.posts = pb.userData.posts = posts; ch.grp.add(pw, pb); }
    if (rails.length) { // nastro metallico tra campioni vicini dello stesso lato
      const P = [], rp = [];
      rails.forEach(([i, sd]) => { if (!gRail(i + 1, sd)) return; const a = [i, i + 1].map(k => { w = hwOf(k); const [dx, dz] = dirAt(k); return [RX[k] - dz * sd * (w + 0.5), RY[k], RZ[k] + dx * sd * (w + 0.5)]; });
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
        { const q3 = `[out:json][timeout:60];(${vtOK ? '' : `relation["building"](around:220,${line});`}way["highway"="pedestrian"]["area"="yes"](around:220,${line});${L2 ? `way["amenity"="parking"]["parking"!~"underground|multi-storey|rooftop"](around:90,${line});` : ''}way["place"="square"](around:220,${line});relation["place"="square"](around:220,${line});relation["highway"="pedestrian"](around:220,${line}););out geom;`;
          osmX3 = osmX3.then(async () => { const j3 = await osmFetch(q3); if (!j3) return; const t3 = new Set();
            for (const el of j3.elements || []) { const k = el.type[0] + el.id; if (seenOSM.has(k)) continue; seenOSM.add(k); osmElement(el, t3); }
            t3.forEach(k => { const ch = chunks.get(k); if (ch && !ch.sea && ch.near) decoQ.add(ch); }); }).catch(() => {}); }
        { const q4 = `[out:json][timeout:60];(node["highway"="traffic_signals"](around:18,${line});node["amenity"="fuel"](around:70,${line});way["amenity"="fuel"](around:70,${line});node["amenity"="drinking_water"](around:25,${line});nwr["shop"="supermarket"](around:110,${line});nwr["amenity"="police"](around:60,${line}););out center;`;
          osmX3 = osmX3.then(async () => { const j4 = await osmFetch(q4); if (!j4) return;
            for (const el of j4.elements || []) { const la = el.lat != null ? el.lat : el.center && el.center.lat, lo = el.lon != null ? el.lon : el.center && el.center.lon; if (la == null) continue;
              const tg = el.tags || {}; if (tg.highway === 'traffic_signals') semAdd(X(lo), Z(la)); else if (tg.amenity === 'fuel') fuelAdd(X(lo), Z(la)); else if (tg.amenity === 'drinking_water') ftAdd(X(lo), Z(la)); else if (tg.shop === 'supermarket') smAdd(X(lo), Z(la)); else if (tg.amenity === 'police') caAdd(X(lo), Z(la), (tg.name || '') + ' ' + (tg.operator || '')); } }).catch(() => {}); }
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
    if (L2 && tg.amenity === 'parking' && !tg.building) { let cx = 0, cz = 0; P.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= P.length; cz /= P.length; if (ZP.on && Math.hypot(cx - ZP.x, cz - ZP.z) < 70) return; const bk = bucket(cx, cz); const pz = pzAdd(P, cx, cz); if (pz) { pz.pk = 1; TSC.n++; } (bk.parch = bk.parch || []).push({ P, cx, cz, pz }); touched.add(Math.floor(cx / CH) + ',' + Math.floor(cz / CH)); return; }
    if (tg.building) { let cx = 0, cz = 0; P.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= P.length; cz /= P.length; if (casaVia(cx, cz)) return;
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
    const orch = tg.landuse === 'orchard', park = tg.leisure === 'park', sp = orch ? 6 : park ? 15 : 13, needle = /needle/.test(tg.leaf_type || '');
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; P.forEach(p => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); });
    let seed = (el.id % 9973) + 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let x = a; x <= b; x += sp) for (let z = c; z <= d; z += sp) {
      const px = x + (orch ? 0 : (rnd() - 0.5) * sp * 0.8), pz = z + (orch ? 0 : (rnd() - 0.5) * sp * 0.8);
      if (!pip(px, pz, P)) continue; if (!orch && rnd() < (park ? 0.55 : 0.3)) continue; const nr = nearRoad(px, pz, 400); if (!nr || nr.r < ROAD_W / 2 + 3) continue;
      const bk = bucket(px, pz); if (bk.trees.length > 2500) continue; bk.trees.push({ x: px, z: pz, o: orch, n: needle, s: 0.8 + rnd() * 0.45, c: rnd() }); nt++;
      touched.add(Math.floor(px / CH) + ',' + Math.floor(pz / CH)); }
    // 01/01/2027: bosco piu' fitto solo nella fascia vicino alla strada (Pieno): da li' si vede, lontano costerebbe senza servire
    if (L2 && tg.natural === 'wood') for (let x = a + 4; x <= b; x += 9) for (let z = c + 4; z <= d; z += 9) { const px = x + (rnd() - 0.5) * 6, pz = z + (rnd() - 0.5) * 6; if (rnd() < 0.35) continue; const nr = nearRoad(px, pz, 34); if (!nr || nr.r < nr.w + 4.5 || !pip(px, pz, P)) continue; const bk = bucket(px, pz); if (bk.trees.length > 2500) continue; bk.trees.push({ x: px, z: pz, o: false, n: needle, s: 0.7 + rnd() * 0.5, c: rnd() }); nt++; touched.add(Math.floor(px / CH) + ',' + Math.floor(pz / CH)); }
  }
  const appare = []; function appareTick() { for (let k = 0; k < 3 && appare.length; k++) { const [ch, o] = appare.shift(); if (chunks.get(ch.ci + ',' + ch.cj) === ch && ch.decoObjs && ch.decoObjs.includes(o)) ch.grp.add(o); } }
  function* addDecoG(ch) {
    if (L2) { ch._dif = []; roadsideFigo(ch); yield; const q = ch._dif; ch._dif = null; for (const f of q) { f(); yield; } } else { roadsideFigo(ch); yield; } const b = decoBy.get(ch.ci + ',' + ch.cj); if (!b) return; ch.deco = true;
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
      // 30/12/2026 (papà, Minimo): da lontano la chioma semplice restava per aria. Tronco a 3 lati con le stesse posizioni, si vede quando si vede la chioma semplice
      const tl = new T.InstancedMesh(loTrunk(), _loGeo.trM || (_loGeo.trM = new T.MeshLambertMaterial({ color: 0x3a2a1d })), all.length); tl.instanceMatrix = tr.instanceMatrix; tl.frustumCulled = false; tl.userData.tl = true; tl.visible = false; NEW.push(tl);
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
      const Pp = [], Uv = []; tri.forEach(t => pkFitto(pts[t[0]], pts[t[2]], pts[t[1]], pq ? 1e9 : 4, (x, z) => { Pp.push(x, piY(x, z) + (pq ? 0 : 0.03), z); Uv.push(x / 4, z / 4); }));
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
    if (L2 && (b.parch || b.pkp)) { const auto = [], fatti = b.parch || []; for (const Q of fatti) { if (ZP.on && Math.hypot(Q.cx - ZP.x, Q.cz - ZP.z) < 70) continue; try { pkParch(Q, NEW, auto); } catch (e) { log('3D parcheggi: ' + e.message); } yield; } const messi = []; for (const [x, z] of b.pkp || []) { if (ZP.on && Math.hypot(x - ZP.x, z - ZP.z) < 70 || fatti.some(q => pip(x, z, q.P)) || messi.some(q => pip(x, z, q.P)) || monNear(x, z)) continue; try { const Q = pkPunto(x, z); yield; if (Q && !messi.some(q => Q.P.some(p => pip(p[0], p[1], q.P)))) { messi.push(Q); pkParch(Q, NEW, auto); } } catch (e) { log('3D parcheggi: ' + e.message); } yield; } autoFerme(auto, NEW); yield; }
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
      const W = { P: [], U: [], C: [] }, WS = [0, 1, 2, 3, 4, 5].map(() => ({ P: [], U: [], C: [] })), GS = [0, 1, 2].map(() => ({ P: [], U: [], C: [] })), R = { P: [], U: [], C: [] }, Gd = { P: [], U: [], C: [] }, Xd = { P: [], U: [], C: [] }, col = new T.Color(), CE = new Map(), poi = []; Xd.cella = (x, z) => { const k = Math.floor(x / 62.5) + ',' + Math.floor(z / 62.5); if (!CE.has(k)) CE.set(k, { c: { P: [], U: [], C: [] }, m: { P: [], U: [], C: [] }, f: { P: [], U: [], C: [] }, r: { P: [], U: [], C: [] }, poi }); return CE.get(k); };
      for (let bi = 0; bi < b.bld.length; bi++) { houseGeo(b.bld[bi], bi, W, R, col, Gd, Xd, WS, GS); if (L2 || bi % 10 === 9) yield; while (poi.length) { poi.shift()(); yield; } }
      for (const [G, m] of [[W, wallMat()], ...WS.map((G, k) => [G, wallMatS(k)]), ...GS.map((G, k) => [G, shopMat(k)]), [R, roofMat()], [Gd, groundMat()], [Xd, detailMat()]]) { if (!G.P.length) continue; const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(G.P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(G.U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(G.C, 3)); g.computeVertexNormals();
        const ms = new T.Mesh(g, m); ms.castShadow = ms.receiveShadow = true; NEW.push(ms); yield; }
      for (const q of CE.values()) for (const [G, m, fine] of [[q.c, detailMat(), 0], [q.r, roofMat(), 0], [q.m, detailMat(), 2], [q.f, detailMat(), 1]]) { if (!G.P.length || (MIN && fine === 1)) continue; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(G.P, 3)); if (m !== detailMat()) g.setAttribute('uv', new T.Float32BufferAttribute(G.U, 2)); yield; g.setAttribute('color', new T.Float32BufferAttribute(G.C, 3)); yield; g.computeVertexNormals(); g.computeBoundingSphere();
        const ms = new T.Mesh(g, m); ms.receiveShadow = true; ms.castShadow = !fine; if (!fine && m === detailMat()) ms.userData.base = true; if (fine) { ms.userData[fine === 2 ? 'medio' : 'fine'] = true; ms.visible = false; } NEW.push(ms); yield; }
    }
    ch._NEW = null;
    if (chunks.get(ch.ci + ',' + ch.cj) !== ch) { NEW.forEach(o => { if (o.geometry) o.geometry.dispose(); }); return; } // pezzo tolto intanto
    OLD.forEach(o => { ch.grp.remove(o); o.geometry.dispose(); o.material.dispose(); });
    if (L2 && !OLD.length) { NEW.forEach(o => appare.push([ch, o])); } else NEW.forEach(o => ch.grp.add(o)); ch.decoObjs = NEW;
  }
  function addDeco(ch) { const g = addDecoG(ch); while (!g.next().done); }
  // rettangolo più piccolo che contiene la pianta (per muri dritti e tetto a due falde)
  function obb(P) { let best = null;
    for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length], ang = Math.atan2(c[1] - a[1], c[0] - a[0]), co = Math.cos(ang), si = Math.sin(ang);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { const u = p[0] * co + p[1] * si, w = -p[0] * si + p[1] * co; x0 = Math.min(x0, u); x1 = Math.max(x1, u); z0 = Math.min(z0, w); z1 = Math.max(z1, w); }
      const ar = (x1 - x0) * (z1 - z0); if (!best || ar < best.ar) best = { ar, ang, u: (x0 + x1) / 2, w: (z0 + z1) / 2, L: x1 - x0, Wd: z1 - z0 }; }
    if (best.Wd > best.L) { best.ang += Math.PI / 2; [best.L, best.Wd] = [best.Wd, best.L]; const u = best.u; best.u = best.w; best.w = -u; }
    const co = Math.cos(best.ang), si = Math.sin(best.ang); best.cx = best.u * co - best.w * si; best.cz = best.u * si + best.w * co; return best; }
  function roadThrough(o, co, si, hl, hw) { const R = Math.hypot(hl, hw) + ROAD_W, m = ROAD_W / 2 + 0.3;
    for (let a = Math.floor((o.cx - R) / HC); a <= Math.floor((o.cx + R) / HC); a++) for (let b = Math.floor((o.cz - R) / HC); b <= Math.floor((o.cz + R) / HC); b++) { const l = hash.get(a + ',' + b); if (l) for (const k of l) { const dx = RX[k] - o.cx, dz = RZ[k] - o.cz, u = dx * co + dz * si, w = -dx * si + dz * co; if (Math.abs(u) < hl + m && Math.abs(w) < hw + m) return true; } }
    return false; }
  // case di riviera (entro ~3 km dal mare): intonaci chiari, tetti piani, palazzine e hotel
  const RIVIERA = ['#f4f1ea', '#ece6d8', '#f6ecd6', '#e6edf0', '#f2dcc8', '#dde8e0', '#f7f2e4', '#efe3cf', '#e4e9ee', '#f3e7d9'];
  const PLASTER = ['#e8c15e', '#e39a72', '#d9844f', '#efe1c2', '#c76a52', '#f2d2a6', '#b5c2a0', '#e4cc92', '#d39a52', '#f3ede2', '#c4ab92', '#e7ad9b', '#dcb36a', '#cfd4c8', '#e9c9a3', '#b9785c'];
  // scatola appoggiata al muro: senza la faccia nascosta dietro
  function boxMuro(G, c, cy, u, n, su, sy, sn, cc) { const hu = su / 2, hn = sn / 2, hy = sy / 2, W = (a, b, d) => [c[0] + u[0] * a + n[0] * d, cy + b, c[1] + u[1] * a + n[1] * d], p = [W(-hu, -hy, -hn), W(hu, -hy, -hn), W(hu, -hy, hn), W(-hu, -hy, hn), W(-hu, hy, -hn), W(hu, hy, -hn), W(hu, hy, hn), W(-hu, hy, hn)];
    (sy < 0.12 && su > 0.5 || sy >= 0.12 && su >= 0.12 ? [[0, 1, 2, 3], [7, 6, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [2, 1, 5, 6]] : [[3, 2, 6, 7], [0, 3, 7, 4], [2, 1, 5, 6]]).forEach(f => { [f[0], f[1], f[2], f[0], f[2], f[3]].forEach(k => { G.P.push(p[k][0], p[k][1], p[k][2]); G.U.push(0, 0); G.C.push(cc.r, cc.g, cc.b); }); }); }
  // ---------- CASE BELLE (28/12/2026, solo cartoon): vicino alla strada, con finestre in rilievo, tetto spesso, portone, balconi. Tutto a tinte piatte in una sola geometria ----------
  const LC = h => new T.Color(h).convertSRGBToLinear();
  const CPLAST = ['#f0c15a', '#ec9a63', '#e2814f', '#f3dfb0', '#d9705a', '#f5cf95', '#c3cf9a', '#efd38a', '#e6a94e', '#f6ead0', '#e8b08f', '#f0b6a0', '#e5bd63', '#d8dcc6', '#f1cf9f', '#cf7f58'];
  const CTETTI = ['#b8614a', '#a8543f', '#c07557', '#9f5444', '#b96a50'], CPERS = ['#3f7a4e', '#2f6257', '#7a4a2c', '#4b6f94', '#9a3b2e', '#5d7f3c'], CFIORI = ['#e8384f', '#ff7aa2', '#ffcf3f', '#f4f1ea', '#c04fd0'];
  function casaBella(B, bi, Z, o, hb) { const X = Z.c, F = Z.f, R = Z.r;   // c = forma (sempre), f = particolari (solo da vicino, senza ombra), r = tetti
    const co = Math.cos(o.ang), si = Math.sin(o.ang), hl = o.L / 2, hw = o.Wd / 2, U = [co, si], N = [-si, co], at = (u, w) => [o.cx + u * co - w * si, o.cz + u * si + w * co];
    const cs = [at(-hl, -hw), at(hl, -hw), at(hl, hw), at(-hl, hw)], gy = cs.map(c => terrainY(c[0], c[1])), base = Math.min(...gy) - 0.4, alt = gy[0] + e0 + (bias || 0), urb = urbanAt(o.cx, o.cz) || inTown(o.cx, o.cz);
    const r = n => hsh(hb * 91.7 + n * 3.31), tipo = alt > 1050 ? 'baita' : alt > 330 && !(urb && o.ar < 70) && r(1) < 0.75 ? 'villa' : urb ? 'paese' : 'campagna';
    const mini = o.ar < 34, nf = mini ? 1 : Math.max(1, Math.min(alt > 1800 ? 2 : tipo === 'baita' ? 3 : 5, Math.round(((B.h === 6.5 ? 6.5 * [0.9, 1, 1.35, 0.95, 1.4, 1, 0.9][bi % 7] : B.h) - 0.5) / 3))), mxg = Math.max(...gy); let g0 = mxg, top = 0;
    const muro = LC(B.wc || (tipo === 'baita' ? '#e9dcc2' : CPLAST[Math.floor(hb * 997) % CPLAST.length])).lerp(new T.Color(1, 1, 1), 0.2), pietra = LC('#a39b8d'), pietra2 = LC('#8a8377'), legno = LC(['#8a5a34', '#7a4c2b', '#9a6a3e'][bi % 3]), legno2 = LC('#5d3a22'), bianco = LC('#fbf6ea'), vetro = LC('#5b8199'), luce = LC('#b5d6e4'), ferro = LC('#2c2f33'), pers = LC(CPERS[Math.floor(r(2) * CPERS.length)]), coccio = LC('#b8623c'), tetto = LC(tipo === 'baita' ? ['#8d8a84', '#7e7b78', '#99948a'][bi % 3] : CTETTI[bi % 5]), scuro = c => c.clone().multiplyScalar(0.72);
    const V = (p, c) => { X.P.push(p[0], p[1], p[2]); X.U.push(0, 0); X.C.push(c.r, c.g, c.b); }, Q = (a, b, c, d, k, k2) => { k2 = k2 || k; V(a, k); V(b, k); V(c, k2); V(a, k); V(c, k2); V(d, k2); };
    const RQ = (a, b, c, d, lu, lv, k) => [[a, 0, 0], [b, lu, 0], [c, lu, lv], [a, 0, 0], [c, lu, lv], [d, 0, lv]].forEach(([p, u, v]) => { R.P.push(p[0], p[1], p[2]); R.U.push(u, v); R.C.push(k.r, k.g, k.b); });
    // muro che guarda la strada
    let fr = 0, fd = 1e9; const M = [0, 1, 2, 3].map(i => { const p = cs[i], q = cs[(i + 1) % 4], len = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / len, (q[1] - p[1]) / len], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; let n = [-u[1], u[0]]; if (n[0] * (m[0] - o.cx) + n[1] * (m[1] - o.cz) < 0) n = [-n[0], -n[1]];
      const nr = nearRoad(m[0], m[1], 60), d = (nr ? nr.r : 60) + (len < 5 ? 6 : 0); if (d < fd) { fd = d; fr = i; } return { p, len, u, n, m, gr: terrainY(m[0] + n[0] * 0.6, m[1] + n[1] * 0.6), d: nr ? nr.r : 60 }; });
    g0 = Math.max(Math.min(M[fr].gr, mxg), mxg - 2.2); top = g0 + 0.35 + nf * 2.85 + (mini ? -0.3 : 0.15);   // il portone sta alla quota davanti a casa
    M.forEach((w, i) => { const { p, len, u, n } = w, P = (s, y, off) => [p[0] + u[0] * s + n[0] * off, y, p[1] + u[1] * s + n[1] * off], bxG = G => (s, y, off, su, sy, sn, c) => boxMuro(G, [p[0] + u[0] * s + n[0] * off, p[1] + u[1] * s + n[1] * off], y, u, n, su, sy, sn, c), bx = bxG(X), bm = bxG(Z.m), bf = bxG(F), VF = (q, c) => { F.P.push(q[0], q[1], q[2]); F.U.push(0, 0); F.C.push(c.r, c.g, c.b); }, pf = (s, y, off, su, sy, c) => { const a = P(s - su / 2, y - sy / 2, off), b = P(s + su / 2, y - sy / 2, off), d = P(s + su / 2, y + sy / 2, off), e = P(s - su / 2, y + sy / 2, off); [a, b, d, a, d, e].forEach(q => VF(q, c)); }, pl = (s, y, off, su, sy, c) => Q(P(s - su / 2, y - sy / 2, off), P(s + su / 2, y - sy / 2, off), P(s + su / 2, y + sy / 2, off), P(s - su / 2, y + sy / 2, off), c);
      const front = i === fr, ry = Math.max(g0, Math.min(w.gr, g0 + 1.5)), y1 = g0 + 0.35 + 2.85, sh = 0.88 + 0.12 * Math.abs(u[0] * 0.8 + u[1] * 0.6), mu = muro.clone().multiplyScalar(sh);
      // muro: più scuro in basso e sotto la gronda
      if (tipo === 'baita') { const yp = nf > 1 ? y1 : g0 + 1.2; Q(P(0, base, 0), P(len, base, 0), P(len, yp, 0), P(0, yp, 0), scuro(pietra), pietra); Q(P(0, yp, 0), P(len, yp, 0), P(len, top, 0), P(0, top, 0), legno, scuro(legno));
        for (let k = 0; k < Math.min(26, len * 1.6); k++) { const s = 0.5 + hsh(bi * 7 + i * 3 + k * 1.7) * (len - 1), y = g0 - 0.1 + hsh(bi + k * 2.3 + i) * (yp - g0 - 0.2); pf(s, y, 0.02, 0.45 + hsh(k) * 0.4, 0.22, k % 3 ? pietra2 : LC('#bdb5a5')); }
        for (let y = yp + 0.35; y < top - 0.1; y += 0.42) pf(len / 2, y, 0.015, len, 0.045, scuro(legno)); }
      else { Q(P(0, base, 0), P(len, base, 0), P(len, g0 + 2, 0), P(0, g0 + 2, 0), mu.clone().multiplyScalar(0.8), mu); Q(P(0, g0 + 2, 0), P(len, g0 + 2, 0), P(len, top - 0.7, 0), P(0, top - 0.7, 0), mu); Q(P(0, top - 0.7, 0), P(len, top - 0.7, 0), P(len, top, 0), P(0, top, 0), mu, mu.clone().multiplyScalar(0.72));
        bx(len / 2, (base + ry + 0.6) / 2, 0.03, len + 0.1, ry + 0.6 - base, 0.1, tipo === 'campagna' ? pietra2 : pietra);
        if (nf > 1 && tipo !== 'campagna') bx(len / 2, y1 - 0.05, 0.04, len + 0.1, 0.16, 0.12, bianco);
        if (tipo !== 'campagna') bx(len / 2, top - 0.12, 0.08, len + 0.2, 0.22, 0.2, bianco);
        if (tipo === 'villa') for (let y = ry + 0.85, k = 0; y < top - 0.4; y += 0.5, k++) { const a = k % 2 ? 0.5 : 0.34; bf(a / 2 - 0.03, y, 0.03, a, 0.36, 0.1, bianco); bf(len - a / 2 + 0.03, y, 0.03, a, 0.36, 0.1, bianco); } }
      if (w.d > 45 && !front) return;   // retro: solo il muro
      const nb = Math.max(1, Math.floor((len - 0.6) / (tipo === 'paese' ? 2.7 : 3.1))), pas = len / nb, porta = front && !mini ? Math.floor(nb / 2) : -1, fie = tipo === 'campagna' && o.L > 13 && (i === 0 || i === 2) ? Math.ceil(nb * 0.45) : 0, neg = front && tipo === 'paese' && !B.farm && r(5) < 0.35 && nb > 2;
      // cascina: parte del fienile in mattoni con archi scuri
      if (fie) { const lf = fie * pas, mat = LC('#b5563a'); pl(lf / 2, (g0 + 0.6 + top - 0.05) / 2, 0.06, lf, top - g0 - 0.65, mat); for (let k = 0; k < fie; k++) { const s = (k + 0.5) * pas, wA = pas - 0.9, hA = Math.min(top - g0 - 1.5, 3.4); pl(s, ry + hA / 2, 0.08, wA, hA, LC('#3b2a22')); const N2 = 7; for (let q = 0; q < N2; q++) { const a = Math.PI * q / N2, b = Math.PI * (q + 1) / N2; V(P(s, ry + hA, 0.08), LC('#3b2a22')); V(P(s + Math.cos(a) * wA / 2, ry + hA + Math.sin(a) * 0.7, 0.08), LC('#3b2a22')); V(P(s + Math.cos(b) * wA / 2, ry + hA + Math.sin(b) * 0.7, 0.08), LC('#3b2a22')); } bf(s - wA * 0.18, ry + 0.55, 0.14, wA * 0.5, 1.1, 0.25, LC('#e0b84e')); } }
      for (let f = 0; f < nf; f++) for (let k = 0; k < nb; k++) { if (k < fie) continue; const s = (k + 0.5) * pas, yf = g0 + 0.35 + f * 2.85, y = yf + (mini ? 1.45 : 1.6), wW = tipo === 'baita' ? 0.95 : 1.0, hW = tipo === 'baita' ? 1.05 : f === nf - 1 && nf > 2 ? 1.2 : 1.5;
        if (f === 0 && k === porta) { // portone con cornice ad arco, gradino, pensilina o lampada
          const hp = 2.25, lg = tipo === 'paese' ? 1.5 : 1.15; bx(s, ry + hp / 2 + 0.1, 0.06, lg + 0.44, hp + 0.3, 0.16, tipo === 'baita' ? legno2 : bianco); bx(s, ry + hp / 2, 0.12, lg, hp, 0.1, tipo === 'baita' ? legno : pers); bf(s, ry + hp / 2, 0.175, 0.05, hp, 0.03, scuro(pers)); [-0.25, 0.25].forEach(q => [0.6, 1.55].forEach(z => pf(s + q * lg, ry + z, 0.178, lg * 0.32, 0.6, scuro(tipo === 'baita' ? legno : pers)))); bx(s, ry + 0.08, 0.5, lg + 0.7, 0.18, 0.8, pietra);
          if (tipo === 'campagna' || tipo === 'baita') { bx(s, ry + hp + 0.5, 0.6, lg + 1.1, 0.12, 1.2, tetto); [-1, 1].forEach(q => bf(s + q * (lg / 2 + 0.4), ry + hp + 0.15, 0.4, 0.1, 0.6, 0.1, legno2)); }
          [-1, 1].forEach(q => { bf(s + q * (lg / 2 + 0.55), ry + 0.25, 0.45, 0.42, 0.42, 0.42, coccio); bf(s + q * (lg / 2 + 0.55), ry + 0.72, 0.45, 0.5, 0.55, 0.5, LC('#4f8f3e')); }); continue; }
        if (f === 0 && neg && k !== porta) { bx(s, ry + 1.35, 0.05, pas - 0.5, 2.3, 0.12, legno2); pl(s, ry + 1.3, 0.12, pas - 0.8, 1.9, luce); pl(s, ry + 0.75, 0.125, pas - 0.8, 0.8, LC('#f3c56b')); const te = LC(['#d83a3a', '#2f8a57', '#2f66b0'][bi % 3]); for (let q = 0; q < 6; q++) { const a = s - (pas - 0.4) / 2 + q * (pas - 0.4) / 6, b = a + (pas - 0.4) / 6; Q(P(a, ry + 2.35, 1.1), P(b, ry + 2.35, 1.1), P(b, ry + 2.85, 0.06), P(a, ry + 2.85, 0.06), q % 2 ? bianco : te); } continue; }
        if (y - hW / 2 < w.gr + 0.35 && f === 0 && w.gr > g0 + 0.8) continue;
        const bal = f > 0 && front && tipo !== 'baita' && (k === Math.floor(nb / 2) || (tipo === 'paese' && r(7) < 0.5 && k % 2 === 0)), hh = bal ? 2.1 : hW, yy = bal ? yf + 1.2 : y;
        bm(s, yy, 0.035, wW + 0.26, hh + 0.26, 0.09, tipo === 'baita' ? legno2 : bianco); pl(s, yy, 0.085, wW, hh, vetro); VF(P(s - wW / 2, yy + hh / 2, 0.09), luce); VF(P(s + wW * 0.2, yy + hh / 2, 0.09), luce); VF(P(s - wW / 2, yy - hh * 0.1, 0.09), luce); pf(s, yy, 0.1, 0.07, hh, bianco); pf(s, yy + hh * 0.12, 0.1, wW, 0.06, bianco);
        if (pas > 2.3) [-1, 1].forEach(q => { const z = s + q * (wW / 2 + 0.42); pl(z, yy, 0.05, 0.56, hh + 0.12, pers); bm(z, yy, 0.06, 0.56, hh + 0.12, 0.1, pers); for (let a = -2; a <= 2; a++) pf(z, yy + a * hh / 5.6, 0.115, 0.42, 0.07, scuro(pers)); });
        if (bal) { const lb = 2.3; bx(s, yf + 0.08, 0.6, lb, 0.16, 1.15, bianco); [-0.8, 0.8].forEach(q => bf(s + q, yf - 0.14, 0.3, 0.16, 0.32, 0.55, bianco)); bm(s, yf + 1.08, 1.1, lb, 0.07, 0.07, ferro); for (let a = -lb / 2 + 0.05; a <= lb / 2; a += 0.22) bf(s + a, yf + 0.6, 1.1, 0.035, 0.95, 0.035, ferro); [-1, 1].forEach(q => { bm(s + q * (lb / 2 - 0.03), yf + 1.08, 0.6, 0.06, 0.07, 1.05, ferro); bf(s + q * (lb / 2 - 0.03), yf + 0.6, 0.6, 0.035, 0.95, 0.035, ferro); }); }
        else { bf(s, yy - hh / 2 - 0.1, 0.13, wW + 0.4, 0.1, 0.3, tipo === 'baita' ? legno2 : bianco);
          if (hsh(hb * 17 + k * 2.1 + f * 5.3 + i) < (tipo === 'baita' ? 0.75 : 0.38)) { const fc = LC(CFIORI[Math.floor(hsh(hb * 5 + f) * CFIORI.length)]); bf(s, yy - hh / 2 + 0.06, 0.26, wW + 0.1, 0.2, 0.22, coccio); bf(s, yy - hh / 2 + 0.22, 0.27, wW + 0.16, 0.16, 0.26, LC('#4f8f3e')); for (let a = 0; a < 5; a++) bf(s - 0.42 + a * 0.21, yy - hh / 2 + 0.33 + (a % 2) * 0.04, 0.3, 0.14, 0.14, 0.14, fc); } } }
      // baita: ballatoio di legno lungo tutto il lato
      if (tipo === 'baita' && nf > 1 && (front || i === (fr + 2) % 4)) for (let f = 1; f < nf; f++) { const yb = g0 + 0.35 + f * 2.85 - 0.05; bx(len / 2, yb, 0.65, len, 0.14, 1.3, legno2); bx(len / 2, yb + 1.0, 1.25, len, 0.12, 0.1, legno); bx(len / 2, yb + 0.52, 1.22, len, 0.85, 0.03, legno2); for (let a = 0.15; a < len; a += 0.3) bf(a, yb + 0.52, 1.25, 0.16, 0.85, 0.05, legno); for (let a = 0.1; a <= len; a += Math.max(2.5, len / 4 - 0.05)) bx(a, (yb + top) / 2, 1.25, 0.14, top - yb, 0.14, legno2); const fc = LC(CFIORI[bi % 2]); for (let a = 0.8; a < len - 0.6; a += 1.7) { bx(a, yb + 1.0, 1.42, 1.0, 0.2, 0.22, coccio); bx(a, yb + 1.18, 1.42, 1.05, 0.2, 0.28, fc); } }
      // legnaia o panchina contro il muro
      if (front && !neg && nb > 2 && porta > 0) { const s = 0.5 * pas; if (tipo === 'baita') { for (let y = 0; y < 5; y++) for (let a = 0; a < 6; a++) bf(s - 0.75 + a * 0.3, ry + 0.16 + y * 0.24, 0.3, 0.24, 0.2, 0.5, (a + y) % 3 ? LC('#c89a62') : LC('#b07f49')); } else if (r(9) < 0.6) { bf(s, ry + 0.45, 0.42, 1.6, 0.08, 0.42, legno); bf(s, ry + 0.8, 0.22, 1.6, 0.32, 0.06, legno); [-0.6, 0.6].forEach(q => bf(s + q, ry + 0.22, 0.42, 0.1, 0.4, 0.36, legno2)); } } });
    try { cortile(B, bi, Z, o, hb, tipo); } catch (e) { log('3D cortili: ' + e.message); }
    // ---- tetto spesso che sporge ----
    const pit = tipo === 'baita' ? 0.52 : tipo === 'villa' ? 0.42 : 0.44, ov = mini ? 0.35 : tipo === 'baita' ? 1.45 : tipo === 'campagna' ? 0.8 : 0.65, oe = mini ? 0.3 : tipo === 'baita' ? 0.9 : 0.55, th = tipo === 'baita' ? 0.26 : 0.18, rid = top + hw * pit, ye = top - ov * pit, sl = Math.hypot(hw + ov, (hw + ov) * pit), tL = o.L + 2 * oe, pad = tipo === 'villa' && o.L - o.Wd > -1 && !mini, E = (u, w, y) => { const c = at(u, w); return [c[0], y, c[1]]; }, chiaro = tetto, ombra = tetto.clone().multiplyScalar(0.8);
    const rh = pad ? Math.max(0.05, hl - hw) : hl + oe, yr = rid + th, yb = ye + th;
    RQ(E(-hl - oe, -hw - ov, yb), E(hl + oe, -hw - ov, yb), E(rh, 0, yr), E(-rh, 0, yr), tL / 1.2, sl / 0.45, chiaro); RQ(E(hl + oe, hw + ov, yb), E(-hl - oe, hw + ov, yb), E(-rh, 0, yr), E(rh, 0, yr), tL / 1.2, sl / 0.45, ombra);
    if (pad) [-1, 1].forEach(s => RQ(E(s * (hl + oe), -hw - ov, yb), E(s * (hl + oe), hw + ov, yb), E(s * rh, 0, yr), E(s * rh, 0, yr), (o.Wd + 2 * ov) / 1.2, sl / 0.45, s > 0 ? ombra : chiaro));
    const leg = tipo === 'baita' || tipo === 'campagna' ? legno : bianco, sot = leg.clone().multiplyScalar(0.62);
    [-1, 1].forEach(s => { addBox(X, at(0, s * (hw + ov)), ye + th / 2, U, N, tL, th + 0.06, 0.08, tipo === 'baita' ? legno2 : ferro.clone().lerp(coccio, 0.6)); Q(E(-hl - oe, s * (hw + ov), ye), E(hl + oe, s * (hw + ov), ye), E(hl + oe, s * hw, pad ? ye : top), E(-hl - oe, s * hw, pad ? ye : top), sot);
      if (!pad) { [-1, 1].forEach(q => { const a = E(q * (hl + oe), s * (hw + ov), ye - 0.1), b = E(q * (hl + oe), 0, rid - 0.1), c = [b[0], b[1] + th + 0.12, b[2]], d = [a[0], a[1] + th + 0.12, a[2]]; Q(a, b, c, d, leg); }); if (tipo !== 'villa') for (let a = -hl; a <= hl + 0.01; a += Math.max(0.9, o.L / 12)) addBox(F, at(a, s * (hw + ov * 0.5)), ye + ov * pit * 0.5 - 0.1, U, N, 0.13, 0.16, ov, legno2); } });
    if (pad) [-1, 1].forEach(s => addBox(X, at(s * (hl + oe), 0), ye + th / 2, N, U, o.Wd + 2 * ov, th + 0.06, 0.08, ferro.clone().lerp(coccio, 0.6)));
    addBox(X, at(0, 0), yr + 0.05, U, N, 2 * rh, 0.2, 0.34, ombra);
    // timpani
    if (!pad) [-1, 1].forEach(s => { const k = tipo === 'baita' ? legno : muro.clone().multiplyScalar(0.92), a = E(s * hl, -hw, top), b = E(s * hl, hw, top), c = E(s * hl, 0, rid); V(a, k); V(b, k); V(c, k.clone().multiplyScalar(0.8)); if (hw * pit > 1.1) { const z = [at(s * (hl + 0.04), 0)[0], at(s * (hl + 0.04), 0)[1]]; addBox(X, z, top + hw * pit * 0.36, N, U, 0.75, 0.75, 0.1, tipo === 'baita' ? legno2 : bianco); addBox(X, at(s * (hl + 0.1), 0), top + hw * pit * 0.36, N, U, 0.52, 0.52, 0.06, vetro); } });
    // camini
    if (!mini) for (let k = 0; k < (o.L > 14 ? 2 : 1); k++) { const u = (k ? -0.5 : 0.45) * Math.min(hl, rh + 1), w = hw * 0.3, y = rid - w * pit + 0.55, cm = tipo === 'baita' ? pietra : LC('#c98a62'), c = at(u, w); addBox(X, c, y, U, N, 0.75, 1.7, 0.75, cm); addBox(X, c, y + 0.9, U, N, 1.0, 0.14, 1.0, pietra2); [-0.3, 0.3].forEach(q => addBox(F, at(u + q, w), y + 1.08, U, N, 0.12, 0.26, 0.6, cm)); addBox(X, c, y + 1.26, U, N, 1.05, 0.12, 0.95, tetto); }
  }
  // ---------- EDILIZIA (28/12/2026): chiese, capannoni, palazzi, case al mare, cortili e parcheggi. Tinte piatte come le case belle: c = forma, m = rilievi (fino a ~130 m), f = particolari (fino a 70 m), r = tegole ----------
  function zonaDi(x, z) { const l = urbH.get(Math.floor(x / 250) + ',' + Math.floor(z / 250)); if (l) for (const r of l) if (x >= r.a && x <= r.b && z >= r.c && z <= r.d && pip(x, z, r.R)) return r.cl || 'residential'; return ''; }
  function edTri(G, a, b, c, k, k2, k3) { [[a, k], [b, k2 || k], [c, k3 || k2 || k]].forEach(([p, q]) => { G.P.push(p[0], p[1], p[2]); G.U.push(0, 0); G.C.push(q.r, q.g, q.b); }); }
  function edQuad(G, a, b, c, d, k, k2) { edTri(G, a, b, c, k, k, k2 || k); edTri(G, a, c, d, k, k2 || k, k2 || k); }
  function edTeg(R, a, b, c, d, lu, lv, k) { [[a, 0, 0], [b, lu, 0], [c, lu, lv], [a, 0, 0], [c, lu, lv], [d, 0, lv]].forEach(([p, u, v]) => { R.P.push(p[0], p[1], p[2]); R.U.push(u, v); R.C.push(k.r, k.g, k.b); }); }
  // attrezzi per lavorare su un muro: s = metri lungo il muro, y = quota, off = sporgenza
  function edMuro(w, Z) { const { p, len, u, n } = w, P = (s, y, off) => [p[0] + u[0] * s + n[0] * off, y, p[1] + u[1] * s + n[1] * off], bx = G => (s, y, off, su, sy, sn, c) => boxMuro(G, [p[0] + u[0] * s + n[0] * off, p[1] + u[1] * s + n[1] * off], y, u, n, su, sy, sn, c), pl = G => (s, y, off, su, sy, c, c2) => edQuad(G, P(s - su / 2, y - sy / 2, off), P(s + su / 2, y - sy / 2, off), P(s + su / 2, y + sy / 2, off), P(s - su / 2, y + sy / 2, off), c, c2);
    // finestra o porta ad arco: rettangolo più mezzo cerchio
    const arco = G => (s, y0, su, sy, off, c, N) => { N = N || 6; pl(G)(s, y0 + sy / 2, off, su, sy, c); const r = su / 2, o = P(s, y0 + sy, off); for (let q = 0; q < N; q++) { const a = Math.PI * q / N, b = Math.PI * (q + 1) / N; edTri(G, o, P(s + Math.cos(a) * r, y0 + sy + Math.sin(a) * r, off), P(s + Math.cos(b) * r, y0 + sy + Math.sin(b) * r, off), c); } };
    const tondo = G => (s, y, r, off, c, N) => { N = N || 12; const o = P(s, y, off); for (let q = 0; q < N; q++) { const a = 6.2832 * q / N, b = 6.2832 * (q + 1) / N; edTri(G, o, P(s + Math.cos(a) * r, y + Math.sin(a) * r, off), P(s + Math.cos(b) * r, y + Math.sin(b) * r, off), c); } };
    return { P, bc: bx(Z.c), bm: bx(Z.m), bf: bx(Z.f), pc: pl(Z.c), pm: pl(Z.m), pf: pl(Z.f), ac: arco(Z.c), am: arco(Z.m), tc: tondo(Z.c), tm: tondo(Z.m), len }; }
  // muri di un edificio: rettangolo (4 lati) o la pianta vera (pol), con il verso fuori, la quota davanti e la distanza dalla strada
  function edMuri(cs) { let A = 0; for (let i = 0; i < cs.length; i++) { const p = cs[i], q = cs[(i + 1) % cs.length]; A += p[0] * q[1] - q[0] * p[1]; } const sg = A > 0 ? 1 : -1, M = []; let fr = 0, fd = 1e9;
    cs.forEach((p, i) => { const q = cs[(i + 1) % cs.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len < 0.3) return; const u = [(q[0] - p[0]) / len, (q[1] - p[1]) / len], n = [u[1] * sg, -u[0] * sg], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], nr = nearRoad(m[0], m[1], 75), d = nr ? nr.r : 75;
      let guarda = 0; if (nr) { const dx = RX[nr.k] - m[0], dz = RZ[nr.k] - m[1], L = Math.hypot(dx, dz) || 1; guarda = (dx * n[0] + dz * n[1]) / L; }
      const v = d + (len < 5 ? 8 : 0) - guarda * 6; if (v < fd) { fd = v; fr = M.length; } M.push({ p, len, u, n, m, d, guarda, gr: terrainY(m[0] + n[0] * 0.8, m[1] + n[1] * 0.8) }); });
    return { M, fr }; }
  // pianta ripulita: via i punti quasi in fila
  function edPianta(P) { let L = P.slice(); for (let g = 0; g < 2; g++) L = L.filter((p, i) => { const a = L[(i + L.length - 1) % L.length], b = L[(i + 1) % L.length], x1 = p[0] - a[0], z1 = p[1] - a[1], x2 = b[0] - p[0], z2 = b[1] - p[1], l1 = Math.hypot(x1, z1), l2 = Math.hypot(x2, z2); return l1 > 0.4 && l2 > 0.4 && Math.abs(x1 * z2 - z1 * x2) / (l1 * l2) > 0.07; }); return L.length > 2 ? L : P; }
  function edArea(P) { let A = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; } return Math.abs(A) / 2; }
  // pianta spostata verso l'interno di d metri
  function edDentro(P, d) { let A = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; } const sg = A > 0 ? 1 : -1, n = P.length;
    return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], U = (x, y) => { const l = Math.hypot(y[0] - x[0], y[1] - x[1]) || 1; return [(y[0] - x[0]) / l, (y[1] - x[1]) / l]; }, u = U(a, p), v = U(p, b), n1 = [-u[1] * sg, u[0] * sg], n2 = [-v[1] * sg, v[0] * sg]; let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const l2 = mx * mx + mz * mz, k = Math.min(1.8, 2 / Math.max(0.35, l2)); return [p[0] + mx * d * k, p[1] + mz * d * k]; }); }
  function edTappo(G, P, y, k) { let t; try { t = T.ShapeUtils.triangulateShape(P.map(p => new T.Vector2(p[0], p[1])), []); } catch (e) { return; } t.forEach(f => edTri(G, [P[f[0]][0], y, P[f[0]][1]], [P[f[1]][0], y, P[f[1]][1]], [P[f[2]][0], y, P[f[2]][1]], k)); }
  // solido di rotazione: profilo [[raggio, quota], …]
  function edTornio(G, cx, cz, prof, N, col, a0, a1) { a0 = a0 || 0; a1 = a1 || 6.28318; for (let k = 0; k + 1 < prof.length; k++) { const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], c = typeof col === 'function' ? col(k) : col; for (let q = 0; q < N; q++) { const a = a0 + (a1 - a0) * q / N, b = a0 + (a1 - a0) * (q + 1) / N, p = (r, y, t) => [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r], sh = c.clone().multiplyScalar(0.9 + 0.1 * Math.cos((a + b) / 2 - 2.6)); if (r0 > 0.001) edTri(G, p(r0, y0, a), p(r0, y0, b), p(r1, y1, b), sh); if (r1 > 0.001) edTri(G, p(r0, y0, a), p(r1, y1, b), p(r1, y1, a), sh); } } }

  // ---------- CHIESE: facciata verso la strada, navata (con le navate basse se è grande), abside e campanile; cappelle piccole col campaniletto a vela ----------
  function chiesaBella(B, bi, Z, o, hb) { const X = Z.c, F = Z.f, R = Z.r, r = n => hsh(hb * 73.1 + n * 4.17), co = Math.cos(o.ang), si = Math.sin(o.ang), scuro = (c, k) => c.clone().multiplyScalar(k || 0.75);
    let hl = o.L / 2, hw = o.Wd / 2; const at0 = (u, w) => [o.cx + u * co - w * si, o.cz + u * si + w * co], dA = nearRoad(...at0(hl, 0), 75), dB = nearRoad(...at0(-hl, 0), 75), e = (dA ? dA.r : 75) <= (dB ? dB.r : 75) ? 1 : -1;
    // assi: U esce dalla facciata, N è di lato
    const U = [co * e, si * e], N = [-si * e, co * e], at = (u, w) => [o.cx + U[0] * u + N[0] * w, o.cz + U[1] * u + N[1] * w], pt = (u, y, w) => { const c = at(u, w); return [c[0], y, c[1]]; };
    const cs = [at(-hl, -hw), at(hl, -hw), at(hl, hw), at(-hl, hw)], gy = cs.map(c => terrainY(c[0], c[1])), base = Math.max(Math.min(...gy) - 0.5, seaY() + 0.1), f0 = at(hl + 1, 0), g0 = Math.max(Math.min(terrainY(f0[0], f0[1]), Math.max(...gy)), Math.max(...gy) - 2.5), alt = g0 + e0 + (bias || 0), monte = alt > 900, mini = o.ar < 110;
    const W = o.Wd, basil = !mini && W > 13, wn = basil ? Math.min(W * 0.56, 13) : Math.min(W, 15), hN = mini ? Math.max(3.4, Math.min(5, 2.6 + W * 0.35)) : Math.max(6.2, Math.min(13, wn * 0.62 + 3.2)), nw = wn / 2, top = g0 + hN;
    const matt = !monte && r(1) < 0.3, muro = LC(matt ? '#c07a55' : ['#f3e2b8', '#f6ecd8', '#f0cf9a', '#efe0cc', '#f2d6b8', '#e9d9b6'][Math.floor(r(2) * 6)]), bianco = LC(matt ? '#efe2cb' : '#fdf8ec'), pietra = LC('#aaa296'), pietra2 = LC('#8b857b'), legno = LC('#7a4a2a'), legno2 = LC('#5a351f'), buio = LC('#2a2f36'), vetro = LC('#56708c'), oro = LC('#d9a93a'), tet = LC(monte ? '#7f7d7a' : ['#b06048', '#a65640', '#b96b50'][bi % 3]);
    const faccia = (n) => 0.84 + 0.16 * Math.max(0, n[0] * -0.75 + n[1] * 0.42 + 0.35), lato = (a, b, y0, y1, k) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]; edQuad(X, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], scuro(k, 0.84), k); return { p: a, len, u }; };
    const pit = monte ? 0.75 : 0.5, rid = top + nw * pit, ab = mini ? 0 : Math.min(nw * 0.72, 4.2), hu = hl - (ab > 0 && o.L > 14 ? ab : 0);   // la navata si ferma dove comincia l'abside
    const nl = -hu, U1 = [-U[0], -U[1]];
    // fianchi della navata
    [-1, 1].forEach(s => { const n = [N[0] * s, N[1] * s], w = { p: at(nl, s * nw), len: hl - nl, u: U, n }, K = edMuro(w, Z), k = muro.clone().multiplyScalar(faccia(n)), y0 = basil ? top - Math.max(2.2, hN * 0.34) : base; lato(w.p, at(hl, s * nw), y0, top, k); K.bc(w.len / 2, top - 0.16, 0.12, w.len, 0.32, 0.3, bianco);
      const nf = Math.max(1, Math.round(w.len / (mini ? 4.5 : 4.4))), ps = w.len / nf; for (let i = 0; i < nf; i++) { const x = (i + 0.5) * ps; if (basil) { K.ac(x, top - hN * 0.24, 0.95, hN * 0.09, 0.05, vetro, 5); K.bm(x, top - hN * 0.27, 0.06, 1.3, 0.14, 0.12, bianco); }
        else { const hf = hN * (mini ? 0.26 : 0.36), y = g0 + hN * (mini ? 0.42 : 0.4); K.am(x, y - 0.12, mini ? 0.95 : 1.45, hf + 0.12, 0.045, bianco, 6); K.ac(x, y, mini ? 0.7 : 1.1, hf, 0.07, vetro, 6); K.pm(x, y + hf / 2, 0.09, 0.07, hf, buio); } }
      if (!basil && !mini) for (let i = 0; i <= nf; i++) K.bc(Math.min(w.len - 0.3, Math.max(0.3, i * ps)), (base + top - 0.3) / 2, 0.14, 0.6, top - 0.3 - base, 0.32, monte ? pietra : k);
      if (basil) { const wa = hw - nw, yb = g0 + hN * 0.5, wl = { p: at(nl, s * hw), len: hl - nl, u: U, n }, L = edMuro(wl, Z), hi = top - Math.max(2.2, hN * 0.34) + 0.1; lato(wl.p, at(hl, s * hw), base, yb, k); L.bc(wl.len / 2, yb - 0.14, 0.12, wl.len, 0.28, 0.28, bianco); L.bc(wl.len / 2, (base + g0 + 0.7) / 2, 0.04, wl.len, g0 + 0.7 - base, 0.12, pietra2);
        const n2 = Math.max(1, Math.round(wl.len / 4.8)), q = wl.len / n2; for (let i = 0; i < n2; i++) { const x = (i + 0.5) * q; L.am(x, g0 + hN * 0.18 - 0.1, 1.4, hN * 0.12 + 0.1, 0.045, bianco, 6); L.ac(x, g0 + hN * 0.18, 1.05, hN * 0.12, 0.07, vetro, 6); if (i) L.bc(i * q, (base + yb) / 2, 0.16, 0.7, yb - base - 0.3, 0.36, k); }
        const a = pt(nl - 0.3, yb - 0.05, s * (hw + 0.45)), b = pt(hl - 0.1, yb - 0.05, s * (hw + 0.45)), c = pt(hl - 0.1, hi, s * nw), d = pt(nl - 0.3, hi, s * nw); edTeg(R, a, b, c, d, (hl - nl) / 1.2, wa / 0.45, s > 0 ? tet : scuro(tet, 0.85)); edTri(X, pt(nl, yb, s * hw), pt(nl, yb, s * nw), pt(nl, hi, s * nw), k); edQuad(X, pt(nl, base, s * nw), pt(nl, base, s * hw), pt(nl, yb, s * hw), pt(nl, yb, s * nw), k); }
      else K.bc(w.len / 2, (base + g0 + 0.7) / 2, 0.05, w.len, g0 + 0.7 - base, 0.16, pietra2);
      // falda del tetto
      const ov = 0.5, a = pt(nl - 0.35, top - ov * pit + 0.12, s * (nw + ov)), b = pt(hl - 0.2, top - ov * pit + 0.12, s * (nw + ov)), c = pt(hl - 0.2, rid + 0.12, 0), d = pt(nl - 0.35, rid + 0.12, 0); edTeg(R, a, b, c, d, (hl - nl) / 1.2, Math.hypot(nw, nw * pit) / 0.45, s > 0 ? tet : scuro(tet, 0.85)); });
    // retro e abside
    { const k = muro.clone().multiplyScalar(faccia(U1)); edQuad(X, pt(nl, base, -nw), pt(nl, base, nw), pt(nl, top, nw), pt(nl, top, -nw), scuro(k, 0.84), k); edTri(X, pt(nl, top, -nw), pt(nl, top, nw), pt(nl, rid, 0), k); }
    if (ab && o.L > 14) { const c = at(nl, 0), a0 = Math.atan2(U1[1], U1[0]) - Math.PI / 2, h = g0 + hN * 0.74; edTornio(X, c[0], c[1], [[ab, base], [ab, h]], 8, muro, a0, a0 + Math.PI); edTornio(X, c[0], c[1], [[ab + 0.25, h - 0.3], [ab + 0.25, h]], 8, bianco, a0, a0 + Math.PI); edTornio(X, c[0], c[1], [[ab + 0.4, h - 0.02], [0, h + ab * 0.55]], 8, tet, a0, a0 + Math.PI);
      for (const t of [-0.9, 0, 0.9]) { const d = [Math.cos(a0 + Math.PI / 2 + t), Math.sin(a0 + Math.PI / 2 + t)], u = [-d[1], d[0]], K = edMuro({ p: [c[0] + d[0] * ab * 0.985 - u[0], c[1] + d[1] * ab * 0.985 - u[1]], len: 2, u, n: d }, Z); K.am(1, g0 + hN * 0.36, 0.7, hN * 0.16, 0.05, vetro, 5); } }
    // facciata: più alta della navata, con lesene, cornici, timpano, portale e rosone
    { const len = basil ? W : wn, w = { p: at(hl, -len / 2), len, u: N, n: U }, K = edMuro(w, Z), cx = len / 2, k = muro.clone().multiplyScalar(faccia(U)), y1 = top + (mini ? 0.25 : 0.5), ytm = y1 + nw * (pit + 0.12) + 0.3, sp = 0.4, yL = basil ? g0 + hN * 0.52 : y1;
      const fa = (a, b, y0, yy) => { edQuad(X, K.P(a, y0, sp), K.P(b, y0, sp), K.P(b, yy, sp), K.P(a, yy, sp), scuro(k, 0.86), k); edQuad(X, K.P(a, yy, sp), K.P(b, yy, sp), K.P(b, yy, -0.4), K.P(a, yy, -0.4), pietra); [a, b].forEach(q => edQuad(X, K.P(q, y0, -0.4), K.P(q, y0, sp), K.P(q, yy, sp), K.P(q, yy, -0.4), scuro(k, 0.8))); };
      fa(cx - nw - 0.15, cx + nw + 0.15, base, y1); edTri(X, K.P(cx - nw - 0.15, y1, sp), K.P(cx + nw + 0.15, y1, sp), K.P(cx, ytm, sp), k); edTri(X, K.P(cx - nw - 0.15, y1, -0.4), K.P(cx + nw + 0.15, y1, -0.4), K.P(cx, ytm, -0.4), scuro(k, 0.8));
      if (basil) [-1, 1].forEach(s => { const a = cx + s * nw, b = cx + s * len / 2; fa(Math.min(a, b), Math.max(a, b), base, yL); K.bc((a + b) / 2, yL - 0.1, sp + 0.12, Math.abs(b - a), 0.3, 0.34, bianco); const N2 = 5; for (let q = 0; q < N2; q++) { const t0 = q / N2, t1 = (q + 1) / N2, H = (y1 - yL) * 0.72, Y = t => yL + H * (1 - t) * (1 - t); edTri(X, K.P(a, yL, sp), K.P(a + (b - a) * t0, Y(t0), sp), K.P(a + (b - a) * t1, Y(t1), sp), k); edQuad(X, K.P(a + (b - a) * t0, Y(t0) + 0.12, sp + 0.1), K.P(a + (b - a) * t1, Y(t1) + 0.12, sp + 0.1), K.P(a + (b - a) * t1, Y(t1) + 0.12, -0.3), K.P(a + (b - a) * t0, Y(t0) + 0.12, -0.3), bianco); }
        const s2 = (a + b) / 2; K.bc(s2, g0 + 1.45, sp + 0.03, 1.6, 2.7, 0.14, bianco); K.pc(s2, g0 + 1.3, sp + 0.12, 1.15, 2.3, legno); K.pm(s2, g0 + 1.3, sp + 0.13, 0.05, 2.3, legno2); K.tc(s2, g0 + hN * 0.4, 0.55, sp + 0.05, bianco, 10); K.tc(s2, g0 + hN * 0.4, 0.4, sp + 0.07, vetro, 10); });
      // cornici inclinate del timpano
      [-1, 1].forEach(s => { const a = [cx + s * (nw + 0.35), y1], b = [cx, ytm + 0.05]; edQuad(X, K.P(a[0], a[1], sp + 0.22), K.P(b[0], b[1], sp + 0.22), K.P(b[0], b[1] + 0.36, sp + 0.22), K.P(a[0], a[1] + 0.36, sp + 0.22), bianco); edQuad(X, K.P(a[0], a[1] + 0.36, sp + 0.22), K.P(b[0], b[1] + 0.36, sp + 0.22), K.P(b[0], b[1] + 0.36, -0.5), K.P(a[0], a[1] + 0.36, -0.5), scuro(bianco, 0.9)); });
      K.bc(cx, y1, sp + 0.1, wn + 0.7, 0.34, 0.36, bianco); K.bc(cx, (base + g0 + 0.6) / 2, sp + 0.06, len + 0.2, g0 + 0.6 - base, 0.2, pietra2);
      const lw = Math.max(0.35, wn * 0.055), H = y1 - 0.2 - (g0 + 0.6); (mini ? [0.93] : [0.93, 0.56]).forEach(t => [-1, 1].forEach(s => { const x = cx + s * (nw - lw / 2) * t; K.bc(x, g0 + 0.6 + H / 2, sp + 0.08, lw, H, 0.2, bianco); K.bm(x, y1 - 0.42, sp + 0.14, lw + 0.3, 0.34, 0.3, bianco); K.bm(x, g0 + 0.75, sp + 0.13, lw + 0.24, 0.3, 0.28, bianco); }));
      // portale
      const pw = mini ? 1.25 : Math.min(2.6, 1.5 + wn * 0.07), ph = mini ? 2.0 : pw * 1.35; K.ac(cx, g0 + 0.2, pw + 0.6, ph + 0.05, sp + 0.03, bianco, 8); K.ac(cx, g0 + 0.2, pw, ph, sp + 0.07, legno, 8); K.pm(cx, g0 + 0.2 + ph / 2, sp + 0.085, 0.07, ph, legno2); [-1, 1].forEach(s => { for (let q = 0; q < 3; q++) K.pf(cx + s * pw / 4, g0 + 0.55 + q * ph * 0.32, sp + 0.09, pw * 0.32, ph * 0.22, legno2); K.bf(cx + s * 0.16, g0 + 1.15, sp + 0.11, 0.07, 0.22, 0.07, oro); });
      if (!mini) { [-1, 1].forEach(s => K.bc(cx + s * (pw / 2 + 0.5), g0 + 0.2 + (ph + pw * 0.35) / 2, sp + 0.2, 0.34, ph + pw * 0.35, 0.36, bianco)); const yt = g0 + 0.2 + ph + pw * 0.62; K.bc(cx, yt, sp + 0.24, pw + 1.7, 0.26, 0.5, bianco); edTri(X, K.P(cx - pw / 2 - 0.85, yt + 0.12, sp + 0.42), K.P(cx + pw / 2 + 0.85, yt + 0.12, sp + 0.42), K.P(cx, yt + 0.95, sp + 0.42), bianco);
        for (let q = 0; q < 3; q++) K.bc(cx, g0 + 0.18 - q * 0.16, sp + 0.7 + q * 0.4, pw + 2.2 + q * 0.8, 0.18, 1.4 + q * 0.8, scuro(pietra, 1 - q * 0.05)); }
      // rosone o finestrone
      const yr = mini ? g0 + hN * 0.78 : (g0 + 0.2 + ph + pw * 0.62 + 1 + y1) / 2 + 0.25, rr = mini ? 0.42 : Math.min(1.7, wn * 0.115), alto = y1 - yr > rr + 0.35; if (alto || mini) { K.tc(cx, yr, rr + 0.24, sp + 0.04, bianco, 16); K.tc(cx, yr, rr, sp + 0.08, vetro, 16); if (!mini) for (let q = 0; q < 4; q++) { const a = Math.PI * q / 4, c = Math.cos(a) * rr, s = Math.sin(a) * rr, t = 0.05; edQuad(Z.m, K.P(cx - c - s * t, yr - s + c * t, sp + 0.095), K.P(cx + c - s * t, yr + s + c * t, sp + 0.095), K.P(cx + c + s * t, yr + s - c * t, sp + 0.095), K.P(cx - c + s * t, yr - s - c * t, sp + 0.095), bianco); } if (!mini) K.tm(cx, yr, rr * 0.3, sp + 0.11, LC('#d98a4a'), 10); }
      // nicchie ai lati con la statua
      if (!mini && wn > 8.5) [-1, 1].forEach(s => { const x = cx + s * nw * 0.735; K.ac(x, g0 + hN * 0.26, 0.85, hN * 0.17, sp + 0.05, scuro(k, 0.62), 6); K.bm(x, g0 + hN * 0.26 + hN * 0.08, sp + 0.12, 0.36, hN * 0.15, 0.2, bianco); K.bm(x, g0 + hN * 0.26 + hN * 0.185, sp + 0.14, 0.24, 0.26, 0.2, bianco); });
      // croce sul timpano; cappella: campaniletto a vela
      if (mini) { K.bc(cx, ytm + 0.75, 0, 1.15, 1.5, 0.5, k); K.pc(cx, ytm + 0.75, 0.27, 0.55, 0.8, buio); K.pc(cx, ytm + 0.75, -0.27, 0.55, 0.8, buio); K.bm(cx, ytm + 0.72, 0, 0.34, 0.4, 0.34, oro); K.bc(cx, ytm + 1.58, 0, 1.45, 0.18, 0.75, tet); }
      const yc = ytm + (mini ? 1.65 : 0.4); K.bc(cx, yc + 0.65, 0, 0.12, 1.3, 0.12, buio); K.bc(cx, yc + 0.9, 0, 0.72, 0.12, 0.12, buio);
      K.w = w; }
    // campanile: dietro, dal lato dove c'è posto
    if (!mini) { const s = Math.max(2.7, Math.min(5, W * 0.27)), pos = [1, -1].map(q => at(nl + s * 0.6 + 0.4, q * (hw + s / 2 - 0.15))), lib = c => { const nr = nearRoad(c[0], c[1], 14); return (!nr || nr.r > nr.w + s * 0.75 + 0.6) && !onSide(c[0], c[1], s * 0.6); }; let q = r(4) < 0.5 ? 0 : 1; if (!lib(pos[q])) q = 1 - q; const c = lib(pos[q]) ? pos[q] : at(nl + s * 0.7 + 0.3, 0), yb = Math.min(base, terrainY(c[0], c[1]) - 0.4), hc = Math.max(hN * 1.5 + 4, hN + nw * pit + 6.5) + r(5) * 5, yt = g0 + hc, km = r(6) < 0.4 && !monte ? LC('#b9714d') : monte ? LC('#b3aa9c') : muro.clone().lerp(new T.Color(1, 1, 1), 0.12), cella = Math.max(3.2, s * 1.05), tipo = monte ? 'guglia' : r(7) < 0.36 ? 'bulbo' : r(7) < 0.72 ? 'cuspide' : 'piatto';
      const A = [[U, N], [N, U1], [U1, [-N[0], -N[1]]], [[-N[0], -N[1]], U]];   // [verso fuori, lungo il muro]
      A.forEach(([n, u]) => { const w = { p: [c[0] + n[0] * s / 2 - u[0] * s / 2, c[1] + n[1] * s / 2 - u[1] * s / 2], len: s, u, n }, K = edMuro(w, Z), k = km.clone().multiplyScalar(faccia(n)), m = s / 2; K.pc(m, (yb + yt) / 2, 0, s, yt - yb, scuro(k, 0.88), k);
        [-1, 1].forEach(q => K.bc(m + q * (s / 2 - 0.22), (g0 + 1 + yt) / 2, 0.06, 0.44, yt - g0 - 1, 0.14, monte ? pietra2 : bianco)); K.bc(m, (yb + g0 + 1) / 2, 0.08, s + 0.16, g0 + 1 - yb, 0.18, pietra2);
        const np = Math.max(2, Math.round((yt - cella - g0) / 5)); for (let i = 1; i <= np; i++) { const y = g0 + 1 + (yt - cella - g0 - 1) * i / np; K.bc(m, y, 0.12, s + 0.24, 0.24, 0.28, bianco); if (i < np) K.pc(m, y - 2, 0.03, 0.34, 1.3, buio); }
        // orologio sotto la cella campanaria
        if (!monte) { const y = yt - cella - 1.35, ro = Math.min(0.85, s * 0.24); K.tc(m, y, ro + 0.12, 0.05, pietra2, 14); K.tc(m, y, ro, 0.08, bianco, 14); K.pm(m, y + ro * 0.3, 0.1, 0.07, ro * 0.62, buio); K.pm(m + ro * 0.22, y, 0.1, ro * 0.46, 0.07, buio); }
        // cella campanaria con le campane
        const aw = s * 0.44, ah = cella * 0.52; K.ac(m, yt - cella + 0.45, aw + 0.34, ah, 0.05, bianco, 6); K.ac(m, yt - cella + 0.45, aw, ah, 0.09, buio, 6); K.bm(m, yt - cella + ah * 0.95, 0.14, aw * 0.46, aw * 0.44, 0.1, LC('#a8803c')); K.bm(m, yt - cella + ah * 0.95 - aw * 0.25, 0.14, aw * 0.62, 0.1, 0.14, LC('#8a662c'));
        K.bc(m, yt - 0.05, 0.22, s + 0.5, 0.4, 0.5, bianco); });
      const y = yt + 0.15, ot = (r0, h) => { for (let q = 0; q < 4; q++) { const V = i => { const a = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4]; return [c[0] + (U[0] * a[0] + N[0] * a[1]) * r0, y, c[1] + (U[1] * a[0] + N[1] * a[1]) * r0]; }; edTri(X, V(q), V(q + 1), [c[0], y + h, c[1]], tet.clone().multiplyScalar(0.82 + 0.09 * q)); } }; let yc = y;
      if (tipo === 'guglia') { ot(s / 2 + 0.3, s * 2.3); yc = y + s * 2.3; } else if (tipo === 'cuspide') { ot(s / 2 + 0.3, s * 1.05); yc = y + s * 1.05; } else if (tipo === 'bulbo') { const v = LC('#6f8f86'), q = s / 2; edTornio(X, c[0], c[1], [[q * 0.98, y], [q * 0.9, y + s * 0.18], [q * 1.02, y + s * 0.42], [q * 0.86, y + s * 0.68], [q * 0.4, y + s * 0.9], [q * 0.22, y + s * 1.05], [q * 0.26, y + s * 1.22], [0, y + s * 1.6]], 10, v); yc = y + s * 1.55; } else { [[U, N], [N, U]].forEach(([a, b]) => [-1, 1].forEach(q => addBox(X, [c[0] + a[0] * q * s / 2, c[1] + a[1] * q * s / 2], y + 0.45, b, a, s + 0.3, 0.9, 0.24, bianco))); edTornio(X, c[0], c[1], [[s * 0.34, y], [s * 0.34, y + 1.5], [s * 0.4, y + 1.55], [0, y + 2.6]], 8, k => k ? tet : km); yc = y + 2.5; }
      edTornio(Z.m, c[0], c[1], [[0, yc - 0.05], [0.2, yc + 0.15], [0, yc + 0.38]], 6, oro); addBox(X, c, yc + 1.05, U, N, 0.1, 1.5, 0.1, buio); addBox(X, c, yc + 1.3, N, U, 0.8, 0.1, 0.1, buio); }
  }

  // ---------- CAPANNONI: pannelli, portoni, finestre a nastro, tetto piano, a denti di sega o a volta; in campagna fienili aperti con le balle ----------
  function capannoneBello(B, bi, Z, o, hb, pts) { const X = Z.c, r = n => hsh(hb * 57.3 + n * 2.93), co = Math.cos(o.ang), si = Math.sin(o.ang), hl = o.L / 2, hw = o.Wd / 2, U = [co, si], N = [-si, co], at = (u, w) => [o.cx + u * co - w * si, o.cz + u * si + w * co], pt = (u, y, w) => { const c = at(u, w); return [c[0], y, c[1]]; }, scuro = (c, k) => c.clone().multiplyScalar(k || 0.75);
    const pien = edArea(pts) / o.ar, box = pien > 0.86, Pn = box ? [at(-hl, -hw), at(hl, -hw), at(hl, hw), at(-hl, hw)] : edPianta(pts), gy = Pn.map(c => terrainY(c[0], c[1])), base = Math.max(Math.min(...gy) - 0.3, seaY() + 0.2), hW = Math.max(5, Math.min(B.h, 9)), top = base + 0.3 + hW, mxg = Math.max(...gy), agri = !B.sm && !zonaDi(o.cx, o.cz);
    const kd = B.sm || !box ? 'piano' : agri ? (r(1) < 0.7 ? 'falde' : 'volta') : r(1) < 0.36 && o.Wd > 12 ? 'sega' : r(1) < 0.78 ? 'piano' : 'volta', fien = agri && box && r(2) < 0.55 && o.ar < 1400;
    const muro = LC(B.sm ? B.wc : agri ? ['#e8dcc0', '#dcd6c8', '#c98d6a', '#e4d2a8'][Math.floor(r(3) * 4)] : ['#eeeae0', '#e2e6e8', '#efe3c4', '#dfe5dc', '#e9dccb'][Math.floor(r(3) * 5)]), tin = LC(['#2f66a8', '#c8432f', '#3f8a55', '#e0912f', '#55707e'][Math.floor(r(4) * 5)]), vetro = LC('#5f8299'), luce = LC('#a9cbd8'), ferro = LC('#3a4147'), cem = LC('#b9b7b0'), lam = LC(agri ? '#b7785c' : '#a9b0b3'), bianco = LC('#f4f2ec');
    const { M, fr } = edMuri(Pn), g0 = Math.max(Math.min(M[fr].gr, mxg), mxg - 2), par = kd === 'piano' ? 0.7 : 0;
    M.forEach((w, i) => { const K = edMuro(w, Z), L = w.len, front = i === fr, k = muro.clone().multiplyScalar(0.84 + 0.16 * Math.abs(w.u[0] * 0.8 + w.u[1] * 0.55)), ry = Math.max(g0, Math.min(w.gr, g0 + 1.6)), cm = L / 2, aperto = fien && (front || w.guarda > 0.6) && L > 8;
      if (aperto) { // fienile: pilastri e balle in vista
        edQuad(X, K.P(0, base, -4.5), K.P(L, base, -4.5), K.P(L, top, -4.5), K.P(0, top, -4.5), LC('#6b5a48')); edQuad(X, K.P(0, base + 0.35, 0), K.P(L, base + 0.35, 0), K.P(L, base + 0.35, -4.5), K.P(0, base + 0.35, -4.5), LC('#a99b80')); const np = Math.max(2, Math.round(L / 5)); for (let q = 0; q <= np; q++) K.bc(Math.min(L - 0.25, Math.max(0.25, q * L / np)), (base + top) / 2, -0.1, 0.45, top - base, 0.45, LC('#a5583e')); K.bc(cm, top - 0.25, -0.05, L, 0.5, 0.4, LC('#6d4a30'));
        const pg = LC('#dcb350'); for (let q = 0; q < np; q++) { if (r(10 + q) < 0.25) continue; const n2 = 1 + Math.floor(r(20 + q) * 3); for (let y = 0; y < n2; y++) K.bc((q + 0.5) * L / np, ry + 0.65 + y * 1.25, -2.4, L / np - 1.1, 1.2, 2.2, y % 2 ? scuro(pg, 0.93) : pg); } return; }
      edQuad(X, K.P(0, base, 0), K.P(L, base, 0), K.P(L, top + par, 0), K.P(0, top + par, 0), scuro(k, 0.86), k); K.bc(cm, (base + ry + 0.45) / 2, 0.04, L, ry + 0.45 - base, 0.12, cem);
      if (!agri && !(B.sm && front)) K.bc(cm, top + par - 0.45, 0.05, L + 0.1, 0.9, 0.14, tin); else if (agri) K.bc(cm, top - 0.15, 0.08, L, 0.3, 0.2, LC('#8a5a3c'));
      if (w.d > 60 && !front || L < 3) return;
      const passo = agri ? 5 : 2.5; for (let s = passo; s < L - 0.5; s += passo) K.pm(s, (ry + 0.5 + top) / 2, 0.02, 0.07, top - ry - 0.7, scuro(k, 0.78)); if (B.sm && front) return;
      // finestre a nastro
      const yn = top - (agri ? 1.2 : 1.75), nn = Math.max(1, Math.floor(L / 6)), ln = L / nn; if (yn > ry + 3.2) for (let q = 0; q < nn; q++) { const s = (q + 0.5) * ln, lw = ln - 1.1; if (lw < 1) continue; K.bm(s, yn, 0.03, lw + 0.2, 1.2, 0.1, bianco); K.pc(s, yn, 0.09, lw, 1.0, vetro); K.pf(s - lw * 0.2, yn + 0.2, 0.095, lw * 0.4, 0.5, luce); for (let a = 1; a < 4; a++) K.pm(s - lw / 2 + lw * a / 4, yn, 0.1, 0.07, 1.0, bianco); }
      for (let q = 0; q <= nn; q += 2) K.bm(Math.min(L - 0.2, 0.2 + q * ln), (ry + top) / 2, 0.12, 0.13, top - ry, 0.13, scuro(cem, 0.8));
      // portoni, porta uffici e pensilina
      if (front || w.guarda > 0.45 || i % 2 === 0 && w.d < 45) { const hp = Math.min(4.1, yn - 0.9 - ry), np = Math.max(1, Math.min(6, Math.floor(L / 13))); if (hp > 2.2) for (let q = 0; q < np; q++) { const s = (q + 0.5) * L / np, lp = Math.min(4.2, L * 0.6), cp = r(30 + q + i) < 0.55 ? tin : LC('#8d979c'); K.bc(s, ry + hp / 2 + 0.1, 0.05, lp + 0.5, hp + 0.25, 0.16, ferro); K.pc(s, ry + hp / 2, 0.14, lp, hp, scuro(cp, 0.92), cp); for (let y = 0.5; y < hp; y += 0.5) K.pf(s, ry + y, 0.15, lp, 0.06, scuro(cp, 0.72)); { const c = K.P(s, 0, 0.7); if (offRoad(c[0], c[2], 1.2)) [-1, 1].forEach(t => K.bm(s + t * (lp / 2 + 0.55), ry + 0.55, 0.7, 0.18, 1.1, 0.18, LC('#e8b32e'))); } if (!agri && q % 2 === 0) K.bc(s, ry + hp + 0.5, 0.9, lp + 1.6, 0.16, 1.8, scuro(lam, 0.9)); }
        if (front && !agri && L > 12) { const s = L * (r(6) < 0.5 ? 0.1 : 0.9), lu = Math.min(5, L * 0.16); K.bc(s, ry + 1.5, 0.05, lu + 0.3, 3.0, 0.16, bianco); K.pc(s, ry + 1.45, 0.14, lu, 2.7, vetro); K.pf(s - lu * 0.2, ry + 1.9, 0.145, lu * 0.4, 1.4, luce); for (let a = 1; a < 4; a++) K.pm(s - lu / 2 + lu * a / 4, ry + 1.45, 0.15, 0.08, 2.7, bianco); K.bc(s, ry + 3.15, 0.7, lu + 0.9, 0.14, 1.5, tin); }
        // piazzale: bancali e cassoni
        if (front && L > 14) for (let q = 0; q < 4; q++) { const s = L * (0.12 + 0.76 * r(40 + q)), c = K.P(s, 0, 2.3), y = terrainY(c[0], c[2]); if (!offRoad(c[0], c[2], 1.6) || onSide(c[0], c[2], 1.2)) continue; if (q === 0 && !agri) K.bc(s, y + 1.25, 2.3, 5.8, 2.5, 2.3, scuro(tin, 0.85)); else for (let a = 0; a < 2 + q; a++) K.bm(s, y + 0.12 + a * 0.28, 2, 1.2, 0.16, 1, LC(a % 2 ? '#c69a62' : '#b28550')); } } });
    // tetti
    if (kd === 'piano') { edTappo(X, Pn, top + 0.1, scuro(cem, 0.92)); M.forEach(w => { const K = edMuro(w, Z); K.bc(w.len / 2, top + par + 0.04, -0.1, w.len + 0.1, 0.1, 0.36, scuro(lam, 0.8)); }); const nu = Math.min(10, Math.floor(o.L / 7)); if (box) for (let q = 0; q < nu; q++) { const u = -hl + (q + 0.5) * o.L / nu; for (const w of o.Wd > 18 ? [-0.45, 0.45] : [0]) { const c = at(u, w * hw); addBox(q % 3 === 2 ? Z.m : X, c, top + 0.5, U, N, q % 3 === 2 ? 1.6 : 1.4, q % 3 === 2 ? 1.0 : 0.5, q % 3 === 2 ? 1.6 : 2.6, q % 3 === 2 ? cem : luce); } } }
    else if (kd === 'sega') { const nd = Math.max(2, Math.round(o.L / 7)), d = o.L / nd, h = Math.min(2.6, d * 0.4); for (let q = 0; q < nd; q++) { const a = -hl + q * d, b = a + d, A = pt(a, top, -hw - 0.2), C = pt(a, top, hw + 0.2), D = pt(b, top + h, -hw - 0.2), E = pt(b, top + h, hw + 0.2); edQuad(X, A, C, E, D, scuro(lam, 0.95), lam); edQuad(X, pt(b, top, -hw), pt(b, top, hw), pt(b, top + h, hw), pt(b, top + h, -hw), vetro, luce); [-1, 1].forEach(s => edTri(X, pt(a, top, s * hw), pt(b, top, s * hw), pt(b, top + h, s * hw), muro)); for (let w = -hw + 1.8; w < hw; w += 1.8) { const c = at(b + 0.03, w); addBox(Z.m, c, top + h / 2, N, U, 0.1, h, 0.08, bianco); } } }
    else if (kd === 'volta') { const N2 = 8, h = Math.min(3.2, hw * 0.45), Y = t => top + Math.sin(Math.PI * t) * h, ww = t => -hw - 0.3 + (o.Wd + 0.6) * t; for (let q = 0; q < N2; q++) { const t = q / N2, v = (q + 1) / N2, k = lam.clone().multiplyScalar(0.78 + 0.26 * Math.sin(Math.PI * (t * 0.8 + 0.15))); edQuad(X, pt(-hl - 0.3, Y(t), ww(t)), pt(hl + 0.3, Y(t), ww(t)), pt(hl + 0.3, Y(v), ww(v)), pt(-hl - 0.3, Y(v), ww(v)), k); [-1, 1].forEach(s => edTri(X, pt(s * hl, top, 0), pt(s * hl, Y(t), ww(t)), pt(s * hl, Y(v), ww(v)), muro)); } }
    else { const p = 0.3, rid = top + hw * p; [-1, 1].forEach(s => { const a = pt(-hl - 0.5, top - 0.18, s * (hw + 0.6)), b = pt(hl + 0.5, top - 0.18, s * (hw + 0.6)), c = pt(hl + 0.5, rid, 0), d = pt(-hl - 0.5, rid, 0), k = s > 0 ? lam : scuro(lam, 0.84); if (r(8) < 0.6) edTeg(Z.r, a, b, c, d, o.L / 1.2, hw / 0.45, k); else edQuad(X, a, b, c, d, k); edTri(X, pt(s * hl, top, -hw), pt(s * hl, top, hw), pt(s * hl, rid, 0), scuro(muro, 0.92)); addBox(X, at(0, s * (hw + 0.6)), top - 0.22, U, N, o.L + 1, 0.16, 0.14, LC('#7d5b46')); }); }
    // silo accanto al fienile
    if (agri && box && r(9) < 0.4) { const c = at(hl + 3.4, hw * 0.4), nr = nearRoad(c[0], c[1], 14); if ((!nr || nr.r > nr.w + 4) && nearBuilding(c[0], c[1], 3) >= 0 && !onSide(c[0], c[1], 3)) { const y = terrainY(c[0], c[1]) - 0.2, h = 7 + r(11) * 4, k = LC('#c3cacc'); edTornio(X, c[0], c[1], [[1.7, y], [1.7, y + h], [0.3, y + h + 1.3], [0, y + h + 1.4]], 10, k); for (let q = 1; q < h; q += 1.3) edTornio(Z.f, c[0], c[1], [[1.75, y + q], [1.75, y + q + 0.1]], 10, scuro(k, 0.75)); } }
  }

  // ---------- PALAZZI (anche con la pianta vera, a L o a corte) e CASE AL MARE ----------
  const CMARE = ['#f6b6a0', '#f7cf7a', '#f2a07a', '#fbe3b0', '#f4c3b5', '#ffe9c9', '#e98f72', '#f9d9a0', '#cfe3df', '#f7efe0'];
  function palazzoBello(B, bi, Z, o, hb, pts, mare, piani) { const X = Z.c, r = n => hsh(hb * 41.9 + n * 5.21), co = Math.cos(o.ang), si = Math.sin(o.ang), hl = o.L / 2, hw = o.Wd / 2, at = (u, w) => [o.cx + u * co - w * si, o.cz + u * si + w * co], scuro = (c, k) => c.clone().multiplyScalar(k || 0.75);
    const pien = edArea(pts) / o.ar, box = pien > 0.84, Pn = box ? [at(-hl, -hw), at(hl, -hw), at(hl, hw), at(-hl, hw)] : edPianta(pts), gy = Pn.map(c => terrainY(c[0], c[1])), base = Math.max(Math.min(...gy) - 0.4, seaY() + 0.2), mxg = Math.max(...gy), { M, fr } = edMuri(Pn), g0 = Math.max(Math.min(M[fr].gr, mxg), mxg - 2.4);
    const nf = Math.max(1, Math.min(9, piani)), hP = mare ? 3.0 : 2.95, hT = nf > 1 ? 3.5 : 3.1, top = g0 + hT + (nf - 1) * hP + 0.25, monte = !mare && g0 + e0 + (bias || 0) > 1000, mod = !mare && !monte && (nf >= 4 && r(1) < 0.8 || nf === 3 && r(1) < 0.3), terr = mare ? r(2) < 0.55 : mod && r(2) < 0.6;
    const muro = LC(B.wc || (monte ? ['#f1e8d6', '#e9dcc2', '#f3e3c4'][bi % 3] : mare ? CMARE[Math.floor(r(3) * CMARE.length)] : mod ? ['#f1e6cf', '#ead3b0', '#e3e4dc', '#f0dcc4', '#dcc9a8', '#e8d9c6'][Math.floor(r(3) * 6)] : CPLAST[Math.floor(hb * 997) % CPLAST.length])).lerp(new T.Color(1, 1, 1), mare ? 0.12 : 0.18), mu2 = mod ? LC(['#c97b52', '#8fa3a8', '#b9674a', '#a9b18f', '#caa15a'][Math.floor(r(4) * 5)]) : null, bianco = LC('#fbf7ee'), pietra = LC('#a9a297'), vetro = LC('#557b94'), luce = LC('#b5d6e4'), ferro = LC('#30353a'), pers = LC(monte ? ['#7a4c2b', '#8a5a34', '#4f6b3c'][Math.floor(r(5) * 3)] : mare ? ['#2f7a5f', '#3c8a6c', '#2f6f8f', '#3f7a4e'][Math.floor(r(5) * 4)] : CPERS[Math.floor(r(5) * CPERS.length)]), tap = LC(['#e9e2d2', '#b98d5e', '#d8d6cf', '#8c9a86'][Math.floor(r(6) * 4)]), tet = LC(monte ? ['#8d8a84', '#7e7b78', '#99948a'][bi % 3] : CTETTI[bi % 5]), legno = LC('#6f4326');
    M.forEach((w, i) => (Z.poi || []).push(() => { const K = edMuro(w, Z), L = w.len, front = i === fr, vista = front || w.guarda > 0.15 && w.d < 48, sh = 0.86 + 0.14 * Math.abs(w.u[0] * 0.8 + w.u[1] * 0.6), k = muro.clone().multiplyScalar(sh), ry = Math.max(g0, Math.min(w.gr, g0 + 1.5));
      edQuad(X, K.P(0, base, 0), K.P(L, base, 0), K.P(L, g0 + hT, 0), K.P(0, g0 + hT, 0), scuro(k, 0.8), k); edQuad(X, K.P(0, g0 + hT, 0), K.P(L, g0 + hT, 0), K.P(L, top, 0), K.P(0, top, 0), k, k); K.bc(L / 2, (base + ry + 0.5) / 2, 0.04, L + 0.06, ry + 0.5 - base, 0.12, pietra); K.bc(L / 2, top - 0.12, 0.1, L + 0.2, 0.26, 0.24, bianco); if (nf > 1) K.bc(L / 2, g0 + hT - 0.12, 0.05, L + 0.08, 0.2, 0.14, mod ? scuro(k, 0.9) : bianco);
      if (L < 2.2) return; const nb = Math.max(1, Math.round((L - 0.4) / (mod ? 3.5 : 3.05))), ps = L / nb, porta = front ? Math.floor(nb / 2) : -1, neg = !B.po && vista && (mare ? r(8) < 0.5 : r(8) < 0.6) && nf > 1 && (zonaDi(o.cx, o.cz) || inTown(w.m[0], w.m[1])), archi = neg && !mod && r(9) < 0.4;
      if (!vista && w.d > 60) { for (let f = 0; f < nf; f++) for (let q = 0; q < nb; q++) K.pc((q + 0.5) * ps, g0 + (f ? hT + (f - 1) * hP : 0.3) + 1.6, 0.05, 1.0, 1.3, vetro); return; }
      // piano terra
      for (let q = 0; q < nb; q++) { const s = (q + 0.5) * ps, lz = ps - 0.7; if (ry > g0 + 1 && q !== porta) continue;
        if (q === porta) { K.bc(s, ry + 1.4, 0.06, 1.9, 2.8, 0.16, bianco); K.pc(s, ry + 1.25, 0.15, 1.4, 2.4, mod ? vetro : legno); K.pm(s, ry + 1.25, 0.16, 0.06, 2.4, ferro); if (mod) K.bc(s, ry + 2.95, 0.8, 2.8, 0.16, 1.6, scuro(mu2, 0.9)); else K.tm(s, ry + 2.75, 0.3, 0.15, luce, 8); K.bc(s, ry + 0.07, 0.5, 2.1, 0.14, 0.9, pietra); }
        else if (archi) { K.ac(s, ry + 0.05, lz * 0.86 + 0.3, 1.75, 0.03, bianco, 7); K.ac(s, ry + 0.05, lz * 0.86, 1.75, 0.06, scuro(vetro, 0.45), 7); K.pm(s, ry + 1.0, 0.08, lz * 0.6, 1.5, LC('#e9b768')); }
        else if (neg) { const te = LC(['#d83a3a', '#2f8a57', '#2f66b0', '#e08a2f'][(bi + (q >> 1)) % 4]); K.bc(s, ry + 1.4, 0.04, lz + 0.3, 2.6, 0.12, scuro(bianco, 0.85)); K.pc(s, ry + 1.25, 0.11, lz, 2.2, LC('#f1cf8c'), luce); K.pm(s - lz * 0.16, ry + 1.25, 0.12, 0.07, 2.2, ferro); const nt = 5; for (let a = 0; a < nt; a++) edQuad(X, K.P(s - lz / 2 - 0.1 + a * (lz + 0.2) / nt, ry + 2.4, 1.15), K.P(s - lz / 2 - 0.1 + (a + 1) * (lz + 0.2) / nt, ry + 2.4, 1.15), K.P(s - lz / 2 - 0.1 + (a + 1) * (lz + 0.2) / nt, ry + 2.95, 0.05), K.P(s - lz / 2 - 0.1 + a * (lz + 0.2) / nt, ry + 2.95, 0.05), a % 2 ? bianco : te); }
        else if (mod && q % 3 === 1) { K.bm(s, ry + 1.15, 0.03, 2.8, 2.35, 0.1, scuro(tap, 0.8)); K.pc(s, ry + 1.12, 0.09, 2.5, 2.2, scuro(tap, 0.9)); for (let y = 0.4; y < 2.2; y += 0.45) K.pf(s, ry + y, 0.1, 2.5, 0.05, scuro(tap, 0.65)); }
        else { K.bm(s, ry + 1.75, 0.03, 1.3, 1.5, 0.09, bianco); K.pc(s, ry + 1.75, 0.085, 1.0, 1.25, vetro); for (let a = -2; a <= 2; a++) K.pf(s + a * 0.2, ry + 1.75, 0.13, 0.04, 1.25, ferro); } }
      // piani alti
      for (let f = 1; f < nf; f++) { const yf = g0 + hT + (f - 1) * hP;
        if (mod) { const lg = r(10) < 0.6; for (let q = 0; q < nb; q++) { const s = (q + 0.5) * ps, bal = lg ? q % 4 !== 3 : q % 2 === 0, hh = bal ? 2.2 : 1.4, y = bal ? yf + 1.2 : yf + 1.65, lw = bal ? 1.9 : 1.4; K.bm(s, y, 0.03, lw + 0.2, hh + 0.2, 0.08, bianco); K.pc(s, y, 0.075, lw, hh, vetro); const ch = 0.15 + 0.7 * hsh(hb * 13 + q * 3.7 + f * 1.9); K.pc(s, y + hh / 2 - hh * ch / 2, 0.085, lw, hh * ch, tap); K.pf(s, y + hh / 2 - hh * ch, 0.095, lw, 0.05, scuro(tap, 0.6)); K.pm(s, y - hh * ch / 2, 0.09, 0.07, hh * (1 - ch), bianco); }
          // balconi lunghi
          const T0 = (a, b) => { const l = b - a, c = (a + b) / 2; K.bc(c, yf + 0.06, 0.68, l, 0.18, 1.36, bianco); if (r(11) < 0.5) K.bc(c, yf + 0.66, 1.32, l, 0.9, 0.09, mu2); else { K.bc(c, yf + 1.12, 1.32, l, 0.07, 0.07, ferro); K.pm(c, yf + 0.6, 1.32, l, 0.86, scuro(luce, 0.8)); for (let x = a + 0.1; x < b; x += 0.5) K.bf(x, yf + 0.6, 1.33, 0.04, 0.95, 0.04, ferro); } [a + 0.05, b - 0.05].forEach(x => K.bm(x, yf + 0.62, 0.66, 0.08, 0.95, 1.3, r(11) < 0.5 ? mu2 : scuro(luce, 0.7))); if (hsh(hb + f * 3.3 + a) < 0.4) K.bm(c, yf + 1.2, 1.36, Math.min(l * 0.5, 2.4), 0.24, 0.24, LC('#4f8f3e')); if (hsh(hb * 3 + f * 1.3 + a) < 0.3) edQuad(X, K.P(a + 0.2, yf + 2.25, 1.5), K.P(b - 0.2, yf + 2.25, 1.5), K.P(b - 0.2, yf + 2.75, 0.1), K.P(a + 0.2, yf + 2.75, 0.1), LC(['#e6a23c', '#4f8f6e', '#c8553d'][Math.floor(r(12) * 3)])); };
          if (lg) for (let q = 0; q < nb; q += 4) T0(q * ps + 0.15, Math.min(nb, q + 3) * ps - 0.15); else for (let q = 0; q < nb; q += 2) T0((q + 0.5) * ps - 1.4, (q + 0.5) * ps + 1.4); }
        else for (let q = 0; q < nb; q++) { const s = (q + 0.5) * ps, bal = vista && (mare ? hsh(hb * 9 + q * 1.7 + f * 0.3) < 0.55 : q === porta || f === 1 && q % 2 === 0), hh = bal ? 2.1 : f === nf - 1 && nf > 3 ? 1.15 : 1.5, y = bal ? yf + 1.2 : yf + 1.6; K.bm(s, y, 0.03, 1.28, hh + 0.28, 0.09, bianco); if (mare) K.bm(s, y + hh / 2 + 0.24, 0.05, 1.7, 0.14, 0.16, bianco); K.pc(s, y, 0.085, 1.0, hh, vetro); K.pf(s - 0.22, y + 0.15, 0.092, 0.36, hh * 0.55, luce); K.pm(s, y, 0.095, 0.07, hh, bianco);
          [-1, 1].forEach(t => { K.pc(s + t * 0.93, y, 0.05, 0.56, hh + 0.1, pers); K.bm(s + t * 0.93, y, 0.05, 0.56, hh + 0.1, 0.1, pers); for (let a = -2; a <= 2; a++) K.pf(s + t * 0.93, y + a * hh / 5.6, 0.105, 0.42, 0.07, scuro(pers, 0.72)); });
          if (bal) { K.bc(s, yf + 0.08, 0.55, 2.3, 0.16, 1.1, bianco); K.bm(s, yf + 1.05, 1.05, 2.3, 0.07, 0.07, ferro); for (let a = -1.1; a <= 1.11; a += 0.22) K.bf(s + a, yf + 0.58, 1.05, 0.035, 0.95, 0.035, ferro); [-1.12, 1.12].forEach(a => K.bm(s + a, yf + 1.05, 0.55, 0.06, 0.07, 1.0, ferro)); if (mare && hsh(hb * 4 + q + f) < 0.45) { const c = LC(['#e0457b', '#d8393f', '#f2b33d'][(q + f) % 3]); K.bm(s, yf + 1.0, 1.15, 2.1, 0.34, 0.26, LC('#4f8f3e')); K.bm(s, yf + 1.15, 1.2, 1.9, 0.18, 0.28, c); } }
          else K.bf(s, y - hh / 2 - 0.1, 0.12, 1.4, 0.1, 0.28, bianco); } }
      // buganvillea sul muro delle case al mare
      if (mare && front && r(13) < 0.35) { const a = r(14) < 0.5 ? 0.7 : L - 0.7, ho = Math.min(top - g0 - 0.6, 5.5); const ci = (x, y, d, c) => { const p = K.P(x, 0, 0.12); edTornio(Z.m, p[0], p[2], [[0, y - d * 0.8], [d * 0.8, y - d * 0.35], [d * 0.85, y + d * 0.3], [0, y + d * 0.8]], 6, c); }; K.bm(a, ry + ho * 0.25, 0.08, 0.14, ho * 0.5, 0.12, LC('#7a5a3a')); for (let q = 0; q < 22; q++) { const t = hsh(q * 2.9 + hb), x = a + (hsh(q * 1.7 + hb) - 0.5) * (0.5 + 2.2 * t); ci(x, ry + ho * (0.18 + 0.8 * t), 0.2 + 0.2 * hsh(q * 5.1), LC(q % 4 === 0 ? '#6a9a4a' : q % 3 ? '#e0579c' : '#c74287')); } } }));   // un muro per volta: così nessun palazzo ferma il fotogramma
    // tetto
    if (terr) { edTappo(X, Pn, top + 0.12, LC(mare ? '#d9a27c' : '#b9b4aa')); M.forEach(w => { const K = edMuro(w, Z); K.bc(w.len / 2, top + 0.5, -0.08, w.len + 0.1, 0.8, 0.22, mare ? bianco : muro.clone().multiplyScalar(0.95)); K.bm(w.len / 2, top + 0.93, -0.08, w.len + 0.2, 0.1, 0.34, bianco); }); if (box && nf > 2) { const c = at(hl * 0.3, 0); addBox(X, c, top + 1.4, [co, si], [-si, co], 3.4, 2.6, 3, scuro(muro, 0.92)); addBox(X, c, top + 2.75, [co, si], [-si, co], 3.9, 0.14, 3.5, bianco); } }
    else if (box) { const ov = 0.7, p = Math.min(mare ? 0.3 : 0.38, 3.4 / (hw + ov)), a = hl + ov, b = hw + ov, rh = Math.max(0.05, a - b), ye = top + 0.08, yr = ye + b * p, E = (u, y, w) => { const c = at(u, w); return [c[0], y, c[1]]; }, sl = Math.hypot(b, b * p) / 0.45, t2 = scuro(tet, 0.82); edTeg(Z.r, E(-a, ye, -b), E(a, ye, -b), E(rh, yr, 0), E(-rh, yr, 0), 2 * a / 1.2, sl, tet); edTeg(Z.r, E(a, ye, b), E(-a, ye, b), E(-rh, yr, 0), E(rh, yr, 0), 2 * a / 1.2, sl, t2); [-1, 1].forEach(s => edTeg(Z.r, E(s * a, ye, -b), E(s * a, ye, b), E(s * rh, yr, 0), E(s * rh, yr, 0), 2 * b / 1.2, sl, s > 0 ? t2 : tet)); [[0, b, a], [0, -b, a]].forEach(([u, w, l]) => addBox(X, at(u, w), ye - 0.06, [co, si], [-si, co], 2 * l, 0.16, 0.14, LC('#8a5a44'))); [-1, 1].forEach(s => addBox(X, at(s * a, 0), ye - 0.06, [-si, co], [co, si], 2 * b, 0.16, 0.14, LC('#8a5a44'))); edTappo(X, [E(-a, 0, -b), E(a, 0, -b), E(a, 0, b), E(-a, 0, b)].map(q => [q[0], q[2]]), ye - 0.02, scuro(bianco, 0.7)); for (let q = 0; q < 2; q++) addBox(X, at((q ? 0.55 : -0.5) * rh, hw * 0.3), yr - hw * 0.3 * p + 0.5, [co, si], [-si, co], 0.9, 1.7, 0.6, LC('#c98a62')); }
    else { const d = Math.min(4.5, Math.sqrt(edArea(Pn)) * 0.16), fu = edDentro(Pn, -0.6), de = edDentro(Pn, d), ye = top + 0.08, yi = ye + (d + 0.6) * 0.4, n = Pn.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(fu[j][0] - fu[i][0], fu[j][1] - fu[i][1]); edTeg(Z.r, [fu[i][0], ye, fu[i][1]], [fu[j][0], ye, fu[j][1]], [de[j][0], yi, de[j][1]], [de[i][0], yi, de[i][1]], l / 1.2, (d + 0.6) / 0.45, i % 2 ? tet : scuro(tet, 0.88)); edQuad(X, [fu[i][0], ye - 0.02, fu[i][1]], [fu[j][0], ye - 0.02, fu[j][1]], [Pn[j][0], ye - 0.02, Pn[j][1]], [Pn[i][0], ye - 0.02, Pn[i][1]], scuro(bianco, 0.7)); } edTappo(X, de, yi - 0.03, scuro(tet, 0.8)); }
  }

  // ---------- CORTILI: muretto o siepe con il cancello, orto, stendino, ombrellone, legnaia ----------
  function cortile(B, bi, Z, o, hb, tipo) { const r = n => hsh(hb * 29.3 + n * 7.77); if (B.farm || B.po || o.ar < 45 || tipo === 'paese' && r(0) < 0.35) return; const co = Math.cos(o.ang), si = Math.sin(o.ang), U = [co, si], N = [-si, co], at = (u, w) => [o.cx + u * co - w * si, o.cz + u * si + w * co], mg = tipo === 'paese' ? 3.6 : 5.5, hl = o.L / 2 + mg, hw = o.Wd / 2 + mg, nr0 = nearRoad(o.cx, o.cz, 60); if (!nr0) return;
    const ok = (x, z, m) => offRoad(x, z, m + 1.9) && !onSide(x, z, m + 0.8), casa = (x, z) => { const cx = Math.floor(x / 50), cz = Math.floor(z / 50); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = bldHash.get((cx + i) + ',' + (cz + j)); if (l) for (const b of l) if (b[3] && Math.hypot(b[0] - x, b[1] - z) < b[2] + 1 && pip(x, z, b[3])) return true; } return false; };
    const stile = tipo === 'baita' ? 'legno' : r(1) < 0.4 ? 'siepe' : r(1) < 0.75 ? 'muretto' : 'ringhiera', mur = LC(tipo === 'baita' ? '#9a9286' : '#d9cdb8'), ver = LC('#7fb35c'), ver2 = LC('#74a653'), fer = LC('#3a4a40'), leg = LC('#9a6a3e'), cap = LC('#b9b1a3');
    const lati = [[at(-hl, -hw), U, 2 * hl, 0], [at(hl, -hw), N, 2 * hw, 1], [at(hl, hw), [-co, -si], 2 * hl, 2], [at(-hl, hw), [si, -co], 2 * hw, 3]]; let fl = 0, fd = 1e9; lati.forEach(([p, u, L, i]) => { const nr = nearRoad(p[0] + u[0] * L / 2, p[1] + u[1] * L / 2, 70), d = nr ? nr.r : 70; if (d < fd) { fd = d; fl = i; } });
    let messi = 0; for (const [p, u, L, i] of lati) { const n = Math.max(2, Math.round(L / 2.4)), ps = L / n, nn = [u[1], -u[0]]; for (let k = 0; k < n; k++) { const s = (k + 0.5) * ps, x = p[0] + u[0] * s, z = p[1] + u[1] * s, varco = i === fl && Math.abs(s - L * (0.3 + 0.4 * r(2))) < 1.9; if (!ok(x, z, 0) || casa(x, z) || casa(x + u[0] * ps / 2, z + u[1] * ps / 2)) continue; const y = Math.min(terrainY(x - u[0] * ps / 2, z - u[1] * ps / 2), terrainY(x + u[0] * ps / 2, z + u[1] * ps / 2)), c = [x, z]; if (y < seaY() + 0.3) continue;
        if (varco) { addBox(Z.m, c, y + 0.75, u, nn, ps, 0.07, 0.06, fer); addBox(Z.m, c, y + 1.35, u, nn, ps, 0.07, 0.06, fer); for (let a = -ps / 2 + 0.15; a < ps / 2; a += 0.22) addBox(Z.f, [x + u[0] * a, z + u[1] * a], y + 0.8, u, nn, 0.035, 1.3, 0.035, fer); [-1, 1].forEach(q => { const e = [x + u[0] * q * ps / 2, z + u[1] * q * ps / 2]; addBox(Z.c, e, y + 0.75, u, nn, 0.4, 1.9, 0.4, mur); addBox(Z.m, e, y + 1.75, u, nn, 0.54, 0.12, 0.54, cap); }); messi++; continue; }
        if (stile === 'siepe') { addBox(Z.c, c, y + 0.55, u, nn, ps + 0.06, 1.4, 0.75, k % 2 ? ver : ver2); addBox(Z.m, c, y + 1.28, u, nn, ps * 0.8, 0.2, 0.58, ver.clone().multiplyScalar(1.12)); }
        else if (stile === 'legno') { addBox(Z.m, c, y + 0.5, u, nn, ps, 0.12, 0.07, leg); addBox(Z.c, c, y + 0.9, u, nn, ps, 0.13, 0.08, leg); addBox(Z.c, [x - u[0] * ps / 2, z - u[1] * ps / 2], y + 0.5, u, nn, 0.15, 1.3, 0.15, leg); }
        else { addBox(Z.c, c, y + 0.2, u, nn, ps + 0.04, stile === 'muretto' ? 1.3 : 0.9, 0.24, mur); addBox(Z.m, c, y + (stile === 'muretto' ? 0.88 : 0.68), u, nn, ps + 0.04, 0.09, 0.36, cap); if (stile === 'ringhiera') { addBox(Z.c, c, y + 1.4, u, nn, ps, 0.06, 0.05, fer); for (let a = -ps / 2 + 0.1; a < ps / 2; a += 0.24) addBox(Z.f, [x + u[0] * a, z + u[1] * a], y + 1.05, u, nn, 0.035, 0.7, 0.035, fer); } } messi++; } }
    if (messi < 4) return;
    // dentro: orto, stendino, ombrellone, alberello
    const spz = [[hl - mg / 2, hw * 0.3], [-hl + mg / 2, -hw * 0.3], [hl * 0.35, hw - mg / 2], [-hl * 0.35, -hw + mg / 2], [hl * 0.35, -hw + mg / 2], [-hl * 0.35, hw - mg / 2]].map(q => at(...q)).filter(c => ok(c[0], c[1], 0.8) && !casa(c[0], c[1]) && !casa(c[0] + 1.2, c[1]) && !casa(c[0], c[1] + 1.2) && !casa(c[0] - 1.2, c[1]) && !casa(c[0], c[1] - 1.2)), cose = tipo === 'baita' ? ['legna', 'tavolo', 'orto'] : tipo === 'campagna' ? ['orto', 'orto', 'panni', 'legna'] : ['tavolo', 'orto', 'panni', 'vasi'];
    spz.slice(0, 3).forEach((c, k) => { const y = terrainY(c[0], c[1]), q = cose[Math.floor(r(20 + k) * cose.length)], A = (a, b) => [c[0] + U[0] * a + N[0] * b, c[1] + U[1] * a + N[1] * b];
      if (q === 'orto') { for (let a = -1; a <= 1; a++) { addBox(Z.m, A(0, a * 1.05), y + 0.1, U, N, 3.2, 0.26, 0.7, LC('#7a5638')); for (let b = 0; b < 6; b++) { const g = b % 3 === 2 && a === 0 ? '#c94f3a' : ['#5f9e3f', '#7cb84a', '#4c8a44'][a + 1]; addBox(Z.f, A(-1.35 + b * 0.54, a * 1.05), y + 0.38 + (a === 0 ? 0.25 : 0), U, N, 0.36, a === 0 ? 0.8 : 0.34, 0.36, LC(g)); } } }
      else if (q === 'panni') { [-1.7, 1.7].forEach(a => addBox(Z.m, A(a, 0), y + 0.95, U, N, 0.08, 1.9, 0.08, LC('#8a8f92'))); addBox(Z.f, A(0, 0), y + 1.8, U, N, 3.4, 0.025, 0.025, LC('#d8d8d8')); [['#ffffff', -1.1, 0.9], ['#e2574c', -0.25, 0.6], ['#5a8fd0', 0.4, 0.5], ['#f6d365', 1.1, 0.75]].forEach(([h, a, l]) => addBox(Z.m, A(a, 0), y + 1.38, U, N, l, 0.85, 0.03, LC(h))); }
      else if (q === 'tavolo') { addBox(Z.m, c, y + 0.72, U, N, 1.5, 0.07, 0.9, leg); [-1, 1].forEach(a => addBox(Z.f, A(0, a * 0.85), y + 0.42, U, N, 1.4, 0.07, 0.32, leg)); addBox(Z.m, c, y + 1.2, U, N, 0.06, 2.3, 0.06, LC('#e9e4d8')); const cu = LC(['#e0483a', '#f0b03a', '#3f8a9a', '#5a9a58'][Math.floor(r(30) * 4)]); edTornio(Z.m, c[0], c[1], [[1.5, y + 2.1], [0, y + 2.65]], 8, cu); }
      else if (q === 'legna') { for (let a = 0; a < 4; a++) addBox(Z.m, A(0, 0), y + 0.2 + a * 0.3, U, N, 2.4 - a * 0.12, 0.27, 0.6, LC(a % 2 ? '#c89a62' : '#b07f49')); addBox(Z.m, A(0, 0), y + 1.45, U, N, 2.7, 0.07, 0.95, LC('#8a5a3c')); }
      else for (let a = -1; a <= 1; a++) { addBox(Z.m, A(a * 0.9, 0), y + 0.25, U, N, 0.5, 0.5, 0.5, LC('#b8623c')); edTornio(Z.m, A(a * 0.9, 0)[0], A(a * 0.9, 0)[1], [[0, y + 0.45], [0.42, y + 0.8], [0.3, y + 1.15], [0, y + 1.3]], 6, LC(a ? '#5c9a42' : '#d95a7a')); } }); }

  // ---------- PARCHEGGI veri dalla mappa (OpenStreetMap): asfalto, righe dei posti, auto ferme, qualche lampione ----------
  let _pkM = null, _autoG = null, _autoM = null;   // _autoM solo per le auto: lo stesso materiale su oggetti ripetuti con e senza tinta manda in errore three r128
  function pkMat() { return _pkM || (_pkM = [new T.MeshLambertMaterial({ map: srMats()[0].map, color: 0xf2f2f2, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1.1, polygonOffsetUnits: -1.1 }), new T.MeshLambertMaterial({ color: 0xf1f0e8, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2.1, polygonOffsetUnits: -2.1 })]); }
  // auto semplice: carrozzeria bianca (la tinta la dà l'istanza), vetri e gomme scuri
  function autoGeo() { if (_autoG) return _autoG; const P = [], C = [], t = (a, b, c, k) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) C.push(k[0], k[1], k[2]); }, q = (a, b, c, d, k) => { t(a, b, c, k); t(a, c, d, k); }, bi = [1, 1, 1], ve = [0.05, 0.075, 0.1], go = [0.02, 0.02, 0.022], fa = [1.3, 1.25, 1.1], st = [0.75, 0.05, 0.04];
    const pr = [[-2.05, 0.35], [-2.08, 0.78], [-1.72, 0.95], [-1.25, 1.42], [0.35, 1.45], [1.0, 1.0], [1.92, 0.84], [2.05, 0.6], [2.03, 0.35]], h = 0.84, w = i => pr[i][1] > 1.2 ? 0.66 : h, n = pr.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = pr[i], b = pr[j], k = i === 2 || i === 4 ? ve : bi; q([-w(i), a[1], a[0]], [w(i), a[1], a[0]], [w(j), b[1], b[0]], [-w(j), b[1], b[0]], k); }
    [-1, 1].forEach(s => { const V = (i, y) => [s * w(i), y === undefined ? pr[i][1] : y, pr[i][0]]; q(V(0), V(8), V(7), V(1), bi); q(V(1), V(7), V(6), V(2), bi); t(V(2), V(6), V(5), bi); q(V(2), V(5), V(4), V(3), ve); q([s * 0.7, 0.97, -0.45], [s * 0.83, 0.97, -0.33], [s * 0.67, 1.44, -0.33], [s * 0.67, 1.44, -0.45], bi);
      [-1.28, 1.28].forEach(z => { const N = 10; for (let i = 0; i < N; i++) { const a = 6.2832 * i / N, b = 6.2832 * (i + 1) / N, x = s * 0.87; t([x, 0.33, z], [x, 0.33 + Math.sin(a) * 0.33, z + Math.cos(a) * 0.33], [x, 0.33 + Math.sin(b) * 0.33, z + Math.cos(b) * 0.33], go); t([x + s * 0.01, 0.33, z], [x + s * 0.01, 0.33 + Math.sin(a) * 0.17, z + Math.cos(a) * 0.17], [x + s * 0.01, 0.33 + Math.sin(b) * 0.17, z + Math.cos(b) * 0.17], [0.5, 0.52, 0.54]); } });
      q([s * 0.5, 0.62, 2.07], [s * 0.8, 0.62, 2.05], [s * 0.8, 0.76, 2.0], [s * 0.5, 0.76, 2.02], fa); q([s * 0.5, 0.64, -2.1], [s * 0.8, 0.64, -2.09], [s * 0.8, 0.8, -2.08], [s * 0.5, 0.8, -2.09], st); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return _autoG = g; }
  const CAUTO = ['#f0f2f3', '#e6e9ea', '#4a5159', '#a3abb1', '#7f878e', '#d8343d', '#3a72c0', '#e2dccd', '#4c8a70', '#efb23a'];
  function pkFitto(a, b, c, max, f, k) { k = k || 0; const L = [[a, b], [b, c], [c, a]].map(([u, v]) => Math.hypot(u[0] - v[0], u[1] - v[1])), m = Math.max(...L); if (m < max || k > 11) { f(a[0], a[1]); f(b[0], b[1]); f(c[0], c[1]); return; } const i = L.indexOf(m), V = [a, b, c], u = V[i], v = V[(i + 1) % 3], w = V[(i + 2) % 3], h = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]; pkFitto(u, h, w, max, f, k + 1); pkFitto(h, v, w, max, f, k + 1); }
  function pkParch(Q, NEW, auto) { if (PM.L.length && (pmOn(Q.cx, Q.cz) || Q.P.filter(p => pmOn(p[0], p[1])).length > Q.P.length / 3)) return; const pts = Q.P[0][0] === Q.P[Q.P.length - 1][0] && Q.P[0][1] === Q.P[Q.P.length - 1][1] ? Q.P.slice(0, -1) : Q.P; if (pts.length < 3) return; let tri; try { tri = T.ShapeUtils.triangulateShape(pts.map(p => new T.Vector2(p[0], p[1])), []); } catch (e) { return; } if (!tri.length) return;
    const pq = Q.pz && pzPlane(Q.pz), Y = (x, z) => pq ? pq.y + pq.A * (x - pq.x) + pq.B * (z - pq.z) + 0.06 : terrainY(x, z) + (Q.griglia ? 0.08 : 0.05), Pp = [], Uv = [], Ln = [], o = obb(pts), co = Math.cos(o.ang), si = Math.sin(o.ang), at = (u, w) => [o.cx + u * co - w * si, o.cz + u * si + w * co], sd = hsh(o.cx * 0.31 + o.cz * 0.77);
    if (Q.griglia) { const nu = Math.ceil(o.L / 3), nw = Math.ceil(o.Wd / 3), H = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) { const c = at(-o.L / 2 + o.L * i / nu, -o.Wd / 2 + o.Wd * j / nw); H.push([c[0], terrainY(c[0], c[1]) + 0.08, c[1]]); } for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) { const a = i * (nw + 1) + j; [a, a + 1, a + nw + 2, a, a + nw + 2, a + nw + 1].forEach(k => { Pp.push(...H[k]); Uv.push(H[k][0] / 4, H[k][2] / 4); }); } }
    else tri.forEach(t => pkFitto(pts[t[0]], pts[t[2]], pts[t[1]], pq ? 1e9 : 4, (x, z) => { Pp.push(x, Y(x, z) + (pq ? 0 : 0.03), z); Uv.push(x / 4, z / 4); }));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(Pp, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Uv, 2)); g.computeVertexNormals(); const ms = new T.Mesh(g, pkMat()[0]); ms.receiveShadow = true; NEW.push(ms);
    // file di posti: 5 m di posto, 6 di corsia, 5 di posto
    const lib = (x, z) => pip(x, z, pts) && offRoad(x, z, 0.5) && !onSide(x, z, 0.1) && nearBldPoly(x, z) > 0.4, due = o.Wd >= 14.4, nG = due ? Math.max(1, Math.floor((o.Wd - 0.3) / 16)) : 1, giro = due ? Math.min(17.5, (o.Wd - 0.3) / nG) : Math.min(o.Wd - 0.3, 5), Wt = nG * giro, riga = (u0, w0, u1, w1) => { const a = at(u0, w0), b = at(u1, w1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * 0.06, nz = (b[0] - a[0]) / l * 0.06, V = (p, s) => [p[0] + nx * s, Y(p[0], p[1]) + 0.015, p[1] + nz * s]; Ln.push(...V(a, -1), ...V(b, -1), ...V(b, 1), ...V(a, -1), ...V(b, 1), ...V(a, 1)); };
    for (let q = 0; q < nG; q++) for (const [w0, w1, dir] of due ? [[0, 4.8, 1], [giro - 4.8, giro, -1]] : [[0, giro, 1]]) { const w00 = due ? -Wt / 2 : -o.Wd / 2 + 0.15, wa = w00 + q * giro + w0, wb = w00 + q * giro + w1, wm = (wa + wb) / 2; let prima = false; for (let u = -o.L / 2 + 0.6; u + 2.5 < o.L / 2; u += 2.5) { const ok = [[u + 0.1, wa + 0.2], [u + 2.4, wa + 0.2], [u + 2.4, wb - 0.2], [u + 0.1, wb - 0.2], [u + 1.25, wm]].every(p => { const c = at(...p); return lib(c[0], c[1]); }); if (ok) { if (!prima) riga(u, wa, u, wb); riga(u + 2.5, wa, u + 2.5, wb); const c = at(u + 1.25, wm); if (hsh(c[0] * 0.713 + c[1] * 1.37) < 0.42 + sd * 0.25 && auto.length < 160) auto.push([c[0], Y(c[0], c[1]), c[1], Math.atan2(-si, co) + (dir > 0 ? 0 : Math.PI) + (hsh(c[0] * 3.1) < 0.25 ? Math.PI : 0) + (hsh(c[1] * 2.3) - 0.5) * 0.06, hsh(c[0] * 1.9 + c[1] * 0.37)]); } prima = ok; } }
    if (Ln.length) { const l = new T.BufferGeometry(); l.setAttribute('position', new T.Float32BufferAttribute(Ln, 3)); l.computeVertexNormals(); const m = new T.Mesh(l, pkMat()[1]); m.receiveShadow = true; m.userData.medio = true; l.computeBoundingSphere(); NEW.push(m); } }
  // la mappa di base dà solo il punto del parcheggio: si allarga un rettangolo, parallelo alla strada più vicina, finché trova case o strade
  function pkPunto(x, z) { let bd = 60, an = null; const cx = Math.floor(x / 20), cz = Math.floor(z / 20); const vie = []; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const l = SR.cell.get((cx + a) + ',' + (cz + b)); if (l) for (const p of l) if (p[4] > 2 && p[5] === 0) { vie.push(p); const d = segD(x, z, [p[0], p[1]], [p[2], p[3]]); if (d < bd) { bd = d; an = Math.atan2(p[3] - p[1], p[2] - p[0]); } } } const nr = nearRoad(x, z, 60); if (nr && nr.r < bd) { const [dx, dz] = segDir(nr.k); an = Math.atan2(dz, dx); } if (an === null) return null;
    const co = Math.cos(an), si = Math.sin(an), lib = (u, w) => { const X = x + u * co - w * si, Zz = z + u * si + w * co; if (!offRoad(X, Zz, 2.2) || nearBldPoly(X, Zz) < 0.9) return false; for (const p of vie) if (segD(X, Zz, [p[0], p[1]], [p[2], p[3]]) < p[4] + 0.6) return false; if (cvOn(X, Zz, 1)) return false; return true; }; if (!lib(0, 0)) return null;
    const R = [1.5, 1.5, 1.5, 1.5], mx = [21, 21, 8.3, 8.3], fermo = [0, 0, 0, 0]; for (let g = 0; g < 22; g++) for (let k = 0; k < 4; k++) { if (fermo[k] || R[k] >= mx[k]) continue; const v = Math.min(mx[k], R[k] + 1.25); let ok = true; const a = k < 2 ? -R[2] : -R[0], b = k < 2 ? R[3] : R[1], n = Math.max(2, Math.ceil((b - a) / 2)); for (let q = 0; q <= n && ok; q++) { const t = a + (b - a) * q / n; ok = k === 0 ? lib(-v, t) : k === 1 ? lib(v, t) : k === 2 ? lib(t, -v) : lib(t, v); } if (ok) R[k] = v; else fermo[k] = 1; }
    if (R[0] + R[1] < 7 || R[2] + R[3] < 4.8) return null; const P = [[-R[0], -R[2]], [R[1], -R[2]], [R[1], R[3]], [-R[0], R[3]]].map(([u, w]) => [x + u * co - w * si, z + u * si + w * co]), Y = P.map(p => terrainY(p[0], p[1])); if (Math.max(...Y) - Math.min(...Y) > 2.4) return null; return { P, cx: x, cz: z, griglia: true }; }
  function autoFerme(L, NEW) { if (!L.length) return; const im = new T.InstancedMesh(autoGeo(), _autoM || (_autoM = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })), L.length), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), uno = new T.Vector3(1, 1, 1), c = new T.Color(); L.forEach(([x, y, z, a, h], k) => { e.set(0, a, 0); q.setFromEuler(e); uno.set(1, 0.96 + 0.14 * hsh(h * 91), 0.92 + 0.12 * hsh(h * 37)); m.compose(v.set(x, y, z), q, uno); im.setMatrixAt(k, m); im.setColorAt(k, c.set(CAUTO[Math.floor(h * CAUTO.length)]).convertSRGBToLinear()); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.userData.auto = 1; NEW.push(gePrendi(im, 0, 230)); }
  // in mezzo ad altre case (almeno 5 in 60 m)
  function edCentro(x, z) { const cx = Math.floor(x / 50), cz = Math.floor(z / 50); let n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = bldHash.get((cx + i) + ',' + (cz + j)); if (l) for (const q of l) if (Math.hypot(q[0] - x, q[1] - z) < 60 && ++n > 5) return true; } return false; }
  // a chi tocca: chiesa, capannone, palazzo o casa al mare. Risponde true se l'ha costruito
  function edifica(B, bi, Xd, o, hb, pts, F) { const Z = Xd.cella(o.cx, o.cz); if (F.church) { chiesaBella(B, bi, Z, o, hb); return true; } let d = 1e9; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; for (const t of [0, 0.5]) { const nr = nearRoad(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 115); if (nr && nr.r < d) d = nr.r; } } if (d > 110) return false;
    if (F.big) { const zn = zonaDi(o.cx, o.cz), pal = !B.sm && (zn === 'residential' ? edArea(pts) < 6000 : zn !== 'industrial' && edArea(pts) < 1500 && edCentro(o.cx, o.cz)); if (!pal) { capannoneBello(B, bi, Z, o, hb, pts); return true; } palazzoBello(B, bi, Z, o, hb, pts, false, B.h !== 6.5 ? Math.round((B.h - 0.6) / 2.95) : 2 + Math.floor(hsh(hb * 23) * 2.6)); return true; }
    if (F.condo || F.riv) { palazzoBello(B, bi, Z, o, hb, pts, F.riv, B.h !== 6.5 ? Math.round((B.h - 0.5) / 2.95) : F.riv ? Math.min(F.rivF, o.ar < 60 ? 2 : 5) : Math.max(4, B.lv || 4)); return true; } return false; }
  function houseGeo(B, bi, W0, R, col, Gd0, Xd, WS, GS) { if (monNear(B.cx, B.cz)) return; if (!B._z) { B._z = 1; try { zpCasa(B); } catch (e) {} }
    const pts = B.P[0][0] === B.P[B.P.length - 1][0] && B.P[0][1] === B.P[B.P.length - 1][1] ? B.P.slice(0, -1) : B.P; if (pts.length < 3) return;
    const o = obb(pts); if (o.L < 2 || o.Wd < 2) return;
    const church = B.ty === 'church', big = (o.ar > 700 || B.sm) && !church, co = Math.cos(o.ang), si = Math.sin(o.ang), hl = o.L / 2, hw = o.Wd / 2;
    const hb = hsh(B.cx * 0.137 + B.cz * 0.713), riv = !church && !B.farm && !big && nearSea(B.cx, B.cz), rivF = [2, 3, 4, 5, 3, 6, 4, 2, 7, 3][Math.floor(hb * 10) % 10], condo = !church && !big && (B.lv >= 4 || B.ty === 'apartments' || (riv && (B.h === 6.5 ? rivF : B.h / 2.9) >= 3.5)), sty = church ? 5 : B.farm ? 4 : condo ? 3 : hb < 0.4 ? 0 : hb < 0.68 ? 1 : 2;
    const W = WS && !big ? WS[sty] : W0, nR = nearRoad(o.cx, o.cz, 25), Gd = WS && !church && !B.farm && !big && !condo && nR && nR.r < 16 && hsh(hb * 31) < 0.3 ? GS[Math.floor(hsh(hb * 5) * 3)] : Gd0, wsp = condo ? 3.2 : church ? 4.5 : 2.6 + hsh(hb * 7) * 1.0;
    const at = (u, w) => [o.cx + u * co - w * si, o.cz + u * si + w * co];
    const cs = [at(-hl, -hw), at(hl, -hw), at(hl, hw), at(-hl, hw)];
    // niente case sopra la strada (OSM a volte le disegna a cavallo del bordo)
    if ([...cs, [o.cx, o.cz]].some(c => { const nr = nearRoad(c[0], c[1], 8); return nr && nr.r < ROAD_W / 2 + 0.3; })) return;
    if (OV.on.size && ovOn(o.cx, o.cz, Math.min(hl, hw))) return;
    if (roadThrough(o, co, si, hl, hw)) return;
    if (L2 && !church && !B.farm && !big && !riv && !condo && Xd) { const v = nearRoad(o.cx, o.cz, 75); if (v && v.r - Math.min(hl, 12) < 45) { casaBella(B, bi, Xd.cella(o.cx, o.cz), o, hb); return; } }
    if (L2 && Xd && (church || big || riv || condo) && edifica(B, bi, Xd, o, hb, pts, { church, big, riv, condo, rivF })) return;
    const base = Math.max(Math.min(...cs.map(c => terrainY(c[0], c[1]))) - 0.3, seaY() + 0.2), hW = big ? Math.max(5, Math.min(B.h, 9)) : riv && B.h === 6.5 ? rivF * 2.9 + 0.4 : Math.max(2.8, B.h - 0.5) * (B.h === 6.5 ? [0.62, 1, 1.25, 0.85, 1.5, 1, 0.75][bi % 7] : 1), top = base + 0.3 + hW;
    const pitch = riv ? 0.04 : big ? 0.12 : condo ? 0.28 : 0.5, ov = riv ? 0.2 : big ? 0.3 : 0.45, ridge = top + hw * pitch;
    const wc = new T.Color(B.wc ? B.wc : church ? '#efe2c8' : big ? (L2 ? ['#ece4d2', '#d9e2e6', '#efdcb4', '#e3d6c4'][Math.floor(hb * 97) % 4] : '#c9c6bf') : B.farm ? '#f4ece2' : (riv ? RIVIERA[Math.floor(hb * 997) % RIVIERA.length] : (L2 ? CPLAST : PLASTER)[Math.floor(hb * 997) % PLASTER.length])).convertSRGBToLinear(), rc = new T.Color(big ? '#8d8f90' : riv ? ['#b8b2a6', '#c9c3b8', '#a9a49b'][bi % 3] : ['#b9583a', '#a8492f', '#c47a52', '#9c5b44', '#b56a4a'][bi % 5]).multiplyScalar(L2 && !big && !riv ? 0.55 : 0.9 + (bi % 4) * 0.05);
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
  let _sovra = null, _sovK = '';
  function sovra() { const n = RX.length, k = n + '/' + RX[0] + '/' + RX[n >> 1] + '/' + RZ[n - 1]; if (_sovra && k === _sovK) return _sovra; _sovK = k; const O = new Uint8Array(n), C = new Map(), c = (x, z) => x * 100003 + z;
    for (let i = n - 1; i >= 0; i--) { if (DUP[i]) continue; const a = Math.floor(RX[i] / 10), b = Math.floor(RZ[i] / 10), w = hwOf(i); let q = 0;
      for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const L = C.get(c(a + u, b + v)); if (L) for (const j of L) { if (j - i < 4 && nor(i)[0] * nor(j)[0] + nor(i)[1] * nor(j)[1] > 0.3) continue; if (O[j] >= q && Math.abs(RY[i] - RY[j]) < 0.06 && Math.hypot(RX[i] - RX[j], RZ[i] - RZ[j]) < w + hwOf(j) + 0.5) q = O[j] + 1; } }
      O[i] = Math.min(3, q); const kk = c(a, b), L = C.get(kk); if (L) L.push(i); else C.set(kk, [i]); } return _sovra = O; }
  function roadFill() { const p = ROADG.pos, SO = L2 ? sovra() : null; for (let i = 0; i < RX.length; i++) { const [nx, nz] = nor(i), w = hwOf(i), y = RY[i] + 0.04 - (SO ? SO[i] * 0.015 : 0); let o = i * 18; for (const q of [-w, -w + 0.36, -0.18, 0.18, w - 0.36, w]) { p[o++] = RX[i] + nx * q; p[o++] = y; p[o++] = RZ[i] + nz * q; } } }
  function cigL(i, sd) { const N = RX.length, a = Math.max(0, i - 9), b = Math.min(N - 1, i + 9); if (Math.hypot(RX[b] - RX[a], RZ[b] - RZ[a]) > (b - a) * 3 * 0.8) return 3.5; const [nx, nz] = nor(i), w = hwOf(i);   // solo dove la strada si ripiega su se stessa
    for (const e of [3.5, 2.4, 1.4, 0.6]) { const x = RX[i] + nx * (w + e) * sd, z = RZ[i] + nz * (w + e) * sd; let ok = true; for (let k = Math.max(0, i - 30); k <= Math.min(N - 1, i + 30) && ok; k++) if (Math.abs(k - i) > 2 && Math.hypot(RX[k] - x, RZ[k] - z) < hwOf(k) + 0.1) ok = false; if (ok) return e; } return 0.05; }
  function stripFill(p, sd) { for (let i = 0; i < RX.length; i++) { const [nx, nz] = nor(i), w = hwOf(i) * sd, v = (hwOf(i) + cigL(i, sd)) * sd; p.set([RX[i] + nx * w, RY[i] - 0.02, RZ[i] + nz * w, RX[i] + nx * v, RY[i] - 0.24, RZ[i] + nz * v], i * 6); } }
  // larghezza (m) per tipo: superstrada 10,5 · statale 9 · provinciale 7,5 · comunale importante 6,5 · via 5,5 · stradine 4,5
  const HWC = { motorway: 11, trunk: 10.5, primary: 9, secondary: 7.5, tertiary: 6.5, minor: 5.5, service: 4.5, track: 4.5, path: 4.5 }, HWP = { service: 3, track: 4, path: 6 };
  const HT = [], HS = [], HB = [], HF = []; let hwT = 0;   // tipo, bontà dell'aggancio, spazio fino alle case
  function hwTile(TR, tx, ty) { let n = 0; for (let q = 0; q < TR.length; q++) { const f = TR.feature(q), pr = f.properties, W = HWC[pr.class]; if (!W || f.type !== 2) continue; const cic = isCicla(pr) ? 1 : 0, ww = cic ? 3.6 : pr.ramp == 1 && W > 6.5 ? 6.5 : W, pen = cic ? 1.5 : HWP[pr.class] || 0, sf = stTipo(pr), g = f.toGeoJSON(tx, ty, VTZ).geometry; if (!g) continue;
      for (const Ln of g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []) for (let k = 0; k + 1 < Ln.length; k++) { const ax = X(Ln[k][0]), az = Z(Ln[k][1]), bx = X(Ln[k + 1][0]), bz = Z(Ln[k + 1][1]), L = Math.hypot(bx - ax, bz - az); if (L < 0.2) continue; const ux = (bx - ax) / L, uz = (bz - az) / L;
        for (let i = Math.floor((Math.min(ax, bx) - 12) / HC); i <= Math.floor((Math.max(ax, bx) + 12) / HC); i++) for (let j = Math.floor((Math.min(az, bz) - 12) / HC); j <= Math.floor((Math.max(az, bz) + 12) / HC); j++) { const l = hash.get(i + ',' + j); if (l) for (const c of l) { const t = (RX[c] - ax) * ux + (RZ[c] - az) * uz; if (t < -2 || t > L + 2) continue; const d = Math.abs((RX[c] - ax) * uz - (RZ[c] - az) * ux) + pen; if (!pen && d < 7 && pr.brunnel !== 'tunnel' && !(HR[c] <= d)) { const [ex, ez] = segDir(c); if (Math.abs(ux * ex + uz * ez) > 0.8) HR[c] = d; } if (d > 12 || d >= (HS[c] === undefined ? 99 : HS[c])) continue; const [dx, dz] = segDir(c); if (Math.abs(ux * dx + uz * dz) < 0.8) continue; HS[c] = d; HT[c] = ww; HF[c] = sf; HK[c] = cic; n++; } } } }
    // spazio fino alle case, per i punti di questa tessera (la strada non entra mai nei muri)
    const m = 2 ** VTZ, xa = X(tx / m * 360 - 180) - 30, xb = X((tx + 1) / m * 360 - 180) + 30, la = v => Math.atan(Math.sinh(Math.PI * (1 - 2 * v / m))) * 180 / Math.PI, za = Z(la(ty)) - 30, zb = Z(la(ty + 1)) + 30;
    for (let i = 0; i < RX.length; i++) if (RX[i] > xa && RX[i] < xb && RZ[i] > za && RZ[i] < zb) HB[i] = nearBldPoly(RX[i], RZ[i]) - 0.6;
    if (n) { clearTimeout(hwT); hwT = setTimeout(hwGo, 350); } }
  // ---------- FONDO STERRATO (Max, 26/12/2026): dove la mappa dice che la strada del giro non è asfaltata si disegna ghiaia, senza righe e senza paletti ----------
  // si usa quello che dice OpenFreeMap (surface); se non lo dice, le strade di campagna (track) sono sterrate, tutte le altre asfaltate; i sentieri contano solo se lunghi più di 600 m o in mezzo a due sterrate. Solo da vedere: velocità e rullo non cambiano
  // ---------- PISTE CICLABILI (idea di Max, 31/12/2026): dove il giro passa su una ciclabile della mappa (cycleway) si disegna la pista: 3,6 m, fondo e righe suoi, staccionata o ringhiera, gallerie. Solo da vedere: velocità e rullo non cambiano
  let CI = new Uint8Array(0); const HK = [], HR = [];   // HR: distanza da una strada vera parallela, se sta entro 7 m
  function isCicla(pr) { return pr.class === 'path' && pr.surface !== 'unpaved' && (pr.subclass === 'cycleway' || pr.bicycle === 'designated' && pr.subclass !== 'footway' && pr.subclass !== 'steps'); }
  function ciCalc(C) { const N = RX.length, A = new Uint8Array(N); let lv = 0, last = -99; for (let i = 0; i < N; i++) { if (HK[i] !== undefined) { lv = HK[i]; last = i; } A[i] = i - last < 15 && !ST[i] ? lv : 0; if (ZP.on && i < ZP.i0 + 210) A[i] = 0; }
    for (const q of [0, 1]) for (let i = 0; i < N;) { let j = i; while (j < N && A[j] === A[i]) j++; if (A[i] === q && (q ? j - i < 40 : j - i < 12 && i > 0 && j < N)) A.fill(1 - q, i, j); i = j; }   // attraversamenti sotto i 36 m: resta pista; pezzi di pista sotto i 120 m: resta strada
    for (let i = 0; i < N;) { let j = i; while (j < N && A[j] === A[i]) j++; if (A[i]) { let v = 0; for (let k = i; k < j; k++) if (HR[k] !== undefined) v++; if (v > (j - i) / 2) A.fill(0, i, j); } i = j; }   // corsia ciclabile attaccata a una strada: si disegna la strada
    let n = 0; for (let i = 0; i < N; i++) if (A[i] !== (CI[i] || 0)) { C.add(Math.floor(RX[i] / CH) + ',' + Math.floor(RZ[i] / CH)); n++; } CI = A; if (n) { ovSoon(); log('3D: ciclabile ' + (A.reduce((p, q) => p + q, 0) * 3 / 1000).toFixed(1) + ' km'); } }
  let ST = new Uint8Array(0);
  function stTipo(pr) { return pr.surface === 'unpaved' ? (pr.class === 'path' ? 2 : 1) : pr.surface === 'paved' ? 0 : pr.class === 'track' ? 1 : pr.class === 'path' && (pr.subclass === 'path' || pr.subclass === 'bridleway') ? 2 : 0; }
  function stCalc() { const N = RX.length, A = new Uint8Array(N), B = new Uint8Array(N), C = new Set(); let lv = 0, last = -99; for (let i = 0; i < N; i++) { if (HF[i] === 2) { let j = i + 1; for (let k = j; k < N && k - j < 20 && (HF[k] === 2 || HF[k] === undefined); k++) if (HF[k] === 2) j = k + 1; const q = j - i > 200 || (i - last < 20 && lv === 1 && HF[j] === 1) ? 1 : 0; A.fill(q, i, j); lv = q; last = i = j - 1; continue; } if (HF[i] !== undefined) { lv = HF[i]; last = i; } A[i] = i - last < 20 ? lv : 0; if (ZP.on && i < ZP.i0 + 210) A[i] = 0; }
    let s = 0; for (let k = 0; k < Math.min(N, 10); k++) s += A[k]; for (let i = 0; i < N; i++) { if (i + 10 < N) s += A[i + 10]; if (i - 11 >= 0) s -= A[i - 11]; B[i] = 2 * s > Math.min(N - 1, i + 10) - Math.max(0, i - 10) + 1 ? 1 : 0; }   // vince la maggioranza su 60 m
    for (const q of [0, 1]) for (let i = 0; i < N;) { let j = i; while (j < N && B[j] === B[i]) j++; if (B[i] === q && (q ? j - i < 100 : j - i < 20 && i > 0 && j < N)) B.fill(1 - q, i, j); i = j; }   // via i pezzetti: asfalto sotto i 60 m, sterrato sotto i 300 (di solito è la traccia che taglia un tornante su un sentiero)
    for (let i = 0; i < N; i++) if (B[i] !== (ST[i] || 0)) C.add(Math.floor(RX[i] / CH) + ',' + Math.floor(RZ[i] / CH)); ST = B; ciCalc(C); if (C.size) log('3D: sterrato ' + (B.reduce((p, q) => p + q, 0) * 3 / 1000).toFixed(1) + ' km'); return C; }
  function stIndice() { if (!ROADG.mesh) return; const I = [[], [], []], n = RX.length; for (let i = 0; i < n - 1; i++) if (!(DUP[i] && DUP[i + 1])) { const l = I[ST[i] ? 1 : CI[i] ? 2 : 0]; for (let c = 0; c < 5; c++) { const k = i * 6 + c; l.push(k, k + 6, k + 1, k + 1, k + 6, k + 7); } }
    const g = ROADG.geo; g.setIndex(I[0].concat(I[1], I[2])); g.clearGroups(); if (I[2].length) g.addGroup(I[0].length + I[1].length, I[2].length, 2); g.addGroup(0, I[0].length, 0); if (I[1].length) g.addGroup(I[0].length, I[1].length, 1); if (!Array.isArray(ROADG.mesh.material)) ROADG.mesh.material = [ROADG.mesh.material, stMat(), ciMat()]; }
  let _ciM = null;
  function ciMat() { if (_ciM) return _ciM; const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d'), R = Math.random; g.fillStyle = '#7c5d54'; g.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 80; i++) { const x = R() * 256, y = R() * 1024, a = 12 + R() * 40, b = 40 + R() * 120; g.fillStyle = R() < 0.5 ? 'rgba(104,74,66,.12)' : 'rgba(146,116,106,.12)'; for (const o of [-1024, 0, 1024]) { g.beginPath(); g.ellipse(x, y + o, a, b, 0, 0, 7); g.fill(); } }
    for (let i = 0; i < 15000; i++) { const v = 92 + R() * 84 | 0; g.fillStyle = 'rgba(' + v + ',' + (v * 0.78 | 0) + ',' + (v * 0.71 | 0) + ',' + (0.15 + R() * 0.25) + ')'; g.fillRect(R() * 256, R() * 1024, 1 + R() * 1.4, 1 + R()); }
    const riga = (x, w, y0, y1) => { for (let y = y0; y < y1; y += 2) { g.fillStyle = 'rgba(243,240,228,' + (0.7 + R() * 0.28) + ')'; g.fillRect(x + R() * 0.8, y, w, 2); } }; riga(7, 7, 0, 1024); riga(242, 7, 0, 1024); for (let k = 0; k < 4; k++) riga(123, 10, k * 256, k * 256 + 120);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = LEG ? 4 : Math.min(8, rd.capabilities.getMaxAnisotropy()); t.encoding = T.sRGBEncoding; return _ciM = new T.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide }); }
  // arredo della pista: UN disegno per pezzo (legno, ferro, cartello e bici a terra stanno nella stessa immagine)
  let _caM = null;
  function caMat() { if (_caM) return _caM; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), R = Math.random; g.clearRect(0, 0, 512, 256);
    g.fillStyle = '#9a7146'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 260; i++) { const v = R(); g.fillStyle = v < 0.5 ? 'rgba(96,64,34,.28)' : 'rgba(196,156,108,.25)'; g.fillRect(R() * 128, R() * 128, 12 + R() * 50, 1 + R() * 2); } g.clearRect(128, 0, 2, 128);
    g.fillStyle = '#e8ecee'; g.fillRect(0, 128, 128, 128); g.fillStyle = 'rgba(120,132,140,.35)'; g.fillRect(0, 214, 128, 42);
    const bici = (x, y, k, col, lw) => { g.save(); g.translate(x, y); g.scale(k, k); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; for (const u of [-34, 34]) { g.beginPath(); g.arc(u, 14, 21, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(-34, 14); g.lineTo(-14, -18); g.lineTo(22, -18); g.lineTo(0, 14); g.lineTo(-34, 14); g.moveTo(0, 14); g.lineTo(-18, -26); g.moveTo(-26, -27); g.lineTo(-10, -27); g.moveTo(34, 14); g.lineTo(20, -30); g.lineTo(32, -33); g.stroke(); g.restore(); };
    g.fillStyle = '#1d4fa5'; g.beginPath(); g.arc(196, 64, 60, 0, 7); g.fill(); g.strokeStyle = '#f4f4f0'; g.lineWidth = 5; g.beginPath(); g.arc(196, 64, 54, 0, 7); g.stroke(); bici(196, 66, 0.78, '#f6f6f2', 6.5); bici(384, 86, 1.7, 'rgba(246,243,232,1)', 5.6);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = LEG ? 2 : 8; return _caM = new T.MeshLambertMaterial({ map: t, side: T.DoubleSide, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); }
  function ciclaArredo(ch, idx, add) { const L = idx.filter(i => CI[i] && !DUP[i] && !BR[i] && !tnEst(i) && i < RX.length - 1 && CI[i + 1]); if (!L.length) return; const P = [], U = [], LE = [0.01, 0.52, 0.23, 0.98], FE = [0.02, 0.22, 0.23, 0.46], CA = [0.265, 0.505, 0.5, 0.995], BI = [0.53, 0.38, 0.97, 0.97];
    const q4 = (a, b, c, d, r) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); U.push(r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[1], r[2], r[3], r[0], r[3]); };
    const at = (i, o, y, u) => { const [dx, dz] = vDir(i); return [RX[i] - dz * o + dx * (u || 0), y, RZ[i] + dx * o + dz * (u || 0)]; };
    const mare = (i, sd) => [14, 32, 60].some(o => { const p = at(i, sd * o, 0), h = demH(LAT(p[2]), LON(p[0])); return h != null && isSea(p[0], p[2], h); });
    const tipo = (i, sd) => { const w = hwOf(i), p = at(i, sd * (w + 0.6), 0); if (!offRoad(p[0], p[2], 0.35) || onSide(p[0], p[2], 0.7) || nearBuilding(p[0], p[2], 5) < 0.4) return 0; const k = Math.floor(RD[i] / 36), z = Math.min(RX.length - 2, k * 12 + 3); if (mare(z, sd)) return 2; const f = at(i, sd * (w + 7), 0); return terrainY(f[0], f[2]) < RY[i] - 1.7 || hsh(Math.floor(RD[i] / 150) * 1.9 + sd * 2.7) < 0.42 ? 1 : 0; };
    const fetta = M => M.forEach(i => { const j = i + 1, y0 = RY[i], y1 = RY[j]; [-1, 1].forEach(sd => { const t = tipo(i, sd); if (!t) return; const o0 = sd * (hwOf(i) + 0.6), o1 = sd * (hwOf(j) + 0.6), r = t === 1 ? LE : FE, h = t === 1 ? 1.05 : 1.1, s = t === 1 ? 0.06 : 0.03, b = -0.35;
        const A = [[-s, -s], [s, -s], [s, s], [-s, s]].map(([a, u]) => [at(i, o0 + a, y0 + b, u), at(i, o0 + a, y0 + h, u)]); for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; q4(A[k][0], A[m][0], A[m][1], A[k][1], r); }
        (t === 1 ? [[0.42, 0.13], [0.85, 0.13]] : LEG ? [[0.5, 0.05], [1.03, 0.07]] : [[0.22, 0.035], [0.48, 0.035], [0.74, 0.035], [1.03, 0.07]]).forEach(([y, e]) => q4(at(i, o0, y0 + y), at(j, o1, y1 + y), at(j, o1, y1 + y + e), at(i, o0, y0 + y + e), r)); const y = t === 1 ? 0.98 : 1.1, l = t === 1 ? 0.07 : 0.04; q4(at(i, o0 - l, y0 + y), at(j, o1 - l, y1 + y), at(j, o1 + l, y1 + y), at(i, o0 + l, y0 + y), r); });
      if (i % 24 === 0) { const w = hwOf(i) * 0.5, y = RY[i] + 0.062, e = 0.62, a = 0.72; [[w, 1], [-w, -1]].forEach(([o, v]) => q4(at(i, o - e * v, y, -a * v), at(i, o + e * v, y, -a * v), at(i, o + e * v, y, a * v), at(i, o - e * v, y, a * v), BI)); }
      if (i > 2 && (!CI[i - 1] || i % 260 === 0)) { const w = hwOf(i) + 0.55, p = at(i, w, 0); if (offRoad(p[0], p[2], 0.2) && !onSide(p[0], p[2], 0.3)) { q4(at(i, w - 0.03, y0 - 0.3), at(i, w + 0.03, y0 - 0.3), at(i, w + 0.03, y0 + 2.3), at(i, w - 0.03, y0 + 2.3), FE); q4(at(i, w - 0.32, y0 + 1.95, -0.04), at(i, w + 0.32, y0 + 1.95, -0.04), at(i, w + 0.32, y0 + 2.59, -0.04), at(i, w - 0.32, y0 + 2.59, -0.04), CA); } } });
    const fine = () => { if (!P.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); const nn = new Float32Array(P.length); for (let k = 1; k < nn.length; k += 3) nn[k] = 1; g.setAttribute('normal', new T.BufferAttribute(nn, 3)); const m = new T.Mesh(g, caMat()); m.castShadow = true; m.receiveShadow = true; m.userData.own = true; m.userData.muri = 2; add(m); }, F9 = f => { const h = () => { try { const t9 = performance.now(); f(); if (window.__ca) window.__ca.push(performance.now() - t9); } catch (e) { log('3D ciclabile: err ' + e.message); } }; if (ch._dif) ch._dif.push(h); else h(); }; for (let q = 0; q < L.length; q += 14) { const M = L.slice(q, q + 14); F9(() => fetta(M)); } F9(fine); }
  let _stM = null;
  function stMat() { if (_stM) return _stM; const c = document.createElement('canvas'); c.width = 256; c.height = 2048; const g = c.getContext('2d'), R = Math.random; g.fillStyle = '#94836a'; g.fillRect(0, 0, 256, 2048);
    const macchia = (x, y, a, b) => { for (const o of [-2048, 0, 2048]) { g.beginPath(); g.ellipse(x, y + o, a, b, 0, 0, 7); g.fill(); } };
    for (let i = 0; i < 320; i++) { const v = R(); g.fillStyle = v < .5 ? 'rgba(112,96,74,.22)' : 'rgba(178,163,136,.22)'; macchia(R() * 256, R() * 2048, 8 + R() * 30, 20 + R() * 70); }
    [66, 190].forEach(x => { const w = g.createLinearGradient(x - 34, 0, x + 34, 0); w.addColorStop(0, 'rgba(188,174,148,0)'); w.addColorStop(.5, 'rgba(188,174,148,.55)'); w.addColorStop(1, 'rgba(188,174,148,0)'); g.fillStyle = w; g.fillRect(x - 34, 0, 68, 2048); });   // i due solchi delle ruote
    for (let i = 0; i < 50000; i++) { const v = 78 + R() * 125 | 0; g.fillStyle = 'rgba(' + v + ',' + (v * .92 | 0) + ',' + (v * .78 | 0) + ',' + (.25 + R() * .4) + ')'; const q = R() < .06 ? 2 + R() * 2.5 : 1 + R(); g.fillRect(R() * 256, R() * 2048, q * .8, q); }
    const erba = (x, y) => { const l = 24 + R() * 24 | 0; g.fillStyle = 'hsla(' + (62 + R() * 30) + ',' + (32 + R() * 18) + '%,' + l + '%,.8)'; g.fillRect(x, y, 1 + R(), 2 + R() * 6); };
    const onda = (y, k, f) => Math.sin(y / 2048 * 6.2832 * k + f), orlo = (y, f) => 13 + 4 * onda(y, 3, f) + 3 * onda(y, 8, 2 * f) + 2.5 * onda(y, 19, 3 * f); for (let i = 0; i < 17000; i++) { const y = R() * 2048, sx = R() < .5, d = orlo(y, sx ? 1 : 4) * R() * (R() < .25 ? 1.8 : 1.1); erba(sx ? d : 255 - d, y); }   // l'erba entra dai bordi, irregolare
    for (let i = 0; i < 4600; i++) { const y = R() * 2048; if (onda(y, 3, 0) + .8 * onda(y, 7, 2) + .5 * onda(y, 17, 5) < R() * 2 - .6) continue; erba(128 + (R() + R() - 1) * 16, y); }   // ciuffi in mezzo, a tratti
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 0.5); t.anisotropy = Math.min(8, rd.capabilities.getMaxAnisotropy()); t.encoding = T.sRGBEncoding;
    return _stM = new T.MeshStandardMaterial({ map: t, normalMap: normalFrom(c, 3), roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide }); }
  // dove finisce l'asfalto: ghiaia sparsa sugli ultimi metri, niente taglio netto
  let _stG = null; function stGiunti() { if (ROADG.gi) { sc.remove(ROADG.gi); ROADG.gi.geometry.dispose(); ROADG.gi = null; } const P = [], U = []; for (let i = 3; i < RX.length - 4; i++) { if (ST[i] === ST[i - 1] || DUP[i]) continue; const v = ST[i] ? -1 : 1; for (let q = 0; q < 2; q++) { const a = i + v * q, b = a + v; const L = [a, b].map(k => { const [nx, nz] = nor(k), w = hwOf(k); return [-w, w].map(o => [RX[k] + nx * o, RY[k] + 0.052, RZ[k] + nz * o]); });
      P.push(...L[0][0], ...L[1][0], ...L[1][1], ...L[0][0], ...L[1][1], ...L[0][1]); U.push(0, q / 2, 0, (q + 1) / 2, 1, (q + 1) / 2, 0, q / 2, 1, (q + 1) / 2, 1, q / 2); } }
    if (!P.length) return; if (!_stG) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); for (let i = 0; i < 15000; i++) { const y = Math.pow(Math.random(), 2.2) * 250, v = 120 + Math.random() * 70 | 0, q = 1.5 + Math.random() * 2.5; g.fillStyle = 'rgba(' + v + ',' + (v * .9 | 0) + ',' + (v * .74 | 0) + ',.9)'; g.fillRect(Math.random() * 256, y, q, q); }
      const t = new T.CanvasTexture(c); t.flipY = false; t.encoding = T.sRGBEncoding; t.anisotropy = 4; _stG = new T.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2.3, polygonOffsetUnits: -2.3 }); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); const N = new Float32Array(P.length); for (let k = 1; k < N.length; k += 3) N[k] = 1; g.setAttribute('normal', new T.BufferAttribute(N, 3)); ROADG.gi = new T.Mesh(g, _stG); ROADG.gi.frustumCulled = false; ROADG.gi.receiveShadow = true; sc.add(ROADG.gi); }
  let hwB = false; function hwGo() { if (hwB) { clearTimeout(hwT); hwT = setTimeout(hwGo, 200); return; } hwB = true; hwApply().catch(e => log('3D larghezza strada: ' + e.message)).finally(() => { hwB = false; }); }
  async function hwApply() { const stC = stCalc(), N = RX.length, A = new Float32Array(N), C = new Float32Array(N), B = new Float32Array(N); let last = -99, lv = ROAD_W;
    for (let i = 0; i < N; i++) { if (i % 500 === 499) await yld(); if (HT[i] !== undefined) { lv = HT[i]; last = i; } let v = i - last < 40 ? lv : ROAD_W; if (HT[i] === undefined && i - last >= 40) for (let k = 1; k < 40 && i + k < N; k++) if (HT[i + k] !== undefined) { v = HT[i + k]; break; }
      const a = Math.max(0, i - 170), b = Math.min(N - 1, i + 170); if (v > 6.5 && Math.abs(RY[b] - RY[a]) / ((b - a) * 3) > 0.04) v = 6.5;   // salite vere: anche le statali sono strette
      if (v > 7.5 && urbanAt(RX[i], RZ[i])) v = 7.5; if (ST[i]) v = ROAD_W; if (CI[i]) v = 3.6; else if (v < 4.5) v = ROAD_W; A[i] = v / 2;
      let c = HB[i] === undefined ? 9 : HB[i]; if (ZP.on && i < ZP.i0 + 210) c = 0; C[i] = Math.max(ROAD_W / 2, c); }
    for (let i = 0; i < N; i++) { if (i % 300 === 299) await yld(); const L = []; for (let k = Math.max(0, i - 12); k <= Math.min(N - 1, i + 12); k += 2) L.push(A[k]); L.sort((p, q) => p - q); let c = 9; for (let k = Math.max(0, i - 8); k <= Math.min(N - 1, i + 8); k++) c = Math.min(c, C[k]); B[i] = Math.min(L[L.length >> 1], c); }   // via i cambi di un attimo, poi raccordo dolce
    let mv = 0; const ck = new Set(), gp = new Set(); let S = 0, n = 0; for (let k = 0; k <= Math.min(N - 1, 8); k++) { S += B[k]; n++; }
    for (let i = 0; i < N; i++) { const v = S / n; if (Math.abs(v - hwOf(i)) > 0.08) { mv++; ck.add(Math.floor(RX[i] / CH) + ',' + Math.floor(RZ[i] / CH)); gp.add(Math.floor(i / GP)); } HW[i] = v; if (i + 9 < N) { S += B[i + 9]; n++; } if (i - 8 >= 0) { S -= B[i - 8]; n--; } }
    stC.forEach(k => { ck.add(k); mv++; }); if (!mv) return; if (stC.size) stIndice(); if (ROADG.geo) { roadFill(); ROADG.geo.attributes.position.needsUpdate = true; ROADG.st.forEach(([g, p, sd]) => { stripFill(p, sd); g.attributes.position.needsUpdate = true; }); stGiunti(); }
    ck.forEach(k => pzS.add(k)); pzRun(); POLE_C.clear(); if (gJob && gp.has(gJob.p)) gJob = null; gp.forEach(p => { const im = grassP.get(p); if (im) { sc.remove(im); im.dispose && im.dispose(); } grassP.delete(p); });
    if (JX.c.length || JX.rings.length) jxSoon(); if (SEG.sem.length || SEG.fuel.length || NV.ft.length || NV.sm.length || NV.ca.length || PIAZP.length) segSoon(); if (BR.some(Boolean)) { clearTimeout(BRG.t); BRG.t = setTimeout(brBuild, 300); }
    log('3D: larghezza della strada secondo il tipo (da ' + (2 * B.reduce((p, q) => Math.min(p, q), 99)).toFixed(1) + ' a ' + (2 * B.reduce((p, q) => Math.max(p, q), 0)).toFixed(1) + ' m)'); }
  function buildRoad() {
    const AH = LEG ? 1024 : 2048, c = document.createElement('canvas'); c.width = 256; c.height = AH; const g = c.getContext('2d'), RR = Math.random;
    g.fillStyle = '#5d5f60'; g.fillRect(0, 0, 256, AH); const giro = f => { for (const o of [-AH, 0, AH]) f(o); };
    for (let i = 0; i < AH / 14; i++) { const v = 78 + RR() * 38 | 0, x = RR() * 256, y = RR() * AH, a = 12 + RR() * 40, b = 40 + RR() * 130; g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 3) + ',.16)'; giro(o => { g.beginPath(); g.ellipse(x, y + o, a, b, 0, 0, 7); g.fill(); }); }
    [70, 186].forEach(x => { const gr = g.createLinearGradient(x - 34, 0, x + 34, 0); gr.addColorStop(0, 'rgba(38,39,41,0)'); gr.addColorStop(.5, 'rgba(38,39,41,.22)'); gr.addColorStop(1, 'rgba(38,39,41,0)'); g.fillStyle = gr; g.fillRect(x - 34, 0, 68, AH); });
    for (let i = 0; i < AH * 16; i++) { const v = 66 + RR() * 82 | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 4) + ',' + (.14 + RR() * .24) + ')'; g.fillRect(RR() * 256, RR() * AH, 1 + RR(), 1 + RR()); }
    g.fillStyle = 'rgba(60,61,63,.4)'; g.fillRect(150, AH * .18, 58, AH * .13); g.strokeStyle = 'rgba(44,45,47,.4)'; g.lineWidth = 2; g.strokeRect(150, AH * .18, 58, AH * .13);
    g.lineCap = 'round'; for (let i = 0; i < AH / 700; i++) { let x = 30 + RR() * 196, y = RR() * AH * .85; g.strokeStyle = 'rgba(52,53,56,.42)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 11; k++) { x += (RR() - .5) * 12; y += 9 + RR() * 16; g.lineTo(x, y); } g.stroke(); }
    const line = (x0, w, y0, y1) => { for (let y = y0; y < y1; y += 2) { g.fillStyle = 'rgba(240,239,230,' + (.66 + RR() * .3) + ')'; g.fillRect(x0 + RR() * .8, y, w, 2); } for (let i = 0; i < (y1 - y0) / 7; i++) { g.fillStyle = 'rgba(93,95,96,.7)'; g.fillRect(x0 + RR() * w, y0 + RR() * (y1 - y0), 2, 2 + RR() * 3); } };
    line(10, 7, 0, AH); line(239, 7, 0, AH); for (let y = 0; y < AH; y += 1024) line(124, 7, y, y + 440);
    for (let i = 0; i < AH * 1.5; i++) { const q = RR() * RR() * 10, y = RR() * AH, v = 120 + RR() * 55 | 0; g.fillStyle = 'rgba(' + v + ',' + (v * .92 | 0) + ',' + (v * .78 | 0) + ',.75)'; g.fillRect(RR() < .5 ? q : 254 - q, y, 1.5 + RR() * 2.5, 2 + RR() * 5); }
    const tex = new T.CanvasTexture(c); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(1, 1024 / AH); tex.anisotropy = Math.min(8, rd.capabilities.getMaxAnisotropy()); tex.encoding = T.sRGBEncoding;
    // 6 punti per sezione: righe ai bordi e in mezzo sempre della stessa misura, si allarga solo l'asfalto
    const n = RX.length, pos = new Float32Array(n * 6 * 3), uv = new Float32Array(n * 6 * 2), idx = [];
    for (let i = 0; i < n; i++) { uv.set([0, RD[i] / 9, 0.08, RD[i] / 9, 0.46, RD[i] / 9, 0.54, RD[i] / 9, 0.92, RD[i] / 9, 1, RD[i] / 9], i * 12);
      if (i < n - 1 && !(DUP[i] && DUP[i + 1])) for (let c = 0; c < 5; c++) { const k = i * 6 + c; idx.push(k, k + 6, k + 1, k + 1, k + 6, k + 7); } }
    ROADG.pos = pos; ROADG.st = []; roadFill();
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); ROADG.geo = geo;
    const m = new T.Mesh(geo, new (L2 ? T.MeshLambertMaterial : T.MeshStandardMaterial)({ map: tex, ...(L2 ? {} : { normalMap: normalFrom(c, 3.5), roughness: 0.86, metalness: 0 }), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide }));
    m.frustumCulled = false; m.receiveShadow = true; sc.add(m); ROADG.mesh = m; if (ST.length) { stIndice(); stGiunti(); }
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
        s.fragmentShader = 'uniform float uAlt; uniform sampler2D dTex; varying vec3 vWp;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float n1 = texture2D(dTex, vWp.xz * 0.31).r, n2 = texture2D(dTex, vWp.xz * 0.05).g; '+(L2?'diffuseColor.rgb = mix(vec3(0.122, 0.27, 0.042), vec3(0.175, 0.255, 0.075), smoothstep(1700.0, 2300.0, vWp.y + uAlt)), diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.31, 0.19), smoothstep(2500.0, 2800.0, vWp.y + uAlt)), diffuseColor.rgb = diffuseColor.rgb * (0.86 + 0.28 * n1);':'')+' { float bg = 0.13 + (n2 - 0.5) * 0.55 + (n1 - 0.5) * 0.30; float gh = 1.0 - smoothstep(bg - 0.03, bg + 0.05, vUv.x); diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.22 * (1.0 - smoothstep(bg, bg + 0.22, vUv.x))), vec3(0.37, 0.33, 0.265) * (0.45 + 1.05 * n1), gh * 0.92); } float sn = smoothstep('+(CT.estate?'2900.0, 3300.0':'1950.0, 2550.0')+', vWp.y + uAlt + (n2 - 0.5) * 260.0) * (0.55 + 0.45 * smoothstep(0.05, 0.7, vUv.x)) * smoothstep(0.25, 0.55, n1 + 0.35);\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.99) * (0.8 + 0.2 * n1), clamp(sn * 1.3, 0.0, 0.97)); }'); };
      gmat.customProgramCacheKey = () => 'bordoNeve' + CT.liv + CT.estate;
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
      fragmentShader: '#include <common>\n#include <logdepthbuf_pars_fragment>\nuniform vec3 sunDir; uniform float time; varying vec3 vD;\nfloat h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}\nfloat fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n2(p);p*=2.03;a*=.5;}return v;}\nvoid main(){\n#include <logdepthbuf_fragment>\n vec3 d=normalize(vD); float y=max(d.y,0.); vec3 zen='+(L1?'vec3(.13,.45,.88)':'vec3(.17,.40,.74)')+', hor='+(L1?'vec3(.72,.87,.98)':'vec3(.80,.866,.93)')+'; vec3 col=mix(hor,zen,pow(y,.5)); float s=max(dot(d,sunDir),0.); col=mix(col,vec3(.93,.93,.90),(1.-smoothstep(0.,.20,y))*(.30+.35*s*s)); col+=vec3(1.,.86,.62)*pow(s,8.)*.22+vec3(1.,.96,.88)*pow(s,700.)*1.5;\n if(d.y>.005){ vec2 uv=d.xz/(d.y+.1)*1.4+vec2(time*.003,0.); float c='+(L2?'smoothstep(.54,.60,fb(uv*.8))':'smoothstep(.5,.8,fb(uv))')+'*smoothstep(0.,.2,d.y); vec3 cc=mix(vec3(.74,.77,.82),vec3(1.),smoothstep(.45,.85,fb(uv*1.7+3.)))*(.95+.12*s); col=mix(col,cc,c*.9);} if(d.y<0.) col=hor;\n gl_FragColor=linearToOutputTexel(vec4(pow(col,vec3(2.2)),1.));}'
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
      let q = 0; while (q < C.length - 2 && hh > C[q + 1][0]) q++; const t = Math.max(0, Math.min(1, (hh - C[q][0]) / (C[q + 1][0] - C[q][0]))); cc.copy(C[q][1]).lerp(C[q + 1][1], t); if (L2 && !sea) { const hx = demH(LAT(z), LON(x + SP), Z9), hz = demH(LAT(z + SP), LON(x), Z9), sl = hx == null || hz == null ? 0 : Math.hypot(hx - hh, hz - hh) / SP; cc.set(hh > 3050 ? '#eef3fa' : hh > 2550 ? '#a39a8c' : sl > 0.5 && hh > 1500 ? '#968c7e' : hh > 1900 ? '#8ba64a' : hh > 420 && (sl > 0.13 || hh > 900) ? '#3f7236' : hh > 260 && sl > 0.05 ? '#6f9c42' : '#9dbb58'); } else if (CT.estate && hh > 2500 && hh < 3000) cc.set('#9a9894'); col.set([cc.r, cc.g, cc.b], k * 3); }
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
  let LEG = false, MIN = false; const LP = { pr: 0.75, min: 0.5, det: 420, alb: 1100, vista: 2300, erba: 0, ombre: 0, fx: 0, vic: 450, fine: 28, medio: 60, base: 1e9, cose: 1e9 }, LP0 = Object.assign({}, LP);
  // 29/12/2026 (Max, tablet OT5 e PC di papà): livello Minimo. Mondo tenuto fino a 1,5 km invece di 3,2 (meno memoria), foto del terreno a metà, case senza particolari, niente pubblico, bordi non lisciati.
  // La strada, le quote, i monumenti e i cartelli restano. I 20 disegni al secondo li decide pedala.html.
  const LP1 = { pr: 0.6, min: 0.45, det: 110, alb: 450, vista: 1500, vic: 260, fine: 0, medio: 14, base: 90, cose: 750 };
  C3.livello = q => { if (q !== undefined) { const era = MIN; MIN = q === 'minimo'; LEG = MIN || q === 'leggero'; Object.assign(LP, LP0, MIN ? LP1 : {}); if (era && !MIN && C3.ready) rifaiVicini(); if (sun) sun.castShadow = !LEG || !!LP.ombre; if (LEG && !LP.erba) { gJob = null; grassP.forEach(im => { if (im) { sc.remove(im); im.dispose(); } }); grassP.clear(); }
      if (rd) { FX.pr = LEG ? LP.pr : Math.min(1.3, devicePixelRatio || 1); rd.setPixelRatio(FX.pr); if (FX.comp && FX.comp.setPixelRatio) FX.comp.setPixelRatio(FX.pr); } if (rd && !LEG) figoFX(); FX.cw = 0; FX.ft = 0; FX.fc = 0; lodT = 0; } return MIN ? 'minimo' : LEG ? 'leggero' : 'pieno'; };
  C3.LP = LP;
  function rifaiVicini() { [...chunks.keys()].forEach(k => { if (k.endsWith('…')) vtRedo.add(k.slice(0, -1)); else if (chunks.get(k).near) dropChunk(k); }); plan(true); }   // dal Minimo agli altri livelli: si rifanno i pezzi con tutti i particolari
  const J3 = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/';
  const hsh = n => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
  function loadJS(u) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = u; s.onload = res; s.onerror = () => rej(new Error('non carico ' + u)); document.head.appendChild(s); }); }
  // librerie degli effetti: scaricate solo quando si usa il 3D
  async function figoFX() { if (FX.car) return; FX.car = 1;
    try {
      for (const f of ['shaders/CopyShader.js', 'postprocessing/EffectComposer.js', 'postprocessing/ShaderPass.js', 'postprocessing/RenderPass.js', 'shaders/LuminosityHighPassShader.js', 'postprocessing/UnrealBloomPass.js', 'shaders/GammaCorrectionShader.js']) await loadJS(J3 + f);
      const r = cv.getBoundingClientRect(), pr = rd.getPixelRatio(), W = Math.max(2, r.width * pr | 0), H = Math.max(2, r.height * pr | 0);
      const rt = rd.capabilities.isWebGL2 ? new T.WebGLMultisampleRenderTarget(W, H, { format: T.RGBAFormat, samples: 4, stencilBuffer: L2 }) : new T.WebGLRenderTarget(W, H, { format: T.RGBAFormat });
      const comp = new T.EffectComposer(rd, rt);
      const p1 = new T.RenderPass(sH, cam), p2 = new T.RenderPass(sc, cam); p2.clear = false; p2.clearDepth = true;
      const bloom = new T.UnrealBloomPass(new T.Vector2(W, H), 0.3, 0.5, 0.82);
      if (L2) { const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w / 2, h / 2); }
      const grade = new T.ShaderPass({ uniforms: { tDiffuse: { value: null }, sat: { value: L1 ? 1.13 : 1.08 }, vig: { value: L1 ? 0.12 : 0.30 } },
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
  function loTrunk() { return _loGeo.tr || (_loGeo.tr = new T.CylinderGeometry(0.15, 0.2, 1, 3, 1, true)); }
  function loGeo(k) { const s = k === 'con' ? 'cone' : 'sphere'; return _loGeo[s] || (_loGeo[s] = s === 'cone' ? new T.ConeGeometry(0.75, 1, 7, 1) : new T.IcosahedronGeometry(0.85, 1)); }
  function figoLOD() {
    if (!FX.fr) { FX.fr = new T.Frustum(); FX.pm = new T.Matrix4(); }
    cam.updateMatrixWorld(); FX.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); FX.fr.setFromProjectionMatrix(FX.pm);
    const now = performance.now(), doLod = now - lodT > 400; if (doLod) lodT = now;
    chunks.forEach(ch => { if (!ch.grp) return; if (!ch.box) ch.box = new T.Box3(new T.Vector3(ch.ci * CH, -1e4, ch.cj * CH), new T.Vector3(ch.ci * CH + CH, 1e4, ch.cj * CH + CH));
      const d = Math.hypot((ch.ci + 0.5) * CH - cam.position.x, (ch.cj + 0.5) * CH - cam.position.z);
      ch.grp.visible = d < (LEG ? LP.vic : 450) || ((!LEG || d < LP.vista) && FX.fr.intersectsBox(ch.box));
      if (doLod && ch.figoObjs) ch.figoObjs.forEach(o => { if (o.userData.muri) o.visible = d < (MIN ? 500 : LEG ? 750 : 1100); }); if (doLod && ch.decoObjs) { const near = d < (LEG ? LP.det : 420), sh = d < 300; ch.decoObjs.forEach(o => { if (MIN && d > LP.cose) { if (o.visible) { o.visible = false; o.userData.mv = 1; } return; } if (o.userData.mv) { o.userData.mv = 0; o.visible = true; } if (o.userData.hi) { o.visible = near; o.castShadow = sh; } else if (o.userData.lo) o.visible = !near && (!LEG || d < LP.alb); else if (o.userData.tl) o.visible = !near && d < Math.min(LP.alb, 800); else if (o.userData.fine) { const b = o.geometry.boundingSphere; o.visible = Math.hypot(b.center.x - cam.position.x, b.center.z - cam.position.z) - b.radius < (LEG ? LP.fine : 55); } else if (o.userData.medio) { const b = o.geometry.boundingSphere; o.visible = Math.hypot(b.center.x - cam.position.x, b.center.z - cam.position.z) - b.radius < (LEG ? LP.medio : 95); } else if (o.userData.base) { const b = o.geometry.boundingSphere; o.visible = !MIN || Math.hypot(b.center.x - cam.position.x, b.center.z - cam.position.z) - b.radius < LP.base; } }); } });
  }
  function figoPerf() { FX.fc = (FX.fc || 0) + 1; const now = performance.now(); if (!FX.ft) { FX.ft = now; FX.pr = rd.getPixelRatio(); return; }
    if (now - FX.ft < 2500) return; const fps = FX.fc * 1000 / (now - FX.ft); FX.fc = 0; FX.ft = now; FX.fps = Math.round(fps);
    let pr = FX.pr; const max = Math.min(1.3, devicePixelRatio || 1); if (MIN) { if (fps < 14 && pr > LP.min) pr = Math.max(LP.min, pr - 0.05); else if (fps > 18 && pr < LP.pr) pr = Math.min(LP.pr, pr + 0.05); } else if (LEG) { if (fps < 27 && pr > LP.min) pr = Math.max(LP.min, pr - 0.05); else if (fps > 50 && pr < LP.pr) pr = Math.min(LP.pr, pr + 0.05); } else if (fps < 50 && pr > 1) pr = Math.max(1, pr - 0.1); else if (fps > 58.5 && pr < max) pr = Math.min(max, pr + 0.1);
    if (Math.abs(pr - FX.pr) > 0.01) { FX.pr = pr; rd.setPixelRatio(pr); if (FX.comp && FX.comp.setPixelRatio) FX.comp.setPixelRatio(pr); FX.cw = 0; } }
  C3.perf = () => ({ fps: FX.fps, risoluzione: FX.pr });
  let geT = 0;
  function figoRender() { if (L2) { appareTick(); const t = performance.now(); if (t - geT > 250) { geT = t; geTick(); } }
    FX.time.value = (performance.now() - FX.t0) / 1000; figoLOD(); figoPerf();
    if (FX.comp && FX.on !== false && (!LEG || LP.fx)) { const r = cv.getBoundingClientRect(); if (r.width && (r.width !== FX.cw || r.height !== FX.ch)) { FX.cw = r.width; FX.ch = r.height; FX.comp.setSize(r.width, r.height); } FX.comp.render(); }
    else { rd.clear(); rd.render(sH, cam); rd.clearDepth(); rd.render(sc, cam); }
  }
  // ---------- erba 3D: ciuffi istanziati vicino alla strada, mossi dal vento ----------
  let grassMat = null, grassGeo = null; const grassP = new Map(); const GP = 10;
  function grassMaterial() { if (grassMat) return grassMat;
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    for (let i = 0; i < 300; i++) { const x = Math.random() * 256, h = 45 + Math.random() * 80, w = 1.5 + Math.random() * 2.5, bend = (Math.random() - .5) * 30;
      g.fillStyle = 'hsl(' + (72 + Math.random() * 30) + ',' + (40 + Math.random() * 20) + '%,' + ((L2 ? 46 : 32) + Math.random() * (L2 ? 16 : 30)) + '%)';
      g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x + bend * .3, 128 - h * .6, x + bend, 128 - h); g.quadraticCurveTo(x + bend * .3 + w * .3, 128 - h * .6, x + w, 128); g.fill(); }
    g.globalCompositeOperation = 'source-atop'; const gr = g.createLinearGradient(0, 128, 0, 40); gr.addColorStop(0, L2 ? 'rgba(96,140,56,.75)' : 'rgba(10,20,0,.55)'); gr.addColorStop(1, 'rgba(10,20,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    grassMat = new T.MeshLambertMaterial({ map: t, alphaTest: 0.45, side: T.DoubleSide });
    grassMat.onBeforeCompile = sh => { sh.uniforms.time = FX.time; if (L1) sh.fragmentShader = sh.fragmentShader.replace(/\(\s*gl_FrontFacing\s*\)\s*\?/g, '( true ) ?'); sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float ph = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.27;\n transformed.x += sin(time * 1.9 + ph) * 0.09 * uv.y * uv.y; transformed.z += cos(time * 1.4 + ph) * 0.05 * uv.y * uv.y;\n#endif'); };
    grassMat.customProgramCacheKey = () => 'erbaFigo' + CT.liv;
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
    while (J.i < J.i1) { const i = J.i; if (DUP[i] || BR[i] || tnEst(i)) { J.i++; continue; } let dx = RX[i + 1] - RX[i], dz = RZ[i + 1] - RZ[i]; const Ls = Math.hypot(dx, dz) || 1; dx /= Ls; dz /= Ls;
      for (let k = 0; k < 150; k++) { const sd = rnd() < 0.5 ? -1 : 1, u = rnd(), off = hwOf(i) + 0.2 + Math.pow(rnd(), 1.7) * 17;
        const x = RX[i] + dx * u * Ls - dz * sd * off, z = RZ[i] + dz * u * Ls + dx * sd * off;
        if (urbanAt(x, z) || piazOn(x, z) || pzH.size && pkOn(x, z)) continue;
        if (townSide(i, sd) && off < hwOf(i) + 2.6) continue; if (off > hwOf(i) + 1 && MUR.has(i * 2 + (sd > 0 ? 1 : 0))) continue;
        const nr = nearRoad(x, z, 8); if (nr && nr.r < nr.w + 0.15) continue; if (onSide(x, z, 0.2)) continue;
        if (nearBuilding(x, z, 4) < 1.2) continue; const h = demH(LAT(z), LON(x)); if (h != null && h < 0.3) continue;
        if (RY[i] + e0 < (CT.estate ? 2600 : 2080) + rnd() * 200) L.push([x, stripY(i, off, x, z), z, rnd() * 6.283, 0.55 + rnd() * 0.6, rnd()]); }
      J.i++; if (performance.now() - t0 > budget) return false; }
    return true; }
  function grassMesh(L) { if (!L.length) return null;
    const im = new T.InstancedMesh(grassGeometry(), grassMaterial(), L.length), m = new T.Matrix4(), q = new T.Quaternion(), col = new T.Color(), ax = new T.Vector3(0, 1, 0);
    L.forEach((g, k) => { q.setFromAxisAngle(ax, g[3]); m.compose(new T.Vector3(g[0], g[1] - 0.03, g[2]), q, new T.Vector3(g[4], g[4] * (0.8 + g[5] * 0.6), g[4])); im.setMatrixAt(k, m);
      if (L2) col.setHSL(0.19 + g[5] * 0.05, 0.45, 0.86 + g[5] * 0.10); else col.setHSL(0.14 + g[5] * 0.08, 0.32, 0.52 + g[5] * 0.16); im.setColorAt(k, col); });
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
  function offRoad(x, z, m) { if (m >= 0.7 && ovOn(x, z, 0.5)) return false; const nr = nearRoad(x, z, 5.6 + m + 3); return !nr || nr.r > nr.w + m; }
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
      sh.vertexShader = 'varying vec3 vWp; varying vec3 vNw;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vNw = normal; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      if (L2) { sh.fragmentShader = 'uniform sampler2D dTex; uniform float uAlt; uniform float uUrb; varying vec3 vWp; varying vec3 vNw;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float dd = length(vWp - cameraPosition); vec3 d1 = texture2D(dTex, vWp.xz * 0.37).rgb, d2 = texture2D(dTex, vWp.xz * 0.021).rgb, d3 = texture2D(dTex, vWp.xz * 0.0043).rgb; float n = (d2.r + d3.r - 1.04) * 1.6;\n diffuseColor.rgb *= 0.94 + 0.12 * step(0.52, d2.g) + (d1.r - 0.52) * 0.35 * clamp(1.0 - dd / 70.0, 0.0, 1.0);\n float up = abs(normalize(vNw).y) + n * 0.10; float alt = vWp.y + uAlt; float rt = mix(0.70, 0.83, smoothstep(1500.0, 2500.0, alt)); float rock = 1.0 - smoothstep(rt - 0.012, rt + 0.012, up); float str = clamp(smoothstep(-0.10, -0.06, n) * 0.55 + smoothstep(0.16, 0.20, n) * 0.45 + (vNw.x > 0.0 ? 0.25 : 0.0), 0.0, 1.0);\n vec3 rc = mix(vec3(0.27, 0.235, 0.20), vec3(0.43, 0.385, 0.32), str) * (0.90 + 0.18 * smoothstep(0.30, 0.55, abs(fract(vWp.y * 0.035 + n * 2.2) * 2.0 - 1.0))); diffuseColor.rgb = mix(diffuseColor.rgb, rc, rock);\n float gh = smoothstep(2550.0, 2850.0, alt + n * 220.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.39, 0.33), gh * 0.55 * (1.0 - rock));\n float ch = smoothstep(2700.0, 3300.0, alt); float sn = smoothstep(0.0, 0.03, n + ch * 0.9 - 0.36) * step(2700.0, alt + n * 60.0) * smoothstep(0.50, 0.58, up);\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.94, 1.0), sn); }'); sh.uniforms.uAlt = SNOW; return; }
      sh.fragmentShader = 'uniform sampler2D dTex; uniform float uAlt; uniform float uUrb; varying vec3 vWp;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float dd = length(vWp - cameraPosition); float fd = clamp(1.0 - dd / 500.0, 0.0, 1.0);\n vec3 pc = diffuseColor.rgb; float pl = dot(pc, vec3(0.2126, 0.7152, 0.0722)); vec3 pb = mix(vec3(0.150, 0.190, 0.070), vec3(0.215, 0.200, 0.170), uUrb); float pe = mix(0.05, 0.10, uUrb);\n vec3 ph = (pc + pb * pe / 0.18) / (pl + pe); float pt = 0.105 + 0.25 * pl / (pl + 0.22); pt = mix(pt, mix(0.175, 0.20, uUrb), 0.45 * clamp(1.0 - dd / 160.0, 0.0, 1.0));\n diffuseColor.rgb = mix(pc, ph * pt, mix(0.55, 1.0, clamp(1.0 - (dd - 400.0) / 1600.0, 0.0, 1.0)));\n vec3 d1 = texture2D(dTex, vWp.xz * 0.37).rgb, d2 = texture2D(dTex, vWp.xz * 0.043).rgb;\n diffuseColor.rgb *= mix(vec3(1.0), (d1 * 0.55 + d2 * 0.45) * 1.92, 0.25 + 0.5 * fd);\n vec3 fn = normalize(cross(dFdx(vWp), dFdy(vWp))); float rock = smoothstep(0.82, 0.62, abs(fn.y));\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.39, 0.34) * d1 * 1.92, rock * 0.7);\n float alt = vWp.y + uAlt; float nz = (d2.r - 0.5) * 300.0 + (d1.g - 0.5) * 80.0; float sn = smoothstep('+(CT.estate?'2700.0, 3300.0':'1950.0, 2750.0')+', alt + nz) * smoothstep(0.3, 0.72, abs(fn.y));\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.98) * (0.78 + 0.22 * d1.r), clamp(sn * 1.2, 0.0, 0.96)); }'); sh.uniforms.uAlt = SNOW; };
    mat.customProgramCacheKey = () => 'terraFigo' + CT.liv + CT.estate; }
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
  function townSide(i, sd) { if (ST[i] || CI[i]) return false; const key = i * 2 + (sd > 0 ? 1 : 0); if (townC.has(key)) return townC.get(key);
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
    ch.grp.children.forEach(o => { if (!o.userData.posts) return; const z0m = new T.Matrix4().makeScale(0, 0, 0); let upd = false; o.userData.posts.forEach((p, k) => { if (ST[p[3]] || CI[p[3]] || townSide(p[3], p[4]) || onSide(p[0], p[2], 0.4)) { o.setMatrixAt(k, z0m); upd = true; } }); if (upd) o.instanceMatrix.needsUpdate = true; });
    const dif = f => { if (ch._dif) ch._dif.push(f); else f(); };
    dif(() => { try { srChunk(ch, o => { ch.grp.add(o); ch.figoObjs.push(o); }); } catch (e) { log('3D strade laterali: ' + e.message); } });
    if (RL.L.length) dif(() => { try { rlChunk(ch, o => { ch.grp.add(o); ch.figoObjs.push(o); }); } catch (e) { log('3D ferrovie: ' + e.message); } });
    if (CV.n) dif(() => { try { cvChunk(ch, o => { ch.grp.add(o); ch.figoObjs.push(o); }); } catch (e) { log('3D canali: ' + e.message); } });
    if (!idx.length) return; let w = ROAD_W / 2; const S = shared(), add = o => { ch.grp.add(o); ch.figoObjs.push(o); };
    const walk = [], lamps = [], bushes = [], fposts = [], rails = [];
    const dirAt = i => { const a = Math.max(0, i - 2), b = Math.min(RX.length - 1, i + 2); let dx = RX[b] - RX[a], dz = RZ[b] - RZ[a]; const L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };
    idx.forEach(i => { if (DUP[i] || BR[i] || tnEst(i)) return; w = hwOf(i); const w1 = hwOf(i + 1), [dx, dz] = dirAt(i), nx = -dz, nz = dx;
      [-1, 1].forEach(sd => { const P = (off, u) => [RX[i] + nx * sd * off + dx * (u || 0), RZ[i] + nz * sd * off + dz * (u || 0)];
        if (townSide(i, sd)) {
          if (i + 1 < RX.length && !zpPark(i, sd) && offRoad(RX[i] + nx * sd * (w + 0.9), RZ[i] + nz * sd * (w + 0.9), 0.3) && !onSide(RX[i] + nx * sd * (w + 0.9), RZ[i] + nz * sd * (w + 0.9), 1.0)) { const [ex, ez] = dirAt(i + 1), mx = -ez, mz = ex, y0 = RY[i] + 0.04, y1 = RY[i + 1] + 0.04, a0 = [RX[i] + nx * sd * w, RZ[i] + nz * sd * w], a1 = [RX[i + 1] + mx * sd * w1, RZ[i + 1] + mz * sd * w1], b0 = [RX[i] + nx * sd * (w + 1.8), RZ[i] + nz * sd * (w + 1.8)], b1 = [RX[i + 1] + mx * sd * (w1 + 1.8), RZ[i + 1] + mz * sd * (w1 + 1.8)];
            if (!L2 || ![[a0, -0.35], [a1, -0.35], [b0, 0.1], [b1, 0.1], [[(b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2], 0.1]].some(([p, m]) => !offRoad(p[0], p[1], m))) walk.push([a0, a1, b1, b0, y0, y1, RD[i]]); }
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
    dif(() => { try { vitaChunk(ch, idx, add); } catch (e) { log('3D vita: ' + e.message); } });
    dif(() => { try { varieta(ch, idx, add); } catch (e) { log('3D varietà: ' + e.message); } });
    dif(() => { try { muri(ch, idx, add); } catch (e) { log('3D muri: err ' + e.message); } }); dif(() => { try { ciclaArredo(ch, idx, add); } catch (e) { log('3D ciclabile: err ' + e.message); } }); dif(() => { try { animali(ch, idx, add); } catch (e) { log('3D animali: ' + e.message); } });
    SIGNS.filter(s => idx.includes(s.i) && !ST[s.i] && !CI[s.i] && !(PM.L.length && pmOn(RX[s.i], RZ[s.i])) && !rlOn(RX[s.i], RZ[s.i], 4)).forEach(s => { const i = s.i; w = hwOf(i); const [dx, dz] = dirAt(i), x = RX[i] - dz * (w + 1.0), z = RZ[i] + dx * (w + 1.0), y = RY[i]; if (!offRoad(x, z, 0.6)) return;
      const po = new T.Mesh(S.spole, S.grey); po.position.set(x, y + 1.2, z); po.castShadow = true; add(po);
      const pl = new T.Mesh(S.plate, new T.MeshLambertMaterial({ map: signTex(s.right), alphaTest: 0.5, side: T.DoubleSide })); { const yw = Math.atan2(-dx, -dz); pl.position.set(x + Math.sin(yw) * 0.06, y + 2.25, z + Math.cos(yw) * 0.06); pl.rotation.y = yw; } pl.castShadow = true; add(pl); });
  }
  let _muM = null; const MUR = new Set();
  function muMat() { if (_muM) return _muM; const c = document.createElement('canvas'), Q = MIN ? 256 : 512; c.width = c.height = Q; const g = c.getContext('2d'), R = Math.random; g.scale(Q / 512, Q / 512); g.fillStyle = '#5d564a'; g.fillRect(0, 0, 512, 212);
    for (let y = 0; y < 208; ) { const h = 20 + R() * 14; let x = -R() * 40; while (x < 512) { const w = 24 + R() * 46, k = R(), q = 128 + R() * 52 | 0, col = k < .14 ? [q - 16, q - 6, q - 38] : k < .4 ? [q, q - 9, q - 26] : [q, q - 4, q - 13]; const pz = xx => { g.fillStyle = 'rgb(' + col + ')'; g.beginPath(); const j = 3; g.moveTo(xx + j, y + 2); g.lineTo(xx + w - 5, y + 1 + R() * 3); g.lineTo(xx + w - 2, y + h - 5); g.lineTo(xx + w - 7, y + h - 2); g.lineTo(xx + 3, y + h - 2 - R() * 3); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,248,226,.24)'; g.fillRect(xx + 5, y + 3, w - 13, 3); g.fillStyle = 'rgba(30,24,16,.25)'; g.fillRect(xx + 5, y + h - 7, w - 12, 4); }; pz(x); if (x + w > 512) pz(x - 512); x += w; } y += h; }
    g.save(); g.beginPath(); g.rect(0, 212, 512, 200); g.clip(); g.fillStyle = '#8d8474'; g.fillRect(0, 212, 512, 200); for (let i = 0; i < 150; i++) { const x = R() * 512, y = 206 + R() * 206, w = 26 + R() * 90, h = 8 + R() * 26, v = 104 + R() * 66 | 0; for (const o of [-512, 0, 512]) { g.fillStyle = 'rgba(' + v + ',' + (v - 9) + ',' + (v - 24) + ',.85)'; g.beginPath(); g.moveTo(x + o, y); g.lineTo(x + w + o, y - 6); g.lineTo(x + w * .86 + o, y + h); g.lineTo(x + w * .1 + o, y + h * .8); g.closePath(); g.fill(); g.fillStyle = 'rgba(48,40,30,.33)'; g.fillRect(x + w * .1 + o, y + h * .8, w * .76, 3); } } g.restore();
    g.fillStyle = '#66913d'; g.fillRect(0, 412, 512, 100); for (let i = 0; i < 1500; i++) { g.fillStyle = 'hsla(' + (76 + R() * 24) + ',' + (38 + R() * 16) + '%,' + (32 + R() * 20) + '%,.6)'; g.fillRect(R() * 512, 414 + R() * 96, 2 + R() * 3, 3 + R() * 9); }
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = MIN ? 1 : 4; return _muM = new T.MeshLambertMaterial({ map: t, side: T.DoubleSide }); }
  function muTipo(i, sd) { if (CI[i]) return 0; const q = hsh(Math.floor(RD[i] / 140) * 2.3 + (sd > 0 ? 0.7 : 0.1) + 4.4); return q < 0.5 ? 1 : q < 0.82 ? 2 : 0; }
  function muStra(i, sd) { return RY[i] + e0 > 450 && hsh(Math.floor(RD[i] / 160) * 3.1 + sd + 9) < 0.6; }
  function muri(ch, idx, add) { const P = [], U = [], K = new Map(), N = RX.length; idx.forEach(i => { MUR.delete(i * 2); MUR.delete(i * 2 + 1); });
    const at = (i, sd, off, y) => { const [dx, dz] = vDir(i); return [RX[i] - dz * sd * off, y, RZ[i] + dx * sd * off]; };
    const raw = (i, sd) => { const k = i * 2 + (sd > 0 ? 1 : 0); if (K.has(k)) return K.get(k); let r = 0; if (i > 4 && i < N - 4 && muTipo(i, sd) && !DUP[i] && !BR[i] && !tnEst(i) && !ST[i] && !townSide(i, sd)) { const w = hwOf(i), f = at(i, sd, w + 17, 0), up = terrainY(f[0], f[2]) - RY[i]; if (up > 0.7) { const p = at(i, sd, w + 1.4, 0), q = at(i, sd, w + 4.8, 0), z = at(i, sd, w + 11, 0); if (offRoad(p[0], p[2], 0.3) && offRoad(q[0], q[2], 0.4) && !onSide(p[0], p[2], 1) && !onSide(q[0], q[2], 1) && offRoad(z[0], z[2], 5) && !onSide(z[0], z[2], 4) && !(nearBuilding(z[0], z[2], 14) < 9)) r = Math.max(0.8, Math.min(1.6, 0.75 + up * 0.13)); } } K.set(k, r); return r; };
    const alt = (i, sd) => { const r = raw(i, sd); if (!r) return 0; let s = 0; for (let k = -2; k <= 2; k++) { const v = raw(i + k, sd); if (!v && Math.abs(k) < 2) return 0.3; s += v || r; } return s / 5; };
    const quad = (a, b, c, d, u0, u1, v0, v1) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); U.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); };
    const MU = h => 0.596 + Math.min(1, h / 1.7) * 0.395, RO = h => 0.205 + Math.min(1, h / 3) * 0.37;
    const giu = (i, sd) => { if (i < 2 || i > N - 3 || DUP[i] || BR[i] || tnEst(i) || ST[i] || townSide(i, sd) || i % 10 === 9 || CI[i] || !muStra(i, sd) || mcFilo(i, sd)) return false; const w = hwOf(i), o = at(i, sd, w + 9, 0), p = at(i, sd, w + 0.7, 0), h = demH(LAT(o[2]), LON(o[0])); return h != null && h - LB(o[0], o[2]) - e0 < RY[i] - 2.5 && !onSide(p[0], p[2], 0.6) && offRoad(p[0], p[2], 0.2); };
    // 01/01/2027 (Max, tornante della Maddalena): accanto a una strada piu' bassa il terreno si abbassa fino a quella e il ciglio di sopra restava sospeso: dal basso si vedeva la strada da sotto
    const sgombro = (x, z, i) => { const cx = Math.floor(x / HC), cz = Math.floor(z / HC); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const k of hash.get((cx + a) + ',' + (cz + b)) || []) if (Math.abs(k - i) > 2 && Math.hypot(RX[k] - x, RZ[k] - z) < hwOf(k) + (Math.abs(k - i) < 25 ? 2.2 : 0.9)) return false; return true; };   // mai sulla carreggiata di un altro tratto
    const SOS = new Map(), sos = (i, sd) => { const k = i * 2 + (sd > 0 ? 1 : 0); if (SOS.has(k)) return SOS.get(k); let r = null; if (i > 1 && i < N - 2 && !DUP[i] && !BR[i] && !tnEst(i)) { for (const e of [3.4, 2, 0.7]) { const o = hwOf(i) + e, p = at(i, sd, o, 0), b = terrainY(p[0], p[2]), h = RY[i] - b; if (h < 1.1 || h > 16) break; if (sgombro(p[0], p[2], i)) { r = [o, b - 0.5]; break; } } } SOS.set(k, r); return r; };
    const sostegno = (i, sd) => { const a = sos(i, sd), b = sos(i + 1, sd); if (!a && !b) return; const A = a || [hwOf(i) + 3.4, RY[i] - 0.9], E = b || [hwOf(i + 1) + 3.4, RY[i + 1] - 0.9], ta = RY[i] - 0.02, tb = RY[i + 1] - 0.02, H = Math.max(ta - A[1], tb - E[1]), n = Math.max(1, Math.ceil(H / 1.7)), u0 = RD[i] / 4, u1 = RD[i + 1] / 4;
      for (let k = 0; k < n; k++) { const f = k / n, g = (k + 1) / n, y = (T0, B0, s) => T0 + (B0 - T0) * s; quad(at(i, sd, A[0] + g * 0.25, y(ta, A[1], g)), at(i + 1, sd, E[0] + g * 0.25, y(tb, E[1], g)), at(i + 1, sd, E[0] + f * 0.25, y(tb, E[1], f)), at(i, sd, A[0] + f * 0.25, y(ta, A[1], f)), u0, u1, MU(0), MU(1.7)); } };
    const fetta = L => L.forEach(i => [-1, 1].forEach(sd => { const j = i + 1; if (j < N - 1) sostegno(i, sd); if (j >= N - 1) return; const w = hwOf(i), wj = hwOf(j), u0 = RD[i] / 4, u1 = RD[j] / 4, ti = muTipo(i, sd);
      if (ti) { const a = alt(i, sd), b = alt(j, sd); if (a && b) { MUR.add(i * 2 + (sd > 0 ? 1 : 0)); const y0 = RY[i], y1 = RY[j], e0_ = at(i, sd, w + 17, 0), e1_ = at(j, sd, wj + 17, 0), f0 = at(i, sd, w + 6, 0), f1 = at(j, sd, wj + 6, 0); e0_[1] = Math.max(y0 - 1.5, Math.min(y0 + a + 3.5, terrainY(e0_[0], e0_[2]) - 0.05)); e1_[1] = Math.max(y1 - 1.5, Math.min(y1 + b + 3.5, terrainY(e1_[0], e1_[2]) - 0.05)); f0[1] = Math.max(y0 + a + 0.15, y0 + a + (e0_[1] - y0 - a) * 0.3); f1[1] = Math.max(y1 + b + 0.15, y1 + b + (e1_[1] - y1 - b) * 0.3); if (a < 0.31) { f0[1] = terrainY(f0[0], f0[2]) - 0.03; e0_[1] = terrainY(e0_[0], e0_[2]) - 0.03; } if (b < 0.31) { f1[1] = terrainY(f1[0], f1[2]) - 0.03; e1_[1] = terrainY(e1_[0], e1_[2]) - 0.03; } quad(f0, f1, e1_, e0_, u0 / 3, u1 / 3, 0.015, 0.17);
          if (ti === 1) { quad(at(i, sd, w + 1.25, y0 - 0.35), at(j, sd, wj + 1.25, y1 - 0.35), at(j, sd, wj + 1.33, y1 + b), at(i, sd, w + 1.33, y0 + a), u0, u1, MU(0), MU(b + 0.35)); quad(at(i, sd, w + 1.33, y0 + a), at(j, sd, wj + 1.33, y1 + b), at(j, sd, wj + 1.72, y1 + b), at(i, sd, w + 1.72, y0 + a), u0, u1, MU(0.55), MU(0.95)); quad(at(i, sd, w + 1.72, y0 + a - 0.04), at(j, sd, wj + 1.72, y1 + b - 0.04), f1, f0, u0, u1, 0.015, 0.17); }
          else { const J = k => hsh(k * 7.7 + sd), F = (k, W, h) => { const t = h < 0.4 ? 0.2 : 1, o = W + 1.45 + J(k) * 0.65 * t; return [at(k, sd, o, RY[k] - 0.35), at(k, sd, o + 0.15 + J(k + 0.3) * 0.5 * t, RY[k] + h * (0.55 + J(k + 0.6) * 0.3)), at(k, sd, o + 0.75 + J(k + 0.9) * 0.6 * t, RY[k] + h * (1.1 + J(k + 0.1) * 0.85 * t))]; }, A = F(i, w, a), E = F(j, wj, b); quad(A[0], E[0], E[1], A[1], u0 / 1.6, u1 / 1.6, RO(0), RO(1.4)); quad(A[1], E[1], E[2], A[2], u0 / 1.6, u1 / 1.6, RO(1.4), RO(3)); quad(A[2], E[2], f1, f0, u0, u1, 0.015, 0.17); } return; } }
      if (giu(i, sd)) { if (giu(j, sd)) { const y0 = RY[i], y1 = RY[j], h = 0.62; quad(at(i, sd, w + 0.5, y0 - 0.25), at(j, sd, wj + 0.5, y1 - 0.25), at(j, sd, wj + 0.5, y1 + h), at(i, sd, w + 0.5, y0 + h), u0, u1, MU(0), MU(0.87)); quad(at(i, sd, w + 0.45, y0 + h), at(j, sd, wj + 0.45, y1 + h), at(j, sd, wj + 0.95, y1 + h), at(i, sd, w + 0.95, y0 + h), u0, u1, MU(1.05), MU(1.5)); quad(at(i, sd, w + 0.9, y0 + h), at(j, sd, wj + 0.9, y1 + h), at(j, sd, wj + 0.9, y1 - 0.9), at(i, sd, w + 0.9, y0 - 0.9), u0, u1, MU(1.5), MU(0));
          if (!giu(i - 1, sd)) quad(at(i, sd, w + 0.5, y0 - 0.25), at(i, sd, w + 0.9, y0 - 0.25), at(i, sd, w + 0.9, y0 + h), at(i, sd, w + 0.5, y0 + h), 0, 0.1, MU(0), MU(0.87)); } return; }
      if (!LEG && !townSide(i, sd) && !DUP[i] && !BR[i] && RY[i] + e0 > 700 && hsh(i * 2.9 + sd * 1.3) < 0.13) { const q = at(i, sd, w + 1.5 + hsh(i * 1.9 + sd) * 2.6, 0), r = 0.12 + hsh(i * 4.1 + sd) * 0.34; if (!offRoad(q[0], q[2], 0.6) || onSide(q[0], q[2], 0.6)) return; const y = RY[i] - 0.12, V = [0, 1, 2, 3].map(k => { const a = k * 1.57 + hsh(i + k) * 0.9; return [q[0] + Math.cos(a) * r * (0.8 + hsh(i * 3 + k) * 0.5), y, q[2] + Math.sin(a) * r * (0.8 + hsh(i * 5 + k) * 0.5)]; }), t0 = [q[0], y + r * 1.05, q[2]]; for (let k = 0; k < 4; k++) { P.push(...V[k], ...V[(k + 1) % 4], ...t0); U.push(0.1, 0.25, 0.25, 0.25, 0.17, 0.45); } } }));
    const fine = () => { if (!P.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); const m = new T.Mesh(g, muMat()); m.castShadow = m.receiveShadow = true; m.userData.own = true; m.userData.muri = 1; add(m); }; const F9 = f => { const h = () => { try { if (window.__mu) { const t9 = performance.now(); f(); window.__mu.push(performance.now() - t9); } else f(); } catch (e) { log('3D muri: err ' + e.message); } }; if (ch._dif) ch._dif.push(h); else h(); }; for (let q = 0; q < idx.length; q += 14) { const L = idx.slice(q, q + 14); F9(() => fetta(L)); } F9(fine); }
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
    if (i < RX.length - 1 && !DUP[i] && !BR[i] && !tnEst(i)) { const seg = Math.floor(RD[i] / 400), on = hsh(seg * 3.7 + 1.1) < 0.4, sd = hsh(seg * 5.3 + 0.2) < 0.5 ? -1 : 1;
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
    idx.forEach(i => { if (DUP[i] || BR[i] || tnEst(i)) return; w = hwOf(i); const [dx, dz] = vDir(i);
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
  function crowdMeshes(L) { if (MIN) return []; if (!VITA.geo) return [crowdMesh(L)]; const by = VITA.geo.map(() => []);
    L.forEach(p => { const r = hsh(p.x * 0.53 + p.z * 0.29), sx = hsh(r * 41) < 0.5 ? 1 : 0, wave = hsh(r * 31) < p.wave;
      const k = wave ? (hsh(r * 17) < 0.55 ? 4 : 6) + sx : sx * 2 + (hsh(r * 23) < 0.7 ? 0 : 1); by[k].push({ x: p.x, y: p.y, z: p.z, a: p.a, wave: wave ? 1 : 0 }); });
    if (L2) { const O = []; by.forEach((l, k) => { if (!l.length) return; O.push(gePrendi(crowdMesh(l, VITA.geo[k], humanMat()), 0, LEG ? 16 : 30)); const b = gePrendi(crowdMesh(l), LEG ? 16 : 30, 230); b.castShadow = false; O.push(b); }); return O; } return by.map((l, k) => l.length ? crowdMesh(l, VITA.geo[k], humanMat()) : null).filter(Boolean); }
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
  const GE = new Set();   // gruppi con distanza: [mesh, da, a]
  function gePrendi(o, da, a) { const L = [o.instanceMatrix]; if (o.instanceColor) L.push(o.instanceColor); Object.values(o.geometry.attributes).forEach(x => { if (x.isInstancedBufferAttribute) L.push(x); }); o.userData.ge = { da, a, n: o.count, S: L.map(x => [x, x.array.slice(), x.itemSize]) }; GE.add(o); return o; }
  let _of = null;
  function ombreFerme() { if (!_of) { const z = new T.Vector3(-160, 140, 90).normalize(), x = new T.Vector3(0, 1, 0).cross(z).normalize(); _of = [x, new T.Vector3().crossVectors(z, x)]; }
    const t = sun.target.position, s2 = sun.shadow.camera, p = (s2.right - s2.left) / sun.shadow.mapSize.x; _of.forEach(a => { const d = t.dot(a), k = Math.round(d / p) * p - d; t.addScaledVector(a, k); sun.position.addScaledVector(a, k); }); }
  function geTick() { const cx = cam.position.x, cz = cam.position.z; GE.forEach(o => { let ra = o; while (ra.parent) ra = ra.parent; if (ra !== sc) { if (o.userData.visto) GE.delete(o); return; } o.userData.visto = 1; const g = o.userData.ge, M = g.S[0][1]; let k = 0, cam2 = '';
      for (let i = 0; i < g.n; i++) { const d = Math.hypot(M[i * 16 + 12] - cx, M[i * 16 + 14] - cz); if (d < g.da || d >= g.a) continue; if (g.v && g.v[k] === i) { k++; continue; } g.S.forEach(([x, s, z]) => { for (let j = 0; j < z; j++) x.array[k * z + j] = s[i * z + j]; }); (g.v = g.v || [])[k] = i; k++; cam2 = 1; }
      if (cam2) g.S.forEach(([x]) => { x.needsUpdate = true; }); o.count = k; o.visible = k > 0; }); }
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
        const town = townSide(i, sd), free = (x, z, m) => !mcVarco(x, z) && offRoad(x, z, m) && !onSide(x, z, m) && nearBuilding(x, z, 4) > 0.6;
        if (zn) { // tifo: transenna e due-tre file di persone
          if (i % 1 === 0) { const p = P(w + 0.55, 0); if (free(p[0], p[1], 0.4)) bars.push([p[0], town ? vY(p[0], p[1], RY[i]) + 0.19 : stripY(i, w + 0.55, p[0], p[1]), p[1], Math.atan2(-dz, dx)]); }
          for (let r = 0; r < 3; r++) for (let u = 0; u < 3; u++) { if (hsh(i * 7.1 + sd * 3 + r * 11 + u * 5) < 0.18) continue; const off = w + 1.05 + r * 0.62 + hsh(i + r + u) * 0.2, p = P(off, u * 1.0 - 1 + hsh(i * 3 + u) * 0.4);
            if (free(p[0], p[1], 0.8)) people.push({ x: p[0], y: town ? vY(p[0], p[1], RY[i]) + 0.19 : stripY(i, off, p[0], p[1]), z: p[1], a: face, wave: 0.55 }); }
          if (i % 7 === 0) { const p = P(w + 2.9, 0.5); if (free(p[0], p[1], 1.5)) flags.push([p[0], town ? vY(p[0], p[1], RY[i]) + 0.19 : stripY(i, w + 2.9, p[0], p[1]), p[1], Math.atan2(-dz, dx), i]); }
          return; }
        if (DUP[i] || BR[i] || tnEst(i) || zpPark(i, sd)) return;
        if (town) { // paese: gruppetti sul marciapiede
          if (hsh(i * 2.3 + sd * 5.7) < 0.2) { const nG = 1 + Math.floor(hsh(i * 4.1 + sd) * 3); for (let u = 0; u < nG; u++) { const off = w + 0.9 + hsh(i * 9 + u) * 0.6, p = P(off, u * 0.55);
              if (free(p[0], p[1], 0.6)) people.push({ x: p[0], y: vY(p[0], p[1], RY[i]) + 0.19, z: p[1], a: face + (u ? (hsh(u + i) - 0.5) * 1.6 : 0), wave: 0.3 }); } }
          return; }
        // campagna: chiazze di fiori nel bordo erboso
        const patch = RY[i] + e0 > 2100 || nearSea(RX[i], RZ[i]) ? 1 : hsh(Math.floor(RD[i] / 25) * 2 + (sd > 0 ? 1 : 0) + 0.3); if (patch < 0.45) { const nf = 2 + Math.floor(hsh(i * 1.7 + sd) * 4);
          for (let u = 0; u < nf; u++) { const off = w + 0.5 + hsh(i * 5 + u * 3 + sd) * 3, p = P(off, hsh(i * 7 + u) * 3 - 1.5); if (offRoad(p[0], p[1], 0.3) && !onSide(p[0], p[1], 0.3) && nearBuilding(p[0], p[1], 4) > 1.5 && !mcVarco(p[0], p[1]) && !pkOn(p[0], p[1])) flowers.push([p[0], stripY(i, off, p[0], p[1]), p[1], hsh(i * 11 + u), FCOL[Math.floor(patch * 100 + u) % FCOL.length]]); } }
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
    arcs.forEach(({ i, t }) => { const [dx, dz] = dirAt(i), nx = -dz, nz = dx, y = RY[i], span = 2 * hwOf(i) + 2.2, txt = t === 'cima' ? 'GPM · MALANOMAX | RULLIN' : '⭐ FINE SEGMENTO · RULLIN';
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
  function monNear(x, z) { for (const M of MON) if (M.x != null && Math.hypot(x - M.x, z - M.z) < M.r) return true; for (const m of MC.L) if (Math.hypot(x - m.x, z - m.z) < m.r) return true; return false; }
  // 23/12/2026: niente alberi attorno a Superga (la coprivano dalla strada) e inquadratura che si allarga quando il monumento e' davanti e vicino
  function monLib(x, z) { if (piazOn(x, z)) return true; for (const M of MON) if (M.lib && M.x != null && Math.hypot(x - M.x, z - M.z) < M.lib) return true; for (const m of MC.L) if (Math.hypot(x - m.x, z - m.z) < (m.lib || m.r + 5)) return true; return false; }
  // ---------- monumenti, chiese e omaggi delle Grandi salite (27/12/2026): modelli in cicloapp-monumenti.js, un solo pezzo ciascuno.
  // Qui: quali servono al giro, quando costruirli (uno alla volta, solo da vicino), quota, lato della strada, compagni di strada. Se il file non arriva il 3D va avanti senza.
  const MC = { L: [], V: [], C: [], t: 0, ms: 0, n: 0 }; C3.monumenti = MC;
  async function mcInit() { try {
      if (!window.MonumentiCime) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'cicloapp-monumenti.js?v=2027-01-02-0800'; s.onload = ok; s.onerror = () => ko(new Error('file non arrivato')); setTimeout(() => ko(new Error('troppo lento')), 5000); document.head.appendChild(s); });
      const K = window.MonumentiCime; if (!K) return; K.avvia(T); const N = RX.length, vic = (x, z) => { let b = 1e18, k = 0; for (let i = 0; i < N; i++) { const q = (RX[i] - x) ** 2 + (RZ[i] - z) ** 2; if (q < b) { b = q; k = i; } } return [Math.sqrt(b), k]; };
      for (const o of K.LISTA) { let x = X(o.lo), z = Z(o.la); if (Math.abs(x - RX[0]) > 80000 || Math.abs(z - RZ[0]) > 80000) continue; const [d, i] = vic(x, z); if (d > Math.min(o.far * 0.6, 1800)) continue;
        const m = Object.assign({}, o, { x, z, i, d, y: null, grp: null, fermo: 0 }); if (o.picc) mcLato(m, 0); MC.L.push(m); if (o.vista) MC.V.push(m); if ((o.filo || o.varco) && chunks.size) { for (const k of [...chunks.keys()]) { const c = chunks.get(k), [a, b] = k.split(',').map(Number); if (c && !c.pending && Math.abs((a + 0.5) * CH - x) < CH && Math.abs((b + 0.5) * CH - z) < CH) dropChunk(k); } plan(true); } }
      for (const c of K.COMPAGNI) { const [d, i] = vic(X(c.lo), Z(c.la)), a = Math.max(0, i - Math.round(c.da / 3)); if (d > 60 || i - a < 100 || RY[i] - RY[a] < 25) continue; MC.C.push({ k: c.k, a, b: i, g: null, p: 0 }); }
      if (NV.ca.length) segSoon(); if (MC.L.length) log('3D: monumenti del giro: ' + MC.L.map(m => m.n || m.o.t[0]).join(', ')); } catch (e) { log('3D: monumenti saltati (' + e.message + ')'); } }
  // 01/01/2027 (Max: la chiesetta di Virle mancava, «maneggi generalizzati»): la mappa a volte ha solo il PUNTO, senza la forma della casa. Chiesa = cappella piccola; maneggio = campo, recinto, cavalli.
  // Si decide quando le case lì attorno ci sono già: mai sopra una casa, una strada o un altro monumento
  const PN = { L: [], t: 0, n: 0 };
  function puntoNuovo(t, x, z, nome, solo) { if (!nearRoute(x, z, t === 'man' ? 260 : 170) || PN.L.some(p => p.t === t && Math.hypot(p.x - x, p.z - z) < (t === 'man' ? 120 : 25))) return; PN.L.push({ t, x, z, nome, solo, f: 0 });   // solo = la casa c'è, ma dentro una rotonda non si disegna: allora serve questa
     clearTimeout(PN.t); PN.t = setTimeout(pnFai, 1800); }
  function pnLibero(x, z, R, casa) { if (nearBldPoly(x, z) < R + casa) return false; for (let k = 0; k < 12; k++) { const a = k * 0.5236, p = x + Math.cos(a) * R, q = z + Math.sin(a) * R; if (!offRoad(p, q, 2.2) || onSide(p, q, 0.8)) return false; } return offRoad(x, z, 2.2) && !onSide(x, z, 0.8); }
  function pnFai() { if (!window.MonumentiCime || !C3.ready) { PN.t = setTimeout(pnFai, 1500); return; } const nomi = [];
    for (const p of PN.L) { if (p.f || PN.n >= 60) continue; p.f = 1; const ch = p.t === 'ch'; if (MC.L.some(m => !m.picc && Math.hypot(m.x - p.x, m.z - p.z) < (ch ? Math.max(40, m.r + 15) : 150)) || MON.some(m => m.x != null && Math.hypot(m.x - p.x, m.z - p.z) < 90)) continue;
      const h = hsh(p.x * 0.37 + p.z * 1.13), g = ch && JX.rings.concat(RGP).find(r => Math.hypot(r.cx - p.x, r.cz - p.z) < r.R); let x = p.x, z = p.z, o = null; if (p.solo && !g) continue;
      if (g) { if (g.R < 8) continue; const Q = g.R - 5.5; if (p.solo) { const s = Math.min(1, Q / (Math.hypot(p.solo.L, p.solo.Wd) / 2 + 0.1)); if (Math.hypot(x - g.cx, z - g.cz) + Math.hypot(p.solo.L, p.solo.Wd) / 2 * s > Q + 0.5) { x = g.cx; z = g.cz; } o = { W: Math.min(p.solo.L, p.solo.Wd) * s, L: Math.max(p.solo.L, p.solo.Wd) * s }; } else { x = g.cx; z = g.cz; const W = Math.min(4.6, Q * 0.62); o = { W, L: W * 1.35 }; } g.chiesa = 1; for (const r of JX.rings) if (Math.hypot(r.cx - x, r.cz - z) < 6) r.chiesa = 1; }
      else { if (ch && nearBldPoly(p.x, p.z) < 4) continue; const R = ch ? 4.2 : 24, pass = ch ? [0, 4, 8] : [0, 14, 28, 45]; let ok = false; for (const s of pass) { for (let k = 0; k < (s ? 8 : 1); k++) { const a = k * 0.7854, u = p.x + Math.cos(a) * s, v = p.z + Math.sin(a) * s; if (pnLibero(u, v, R, ch ? 1 : 4)) { x = u; z = v; ok = true; break; } } if (ok) break; } if (!ok) continue; if (ch) { const W = 4 + h * 1.6; o = { W, L: W * 1.5 }; } }
      let b = 1e18, i = 0; for (let k = 0; k < RX.length; k++) { const q = (RX[k] - x) ** 2 + (RZ[k] - z) ** 2; if (q < b) { b = q; i = k; } }
      if (ch) Object.assign(o, { muro: ['#e9dcc0', '#efe6d6', '#e6cfa6', '#d9d2c4'][Math.floor(h * 97) % 4], tetto: '#9a5a45' }); const c0 = segDir(i);
      const m = { n: p.nome || (ch ? 'Chiesetta' : 'Maneggio'), k: ch ? 'cappella' : 'maneggio', la: LAT(z), lo: LON(x), r: g ? 4 : ch ? 5 : 30, lib: g ? 5 : ch ? 7 : 40, far: ch ? 700 : 900, o: o || {}, x, z, i, d: Math.sqrt(b), y: null, grp: null, fermo: 0 };
      if (!ch) { m.a = Math.atan2(-c0[0], c0[1]) * 180 / Math.PI; } MC.L.push(m); PN.n++; nomi.push(m.n);
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const C = Math.floor((x + a * m.lib) / CH) + ',' + Math.floor((z + b * m.lib) / CH); const c9 = chunks.get(C); if (c9 && !c9.pending) decoQ.add(c9); } if (g) jxSoon(); }
    if (nomi.length) log('3D: dalla mappa, solo col punto: ' + nomi.join(', ')); }
  // steli e croci: sempre fuori dalla strada, dalla parte giusta
  function mcLato(m, piu) { const i = m.i, [dx, dz] = segDir(i), vx = X(m.lo) - RX[i], vz = Z(m.la) - RZ[i], al = Math.max(-25, Math.min(25, vx * dx + vz * dz)), la = -vx * dz + vz * dx, s = la < 0 ? -1 : 1, L = m.filo ? hwOf(i) + m.filo : Math.max(Math.min(14, Math.abs(la)), hwOf(i) + m.picc + 1.3) + piu; m.s = s; m.dx = dx; m.dz = dz; m.x = RX[i] + dx * al - dz * s * L; m.z = RZ[i] + dz * al + dx * s * L; }
  // niente pubblico, transenne e fiori davanti ai monumenti: varco di una ventina di metri dalla loro parte
  function mcFilo(i, sd) { return MC.L.some(m => m.filo && m.s === sd && i > m.i - 16 && i < m.i + 6); }   // niente guardrail davanti al cippo
  function mcVarco(x, z) { for (const m of MC.L) { const vx = x - m.x, vz = z - m.z; if (!m.picc) { if (Math.hypot(vx, vz) < m.r + 1) return true; continue; } const a = vx * m.dx + vz * m.dz; if (a > -21 && a < 6 && Math.abs(-vx * m.dz + vz * m.dx) < 4 + m.picc) return true; } return false; }
  function mcQuota(m) { if (m.strada) return RY[m.i] + 0.03; const q = Math.min(10, m.r * 0.5), c = [[0, 0], [q, q], [-q, q], [q, -q], [-q, -q]].map(([a, b]) => terrainY(m.x + a, m.z + b)); return m.picc ? c[0] + (m.su || 0) : c.reduce((a, b) => a + b, 0) / 5; }
  function mcGira(m) { if (m.strada) { const [dx, dz] = segDir(m.i); return Math.atan2(-dx, -dz); }   // sulla carreggiata, girato verso chi sale
    const j = Math.max(0, m.i - 9), gx = RX[j] - m.x, gz = RZ[j] - m.z; if (m.filo) { const c = Math.cos(0.95), q = Math.sin(0.95); return Math.atan2(m.dz * m.s * c - m.dx * q, -m.dx * m.s * c - m.dz * q); }   // a filo strada, girato verso chi sale
    if (m.a === undefined) return Math.atan2(gx, gz); const a = m.a * Math.PI / 180, v = m.verso || [gx, gz], s = Math.cos(a) * v[0] + Math.sin(a) * v[1] < 0 ? -1 : 1; return Math.atan2(Math.cos(a) * s, Math.sin(a) * s); }
  function mcTick(dist) { const now = performance.now(), t0 = now; if (!MC.L.length && !MC.C.length) return;
    if (now - MC.t > 400) { MC.t = now; let fatto = false; for (const m of MC.L) if (m.avviso) { const k = m.i - dist / 3; if (k > 80 || k < -40) m.detto = 0; else if (k < 42 && k > 4 && !m.detto) { m.detto = 1; window.dispatchEvent(new CustomEvent('rullin3d', { detail: m.avviso })); } } for (const m of MC.L) { const d = Math.hypot(m.x - C3.pos.x, m.z - C3.pos.z);
        if (!m.grp && !fatto && d < m.far && (bias != null || d > 300)) { fatto = true; if (m.picc && !m.filo) for (let p = 0; p < 12 && onSide(m.x, m.z, m.picc); p += 2) mcLato(m, p); m.grp = window.MonumentiCime.crea(m); if (m.strada) { m.x = RX[m.i]; m.z = RZ[m.i]; const a = Math.max(0, m.i - 4), b = Math.min(RX.length - 1, m.i + 4); m.grp.rotation.order = 'YXZ'; m.grp.rotation.x = Math.atan2(RY[b] - RY[a], RD[b] - RD[a]); } m.grp.rotation.y = mcGira(m); m.grp.position.set(m.x, m.y = mcQuota(m), m.z); sc.add(m.grp); MC.n++; }
        if (m.grp) { m.grp.visible = d < m.far * 1.1; if (d < 2500 && m.fermo < 12) { const y = mcQuota(m); m.fermo = Math.abs(y - m.y) < 0.05 ? m.fermo + 1 : 0; m.y = y; m.grp.position.y = y; } } } }
    for (const c of MC.C) mcCompagno(c, dist, now / 1000);
    MC.ms = MC.ms * 0.95 + (performance.now() - t0) * 0.05; }
  function mcCompagno(c, dist, t) { const k = dist / 3, su = k > c.a && k < c.b + 40; if (!su) { if (c.g) c.g.visible = false; c.p = 0; return; }
    if (!c.g) { c.g = window.MonumentiCime.compagno(c.k); sc.add(c.g); } const g = c.g, dt = Math.min(0.1, t - (c.t || t)); c.t = t; const mancano = (c.b - k) * 3;
    if (c.k === 'luce') { const via = mancano < 90, q = k <= c.a + 5 || via ? 0 : 1; c.p += (q - c.p) * Math.min(1, dt * (via ? 0.45 : 0.6)); g.visible = c.p > 0.02; if (!g.visible) return; c.v = via ? (c.v || 0) + dt * 5 : 0;
      const d = Math.min(RD[RD.length - 1] - 0.5, dist + 11 + 2.5 * Math.sin(t * 0.13) + c.v), p = roadAt(d), i = Math.max(0, Math.min(RX.length - 2, Math.round(d / 3))), [dx, dz] = segDir(i), off = -(p.w * 0.32); g.position.set(p.x - dz * off, p.y + 0.05, p.z + dx * off); g.muovi(t); const pe = Math.atan2(roadAt(d + 1.5).y - roadAt(d - 1.5).y, 3); g.rotation.set(g.oscilla, Math.atan2(-dz, dx), pe, 'YZX'); g.mt.opacity = 0.72 * c.p; return; }
    // pappagallo: 35 secondi accanto, 25 lontano; alla fine si posa sulla stele
    const st = MC.L.find(m => m.posatoio && m.grp), cic = t % 60, vic = cic < 35, [dx, dz] = segDir(Math.max(0, Math.min(RX.length - 1, Math.round(k)))), p = roadAt(dist); let x, y, z, plana = false; if (c.s === undefined) c.s = t;
    if (st && mancano < 45) { x = st.x; y = st.y + 2.62; z = st.z; } else { const av = vic ? 5 + 1.2 * Math.sin(t * 0.5) : 34, la = vic ? -1.7 + 0.5 * Math.sin(t * 0.8) : -16, al = vic ? 2.15 + 0.22 * Math.sin(t * 1.7) : 13; x = p.x + dx * av - dz * la; z = p.z + dz * av + dx * la; y = p.y + al; plana = !vic && Math.sin(t) > 0; }
    if (!c.x || Math.hypot(c.x.x - x, c.x.z - z) > 90) c.x = { x: p.x + dx * 40 + dz * 20, y: p.y + 14, z: p.z + dz * 40 - dx * 20 }; const e = Math.min(1, dt * 1.6), ox = c.x.x, oz = c.x.z; c.x.x += (x - ox) * e; c.x.y += (y - c.x.y) * e; c.x.z += (z - oz) * e; const posa = st && mancano < 45 && Math.hypot(c.x.x - x, c.x.z - z) < 0.25;
    g.visible = true; g.position.set(c.x.x, c.x.y, c.x.z); const vx = posa ? p.x - x : c.x.x - ox, vz = posa ? p.z - z : c.x.z - oz; if (Math.hypot(vx, vz) > 0.004) { const h = Math.atan2(-vx, -vz); let q = h - g.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); g.rotation.y += q * Math.min(1, dt * 4); } if (posa) g.ali.forEach(w => { w.rotation.z = w._s * -1.25; }); else g.muovi(t, plana); }
  let lgT = 0; C3.largo = 0;
  function monLargo(bx, bz, fx, fz) { let w = 0; for (const M of MC.V.length ? MON.concat(MC.V) : MON) { if (!M.vista || M.x == null || !M.grp) continue; const dx = M.x - bx, dz = M.z - bz, d = Math.hypot(dx, dz), c = (dx * fx + dz * fz) / (d || 1);
      if (d < M.vista && c > 0.6) w = Math.max(w, Math.min(1, (M.vista - d) / 80) * Math.min(1, (c - 0.6) / 0.2)); }
    const t = performance.now(), dt = Math.min(0.1, (t - lgT) / 1000); lgT = t; C3.largo += (w - C3.largo) * Math.min(1, dt * 1.2); if (C3.largo < 0.002 && !w) C3.largo = 0; return C3.largo; }
  // terreno spianato sotto il monumento e il suo piazzale (rettangolo a..b, c..d attorno al centro, raccordo di m metri)
  // il piano sta 0,9 m sopra il punto piu' vicino della strada pedalata (entro 170 m), altrimenti alla quota p.q
  function padY(M) { if (M.py === undefined) { let b = 170 * 170, k = -1; for (let i = 0; i < RX.length; i++) { const q = (RX[i] - M.x) ** 2 + (RZ[i] - M.z) ** 2; if (q < b) { b = q; k = i; } } M.py = k < 0 ? null : RY[k] + 0.9; }
    return M.py == null ? M.pad.q - (bias || 0) - e0 : M.py; }
  function monPad(x, z, y) { for (const M of MON) { const p = M.pad; if (!p || M.x == null) continue; const dx = x - M.x, dz = z - M.z, r = Math.hypot(Math.max(p.a - dx, 0, dx - p.b), Math.max(p.c - dz, 0, dz - p.d)); if (r >= p.m) continue;
      const t = r / p.m, s = t * t * (3 - 2 * t), q = padY(M); return q + (y - q) * s; } return y; }
  function unisciFermi(G) { G.updateMatrixWorld(true); const inv = new T.Matrix4().copy(G.matrixWorld).invert(), by = new Map(), del = [], m4 = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3();
    G.traverse(o => { const m = o.material; if (!o.isMesh || o.isInstancedMesh || !o.visible || Array.isArray(m) || !m.isMeshLambertMaterial || m.map || m.transparent || m.alphaTest || m.polygonOffset || Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') || (m.emissive && m.emissive.getHex())) return; const k = m.side + '/' + (o.castShadow ? 1 : 0); if (!by.has(k)) by.set(k, { P: [], N: [], C: [], side: m.side, s: o.castShadow }); const A = by.get(k), g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, n = g.attributes.normal, c = m.vertexColors ? g.attributes.color : null; if (!n) return;
      m4.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m4); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); A.P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); A.N.push(v.x, v.y, v.z); A.C.push(m.color.r * (c ? c.getX(i) : 1), m.color.g * (c ? c.getY(i) : 1), m.color.b * (c ? c.getZ(i) : 1)); } del.push(o); });
    del.forEach(o => o.parent.remove(o)); by.forEach(A => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(A.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(A.N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(A.C, 3)); const ms = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: A.side })); ms.castShadow = A.s; ms.receiveShadow = true; ms.userData.own = true; G.add(ms); }); return G; }
  function monTick() { MON.forEach(M => { if (M.x == null) return; const d = Math.hypot(M.x - C3.pos.x, M.z - C3.pos.z);
      if (!M.grp && d < 30000) { M.grp = L2 ? unisciFermi(M.fn()) : M.fn(); M.grp.position.set(M.x, M.q - (bias || 0) - e0, M.z); sc.add(M.grp); log('3D: monumento ' + M.nome); }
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
  function farAdd(R, cx, cz, rh, touched) { const bk = bucket(cx, cz); bk.far = bk.far || []; if (bk.far.length > 6000 || casaVia(cx, cz)) return; let rr = 0; R.forEach(p => { rr = Math.max(rr, Math.hypot(p[0] - cx, p[1] - cz)); });
    if (rr < 1.5) return; bk.far.push({ P: R, cx, cz, h: rh && rh !== 5 ? Math.min(rh, 60) : 6.5 });
    const hk = Math.floor(cx / 50) + ',' + Math.floor(cz / 50); let l = bldHash.get(hk); if (!l) bldHash.set(hk, l = []); l.push([cx, cz, rr, R]); if (touched) touched.add(Math.floor(cx / CH) + ',' + Math.floor(cz / CH)); }
  function farMesh(ch, L) { const P = [], C = [], wc = new T.Color(), rc = new T.Color();
    for (const B of L) { if (monNear(B.cx, B.cz)) continue; let pts = B.P[0][0] === B.P[B.P.length - 1][0] && B.P[0][1] === B.P[B.P.length - 1][1] ? B.P.slice(0, -1) : B.P.slice(); if (pts.length < 3) continue;
      const y0 = terrainY(B.cx, B.cz) - 0.4, y1 = y0 + 0.4 + B.h, hb = hsh(B.cx * 0.137 + B.cz * 0.713), riv = nearSea(B.cx, B.cz);
      wc.set(riv ? RIVIERA[Math.floor(hb * 997) % RIVIERA.length] : (L2 ? CPLAST : PLASTER)[Math.floor(hb * 997) % PLASTER.length]).convertSRGBToLinear(); rc.set(riv || B.h > 14 ? '#8f8c86' : (hb < 0.5 ? '#a4532f' : '#b8643a')).convertSRGBToLinear();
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
        const y0 = RY[i] + 0.022, y1 = RY[i + 1] + 0.022, D = Math.min(deep(i), deep(i + 1));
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
      mesh(PA, null, new T.MeshLambertMaterial({ color: 0x55585b, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1.6, polygonOffsetUnits: -1.6 }));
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
  function brMark(lines, pie) { const w = ROAD_W / 2; let n = 0;
    for (const Ln of lines) { if (ovTaglia(Ln)) continue; for (let k = 0; k + 1 < Ln.length; k++) { const ax = X(Ln[k][0]), az = Z(Ln[k][1]), bx = X(Ln[k + 1][0]), bz = Z(Ln[k + 1][1]), L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let t = 0; t <= L; t += 2) { const x = ax + ux * t, z = az + uz * t, i = segNearIdx(x, z, pie ? 5 : w + 5); if (i < 0) continue; const [dx, dz] = segDir(i); if (Math.abs(ux * dx + uz * dz) < (pie ? 0.9 : 0.8)) continue; if (pie && Math.abs((x - RX[i]) * dz - (z - RZ[i]) * dx) > 4) continue;
        if (!BR[i]) { BR[i] = 1; n++; } } } }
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
      for (let k = 1; k <= np; k++) { let i = a + Math.round((b - a) * k / (np + 1)); if (RL.L.length) { const su = q => { const [dx, dz] = segDir(q), v = hwOf(q) - 0.6; return [-1, 0, 1].some(sd => rlOn(RX[q] - dz * sd * v, RZ[q] + dx * sd * v, 0.5)); }; const q = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5].map(d => i + d).find(q => q > a && q < b && !su(q)); if (q === undefined) continue; i = q; } w = hwOf(i); const [dx, dz] = segDir(i), yaw = Math.atan2(dx, dz), top = RY[i] - 1.5;
        [-1, 1].forEach(sd => { const x = RX[i] - dz * sd * (w - 0.6), z = RZ[i] + dx * sd * (w - 0.6), by0 = baseY(x, z), by = by0 == null ? null : Math.min(by0, terrainY(x, z)), bot = Math.min(top - 1, by == null ? top - 8 : by - 1.5);
          if (top - bot > 0.5) box(P.s, x, (top + bot) / 2, z, 1.1, top - bot, 1.1, yaw); });
        box(P.s, RX[i], top - 0.45, RZ[i], 2 * w + 1.6, 0.9, 1.4, Math.atan2(dx, dz)); } });
    [[P.c, mC], [P.s, mS], [P.r, mR]].forEach(([A, m]) => { if (!A.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(A, 3)); g.computeVertexNormals();
      const ms = new T.Mesh(g, m); m.side = T.DoubleSide; ms.castShadow = ms.receiveShadow = true; ms.frustumCulled = false; G.add(ms); });
    sc.add(G);
    // pezzi di terreno sotto i ponti rifatti con la valle vera
    if (LBD.size && runs.length) { LBD.clear(); lbBuild(); }   // coi ponti trovati la quota si rimisura senza di loro (sotto resta la valle)
    const ks = new Set(); runs.forEach(([a, b]) => { for (let i = a; i <= b; i += 3) for (const [ox, oz] of [[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]]) ks.add(Math.floor((RX[i] + ox) / CH) + ',' + Math.floor((RZ[i] + oz) / CH)); });
    let rf = 0; ks.forEach(k => { const ch = chunks.get(k); if (ch && !ch.pending) { dropChunk(k); rf++; } }); if (rf) plan(true);
    rlSoon(); if (nb) log('3D: ' + nb + ' ponti sul percorso' + (nArc ? ', ' + nArc + ' con le arcate' : '')); }
  // ---------- STRADE LATERALI (19/12/2026 sera): le altre strade da OpenFreeMap (livello transportation), fino a 300 m dal percorso ----------
  // non si pedalano: asfalto (o sterrato) appoggiato sul terreno, sotto la strada del percorso agli incroci; marciapiedi e arredo si interrompono dove entrano
  const SRW = { motorway: 11, trunk: 10.5, primary: 9, secondary: 7.5, tertiary: 6.5, minor: 5.5, service: 3.5, track: 3, path: 1.6 };
  const SR = { byCh: new Map(), cell: new Map() };
  // 27/12/2026: oltre l'arrivo (o prima della partenza) la strada della mappa si disegna fino a toccare la nostra: prima restava una striscia d'erba o di neve. Non nei giri che finiscono dove partono
  function oltreGiro(x, z, k) { const n = RX.length - 1; if (n < 20 || Math.hypot(RX[n] - RX[0], RZ[n] - RZ[0]) < 60) return false; if (k >= n - 4) { const [dx, dz] = segDir(n); return (x - RX[n]) * dx + (z - RZ[n]) * dz > -0.6; }
    if (k <= 4) { const [dx, dz] = segDir(0); return (x - RX[0]) * dx + (z - RZ[0]) * dz < 0.6; } return false; }
  // 02/01/2027 (Superga km 2,1): il sottopasso corto di una via laterale si disegna come strada se sopra non c'è niente di disegnato (là passa solo la cremagliera, che nel 3D non c'è): prima restava un buco nel prato
  function sottoCorto(TR, n, tx, ty) { const Ls = f => { const g = f.toGeoJSON(tx, ty, VTZ).geometry; return !g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []; }, pr = TR.feature(n).properties; if (pr.class === 'path' || pr.class === 'track') return false;
    const L = Ls(TR.feature(n)); if (L.length !== 1) return false; const P = L[0].map(p => [X(p[0]), Z(p[1])]); let s = 0; for (let k = 0; k + 1 < P.length; k++) s += Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]); if (s > 25 || P.some(p => { const q = nearRoad(p[0], p[1], 14); return !nearRoute(p[0], p[1], 300) || q && q.r < q.w + 4; })) return false;
    const a = P[0], b = P[P.length - 1], lato = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); for (let m = 0; m < TR.length; m++) { const f = TR.feature(m), c = f.properties; if (m === n || f.type !== 2 || c.brunnel === 'tunnel' || !SRW[c.class] && c.class !== 'rail') continue;
      for (const l of Ls(f)) for (let k = 0; k + 1 < l.length; k++) { const u = [X(l[k][0]), Z(l[k][1])], v = [X(l[k + 1][0]), Z(l[k + 1][1])]; if (Math.min(segD(u[0], u[1], a, b), segD(v[0], v[1], a, b)) < 0.8) continue; if (lato(a, b, u) * lato(a, b, v) < 0 && lato(u, v, a) * lato(u, v, b) < 0) return false; } } return true; }
  function srAddTile__(vt, tx, ty, touched) { const TR = vt.layers.transportation; if (!TR) return; try { plTile(TR, tx, ty); ovTile(TR, tx, ty); rlTile(TR, tx, ty); } catch (e) { log('3D strade sopra: ' + e.message); } const w = ROAD_W / 2; try { for (let i = 0; i < RX.length; i++) if (BR[i] && Math.floor(lon2tx(LON(RX[i]), VTZ)) === tx && Math.floor(lat2ty(LAT(RZ[i]), VTZ)) === ty) { clearTimeout(BRG.t); BRG.t = setTimeout(brBuild, 800); break; } hwTile(TR, tx, ty); } catch (e) { log('3D larghezza strada: ' + e.message); }
    const SK = [], KP = [], metti = (x0, z0, x1, z1, hw, kind, cicL) => { const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, pc = [x0, z0, x1, z1, cicL ? 1.25 : hw, kind]; if (cicL) pc[9] = 1; const ck = Math.floor(mx / CH) + ',' + Math.floor(mz / CH); let l = SR.byCh.get(ck); if (!l) SR.byCh.set(ck, l = []); l.push(pc); if (touched) touched.add(ck);
      const ek = Math.floor(mx / 20) + ',' + Math.floor(mz / 20); let e = SR.cell.get(ek); if (!e) SR.cell.set(ek, e = []); e.push(pc); return pc; };
    for (let n = 0; n < TR.length; n++) { const f = TR.feature(n), pr = f.properties, hw0 = SRW[pr.class]; if (!hw0) continue; if (pr.brunnel === 'tunnel' && !sottoCorto(TR, n, tx, ty)) continue;
      const g = f.toGeoJSON(tx, ty, VTZ).geometry; if (!g) continue; const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      if (pr.brunnel === 'bridge') { brMark(lines, pr.class === 'path'); if (pr.class === 'path' || !lines.length || lines.some(l => { let s = 0; for (let k = 0; k + 1 < l.length; k++) s += Math.hypot(X(l[k + 1][0]) - X(l[k][0]), Z(l[k + 1][1]) - Z(l[k][1])); return s > 22 || l.some(p => { const x = X(p[0]), z = Z(p[1]), q = nearRoad(x, z, 90); return !q || q.r < q.w + 1 || BR[q.k] || cvOn(x, z, 1); }); })) continue; }   // i ponticelli corti di una via laterale si disegnano come strada: prima restava un buco
        // 27/12/2026: anche le passerelle ciclabili, ma solo se il giro ci passa proprio sopra
      const hw = hw0 / 2, kind = pr.class === 'path' ? 2 : pr.class === 'track' && pr.surface !== 'paved' || pr.surface === 'unpaved' ? 1 : 0, cicL = kind === 2 && isCicla(pr);   // cicL: ciclabile asfaltata che corre di lato (01/01/2027): asfalto largo 2,5 m, non terra
      if (kind === 0) for (const Ln of lines) if (Ln.length > 6) { const ax = X(Ln[0][0]), az = Z(Ln[0][1]), bx = X(Ln[Ln.length - 1][0]), bz = Z(Ln[Ln.length - 1][1]); if (Math.hypot(ax - bx, az - bz) < 1.5) {   // 22/12: anello chiuso = rotonda
        let cx = 0, cz = 0; Ln.forEach(p => { cx += X(p[0]); cz += Z(p[1]); }); cx /= Ln.length; cz /= Ln.length; let rs = 0, mn = 1e9, mxr = 0; Ln.forEach(p => { const r = Math.hypot(X(p[0]) - cx, Z(p[1]) - cz); rs += r; mn = Math.min(mn, r); mxr = Math.max(mxr, r); });
        const Rr = rs / Ln.length; if (Rr >= 5 && Rr <= 40 && mxr - mn < Rr * 0.4 && nearRoute(cx, cz, Rr + 10)) rgAdd(cx, cz, Rr); } }
      for (const Ln of lines) { const Q = []; for (let k = 0; k + 1 < Ln.length; k++) { const ax = X(Ln[k][0]), az = Z(Ln[k][1]), bx = X(Ln[k + 1][0]), bz = Z(Ln[k + 1][1]), L = Math.hypot(bx - ax, bz - az); if (L < 0.2) continue;
        const ux = (bx - ax) / L, uz = (bz - az) / L, np = Math.ceil(L / 4);
        for (let q = 0; q < np; q++) { const t0 = q / np * L, t1 = (q + 1) / np * L, x0 = ax + ux * t0, z0 = az + uz * t0, x1 = ax + ux * t1, z1 = az + uz * t1, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
          if (!nearRoute(mx, mz, 300)) continue;
          if (kind && MC.L.some(m => m.filo && Math.hypot(m.x - mx, m.z - mz) < 11)) continue;   // niente sentieri davanti al cippo
          if (kind === 2 && urbanAt(mx, mz)) continue;   // in paese i sentieri sono marciapiedi e piste: niente strisce di terra
          const lim = kind ? w + 10 : w + hw + 1.5, nr = nearRoad(mx, mz, lim + 1.5); if (nr && nr.r < lim) { const i = segNearIdx(mx, mz, lim + 3); if (i >= 0) { const [dx, dz] = segDir(i); if (Math.abs(ux * dx + uz * dz) > 0.75 && !oltreGiro(mx, mz, i)) { if (kind !== 2) { SK.push([x0, z0, x1, z1]); Q.push(0); } continue; } } }   // è la strada del percorso: c'è già
          if (kind !== 2) { Q.push({ x0, z0, x1, z1, ux, uz, hw, kind }); continue; }
          metti(x0, z0, x1, z1, hw, kind, cicL); } }
        // la strada del giro, dove la traccia GPS si allontana un po' dalla mappa, spuntava accanto come una seconda strada: un tratto parallelo e corto, chiuso fra due pezzi del giro, non si disegna
        for (let a = 0; a < Q.length; a++) { if (!Q[a]) continue; let b = a; while (b + 1 < Q.length && Q[b + 1]) b++; if (a > 0 && b < Q.length - 1 && b - a < 20) { let par = true; for (let k = a; k <= b && par; k++) { const q = Q[k], mx = (q.x0 + q.x1) / 2, mz = (q.z0 + q.z1) / 2, i = segNearIdx(mx, mz, 14); if (i < 0) par = false; else { const [dx, dz] = segDir(i); par = Math.abs(q.ux * dx + q.uz * dz) > 0.8 && Math.hypot(RX[i] - mx, RZ[i] - mz) < hwOf(i) + hw + 7; } } if (par) for (let k = a; k <= b; k++) { SK.push([Q[k].x0, Q[k].z0, Q[k].x1, Q[k].z1]); Q[k] = 0; } } a = b; }
        for (const q of Q) if (q) { q.pc = metti(q.x0, q.z0, q.x1, q.z1, hw, kind, 0); KP.push(q); const mx = (q.x0 + q.x1) / 2, mz = (q.z0 + q.z1) / 2, nr = nearRoad(mx, mz, w + hw + 11); if (nr && nr.r < (kind ? w + 10 : w + hw + 1.5)) jxCand(mx, mz, q.ux, q.uz, hw, kind); } } }
    try { srAttacca(SK, KP, metti, tx, ty); } catch (e) { log('3D attacchi: ' + e.message); } }
  // 01/01/2027 (Max: «le intersezioni con le altre strade sono tagliate di netto o con erbe in mezzo»): ogni strada che nella mappa arriva su quella del giro ma qui si fermava prima
  // (in obliquo, o perché la traccia GPS passa qualche metro più in là) si prolunga fino alla nostra, in curva se serve
  function srAttacca(SK, KP, metti, tx, ty) { if (!KP.length) return; const H = (L, c) => { const m = new Map(); for (const p of L) { const x0 = p.x0 === undefined ? p[0] : p.x0, z0 = p.x0 === undefined ? p[1] : p.z0, x1 = p.x0 === undefined ? p[2] : p.x1, z1 = p.x0 === undefined ? p[3] : p.z1, k = Math.floor((x0 + x1) / 2 / c) + ',' + Math.floor((z0 + z1) / 2 / c); let l = m.get(k); if (!l) m.set(k, l = []); l.push([x0, z0, x1, z1, p]); } return (x, z, m0, no) => { const a = Math.floor(x / c), b = Math.floor(z / c); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of m.get((a + i) + ',' + (b + j)) || []) if (q[4] !== no && segD(x, z, [q[0], q[1]], [q[2], q[3]]) < m0) return true; return false; }; };
    const sk = H(SK, 8), kp = H(KP, 8), fatti = [];
    for (const q of KP) for (const e of [0, 1]) { const x = e ? q.x1 : q.x0, z = e ? q.z1 : q.z0, ux = e ? q.ux : -q.ux, uz = e ? q.uz : -q.uz, nr = nearRoad(x, z, 40); if (!nr || nr.r < nr.w * 0.5 || BR[nr.k] || TN[nr.k]) continue;
      if (kp(x, z, 0.9, q)) continue; const tocca = sk(x, z, 1.6, null), qui = Math.floor(lon2tx(LON(x), VTZ)) === tx && Math.floor(lat2ty(LAT(z), VTZ)) === ty; if (!tocca && !qui) continue;
      if (fatti.some(f => Math.hypot(f[0] - x, f[1] - z) < 1)) continue; if (JX.rings.some(g => Math.hypot(g.cx - x, g.cz - z) < g.R + 2)) continue;
      { let m = 0; for (let t = 1; t <= (tocca ? 9 : 6) && !m; t += 0.5) { const q2 = nearRoad(x + ux * t, z + uz * t, 8); if (q2 && q2.r < q2.w) break; if (kp(x + ux * t, z + uz * t, 0.6, q)) m = t; } if (m) { fatti.push([x, z]); metti(x, z, x + ux * m, z + uz * m, q.hw, q.kind, 0); continue; } }
      // moncone: una via che attraversa la nostra e finisce lì, un metro oltre il bordo: non si disegna
      if (nr.r < nr.w + 3.5 && q.pc && ux * (x - RX[nr.k]) + uz * (z - RZ[nr.k]) > 0.35 * nr.r) { q.pc[4] = 0.01; const [dx, dz] = segDir(nr.k), s = ((x - RX[nr.k]) * -dz + (z - RZ[nr.k]) * dx) >= 0 ? 1 : -1; JX.c = JX.c.filter(c => !(c.sd === s && Math.hypot(c.jx - x, c.jz - z) < nr.w + 4.5)); fatti.push([x, z]); continue; }
      if (nr.r > nr.w + q.hw + 10 || !tocca && nr.r > nr.w + 4) continue;
      const k = nr.k, [dx, dz] = segDir(k); let nx = RX[k] - x, nz = RZ[k] - z; const al = nx * dx + nz * dz; nx -= al * dx; nz -= al * dz; const rr = Math.hypot(nx, nz) || 1; nx /= rr; nz /= rr; const c = ux * nx + uz * nz, a = ux * dx + uz * dz; if (c < -0.35) continue;
      const sl = Math.max(-27, Math.min(27, rr * a / Math.max(c, 0.05))), K = Math.max(0, Math.min(RX.length - 1, k + Math.round((sl + al) / 3))), gx = RX[K] - x, gz = RZ[K] - z, D = Math.hypot(gx, gz); if (D > 36 || D < 0.5 || BR[K]) continue; fatti.push([x, z]);
      const h = Math.min(9, D * 0.5), cx = x + ux * h, cz = z + uz * h, n = Math.max(1, Math.ceil(D / 3)); let px = x, pz = z;
      for (let j = 1; j <= n; j++) { const t = j / n, v = 1 - t, X1 = v * v * x + 2 * v * t * cx + t * t * RX[K], Z1 = v * v * z + 2 * v * t * cz + t * t * RZ[K], L = Math.hypot(X1 - px, Z1 - pz); if (L > 0.05) { metti(px, pz, X1, Z1, q.hw, q.kind, 0); const mx = (px + X1) / 2, mz = (pz + Z1) / 2; jxCell(mx, mz, q.hw + 1.2); jxCand(mx, mz, (X1 - px) / L, (Z1 - pz) / L, q.hw, q.kind, 0.985); } px = X1; pz = Z1; } JX.att = (JX.att || 0) + 1; } }
  // un punto è sopra una strada laterale? (per non mettere marciapiedi, siepi, paletti e persone in mezzo al suo sbocco)
  function onSide(x, z, m) { const cx = Math.floor(x / 20), cz = Math.floor(z / 20);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = SR.cell.get((cx + a) + ',' + (cz + b)); if (l) for (const p of l) if (segD(x, z, [p[0], p[1]], [p[2], p[3]]) < p[4] + m) return true; }
    return jxOn(x, z, m) || cvOn(x, z, m) || rlOn(x, z, m) || pmOn(x, z); }
  let _srM = null;
  function srMats() { if (_srM) return _srM; const mk = (base, dots, a) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 2600; i++) { const v = dots[0] + Math.random() * dots[1] | 0; g.fillStyle = 'rgba(' + v + ',' + (v - a) + ',' + (v - 2 * a) + ',.45)'; g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random(), 1 + Math.random()); }
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4;
      return new T.MeshLambertMaterial({ map: t, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -1.5 }); };
    _srM = [mk('#4b4d4f', [58, 44], 0), mk('#9c8b6c', [110, 80], 8), mk('#8a7658', [90, 70], 10), mk('#5b5e60', [70, 80], 0)]; [1.5, 1.2, 1, 1.1].forEach((f, k) => { _srM[k].polygonOffsetFactor = _srM[k].polygonOffsetUnits = -f; }); return _srM; }   // dove si incrociano vince l'asfalto
  // quota del prato come è disegnato davvero (quadri di 6,25 m divisi in due triangoli): sul ripido copriva l'asfalto delle strade laterali
  const MY = { m: new Map(), t: 0 };
  function magY(x, z) { const now = performance.now(); if (now - MY.t > 400 || MY.m.size > 6000) { MY.m.clear(); MY.t = now; } const s = CH / 80, i = Math.floor(x / s), j = Math.floor(z / s), u = x / s - i, v = z / s - j, n = (a, b) => { const k = a * 1e6 + b; let y = MY.m.get(k); if (y === undefined) MY.m.set(k, y = terrainY(a * s, b * s, false, true)); return y; };
    const b = n(i + 1, j), c = n(i, j + 1); if (u + v <= 1) { const a = n(i, j); return a + (b - a) * u + (c - a) * v; } const d = n(i + 1, j + 1); return d + (c - d) * (1 - u) + (b - d) * (1 - v); }
  // sotto la strada del giro non si sporge mai
  function srY(x, z) { const nr = nearRoad(x, z, 12.5); if (nr && !BR[nr.k]) { if (nr.r < nr.w - 0.1) return nr.y - 0.05; if (nr.r < 10.25) { const y = nr.y + 0.02 - 0.3 * Math.max(0, nr.r - nr.w) / (10.25 - nr.w); if (nr.r < nr.w + 1.5) return y; const m = magY(x, z), f = Math.max(0, nr.r - nr.w - 3.6) * 0.8; return Math.max(Math.min(y, Math.max(m + 0.2, y - f)), Math.min(m + 0.06 + Math.min(0.14, f), y + (nr.r - nr.w - 1.5) * 0.35 + f)); } } return magY(x, z) + 0.2; }
  function srChunk(ch, add) { const l = (SR.byCh.get(ch.ci + ',' + ch.cj) || []).filter(p => !p[8] && !(p[5] && pzH.size && (pkOn(p[0], p[1]) || pkOn(p[2], p[3]))) && !(PM.L.length && pmOn((p[0] + p[2]) / 2, (p[1] + p[3]) / 2))); if (!l.length) return; const P = [[], [], [], []], U = [[], [], [], []];   // 3 = ciclabile asfaltata
    // vicino alla strada del giro ogni pezzo si taglia a fettine e si tengono solo quelle fuori dall'asfalto: le sterrate si fermano al bordo, le strade laterali entrano di 40 cm (lì c'è il raccordo)
    const l2 = []; for (const p of l) { const [x0, z0, x1, z1, hw, kind] = p, nr = nearRoad((x0 + x1) / 2, (z0 + z1) / 2, 5.6 + hw + 4); if (!nr) { l2.push(p); continue; }
      const L = Math.hypot(x1 - x0, z1 - z0) || 1, px = -(z1 - z0) / L * hw, pz = (x1 - x0) / L * hw, n = Math.max(2, Math.ceil(L / 0.5)), at = t => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t], via = (x, z, m) => { const q = nearRoad(x, z, 6.6); return q && !BR[q.k] && q.r < q.w + m && !oltreGiro(x, z, q.k); };
      const fuori = k => { const a = at(k / n), b = at((k + 1) / n), c = at((k + 0.5) / n); if (!kind) return !via(c[0], c[1], -0.4); return !via(c[0], c[1], 0.05) && ![a, b].some(q => via(q[0] + px, q[1] + pz, 0.05) || via(q[0] - px, q[1] - pz, 0.05)); };
      for (let k = 0; k < n; k++) { if (!fuori(k)) continue; let j = k; while (j + 1 < n && fuori(j + 1)) j++; const a = at(k / n), b = at((j + 1) / n); l2.push([a[0], a[1], b[0], b[1], hw, kind, kind > 0 || k > 0, kind > 0 || j + 1 < n, 0, p[9]]); k = j; } }
    for (const [x0, z0, x1, z1, hw, kind, t0, t1, , ci] of l2) { const L = Math.hypot(x1 - x0, z1 - z0) || 1, ux = (x1 - x0) / L, uz = (z1 - z0) / L, nx = -uz * hw, nz = ux * hw, ex = ux * 0.35, ez = uz * 0.35;
      const A = t0 ? [x0, z0] : [x0 - ex, z0 - ez], B = t1 ? [x1, z1] : [x1 + ex, z1 + ez], pts = [[A[0] - nx, A[1] - nz], [A[0] + nx, A[1] + nz], [B[0] + nx, B[1] + nz], [B[0] - nx, B[1] - nz]].map(p => [p[0], srY(p[0], p[1]), p[1]]);
      const v0 = (x0 * 0.7 + z0 * 0.3) / 4, v1 = v0 + L / 4, uw = hw / 2;
      if (L1 && hw > 1.2 && nearRoute(x0, z0, 120)) { const gob = ([a, b]) => srY((pts[a][0] + pts[b][0]) / 2, (pts[a][2] + pts[b][2]) / 2) - (pts[a][1] + pts[b][1]) / 2; if (Math.max(gob([0, 1]), gob([3, 2]), gob([0, 2])) > 0.07) { const ki = ci ? 3 : kind, p = (s, t) => { const x = (pts[0][0] * (1 - s) + pts[1][0] * s) * (1 - t) + (pts[3][0] * (1 - s) + pts[2][0] * s) * t, z = (pts[0][2] * (1 - s) + pts[1][2] * s) * (1 - t) + (pts[3][2] * (1 - s) + pts[2][2] * s) * t; const m = nearRoad(x, z, 6.6); return [x, srY(x, z) + (m && m.r < m.w + 0.4 ? 0 : 0.03), z, uw * s, v0 + (v1 - v0) * t]; }; for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) { const A = p(a / 4, b / 2), B = p((a + 1) / 4, b / 2), C = p((a + 1) / 4, (b + 1) / 2), D = p(a / 4, (b + 1) / 2); for (const q of [A, B, C, A, C, D]) { P[ki].push(q[0], q[1], q[2]); U[ki].push(q[3], q[4]); } } continue; } }
      [[0, 0, v0], [1, uw, v0], [2, uw, v1], [0, 0, v0], [2, uw, v1], [3, 0, v1]].forEach(([k, u, v]) => { P[ci ? 3 : kind].push(...pts[k]); U[ci ? 3 : kind].push(u, v); }); }
    if (L1) { const F = new Map(), kk = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2); for (const p of l) { if (p[4] < 1.2) continue; const L = Math.hypot(p[2] - p[0], p[3] - p[1]) || 1, ux = (p[2] - p[0]) / L, uz = (p[3] - p[1]) / L; for (const [x, z, a, b] of [[p[0], p[1], ux, uz], [p[2], p[3], -ux, -uz]]) { const k = kk(x, z); let e = F.get(k); if (!e) F.set(k, e = []); e.push([x, z, a, b, p]); } }
      for (const e of F.values()) { if (e.length < 2) continue; let gira = false; for (let i = 0; i < e.length && !gira; i++) for (let j = 0; j < i; j++) { const c = e[i][2] * e[j][2] + e[i][3] * e[j][3]; if (c > -0.985 && c < 0.985) { gira = true; break; } } if (!gira) continue; const p = e.reduce((a, b) => b[4][4] < a[4][4] ? b : a), [x, z] = p, hw = p[4][4], kd = p[4][9] ? 3 : p[4][5], nr = nearRoad(x, z, 12 + hw); if (nr && nr.r < nr.w + (kd ? hw : 0)) continue; if (!nearRoute(x, z, 160)) continue;
        const n = hw > 2 ? 14 : 8, y0 = srY(x, z); for (let k = 0; k < n; k++) { const q = [[x, z], [x + Math.cos((k + 1) / n * 6.2832) * hw, z + Math.sin((k + 1) / n * 6.2832) * hw], [x + Math.cos(k / n * 6.2832) * hw, z + Math.sin(k / n * 6.2832) * hw]]; if (!kd && q.some(v => { const m = nearRoad(v[0], v[1], 6.6); return m && m.r < m.w - 0.4; })) continue; for (const v of q) { P[kd].push(v[0], srY(v[0], v[1]), v[1]); U[kd].push(v[0] / 4, v[1] / 4); } } } }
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
  const jxP = c => srY(c.jx + c.sx * (c.hw + 9), c.jz + c.sz * (c.hw + 9));
  function jxCtl(dist) { const now = performance.now(); if (now - (JX.ct || 0) < 2500 || !JX.grp) return; JX.ct = now; const k = dist / 3; for (const c of JX.c) if (c.yq !== undefined && c.i > k - 30 && c.i < k + 350 && Math.abs(jxP(c) - c.yq) > 0.2) { jxSoon(); return; } }
  function jxCand(mx, mz, ux, uz, hw, kind, obl) { if (PM.L.length && pmOn(mx, mz)) return; const w = ROAD_W / 2; let i = segNearIdx(mx, mz, w + hw + 6); if (i >= 0 && DUP[i]) { const o = i; let b = 49; i = -1; const a = Math.floor(RX[o] / HC), c = Math.floor(RZ[o] / HC); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const k of hash.get((a + u) + ',' + (c + v)) || []) { const q = (RX[k] - RX[o]) ** 2 + (RZ[k] - RZ[o]) ** 2; if (!DUP[k] && q < b) { b = q; i = k; } } } if (i < 0 || BR[i]) return; const [dx, dz] = segDir(i), nx = -dz, nz = dx;
    const sd = ((mx - RX[i]) * nx + (mz - RZ[i]) * nz) >= 0 ? 1 : -1; let sx = ux, sz = uz; if ((sx * nx + sz * nz) * sd < 0) { sx = -sx; sz = -sz; } if (Math.abs(sx * dx + sz * dz) > (obl || 0.75)) return;
    for (const c of JX.c) if (c.sd === sd && Math.abs(c.i - i) < 6 && Math.hypot(RX[c.i] - RX[i], RZ[c.i] - RZ[i]) < 10) { if (hw > c.hw) { c.hw = hw; c.kind = kind; } return; }
    let jx = RX[i], jz = RZ[i]; const den = sx * dz - sz * dx; if (Math.abs(den) > 0.25) { const a = ((RX[i] - mx) * dz - (RZ[i] - mz) * dx) / den; const qx = mx + sx * a, qz = mz + sz * a; if (Math.hypot(qx - RX[i], qz - RZ[i]) < 6) { jx = qx; jz = qz; } }
    JX.c.push({ i, sd, sx, sz, hw, kind, jx, jz }); jxCell(jx + sx * (w + 1.5), jz + sz * (w + 1.5), hw + Math.min(4, 1.5 + hw * 0.6) + 0.5); jxSoon(); }
  function rgAdd(cx, cz, R) { if (JX.rings.some(r => Math.hypot(r.cx - cx, r.cz - cz) < 6)) return; if (ZP.on && Math.hypot(X(ZP.rlo) - cx, Z(ZP.rla) - cz) < 18) return;
    JX.rings.push({ cx, cz, R }); jxSoon(); }
  // rotonde da sapere PRIMA di unire i ripassi: solo dove il giro torna indietro sulla stessa strada. Se la mappa tarda più di 9 s (intanto si è in «Prepara la bici») si fa come prima
  const RGP = []; let RGS = new Uint8Array(0);
  function rgAnello(Ln) { if (Ln.length < 7) return null; const a = Ln[0], b = Ln[Ln.length - 1]; if (Math.hypot(X(a[0]) - X(b[0]), Z(a[1]) - Z(b[1])) >= 1.5) return null;
    let cx = 0, cz = 0; Ln.forEach(p => { cx += X(p[0]); cz += Z(p[1]); }); cx /= Ln.length; cz /= Ln.length; let rs = 0, mn = 1e9, mx = 0; Ln.forEach(p => { const r = Math.hypot(X(p[0]) - cx, Z(p[1]) - cz); rs += r; mn = Math.min(mn, r); mx = Math.max(mx, r); });
    const R = rs / Ln.length; return R >= 5 && R <= 40 && mx - mn < R * 0.4 ? { cx, cz, R } : null; }
  async function rgPrima() { const N = RX.length, S = new Set(); RGS = new Uint8Array(N);
    for (let i = 60; i < N - 1; i += 3) { const cx = Math.floor(RX[i] / HC), cz = Math.floor(RZ[i] / HC), dx = RX[i + 1] - RX[i - 1], dz = RZ[i + 1] - RZ[i - 1]; let ok = false;
      for (let a = -1; a <= 1 && !ok; a++) for (let b = -1; b <= 1 && !ok; b++) for (const k of hash.get((cx + a) + ',' + (cz + b)) || []) { if (k >= i - 60) break; if (k && Math.hypot(RX[k] - RX[i], RZ[k] - RZ[i]) < 14 && (RX[k + 1] - RX[k - 1]) * dx + (RZ[k + 1] - RZ[k - 1]) * dz < 0) { ok = true; break; } }
      if (ok) S.add(Math.floor(lon2tx(LON(RX[i]), VTZ)) + ',' + Math.floor(lat2ty(LAT(RZ[i]), VTZ))); }
    if (!S.size) return; const t0 = performance.now(), L = [...S]; let q = 0, fine = false;
    const uno = async () => { while (q < L.length && !fine) { const [x, y] = L[q++].split(',').map(Number); try { const TR = (await vtTile(VTZ, x, y)).layers.transportation; if (TR && !fine) for (let n = 0; n < TR.length; n++) { const f = TR.feature(n), p = f.properties; if (!SRW[p.class] || p.class === 'path' || p.class === 'track' || p.brunnel === 'tunnel') continue;
      const g = f.toGeoJSON(x, y, VTZ).geometry; for (const Ln of g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []) { const o = rgAnello(Ln); if (o && !RGP.some(u => Math.hypot(u.cx - o.cx, u.cz - o.cz) < 6)) RGP.push(o); } } } catch (e) {} } };
    await Promise.race([Promise.all([0, 1, 2, 3, 4, 5].map(uno)), new Promise(z => setTimeout(z, 9000))]); fine = true;
    log('3D: rotonde guardate prima di unire andata e ritorno: ' + RGP.length + ' (' + L.length + ' tessere, ' + Math.round(performance.now() - t0) + ' ms)'); }
  function rgDentro() { const I = new Uint8Array(RX.length); for (const r of RGP) for (let i = 0; i < I.length; i++) if (Math.hypot(RX[i] - r.cx, RZ[i] - r.cz) < r.R + 4) I[i] = 1; return I; }
  // ---------- RACCORDI (01/01/2027) ----------
  // Attorno a ogni sbocco si guarda l'asfalto tutto insieme (giro, strade laterali, rotonde) su una griglia fine e si riempiono gli angoli come farebbe un cerchio di raggio Rc che rotola lungo i bordi:
  // vale per ogni angolo e per più strade insieme, non gonfia i tratti diritti e non passa mai sopra la strada del giro. Uno alla volta, solo vicino a chi pedala
  const JM = { m: new Map(), t: 0, n: 0, ms: 0, max: 0 };
  function jmSeg(c) { let n = 0; const a = Math.floor(c.jx / 20), b = Math.floor(c.jz / 20); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += (SR.cell.get((a + i) + ',' + (b + j)) || []).length; return n + '|' + hwOf(c.i).toFixed(1) + '|' + c.hw + '|' + JX.rings.length + '|' + Math.round(jxP(c) / 0.15) + '|' + Math.round(RY[c.i] / 0.1); }
  function* jmFai(c) { let tp = performance.now(), tot = 0; const pausa = () => performance.now() - tp > 4, giu = () => { const d = performance.now() - tp; tot += d; JM.max = Math.max(JM.max, d); }; const w0 = hwOf(c.i), [dx, dz] = segDir(c.i), ox = -dz * c.sd, oz = dx * c.sd, sn = Math.max(0.3, Math.abs(c.sx * ox + c.sz * oz)), kind = c.kind ? 1 : 0, Rc = (kind ? 2.5 : Math.min(6, 2 + c.hw)) * Math.max(0.3, Math.min(1, (sn - 0.2) / 0.6)), h = MIN ? 0.9 : L2 ? 0.6 : 0.9, Hh = Math.min(21, (c.hw + Rc) / sn + 4), cx = c.jx + ox * w0 + c.sx * 3, cz = c.jz + oz * w0 + c.sz * 3;
    const Hg = Hh + Rc + 1.5, i0 = Math.floor((cx - Hg) / h), j0 = Math.floor((cz - Hg) / h), N = Math.ceil(2 * Hg / h) + 1, M = N * N, D = new Float32Array(M).fill(99), DR = new Float32Array(M).fill(99), E = new Float32Array(M).fill(-99), DS = new Float32Array(M).fill(99), pad = Rc + 1.5;
    const seg = (A, ax, az, bx, bz, w) => { const u0 = Math.max(0, Math.floor((Math.min(ax, bx) - w - pad) / h) - i0), u1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx) + w + pad) / h) - i0), v0 = Math.max(0, Math.floor((Math.min(az, bz) - w - pad) / h) - j0), v1 = Math.min(N - 1, Math.ceil((Math.max(az, bz) + w + pad) / h) - j0), ex = bx - ax, ez = bz - az, LL = ex * ex + ez * ez || 1;
      for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const x = (u + i0) * h - ax, z = (v + j0) * h - az, t = Math.max(0, Math.min(1, (x * ex + z * ez) / LL)), d = Math.hypot(x - ex * t, z - ez * t) - w, k = v * N + u; if (d < A[k]) A[k] = d; } };
    const lim = Hg * 1.5 + 12; for (let i = 0; i + 1 < RX.length; i++) if (Math.abs(RX[i] - cx) < lim && Math.abs(RZ[i] - cz) < lim && !BR[i]) seg(DR, RX[i], RZ[i], RX[i + 1], RZ[i + 1], hwOf(i));
    const q = Math.ceil((Hg + 8) / 20), a = Math.floor(cx / 20), b = Math.floor(cz / 20); for (let i = -q; i <= q; i++) for (let j = -q; j <= q; j++) for (const p of SR.cell.get((a + i) + ',' + (b + j)) || []) if (!p[8] && p[5] !== 2 && (p[5] ? 1 : 0) === kind) seg(DS, p[0], p[1], p[2], p[3], p[4]);
    for (let k = 0; k < M; k++) D[k] = Math.min(DR[k], DS[k]); if (pausa()) { giu(); yield; tp = performance.now(); }
    const AN = JX.rings.filter(g => Math.hypot(g.cx - cx, g.cz - cz) < g.R + 4 + Hh * 1.5), inA = (x, z, m) => AN.some(g => Math.hypot(g.cx - x, g.cz - z) < g.R + 3.2 - m);
    if (AN.length) for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) { const x = (u + i0) * h, z = (v + j0) * h, k = v * N + u; for (const g of AN) D[k] = Math.min(D[k], Math.hypot(g.cx - x, g.cz - z) - g.R - 3.2); }
    // distanza dal «fuori» (punti a Rc dai bordi): dove il cerchio non arriva è angolo da riempire
    const br = h * 0.75, O = []; for (let k = 0; k < M; k++) if (Math.abs(D[k] - Rc) < br) O.push(k); const nr = Math.ceil((Rc + h) / h), W = new Float32Array(M).fill(99);
    for (const k of O) { const u = k % N, v = (k / N) | 0, f = Rc - D[k]; for (let y = Math.max(0, v - nr); y <= Math.min(N - 1, v + nr); y++) for (let x = Math.max(0, u - nr); x <= Math.min(N - 1, u + nr); x++) { const m = y * N + x; if (D[m] <= -0.3 || D[m] >= Rc) continue; const d = Math.hypot(x - u, y - v) * h + f; if (d < W[m]) W[m] = d; } }
    if (pausa()) { giu(); yield; tp = performance.now(); } for (let k = 0; k < M; k++) E[k] = D[k] >= Rc ? -1 : Math.min(DR[k] + (ST[c.i] ? 0.5 : 0.03), Math.max(-D[k], W[k] > 90 ? 0.5 : W[k] - Rc - 0.12));
    // solo dal lato dello sbocco: in una curva secca non si riempie l'angolo interno della strada del giro
    const lato = (x, z) => { let b = 1e9, q = c.i; for (let k = Math.max(0, c.i - 12); k <= Math.min(RX.length - 1, c.i + 12); k++) { const e = (RX[k] - x) ** 2 + (RZ[k] - z) ** 2; if (e < b) { b = e; q = k; } } const [ex, ez] = segDir(q); return ((x - RX[q]) * -ez + (z - RZ[q]) * ex) * c.sd > 0; };
    const P = [], U = [], YC = new Map(), Y = (x, z) => { const kk = Math.round(x * 20) + ',' + Math.round(z * 20); let y = YC.get(kk); if (y === undefined) { const n = nearRoad(x, z, 12); y = n && n.r < n.w + 0.6 && !BR[n.k] ? n.y + 0.035 : srY(x, z) + 0.03; YC.set(kk, y); } return y; };
    for (let v = 1; v < N - 2; v++) { if (pausa()) { giu(); yield; tp = performance.now(); } for (let u = 1; u < N - 2; u++) { const K = [v * N + u, v * N + u + 1, (v + 1) * N + u + 1, (v + 1) * N + u]; let n = 0, mr = 99, md = -99; for (const k of K) { if (E[k] > 0) n++; if (DR[k] < mr) mr = DR[k]; if (DS[k] > md) md = DS[k]; } if (!n) continue;
      if (md < -0.75 && mr > 2.4) continue; if (kind && md < 0 && mr > 1) continue; const x = (u + i0 + 0.5) * h, z = (v + j0 + 0.5) * h; if (Math.hypot(x - cx, z - cz) > Hh - 0.5 || AN.length && inA(x, z, 0.5)) continue; const ck = (u + i0) + ',' + (v + j0) + ',' + kind; if (c.cl.has(ck)) continue; if (mr < 5 && !lato(x, z)) continue;
      const Cn = [[u, v], [u + 1, v], [u + 1, v + 1], [u, v + 1]], G = []; for (let e = 0; e < 4; e++) { const f = (e + 1) & 3, A = E[K[e]], B = E[K[f]]; if (A > 0) G.push(Cn[e]); if (A > 0 !== B > 0) { const t = A / (A - B); G.push([Cn[e][0] + (Cn[f][0] - Cn[e][0]) * t, Cn[e][1] + (Cn[f][1] - Cn[e][1]) * t]); } }
      for (let e = 1; e + 1 < G.length; e++) for (const g of [G[0], G[e + 1], G[e]]) { const X0 = (g[0] + i0) * h, Z0 = (g[1] + j0) * h; P.push(X0, Y(X0, Z0), Z0); U.push(X0 / 4, Z0 / 4); } } }
    // la riga bianca continua del bordo si interrompe davanti allo sbocco
    if (!kind) for (let k = Math.max(0, c.i - 9); k < Math.min(RX.length - 1, c.i + 9); k++) for (let t = 0; t < 1; t += 0.25) { const [ex, ez] = segDir(k), w = hwOf(k), at = (f, o) => [RX[k] + (RX[k + 1] - RX[k]) * f - ez * c.sd * o, RY[k] + (RY[k + 1] - RY[k]) * f + 0.035, RZ[k] + (RZ[k + 1] - RZ[k]) * f + ex * c.sd * o], m = at(t + 0.125, w + 0.7), u = Math.round(m[0] / h) - i0, v = Math.round(m[2] / h) - j0; if (u < 0 || v < 0 || u >= N || v >= N || DS[v * N + u] > -0.3 || DR[v * N + u] < 0.1) continue;
      const q = [at(t, w - 0.42), at(t + 0.25, w - 0.42), at(t + 0.25, w + 0.06), at(t, w + 0.06)]; for (const e of [0, 1, 2, 0, 2, 3]) { P.push(...q[e]); U.push(q[e][0] / 4, q[e][2] / 4); } }
    // riga della precedenza: segue il bordo della strada del giro, quindi è giusta con qualsiasi angolo
    const Q = [], QU = []; if (L1 && !MIN && !kind && townSide(c.i, c.sd)) for (let v = 1; v < N - 2; v++) { if (pausa()) { giu(); yield; tp = performance.now(); } for (let u = 1; u < N - 2; u++) { const K = [v * N + u, v * N + u + 1, (v + 1) * N + u + 1, (v + 1) * N + u], S = K.map(k => D[k] > 2.2 ? -1 : Math.min(DR[k], -E[k] + 0.25, E[k] + 1.8)); if (!S.some(f => f > 0)) continue; const x = (u + i0 + 0.5) * h, z = (v + j0 + 0.5) * h; if (DR[K[0]] > 7 || Math.hypot(x - cx, z - cz) > Hh - 0.5 || !lato(x, z) || nearBldPoly(x, z) < 0.35 || AN.length && inA(x, z, -0.3)) continue;
      const Cn = [[u, v], [u + 1, v], [u + 1, v + 1], [u, v + 1]], G = []; for (let e = 0; e < 4; e++) { const f = (e + 1) & 3, A = S[e], B = S[f]; if (A > 0) G.push(Cn[e]); if (A > 0 !== B > 0) { const t = A / (A - B); G.push([Cn[e][0] + (Cn[f][0] - Cn[e][0]) * t, Cn[e][1] + (Cn[f][1] - Cn[e][1]) * t]); } }
      for (let e = 1; e + 1 < G.length; e++) for (const g of [G[0], G[e + 1], G[e]]) { const X0 = (g[0] + i0) * h, Z0 = (g[1] + j0) * h; Q.push(X0, Y(X0, Z0) + 0.02, Z0); QU.push(X0 / 1.6, Z0 / 1.6); } } }
    const V = []; if (!kind && c.hw >= 2.4 && !ST[c.i] && !AN.length && sn > 0.45) { const va = (A, x, z) => { const u = Math.round(x / h) - i0, v = Math.round(z / h) - j0; return u < 0 || v < 0 || u >= N || v >= N ? 99 : A[v * N + u]; }; let n = 0;
      for (let k = Math.max(0, c.i - 7); k < Math.min(RX.length - 1, c.i + 7); k++) for (let t = 0; t < 1; t += 0.27) { const [ex, ez] = segDir(k), o = hwOf(k) + 0.75, x = RX[k] + (RX[k + 1] - RX[k]) * t - ez * c.sd * o, z = RZ[k] + (RZ[k + 1] - RZ[k]) * t + ex * c.sd * o; if (va(DS, x, z) > -0.5 || va(DR, x, z) < 0.3 || n > 16) continue; n++;
        const y = Y(x, z) + 0.025, p = (l, m) => [x + ex * l - ez * m, y, z + ez * l + ex * m], A = p(-0.25, -0.16), B = p(0.25, -0.16), C = p(0.25, 0.16), F = p(-0.25, 0.16); V.push(...A, ...C, ...B, ...A, ...F, ...C); } }
    const G = new T.Group(), M0 = jxMats(); [[Q, walkMat(), QU], [P, M0.mouth[kind], U], [V, M0.white]].forEach(([p, mt, uv]) => { if (!p.length) return; for (let e = 0; e < p.length; e += 9) if ((p[e + 5] - p[e + 2]) * (p[e + 6] - p[e]) - (p[e + 3] - p[e]) * (p[e + 8] - p[e + 2]) < 0) { for (let f = 0; f < 3; f++) { const a = p[e + 3 + f]; p[e + 3 + f] = p[e + 6 + f]; p[e + 6 + f] = a; } if (uv) for (let f = 0; f < 2; f++) { const o = e / 3 * 2, a = uv[o + 2 + f]; uv[o + 2 + f] = uv[o + 4 + f]; uv[o + 4 + f] = a; } }   // facce tutte verso l'alto: di rovescio venivano nere
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); const nn = new Float32Array(p.length); for (let e = 1; e < nn.length; e += 3) nn[e] = 1; g.setAttribute('normal', new T.BufferAttribute(nn, 3)); mt.side = T.DoubleSide; const m = new T.Mesh(g, mt); m.receiveShadow = true; G.add(m); });
    giu(); JM.n++; JM.ms += tot; return G; }
  function jmVia(k) { const o = JM.m.get(k); if (!o) return; sc.remove(o.g); o.g.children.forEach(m => m.geometry.dispose()); JM.m.delete(k); }
  function jmTick(dist) { const now = performance.now(); if (JM.g && sc) { const q = JM.g, r = q.g.next(); if (r.done) { JM.g = null; jmVia(q.c); sc.add(r.value); JM.m.set(q.c, { g: r.value, s: q.s }); } return; } if (now - JM.t < 120 || !sc || !C3.ready) return; JM.t = now; const k0 = Math.max(0, Math.min(RX.length - 1, Math.round(dist / 3))), kf = Math.min(RX.length - 1, k0 + 70), x0 = RX[k0], z0 = RZ[k0], xf = RX[kf], zf = RZ[kf], Rv = MIN ? 130 : LEG ? 190 : 250, lont = c => Math.min(Math.hypot(RX[c.i] - x0, RZ[c.i] - z0), Math.hypot(RX[c.i] - xf, RZ[c.i] - zf)), vis = c => lont(c) < Rv; let best = null, bd = 1e9; if (now - (JM.tt || 0) > 480) { JM.tt = now; tsCtl(k0); }
    for (const [k, o] of JM.m) if (!vis(k) || JX.c.indexOf(k) < 0) { jmVia(k); return; }
    const KK = [...JM.m.keys()]; if (KK.length) { JM.q = ((JM.q || 0) + 1) % KK.length; const o = JM.m.get(KK[JM.q]); if (!o.vec) o.vec = o.s !== jmSeg(KK[JM.q]); }
    for (const c of JX.c) { if (!vis(c) || BR[c.i] || BR[c.i - 2] || BR[c.i + 2]) continue; const o = JM.m.get(c); if (o && !o.vec) continue; const d = lont(c) + (o ? 300 : 0); if (d < bd) { bd = d; best = c; } }
    if (!best) return; best.cl = new Set(); JM.g = { c: best, s: jmSeg(best), g: jmFai(best) }; }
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
  function stripIdx() { const N = RX.length, no = new Uint8Array(N); for (let i = 0; i < N; i++) if (BR[i] || TN[i] || PM.L.length && pmOn(RX[i], RZ[i])) no[i] = 1; for (const x of RL.x) if (!x.t) for (let i = Math.max(0, x.k - 1); i <= Math.min(N - 1, x.k + 1); i++) no[i] = 1; for (const r of JX.rings) for (let i = 0; i < N; i++) if (!no[i] && (RGS[i] || Math.hypot(RX[i] - r.cx, RZ[i] - r.cz) < r.R + 3)) no[i] = 1;
    const sPk = (i, q) => { const [nx, nz] = nor(i), o = (hwOf(i) + 3) * (q ? 1 : -1); return pkOn(RX[i] + nx * o, RZ[i] + nz * o) || pkOn(RX[i] + nx * o * 0.75, RZ[i] + nz * o * 0.75); };
    STRIPS.forEach((g, q) => { const gi = [], gt = []; for (let i = 0; i < N - 1; i++) if (!(DUP[i] && DUP[i + 1]) && !no[i] && !no[i + 1] && !(pzH.size && sPk(i, q))) { const k = i * 2; (TSS[i * 2 + q] === 2 ? gt : gi).push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } g.setIndex(gi); let m = TSM[q]; if (!m && gt.length) { const g2 = new T.BufferGeometry(); g2.setAttribute('position', g.attributes.position); g2.setAttribute('normal', g.attributes.normal); m = TSM[q] = new T.Mesh(g2, new T.MeshLambertMaterial({ color: new T.Color(0xa8a08e).convertSRGBToLinear(), side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.frustumCulled = false; m.receiveShadow = true; sc.add(m); } if (m) m.geometry.setIndex(gt); }); }
  // in paese la striscia d'erba tra marciapiede e case diventa terra chiara (01/01/2027): si guarda un tratto alla volta, quando case e zone abitate sono arrivate
  const TSS = [], TSM = [], TSC = { i: -1, n: 0 };
  function tsCtl(k0) { if (!L1) return; const a = Math.max(0, k0 - 40), b = Math.min(RX.length - 1, k0 + 330); if (TSC.i < a || TSC.i >= b) { TSC.i = a; if (TSC.n) { TSC.n = 0; stripIdx(); return; } } const e = Math.min(b, TSC.i + 30); for (let i = TSC.i; i < e; i++) for (const q of [0, 1]) { const ch = chunks.get(Math.floor(RX[i] / CH) + ',' + Math.floor(RZ[i] / CH)); if (!ch || !ch.near) continue; const v = townSide(i, q ? 1 : -1) ? 2 : 1, k = i * 2 + q; if (TSS[k] !== v) { if (v === 2 || TSS[k] === 2) TSC.n++; TSS[k] = v; } } TSC.i = e; }
  // 26/12/2026: via i paletti rimasti sull'asfalto delle rotonde (i pezzi di mondo nascono prima che le rotonde siano note)
  function jxPosts() { const z0m = new T.Matrix4().makeScale(0, 0, 0); chunks.forEach(ch => { if (!ch.grp) return; ch.grp.children.forEach(o => { if (!o.userData.posts) return; let u = false; o.userData.posts.forEach((p, k) => { if (JX.rings.some(r => Math.hypot(p[0] - r.cx, p[2] - r.cz) < r.R + 3.5)) { o.setMatrixAt(k, z0m); u = true; } }); if (u) o.instanceMatrix.needsUpdate = true; }); }); }
  function jxBuild() { if (!sc || !C3.ready) return; if (JX.nr !== JX.rings.length) { JX.nr = JX.rings.length; stripIdx(); jxPosts(); } if (JX.grp) { sc.remove(JX.grp); JX.grp.traverse(o => { if (o.geometry && o.userData.own) o.geometry.dispose(); }); }
    const G = new T.Group(); JX.grp = G; let w = ROAD_W / 2; const M = jxMats(), S = shared(), why = JX.why = { incroci: 0, rotonde: 0, cartelli: 0, saltati: 0 };
    const dash = [], signs = [], IP = new Map(), put = (geo, mt, x, y, z, yaw, s) => { let l = IP.get(mt); if (!l) IP.set(mt, l = { geo, L: [] }); l.L.push([x, y, z, yaw, s]); };   // pali e cartelli istanziati: pochi oggetti da disegnare
    const place = (x, y, z, yaw, mats) => { put(S.spole, M.pole, x, y + 1.2, z, 0, 1); mats.forEach(([mt, h, s]) => put(S.plate, mt, x + Math.sin(yaw) * 0.06, y + h, z + Math.cos(yaw) * 0.06, yaw, s)); signs.push([x, z]); why.cartelli++; };
    const free = (x, z) => !signs.some(p => Math.hypot(p[0] - x, p[1] - z) < 25);
    const inRing = (x, z, e) => JX.rings.some(r => Math.hypot(x - r.cx, z - r.cz) < r.R + 3.5 + e);
    // --- sbocchi delle strade laterali ---
    const P = [[], []]; for (const c of JX.c) c.yq = jxP(c);
    for (const c of JX.c) { if (BR[c.i] || BR[c.i - 2] || BR[c.i + 2]) { why.saltati++; continue; } if (inRing(c.jx, c.jz, c.hw + 6)) { why.saltati++; continue; }
      w = hwOf(c.i); const i = c.i, [dx, dz] = segDir(i), nx = -dz * c.sd, nz = dx * c.sd, sx = c.sx, sz = c.sz, px = -sz, pz = sx, hw = c.hw, Rc = Math.min(4, 1.5 + hw * 0.6), det = -sx * dz + dx * sz; if (Math.abs(det) < 0.3) { why.saltati++; continue; }
      const cor = sg => { const rx = nx * w - px * hw * sg, rz = nz * w - pz * hw * sg, b = (rx * -dz + dx * rz) / det, a = (sx * rz - sz * rx) / det; return { a, b, x: c.jx + nx * w + dx * a, z: c.jz + nz * w + dz * a }; };
      const L = cor(1), R = cor(-1); if (Math.abs(L.a) > 14 || Math.abs(R.a) > 14) { why.saltati++; continue; }
      why.incroci++;
      if (c.kind === 0 && hw >= 2.4 && !ST[c.i]) { const bE = Math.max(L.b, R.b) + 0.7; 
        const rx = sz, rz = -sx, sp = [c.jx + sx * (bE + 1.2) + rx * (hw + 0.7), c.jz + sz * (bE + 1.2) + rz * (hw + 0.7)];
        if (offRoad(sp[0], sp[1], 0.5) && free(sp[0], sp[1])) place(sp[0], srY(sp[0], sp[1]), sp[1], Math.atan2(sx, sz), [[M.prec, 2.0, 0.8]]);
        if (hw >= 3) { let k = i; while (k > 0 && RD[i] - RD[k] < 55) k--; if (RD[i] - RD[k] >= 50 && !inRing(RX[k], RZ[k], 20)) { const [ex, ez] = segDir(k), x = RX[k] - ez * (w + 0.9), z = RZ[k] + ex * (w + 0.9);
          if (offRoad(x, z, 0.4) && free(x, z)) place(x, RY[k], z, Math.atan2(-ex, -ez), [[M.inc, 2.1, 0.85]]); } } } }
    if (0) P.forEach((pp, k) => { if (!pp.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pp, 3)); const uv = []; for (let j = 0; j < pp.length; j += 3) uv.push(pp[j] / 4, pp[j + 2] / 4); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      const ms = new T.Mesh(g, M.mouth[k]); ms.userData.own = true; ms.receiveShadow = true; ms.frustumCulled = false; G.add(ms); });
    // 29/12/2026: il giro finisce (o parte) su un'altra strada: slargo d'asfalto, così tra le due non restano buchi. Sta sotto la strada del giro e le sue righe.
    { const n = RX.length - 1, C = Math.hypot(RX[n] - RX[0], RZ[n] - RZ[0]) < 60 ? [] : JX.c.filter(c => c.kind === 0 && c.hw >= 2.4 && !BR[c.i] && (c.i >= n - 4 || c.i <= 4)); const V = [], U = [], y = (x, z) => { const q = nearRoad(x, z, 6); return q && q.r < q.w + 0.6 ? q.y - 0.06 : srY(x, z) + 0.07; };
      for (const c of C) { const R = c.hw + 5, p = (j, k) => { const a = k / 36 * 6.2832, x = c.jx + Math.cos(a) * R * j / 6, z = c.jz + Math.sin(a) * R * j / 6; return [x, y(x, z), z]; }; for (let j = 0; j < 6; j++) for (let k = 0; k < 36; k++) { const a = p(j, k), b = p(j, k + 1), d = p(j + 1, k), e = p(j + 1, k + 1); for (const q of j ? [a, b, d, b, e, d] : [a, e, d]) { V.push(...q); U.push(q[0] / 4, q[2] / 4); } } }
      if (V.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); const ms = new T.Mesh(g, srMats()[0]); ms.userData.own = true; ms.receiveShadow = true; ms.frustumCulled = false; G.add(ms); } }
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
        bush.castShadow = true; bush.frustumCulled = false; if (!r.chiesa) G.add(bush); }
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
      why.paesi = 0; JX.paesi = [];
      for (const [a0, a1] of mg) { const i0 = st[a0][0], i1 = st[a1][0]; if (RD[i1] - RD[i0] < 150) continue; const im = st[(a0 + a1) >> 1][0];
        let best = null, bd = 1e9; for (const q of JX.pl) { const d = Math.hypot(q.x - RX[im], q.z - RZ[im]) + pri[q.c] * 400; if (d < bd) { bd = d; best = q; } } if (!best || bd > 3500) continue; JX.paesi.push({ a: i0, b: i1, n: best.n });
        [[i0, false], [i1, true]].forEach(([i, fine]) => { if (i <= 2 || i >= RX.length - 3) return; w = hwOf(i); const [dx, dz] = segDir(i), x = RX[i] - dz * (w + 1.3), z = RZ[i] + dx * (w + 1.3); if (!offRoad(x, z, 0.5)) return;
          const yy = RY[i], yaw = Math.atan2(-dx, -dz), mt = tex(best.n, fine); [-0.55, 0.55].forEach(o => put(S.spole, M.pole, x + Math.cos(yaw) * o, yy + 1.2, z - Math.sin(yaw) * o, 0, 1));
          const pl = new T.Mesh(plate, mt); pl.userData.own = false; pl.scale.set(1.5, 0.56, 1); pl.position.set(x + Math.sin(yaw) * 0.06, yy + 2.0, z + Math.cos(yaw) * 0.06); pl.rotation.y = yaw; pl.castShadow = true; G.add(pl); signs.push([x, z]); why.paesi++; }); } }
    { const mm = new T.Matrix4(), qq = new T.Quaternion(), ee = new T.Euler(), vv = new T.Vector3(), ss = new T.Vector3();
      IP.forEach((l, mt) => { const im = new T.InstancedMesh(l.geo, mt, l.L.length); l.L.forEach((r, k) => { ee.set(0, r[3], 0); qq.setFromEuler(ee); mm.compose(vv.set(r[0], r[1], r[2]), qq, ss.set(r[4], r[4], r[4])); im.setMatrixAt(k, mm); });
        im.castShadow = true; im.frustumCulled = false; G.add(im); }); }
    try { dvBuild(); } catch (e) { log('3D cartelli di direzione: ' + e.message); }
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
    try { nvBuild(G); } catch (e) { log('3D fontanelle e supermercati: ' + e.message); }
    try { scriBuild(G); } catch (e) { log('3D scritte: ' + e.message); }
    try { caBuild(G); } catch (e) { log('3D caserme: ' + e.message); }
    sc.add(G); log('3D: ' + SEG.sem.length + ' semafori, ' + SEG.fuel.length + ' benzinai, ' + NV.ft.length + ' fontanelle, ' + NV.sm.length + ' supermercati, ' + NV.ca.length + ' caserme'); }
  // ---------- NOVITÀ 26/12/2026 (idee di Max): strade e ferrovie che passano SOPRA, gallerie, fontanelle, supermercati, animali ----------
  const TN = [], TU = [], SF = [];   // TN: 1 galleria sotto il monte, 2 galleria artificiale o sottopasso
  const OV = { br: [], rc: new Map(), D: [], RIS: new Map(), BX: [], on: new Map(), fl: [], grp: null, t: 0, sig: '', runs: [], tsig: '', why: {} };
  const ovS = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  function ovDens(P, st) { const o = []; for (let k = 0; k + 1 < P.length; k++) { const L = Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][1] - P[k][1]), n = Math.max(1, Math.ceil(L / st)); for (let q = 0; q < n; q++) o.push([P[k][0] + (P[k + 1][0] - P[k][0]) * q / n, P[k][1] + (P[k + 1][1] - P[k][1]) * q / n]); } o.push(P[P.length - 1].slice(0, 2)); return o; }
  function ovCell(m, x0, z0, x1, z1, v) { const k = Math.floor((x0 + x1) / 40) + ',' + Math.floor((z0 + z1) / 40); let l = m.get(k); if (!l) m.set(k, l = []); l.push(v); }
  function ovTile(TR, tx, ty) { let nb = 0; const tun = [], srf = [], tunC = [];
    for (let n = 0; n < TR.length; n++) { const f = TR.feature(n), pr = f.properties; if (f.type !== 2) continue; const rail = pr.class === 'rail', hw0 = rail ? 5 : pr.ramp == 1 ? 6 : SRW[pr.class]; if (!hw0) continue; const g = f.toGeoJSON(tx, ty, VTZ).geometry; if (!g) continue;
      for (const Ln of g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []) { if (Ln.length < 2) continue; const P = Ln.map(c => [X(c[0]), Z(c[1])]);
        if (pr.brunnel === 'tunnel') { if (!rail && pr.class !== 'path') tun.push(P); else if (isCicla(pr)) tunC.push(P); continue; }
        if (pr.brunnel === 'bridge') { if (ovDens(P, 60).some(p => nearRoute(p[0], p[1], 120))) { OV.br.push({ P, hw: pr.class === 'path' ? 1.3 : hw0 / 2, kind: rail ? 3 : pr.class === 'path' ? 2 : 0 }); nb++; } continue; }
        if (rail) { const Q = ovDens(P, 5); for (let k = 0; k + 1 < Q.length; k++) if (nearRoute(Q[k][0], Q[k][1], 300)) { ovCell(OV.rc, Q[k][0], Q[k][1], Q[k + 1][0], Q[k + 1][1], [Q[k][0], Q[k][1], Q[k + 1][0], Q[k + 1][1], 2.5, 3]); nb++; } continue; }
        if (pr.class !== 'path') srf.push(P); } }
    let nt = 0; const segna = (P, A, R, st, v) => { for (let k = 0; k + 1 < P.length; k++) { const ax = P[k][0], az = P[k][1], L = Math.hypot(P[k + 1][0] - ax, P[k + 1][1] - az); if (L < 0.3 || !nearRoute(ax, az, L + 60)) continue; const ux = (P[k + 1][0] - ax) / L, uz = (P[k + 1][1] - az) / L;
        for (let t = 0; t <= L; t += st) { const i = segNearIdx(ax + ux * t, az + uz * t, R); if (i < 0) continue; const [dx, dz] = segDir(i); if (Math.abs(ux * dx + uz * dz) > 0.8 && !A[i]) { A[i] = v || 1; nt++; } } } };
    tun.forEach(P => segna(P, TU, 9, 2)); tunC.forEach(P => segna(P, TU, 4, 2, 2)); if (nt) srf.forEach(P => segna(P, SF, 4, 2));
    if (nb || nt || OV.br.length) ovSoon(); }
  // un ponte che passa da un lato all'altro della strada le sta sopra di sbieco: non è il ponte su cui si pedala (A6 a Villastellone)
  function ovTaglia(Ln) { let a = -1e9, b = -2e9, k = 0; for (const p of ovDens(Ln.map(c => [X(c[0]), Z(c[1])]), 2)) { k++; const i = segNearIdx(p[0], p[1], 9); if (i < 0) continue; const [dx, dz] = segDir(i), l = (p[0] - RX[i]) * -dz + (p[1] - RZ[i]) * dx; if (l < -4) a = k; if (l > 4) b = k; if (Math.abs(a - b) < 23) return true; } return false; }
  function ovSoon() { clearTimeout(OV.t); OV.t = setTimeout(() => { const t = performance.now(); try { tnRuns(); ovBuild(); } catch (e) { log('3D strade sopra: ' + e.message); } pf('strade sopra e gallerie', performance.now() - t); }, 1100); }
  // --- pezzi dello stesso ponte tagliati dal bordo delle tessere: riuniti ---
  function ovMerge() { const pd = (p, P) => { let m = 1e9; for (let k = 0; k + 1 < P.length; k++) m = Math.min(m, segD(p[0], p[1], P[k], P[k + 1])); return m; }, L = OV.br.slice(); let go = true;
    while (go) { go = false; out: for (let a = 0; a < L.length; a++) for (let b = 0; b < L.length; b++) { if (a === b || L[a].kind !== L[b].kind || Math.abs(L[a].hw - L[b].hw) > 0.1) continue; const A = L[a].P, B = L[b].P, d0 = pd(B[0], A), d1 = pd(B[B.length - 1], A); if (d0 > 1.5 && d1 > 1.5) continue;
          if (d0 < 1.5 && d1 < 1.5 && pd(B[B.length >> 1], A) < 1.5) { L.splice(b, 1); go = true; break out; }
          const Q = d0 < 1.5 ? B : B.slice().reverse(); if (d0 < 1.5 && d1 < 1.5) continue; let F = A; if (pd(A[A.length - 1], Q) > 1.5) { if (pd(A[0], Q) > 1.5) continue; F = A.slice().reverse(); }
          const e = F[F.length - 1], f = F[F.length - 2], q = Q[1], c = (e[0] - f[0]) * (q[0] - Q[0][0]) + (e[1] - f[1]) * (q[1] - Q[0][1]); if (c <= 0) continue;
          const u = [e[0] - f[0], e[1] - f[1]], R = Q.filter((p, k) => k > 0 && (p[0] - e[0]) * u[0] + (p[1] - e[1]) * u[1] > 0.5); if (!R.length) continue; L[a] = { P: F.concat(R), hw: L[a].hw, kind: L[a].kind }; L.splice(b, 1); go = true; break out; } }
    return L; }
  // strada (o binario) che continua dopo la testa del ponte
  function ovWalk(E, D, hw, kind, max) { const o = [E.slice()]; let L = 0, d = D.slice(), e = E.slice(); const M = kind === 3 ? OV.rc : SR.cell, seen = new Set();
    while (L < max) { let best = null, bs = 0.75; const cx = Math.floor(e[0] / 20), cz = Math.floor(e[1] / 20); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = M.get((cx + a) + ',' + (cz + b)); if (l) for (const p of l) { if (seen.has(p) || (kind !== 3 && Math.abs(p[4] - hw) > 1.6)) continue;
            for (const r of [0, 1]) { const s = r ? [p[2], p[3]] : [p[0], p[1]], t = r ? [p[0], p[1]] : [p[2], p[3]], q = Math.hypot(s[0] - e[0], s[1] - e[1]); if (q > 2) continue; const n = Math.hypot(t[0] - e[0], t[1] - e[1]); if (n < 0.6) continue; const c = ((t[0] - e[0]) * d[0] + (t[1] - e[1]) * d[1]) / n - q * 0.05; if (c > bs) { bs = c; best = [p, t, n]; } } } }
      if (!best) break; seen.add(best[0]); d = [(best[1][0] - e[0]) / best[2], (best[1][1] - e[1]) / best[2]]; e = best[1]; L += best[2]; o.push(e.slice()); }
    return o; }
  function ovSopra(c, Q, LL) { const k = c.k, w = hwOf(k); if (c.s < w + 1 || LL - c.s < w + 1) return false; for (let i = Math.max(0, k - 12); i <= Math.min(RX.length - 1, k + 12); i++) if (BR[i]) return false;
    const [dx, dz] = segDir(k), lat = p => (p[0] - RX[k]) * -dz + (p[1] - RZ[k]) * dx, m = Math.round(c.s), A = [], B = []; for (let d = 1; d <= 70; d++) { if (Q[m - d]) A.push(lat(Q[m - d])); if (Q[m + d]) B.push(lat(Q[m + d])); } const pa = A[A.length - 1], pb = B[B.length - 1]; if (!A.length || !B.length || pa * pb >= 0 || Math.min(Math.abs(pa), Math.abs(pb)) < w + 0.8) return false;
    const a = Q[Math.max(0, m - 3)], b = Q[Math.min(Q.length - 1, m + 3)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, off = i => (RX[i] - RX[k]) * -uz + (RZ[i] - RZ[k]) * ux; const i0 = Math.max(0, k - 14), i1 = Math.min(RX.length - 1, k + 14), o0 = off(i0), o1 = off(i1); return (i0 === 0 || i1 === RX.length - 1) ? Math.max(Math.abs(o0), Math.abs(o1)) > 7 : o0 * o1 < 0 && Math.min(Math.abs(o0), Math.abs(o1)) > 7; }
  const ovNat = (x, z) => { const h = demS(LAT(z), LON(x)); return h == null ? null : Math.max(h - LB(x, z) - e0, seaY() + 0.3); };
  function ovBuild() { if (!sc || !C3.ready || !LBD.size) { if (sc && C3.ready) ovSoon(); return; }
    const D = []; for (const b of ovMerge()) { const Q = ovDens(b.P, 1), X0 = []; let s = 0, on = null;
        Q.forEach((p, k) => { if (k) s += Math.hypot(p[0] - Q[k - 1][0], p[1] - Q[k - 1][1]); const nr = nearRoad(p[0], p[1], 6); if (!nr || nr.r > 1 || BR[nr.k] || TN[nr.k]) return; const a = Q[Math.max(0, k - 2)], c = Q[Math.min(Q.length - 1, k + 2)], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, [dx, dz] = segDir(nr.k); if (Math.abs(((c[0] - a[0]) * dx + (c[1] - a[1]) * dz) / L) > 0.96) return;
          if (on && s - on.s < 25) { if (nr.r < on.r) Object.assign(on, { s, r: nr.r }); on.y = Math.max(on.y, nr.y); } else X0.push(on = { s, r: nr.r, y: nr.y, k: nr.k }); });
        // ci passa sopra davvero solo se il ponte copre tutta la nostra strada e sbuca dalle due parti, e noi sbuchiamo dalle due parti del ponte (se no è il ponte su cui si pedala, o l'incrocio alla sua testa)
        for (let j = X0.length - 1; j >= 0; j--) if (!ovSopra(X0[j], Q, s)) X0.splice(j, 1);
        if (!X0.length) continue; const LL = s, n = Q.length, dir = (a, c) => { const L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / L, (c[1] - a[1]) / L]; };
        const RR = b.kind === 3 ? 240 : b.kind === 2 ? 45 : 170, A = ovWalk(Q[0], dir(Q[Math.min(n - 1, 3)], Q[0]), b.hw, b.kind, RR + 30), B = ovWalk(Q[n - 1], dir(Q[Math.max(0, n - 4)], Q[n - 1]), b.hw, b.kind, RR + 30);
        const dep = b.kind === 2 ? 0.7 : 1.45, clr = 5.3, ya = ovNat(Q[0][0], Q[0][1]), yb = ovNat(Q[n - 1][0], Q[n - 1][1]); if (ya == null || yb == null) continue;
        X0.forEach(c => { c.d = Math.max(0, c.y + clr + dep - (ya + (yb - ya) * c.s / LL)); }); const bump = v => X0.reduce((m, c) => Math.max(m, c.d * (1 - ovS((Math.abs(v - c.s) - 22) / RR))), 0);
        const P = []; let t = 0; const la = ovDens(A.slice().reverse(), 3); let tot = 0; for (let k = 1; k < la.length; k++) tot += Math.hypot(la[k][0] - la[k - 1][0], la[k][1] - la[k - 1][1]);
        la.forEach((p, k) => { if (k) t += Math.hypot(p[0] - la[k - 1][0], p[1] - la[k - 1][1]); P.push({ x: p[0], z: p[1], s: t - tot }); }); let pz = P[P.length - 1]; const add = p => { const q = Math.hypot(p[0] - pz.x, p[1] - pz.z); if (q < 0.3) return; pz = { x: p[0], z: p[1], s: pz.s + q }; P.push(pz); };
        ovDens(b.P, 3).forEach(add); const sL = pz.s; ovDens(B, 3).forEach(add);
        P.forEach(p => { const v = ovNat(p.x, p.z); p.y = (p.s <= 0 || p.s >= sL ? (v == null ? ya : v) : ya + (yb - ya) * p.s / sL) + bump(p.s); p.b = bump(p.s); });
        const lib = p => { const nr = nearRoad(p.x, p.z, 20); return !nr || nr.r >= (b.kind === 2 ? 9 : nr.w + 12.8) || BR[nr.k]; }; let ia = P.findIndex(p => p.s >= 0), ib = P.length - 1; while (ib > 0 && P[ib].s > sL) ib--; const ia0 = ia, ib0 = ib; while (ia > 0 && !lib(P[ia]) && ia0 - ia < 15) ia--; while (ib < P.length - 1 && !lib(P[ib]) && ib - ib0 < 15) ib++;
        P.forEach((p, k) => { const a = P[Math.max(0, k - 1)], c = P[Math.min(P.length - 1, k + 1)], L = Math.hypot(c.x - a.x, c.z - a.z) || 1; p.nx = -(c.z - a.z) / L; p.nz = (c.x - a.x) / L; });
        // ultimo controllo: nessuna spalla può stare sulla nostra strada
        if ([ia, ib].some(k => [-1, -0.5, 0, 0.5, 1].some(t => { const p = P[k], o = t * (b.hw + 0.5), nr = nearRoad(p.x + p.nx * o, p.z + p.nz * o, 14); return nr && nr.r < nr.w + 1.4; }))) { OV.why.scartati = (OV.why.scartati || 0) + 1; continue; }
        D.push({ P, ia, ib, hw: b.hw, kind: b.kind, dep, X0 }); }
    const sig = D.map(d => [d.kind, d.P.length, d.ia, d.ib, d.P[d.ia].x | 0, d.P[d.ia].y.toFixed(1), d.P[d.ib].y.toFixed(1)].join('/')).join(';') + '|' + OV.runs.map(r => [r.a, r.b, r.m].join('/')).join(';'); if (sig === OV.sig) return; OV.sig = sig;
    const ck = OV.ck || new Set(); OV.ck = new Set(); const tocca = (x, z) => { for (const a of [-25, 25]) for (const c of [-25, 25]) { const k = Math.floor((x + a) / CH) + ',' + Math.floor((z + c) / CH); ck.add(k); OV.ck.add(k); } };
    OV.D = D; OV.RIS.clear(); OV.BX.length = 0; OV.on.clear(); OV.fl.forEach(p => { p[8] = 0; }); OV.fl.length = 0;
    D.forEach(d => { let a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (let k = 0; k + 1 < d.P.length; k++) { const p = d.P[k], q = d.P[k + 1]; if (k >= d.ia && k < d.ib) { ovCell(OV.on, p.x, p.z, q.x, q.z, [p.x, p.z, q.x, q.z, d.hw + 0.6]); if (k % 4 === 0) tocca(p.x, p.z);
            const cx = Math.floor(p.x / 20), cz = Math.floor(p.z / 20); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const l = SR.cell.get((cx + u) + ',' + (cz + v)); if (l) for (const w of l) { const L = Math.hypot(w[2] - w[0], w[3] - w[1]) || 1; if (!w[8] && Math.hypot((w[0] + w[2]) / 2 - p.x, (w[1] + w[3]) / 2 - p.z) < 3 && Math.abs(((w[2] - w[0]) * -p.nz + (w[3] - w[1]) * p.nx) / L) > 0.9) { w[8] = 1; OV.fl.push(w); } } } }
          else if (Math.max(p.b, q.b) > 0.2 && d.kind !== 2) { ovCell(OV.RIS, p.x, p.z, q.x, q.z, [p.x, p.z, q.x, q.z, d.hw, p.y - 0.2, q.y - 0.2]); a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.z); e = Math.max(e, p.z); if (k % 4 === 0) tocca(p.x, p.z); } } if (a < 1e9) OV.BX.push([a - 30, b + 30, c - 30, e + 30]); });
    if (D.length && JX.c.length) { const n = JX.c.length; JX.c = JX.c.filter(c => !D.some(d => d.X0.some(q => Math.hypot(RX[q.k] - c.jx, RZ[q.k] - c.jz) < 30) && d.P.some((p, k) => k >= d.ia && k <= d.ib && Math.hypot(p.x - c.jx, p.z - c.jz) < 5 && Math.abs(c.sx * -p.nz + c.sz * p.nx) > 0.85))); if (JX.c.length !== n) jxSoon(); }
    OV.runs.forEach(r => { for (let i = Math.max(0, r.a - 6); i <= Math.min(RX.length - 1, r.b + 6); i += 2) { tocca(RX[i], RZ[i]); if (r.m === 2 || i < r.a + 2 || i > r.b - 2) { const j = Math.min(RX.length - 1, i + 2); ovCell(OV.on, RX[i], RZ[i], RX[j], RZ[j], [RX[i], RZ[i], RX[j], RZ[j], hwOf(i) + (r.m === 2 ? 2 : 6.5)]); } } });
    ck.forEach(k => pzS.add(k)); pzRun(); POLE_C.clear(); grassP.forEach(im => { if (im) { sc.remove(im); im.dispose && im.dispose(); } }); grassP.clear();
    if (OV.grp) { sc.remove(OV.grp); OV.grp.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); }); } const G = new T.Group(); OV.grp = G; D.forEach(d => ovMesh(d, G)); OV.runs.forEach(r => tnMesh(r, G)); sc.add(G);
    log('3D: ' + D.length + ' strade o ferrovie sopra il percorso, ' + OV.runs.length + ' gallerie'); rlSoon(); }
  // rilevato: la strada sale verso il ponte su un terrapieno
  function risY(x, z, y) { if (!OV.BX.some(b => x > b[0] && x < b[1] && z > b[2] && z < b[3])) return y; const cx = Math.floor(x / 20), cz = Math.floor(z / 20); let v = y;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const l = OV.RIS.get((cx + i) + ',' + (cz + j)); if (l) for (const p of l) { const ex = p[2] - p[0], ez = p[3] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * ex + (z - p[1]) * ez) / (ex * ex + ez * ez || 1))), d = Math.hypot(p[0] + ex * t - x, p[1] + ez * t - z); v = Math.max(v, p[5] + (p[6] - p[5]) * t - Math.max(0, d - p[4] - 1.2) * 0.62); } }
    if (v === y) return y; const nr = nearRoad(x, z, 30); return nr && !BR[nr.k] ? Math.max(y, Math.min(v, nr.y - 0.35 + Math.max(0, nr.r - nr.w - 6) * 1.1)) : v; }
  function ovOn(x, z, m) { if (!OV.on.size) return false; const cx = Math.floor(x / 20), cz = Math.floor(z / 20); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = OV.on.get((cx + a) + ',' + (cz + b)); if (l) for (const p of l) if (segD(x, z, [p[0], p[1]], [p[2], p[3]]) < p[4] + m) return true; } return false; }
  let _ovM = null;
  function ovMats() { if (_ovM) return _ovM; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#b4b0a7'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { const v = 130 + Math.random() * 80 | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v - 6) + ',.35)'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
    for (let i = 0; i < 26; i++) { const x = Math.random() * 256, w = 3 + Math.random() * 9, gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(60,56,48,.32)'); gr.addColorStop(1, 'rgba(60,56,48,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, 90 + Math.random() * 150); } g.fillStyle = 'rgba(70,66,58,.35)'; g.fillRect(0, 0, 2, 256); g.fillRect(0, 126, 256, 2);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    const s = document.createElement('canvas'); s.width = 256; s.height = 128; const h = s.getContext('2d'); h.fillStyle = '#6f685d'; h.fillRect(0, 0, 256, 128); for (let y = 0; y < 4; y++) for (let x = -1; x < 5; x++) { const v = 128 + Math.random() * 42; h.fillStyle = 'rgb(' + (v | 0) + ',' + (v * 0.95 | 0) + ',' + (v * 0.86 | 0) + ')'; h.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); }
    const q = new T.CanvasTexture(s); q.wrapS = q.wrapT = T.RepeatWrapping; q.encoding = T.sRGBEncoding; q.anisotropy = 4; const dd = { side: T.DoubleSide };
    return _ovM = { con: new T.MeshLambertMaterial({ map: t, ...dd }), asf: srMats()[0], bia: new T.MeshLambertMaterial({ color: 0xdededa, ...dd, polygonOffset: true, polygonOffsetFactor: -2.6, polygonOffsetUnits: -2.6 }), fer: new T.MeshLambertMaterial({ color: 0x69757c, ...dd }), bal: srMats()[2], pie: new T.MeshLambertMaterial({ map: q, ...dd }),
      gal: new T.MeshBasicMaterial({ vertexColors: true, ...dd }), luc: new T.MeshBasicMaterial({ color: 0xffe9bd }), omb: new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...dd }), pra: new T.MeshLambertMaterial({ color: 0x33421d, ...dd }), nev: new T.MeshLambertMaterial({ color: 0xe6ebf2, ...dd }) }; }
  const ovQ = (A, a, b, c, d, u0, u1, v0, v1) => { A.P.push(...a, ...b, ...c, ...a, ...c, ...d); A.U.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); };
  function ovBox(A, x, y0, y1, z, ux, uz, a, b) { const V = (i, j, y) => [x + ux * i * a - uz * j * b, y, z + uz * i * a + ux * j * b]; [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]].forEach(f => { const L = (f[0] !== f[2] ? a : b) / 2; ovQ(A, V(f[0], f[1], y0), V(f[2], f[3], y0), V(f[2], f[3], y1), V(f[0], f[1], y1), 0, L, y0 / 4, y1 / 4); }); ovQ(A, V(-1, -1, y1), V(1, -1, y1), V(1, 1, y1), V(-1, 1, y1), 0, 1, 0, 1); ovQ(A, V(-1, -1, y0), V(1, -1, y0), V(1, 1, y0), V(-1, 1, y0), 0, 1, 0, 1); }
  function ovPut(G, A, m, omb) { if (!A.P.length) return null; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(A.P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(A.U, 2)); if (A.C) g.setAttribute('color', new T.Float32BufferAttribute(A.C, 3)); g.computeVertexNormals(); const o = new T.Mesh(g, m); o.castShadow = !!omb; o.receiveShadow = true; G.add(o); return o; }
  function ovMesh(d, G) { const M = ovMats(), N = () => ({ P: [], U: [] }), C = N(), S = N(), W = N(), F = N(), B = N(), { P, ia, ib, hw, kind, dep } = d, mot = kind === 0 && hw >= 5, e = hw + 0.5, at = (p, o, y) => [p.x + p.nx * o, p.y + y, p.z + p.nz * o], top = mot ? 0.9 : 0.28;
    for (let k = ia; k < ib; k++) { const p = P[k], q = P[k + 1], u0 = p.s / 4, u1 = q.s / 4, st = (A, o0, y0, o1, y1, v0, v1) => ovQ(A, at(p, o0, y0), at(q, o0, y0), at(q, o1, y1), at(p, o1, y1), u0, u1, v0 || 0, v1 === undefined ? 1 : v1);
      if (kind === 3) st(B, -hw, 0, hw, 0, 0.07, 0.93); else st(S, -hw, 0, hw, 0, 0, hw / 2); st(C, -e, -dep, e, -dep, 0, hw / 2); [-1, 1].forEach(sd => { st(C, sd * e, -dep, sd * e, top, 0, 0.9); st(C, sd * hw, -0.02, sd * hw, top, 0, 0.2); st(C, sd * hw, top, sd * e, top, 0, 0.1); if (kind !== 3 && kind !== 2) st(W, sd * (hw - 0.42), 0.03, sd * (hw - 0.27), 0.03);
        if (!mot) { const o = sd * (hw + 0.25); st(F, o, top + 0.42, o, top + 0.48); st(F, o, top + 0.82, o, top + 0.9); const a = at(p, o, 0); ovBox(F, a[0], p.y + top, p.y + top + 0.9, a[2], -p.nz, p.nx, 0.04, 0.04); } else st(F, sd * (hw + 0.25), top + 0.16, sd * (hw + 0.25), top + 0.3); });
      if (kind === 0 && k % 3 === 0) st(W, -0.07, 0.03, 0.07, 0.03); }
    if (kind === 3) for (let k = 0; k + 1 < P.length; k++) { const p = P[k], q = P[k + 1], im = k >= ia && k < ib, yy = v => im ? v.y : terrainY(v.x, v.z) + 0.25, a = { ...p, y: yy(p) }, b = { ...q, y: yy(q) }; if (!im) { const nr = nearRoad(p.x, p.z, 9); if (nr && nr.r < nr.w + 3) continue; ovQ(B, at(a, -2.3, 0), at(b, -2.3, 0), at(b, 2.3, 0), at(a, 2.3, 0), p.s / 4, q.s / 4, 0.1, 0.9); }
        [-0.75, 0.75].forEach(o => { ovQ(F, at(a, o - 0.05, 0.16), at(b, o - 0.05, 0.16), at(b, o + 0.05, 0.16), at(a, o + 0.05, 0.16), 0, 1, 0, 1); [-0.05, 0.05].forEach(c => ovQ(F, at(a, o + c, 0), at(b, o + c, 0), at(b, o + c, 0.16), at(a, o + c, 0.16), 0, 1, 0, 1)); });  }
    // l'asfalto prosegue due passi oltre le teste: niente giunto d'erba tra ponte e rampa
    if (kind === 0) [[Math.max(0, ia - 2), ia], [ib, Math.min(P.length - 1, ib + 2)]].forEach(([u, v]) => { for (let k = u; k < v; k++) { const p = P[k], q = P[k + 1]; ovQ(S, at(p, -hw, 0.03), at(q, -hw, 0.03), at(q, hw, 0.03), at(p, hw, 0.03), p.s / 4, q.s / 4, 0, hw / 2); } });
    // spalle alle due teste
    [ia, ib].forEach(k => { const p = P[k], y = terrainY(p.x, p.z); ovBox(C, p.x, Math.min(y, p.y - dep) - 2.5, p.y - 0.05, p.z, -p.nz, p.nx, 0.6, e);
      if (kind === 2 && p.y - y > 1) { const s = k === ia ? -1 : 1, n = Math.ceil((p.y - y) / 0.35); for (let j = 1; j <= n; j++) { const x = p.x + p.nz * s * j * 0.55, z = p.z - p.nx * s * j * 0.55; ovBox(C, x, Math.max(terrainY(x, z) - 0.3, p.y - j * 0.35 - 0.6), p.y - j * 0.35, z, -p.nz, p.nx, 0.3, hw); } } });
    // piloni ogni 26 m circa, mai sulla strada né sulle vie laterali
    const c = kind === 2 ? 0.3 : 0.62, col = hw >= 4 ? [-hw * 0.55, hw * 0.55] : [0], ok = p => col.every(o => { const x = p.x + p.nx * o, z = p.z + p.nz * o, nr = nearRoad(x, z, 14); return !(nr && nr.r < nr.w + c + 1.5) && !onSide(x, z, c + 0.6); }); let last = P[ia].s;
    for (let k = ia; k <= ib; k++) { const p = P[k]; if (p.s - last < 26 || P[ib].s - p.s < 10 || !ok(p)) continue; const y = p.y - dep; let min = 1e9; col.forEach(o => { min = Math.min(min, terrainY(p.x + p.nx * o, p.z + p.nz * o)); }); if (y - min < 1.6) { last = p.s; continue; } last = p.s; d.np = (d.np || 0) + 1;
      col.forEach(o => ovBox(C, p.x + p.nx * o, min - 1.5, y - 0.7, p.z + p.nz * o, -p.nz, p.nx, c, c)); ovBox(C, p.x, y - 0.8, y + 0.02, p.z, -p.nz, p.nx, c + 0.15, Math.max(c + 0.2, hw * 0.85)); }
    ovPut(G, C, M.con, 1); ovPut(G, S, M.asf); ovPut(G, B, rlMats().bal); ovPut(G, W, M.bia); ovPut(G, F, M.fer, 1); }
  // ---------- GALLERIE ----------
  function tnRuns() { const N = RX.length, A = new Uint8Array(N); let any = false; for (let i = 0; i < N; i++) if (TU[i] && (TU[i] === 2 ? CI[i] : !SF[i]) && !BR[i]) { A[i] = 1; any = true; } if (!any && !OV.runs.length) return; if (!LBD.size) return;
    for (let i = 1; i < N; i++) if (!A[i] && A[i - 1]) { let j = i; while (j < N && !A[j] && j - i < 7) j++; if (j < N && A[j]) for (let k = i; k < j; k++) A[k] = 1; }
    const R = []; for (let i = 0; i < N; i++) { if (!A[i]) continue; let j = i; while (j + 1 < N && A[j + 1]) j++; if ((j - i) * 3 >= 12 && i > 8 && j < N - 9) { const c = []; for (let k = i + 1; k < j; k += Math.max(1, (j - i) >> 5)) { const h = demS(LAT(RZ[k]), LON(RX[k])); if (h != null) c.push(h - (bias || 0) - e0 - RY[k]); } c.sort((a, b) => a - b); R.push({ a: i, b: j, m: c.length && c[c.length >> 1] > 5 ? 1 : 2, cop: c.length ? c[c.length >> 1] : 0 }); } i = j; }
    const sg = R.map(r => r.a + '-' + r.b + '-' + r.m).join(); if (sg === OV.tsig) return; OV.tsig = sg; OV.runs = R; TN.length = 0; R.forEach(r => { for (let i = r.a; i <= r.b; i++) TN[i] = r.m; }); OV.PT = []; R.forEach(r => { if (r.m === 1) OV.PT.push([RX[r.a], RZ[r.a]], [RX[r.b], RZ[r.b]]); });
    LBD.clear(); lbBuild(); stripIdx(); }
  const tnEst = i => { for (const r of OV.runs) if (i >= r.a - 5 && i <= r.b + 5) return true; return false; };   // galleria più gli imbocchi: niente arredo
  function tnY(base, nr) { const up = nr.y + 8.6; return Math.max(base, up + (base - up) * ovS((nr.r - 15) / 24)); }
  function tnHole(x, z) { if (!OV.PT || !OV.PT.length || !OV.PT.some(p => Math.abs(p[0] - x) < 30 && Math.abs(p[1] - z) < 30)) return false; const nr = nearRoad(x, z, 16); if (!nr || nr.r > nr.w + 5.8) return false; for (const r of OV.runs) if (r.m === 1 && (Math.abs(nr.k - r.a) <= 2 || Math.abs(nr.k - r.b) <= 2)) return true; return false; }
  function tnProf(w) { const h = w + 0.9, o = [[-w + 0.05, -0.03], [-w + 0.05, 0.2], [-h, 0.2], [-h, 2.1], [-h, 3.4]]; for (let k = 1; k < 12; k++) { const a = Math.PI * (1 - k / 12); o.push([Math.cos(a) * h, 3.4 + Math.sin(a) * 2.6]); } o.push([h, 3.4], [h, 2.1], [h, 0.2], [w - 0.05, 0.2], [w - 0.05, -0.03]); return o; }
  function tnMesh(r, G) { const M = ovMats(), a = Math.max(1, r.a - (r.m === 1 ? 4 : 1)), b = Math.min(RX.length - 2, r.b + (r.m === 1 ? 4 : 1)), A = { P: [], U: [], C: [] }, O = { P: [], U: [] }, L = { P: [], U: [] }, E = { P: [], U: [] }, V = { P: [], U: [] }, Lc = new T.Color(0xd9d6cb).convertSRGBToLinear(), Dc = new T.Color(0x77716a).convertSRGBToLinear(), Kc = new T.Color(0x8c8a84).convertSRGBToLinear();
    const at = (i, o, y) => { const [nx, nz] = nor(i); return [RX[i] + nx * o, RY[i] + 0.04 + y, RZ[i] + nz * o]; };
    const lum = i => { const q = ((RD[i] - RD[a]) % 15) - 7.5, g = Math.min(i - a, b - i) * 3; return 0.34 + 0.5 * Math.exp(-q * q / 16) + 0.55 * Math.exp(-g / 9); };
    for (let i = a; i < b; i++) { const p = tnProf(hwOf(i)), q = tnProf(hwOf(i + 1)), l0 = lum(i), l1 = lum(i + 1); for (let k = 0; k + 1 < p.length; k++) { const y = (p[k][1] + p[k + 1][1]) / 2, c = y < 0.21 ? Kc : y < 2.1 ? Lc : Dc; ovQ(A, at(i, p[k][0], p[k][1]), at(i + 1, q[k][0], q[k][1]), at(i + 1, q[k + 1][0], q[k + 1][1]), at(i, p[k + 1][0], p[k + 1][1]), 0, 1, 0, 1); const f = y > 2.1 ? 1 : 0.8; [l0, l1, l1, l0, l1, l0].forEach(v => A.C.push(c.r * v * f, c.g * v * f, c.b * v * f * 0.94)); }
      const w0 = hwOf(i), w1 = hwOf(i + 1); ovQ(O, at(i, -w0, 0.012), at(i + 1, -w1, 0.012), at(i + 1, w1, 0.012), at(i, w0, 0.012), 0, 1, 0, 1);
      if ((i - a) % 5 === 2) [-1, 1].forEach(s => { const c = at(i, s * (w0 + 0.9) * 0.62, 5.28), [dx, dz] = segDir(i); ovBox(L, c[0], c[1], c[1] + 0.1, c[2], dx, dz, 0.75, 0.16); }); }
    const H = r.m === 1 ? 8.7 : 6.7, lar = i => hwOf(i) + (r.m === 1 ? 6.6 : 1.6), Mu = r.m === 1 ? M.pie : M.con;
    const guscio = (i0, i1) => { for (let i = i0; i < i1; i++) { const x0 = lar(i), x1 = lar(i + 1), u0 = RD[i] / 4, u1 = RD[i + 1] / 4; [-1, 1].forEach(s => ovQ(E, at(i, s * x0, -2), at(i + 1, s * x1, -2), at(i + 1, s * x1, H), at(i, s * x0, H), u0, u1, 0, 5)); ovQ(V, at(i, -x0, H), at(i + 1, -x1, H), at(i + 1, x1, H), at(i, x0, H), 0, 1, 0, 1); } };
    if (r.m === 1) { guscio(a, Math.min(b, r.a + 5)); guscio(Math.max(a, r.b - 5), b); } else guscio(a, b);
    // facciate con l'arco
    [[a, -1], [b, 1]].forEach(([i, s]) => { const W = lar(i) + 0.4, hh = H + 0.7, sh = new T.Shape(); sh.moveTo(-W, -2); sh.lineTo(-W, hh); sh.lineTo(W, hh); sh.lineTo(W, -2); sh.lineTo(-W, -2); const pr = tnProf(hwOf(i)), ho = new T.Path(); pr.concat([[hwOf(i), -0.6], [-hwOf(i), -0.6]]).forEach((p, k) => k ? ho.lineTo(p[0], p[1]) : ho.moveTo(p[0], p[1])); sh.holes.push(ho);
      const g = new T.ShapeGeometry(sh), P = g.attributes.position, U = g.attributes.uv, [dx, dz] = segDir(i); for (let k = 0; k < P.count; k++) { const o = P.getX(k), y = P.getY(k), c = at(i, o, y); U.setXY(k, o / 4, y / 2); P.setXYZ(k, c[0] + dx * s * 0.25, c[1], c[2] + dz * s * 0.25); } g.computeVertexNormals(); const f = new T.Mesh(g, Mu); f.receiveShadow = f.castShadow = true; G.add(f);
      const K = { P: [], U: [] }; for (let k = 4; k < pr.length - 5; k++) { const p = pr[k], q = pr[k + 1], z = v => [v[0] * 1.09, 3.4 + (v[1] - 3.4) * 1.13]; const A1 = [at(i, ...p), at(i, ...q), at(i, ...z(q)), at(i, ...z(p))].map(c => [c[0] + dx * s * 0.34, c[1], c[2] + dz * s * 0.34]); ovQ(K, ...A1, 0, 0.3, 0, 0.3); } ovBox(K, RX[i] + dx * s * 0.2, RY[i] + hh - 0.05, RY[i] + hh + 0.35, RZ[i] + dz * s * 0.2, dx, dz, 0.45, W + 0.2); ovPut(G, K, M.con, 1);
      const m = Math.round((r.b - r.a) * 3 / 10) * 10; if (m >= 60) { const tc = document.createElement('canvas'); tc.width = 512; tc.height = 96; const c = tc.getContext('2d'); c.fillStyle = '#1f4fa8'; c.fillRect(0, 0, 512, 96); c.strokeStyle = '#f4f4f0'; c.lineWidth = 6; c.strokeRect(7, 7, 498, 82); c.fillStyle = '#f7f7f4'; c.font = 'bold 50px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GALLERIA  ' + m + ' m', 256, 51); const tt = new T.CanvasTexture(tc); tt.encoding = T.sRGBEncoding; const pl = new T.Mesh(new T.PlaneGeometry(4.6, 0.86), new T.MeshLambertMaterial({ map: tt })); pl.position.set(RX[i] + dx * s * 0.42, RY[i] + (r.m === 1 ? 7.6 : 6.72), RZ[i] + dz * s * 0.42); pl.rotation.y = Math.atan2(dx * s, dz * s); G.add(pl); } });
    ovPut(G, A, M.gal, 1); ovPut(G, O, M.omb); ovPut(G, L, M.luc); ovPut(G, E, Mu, 1); ovPut(G, V, r.m === 1 ? (RY[a] + e0 > 2250 ? M.nev : M.pra) : M.con, 1); }
  // ---------- FERROVIE A TERRA (29/12/2026, Max: «le ferrovie direi ovunque»): binari, massicciata, pali con la linea e passaggi a livello, fino a 330 m dal percorso ----------
  // Dalla mappa di base (classe rail, senza metro e tram). Sotto i cavalcavia del giro il binario passa 6,5 m sotto la strada; dove la strada è a raso i binari sono a filo dell'asfalto. Quelle che passano SOPRA la strada le fa ovMesh.
  const RL = { L: [], byCh: new Map(), cell: new Map(), nodi: new Map(), zona: new Set(), x: [], t: 0, grp: null, sig: '' };
  function rlNodo(x, z) { const k = Math.round(x * 2) + ',' + Math.round(z * 2); let n = RL.nodi.get(k); if (!n) RL.nodi.set(k, n = { x, z, ux: 0, uz: 0, y: undefined }); return n; }
  function rlTile(TR, tx, ty) { let nu = 0;
    for (let i = 0; i < TR.length; i++) { const f = TR.feature(i), pr = f.properties; if (f.type !== 2 || pr.class !== 'rail' || pr.brunnel === 'tunnel' || /subway|tram|monorail/.test(pr.subclass || '')) continue; const g = f.toGeoJSON(tx, ty, VTZ).geometry; if (!g) continue;
      for (const Ln of g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []) { let corsa = 0;
        for (let k = 0; k + 1 < Ln.length; k++) { const A = Ln[k], B = Ln[k + 1], u0 = lon2tx(A[0], VTZ) - tx, u1 = lon2tx(B[0], VTZ) - tx, v0 = lat2ty(A[1], VTZ) - ty, v1 = lat2ty(B[1], VTZ) - ty; let t0 = 0, t1 = 1;   // tagliato al bordo della tessera: i pezzi vicini combaciano e non si ripetono
          for (const [p, q] of [[u0 - u1, u0], [u1 - u0, 1 - u0], [v0 - v1, v0], [v1 - v0, 1 - v0]]) { if (Math.abs(p) < 1e-12) { if (q < 0) t1 = -1; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p); }
          const ax = X(A[0]), az = Z(A[1]), bx = X(B[0]), bz = Z(B[1]), LL = Math.hypot(bx - ax, bz - az), L = LL * (t1 - t0); if (!(L > 0.05)) { corsa += LL; continue; }
          const ux = (bx - ax) / LL, uz = (bz - az) / LL, m = Math.max(1, Math.ceil(L / 6)), at = q => [ax + (bx - ax) * (t0 + (t1 - t0) * q / m), az + (bz - az) * (t0 + (t1 - t0) * q / m)];
          for (let q = 0; q < m; q++) { const p = at(q), r = at(q + 1), mx = (p[0] + r[0]) / 2, mz = (p[1] + r[1]) / 2; if (!nearRoute(mx, mz, 330)) continue;
            const a = rlNodo(p[0], p[1]), b = rlNodo(r[0], r[1]); if (a === b) continue; for (const n of [a, b]) { const s = n.ux * ux + n.uz * uz < 0 ? -1 : 1; n.ux += ux * s; n.uz += uz * s; }
            const s = { a, b, mx, mz, ux, uz, L: Math.hypot(b.x - a.x, b.z - a.z) || 0.01, d: corsa + LL * t0 + L * q / m, br: pr.brunnel === 'bridge', ser: !!pr.service, no: false, cr: false }; RL.L.push(s); nu++;
            const ck = Math.floor(mx / CH) + ',' + Math.floor(mz / CH); let l = RL.byCh.get(ck); if (!l) RL.byCh.set(ck, l = []); l.push(s); const ek = Math.floor(mx / 20) + ',' + Math.floor(mz / 20); l = RL.cell.get(ek); if (!l) RL.cell.set(ek, l = []); l.push(s);
            for (const o of [-30, 30]) for (const w of [-30, 30]) { RL.zona.add(Math.floor((mx + o) / 60) + ',' + Math.floor((mz + w) / 60)); pzS.add(Math.floor((mx + o) / CH) + ',' + Math.floor((mz + w) / CH)); } }
          corsa += LL; } } }
    if (nu) { pzRun(); rlSoon(); } }
  function rlSoon() { if (!RL.L.length) return; clearTimeout(RL.t); RL.t = setTimeout(() => { const t = performance.now(); try { rlIncroci(); } catch (e) { log('3D ferrovie: ' + e.message); } pf('ferrovie', performance.now() - t); }, 900); }
  // dove il giro incrocia i binari: 0 passaggio a livello, 1 il giro passa sopra (ponte), 2 il giro passa sotto (galleria)
  function rlIncroci() { if (!sc || !C3.ready) { rlSoon(); return; } const N = [], D3 = OV.D.filter(d => d.kind === 3), rif = new Set(), tocca = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) rif.add(Math.floor((x + i * r) / CH) + ',' + Math.floor((z + j * r) / CH)); };
    for (const s of RL.L) { let no = false; for (const d of D3) { const p = d.P; for (let k = 0; k + 1 < p.length; k++) if (Math.abs(p[k].x - s.mx) < 8 && Math.abs(p[k].z - s.mz) < 8 && segD(s.mx, s.mz, [p[k].x, p[k].z], [p[k + 1].x, p[k + 1].z]) < 1.2) { no = true; break; } if (no) break; } if (no !== s.no) { s.no = no; tocca(s.mx, s.mz, 25); }
      if (!no && s.br) { const cx = Math.floor(s.mx / 20), cz = Math.floor(s.mz / 20); let v = false; for (let a = -1; a <= 1 && !v; a++) for (let b = -1; b <= 1 && !v; b++) for (const p of SR.cell.get((cx + a) + ',' + (cz + b)) || []) if (p[5] === 0 && p[4] > 1.7 && segD(s.mx, s.mz, [p[0], p[1]], [p[2], p[3]]) < 3.2 && Math.abs(((p[2] - p[0]) * s.ux + (p[3] - p[1]) * s.uz) / (Math.hypot(p[2] - p[0], p[3] - p[1]) || 1)) < 0.85) { v = true; break; }
        if (v && !N.some(c => c.t === 3 && Math.hypot(c.x - s.mx, c.z - s.mz) < 14)) N.push({ x: s.mx, z: s.mz, k: -1, y: 0, ux: s.ux, uz: s.uz, ser: s.ser, t: 3 }); }   // ponte sopra una strada laterale: il binario sta 6 m più su
      if (no || s.br) continue; const nr = nearRoad(s.mx, s.mz, 6); if (!nr) continue; const [dx, dz] = segDir(nr.k), l0 = (s.a.x - RX[nr.k]) * -dz + (s.a.z - RZ[nr.k]) * dx, l1 = (s.b.x - RX[nr.k]) * -dz + (s.b.z - RZ[nr.k]) * dx; if (l0 * l1 > 0 || Math.abs(s.ux * dx + s.uz * dz) > 0.96) continue;
      const v = l0 / (l0 - l1 || 1), x = s.a.x + (s.b.x - s.a.x) * v, z = s.a.z + (s.b.z - s.a.z) * v; if (N.some(c => Math.hypot(c.x - x, c.z - z) < 1)) continue; const i = nr.k, br = [-1, 0, 1].some(q => BR[i + q]); N.push({ x, z, k: i, y: nr.y, ux: s.ux, uz: s.uz, ser: s.ser, t: TN[i] ? 2 : br ? 1 : 0 }); }
    const sig = N.map(c => [Math.round(c.x), Math.round(c.z), c.t, c.y.toFixed(1)].join('/')).sort().join(';'); if (sig !== RL.sig) { const cambia = N.concat(RL.x).filter(c => { const f = L => L.some(q => q.t === c.t && Math.hypot(q.x - c.x, q.z - c.z) < 1 && Math.abs(q.y - c.y) < 0.05); return !(f(N) && f(RL.x)); });
      RL.sig = sig; RL.x = N; RL.nodi.forEach(n => { if (n.y !== undefined && cambia.some(c => Math.hypot(c.x - n.x, c.z - n.z) < 260)) n.y = undefined; }); cambia.forEach(c => tocca(c.x, c.z, 260)); }
    if (rif.size) { rif.forEach(k => { if (RL.byCh.has(k) || chunks.has(k) && RL.L.length) pzS.add(k); }); pzRun(); POLE_C.clear(); }
    rlPL(); const q = [0, 0, 0, 0]; N.forEach(c => q[c.t]++); C3.ferrovie = { pezzi: RL.L.length, livello: q[0], sotto: q[1], sopra: q[2], ponti: D3.length }; log('3D: ferrovie, ' + RL.L.length + ' pezzi, ' + q[0] + ' binari a livello, ' + q[1] + ' sotto il giro'); }
  // quota di un nodo: il terreno di 60 m per parte, spianato (un treno non fa le gobbe), poi gli incroci
  function rlQuota(n) { const l = Math.hypot(n.ux, n.uz) || 1, ux = n.ux / l, uz = n.uz / l; const q = k => { const x = n.x + ux * k * 10, z = n.z + uz * k * 10; return demH(LAT(z), LON(x)) == null || rlPonte(x, z) ? null : terrainY0(x, z); }; let S = 0, W = 0; if (!rlPonte(n.x, n.z)) for (let k = -6; k <= 6; k++) { const v = q(k); if (v == null) continue; const g = 7 - Math.abs(k); S += v * g; W += g; }
    let y; if (W) y = S / W + 0.3; else { const cerca = v => { for (let k = 1; k < 45; k++) { const h = q(k * v); if (h != null) return [h, k]; } return null; }, a = cerca(-1), b = cerca(1); if (!a && !b) return undefined; y = (a && b ? a[0] + (b[0] - a[0]) * a[1] / (a[1] + b[1]) : (a || b)[0]) + 0.3; }   // sui ponti si va dritti da una testa all'altra
    for (const c of RL.x) { const d = Math.hypot(c.x - n.x, c.z - n.z); if (d > 255) continue; if (c.t === 1) y = Math.min(y, c.y - 6.5 + Math.max(0, d - 14) * 0.03); else if (c.t === 2) y = Math.max(y, c.y + 7 - Math.max(0, d - 14) * 0.03); else if (c.t === 3) { if (c.h === undefined && demH(LAT(c.z), LON(c.x)) != null) c.h = terrainY0(c.x, c.z) + 6.2; if (c.h !== undefined) y = Math.max(y, c.h - Math.max(0, d - 16) * 0.03); } }
    let b = null, bd = 60; for (const c of RL.x) { if (c.t) continue; const d = Math.hypot(c.x - n.x, c.z - n.z); if (d < bd) { bd = d; b = c; } } if (b) y += (b.y - 0.13 - y) * (1 - ovS((bd - 7) / 50)); return y; }
  function rlPonte(x, z) { const cx = Math.floor(x / 20), cz = Math.floor(z / 20); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of RL.cell.get((cx + i) + ',' + (cz + j)) || []) if (s.br && segD(x, z, [s.a.x, s.a.z], [s.b.x, s.b.z]) < 2.5) return true; return false; }
  async function rlPronto(x0, z0) { if (!RL.L.length) return; const ci = Math.floor(x0 / CH), cj = Math.floor(z0 / CH), S = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of RL.byCh.get((ci + i) + ',' + (cj + j)) || []) if (s.mx > x0 - 30 && s.mx < x0 + CH + 30 && s.mz > z0 - 30 && s.mz < z0 + CH + 30) S.push(s); if (!S.length) return;
    await demFor(x0 - 100, z0 - 100, x0 + CH + 100, z0 + CH + 100); for (const s of S) { for (const n of [s.a, s.b]) if (n.y === undefined) { n.y = rlQuota(n); await yld(); }
      s.cr = false; const cx = Math.floor(s.mx / 20), cz = Math.floor(s.mz / 20); if (!s.br) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of SR.cell.get((cx + a) + ',' + (cz + b)) || []) if (p[4] > 1.2 && p[5] !== 2 && segD(s.mx, s.mz, [p[0], p[1]], [p[2], p[3]]) < p[4] + 0.8) s.cr = true; } }
  function rlVic(x, z) { if (!RL.L.length || !RL.zona.has(Math.floor(x / 60) + ',' + Math.floor(z / 60))) return null; const cx = Math.floor(x / 20), cz = Math.floor(z / 20); let b = null, bd = 20; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of RL.cell.get((cx + i) + ',' + (cz + j)) || []) { if (s.no) continue; const ex = s.b.x - s.a.x, ez = s.b.z - s.a.z, t = Math.max(0, Math.min(1, ((x - s.a.x) * ex + (z - s.a.z) * ez) / (ex * ex + ez * ez || 1))), d = Math.hypot(s.a.x + ex * t - x, s.a.z + ez * t - z); if (d < bd) { bd = d; b = s; b.q = t; } } return b ? { s: b, d: bd, t: b.q } : null; }
  function rlOn(x, z, m) { const v = rlVic(x, z); return !!v && v.d < 2.9 + m; }
  // il terreno segue il binario: piatto fino a 9,5 m, poi si raccorda; mai sotto l'asfalto del giro
  function rlPad(x, z, y) { const v = rlVic(x, z); if (!v || v.d > 19 || v.s.br || v.s.a.y === undefined || v.s.b.y === undefined) return y; const w = v.s.a.y + (v.s.b.y - v.s.a.y) * v.t - (v.s.cr ? 0.1 : 0.55); let f = v.d < 9.5 ? 1 : 1 - ovS((v.d - 9.5) / 9.5); const nr = nearRoad(x, z, 16); if (nr && !BR[nr.k]) f *= ovS((nr.r - nr.w - 1.6) / 5); return y + (w - y) * f; }
  let _rlM = null;
  function rlMats() { if (_rlM) return _rlM; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), m = 256 / 5.8; g.fillStyle = '#7d766c'; g.fillRect(0, 0, 256, 256);   // in largo 5,8 m, in lungo 4,8 m: sassi, 8 traverse, rotaie arrugginite col fungo lucido
    const sassi = (n, a) => { for (let i = 0; i < n; i++) { const v = 78 + Math.random() * 96 | 0; g.fillStyle = 'rgba(' + v + ',' + (v * 0.95 | 0) + ',' + (v * 0.87 | 0) + ',' + a + ')'; g.fillRect(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 2.5, 1.5 + Math.random() * 2.5); } }; sassi(5200, 0.75);
    for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(50,45,38,.45)'; g.fillRect(i * 32 + 8, 128 - 1.32 * m, 16, 2.64 * m); g.fillStyle = '#b3aea3'; g.fillRect(i * 32 + 9, 128 - 1.28 * m, 13, 2.56 * m); } sassi(700, 0.5);
    for (const o of [-0.7525, 0.7525]) { g.fillStyle = '#5e4536'; g.fillRect(0, 128 + o * m - 4, 256, 8); g.fillStyle = '#b9bcbd'; g.fillRect(0, 128 + o * m - 1.6, 256, 3.2); }
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 8; const dd = { side: T.DoubleSide };
    return _rlM = { bal: new T.MeshLambertMaterial({ map: t, ...dd }), fer: new T.MeshLambertMaterial({ color: 0x8e9294, ...dd }), rug: new T.MeshLambertMaterial({ color: 0x59402f, ...dd }), pal: new T.MeshLambertMaterial({ color: 0x8b9693, ...dd }), con: new T.MeshLambertMaterial({ color: 0xaeaaa0, ...dd }), lis: new T.MeshLambertMaterial({ color: 0x1d1e20, ...dd, polygonOffset: true, polygonOffsetFactor: -3.4, polygonOffsetUnits: -3.4 }), lu: new T.MeshLambertMaterial({ color: 0x8f9497, ...dd, polygonOffset: true, polygonOffsetFactor: -4.2, polygonOffsetUnits: -4.2 }) }; }
  function rlChunk(ch, add) { const l = RL.byCh.get(ch.ci + ',' + ch.cj); if (!l || !ch.near) return; const N = () => ({ P: [], U: [] }), B = N(), F = N(), R = N(), C = N(), K = N(), A = N(), J = N();
    const nn = (n, s) => { const q = Math.hypot(n.ux, n.uz) || 1, k = n.ux * s.ux + n.uz * s.uz < 0 ? -1 : 1; return [-n.uz / q * k, n.ux / q * k]; };
    for (const s of l) { if (s.no || s.a.y === undefined || s.b.y === undefined) continue; const { a, b } = s, na = nn(a, s), nb = nn(b, s), at = (t, o, h) => [a.x + (b.x - a.x) * t + (na[0] + (nb[0] - na[0]) * t) * o, a.y + (b.y - a.y) * t + h, a.z + (b.z - a.z) * t + (na[1] + (nb[1] - na[1]) * t) * o];
      const q = nearRoad(s.mx, s.mz, 11), liv = q && !BR[q.k] && !TN[q.k] && !s.br, n = liv ? Math.ceil(s.L / 0.5) : 1, via = t => { const p = at(t, 0, 0), r = nearRoad(p[0], p[2], 9); return r && !BR[r.k] && r.r < r.w + 0.35 ? r : null; };
      for (let k = 0; k < n; k++) { let t0 = k / n, t1 = (k + 1) / n; const v = liv && via((t0 + t1) / 2); if (!v && liv) { while (k + 1 < n && !via((k + 1.5) / n)) k++; t1 = (k + 1) / n; } const u0 = (s.d + s.L * t0) / 4.8, u1 = (s.d + s.L * t1) / 4.8, st = (G, o0, h0, o1, h1, v0, v1) => ovQ(G, at(t0, o0, h0), at(t1, o0, h0), at(t1, o1, h1), at(t0, o1, h1), u0, u1, v0, v1);
        if (v) { const Y = (t, o, h) => { const p = at(t, o, 0), r = nearRoad(p[0], p[2], 9); return [p[0], (r ? r.y : v.y) + h, p[2]]; }, pi = (G, o0, o1, h) => ovQ(G, Y(t0, o0, h), Y(t1, o0, h), Y(t1, o1, h), Y(t0, o1, h), u0, u1, 0, 1); pi(A, -1.3, 1.3, 0.05); for (const o of [-0.7525, 0.7525]) pi(J, o - 0.045, o + 0.045, 0.058); continue; }   // sulla nostra strada: a filo
        if (!s.cr) { st(B, -1.8, 0, 1.8, 0, 0.19, 0.81); if (!s.br) { st(B, -3.1, -0.95, -1.8, 0, 0, 0.19); st(B, 1.8, 0, 3.1, -0.95, 0.81, 1); } } else st(A, -1.3, 0.1, 1.3, 0.1, 0, 1);
        if (s.br) { st(B, -2.5, -0.01, 2.5, -0.01, 0.1, 0.9); st(C, -2.7, -1.1, 2.7, -1.1, 0, 1); for (const o of [-1, 1]) { st(C, o * 2.7, -1.1, o * 2.7, 0.25, 0, 0.4); st(C, o * 2.5, 0.25, o * 2.7, 0.25, 0, 0.1); st(C, o * 2.5, 0, o * 2.5, 0.25, 0, 0.1); st(F, o * 2.6, 1.0, o * 2.6, 1.07, 0, 1); } }
        for (const o of [-0.7525, 0.7525]) { st(F, o - 0.04, 0.17, o + 0.04, 0.17, 0, 1); st(R, o - 0.04, 0, o - 0.04, 0.17, 0, 1); st(R, o + 0.04, 0, o + 0.04, 0.17, 0, 1); } }
      if (s.br && Math.ceil(s.d / 22) * 22 < s.d + s.L) { const p = at(0.5, 0, 0), y0 = terrainY0(p[0], p[2]), r = nearRoad(p[0], p[2], 12); if (p[1] - y0 > 2.4 && !(r && r.r < r.w + 2.5) && !(SR.cell.size && jxOn(p[0], p[2], 1))) ovBox(C, p[0], y0 - 2, p[1] - 1, p[2], s.ux, s.uz, 0.6, 2.2); }
      // linea elettrica: un palo ogni 48 m dalla parte senza altri binari, filo di contatto e fune
      if (s.ser || MIN) continue; const basso = RL.x.some(c => c.t === 1 && Math.hypot(c.x - s.mx, c.z - s.mz) < 16), h = basso ? 4.55 : 5.3; for (const y of basso ? [h] : [h, h + 1.05]) ovQ(K, at(0, 0, y), at(1, 0, y), at(1, 0, y + 0.035), at(0, 0, y + 0.035), 0, 1, 0, 1);
      const pk = Math.ceil(s.d / 48) * 48; if (pk >= s.d + s.L || basso || s.br) continue; const t = (pk - s.d) / s.L, altri = o => { const p = at(t, o, 0); let k = false; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const w of RL.cell.get((Math.floor(p[0] / 20) + i) + ',' + (Math.floor(p[2] / 20) + j)) || []) if (w !== s && Math.abs(w.ux * s.ux + w.uz * s.uz) > 0.9 && segD(p[0], p[2], [w.a.x, w.a.z], [w.b.x, w.b.z]) < 2.3) k = true; return k; };
      const lato = [3.1, -3.1].find(o => { const p = at(t, o, 0), r = nearRoad(p[0], p[2], 12); return !altri(o) && !(r && r.r < r.w + 1.5); }); if (lato === undefined) continue; const p = at(t, lato, 0), c = at(t, 0, 0), nx = (c[0] - p[0]) / 3.1, nz = (c[2] - p[2]) / 3.1; ovBox(K, p[0], p[1] - 1.2, p[1] + 7, p[2], nx, nz, 0.11, 0.11); for (const y of [5.75, 6.5]) ovBox(K, (p[0] + c[0]) / 2, p[1] + y, p[1] + y + 0.07, (p[2] + c[2]) / 2, nx, nz, 1.6, 0.04); ovBox(K, c[0], p[1] + 5.3, p[1] + 5.8, c[2], nx, nz, 0.05, 0.03); }
    const M = rlMats(), G = { add: o => { o.userData.own = true; o.geometry.computeBoundingSphere(); add(o); } }; ovPut(G, B, M.bal); ovPut(G, F, M.fer); ovPut(G, R, M.rug); ovPut(G, C, M.con, 1); ovPut(G, K, M.pal, 1); ovPut(G, A, M.lis); ovPut(G, J, M.lu); }
  // passaggi a livello: sbarre alzate, croce di Sant'Andrea e luci, sulla destra di chi arriva dai due versi
  let _plG = null; function rlPLgeo() { if (_plG) return _plG; const G = nvN(), B = (w, h, d) => new T.BoxGeometry(w, h, d), wh = 0xf4f3ee, ro = 0xc8322b, gr = 0x8d9396, ne = 0x1c1e20;
    nvP(G, B(0.5, 1.05, 0.42), 0xd9d7cf, 0.95, 0.52, 0); for (let k = 0; k < 9; k++) { const a = 1.44, r = 0.25 + k * 0.52; nvP(G, B(0.55, 0.13, 0.07), k % 2 ? ro : wh, 0.95 - Math.cos(a) * r, 1.0 + Math.sin(a) * r, 0.16, { rz: -a }); } nvP(G, B(0.4, 0.36, 0.18), 0x6b7074, 1.06, 0.86, 0.16);
    nvP(G, new T.CylinderGeometry(0.05, 0.05, 3.1, 8), gr, 0, 1.55, 0); for (const s of [-1, 1]) { nvP(G, B(1.25, 0.17, 0.03), wh, 0, 2.75, 0.07 + s * 0.012, { rz: s * 0.62 }); for (const e of [-1, 1]) nvP(G, B(0.24, 0.175, 0.034), ro, e * 0.5 * Math.cos(0.62), 2.75 + e * s * 0.5 * Math.sin(0.62), 0.07 + s * 0.012, { rz: s * 0.62 }); }
    nvP(G, B(0.78, 0.34, 0.06), ne, 0, 2.05, 0.08); for (const s of [-1, 1]) { const g = new T.CylinderGeometry(0.1, 0.1, 0.05, 14); g.rotateX(Math.PI / 2); nvP(G, g, 0x7a1712, s * 0.2, 2.05, 0.12); } return _plG = nvGeo(G); }
  function rlPL() { if (RL.grp) { sc.remove(RL.grp); RL.grp.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); RL.grp = null; } const Q = []; RL.x.filter(c => !c.t).sort((a, b) => a.k - b.k).forEach(c => { const q = Q[Q.length - 1]; if (q && c.k - q.b < 9) { q.b = c.k; q.C.push(c); } else Q.push({ a: c.k, b: c.k, C: [c] }); }); const L = [];
    Q.forEach(q => { if (q.C.every(c => c.ser)) return; const [dx, dz] = segDir(q.a), c = q.C[0], sen = Math.max(0.35, Math.abs(c.ux * -dz + c.uz * dx)), di = (Math.min(9, 3 / sen) + hwOf(q.a) * Math.min(2, Math.abs(c.ux * dx + c.uz * dz) / sen)); [[q.a, -1], [q.b, 1]].forEach(([k, v]) => { for (const pi of [1, 3, 5, 8]) { const i = k + v * Math.ceil((di + pi) / 3); if (i < 1 || i > RX.length - 2 || BR[i] || tnEst(i)) return; const [ex, ez] = segDir(i), o = (hwOf(i) + 1.0) * -v, x = RX[i] - ez * o, z = RZ[i] + ex * o; if (rlOn(x, z, 0.6) || !offRoad(x, z, 0.4) || nearBldPoly(x, z) < 0.5) continue; const v2 = rlVic(x, z); L.push([x, RY[i] - 0.05, z, Math.atan2(ex * v, ez * v)]); break; } }); });
    RL.pl = Q.map(q => Math.round(RD[q.a])); if (!L.length) return; if (!RL.m) RL.m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); const im = new T.InstancedMesh(rlPLgeo(), RL.m, L.length), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), u = new T.Vector3(1, 1, 1); L.forEach(([x, y, z, a], k) => { e.set(0, a, 0); q.setFromEuler(e); m.compose(v.set(x, y, z), q, u); im.setMatrixAt(k, m); }); im.castShadow = true; im.frustumCulled = false; const G = new T.Group(); G.add(im); RL.grp = G; sc.add(G); }
  // ---------- PIAZZALI CON LA FORMA VERA (29/12/2026, Max: «il parcheggio di Superga non è un prato», «il piazzale guardalo da foto»): forma dalla vista aerea, arredo dalle foto. Metri a est e a nord del punto la/lo; q = quota sul mare della superficie nei punti dati ----------
  // strada: quote della strada vera attorno. Ogni traccia ha le sue (da Sassi in cima è 4-5 m più bassa di Pedalitaly): la differenza sposta tutto il piazzale. q nullo = a filo del piano del monumento
  const PMZ = [{ nome: 'Superga', la: 45.0799, lo: 7.76728, nodo: [-12, 28], mon: 'Superga', strada: [[1, -30, 665.2], [0, -11, 665], [-1, 8, 664.5], [-9, 26, 663.9], [-16, 32, 663.3], [-25, 33, 662.9], [-34, 30, 662.4], [-48, 18, 661.4], [-59, 1, 660.3], [-63, -18, 659.3], [-61, -37, 658.2], [-54, -56, 657]],
    lotti: [{ P: [[-16.5, 26.8], [-9, 15.5], [6.6, 6.5], [6.9, -11], [7.6, -31.6], [9, -48.8], [12, -66], [18, -80.5], [24, -90], [36, -107], [46, -125], [38.5, -129], [25.4, -110.7], [12.7, -90], [-2.8, -68.8], [-20, -48.8], [-32, -34.4], [-44, -21.3], [-37, -11], [-30.3, -0.7], [-20.6, 16.5]], q: [[1.3, -30, 665.2], [1, -10, 665], [-1.3, 8, 664.5], [-9.7, 26, 663.9], [-40, -20, 664.6], [-10, -60, 665.2], [25, -92, 665.2], [44, -126, 665.4]] },
      { P: [[-28, 67.5], [-28, 54], [-13, 47], [-11, 41.5], [12, 39], [29, 41], [33, 50], [50, 62], [50, 67.5]], q: [[-28, 67, null], [20, 67, null], [50, 66, null], [-28, 55, 664.2], [-11, 42, 663.8], [12, 40, 664.1], [30, 43, 664.6]], b: '#b3aa9b' },
      { P: [[-42.1, 30.1], [-35.6, 34.4], [-25.3, 37.7], [-14.4, 35.9], [-6.1, 28.9], [-0.6, 19.5], [2.6, 8.8], [4.2, -1.5], [-3.2, -2.5], [-4.6, 7.2], [-7.4, 16.5], [-11.9, 24.1], [-17.6, 29.1], [-24.7, 30.3], [-32.4, 27.6], [-37.9, 23.9]], q: [[-34, 30, 662.4], [-25, 33, 662.9], [-16, 32, 663.3], [-9, 26, 663.9], [-4, 18, 664.2], [-1, 8, 664.5], [0, -2, 664.8]], b: '#5d5f60', h: 0.03, manca: [-9, 26] }],
    aiuole: [[[-9, 11.3], [-5.6, 1], [-5, -17.2], [-16.5, -17.2], [-16.5, -9.3], [-12.4, 1]], [[-2.6, -42], [-4.6, -39.4], [-8.6, -39], [-11.4, -41.4], [-10, -44.4], [-5.6, -44.9]]], siepi: [[-13.8, -15.6, 4.6, 0.8], [-7.8, -15.6, 4.6, 0.8], [-15.7, -12.2, 0.8, 5], [-5.9, -10, 0.8, 7]], cespugli: [[-7.2, -42, 1.3], [-9.6, 5.6, 0.9], [-12.2, -3.6, 0.8]], colonna: [-10.8, -8.6],
    marciapiede: [[6.6, 6.5], [6.9, -11], [7.6, -31.6], [9, -48.8], [12, -66], [18, -80.5], [24, -90]], alberi: [[-21, 18.5, 1.25], [-25.5, 10.5, 1.4], [-30, 3, 1.3], [-35.5, -4.5, 1.35], [-41.5, -12, 1.2], [-39.5, -31, 1.3], [-33, -39.5, 1.45], [-26.5, -48, 1.35], [-20, -56, 1.5], [-13.5, -64, 1.3], [-7, -72, 1.45], [-0.5, -80.5, 1.35], [6, -89.5, 1.5], [12.5, -98, 1.3], [19, -107, 1.4], [18, -58, 1.35], [22.5, -70, 1.5], [28, -80, 1.35], [35, -91, 1.45], [43, -104, 1.35]],
    file: [[-30.5, -35, -3.5, -69, 1, 'pett'], [-1.2, -72, 12, -90, 1, 'pett'], [15.5, -94, 36.5, -125, 1, 'pett'], [-30, 1, -21, 16, -1, 'pett']],
    gente: [[-20, 61, 3], [-23, 56, 2], [-12, 58, 4], [-5, 49, 2], [-3, 64, 3], [4, 55, 1], [9, 46, 3], [13, 61, 4], [20, 52, 2], [25, 46, 2], [27, 62, 3], [36, 60, 2], [8.6, 3, 2, 0.14], [9.2, -7, 1, 0.14], [9, -14, 3, 0.14], [9.8, -23, 2, 0.14], [10.4, -37, 2, 0.14], [12, -52, 2, 0.14]], bus: [[-15.6, -27, 0.05, 0xf2f3f1]] }];
  const PM = { L: [], grp: null };
  const pmOn = (x, z) => PM.L.length > 0 && PM.L.some(l => x > l.a && x < l.b && z > l.c && z < l.d && pip(x, z, l.P));
  function pmS(l, x, z) { let S = 0, W = 0; for (const [a, b, q] of l.q) { const w = 1 / ((a - x) ** 2 + (b - z) ** 2 + 60); S += q * w; W += w; } let y = S / W - e0; if (l.s.length) { S = 0; W = 1e-5; for (const [a, b, r] of l.s) { const w = 1 / ((a - x) ** 2 + (b - z) ** 2 + 2); S += r * w; W += w; } y += S / W; } return y; }   // dove passa il giro combacia con la sua strada
  function pmPad(x, z, y) { let b = null, bd = 20; for (const l of PM.L) { if (x < l.a - 20 || x > l.b + 20 || z < l.c - 20 || z > l.d + 20) continue; const d = pzDist(x, z, l.P); if (d < bd) { bd = d; b = l; } } if (!b) return y; const nr = nearRoad(x, z, 12); let f = bd < 7 ? 1 : 1 - ovS((bd - 7) / 13); if (nr && bd > 0) f *= ovS((nr.r - nr.w - 1) / 6); return y + (pmS(b, x, z) - 0.4 - y) * f; }
  function pmInit() { for (const p of PMZ) { const x = X(p.lo), z = Z(p.la); if (!nearRoute(x, z, 260)) continue; const ck = new Set(); let S1 = 0, W1 = 0; for (let i = 0; i < RX.length; i++) { if (Math.abs(RX[i] - x) > 90 || Math.abs(RZ[i] - z) > 90) continue; let b = 14, q = null; for (const [e, n, v] of p.strada) { const d = Math.hypot(x + e - RX[i], z - n - RZ[i]); if (d < b) { b = d; q = v; } } if (q === null) continue; const w = 1 / ((RX[i] - x - p.nodo[0]) ** 2 + (RZ[i] - z + p.nodo[1]) ** 2 + 60) / (b + 2); S1 += (RY[i] + e0 - q) * w; W1 += w; } const dq = W1 ? S1 / W1 : 0, M = MON.find(m => m.nome === p.mon), qm = M && M.x != null ? padY(M) + 0.2 + e0 : null; PM.dq = +dq.toFixed(2);
      const lt = p.lt = p.lotti.filter(o => !o.manca || !nearRoad(x + o.manca[0], z - o.manca[1], 9));   // la curva fino al piazzale si disegna solo se il giro non ci passa (salita da Sassi)
      lt.forEach(o => { const P = o.P.map(([e, n]) => [x + e, z - n]), l = { P, a: Math.min(...P.map(v => v[0])), b: Math.max(...P.map(v => v[0])), c: Math.min(...P.map(v => v[1])), d: Math.max(...P.map(v => v[1])), q: o.q.filter(v => v[2] !== null || qm !== null).map(([e, n, q]) => [x + e, z - n, q === null ? qm : q + dq]), s: [], b0: o.b };
        for (let i = 0; i < RX.length; i++) if (RX[i] > l.a - 14 && RX[i] < l.b + 14 && RZ[i] > l.c - 14 && RZ[i] < l.d + 14 && pzDist(RX[i], RZ[i], P) < 9) l.s.push([RX[i], RZ[i], 0, RY[i]]); const S = l.s; l.s = []; S.forEach(s => { s[2] = s[3] - pmS(l, s[0], s[1]); }); l.s = S; PIAZP.push(P); PM.L.push(l); for (let u = l.a - 25; u < l.b + 50; u += 25) for (let v = l.c - 25; v < l.d + 50; v += 25) ck.add(Math.floor(u / CH) + ',' + Math.floor(v / CH)); });
      ck.forEach(k => pzS.add(k)); pzRun(); try { pmFai(p, x, z); } catch (e) { log('3D piazzale: ' + e.message); } } if (PM.L.length) stripIdx(); }
  // asfalto chiaro e consumato come nelle foto, con rappezzi e crepe
  function pmTex(b) { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = b; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 26; i++) { g.fillStyle = i % 3 ? 'rgba(70,66,60,.05)' : 'rgba(255,250,240,.06)'; g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, 30 + Math.random() * 80, 20 + Math.random() * 50, Math.random() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 15000; i++) { const v = 90 + Math.random() * 130 | 0; g.fillStyle = 'rgba(' + v + ',' + (v * 0.97 | 0) + ',' + (v * 0.91 | 0) + ',.35)'; g.fillRect(Math.random() * 512, Math.random() * 512, 1.6, 1.6); } g.strokeStyle = 'rgba(60,55,50,.28)'; for (let i = 0; i < 5; i++) { let x = Math.random() * 512, y = Math.random() * 512; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += Math.random() * 40 - 14, y += Math.random() * 40 - 14); g.stroke(); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(0.4, 0.4); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }
  function pmFai(p, x, z) { const G = new T.Group(), W = (e, n) => [x + e, z - n], Ye = (e, n) => { const [a, b] = W(e, n); let l = PM.L[0], d = 1e9; for (const q of PM.L) { const r = pzDist(a, b, q.P); if (r < d) { d = r; l = q; } } return pmS(l, a, b); }, sud = (pts, max, f) => { const pr = pts.map(v => new T.Vector2(v[0], v[1])), go = (a, b, c, k) => { const L = [[a, b], [b, c], [c, a]].map(([u, v]) => Math.hypot(u[0] - v[0], u[1] - v[1])), m = Math.max(...L); if (m < max || k > 9) { f(a, b, c); return; } const i = L.indexOf(m), T3 = [a, b, c], u = T3[i], v = T3[(i + 1) % 3], w = T3[(i + 2) % 3], h = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]; go(u, h, w, k + 1); go(h, v, w, k + 1); }; T.ShapeUtils.triangulateShape(pr, []).forEach(t => go(pts[t[0]], pts[t[1]], pts[t[2]], 0)); };
    // asfalto
    p.lt.forEach((o, i) => { const Pp = [], U = [], l = PM.L[PM.L.length - p.lt.length + i]; sud(l.P, 5, (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? [a, c, b] : [a, b, c]).forEach(v => { Pp.push(v[0], pmS(l, v[0], v[1]) + 0.005 + (o.h || 0), v[1]); U.push(v[0] / 4, v[1] / 4); })); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(Pp, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); const N = new Float32Array(Pp.length); for (let k = 1; k < N.length; k += 3) N[k] = 1; g.setAttribute('normal', new T.BufferAttribute(N, 3)); const m = new T.MeshLambertMaterial({ map: pmTex(o.b || '#a19a8e'), side: T.DoubleSide }); const ms = new T.Mesh(g, m); ms.receiveShadow = true; G.add(ms); });
    const V = nvN(), B = (w, h, d) => new T.BoxGeometry(w, h, d), Cy = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n || 12), metti = (g, c, e, n, h, o) => { const [a, b] = W(e, n); nvP(V, g, c, a, Ye(e, n) + h, b, o); };
    const lastra = (pts, h, c, cb) => { const w = pts.map(v => W(...v)), sh = [], tri = (a, b, d, col) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...d], 3)); g.computeVertexNormals(); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2)); nvP(V, g, col, 0, 0, 0); }, y = v => Ye(v[0] - x, z - v[1]) + h; sud(w, 6, (a, b, d) => { const s = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0; tri([a[0], y(a), a[1]], s ? [d[0], y(d), d[1]] : [b[0], y(b), b[1]], s ? [b[0], y(b), b[1]] : [d[0], y(d), d[1]], c); });
      w.forEach((a, i) => { const b = w[(i + 1) % w.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 4); for (let k = 0; k < n; k++) { const q = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], u = q(k / n), v = q((k + 1) / n), yu = y(u), yv = y(v), l2 = L / n; nvP(V, B(l2 + 0.05, 0.4, 0.22), cb, (u[0] + v[0]) / 2, (yu + yv) / 2 - 0.17, (u[1] + v[1]) / 2, { ry: -Math.atan2(v[1] - u[1], v[0] - u[0]) }); } }); };
    p.aiuole.forEach(a => lastra(a, 0.16, 0x5f9a3a, 0xd6d2c8)); p.siepi.forEach(([e, n, a, b]) => metti(B(a, 0.9, b), 0x2f5f2a, e, n, 0.55)); p.cespugli.forEach(([e, n, r]) => metti(new T.SphereGeometry(r, 9, 6), 0x3d7a33, e, n, r * 0.6, { s: [1, 0.85, 1] }));
    // marciapiede lungo il bosco, con panchine, lampioni e cestini
    { const M = p.marciapiede, est = M.map(([e, n], i) => { const a = M[Math.max(0, i - 1)], b = M[Math.min(M.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [e - (b[1] - a[1]) / L * 3.6, n + (b[0] - a[0]) / L * 3.6]; }); lastra(M.concat(est.slice().reverse()), 0.14, 0xb9b4aa, 0xd6d2c8);
      let k = 0; for (let i = 0; i + 1 < M.length; i++) { const a = M[i], b = M[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, un = (b[1] - a[1]) / L; for (let t = 4; t < L; t += 7.5) { const q = k++ % 3, e = a[0] + ux * t - un * (q === 1 ? 0.7 : 2.7), n = a[1] + un * t + ux * (q === 1 ? 0.7 : 2.7), ry = Math.atan2(un, ux);
          if (q === 0) { for (const [dy, dz, h, d] of [[0.45, 0, 0.07, 0.5], [0.78, 0.26, 0.38, 0.07]]) metti(B(1.9, h, d), 0x2f6b4a, e - un * dz, n + ux * dz, 0.14 + dy, { ry }); for (const s of [-0.75, 0.75]) metti(B(0.07, 0.45, 0.5), 0x24292b, e + ux * s, n + un * s, 0.36, { ry }); }
          else if (q === 1) { metti(Cy(0.06, 0.1, 4.2, 8), 0x2b3a3a, e, n, 2.2); metti(Cy(0.24, 0.13, 0.5, 6), 0xf4efd8, e, n, 4.5); metti(new T.ConeGeometry(0.32, 0.26, 6), 0x2b3a3a, e, n, 4.88); }
          else { metti(Cy(0.27, 0.23, 0.85, 12), 0x2d5f45, e, n, 0.56); metti(Cy(0.3, 0.3, 0.09, 12), 0x1f4532, e, n, 1.0); } } } }
    // la colonna con l'aquila (monumento a Umberto I)
    { const [e, n] = p.colonna; [[4.4, 0.35, 0.28], [3.5, 0.35, 0.62], [2.3, 2.2, 1.9], [2.7, 0.25, 3.1]].forEach(([w, h, y]) => metti(B(w, h, w), 0xbdb6a8, e, n, y)); metti(Cy(0.5, 0.62, 7, 16), 0xa8786a, e, n, 6.7); metti(Cy(0.95, 0.55, 0.7, 12), 0x5d6b57, e, n, 10.5); metti(B(1.6, 0.2, 1.6), 0x5d6b57, e, n, 10.95); const ve = 0x46604f; metti(new T.SphereGeometry(0.42, 10, 8), ve, e, n, 11.75, { s: [0.85, 1.55, 0.95] }); metti(new T.SphereGeometry(0.22, 8, 6), ve, e, n + 0.2, 12.5); for (const s of [-1, 1]) { metti(B(1.5, 0.75, 0.1), ve, e + s * 0.95, n, 12.1, { rz: s * 0.5 }); metti(B(0.9, 0.5, 0.08), ve, e + s * 1.95, n, 12.75, { rz: s * 0.85 }); } metti(B(0.55, 0.7, 0.1), ve, e, n - 0.35, 11.15, { rx: 0.5 }); }
    // pullman fermi
    p.bus.forEach(([e, n, a, c]) => { const ca = Math.cos(a), sa = Math.sin(a), q = (g, col, u, v, h) => metti(g, col, e + u * ca + v * sa, n - u * sa + v * ca, h, { ry: -a }); q(B(2.5, 2.75, 12), c, 0, 0, 1.85); q(B(2.3, 0.2, 11.6), 0xe9ebea, 0, 0, 3.3); q(B(2.54, 1.0, 11.2), 0x1b2329, 0, 0, 2.45); q(B(2.2, 1.45, 0.06), 0x1b2329, 0, 6.0, 2.3); q(B(2.2, 1.0, 0.06), 0x1b2329, 0, -6.0, 2.45); q(B(2.52, 0.12, 12.04), 0x8a3f3a, 0, 0, 1.55); q(B(2.3, 0.4, 11.4), 0x2a2d30, 0, 0, 0.42); for (const v of [-3.6, 3.9]) for (const s of [-1, 1]) { const g = Cy(0.5, 0.5, 0.3, 16); g.rotateZ(Math.PI / 2); q(g, 0x16181a, s * 1.12, v, 0.5); const h = Cy(0.24, 0.24, 0.32, 10); h.rotateZ(Math.PI / 2); q(h, 0xa9adb0, s * 1.13, v, 0.5); } for (const s of [-1, 1]) { q(B(0.4, 0.2, 0.05), 0xfaf6e6, s * 0.85, 6.02, 0.95); q(B(0.18, 0.5, 0.05), 0xb0261f, s * 1.05, -6.02, 1.2); q(B(0.25, 0.5, 0.12), 0x1b2329, s * 1.42, 5.9, 2.7); } });
    const vm = new T.Mesh(nvGeo(V), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); vm.castShadow = vm.receiveShadow = true; G.add(vm);
    // posti e auto
    { const auto = [], Ln = []; p.file.forEach(([e0_, n0, e1, n1, v, tipo], fi) => { const L = Math.hypot(e1 - e0_, n1 - n0), ux = (e1 - e0_) / L, un = (n1 - n0) / L, px = -un * v, pn = ux * v, pett = tipo === 'pett', ps = pett ? 2.6 : 5.6, pr = pett ? 4.9 : 2.2, riga = (a, b, c, d) => { const l = Math.hypot(c - a, d - b), ox = -(d - b) / l * 0.06, on = (c - a) / l * 0.06, Q = (e, n, s) => { const w = W(e + ox * s, n + on * s); return [w[0], Ye(e, n) + 0.025, w[1]]; }; Ln.push(...Q(a, b, -1), ...Q(c, d, -1), ...Q(c, d, 1), ...Q(a, b, -1), ...Q(c, d, 1), ...Q(a, b, 1)); };
        for (let t = 0, k = 0; t + ps <= L + 0.1; t += ps, k++) { const a = e0_ + ux * t, b = n0 + un * t; riga(a, b, a + px * pr, b + pn * pr); if (t + 2 * ps > L + 0.1) riga(a + ux * ps, b + un * ps, a + ux * ps + px * pr, b + un * ps + pn * pr); if (hsh(k * 3.7 + fi * 11.3) > 0.66) continue; const e = a + ux * ps / 2 + px * pr / 2, n = b + un * ps / 2 + pn * pr / 2, w = W(e, n), nr = nearRoad(w[0], w[1], 9); if (nr && nr.r < nr.w + 1.6) continue; const [de, dn] = pett ? [px, pn] : [ux, un]; auto.push([w[0], Ye(e, n) + 0.01, w[1], Math.atan2(de, -dn) + (hsh(k * 1.9 + fi) < 0.3 ? Math.PI : 0) + (hsh(k * 5.1 + fi) - 0.5) * 0.05, hsh(k * 2.3 + fi * 0.77)]); } });
      const l = new T.BufferGeometry(); l.setAttribute('position', new T.Float32BufferAttribute(Ln, 3)); const N = new Float32Array(Ln.length); for (let k = 1; k < N.length; k += 3) N[k] = 1; l.setAttribute('normal', new T.BufferAttribute(N, 3)); const m = new T.Mesh(l, pkMat()[1]); m.receiveShadow = true; G.add(m); const A = []; autoFerme(auto, A); A.forEach(o => G.add(o)); }
    // alberi del viale e del bosco
    { const L = p.alberi, m = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), cr = new T.InstancedMesh(treeGeo('lat'), leafMat('lat'), L.length), tr = new T.InstancedMesh(geoTrunk(), new T.MeshLambertMaterial({ color: 0x5a4330 }), L.length); cr.customDepthMaterial = leafDepth('lat'); L.forEach(([e, n, s], k) => { const [a, b] = W(e, n), y = Ye(e, n) - 0.3, f = TREE.lat.f(s); m.compose(new T.Vector3(a, y + f.cy, b), q, new T.Vector3(f.sx, f.sy, f.sx)); cr.setMatrixAt(k, m); c.setHSL(...TREE.lat.hsl(hsh(k * 4.1))); c.multiplyScalar(1.7); cr.setColorAt(k, c); m.compose(new T.Vector3(a, y + f.tH / 2 - 0.3, b), q, new T.Vector3(s, f.tH + 1, s)); tr.setMatrixAt(k, m); }); [cr, tr].forEach(o => { o.castShadow = true; o.frustumCulled = false; G.add(o); }); }
    // a destra, verso la basilica, solo gente a gruppetti; auto e pullman stanno a sinistra (Max, 29/12). Si aspettano le persone vere, al massimo 8 secondi
    { const L = []; (p.gente || []).forEach(([e, n, q, h], g) => { for (let k = 0; k < q; k++) { const a = hsh(g * 3.1) * 6.283 + k * 6.283 / q, d = q > 1 ? 0.75 + hsh(g * 5.3 + k) * 0.35 : 0, [x1, z1] = W(e + Math.cos(a) * d, n + Math.sin(a) * d); L.push({ x: x1, y: Ye(e, n) + 0.01 + (h || 0), z: z1, a: Math.atan2(-Math.cos(a), Math.sin(a)) + (hsh(g + k * 7.7) - 0.5) * 0.7, wave: 0.1 }); } });
      let t = 0; const va = () => { if (sc && VITA.ok && (VITA.geo || t > 16)) { try { crowdMeshes(L).forEach(o => G.add(o)); } catch (e) { log('3D piazzale, gente: ' + e.message); } } else if (t++ < 60) setTimeout(va, 500); }; if (L.length) va(); }
    sc.add(G); PM.grp = G; log('3D: piazzale con la forma vera, ' + p.nome); }
  // ---------- FONTANELLE e SUPERMERCATI ----------
  // ---------- PIAZZALI FATTI A MANO e SCRITTE SULLA STRADA (28/12/2026, Max: Colle della Maddalena). Forma presa dalla vista aerea: metri a est e a nord del punto la/lo; la strada passa in mezzo ----------
  const PIAZ = [{ la: 45.03057, lo: 7.72354, P: [[[-73.8, -20.3], [-65.8, -30.8], [-56.1, -44.7], [-55.3, -55.3], [-49.4, -47.7], [-34.2, -27.9], [-23.2, -17.3], [-14.8, -8.9], [-22.4, -6.3], [-42.6, -4.6], [-59.5, -13.1]], [[-14.8, -25.7], [-7.2, -17.3], [-4.6, -30.8], [3, -51.1], [2.1, -78.5], [-3.4, -100], [-20.7, -88.2], [-14.8, -63.7], [-13.9, -42.6]]] }], PIAZP = [];
  function piazInit() { PIAZ.forEach((q, k) => { const x = X(q.lo), z = Z(q.la); if (!nearRoute(x, z, 250)) return; q.P.forEach((p, j) => { const g = p.map(([e, n]) => ({ lon: LON(x + e), lat: LAT(z - n) })); PIAZP.push(p.map(([e, n]) => [x + e, z - n])); osmElement({ type: 'way', id: 'piaz' + k + j, geometry: [...g, g[0]], tags: { amenity: 'parking' } }, new Set()); }); }); }
  const piazOn = (x, z) => PIAZP.length > 0 && PIAZP.some(P => pip(x, z, P));
  // scritte: si leggono pedalando; t dall'alto (più lontano) in basso; prima = metri prima del punto dove finisce la scritta
  const SCRI = [{ la: 45.03057, lo: 7.72354, prima: 6, t: ['COLLE DELLA', 'MADDALENA', '715 m'] }], SCRM = {};
  function scriBuild(G) { SCRI.forEach((s, k) => { const x = X(s.lo), z = Z(s.la), fine = segNearIdx(x, z, 39) - Math.round(s.prima / 3), n = s.t.length * 2, i0 = fine - n; if (i0 < 2 || fine > RX.length - 3) return; for (let i = i0; i <= fine; i++) if (BR[i] || tnEst(i) || DUP[i]) return;
      if (!SCRM[k]) { const c = document.createElement('canvas'); c.width = 512; c.height = 340 * s.t.length; const g = c.getContext('2d'); g.fillStyle = '#f6f5ef'; g.textAlign = 'center'; g.textBaseline = 'middle'; s.t.forEach((t, j) => { g.save(); g.translate(256, 170 + j * 340); g.font = '900 100px Arial, sans-serif'; const w = g.measureText(t).width; g.scale(Math.min(1.5, 480 / w), 3.1); g.fillText(t, 0, 0); g.restore(); });
        g.globalCompositeOperation = 'destination-out'; for (let q = 0; q < 1500; q++) { g.fillStyle = 'rgba(0,0,0,' + (0.15 + Math.random() * 0.4) + ')'; g.fillRect(Math.random() * 512, Math.random() * c.height, 1 + Math.random() * 3, 2 + Math.random() * 8); }
        const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; SCRM[k] = new T.MeshLambertMaterial({ map: t, transparent: true, opacity: 0.94, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, side: T.DoubleSide }); }
      // sotto la scritta la riga di mezzo non c'è: striscia dello stesso asfalto
      { const rm = [].concat(ROADG.mesh.material)[0], P = [], U = [], I = []; if (!SCRM.a) { SCRM.a = rm.clone(); SCRM.a.polygonOffsetFactor = SCRM.a.polygonOffsetUnits = -3.5; } for (let i = i0; i <= fine; i++) { const [dx, dz] = segDir(i), W = 0.34; [-1, 1].forEach(o => { P.push(RX[i] - dz * o * W, RY[i] + 0.048, RZ[i] + dx * o * W); U.push(0.6 + o * 0.045, RD[i] / 9); }); if (i < fine) { const a = (i - i0) * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((v, j) => j % 3 === 1 ? 1 : 0), 3)); g.setIndex(I); const o = new T.Mesh(g, SCRM.a); o.receiveShadow = true; G.add(o); }
      const P = [], U = [], I = []; for (let i = i0; i <= fine; i++) { const [dx, dz] = segDir(i), W = Math.min(hwOf(i) - 0.5, 2.8); [-1, 0, 1].forEach(o => { P.push(RX[i] - dz * o * W, RY[i] + 0.055, RZ[i] + dx * o * W); U.push((o + 1) / 2, (i - i0) / n); }); if (i < fine) { const a = (i - i0) * 3; for (const o of [0, 1]) I.push(a + o, a + o + 1, a + o + 4, a + o, a + o + 4, a + o + 3); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); { const a = g.attributes.normal; if (a.getY(0) < 0) for (let i = 0; i < a.count; i++) a.setXYZ(i, -a.getX(i), -a.getY(i), -a.getZ(i)); } const o = new T.Mesh(g, SCRM[k]); o.receiveShadow = true; o.renderOrder = 3; G.add(o); }); }
  const NV = { ft: [], sm: [], ca: [] };
  function ftAdd(x, z) { if (!C3.ready) return; const i = segNearIdx(x, z, 26); if (i < 0 || BR[i] || tnEst(i)) return; if (NV.ft.some(p => Math.hypot(p.x0 - x, p.z0 - z) < 12)) return; const [dx, dz] = segDir(i), nx = -dz, nz = dx, l = (x - RX[i]) * nx + (z - RZ[i]) * nz, sd = l >= 0 ? 1 : -1;
    const to = inTorino(x, z), w = hwOf(i);   // toret: grande e ben visibile (2,6 m), staccato dalla strada; se non ci sta, più piccolo
    for (const [off, g] of [...(to ? [[Math.max(Math.min(Math.abs(l), w + 5), w + 2.6), 1.8], [w + 2.6, 1.8], [w + 3.4, 1.8]] : []), [Math.max(Math.abs(l), w + 1.5), to ? 1.3 : 0], [w + 1.5, to ? 1.3 : 0], [w + 2.4, to ? 1.3 : 0]]) { const px = RX[i] + nx * sd * off, pz = RZ[i] + nz * sd * off, gr = g === 1.8; if (!offRoad(px, pz, gr ? 1.9 : 1) || onSide(px, pz, gr ? 1.5 : 0.6) || nearBuilding(px, pz, 4) < (gr ? 1.5 : 0.7)) continue; NV.ft.push({ x0: x, z0: z, x: px, z: pz, i, g, a: to ? Math.atan2(-nx * sd - dx, -nz * sd - dz) : Math.atan2(-nx * sd, -nz * sd), m: off < hwOf(i) + 1.9 }); segSoon(); return; } }
  function smAdd(x, z) { if (!C3.ready || !nearRoute(x, z, 130) || monNear(x, z)) return; if (NV.sm.some(p => Math.hypot(p.x - x, p.z - z) < 60)) return; NV.sm.push({ x, z }); segSoon(); }
  // ---------- CASERME IN AUTOMATICO (28/12/2026, Max): Carabinieri, Polizia, Polizia Locale, Finanza; dalla mappa di base (poi «police») e da Overpass quando risponde ----------
  const ITA = [[7.53, 43.7], [7.72, 44.1], [7, 44.22], [6.86, 44.55], [7.03, 44.7], [6.75, 44.9], [6.62, 45.12], [7.13, 45.25], [6.98, 45.65], [6.8, 45.83], [7.04, 45.92], [7.86, 45.92], [8.03, 46.1], [8.2, 46.3], [8.43, 46.46], [8.47, 46.25], [8.61, 46.12], [8.81, 46.09], [8.8, 45.98], [8.93, 45.83], [9.08, 45.9], [9.02, 46.05], [9.25, 46.23], [9.25, 46.48], [9.46, 46.5], [9.46, 46.37], [9.95, 46.38], [10.17, 46.26], [10.1, 46.6], [10.3, 46.55], [10.49, 46.62], [10.39, 46.68], [10.47, 46.86], [11.02, 46.77], [11.17, 46.96], [12.13, 47.08], [12.4, 46.69], [13.71, 46.52], [13.4, 46.3], [13.64, 46.18], [13.48, 46.01], [13.9, 45.63], [13.72, 45.59], [13.1, 45.3], [14.5, 43], [19, 41], [19, 39], [16, 36], [11, 35], [7.9, 38.5], [7.9, 41.2], [9.7, 41.32], [9.8, 43.2], [8.2, 43.6]];
  const CAN = n => /carabin/i.test(n) ? 'cc' : /finanz/i.test(n) ? 'gf' : /[gj]andarm|gendarm/i.test(n) ? 'gn' : /guardia civil/i.test(n) ? 'gc' : /poliz\w* *(local|munic|urban|comun|provinc|stradale local)|vigil[ie] urban|corpo (di )?polizia/i.test(n) ? 'pl' : /polizei/i.test(n) && !/polizia/i.test(n) ? 'pz' : /polic[ií]a/i.test(n) ? 'pe' : /polizia|questura|commissariato/i.test(n) ? 'ps' : '';
  function caAdd(x, z, nome) { if (!C3.ready || !nearRoad(x, z, 60) || monNear(x, z)) return; const it = pip(LON(x), LAT(z), ITA); let t = CAN(nome || ''); if (!it && /^(ps|pl|gf)?$/.test(t)) t = 'xx'; if (!t) t = 'it';
    const g = q => q === 'it' || q === 'xx', v = NV.ca.find(p => { const d = Math.hypot(p.x - x, p.z - z); return d < 6 || (d < 45 && (p.t === t || g(p.t) || g(t))); }); if (v) { if (g(v.t) && !g(t)) { v.t = t; segSoon(); } return; } NV.ca.push({ x, z, t }); segSoon(); }
  function caLib(x, z, m, mc) { return offRoad(x, z, m) && !onSide(x, z, 0.35) && nearBldPoly(x, z) > mc && !(cvOn(x, z, 0.8)); }
  function caBuild(G) { const K = window.MonumentiCime; if (!K || !K.forze || !NV.ca.length) return; let na = 0, nt = 0, np = 0;
    const metti = (g, x, y, z, a) => { if (!g) return; g.position.set(x, y, z); g.rotation.y = a; G.add(g); };
    NV.ca.forEach(s => { if (monNear(s.x, s.z) || MC.L.some(m => m.k === 'caserma' && Math.hypot(m.x - s.x, m.z - s.z) < 90)) return; const nr = nearRoad(s.x, s.z, 62); if (!nr) return; const i = nr.k; if (BR[i] || tnEst(i)) return;
      // edificio della mappa: quello che contiene il punto, se no il più vicino entro 22 m
      let B = null, bd = 22; const ci = Math.floor(s.x / CH), cj = Math.floor(s.z / CH); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const D = decoBy.get((ci + a) + ',' + (cj + b)); if (D) for (const q of D.bld) { if (q.ty === 'church' || Math.hypot(q.cx - s.x, q.cz - s.z) > 80) continue; const o = q._ob || (q._ob = obb(q.P[0][0] === q.P[q.P.length - 1][0] ? q.P.slice(0, -1) : q.P)); if (o.ar < 45 || nvVia(o)) continue; let d = 1e9; if (pip(s.x, s.z, q.P)) d = 0; else for (let k = 0; k < q.P.length - 1; k++) d = Math.min(d, segD(s.x, s.z, q.P[k], q.P[k + 1])); if (d < bd) { bd = d; B = q; } } }
      let F = null; if (B) { if (!B.po) { B.po = 1; const ch = chunks.get(Math.floor(B.cx / CH) + ',' + Math.floor(B.cz / CH)); if (ch && ch.near) decoQ.add(ch); }
        const o = B._ob, P = B.P[0][0] === B.P[B.P.length - 1][0] ? B.P.slice(0, -1) : B.P, co = Math.cos(o.ang), si = Math.sin(o.ang), hl = o.L / 2, hw = o.Wd / 2, A = (u, w) => [o.cx + u * co - w * si, o.cz + u * si + w * co], R = edArea(P) / o.ar < 0.86 && o.ar > 700 ? P : [A(-hl, -hw), A(hl, -hw), A(hl, hw), A(-hl, hw)]; let bv = -9;
        R.forEach((p, k) => { const q = R[(k + 1) % R.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 4) return; const c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; let n = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L]; if (pip(c[0] + n[0] * 0.3, c[1] + n[1] * 0.3, R)) n = [-n[0], -n[1]]; if (nearBldPoly(c[0] + n[0] * 1.6, c[1] + n[1] * 1.6) < 0.9) return;
          const j = Math.max(0, i - 6), dx = RX[j] - c[0], dz = RZ[j] - c[1], d = Math.hypot(dx, dz) || 1, v = (n[0] * dx + n[1] * dz) / d - Math.max(0, d - 12) * 0.012 + Math.min(L, 16) * 0.01; if (v > bv) { bv = v; F = { c, n, L }; } }); if (bv < 0.1) F = null; }
      if (F) { const { c, n } = F, y = Math.max(terrainY(c[0], c[1]), terrainY(c[0] + n[0], c[1] + n[1])); metti(K.forze(s.t, 'targa'), c[0] + n[0] * 0.42, y + 3.15, c[1] + n[1] * 0.42, Math.atan2(n[0], n[1])); nt++; }
      const rx = F ? F.c[0] : s.x, rz = F ? F.c[1] : s.z, i0 = nearRoad(rx, rz, 62) ? nearRoad(rx, rz, 62).k : i, [ax, az] = segDir(i0), sd = (rx - RX[i0]) * -az + (rz - RZ[i0]) * ax >= 0 ? 1 : -1, U = [0, 1, -1, 2, -2, 3, -3, 5, -5, 7, -7, 9, -9], occ = [];
      const posto = (u, off) => { const j = i0 + u; if (j < 1 || j > RX.length - 2 || BR[j] || tnEst(j)) return null; const [dx, dz] = segDir(j), w = hwOf(j) + off, x = RX[j] - dz * sd * w, z = RZ[j] + dx * sd * w; return { j, dx, dz, x, z, y: townSide(j, sd) && off < 1.9 ? RY[j] + 0.19 : terrainY(x, z), r: Math.round(RD[j]) % 30 }; };
      const vuoto = (x, z, r) => occ.every(p => Math.hypot(p[0] - x, p[1] - z) > r) && !NV.ft.some(p => Math.hypot(p.x - x, p.z - z) < r) && !(decoBy.get(Math.floor(x / CH) + ',' + Math.floor(z / CH)) || { trees: [] }).trees.some(t => Math.abs(t.x - x) < r && Math.abs(t.z - z) < r);
      // cartello a bordo strada, di traverso: si legge arrivando dai due versi
      const palo = (u, off, a) => { const p = posto(u, off); if (!p || p.r < 4 || p.r > 26 || !caLib(p.x, p.z, off - 0.2, 0.95) || !vuoto(p.x, p.z, 1.6)) return false; metti(a, p.x, p.y, p.z, Math.atan2(p.dx, p.dz)); occ.push([p.x, p.z]); return true; };
      out: for (const off of [1.35, 2.4, 3.4]) for (const u of U) if (palo(u, off, K.forze(s.t, 'palo'))) { np++; break out; }
      if (!F) out2: for (const off of [2.6, 3.6, 1.35]) for (const u of U) if (palo(u, off, K.forze(s.t, 'asta'))) break out2;
      // auto ferma: tutta fuori dalla strada, lungo la strada o davanti alla facciata
      const auto = K.forze(s.t, 'auto'); if (!auto) return; const prova = (x, z, a, y, m) => { const c = Math.cos(a), q = Math.sin(a), T4 = [[0, 0], [-0.95, -2.1], [0.95, -2.1], [-0.95, 2.1], [0.95, 2.1], [-0.95, 0], [0.95, 0]].map(([e, f]) => [x + e * c + f * q, z - e * q + f * c]); if (parkAt(x, z) || !vuoto(x, z, 2.7) || !T4.every(p => caLib(p[0], p[1], m, 0.3))) return false; if (y == null) { const h = T4.map(p => terrainY(p[0], p[1])); if (Math.max(...h) - Math.min(...h) > 0.55) return false; y = Math.max(...h) - 0.04; } metti(auto, x, y, z, a); na++; return true; };
      for (const off of [3.05, 4.2, 5.6]) for (const u of U) { const p = posto(u, off); if (p && prova(p.x, p.z, Math.atan2(p.dx, p.dz) + (sd > 0 ? 0 : Math.PI), null, 0.3)) return; }
      if (F) for (const d of [2.2, 3.4]) for (const t of [0, 3, -3, 6, -6]) { if (Math.abs(t) > F.L / 2 + 1) continue; if (prova(F.c[0] + F.n[0] * d - F.n[1] * t, F.c[1] + F.n[1] * d + F.n[0] * t, Math.atan2(-F.n[1], F.n[0]), null, 0.3)) return; }
      for (const u of U) { const p = posto(u, 1.02); if (p && townSide(p.j, sd) && prova(p.x, p.z, Math.atan2(p.dx, p.dz) + (sd > 0 ? 0 : Math.PI), RY[p.j] + 0.17, 0.02)) return; } });
    C3.caserme = { punti: NV.ca.length, targhe: nt, cartelli: np, auto: na }; }
  const nvN = () => ({ P: [], N: [], C: [], H: [], K: [] });
  function nvP(G, g, hex, x, y, z, o) { o = o || {}; const q = g.index ? g.toNonIndexed() : g; const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new T.Vector3(...(o.s || [1, 1, 1]))); q.applyMatrix4(m); const p = q.attributes.position, n = q.attributes.normal, c = new T.Color(), b = new T.Color(hex).convertSRGBToLinear();
    for (let k = 0; k < p.count; k++) { G.P.push(p.getX(k), p.getY(k), p.getZ(k)); G.N.push(n.getX(k), n.getY(k), n.getZ(k)); if (o.f) c.set(o.f(p.getX(k), p.getY(k), p.getZ(k))).convertSRGBToLinear(); else c.copy(b); G.C.push(c.r, c.g, c.b); G.H.push(o.h || 0); G.K.push(o.k ? 1 : 0); } g.dispose(); q.dispose(); }
  function nvGeo(G) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(G.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(G.N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(G.C, 3)); g.setAttribute('hd', new T.Float32BufferAttribute(G.H, 1)); g.setAttribute('ct', new T.Float32BufferAttribute(G.K, 1)); return g; }
  let _ftG = null, _smM = {};
  function ftGeo() { if (_ftG) return _ftG; const G = nvN(), B = (w, h, d) => new T.BoxGeometry(w, h, d), st = 0xa9a294, sc2 = 0x8b8578; nvP(G, B(1.0, 0.12, 1.15), sc2, 0, 0.06, 0.25); nvP(G, B(0.46, 1.25, 0.4), st, 0, 0.72, 0); nvP(G, B(0.6, 0.12, 0.54), sc2, 0, 1.38, 0); nvP(G, new T.SphereGeometry(0.2, 12, 6, 0, 6.283, 0, 1.571), st, 0, 1.43, 0);
    nvP(G, B(0.84, 0.1, 0.62), st, 0, 0.2, 0.5); [[-0.38, 0.5, 0.09, 0.62], [0.38, 0.5, 0.09, 0.62], [0, 0.78, 0.84, 0.09]].forEach(q => nvP(G, B(q[2], 0.42, q[3]), st, q[0], 0.36, q[1])); nvP(G, B(0.7, 0.02, 0.52), 0x5fa3c4, 0, 0.47, 0.48);
    nvP(G, new T.CylinderGeometry(0.03, 0.03, 0.24, 8), 0xb08a3c, 0, 0.98, 0.3, { rx: 1.571 }); nvP(G, new T.CylinderGeometry(0.03, 0.03, 0.08, 8), 0xb08a3c, 0, 0.95, 0.42); nvP(G, new T.CylinderGeometry(0.014, 0.022, 0.46, 6), 0xd6eef8, 0, 0.7, 0.42); return _ftG = nvGeo(G); }
  // ---------- TORET (28/12/2026, Max: «solo in collina e Valentino, in città non servono»): la fontanella verde di ghisa con la testa di toro; altrove resta quella di pietra ----------
  const TORZ = [[[7.675, 44.995], [7.6845, 45.03], [7.6905, 45.05], [7.699, 45.063], [7.712, 45.072], [7.727, 45.082], [7.738, 45.092], [7.765, 45.106], [7.8, 45.113], [7.8, 44.995]], [[7.679, 45.043], [7.6835, 45.0525], [7.6885, 45.0612], [7.6965, 45.0625], [7.6905, 45.05], [7.6845, 45.043]]];   // collina (oltre il Po) e parco del Valentino
  const inTorino = (x, z) => TORZ.some(P => pip(LON(x), LAT(z), P));
  let _toG = null;
  function toretGeo() { if (_toG) return _toG; const G = nvN(), B = (w, h, d) => new T.BoxGeometry(w, h, d), S = (r, a, b) => new T.SphereGeometry(r, a || 9, b || 6), C = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n || 8), v = 0x1c7048, vs = 0x145236, vc = 0x37a06a, ac = 0x8fc9e6;
    // zoccolo di pietra, basamento, fusto con le cornici e la testata tonda
    nvP(G, B(1.5, 0.3, 1.5), 0xd9d3c6, 0, -0.09, 0.2); nvP(G, B(0.86, 0.06, 1.1), 0xb3ada0, 0, 0.07, 0.2); nvP(G, B(0.54, 0.14, 0.48), vs, 0, 0.15, 0); nvP(G, B(0.48, 0.06, 0.42), vc, 0, 0.25, 0); nvP(G, B(0.4, 0.86, 0.34), v, 0, 0.68, 0);
    for (const s of [-1, 1]) { nvP(G, B(0.05, 0.8, 0.05), vc, s * 0.185, 0.69, 0.165); nvP(G, B(0.02, 0.5, 0.2), vs, s * 0.202, 0.62, 0); } nvP(G, B(0.24, 0.3, 0.02), vs, 0, 0.47, 0.172); nvP(G, B(0.5, 0.05, 0.44), vc, 0, 1.135, 0); nvP(G, B(0.45, 0.04, 0.39), v, 0, 1.18, 0);
    { const g = new T.CylinderGeometry(0.21, 0.21, 0.35, 12, 1, false, -Math.PI / 2, Math.PI); g.rotateX(-Math.PI / 2); nvP(G, g, v, 0, 1.2, 0); const h = new T.TorusGeometry(0.2, 0.022, 4, 10, Math.PI); nvP(G, h, vc, 0, 1.2, 0.175); } nvP(G, S(0.045, 6, 5), vc, 0, 1.44, 0); nvP(G, C(0.075, 0.075, 0.02, 10), vc, 0, 1.28, 0.18, { rx: Math.PI / 2 });
    // testa di toro: fronte, muso, narici, occhi, orecchie, corna all'insù
    nvP(G, S(0.12), v, 0, 0.93, 0.22, { s: [1, 1.05, 0.85] }); nvP(G, C(0.075, 0.1, 0.2), v, 0, 0.87, 0.32, { rx: 1.15 }); nvP(G, S(0.078), vc, 0, 0.83, 0.4, { s: [1.1, 0.85, 0.75] });
    for (const s of [-1, 1]) { nvP(G, S(0.015, 5, 4), 0x0d2a1c, s * 0.035, 0.85, 0.452); nvP(G, S(0.02, 5, 4), 0x0d2a1c, s * 0.075, 0.95, 0.302); nvP(G, S(0.055, 7, 5), v, s * 0.155, 0.94, 0.21, { s: [1.25, 0.5, 0.4], rz: s * -0.25 }); nvP(G, C(0.022, 0.034, 0.13, 6), vc, s * 0.13, 1.03, 0.22, { rz: s * -1.05 }); nvP(G, new T.ConeGeometry(0.022, 0.13, 6), vc, s * 0.195, 1.1, 0.225, { rz: s * -0.12 }); }
    // acqua che esce dalla bocca e vaschetta tonda con la grata
    nvP(G, C(0.012, 0.02, 0.46, 5), ac, 0, 0.57, 0.445, { rx: -0.04 }); nvP(G, C(0.25, 0.2, 0.22, 14), v, 0, 0.19, 0.44); { const g = new T.TorusGeometry(0.245, 0.026, 4, 14); g.rotateX(Math.PI / 2); nvP(G, g, vc, 0, 0.3, 0.44); } nvP(G, C(0.225, 0.225, 0.012, 14), 0x4f9cc0, 0, 0.298, 0.44); for (const q of [-0.12, 0, 0.12]) nvP(G, B(0.02, 0.014, 0.42 - Math.abs(q) * 0.7), vs, q, 0.308, 0.44); return _toG = nvGeo(G); }
  function smTex(k) { if (_smM[k]) return _smM[k]; const [bg, fg] = [['#c4372c', '#ffffff'], ['#1f7a45', '#ffffff'], ['#1c4f94', '#ffd84d']][k]; const mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h); f(g); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return new T.MeshLambertMaterial({ map: t }); };
    const car = (g, x, y, s) => { g.strokeStyle = fg; g.fillStyle = fg; g.lineWidth = s * 0.09; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - s * 0.55, y - s * 0.42); g.lineTo(x - s * 0.36, y - s * 0.42); g.lineTo(x - s * 0.18, y + s * 0.2); g.lineTo(x + s * 0.4, y + s * 0.2); g.lineTo(x + s * 0.52, y - s * 0.25); g.lineTo(x - s * 0.3, y - s * 0.25); g.stroke(); [-0.1, 0.32].forEach(o => { g.beginPath(); g.arc(x + s * o, y + s * 0.4, s * 0.08, 0, 7); g.fill(); }); };
    return _smM[k] = { ins: mk(1024, 128, g => { g.fillStyle = fg; g.font = 'bold 84px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SUPERMERCATO', 555, 68); car(g, 130, 66, 92); }), tot: mk(256, 256, g => { car(g, 128, 104, 150); g.fillStyle = fg; g.font = 'bold 29px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('SUPERMERCATO', 128, 226); }), fas: new T.MeshLambertMaterial({ color: new T.Color(bg).convertSRGBToLinear() }) }; }
  // palazzo che non si disegna perché tocca la strada: niente insegna appesa nel vuoto
  function nvVia(o) { const co = Math.cos(o.ang), si = Math.sin(o.ang), hl = o.L / 2, hw = o.Wd / 2; return roadThrough(o, co, si, hl, hw) || (OV.on.size && ovOn(o.cx, o.cz, Math.min(hl, hw))) || [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].some(([u, w]) => { const nr = nearRoad(o.cx + u * co - w * si, o.cz + u * si + w * co, 8); return nr && nr.r < nr.w + 0.5; }); }
  function nvBuild(G) { const box = new T.BoxGeometry(1, 1, 1), pl = new T.PlaneGeometry(1, 1), M = segMats(), mesh = (g, m, x, y, z, a, sx, sy, sz) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = a; o.scale.set(sx, sy, sz); o.castShadow = true; o.receiveShadow = true; G.add(o); return o; };
    for (const tor of [false, true]) { const FT = NV.ft.filter(f => inTorino(f.x, f.z) === tor); if (!FT.length) continue; const im = new T.InstancedMesh(tor ? toretGeo() : ftGeo(), detailMat(), FT.length), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(); FT.forEach((f, k) => { e.set(0, f.a, 0); q.setFromEuler(e); m.compose(new T.Vector3(f.x, f.m && townSide(f.i, 1) | townSide(f.i, -1) ? RY[f.i] + 0.19 : terrainY(f.x, f.z), f.z), q, new T.Vector3(f.g || 1.12, f.g || 1.12, f.g || 1.12)); im.setMatrixAt(k, m); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; G.add(im); }
    NV.sm.forEach(s => { let B = null, ba = 0; const ci = Math.floor(s.x / CH), cj = Math.floor(s.z / CH); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const D = decoBy.get((ci + a) + ',' + (cj + b)); if (D) for (const q of D.bld) { if (q.ty === 'church' || Math.hypot(q.cx - s.x, q.cz - s.z) > 70) continue; const dn = pip(s.x, s.z, q.P), o = q._ob || (q._ob = obb(q.P[0][0] === q.P[q.P.length - 1][0] ? q.P.slice(0, -1) : q.P)); if (o.ar < 160 || nvVia(o)) continue; const v = o.ar * (dn ? 50 : Math.hypot(q.cx - s.x, q.cz - s.z) < 35 ? 1 : 0); if (v > ba) { ba = v; B = q; } } }
      const k = Math.floor(hsh(s.x * 0.31 + s.z * 0.17) * 3) % 3, m = smTex(k), i = segNearIdx(B ? B.cx : s.x, B ? B.cz : s.z, 39) >= 0 ? segNearIdx(B ? B.cx : s.x, B ? B.cz : s.z, 39) : (() => { const nr = nearRoad(s.x, s.z, 130); return nr ? nr.k : -1; })(); if (i < 0) return;
      if (B) { if (!B.sm) { B.sm = 1; B.wc = '#ddd8cd'; const ch = chunks.get(Math.floor(B.cx / CH) + ',' + Math.floor(B.cz / CH)); if (ch && ch.near) decoQ.add(ch); }
        const o = B._ob, co = Math.cos(o.ang), si = Math.sin(o.ang), hl = o.L / 2, hw = o.Wd / 2, A = (u, w) => [o.cx + u * co - w * si, o.cz + u * si + w * co], y0 = Math.min(...[A(-hl, -hw), A(hl, -hw), A(hl, hw), A(-hl, hw)].map(c => terrainY(c[0], c[1]))) - 0.3, H = y0 + 0.3 + Math.max(5, Math.min(B.h, 9)); let best = null, bv = -9;
        [[0, 1, o.L, hw], [0, -1, o.L, hw], [1, 0, o.Wd, hl], [-1, 0, o.Wd, hl]].forEach(([u, w, len, ds]) => { const n = [u * co - w * si, u * si + w * co], c = [o.cx + n[0] * ds, o.cz + n[1] * ds], d = [RX[i] - c[0], RZ[i] - c[1]], v = (n[0] * d[0] + n[1] * d[1]) / (Math.hypot(...d) || 1) + len * 0.004; if (v > bv) { bv = v; best = { n, c, len }; } });
        const { n, c, len } = best, a = Math.atan2(n[0], n[1]), W = Math.min(len * 0.92, 13), p = d => [c[0] + n[0] * d, c[1] + n[1] * d]; let q = p(0.16); mesh(box, m.fas, q[0], H - 1.0, q[1], a, len + 0.2, 1.7, 0.3); q = p(0.34); mesh(pl, m.ins, q[0], H - 1.0, q[1], a, W, W / 8, 1);
        q = p(0.1); const D2 = Math.min(len * 0.6, 9); mesh(box, NV.vet || (NV.vet = new T.MeshPhongMaterial({ color: 0x1c2c36, specular: 0x99bbcc, shininess: 60 })), q[0], y0 + 1.75, q[1], a, D2, 2.7, 0.12); q = p(1.1); const lib = [-0.5, 0, 0.5].every(t => { const z = p(2.4); return offRoad(z[0] - n[1] * t * D2, z[1] + n[0] * t * D2, 0.4); }); if (lib) mesh(box, m.fas, q[0], y0 + 3.3, q[1], a, D2 + 1, 0.18, 2.2); }
      const [dx, dz] = segDir(i), nx = -dz, nz = dx, sd = (s.x - RX[i]) * nx + (s.z - RZ[i]) * nz >= 0 ? 1 : -1; for (const [u, off] of [[0, 3.2], [15, 3.2], [-15, 3.2], [0, 5.5], [25, 4], [-25, 4]]) { const j = Math.max(0, Math.min(RX.length - 1, i + Math.round(u / 3))), w = hwOf(j) + off, [ex, ez] = segDir(j), x = RX[j] - ez * sd * w, z = RZ[j] + ex * sd * w; if (!offRoad(x, z, 1.6) || onSide(x, z, 1.4) || nearBuilding(x, z, 4) < 1.6) continue; const y = terrainY(x, z), a = Math.atan2(-ex, -ez); mesh(box, M.steel, x, y + 2, z, a, 0.24, 4, 0.24); mesh(box, m.tot, x, y + 4.7, z, a, 1.9, 1.9, 0.3); break; } }); }
  // ---------- ANIMALI: cani e gatti in paese, mucche nei prati, pecore in quota (mai sulla strada, niente col 3D Leggero) ----------
  const _an = {}, ANP = { muc: [1.2, 0.85], muf: [1.2, 0.85], pec: [0.62, 0.34], can: [0.5, 0.26], gat: [0.3, 0.04] };
  function anGeo(k) { if (_an[k]) return _an[k]; const G = nvN(), S = (rx, ry, rz, c, x, y, z, o) => nvP(G, new T.SphereGeometry(1, 12, 9), c, x, y, z, Object.assign({ s: [rx, ry, rz] }, o)), Y = (a, b, h, c, x, y, z, o) => nvP(G, new T.CylinderGeometry(a, b, h, 7), c, x, y, z, o), K = { k: 1 }, H = { h: 1 }, HK = { h: 1, k: 1 };
    if (k === 'muc' || k === 'muf') { const f = k === 'muf' ? (x, y, z) => (Math.sin(x * 3.1 + z * 2.6 + 0.6) + Math.sin(z * 4.3 - y * 3.7) + Math.sin(y * 5 + x * 4)) > 0.15 ? '#8a4a2a' : '#f3ede2' : null, o = f ? { f } : K, oh = f ? { f: (x, y, z) => z > 1.42 ? '#f3ede2' : '#8a4a2a', h: 1 } : HK, w = 0xffffff;
      S(0.4, 0.44, 0.86, w, 0, 1.06, 0, o); S(0.38, 0.42, 0.42, w, 0, 1.12, -0.58, o); S(0.35, 0.46, 0.42, w, 0, 1.06, 0.6, o); S(0.36, 0.3, 0.6, w, 0, 0.86, -0.05, o); [[-0.23, 0.62], [0.23, 0.62], [-0.24, -0.72], [0.24, -0.72]].forEach(([x, z]) => { Y(0.12, 0.075, 0.5, w, x, 0.62, z, o); Y(0.065, 0.06, 0.36, w, x, 0.24, z, o); Y(0.075, 0.085, 0.09, 0x2a2420, x, 0.045, z); }); S(0.17, 0.12, 0.19, 0xe3b3a2, 0, 0.62, -0.42);
      Y(0.025, 0.02, 0.75, w, 0, 0.92, -1.0, Object.assign({ rx: 0.1 }, o)); S(0.05, 0.12, 0.05, 0x3a2f28, 0, 0.5, -1.03); S(0.17, 0.26, 0.4, w, 0, 1.26, 0.98, Object.assign({ rx: -0.45 }, oh)); S(0.16, 0.18, 0.27, w, 0, 1.42, 1.36, oh); S(0.115, 0.11, 0.15, k === 'muf' ? 0xd9a596 : 0x4a4340, 0, 1.35, 1.6, H); [-1, 1].forEach(s => { S(0.13, 0.045, 0.07, w, s * 0.24, 1.47, 1.2, Object.assign({ rz: s * -0.25 }, oh)); Y(0.012, 0.032, 0.2, 0xcfc4a8, s * 0.13, 1.62, 1.2, { h: 1, rz: s * -0.6 }); S(0.022, 0.026, 0.022, 0x15110f, s * 0.145, 1.47, 1.45, H); }); }
    if (k === 'pec') { const g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = 1 + 0.07 * Math.sin(x * 13) * Math.sin(y * 12 + 1) * Math.sin(z * 14); p.setXYZ(i, x * r, y * r, z * r); } g.computeVertexNormals(); nvP(G, g, 0xffffff, 0, 0.6, 0, { s: [0.25, 0.27, 0.45], k: 1 }); S(0.14, 0.15, 0.16, 0xffffff, 0, 0.74, 0.4, HK); [[-0.12, 0.25], [0.12, 0.25], [-0.12, -0.27], [0.12, -0.27]].forEach(([x, z]) => Y(0.035, 0.028, 0.42, 0x4a3f36, x, 0.21, z)); S(0.075, 0.09, 0.15, 0x5b4c40, 0, 0.78, 0.58, H); [-1, 1].forEach(s => S(0.08, 0.025, 0.04, 0x5b4c40, s * 0.11, 0.82, 0.5, H)); S(0.05, 0.09, 0.05, 0xffffff, 0, 0.6, -0.46, K); }
    if (k === 'can') { S(0.12, 0.14, 0.3, 0xffffff, 0, 0.44, 0, K); S(0.125, 0.16, 0.16, 0xffffff, 0, 0.44, 0.18, K); [[-0.075, 0.2], [0.075, 0.2], [-0.075, -0.2], [0.075, -0.2]].forEach(([x, z]) => { Y(0.045, 0.028, 0.36, 0xffffff, x, 0.2, z, K); S(0.035, 0.025, 0.05, 0xffffff, x, 0.025, z + 0.02, K); }); S(0.075, 0.13, 0.09, 0xffffff, 0, 0.58, 0.3, { k: 1, rx: 0.5, h: 1 }); S(0.09, 0.09, 0.11, 0xffffff, 0, 0.7, 0.38, HK); S(0.05, 0.045, 0.09, 0xffffff, 0, 0.67, 0.5, HK); S(0.022, 0.02, 0.02, 0x141110, 0, 0.69, 0.585, H); [-1, 1].forEach(s => { S(0.03, 0.075, 0.045, 0x4a3826, s * 0.088, 0.7, 0.35, H); S(0.013, 0.015, 0.013, 0x141110, s * 0.045, 0.73, 0.47, H); }); Y(0.014, 0.028, 0.3, 0xffffff, 0, 0.6, -0.33, { k: 1, rx: -0.6, h: 2 }); Y(0.082, 0.085, 0.035, 0xc4372c, 0, 0.6, 0.32, { rx: 0.5, h: 1 }); }
    if (k === 'gat') { S(0.085, 0.13, 0.11, 0xffffff, 0, 0.13, -0.03, K); S(0.068, 0.13, 0.07, 0xffffff, 0, 0.2, 0.03, K); [-1, 1].forEach(s => { Y(0.02, 0.018, 0.2, 0xffffff, s * 0.035, 0.1, 0.085, K); S(0.04, 0.06, 0.075, 0xffffff, s * 0.07, 0.06, -0.02, K); nvP(G, new T.ConeGeometry(0.026, 0.06, 5), 0xffffff, s * 0.04, 0.43, 0.05, HK); S(0.011, 0.013, 0.008, 0x9fbf3a, s * 0.027, 0.375, 0.118, H); }); S(0.068, 0.062, 0.064, 0xffffff, 0, 0.365, 0.06, HK); S(0.03, 0.022, 0.025, 0xf0e6da, 0, 0.345, 0.115, H); for (let q = 0; q < 6; q++) S(0.02, 0.02, 0.035, 0xffffff, 0.1 - q * 0.012, 0.025, -0.1 + q * 0.035, K); }
    return _an[k] = nvGeo(G); }
  const _anM = {};
  function anMat(k) { if (_anM[k]) return _anM[k]; const m = new T.MeshLambertMaterial({ vertexColors: true }), [py, pz] = ANP[k]; m.onBeforeCompile = s => { s.uniforms.uT = FX.time; s.vertexShader = 'uniform float uT; attribute float hd, ct; attribute vec3 iCo; attribute vec2 iAn;\n' + s.vertexShader.replace('#include <color_vertex>', 'vColor = ct > .5 ? color * iCo : color;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n if (hd > .5 && hd < 1.5) { float a = iAn.x + sin(uT * .9 + iAn.y * 6.28) * (iAn.x > .3 ? .08 : .05); vec2 q = transformed.yz - vec2(' + py.toFixed(2) + ',' + pz.toFixed(2) + '); transformed.yz = vec2(' + py.toFixed(2) + ',' + pz.toFixed(2) + ') + vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); }\n if (hd > 1.5) transformed.x += sin(uT * 9. + iAn.y * 6.28) * max(0., transformed.y - .5) * .5;'); }; m.customProgramCacheKey = () => 'animale' + k; return _anM[k] = m; }
  function animali(ch, idx, add) { if (LEG || !idx.length) return; const L = { muc: [], muf: [], pec: [], can: [], gat: [] }, done = new Set(), bk = decoBy.get(ch.ci + ',' + ch.cj), PELO = { muc: ['#f1ebe0', '#e9e2d4', '#ddd3c2'], muf: ['#ffffff'], pec: ['#efe9db', '#e6dfcf', '#d8cfbd'], can: ['#b98a55', '#3a2f28', '#d9cbb0', '#8a5a34', '#eee8dc'], gat: ['#d98a3d', '#3b3835', '#8d8a86', '#efe9e0'] };
    const prato = (x, z) => { if (!offRoad(x, z, 7) || onSide(x, z, 4) || nearBuilding(x, z, 40) < 32 || urbanAt(x, z) || nearSea(x, z)) return null; const y = terrainY(x, z); if (Math.abs(terrainY(x + 4, z) - y) > 1.6 || Math.abs(terrainY(x, z + 4) - y) > 1.6) return null; const w = waH.get(Math.floor(x / 100) + ',' + Math.floor(z / 100)); if (w && w.some(Q => pip(x, z, Q.P))) return null; if (bk && (bk.trees.some(t => Math.abs(t.x - x) < 8 && Math.abs(t.z - z) < 8) || (bk.vines && bk.vines.some(t => Math.abs(t.x - x) < 3 && Math.abs(t.z - z) < 3)))) return null; return y; };
    idx.forEach(i => { if (DUP[i] || BR[i] || tnEst(i)) return; const [dx, dz] = vDir(i), alt = RY[i] + e0; [-1, 1].forEach(sd => { const nx = -dz * sd, nz = dx * sd, w = hwOf(i), s = Math.floor(RD[i] / 70), kk = s + '/' + sd; if (done.has(kk)) return; done.add(kk); const h = hsh(s * 5.17 + sd * 3.1 + 0.7);
        if (townSide(i, sd)) { [[h < 0.3, 'can', 1.3, 0], [h > 0.55 && h < 0.85, 'gat', 1.5, 4]].forEach(([si, k, off, u]) => { if (!si) return; const x = RX[i] + nx * (w + off) + dx * u, z = RZ[i] + nz * (w + off) + dz * u; if (!offRoad(x, z, 0.8) || onSide(x, z, 0.8) || nearBuilding(x, z, 3) < 0.4 || zpPark(i, sd)) return; L[k].push([x, vY(x, z, RY[i]) + 0.19, z, k === 'can' ? Math.atan2(dx, dz) + (hsh(s) - 0.5) * 2 : Math.atan2(-nx, -nz) + (hsh(s) - 0.5), k === 'can' ? 1.1 : 1.25, 0]); }); return; }
        const gr = alt > 1000 ? (h < 0.1 ? 'pec' : h < 0.24 ? 'muf' : null) : alt > 400 ? (h < 0.04 ? 'pec' : h < 0.12 ? 'muf' : null) : h < 0.055 ? 'muc' : null; if (!gr || alt > 2500) return; const off = w + 13 + hsh(s * 2.9 + sd) * 16, cx = RX[i] + nx * off, cz = RZ[i] + nz * off, n = gr === 'pec' ? 9 + Math.floor(hsh(s * 7) * 8) : 4 + Math.floor(hsh(s * 7) * 4), R = gr === 'pec' ? 6 : 11;
        for (let j = 0; j < n; j++) { const a = hsh(s * 11 + j * 3.7 + sd) * 6.283, r = Math.sqrt(hsh(s * 13 + j * 9.1)) * R, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (L[gr].some(q => Math.hypot(q[0] - x, q[2] - z) < (gr === 'pec' ? 0.95 : 2.5))) continue; const y = prato(x, z); if (y == null) continue; L[gr].push([x, y - 0.02, z, hsh(s * 17 + j * 5.3) * 6.283, 0.92 + hsh(j * 3.3 + s) * 0.18, hsh(j * 7.7 + s) < 0.6 ? (gr === 'pec' ? 0.95 : 0.98) : 0]); } }); });
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(); Object.keys(L).forEach(k => { const l = L[k]; if (!l.length) return; const g = anGeo(k).clone(), A = new T.InstancedBufferAttribute(new Float32Array(l.length * 3), 3), N = new T.InstancedBufferAttribute(new Float32Array(l.length * 2), 2), im = new T.InstancedMesh(g, anMat(k), l.length); l.forEach((p, j) => { e.set(0, p[3], 0); q.setFromEuler(e); m.compose(new T.Vector3(p[0], p[1], p[2]), q, new T.Vector3(p[4], p[4], p[4])); im.setMatrixAt(j, m); const P = PELO[k]; c.set(P[Math.floor(hsh(p[0] * 0.7 + p[2]) * P.length) % P.length]).convertSRGBToLinear(); A.setXYZ(j, c.r, c.g, c.b); N.setXY(j, p[5], hsh(p[0] + j)); });
      g.setAttribute('iCo', A); g.setAttribute('iAn', N); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.userData.own = true; im.userData.ani = k; if (L2) gePrendi(im, 0, 260); add(im); }); }
  // ---------- CARTELLI DI DIREZIONE (idea di Max, 26/12/2026): prima delle rotonde e dei bivi dove si svolta, verso il prossimo paese del giro ----------
  // ogni cartello si vede solo quando si arriva a quel bivio: se il giro ripassa di lì e poi va altrove, non si legge quello sbagliato
  const DV = { L: [], grp: null, why: {} };
  function dvMeta(i) { const P = (JX.paesi || []).slice().sort((a, b) => a.a - b.a), qui = P.find(p => i >= p.a - 10 && i <= p.b + 10), nx = P.find(p => p.a > i + 10 && (!qui || p.n !== qui.n)), d = nx ? RD[nx.a] - RD[i] : RD[RD.length - 1] - RD[i]; return { n: nx ? nx.n : 'Arrivo', d: d < 950 ? Math.max(50, Math.round(d / 50) * 50) + ' m' : d < 9500 ? (Math.round(d / 100) / 10).toFixed(1).replace('.', ',').replace(',0', '') + ' km' : Math.round(d / 1000) + ' km' }; }
  function dvTex(s) { const rot = s.t === 'rot', W = 768, H = rot ? 640 : 384, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), R = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    g.fillStyle = '#f5f5f1'; g.fillRect(0, 0, W, H); g.fillStyle = '#17479e'; R(10, 10, W - 20, H - 20, 26); g.fill(); g.lineCap = 'butt'; g.lineJoin = 'round';
    const freccia = (x, y, a, r) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * 0.55, -r * 0.85); g.lineTo(-r * 0.55, r * 0.85); g.closePath(); g.fill(); g.restore(); }, m = dvMeta(s.i1);
    const testo = (x, y, w, fs) => { const n = m.n.toUpperCase(); g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; g.textAlign = 'center'; let f = fs; g.font = 'bold ' + f + 'px Arial, sans-serif'; while (g.measureText(n).width > w && f > 34) { f -= 4; g.font = 'bold ' + f + 'px Arial, sans-serif'; } g.fillText(n, x, y); g.font = 'bold ' + Math.round(fs * 0.86) + 'px Arial, sans-serif'; g.fillText(m.d, x, y + fs * 1.08); };
    if (rot) { const cx = W / 2, cy = 222, r = 84, dir = a => [cx + Math.cos(a), cy + Math.sin(a)], ex = s.ex; // angoli del disegno: 90° = da dove si arriva (in basso)
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 24; s.br.forEach(a => { g.beginPath(); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(cx + Math.cos(a) * (r + 62), cy + Math.sin(a) * (r + 62)); g.stroke(); }); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
      g.strokeStyle = g.fillStyle = '#ffffff'; g.lineWidth = 44; g.beginPath(); g.moveTo(cx, cy + r + 88); g.lineTo(cx, cy + r); g.arc(cx, cy, r, Math.PI / 2, ex, true); g.lineTo(cx + Math.cos(ex) * (r + 48), cy + Math.sin(ex) * (r + 48)); g.stroke(); freccia(cx + Math.cos(ex) * (r + 72), cy + Math.sin(ex) * (r + 72), ex, 52); testo(cx, 466, W - 70, 92); }
    else { const dx = s.ang > 0, k = dx ? 1 : -1, x0 = dx ? W - 200 : 200, a = -Math.PI / 2 + Math.max(-2.3, Math.min(2.3, s.ang)); g.strokeStyle = g.fillStyle = '#ffffff'; g.lineWidth = 40; const px = x0 - k * 40, py = 205; g.beginPath(); g.moveTo(px, 338); g.lineTo(px, py); g.lineTo(px + Math.cos(a) * 82, py + Math.sin(a) * 82); g.stroke(); freccia(px + Math.cos(a) * 104, py + Math.sin(a) * 104, a, 46); testo(dx ? 272 : W - 272, 142, 440, 84); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }
  function dvBuild() { DV.L.forEach(dvVia); if (DV.grp) sc.remove(DV.grp); DV.L = []; DV.grp = new T.Group(); sc.add(DV.grp); const N = RX.length, E = [], w0 = DV.why = { rotonde: 0, bivi: 0, senza_posto: 0 };
    const dv = (a, b) => { a = Math.max(0, a); b = Math.min(N - 1, b); const x = RX[b] - RX[a], z = RZ[b] - RZ[a], L = Math.hypot(x, z) || 1; return [x / L, z / L]; };
    // rotonde: ogni passaggio del giro
    for (const r of JX.rings) { const Ro = r.R + 3.5; for (let i = 1; i < N - 1; i++) { if (Math.hypot(RX[i] - r.cx, RZ[i] - r.cz) >= Ro) continue; let j = i, mn = 1e9; while (j < N - 1 && Math.hypot(RX[j] - r.cx, RZ[j] - r.cz) < Ro) { mn = Math.min(mn, Math.hypot(RX[j] - r.cx, RZ[j] - r.cz)); j++; } const a = i, b = j; i = j; if (b - a < 3 || a < 8 || b > N - 6 || mn > r.R + 2) continue;
        let fx = r.cx - RX[Math.max(0, a - 3)], fz = r.cz - RZ[Math.max(0, a - 3)]; const L = Math.hypot(fx, fz) || 1; fx /= L; fz /= L; const an = (x, z) => Math.atan2(-(x * fx + z * fz), x * -fz + z * fx), o = Math.min(N - 1, b + 3), ex = an(RX[o] - r.cx, RZ[o] - r.cz), br = [], R9 = r.R + 9;
        for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) { const l = SR.cell.get((Math.floor(r.cx / 20) + u) + ',' + (Math.floor(r.cz / 20) + v)); if (l) for (const p of l) { if (p[5] || p[4] < 2.4) continue; const d0 = Math.hypot(p[0] - r.cx, p[1] - r.cz), d1 = Math.hypot(p[2] - r.cx, p[3] - r.cz); if ((d0 - R9) * (d1 - R9) > 0) continue; const q = an((p[0] + p[2]) / 2 - r.cx, (p[1] + p[3]) / 2 - r.cz), df = (x, y) => Math.abs(Math.atan2(Math.sin(x - y), Math.cos(x - y))); if (df(q, Math.PI / 2) < 0.45 || df(q, ex) < 0.45 || br.some(k => df(k, q) < 0.45)) continue; br.push(q); } }
        E.push({ t: 'rot', i0: a, i1: b, ex, br }); } }
    // bivi: svolta secca con almeno un'altra strada vera da scegliere
    let last = -99; for (let i = 9; i < N - 9; i++) { if (i - last < 14) continue; const f = k => { const A = dv(k - 7, k - 2), B = dv(k + 2, k + 7); return Math.atan2(A[0] * B[1] - A[1] * B[0], A[0] * B[0] + A[1] * B[1]); }; let an = f(i); if (Math.abs(an) < 0.85) continue; let k = i; for (let q = i + 1; q < Math.min(N - 9, i + 8); q++) if (Math.abs(f(q)) > Math.abs(an)) { an = f(q); k = q; } last = k; i = k; if (BR[k] || tnEst(k) || Math.abs(an) > 2.6) continue;
      if (JX.rings.some(r => Math.hypot(RX[k] - r.cx, RZ[k] - r.cz) < r.R + 14)) continue; const A = dv(k - 7, k - 2), B = dv(k + 2, k + 7); if (!JX.c.some(c => !c.kind && c.hw >= 2.4 && Math.hypot(c.jx - RX[k], c.jz - RZ[k]) < 14 && c.sx * A[0] + c.sz * A[1] > -0.7 && c.sx * B[0] + c.sz * B[1] < 0.75)) continue; E.push({ t: 'biv', i0: k, i1: k + 2, ang: an }); }
    E.sort((a, b) => a.i0 - b.i0);
    E.forEach((s, q) => { const pr = q ? E[q - 1].i1 + 4 : 2, pref = s.t === 'rot' ? 27 : 20, HW2 = s.t === 'rot' ? 1.45 : 1.6; for (const st of [0, -2, 2, -4, 4, -6, 6, -8, 8, -11, 11, -14]) { const i = s.i0 - pref + st; if (i < pr || s.i0 - i < 7 || BR[i] || tnEst(i)) continue; const [dx, dz] = segDir(i);
        for (const of of [HW2 + 0.75, HW2 + 1.9]) { const off = hwOf(i) + of, x = RX[i] - dz * off, z = RZ[i] + dx * off; if ([-1, 0, 1].some(u => { const X1 = x - dz * u * HW2, Z1 = z + dx * u * HW2; return !offRoad(X1, Z1, 0.5) || ovOn(X1, Z1, 0.5) || onSide(X1, Z1, 0.5) || nearBuilding(X1, Z1, 4) < 0.6; })) continue;
          DV.L.push(Object.assign(s, { i, x, z, y: Math.max(terrainY(x, z), RY[i] - 0.4), yaw: Math.atan2(-dx, -dz), HW2 })); w0[s.t === 'rot' ? 'rotonde' : 'bivi']++; return; } } w0.senza_posto++; });
    log('3D: cartelli di direzione ' + JSON.stringify(w0)); }
  function dvVia(s) { if (!s.o) return; DV.grp && DV.grp.remove(s.o); s.o.traverse(o => { if (o.userData.own) { o.geometry.dispose(); if (o.material.map) { o.material.map.dispose(); o.material.dispose(); } } }); s.o = null; }
  function dvMostra(s) { const S = shared(), G = new T.Group(), h = s.t === 'rot' ? s.HW2 * 2 * 640 / 768 : s.HW2, b = 2.15, f = new T.Mesh(new T.PlaneGeometry(s.HW2 * 2, h), new T.MeshLambertMaterial({ map: dvTex(s) })), r = new T.Mesh(new T.PlaneGeometry(s.HW2 * 2, h), S.grey); f.position.set(0, b + h / 2, 0.06); r.position.set(0, b + h / 2, 0.045); r.rotation.y = Math.PI; f.userData.own = r.userData.own = true; f.castShadow = true; G.add(f, r);
    [-0.68, 0.68].forEach(u => { const p = new T.Mesh(S.spole, S.grey); p.scale.set(1.5, (b + h) / 2.4, 1.5); p.position.set(u * s.HW2, (b + h) / 2, 0); p.castShadow = true; G.add(p); }); G.position.set(s.x, s.y, s.z); G.rotation.y = s.yaw; DV.grp.add(G); s.o = G; }
  // solo i cartelli dei prossimi 300 m: la targa si disegna quando serve e si butta dopo
  function dvTick(dist) { const k = dist / 3; for (const s of DV.L) { const su = k > s.i - 100 && k < s.i + 6; if (su && !s.o) { dvMostra(s); return; } if (!su && s.o) dvVia(s); } }
  // ---------- avvio ----------
  C3.dbg = () => ({ JM, CI, OV, RL, PM, ST, HF, HT, ROADG, DV, OV, NV, CV, PL, cvY, parkAt, TN, TU, SF, SR, BR, RY, RD, nearRoad, terrainY, chunks, decoQ, ovBuild, rd, sun, sc, sH, T, cam, ZP, JX, jxBuild, onSide, nearBuilding: (x, z) => nearBldPoly(x, z), RX, RZ }); C3.init = async function (o) {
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
    await rgPrima();
    { const IR = rgDentro(); const N = RX.length, R = 14, GAP = 20, RAMP = 25, SK = 60, t0 = performance.now(), f32 = () => new Float32Array(N);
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
          vicini(x, z, i, (d, px, pz, py, ex, ez, L, k) => { if (d >= R || tornante(i, k, py, d) || Math.abs((ex * di + ez * dj) / L) < 0.6) return; if (IR[i] && ex * di + ez * dj < 0) return; if (d < b) { b = d; bx = px; bz = pz; } if (seg && d < c && Math.hypot(px - qx, pz - qz) < 7 * (i - pi)) { c = d; cx = px; cz = pz; } });
          if (b >= R) continue; if (seg) { if (c < R && c < b + 4) { bx = cx; bz = cz; } else cut.push(i); }   // resta sulla strada di prima finché può
          M[i] = 1; OX[i] = bx - x; OZ[i] = bz - z; pi = i; qx = bx; qz = bz; }
        cut.forEach(i => { for (let k = Math.max(0, i - 10); k < Math.min(N, i + 10); k++) M[k] = 0; });
        const K = M.slice();
        // 01/01/2027 (Max, rotonda di Carignano contromano): dentro la rotonda l'andata e il ritorno non si uniscono; ci si stacca e ci si riunisce in 27 m
        // un passaggio intero alla volta: o segue quasi tutto una passata di prima nello stesso senso (resta unito), o va per la sua strada
        for (let i = 0; i < N; i++) { if (!IR[i]) continue; let z = i, m = 0; while (z < N && IR[z]) m += M[z++]; if (m < (z - i) * 0.7) { for (let k = i; k < z; k++) { M[k] = 0; K[k] = 1; OX[k] = OZ[k] = 0; } for (const [da, s] of [[i - 1, -1], [z, 1]]) for (let k = 0; k < 9; k++) { const j = da + s * k; if (j < 0 || j >= N || IR[j]) break; if (M[j]) { M[j] = K[j] = 0; RGS[j] = 1; OX[j] = OZ[j] = 0; } } } i = z; }
        riempi(K, [OX, OZ], () => RAMP);
        const nx = new Float64Array(N), nz = new Float64Array(N), ny = new Float64Array(N); for (let i = 0; i < N; i++) { nx[i] = GX[i] + OX[i]; nz[i] = GZ[i] + OZ[i]; }
        for (let i = SK; i < N; i++) { let b = 5, by = 0; vicini(nx[i], nz[i], i, (d, px, pz, py) => { if (d < b) { b = d; by = py; } }); if (b < 5 && (M[i] || Math.abs(by - GY[i]) < 4)) { V[i] = 1; OY[i] = by - GY[i]; } }
        riempi(V, [OY], i => Math.max(RAMP, Math.min(100, Math.round(Math.abs(OY[i]) * 25))));
        let mv = 0; for (let i = 0; i < N; i++) { ny[i] = GY[i] + OY[i]; mv = Math.max(mv, Math.abs(nx[i] - CX[i]), Math.abs(nz[i] - CZ[i]), Math.abs(ny[i] - CY[i])); }
        CX = nx; CZ = nz; CY = ny; H = celle(); if (mv < 0.02) break; }
      // vicino alle rotonde: se resta un passo di lato brusco lo si distribuisce su una cinquantina di metri
      if (RGP.length) { const S = new Uint8Array(N); for (let i = 1; i < N; i++) if (Math.hypot(CX[i] - GX[i] - CX[i - 1] + GX[i - 1], CZ[i] - GZ[i] - CZ[i - 1] + GZ[i - 1]) > 1.6 && RGP.some(r => Math.hypot(GX[i] - r.cx, GZ[i] - r.cz) < r.R + 90)) for (let k = Math.max(3, i - 9); k < Math.min(N - 3, i + 9); k++) S[k] = 1;
        for (let g = 0; g < 14; g++) for (const [C, G0] of [[CX, GX], [CZ, GZ]]) { const O = new Float64Array(N); for (let i = 3; i < N - 3; i++) if (S[i]) { let s = 0; for (let k = -2; k <= 2; k++) s += C[i + k] - G0[i + k]; O[i] = s / 5; } for (let i = 3; i < N - 3; i++) if (S[i]) C[i] = G0[i] + O[i]; } H = celle(); }
      let nfix = 0; for (let i = 0; i < N; i++) { let d = 9; if (M[i]) vicini(CX[i], CZ[i], i, q => { if (q < d) d = q; }); DUP[i] = d < 0.6 ? 1 : 0; nfix += DUP[i]; RX[i] = CX[i]; RZ[i] = CZ[i]; RY[i] = CY[i]; }
      if (nfix || giri) { hash.clear(); hashC.clear(); for (let i = 0; i < N; i++) { hAdd(hash, HC, null, i); if (i % 10 === 0) hAdd(hashC, HCC, null, i); }
        log('3D: strada unita dove il percorso ripassa (' + (nfix * 3 / 1000).toFixed(1) + ' km, ' + (giri + 1) + ' giri, ' + Math.round(performance.now() - t0) + ' ms)'); } }
    rd = new T.WebGLRenderer({ canvas: cv, antialias: !MIN, powerPreference: 'high-performance', logarithmicDepthBuffer: !L2, alpha: true }); rd.setPixelRatio(Math.min(1.3, devicePixelRatio || 1)); rd.outputEncoding = T.sRGBEncoding; rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = L1 ? 0.92 : 0.8;
    rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFSoftShadowMap;
    sc = new T.Scene(); T.ShaderChunk.fog_fragment = '#ifdef USE_FOG\n float fogFactor = 0.84 * (1.0 - exp(-max(fogDepth - 60.0, 0.0) / 6500.0));\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);\n#endif'; sc.fog = L1 ? new T.Fog(0x8ab8e4, 60, 34000) : new T.Fog(0xc3d4e6, 250, 55000);
    sH = new T.Scene(); sH.fog = sc.fog; sH.add((L1 ? new T.HemisphereLight(0xbcd8ff, 0x7a7048, 0.72) : new T.HemisphereLight(0xc6dcff, 0x4e4a34, 0.55))); { const d = new T.DirectionalLight(L1 ? 0xffe0a8 : 0xffe2bc, L1 ? 1.75 : 1.55); d.position.set(-160, 140, 90); sH.add(d); }
    rd.autoClear = false;
    cam = new T.PerspectiveCamera(42, 1, L2 ? 0.5 : 0.3, 60000);
    sc.add((L1 ? new T.HemisphereLight(0xbcd8ff, 0x7a7048, 0.72) : new T.HemisphereLight(0xc6dcff, 0x4e4a34, 0.55))); sun = new T.DirectionalLight(L1 ? 0xffe0a8 : 0xffe2bc, L1 ? 1.75 : 1.55); sun.position.set(-160, 140, 90);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sh = sun.shadow.camera; sh.left = sh.bottom = -70; sh.right = sh.top = 70; sh.near = 10; sh.far = 600; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
    sc.add(sun, sun.target);
    buildSky(); buildRoad(); findCurves(); vitaInit(o); monInit(); try { zpBuild(); } catch (e) { log('3D partenza: ' + e.message); }
    sun.shadow.mapSize.set(L2 ? 2048 : 4096, L2 ? 2048 : 4096); { const s2 = sun.shadow.camera, q = L2 ? 62 : 110; s2.left = s2.bottom = -q; s2.right = s2.top = q; s2.far = L2 ? 420 : 800; } if (L2) rd.shadowMap.type = T.PCFShadowMap;
    if (LEG) { sun.castShadow = false; rd.setPixelRatio(LP.pr); } else figoFX();   // col Leggero le librerie degli effetti non si scaricano nemmeno
    const rs = () => { const r = cv.getBoundingClientRect(); if (!r.width) return; rd.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); };
    new ResizeObserver(rs).observe(cv); rs();
    status('Costruisco il mondo 3D…'); await mcInit();
    C3.ready = true; C3.pos = { x: RX[0], z: RZ[0] }; try { piazInit(); pmInit(); if (SCRI.some(s => nearRoute(X(s.lo), Z(s.la), 60))) segSoon(); } catch (e) { log('3D piazzali: ' + e.message); }
    plan(true);
    loadOcean().catch(e => log('3D: mare non caricato (' + e.message + ')')); loadOSM();
    log(`3D: strada di ${(o.LEN / 1000).toFixed(1)} km, ${RX.length} punti`);
  };
  function plan(force) { // pezzi da costruire e da togliere attorno alla bici
    const now = performance.now(); if (!force && now - lastPlan < 500) return; lastPlan = now;
    const { x, z } = C3.pos, ci = Math.floor(x / CH), cj = Math.floor(z / CH), VW = MIN ? 1500 : VIEW, n = Math.ceil(VW / CH), want = new Set();
    queue.length = 0;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const cx = (ci + i + 0.5) * CH - x, cz = (cj + j + 0.5) * CH - z, d = Math.hypot(cx, cz); if (d > VW + CH * 0.7) continue;
      const k = (ci + i) + ',' + (cj + j); want.add(k); if (!chunks.has(k) && !chunks.has(k + '…')) queue.push({ i: ci + i, j: cj + j, d }); }
    queue.sort((a, b) => a.d - b.d);
    chunks.forEach((ch, k) => { if (!k.endsWith('…') && !want.has(k)) { const cx = (ch.ci + 0.5) * CH - x, cz = (ch.cj + 0.5) * CH - z; if (Math.hypot(cx, cz) > VW + CH * 2) dropChunk(k); } });
  }
  function pump() { while (building < 3 && queue.length) { const q = queue.shift(), k = q.i + ',' + q.j; if (chunks.has(k) || chunks.has(k + '…')) continue;
      chunks.set(k + '…', { pending: true }); building++;
      buildChunk(q.i, q.j).catch(e => log('3D: ' + e.message)).finally(() => { chunks.delete(k + '…'); building--; if (vtRedo.has(k)) { vtRedo.delete(k); dropChunk(k); plan(true); } if (!queue.length && building === 0) status(''); }); } }
  let roadIdx = 0;
  function roadAt(d) { // punto e altezza della strada alla distanza d (interpolati)
    const i = Math.max(0, Math.min(RD.length - 2, Math.floor(d / 3))), t = Math.max(0, Math.min(1, (d - RD[i]) / 3));
    return { x: RX[i] + (RX[i + 1] - RX[i]) * t, z: RZ[i] + (RZ[i + 1] - RZ[i]) * t, y: RY[i] + (RY[i + 1] - RY[i]) * t, w: hwOf(i) + (hwOf(i + 1) - hwOf(i)) * t }; }
  // dove una scena chiude la corsia di sinistra (Coll de Rates) chi pedala con me passa a destra dei coni
  function scansa(d, o) { for (const m of MC.L) if (m.strada) { const e = Math.abs(RD[m.i] - d); if (e < 32 && o < 0.35) return o + (0.35 - o) * Math.min(1, (32 - e) / 18); } return o; }
  C3.posto = function (d, lato, contro) { const a = roadAt(Math.max(0, d - 1.5)), b = roadAt(d + 1.5), p = roadAt(d), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, rx = -dz / l, rz = dx / l, o = scansa(d, contro ? -(p.w - RIDE_BD) : Math.max(-(p.w - 0.6), p.w - RIDE_BD - (lato || 0))), s = contro ? -1 : 1;
    return { x: p.x + rx * o, z: p.z + rz * o, y: p.y + 0.04, h: Math.atan2(dx * s, -dz * s), p: Math.atan2((b.y - a.y) * s, l) }; };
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
    { const q = L2 ? 44 : 0; sun.position.set(bx + fx * q - 160, by + 140, bz + fz * q + 90); } if (C3.sky && C3.sky.material.uniforms) C3.sky.material.uniforms.time.value = performance.now() / 1000; { const q = L2 ? 44 : 0; sun.target.position.set(bx + fx * q, by, bz + fz * q); if (L2) ombreFerme(); }
    if (_water) { wt += 1 / 60; _water.map.offset.set(Math.sin(wt * 0.21) * 0.3, wt * 0.012); }
    grassTick(dist); dvTick(dist); decoTick(); jmTick(dist); jxCtl(dist); monTick(); if (!C3.senzaMonumenti) try { mcTick(dist); } catch (e) { if (!MC.ko) { MC.ko = 1; log('3D: monumenti: ' + e.message); } } figoRender();
  };
  { const tk = C3.tick; C3.tick = function (d, h, dr) { const t0 = performance.now(); if (C3._lt && t0 - C3._lt > 50 && t0 - C3._lt < 2000) pf('scatto: tra due fotogrammi', t0 - C3._lt); C3._lt = t0;
      const r = tk.call(this, d, h, dr); pf('fotogramma 3D (calcolo + invio al disegno)', performance.now() - t0); return r; }; }
  C3.salute = () => ({ liv: C3.livello(), geo: rd.info.memory.geometries, tex: rd.info.memory.textures, prog: rd.info.programs ? rd.info.programs.length : 0, pezzi: chunks.size, sat: sat.size, dem: dem.size, fps: FX.fps });
  C3.stato = () => ({ pezzi: [...chunks.keys()].filter(k => !k.endsWith('…')).length, in_coda: queue.length, in_costruzione: building, dem: dem.size, sat: sat.size, bias, alberi_case: [...decoBy.values()].reduce((a, b) => [a[0] + b.trees.length, a[1] + b.bld.length], [0, 0]) });
})();
