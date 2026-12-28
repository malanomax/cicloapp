/* MALANOMAX CICLOAPP - avatar nuovi: Max, Angelo, Ricky e 10 personaggi di fantasia (24/12/2026).
   Corpo e scheletro: gli stessi di cicloapp-avatar.js (MakeHuman, CC0); la posizione in sella e' quella del bike fit, non cambia.
   Generato da strumenti-prova/avatar-inventati/crea_avatar_nuovi.py: non modificare a mano.
   Due livelli: alta (ombre vere, riflessi) e leggera. Scelta: localStorage rulli.avq = auto | alta | leggera (oppure ?avq= nell'indirizzo).
   Ritorno al vecchio: localStorage rulli.avnuovo = 0 (oppure ?avnuovo=0). */
(function(){
if(!window.THREE)return;
var T=window.THREE,HB0,EL0,CicloMaxAvatar;const POLLICI=[2666, 2667, 2668, 2669, 2670, 2671, 2672, 2673, 2674, 2675, 2676, 2677, 2678, 2679, 2680, 2681, 2682, 2683, 2684, 2685, 2686, 2687, 2688, 2689, 2690, 2691, 2692, 2693, 2694, 2695, 2696, 2697, 2698, 2699, 2700, 2701, 2702, 2703, 2704, 2705, 2706, 2707, 2708, 2709, 2710, 2711, 2712, 2713, 2714, 2715, 2716, 2717, 2718, 2719, 2720, 2721, 2722, 2723, 2724, 2725, 2726, 2727, 2728, 2729, 2730, 2731, 2732, 2733, 2734, 2735, 2736, 2737, 2738, 2739, 2740, 2741, 2742, 2743, 2744, 2745, 2746, 2747, 2748, 2749, 2750, 2751, 2752, 2753, 2754, 2755, 2756, 2757, 2758, 2759, 2760, 2761, 2762, 2763, 2764, 2765, 2766, 2767, 2768, 2769, 2770, 2771, 2772, 2773, 2774, 2775, 2776, 2777, 2778, 2779, 2780, 2781, 2782, 2783, 2784, 2785, 2786, 2787, 3171, 3172, 3192, 3193, 3200, 3201, 3202, 3203, 3210, 3211, 3216, 3217, 3231, 3236, 3568, 3583, 3584, 3585, 3586, 3587, 3588, 3589, 3590, 3591, 3592, 3593, 3594, 3595, 3596, 3597, 3598, 3599, 3600, 3601, 3602, 3603, 3604, 3605, 3606, 3607, 3608, 3609, 3610, 3611, 3612, 3613, 3614, 3615, 3616, 3617, 3618, 3619, 3620, 3621, 3622, 3623, 3624, 3625, 3626, 3627, 3628, 3629, 3630, 3631, 3632, 3633, 3634, 3635, 3636, 3637, 3638, 3639, 3640, 3641, 3642, 3643, 3644, 3645, 3674, 3678, 3823, 3825, 3826, 3834, 3835, 9334, 9335, 9336, 9337, 9338, 9339, 9340, 9341, 9342, 9343, 9344, 9345, 9346, 9347, 9348, 9349, 9350, 9351, 9352, 9353, 9354, 9355, 9356, 9357, 9358, 9359, 9360, 9361, 9362, 9363, 9364, 9365, 9366, 9367, 9368, 9369, 9370, 9371, 9372, 9373, 9374, 9375, 9376, 9377, 9378, 9379, 9380, 9381, 9382, 9383, 9384, 9385, 9386, 9387, 9388, 9389, 9390, 9391, 9392, 9393, 9394, 9395, 9396, 9397, 9398, 9399, 9400, 9401, 9402, 9403, 9404, 9405, 9406, 9407, 9408, 9409, 9410, 9411, 9412, 9413, 9414, 9415, 9416, 9417, 9418, 9419, 9420, 9421, 9422, 9423, 9424, 9425, 9426, 9427, 9428, 9429, 9430, 9431, 9432, 9433, 9434, 9435, 9436, 9437, 9438, 9439, 9440, 9441, 9442, 9443, 9444, 9445, 9446, 9447, 9448, 9449, 9450, 9451, 9452, 9453, 9454, 9455, 9839, 9840, 9860, 9861, 9868, 9869, 9870, 9871, 9878, 9879, 9884, 9885, 9899, 9904, 10236, 10251, 10252, 10253, 10254, 10255, 10256, 10257, 10258, 10259, 10260, 10261, 10262, 10263, 10264, 10265, 10266, 10267, 10268, 10269, 10270, 10271, 10272, 10273, 10274, 10275, 10276, 10277, 10278, 10279, 10280, 10281, 10282, 10283, 10284, 10285, 10286, 10287, 10288, 10289, 10290, 10291, 10292, 10293, 10294, 10295, 10296, 10297, 10298, 10299, 10300, 10301, 10302, 10303, 10304, 10305, 10306, 10307, 10308, 10309, 10310, 10311, 10312, 10313, 10342, 10346, 10489, 10491, 10492, 10500, 10501];
/* MALANOMAX CICLOAPP – avatar con corpo vero (18/12/2026)
   Corpo: MakeHuman base mesh e scheletro (CC0), costruito con le misure del bike fit (immagini/avatar-max.glb, avatar-papa.glb).
   Il corpo segue i punti che calcola già la pedalata (anca, pedali, spalle, mani, testa): bacino sulla sella, gambe con IK a due ossa
   sui pedali, busto verso le spalle, braccia con IK verso le mani, testa che guarda avanti.
   Spazio della pedalata: x a destra, y in alto, z indietro (avanti = -z). Il modello MakeHuman guarda +z: lo giro di 180°.
   Uso: const R = CicloAvatar(THREE, gltf); gruppo.add(R.obj); a ogni fotogramma R.pose({hip, sho, head, hands:[L,R], ankles:[L,R], toes:[L,R]}). */
(function () {
  CicloMaxAvatar = function (T, gltf, casco) {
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
        const s = i ? 'R' : 'L', S = sh[i], bend = Array.isArray(P.elbowBend) ? P.elbowBend[i] : (P.elbowBend || V(0, -1, 0.35));
        let r = ik(S, P.hands[i], Lua, Lfa, bend);
        for (let n = 0; n < 2; n++) { // polso arretrato lungo l'avambraccio: sul manubrio ci sta il palmo, non il polso
          const fa = r.end.clone().sub(r.mid).normalize(); r = ik(S, P.hands[i].clone().addScaledVector(fa, -TUN.polso), Lua, Lfa, bend); }
        put('uarm.' + s, S, r.mid.clone().sub(S)); put('farm.' + s, r.mid, r.end.clone().sub(r.mid));
        const hDir = (P.handDir || r.end.clone().sub(r.mid)).clone().normalize();
        let qh = put('hand.' + s, r.end, hDir);
        const MN = P.mano, setQ = (k, pA, q) => { const b = B[k] || B[k.replace('.', '')]; b.position.copy(pA.clone().applyQuaternion(qYi)); b.quaternion.copy(qYi.clone().multiply(q).multiply(qY)); };
        if (MN) { qh = new T.Quaternion().setFromAxisAngle(hDir, (i ? -1 : 1) * MN.giro).multiply(qh); setQ('hand.' + s, r.end, qh); }
        if (qh && B['dita' + s]) {
          const kn = r.end.clone().addScaledVector(hDir, len('hand.' + s)), axw = LAT.clone().applyQuaternion(qh).normalize();
          if (MN) setQ('dita.' + s, kn, new T.Quaternion().setFromAxisAngle(axw, -MN.chiudi).multiply(qh));
          else put('dita.' + s, kn, hDir.clone().applyAxisAngle(axw, -1.75));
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

var DET=1,SUB=2,OMBRE=2048;const qq=n=>Math.max(6,Math.round(n*DET));

const col=h=>new T.Color(h).convertSRGBToLinear();
function subdivide(g){const P=g.attributes.position,JJ=g.attributes.skinIndex,WW=g.attributes.skinWeight,I=g.index.array,n=P.count;const p=[...P.array],j=[...JJ.array],w=[...WW.array],m=new Map(),out=new Uint32Array(I.length*4);let c=n,o=0;
  const mid=(a,b)=>{const k=a<b?a*4e6+b:b*4e6+a;if(m.has(k))return m.get(k);for(let i=0;i<3;i++)p.push((p[a*3+i]+p[b*3+i])/2);const q={};for(const v of[a,b])for(let i=0;i<4;i++){const x=j[v*4+i];q[x]=(q[x]||0)+w[v*4+i]/2;}const e=Object.entries(q).sort((x,y)=>y[1]-x[1]).slice(0,4);const s=e.reduce((t,x)=>t+x[1],0);for(let i=0;i<4;i++){j.push(e[i]?+e[i][0]:0);w.push(e[i]?e[i][1]/s:0);}m.set(k,c);return c++;};
  for(let i=0;i<I.length;i+=3){const[a,b,d]=[I[i],I[i+1],I[i+2]],x=mid(a,b),y=mid(b,d),z=mid(d,a);out.set([a,x,z,x,b,y,z,y,d,x,y,z],o);o+=12;}
  const r=new T.BufferGeometry();r.setAttribute('position',new T.Float32BufferAttribute(p,3));r.setAttribute('skinIndex',new T.Uint16BufferAttribute(j,4));r.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));r.setIndex(new T.BufferAttribute(out,1));return r;}
function liscia(g,NM){const p=g.attributes.position,I=g.index.array,n=p.count,J=g.attributes.skinIndex,ok=new Float32Array(n);for(let i=0;i<n;i++)ok[i]=/head|foot/.test(NM[J.getX(i)])?(NM[J.getX(i)]==='head'&&p.getZ(i)<.1?.6:0):1;
  const E=[];for(let i=0;i<I.length;i+=3)E.push(I[i],I[i+1],I[i+1],I[i+2],I[i+2],I[i]);const d=new Float32Array(n);for(const v of E)d[v]++;let a=p.array;
  for(let k=0;k<24;k++){const f=k%2?-.53:.5,s=new Float32Array(n*3);for(let e=0;e<E.length;e+=2){const u=E[e]*3,v=E[e+1]*3;for(let q=0;q<3;q++){s[u+q]+=a[v+q];s[v+q]+=a[u+q];}}for(let i=0;i<n;i++)if(ok[i])for(let q=0;q<3;q++)a[i*3+q]+=ok[i]*f*(s[i*3+q]/d[i]-a[i*3+q]);}
  const m=new Float32Array(n);for(let i=0;i<n;i++)if(NM[J.getX(i)]==='head'){const x=Math.abs(a[i*3]),y=a[i*3+1]-HB0[1],z=a[i*3+2]-HB0[2],de=Math.hypot(x-EL0[0],y-EL0[1]);const c=(v,p,q)=>Math.min(1,Math.max(0,(v-p)/(q-p)));m[i]=c(de,.022,.03)*(1-c(x,.066,.073)*(z<.06?1:0))*(y<EL0[1]+.02&&y>-.062&&z>.09?c(x,.028,.036):1);}
  for(let k=0;k<30;k++){const s=new Float32Array(n*3);for(let e=0;e<E.length;e+=2){const u=E[e]*3,v=E[e+1]*3;if(!m[E[e]]&&!m[E[e+1]])continue;for(let q=0;q<3;q++){s[u+q]+=a[v+q];s[v+q]+=a[u+q];}}for(let i=0;i<n;i++)if(m[i])for(let q=0;q<3;q++)a[i*3+q]+=.5*m[i]*(s[i*3+q]/d[i]-a[i*3+q]);}
  return g;}
function dita(g,NM,OS){const V=(x,y,z)=>new T.Vector3(x,y,z);const p=g.attributes.position,J=g.attributes.skinIndex,W=g.attributes.skinWeight;for(const s of['L','R']){const k=NM.indexOf('dita.'+s),a=V(...OS['dita.'+s].testa),b=V(...OS['dita.'+s].coda),d=b.clone().sub(a),L=d.length();d.normalize();const ax=V(-1,0,0);ax.addScaledVector(d,-ax.dot(d)).normalize();
  for(let i=0;i<p.count;i++){let w=0;for(let q=0;q<4;q++)if(J.array[i*4+q]===k)w+=W.array[i*4+q];if(w<.5)continue;const v=V(p.getX(i),p.getY(i),p.getZ(i));{const q=v.clone().sub(a),l=q.dot(ax),t=Math.max(0,q.dot(d)/L);v.addScaledVector(ax,-l*.20*Math.min(1,t));}
   for(const[t0,an]of[[.72,CURL[1]],[.36,CURL[0]]]){const t=v.clone().sub(a).dot(d)/L,f=Math.min(1,Math.max(0,(t-t0+.07)/.14));if(!f)continue;const c=a.clone().addScaledVector(d,t0*L);c.x+=0;const q=v.clone().sub(c);const lat=ax.clone().multiplyScalar(q.dot(ax));q.sub(lat).applyAxisAngle(ax,-an*f).add(lat);v.copy(c).add(q);}
   p.setXYZ(i,v.x,v.y,v.z);}}}
const CURL=[1.25,.8];
function decalOld(yT){const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');g.clearRect(0,0,1024,512); // metà sinistra: petto; destra: schiena
  const gol='#b9892a',alloro=(x,y,s)=>{g.save();g.translate(x,y);g.scale(s,s);g.strokeStyle=gol;g.fillStyle=gol;g.lineWidth=5;for(const k of[-1,1]){g.beginPath();g.arc(0,0,80,Math.PI/2,Math.PI/2+k*2.45,k<0);g.stroke();for(let i=0;i<8;i++){const a=Math.PI/2+k*(.25+i*.3);for(const q of[-1,1]){g.save();g.translate(Math.cos(a)*80,Math.sin(a)*80);g.rotate(a+k*Math.PI/2+q*.6);g.beginPath();g.ellipse(17,0,19,8,0,0,7);g.fill();g.restore();}}}g.restore();};
  const mondo=(x,y,s)=>{g.save();g.translate(x,y);g.scale(s,s);g.strokeStyle='#1f3f8f';g.lineWidth=7;for(const r of[80,38]){g.beginPath();g.ellipse(0,0,r,80,0,0,7);g.stroke();}g.beginPath();g.moveTo(-80,0);g.lineTo(80,0);g.moveTo(0,-80);g.lineTo(0,80);g.moveTo(-68,-42);g.lineTo(68,-42);g.moveTo(-68,42);g.lineTo(68,42);g.stroke();g.restore();};
  if(who==='tommaso'){alloro(256,165,.61);alloro(768,150,.97);}
  if(who==='remo'){mondo(256,103,.38);g.fillStyle='#1b2440';g.font='italic 900 100px "Liberation Sans",Arial';g.textAlign='center';g.fillText('TT',765,yT);}
  if(who!=='remo'){g.fillStyle=who==='taddeo'?'#c9a400':'#d8d6cf';g.fillRect(254,60,4,452);}
  const t=new T.CanvasTexture(c);t.encoding=T.LinearEncoding;t.anisotropy=DET<.3?1:8;return t;}

// pesi piu' morbidi attorno a spalle e anche: spalle tonde invece che squadrate
function pesi(g,NM,it){const J=g.attributes.skinIndex,W=g.attributes.skinWeight,I=g.index.array,n=J.count,K=NM.length;let w=new Float32Array(n*K);for(let i=0;i<n;i++)for(let q=0;q<4;q++)w[i*K+J.array[i*4+q]]+=W.array[i*4+q];
 const set=NM.map(k=>/uarm|chest|spine|pelvis|neck/.test(k)),ok=new Uint8Array(n);for(let i=0;i<n;i++){let b=0;for(let q=1;q<4;q++)if(W.array[i*4+q]>W.array[i*4+b])b=q;ok[i]=set[J.array[i*4+b]]?1:0;}
 const S=new Set();for(let i=0;i<I.length;i+=3)for(const[a,b]of[[0,1],[1,2],[2,0]]){const u=I[i+a],v=I[i+b];S.add(u<v?u*1e6+v:v*1e6+u);}const E=[...S],d=new Float32Array(n);for(const e of E){d[Math.floor(e/1e6)]++;d[e%1e6]++;}
 for(let t=0;t<it;t++){const s=new Float32Array(n*K);for(const e of E){const u=Math.floor(e/1e6)*K,v=e%1e6*K;for(let q=0;q<K;q++){s[u+q]+=w[v+q];s[v+q]+=w[u+q];}}for(let i=0;i<n;i++)if(ok[i])for(let q=0;q<K;q++)w[i*K+q]+=.6*(s[i*K+q]/d[i]-w[i*K+q]);}
 for(let i=0;i<n;i++){const L=[];for(let q=0;q<K;q++)if(w[i*K+q]>1e-4)L.push([w[i*K+q],q]);L.sort((a,b)=>b[0]-a[0]);L.length=Math.min(4,L.length);const t=L.reduce((x,y)=>x+y[0],0);for(let q=0;q<4;q++){J.array[i*4+q]=L[q]?L[q][1]:0;W.array[i*4+q]=L[q]?L[q][0]/t:0;}}
 return g;}
function schiena(P,yW){const c=document.createElement('canvas');c.width=c.height=2048;const g=c.getContext('2d');g.scale(4,4); // 512 unita' = 0,5 m; origine in alto
 const Y=w=>yW(w);g.lineCap='round';
 if(P.disegno)P.disegno(g,Y);
 // tasche posteriori e cuciture
 const y1=Y(.52),y2=Y(.25);g.strokeStyle=P.cuci;g.lineWidth=1.6;const LN=(...p)=>{g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke();};
 if(P.tasche){LN(166,y1-5,256,y1+3,346,y1-5);LN(166,y1-5,172,y2);LN(226,y1,227,y2);LN(286,y1,285,y2);LN(346,y1-5,340,y2);
  const q=g.createLinearGradient(0,y1,0,y1+16);q.addColorStop(0,'rgba(0,0,0,.34)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.beginPath();g.moveTo(166,y1-5);g.lineTo(256,y1+3);g.lineTo(346,y1-5);g.lineTo(346,y1+12);g.lineTo(166,y1+12);g.fill();
  g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=1.2;LN(166,y1-7,256,y1+1,346,y1-7);}
 g.setLineDash([3,2.4]);g.lineWidth=.8;g.strokeStyle=P.cuci;for(const s of[-1,1]){g.beginPath();g.moveTo(256+s*36,Y(1.18));g.quadraticCurveTo(256+s*70,Y(.95),256+s*132,Y(.8));g.stroke();g.beginPath();g.moveTo(256+s*118,Y(.78));g.quadraticCurveTo(256+s*100,Y(.5),256+s*112,Y(.22));g.stroke();}
 const t=new T.CanvasTexture(c);t.anisotropy=DET<.3?1:8;return t;}
function veste(sk,ex,P){ // P: palette (bande per zona) e disegno
 P.bande.mano=[[P.skin,.955],[P.glove]]; const OS=ex.ossa,NM=Object.keys(OS),h=OS;HB0=OS.head.testa;EL0=ex.occhioL||[.031,.03,.105];
 moncherini(sk.geometry,NM,OS);const ge=liscia((()=>{let g=pesi(sk.geometry,NM,P.pesi);for(let k=0;k<SUB;k++)g=subdivide(g);return g;})(),NM);
 const p0=ge.attributes.position,J=ge.attributes.skinIndex,W=ge.attributes.skinWeight,N=p0.count,cl=new Float32Array(N*3),fu=new Float32Array(N),fr=new Float32Array(N);
 const tt=(k,p)=>{const a=h[k].testa,b=h[k].coda,d=[0,1,2].map(i=>b[i]-a[i]);return[0,1,2].reduce((s,i)=>s+(p[i]-a[i])*d[i],0)/d.reduce((s,x)=>s+x*x,0);};
 const yc=(h.chest.testa[1]+h.chest.coda[1])/2,yp=h.pelvis.testa[1],hb=h.head.testa,eL=EL0;const tmp={};const cc=c=>tmp[c]||(tmp[c]=col(c));
 const xs=Math.abs(h['uarm.L'].testa[0]);
 for(let i=0;i<N;i++){const p=[p0.getX(i),p0.getY(i),p0.getZ(i)];let b=0;for(let q=1;q<4;q++)if(W.array[i*4+q]>W.array[i*4+b])b=q;let k=NM[J.array[i*4+b]];const s=p[0]>0==h['uarm.L'].testa[0]>0?'L':'R';let c=P.skin;
  if(k==='head'){const q=[p[0]-hb[0],p[1]-hb[1],p[2]-hb[2]],ax=Math.abs(q[0]);if(q[2]<.03&&q[1]>-.03&&ax<.079)c=P.hair;else{fr[i]=5;fu[i]=2;}}
  else if(k==='neck'){fu[i]=tt(k,p);fr[i]=5;}
  else if(k.startsWith('uarm')){fu[i]=tt('uarm.'+s,p);fr[i]=1;}else if(k.startsWith('farm')){const u=tt('farm.'+s,p);if(u<.3){fu[i]=tt('uarm.'+s,p);fr[i]=1;}else{fu[i]=u;fr[i]=6;}}
  else if(/hand|dita/.test(k)){fr[i]=6;fu[i]=Math.max(tt('farm.'+s,p),.5);}
  else if(k.startsWith('thigh')){fu[i]=tt('thigh.'+s,p);fr[i]=2;}
  else if(/shin|foot/.test(k)){fu[i]=tt('shin.'+s,p);fr[i]=3;}
  else{fu[i]=(p[1]-yp)/(yc-yp);fr[i]=4;}
  if(fr[i]){const Z=P.bande[[0,'braccio','coscia','tibia','busto','collo','mano'][fr[i]]];c=Z[Z.length-1][0];for(const z of Z)if(z.length>1&&fu[i]<z[1]){c=z[0];break;}}
  const q=cc(c);cl.set([q.r,q.g,q.b],i*3);}
 const A=(n,a,k)=>ge.setAttribute(n,new T.BufferAttribute(a,k));A('color',cl,3);A('aU',fu,1);A('aR',fr,1);A('aB',p0.array.slice(),3);
 const v3=c=>{const q=col(c);return`vec3(${q.r.toFixed(4)},${q.g.toFixed(4)},${q.b.toFixed(4)})`;},band=L=>{let s=v3(L[L.length-1][0]);for(let i=L.length-2;i>=0;i--)s=`mix(${v3(L[i][0])},${s},smoothstep(${L[i][1].toFixed(4)}-e,${L[i][1].toFixed(4)}+e,vU))`;return s;};
 // ombreggiatura morbida al bordo dei tessuti (orlo in rilievo)
 const orlo=(u,w)=>`(1.-.45*smoothstep(${w.toFixed(3)},0.,abs(vU-${u.toFixed(3)})))`;
 const tex=schiena(P,w=>(.2+(yc-(yp+w*(yc-yp)))/.5)*512);tex.encoding=T.LinearEncoding;
 ge.computeVertexNormals();sk.geometry=ge;const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:0,skinning:true,envMapIntensity:P.env||.7});m.extensions={derivatives:true};
 m.onBeforeCompile=s=>{s.uniforms.dec={value:tex};s.uniforms.yc={value:yc};
  s.vertexShader='attribute float aU;attribute float aR;attribute vec3 aB;varying float vU;varying float vR;varying vec3 vB;varying float vF;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvU=aU;vR=aR;vB=aB;vF=normal.z;');
  const B=P.bande;
  s.fragmentShader='uniform sampler2D dec;uniform float yc;varying float vU;varying float vR;varying vec3 vB;varying float vF;float TES;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   TES=0.;float e=max(fwidth(vU)*.7,.0001);bool pu=fwidth(vR)<.0005;
   if(pu&&abs(vR-1.)<.002){diffuseColor.rgb=${band(B.braccio)};TES=1.-step(${P.fine[0]},vU);diffuseColor.rgb*=${orlo(P.fine[0],.012)};}
   else if(pu&&abs(vR-2.)<.002){diffuseColor.rgb=${band(B.coscia)};TES=1.-step(${P.fine[1]},vU);diffuseColor.rgb*=${orlo(P.fine[1],.010)};}
   else if(pu&&abs(vR-3.)<.002){diffuseColor.rgb=${band(B.tibia)};TES=step(${P.fine[2]},vU);diffuseColor.rgb*=${orlo(P.fine[2],.010)};}
   else if(pu&&abs(vR-4.)<.002){diffuseColor.rgb=${P.busto?P.busto.replace(/@(#\w+)@/g,(q,h)=>v3(h)):band(B.busto)};TES=1.;${P.lati2?`diffuseColor.rgb=mix(diffuseColor.rgb,${v3(P.lati2)},smoothstep(${(xs*.66).toFixed(3)},${(xs*.76).toFixed(3)},abs(vB.x))*smoothstep(.2,.3,vU)*(1.-smoothstep(.84,.94,vU)));`:''}${P.lati?`diffuseColor.rgb=mix(diffuseColor.rgb,${v3(P.lati)},smoothstep(${(xs*.62).toFixed(3)},${(xs*.66).toFixed(3)},abs(vB.x))*step(.2,vU)*(1.-smoothstep(.74,.76,vU)));`:''}}
   else if(pu&&abs(vR-5.)<.002){diffuseColor.rgb=${band(B.collo)};TES=1.-step(.36,vU);}
   else if(pu&&abs(vR-6.)<.002){diffuseColor.rgb=${band(P.bande.mano)};TES=step(.955,vU);diffuseColor.rgb*=1.-.4*smoothstep(.02,0.,abs(vU-.955));}
   if(pu&&vF<-.05&&(vR>3.99&&vR<4.01||vR<1.01&&vR>.99&&vU<.12)){vec2 q=vec2(-vB.x,vB.y-yc)/.5;q=vec2(q.x+.5,q.y+.8);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec4 d=texture2D(dec,q);float al=d.a*smoothstep(.05,.2,-vF);diffuseColor.rgb=mix(diffuseColor.rgb,pow(d.rgb/max(d.a,.001)*d.a,vec3(2.2)),al);}}
   if(TES>.5){vec3 z=vB*900.;diffuseColor.rgb*=.965+.035*sin(z.x+z.y)*sin(z.y-z.x);}`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(TES<.5)roughnessFactor=.5;')
   .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );','float fz=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),3.);outgoingLight+=TES*fz*(diffuseColor.rgb*.5+'+(P.velo||'vec3(.02)')+');\ngl_FragColor = vec4( outgoingLight, diffuseColor.a );');};
 sk.material=m;return{NM,h,ge};}
// scarpe vere: tomaia, suola, tallone, rotori
function scarpe(ge,NM,h,S){const JI=ge.attributes.skinIndex,SW=ge.attributes.skinWeight,P=ge.attributes.position,N=P.count;return['L','R'].map(s=>{const k=NM.indexOf('foot.'+s),o=h['foot.'+s].testa,B=[];for(let i=0;i<N;i++){let b=0;for(let q=1;q<4;q++)if(SW.array[i*4+q]>SW.array[i*4+b])b=q;if(JI.array[i*4+b]===k)B.push([P.getX(i)-o[0],P.getY(i)-o[1],P.getZ(i)-o[2]]);}
  const z0=Math.min(...B.map(b=>b[2])),z1=Math.max(...B.map(b=>b[2])),y0=Math.min(...B.map(b=>b[1])),NZ=qq(70),NA=qq(56),pos=[],ix=[],cl=[];const A=col(S.tom),D=col(S.suola),R=col(S.dett);
  for(let i=0;i<=NZ;i++){const u=.5-.5*Math.cos(i/NZ*Math.PI),z=z0-.012+(z1-z0+.026)*u,zz=Math.min(z1-.02,Math.max(z0+.02,z)),Q=B.filter(b=>Math.abs(b[2]-zz)<.012);let a=Math.min(...Q.map(b=>b[0])),b=Math.max(...Q.map(b=>b[0])),y1=Math.min(.012,Math.max(...Q.map(b=>b[1])));
   const e=Math.pow(Math.max(0,1-Math.pow(Math.abs(u-.5)*2,7)),.5),cx=(a+b)/2,w=((b-a)/2+.004)*e,hh=(y1-y0+.014)*(.35+.65*e)*(e>0?1:0);
   for(let j=0;j<NA;j++){const q=j/NA*2*Math.PI,c=Math.cos(q),n=Math.sin(q),hf=(y1-y0+.014),y=y0-.004+hf*(.42+(.5+.5*Math.sign(n)*Math.pow(Math.abs(n),.8)-.42)*(.12+.88*e)*(e>0?1:0));const f=(y-y0+.004);pos.push(cx+w*Math.sign(c)*Math.pow(Math.abs(c),.75)*(f<.012?1.05:1),y,z);
    let k=f<.013?D:(u<.13&&f<.05&&f>.02)?R:(Math.abs(u-.52)<.018||Math.abs(u-.36)<.018)&&f>.035?R:A;cl.push(k.r,k.g,k.b);}}
  for(let i=0;i<NZ;i++)for(let j=0;j<NA;j++){const a=i*NA+j,b=i*NA+(j+1)%NA;ix.push(a,b,a+NA,b,b+NA,a+NA);}
  const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(pos,3));q.setAttribute('color',new T.Float32BufferAttribute(cl,3));q.setIndex(ix);q.computeVertexNormals();
  const m=new T.Mesh(q,new T.MeshStandardMaterial({vertexColors:true,roughness:.3,metalness:.05,side:2,envMapIntensity:.8}));
  const X=(g,mt,x,y,z)=>{const o=new T.Mesh(g,mt);o.position.set(x,y,z);m.add(o);return o;},mm=(c,r,t)=>new T.MeshStandardMaterial({color:col(c),roughness:r,metalness:t});
  X(new T.BoxGeometry(.04,.012,.06),mm(0x222326,.5,.2),0,y0-.009,z0+(z1-z0)*.70); // tacchetta
  for(const z of[.34,.52]){const r=X(new T.CylinderGeometry(.0095,.0105,.007,18),mm(0xa9afb3,.3,.7),0,y0+.082-(z-.34)*.13,z0+(z1-z0)*z);r.rotation.x=.4;}
  return{s,m,y0,z0,z1};});}
function luci(rd,sc,K,R){ // luce come sulla strada: sole con ombre vere, cielo, riflessi
 rd.outputEncoding=T.sRGBEncoding;rd.shadowMap.enabled=OMBRE>0;rd.shadowMap.type=T.PCFSoftShadowMap;
 const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d'),q=g.createLinearGradient(0,0,0,128);q.addColorStop(0,'#7fb0ee');q.addColorStop(.46,'#e6eef6');q.addColorStop(.52,'#7c8074');q.addColorStop(1,'#3b3d40');g.fillStyle=q;g.fillRect(0,0,256,128);const r=g.createRadialGradient(150,34,2,150,34,34);r.addColorStop(0,'#fff');r.addColorStop(1,'rgba(255,250,235,0)');g.fillStyle=r;g.fillRect(100,0,110,80);
 if(OMBRE>0){const t=new T.CanvasTexture(c);t.mapping=T.EquirectangularReflectionMapping;t.encoding=T.sRGBEncoding;const p=new T.PMREMGenerator(rd);sc.environment=p.fromEquirectangular(t).texture;}else sc.add(new T.HemisphereLight(0xdfeaf8,0x4a4c48,.95));
 const s=new T.DirectionalLight(0xfff0da,1.55);s.position.set(-2.4,4.4,2.6);s.castShadow=OMBRE>0;s.shadow.mapSize.set(OMBRE||16,OMBRE||16);Object.assign(s.shadow.camera,{left:-1.5,right:1.5,top:1.8,bottom:-1.5,near:.5,far:10});s.shadow.bias=-.0005;s.shadow.normalBias=.016;s.shadow.radius=4;sc.add(s);sc.add(s.target);
 const f=new T.DirectionalLight(0xbcd6ff,.55);f.position.set(3,2,-3);sc.add(f);
 const y=K||0;if(OMBRE>0){const fl=new T.Mesh(new T.PlaneGeometry(30,30),new T.ShadowMaterial({opacity:.42}));fl.rotation.x=-Math.PI/2;fl.position.y=y+.001;fl.receiveShadow=true;sc.add(fl);}
 const cv=document.createElement('canvas');cv.width=cv.height=128;const a=cv.getContext('2d'),b=a.createRadialGradient(64,64,2,64,64,62);b.addColorStop(0,'rgba(0,0,0,.62)');b.addColorStop(.5,'rgba(0,0,0,.28)');b.addColorStop(1,'rgba(0,0,0,0)');a.fillStyle=b;a.fillRect(0,0,128,128);
 const o=new T.Mesh(new T.PlaneGeometry(.34,2.0),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false}));o.rotation.x=-Math.PI/2;o.position.set(0,y+.003,-.09);(R||sc).add(o);return s;}
function faro(par,p){const g=new T.Group();g.position.copy(p);const a=new T.Mesh(new T.BoxGeometry(.03,.055,.018),new T.MeshStandardMaterial({color:0x111214,roughness:.4}));const b=new T.Mesh(new T.BoxGeometry(.024,.044,.008),new T.MeshStandardMaterial({color:0x300000,emissive:0xe00802,emissiveIntensity:1,roughness:.2}));b.position.z=.011;g.add(a,b);par.add(g);return b;}
// ---- dettagli bici: sella vera, cambio, deragliatore ----
const VV=(x,y,z)=>new T.Vector3(x,y,z),mat=(c,r,m)=>new T.MeshStandardMaterial({color:col(c),roughness:r,metalness:DET<.5?(m||0)*.25:(m||0),side:2});
function lancia(par,L,m){const NA=qq(28),NZ=qq(36),pos=[],ix=[],sm=(a,b,t)=>{t=t*t*(3-2*t);return a+(b-a)*t;};const at=u=>{const x=u*(L.length-1),i=Math.min(L.length-2,Math.floor(x)),t=x-i;return L[i].map((v,k)=>v+(L[i+1][k]-v)*(k?sm(0,1,t):t));};
 for(let i=0;i<=NZ;i++){const u=i/NZ,[z,x0,x1,y,h]=at(u),e=Math.pow(Math.max(0,1-Math.pow(Math.abs(2*u-1),9)),.5),cx=(x0+x1)/2,w=Math.abs(x1-x0)/2*(.25+.75*e);
  for(let j=0;j<NA;j++){const a=j/NA*2*Math.PI,c=Math.cos(a),s=Math.sin(a),x=cx+w*Math.sign(c)*Math.pow(Math.abs(c),.7);let yy=y+h/2*(.2+.8*e)*Math.sign(s)*Math.pow(Math.abs(s),.65);yy-=.014*Math.pow(x/.066,2);pos.push(x,yy,z);}}
 for(let i=0;i<NZ;i++)for(let j=0;j<NA;j++){const a=i*NA+j,b=i*NA+(j+1)%NA;ix.push(a,b,a+NA,b,b+NA,a+NA);}
 for(const r of[0,NZ]){const c=pos.length/3;let x=0,y=0;for(let j=0;j<NA;j++){x+=pos[(r*NA+j)*3]/NA;y+=pos[(r*NA+j)*3+1]/NA;}pos.push(x,y,pos[r*NA*3+2]);for(let j=0;j<NA;j++)ix.push(c,r*NA+j,r*NA+(j+1)%NA);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();const o=new T.Mesh(g,m);par.add(o);return o;}
function filo(par,P,r,m){const o=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(P),qq(36),r,qq(10),false),m);par.add(o);return o;}
function sella(par,p,tri){const g=new T.Group();g.position.copy(p);par.add(g);const a=mat(0x1a1b1e,.62),b=mat(0x0c0d0e,.4),ac=mat(0xaeb4b8,.3,.8);
 for(const s of[-1,1]){ // stazioni: z, bordo interno, bordo esterno, quota, spessore
  if(tri){lancia(g,[[-.125,.012*s,.036*s,-.004,.024],[-.07,.0115*s,.040*s,.002,.030],[-.01,.010*s,.045*s,.003,.032],[.05,.007*s,.058*s,.004,.034],[.10,.004*s,.067*s,.009,.034],[.132,.004*s,.058*s,.014,.022]],a);
   lancia(g,[[-.118,.014*s,.034*s,-.018,.010],[-.01,.012*s,.043*s,-.013,.012],[.07,.004*s,.060*s,-.012,.013],[.125,.002*s,.052*s,-.004,.012]],b);}
  else{lancia(g,[[-.145,-.002*s,.017*s,-.004,.022],[-.08,.003*s,.020*s,.001,.024],[-.02,.004*s,.030*s,.002,.024],[.04,.004*s,.056*s,.004,.024],[.085,.002*s,.069*s,.009,.022],[.112,-.002*s,.050*s,.012,.016]],a);
   lancia(g,[[-.14,-.002*s,.015*s,-.013,.008],[-.02,-.002*s,.026*s,-.009,.009],[.05,-.002*s,.054*s,-.007,.010],[.105,-.002*s,.045*s,.002,.008]],b);}
  filo(g,[VV(.012*s,-.018,-.10),VV(.021*s,-.040,-.045),VV(.022*s,-.042,.03),VV(.034*s,-.012,.095)],.0036,ac);}
 const k=new T.Mesh(new T.BoxGeometry(.052,.016,.04),b);k.position.set(0,-.044,-.005);g.add(k);return g;}
function cambio(par,x,ar,rc,cr,cat){ // x laterale, asse ruota, raggio pignoni, corona{y,z,r}, materiale catena
 const N=mat(0x17181a,.35,.4),A=mat(0x8f969a,.3,.8),P=(y,z,dx)=>VV(x+(dx||0),ar.y+y,ar.z+z),box=(w,h,d,m,p,rx)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.copy(p);o.rotation.x=rx||0;par.add(o);return o;};
 const S=VV(x,ar.y-.066,ar.z+.012),I=VV(x-.002,ar.y-.128,ar.z-.022),as=(a,b,w,d,m)=>{const L=b.clone().sub(a),o=new T.Mesh(new T.BoxGeometry(w,L.length(),d),m);o.position.copy(a).addScaledVector(L,.5);o.quaternion.setFromUnitVectors(VV(0,1,0),L.normalize());par.add(o);return o;};
 as(P(-.006,.004,.012),P(-.038,.022,.022),.010,.018,N);            // forcellino e snodo alto
 as(P(-.034,.024,.026),P(-.068,.010,.018),.020,.030,N);            // corpo (parallelogramma con motorino)
 as(P(-.034,.036,.022),P(-.070,.026,.012),.012,.014,A);
 for(const q of[-1,1])as(S.clone().add(VV(q*.0075,.012,.003)),I.clone().add(VV(q*.0075,-.012,-.005)),.0024,.020,q>0?N:A); // gabbia
 for(const c of[S,I]){const w=new T.Mesh(new T.CylinderGeometry(.0165,.0165,.005,12),mat(0x2a2c2f,.5,.2));w.rotation.z=Math.PI/2;w.position.copy(c);par.add(w);const v=new T.Mesh(new T.CylinderGeometry(.005,.005,.019,12),A);v.rotation.z=Math.PI/2;v.position.copy(c);par.add(v);
  for(let k=0;k<(DET<.3?0:11);k++){const t=new T.Mesh(new T.BoxGeometry(.003,.006,.0045),A);const a=k/11*2*Math.PI;t.position.set(c.x,c.y+.0175*Math.cos(a),c.z+.0175*Math.sin(a));t.rotation.x=a;par.add(t);}}
 (cat.map?catena:(a,b,c)=>filo(a,b,.0036,c))(par,[VV(x,ar.y-rc*.55,ar.z+rc*.83),VV(x,ar.y-rc*.98,ar.z+.012+rc*.1),VV(x,S.y+.012,S.z-.014),VV(x,S.y-.010,S.z-.016),VV(x,(S.y+I.y)/2,(S.z+I.z)/2),VV(x,I.y+.006,I.z+.018),VV(x,I.y-.015,I.z+.008),VV(x,I.y-.0175,I.z-.006)],cat);
 if(cat.map)catena(par,[VV(x,I.y-.0175,I.z-.006),VV(cr.x,cr.y-cr.r,cr.z)],cat);else as(VV(x,I.y-.0175,I.z-.006),VV(cr.x,cr.y-cr.r,cr.z),.005,.007,cat);}
// ==== v3: Superslice ricalcata dalla foto, ruote, pignoni, corona, mani ====
const PX=(x,y)=>[(435-x)/571,.32+(610-y)/575]; // pixel della foto -> z,y (metri)
// solido fra due bordi (visti di lato): stazioni [zA,yA,zB,yB,larghezza,xcentro]
function foglio(par,S,m,o){o=o||{};const NA=DET<.3?10:qq(32),NZ=Math.max(S.length*2,Math.round(S.length*9*DET)),pos=[],uv=[],ix=[],n=S.length;const cr=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
 const at=u=>{const x=u*(n-1),i=Math.min(n-2,Math.floor(x)),t=x-i,g=k=>S[Math.max(0,Math.min(n-1,k))];return S[0].map((_,k)=>cr(g(i-1)[k],g(i)[k],g(i+1)[k],g(i+2)[k],t));};
 for(let i=0;i<=NZ;i++){const[zA,yA,zB,yB,w,xc]=at(i/NZ);for(let j=0;j<NA;j++){const a=j/NA*2*Math.PI,c=Math.cos(a),s=Math.sin(a),v=.5+.5*Math.sign(c)*Math.pow(Math.abs(c),.9),x=(xc||0)+w/2*Math.sign(s)*Math.pow(Math.abs(s),o.q||.72);const z=zA+(zB-zA)*v,y=yA+(yB-yA)*v;pos.push(x,y,z);uv.push(z*2.6+x*.8,y*2.6);}}
 for(let i=0;i<NZ;i++)for(let j=0;j<NA;j++){const a=i*NA+j,b=i*NA+(j+1)%NA;ix.push(a,b,a+NA,b,b+NA,a+NA);}
 for(const r of[0,NZ]){const c=pos.length/3;let p=[0,0,0];for(let j=0;j<NA;j++)for(let k=0;k<3;k++)p[k]+=pos[(r*NA+j)*3+k]/NA;pos.push(...p);uv.push(p[2]*2.6,p[1]*2.6);for(let j=0;j<NA;j++)ix.push(c,r*NA+j,r*NA+(j+1)%NA);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();const q=new T.Mesh(g,m);par.add(q);return q;}
const E2=(a,b,w,x)=>[...PX(...a),...PX(...b),w,x||0];
function mimetico(){const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');g.fillStyle='#0c0d0e';g.fillRect(0,0,1024,1024);let r=23;const R=()=>(r=(r*9301+49297)%233280)/233280,C=['#c4d23a','#c4d23a','#cfd96a','#dcdcc4','#b59ac6','#8f9c86','#a29b92','#c9bfd0','#6f7f3a'];
 for(let row=0;row<30;row++){let x=-R()*200;const y=row*34.13;while(x<1024){const w=70+R()*150,h=13+R()*13,k=18+R()*30,yy=y+R()*12-6;g.fillStyle=C[R()*C.length|0];for(const d of[0,-1024,1024])for(const e of[0,-1024,1024]){g.beginPath();g.moveTo(x+d,yy+h*.75+e);g.lineTo(x+k+d,yy+e);g.lineTo(x+w+d,yy+h*.2+e);g.lineTo(x+w-k+d,yy+h+e);g.fill();}x+=w+8+R()*46;}}
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;t.anisotropy=DET<.3?1:8;return t;}
function dente(n,ro,ri,th,m){if(DET<.3){const g=new T.RingGeometry(ri,ro-.002,28);g.rotateY(Math.PI/2);return new T.Mesh(g,m);}const s=new T.Shape(),h=.0052;for(let i=0;i<n;i++){const a=i/n*2*Math.PI,d=2*Math.PI/n;const P=(q,r)=>[Math.cos(a+q*d)*r,Math.sin(a+q*d)*r];i?s.lineTo(...P(0,ro-h)):s.moveTo(...P(0,ro-h));s.lineTo(...P(.28,ro));s.lineTo(...P(.5,ro));s.lineTo(...P(.78,ro-h));}const k=new T.Path();k.absarc(0,0,ri,0,2*Math.PI);s.holes.push(k);const g=new T.ExtrudeGeometry(s,{depth:th,bevelEnabled:false,curveSegments:24});g.rotateY(Math.PI/2);return new T.Mesh(g,m);}
function pignoni(par,ar,x0,x1){const G=new T.Group();G.position.copy(ar);par.add(G);const T1=DET<.3?[34,27,21,16,11]:[34,30,27,24,21,19,17,15,13,12,11];T1.forEach((n,i)=>{const m=dente(n,n*.00202+.002,n*.00202-.0085>.012?n*.00202-.0095:.011,.0016,mat(i%2?0x9ba1a5:0xb9bfc2,.3,.85));m.position.x=x0+(x1-x0)*i/(T1.length-1);G.add(m);});
 const b=new T.Mesh(new T.CylinderGeometry(.018,.036,x1-x0,28),mat(0x24262a,.5,.4));b.rotation.z=-Math.PI/2;b.position.x=(x0+x1)/2;G.add(b);const l=new T.Mesh(new T.CylinderGeometry(.0165,.0165,.004,24),mat(0x3a3d41,.35,.6));l.rotation.z=Math.PI/2;l.position.x=x1+.004;G.add(l);return G;}
function matCat(){const c=document.createElement('canvas');c.width=64;c.height=16;const g=c.getContext('2d');g.fillStyle='#8d9498';g.fillRect(0,0,64,16);g.fillStyle='#1c1e20';g.fillRect(27,3,10,10);g.fillRect(0,0,5,16);g.fillStyle='#c5cbce';g.fillRect(12,5,6,6);g.fillRect(46,5,6,6);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.encoding=T.sRGBEncoding;return t;}
function catena(par,P,m){let L=0;for(let i=1;i<P.length;i++)L+=P[i].distanceTo(P[i-1]);const N=Math.max(2,P.length*(P.length>2?8:1)),cv=P.length>2?new T.CatmullRomCurve3(P):new T.LineCurve3(P[0],P[1]);const pos=[],uv=[],ix=[];
 for(let i=0;i<=N;i++){const u=i/N,p=cv.getPointAt(u),t=cv.getTangentAt(u),n=VV(0,-t.z,t.y).normalize();for(const[a,b,v]of[[-.0032,-.0048,0],[.0032,-.0048,.0],[.0032,.0048,1],[-.0032,.0048,1]]){const q=p.clone().addScaledVector(n,b);pos.push(q.x+a,q.y,q.z);uv.push(u*L/.0254,v);}}
 for(let i=0;i<N;i++)for(let j=0;j<4;j++){const a=i*4+j,b=i*4+(j+1)%4;ix.push(a,b,a+4,b,b+4,a+4);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();const o=new T.Mesh(g,m);par.add(o);return o;}
function ruota(par,c,R,prof,ns){const Q=new T.Group();Q.position.copy(c);par.add(Q);const A=(g,m)=>{const o=new T.Mesh(g,m);Q.add(o);return o;},tr=.0135,ro=R-2*tr+.005,ri=ro-prof;
 const ty=A(new T.TorusGeometry(R-tr,tr,qq(18),Math.max(DET<.3?36:48,qq(110))),mat(0x1b1c1e,.8));ty.rotation.y=Math.PI/2;
 // cerchio: profilo a V arrotondata, tornito
 const P=[];const NP=DET<.3?4:qq(22);for(let i=0;i<=NP;i++){const u=i/NP;P.push(new T.Vector2(ro-prof*u,.0135*Math.pow(Math.max(0,1-Math.pow(u,2.6)),.5)));}for(let i=NP;i>=0;i--){const u=i/NP;P.push(new T.Vector2(ro-prof*u,-.0135*Math.pow(Math.max(0,1-Math.pow(u,2.6)),.5)));}
 const rm=A(new T.LatheGeometry(P,Math.max(DET<.3?36:48,qq(110))),mat(0x101113,.2,.25));rm.rotation.z=Math.PI/2;
 for(const s of[-1,1]){const l=A(new T.TorusGeometry(ro-.004,.0011,4,Math.max(DET<.3?36:48,qq(110))),mat(0x3b3e42,.4,.4));l.rotation.y=Math.PI/2;l.position.x=s*.0132;}
 const sp=mat(0x8f959a,.35,.7),hb=mat(0x15161a,.3,.4);
 for(let k=0;k<ns;k++){const a=k/ns*2*Math.PI,s=k%2?1:-1,b=a+(k%4<2?.5:-.5),p=VV(s*.026,.020*Math.cos(b),.020*Math.sin(b)),q=VV(0,ri*Math.cos(a),ri*Math.sin(a)),L=q.clone().sub(p),o=A(new T.CylinderGeometry(.0011,.0011,L.length(),DET<.3?3:5,1,true),sp);o.position.copy(p).addScaledVector(L,.5);o.quaternion.setFromUnitVectors(VV(0,1,0),L.normalize());}
 for(const[r,w,x]of[[.013,.092,0],[.022,.006,-.026],[.022,.006,.026]]){const o=A(new T.CylinderGeometry(r,r,w,28),hb);o.rotation.z=Math.PI/2;o.position.x=x;}
 const v=A(new T.CylinderGeometry(.0028,.0028,.03,8),sp);v.position.y=ri-.012;
 // disco forato
 const s=new T.Shape();s.absarc(0,0,.078,0,2*Math.PI);const h=new T.Path();h.absarc(0,0,.060,0,2*Math.PI);s.holes.push(h);for(let k=0;k<(DET<.3?0:24);k++){const a=k/24*2*Math.PI,z=new T.Path();z.absarc(.069*Math.cos(a),.069*Math.sin(a),.0028,0,2*Math.PI);s.holes.push(z);}
 const g=new T.ExtrudeGeometry(s,{depth:.0018,bevelEnabled:false,curveSegments:DET<.3?8:30});g.rotateY(Math.PI/2);const d=A(g,mat(0xb4babd,.3,.85));d.position.x=-.045;
 for(let k=0;k<6;k++){const a=k/6*2*Math.PI,o=A(new T.BoxGeometry(.002,.046,.006),hb);o.position.set(-.044,.04*Math.cos(a),.04*Math.sin(a));o.rotation.x=a+.35;}
 return Q;}
function superslice(par,AX,C0,sad){const N=C0?verni(C0.tel,C0.met):fisico({color:col(0x0d0e10),roughness:.34,metalness:.1,clearcoat:1,clearcoatRoughness:.12,side:2,envMapIntensity:.75}),K=C0?verni(C0.k,C0.met):fisico({map:mimetico(),roughness:.38,clearcoat:1,clearcoatRoughness:.14,side:2,envMapIntensity:.6}),B=mat(0x131416,.55),GR=mat(0x1b1c1f,.85),LI=mat(C0?C0.li:0xc4d23a,.35),KF=C0&&C0.forc!=null?verni(C0.forc,C0.met):K,NS=C0?mat(0x131416,.4,.1):N,ys=sad?sad.y-1.080:0,AL=mat(0xb4babd,.3,.8),W=mat(0xeeeeea,.35);
 const ax=(c,d,w,x,k)=>[c.z-(k||0),c.y-d/2,c.z+(k||0),c.y+d/2,w,x];
 // orizzontale con raccordi, blocco sterzo profondo, obliquo, piantone curvo, pinna
 foglio(par,[E2([366,293],[366,352],.028),E2([378,295],[378,328],.029),E2([396,296],[396,313],.029),E2([450,298],[450,313],.029),E2([560,300],[560,316],.031),E2([616,301],[616,319],.034),E2([636,301],[636,336],.040),E2([654,302],[654,366],.044)],N);
 foglio(par,[E2([640,301],[706,299],.043),E2([638,318],[707,318],.047),E2([641,345],[709,345],.050),E2([646,372],[711,374],.052),E2([660,394],[712,392],.046)],K);
 foglio(par,[E2([652,362],[706,397],.050),E2([628,392],[676,424],.054),E2([590,428],[632,462],.056),E2([530,484],[570,520],.058),E2([478,532],[516,570],.062),E2([445,560],[486,604],.068),E2([420,580],[455,632],.070)],N);
 foglio(par,[E2([346,287],[373,287],.030),E2([346,335],[372,335],.031),E2([345,378],[371,382],.033),E2([350,412],[374,404],.034),E2([362,440],[383,430],.034),E2([376,470],[397,462],.035),E2([385,500],[409,498],.038),E2([389,522],[416,520],.042)],K);
 foglio(par,[E2([388,516],[415,514],.0415),E2([392,545],[428,540],.050),E2([400,580],[450,575],.066),E2([410,632],[462,625],.070)],N);
 foglio(par,[E2([352,362],[352,428],.030),E2([338,378],[340,420],.028),E2([325,389],[327,408],.020),E2([313,393],[314,397],.008)],K);
 {const o=new T.Mesh(new T.CylinderGeometry(.031,.031,.086,36),N);o.rotation.z=Math.PI/2;o.position.set(0,.32,0);par.add(o);}
 for(const s of[-1,1]){
  foglio(par,[E2([350,420],[356,446],.016,.010*s),E2([330,436],[338,454],.014,.024*s),E2([270,487],[279,502],.012,.045*s),[...PX(206,551),...PX(215,569),.012,.055*s],[AX.r.z-.004,AX.r.y+.016,AX.r.z+.004,AX.r.y-.016,.012,.056*s]],N);
  foglio(par,[E2([344,428],[346,431],.0125,.0185*s),E2([270,489],[272,493],.0125,.0455*s),E2([222,530],[224,534],.0125,.0535*s)],LI);
  foglio(par,[E2([405,572],[405,606],.020,.026*s),E2([370,574],[370,600],.017,.036*s),E2([290,572],[290,592],.014,.049*s),[AX.r.z-.01,AX.r.y+.013,AX.r.z-.01,AX.r.y-.013,.012,.056*s],[AX.r.z+.012,AX.r.y+.010,AX.r.z+.012,AX.r.y-.010,.012,.056*s]],N);
  foglio(par,[E2([385,576],[385,581],.0178,.0335*s),E2([300,572.5],[300,577],.0150,.0475*s),E2([245,570],[245,574],.0135,.0545*s)],LI);
  // forcella
  foglio(par,[E2([692,378],[718,376],.030,.012*s),E2([699,396],[728,392],.021,.034*s),E2([712,420],[741,412],.018,.045*s),E2([733,460],[757,452],.016,.049*s),E2([752,498],[772,491],.014,.052*s)],KF);
  foglio(par,[E2([751,496],[771.5,489],.0145,.052*s),E2([765,530],[781,524],.013,.054*s),[AX.f.z+.012,AX.f.y+.006,AX.f.z-.010,AX.f.y+.010,.012,.055*s],[AX.f.z+.010,AX.f.y-.014,AX.f.z-.009,AX.f.y-.014,.011,.055*s]],N);
  // tratti lime sull'obliquo, al posto della scritta
  for(let k=0;k<7;k++){const u=k/6.3,cx=492+u*132,cy=549-u*118;const q=foglio(par,[E2([cx-11,cy-4],[cx+4,cy+11],.004,.0275*s),E2([cx+6-(k%2)*5,cy-20],[cx+20-(k%2)*5,cy-5],.004,.0268*s)],LI);}
  const pz=new T.Mesh(new T.BoxGeometry(.022,.052,.034),B);if(s<0){for(const c of[[AX.f,-.052],[AX.r,-.05]]){const o=pz.clone();o.position.set(-.050,c[0].y+.060,c[0].z+(c[0]===AX.f?.034:-.040));o.rotation.x=c[0]===AX.f?.5:-.6;par.add(o);}}
 }
 // reggisella verticale con anello bianco e morsetto
 {const q=(a,b,w,k)=>{const e=E2(a,b,w);e[1]+=ys*k;e[3]+=ys*k;return e;};foglio(par,[q([349,206],[374,206],.024,1),q([349,250],[373.5,250],.024,.5),E2([348,292],[373,292],.025)],NS);}foglio(par,[E2([347,277],[374.5,277],.027),E2([347,287],[374.5,287],.0275)],W);
 {const o=new T.Mesh(new T.BoxGeometry(.030,.016,.085),B);o.position.set(0,1.032+ys,.145);par.add(o);}
 // borraccia aero sull'obliquo, trama a nido d'ape
 {const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='#1a1c1f';g.fillRect(0,0,128,128);g.strokeStyle='#33373c';g.lineWidth=3;for(let y=0;y<9;y++)for(let x=0;x<9;x++){const X=x*16+(y%2)*8,Y=y*14.2;g.beginPath();for(let k=0;k<7;k++){const a=k*Math.PI/3+Math.PI/6;g.lineTo(X+8*Math.cos(a),Y+8*Math.sin(a));}g.stroke();}const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(4,4);t.encoding=T.sRGBEncoding;
  const m=new T.MeshStandardMaterial({map:t,roughness:.6,side:2});foglio(par,[E2([452,484],[470,523],.034),E2([460,474],[486,518],.046),E2([500,456],[516,491],.050),E2([532,444],[545,468],.046)],m);foglio(par,[E2([533,443],[546,467],.047),E2([549,441],[556,455],.036),E2([554,443],[558,450],.020)],B);
  foglio(par,[E2([470,520],[476,530],.030),E2([520,484],[530,500],.032)],B);}
 // sterzo: colonna, appoggi, manubrio base con corna e leve, prolunghe
 foglio(par,[E2([700,304],[738,304],.046),E2([704,288],[738,288],.040),E2([706,262],[737,262],.038),E2([708,246],[738,248],.042)],N);
 foglio(par,[E2([706,250],[752,250],.150),E2([708,240],[752,241],.170),E2([714,234],[746,236],.150)],B,{q:.35});
 {const y=PX(0,312)[1],z=PX(742,0)[0];const cv=new T.CatmullRomCurve3([VV(-.203,y-.012,z-.02),VV(-.15,y-.006,z+.004),VV(-.06,y,z+.012),VV(.06,y,z+.012),VV(.15,y-.006,z+.004),VV(.203,y-.012,z-.02)]);const o=new T.Mesh(new T.TubeGeometry(cv,50,.013,14,false),N);o.scale.set(1,.62,1.75);o.position.set(0,y*.38,-z*.75);par.add(o);}
 const V3=(p,x)=>{const q=PX(...p);return VV(x,q[1],q[0]);};
 for(const s of[-1,1]){const x=.2*s;filo(par,[V3([752,319],x),V3([790,325],x),V3([830,327],x),V3([868,328],x),V3([890,325],x)],.0125,N);filo(par,[V3([800,326],x),V3([842,328],x),V3([884,327],x)],.0165,GR);
  {const o=new T.Mesh(new T.SphereGeometry(.0168,16,12),GR);o.position.copy(V3([888,326],x));par.add(o);}
  filo(par,[V3([886,334],x),V3([890,346],x),V3([872,356],x),V3([836,367],x)],.0048,AL);
  const a=.074*s,b=.056*s;filo(par,[V3([742,243],a),V3([790,242],a),V3([818,226],a*.95),V3([845,200],b*1.12),V3([866,192],b*1.04),V3([884,186],b),V3([902,167],b),V3([914,153],b)],.0112,N);filo(par,[V3([885,185],b),V3([902,167],b),V3([914,153],b)],.0145,GR);
  {const o=new T.Mesh(new T.CylinderGeometry(.050,.050,.115,24,1,true,-1.15,2.3),mat(0x222428,.8));const g=new T.Group();o.rotation.x=Math.PI/2;g.add(o);g.position.set(.1*s,1.004,-.535);par.add(g);const u=new T.Mesh(new T.CylinderGeometry(.011,.013,.05,14),N);u.position.set(.088*s,.935,-.53);par.add(u);}
 }
}
function corona(par,p,R){const Q=new T.Group();Q.position.copy(p);par.add(Q);const a=dente(52,R,.02,.003,mat(0x24262a,.4,.5));Q.add(a);const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle='#0f1012';g.fillRect(0,0,512,512);for(let i=0;i<64;i++)for(let j=0;j<64;j++){g.fillStyle=(i+j)%2?'#17191c':'#0d0e10';g.fillRect(i*8,j*8,8,8);}g.strokeStyle='#303338';g.lineWidth=5;g.beginPath();g.arc(256,256,238,0,7);g.stroke();g.lineWidth=3;g.beginPath();g.arc(256,256,120,0,7);g.stroke();g.fillStyle='#a5abaf';for(let k=0;k<5;k++){const q=k/5*6.283;g.beginPath();g.arc(256+96*Math.cos(q),256+96*Math.sin(q),8,0,7);g.fill();}
 const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const f=new T.Mesh(new T.CircleGeometry(R-.007,64),fisico({map:t,roughness:.35,clearcoat:.8,clearcoatRoughness:.2}));f.rotation.y=Math.PI/2;f.position.x=.0042;Q.add(f);return Q;}

function moncherini(g,NM,OS){const p=g.attributes.position,J=g.attributes.skinIndex,W=g.attributes.skinWeight,PO=new Set(POLLICI);
 for(const s of['L','R']){const kd=NM.indexOf('dita.'+s),kh=NM.indexOf('hand.'+s),a=VV(...OS['dita.'+s].testa),h=VV(...OS['hand.'+s].testa),d=a.clone().sub(h).normalize(),pol=[];
  for(let i=0;i<p.count;i++){let w=0,wh=0;for(let q=0;q<4;q++){if(J.array[i*4+q]===kd)w+=W.array[i*4+q];if(J.array[i*4+q]===kh)wh+=W.array[i*4+q];}
   const v=VV(p.getX(i),p.getY(i),p.getZ(i));if(PO.has(i)&&wh>.4){pol.push([i,v]);continue;}if(w<.3)continue;const t=v.clone().sub(a).dot(d);if(t<=-.004)continue;const c=a.clone().addScaledVector(d,-.004),r=v.clone().sub(c);r.addScaledVector(d,-r.dot(d));const L=r.length();const k=Math.min(1,.03/Math.max(L,1e-6));v.copy(c).addScaledVector(r,k*.72*Math.exp(-t*14)).addScaledVector(d,.010*(1-Math.exp(-t*40)));p.setXYZ(i,v.x,v.y,v.z);}
  if(pol.length){const m=h.clone().lerp(a,.45);for(const[i,v]of pol){const t=v.clone().sub(h).dot(d);const r=v.clone().sub(m),L=r.length();if(L>.028){v.copy(m).addScaledVector(r,.028/L+.10*(1-.028/L));p.setXYZ(i,v.x,v.y,v.z);}}}}
 return g;}
// pugno chiuso attorno a un tubo: c centro, A asse, u lato del palmo, f verso in cui girano le dita, R raggio del tubo
function pugno(par,c,A,u,f,R,mg,ms,o){o=Object.assign({passo:.0205,giro:4.0,da:-.45,n:4},o||{});const P=(th,r,h)=>c.clone().addScaledVector(u,Math.cos(th)*r).addScaledVector(f,Math.sin(th)*r).addScaledVector(A,h);
 const dito=(h0,h1,t0,t1,r0,rf,taglio)=>{const N=9,pt=[];for(let i=0;i<=N;i++){const q=i/N,th=t0+(t1-t0)*q;pt.push(P(th,R+rf+(r0||0)*Math.pow(1-q,3)+.0012*Math.sin(q*Math.PI*3),h0+(h1-h0)*q));}
  const cv=new T.CatmullRomCurve3(pt),seg=(a,b,m,k)=>{const Z=[];for(let i=0;i<=14;i++)Z.push(cv.getPoint(a+(b-a)*i/14));const g=new T.TubeGeometry(new T.CatmullRomCurve3(Z),DET<.3?10:qq(30),rf*k,DET<.3?6:qq(14),false);const x=new T.Mesh(g,m);par.add(x);for(const e of[a,b]){const y=new T.Mesh(new T.SphereGeometry(rf*k,qq(14),qq(10)),m);y.position.copy(cv.getPoint(e));par.add(y);}};
  if(taglio){seg(0,.48,mg,1.06);seg(.44,1,ms,.94);}else seg(0,1,mg,1);
  for(const q of(DET<.3?[]:[.34,.68])){const y=new T.Mesh(new T.SphereGeometry(rf*1.09,qq(14),qq(10)),taglio&&q>.45?ms:mg);y.position.copy(cv.getPoint(q));par.add(y);}};
 const F=[.0082,.0090,.0092,.0086],G=[-.32,0,.08,-.1];for(let k=0;k<o.n;k++)dito((k-1.5)*o.passo,(k-1.5)*o.passo*.94,o.da,o.da+o.giro+G[k],.007,F[k],o.mezzi);
 dito(o.passo*2.05,o.passo*1.75,o.da-.35,o.da-2.75,.010,.0100,o.mezzi); // pollice
 const b=new T.Mesh(new T.SphereGeometry(1,24,18),mg);b.scale.set(.0165,o.passo*2.25,.026);b.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(u.clone().multiplyScalar(1),A,new T.Vector3().crossVectors(u,A)));b.position.copy(P(o.da-.25,R+.014,0));par.add(b);}

function fisico(o){if(DET>.5)return new T.MeshPhysicalMaterial(o);const p=Object.assign({},o);delete p.clearcoat;delete p.clearcoatRoughness;p.roughness=Math.min(p.roughness,.25);return new T.MeshStandardMaterial(p);}
// unisce i pezzi fermi fra loro: da centinaia di pezzi a pochi, uno per materiale
function unisci(radice,salta){radice.updateMatrixWorld(true);const inv=new T.Matrix4().copy(radice.matrixWorld).invert(),M=new Map(),via=[];
 const giro=o=>{if(salta.has(o)||!o.visible)return;if(o.isMesh&&!o.isSkinnedMesh&&!Array.isArray(o.material)&&!o.material.transparent){const m=o.material,k=[m.type,m.color.getHex(),m.roughness,m.metalness,m.envMapIntensity,m.emissive&&m.emissive.getHex(),m.map?m.map.uuid:'',m.vertexColors?1:0,m.side].join('|');if(!M.has(k))M.set(k,{m,L:[]});M.get(k).L.push(o);via.push(o);}for(const f of o.children)giro(f);};for(const f of radice.children.slice())giro(f);
 for(const{m,L}of M.values()){let n=0,ni=0;const G=L.map(o=>{const g=o.geometry;if(!g.attributes.normal)g.computeVertexNormals();n+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count;return g;});
  const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2),C=m.vertexColors?new Float32Array(n*3):null,I=new Uint32Array(ni);let a=0,b=0;const v=new T.Vector3(),nm=new T.Matrix3(),mt=new T.Matrix4();
  L.forEach((o,q)=>{const g=G[q],p=g.attributes.position,h=g.attributes.normal,u=g.attributes.uv,c=g.attributes.color;mt.multiplyMatrices(inv,o.matrixWorld);nm.getNormalMatrix(mt);const fl=mt.determinant()<0;
   for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(mt);P.set([v.x,v.y,v.z],(a+i)*3);v.fromBufferAttribute(h,i).applyMatrix3(nm).normalize();N.set([v.x,v.y,v.z],(a+i)*3);if(u)U.set([u.getX(i),u.getY(i)],(a+i)*2);if(C&&c)C.set([c.getX(i),c.getY(i),c.getZ(i)],(a+i)*3);}
   const x=g.index,k=x?x.count:p.count;for(let i=0;i<k;i++)I[b+i]=a+(x?x.getX(i):i);if(fl)for(let i=0;i<k;i+=3){const t=I[b+i];I[b+i]=I[b+i+1];I[b+i+1]=t;}a+=p.count;b+=k;});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('uv',new T.BufferAttribute(U,2));if(C)g.setAttribute('color',new T.BufferAttribute(C,3));g.setIndex(new T.BufferAttribute(I,1));
  const o=new T.Mesh(g,m);o.castShadow=OMBRE>0;o.receiveShadow=OMBRE>0;radice.add(o);}
 for(const o of via)o.parent&&(o.children.length?o.visible=true&&(o.geometry=new T.BufferGeometry()):o.parent.remove(o));}

const leggi=k=>{try{const p=new URLSearchParams(location.search).get(k);if(p)return p;}catch(e){}try{return localStorage.getItem('rulli.'+k)||'';}catch(e){return'';}};
function scheda(rd){try{const g=rd.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER));}catch(e){return'';}}
function livello(rd){const q=leggi('avq');if(q==='alta'||q==='leggera')return q;return /Apple M\d|Apple GPU|NVIDIA|GeForce|RTX|GTX|Radeon (RX|Pro)/i.test(scheda(rd))?'alta':'leggera';}
function attivo(){try{if(sessionStorage.getItem('rulli.avnuovo.errore'))return false;}catch(e){}return leggi('avnuovo')!=='0';}
const conv=m=>{if(m&&m.isMeshStandardMaterial&&!m.__c){m.__c=1;if(!m.map)m.color.convertSRGBToLinear();else m.map.encoding=T.sRGBEncoding;m.needsUpdate=true;}};
// ================= TUTTI GLI AVATAR (24/12/2026): Max, Angelo, Ricky e i 10 nuovi (personaggi di fantasia) =================
const REF={max:{mezza:.0895,cima:.153,dietro:-.0559,fronte:.1412},papa:{mezza:.0872,cima:.1492,dietro:-.0545,fronte:.1377},ricky:{mezza:.0847,cima:.1448,dietro:-.0529,fronte:.1337}};
const NERO='#0f1012',NERO2='#1d2023',BIA='#f3f3f0';
// scritta grande sulla schiena
const scritta=(g,t,y,c,px)=>{g.fillStyle=c;g.font='italic 900 '+(px||62)+'px "Barlow Condensed","Liberation Sans",Arial';g.textAlign='center';while(g.measureText(t).width>196&&px!==0){const n=parseInt(g.font.match(/(\d+)px/)[1])-2;if(n<20)break;g.font=g.font.replace(/\d+px/,n+'px');}g.lineJoin='round';g.strokeStyle=c;g.lineWidth=parseInt(g.font.match(/(\d+)px/)[1])*.075;g.strokeText(t,256,y);g.fillText(t,256,y);};
const freccia=(g,y,c,L)=>{g.fillStyle=c;for(const[d,h]of L){g.beginPath();g.moveTo(90,y+d-28);g.lineTo(256,y+d);g.lineTo(422,y+d-28);g.lineTo(422,y+d-28+h);g.lineTo(256,y+d+h);g.lineTo(90,y+d-28+h);g.fill();}};
const alloro=(g,x,y,s,c)=>{g.save();g.translate(x,y);g.scale(s,s);g.strokeStyle=c;g.fillStyle=c;g.lineWidth=5;for(const k of[-1,1]){g.beginPath();g.arc(0,0,80,Math.PI/2,Math.PI/2+k*2.45,k<0);g.stroke();for(let i=0;i<8;i++){const a=Math.PI/2+k*(.25+i*.3);for(const q of[-1,1]){g.save();g.translate(Math.cos(a)*80,Math.sin(a)*80);g.rotate(a+k*Math.PI/2+q*.6);g.beginPath();g.ellipse(17,0,19,8,0,0,7);g.fill();g.restore();}}}g.restore();};
const cucB='rgba(0,0,0,.30)',cucW='rgba(255,255,255,.22)',OR='#d3a532',BLU='#1f3f8f';
const CFG={
 max:{nome:'Max',tipo:'crono',bici:'superslice',casco:'max',fuso:1,P:{skin:'#e88d62',hair:'#4b382b',glove:'#17191c',pesi:7,fine:[.78,.82,.70],cuci:'rgba(255,255,255,.20)',tasche:0,velo:'vec3(.03,.032,.036)',env:.35,lati:'#1d2023',
   bande:{braccio:[['#1d2023',.70],['#0b0c0d',.78],['#e88d62']],coscia:[['#0b0c0d',.76],['#1d2023',.82],['#e88d62']],tibia:[['#e88d62',.70],['#1d2023',.73],['#0b0c0d']],busto:[['#0b0c0d',.98],['#1d2023']],collo:[['#1d2023',.36],['#e88d62']]},
   disegno(g,Y){g.fillStyle='#1a1d20';g.beginPath();g.moveTo(196,Y(1.15));g.lineTo(316,Y(1.15));g.lineTo(276,Y(.25));g.lineTo(236,Y(.25));g.fill();g.strokeStyle='#3a3e43';g.lineWidth=2.4;g.beginPath();g.moveTo(256,Y(1.12));g.lineTo(256,Y(.24));g.stroke();}},scarpa:{tom:'#1d1f22',suola:'#0c0d0e',dett:'#c8ccd0'}},
 papa:{nome:'Angelo',tipo:'strada',casco:'papa',occ:1,fuso:1,P:{skin:'#dd8a62',hair:'#d6d3cb',glove:'#141518',pesi:7,fine:[.72,.80,.70],cuci:cucB,tasche:1,env:.5,lati:'#73787a',
   bande:{braccio:[['#8a8f91',.69],['#3f4441',.73],['#dd8a62']],coscia:[[NERO,.79],[NERO2,.81],['#dd8a62']],tibia:[['#dd8a62',.70],['#f1f1ee']],busto:[[NERO,.2],['#8a8f91',.88],['#eceeec',1.02],['#8a8f91']],collo:[['#8a8f91',.24],['#4b5153',.34],['#dd8a62']]},
   disegno(g,Y){g.fillStyle='#d6232b';g.fillRect(120,Y(1.14),272,Y(1.02)-Y(1.14)+1);}},scarpa:{tom:'#ececea',suola:'#1b1c1f',dett:'#8d9397'},
   B:{tel:0x9cc4ac,met:.35,borr:0x15171a,borr2:0x2f6fd6,prof:.058,nastro:0x141517}},
 ricky:{nome:'Ricky',tipo:'strada',casco:'ricky',occ:1,fuso:1,P:{skin:'#e79c78',hair:'#33241a',glove:'#e79c78',pesi:7,fine:[.67,.76,.74],cuci:'rgba(0,0,0,.22)',tasche:1,env:.5,busto:"mix(@#545e65@,@#dcdedb@,smoothstep(.22,.62,vU))",lati2:'#545e65',
   bande:{braccio:[['#dcdedb',.62],['#69757d',.68],['#e79c78']],coscia:[['#545e65',.745],['#8b9396',.765],['#e79c78']],tibia:[['#e79c78',.74],['#242b3d']],busto:[['#545e65',.4],['#dcdedb']],collo:[['#dcdedb',.32],['#e79c78']]}},scarpa:{tom:'#ececea',suola:'#1b1c1f',dett:'#aeb4b7'},
   B:{tel:0x0e7683,tel2:0x23292c,met:.4,borr:0x17191c,borr2:0x2b3135,prof:.052,nastro:0x141517}},
 taddeo:{nome:'Taddeo',tipo:'strada',casco:'papa',c:{g:0xf6f6f4,i:0x26282b},lean:61,P:{skin:'#e2ae8c',hair:'#d9b45a',glove:'#f4f4f2',mezzi:1,pesi:7,fine:[.7,.75,.6],cuci:'rgba(120,85,0,.55)',tasche:1,lati:'#e9b900',
   bande:{braccio:[['#f8cf08',.655],['#17181b',.70],['#e2ae8c']],coscia:[['#17181b',.71],['#f0c400',.722],['#17181b',.75],['#e2ae8c']],tibia:[['#e2ae8c',.60],['#f6f6f4',.655],['#f0c400',.675],['#17181b',.69],['#f6f6f4']],busto:[['#17181b',.2],['#f8cf08']],collo:[['#f8cf08',.2],['#17181b',.36],['#e2ae8c']]},
   disegno(g,Y){freccia(g,Y(.62),'#17181b',[[0,9],[13,5],[26,2.5]]);scritta(g,'TADDEO',Y(.78),'#17181b');}},scarpa:{tom:'#f1f1ef',suola:'#1b1c1f',dett:'#f0c400'},B:{tel:0xf2f3f4,borr:0xf0f0ee,borr2:0xf0c400,prof:.052,nastro:0x141517},ciuffi:1},
 remo:{nome:'Remo',tipo:'crono',casco:'max',c:{g:0xc9a24e,f:0x8d6a22,v:0x24262a,m:.5},P:{skin:'#deaa86',hair:'#6b4a30',glove:'#c8202a',pesi:7,fine:[.77,.76,.6],cuci:cucB,tasche:0,
   bande:{braccio:[[BIA,.66],[OR,.72],[BLU,.77],['#deaa86']],coscia:[['#1b2440',.70],[OR,.73],['#3f63b5',.76],['#deaa86']],tibia:[['#deaa86',.60],['#f7f7f5',.66],[OR,.69],[BLU,.715],['#f7f7f5']],busto:[['#1b2440',.22],[BIA,.60],[OR,.69],[BLU,.77],[OR,.86],[BIA]],collo:[[BIA,.30],[BLU,.36],['#deaa86']]},
   disegno(g,Y){scritta(g,'REMO',Y(.93),BLU,46);scritta(g,'TT',Y(.36),BLU,84);}},scarpa:{tom:'#f1f1ef',suola:'#1b1c1f',dett:OR},B:{tel:0xb8924a,met:.55,k:0xa27f3c,li:0x1f3f8f,disco:1,prof:.075}},
 isacco:{nome:'Isacco',tipo:'strada',casco:'papa',c:{g:0xf6f6f4,i:0x26282b},lean:61,P:{skin:'#d99f78',hair:'#2b1d14',glove:'#17181b',mezzi:1,pesi:7,fine:[.7,.75,.6],cuci:cucB,tasche:1,
   bande:{braccio:[[BIA,.63],['#1c7a45',.665],['#c22734',.70],['#d99f78']],coscia:[['#17181b',.75],['#d99f78']],tibia:[['#d99f78',.60],['#f7f7f5']],busto:[['#17181b',.2],[BIA,.62],['#1c7a45',.71],[BIA,.735],['#c22734',.825],[BIA]],collo:[[BIA,.24],['#1c7a45',.36],['#d99f78']]},
   disegno(g,Y){scritta(g,'ISACCO',Y(.92),'#1c7a45',52);}},scarpa:{tom:'#f1f1ef',suola:'#1b1c1f',dett:'#c79a34'},B:{tel:0x15181a,tel2:0xb98f35,parti:{sterzo:1,forc:1},borr:0x17191c,borr2:0xc79a34,prof:.052,nastro:0x141517}},
 paolo:{nome:'Paolo',tipo:'strada',casco:'papa',c:{g:0xf6f6f4,i:0x26282b},lean:58,P:{skin:'#e3b08f',hair:'#8a6238',glove:'#f4f4f2',mezzi:1,pesi:7,fine:[.7,.75,.6],cuci:cucW,tasche:1,lati:'#16264a',
   bande:{braccio:[['#16264a',.28],['#6db7dc',.655],['#16264a',.70],['#e3b08f']],coscia:[['#16264a',.62],['#2f5f9e',.75],['#e3b08f']],tibia:[['#e3b08f',.60],['#f7f7f5']],busto:[['#16264a',.38],['#2f5f9e',.52],['#6db7dc',.80],['#16264a']],collo:[['#16264a',.36],['#e3b08f']]},
   disegno(g,Y){scritta(g,'PAOLO',Y(.91),'#d9eef8',58);}},scarpa:{tom:'#f1f1ef',suola:'#1b1c1f',dett:'#6db7dc'},B:{tel:0x79bde0,tel2:0x24477c,parti:{piant:1,carri:1},borr:0xf0f0ee,borr2:0x6db7dc,prof:.052,nastro:0xeeeeea}},
 tommaso:{nome:'Tommaso',tipo:'mtb',casco:'papa',c:{g:0xc9a24e,i:0x2a2620,m:.5},lean:55,P:{skin:'#dfab88',hair:'#5b3d28',glove:'#c79a34',mezzi:1,pesi:7,fine:[.7,.75,.6],cuci:cucB,tasche:1,
   bande:{braccio:[[BIA,.66],['#c79a34',.70],['#dfab88']],coscia:[['#17181b',.75],['#dfab88']],tibia:[['#dfab88',.60],['#f7f7f5']],busto:[['#17181b',.2],[BIA,.50],['#c79a34',.525],[BIA,.545],['#c79a34',.56],[BIA]],collo:[[BIA,.28],['#c79a34',.36],['#dfab88']]},
   disegno(g,Y){alloro(g,256,Y(.90),.62,'#b9892a');scritta(g,'TOMMASO',Y(.57)-4,'#b9892a',30);}},scarpa:{tom:'#1a1a1c',suola:'#0c0d0e',dett:'#c79a34'},B:{tel:0x17181a,oro:0xc79a34}},
 giona:{nome:'Giona',tipo:'strada',casco:'papa',c:{g:0x1c1d20,i:0x141517,r:0xd8342c,r2:0xf2c21a},occ:2,lean:60,P:{skin:'#e6b595',hair:'#6d4a2e',glove:'#c8202a',mezzi:1,pesi:7,fine:[.7,.75,.8],cuci:cucB,tasche:1,
   bande:{braccio:[['#cf2530',.64],['#f2c21a',.70],['#e6b595']],coscia:[['#17181b',.75],['#e6b595']],tibia:[['#e6b595',.80],['#f2c21a']],busto:[['#17181b',.2],['#cf2530',.40],['#f2c21a',.54],['#cf2530']],collo:[['#cf2530',.24],['#f2c21a',.36],['#e6b595']]},
   disegno(g,Y){scritta(g,'GIONA',Y(.78),'#f2c21a',60);}},scarpa:{tom:'#f2c21a',suola:'#1b1c1f',dett:'#17181b'},B:{tel:0x16171a,tel2:0xf2c21a,parti:{forc:1,sterzo:1},borr:0xcf2530,borr2:0xf2c21a,prof:.058,nastro:0x141517}},
 gualtiero:{nome:'Gualtiero',tipo:'strada',casco:'papa',c:{g:0x1a1b1d,i:0x141517,r:0xf2c21a,r2:0xf2c21a},occ:2,lean:59,P:{skin:'#dda480',hair:'#5b3d28',glove:'#17181b',mezzi:1,pesi:6,fine:[.7,.75,.6],cuci:cucB,tasche:1,
   bande:{braccio:[['#f2c21a',.63],['#17181b',.70],['#dda480']],coscia:[['#17181b',.75],['#dda480']],tibia:[['#dda480',.60],['#f2c21a']],busto:[['#17181b',.2],['#f2c21a',.60],['#17181b',.68],['#c22734',.72],['#17181b',.80],['#f2c21a']],collo:[['#f2c21a',.22],['#17181b',.36],['#dda480']]},
   disegno(g,Y){scritta(g,'GUALTIERO',Y(.90),'#17181b',46);}},scarpa:{tom:'#f2c21a',suola:'#1b1c1f',dett:'#17181b'},B:{tel:0x141517,tel2:0xe0a81c,parti:{forc:1},borr:0x17191c,borr2:0xf2c21a,prof:.058,nastro:0x141517}},
 matteo:{nome:'Matteo',tipo:'strada',casco:'papa',c:{g:0xf6f6f4,i:0x26282b},lean:59,P:{skin:'#e0a985',hair:'#6b4a30',glove:'#f4f4f2',mezzi:1,pesi:6,fine:[.7,.76,.6],cuci:cucB,tasche:1,
   bande:{braccio:[[BIA,.60],[OR,.65],[BLU,.70],['#e0a985']],coscia:[['#1b2440',.70],[OR,.73],['#3f63b5',.76],['#e0a985']],tibia:[['#e0a985',.60],['#f7f7f5',.66],[OR,.69],[BLU,.715],['#f7f7f5']],busto:[['#1b2440',.2],[BIA,.60],[OR,.68],[BLU,.76],[OR,.84],[BIA]],collo:[[BIA,.30],[BLU,.36],['#e0a985']]},
   disegno(g,Y){scritta(g,'MATTEO',Y(.92),BLU,48);scritta(g,'CX',Y(.36),BLU,64);let r=9;const R=()=>(r=(r*9301+49297)%233280)/233280;g.fillStyle='rgba(96,70,44,.75)';for(let k=0;k<130;k++){const x=256+(R()+R()-1)*95,y=Y(.2)-R()*R()*120,s=.8+R()*R()*4;g.beginPath();g.ellipse(x,y,s,s*1.5,0,0,7);g.fill();}}},scarpa:{tom:'#f1f1ef',suola:'#4a3a28',dett:BLU},B:{tel:0xf2f3f4,borr:0,prof:.045,tass:1,nastro:0x141517}},
 pippo:{nome:'Pippo',tipo:'crono',casco:'max',c:{g:0x1f63c8,f:0xf4f4f2,v:0x24262a},P:{skin:'#dea683',hair:'#6b4a30',glove:'#f4f4f2',pesi:6,fine:[.78,.80,.5],cuci:cucW,tasche:0,
   bande:{braccio:[['#1f63c8',.70],['#f0f1f2',.735],['#1f63c8',.78],['#dea683']],coscia:[['#1f63c8',.74],['#f0f1f2',.765],['#1f63c8',.80],['#dea683']],tibia:[['#dea683',.50],['#f7f7f5']],busto:[['#1f63c8',.70],['#f0f1f2',.75],['#1f63c8']],collo:[['#1f63c8',.22],['#f0f1f2',.36],['#dea683']]},
   disegno(g,Y){scritta(g,'PIPPO',Y(.88),'#f4f4f2',66);}},scarpa:{tom:'#f4f4f2',suola:'#1b1c1f',dett:'#1f63c8'},B:{tel:0x1c2c54,k:0xf0f1f2,li:0x2f7be0,forc:0x2f7be0,disco:1,prof:.06}},
 gionata:{nome:'Gionata',tipo:'strada',casco:'papa',c:{g:0xf6f6f4,i:0x26282b},occ:2,lean:58,P:{skin:'#dba17c',hair:'#4b3322',glove:'#f4f4f2',mezzi:1,pesi:6,fine:[.7,.75,.6],cuci:cucB,tasche:1,
   bande:{braccio:[['#1f8a4c',.38],[BIA,.56],['#cc2a36',.70],['#dba17c']],coscia:[['#17181b',.75],['#dba17c']],tibia:[['#dba17c',.60],['#f7f7f5']],busto:[['#17181b',.2],['#cc2a36',.48],[BIA,.76],['#1f8a4c']],collo:[['#1f8a4c',.36],['#dba17c']]},
   disegno(g,Y){scritta(g,'GIONATA',Y(.57),'#17181b',44);}},scarpa:{tom:'#f1f1ef',suola:'#1b1c1f',dett:'#1f8a4c'},B:{tel:0x141517,borr:0xf0f0ee,borr2:0x1f8a4c,prof:.058,nastro:0x141517}}
};
const V=(x,y,z)=>new T.Vector3(x,y,z);
const verni=(c,m,r)=>fisico({color:col(c),roughness:r||.3,metalness:DET<.5?(m||0)*.25:(m||0),clearcoat:1,clearcoatRoughness:.12,side:2,envMapIntensity:.75});
function tubo(par,a,b,w,d,m,w2,d2){const L=b.clone().sub(a),h=L.length(),g=new T.CylinderGeometry(1,1,h,qq(22),1),p=g.attributes.position;for(let i=0;i<p.count;i++){const t=.5-p.getY(i)/h,W=w+((w2??w)-w)*(1-t),D=d+((d2??d)-d)*(1-t);p.setX(i,p.getX(i)*W);p.setZ(i,p.getZ(i)*D);}g.computeVertexNormals();const o=new T.Mesh(g,m);o.position.copy(a).addScaledVector(L,.5);const y=L.normalize(),x=V(1,0,0);if(Math.abs(y.x)>.98)x.set(0,1,0);x.addScaledVector(y,-y.dot(x)).normalize();o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,new T.Vector3().crossVectors(x,y)));par.add(o);return o;}
const cil=(par,r,w,m,c)=>{const o=new T.Mesh(new T.CylinderGeometry(r,r,w,qq(30)),m);o.rotation.z=Math.PI/2;o.position.copy(c);par.add(o);return o;};
function borraccia(par,c,d,b){const n=mat(0x17191c,.5);if(!b.borr)return;tubo(par,c.clone().addScaledVector(d,-.085),c.clone().addScaledVector(d,.065),.0355,.0355,mat(b.borr,.4));if(b.borr2!=null)tubo(par,c.clone().addScaledVector(d,-.012),c.clone().addScaledVector(d,.022),.0362,.0362,mat(b.borr2,.4));tubo(par,c.clone().addScaledVector(d,.063),c.clone().addScaledVector(d,.082),.0345,.0345,n,.02,.02);tubo(par,c.clone().addScaledVector(d,.082),c.clone().addScaledVector(d,.103),.011,.011,n);
 for(const s of[-1,1])filo(par,[c.clone().addScaledVector(d,-.08).add(V(.036*s,0,0)),c.clone().addScaledVector(d,-.02).add(V(.039*s,0,0)),c.clone().addScaledVector(d,.03).add(V(.037*s,0,0))],.003,n);}
// telaio aero da strada ricalcato dalla foto della Canyon (vista di lato)
const PC=(x,y)=>[(479-x)/470,.32+(468-y)/470],E3=(a,b,w,x)=>[...PC(...a),...PC(...b),w,x||0];
function telaioStrada(par,B,AX,sad,F){const A=verni(B.tel,B.met),D=B.tel2!=null?verni(B.tel2,B.met):A,pt=B.parti,due=k=>pt?(pt[k]?D:A):D,N=mat(0x121315,.35,.2);
 foglio(par,[E3([399,226],[412,268],.026),E3([416,224],[424,246],.027),E3([436,222],[439,237],.027),E3([540,212],[542,227],.029),E3([618,204],[621,220],.032),E3([640,202],[645,236],.036),E3([656,200],[664,262],.040)],due('orizz'));
 foglio(par,[E3([654,199],[682,195],.040),E3([657,222],[688,220],.043),E3([660,244],[695,242],.045),E3([668,262],[702,261],.042)],due('sterzo'));
 foglio(par,[E3([648,224],[696,262],.044),E3([622,258],[668,296],.047),E3([595,290],[638,328],.049),...(B.tel2!=null&&!pt?[]:[])  ,E3([560,330],[602,366],.050),E3([520,376],[560,410],.053),E3([488,412],[524,444],.060),E3([462,436],[496,470],.066)],A);
 if(B.tel2!=null&&!pt)foglio(par,[E3([648.5,223],[697,262.5],.0455),E3([622,257],[668.5,296.5],.0485),E3([595,289],[638.5,328.5],.0505)],D);
 foglio(par,[E3([393,227],[430,226],.028),E3([398,250],[428,250],.029),E3([406,276],[430,273],.030),E3([414,304],[435,298],.030),E3([426,342],[446,336],.031),E3([440,384],[462,378],.036),E3([450,415],[482,412],.046),E3([452,455],[502,448],.064)],B.tel2!=null&&!pt?A:due('piant'));
 if(B.tel2!=null&&!pt)foglio(par,[E3([392.5,226.5],[430.5,225.5],.0292),E3([397.5,250],[428.5,250],.0302),E3([405.5,276],[430.5,273],.0312)],D);
 {const o=new T.Mesh(new T.CylinderGeometry(.031,.031,.084,qq(34)),A);o.rotation.z=Math.PI/2;o.position.set(0,.32,0);par.add(o);}
 for(const s of[-1,1]){const r=AX.r,f=AX.f,cr=due('carri')===D&&!pt?A:due('carri');
  foglio(par,[E3([412,300],[418,326],.016,.009*s),E3([394,314],[401,332],.015,.024*s),E3([340,366],[347,380],.012,.045*s),[r.z+.016,r.y+.030,r.z-.002,r.y+.018,.012,.055*s],[r.z+.004,r.y+.012,r.z+.004,r.y-.012,.012,.056*s]],cr);
  foglio(par,[E3([456,446],[456,470],.018,.028*s),E3([420,441],[420,460],.016,.040*s),E3([340,434],[340,448],.013,.051*s),[r.z-.01,r.y+.011,r.z-.01,r.y-.011,.012,.056*s],[r.z+.012,r.y+.009,r.z+.012,r.y-.009,.012,.056*s]],cr);
  const fo=due('forc');foglio(par,[E3([672,258],[704,258],.032,.010*s),E3([680,276],[712,272],.022,.034*s),E3([692,304],[722,297],.018,.046*s),E3([712,348],[737,341],.016,.050*s),E3([732,392],[752,386],.014,.053*s),[f.z+.013,f.y+.02,f.z-.009,f.y+.024,.012,.055*s],[f.z+.010,f.y-.013,f.z-.009,f.y-.013,.011,.055*s]],fo);
  if(s<0)for(const[c,a]of[[f,.5],[r,-.6]]){const o=new T.Mesh(new T.BoxGeometry(.022,.050,.034),N);o.position.set(-.050,c.y+.058,c.z+(c===f?.032:-.040));o.rotation.x=a;par.add(o);}}
 // reggisella aero fino alla sella
 {const z=y=>PC(404,0)[0]+(sad.z-PC(404,0)[0])*Math.max(0,(y-.83)/(sad.y-.83)),y0=.80,y1=sad.y-.040;const st=[];for(let i=0;i<=3;i++){const y=y0+(y1-y0)*i/3,c=z(y);st.push([c+.021,y,c-.021,y,.021,0]);}foglio(par,st,N);const o=new T.Mesh(new T.BoxGeometry(.028,.016,.06),N);o.position.set(0,y1+.004,z(y1));par.add(o);}
 if(B.borr){const a=V(0,...PC(505,425).reverse()),b=V(0,...PC(645,262).reverse()),d=b.clone().sub(a).normalize(),n=V(0,-d.z,d.y);if(n.y<0)n.negate();borraccia(par,a.clone().lerp(b,.42).addScaledVector(n,.060),d,B);
  const e=V(0,...PC(470,420).reverse()),h=V(0,...PC(422,272).reverse()),k=h.clone().sub(e).normalize(),q=V(0,k.z,-k.y);if(q.z>0)q.negate();borraccia(par,e.clone().lerp(h,.44).addScaledVector(q,.060),k,B);}}
// manubrio da strada integrato: bx mezza larghezza, h centro della presa (comandi)
function manubrioStrada(par,hx,h,HT,nastro){const N=mat(0x141517,.42,.1),G=mat(nastro,.75),G2=mat(0x141517,.7),A=mat(0x2a2c30,.3,.6),y=h.y-.022,zc=h.z+.150,za=h.z;
 const c=V(0,Math.max(HT.y+.018,Math.min(HT.y+.05,y)),HT.z-.004),top=V(0,y,zc);tubo(par,HT.clone().add(V(0,-.008,.002)),c.clone().add(V(0,.018,0)),.020,.024,N);
 foglio(par,[[c.z+.024,c.y+.014,c.z+.024,c.y-.018,.040,0],[c.z-.02,c.y+.016,c.z-.02,c.y-.016,.042,0],[(c.z+top.z)/2,(c.y+top.y)/2+.014,(c.z+top.z)/2,(c.y+top.y)/2-.014,.040,0],[top.z+.004,top.y+.012,top.z+.004,top.y-.012,.056,0],[top.z-.020,top.y+.007,top.z-.020,top.y-.009,.070,0]],N);
 {const P=[V(-hx,y-.004,zc-.030),V(-hx*.86,y-.002,zc-.008),V(-.09,y,zc),V(.09,y,zc),V(hx*.86,y-.002,zc-.008),V(hx,y-.004,zc-.030)],o=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(P),qq(46),.0125,qq(12),false),N);o.scale.set(1,.68,1.55);o.position.set(0,y*.32,-zc*.55);par.add(o);}
 for(const s of[-1,1]){const x=s*hx;filo(par,[V(x*.985,y-.004,zc-.026),V(x,y-.002,zc-.065),V(x,y,za+.045),V(x,y-.004,za-.004),V(x*1.01,y-.028,za-.040),V(x*1.02,y-.078,za-.046),V(x*1.03,y-.122,za-.006),V(x*1.03,y-.128,za+.075)],.0150,G);
  {const o=new T.Mesh(new T.SphereGeometry(.0152,12,8),G2);o.position.set(x*1.03,y-.128,za+.076);par.add(o);}
  foglio(par,[[za+.040,y+.016,za+.040,y-.012,.028,x],[za,y+.030,za,y-.012,.033,x],[za-.040,y+.034,za-.036,y-.014,.034,x],[za-.066,y+.056,za-.052,y-.008,.030,x],[za-.078,y+.060,za-.072,y+.018,.022,x]],G2);
  foglio(par,[[za-.070,y+.012,za-.056,y+.004,.014,x],[za-.082,y-.035,za-.066,y-.036,.013,x*1.01],[za-.072,y-.085,za-.058,y-.080,.012,x*1.02],[za-.056,y-.112,za-.047,y-.104,.010,x*1.025]],A);}}
function telaioMtb(par,B,A,sad,HT,HB,bar){const F=verni(B.tel,.1),O=verni(B.oro,.6),N=mat(0x141517,.4,.2),BB=V(0,.32,0),SC=BB.clone().lerp(sad,.58),ax=(p,d)=>p.clone().add(d);
 tubo(par,BB,ax(HB,V(0,.018,0)),.031,.036,F,.027,.030);tubo(par,ax(HB,V(0,-.012,-.005)),ax(HT,V(0,.012,.005)),.027,.029,F);tubo(par,SC,ax(HT,V(0,-.016,0)),.018,.020,F,.022,.024);tubo(par,BB,ax(SC,V(0,.02,.006)),.021,.026,F,.019,.021);tubo(par,SC,ax(sad,V(0,-.045,0)),.0155,.0155,N);cil(par,.034,.09,F,BB);
 for(const p of[[HB,.030],[HT,.027],[SC,.023]]){const o=new T.Mesh(new T.SphereGeometry(p[1],16,12),F);o.position.copy(p[0]);par.add(o);}
 tubo(par,ax(HB,V(0,-.05,-.022)),HB,.026,.026,N);tubo(par,V(-.066,HB.y-.052,HB.z-.026),V(.066,HB.y-.052,HB.z-.026),.022,.026,N);
 for(const s of[-1,1]){tubo(par,V(.030*s,BB.y,BB.z+.02),V(.060*s,A.r.y,A.r.z),.010,.016,F);tubo(par,V(.014*s,SC.y-.02,SC.z),V(.060*s,A.r.y,A.r.z),.008,.012,F);
  const c=V(.066*s,HB.y-.045,HB.z-.024),e=V(.066*s,A.f.y,A.f.z),m=c.clone().lerp(e,.44);tubo(par,c,m,.0165,.0165,O);tubo(par,m,ax(e,V(0,-.02,0)),.0225,.0225,N);cil(par,.024,.012,mat(0x26282b,.6),m.clone());}
 {const a=V(.066,A.f.y+.20,A.f.z+.07),b=V(-.066,A.f.y+.20,A.f.z+.07),o=filo(par,[b,V(-.05,A.f.y+.40,A.f.z+.12),V(0,A.f.y+.43,A.f.z+.125),V(.05,A.f.y+.40,A.f.z+.12),a],.009,N);}
 const y=bar.y-.016,z=bar.z+.012,st=ax(HT,V(0,.035,.013));tubo(par,HT,ax(st,V(0,.012,.004)),.021,.021,N);tubo(par,st,V(0,y-.010,z-.022),.018,.018,N);cil(par,.022,.05,N,V(0,y-.010,z-.022));
 filo(par,[V(-.375,y,z+.018),V(-.22,y,z+.004),V(-.08,y-.010,z-.022),V(.08,y-.010,z-.022),V(.22,y,z+.004),V(.375,y,z+.018)],.0135,N);
 for(const s of[-1,1]){tubo(par,V(.265*s,y,z+.008),V(.378*s,y,z+.0185),.0168,.0168,mat(0x26282b,.85));cil(par,.019,.008,O,V(.262*s,y,z+.007));filo(par,[V(.225*s,y-.004,z-.004),V(.25*s,y-.012,z-.046),V(.33*s,y-.020,z-.046)],.0050,mat(0xa9afb3,.3,.7));}
 return{st};}
function tacchetti(Q,R){const m=mat(0x202124,.9),n=DET<.3?40:66;for(let k=0;k<n;k++)for(const s of[-1,0,1]){const a=(k+(s?0:.5))/n*2*Math.PI,o=new T.Mesh(new T.BoxGeometry(.012,.008,.013),m),r=R-(s?.006:-.002);o.position.set(s*.0165,r*Math.cos(a),r*Math.sin(a));o.rotation.x=a;Q.add(o);}}
function disco(Q,R,c){const ro=R-.022,P=[];for(let i=0;i<=8;i++)P.push(new T.Vector2(.02+(ro-.02)*i/8,.020-.010*Math.pow(i/8,2)));for(let i=8;i>=0;i--)P.push(new T.Vector2(.02+(ro-.02)*i/8,-(.020-.010*Math.pow(i/8,2))));const o=new T.Mesh(new T.LatheGeometry(P,DET<.3?36:90),verni(0x121316,.2));o.rotation.z=Math.PI/2;Q.add(o);const l=mat(c,.35,.3);for(const s of[-1,1])for(const[r,w]of[[ro-.008,.0025],[ro*.52,.0018]]){const t=new T.Mesh(new T.TorusGeometry(r,w,5,DET<.3?36:90),l);t.rotation.y=Math.PI/2;t.position.x=s*(.020-.010*Math.pow(r/ro,2)+.0006);Q.add(t);}
 for(let k=0;k<3;k++){const a=k/3*6.283,t=new T.Mesh(new T.BoxGeometry(.0425,.05,.004),l);t.position.set(0,ro*.72*Math.cos(a),ro*.72*Math.sin(a));t.rotation.x=a;Q.add(t);}}
function guarnitura(par,p,R,due){const Q=new T.Group();Q.position.copy(p);par.add(Q);const N=mat(0x1c1d20,.4,.35),a=dente(due?50:32,R,R-.020,.003,mat(0x33363a,.35,.6));Q.add(a);if(due){const b=dente(34,R*.70,R*.70-.016,.0025,mat(0x5a5e62,.35,.7));b.position.x=-.008;Q.add(b);}for(let k=0;k<4;k++){const g=new T.Group();g.rotation.x=k*Math.PI/2+.5;const o=new T.Mesh(new T.BoxGeometry(.007,R-.010,.018),N);o.position.y=(R-.010)/2;g.add(o);Q.add(g);}const h=new T.Mesh(new T.CylinderGeometry(.021,.021,.014,qq(24)),N);h.rotation.z=Math.PI/2;Q.add(h);return Q;}
function tipo(w){return CFG[w]&&!CFG[w].fuso?CFG[w].tipo:null;}
function monta(K){const Q=livello(K.rd);if(Q==='alta'){DET=.6;SUB=1;OMBRE=1024;}else{DET=.2;SUB=0;OMBRE=0;}
 const C=CFG[K.who],{rd,sc,lean,legs,RID,AX,RW,FIT}=K,ex=K.extras,te=ex.testa,B=C.B||{},EX=Object.assign({occhioL:[te.mezza_larghezza*.3477,te.occhi[1],te.occhi[2]]},ex),y0=AX.f.y-RW,crono=C.tipo==='crono',mtb=C.tipo==='mtb';
 [K.sun,K.rim,K.fill].forEach(l=>sc.remove(l));sc.children.filter(o=>o.isHemisphereLight).forEach(o=>sc.remove(o));const SOLE=luci(rd,sc,y0,K.root);K.shadow.visible=false;
 const suoi=new Set();RID.obj.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>suoi.add(m));});sc.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>{if(!suoi.has(m))conv(m);});});suoi.forEach(m=>{m.__c=1;});
 const P=Object.assign({velo:'vec3(.02)'},C.P),D=veste(RID.mesh,EX,P),bone={};RID.obj.traverse(o=>{if(o.isBone)bone[o.name]=o;});
 for(const q of scarpe(D.ge,D.NM,EX.ossa,C.scarpa))bone['foot'+q.s].add(q.m);
 legs.forEach(l=>{l.ft.visible=false;l.sole.scale.set(.8,1,.3);l.sole.geometry=l.sole.geometry.clone().translate(0,.036,-.02);});
 // casco: misura della testa, colori, occhiali
 {const h=bone.head,cs=h.children.filter(o=>!o.isBone)[0],r=REF[C.casco],c=C.c;if(cs){if(!C.fuso){const kx=te.mezza_larghezza/r.mezza*1.01,ky=te.cima/r.cima*1.01,kz=(te.fronte-te.dietro)/(r.fronte-r.dietro)*1.01;cs.scale.set(kx,ky,kz);cs.position.z=(te.fronte+te.dietro)/2-(r.fronte+r.dietro)/2*kz;}
   const occ=[];cs.traverse(o=>{if(!o.isMesh)return;if(/occhiali/.test(o.name))occ.push(o);[].concat(o.material).forEach(m=>{const n=m.name;if(m.emissive)m.emissive.set(0);if(DET<.5)m.metalness*=.4;if(n==='specchio_rosso'){m.color=col(c&&c.v!=null?c.v:0xa8140e);m.roughness=.12;}if(!c)return;if(n==='guscio'){m.color=col(c.g);m.metalness=(c.m||0)*(DET<.5?.3:1);m.roughness=.3;}if(n==='polistirolo'||n==='interno')m.color=col(c.i||0x141517);if(n==='fascia_rossa')m.color=col(c.f);if(C.occ===2&&/lente/.test(n)){m.color=col(0x17191d);m.metalness=.7;m.roughness=.1;}
     if(n==='guscio'&&c.r!=null){const p=o.geometry.attributes.position,q=new Float32Array(p.count*3),c0=col(c.g),c1=col(c.r),c2=col(c.r2),ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x;};for(let i=0;i<p.count;i++){const a=Math.abs(p.getX(i)),k1=ss(.016,.019,a)*(1-ss(.036,.039,a)),k2=ss(.058,.061,a)*(1-ss(.078,.081,a)),k=c0.clone().lerp(c1,k1).lerp(c2,k2);q.set([k.r,k.g,k.b],i*3);}o.geometry=o.geometry.clone();o.geometry.setAttribute('color',new T.BufferAttribute(q,3));m.color.set(0xffffff);m.vertexColors=true;m.needsUpdate=true;}});});
   if(C.casco==='papa'&&!C.occ)occ.forEach(o=>o.visible=false);}
  if(C.casco==='papa'&&!C.occ){const e=EX.occhioL,oc=mat(0xf4f2ee,.3),ir=mat(C.ciuffi?0x4d7590:0x55402c,.25),pu=mat(0x080808,.2),so=mat(parseInt(P.hair.slice(1),16),.9);for(const s of[-1,1]){const g=new T.Group();g.position.set(s*e[0],e[1],e[2]);for(const[r,t,m]of[[.0125,Math.PI,oc],[.0126,.46,ir],[.01268,.2,pu]]){const o=new T.Mesh(new T.SphereGeometry(r,18,14,0,7,0,t),m);o.rotation.x=Math.PI/2;g.add(o);}h.add(g);filo(h,[V(s*(e[0]-.014),e[1]+.019,e[2]+.0165),V(s*(e[0]+.002),e[1]+.0235,e[2]+.0135),V(s*(e[0]+.019),e[1]+.019,e[2]+.001)],.0022,so);}}
  if(C.ciuffi){let r=5;const R=()=>(r=(r*9301+49297)%233280)/233280,m=mat(0xd9b45a,.9);for(let k=0;k<14;k++){const u=R()*2-1,o=new T.Mesh(new T.ConeGeometry(.008,.05,6),m);const su=k<9;o.position.set(u*(su?.05:.055),su?te.cima+.020-.012*u*u*3:te.cima*.60,su?-.01+R()*.06:te.fronte+.002);o.rotation.set(su?-.7+R()*.5:2.3,0,-u*.8);h.add(o);}}}
 // via la bici vecchia
 const kids=lean.children.slice();for(let k=K.i0;k<K.i1;k++)kids[k].visible=false;K.spR.parent.visible=K.spF.parent.visible=false;for(let k=kids.indexOf(K.ring);k<kids.length;k++)if(kids[k]!==RID.obj&&!legs.some(l=>l.sole===kids[k]||l.ft===kids[k]))kids[k].visible=false;
 // ---- posizione in sella: per Max, Angelo e Ricky resta quella del bike fit; per i nuovi si calcola dalle misure del corpo ----
 const L=RID.lens,LG=L.Lth+L.Lsh,arm=L.Lua+L.Lfa,TL=RID.torsoLen,BB=V(0,.32,0),CR=FIT.CR;let sad,A=AX,Rr=RW+.003,dx=crono?.016:mtb?0:.012;
 if(mtb){Rr=.368;A={r:V(0,y0+Rr,.437),f:V(0,y0+Rr,-.72)};}
 if(C.fuso){sad=C.bici?V(0,1.080,.172):K.who==='ricky'?V(0,1.046,.20):V(0,1.098,.20);}
 else{const an=(crono?80.5:mtb?74.5:73.8)*Math.PI/180;let S=.5;for(;S<.95;S+=.002){const H=V(0,BB.y+S*Math.sin(an)+.06,BB.z+S*Math.cos(an));let m=0;for(let q=0;q<6.3;q+=.1)m=Math.max(m,H.distanceTo(V(0,BB.y+CR*Math.sin(q)+.07,BB.z+CR*Math.cos(q)+.07)));if(m>LG*.966)break;}
  sad=V(0,BB.y+S*Math.sin(an),BB.z+S*Math.cos(an));const hip=sad.clone().add(V(0,.090,crono?-.055:-.012)),lt=(crono?74:C.lean)*Math.PI/180,sho=hip.clone().add(V(0,Math.cos(lt)*TL,-Math.sin(lt)*TL));
  FIT.hip=hip;FIT.sho=sho;FIT.head=sho.clone().add(crono?V(0,.11,-.14):V(0,.130,-.135));
  if(crono)sad.add(V(0,-.006,.050));
  if(C.tipo==='strada'){FIT.hx=.205;FIT.hand=V(0,Math.max(.925,Math.min(1.0,sho.y-arm*.68)),Math.max(-.80,Math.min(-.655,sho.z-arm*.56)));}
  if(mtb){FIT.hx=.325;FIT.hand=V(0,Math.max(.96,sho.y-arm*.70),sho.z-arm*.50);}
  const k=LG/.927;FIT.stH=V(0,.98*k+(mtb?.02:0),-.02);if(crono){FIT.stS=V(0,FIT.stH.y+TL*.94,-.30);FIT.stHd=FIT.stS.clone().add(V(0,.17,-.07));FIT.stHn=V(.11,.99,-.56);}else{FIT.stS=FIT.stH.clone().add(V(0,TL*.86,-TL*.50));FIT.stHd=FIT.stS.clone().add(V(0,.16,-.08));FIT.stHn=V(FIT.hx,FIT.hand.y,FIT.hand.z);}}
 const mCa=new T.MeshStandardMaterial({map:matCat(),roughness:.35,metalness:DET<.5?.1:.5,side:2});let PU,RR,RF,CO,PG,rc=.108;
 const riposo=(s,Ax)=>{const M4=(x,y)=>new T.Matrix4().makeBasis(x,y,new T.Vector3().crossVectors(x,y));return new T.Quaternion().setFromRotationMatrix(M4(V(0,1,0),V(-s,0,0)).multiply(M4(V(s,0,0),Ax.clone()).transpose()));};
 const mg=mat(parseInt(P.glove.slice(1),16),.6),ms=mat(parseInt(P.skin.slice(1),16),.55);
 if(crono){if(C.bici)superslice(lean,AX);else superslice(lean,AX,B,sad);const z=PX(898,171),Ax=V(0,.72,-.69).normalize();
  PU=[-1,1].map(s=>{const g=new T.Group(),c=V(.056*s,z[1],z[0]);g.position.copy(c);lean.add(g);pugno(g,V(0,0,0),Ax,V(s,0,0),V(0,-.69,-.72).normalize(),.0145,mg,mg,{passo:.0195});return{g,c,q:riposo(s,Ax),s};});
  sella(lean,sad.clone(),true).rotation.x=-.05;faro(lean,V(0,Math.min(.965,sad.y-.115),.165));}
 else if(mtb){const HB=V(0,A.f.y+.50,A.f.z+.232),ha=67*Math.PI/180,HT=HB.clone().add(V(0,Math.sin(ha)*.095,Math.cos(ha)*.095));telaioMtb(lean,B,A,sad,HT,HB,FIT.hand);
  PU=[-1,1].map(s=>{const g=new T.Group(),c=V(FIT.hx*s,FIT.hand.y-.016,FIT.hand.z+.016);g.position.copy(c);lean.add(g);pugno(g,V(0,0,0),V(-s,0,0),V(0,.80,.60).normalize(),V(0,.60,-.80).normalize(),.0168,mg,P.mezzi?ms:mg,{mezzi:P.mezzi,giro:3.9,da:-.1,passo:.0190});return{g,c,q:null,s};});
  sella(lean,sad.clone().add(V(0,-.004,.028)),false);faro(lean,V(0,sad.y-.10,sad.z+.035));rc=.066;}
 else{telaioStrada(lean,B,AX,sad.clone().add(V(0,0,0)),FIT);const HT=V(0,...PC(668,197).reverse());manubrioStrada(lean,FIT.hx,FIT.hand,HT,B.nastro||0x141517);
  PU=[-1,1].map(s=>{const g=new T.Group(),c=V(s*FIT.hx,FIT.hand.y-.012,FIT.hand.z-.004);g.position.copy(c);lean.add(g);pugno(g,V(0,0,0),V(0,.18,-.984).normalize(),V(s*.62,.78,0).normalize(),V(s*.78,-.62,0).normalize(),.0190,mg,P.mezzi?ms:mg,{mezzi:P.mezzi,giro:2.9,da:-.1,passo:.0190});return{g,c,q:null,s};});
  sella(lean,sad.clone().add(V(0,-.004,C.fuso?0:.028)),false);faro(lean,V(0,sad.y-.115,PC(404,0)[0]+(sad.z-PC(404,0)[0])*.62+.030));rc=.100;}
 RR=ruota(lean,A.r,Rr,B.disco?.05:crono?.080:mtb?.024:B.prof,mtb?28:20);RF=ruota(lean,A.f,Rr,crono?(B.prof||.050):mtb?.024:B.prof,mtb?28:20);if(C.bici){lean.remove(RF);RF=ruota(lean,A.f,Rr,.050,20);}
 if(mtb||B.tass){tacchetti(RR,Rr);tacchetti(RF,Rr);}if(B.disco)disco(RR,Rr,B.li&&K.who==='pippo'?0x2f7be0:B.tel);
 const cx=.0675;CO=crono||K.who==='papa'?corona(lean,V(.066,.32,0),rc):guarnitura(lean,V(.066,.32,0),rc,!mtb&&!B.tass);PG=pignoni(lean,A.r,.030,.062);cambio(lean,.050,A.r,.042,{x:cx,y:.32,z:0,r:rc-.002},mCa);catena(lean,[V(cx,.32+rc-.002,0),V(.050,A.r.y+.040,A.r.z)],mCa);
 sc.traverse(o=>{if(o.isMesh&&!o.material.isShadowMaterial&&!o.material.isMeshBasicMaterial){o.castShadow=true;o.receiveShadow=true;}});
 {const sal=new Set([RID.obj,RR,RF,CO,PG,...PU.map(p=>p.g)]);legs.forEach(l=>{sal.add(l.sole);sal.add(l.ft);});K.crankArms.forEach(o=>sal.add(o));unisci(lean,sal);[RR,RF,CO,PG,...PU.map(p=>p.g)].forEach(g=>unisci(g,new Set()));RID.obj.traverse(o=>{if(o.isBone&&/^foot/.test(o.name))unisci(o,new Set());});}
 const mz=V(crono?.056+0:FIT.hx,0,0),giro=crono?-1.25:mtb?-.15:-.55,ap=[V(-.30,-.7,.9),V(.30,-.7,.9)],apm=[V(-.75,-.35,.7),V(.75,-.35,.7)];
 return{livello:Q,scheda:scheda(rd),dx,ruotaD:RR,asseD:A.r.clone(),raggioD:Rr,portale(g){g.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(conv);});},
  // ritocchi alla posa: mani che stringono, gomiti, e per i nuovi caviglie e bacino vivi
  posa(p,crank,st){p.mano={giro:giro*(crono?1-st:1),chiudi:0};if(!crono)for(const h of p.hands){h.x+=0;h.y+=.010;h.z+=.010;}
   if(!C.fuso){p.look=crono?p.look:0;if(st<.01)p.elbowBend=crono?V(0,-1,.2):mtb?apm:ap;const k=Math.cos(crank)*(1-st);p.hip.x+=k*.008;p.sho.x-=k*.006;
    p.ankles.forEach((a,i)=>{const q=crank+(i?Math.PI:0),an=(-.10-.17*Math.sin(q+.4))*(i?1:1-st)*(st>.5&&!i?0:1),t=p.toes[i],o=V(a.x,a.y-.07,a.z-.07),X=V(1,0,0),da=a.clone().sub(o).applyAxisAngle(X,an),dt=t.clone().sub(o).applyAxisAngle(X,an);a.copy(o).add(da);t.copy(o).add(dt);});}
   return p;},
  tick(crank){const p0=RID.obj.userData.P;if(!p0)return;const st=p0.fermo||0,x0=K.root.position.x;SOLE.position.x=-2.4+x0;SOLE.target.position.x=x0;
   PU.forEach((p,i)=>{const h=p0.hands[i],x=p.s*(FIT.hx+dx),e=crono?0:.010;p.g.position.set(p.c.x+(h.x-x),p.c.y+(h.y-e-FIT.hand.y)-(crono?st*.022:0),p.c.z+(h.z-e-FIT.hand.z)+(crono?st*.012:0));if(p.q)p.g.quaternion.set(0,0,0,1).slerp(p.q,st);});
   legs.forEach((l,i)=>{const e=K.crankArms[i].position;l.sole.position.set(i?.1:-.1,2*e.y-FIT.bb.y-.065,2*e.z-.04);});
   RR.rotation.x=RF.rotation.x=PG.rotation.x=K.spR.rotation.x;CO.rotation.x=-crank;}};}
window.CicloNuovi={attivo,livello,monta,tipo,Avatar:CicloMaxAvatar,nomi:Object.fromEntries(Object.keys(CFG).filter(k=>!CFG[k].fuso).map(k=>[k,CFG[k].nome])),casco:w=>CFG[w]?CFG[w].casco:w,ha:w=>!!CFG[w]};
})();
