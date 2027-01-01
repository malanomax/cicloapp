/* MALANOMAX CICLOAPP · Aiuto (25/12/2026): istruzioni di lato che seguono la schermata aperta.
   Pagina di partenza e pedalata usano lo stesso file. Per cambiare un testo basta toccare TEMI.
   Ogni passo: [testo, selettore, indirizzo da copiare]. Col selettore c'è «Dov'è?»: scurisce lo schermo e indica il pulsante.
   REGOLA DI MAX (25/12): frasi cortissime, parole semplici, una cosa sola per passo. */
(function(){'use strict';
const PED=!!document.getElementById('drawer');
const q=s=>document.querySelector(s),vis=e=>!!(e&&e.getClientRects().length&&e.offsetHeight!==0);
let lato='elenco'; // partenza: dove hai toccato per ultimo, elenco dei percorsi o scheda del percorso scelto
if(!PED)document.addEventListener('click',e=>{const t=e.target;if(!t.closest)return;if(t.closest('.item[data-key]')||t.closest('#det'))lato='scheda';else if(t.closest('#mid'))lato='elenco';},true);
// DOVE ARRIVANO LE RICHIESTE DI INVITO: numero WhatsApp col prefisso (es. '39333...') oppure mail. Li decide Max; vuoti = niente pulsante
const CONTATTO={wa:'',mail:'assistenza@malanomax.it'},CIAO='Ciao Max, vorrei provare la tua app per pedalare sui rulli. Mi mandi l’invito?\n\nIl mio nome e cognome su Strava: ';
// 26/12/2026: su telefono e tablet non si dice «computer»
const IPAD=/iPad/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1); // 26/12/2026: su iPad si prova con Bluefy, un browser gratuito che ha il Bluetooth
const BLUEFY='https://apps.apple.com/it/app/bluefy-web-ble-browser/id1492822055';
const MIO=IPAD||(/Android/.test(navigator.userAgent)&&!/Mobile/.test(navigator.userAgent))?'tablet':/Android|iPhone/.test(navigator.userAgent)?'telefono':'computer';
const TEMI={
 verifica:{t:'Il mio '+MIO+' va bene?',p:[]}, // la fa cicloapp-verifica.js, caricato solo quando serve
 inizio:{t:'Come si comincia',p:[
  ['Controlla se il tuo '+MIO+' va bene.<button type="button" class="mo" data-k="verifica">Verifica il mio '+MIO+'</button>'],
  ['Premi <b>Accedi con Strava</b>.','#iSt,#emptySt,#stOn'],
  ['La prima volta serve l’<b>ok di Max</b>: la richiesta gli arriva da sola.'],
  ['Scegli una strada.'],
  ['Premi <b>Pedala questo percorso</b>.','#goBtn'],
  ['Collega il rullo e pedala.']],
  n:'Zwift e Rouvy devono essere chiusi, anche sul telefono.',v:['invito','serve','auto']},
 invito:{t:'Come chiedo l’invito',p:[
  ['Premi <b>Accedi con Strava</b> e poi «Autorizza».','#iSt'],
  ['La richiesta arriva a Max da sola, con il tuo nome, la foto e il profilo Strava.'],
  ['<b>Scrivi la tua mail</b>: ti avvisiamo noi quando puoi entrare.'],
  ['<b>Aspetta la mail</b>. Prima non puoi entrare. Può volerci qualche ora.'],
  ['Arrivata la mail, torna qui e premi <b>Accedi con Strava</b>.','#iSt'],
  ['Hai bisogno di aiuto? Scrivi a Max.',0,CONTATTO.mail,1]],
  n:'Ti salviamo nome, foto, profilo Strava, mail e ultimo accesso, solo per gestire gli inviti.'},
 serve:{t:'Cosa mi serve',p:[
  ['<b>Un computer</b>, Windows 10 (o più nuovo) o Mac.'],
  ['<b>Il Bluetooth</b> acceso. Se il computer non ce l’ha, basta una chiavetta USB Bluetooth.'],
  ['<b>Google Chrome</b>. Safari e Firefox non vanno bene.'],
  ['<b>Un rullo smart</b> con Bluetooth.'],
  ['<b>Internet</b> che arrivi bene dove pedali.']],
  n:'<b>Hai un iPad?</b> Si può provare con l’app gratuita <b>Bluefy</b>. <b>iPhone no.</b> Con un telefono Android si può provare, meglio con la TV. Se il dispositivo è troppo vecchio, RULLIN te lo dice subito e non si apre. Computer lento? Scegli <b>Satellite</b>, è la vista più leggera. Il 3D va anche sui computer normali: l’app sceglie da sola tra Pieno, Leggero e Minimo.',v:['ipad','auto','tv']},
 ipad:{t:'Con l’iPad',p:[
  ['Scarica <b>Bluefy</b> dall’App Store. È gratis.<br><a href="'+BLUEFY+'" target="_blank" rel="noopener" style="display:inline-block;margin-top:8px;padding:11px 16px;border-radius:9px;background:#ffc400;color:#111;font-weight:800;text-decoration:none">Scarica Bluefy</a>'],
  ['Copia questo indirizzo.',0,location.origin+'/'],
  ['Apri <b>Bluefy</b> e incolla l’indirizzo in alto.'],
  ['Premi <b>Accedi con Strava</b>.'],
  ['Chiudi Zwift, Rouvy e l’app del rullo. Poi collega il rullo.']],
  n:'<b>È una prova:</b> su iPad non è ancora sicuro che funzioni tutto. Scegli la vista <b>Satellite</b>. Non va? Scrivi ad assistenza@malanomax.it, oppure usa un computer.'},
 tv:{t:'Vedere l’app sulla TV',p:[
  ['Serve una TV con <b>Chromecast</b> (o Google TV).'],
  ['Computer e TV sullo <b>stesso Wi-Fi</b>.'],
  ['In Chrome premi i <b>tre puntini</b> in alto a destra e cerca <b>Trasmetti</b>.'],
  ['Clicca il nome della tua TV.'],
  ['Pedala guardando la TV. <b>Non chiudere il computer.</b>']],
  n:'Sulla TV l’immagine arriva un po’ in ritardo: è normale. Va a scatti? Meglio un cavo HDMI.',v:['tvTel']},
 tvTel:{t:'Dal telefono Android alla TV',p:[
  ['Serve una TV con <b>Chromecast</b> (o Google TV).'],
  ['Telefono e TV sullo <b>stesso Wi-Fi</b>.'],
  ['Apri l’app <b>Google Home</b>. Non ce l’hai? È gratis sul Play Store.'],
  ['Tocca il nome della TV.'],
  ['Tocca <b>Trasmetti schermo</b>, poi <b>Avvia adesso</b>.'],
  ['Apri quest’app con <b>Chrome</b> e gira il telefono in orizzontale.'],
  ['Collega il rullo e pedala. Lascia il telefono <b>acceso e in carica</b>.']],
  n:'<b>Con iPhone no:</b> il rullo non si collega, con o senza TV.'},
 att:{t:'Le tue uscite Strava',p:[
  ['Scegli il periodo.','#quick'],
  ['Clicca un’uscita.','#list .item'],
  ['La strada si apre a destra.']]},
 per:{t:'I tuoi percorsi Strava',p:[
  ['Clicca un percorso.','#list .item'],
  ['Ne manca uno? Clicca il tuo nome.','#who'],
  ['Apri <b>Collegamenti</b> e premi <b>Aggiorna elenco</b>.']]},
 sal:{t:'Grandi salite',p:[
  ['Scrivi il nome della salita.','#fNome'],
  ['Oppure scegli la nazione.','#nazBox'],
  ['Clicca la salita.','#list .item']]},
 arc:{t:'Archivio',p:[
  ['Qui ci sono le strade già usate su questo computer.'],
  ['Hai un file GPX? Premi <b>Importa GPX</b>.','.fbtn']]},
 mie:{t:'Le mie uscite',p:[
  ['Qui ci sono le pedalate fatte con l’app.']],
  n:'Le vedi solo su questo computer.'},
 percorso:{t:'Prima di partire',p:[
  ['Scegli come vedere la strada. La prima volta è già su <b>3D</b>.','#vista'],
  ['Premi <b>Pedala questo percorso</b>.','#goBtn'],
  ['Si apre <b>Prepara la bici</b>: collega il rullo.']],
  n:'Con le <b>Foto</b>, senza rullo si apre sulla <b>mappa</b>. Quando colleghi il rullo arrivano le foto.'},
 io:{t:'I tuoi dati',p:[
  ['Scrivi il tuo <b>peso</b>.','#kg'],
  ['Scrivi il <b>peso della bici</b>.','#bici'],
  ['Scrivi la tua <b>FTP</b>. Se non si può scrivere, arriva già da Strava o Intervals.','#ftp']],
  n:'Il peso è importante: in salita cambia la velocità.'},
 col:{t:'Strava e Intervals',p:[
  ['<b>Strava</b> serve per entrare e salvare.','#stBox'],
  ['<b>Intervals</b> serve solo per gli allenamenti.','#icuBox'],
  ['Per Intervals: apri intervals.icu, poi <b>Settings</b>, poi <b>Developer Settings</b>.'],
  ['Copia qui <b>API Key</b> e <b>ID atleta</b>.','#icuBox'],
  ['Premi <b>Collega Intervals</b>.','#icuOn']],
  n:'La API Key è come una password: non darla a nessuno.'},
 pedalata:{t:'Pedalare',p:[
  ['Collega il rullo.','#snRl'],
  ['Pedala. <b>Parte da solo:</b> 3, 2, 1, VIA!'],
  ['Per finire premi <b>Termina</b>.','#endBtn']],
  n:'Non hai il rullo acceso? Puoi guardare la strada lo stesso.',v:['guarda','problemi','comandi']},
 rullo:{t:'Rullo collegato ✔',p:[
  ['Pedala. <b>Parte da solo:</b> 3, 2, 1, VIA!'],
  ['Ti fermi? Va in pausa. Pedali? Riparte.'],
  ['Sullo <b>sterrato</b> vai più <b>piano</b> e il rullo è un po’ più <b>duro</b>, come nella realtà. Troppo duro? Metti un rapporto più facile.'],
  ['Per finire premi <b>Termina</b>.','#endBtn']],
  n:'Troppo dura? Accendi <b>Boost</b>: le salite diventano più facili.',v:['comandi','segn']},
 rulloMano:{t:'Rullo collegato ✔',p:[
  ['Premi <b>Pedala</b>.','#play'],
  ['Per fermarti premi <b>Pausa</b>.','#play'],
  ['Per finire premi <b>Termina</b>.','#endBtn']],
  n:'Vuoi che parta da solo? Apri <b>Menu</b>, <b>Altro</b> e accendi la partenza automatica.',v:['comandi']},
 guarda:{t:'Guardare la strada senza rullo',p:[
  ['Premi <b>Pedala</b>. La bici va da sola.','#play'],
  ['Più veloce? Premi <b>+</b>','#wp'],
  ['Più piano? Premi <b>−</b>','#wm'],
  ['Per fermarti premi <b>Pausa</b>.','#play']],
  n:'I watt sono finti: serve solo per guardare. Col rullo collegato, invece, parte da solo quando pedali.'},
 comandi:{t:'Gli altri comandi',p:[
  ['<b>− e +</b>: rullo più facile o più duro.','#wm,#wp'],
  ['<b>Boost</b>: salite più facili.','#bstBtn'],
  ['<b>E-bike</b>: ti aiuta un motore.','#ebBtn'],
  ['<b>ERG</b>: il rullo tiene i watt da solo.','#ergBtn'],
  ['<b>Segnala</b>: dici a Max cosa manca sulla strada.','#segB'],
  ['<b>Pausa</b>: smetti di pedalare e si ferma.']],v:['cru','segn','salto','marce']},
 erg:{t:'Allenamento in ERG',p:[
  ['Tu pedala. Ai watt ci pensa il rullo.'],
  ['Troppo duro? Premi <b>−</b>.','#wm'],
  ['Sopra il grafico, in <b>giallo</b>, i km che mancano alla fine del percorso.','#wkHead'],
  ['Ti blocchi? Spegni <b>ERG</b>, riparti e riaccendilo.','#ergBtn']]},
 prep:{t:'Prepara la bici',p:[
  ['Si apre dopo che hai scelto il percorso. Serve a collegare tutto <b>prima</b> di pedalare.'],
  ['<b>Obbligatorio è solo il rullo.</b> Fai due pedalate, poi premi <b>Collega il rullo</b>.','#prRl'],
  ['Fascia cardio, pedali e marce sono <b>facoltativi</b>.','#prHr,#prPm,#prCm'],
  ['Vuoi cambiare marcia? Su <b>Marce</b> premi <b>Collega</b>. Poi scegli <b>Comandini Zwift</b> o <b>Telecomando</b>.','#prCm'],
  ['<b>Verde</b>: funziona. <b>Giallo</b>: è collegato ma non manda i numeri.'],
  ['Premi <b>PARTI</b>.','#prVia'],
  ['<b>Tempo previsto</b>: quanto ci metti a fare tutto il giro. Cambia i watt con <b>−</b> e <b>+</b>. È una stima, senza soste.','#prTp'],
  ['Percorso sbagliato? Premi <b>‹ Cambia percorso</b>, in alto a sinistra.','#prInd']],
  n:'Se i sensori si collegano da soli non premere niente: pedala e si parte. Per riaprirla: <b>Menu</b>, poi <b>Sensori</b>, poi <b>Prepara la bici</b>.',v:['sen','marce','tele','lati','problemi','auto']},
 sen:{t:'Collegare il rullo',p:[
  ['Fai due pedalate: il rullo si sveglia.'],
  ['Premi <b>Collega rullo</b>.','#rlBtn'],
  ['Si apre una finestrella: clicca il tuo rullo.'],
  ['Premi <b>Abbina</b>.']],
  n:'Hai pedali o fascia cardio? Fai la stessa cosa con il loro pulsante.',v:['marce','lati','problemi','auto','tara']},
 lati:{t:'I pedali danno metà dei watt',p:[
  ['Alcuni misuratori hanno <b>due sensori</b>, uno per gamba (per esempio i 4iiii). Vanno collegati <b>tutti e due</b>.'],
  ['Collega il primo con il pulsante <b>Pedali</b> ⚡.','#snPm,#pmBtn'],
  ['Compare <b>Collega l’altro lato</b> (o <b>+1</b> giallo)? Premi lì e scegli l’altro. L’app fa la somma da sola.','#pm2Btn,#snPm'],
  ['Se il sensore dice da che parte sta, leggi il nome: per esempio <b>Collega il pedale destro</b>.'],
  ['L’altro non si trova? Fai girare i pedali per svegliarlo e riprova.'],
  ['Hai i <b>4iiii</b>? Puoi anche aprire la loro app e accendere la <b>compatibilità con altri apparecchi</b> (Third-party compatibility mode): unisce i due lati.']],
  n:'Se manca un lato e il rullo è collegato, l’app usa i watt del rullo: non perdi niente.'},
 tara:{t:'Taratura del rullo',p:[
  ['Collega il rullo e i pedali (o il sensore di cadenza).'],
  ['Conta i denti davanti e scrivili in <b>Corona</b>.','#tarC'],
  ['Conta i denti dietro e scrivili in <b>Pignone</b>.','#tarP'],
  ['Premi <b>Tara</b>.','#tarBtn'],
  ['Pedala regolare per 10 secondi. Non cambiare marcia.']],
  n:'Si fa una volta sola.'},
 vis:{t:'Come vedere la strada',p:[
  ['<b>3D</b>: come un videogioco. La prima volta si parte da qui. Quanto disegnare lo sceglie l’app.','#mVista [data-v="3d"]'],
  ['<b>Foto</b>: la strada vera. Senza rullo vedi la mappa.','#mVista [data-v=foto]'],
  ['<b>Satellite</b>: dall’alto. Va su tutti i computer.','#mVista [data-v=sat]']],
  n:'Al <b>Satellite</b> passi anche mentre pedali. Per le altre viste premi prima <b>Pausa</b>. L’app si ricorda la scelta. Se il computer non regge il 3D, la prima volta parte dalle Foto o dal Satellite.',v:['cru','d3']},
 cru:{t:'Il cruscotto a cerchio',p:[
  ['<b>Sopra</b>: i watt. <b>In mezzo</b>: velocità, pedalate al minuto e tempo. <b>Sotto</b>: il cuore.','#cruL'],
  ['Il trattino bianco dice in che <b>zona</b> sei: grigio piano, rosso forte.','#cruL'],
  ['Le icone sopra sono i <b>sensori</b>: 🚴 rullo, ⚡ pedali, ❤️ cuore, 🎮 marce. <b>Verde</b>: funziona. <b>Giallo</b>: non manda i numeri. Clicca per collegare.','#sens'],
  ['A destra: la <b>pendenza</b>, l’altezza e i prossimi 150 metri di strada.','#cruR'],
  ['In basso il <b>disegno delle salite</b>: i colori accesi sono la strada da fare, quella scura è già fatta. Sotto, in giallo, i <b>km che mancano</b>.','#elevBox'],
  ['Lo vuoi più grande? Apri <b>Menu</b>, poi <b>Vista</b>, e scegli <b>Grande</b>.','#mCru']],
  n:'Passa col mouse su un’icona per leggere il nome. Se la finestra è piccola resta il cruscotto di prima.',v:['sen','marce']},
 d3:{t:'3D Pieno, Leggero o Minimo',p:[
  ['Apri <b>Menu</b>, poi <b>Vista</b>, e scegli <b>3D</b>.','#mVista [data-v="3d"]'],
  ['<b>Automatica</b>: sceglie l’app. Lascia questa.','#mD3 [data-q=auto]'],
  ['<b>3D Pieno</b>: ombre, erba, più bello. Serve un computer veloce.','#mD3 [data-q=pieno]'],
  ['<b>3D Leggero</b>: stessa strada, disegno più semplice. Va più fluido.','#mD3 [data-q=leggero]'],
  ['<b>3D Minimo</b>: il più leggero di tutti. Per tablet e computer vecchi.','#mD3 [data-q=minimo]']],
  n:'Va a scatti mentre pedali? L’app passa da sola al Leggero, poi al Minimo. Se non basta, passa alla mappa. Tu continua a pedalare.',v:['cose']},
 cose:{t:'Cosa vedi nel 3D',p:[
  ['Le <b>case</b>, le chiese e le strade sono al loro posto vero. I colori e la forma sono inventati.'],
  ['Lungo la strada trovi <b>benzinai</b>, <b>supermercati</b> e <b>fontanelle</b>. Sulla collina di Torino e al Valentino sono i <b>toret</b> verdi.'],
  ['<b>Carabinieri</b>, <b>Polizia</b> e <b>Polizia Locale</b> hanno il cartello e l’auto ferma. Servono a farti capire <b>dove sei</b>.'],
  ['Le <b>ferrovie</b> sono al loro posto vero: sotto i cavalcavia, sui ponti e nei <b>passaggi a livello</b>. Le sbarre sono sempre alzate: non devi fermarti.'],
  ['Se il percorso passa su una <b>ciclabile</b>, la strada diventa una <b>pista rossa</b> con la bici disegnata a terra. Ci sono anche le <b>gallerie</b>. Non devi fare niente.'],
  ['In cima a molte salite trovi il <b>monumento</b> vero, come il Faro della Vittoria alla Maddalena.']],
  n:'Ne manca una? La mappa non la conosce ancora. Premi <b>Segnala</b> 📍 quando ci passi davanti.',v:['segn']},
 marce:{t:'Marce con i comandini',p:[
  ['Servono i comandini <b>Zwift Click</b>, i <b>Zwift Play</b> (in prova) o la bici <b>Zwift Ride</b> (in prova). Chiudi Zwift e Rouvy, anche sul telefono.'],
  ['Sulla bici metti un rapporto comodo. Poi <b>lascia lì la catena</b>.'],
  ['Premi un tasto su <b>tutti e due</b> i comandini: si svegliano.'],
  ['Premi <b>Marce</b> 🎮.','#snCm,#cmBtn'],
  ['Si apre una finestrella: clicca un Zwift Click, <b>non importa quale</b>, e premi <b>Abbina</b>.'],
  ['Compare <b>Collega l’altro</b> (o <b>+1</b> giallo)? Premi lì e scegli l’altro. Così funzionano tutti e due.','#snCm'],
  ['Si parte dalla <b>marcia 12</b>. Premi <b>+</b> per indurire, <b>−</b> per alleggerire.'],
  ['Il comandino si spegne? Compare <b>PREMI UN TASTO</b>: premi e aspetta qualche secondo, si ricollega da solo.'],
  ['Vuoi usarne <b>uno solo</b>? Leggi qui sotto <b>Marce solo col destro</b>.']],
  n:'Cambia solo da un lato? Collega anche l’altro, oppure ha la pila scarica. Il numero della marcia è accanto alla mappa piccola: se diventa giallo, il rullo è già al suo limite.',v:['solo','tasti','play','ride','tele']},
 solo:{t:'Marce solo col destro',p:[
  ['Serve a cambiare con una mano sola, col comandino <b>destro</b> dello Zwift Click.'],
  ['Premi un tasto <b>solo sul destro</b>. Il sinistro lascialo spento.'],
  ['Premi <b>Marce</b> 🎮 e collega lo Zwift Click.','#prCm,#snCm,#cmBtn'],
  ['In <b>Prepara la bici</b> premi <b>Solo questo</b>. Oppure apri <b>Menu</b>, poi <b>Sensori</b>: <b>Uso solo il destro</b>.','#cmSoloB'],
  ['<b>A</b>, <b>B</b> e <b>+</b>: marcia più dura.'],
  ['<b>Y</b> e <b>Z</b>: marcia più facile.'],
  ['Boost, ERG, pausa e vista si usano dallo <b>schermo</b>.']],
  n:'Compare <b>È IL SINISTRO</b>? Hai scelto l’altro: premi <b>Scollega comandini</b> nel Menu e rifai col destro. Il sinistro può fermarsi dopo un minuto, perché Zwift lo blocca.',v:['marce','tasti']},
 assieme:{t:'👥 Pedalare insieme agli altri',p:[
  ['Se un altro iscritto pedala <b>vicino a te</b>, lo vedi sulla mappa: un pallino col suo nome. Non devi fare niente.'],
  ['Se è <b>davanti a te o di fianco</b>, vedi anche il suo ciclista sulla strada, col nome sopra.'],
  ['In fondo alla mappa piccola leggi <b>quanto sono lontani i 3 più vicini</b>. «12 s avanti» vuol dire che è davanti a te di 12 secondi. «12 s dietro» vuol dire che è dietro di te.'],
  ['Vuoi vedere chi è più lontano? Premi <b>Allarga</b> sulla mappa piccola in alto a destra. Per tornare come prima premi <b>Chiudi</b>.','#insG'],
  ['Ognuno va al <b>suo passo</b>. Gli altri non ti rallentano e non ti aiutano.'],
  ['Ognuno vede <b>solo i suoi watt</b>. I tuoi watt e i tuoi battiti gli altri non li vedono.'],
  ['Vuoi trovarti con un amico? Scegliete <b>la stessa strada</b> e partite alla stessa ora.'],
  ['Non vuoi farti vedere? Apri <b>Menu</b>, poi <b>Altro</b>, e metti su <b>no</b> «Condividi col mio coach».','#dirBtn']]},
 segn:{t:'📍 A cosa serve «Segnala»',p:[
  ['Serve a dire a Max <b>cosa manca o cosa è sbagliato</b> lungo la strada: un monumento, un ponte, un canale, la strada storta.'],
  ['Mentre pedali premi il pulsante giallo <b>Segnala</b>. <b>Il punto è già salvato</b>, non serve fermarsi.','#segB'],
  ['Scegli cosa manca. Se non scegli, il riquadro si chiude da solo e va bene lo stesso.'],
  ['Hai sbagliato? Premi <b>Annulla</b>.'],
  ['A fine giro puoi scrivere come si chiama.']],
  n:'Lo vede solo Max. Quando può, lo aggiunge per tutti.'},
 salto:{t:'Saltare avanti o indietro',p:[
  ['Premi <b>Pausa</b>.','#play'],
  ['Trascina sul <b>disegno delle salite</b>, in basso, fino al punto che vuoi.','#elevBox'],
  ['Riparti a pedalare da lì.']],
  n:'I chilometri saltati non contano.'},
 cade:{t:'La pedalata si è interrotta',p:[
  ['Niente paura: l’app la mette al sicuro da sola <b>ogni 10 secondi</b>.'],
  ['Riapri RULLIN sullo <b>stesso computer</b>, con lo <b>stesso browser</b>.'],
  ['Compare «La tua ultima pedalata non è salvata». Premi <b>Riprendila</b>.','#recSi'],
  ['Ricollega il rullo e continua. Hai finito? Premi <b>Termina</b> e poi <b>Salva su Strava</b>.','#endBtn'],
  ['Non compare? Apri lo stesso percorso di prima.']],
  n:'Resta per 7 giorni, solo su quel computer. Non premere «Buttala»: quella non torna più.'},
 dire:{t:'Cosa vede Max',p:[
  ['Mentre pedali Max vede <b>dove sei, watt, battiti e velocità</b>. Può scriverti: il messaggio appare grande sullo schermo.'],
  ['A fine giro watt e battiti si cancellano.'],
  ['Resta <b>chi ha pedalato</b>, su quale percorso, minuti, km e <b>cosa non ha funzionato</b>. Così Max può aiutarti.'],
  ['Non vuoi? Durante la pedalata apri <b>Menu</b>, poi <b>Altro</b>, e metti <b>Condividi col mio coach: no</b>.','#dirBtn']],
  n:'Con «no» Max conta solo minuti, km, funzioni e problemi, senza il tuo nome.'},
 play:{t:'Marce con i Zwift Play',p:[
  ['Chiudi Zwift e Rouvy, anche sul telefono.'],
  ['Premi il tasto con la <b>Z di Zwift</b> su <b>tutti e due</b>: si accendono.'],
  ['Premi <b>Marce</b> 🎮.','#snCm,#cmBtn'],
  ['Clicca <b>Zwift Play</b> e premi <b>Abbina</b>.'],
  ['C’è scritto <b>Collega l’altro</b>? Premi lì e scegli l’altro Zwift Play.','#snCm'],
  ['Pulsante di lato o leva: a <b>destra</b> marcia più dura, a <b>sinistra</b> più leggera.']],
  n:'È una novità in prova: se qualcosa non va, dillo a Max.',v:['tasti']},
 ride:{t:'Marce con la bici Zwift Ride',p:[
  ['Chiudi Zwift e Rouvy, anche sul telefono.'],
  ['Premi un tasto su <b>tutte e due</b> le leve: si svegliano.'],
  ['Premi <b>Marce</b> 🎮.','#snCm,#cmBtn'],
  ['Clicca <b>Zwift SF2</b> (o Zwift Ride) e premi <b>Abbina</b>. Se ce ne sono due, scegline uno.'],
  ['Pulsanti del cambio: a <b>destra</b> marcia più dura, a <b>sinistra</b> più leggera.']],
  n:'Funziona solo mezzo manubrio? Premi <b>Scollega comandini</b> nel Menu e scegli l’altro Zwift SF2. È una novità in prova: se qualcosa non va, dillo a Max.',v:['tasti']},
 tele:{t:'Marce con un telecomando della musica',p:[
  ['Serve un telecomandino Bluetooth con i tasti <b>⏭</b> e <b>⏮</b>.'],
  ['Collegalo al computer. Si fa <b>una volta sola</b>.<br>'+(/Macintosh/.test(navigator.userAgent)?'Apri <b>Impostazioni di Sistema</b>, poi <b>Bluetooth</b>. Accanto al telecomando premi <b>Connetti</b>.':'Apri <b>Impostazioni</b> di Windows, poi <b>Bluetooth e dispositivi</b>, poi <b>Aggiungi dispositivo</b>, poi <b>Bluetooth</b>. Clicca il telecomando.')],
  ['Non lo trovi? Tieni premuto un suo tasto finché la lucina lampeggia.'],
  ['Torna su RULLIN. In <b>Prepara la bici</b>, su Marce, premi <b>Collega</b> e poi <b>Telecomando</b>.','#prCm'],
  ['Stai già pedalando? Lo trovi in <b>Menu</b>, poi <b>Sensori</b>: <b>Collega telecomando</b>.','#telBtn'],
  ['Premi <b>⏭</b> sul telecomando. Diventa <b>verde</b>: è collegato.'],
  ['<b>⏭</b> marcia più dura. <b>⏮</b> marcia più leggera. Gli altri tasti lasciali stare.']],
  n:'<b>Non risponde?</b> Se non lo usi si addormenta: premi ancora, si riprende da solo. <b>Chiudi Spotify e YouTube</b>, se no i tasti vanno a loro. <b>I comandini Zwift no:</b> quelli non vanno mai collegati dalle impostazioni del computer.',v:['marce']},
 tasti:{t:'I tasti dei comandini',p:[
  ['<b>+</b> marcia più dura.'],
  ['<b>−</b> marcia più leggera.'],
  ['<b>Y</b> Boost: salite più facili, sì o no.'],
  ['<b>A</b> ERG: il rullo tiene i watt, sì o no.'],
  ['<b>B</b> pausa. Premi ancora e riparti.'],
  ['<b>Z</b> cambia vista. Funziona solo in pausa.'],
  ['Usi <b>solo il destro</b>? Allora <b>A</b>, <b>B</b> e <b>+</b> fanno la marcia più dura, <b>Y</b> e <b>Z</b> più facile.']],
  n:'Con l’ERG acceso le marce non servono. Dopo un minuto i tasti non vanno più? Alcuni comandini sono bloccati da Zwift: prova a usare <b>solo il destro</b>.',v:['solo']},
 cic:{t:'Il ciclista',p:[
  ['Premi <b>Cambia ciclista</b>.','#avCambia'],
  ['Clicca quello che ti piace.']],
  n:'Alcuni hanno poteri e vanno più forte. Sullo sterrato <b>Matteo</b> non rallenta; <b>Taddeo</b>, <b>Tommaso</b> e <b>Gualtiero</b> rallentano la metà. Per andare come nella realtà, spegni i poteri.'},
 voc:{t:'Le voci',p:[
  ['Vuoi i commenti? Scegli <b>Voce</b>.'],
  ['Vuoi silenzio? Scegli <b>Muto</b>.']]},
 alt:{t:'Altre cose',p:[
  ['<b>Frenata in curva</b>: rallenta da sola nelle curve.','#frBtn'],
  ['<b>Partenza automatica</b>: parte quando pedali.','#autoBtn'],
  ['<b>Condividi col mio coach</b>: Max ti vede mentre pedali.','#dirBtn']],v:['dire']},
 fine:{t:'Salvare la pedalata',p:[
  ['Premi <b>Salva su Strava</b>.','#toStrava'],
  ['Aspetta che dica che è fatto.']],
  n:'Non avevi finito? Premi <b>Riprendi</b>.',v:['cade']},
 problemi:{t:'Il rullo non si collega',p:[
  ['Chiudi Zwift e Rouvy. <b>Anche sul telefono.</b>'],
  ['Stacca la spina del rullo. Aspetta 10 secondi. Riattaccala.'],
  ['Fai due pedalate.'],
  ['Guarda se il Bluetooth del computer è acceso.'],
  ['Chiudi Chrome, riaprilo e riprova.'],
  ['<b>Si stacca mentre pedali?</b> La pedalata va in pausa e RULLIN lo cerca da solo. Quando torna, pedala e si riparte.']],
  n:'<b>Hai un Mac?</b> Apri Impostazioni di Sistema, Privacy e sicurezza, Bluetooth: Google Chrome deve essere acceso.',v:['cade']},
 auto:{t:'Il rullo si collega da solo',p:[
  ['Si fa <b>una volta sola</b>. Dopo, il rullo si collega da solo.'],
  ['Copia questo indirizzo.',0,'chrome://flags/#enable-web-bluetooth-new-permissions-backend'],
  ['Incollalo in alto, dove scrivi i siti, e premi Invio.'],
  ['Chrome ti porta sulla riga giusta. Lì a destra scegli <b>Enabled</b>.'],
  ['Fai lo stesso con questo.',0,'chrome://flags/#enable-experimental-web-platform-features'],
  ['In basso premi <b>Relaunch</b>. Chrome si riapre.'],
  ['Torna qui e collega il rullo ancora una volta.']],
  n:'Sono impostazioni di prova di Chrome. Se qualcosa va storto, rimetti <b>Default</b>.'}};
if(PED)TEMI.inizio.p[0]=['Usa un <b>computer</b> con <b>Google Chrome</b>.'];
const INDICE=[['Per cominciare',[...(PED?[]:['verifica']),'inizio','invito','serve','percorso','pedalata','guarda','fine','cade','ipad','tv']],['Rullo e sensori',['prep','sen','marce','solo','tele','tasti','lati','problemi','auto','tara']],['Scegliere la strada',['sal','att','per','arc','mie']],['Mentre pedali',['comandi','salto','assieme','segn','erg','vis','d3','cose','cic','voc','alt','dire']],['I tuoi dati',['io','col']]];
const invitoUrl=()=>CONTATTO.wa?'https://wa.me/'+CONTATTO.wa+'?text='+encodeURIComponent(CIAO):CONTATTO.mail?'mailto:'+CONTATTO.mail+'?subject='+encodeURIComponent('Invito per l’app')+'&body='+encodeURIComponent(CIAO):'';
const invitoBtn=()=>invitoUrl()?`<a class="aiuInv" href="${invitoUrl()}" target="_blank" rel="noopener">${CONTATTO.wa?'Scrivi su WhatsApp':'Scrivi la mail'}</a>`:'';
// REGOLA DI MAX (27/12/2026): ogni funzione nuova va anche qui, in TEMI e in INDICE. Una voce che nessuno può aprire si vede nella Console
{const r=new Set(['inizio']);const va=k=>{if(!TEMI[k]||r.has(k)&&k!=='inizio')return;r.add(k);(TEMI[k].v||[]).forEach(va);};INDICE.forEach(x=>x[1].forEach(va));['rullo','rulloMano','verifica'].forEach(va);const no=Object.keys(TEMI).filter(k=>!r.has(k));if(no.length)console.warn('Aiuto: voci non raggiungibili',no.join(', '));}
// quale schermata è aperta
function dove(){
 if(PED){if(vis(q('#segP')))return 'segn';if(vis(q('#fin')))return 'fine';const d=q('#drawer');
  if(q('#prep')&&!q('#prep').hidden)return 'prep';
  if(d&&!d.hidden){const k=d.dataset.tab||'sen';if(k==='sen'){const a=q('#rlBox details.adv');return a&&a.open?'tara':'sen';}return TEMI[k]?k:'sen';}
  if(q('#ergBtn')&&q('#ergBtn').getAttribute('aria-pressed')==='true')return 'erg';
  // col rullo (o i pedali) collegato si parte pedalando: «Premi Pedala» si dice solo se la partenza automatica è spenta
  if(q('#snRl.on,#snPm.on'))return q('#autoBtn').getAttribute('aria-pressed')==='false'?'rulloMano':'rullo';
  return q('#play').textContent==='Pausa'?'guarda':'pedalata';}
 const i=q('#intro');if(i&&vis(i)&&!i.classList.contains('out'))return 'inizio';const a=q('#athPop');if(a&&!a.hidden)return a.dataset.tab||'io';
 if(lato==='scheda'&&q('#detBody')&&!q('#detBody').hidden)return 'percorso';const t=q('.tab[aria-selected=true]');return t&&TEMI[t.dataset.tab]?t.dataset.tab:'inizio';}
const S=document.createElement('style');S.textContent=`
#aiuB,#aiuG{display:inline-flex;align-items:center;white-space:nowrap}#aiuB i,#aiuG i{font-style:normal;margin-right:7px;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:#f43316;color:#fff;font:800 15px/1 Muli,sans-serif}
#aiu{position:fixed;right:0;top:0;bottom:0;width:min(370px,88vw);z-index:2500;background:#141818;color:#fff;border-left:4px solid #f43316;box-shadow:-14px 0 40px rgba(0,0,0,.55);display:flex;flex-direction:column;font:400 18px/1.4 Muli,sans-serif;text-align:left}
#aiu[hidden]{display:none}#aiu *{box-sizing:border-box}
#aiu .h{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px 10px;border-bottom:1px solid #2c3333}#aiu .h small{color:#aab3b1;font-size:13px}
#aiu .c{flex:1;overflow:auto;padding:14px 16px 24px;scrollbar-color:#4a5454 #141818}
#aiu h2{margin:0 0 12px;font:italic 800 27px/1.1 'Barlow Condensed',sans-serif;text-transform:uppercase;color:#fff}
#aiu ol{list-style:none;margin:0;padding:0;display:grid;gap:18px}#aiu li{display:grid;grid-template-columns:30px 1fr;gap:10px}#aiu li>b{width:30px;height:30px;border-radius:50%;background:#f43316;display:flex;align-items:center;justify-content:center;font-size:15px}
#aiu .n{margin:16px 0 0;padding:10px 12px;border-left:4px solid #ffc400;background:#1e2323;font-size:15px}
#aiu button{all:unset;cursor:pointer;box-sizing:border-box;font:700 15px/1.3 Muli,sans-serif}#aiu button:focus-visible{outline:2px solid #f43316;outline-offset:2px}
#aiu .mo{display:table;margin-top:8px;background:#ffc400;color:#111;font-weight:800;font-size:16px;padding:8px 14px;border-radius:8px}#aiu .mo:hover{background:#ffd54d}#aiu .cp{display:block;margin-top:8px;background:#0c0f0f;border:1px solid #3a4242;border-radius:8px;padding:10px;width:100%}#aiu .cp code{display:block;font:600 13px/1.4 ui-monospace,Menlo,Consolas,monospace;word-break:break-all;color:#cfd6d4}#aiu .cp b{display:block;margin-top:8px;color:#ffc400}
#aiu .x{width:40px;height:40px;text-align:center;font-size:20px;border-radius:8px;background:#2a3030}
#aiu .v,#aiu .ix button{display:block;width:100%;padding:11px 12px;background:#1e2323;border-radius:8px;margin-top:8px}#aiu .v:hover,#aiu .ix button:hover{background:#2b3232}
#aiu .ix h3{margin:18px 0 0;font:700 15px Muli,sans-serif;color:#aab3b1}#aiu .f{padding:10px 16px;border-top:1px solid #2c3333}#aiu .f button{width:100%;text-align:center;padding:12px;border-radius:8px;background:#2a3030}
#aiu1{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:2400;display:flex;align-items:center;gap:14px;background:#141818;border:2px solid #f43316;border-radius:10px;padding:12px 16px;color:#fff;font:600 16px Muli,sans-serif;max-width:92vw}#aiuPV .vt{display:none!important}@media(max-width:820px),(max-height:560px){#aiu1{bottom:10px;padding:8px 14px;white-space:nowrap}#aiu1 span{display:none}body:has(#intro:not(.out) #aiuPV) #aiu1{display:none}#aiuPV .vt{display:inline-block!important}#aiuPV button:first-of-type{margin-right:14px}}@media(max-height:420px){#aiuPV{margin-top:4px!important}#aiuPV,#aiuPV button{font-size:14px!important}}#aiu1 button{all:unset;cursor:pointer;font:800 16px Muli,sans-serif;color:#ff7a63;padding:6px 4px}
@media(min-width:1180px){body.aiuP #grid{margin-right:370px}body.aiuP #top{padding-right:386px!important}body.aiuP #athPop{right:388px}body.aiuP #drawer{right:386px}body.aiuP #mapClip,body.aiuP #cred{display:none}body.aiuP #mapBox,body.aiuP #gr{right:calc(370px + var(--gx,16px))!important}body.aiuP #elevBox{right:calc(390px + var(--gx,16px) + var(--colR,250px))!important}}
.aiuInv{display:table;margin-top:10px;background:#1fae5b;color:#fff!important;font:800 17px/1.2 Muli,sans-serif;text-decoration:none;padding:12px 18px;border-radius:9px}.aiuInv:hover{background:#25c267}#aiuPV{margin-top:14px;font:600 16px/1.4 Muli,sans-serif;color:#e9eeec}#aiuPV button{all:unset;cursor:pointer;font-weight:800;color:#ffc400;text-decoration:underline;text-underline-offset:3px;padding:4px}
#aiuQ{position:fixed;z-index:2600;border:5px solid #ffc400;border-radius:14px;box-shadow:0 0 0 200vmax rgba(0,0,0,.72);pointer-events:none}#aiuQ span{position:absolute;left:50%;transform:translateX(-50%);white-space:nowrap;background:#ffc400;color:#111;font:800 24px/1 Muli,sans-serif;padding:11px 16px;border-radius:10px;animation:aiuS .5s ease-in-out infinite alternate}#aiuQ.su span{bottom:calc(100% + 16px)}#aiuQ.giu span{top:calc(100% + 16px)}@keyframes aiuS{to{margin-block:9px}}
@media(prefers-reduced-motion:reduce){#aiuQ span{animation:none}}`;
document.head.appendChild(S);
const P=document.createElement('aside');P.id='aiu';P.hidden=true;P.tabIndex=-1;P.style.outline='none';P.setAttribute('aria-label','Aiuto');document.body.appendChild(P);
let fisso=null,ora='',tm=0,firma='';
const segni=k=>k+(TEMI[k]?TEMI[k].p.map(x=>x[1]&&[...document.querySelectorAll(x[1])].some(vis)?1:0).join(''):''); // se un pulsante compare o sparisce si ridisegna
// «Dov'è?»: tutto scuro tranne il pulsante, con la scritta «È QUI». Sparisce al clic o dopo 6 secondi; si può cliccare subito il pulsante indicato
let QT=0;
function spegni(){clearInterval(QT);const e=q('#aiuQ');if(e)e.remove();}
function lampo(s){spegni();const L=[...document.querySelectorAll(s)].filter(vis);if(!L.length)return;L[0].scrollIntoView({block:'nearest'});const f=document.createElement('div');f.id='aiuQ';f.innerHTML='<span>È QUI</span>';document.body.appendChild(f);const t0=Date.now();
 const metti=()=>{const R=L.slice(0,3).filter(vis).map(e=>e.getBoundingClientRect());if(!R.length||Date.now()-t0>6000)return spegni();const a=Math.min(...R.map(r=>r.left)),b=Math.min(...R.map(r=>r.top)),c=Math.max(...R.map(r=>r.right)),d=Math.max(...R.map(r=>r.bottom));f.style.cssText=`left:${a-9}px;top:${b-9}px;width:${c-a+18}px;height:${d-b+18}px`;f.className=b>120?'su':'giu';};
 metti();QT=setInterval(metti,120);setTimeout(()=>document.addEventListener('pointerdown',spegni,{once:true,capture:true}),50);}
function copia(b){const u=b.dataset.u,ok=()=>{b.querySelector('b').textContent='Copiato ✔';setTimeout(()=>{if(b.isConnected)b.querySelector('b').textContent='Copia';},2500);};const vecchio=()=>{const t=document.createElement('textarea');t.value=u;document.body.appendChild(t);t.select();try{document.execCommand('copy');ok();}catch(e){}t.remove();};
 navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(u).then(ok,vecchio):vecchio();}
function disegna(k){ora=k;firma=segni(k);const c=q('#aiu .c')?q('#aiu .c').scrollTop:0,T=TEMI[k];
 P.innerHTML=`<div class="h"><small>${k==='indice'||fisso?'Altre domande':'Aiuto'}</small><button type="button" class="x" data-a="chiudi" aria-label="Chiudi l’aiuto">✕</button></div><div class="c">`+(k==='indice'?`<h2>Cosa ti serve?</h2><div class="ix">${INDICE.map(([t,L])=>`<h3>${t}</h3>${L.map(x=>`<button type="button" data-k="${x}">${TEMI[x].t}</button>`).join('')}`).join('')}</div>`
 :k==='verifica'?`<h2>${T.t}</h2><div id="aiuVer">Un attimo…</div>`:`<h2>${T.t}</h2><ol>${T.p.map(([t,s,u,inv],i)=>`<li><b>${i+1}</b><div>${t}${s&&[...document.querySelectorAll(s)].some(vis)?`<button type="button" class="mo" data-m="${i}">Dov’è?</button>`:''}${u?`<button type="button" class="cp" data-u="${u}"><code>${u}</code><b>Copia</b></button>`:''}${inv?invitoBtn():''}</div></li>`).join('')}</ol>${T.n?`<p class="n">${T.n}</p>`:''}${(T.v||[]).map(x=>`<button type="button" class="v" data-k="${x}">${TEMI[x].t}</button>`).join('')}`)
 +`</div><div class="f"><button type="button" data-a="${fisso?'segui':'indice'}">${fisso?'← Indietro':'Altre domande'}</button></div>`;if(k==='verifica')verifica();}
// 25/12/2026 (Max): la prima volta su questo computer «Accedi con Strava» passa prima dalla verifica. Una volta sola: il secondo clic entra sempre
let POI=false;
function entra(){POI=false;chiudi();const b=q('#iSt');if(b)b.click();}
if(!PED&&q('#intro'))q('#intro').addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#iSt');if(!b)return;let gia=true;try{gia=['cicloapp.verifica','cicloapp.ammesso','cicloapp.verVista'].some(k=>localStorage.getItem(k));if(!gia)localStorage.setItem('cicloapp.verVista','1');}catch(x){}
 if(gia)return;e.preventDefault();e.stopImmediatePropagation();POI=true;apri('verifica');},true);
