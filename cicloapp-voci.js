// MALANOMAX | CICLOAPP — avvisi vocali (23/12/2026)
// Telecronista (Fenrir) + commento tecnico (Algenib): frasi registrate una volta con Google Gemini-TTS, nessun costo d'uso.
// Le frasi stanno in cicloapp-voci.bin (indice JSON in testa, poi gli mp3): si scarica una volta e suona anche se la rete balla.
// Questo file legge soltanto lo stato della pedalata (window.cicloDati(): metri, velocità, segmenti, salite, allenamento): non cambia niente nell'app.
(function () {
  'use strict';
  // archivi con versione fissa: si riscaricano solo se cambiano
  const K = 'cicloapp.voci', O = Object.assign({ modo: 'voce', vol: 0.8, percorso: true, erg: true, commento: true, pubblico: true, punto: true, scheda: true, bere: true }, (() => { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch (e) { return {}; } })());
  const salva = () => { try { localStorage.setItem(K, JSON.stringify(O)); } catch (e) { } };
  let S = null; const dico = t => { try { window.cicloDati().log('🎙 ' + t); } catch (e) { } };
  const caso = p => Math.random() < p;

  // ---------- archivio delle frasi ----------
  // due archivi: il primo non cambia (resta quello già scaricato), il secondo ha i pezzi del punto ogni 5 km
  const ARCH = ['cicloapp-voci.bin?v=2026-12-23-0900', 'cicloapp-voci2.bin?v=2026-12-23-1200', 'cicloapp-voci3.bin?v=2026-12-25-1130'];
  let IDX = null, VAR = {}, carico = null;
  function carica() {
    if (carico) return carico;
    const prova = async (i, n) => {
      try {
        const r = await fetch(ARCH[i]); if (!r.ok) throw new Error('HTTP ' + r.status);
        const b = await r.arrayBuffer(), l = new DataView(b).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))); IDX = IDX || {};
        Object.keys(j).forEach(k => { IDX[k] = [b, 4 + l + j[k][0], j[k][1]]; const m = k.match(/^(.+_[fa])\d+$/); if (m) (VAR[m[1]] = VAR[m[1]] || []).push(k); });
        dico('Avvisi vocali pronti (' + Object.keys(IDX).length + ' frasi)'); return true;
      } catch (e) {
        if (n < 4) { await new Promise(r => setTimeout(r, 5000 * n)); return prova(i, n + 1); }
        dico('Avvisi vocali non caricati (' + e.message + ')' + (i === 2 ? ': manca il ricordo di bere e mangiare' : i ? ': manca il punto ogni 5 km' : ': restano i bip')); if (!i) carico = null; return false;
      }
    };
    return (carico = prova(0, 1).then(ok => { if (ok) prova(1, 1).then(() => prova(2, 1)); return ok; }));
  }
  const ult = {};
  function scegli(f) { // una variante a caso, mai la stessa due volte di fila
    const a = VAR[f]; if (!a) return null; let b = a.filter(k => k !== ult[f]); if (!b.length) b = a;
    return (ult[f] = b[Math.floor(Math.random() * b.length)]);
  }

  // ---------- audio ----------
  let AC = null, finoA = 0, ses = 0, attive = [];
  function audio() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    if (!AC) AC = new C(); if (AC.state === 'suspended') AC.resume().catch(() => { }); return AC;
  }
  ['pointerdown', 'keydown'].forEach(e => addEventListener(e, () => { if (O.modo !== 'muto') audio(); }, { passive: true, capture: true }));
  function nota(f, ms, dopo) {
    const A = audio(); if (!A || O.modo === 'muto') return; const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + (dopo || 0) / 1000, e = t + ms / 1000, L = 0.16 * O.vol + 0.001;
    o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(L, t + 0.015); g.gain.setValueAtTime(L, e - 0.04); g.gain.exponentialRampToValueAtTime(0.0001, e);
    o.connect(g).connect(A.destination); o.start(t); o.stop(e + 0.02);
  }
  const SUONI = { parte: [[660, 120, 0], [880, 120, 150], [1175, 260, 300]], inizio: [[660, 130, 0], [990, 200, 170]], fine: [[990, 130, 0], [660, 200, 170]], arrivo: [[784, 130, 0], [988, 130, 150], [1175, 130, 300], [1568, 420, 450]], erg: [[880, 140, 0]], punto: [[880, 110, 0], [1175, 160, 150]] };
  const suona = n => (SUONI[n] || []).reduce((m, [f, ms, d]) => { nota(f, ms, d); return Math.max(m, d + ms); }, 0);
  let rum = null;
  function folla(sec, forza, t0) { // pubblico: fruscio filtrato che sale e scende
    const A = audio(); if (!A || !O.pubblico || O.modo !== 'voce') return;
    if (!rum) { rum = A.createBuffer(1, A.sampleRate * 3, A.sampleRate); const d = rum.getChannelData(0); for (let i = 0; i < d.length; i++)d[i] = Math.random() * 2 - 1; }
    const m = A.createGain(), t = t0, L = 0.13 * forza * O.vol; m.gain.setValueAtTime(0.0001, t); m.gain.linearRampToValueAtTime(L, t + 0.7); m.gain.setValueAtTime(L, t + sec * 0.6); m.gain.linearRampToValueAtTime(0.0001, t + sec); m.connect(A.destination);
    [[600, 1.2, 1, 3.1], [1100, 2, 0.8, 4.7], [2100, 2.5, 0.35, 6.3]].forEach(([f, q, g, lf]) => {
      const n = A.createBufferSource(), k = A.createBiquadFilter(), w = A.createGain(), o = A.createOscillator(), og = A.createGain();
      n.buffer = rum; n.loop = true; k.type = 'bandpass'; k.frequency.value = f; k.Q.value = q; w.gain.value = g; o.frequency.value = lf; og.gain.value = g * 0.35;
      o.connect(og); og.connect(w.gain); n.connect(k); k.connect(w); w.connect(m); n.start(t, Math.random() * 2); o.start(t); n.stop(t + sec); o.stop(t + sec); attive.push(n);
    });
  }
  const FOLLA = { parte: [5, .6], cima: [5, .7], finesegm: [5, .7], finedoppia: [6, .9], record: [7, 1], ultimi: [5, .8], arrivo: [9, 1], ergfine: [6, .7] };

  // ---------- coda: un avviso alla volta, quelli vecchi si buttano ----------
  const Q = []; let occ = false; const storia = [];
  // voce di Chrome («Google italiano», gratis) per i nomi dei segmenti; se internet non risponde entro 3 s passa alla voce italiana del computer
  function parla(testo) {
    const X = window.speechSynthesis; if (!X) return Promise.resolve();
    const V = X.getVoices().filter(v => /^it/i.test(v.lang)), G = V.find(v => /google/i.test(v.name)), L = V.find(v => v.localService);
    const una = (voce, attesa) => new Promise(ok => {
      const u = parla.u = new SpeechSynthesisUtterance(testo); u.lang = 'it-IT'; if (voce) u.voice = voce; u.rate = 1.05; u.volume = O.vol; let ch = false, k2 = 0;
      const fine = b => { if (!ch) { ch = true; clearTimeout(k1); clearTimeout(k2); if (!b) X.cancel(); ok(b); } }, k1 = setTimeout(() => fine(false), attesa);
      u.onstart = () => { clearTimeout(k1); k2 = setTimeout(() => fine(false), 5000 + testo.length * 110); }; u.onend = () => fine(true); u.onerror = () => fine(false); X.speak(u);
    });
    let partita = false; return una(G || L, 3000).then(b => { partita = b; const s = ses; return partita || !G || !L ? b : new Promise(r => setTimeout(r, 150)).then(() => s === ses && una(L, 3000)); });
  }
  if (window.speechSynthesis) speechSynthesis.getVoices();
  function di(tipo, suono, frasi, vale, testo) {
    if (O.modo === 'muto') return; storia.push(tipo + ': ' + (testo || frasi.filter(Boolean).join(' + '))); if (storia.length > 60) storia.shift();
    Q.push({ tipo, suono, frasi: frasi.filter(k => k && IDX && IDX[k]), testo, scade: performance.now() + (vale || 6000) }); if (!occ) gira();
  }
  async function gira() {
    occ = true; const s = ses;
    while (Q.length && s === ses) {
      const x = Q.shift(); if (performance.now() > x.scade) continue;
      try {
        const A = audio(); if (!A) break; const voce = O.modo === 'voce' && A.state === 'running' ? x.frasi : [];
        const pezzi = await Promise.all(voce.map(k => A.decodeAudioData(IDX[k][0].slice(IDX[k][1], IDX[k][1] + IDX[k][2])))); if (s !== ses) break;
        let t = A.currentTime + suona(x.suono) / 1000 + 0.06; const t0 = t;
        pezzi.forEach((b, i) => { // tutto in orario sull'orologio audio: nessuno stacco anche se il 3D è pesante
          const o = A.createBufferSource(), g = A.createGain(), k = voce[i]; g.gain.value = O.vol * 1.1; o.buffer = b; o.connect(g).connect(A.destination); o.start(t); attive.push(o);
          t += b.duration + (/_a\d+$/.test(k) ? 0.15 : /_f\d+$/.test(k) ? 0.11 : 0.02);
        });
        if (pezzi.length && FOLLA[x.tipo]) folla(FOLLA[x.tipo][0], FOLLA[x.tipo][1], t0);
        await new Promise(r => setTimeout(r, Math.max(250, (t - A.currentTime) * 1000 + (x.testo ? 60 : 250))));
        if (x.testo && O.modo === 'voce' && s === ses) { await parla(x.testo); await new Promise(r => setTimeout(r, 200)); }
      } catch (e) { console.warn('voci', e); }
      attive = attive.slice(-6);
    }
    if (s === ses) occ = false;
  }
  function zitto() { ses++; if (window.speechSynthesis) speechSynthesis.cancel(); Q.length = 0; occ = false; attive.forEach(o => { try { o.stop(); } catch (e) { } }); attive = []; }

  // ---------- numeri: dal valore vero al pezzo registrato ----------
  const kLen = m => m < 950 ? 'm' + Math.max(300, Math.round(m / 100) * 100) : m < 5250 ? 'm' + Math.max(1000, Math.round(m / 500) * 500) : m < 20500 ? 'm' + Math.round(m / 1000) * 1000 : 'm99999';
  const kPct = p => { p = Math.round(p); return p < 2 ? null : p > 15 ? 'p99' : 'p' + p; };
  const kWatt = w => { const x = w <= 402 ? Math.round(w / 5) * 5 : Math.round(w / 10) * 10; return x >= 60 && x <= 500 ? 'w' + x : null; };
  const kTempo = s => 't' + Math.round(s);
  const F = f => scegli(f + '_f'), C = (f, p) => O.commento && caso(p) ? scegli(f + '_a') : null;

  // ---------- scheda del segmento, detta poco dopo l'inizio ----------
  const vir = x => String(Math.round(x * 10) / 10).replace('.', ',').replace('-', '');
  const metri = m => m < 1000 ? Math.round(m / 10) * 10 + ' metri' : vir(m / 1000) === '1' ? '1 chilometro' : vir(m / 1000) + ' chilometri';
  const orario = t => { t = Math.round(t); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60, a = []; if (h) a.push(h === 1 ? '1 ora' : h + ' ore'); if (m) a.push(m === 1 ? '1 minuto' : m + ' minuti'); if (s) a.push(s === 1 ? '1 secondo' : s + ' secondi'); return a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1] : a[0] || ''; };
  const pulito = n => String(n || '').replace(/CICLOAPP|RULLIN/g, '').replace(/[^\p{L}\p{N}\s'’.,()/-]/gu, ' ').replace(/[()/]| - |_/g, ' ').replace(/\s+/g, ' ').trim();
  // solo i segmenti (Max 23/12: sulle salite i telecronisti dicono già lunghezza e pendenza); se salita e segmento partono insieme e sono lunghi uguali (±20%) non le ripete
  function scheda(g) {
    const x = g.se.q, avg = +x.avg || 0, max = +x.max || 0, detto = !!g.sa && Math.abs(g.sa.len - g.se.len) <= 0.2 * g.sa.len; let t = 'Segmento: ' + (pulito(x.nome) || 'senza nome') + '. ' + (detto ? '' : metri(g.se.len) + '. ');
    if (avg >= 1) t += (detto ? (max > avg ? 'Pendenza massima ' + vir(max) + ' per cento. ' : '') : 'Pendenza media ' + vir(avg) + ' per cento' + (max > avg ? ', massima ' + vir(max) : '') + '. ') + Math.round(x.gain || g.se.len * avg / 100) + ' metri di dislivello. ';
    else t += avg <= -1 ? 'In discesa, media ' + vir(avg) + ' per cento. ' : 'Quasi tutto in pianura. ';
    if (x.pr) t += 'Il tuo record è ' + orario(x.pr) + '.';
    return t.trim();
  }

  // dati di una salita detti dalla voce di Google: alla partenza delle «Grandi salite» (col nome) o quando il percorso comincia già in salita
  function datiSalita(x, nome) {
    const max = +x.max || 0;
    return (nome ? pulito(nome) + '. ' : 'Si parte subito in salita. ') + metri(x.len) + ', pendenza media ' + vir(x.avg) + ' per cento' + (max > x.avg ? ', massima ' + vir(max) : '') + '. ' + Math.round(x.gain) + ' metri di dislivello' + (x.top ? ', cima a ' + Math.round(x.top) + ' metri' : '') + '.';
  }

  // ---------- eventi del percorso ----------
  let INI = null, FIN = null;
  // salita e segmento che partono entro `misti` metri = un annuncio solo; due dello stesso tipo si uniscono entro 60 m
  function gruppi(a, k, misti) { const o = a.slice().sort((p, q) => p[k] - q[k]), out = []; while (o.length) { const g = [o.shift()]; while (o.length && o[0][k] - g[0][k] <= (g.some(e => e.sal === o[0].sal) ? 60 : misti)) g.push(o.shift()); out.push({ x: g[0][k], sa: g.find(e => e.sal), se: g.find(e => !e.sal), fatto: false }); } return out; }
  function prepara() {
    const { CLIMBS, SEGS, LEN } = S;
    const E = CLIMBS.map(c => ({ sal: true, da: c.a, a: c.b, len: c.len, avg: c.avg, c })).concat(SEGS.map(q => ({ sal: false, da: q.da, a: q.a, len: q.a - q.da, q })));
    INI = gruppi(E, 'da', 200); FIN = gruppi(E.filter(e => e.len >= 400), 'a', 60).filter(g => g.x < LEN - 150);
  }
  let pd = null, pt = 0, prun = false, partito = false, ultimi = false, nseg = 0, kp = 0, pend = 0, bp = 0, bpend = 0;
  function percorso(d, t, run, vv, wk) {
    const { LEN, SEGS, segRes } = S;
    if (!INI) prepara();
    if (pd == null || d < pd - 5 || t < pt - 1) { // inizio o ritorno indietro
      INI.forEach(g => { g.fatto = g.x <= d; g.detta = (g.se ? g.se.da : g.x) < d - 5; }); kp = Math.floor(S.rideDist / 5000); pend = 0; bp = Math.floor(t / 1200); bpend = 0; FIN.forEach(g => { g.fatto = g.x <= d; g.cima = g.x <= d; }); if (LEN - d > 100) ultimi = false; if (t < 1) partito = false; nseg = segRes.length;
    }
    ricorda(d, t, run, vv, wk);
    if (d - pd > 60) FIN.forEach(g => { if (g.x <= d) g.fatto = g.cima = true; });
    if (O.percorso) {
      if (run && !partito && d < 40 && t < 6) { partito = true; di('parte', 'parte', [F('parte'), C('parte', 0.5)]);
        const su = S.CLIMBS.find(c => c.a <= d + 40), testo = S.grande ? datiSalita(S.grande, S.grande.nome) : su ? datiSalita(su) : ''; if (O.scheda && testo && !wk) di('scheda', '', [], 20000, testo); }
      if (run && !wk) {
        const lead = Math.max(100, 12 * vv);
        for (const g of INI) {
          const r = g.x - d; if (g.fatto || r > lead) continue; g.fatto = true; if (r < 15) continue;
          const q = r > 85 && r < 113 ? '100' : 'poco', s = g.sa;
          const gia = s && S.grande && O.scheda && s.len >= 0.8 * S.grande.len; // numeri già detti alla partenza
          if (s) di(g.se ? 'doppia' : 'salita', 'inizio', [F((g.se ? 'doppia' : 'salita') + q), gia ? null : kLen(s.len), gia ? null : kPct(s.avg), C(s.avg >= 7 ? 'salitadura' : 'salita', 0.5)]);
          else di('segmento', 'inizio', [F('segm' + q), C('segm', 0.5)]);
        }
        for (const g of INI) {
          const e = g.se, r = d - (e ? e.da : g.x); if (g.detta || r < 25) continue; g.detta = true;
          if (O.scheda && e && r < 200 && e.len >= 300 && e.a - d > 200) di('scheda', '', [], 15000, scheda(g));
        }
        for (const g of FIN) {
          const r = g.x - d;
          if (!g.fatto && r <= 100) { g.fatto = true; if (r > 40) { const n = g.sa && g.se ? 'finedoppia' : g.sa ? 'cima' : 'finesegm'; di(n, 'fine', [F(n), n === 'cima' ? C('cimaprima', 0.25) : null], 3500); } }
          if (!g.cima && r <= 0) { g.cima = true; if (g.sa && !g.se && r > -40) { const c = C('cima', 0.35); if (c) di('commento', '', [c], 4000); } }
        }
      }
      const k5 = Math.floor(S.rideDist / 5000); if (k5 > kp) { kp = k5; pend = k5 * 5; } // il punto ogni 5 km pedalati
      if (pend && (S.rideDist - pend * 1000 > 1500 || LEN - d < 400)) pend = 0;
      if (pend && run && O.punto && !occ && IDX && IDX['k' + pend]) { // aspetta un momento libero: niente salite, traguardi o cambi di blocco vicini
        const v12 = Math.max(100, 12 * vv) + 15 * vv, tg = S.tgt, lib = wk ? !tg || tg.b.t0 + tg.b.d - S.WK.t > 25 : !INI.some(g => !g.fatto && g.x > d && g.x - d < v12) && !FIN.some(g => !g.fatto && g.x > d && g.x - d < 100 + 15 * vv) && !INI.some(g => !g.detta && g.x <= d);
        if (lib) { const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), w = kWatt(S.wmed), b = 'b' + Math.round(S.hmed); di('punto', 'punto', [F('punto'), 'k' + pend, 'ptempo', h ? 't' + h * 3600 : null, m ? 't' + m * 60 : null, w && 'pmedia', w, IDX && IDX[b] && 'pcuore', b, C('punto', 0.5)]); pend = 0; }
      }
      if (run && !ultimi && LEN > 1000 && LEN - d <= 100) { ultimi = true; if (LEN - d > 40) di('ultimi', 'fine', [F('ultimi')], 3500); }
      if (segRes.length > nseg) { // segmento finito: record solo se vale (niente E-bike; sui segmenti Strava nessun aiuto)
        const r = segRes[segRes.length - 1], q = SEGS.find(x => x.id === r.id), aiuti = [...(r.aiu || [])], cic = !!(q && q.cic), vale = cic ? !aiuti.some(x => x.indexOf('E-bike') >= 0) : !(r.aiuto || aiuti.length);
        if (r.delta != null && r.delta < 0 && vale) di('record', 'arrivo', [F('record'), C('record', 1)], 15000);
        else if (LEN - d > 150 && !wk) di('segmfatto', '', [F('segmfatto'), r.delta != null && r.delta > 0 ? C('segmfatto', 0.5) : r.pr == null && cic && vale ? C('segmprimo', 1) : null], 8000);
      }
      if (prun && !run && d >= LEN - 1) di('arrivo', 'arrivo', [F('arrivo'), C('arrivo', 1)], 20000);
    }
    nseg = segRes.length; pd = d; pt = t; prun = run;
  }

  // ---------- bere e mangiare ogni 20 minuti (Max 25/12/2026): battuta del telecronista e risposta del commento tecnico ----------
  // vale per percorso e allenamento; niente se mancano meno di 8 minuti alla fine; aspetta fino a 3 minuti un momento libero
  function ricorda(d, t, run, vv, wk) {
    const m = Math.floor(t / 1200); if (m > bp) { bp = m; bpend = t; }
    if (!bpend || !run) return; const W = S.WK, u = wk && W && W.b[W.b.length - 1], media = S.rideDist / Math.max(1, t);
    if (!O.bere || t - bpend > 180 || (S.LEN - d) / Math.max(1, media) < 480 || (u && u.t0 + u.d - W.t < 480)) { bpend = 0; return; }
    if (occ || Q.length || !VAR.bere_f) return;
    const v12 = Math.max(100, 12 * vv) + 15 * vv, tg = S.tgt;
    if (wk ? tg && tg.b.t0 + tg.b.d - W.t <= 25 : INI.some(g => !g.fatto && g.x > d && g.x - d < v12) || FIN.some(g => !g.fatto && g.x > d && g.x - d < 100 + 15 * vv) || INI.some(g => !g.detta && g.x <= d)) return;
    const f = scegli('bere_f'); bpend = 0; di('bere', 'punto', [f, f.replace('_f', '_a')]);
  }

  // ---------- allenamento in ERG ----------
  let wi = -1, ann = -1, minu = -1, bip = 9, cmt = null, wfine = null;
  function allenamento(run) {
    const W = S.WK; if (!W) return; if (wfine == null) wfine = !!W.fine;
    if (W.fine && !wfine && O.erg) di('ergfine', 'arrivo', [F('ergfine'), C('ergfine', 1)], 15000); wfine = !!W.fine;
    if (!O.erg || !S.wk || !run) return;
    const g = S.tgt; if (!g) return; const b = g.b, i = g.i, rest = b.t0 + b.d - W.t, k = W.pct / 100, nx = W.b[i + 1];
    if (i !== wi) {
      const salto = i !== wi + 1; if (i < wi) ann = minu = -1;
      if (wi >= 0 && !salto && W.t - b.t0 < 1 && b.d >= 60 && b.w0 != null) { const duro = (b.w0 + b.w1) / 2 >= 0.76 * W.ftp; cmt = { t: W.t + 5, f: duro ? 'ergsu' : (b.w0 + b.w1) / 2 <= 0.65 * W.ftp ? 'ergrec' : null, i }; }
      wi = i; bip = 9;
    }
    if (cmt && W.t >= cmt.t) { if (cmt.f && cmt.i === i) { const c = C(cmt.f, 0.4); if (c) di('commento', '', [c], 4000); } cmt = null; }
    if (nx && b.d >= 25 && ann !== i && rest <= 10.3) {
      ann = i;
      if (rest > 8) {
        const t = kTempo(nx.d), a = b.w1 == null ? null : b.w1, z = nx.w0;
        if (z == null) di('erg', 'erg', [F('erglibero')], 2000);
        else if (Math.abs(nx.w1 - z) >= 0.08 * W.ftp && nx.d >= 60) di('erg', 'erg', [F('ergprog'), t], 2000);
        else if (z <= 0.65 * W.ftp && (a == null || z < a * 0.92)) di('erg', 'erg', [F('ergrec'), t], 2000);
        else if (a == null || Math.abs(z - a) >= 0.03 * W.ftp) di('erg', 'erg', [F(z >= 0.76 * W.ftp && (a == null || z > a) ? 'ergsu' : 'ergcambio'), t, kWatt(z * k)], 2000);
        else if ((nx.c || '') !== (b.c || '')) di('erg', 'erg', [F('ergcambio'), t], 2000);
      }
    }
    if (b.d >= 180 && minu !== i && rest <= 60 && b.w0 != null) { minu = i; if (rest > 57 && (b.w0 + b.w1) / 2 >= 0.76 * W.ftp) di('ergmin', 'erg', [F('ergmin'), C('ergmin', 0.5)], 4000); }
    if (b.d >= 15) { const s = Math.ceil(rest); if (s <= 3 && s >= 1 && s < bip) { bip = s; nota(880, 130); if (s === 1) nota(1320, 420, rest * 1000); } }
  }

  let err = 0;
  function tick() {
    if (O.modo === 'muto') { pd = null; return; }
    if (!window.cicloDati) return; // il programma non è ancora partito
    try { S = window.cicloDati(); percorso(S.dist, S.time, S.running, S.v, S.wk); allenamento(S.running); }
    catch (e) { if (err++ === 3) console.warn('voci', e); }
  }

  // ---------- Menu ----------
  function menu() {
    const n = document.getElementById('mNote'); if (!n || document.getElementById('mVoci')) return;
    const d = document.createElement('div'); d.className = 'mbox'; d.id = 'mVoci';
    d.innerHTML = '<b class="d">🎙 Avvisi vocali</b><div class="seg" id="vxModo"><button type="button" data-m="voce">Voce</button><button type="button" data-m="bip">Solo bip</button><button type="button" data-m="muto">Muto</button></div>' +
      '<div class="row" style="align-items:center"><span style="font-size:13px;color:var(--mut)">Volume</span><input id="vxVol" type="range" min="0.1" max="1" step="0.05" style="flex:1;accent-color:#f43316" aria-label="Volume degli avvisi"></div>' +
      [['percorso', 'Percorso: salite, segmenti, arrivo'], ['scheda', 'Descrizione dei segmenti'], ['punto', 'Il punto ogni 5 km'], ['bere', 'Bere e mangiare ogni 20 minuti'], ['erg', 'Allenamento in ERG'], ['commento', 'Commento tecnico'], ['pubblico', 'Pubblico in sottofondo']].map(([k, t]) => '<button type="button" class="sw" data-k="' + k + '" data-t="' + t + '"></button>').join('') + '<button type="button" id="vxProva">▶ Ascolta una prova</button>';
    n.before(d);
    const ui = () => {
      d.querySelectorAll('#vxModo button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === O.modo)); d.querySelector('#vxVol').value = O.vol;
      d.querySelectorAll('.sw').forEach(b => { b.textContent = b.dataset.t + ': ' + (O[b.dataset.k] ? 'sì' : 'no'); b.setAttribute('aria-pressed', !!O[b.dataset.k]); });
    };
    d.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.m) { O.modo = b.dataset.m; if (O.modo !== 'voce') zitto(); else carica(); }
      else if (b.dataset.k) O[b.dataset.k] = !O[b.dataset.k];
      else if (b.id === 'vxProva') { zitto(); audio(); if (O.modo === 'muto') return; const via = () => di('salita', 'inizio', [F('salita100'), 'm3000', 'p7', O.commento ? scegli('salitadura_a') : null]); if (O.modo === 'voce' && !IDX) { b.textContent = 'Carico le voci…'; carica().then(() => { b.textContent = '▶ Ascolta una prova'; via(); }); } else via(); return; }
      salva(); ui();
    });
    d.querySelector('#vxVol').addEventListener('input', e => { O.vol = +e.target.value; salva(); }); ui();
  }
  menu(); setInterval(tick, 100);
  setTimeout(() => { if (O.modo === 'voce') carica(); }, 2500);
  window.cicloVoci = () => ({ modo: O.modo, parla: occ, frasi: IDX ? Object.keys(IDX).length : 0, audio: AC ? AC.state : 'spento', avvisi: storia.slice(-20) }); // in console: stato e ultimi avvisi
})();
