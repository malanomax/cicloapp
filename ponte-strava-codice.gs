// MALANOMAX CICLOAPP – ponte Strava (Google Apps Script)
// Tiene nascosta la chiave segreta di Strava, fa lo scambio dei codici di accesso
// e dà le chiavi delle foto solo a chi ha un accesso Strava valido alla CICLOAPP.
// Proprietà dello script (Impostazioni progetto → Proprietà script):
//   STRAVA_CLIENT_ID      numero dell'app su strava.com/settings/api
//   STRAVA_CLIENT_SECRET  "Client Secret" della stessa pagina
//   MAPILLARY             la riga MAPILLARY= di chiavi.txt (solo il valore)
//   GOOGLE                la riga GOOGLE= di chiavi.txt (solo il valore)
//   INTERVALS_ID          ID atleta di intervals.icu (inizia con "i"), da intervals.txt
//   INTERVALS_KEY         API Key di intervals.icu, da intervals.txt
//   INTERVALS_STRAVA      (facoltativa) ID Strava che possono caricare su Intervals, separati da virgola; se manca: 692379 (Max)
const P = PropertiesService.getScriptProperties();
const C = CacheService.getScriptCache();

function doGet(e) {
  const p = (e && e.parameter) || {};
  // 1) ritorno da Strava dopo il consenso
  if (p.code && p.state) {
    const r = scambia({ code: p.code, grant_type: 'authorization_code' });
    C.put('t_' + p.state, JSON.stringify(r), 600);
    return pagina(r.access_token ? 'Collegato a Strava ✔' : 'Collegamento non riuscito',
      r.access_token ? 'Puoi chiudere questa finestra e tornare alla CICLOAPP.' : String(r.error || ''));
  }
  if (p.error) return pagina('Accesso annullato', 'Puoi chiudere questa finestra.');
  // 2) l'app ritira i codici con lo stesso "state" che ha generato
  if (p.action === 'get' && p.state) {
    const v = C.get('t_' + p.state);
    if (v) C.remove('t_' + p.state);
    return json(v ? JSON.parse(v) : { pending: true });
  }
  // 3) configurazione pubblica (solo il Client ID, non è segreto)
  if (p.action === 'config') return json({ client_id: P.getProperty('STRAVA_CLIENT_ID') || null });
  return json({ ok: true, app: 'MALANOMAX CICLOAPP ponte' });
}

function doPost(e) {
  let b = {};
  try { b = JSON.parse(e.postData.contents || '{}'); } catch (x) {}
  // rinnovo del codice di accesso (dura 6 ore)
  if (b.action === 'refresh' && b.refresh_token) return json(scambia({ refresh_token: b.refresh_token, grant_type: 'refresh_token' }));
  // chiavi delle foto: solo con un accesso Strava valido
  if (b.action === 'chiavi' && b.access_token) {
    if (!stravaValido(b.access_token)) return json({ error: 'accesso Strava non valido' });
    return json({ mapillary: P.getProperty('MAPILLARY') || '', google: P.getProperty('GOOGLE') || '' });
  }
  // uscita su Intervals.icu: solo per gli account Strava ammessi (oggi solo Max)
  if (b.action === 'intervals' && b.access_token) {
    const id = stravaAtleta(b.access_token);
    if (!id) return json({ error: 'accesso Strava non valido' });
    const ok = String(P.getProperty('INTERVALS_STRAVA') || '692379').split(',').map(s => s.trim());
    if (ok.indexOf(String(id)) < 0) return json({ skip: true });
    if (!b.fit) return json({ ok: true, pronto: !!(P.getProperty('INTERVALS_ID') && P.getProperty('INTERVALS_KEY')) });
    return json(caricaIntervals(b));
  }
  return json({ error: 'richiesta non valida' });
}

// Carica il file FIT su intervals.icu con la chiave tenuta nelle proprietà dello script
function caricaIntervals(b) {
  const id = P.getProperty('INTERVALS_ID'), key = P.getProperty('INTERVALS_KEY');
  if (!id || !key) return { error: 'il ponte non ha la chiave Intervals' };
  const blob = Utilities.newBlob(Utilities.base64Decode(b.fit), 'application/octet-stream', 'cicloapp.fit');
  let q = '?name=' + encodeURIComponent(b.name || 'CICLOAPP');
  if (b.description) q += '&description=' + encodeURIComponent(b.description);
  if (b.external_id) q += '&external_id=' + encodeURIComponent(b.external_id);
  const r = UrlFetchApp.fetch('https://intervals.icu/api/v1/athlete/' + encodeURIComponent(id.trim()) + '/activities' + q, {
    method: 'post', payload: { file: blob }, muteHttpExceptions: true,
    headers: { Authorization: 'Basic ' + Utilities.base64Encode('API_KEY:' + key.trim()) }
  });
  const code = r.getResponseCode(), txt = r.getContentText();
  let j = {};
  try { j = JSON.parse(txt); } catch (x) {}
  if (code >= 300) return { status: code, error: 'Intervals HTTP ' + code + ' ' + String(j.error || j.message || txt).slice(0, 200) };
  return { ok: true, id: j.id || (j.activities && j.activities[0] && j.activities[0].id) || null };
}

// Chiede a Strava chi è il proprietario del codice: se risponde, il codice è valido.
// Il risultato resta in memoria 1 ora, così non chiedo a Strava a ogni apertura.
function stravaValido(tk) { return !!stravaAtleta(tk); }

// Restituisce l'ID Strava del proprietario del codice (o null se il codice non vale)
function stravaAtleta(tk) {
  const k = 'id_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tk)).slice(0, 40);
  const v = C.get(k);
  if (v) return v;
  const r = UrlFetchApp.fetch('https://www.strava.com/api/v3/athlete', { headers: { Authorization: 'Bearer ' + tk }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return null;
  let id = null;
  try { id = String(JSON.parse(r.getContentText()).id); } catch (x) {}
  if (!id) return null;
  C.put(k, id, 3600);
  return id;
}

function scambia(extra) {
  const payload = Object.assign({
    client_id: P.getProperty('STRAVA_CLIENT_ID'),
    client_secret: P.getProperty('STRAVA_CLIENT_SECRET')
  }, extra);
  const r = UrlFetchApp.fetch('https://www.strava.com/oauth/token', { method: 'post', payload: payload, muteHttpExceptions: true });
  let j = {};
  try { j = JSON.parse(r.getContentText()); } catch (x) {}
  return {
    status: r.getResponseCode(),
    access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at,
    athlete: j.athlete ? { id: j.athlete.id, firstname: j.athlete.firstname, lastname: j.athlete.lastname, profile: j.athlete.profile_medium } : undefined,
    error: j.access_token ? undefined : (j.message || 'errore Strava')
  };
}

function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function pagina(t, s) {
  return HtmlService.createHtmlOutput(
    '<div style="font-family:Arial,sans-serif;text-align:center;padding:40px">' +
    '<h2 style="color:#f43316">MALANOMAX | CICLOAPP</h2><h3>' + t + '</h3><p>' + s + '</p></div>');
}