function verifica(){const via=()=>CicloVerifica.monta(q('#aiuVer'),{entra:POI?entra:null,vai:k=>{fisso=k;disegna(k);P.querySelector('.c').scrollTop=0;},avanti:()=>{fisso=null;disegna(dove());P.querySelector('.c').scrollTop=0;}});if(window.CicloVerifica)return via();
 const c=document.createElement('script');c.src='cicloapp-verifica.js?v=2026-12-29-1715';c.onload=()=>q('#aiuVer')&&via();c.onerror=()=>{c.remove();const b=q('#aiuVer');if(b)b.textContent='Internet non risponde. Controlla il Wi-Fi e riprova.';};document.head.appendChild(c);}
function giro(){if(P.hidden||fisso)return;const k=dove();if(k!==ora||segni(k)!==firma)disegna(k);}
function apri(k){fisso=k||null;P.hidden=false;document.body.classList.add('aiuP');disegna(k||dove());B.setAttribute('aria-expanded','true');clearInterval(tm);tm=setInterval(giro,400);if(PED)dispatchEvent(new Event('resize'));const u=q('#aiu1');if(u)u.remove();try{localStorage.setItem('cicloapp.aiuto','1');}catch(e){}}
function chiudi(){spegni();POI=false;P.hidden=true;fisso=null;ora='';clearInterval(tm);document.body.classList.remove('aiuP');if(PED)dispatchEvent(new Event('resize'));B.setAttribute('aria-expanded','false');}
P.addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('button');if(!b)return;if(b.dataset.a==='chiudi')return chiudi();P.focus({preventScroll:true});if(b.dataset.a==='indice'){fisso='indice';return disegna('indice');}if(b.dataset.a==='segui'){fisso=null;return disegna(dove());}
 if(b.dataset.k){fisso=b.dataset.k;disegna(fisso);P.querySelector('.c').scrollTop=0;return;}if(b.dataset.u)return copia(b);if(b.dataset.m)lampo(TEMI[ora].p[+b.dataset.m][1]);});
