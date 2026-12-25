/* MALANOMAX CICLOAPP · Aiuto (25/12/2026): istruzioni di lato che seguono la schermata aperta.
   Pagina di partenza e pedalata usano lo stesso file. Per cambiare un testo basta toccare TEMI.
   Ogni passo: [testo] oppure [testo, selettore]: col selettore c'è «Mostrami» che fa lampeggiare quel pulsante. */
(function(){'use strict';
const PED=!!document.getElementById('drawer');
const q=s=>document.querySelector(s),vis=e=>!!(e&&e.getClientRects().length&&e.offsetHeight!==0);
let lato='elenco'; // partenza: dove hai toccato per ultimo, elenco dei percorsi o scheda del percorso scelto
if(!PED)document.addEventListener('click',e=>{const t=e.target;if(!t.closest)return;if(t.closest('.item[data-key]')||t.closest('#det'))lato='scheda';else if(t.closest('#mid'))lato='elenco';},true);
const TEMI={
 inizio:{t:'Come si comincia',p:[
  ['Apri l’app con <b>Google Chrome</b> su PC o Mac. Su iPhone e iPad i sensori non si collegano.'],
  ['Premi <b>Accedi con Strava</b> e autorizza col tuo account. Si entra solo su invito.','#iSt,#emptySt,#stOn'],
  ['Scegli un percorso: una tua uscita, una Grande salita o un file GPX.'],
  ['Premi <b>Pedala questo percorso</b>.','#goBtn'],
  ['Collega il rullo, poi premi <b>Pedala</b>.']],
  n:'Prima chiudi Zwift, Rouvy e l’app del rullo, anche sul telefono: il rullo si collega a un’app alla volta.'},
 att:{t:'Le tue uscite Strava',p:[
  ['Scegli il periodo: settimana, mese, anno o tutto.','#quick'],
  ['Cerca per nome o per luogo.','#fNome'],
  ['Tocca un’uscita: a destra vedi mappa e altimetria.','#list .item']],
  n:'Le corse e le uscite senza traccia GPS non si possono pedalare.'},
 per:{t:'I tuoi percorsi Strava',p:[
  ['Qui trovi i percorsi salvati sul tuo profilo Strava.'],
  ['Ne hai creato uno nuovo? Apri <b>Atleta</b> in alto a destra e premi <b>Aggiorna elenco</b>.','#who'],
  ['Tocca un percorso per vederlo a destra.','#list .item']]},
 sal:{t:'Grandi salite',p:[
  ['Scrivi il nome, anche con qualche errore, oppure la partenza.','#fNome'],
  ['O scegli una nazione.','#nazBox'],
  ['Tocca la salita: la traccia è già pronta, non serve altro.','#list .item']],
  n:'Quote e pendenze possono scostarsi un po’ da quelle ufficiali.'},
 arc:{t:'Archivio',p:[
  ['Qui restano i GPX importati e i percorsi già pedalati su questo PC.'],
  ['Per aggiungere un file premi <b>Importa GPX</b> o trascinalo sulla pagina.','.fbtn'],
  ['Il cestino toglie il percorso solo da qui, non da Strava.']]},
 mie:{t:'Le mie uscite',p:[
  ['Qui ci sono le pedalate fatte con l’app, con tempi e watt.'],
  ['Contano solo quelle con almeno 30 secondi di watt dal rullo.']],
  n:'Sono salvate in questo PC: su un altro PC non le vedi.'},
 percorso:{t:'Prima di partire',p:[
  ['Controlla mappa, altimetria e segmenti.','#prof'],
  ['Scegli come vederlo: <b>Foto</b>, <b>Satellite</b> o <b>3D</b>. Se il PC è lento, il 3D può andare a scatti.','#vista'],
  ['Se oggi hai un allenamento su Intervals, qui decidi con la spunta se farlo.','#wkBox'],
  ['Premi <b>Pedala questo percorso</b>.','#goBtn']]},
 io:{t:'I tuoi dati',p:[
  ['Scrivi il <b>peso</b> giusto: in salita cambia la velocità.','#kg'],
  ['La <b>FTP</b> arriva da Intervals o da Strava. Se non sono collegati, scrivila qui.','#ftp'],
  ['Metti il <b>peso della bici</b>.','#bici']]},
 col:{t:'Strava e Intervals',p:[
  ['<b>Strava</b>: serve per entrare, vedere le tue uscite e salvare la pedalata.','#stBox'],
  ['<b>Intervals.icu</b>: serve per gli allenamenti. Su intervals.icu apri <b>Settings</b>, poi <b>Developer Settings</b>.'],
  ['Copia la <b>API Key</b> e l’<b>ID atleta</b> (comincia con «i»), incollali qui e premi <b>Collega Intervals</b>.','#icuBox']],
  n:'La API Key è personale: non mandarla a nessuno. Resta solo in questo browser.'},
 pedalata:{t:'La pedalata',p:[
  ['Collega il rullo: tocca <b>Rullo</b> qui a sinistra o apri <b>Menu</b>, <b>Sensori</b>.','#snRl'],
  ['Premi <b>Pedala</b>, o comincia a pedalare: parte da sola. Se ti fermi va in pausa.','#play'],
  ['Col rullo collegato, <b>−</b> e <b>+</b> regolano la difficoltà. Senza rullo cambiano i watt di prova.','#wm,#wp'],
  ['<b>Boost</b> rende le salite più facili. <b>E-bike</b> aggiunge un motore, con la batteria che si scarica.','#assist'],
  ['In pausa puoi spostarti trascinando l’altimetria.','#elevBox'],
  ['Per finire premi <b>Termina</b>.','#endBtn']]},
 erg:{t:'Allenamento in ERG',p:[
  ['Con <b>ERG</b> acceso il rullo tiene i watt da solo: tu pensa alla cadenza.','#ergBtn'],
  ['A sinistra vedi il blocco di adesso e quelli dopo.','#wkP'],
  ['Se le gambe si piantano, spegni ERG, riprendi il ritmo e riaccendilo.','#ergBtn'],
  ['Con <b>−</b> e <b>+</b> alzi o abbassi l’intensità.','#wm,#wp'],
  ['Con ERG spento torni al percorso, con le salite vere.','#ergBtn']]},
 sen:{t:'Collegare i sensori',p:[
  ['Sveglia il rullo con due pedalate.'],
  ['Premi <b>Collega rullo</b>, scegli il tuo e premi <b>Abbina</b>.','#rlBtn'],
  ['Fai lo stesso con pedali, cadenza e cardio, se li hai.','#pmBtn,#csBtn,#hrBtn'],
  ['Le volte dopo basta un clic sul pulsante con ↻.','#sens'],
  ['Una volta sola fai la <b>taratura</b>: apri <b>Impostazioni dei sensori</b>.','#rlBox details.adv summary']],v:['problemi','auto']},
 tara:{t:'Taratura del rullo',p:[
  ['Serve il rullo collegato e la cadenza (pedali o sensore).'],
  ['Scrivi quanti denti hanno la <b>corona</b> e il <b>pignone</b> che stai usando.','#tarC,#tarP'],
  ['Premi <b>Tara</b> e pedala regolare per circa 10 secondi, sopra le 60 pedalate al minuto, senza cambiare.','#tarBtn'],
  ['Se i numeri non tornano, ricontrolla i denti e riprova.']],
  n:'Resta salvata per quel rullo su questo PC. Dopo la taratura, in piano il rullo può essere un po’ più duro: è giusto così.'},
 vis:{t:'Come vedere il percorso',p:[
  ['<b>Foto</b>: la strada vera, con le immagini di Google o Mapillary.','#mVista'],
  ['<b>Satellite</b>: la mappa dall’alto. È la più leggera.','#mVista'],
  ['<b>3D</b>: il mondo disegnato. Vuole un PC veloce.','#mVista'],
  ['Cambia in pausa: tempi, sensori e allenamento restano.']]},
 cic:{t:'Il ciclista',p:[
  ['Premi <b>Cambia ciclista</b> e scegline uno.','#avCambia'],
  ['Alcuni hanno <b>poteri</b>: vanno più forte in salita, in volata o in discesa.'],
  ['Se vuoi la fisica vera, spegni i poteri.','#potBtn']]},
 voc:{t:'Le voci',p:[
  ['Scegli <b>Voce</b>, <b>Solo bip</b> o <b>Muto</b>.'],
  ['Regola il volume e spegni gli avvisi che non vuoi.'],
  ['Con <b>Ascolta una prova</b> senti come suona.']]},
 alt:{t:'Altre impostazioni',p:[
  ['<b>Frenata in curva</b>: rallenta prima delle curve strette.','#frBtn'],
  ['<b>Partenza e pausa automatiche</b>: parte quando pedali.','#autoBtn'],
  ['<b>Scarica il percorso sul PC</b>: vale per le foto Mapillary, non per Google.','#scBtn']]},
 fine:{t:'Salvare la pedalata',p:[
  ['Premi <b>Salva su Strava</b>. Se hai collegato Intervals, puoi salvarla anche lì.','#toStrava'],
  ['Non avevi finito? Premi <b>Riprendi</b>.','#resume'],
  ['<b>Ripeti il percorso</b> ricomincia da capo: prima salva.','#again']]},
 problemi:{t:'Non si collega? Prova così',p:[
  ['Chiudi Zwift, Rouvy e l’app del rullo, <b>anche sul telefono</b>.'],
  ['Spegni e riaccendi il rullo, poi fai due pedalate.'],
  ['Controlla che il Bluetooth del PC sia acceso.'],
  ['Controlla di usare Google Chrome.'],
  ['Chiudi la scheda dell’app, riaprila e premi di nuovo <b>Collega rullo</b>.']]},
 auto:{t:'Sensori che si collegano da soli',p:[
  ['È facoltativo e si fa una volta sola su ogni PC. Nella barra degli indirizzi scrivi <b>chrome://flags</b>.'],
  ['Cerca <b>Web Bluetooth</b> e metti su <b>Enabled</b> la voce «Use the new permissions backend for Web Bluetooth».'],
  ['Cerca <b>Experimental Web Platform features</b> e metti su <b>Enabled</b> anche questa.'],
  ['Premi <b>Relaunch</b>: Chrome si riavvia.'],
  ['Riapri l’app e abbina i sensori un’ultima volta.']],
  n:'Sono impostazioni sperimentali di Chrome. Per tornare indietro rimettile su «Default».'}};
const INDICE=[['Cominciare',['inizio','percorso','pedalata','fine']],['Rullo e sensori',['sen','problemi','tara','auto']],['Percorsi',['att','per','sal','arc','mie']],['Pedalare',['erg','vis','cic','voc','alt']],['Atleta',['io','col']]];
// quale schermata è aperta
function dove(){
 if(PED){if(vis(q('#fin')))return 'fine';const d=q('#drawer');
  if(d&&!d.hidden){const k=d.dataset.tab||'sen';if(k==='sen'){const a=q('#rlBox details.adv');return a&&a.open?'tara':'sen';}return TEMI[k]?k:'sen';}
  return q('#ergBtn')&&q('#ergBtn').getAttribute('aria-pressed')==='true'?'erg':'pedalata';}
 const i=q('#intro');if(i&&vis(i)&&!i.classList.contains('out'))return 'inizio';const a=q('#athPop');if(a&&!a.hidden)return a.dataset.tab||'io';
 if(lato==='scheda'&&q('#detBody')&&!q('#detBody').hidden)return 'percorso';const t=q('.tab[aria-selected=true]');return t&&TEMI[t.dataset.tab]?t.dataset.tab:'inizio';}
const S=document.createElement('style');S.textContent=`
#aiuB,#aiuG{display:inline-flex;align-items:center;white-space:nowrap}#aiuB i,#aiuG i{font-style:normal;margin-right:7px;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:#f43316;color:#fff;font:800 15px/1 Muli,sans-serif}
#aiu{position:fixed;left:0;top:0;bottom:0;width:min(370px,88vw);z-index:2500;background:#141818;color:#fff;border-right:4px solid #f43316;box-shadow:14px 0 40px rgba(0,0,0,.55);display:flex;flex-direction:column;font:400 16px/1.45 Muli,sans-serif;text-align:left}
#aiu[hidden]{display:none}#aiu *{box-sizing:border-box}
#aiu .h{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px 10px;border-bottom:1px solid #2c3333}#aiu .h small{color:#aab3b1;font-size:13px}
#aiu .c{flex:1;overflow:auto;padding:14px 16px 24px;scrollbar-color:#4a5454 #141818}
#aiu h2{margin:0 0 12px;font:italic 800 27px/1.1 'Barlow Condensed',sans-serif;text-transform:uppercase;color:#fff}
#aiu ol{list-style:none;margin:0;padding:0;display:grid;gap:12px}#aiu li{display:grid;grid-template-columns:30px 1fr;gap:10px}#aiu li>b{width:28px;height:28px;border-radius:50%;background:#2a3030;display:flex;align-items:center;justify-content:center;font-size:15px}
#aiu .n{margin:16px 0 0;padding:10px 12px;border-left:4px solid #ffc400;background:#1e2323;font-size:15px}
#aiu button{all:unset;cursor:pointer;box-sizing:border-box;font:700 15px/1.3 Muli,sans-serif}#aiu button:focus-visible{outline:2px solid #f43316;outline-offset:2px}
#aiu .mo{display:block;margin-top:5px;color:#ff7a63;text-decoration:underline;text-underline-offset:3px;padding:3px 0}
#aiu .x{width:40px;height:40px;text-align:center;font-size:20px;border-radius:8px;background:#2a3030}
#aiu .v,#aiu .ix button{display:block;width:100%;padding:11px 12px;background:#1e2323;border-radius:8px;margin-top:8px}#aiu .v:hover,#aiu .ix button:hover{background:#2b3232}
#aiu .ix h3{margin:18px 0 0;font:700 15px Muli,sans-serif;color:#aab3b1}#aiu .f{padding:10px 16px;border-top:1px solid #2c3333}#aiu .f button{width:100%;text-align:center;padding:12px;border-radius:8px;background:#2a3030}
.aiuLampo{animation:aiuL .55s ease-in-out 5 alternate!important}@keyframes aiuL{from{box-shadow:0 0 0 0 rgba(255,196,0,0)}to{box-shadow:0 0 0 5px #ffc400,0 0 26px 8px rgba(255,196,0,.55)}}
#aiu1{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:2400;display:flex;align-items:center;gap:14px;background:#141818;border:2px solid #f43316;border-radius:10px;padding:12px 16px;color:#fff;font:600 16px Muli,sans-serif;max-width:92vw}#aiu1 button{all:unset;cursor:pointer;font:800 16px Muli,sans-serif;color:#ff7a63;padding:6px 4px}
@media(min-width:1180px){body.aiuP #grid{margin-left:370px}body.aiuP #race,body.aiuP #pw{left:calc(370px + var(--gx,16px))!important}body.aiuP #elevBox{left:calc(390px + var(--gx,16px) + var(--colL,300px))!important}}
#aiu.dx{left:auto;right:0;border-right:0;border-left:4px solid #f43316;box-shadow:-14px 0 40px rgba(0,0,0,.55)}@media(prefers-reduced-motion:reduce){.aiuLampo{animation-duration:1.2s!important;animation-iteration-count:2!important}}`;
document.head.appendChild(S);
const P=document.createElement('aside');P.id='aiu';P.hidden=true;P.tabIndex=-1;P.style.outline='none';P.setAttribute('aria-label','Aiuto');document.body.appendChild(P);
let fisso=null,ora='',tm=0,firma='';
const segni=k=>k+(TEMI[k]?TEMI[k].p.map(x=>x[1]&&[...document.querySelectorAll(x[1])].some(vis)?1:0).join(''):''); // se un pulsante compare o sparisce si ridisegna
function lampo(s){const L=[...document.querySelectorAll(s)].filter(vis);if(!L.length)return false;L[0].scrollIntoView({block:'nearest',behavior:'smooth'});L.slice(0,4).forEach(e=>{e.classList.remove('aiuLampo');void e.offsetWidth;e.classList.add('aiuLampo');setTimeout(()=>e.classList.remove('aiuLampo'),3200);});return true;}
function disegna(k){ora=k;firma=segni(k);P.classList.toggle('dx',!PED&&dove()==='inizio');const c=q('#aiu .c')?q('#aiu .c').scrollTop:0,T=TEMI[k];
 P.innerHTML=`<div class="h"><small>${k==='indice'||fisso?'Tutti gli argomenti':'Aiuto per questa schermata'}</small><button type="button" class="x" data-a="chiudi" aria-label="Chiudi l’aiuto">✕</button></div><div class="c">`+(k==='indice'?`<h2>Argomenti</h2><div class="ix">${INDICE.map(([t,L])=>`<h3>${t}</h3>${L.map(x=>`<button type="button" data-k="${x}">${TEMI[x].t}</button>`).join('')}`).join('')}</div>`
 :`<h2>${T.t}</h2><ol>${T.p.map(([t,s],i)=>`<li><b>${i+1}</b><div>${t}${s&&[...document.querySelectorAll(s)].some(vis)?`<button type="button" class="mo" data-m="${i}">Mostrami</button>`:''}</div></li>`).join('')}</ol>${T.n?`<p class="n">${T.n}</p>`:''}${(T.v||[]).map(x=>`<button type="button" class="v" data-k="${x}">${TEMI[x].t}</button>`).join('')}`)
 +`</div><div class="f"><button type="button" data-a="${fisso?'segui':'indice'}">${fisso?'Torna a questa schermata':'Tutti gli argomenti'}</button></div>`;}
function giro(){if(P.hidden||fisso)return;const k=dove();if(k!==ora||segni(k)!==firma)disegna(k);}
function apri(k){fisso=k||null;P.hidden=false;document.body.classList.add('aiuP');disegna(k||dove());B.setAttribute('aria-expanded','true');clearInterval(tm);tm=setInterval(giro,400);if(PED)dispatchEvent(new Event('resize'));const u=q('#aiu1');if(u)u.remove();try{localStorage.setItem('cicloapp.aiuto','1');}catch(e){}}
function chiudi(){P.hidden=true;fisso=null;ora='';clearInterval(tm);document.body.classList.remove('aiuP');if(PED)dispatchEvent(new Event('resize'));B.setAttribute('aria-expanded','false');}
P.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('button');if(!b)return;if(b.dataset.a==='chiudi')return chiudi();P.focus({preventScroll:true});if(b.dataset.a==='indice'){fisso='indice';return disegna('indice');}if(b.dataset.a==='segui'){fisso=null;return disegna(dove());}
 if(b.dataset.k){fisso=b.dataset.k;disegna(fisso);P.querySelector('.c').scrollTop=0;return;}if(b.dataset.m)lampo(TEMI[ora].p[+b.dataset.m][1]);});
