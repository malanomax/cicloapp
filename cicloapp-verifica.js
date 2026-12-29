/* MALANOMAX CICLOAPP · Verifica del computer (25/12/2026, chiesta da Max): apparecchio, browser, Bluetooth, internet, viste, rullo.
   Si carica solo quando si preme «Verifica il mio computer». Non serve l'accesso. Non manda niente a nessuno: il risultato resta in cicloapp.verifica.
   Dal 25/12/2026 sera il 3D ha due livelli: fino a G3Dpieno ms 3D Pieno, sopra 3D Leggero (rulli.d3auto, letto da pedala.html); tra G3D e G3Dforse «forse a scatti».
   Misurati da Max: Mac M5 8, PC dei rulli 28 (3D Pieno con qualche scatto), tablet OT5 46, armor mini 53, portatile 58.
   29/12/2026 (Max): tre livelli. Fino a G3Dleg 3D Leggero, sopra 3D Minimo. OT5 (46): col Leggero dopo un po' cedeva, col Minimo 11 minuti a 20 al secondo. G3Dforse 110 è una stima.
   SOGLIE: G3D e GFOTO sono millisecondi per disegnare la scena di prova; misurato solo il MacBook Air M5 (15-17 ms, 3D a 60 fps); gli altri valori sono stime, da tarare con i PC veri (papà, Lecce, PC dei rulli). */
(function(){'use strict';
const SOGLIE={G3Dpieno:20,G3Dleg:40,G3D:60,G3Dforse:110,GFOTO:400,NETfoto:5,NETmin:1.5};
const ua=navigator.userAgent,att=ms=>new Promise(r=>setTimeout(r,ms));
function apparecchio(){
 const ipad=/iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
 if(/Watch/i.test(ua))return{s:0,n:'orologio'};if(/iPhone|iPod/.test(ua))return{s:0,n:'iPhone'};if(ipad)return{s:navigator.bluetooth?1:0,n:'iPad',ip:1};
 if(/Android/.test(ua))return{s:1,n:/Mobile/.test(ua)?'telefono Android':'tablet Android',and:1};
 if(/Tablet/i.test(ua))return{s:0,n:'tablet'};
 const w=ua.match(/Windows NT (\d+)/);if(w&&+w[1]<10)return{s:0,n:'Windows vecchio'};return{s:2,n:'computer'};}
function browser(){const e=ua.match(/Edg\/(\d+)/),c=ua.match(/Chrom(?:e|ium)\/(\d+)/),v=c?+c[1]:0;
 const n=navigator.brave?'Brave':e?'Edge':/OPR\//.test(ua)?'Opera':c?'Chrome':/Firefox/.test(ua)?'Firefox':/Safari/.test(ua)?'Safari':'questo browser';
 if(apparecchio().ip&&navigator.bluetooth)return{n:'Bluefy',v:0,s:2};
 return{n,v,s:!navigator.bluetooth?0:v<100?1:2};}
async function bluetooth(){if(!navigator.bluetooth)return 0;if(!navigator.bluetooth.getAvailability)return 1;try{return await Promise.race([navigator.bluetooth.getAvailability(),att(4000).then(()=>null)])?2:0;}catch(e){return 1;}}
// internet: scarica un file nostro (2,4 MB) per 5 secondi al massimo
async function internet(){const a=new AbortController(),t0=performance.now();let n=0,t1=0;const k=setTimeout(()=>a.abort(),6000);
 try{const r=await fetch('cicloapp-voci2.bin?prova='+Date.now(),{cache:'no-store',signal:a.signal});if(!r.ok)throw 0;const R=r.body.getReader();t1=performance.now();
  for(;;){const x=await R.read();if(x.done)break;n+=x.value.length;if(performance.now()-t1>5000){a.abort();break;}}}catch(e){}
 clearTimeout(k);const s=(performance.now()-(t1||t0))/1000;return n<20000?0:Math.max(.1,Math.round(n*8/1e6/Math.max(s,.02)*10)/10);}
// scheda grafica: 400.000 triangoli illuminati a 1280x720; conta il tempo vero, aspettando che la scheda abbia finito
async function grafica(){const c=document.createElement('canvas');c.width=1280;c.height=720;const g=c.getContext('webgl',{antialias:true,powerPreference:'high-performance'});if(!g)return{ms:9999,n:'nessuna'};
 const x=g.getExtension('WEBGL_debug_renderer_info'),n=String(g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER)),sw=/swiftshader|basic render|llvmpipe|software/i.test(n);
 try{const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);return o;},p=g.createProgram();
 g.attachShader(p,sh(g.VERTEX_SHADER,'attribute vec3 a;uniform float u;varying vec3 v;void main(){v=a;float s=sin(u+a.z*6.),c=cos(u+a.z*6.);gl_Position=vec4(a.x*c-a.y*s,a.x*s+a.y*c,a.z,1.);}'));
 g.attachShader(p,sh(g.FRAGMENT_SHADER,'precision highp float;varying vec3 v;void main(){vec3 n=normalize(v+.01);float l=0.;for(int i=0;i<10;i++){float f=float(i);l+=max(0.,dot(n,normalize(vec3(sin(f),cos(f*1.7),1.))))*.1;}gl_FragColor=vec4(vec3(l)*(.6+.4*sin(v*40.)),1.);}'));
 g.linkProgram(p);g.useProgram(p);const N=100000,A=new Float32Array(N*9);let r=7;const q=()=>(r=(r*16807)%2147483647)/2147483647;
 for(let i=0;i<N;i++){const X=q()*2-1,Y=q()*2-1,Z=q()*2-1;for(let j=0;j<3;j++){A[i*9+j*3]=X+(q()-.5)*.045;A[i*9+j*3+1]=Y+(q()-.5)*.045;A[i*9+j*3+2]=Z;}}
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,A,g.STATIC_DRAW);const la=g.getAttribLocation(p,'a');g.enableVertexAttribArray(la);g.vertexAttribPointer(la,3,g.FLOAT,false,0,0);g.enable(g.DEPTH_TEST);const lu=g.getUniformLocation(p,'u'),px=new Uint8Array(4),T=[];
 const t0=performance.now();for(let k=0;k<40&&performance.now()-t0<2500;k++){const t=performance.now();g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);for(let d=0;d<4;d++){g.uniform1f(lu,k*.05+d);g.drawArrays(g.TRIANGLES,0,N*3);}g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);T.push(performance.now()-t);await att(0);}
 T.splice(0,Math.min(5,T.length-1));T.sort((a,b)=>a-b);const e=g.getExtension('WEBGL_lose_context');if(e)e.loseContext();return{ms:Math.round(T[T.length>>1]*10)/10,n,sw};}catch(e){return{ms:9999,n,sw};}}
