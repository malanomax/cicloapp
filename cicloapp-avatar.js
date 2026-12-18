/* MALANOMAX CICLOAPP – avatar con corpo vero (18/12/2026)
   Corpo: MakeHuman base mesh e scheletro (CC0), costruito con le misure del bike fit (immagini/avatar-max.glb, avatar-papa.glb).
   Il corpo segue i punti che calcola già la pedalata (anca, pedali, spalle, mani, testa): bacino sulla sella, gambe con IK a due ossa
   sui pedali, busto verso le spalle, braccia con IK verso le mani, testa che guarda avanti.
   Spazio della pedalata: x a destra, y in alto, z indietro (avanti = -z). Il modello MakeHuman guarda +z: lo giro di 180°.
   Uso: const R = CicloAvatar(THREE, gltf); gruppo.add(R.obj); a ogni fotogramma R.pose({hip, sho, head, hands:[L,R], ankles:[L,R], toes:[L,R]}). */
(function () {
  window.CicloAvatar = function (T, gltf, casco) {
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const sc = gltf.scene, ex = (gltf.parser && gltf.parser.json.extras) || gltf.userData || {};
    const OS = ex.ossa; if (!OS) throw new Error('avatar senza ossa');
    const toA = a => V(-a[0], a[1], -a[2]);           // MakeHuman → pedalata (giro di 180°)
    const B = {}; sc.traverse(o => { if (o.isBone) B[o.name] = o; });
    let mesh = null; sc.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
    if (!mesh) throw new Error('avatar senza mesh');
    mesh.frustumCulled = false; mesh.castShadow = false;
    mesh.material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.0, skinning: true });
    mesh.geometry.computeVertexNormals();
    const obj = new T.Group(); obj.add(sc); sc.rotation.y = Math.PI; // il modello ora guarda -z
    // dati di riposo (in spazio pedalata)
    const R = {}; for (const k in OS) R[k] = { h: toA(OS[k].testa), t: toA(OS[k].coda) };
    const LAT = V(1, 0, 0);
    // base ortonormale con asse y lungo l'osso e x il più vicino possibile al laterale
    function basis(dir) { const y = dir.clone().normalize(); let x = LAT.clone().addScaledVector(y, -LAT.dot(y)); if (x.lengthSq() < 1e-6) x = V(0, 0, 1).addScaledVector(y, -y.z); x.normalize(); const z = new T.Vector3().crossVectors(x, y); return new T.Matrix4().makeBasis(x, y, z); }
    const bindRot = {}; for (const k in R) { const m = basis(R[k].t.clone().sub(R[k].h)); bindRot[k] = new T.Quaternion().setFromRotationMatrix(m); }
    const qY = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI), qYi = qY.clone().invert();
    // metto l'osso: testa in pA (spazio pedalata), direzione dir; la rotazione si applica al modello (che è girato di 180°)
    function put(k, pA, dir) {
      const b = B[k] || B[k.replace(/[\[\]\.:\/]/g, '')]; if (!b) return null; // GLTFLoader toglie i punti dai nomi
      const q = new T.Quaternion().setFromRotationMatrix(basis(dir)).multiply(bindRot[k].clone().invert()); // rotazione in spazio pedalata
      b.position.copy(pA.clone().applyQuaternion(qYi));        // nel nodo armatura (girato con la scena)
      b.quaternion.copy(qYi.clone().multiply(q).multiply(qY)); // q espresso nello spazio del modello
      return q;
    }
    const len = k => R[k].t.distanceTo(R[k].h);
    const Lth = len('thigh.L'), Lsh = len('shin.L'), Lua = len('uarm.L'), Lfa = len('farm.L');
    const hipsC = R['thigh.L'].h.clone().add(R['thigh.R'].h).multiplyScalar(0.5);
    const shoC = R['uarm.L'].h.clone().add(R['uarm.R'].h).multiplyScalar(0.5);
    const torsoLen = hipsC.distanceTo(shoC);
    // IK a due ossa nel piano che contiene a→c e il verso "bend"
    function ik(a, c, L1, L2, bend) {
      const d = Math.min(L1 + L2 - 1e-4, Math.max(Math.abs(L1 - L2) + 1e-4, a.distanceTo(c))), u = c.clone().sub(a).normalize();
      const n = bend.clone().addScaledVector(u, -bend.dot(u)).normalize();
      const x = (d * d + L1 * L1 - L2 * L2) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
      return { mid: a.clone().addScaledVector(u, x).addScaledVector(n, h), end: a.clone().addScaledVector(u, d) };
    }
    const rel = {}; // posizioni a riposo relative al centro anche, per i pezzi rigidi del busto
    for (const k of ['pelvis', 'spine', 'chest', 'neck', 'uarm.L', 'uarm.R', 'thigh.L', 'thigh.R']) rel[k] = R[k].h.clone().sub(hipsC);
    // ---- busto articolato (18/12/2026, «schiena gobba»): bacino, lombare e torace non sono più un blocco rigido.
    // Più il busto è inclinato, più il bacino resta indietro rispetto alla linea anca→spalle e la lombare si flette (via l'incavo dei reni),
    // mentre il torace si raddrizza (via la gobba). Il busto si allunga di qualche % e le spalle avanzano di pochi cm verso il punto del bike fit.
    const TUN = Object.assign({ ap: 26, as: -6, ac: 9, kmin: 0.98, kmax: 1.08, prot: 0.045, hz: 0.02, hl: 0.25, nk: 0.25, cy: 0.07, cz: 0.04, polso: 0.065, prot2: 0.03 }, window.CICLO_AVT || {});
    const rotX = a => new T.Quaternion().setFromAxisAngle(LAT, a); // a>0: il busto va indietro; a<0: in avanti
    const rSh = shoC.clone().sub(hipsC), D2R = Math.PI / 180;
    function busto(P, dir, extra) {
      const lean = Math.acos(Math.max(-1, Math.min(1, dir.y))), f = Math.min(1.15, lean / (65 * D2R));
      const q0 = { pelvis: rotX(TUN.ap * f * D2R), spine: rotX(TUN.as * f * D2R), chest: rotX(TUN.ac * f * D2R) };
      const forma = k => { const s1 = rel.spine.clone().applyQuaternion(q0.pelvis), c1 = s1.clone().add(rel.chest.clone().sub(rel.spine).multiplyScalar(k).applyQuaternion(q0.spine));
        return { s1, c1, sh: c1.clone().add(rSh.clone().sub(rel.chest).multiplyScalar(k).applyQuaternion(q0.chest)) }; };
      const k = Math.max(TUN.kmin, Math.min(TUN.kmax, P.sho.distanceTo(P.hip) / forma(1).sh.length())), F = forma(k);
      const qB = new T.Quaternion().setFromRotationMatrix(basis(dir)).multiply(new T.Quaternion().setFromRotationMatrix(basis(F.sh.clone().normalize())).invert());
      const q = {}; for (const n in q0) q[n] = qB.clone().multiply(q0[n]);
      const W = v => P.hip.clone().add(v.applyQuaternion(qB));
      const pos = { pelvis: P.hip.clone().add(rel.pelvis.clone().applyQuaternion(q.pelvis)), spine: W(F.s1.clone()), chest: W(F.c1.clone()) };
      const inChest = r => { const d = r.clone().sub(rel.chest); d.y *= k; d.z *= k; return pos.chest.clone().add(d.applyQuaternion(q.chest)); };
      const shC = W(F.sh.clone()), av = P.sho.clone().sub(shC); if (av.length() > TUN.prot) av.setLength(TUN.prot); // spalle in avanti (scapole)
      if (extra) av.add(P.hands[0].clone().add(P.hands[1]).multiplyScalar(0.5).sub(shC).setLength(extra)); // …e ancora un po' verso le mani se non ci arrivano
      return { q, pos, k, neck: inChest(rel.neck).addScaledVector(av, 0.35), sh: [inChest(rel['uarm.L']).add(av), inChest(rel['uarm.R']).add(av)] };
    }
    function pose(P) {
      obj.userData.P = P;
      // 1) busto: anche sulla sella, inclinato verso le spalle; se le mani non si raggiungono, il busto si abbassa un po' in avanti
      let dir = P.sho.clone().sub(P.hip).normalize();
      const reach = (Lua + Lfa) * 0.985 + TUN.polso; // il punto delle mani è il centro della presa: il polso sta un po' prima
      let Bq, sh, extra = 0;
      for (let k = 0; k < 18; k++) {
        Bq = busto(P, dir, extra); sh = Bq.sh;
        const far = Math.max(sh[0].distanceTo(P.hands[0]), sh[1].distanceTo(P.hands[1]));
        if (far <= reach) break;
        if (extra < TUN.prot2 - 1e-6) extra += 0.01;      // prima allungo le spalle verso le mani…
        else dir.applyAxisAngle(LAT, -0.035).normalize(); // …poi giro il busto in avanti/giù di 2°
      }
      for (const k of ['pelvis', 'spine', 'chest']) put(k, Bq.pos[k], R[k].t.clone().sub(R[k].h).applyQuaternion(Bq.q[k]));
      const qT = Bq.q.pelvis;
      // 2) collo e testa: il collo parte dal busto verso il punto della testa (un po' meno steso), la testa guarda avanti
      const nk = Bq.neck;
      const hDir = V(0, 1, -TUN.hz - TUN.hl * (P.look || 0)).normalize(); // osso della testa: viso in avanti; «look» = quanto abbassa il mento
      const qH = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), hDir);
      const base = P.head.clone().sub(V(0, TUN.cy, -TUN.cz).applyQuaternion(qH)); // P.head è il centro della testa: la base del cranio sta sotto e dietro
      const hdDir = base.sub(nk); if (hdDir.lengthSq() < 1e-6) hdDir.set(0, 1, 0);
      hdDir.normalize().lerp(V(0, 1, 0), TUN.nk).normalize(); // il collo non si stende mai del tutto in orizzontale
      put('neck', nk, hdDir);
      const nEnd = nk.clone().addScaledVector(hdDir, len('neck'));
      put('head', nEnd, hDir);
      // 3) braccia
      const hips = [0, 1].map(i => P.hip.clone().add(rel[i ? 'thigh.R' : 'thigh.L'].clone().applyQuaternion(qT)));
      for (let i = 0; i < 2; i++) {
        const s = i ? 'R' : 'L', S = sh[i], bend = P.elbowBend || V(0, -1, 0.35);
        let r = ik(S, P.hands[i], Lua, Lfa, bend);
        for (let n = 0; n < 2; n++) { // polso arretrato lungo l'avambraccio: sul manubrio ci sta il palmo, non il polso
          const fa = r.end.clone().sub(r.mid).normalize(); r = ik(S, P.hands[i].clone().addScaledVector(fa, -TUN.polso), Lua, Lfa, bend); }
        put('uarm.' + s, S, r.mid.clone().sub(S)); put('farm.' + s, r.mid, r.end.clone().sub(r.mid));
        const hDir = (P.handDir || r.end.clone().sub(r.mid)).clone().normalize();
        const qh = put('hand.' + s, r.end, hDir);
        if (qh && B['dita' + s]) { // dita chiuse sul manubrio: piegate di ~100° verso il palmo
          const kn = r.end.clone().addScaledVector(hDir, len('hand.' + s));
          const palm = V(0, -1, 0).applyQuaternion(qh).normalize(), fd = hDir.clone().applyAxisAngle(LAT.clone().applyQuaternion(qh).normalize(), -1.75);
          put('dita.' + s, kn, fd.lengthSq() > 0 ? fd : palm);
        }
        // 4) gambe: anca → caviglia sul pedale, ginocchio in avanti
        const H = hips[i], A = P.ankles[i];
        const g = ik(H, A, Lth, Lsh, V(0, 0.25, -1));
        put('thigh.' + s, H, g.mid.clone().sub(H)); put('shin.' + s, g.mid, g.end.clone().sub(g.mid));
        put('foot.' + s, g.end, P.toes[i].clone().sub(g.end));
      }
      return { shoulders: sh, hips, headPos: nEnd };
    }
    // ---------- caschi e occhiali (18/12/2026): costruiti sulle misure della testa e attaccati all'osso «head» (spazio modello: z avanti) ----------
    const TS = ex.testa, headBone = B['head'];
    function lerpTab(ts, vs, t) { for (let i = 1; i < ts.length; i++) if (t <= ts[i]) { const u = (t - ts[i - 1]) / (ts[i] - ts[i - 1]), s = u * u * (3 - 2 * u); return vs[i - 1] + (vs[i] - vs[i - 1]) * s; } return vs[vs.length - 1]; }
    // superficie chiusa a sezioni lungo z: per ogni stazione t una mezza ellisse (sopra) chiusa sotto
    function shell(zF, zT, tabT, tabW, tabTop, tabBot, NZ, NA) {
      const pos = [], idx = [];
      for (let i = 0; i <= NZ; i++) {
        const t = i / NZ, z = zF + (zT - zF) * t, w = lerpTab(tabT, tabW, t), yt = lerpTab(tabT, tabTop, t), yb = lerpTab(tabT, tabBot, t);
        for (let j = 0; j <= NA; j++) { // j: da sinistra (sotto) sopra la cima a destra (sotto), poi chiudo sotto
          const a = j / NA * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
          pos.push(-w * Math.sign(ca) * Math.pow(Math.abs(ca), 0.85), yb + (yt - yb) * Math.pow(sa, 0.7), z);
        }
      }
      const row = NA + 1;
      for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) { const a = i * row + j, b = a + row; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      for (let i = 0; i < NZ; i++) { const a = i * row, b = a + row, c = a + NA, d = b + NA; idx.push(a, c, b, b, c, d); } // fondo
      const f0 = pos.length / 3; pos.push(0, (lerpTab(tabT, tabTop, 0) + lerpTab(tabT, tabBot, 0)) / 2, zF); for (let j = 0; j < NA; j++) idx.push(f0, j + 1, j);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    // guscio a sezioni lungo z (z avanti → indietro), con UV (u attraverso, v lungo): fT, fB, fW danno sopra, sotto, mezza larghezza in t∈[0,1]
    function guscio(zF, L, fT, fB, fW, NZ, NA, piatto) {
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= NZ; i++) { const t = i / NZ, z = zF - L * t, yt = fT(t), yb = fB(t), w = fW(t);
        for (let j = 0; j <= NA; j++) { const a = j / NA * Math.PI, ca = Math.cos(a), sa = Math.sin(a), fl = 1 + (piatto || 0) * Math.pow(Math.abs(ca), 3);
          pos.push(-w * ca * fl, yb + (yt - yb) * Math.pow(sa, 0.82), z); uv.push(j / NA, t); } }
      const row = NA + 1;
      for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) { const a = i * row + j, b = a + row; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    const tipo = (ex.atleta === 'papa') ? 'strada' : 'crono', extra = [];
    if (casco && headBone) { // 18/12/2026: casco modellato in Blender (immagini/casco-*.glb), già nello spazio dell'osso «head»
      const cs = casco.scene; cs.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material && /specchio|lente/.test(o.material.name)) { o.material.envMapIntensity = 1; } } });
      headBone.add(cs); extra.push(cs);
    } else if (TS && headBone) {
      const ey = TS.occhi[1], ez = TS.occhi[2], hw = TS.mezza_larghezza, top = TS.cima, fr = TS.fronte, bk = TS.dietro;
      if (tipo === 'crono') {
        // casco da crono a goccia: linea sopra che sale dalla fronte e scende dritta alla punta, fianchi piatti, coda lunga verso la schiena
        const zF = fr + 0.012, L = (fr - bk) + 0.24, crown = top + 0.022, yTail = top - 0.1, NZ = 48, NA = 36, pos = [], idx = [];
        const W0 = hw + 0.018;
        for (let i = 0; i <= NZ; i++) {
          const t = i / NZ, z = zF - L * t;
          const yt = t < 0.3 ? (ey + 0.05) + (crown - ey - 0.05) * Math.pow(Math.sin(Math.PI / 2 * t / 0.3), 0.55) : crown - (crown - yTail) * Math.pow((t - 0.3) / 0.7, 1.25);
          const w = t < 0.25 ? W0 * (0.9 + 0.1 * Math.sin(Math.PI / 2 * t / 0.25)) : Math.max(0.006, W0 * Math.pow(Math.max(0, 1 - Math.pow((t - 0.25) / 0.75, 2)), 0.62));
          const yb = t < 0.16 ? ey + 0.024 : t < 0.32 ? (ey + 0.024) - 0.066 * Math.sin(Math.PI / 2 * (t - 0.16) / 0.16) : t < 0.55 ? ey - 0.042 - 0.008 * ((t - 0.32) / 0.23) : (ey - 0.05) + ((yTail - 0.022) - (ey - 0.05)) * Math.pow((t - 0.55) / 0.45, 1.1);
          for (let j = 0; j <= NA; j++) { const a = j / NA * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
            const fl = 1 + 0.06 * Math.pow(Math.abs(ca), 3); // fianchi un po' più piatti
            pos.push(-w * ca * fl, yb + (yt - yb) * Math.pow(sa, 0.82), z); }
        }
        const row = NA + 1;
        for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) { const a = i * row + j, b = a + row; idx.push(a, a + 1, b, a + 1, b + 1, b); }
        for (let i = 0; i < NZ; i++) { const a = i * row, b = a + row, c = a + NA, d = b + NA; idx.push(a, b, c, b, d, c); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xf6f6f4, roughness: 0.16, metalness: 0.04, side: T.DoubleSide }));
        headBone.add(m); extra.push(m);
        // fascia rossa MALANOMAX sul bordo e visiera rossa a specchio che avvolge il viso
        const vp = [], vi = [], NX = 32, NY = 10, vw = hw + 0.004, zc = Math.max(TS.naso + 0.012, zF);
        for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
          const u = i / NX * 2 - 1, v = j / NY, x = u * vw * (0.85 + 0.15 * v);
          vp.push(x, ey - 0.045 + v * 0.092, zc - Math.pow(Math.abs(u), 2.2) * 0.06 - (1 - v) * 0.006 - v * v * 0.01);
        }
        for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; vi.push(a, a + 1, b, a + 1, b + 1, b); }
        const vg = new T.BufferGeometry(); vg.setAttribute('position', new T.Float32BufferAttribute(vp, 3)); vg.setIndex(vi); vg.computeVertexNormals();
        const vm = new T.Mesh(vg, new T.MeshStandardMaterial({ color: 0xc8260f, emissive: 0x300602, roughness: 0.1, metalness: 0.55, side: T.DoubleSide }));
        headBone.add(vm); extra.push(vm);
      } else {
        // casco da strada (18/12/2026): allungato e affusolato dietro, bordo alto sulla fronte e basso sulla nuca, prese d'aria dalla fronte alla coda
        const vc = document.createElement('canvas'); vc.width = 256; vc.height = 256; const c = vc.getContext('2d');
        c.fillStyle = '#17181c'; c.fillRect(0, 0, 256, 256);
        for (let k = 0; k < 6; k++) { const u = 0.2 + k * 0.12, x = u * 256; c.fillStyle = '#040405'; c.beginPath(); c.ellipse(x, 120, 9, 80 - Math.abs(k - 2.5) * 9, 0, 0, Math.PI * 2); c.fill();
          c.strokeStyle = '#33363c'; c.lineWidth = 2; c.stroke(); }
        c.fillStyle = '#2b2e33'; c.fillRect(0, 0, 256, 6); c.fillRect(0, 250, 256, 6);
        const tex = new T.CanvasTexture(vc);
        const zF = fr + 0.018, L = (fr - bk) + 0.055, crown = top + 0.026;
        const g = guscio(zF, L,
          t => t < 0.38 ? (ey + 0.06) + (crown - ey - 0.06) * Math.sin(Math.PI / 2 * t / 0.38) : crown - (crown - (ey + 0.0)) * Math.pow((t - 0.38) / 0.62, 2.4),
          t => t < 0.25 ? ey + 0.042 : (ey + 0.042) - 0.075 * Math.pow((t - 0.25) / 0.75, 1.2),
          t => (hw + 0.017) * (t < 0.3 ? 0.9 + 0.1 * Math.sin(Math.PI / 2 * t / 0.3) : Math.max(0.42, Math.pow(1 - Math.pow((t - 0.3) / 0.7, 2), 0.5))),
          40, 32, 0.04);
        const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.15, side: T.DoubleSide }));
        headBone.add(m); extra.push(m);
        // occhiali a lente a specchio blu
        const gl = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 0.034, 28, 1, true, -0.85, 1.7),
          new T.MeshStandardMaterial({ color: 0x2c5de0, roughness: 0.06, metalness: 0.9, side: T.DoubleSide }));
        gl.scale.set(1, 1.2, 1); gl.position.set(0, ey + 0.002, Math.max(ez + 0.03, TS.naso - 0.01) - 0.11); headBone.add(gl); extra.push(gl);
        // baffi grigi
        const st = new T.Mesh(new T.SphereGeometry(1, 16, 8), new T.MeshStandardMaterial({ color: 0xcfcdc6, roughness: 0.9 }));
        st.scale.set(0.026, 0.0075, 0.012); st.position.set(0, ey - 0.056, TS.naso - 0.028); headBone.add(st); extra.push(st);
      }
    }
    return { obj, mesh, pose, R, torsoLen, lens: { Lth, Lsh, Lua, Lfa }, caschi: extra.length };
  };
})();
