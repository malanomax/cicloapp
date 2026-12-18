// MALANOMAX | CICLOAPP — collegamento a Intervals.icu (18/12/2026)
// Ognuno mette la sua API key (e se vuole l'ID atleta) nel Menu Atleta: restano solo in questo browser.
// Serve a: leggere l'FTP e gli allenamenti bici di oggi, trasformarli in blocchi di watt per l'ERG,
// e caricare l'uscita su Intervals già abbinata all'allenamento del calendario.
(function () {
  'use strict';
  const K = 'cicloapp.icu', KW = 'cicloapp.wk', API = 'https://intervals.icu/api/v1';
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  const oggi = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  // zone di potenza come nella pedalata (frazione di FTP, sigla, colore)
  const ZONE = [[0.55, 'Z1', '#9aa3a8'], [0.75, 'Z2', '#3f8cff'], [0.9, 'Z3', '#3ccf6b'], [1.05, 'Z4', '#ffd23f'], [1.2, 'Z5', '#ff8a3d'], [9, 'Z6', '#ff4d4d']];
  const zona = f => ZONE.find(z => f < z[0]) || ZONE[5];

  function conn() { const c = ls.get(K, null); return c && c.key ? c : null; }
  async function api(path, opt, c) {
    c = c || conn(); if (!c) throw new Error('Intervals non collegato');
    opt = opt || {}; const h = Object.assign({ Authorization: 'Basic ' + btoa('API_KEY:' + c.key) }, opt.headers || {});
    const r = await fetch(API + path, Object.assign({}, opt, { headers: h }));
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { }
    if (r.status === 401 || r.status === 403) throw new Error('chiave non valida (controlla API key e ID atleta)');
    if (!r.ok) throw new Error('Intervals HTTP ' + r.status + (j && (j.error || j.message) ? ': ' + (j.error || j.message) : ''));
    return j;
  }
  const aid = c => encodeURIComponent((c.id || '0').trim());

  // FTP bici dalle impostazioni sport (Ride / VirtualRide)
  function ftpDa(a) {
    const s = (a && a.sportSettings) || [];
    const r = s.find(x => (x.types || []).some(t => t === 'VirtualRide')) || s.find(x => (x.types || []).some(t => t === 'Ride'));
    return r && r.ftp ? Math.round(r.ftp) : null;
  }
  async function collega(key, id) {
    key = String(key || '').trim(); id = String(id || '').trim();
    if (!key) throw new Error('manca la API key');
    if (id && !/^i?\d+$/.test(id)) throw new Error('l’ID atleta è tipo i123456');
    const c = { key, id: id || '0' };
    const a = await api('/athlete/' + aid(c), null, c);
    const nome = ((a && (a.firstname || a.name)) || '') + (a && a.lastname ? ' ' + a.lastname : '');
    const out = { key, id: a && a.id ? String(a.id) : c.id, nome: nome.trim() || 'atleta', ftp: ftpDa(a), t: Date.now() };
    ls.set(K, out); return out;
  }
  function scollega() { ls.del(K); ls.del(KW); }
  async function aggiornaFtp() { const c = conn(); if (!c) return null; const a = await api('/athlete/' + aid(c)); const f = ftpDa(a); if (f) { c.ftp = f; ls.set(K, c); } return c; }

  // ---- allenamenti ----
  // watt di un passo: %ftp, w, zona di potenza; null = libero (niente ERG)
  function wattDi(p, ftp, k) {
    if (!p) return null; const u = p.units || '%ftp';
    const v = p[k] != null ? p[k] : (p.value != null ? p.value : (p.start != null ? p.start : p.end));
    if (v == null) return null;
    if (u === 'w') return v;
    if (u === 'power_zone') { const z = Math.max(1, Math.min(6, Math.round(v))); const lo = [0, 0.55, 0.75, 0.9, 1.05, 1.2][z - 1], hi = [0.55, 0.75, 0.9, 1.05, 1.2, 1.5][z - 1]; return ftp * (lo + hi) / 2; }
    return ftp * v / 100; // %ftp (e %mmp trattato come %ftp)
  }
  function cadTxt(c) { if (!c) return ''; if (c.start != null && c.end != null) return c.start + '–' + c.end + ' rpm'; return c.value != null ? c.value + ' rpm' : ''; }
  // passi annidati e ripetute → elenco piatto {d secondi, w0, w1 (watt), c cadenza, txt, rep}
  function blocchi(doc, ftp) {
    const out = [];
    const giro = (steps, rep) => (steps || []).forEach(s => {
      if (s.steps && s.steps.length) { const n = Math.max(1, s.reps || 1); for (let i = 0; i < n; i++) giro(s.steps, n > 1 ? (i + 1) + '/' + n : rep); return; }
      const d = Math.round(s.duration || 0); if (d <= 0) return;
      const p = s.power; let w0 = null, w1 = null;
      if (p && !s.freeride) {
        if (p.start != null && p.end != null) { w0 = wattDi(p, ftp, 'start'); w1 = wattDi(p, ftp, 'end'); }
        else { w0 = w1 = wattDi(p, ftp, 'value'); }
      }
      out.push({ d, w0: w0 == null ? null : Math.round(w0), w1: w1 == null ? null : Math.round(w1), c: cadTxt(s.cadence), txt: s.text || (s.warmup ? 'Riscaldamento' : s.cooldown ? 'Defaticamento' : ''), rep: rep || '' });
    });
    giro(doc && doc.steps, '');
    let t = 0; out.forEach(b => { b.t0 = t; t += b.d; });
    return out;
  }
  // note dell'allenatore: le righe della descrizione che non sono passi
  function note(desc) {
    return String(desc || '').split('\n').map(s => s.trim()).filter(s => s && !/^-/.test(s) && !/^\d+\s*x$/i.test(s)).join(' ').slice(0, 400);
  }
  async function allenamentiOggi(ftpApp) {
    const c = conn(); if (!c) return [];
    const d = oggi();
    const ev = await api('/athlete/' + aid(c) + '/events?oldest=' + d + '&newest=' + d + '&category=WORKOUT');
    const ftp = c.ftp || ftpApp || 250;
    return (ev || []).filter(e => /Ride$/.test(e.type || '') && e.workout_doc && (e.workout_doc.steps || []).length && !e.paired_activity_id)
      .map(e => {
        const b = blocchi(e.workout_doc, ftp), dur = b.reduce((s, x) => s + x.d, 0);
        return { id: e.id, nome: e.name || 'Allenamento', data: d, ftp, dur, tss: e.icu_training_load || null, note: note(e.description), b };
      }).filter(w => w.dur > 0 && w.b.some(x => x.w0 != null));
  }
  // allenamento scelto per la pedalata (vale solo oggi)
  function scelto() { const w = ls.get(KW, null); return w && w.data === oggi() && w.b && w.b.length ? w : null; }
  function scegli(w) { if (w) ls.set(KW, w); else ls.del(KW); }

  // disegno a blocchi (SVG, colori delle zone); cur = secondi fatti (opzionale)
  function svg(w, W, H, cur) {
    if (!w) return ''; const T = w.dur || 1, mx = Math.max(w.ftp * 1.3, ...w.b.map(b => Math.max(b.w0 || 0, b.w1 || 0))) * 1.05;
    const x = t => (t / T * W).toFixed(1), y = p => (H - (p / mx) * (H - 4)).toFixed(1);
    let s = '';
    w.b.forEach(b => {
      const a = b.w0 == null ? w.ftp * 0.4 : b.w0, e = b.w1 == null ? a : b.w1, col = b.w0 == null ? 'rgba(255,255,255,.25)' : zona(((a + e) / 2) / w.ftp)[2];
      s += `<polygon points="${x(b.t0)},${H} ${x(b.t0)},${y(a)} ${x(b.t0 + b.d)},${y(e)} ${x(b.t0 + b.d)},${H}" fill="${col}" stroke="rgba(0,0,0,.35)" stroke-width=".6"/>`;
    });
    s += `<line x1="0" x2="${W}" y1="${y(w.ftp)}" y2="${y(w.ftp)}" stroke="rgba(255,255,255,.5)" stroke-dasharray="4 4"/>`;
    return s;
  }
  // watt del bersaglio al secondo t; null = fuori dall'allenamento o passo libero
  function bersaglio(w, t) {
    if (!w) return null; for (let i = 0; i < w.b.length; i++) { const b = w.b[i]; if (t < b.t0 + b.d) { if (b.w0 == null) return { i, b, w: null }; const f = (t - b.t0) / b.d; return { i, b, w: Math.round(b.w0 + (b.w1 - b.w0) * f) }; } }
    return null;
  }

  // ---- caricamento dell'uscita (FIT) abbinata all'allenamento ----
  async function carica(fit, info) {
    const c = conn(); if (!c) throw new Error('Intervals non collegato');
    const q = new URLSearchParams(); ['name', 'description', 'external_id', 'paired_event_id'].forEach(k => { if (info && info[k] != null && info[k] !== '') q.set(k, info[k]); });
    const fd = new FormData(); fd.append('file', new Blob([fit], { type: 'application/octet-stream' }), (info && info.file) || 'cicloapp.fit');
    const j = await api('/athlete/' + aid(c) + '/activities?' + q.toString(), { method: 'POST', body: fd });
    const id = j && (j.id || (j.activities && j.activities[0] && j.activities[0].id));
    // se Intervals non l'ha abbinata da solo, la abbino io all'allenamento del calendario
    if (id && info && info.paired_event_id) {
      try { const a = await api('/activity/' + encodeURIComponent(id)); if (a && String(a.paired_event_id || '') !== String(info.paired_event_id)) await api('/activity/' + encodeURIComponent(id), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paired_event_id: +info.paired_event_id }) }); } catch (e) { }
    }
    return { ok: true, id };
  }

  window.CicloICU = { conn, collega, scollega, aggiornaFtp, allenamentiOggi, blocchi, scelto, scegli, svg, bersaglio, carica, zona, oggi };
})();
