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
    return { nome: a.firstname || '', cognome: a.lastname || '', foto: a.profile_medium || a.profile || '', peso: a.weight || null, ftp: a.ftp || null, hr, hrErr, hrMax, hrN };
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

  window.CicloStrava = {
    profilo, chiavi,
    collega, token, api,
    stato: () => leggi(),
    scollega: () => scrivi(null),
    atleta: () => (leggi() || {}).athlete || null
  };
})();