function viste(R){const G=R.gr,f=R.net>=SOGLIE.NETfoto;return{
 sat:R.net<SOGLIE.NETmin?1:2,
 foto:G.sw||G.ms>SOGLIE.GFOTO?0:f?2:1,
 d3:G.sw||G.ms>SOGLIE.G3Dforse?0:G.ms>SOGLIE.G3D?1:2};}
const LN={pieno:'Pieno',leggero:'Leggero',minimo:'Minimo'},num=x=>String(x).replace('.',',');
const ico=s=>`<b class="s${s}">${s===2?'✔':s?'!':'✕'}</b>`;
const riga=(s,t,x)=>`<div class="vr">${ico(s)}<div><strong>${t}</strong>${x?'<br>'+x:''}</div></div>`;
const copia=u=>`<button type="button" class="cp" data-u="${u}"><code>${u}</code><b>Copia</b></button>`;
const css=document.createElement('style');css.textContent=`#aiu .vr{display:grid;grid-template-columns:32px 1fr;gap:11px;padding:11px 0;border-bottom:1px solid #2c3333;font-size:17px}#aiu .vr>b{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:17px;color:#111;background:#4a5454}#aiu .vr .s2{background:#35c46a}#aiu .vr .s1{background:#ffc400}#aiu .vr .s0{background:#ff5a43;color:#fff}
#aiu .esito{padding:15px;border-radius:12px;color:#111;font-size:18px;margin-bottom:8px}#aiu .esito strong{display:block;font-size:24px;line-height:1.15;margin-bottom:5px}#aiu .e2{background:#35c46a}#aiu .e1{background:#ffc400}#aiu .e0{background:#ff5a43;color:#fff}
#aiu .vai{display:block;width:100%;text-align:center;background:#f43316;color:#fff;font-size:18px;font-weight:800;padding:14px;border-radius:10px;margin-top:14px}#aiu .vai[disabled]{opacity:.6}#aiu .sec{display:block;width:100%;text-align:center;background:#2a3030;color:#fff;padding:12px;border-radius:10px;margin-top:10px;text-decoration:none;font:700 15px/1.3 Muli,sans-serif}`;document.head.appendChild(css);
const RULLO={filters:[{services:['fitness_machine']},{services:['cycling_power']},...['KICKR','Wahoo','D100','Zwift','Tacx','Elite','Saris','Kinetic','Wattbike','JetBlack','Magene','Thinkrider','ThinkRider','Van Rysel','Decathlon','Kurt','Stages','Bkool','Garmin','Suito','Direto','Zumo','Hammer','CycleOps'].map(n=>({namePrefix:n}))],optionalServices:['fitness_machine','cycling_power']};
// prova del rullo: lo cerca, si collega un attimo, guarda se è un rullo che l'app sa comandare e lo lascia libero
async function rullo(out,b){b.disabled=true;let d=null;try{d=await navigator.bluetooth.requestDevice(RULLO);out.innerHTML=riga(1,'Mi collego…',d.name||'');
  const s=await Promise.race([d.gatt.connect(),att(15000).then(()=>{throw new Error('tempo');})]);let ok=0;try{await s.getPrimaryService('fitness_machine');ok=2;}catch(e){ok=/KICKR|Wahoo/i.test(d.name||'')?2:1;}
  out.innerHTML=ok===2?riga(2,'Rullo trovato: '+(d.name||'').replace(/[<>&]/g,''),'Si collega. Tutto a posto.'):riga(1,'Trovato: '+(d.name||'').replace(/[<>&]/g,''),'Non sembra un rullo che cambia durezza. Riprova e scegli il nome del rullo.');
 }catch(e){out.innerHTML=e.name==='NotFoundError'?riga(1,'Nessun rullo scelto','Non lo vedi? Fai due pedalate. Chiudi Zwift e Rouvy, anche sul telefono. Poi riprova.'):riga(0,'Il rullo non risponde','Stacca la spina, aspetta 10 secondi, riattaccala. Poi riprova.');}
 try{d&&d.gatt.disconnect();}catch(e){}b.disabled=false;b.textContent='Cerca di nuovo';}
