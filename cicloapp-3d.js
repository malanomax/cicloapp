/* MALANOMAX CICLOAPP · Vista 3D (prova, 17/12/2026)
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
  const CH = 500;          // lato di un pezzo di terreno (m)
  const VIEW = 3200;       // raggio dei pezzi tenuti attorno alla bici (m)
  const ROAD_W = 4.5;      // larghezza della strada (m)
  const RIDE_OFF = 1.1;    // il ciclista sta a destra del centro strada (m)
  const DEM_Z = 12, SAT_NEAR = 16, SAT_FAR = 13;
  let T, rd, sc, cam, cv, log = () => {}, status = () => {};
  let lat0, lon0, KX, KZ, e0 = 0, bias = null;
  const RX = [], RZ = [], RY = [], RD = [];   // campioni della strada ogni 3 m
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
  function demTile(tx, ty) {
    const k = tx + '/' + ty; if (dem.has(k)) return dem.get(k);
    const p = new Promise(res => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, 256, 256).data, h = new Float32Array(65536);
          for (let i = 0; i < 65536; i++) h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; p.h = h; } catch (e) { p.h = null; } res(); };
      im.onerror = () => { p.h = null; res(); };
      im.src = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${DEM_Z}/${tx}/${ty}.png`;
    });
    dem.set(k, p); return p;
  }
  function demPix(gx, gy) { const tx = Math.floor(gx / 256), ty = Math.floor(gy / 256), t = dem.get(tx + '/' + ty); if (!t || !t.h) return null; return t.h[(gy - ty * 256) * 256 + (gx - tx * 256)]; }
  function demH(lat, lon) {
    const fx = lon2tx(lon, DEM_Z) * 256 - 0.5, fy = lat2ty(lat, DEM_Z) * 256 - 0.5, x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y;
    const a = demPix(x, y), b = demPix(x + 1, y), c = demPix(x, y + 1), d = demPix(x + 1, y + 1);
    if (a == null || b == null || c == null || d == null) return null;
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
  }
  function demFor(x0, z0, x1, z1) { // promesse delle tessere che coprono il riquadro
    const a = Math.floor(lon2tx(LON(x0 - 60), DEM_Z)), b = Math.floor(lon2tx(LON(x1 + 60), DEM_Z)), c = Math.floor(lat2ty(LAT(z0 - 60), DEM_Z)), d = Math.floor(lat2ty(LAT(z1 + 60), DEM_Z));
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
    return { r, y };
  }
  function nearRoute(x, z, maxR) { const cx = Math.floor(x / HCC), cz = Math.floor(z / HCC), n = Math.ceil(maxR / HCC);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const l = hashC.get((cx + i) + ',' + (cz + j)); if (!l) continue;
      for (const k of l) { const dx = RX[k] - x, dz = RZ[k] - z; if (dx * dx + dz * dz < maxR * maxR) return true; } }
    return false; }
  // altezza del terreno: altitudine vera, spianata vicino alla strada
  function terrainY(x, z) {
    const h = demH(LAT(z), LON(x)); const base = h == null ? null : h - (bias || 0) - e0;
    const nr = nearRoad(x, z, 40);
    if (!nr) return base == null ? fallbackY(x, z) : base;
    const flat = nr.y - 0.35; if (base == null) return flat;
    if (nr.r < ROAD_W / 2 + 6) return flat;                 // fascia piatta: copre anche i triangoli del terreno a cavallo della strada
    const t = Math.min(1, (nr.r - ROAD_W / 2 - 6) / 30), s = t * t * (3 - 2 * t);
    return flat + (base - flat) * s;
  }
  function fallbackY(x, z) { const nr = nearRoad(x, z, 600); return nr ? nr.y - 0.25 : 0; }

  // ---------- foto satellitari sul terreno ----------
  const sat = new Map();
  function satImg(z, tx, ty) { const k = z + '/' + tx + '/' + ty; if (sat.has(k)) return sat.get(k);
    const p = new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null);
      im.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`; });
    sat.set(k, p); return p; }
  async function chunkTexture(x0, z0, zoom, size) {
    const la0 = LAT(z0), la1 = LAT(z0 + CH), lo0 = LON(x0), lo1 = LON(x0 + CH);
    const gx0 = lon2tx(lo0, zoom) * 256, gx1 = lon2tx(lo1, zoom) * 256, gy0 = lat2ty(la0, zoom) * 256, gy1 = lat2ty(la1, zoom) * 256;
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.fillStyle = '#6f7d4e'; g.fillRect(0, 0, size, size);
    const sx = size / (gx1 - gx0), sy = size / (gy1 - gy0), L = [];
    for (let tx = Math.floor(gx0 / 256); tx <= Math.floor(gx1 / 256); tx++) for (let ty = Math.floor(gy0 / 256); ty <= Math.floor(gy1 / 256); ty++)
      L.push(satImg(zoom, tx, ty).then(im => { if (im) g.drawImage(im, (tx * 256 - gx0) * sx, (ty * 256 - gy0) * sy, 256 * sx + 0.6, 256 * sy + 0.6); }));
    await Promise.all(L);
    try { g.getImageData(0, 0, 1, 1); } catch (e) { return null; } // tessere senza permesso CORS: niente foto
    const t = new T.CanvasTexture(c); t.anisotropy = Math.min(4, rd.capabilities.getMaxAnisotropy()); t.encoding = T.sRGBEncoding; return t;
  }

  // ---------- un pezzo di terreno ----------
  async function buildChunk(ci, cj) {
    const x0 = ci * CH, z0 = cj * CH, near = nearRoute(x0 + CH / 2, z0 + CH / 2, 650);
    await demFor(x0, z0, x0 + CH, z0 + CH);
    if (bias == null) computeBias();
    const n = near ? 81 : 11, st = CH / (n - 1), V = n * n;
    const pos = new Float32Array((V + 4 * n) * 3), uv = new Float32Array((V + 4 * n) * 2), idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = x0 + i * st, z = z0 + j * st;
      pos[k * 3] = x; pos[k * 3 + 1] = terrainY(x, z); pos[k * 3 + 2] = z; uv[k * 2] = i / (n - 1); uv[k * 2 + 1] = 1 - j / (n - 1); }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
    // bordi verso il basso (niente fessure tra pezzi con dettaglio diverso)
    const edges = [[...Array(n).keys()].map(i => i), [...Array(n).keys()].map(i => (n - 1) * n + i), [...Array(n).keys()].map(j => j * n), [...Array(n).keys()].map(j => j * n + n - 1)];
    let s = V; edges.forEach((E, e) => { const b0 = s; E.forEach(k => { pos[s * 3] = pos[k * 3]; pos[s * 3 + 1] = pos[k * 3 + 1] - 12; pos[s * 3 + 2] = pos[k * 3 + 2]; uv[s * 2] = uv[k * 2]; uv[s * 2 + 1] = uv[k * 2 + 1]; s++; });
      for (let q = 0; q < n - 1; q++) { const a = E[q], b = E[q + 1], c = b0 + q, d = b0 + q + 1; if (e === 0 || e === 3) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); } });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const mat = new T.MeshLambertMaterial({ color: 0x7d8c55, side: T.DoubleSide });
    const mesh = new T.Mesh(geo, mat); const grp = new T.Group(); grp.add(mesh); sc.add(grp);
    const ch = { grp, mesh, near, ci, cj, deco: false }; chunks.set(ci + ',' + cj, ch);
    chunkTexture(x0, z0, near ? SAT_NEAR : SAT_FAR, near ? 1024 : 256).then(t => { if (!t || !chunks.has(ci + ',' + cj)) return; mat.map = t; mat.color.set(0xffffff); mat.needsUpdate = true; });
    if (near) addDeco(ch);
    return ch;
  }
  function dropChunk(k) { const ch = chunks.get(k); if (!ch) return; sc.remove(ch.grp); ch.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); chunks.delete(k); }
  function computeBias() { // differenza media tra altitudine della traccia e quella del terreno, dove c'è
    const L = []; for (let i = 0; i < RX.length; i += 10) { const h = demH(LAT(RZ[i]), LON(RX[i])); if (h != null) L.push(h - e0 - RY[i]); if (L.length > 300) break; }
    if (L.length < 5) return; L.sort((a, b) => a - b); bias = L[L.length >> 1]; log('3D: altitudine del terreno allineata alla traccia (' + bias.toFixed(1) + ' m)'); }

  // ---------- case, boschi, noccioleti (OpenStreetMap) ----------
  const geoCrown = () => new T.IcosahedronGeometry(1, 1), geoTrunk = () => new T.CylinderGeometry(0.12, 0.18, 1, 6);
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
        const q = `[out:json][timeout:60];(way["building"](around:220,${line});way["landuse"~"^(forest|orchard)$"](around:450,${line});way["natural"="wood"](around:450,${line}););out geom;`;
        if (!nb && !nt) status('Carico case e boschi da OpenStreetMap…');
        const j = await osmFetch(q);
        if (!j) { log('3D: OpenStreetMap non risponde per un tratto (riprovo più tardi)'); sg.done = false; status(''); setTimeout(() => { osmBusy = false; loadOSM(); }, 30000); return; }
        const touched = new Set();
        for (const el of j.elements || []) { if (seenOSM.has(el.id)) continue; seenOSM.add(el.id); osmElement(el, touched); }
        status('');
        touched.forEach(k => { const ch = chunks.get(k); if (ch && ch.near) addDeco(ch); });
      }
      log(`3D: OpenStreetMap completo, ${nb} case, ${nt} alberi`);
    } finally { osmBusy = false; }
  }
  function osmElement(el, touched) {
    if (!el.geometry || el.geometry.length < 3) return;
    const P = el.geometry.map(g => [X(g.lon), Z(g.lat)]), tg = el.tags || {};
    if (tg.building) { let cx = 0, cz = 0; P.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= P.length; cz /= P.length;
      const lv = parseFloat(tg['building:levels']) || (tg.building === 'garage' || tg.building === 'shed' || tg.building === 'roof' ? 1 : 2), h = parseFloat(tg.height) || lv * 3 + 0.5;
      bucket(cx, cz).bld.push({ P, cx, cz, h, farm: /farm|barn|shed|greenhouse|agricultural/.test(tg.building) }); touched.add(Math.floor(cx / CH) + ',' + Math.floor(cz / CH)); nb++; return; }
    const orch = tg.landuse === 'orchard', sp = orch ? 5 : 9;
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; P.forEach(p => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); });
    let seed = (el.id % 9973) + 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let x = a; x <= b; x += sp) for (let z = c; z <= d; z += sp) {
      const px = x + (orch ? 0 : (rnd() - 0.5) * sp * 0.8), pz = z + (orch ? 0 : (rnd() - 0.5) * sp * 0.8);
      if (!pip(px, pz, P)) continue; const nr = nearRoad(px, pz, 400); if (!nr || nr.r < ROAD_W / 2 + 3) continue;
      const bk = bucket(px, pz); if (bk.trees.length > 2500) continue; bk.trees.push({ x: px, z: pz, o: orch, s: 0.8 + rnd() * 0.45, c: rnd() }); nt++;
      touched.add(Math.floor(px / CH) + ',' + Math.floor(pz / CH)); }
  }
  function addDeco(ch) {
    const b = decoBy.get(ch.ci + ',' + ch.cj); if (!b) return; ch.deco = true;
    (ch.decoObjs || []).forEach(o => { ch.grp.remove(o); o.geometry.dispose(); o.material.dispose(); }); ch.decoObjs = [];
    if (b.trees.length) {
      const n = b.trees.length, cr = new T.InstancedMesh(geoCrown(), new T.MeshLambertMaterial({ color: 0xffffff }), n), tr = new T.InstancedMesh(geoTrunk(), new T.MeshLambertMaterial({ color: 0x5a4330 }), n);
      const m = new T.Matrix4(), q = new T.Quaternion(), col = new T.Color();
      b.trees.forEach((t, i) => { const y = terrainY(t.x, t.z), s = t.s;
        const H = t.o ? 3.2 * s : 9 * s, R = t.o ? 1.7 * s : 2.8 * s, tH = t.o ? 1.0 * s : 3.5 * s;
        m.compose(new T.Vector3(t.x, y + tH + (H - tH) * 0.45, t.z), q, new T.Vector3(R, (H - tH) / 2, R)); cr.setMatrixAt(i, m);
        m.compose(new T.Vector3(t.x, y + tH / 2, t.z), q, new T.Vector3(s, tH, s)); tr.setMatrixAt(i, m);
        col.setHSL(t.o ? 0.24 + t.c * 0.04 : 0.27 + t.c * 0.06, 0.45, t.o ? 0.28 + t.c * 0.06 : 0.18 + t.c * 0.07); cr.setColorAt(i, col); });
      ch.grp.add(cr, tr); ch.decoObjs.push(cr, tr);
    }
    if (b.bld.length) {
      const W = { P: [], U: [], C: [] }, R = { P: [], U: [], C: [] }, col = new T.Color();
      b.bld.forEach((B, bi) => houseGeo(B, bi, W, R, col));
      [[W, wallMat()], [R, roofMat()]].forEach(([G, m]) => { if (!G.P.length) return; const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(G.P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(G.U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(G.C, 3)); g.computeVertexNormals();
        const ms = new T.Mesh(g, m); ch.grp.add(ms); ch.decoObjs.push(ms); });
    }
  }
  // rettangolo più piccolo che contiene la pianta (per muri dritti e tetto a due falde)
  function obb(P) { let best = null;
    for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length], ang = Math.atan2(c[1] - a[1], c[0] - a[0]), co = Math.cos(ang), si = Math.sin(ang);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { const u = p[0] * co + p[1] * si, w = -p[0] * si + p[1] * co; x0 = Math.min(x0, u); x1 = Math.max(x1, u); z0 = Math.min(z0, w); z1 = Math.max(z1, w); }
      const ar = (x1 - x0) * (z1 - z0); if (!best || ar < best.ar) best = { ar, ang, u: (x0 + x1) / 2, w: (z0 + z1) / 2, L: x1 - x0, Wd: z1 - z0 }; }
    if (best.Wd > best.L) { best.ang += Math.PI / 2; [best.L, best.Wd] = [best.Wd, best.L]; const u = best.u; best.u = -best.w; best.w = u; }
    const co = Math.cos(best.ang), si = Math.sin(best.ang); best.cx = best.u * co - best.w * si; best.cz = best.u * si + best.w * co; return best; }
  const PLASTER = ['#eadcb8', '#f1e6cc', '#e8cba2', '#dcb68c', '#efd8c8', '#e3c584', '#f3eee2', '#d9c3a3'];
  function houseGeo(B, bi, W, R, col) {
    const pts = B.P[0][0] === B.P[B.P.length - 1][0] && B.P[0][1] === B.P[B.P.length - 1][1] ? B.P.slice(0, -1) : B.P; if (pts.length < 3) return;
    const o = obb(pts); if (o.L < 2 || o.Wd < 2) return;
    const big = o.ar > 700, co = Math.cos(o.ang), si = Math.sin(o.ang), hl = o.L / 2, hw = o.Wd / 2;
    const at = (u, w) => [o.cx + u * co - w * si, o.cz + u * si + w * co];
    const cs = [at(-hl, -hw), at(hl, -hw), at(hl, hw), at(-hl, hw)];
    const base = Math.min(...cs.map(c => terrainY(c[0], c[1]))) - 0.3, hW = big ? Math.max(5, Math.min(B.h, 9)) : Math.max(2.8, B.h - 0.5), top = base + 0.3 + hW;
    const pitch = big ? 0.12 : 0.5, ov = big ? 0.3 : 0.45, ridge = top + hw * pitch;
    const wc = new T.Color(big || B.farm ? (B.farm ? '#cdb795' : '#c9c6bf') : PLASTER[bi % PLASTER.length]), rc = new T.Color(big ? '#8d8f90' : '#c0623f').multiplyScalar(0.9 + (bi % 4) * 0.05);
    const quad = (G, a, b, c, d, ua, va, ub, vb, cc) => { // a-b in basso, c-d in alto
      [[a, ua, va], [b, ub, va], [c, ub, vb], [a, ua, va], [c, ub, vb], [d, ua, vb]].forEach(([p, u, v]) => { G.P.push(p[0], p[1], p[2]); G.U.push(u, v); G.C.push(cc.r, cc.g, cc.b); }); };
    // muri: una finestra ogni 3 m, un piano ogni 2,9 m (texture ripetuta)
    for (let i = 0; i < 4; i++) { const p = cs[i], q = cs[(i + 1) % 4], len = Math.hypot(q[0] - p[0], q[1] - p[1]); col.copy(wc).multiplyScalar(0.86 + 0.14 * Math.abs(Math.cos(Math.atan2(q[1] - p[1], q[0] - p[0]) - 0.8)));
      quad(W, [p[0], base, p[1]], [q[0], base, q[1]], [q[0], top, q[1]], [p[0], top, p[1]], 0, 0, Math.max(1, Math.round(len / 3)), hW / 2.9, col); }
    // timpani sui lati corti
    [[cs[3], cs[0]], [cs[1], cs[2]]].forEach(([p, q]) => { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; col.copy(wc).multiplyScalar(0.9);
      [[p, 0, 0], [q, 1, 0], [m, 0.5, hw * pitch / 2.9]].forEach(([c, u, v], k) => { const y = k < 2 ? top : ridge; W.P.push(c[0], y, c[1]); W.U.push(0.05, 0.5); W.C.push(col.r, col.g, col.b); }); });
    // tetto a due falde, con la gronda che sporge
    const e = (u, w) => at(u, w), sl = Math.hypot(hw + ov, (hw + ov) * pitch);
    const r1 = e(-hl - ov, 0), r2 = e(hl + ov, 0), a1 = e(-hl - ov, -hw - ov), a2 = e(hl + ov, -hw - ov), b1 = e(-hl - ov, hw + ov), b2 = e(hl + ov, hw + ov), ye = top - ov * pitch;
    col.copy(rc); quad(R, [a1[0], ye, a1[1]], [a2[0], ye, a2[1]], [r2[0], ridge, r2[1]], [r1[0], ridge, r1[1]], 0, 0, (o.L + 2 * ov) / 1.2, sl / 0.45, col);
    col.copy(rc).multiplyScalar(0.82); quad(R, [b2[0], ye, b2[1]], [b1[0], ye, b1[1]], [r1[0], ridge, r1[1]], [r2[0], ridge, r2[1]], 0, 0, (o.L + 2 * ov) / 1.2, sl / 0.45, col);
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
  function roofMat() { if (_rm) return _rm; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 16) { g.fillStyle = 'rgba(70,20,10,.35)'; g.fillRect(0, y + 13, 64, 3); for (let x = (y / 16 % 2) * 8; x < 64; x += 16) { g.fillStyle = 'rgba(60,20,10,.25)'; g.fillRect(x, y, 2, 14); } }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    return _rm = new T.MeshLambertMaterial({ map: t, vertexColors: true, side: T.DoubleSide }); }

  // ---------- strada ----------
  function buildRoad() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#505457'; g.fillRect(0, 0, 128, 512);
    for (let i = 0; i < 2600; i++) { const v = 70 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},.5)`; g.fillRect(Math.random() * 128, Math.random() * 512, 1.5, 1.5); }
    g.fillStyle = '#e9e9e4'; g.fillRect(5, 0, 4, 512); g.fillRect(119, 0, 4, 512);
    g.fillStyle = 'rgba(233,233,228,.85)'; g.fillRect(62, 0, 4, 220); // riga di mezzo tratteggiata
    const tex = new T.CanvasTexture(c); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = Math.min(8, rd.capabilities.getMaxAnisotropy()); tex.encoding = T.sRGBEncoding;
    const n = RX.length, pos = new Float32Array(n * 2 * 3), uv = new Float32Array(n * 2 * 2), idx = [];
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let dx = RX[b] - RX[a], dz = RZ[b] - RZ[a]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      const nx = -dz, nz = dx, w = ROAD_W / 2;
      pos.set([RX[i] - nx * w, RY[i] + 0.04, RZ[i] - nz * w, RX[i] + nx * w, RY[i] + 0.04, RZ[i] + nz * w], i * 6);
      uv.set([0, RD[i] / 9, 1, RD[i] / 9], i * 4);
      if (i < n - 1) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new T.Mesh(geo, new T.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide }));
    m.frustumCulled = false; sc.add(m);
  }

  // ---------- cielo ----------
  function buildSky() {
    const g = new T.SphereGeometry(6000, 24, 12), col = [], top = new T.Color(0x4f86c6), hor = new T.Color(0xcfdde8), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 6000, c = hor.clone().lerp(top, Math.max(0, Math.min(1, y * 2.2))); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const sky = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -1; sc.add(sky); C3.sky = sky;
  }

  // ---------- avvio ----------
  C3.init = async function (o) {
    if (!window.THREE) throw new Error('Three.js non caricato');
    T = THREE; cv = o.canvas; log = o.log || log; status = o.status || status;
    const R = o.RAW; lat0 = R[0][1]; lon0 = R[0][2]; KX = 111320 * Math.cos(lat0 * Math.PI / 180); KZ = 110540; e0 = o.sm[0];
    for (let d = 0; d <= o.LEN; d += 3) { const p = o.at(d); RD.push(d); RX.push(X(p.lon)); RZ.push(Z(p.lat)); RY.push(o.sm[Math.min(o.sm.length - 1, Math.round(d))] - e0); }
    for (let i = 0; i < RX.length; i++) { hAdd(hash, HC, null, i); if (i % 10 === 0) hAdd(hashC, HCC, null, i); }
    rd = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); rd.setPixelRatio(Math.min(1.25, devicePixelRatio || 1)); rd.outputEncoding = T.sRGBEncoding;
    sc = new T.Scene(); sc.fog = new T.Fog(0xcfdde8, 250, VIEW - 300);
    cam = new T.PerspectiveCamera(42, 1, 0.3, 7000);
    sc.add(new T.HemisphereLight(0xe8f0ff, 0x4a5236, 0.85)); sun = new T.DirectionalLight(0xfff1dc, 0.9); sun.position.set(-1500, 2500, 1200); sc.add(sun);
    buildSky(); buildRoad();
    const rs = () => { const r = cv.getBoundingClientRect(); if (!r.width) return; rd.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); };
    new ResizeObserver(rs).observe(cv); rs();
    status('Costruisco il mondo 3D…');
    C3.ready = true; C3.pos = { x: RX[0], z: RZ[0] };
    plan(true);
    loadOSM();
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
      buildChunk(q.i, q.j).catch(e => log('3D: ' + e.message)).finally(() => { chunks.delete(k + '…'); building--; if (!queue.length && building === 0) status(''); }); } }
  let roadIdx = 0;
  function roadAt(d) { // punto e altezza della strada alla distanza d (interpolati)
    const i = Math.max(0, Math.min(RD.length - 2, Math.floor(d / 3))), t = Math.max(0, Math.min(1, (d - RD[i]) / 3));
    return { x: RX[i] + (RX[i + 1] - RX[i]) * t, z: RZ[i] + (RZ[i + 1] - RZ[i]) * t, y: RY[i] + (RY[i + 1] - RY[i]) * t }; }
  // stessa telecamera dell'avatar: (0.75, 1.75, 5.6) che guarda (0.05, 1.25, -3) nel sistema del ciclista
  C3.tick = function (dist, head) {
    if (!C3.ready) return;
    const p = roadAt(dist), h = head * Math.PI / 180, fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
    const bx = p.x + rx * RIDE_OFF, bz = p.z + rz * RIDE_OFF, by = p.y + 0.04;
    cam.position.set(bx + rx * 0.75 - fx * 5.6, by + 1.75, bz + rz * 0.75 - fz * 5.6);
    cam.lookAt(bx + rx * 0.05 + fx * 3, by + 1.25, bz + rz * 0.05 + fz * 3);
    if (C3.sky) C3.sky.position.copy(cam.position);
    C3.pos = { x: bx, z: bz }; plan(false); pump();
    rd.render(sc, cam);
  };
  C3.stato = () => ({ pezzi: [...chunks.keys()].filter(k => !k.endsWith('…')).length, in_coda: queue.length, in_costruzione: building, dem: dem.size, sat: sat.size, bias, alberi_case: [...decoBy.values()].reduce((a, b) => [a[0] + b.trees.length, a[1] + b.bld.length], [0, 0]) });
})();
