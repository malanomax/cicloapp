/* RULLIN, fondo della strada (Max, 01/01/2027): dove la mappa dice che il giro va su sterrato si va più piano, come nella realtà.
   Vale in tutte le viste (Foto, Satellite, 3D). Regole uguali a quelle della ghiaia disegnata nel 3D (cicloapp-3d.js: hwTile, stTipo, stCalc): si frena dove si vede la ghiaia.
   EX = quanto rotola peggio lo sterrato rispetto all'asfalto. Misurato su tre giri gravel veri di Max (08/09, 27/08, 12/10/2026, 32 km di sterrato con i watt): +0,0076, +0,0082, +0,0102.
   Se la mappa non risponde la strada resta asfalto: niente si ferma. */
window.CicloFondo=(()=>{'use strict';
const P=3,C=40,Z=14,N=2**Z,EX=0.008;
const W={motorway:1,trunk:1,primary:1,secondary:1,tertiary:1,minor:1,service:1,track:1,path:1},PEN={service:3,track:4,path:6};
let o=null,n=0,X,Y,kx,ky,HF,HS,ST=new Uint8Array(0),H,T,tm=0,err=0;
function tipo(p){return p.surface==='unpaved'?(p.class==='path'?2:1):p.surface==='paved'?0:p.class==='track'?1:p.class==='path'&&(p.subclass==='path'||p.subclass==='bridleway')?2:0;}
function cicla(p){return p.class==='path'&&p.surface!=='unpaved'&&(p.subclass==='cycleway'||p.bicycle==='designated'&&p.subclass!=='footway'&&p.subclass!=='steps');}
function libr(){if(!window.__cvtL)window.__cvtL=(async()=>{const tj=await fetch('https://tiles.openfreemap.org/planet').then(r=>r.json());
  const VectorTile=(await import('https://cdn.jsdelivr.net/npm/@mapbox/vector-tile@2.0.3/+esm')).VectorTile,Pbf=(await import('https://cdn.jsdelivr.net/npm/pbf@4.0.1/+esm')).default;
  return{url:tj.tiles[0],VectorTile,Pbf};})().catch(e=>{window.__cvtL=null;throw e;});return window.__cvtL;}
function dir(i){const a=Math.max(0,i-3),b=Math.min(n-1,i+3),x=X[b]-X[a],y=Y[b]-Y[a],l=Math.hypot(x,y)||1;return[x/l,y/l];}
function tessera(tr,tx,ty){let k=0;for(let q=0;q<tr.length;q++){const f=tr.feature(q),p=f.properties;if(!W[p.class]||f.type!==2)continue;
  const pen=cicla(p)?1.5:PEN[p.class]||0,t=tipo(p),g=f.toGeoJSON(tx,ty,Z).geometry;if(!g)continue;
  for(const L of g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[])for(let m=0;m+1<L.length;m++){
    const ax=L[m][0]*kx,ay=L[m][1]*ky,bx=L[m+1][0]*kx,by=L[m+1][1]*ky,l=Math.hypot(bx-ax,by-ay);if(l<0.2)continue;const ux=(bx-ax)/l,uy=(by-ay)/l;
    for(let i=Math.floor((Math.min(ax,bx)-12)/C);i<=Math.floor((Math.max(ax,bx)+12)/C);i++)for(let j=Math.floor((Math.min(ay,by)-12)/C);j<=Math.floor((Math.max(ay,by)+12)/C);j++){
      const c=H.get(i+','+j);if(c)for(const s of c){const u=(X[s]-ax)*ux+(Y[s]-ay)*uy;if(u<-2||u>l+2)continue;const d=Math.abs((X[s]-ax)*uy-(Y[s]-ay)*ux)+pen;if(d>12||d>=HS[s])continue;
        const v=dir(s);if(Math.abs(ux*v[0]+uy*v[1])<0.8)continue;HS[s]=d;HF[s]=t;k++;}}}}
  return k;}
// stessa pulizia del 3D: maggioranza su 60 m, via l'asfalto sotto i 60 m e lo sterrato sotto i 300 m; i sentieri contano solo se lunghi o in mezzo a due sterrate
function calcola(){const A=new Uint8Array(n),B=new Uint8Array(n),F=i=>HF[i]===255?undefined:HF[i];let lv=0,la=-99;
  for(let i=0;i<n;i++){if(F(i)===2){let j=i+1;for(let k=j;k<n&&k-j<20&&(F(k)===2||F(k)===undefined);k++)if(F(k)===2)j=k+1;
      const q=j-i>200||(i-la<20&&lv===1&&F(j)===1)?1:0;A.fill(q,i,j);lv=q;la=i=j-1;continue;}
    if(F(i)!==undefined){lv=F(i);la=i;}A[i]=i-la<20?lv:0;}
  let s=0;for(let k=0;k<Math.min(n,10);k++)s+=A[k];for(let i=0;i<n;i++){if(i+10<n)s+=A[i+10];if(i-11>=0)s-=A[i-11];B[i]=2*s>Math.min(n-1,i+10)-Math.max(0,i-10)+1?1:0;}
  for(const q of[0,1])for(let i=0;i<n;){let j=i;while(j<n&&B[j]===B[i])j++;if(B[i]===q&&(q?j-i<100:j-i<20&&i>0&&j<n))B.fill(1-q,i,j);i=j;}
  ST=B;if(o.fatto)try{o.fatto();}catch(e){}}
function km(){let k=0;for(let i=0;i<ST.length;i++)k+=ST[i];return k*P/1000;}
function tratti(){const r=[];for(let i=0;i<ST.length;){let j=i;while(j<ST.length&&ST[j]===ST[i])j++;if(ST[i])r.push([i*P,Math.min(j*P,o.len)]);i=j;}return r;}
// una tessera alla volta: prima i 6 km davanti, poi con calma il resto del giro
async function giro(){const d=o.dove(),now=Date.now();let k=null,vic=false,resta=0;
  for(const[t,q]of T){if(q.ok||q.prove>4)continue;resta++;if(now<q.t)continue;if(q.d.some(x=>x>d-300&&x<d+6000)){k=t;vic=true;break;}if(!k)k=t;}
  if(!resta){calcola();o.log('Fondo della strada: sterrato '+km().toFixed(1).replace('.',',')+' km'+([...T.values()].some(q=>!q.ok)?' (mappa incompleta: dove manca conta come asfalto)':''));return;}
  if(k){const q=T.get(k),[x,y]=k.split(',').map(Number);
    try{const L=await libr(),r=await fetch(L.url.replace('{z}',Z).replace('{x}',x).replace('{y}',y));if(!r.ok)throw new Error('mappa '+r.status);
      const vt=new L.VectorTile(new L.Pbf(await r.arrayBuffer())),tr=vt.layers.transportation;q.ok=true;if(tr&&tessera(tr,x,y)){clearTimeout(tm);tm=setTimeout(calcola,350);}}
    catch(e){q.prove++;q.t=Date.now()+15000*q.prove;if(!err++)o.log('Fondo della strada: la mappa non risponde, riprovo ('+e.message+')');}}
  setTimeout(giro,vic?150:k?800:5000);}
function avvia(q){if(o)return;o=q;n=Math.floor(o.len/P)+1;const a=o.at(0);ky=111320;kx=111320*Math.cos(a.lat*Math.PI/180);X=new Float64Array(n);Y=new Float64Array(n);HF=new Uint8Array(n).fill(255);HS=new Float32Array(n).fill(99);H=new Map();T=new Map();ST=new Uint8Array(n);
  for(let i=0;i<n;i++){const p=o.at(i*P);X[i]=p.lon*kx;Y[i]=p.lat*ky;const c=Math.floor(X[i]/C)+','+Math.floor(Y[i]/C),l=H.get(c);l?l.push(i):H.set(c,[i]);
    if(i%10===0){const r=p.lat*Math.PI/180,k=Math.floor((p.lon+180)/360*N)+','+Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*N);let t=T.get(k);if(!t)T.set(k,t={d:[],ok:false,prove:0,t:0});if(!t.d.length||i*P-t.d[t.d.length-1]>=300)t.d.push(i*P);}}
  giro();}
const sterrato=d=>ST[Math.round(d/P)]===1;
return{avvia,sterrato,extra:d=>sterrato(d)?EX:0,tratti,km,EX,prova:(a,b)=>{for(let i=Math.ceil(a/P);i<=b/P&&i<ST.length;i++)ST[i]=1;},stato:()=>({n,tessere:T?T.size:0,fatte:T?[...T.values()].filter(q=>q.ok).length:0})};
})();