let gira=0;
async function monta(box,azioni){const mio=++gira,vivo=()=>mio===gira&&box.isConnected;const R={};
 const D=apparecchio();R.app=D.n;let H='';const scrivi=(x,poi)=>{if(vivo())box.innerHTML=(azioni.entra?'<p style="margin:0 0 6px">Prima controllo se il tuo '+(D.and||D.ip||D.s===0?D.n:'computer')+' va bene. Pochi secondi, <b>una volta sola</b>.</p>':'')+x+(poi?riga(1,poi,'Aspetta qualche secondo.').replace('>!<','>…<').replace('s1','sx'):'');};
 const telef=D.s===0&&D.n!=='Windows vecchio';
 H+=riga(D.s,D.and||D.ip?'Questo è un '+D.n:D.s?'Computer':D.n==='Windows vecchio'?'Windows è troppo vecchio':'Questo è un '+D.n,D.and?'Si può provare. Si legge piccolo: tienilo in orizzontale e guarda sulla TV.':D.ip?(D.s?'Si può provare. Su iPad è una novità.':'Qui il rullo non si collega. Serve Bluefy, un’app gratuita.'):D.s?'Va bene.':D.n==='Windows vecchio'?'Hai Windows '+({'6.1':'7','6.2':'8','6.3':'8.1'}[(ua.match(/NT ([\d.]+)/)||[])[1]]||'vecchio')+'. Serve Windows 10 o più nuovo.':/^iP/.test(D.n)?'Qui il rullo non si collega, neanche con Chrome. La TV non risolve: serve un computer o un telefono Android.':'Qui non si pedala. Serve un computer.');
 const B=browser();R.br=B.n+' '+B.v;
 if(!telef){H+=riga(B.s,B.n==='questo browser'?'Browser':B.n+(B.v?' '+B.v:''),B.s===2?'Va bene.':B.s?'È vecchio: hai la versione '+B.v+', serve almeno la 100. Aggiornalo.':'Con questo il rullo non si collega. Apri l’app con <b>Google Chrome</b>.'+copia(location.origin+'/'));scrivi(H,'Guardo il Bluetooth');
  R.bt=await bluetooth();if(!vivo())return;if(navigator.bluetooth)H+=riga(R.bt,R.bt===2?'Bluetooth acceso':R.bt?'Bluetooth: non riesco a controllarlo':'Bluetooth spento o assente',R.bt===2?'Va bene.':R.bt?'Guarda tu se è acceso.':'Accendilo e rifai la prova. Il computer non ce l’ha? Basta una chiavetta USB Bluetooth.');else R.bt=0;}
 else R.bt=0;
 if(telef){R.net=0;R.gr={ms:0,n:''};}else{
 scrivi(H,'Provo internet');R.net=await internet();if(!vivo())return;const ns=R.net>=SOGLIE.NETfoto?2:R.net>=SOGLIE.NETmin?1:0;H+=riga(ns,ns===2?'Internet veloce':ns?'Internet un po’ lento':R.net?'Internet troppo lento':'Internet non risponde',(R.net?num(R.net)+' Mbit/s. '+(ns===2?'Ne bastano '+SOGLIE.NETfoto+'.':ns?'Per le foto ne servono '+SOGLIE.NETfoto+'.':'Ne servono almeno '+num(SOGLIE.NETmin)+'.')+' ':'')+(ns===2?'':ns?'Le foto possono arrivare in ritardo.':'Avvicinati al Wi-Fi o usa il cavo. Poi rifai la prova.'));
 scrivi(H,'Provo la grafica');await att(60);R.gr=await grafica();if(!vivo())return;const V=R.v=viste(R),gn=m=>R.gr.ms>=9999?'La grafica non risponde.':'Per disegnare ci mette '+num(Math.round(R.gr.ms))+' millesimi di secondo: deve stare sotto '+m+'.',dis='Per disegnare ci mette '+num(Math.round(R.gr.ms))+' millesimi di secondo.',pieno=R.pieno=!R.gr.sw&&R.gr.ms<=SOGLIE.G3Dpieno,liv=R.liv=pieno?'pieno':!R.gr.sw&&R.gr.ms<=SOGLIE.G3Dleg?'leggero':'minimo';
 if(R.gr.ms<9999)try{localStorage.setItem('rulli.d3auto',liv);}catch(e){}
 H+=riga(V.sat,'Vista Satellite',V.sat===2?'Va bene.':'Lenta: colpa di internet.')+riga(V.foto,'Vista Foto',V.foto===2?'Va bene.':V.foto?'Va, ma internet è lento.':'Meglio di no: andrebbe a scatti. '+gn(SOGLIE.GFOTO))+riga(V.d3,V.d3?'Vista 3D '+LN[liv]:'Vista 3D',V.d3===2?({pieno:'Va bene, con tutta la grafica. ',leggero:'Va bene con la grafica più semplice. ',minimo:'Va bene con la grafica più leggera di tutte. '}[liv])+dis+(pieno?'':liv==='leggero'?' Per il 3D Pieno deve stare sotto '+SOGLIE.G3Dpieno+'.':' Per il 3D Leggero deve stare sotto '+SOGLIE.G3Dleg+'.'):V.d3?'Forse a scatti anche con la grafica più leggera. Prova. '+gn(SOGLIE.G3D):'No: non ce la fa. '+gn(SOGLIE.G3Dforse));
 if(R.gr.sw&&!D.ip)H+=riga(1,'La scheda grafica è spenta','Copia questo indirizzo e aprilo in Chrome. Accendi l’accelerazione grafica, riapri Chrome e rifai la prova.'+copia('chrome://settings/system'));
 if(innerWidth<1000&&!D.and&&!D.ip)H+=riga(1,'La finestra è piccola','È larga '+innerWidth+' punti, ne servono 1000. Allargala tutta. Se si legge piccolo premi Ctrl e + (sul Mac cmd e +).');}
 const V=R.v||{sat:0,foto:0,d3:0},cons=D.ip?'sat':V.d3===2&&V.foto<2?'3d':V.foto===2?'foto':'sat',NOMI={sat:'Satellite',foto:'Foto','3d':'3D'};
 const no=D.s===0||B.s===0||R.net<=0,ma=!no&&(D.and||D.ip||R.bt!==2||B.s<2||R.net<SOGLIE.NETmin);R.ok=no?0:ma?1:2;R.cons=no?'':cons;
 const E=telef&&D.ip?['Serve Bluefy.','È un’app gratuita: con quella si può provare anche su iPad.']:telef?['Qui no.','Apri questo indirizzo da un <b>computer</b>: '+location.host]:no?['Così non va.','Guarda la riga con la ✕ rossa e sistemala. Poi rifai la prova.']:R.bt===0?['Quasi!','Puoi guardare le strade. Per pedalare serve il Bluetooth.']:D.ip&&R.net>=SOGLIE.NETmin&&R.bt===2?['Si può provare!','Su iPad è una novità: se qualcosa non va scrivi ad assistenza@malanomax.it.']:D.and&&B.s===2&&R.net>=SOGLIE.NETmin&&R.bt===2?['Si può provare!','Meglio con la <b>TV</b> o con un computer.']:ma?['Quasi!','Puoi andare avanti. Guarda la riga gialla.']:['Va bene! Puoi usare l’app.','Vista consigliata: <b>'+([V.foto===2&&'Foto',V.d3===2&&'3D '+LN[R.liv]].filter(Boolean).join('</b> o <b>')||'Satellite')+'</b>.'];
 try{localStorage.setItem('cicloapp.verifica',JSON.stringify(Object.assign({quando:new Date().toISOString().slice(0,16)},R)));}catch(e){}
 let mess='';if(!no){let ora=null;try{ora=localStorage.getItem('rulli.vista');}catch(e){}
  const vale=ora==='3d'?V.d3:ora==='sat'?V.sat:V.foto;if(!ora||vale===0){try{localStorage.setItem('rulli.vista',cons);}catch(e){}if(window.drawVista)try{drawVista();}catch(e){}mess=`<p class="n">Ho già scelto io la vista <b>${NOMI[cons]}</b>. Puoi cambiarla quando vuoi.</p>`;}}
 if(!vivo())return;box.innerHTML=`<div class="esito e${R.ok}"><strong>${E[0]}</strong>${E[1]}</div>${mess}`+(telef&&D.ip?'<button type="button" class="vai" data-v="ipad">Come si fa</button>':'')+(azioni.entra?(telef?'':'<button type="button" class="'+(no?'sec':'vai')+'" data-v="entra">'+(no?'Entra lo stesso':'Avanti: accedi con Strava')+'</button>'):no?'':'<button type="button" class="vai" data-v="avanti">Avanti</button>')+H+
  (D.and?'<button type="button" class="sec" data-v="tvTel">Guardare sulla TV (Chromecast)</button>':!no&&!D.ip?'<button type="button" class="sec" data-v="tv">Guardare sulla TV (Chromecast)</button>':'')+(!no&&R.bt?'<div class="vo"></div><button type="button" class="sec" data-v="rullo">Prova anche il rullo</button>':'')+
  (telef?'':'<button type="button" class="sec" data-v="rifai">Rifai la prova</button>');
 box.onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;e.stopPropagation();if(b.dataset.v==='entra')azioni.entra();else if(b.dataset.v==='avanti')azioni.avanti();else if(b.dataset.v==='ipad'||b.dataset.v.startsWith('tv'))azioni.vai(b.dataset.v);else if(b.dataset.v==='rifai')monta(box,azioni);else rullo(box.querySelector('.vo'),b);};}
window.CicloVerifica={monta,SOGLIE,grafica,internet,apparecchio};
})();
