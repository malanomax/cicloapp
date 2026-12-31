// MALANOMAX CICLOAPP – collegamento a Strava tramite il ponte (Google Apps Script)
// Il ponte tiene nascosto il Client Secret: l'app fa solo il consenso, ritira i codici e li rinnova.
(function () {
  const PONTE = 'https://script.google.com/macros/s/AKfycbxXlqrUw-B5blwE1l9OOhx1LsSJPBYLYsmJNoRKb0j5mQEJ2b9ezI1QJ5rb-q3TQiY/exec';
  const CLIENT_ID = '34925'; // app Strava di Max (30/12/2026); prima 308437, di papà
  const SCOPE = 'read,read_all,profile:read_all,activity:read_all,activity:write';
  const KEY = 'cicloapp.strava';
  const API = 'https://www.strava.com/api/v3';

  // un accesso dato alla vecchia app Strava non vale più: è come non essere collegati, così si rientra PRIMA di pedalare e non a metà giro
  const leggi = () => { try { const t = JSON.parse(localStorage.getItem(KEY) || 'null'); return t && t.app === CLIENT_ID ? t : null; } catch (e) { return null; } };
  const scrivi = o => { try { o ? localStorage.setItem(KEY, JSON.stringify(o)) : localStorage.removeItem(KEY); } catch (e) {} };
  const attendi = ms => new Promise(r => setTimeout(r, ms));

  // Apre il consenso di Strava in una finestra. Strava torna su entra.html (stesso sito), che controlla lo «stato» salvato qui,
  // fa lo scambio col ponte e scrive l'esito nel browser. Chi apre un link preparato da altri non ha lo stato: non entra e non dà niente a nessuno.
  async function collega(onStato) {
    const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    const torna = location.origin + location.pathname.replace(/[^/]*$/, '') + 'entra.html';
    const url = 'https://www.strava.com/oauth/authorize?client_id=' + CLIENT_ID +
      '&response_type=code&approval_prompt=auto&scope=' + encodeURIComponent(SCOPE) +
      '&redirect_uri=' + encodeURIComponent(torna) + '&state=' + state;
    const salva = fin => localStorage.setItem('rullin.stato', JSON.stringify({ s: state, t: Date.now(), app: CLIENT_ID, fin }));
    try { localStorage.removeItem('rullin.esito'); salva(true); } catch (e) { throw new Error('il browser non salva i dati: esci dalla navigazione in incognito e riprova'); }
    const w = window.open(url, 'strava', 'width=560,height=760');
    if (!w) { salva(false); location.href = url; } // finestra bloccata: apro nella stessa scheda
    onStato && onStato('Accedi a Strava nella finestra che si è aperta e premi «Autorizza»…');
    const fine = Date.now() + 5 * 60 * 1000;
    while (Date.now() < fine) {
      await attendi(500);
      let j = null;
      try { j = JSON.parse(localStorage.getItem('rullin.esito') || 'null'); } catch (e) {}
      if (!j || j.s !== state) continue;
      try { localStorage.removeItem('rullin.esito'); } catch (e) {}
      if (!j.ok || !leggi()) throw new Error(j.error || 'collegamento non riuscito');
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
    const r = await fetch(PONTE, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'refresh', app: CLIENT_ID, refresh_token: t.refresh_token }) });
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
    try { if (j.mapillary) localStorage.setItem('rulli.mly', j.mapillary); if (j.google) localStorage.setItem('rulli.gkey', j.google); if (j.insieme) localStorage.setItem('rullin.strada', j.insieme); } /* codice per vedersi sulla strada, solo iscritti */ catch (e) {}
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

  // Iscritti (26/12/2026): elenco, attiva, disattiva, rifiuta. Il ponte risponde solo allo Strava di Max.
  async function iscritti(fai, id, fino) {
    const tk = await token();
    const r = await fetch(PONTE, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'iscritti', access_token: tk, fai: fai || '', id: id || '', fino: fino }) });
    return r.json();
  }

  // Chi aspetta l'ok di Max: chiede a che punto è, o lascia la mail per essere avvisato
  async function attesa(mail) {
    const r = await fetch(PONTE, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'attesa', chiave: localStorage.getItem('cicloapp.richiestaK') || '', mail: mail || '' }) });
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
  // Partenza (index.html): resta la schermata iniziale vera (video, logo, Accedi con Strava), senza «Entra».
  // Altre pagine (pedala.html, 1km.html): chi non è ammesso torna alla partenza.
  // Chi è già stato riconosciuto non vede niente: il controllo si rifà in sottofondo.
  // Sui file aperti in locale (file://) e su localhost il cancello non c'è, per le prove.
  const AKEY = 'cicloapp.ammesso';
  const INVITO = 'Accesso solo su invito: RULLIN per ora è riservato.';
  function cancello() {
    if (location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
    const leggiA = () => { try { return JSON.parse(localStorage.getItem(AKEY) || 'null'); } catch (e) { return null; } };
    const t0 = leggi(), a0 = leggiA(), id0 = t0 && t0.athlete && t0.athlete.id;
    const giaOk = !!(t0 && a0 && id0 && String(a0.id) === String(id0));
    const intro = document.getElementById('intro');
    let chiuso = false;
    const blocca = e => { if (chiuso && !(e.target && e.target.closest && e.target.closest('#intro'))) { e.preventDefault(); e.stopImmediatePropagation(); } };
    ['drop', 'dragover', 'keydown', 'keyup', 'paste'].forEach(ev => window.addEventListener(ev, blocca, true));
    if (intro) {
      const st = document.createElement('style');
      st.textContent = 'html.cc-chiuso #intro{opacity:1!important;visibility:visible!important}' +
        'html.cc-chiuso #iGo,html.cc-chiuso #iNo{display:none!important}' +
        '#iSt.attesa{background:#2a2f2f!important;border:1px solid #6b7676!important;box-shadow:none!important;animation:none!important}#ccNota{flex:none;font-size:15px;color:#e9eeec;min-height:0}#ccNota:empty{display:none}' +
        '#ccNota.inv{align-self:flex-start;max-width:560px;display:inline-block;padding:10px 14px;border-radius:10px;background:rgba(10,12,12,.72);border-left:3px solid var(--primario,#f43316);font-weight:700}';
      document.head.appendChild(st);
      const nota = document.createElement('div'); nota.id = 'ccNota'; nota.setAttribute('aria-live', 'polite');
      const ibox = document.getElementById('iBox'); (ibox && ibox.parentNode ? ibox.parentNode.insertBefore(nota, ibox.nextSibling) : intro.appendChild(nota));
    }
    function scriviNota(msg, invito) { const n = document.getElementById('ccNota'); if (n) { n.textContent = msg || ''; n.classList.toggle('inv', !!invito); } }
    function chiudi(msg, invito) {
      chiuso = true;
      if (intro) { document.documentElement.classList.add('cc-chiuso'); intro.classList.remove('out'); scriviNota(msg, invito); }
      else location.replace('./');
    }
    function apri() {
      chiuso = false;
      document.documentElement.classList.remove('cc-chiuso');
      document.documentElement.style.visibility = '';
      scriviNota('');
    }
    function segna() { const t = leggi(); try { localStorage.setItem(AKEY, JSON.stringify({ id: t && t.athlete && t.athlete.id, t: Date.now() })); } catch (e) {} }
    function fuori(msg, invito) { scrivi(null); try { localStorage.removeItem(AKEY); } catch (e) {} if (intro && typeof window.drawIntro === 'function') { try { window.drawIntro(); } catch (e) {} } chiudi(msg, invito);
      setTimeout(() => { const m = document.getElementById('iMsg'); if (m && /invito/i.test(m.textContent)) m.textContent = ''; }, 50); }
    async function verifica(silenzioso) {
      try { await chiavi(); segna(); apri(); return true; }
      catch (e) {
        const m = String((e && e.message) || '');
        if (/invito/i.test(m)) { fuori(/scaduto|sospeso/i.test(m) ? m.slice(m.indexOf('Il tuo invito')) : INVITO, true); return false; }
        if (!leggi()) { fuori(''); return false; }
        if (silenzioso) return true; // problema di rete: chi era già ammesso continua
        chiudi('Non riesco a controllare l’accesso: controlla la connessione e ricarica la pagina.', true);
        return false;
      }
    }
    // «Accedi con Strava» della partenza: dopo il consenso controllo subito se l'atleta è ammesso
    const collegaVero = window.CicloStrava.collega;
    window.CicloStrava.collega = async function (onStato) {
      let r;
      try { r = await collegaVero(onStato); }
      catch (e) { const m = String((e && e.message) || ''); if (/invito/i.test(m)) fuori(m, true); throw e; } // 26/12: richiesta mandata a Max, o invito sospeso
      scriviNota('Controllo l’accesso…');
      if (!(await verifica(false))) throw new Error(INVITO);
      return r;
    };
    if (giaOk) { verifica(true); return; }
    if (!t0) { chiudi(''); return; }
    // collegato ma non ancora riconosciuto (per esempio il papà la prima volta): controllo e poi apro
    if (intro) chiudi('Controllo l’accesso…');
    else { chiuso = true; document.documentElement.style.visibility = 'hidden'; }
    verifica(false);
  }

  window.CicloStrava = {
    profilo, chiavi, intervals, iscritti, attesa, stellati, nelPercorso, segCache: () => (segCache() || {}).list || null,
    collega, token, api,
    stato: () => leggi(),
    scollega: () => scrivi(null),
    atleta: () => (leggi() || {}).athlete || null
  };
  try { cancello(); } catch (e) {}
})();
