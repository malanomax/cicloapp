/* RULLIN · «Aggiornamento in corso» (31/12/2026, Max: a ogni aggiornamento)
   Si accende e si spegne da aggiornamento.json: {"attivo":true} oppure {"attivo":false}. Se il file non si legge entro 6 secondi l'app si apre normalmente.
   - Partenza: controlla all'apertura e quando si torna sulla scheda. Pedalata: SOLO all'apertura, mai mentre si pedala o si riprende un giro.
   - Chi vede l'avviso non deve fare niente: ogni 20 secondi si ricontrolla e la pagina si riapre da sola.
   - Per provare durante il blocco: aprire la partenza con ?prova=1 (vale per quel browser finché il blocco non si spegne; ?prova=0 lo toglie).
   È un cartello, non una serratura: chi può entrare lo decide sempre il ponte. */
(function(){
  'use strict';
  if (location.protocol === 'file:') return;
  var K = 'rullin.prova', pedala = /pedala/.test(location.pathname), su = null, q = /[?&]prova=([01])/.exec(location.search);
  function prova(v){ try { if (v === undefined) return localStorage.getItem(K) === '1'; if (v) localStorage.setItem(K, '1'); else localStorage.removeItem(K); } catch(e){} return !!v; }
  if (q) prova(q[1] === '1');
  function ripresa(){ try { return !!(sessionStorage.getItem('cicloapp.riprendi') || sessionStorage.getItem('cicloapp.recupera')); } catch(e){ return false; } }
  function leggi(){ var c = new AbortController(), t = setTimeout(function(){ c.abort(); }, 6000);
    return fetch('aggiornamento.json?t=' + Date.now(), { cache: 'no-store', signal: c.signal }).then(function(r){ if (!r.ok) throw 0; return r.json(); })
      .then(function(j){ clearTimeout(t); return !!(j && j.attivo === true); }, function(){ clearTimeout(t); return null; }); }
  var ferma = function(e){ if (!(e.target && e.target.closest && e.target.closest('#blocco'))) { e.stopImmediatePropagation(); if (e.type === 'keydown' && !e.metaKey && !e.ctrlKey && !/^F\d/.test(e.key)) e.preventDefault(); } };
  function zitto(){ if (!su) return; if (document.body) document.body.inert = true; document.querySelectorAll('video,audio').forEach(function(m){ try { m.pause(); } catch(e){} }); }
  function mostra(){
    if (su) return; su = document.createElement('div'); su.id = 'blocco'; su.setAttribute('role', 'alertdialog'); su.setAttribute('aria-modal', 'true'); su.setAttribute('aria-labelledby', 'bloccoT');
    su.innerHTML = '<style>#blocco{position:fixed;inset:0;z-index:2147483647;background:#0e1111;color:#fff;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;overflow:auto;font:600 20px/1.5 Muli,"Helvetica Neue",Arial,sans-serif}'
      + '#blocco div{max-width:620px;width:100%}#blocco img{height:58px;display:block;margin:0 0 44px}#blocco h1{font:italic 800 clamp(34px,9.5vw,66px)/1 "Barlow Condensed","Arial Narrow",Arial,sans-serif;text-transform:uppercase;margin:0 0 22px;letter-spacing:0}'
      + '#blocco p{margin:0 0 12px;color:#dfe5e3}#blocco i{display:block;height:5px;border-radius:3px;background:#262c2c;margin:32px 0 30px;overflow:hidden}#blocco i::after{content:"";display:block;height:100%;width:34%;border-radius:3px;background:#f43316;animation:blk 1.9s ease-in-out infinite alternate}'
      + '@keyframes blk{from{transform:translateX(0)}to{transform:translateX(194%)}}@media (prefers-reduced-motion:reduce){#blocco i::after{animation:none;width:100%}}#blocco small{font-size:16px;color:#aab3b1}#blocco a{color:#fff}</style>'
      + '<div><img src="immagini/rullin-logo.svg" alt="RULLIN"><h1 id="bloccoT">Aggiornamento in corso</h1><p>RULLIN torna tra poco.</p><p>Non devi fare niente: questa pagina si riapre da sola.</p><i></i><small>Le tue uscite e le tue impostazioni restano al loro posto.<br>Serve aiuto? <a href="mailto:assistenza@malanomax.it">assistenza@malanomax.it</a></small></div>';
    document.documentElement.appendChild(su); ['keydown', 'keyup', 'click', 'pointerdown'].forEach(function(t){ addEventListener(t, ferma, true); });
    zitto(); document.addEventListener('DOMContentLoaded', zitto); document.addEventListener('play', zitto, true);
    setInterval(function(){ leggi().then(function(a){ if (a === false) location.reload(); }); }, 20000); }
  function cartellino(){ if (document.getElementById('bloccoP')) return; var d = document.createElement('div'); d.id = 'bloccoP'; d.textContent = 'PROVA · per gli altri l’app è bloccata';
    d.style.cssText = 'position:fixed;z-index:2147483646;left:50%;top:0;transform:translateX(-50%);background:#ffc400;color:#111;font:700 14px/1 Muli,Arial,sans-serif;padding:7px 14px;border-radius:0 0 8px 8px;pointer-events:none;white-space:nowrap'; document.documentElement.appendChild(d); }
  function controlla(){ if (su || (pedala && ripresa())) return; leggi().then(function(a){ if (a === null) return; if (!a) { prova(false); var d = document.getElementById('bloccoP'); if (d) d.remove(); } else if (prova()) cartellino(); else mostra(); }); }
  controlla();
  if (!pedala) document.addEventListener('visibilitychange', function(){ if (!document.hidden) controlla(); });
})();