P.addEventListener('keydown',e=>{e.stopPropagation();if(e.target===P&&e.key===' ')e.preventDefault();if(e.key==='Escape')chiudi();}); // spazio e frecce qui dentro non toccano la pedalata
const B=document.createElement('button');B.type='button';B.id='aiuB';B.innerHTML='<i aria-hidden="true">?</i>Aiuto';B.setAttribute('aria-expanded','false');B.setAttribute('aria-controls','aiu');B.addEventListener('click',e=>{e.stopPropagation();P.hidden?apri():chiudi();B.blur();});
const M=q('#setBtn')||q('#who');M?M.parentNode.insertBefore(B,PED?null:M):document.body.appendChild(B);
// schermata iniziale: lo stesso pulsante, in alto a destra
const I=q('#intro');if(I){const G=B.cloneNode(true);G.id='aiuG';G.className='ghost';G.style.cssText='position:absolute;top:18px;right:18px;z-index:5';G.addEventListener('click',e=>{e.stopPropagation();P.hidden?apri():chiudi();});I.appendChild(G);}
// solo la prima volta su questo PC
if(!PED)setTimeout(()=>{let v=1;try{v=localStorage.getItem('cicloapp.aiuto')||(JSON.parse(localStorage.getItem('cicloapp.uscite')||'[]').length?'1':'');}catch(e){}if(v||!P.hidden)return;const u=document.createElement('div');u.id='aiu1';u.innerHTML='<span>Prima volta?</span> <button type="button">Verifica il mio '+MIO+'</button><button type="button" aria-label="Chiudi" style="color:#aab3b1">✕</button>';const[a,c]=u.querySelectorAll('button');a.onclick=()=>apri('verifica');c.onclick=()=>{u.remove();try{localStorage.setItem('cicloapp.aiuto','1');}catch(e){}};document.body.appendChild(u);},1500);
// chi non ha l'invito: glielo dico prima del login, e se ci prova lo stesso non resta bloccato
if(I){const box=q('#iBox'),riga=()=>{const c=q('#iSt'),r=q('#aiuPV');if(!c||q('#ccNota.inv')){if(r)r.remove();return;}if(r)return;const d=document.createElement('div');d.id='aiuPV';d.innerHTML='Prima volta? Premi qui sopra: la richiesta parte da sola. <button type="button">Come funziona</button><button type="button" class="vt">Verifica il mio '+MIO+'</button>';d.insertAdjacentHTML('beforeend',' <a href="privacy.html" target="_blank" rel="noopener" style="color:#cfd6d4;font-weight:600;padding:4px">Privacy</a>');d.querySelector('button').onclick=e=>{e.stopPropagation();apri('invito');};d.querySelector('.vt').onclick=e=>{e.stopPropagation();apri('verifica');};box.after(d);};
 // 26/12/2026: chi aspetta l'ok di Max. L'app chiede da sola al ponte se è stato attivato: finché no, il bottone dice «Richiesta in corso»
 const RK='cicloapp.richiesta',RM='cicloapp.richiestaM',lg=k=>{try{return localStorage.getItem(k)||'';}catch(e){return '';}},sc=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k);}catch(e){}};
 let ricE='',ricT=0,ricN=0;const ente=()=>!!lg(RK)&&!lg('cicloapp.ammesso')&&!!lg('cicloapp.richiestaK');
 const ricBott=()=>{const b=q('#iSt');if(!b)return;const w=document.createTreeWalker(b,4);let t,n=null;while(t=w.nextNode())if(/Accedi|Richiesta/i.test(t.data)){n=t;break;}if(!n)return;const s=ente()?'Richiesta in corso…':'Accedi con Strava';if(n.data!==s)n.data=s;b.classList.toggle('attesa',ente());};
 const ricBox=(tit,html)=>{const n=q('#ccNota');if(!n)return null;n.classList.add('inv');n.innerHTML='<div class="aiuOk" style="font-size:22px;font-weight:800;margin-bottom:4px">'+tit+'</div>'+html;return n;};
 const ricUi=m=>{if(!ente())return;const f=lg(RM),n=ricBox('⏳ Stiamo elaborando la tua richiesta','<div id="ricS">'+(m||'Non devi fare niente.')+'</div>'+(f?'<b style="color:#ffc400">Quando puoi entrare ti arriva una mail</b> a <span id="ricF"></span>.<br>Adesso puoi chiudere.':'<b style="color:#ffc400">Scrivi la tua mail: ti avvisiamo noi quando puoi entrare.</b><form id="ricM" style="display:flex;gap:8px;margin:8px 0 2px;flex-wrap:wrap"><input type="email" required maxlength="100" autocomplete="email" placeholder="La tua mail" aria-label="La tua mail" style="flex:1 1 220px;min-height:46px;font-size:17px"><button style="min-height:46px;background:#f43316;border-color:#f43316">Avvisami</button></form><div id="ricO" role="status" style="color:#ffb3a5"></div>'));if(!n)return;
  if(f)q('#ricF').textContent=f;else{const fo=q('#ricM'),st=q('#ricO');fo.onclick=fo.onkeydown=e=>e.stopPropagation();fo.onsubmit=async e=>{e.preventDefault();const x=fo.querySelector('input').value.trim(),b=fo.querySelector('button');b.disabled=true;st.textContent='Un attimo…';let j;try{j=await CicloStrava.attesa(x);}catch(e){j={error:'rete'};}b.disabled=false;if(j.ok){sc(RM,x);ricUi();return;}st.textContent=j.error==='mail'?'Questa mail non va bene: controlla e riprova.':'Non riuscito: riprova tra un minuto.';};}
  ricBott();};
 const ricVia=()=>{[RK,RM,'cicloapp.richiestaK'].forEach(k=>sc(k));ricBott();};
 const ricVedi=async clic=>{if(!ente()||ricT)return;ricT=1;const s=q('#ricS');if(clic&&s)s.textContent='Controllo…';let j;try{j=await CicloStrava.attesa();}catch(e){j={error:'rete'};}ricT=0;ricE=j.stato||'';
  if(j.stato==='attivata'||j.error==='scaduta'){ricVia();const n=q('#ccNota');if(n){n.textContent='';n.classList.remove('inv');}return;}
  if(j.stato==='rifiutata'){ricVia();ricBox('Per ora non puoi entrare','Se pensi che sia un errore scrivi ad assistenza@malanomax.it.');return;}
  if(clic){ricN++;const t=q('#ricS');if(t)t.textContent=j.error?'Internet non risponde. Riprova tra un minuto.':ricN>2?'Stiamo ancora elaborando la richiesta. Non serve premere di nuovo: controlla l’app da sola.':'Stiamo ancora elaborando la richiesta. Non devi fare niente.';}};
 document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#iSt')&&ente()){e.preventDefault();e.stopImmediatePropagation();ricVedi(true);}},true);
 setInterval(()=>{if(!document.hidden)ricVedi();},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)ricVedi();});
 const nota=()=>{const cc=q('#ccNota');if(cc&&/^Richiesta/.test(cc.textContent)){sc(RK,Date.now());ricUi();}else if(cc&&!cc.textContent&&ente()&&q('#iSt')){ricUi();ricVedi();}ricBott();const n=q('#ccNota.inv');if(n&&!n.querySelector('.aiuOk')&&/invito/i.test(n.textContent)){const sca=/scaduto/i.test(n.textContent),sos=sca||/sospeso/i.test(n.textContent);n.innerHTML='<div class="aiuOk" style="font-size:22px;font-weight:800;margin-bottom:4px">'+(sca?'Il tuo periodo è finito':sos?'Accesso sospeso':'Ci sei quasi!')+'</div>'+(sca?'Non hai sbagliato niente. Per continuare scrivi ad assistenza@malanomax.it.':sos?'Per riattivarlo scrivi ad assistenza@malanomax.it.':'Non hai sbagliato niente. Manca solo l’invito di Max.')+(''+'<br><button type="button" style="all:unset;cursor:pointer;color:#ffc400;text-decoration:underline;font-weight:800;margin-top:8px">Come funziona?</button>');const b=n.querySelector('button');if(b)b.onclick=e=>{e.stopPropagation();apri('invito');};}riga();};
 new MutationObserver(nota).observe(I,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class']});nota();}
// browser o apparecchio sbagliato: lo dice subito, nella schermata iniziale
const FUORI=/iPhone|iPod|iPad/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
if(I&&!(IPAD&&navigator.bluetooth)&&(FUORI||!navigator.bluetooth)){const w=document.createElement('div');w.id='aiuNo';w.style.cssText='position:absolute;top:18px;left:50%;transform:translateX(-50%);z-index:6;background:#ffc400;color:#111;font:700 17px/1.35 Muli,sans-serif;padding:12px 16px;border-radius:10px;max-width:min(560px,70vw)';w.innerHTML=IPAD?'Hai un iPad? Per collegare il rullo serve <b>Bluefy</b>, un’app gratuita. <button type="button" style="all:unset;cursor:pointer;text-decoration:underline;font-weight:800">Come si fa</button>':'Qui il rullo non si collega. Apri l’app con <b>Google Chrome</b> su un <b>computer</b>. <button type="button" style="all:unset;cursor:pointer;text-decoration:underline;font-weight:800">Verifica</button>';w.querySelector('button').onclick=e=>{e.stopPropagation();apri(IPAD?'ipad':'verifica');};I.appendChild(w);}
window.CicloAiuto={apri,chiudi,dove,temi:TEMI};
})();
