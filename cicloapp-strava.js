// MALANOMAX CICLOAPP – collegamento a Strava tramite il ponte (Google Apps Script)
// Il ponte tiene nascosto il Client Secret: l'app fa solo il consenso, ritira i codici e li rinnova.
(function () {
  const PONTE = 'https://script.google.com/macros/s/AKfycbxXlqrUw-B5blwE1l9OOhx1LsSJPBYLYsmJNoRKb0j5mQEJ2b9ezI1QJ5rb-q3TQiY/exec';
  const CLIENT_ID = '308437';
  const SCOPE = 'read,read_all,profile:read_all,activity:read_all,activity:write';
  const KEY = 'cicloapp.strava';
  const API = 'https://www.strava.com/api/v3';

  const leggi = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const scrivi = o => { try { o ? localStorage.setItem(KEY, JSON.stringify(o)) : localStorage.removeItem(KEY); } catch (e) {} };
  const attendi = ms => new Promise(r => setTimeout(r, ms));

  // Apre il consenso di Strava in una finestra e aspetta che il ponte riceva i codici
  async function collega(onStato) {
    const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    const url = 'https://www.strava.com/oauth/authorize?client_id=' + CLIENT_ID +
      '&response_type=code&approval_prompt=auto&scope=' + encodeURIComponent(SCOPE) +
      '&redirect_uri=' + encodeURIComponent(PONTE) + '&state=' + state;
    const w = window.open(url, 'strava', 'width=560,height=760');
    if (!w) location.href = url; // popup bloccato: apro nella stessa scheda
    onStato && onStato('Accedi a Strava nella finestra che si è aperta e premi «Autorizza»…');
    const fine = Date.now() + 5 * 60 * 1000;
    while (Date.now() < fine) {
      await attendi(2500);
      let j;
      try { j = await (await fetch(PONTE + '?action=get&state=' + state)).json(); } catch (e) { continue; }
      if (j.pending) continue;
      if (!j.access_token) throw new Error(j.error || 'collegamento non riuscito');
      scrivi({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at, athlete: j.athlete || null });
      try { w && w.close(); } catch (e) {}
      return leggi();
    }
    throw new Error('tempo scaduto: riprova');
  }

  // Codice di accesso valido (lo rinnova se scade entro 2 minuti)
  async function token() {
    const t = leggi();
    if (!t) throw new Error('non collegato a Strava');
    if (t.expires_at * 1000 > Date.now() + 120000) return t.access_token;
    // text/plain evita la richiesta preliminare (CORS), che Apps Script non gestisce
    const r = await fetch(PONTE, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'refresh', refresh_token: t.refresh_token }) });
    const j = await r.json();
    if (!j.access_token) { if (j.status === 400 || j.status === 401) scrivi(null); throw new Error('rinnovo non riuscito: ' + (j.error || j.status)); }
    scrivi(Object.assign(t, { access_token: j.access_token, refresh_token: j.refresh_token || t.refresh_token, expires_at: j.expires_at }));
    return j.access_token;
  }

  async function api(path, opt) {
    opt = opt || {};
    const tk = await token();
    const r = await fetch(API + path, Object.assign({}, opt, { headers: Object.assign({ Authorization: 'Bearer ' + tk }, opt.headers || {}) }));
    if (r.status === 401) throw new Error('Strava: accesso non valido, ricollegati');
    if (r.status === 429) throw new Error('Strava: troppe richieste, aspetta 15 minuti');
    if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch (e) {} throw new Error('Strava HTTP ' + r.status + (m ? ' – ' + m : '')); }
    return r.json();
  }

  // Dati dell'atleta da Strava: nome, foto, peso, FTP e zone di frequenza cardiaca
  async function profilo() {
    const a = await api('/athlete');
    let hr = null;
    let hrErr = null, hrMax = null, hrN = 0;
    try { const z = await api('/athlete/zones'); hr = (z.heart_rate && z.heart_rate.zones) || null; if (!hr) hrErr = 'Strava non ha zone FC per questo atleta'; } catch (e) { hrErr = e.message; }
    // FC massima registrata nelle ultime 100 attività con la fascia cardio
    try { const acts = await api('/athlete/activities?per_page=100'); for (const x of acts) if (x.has_heartrate && x.max_heartrate) { hrN++; if (!hrMax || x.max_heartrate > hrMax) hrMax = Math.round(x.max_heartrate); } } catch (e) {}
    try { await chiavi(); } catch (e) {} // se il ponte non le ha, restano quelle di chiavi.txt
    const t = leggi();
    if (t) { t.athlete = Object.assign({}, t.athlete || {}, { id: a.id, firstname: a.firstname, lastname: a.lastname, profile: a.profile_medium || a.profile }); scrivi(t); }
    return { nome: a.firstname || '', cognome: a.lastname || '', foto: a.profile_medium || a.profile || '', peso: a.weight || null, ftp: a.ftp || null, citta: a.city || '', hr, hrErr, hrMax, hrN };
  }

  // Chiavi delle foto (Mapillary e Google): le dà il ponte, solo a chi ha un accesso Strava valido.
  // Le salvo nel browser negli stessi posti di chiavi.txt (rulli.mly, rulli.gkey).
  async function chiavi() {
    const tk = await token();
    const r = await fetch(PONTE, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'chiavi', access_token: tk }) });
    const j = await r.json();
    if (!j.mapillary && !j.google) throw new Error(j.error || 'il ponte non ha chiavi');
    try { if (j.mapillary) localStorage.setItem('rulli.mly', j.mapillary); if (j.google) localStorage.setItem('rulli.gkey', j.google); } catch (e) {}
    return { mapillary: j.mapillary || '', google: j.google || '' };
  }


  // Uscita su Intervals.icu: mando il FIT al ponte, che lo carica con la chiave nascosta.
  // Il ponte lo accetta solo dagli account Strava ammessi (gli altri ricevono {skip:true}).
  async function intervals(bytes, info) {
    const tk = await token();
    let b64 = '';
    if (bytes) { let s = ''; const u = new Uint8Array(bytes); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); b64 = btoa(s); }
    const r = await fetch(PONTE, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ action: 'intervals', access_token: tk, fit: b64 }, info || {})) });
    return r.json();
  }

  // ---------- Segmenti preferiti (⭐) dell'atleta ----------
  // Li leggo da /segments/starred e li tengo nel browser (cicloapp.segmenti) per 6 ore.
  const SKEY = 'cicloapp.segmenti';
  function segCache() { try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } }
  function prOf(s) {
    const e = s.athlete_pr_effort || {}, st = s.athlete_segment_stats || {};
    return { pr: e.pr_elapsed_time || e.elapsed_time || st.pr_elapsed_time || null, prData: e.start_date_local || e.pr_date || st.pr_date || null };
  }
  async function stellati(force) {
    const a = (leggi() || {}).athlete || {}, c = segCache();
    if (!force && c && c.athlete === (a.id || null) && Date.now() - c.t < 6 * 3600 * 1000) return c.list;
    const list = [];
    for (let page = 1; page <= 5; page++) {
      const j = await api('/segments/starred?per_page=200&page=' + page);
      for (const s of j) {
        if (s.activity_type && s.activity_type !== 'Ride') continue;
        if (!s.start_latlng || !s.end_latlng || !s.start_latlng.length) continue;
        list.push(Object.assign({ id: s.id, nome: s.name, len: s.distance, avg: s.average_grade, max: s.maximum_grade,
          dislivello: Math.max(0, (s.elevation_high || 0) - (s.elevation_low || 0)), cat: s.climb_category || 0,
          start: s.start_latlng, end: s.end_latlng }, prOf(s)));
      }
      if (j.length < 200) break;
    }
    try { localStorage.setItem(SKEY, JSON.stringify({ t: Date.now(), athlete: a.id || null, list })); } catch (e) {}
    return list;
  }
  // Trova i segmenti dentro una traccia T = [[metri, lat, lon, quota], ...] (punti ogni 10 m circa).
  // Un segmento c'è se la traccia passa a meno di 40 m dalla sua partenza e poi dal suo arrivo,
  // con una distanza tra i due simile a quella del segmento.
  function nelPercorso(T, list) {
    if (!T || T.length < 2 || !list || !list.length) return [];
    const kx = Math.cos(T[0][1] * Math.PI / 180) * 111320, ky = 110540;
    const d2 = (p, q) => { const x = (p[2] - q[1]) * kx, y = (p[1] - q[0]) * ky; return x * x + y * y; };
    const out = [];
    for (const s of list) {
      let best = null;
      for (let i = 0; i < T.length; i++) {
        if (d2(T[i], s.start) > 1600) continue;
        // il punto più vicino alla partenza in questo passaggio
        let bi = i; while (i + 1 < T.length && d2(T[i + 1], s.start) <= 1600) { i++; if (d2(T[i], s.start) < d2(T[bi], s.start)) bi = i; }
        const lo = T[bi][0] + s.len * 0.85 - 40, hi = T[bi][0] + s.len * 1.2 + 60;
        let bj = -1, bd = 1e9;
        for (let j = bi + 1; j < T.length && T[j][0] <= hi; j++) { if (T[j][0] < lo) continue; const q = d2(T[j], s.end); if (q < bd) { bd = q; bj = j; } }
        if (bj > 0 && bd <= 1600) { best = { bi, bj }; break; }
      }
      if (best) out.push(Object.assign({}, s, { da: T[best.bi][0], a: T[best.bj][0] }));
    }
    return out.sort((x, y) => x.da - y.da);
  }


  // ---------- Cancello (19/12/2026): la CICLOAPP si usa solo se il ponte dice che l'atleta è ammesso ----------
  // Chi non è collegato a Strava, o non è nel foglio «CicloAPP ammessi», vede solo «Accedi con Strava».
  // Chi è già stato riconosciuto non vede niente: il controllo si rifà in sottofondo.
  // Sui file aperti in locale (file://) e su localhost il cancello non c'è, per le prove.
  const AKEY = 'cicloapp.ammesso';
  function cancello() {
    if (location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
    const leggiA = () => { try { return JSON.parse(localStorage.getItem(AKEY) || 'null'); } catch (e) { return null; } };
    const t0 = leggi(), a0 = leggiA(), id0 = t0 && t0.athlete && t0.athlete.id;
    const giaOk = !!(t0 && a0 && id0 && String(a0.id) === String(id0));
    let box = null;
    const blocca = e => { if (box) { e.preventDefault(); e.stopImmediatePropagation(); } };
    ['drop', 'dragover', 'keydown', 'keyup', 'paste'].forEach(ev => window.addEventListener(ev, blocca, true));
    function mostra(msg, bottone) {
      if (!box) {
        box = document.createElement('div');
        box.id = 'cicloCancello';
        box.setAttribute('style', 'position:fixed;inset:0;z-index:2147483000;background:#111414;color:#fff;display:flex;align-items:center;justify-content:center;font-family:Arial,Helvetica,sans-serif;text-align:center;padding:24px');
        box.innerHTML = '<div style="max-width:460px">' +
          '<div style="font-weight:800;font-style:italic;font-size:42px;letter-spacing:1px;line-height:1">MALANOMAX<br><span style="color:#f43316">CICLOAPP</span></div>' +
          '<p id="ccMsg" style="font-size:18px;line-height:1.45;margin:26px 0 22px"></p>' +
          '<button id="ccBtn" type="button" style="background:#fc4c02;color:#fff;border:0;border-radius:10px;padding:14px 26px;font-size:18px;font-weight:700;cursor:pointer">Accedi con Strava</button>' +
          '<p style="margin-top:26px;font-size:14px;opacity:.7">Info: <a href="https://www.malanomax.it" style="color:#fff">malanomax.it</a></p></div>';
        document.body.appendChild(box);
        box.querySelector('#ccBtn').addEventListener('click', entra);
      }
      box.querySelector('#ccMsg').textContent = msg;
      const b = box.querySelector('#ccBtn'); b.style.display = bottone ? '' : 'none'; b.disabled = false; b.textContent = bottone === 'riprova' ? 'Riprova' : 'Accedi con Strava';
      b.dataset.modo = bottone || '';
    }
    function togli() { if (box) { box.remove(); box = null; } }
    function segna() { const t = leggi(); try { localStorage.setItem(AKEY, JSON.stringify({ id: t && t.athlete && t.athlete.id, t: Date.now() })); } catch (e) {} }
    function fuori(msg) { scrivi(null); try { localStorage.removeItem(AKEY); } catch (e) {} mostra(msg, true); }
    async function verifica(silenzioso) {
      try { await chiavi(); segna(); togli(); return true; }
      catch (e) {
        const m = String((e && e.message) || '');
        if (/invito/i.test(m)) { fuori('Accesso solo su invito: la CICLOAPP per ora è riservata.'); return false; }
        if (!leggi()) { fuori('Per usare la CICLOAPP accedi con Strava.'); return false; }
        if (silenzioso) return true; // problema di rete: chi era già ammesso continua
        mostra('Non riesco a controllare l’accesso (' + m + '). Controlla la connessione e riprova.', 'riprova');
        return false;
      }
    }
    async function entra() {
      const b = box && box.querySelector('#ccBtn');
      if (b && b.dataset.modo === 'riprova') { mostra('Controllo l’accesso…', false); return verifica(false); }
      if (b) b.disabled = true;
      try {
        await collega(m => mostra(m, false));
        mostra('Controllo l’accesso…', false);
        if (await verifica(false)) location.reload();
      } catch (e) {
        const m = String((e && e.message) || '');
        if (/invito/i.test(m)) fuori('Accesso solo su invito: la CICLOAPP per ora è riservata.');
        else mostra('Accesso non riuscito: ' + m, true);
      }
    }
    if (giaOk) { verifica(true); return; }
    if (!t0) { mostra('Per usare la CICLOAPP accedi con Strava.', true); return; }
    mostra('Controllo l’accesso…', false);
    verifica(false);
  }

  window.CicloStrava = {
    profilo, chiavi, intervals, stellati, nelPercorso, segCache: () => (segCache() || {}).list || null,
    collega, token, api,
    stato: () => leggi(),
    scollega: () => scrivi(null),
    atleta: () => (leggi() || {}).athlete || null
  };
  cancello();
})();