P.addEventListener('keydown',e=>{e.stopPropagation();if(e.target===P&&e.key===' ')e.preventDefault();if(e.key==='Escape')chiudi();}); // spazio e frecce qui dentro non toccano la pedalata
const B=document.createElement('button');B.type='button';B.id='aiuB';B.innerHTML='<i aria-hidden="true">?</i>Aiuto';B.setAttribute('aria-expanded','false');B.setAttribute('aria-controls','aiu');B.addEventListener('click',e=>{e.stopPropagation();P.hidden?apri():chiudi();B.blur();});
const M=q('#setBtn')||q('#who');M?M.parentNode.insertBefore(B,PED?q('#homeBtn'):M):document.body.appendChild(B);
// schermata iniziale: lo stesso pulsante, in alto a destra
const I=q('#intro');if(I){const G=B.cloneNode(true);G.id='aiuG';G.className='ghost';G.style.cssText='position:absolute;top:18px;right:18px;z-index:5';G.addEventListener('click',e=>{e.stopPropagation();P.hidden?apri():chiudi();});I.appendChild(G);}
// solo la prima volta su questo PC
if(!PED)setTimeout(()=>{let v=1;try{v=localStorage.getItem('cicloapp.aiuto')||(JSON.parse(localStorage.getItem('cicloapp.uscite')||'[]').length?'1':'');}catch(e){}if(v||!P.hidden)return;const u=document.createElement('div');u.id='aiu1';u.innerHTML='Prima volta? <button type="button">Guarda come si comincia</button><button type="button" aria-label="Chiudi" style="color:#aab3b1">✕</button>';const[a,c]=u.querySelectorAll('button');a.onclick=()=>apri('inizio');c.onclick=()=>{u.remove();try{localStorage.setItem('cicloapp.aiuto','1');}catch(e){}};document.body.appendChild(u);},1500);
window.CicloAiuto={apri,chiudi,dove,temi:TEMI};
})();
