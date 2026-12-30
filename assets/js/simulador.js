/* Simulador de logo: quita el fondo, ubica hasta 3 logos y arma la solicitud. Todo ocurre en el navegador; el logo no se sube a ningún servidor.
   Es el mismo simulador de laropa.cl. Los datos de la marca están en window.SIM (bordar-mi-logo.html). */
(()=>{"use strict";
const CATS=[["todos","Todo"],["poleras","Poleras"],["camisas","Camisas y blusas"],["chaquetas","Chaquetas"],["polerones","Polerones y polar"],["chalecos","Chalecos"],["jockeys","Jockeys"]];
const CM=105; // ancho del área de la foto en cm (talla M)
const CM_CAP=34;
const CFG=window.SIM,BASE=(window.CATALOGO_FOTOS||"https://www.laropa.cl/cdn/shop/files/");
const foto=(f,w)=>BASE+f+(f.includes("?")?"&":"?")+"width="+w;
// Prendas: data/simulador.js, que genera scripts/sync-laropa.mjs. Van de la más económica a la más costosa.
const DATA=(window.SIMULADOR||[]).map(p=>({...p,id:String(p.id),col:p.col.map(c=>[c[0],foto(c[1],1200),c[2],foto(c[1],450)])}));
const host=document.getElementById("simulador"),root=host.attachShadow({mode:"open"});
root.appendChild(document.getElementById("simulador-html").content.cloneNode(true));
const $=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const GW=1050,GH=1200;

const PRESETS={
  front:{top:[["Pecho izquierdo",.615,.335,.1],["Pecho derecho",.385,.335,.1],["Centro del pecho",.5,.36,.24],["Manga",.84,.3,.06]],
         cap:[["Frente del jockey",.6,.3,.2],["Costado",.42,.36,.12]]},
  back:{top:[["Nuca",.5,.2,.12],["Espalda alta",.5,.29,.3],["Espalda completa",.5,.42,.46]]}
};
// Orden en que se ubican los logos nuevos: pecho izquierdo, pecho derecho, manga y luego centro.
const ORDER={top:[0,1,3,2],cap:[0,1],back:[0,1,2]};
const MAXL=3;
const S={p:null,ci:0,view:"front",fin:"bordado",filter:"todos",q:""};
const LOGOS=[];let AI=0;
const A=()=>LOGOS[AI];

/* ---------- utilidades ---------- */
const IMG={};
function loadImg(src){if(!IMG[src])IMG[src]=new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>{delete IMG[src];ko()};if(!src.startsWith("data:"))i.crossOrigin="anonymous";i.src=src});return IMG[src]}
function mkCanvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c}
let tT;function toast(t){const e=$("#toast");e.textContent=t;e.classList.add("on");clearTimeout(tT);tT=setTimeout(()=>e.classList.remove("on"),2600)}
const isCap=()=>S.p&&S.p.s==="cap";
const cmW=()=>isCap()?CM_CAP:CM;

/* ---------- prenda: foto, espalda dibujada y mapa de sombras ---------- */
const G={front:null,back:null,color:"#888"};
function sampleColor(c){
  const d=c.getContext("2d").getImageData(GW*.4,GH*.4,GW*.2,GH*.2).data;let r=0,g=0,b=0,n=0;
  for(let i=0;i<d.length;i+=16){r+=d[i];g+=d[i+1];b+=d[i+2];n++}
  return [r/n,g/n,b/n];
}
function shadeMap(c){
  const s=mkCanvas(GW,GH),x=s.getContext("2d");
  const src=c.getContext("2d").getImageData(0,0,GW,GH),d=src.data;
  let m=0,n=0;const x0=GW*.3|0,x1=GW*.7|0,y0=GH*.28|0,y1=GH*.62|0;
  for(let y=y0;y<y1;y+=2)for(let xx=x0;xx<x1;xx+=2){const i=(y*GW+xx)*4;m+=.3*d[i]+.59*d[i+1]+.11*d[i+2];n++}
  m/=n;
  const o=x.createImageData(GW,GH),od=o.data;
  for(let i=0;i<d.length;i+=4){const L=.3*d[i]+.59*d[i+1]+.11*d[i+2];let v=128+(L-m)*1.25;v=v<25?25:v>235?235:v;od[i]=od[i+1]=od[i+2]=v;od[i+3]=255}
  x.putImageData(o,0,0);return s;
}
function shade(rgb,f){return "#"+rgb.map(v=>Math.max(0,Math.min(255,Math.round(v*f))).toString(16).padStart(2,"0")).join("")}
function backSVG(shape,rgb){
  const lum=.3*rgb[0]+.59*rgb[1]+.11*rgb[2],ko=lum>200?.45:lum>150?.7:1;const base=shade(rgb,1),dark=shade(rgb,.78),line="rgba(0,0,0,.22)",hi="rgba(255,255,255,.10)";
  const BODY="M262 118 Q350 146 438 118 L528 156 Q544 230 534 302 L546 716 Q350 734 154 716 L166 302 Q156 230 172 156 Z";
  const VEST="M272 118 Q350 146 428 118 L498 150 Q470 236 524 306 L536 716 Q350 734 164 716 L176 306 Q230 236 202 150 Z";
  const SS="M522 154 L612 206 Q648 248 662 302 L582 344 L534 304 Z";
  const LS="M522 154 Q598 186 624 262 L668 646 L598 664 L550 372 L534 304 Z";
  const CUFF="M598 648 L668 632 L672 676 L602 692 Z";
  const HEM="M156 684 Q350 702 544 684 L546 716 Q350 734 154 716 Z";
  const mir=p=>`<g transform="translate(700 0) scale(-1 1)">${p}</g>`;
  let sleeves="",collar="",extra="",body=BODY;
  const P=(d,f,st)=>`<path d="${d}" fill="${f}"${st?` stroke="${line}" stroke-width="2"`:""}/>`;
  const sh=(d,g)=>`<path d="${d}" fill="url(#${g})"/>`;
  const long=["polol","teel","shirt","jacket","sweat","hoodie"].includes(shape);
  if(shape==="vest")body=VEST;
  else if(long){sleeves=P(LS,base,1)+sh(LS,"sl")+(["sweat","hoodie","jacket","shirt"].includes(shape)?P(CUFF,dark,1):"");sleeves+=mir(sleeves)}
  else{sleeves=P(SS,base,1)+sh(SS,"sl");sleeves+=mir(sleeves)}
  if(shape==="polo"||shape==="polol")collar=P("M258 112 Q350 88 442 112 L446 136 Q350 120 254 136 Z",dark,1);
  else if(shape==="tee"||shape==="teel"||shape==="sweat"||shape==="vest")collar=P("M262 118 Q350 146 438 118 L430 106 Q350 132 270 106 Z",dark,1);
  else if(shape==="shirt"){collar=P("M252 110 Q350 84 448 110 L454 142 Q350 124 246 142 Z",dark,1);extra=`<path d="M170 214 Q350 232 530 214" fill="none" stroke="${line}" stroke-width="2"/><path d="M330 226 L336 300 M370 226 L364 300" stroke="${line}" stroke-width="1.5"/>`}
  else if(shape==="jacket"){collar=P("M266 76 Q350 66 434 76 L440 134 Q350 150 260 134 Z",dark,1);extra=P(HEM,dark,1)+`<path d="M168 250 Q350 268 532 250" fill="none" stroke="${line}" stroke-width="1.6" stroke-dasharray="6 5"/>`}
  else if(shape==="hoodie"){extra=P(HEM,dark,1)+P("M236 162 Q222 38 350 24 Q478 38 464 162 Q350 198 236 162 Z",base,1)+sh("M236 162 Q222 38 350 24 Q478 38 464 162 Q350 198 236 162 Z","bd")+`<path d="M350 26 L350 184" stroke="${line}" stroke-width="2"/>`}
  if(shape==="sweat")extra=P(HEM,dark,1);
  if(shape==="vest")extra=`<path d="M176 470 L524 470 M176 490 L524 490" stroke="rgba(255,255,255,.55)" stroke-width="10"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${GW}" height="${GH}" viewBox="0 0 700 800">
  <defs><linearGradient id="bd" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="${(.30*ko).toFixed(2)}"/><stop offset=".22" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".07"/><stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${(.30*ko).toFixed(2)}"/></linearGradient>
  <linearGradient id="sl" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity="${(.32*ko).toFixed(2)}"/></linearGradient>
  <linearGradient id="vt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".08"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>
  <filter id="ds" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-opacity=".18"/></filter></defs>
  <rect width="700" height="800" fill="#fff"/>
  <g filter="url(#ds)">${sleeves}${P(body,base,1)}${sh(body,"bd")}${sh(body,"vt")}${collar}${extra}</g>
  <path d="M350 150 L350 700" stroke="${hi}" stroke-width="40" opacity=".5"/></svg>`;
}
async function buildGarment(){
  const p=S.p,col=p.col[S.ci];let img;
  try{img=await loadImg(col[1])}catch(e){toast("No se pudo cargar la foto. Revisa tu conexión.");return false}
  if(S.p!==p||p.col[S.ci]!==col)return false;
  const f=mkCanvas(GW,GH),x=f.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,GW,GH);
  const k=Math.min(GW/img.naturalWidth,GH/img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;
  x.drawImage(img,(GW-w)/2,(GH-h)/2,w,h);
  G.front={c:f,s:shadeMap(f)};
  const rgb=sampleColor(f);G.color=rgb;
  if(p.s!=="cap"){
    const svg=backSVG(p.s,rgb),bi=await loadImg("data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg));
    const b=mkCanvas(GW,GH);b.getContext("2d").drawImage(bi,0,0,GW,GH);G.back={c:b,s:shadeMap(b)};
  }else G.back=null;
  return true;
}

/* ---------- logos: hasta 3, cada uno con su fondo, color y ubicación ---------- */
const MODEHELP={todo:"Borra el color de fondo en todo el logo, también dentro de letras como la O o la A. Toca la imagen original para elegir otro color.",borde:"Solo borra el fondo que toca los bordes. Úsalo si tu logo tiene partes blancas que quieres conservar.",no:"Usa el logo tal cual. Ideal si tu PNG ya viene sin fondo."};
function presetsFor(view){return view==="front"?(isCap()?PRESETS.front.cap:PRESETS.front.top):PRESETS.back.top}
function presetOf(l){const pl=l.pl;return presetsFor(pl.view).find(q=>Math.abs(q[1]-pl.x)<.005&&Math.abs(q[2]-pl.y)<.005)}
function freeSpot(view,skip){
  const list=presetsFor(view),ord=view==="back"?ORDER.back:isCap()?ORDER.cap:ORDER.top;
  const used=q=>LOGOS.some(l=>l!==skip&&l.pl&&l.pl.view===view&&Math.abs(q[1]-l.pl.x)<.03&&Math.abs(q[2]-l.pl.y)<.03);
  const q=ord.map(i=>list[i]).find(q=>!used(q))||list[ord[0]];
  return {view,x:q[1],y:q[2],w:q[3],r:0};
}
function newLogo(view){const l={orig:null,base:null,c:null,hasAlpha:false,bg:[255,255,255],mode:"todo",tol:30,tint:"orig",sample:false,name:"",pl:null};l.pl=freeSpot(view||"front",l);return l}
function where(l){const q=presetOf(l);return (l.sample?"Ejemplo · ":"")+(q?q[0]:(l.pl.view==="front"?"Frente":"Espalda"))}
function sampleLogo(){
  const c=mkCanvas(900,420),x=c.getContext("2d");
  x.fillStyle="#fff";x.fillRect(0,0,900,420);
  x.fillStyle="#1d3b8f";x.beginPath();x.moveTo(40,330);x.lineTo(170,110);x.lineTo(300,330);x.closePath();x.fill();
  x.fillStyle="#f28c1c";x.beginPath();x.moveTo(170,330);x.lineTo(265,168);x.lineTo(360,330);x.closePath();x.fill();
  x.fillStyle="#fff";x.beginPath();x.moveTo(170,110);x.lineTo(205,170);x.lineTo(185,160);x.lineTo(170,178);x.lineTo(152,158);x.lineTo(136,168);x.closePath();x.fill();
  x.fillStyle="#1d3b8f";x.font="bold 118px Anton, Impact, 'Arial Narrow', sans-serif";x.textBaseline="alphabetic";x.fillText("ANDES",392,232);
  x.fillStyle="#f28c1c";x.font="bold 54px Archivo, Arial, sans-serif";x.fillText("MONTAJES",396,300);
  x.fillStyle="#1d3b8f";x.fillRect(396,318,420,8);
  return c;
}
function setLogoSource(l,canvas,isSample){
  l.orig=canvas;l.sample=!!isSample;
  const d=canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data,W=canvas.width,H=canvas.height;
  let tr=0,n=0,r=[],g=[],b=[];
  const edge=(xx,yy)=>{const i=(yy*W+xx)*4;n++;if(d[i+3]<128){tr++;return}r.push(d[i]);g.push(d[i+1]);b.push(d[i+2])};
  const st=Math.max(1,Math.floor((W+H)/400));
  for(let xx=0;xx<W;xx+=st){edge(xx,0);edge(xx,H-1)}for(let yy=0;yy<H;yy+=st){edge(0,yy);edge(W-1,yy)}
  const med=a=>{if(!a.length)return 255;a.sort((p,q)=>p-q);return a[a.length>>1]};
  l.bg=[med(r),med(g),med(b)];
  l.hasAlpha=tr/n>.2;
  l.mode=l.hasAlpha?"no":"todo";
  $("#st2").classList.toggle("done",LOGOS.some(x=>!x.sample));
  if(l===A())syncLogoUI();
  processLogo(l);
}
function drawOrig(){
  const l=A();if(!l||!l.orig)return;
  const o=$("#cvOrig"),W=l.orig.width,H=l.orig.height,k=Math.min(1,480/Math.max(W,H));
  o.width=Math.round(W*k);o.height=Math.round(H*k);const x=o.getContext("2d");x.clearRect(0,0,o.width,o.height);x.drawImage(l.orig,0,0,o.width,o.height);
  const hex=shade(l.bg,1);$("#bgSw").style.background=hex;
  $("#bgTxt").textContent=l.mode==="no"?(l.hasAlpha?"Ya es transparente":"Sin quitar"):"Fondo "+hex.toUpperCase();
}
function drawCut(){
  const l=A();if(!l||!l.c)return;
  const c=l.c,v=$("#cvCut"),k=Math.min(1,480/Math.max(c.width,c.height));v.width=Math.max(1,Math.round(c.width*k));v.height=Math.max(1,Math.round(c.height*k));
  const vx=v.getContext("2d");vx.clearRect(0,0,v.width,v.height);vx.drawImage(c,0,0,v.width,v.height);
}
function processLogo(l=A()){
  const src=l.orig,W=src.width,H=src.height,sd=src.getContext("2d").getImageData(0,0,W,H),d=sd.data;
  const out=new ImageData(W,H),o=out.data;
  const [br,bgc,bb]=l.bg,t0=l.tol*1.6,t1=t0+18+l.tol*.5;
  const dist=i=>{const dr=d[i]-br,dg=d[i+1]-bgc,db=d[i+2]-bb;return Math.sqrt(.3*dr*dr+.59*dg*dg+.11*db*db)*1.6};
  let mask=null;
  if(l.mode==="borde"){
    mask=new Uint8Array(W*H);const q=new Int32Array(W*H);let h=0,t=0;
    const push=p=>{if(!mask[p]&&dist(p*4)<t1){mask[p]=1;q[t++]=p}};
    for(let xx=0;xx<W;xx++){push(xx);push((H-1)*W+xx)}for(let yy=0;yy<H;yy++){push(yy*W);push(yy*W+W-1)}
    while(h<t){const p=q[h++],xx=p%W;if(xx>0)push(p-1);if(xx<W-1)push(p+1);if(p>=W)push(p-W);if(p<W*(H-1))push(p+W)}
  }
  let minX=W,minY=H,maxX=-1,maxY=-1;
  for(let p=0,i=0;p<W*H;p++,i+=4){
    let a=d[i+3]/255,r=d[i],g=d[i+1],b=d[i+2];
    if(l.mode!=="no"&&(!mask||mask[p])){
      const dd=dist(i);let k=dd<=t0?0:dd>=t1?1:(dd-t0)/(t1-t0);
      if(k<1&&k>0){const ik=1-k;r=(r-br*ik)/k;g=(g-bgc*ik)/k;b=(b-bb*ik)/k}
      a*=k;
    }
    o[i]=r<0?0:r>255?255:r;o[i+1]=g<0?0:g>255?255:g;o[i+2]=b<0?0:b>255?255:b;o[i+3]=a*255;
    if(o[i+3]>10){const xx=p%W,yy=(p/W)|0;if(xx<minX)minX=xx;if(xx>maxX)maxX=xx;if(yy<minY)minY=yy;if(yy>maxY)maxY=yy}
  }
  if(maxX<0){minX=0;minY=0;maxX=W-1;maxY=H-1;toast("La tolerancia borró todo el logo. Bájala un poco.")}
  const t=mkCanvas(W,H);t.getContext("2d").putImageData(out,0,0);
  const pad=2,cw=maxX-minX+1+pad*2,ch=maxY-minY+1+pad*2,c=mkCanvas(cw,ch);
  c.getContext("2d").drawImage(t,minX-pad,minY-pad,cw,ch,0,0,cw,ch);
  l.base=c;applyTint(l);
}
function applyTint(l=A()){
  const b=l.base,c=mkCanvas(b.width,b.height),x=c.getContext("2d");x.drawImage(b,0,0);
  if(l.tint!=="orig"){x.globalCompositeOperation="source-in";x.fillStyle={white:"#f7f7f5",black:"#141414",gold:"#ffd21f"}[l.tint];x.fillRect(0,0,c.width,c.height)}
  l.c=c;
  if(l===A())drawCut();
  renderTabs();render();
}
/* Pestañas Logo 1 · Logo 2 · Logo 3 */
function renderTabs(){
  const el=$("#ltabs");el.innerHTML="";
  LOGOS.forEach((l,i)=>{
    const b=document.createElement("button");b.type="button";b.className="ltab";b.setAttribute("role","tab");b.setAttribute("aria-selected",String(i===AI));
    const t=mkCanvas(68,52);if(l.c){const x=t.getContext("2d"),k=Math.min(60/l.c.width,44/l.c.height);x.drawImage(l.c,(68-l.c.width*k)/2,(52-l.c.height*k)/2,l.c.width*k,l.c.height*k)}
    const tx=document.createElement("span");tx.innerHTML=`Logo ${i+1}<small>${esc(where(l))}</small>`;
    b.append(t,tx);b.onclick=()=>selectLogo(i);el.appendChild(b);
  });
  if(LOGOS.length<MAXL){const b=document.createElement("button");b.type="button";b.className="ltab add";b.textContent="+ Agregar logo";b.onclick=()=>pickNew(S.view);el.appendChild(b)}
  const l=A();
  $("#btnRemove").hidden=LOGOS.length<2;$("#btnRemove").textContent=`Quitar logo ${AI+1}`;
  $("#btnDup").hidden=LOGOS.length>=MAXL||!l||l.sample;
}
function syncLogoUI(){
  const l=A();
  $$("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===l.mode)));$("#modeHelp").textContent=MODEHELP[l.mode];$("#tol").disabled=l.mode==="no";
  $("#tol").value=l.tol;$("#tolOut").textContent=l.tol;
  $$("[data-tint]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.tint===l.tint)));
  $("#sampleNote").hidden=!l.sample;
  $("#dropTitle").textContent=l.sample?"Subir mi logo":LOGOS.length>1?`Cambiar logo ${AI+1}`:"Cambiar mi logo";
  $("#dropSub").textContent=l.sample?"PNG, JPG, WEBP o SVG. También puedes arrastrarlo o pegarlo.":(l.name||"Logo")+" · listo";
  $("#locN").textContent=LOGOS.length>1?` ${AI+1}`:"";
  drawOrig();drawCut();renderTabs();
}
function selectLogo(i){
  AI=i;const l=A();
  if(l.pl.view!==S.view&&!(l.pl.view==="back"&&!G.back))setView(l.pl.view,true);
  syncLogoUI();render();
}
let pending=null;
function pickNew(view){pending={view};$("#fileNew").click()}
async function loadFile(file,add,view){
  if(!file)return;
  if(!/^image\//.test(file.type)){toast("Ese archivo no es una imagen. Usa PNG, JPG, WEBP o SVG.");return}
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=ko;i.src=url});
    let W=img.naturalWidth||800,H=img.naturalHeight||400;
    const k=Math.min(1,1400/Math.max(W,H));if(file.type==="image/svg+xml"&&Math.max(W,H)<1000){const u=1000/Math.max(W,H);W*=u;H*=u}else{W*=k;H*=k}
    const c=mkCanvas(Math.round(W),Math.round(H));c.getContext("2d").drawImage(img,0,0,c.width,c.height);
    view=view||S.view;if(view==="back"&&!G.back)view="front";
    let l=A();const isNew=add&&!l.sample&&LOGOS.length<MAXL;
    if(isNew){l=newLogo(view);LOGOS.push(l);AI=LOGOS.length-1}
    else if(add&&l.sample&&l.pl.view!==view)l.pl=freeSpot(view,l);
    if(l.pl.view!==S.view)setView(l.pl.view,true);
    l.name=file.name;l.tol=30;l.tint="orig";
    setLogoSource(l,c,false);
    toast(isNew?`Logo ${AI+1} agregado en ${where(l).toLowerCase()}. Muévelo si quieres`:l.hasAlpha?"Tu logo ya venía sin fondo":"Fondo quitado. Ajusta la tolerancia si hace falta");
    $("#st3").classList.add("done");
  }catch(e){toast("No pudimos abrir esa imagen. Prueba con PNG o JPG.")}
  finally{URL.revokeObjectURL(url)}
}

/* ---------- render ---------- */
const cv=$("#cv"),ctx=cv.getContext("2d");let TMP=null,PAT=null;
function pattern(c){
  if(PAT)return PAT;const p=mkCanvas(6,6),x=p.getContext("2d");
  x.strokeStyle="rgba(255,255,255,.34)";x.lineWidth=1.2;x.beginPath();x.moveTo(-1,5);x.lineTo(5,-1);x.moveTo(2,8);x.lineTo(8,2);x.stroke();
  x.strokeStyle="rgba(0,0,0,.26)";x.beginPath();x.moveTo(-1,7);x.lineTo(7,-1);x.stroke();
  PAT=c.createPattern(p,"repeat");return PAT;
}
function drawLogo(x,l,W,H){const pl=l.pl,lw=pl.w*W,lh=lw*l.c.height/l.c.width;x.save();x.translate(pl.x*W,pl.y*H);x.rotate(pl.r*Math.PI/180);x.drawImage(l.c,-lw/2,-lh/2,lw,lh);x.restore()}
function compose(c,view){
  const W=c.width,H=c.height,x=c.getContext("2d"),g=G[view];
  x.globalCompositeOperation="source-over";x.fillStyle="#fff";x.fillRect(0,0,W,H);
  if(!g)return;x.drawImage(g.c,0,0,W,H);
  const list=LOGOS.filter(l=>l.c&&l.pl.view===view);if(!list.length)return;
  if(!TMP||TMP.width!==W||TMP.height!==H){TMP=mkCanvas(W,H);PAT=null}
  list.forEach(l=>{
    const t=TMP.getContext("2d");t.globalCompositeOperation="source-over";t.clearRect(0,0,W,H);drawLogo(t,l,W,H);
    if(S.fin==="bordado"){t.globalCompositeOperation="source-atop";t.fillStyle=pattern(t);t.fillRect(0,0,W,H)}
    t.globalCompositeOperation="soft-light";t.drawImage(g.s,0,0,W,H);
    t.globalCompositeOperation="destination-in";drawLogo(t,l,W,H);t.globalCompositeOperation="source-over";
    x.save();
    if(S.fin==="bordado"){x.shadowColor="rgba(0,0,0,.45)";x.shadowBlur=W*.004;x.shadowOffsetY=W*.002}else x.globalAlpha=.95;
    x.drawImage(TMP,0,0);x.restore();
  });
}
let raf=0;function render(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{sizeCanvas();compose(cv,S.view);syncBox()})}
function sizeCanvas(){const r=cv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=Math.min(1050,Math.round(r.width*dpr)),h=Math.round(w*8/7);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}}
new ResizeObserver(render).observe($("#stage"));

/* ---------- caja de manipulación (logo activo) y marcos de los demás logos ---------- */
const box=$("#box"),stage=$("#stage");
const GHOST=[0,1,2].map(()=>{const b=document.createElement("button");b.type="button";b.className="ghost";b.hidden=true;b.innerHTML='<span class="num"></span>';b.onclick=()=>selectLogo(b._i);stage.insertBefore(b,box);return b});
const shown=l=>l.c&&l.pl.view===S.view&&(S.view==="front"||G.back);
function syncBox(){
  const l=A(),pl=l.pl,has=S.view==="front"||G.back,sw=stage.clientWidth,many=LOGOS.length>1;
  const put=(el,x)=>{const lw=x.pl.w*sw,lh=lw*x.c.height/x.c.width;el.style.left=x.pl.x*100+"%";el.style.top=x.pl.y*100+"%";el.style.width=lw+"px";el.style.height=lh+"px";el.style.setProperty("--r",x.pl.r+"deg")};
  box.hidden=!shown(l);if(!box.hidden)put(box,l);
  $("#boxNum").hidden=!many;$("#boxNum").textContent=AI+1;
  GHOST.forEach((g,i)=>{const x=LOGOS[i];g.hidden=!(x&&i!==AI&&shown(x));if(!g.hidden){put(g,x);g._i=i;g.firstChild.textContent=i+1;g.setAttribute("aria-label",`Editar logo ${i+1}`)}});
  const ah=$("#btnAddHere");ah.hidden=!(has&&!LOGOS.some(shown));
  ah.textContent=LOGOS.length<MAXL&&!l.sample?"+ Agregar un logo aquí":many?`+ Poner el logo ${AI+1} aquí`:"+ Poner logo aquí";
  $("#chipBack").hidden=S.view!=="back";
  const cw=pl.w*cmW(),ch=l.c?cw*l.c.height/l.c.width:0;
  const f=v=>v.toFixed(1).replace(".",",");
  $("#sizeOut").innerHTML=l.c?`Logo${many?" "+(AI+1):""} ${pl.view==="front"?"frente":"espalda"}: <b>≈ ${f(cw)} × ${f(ch)} cm</b>`:"Sin logo";
  $("#sizeLbl").textContent=`≈ ${f(cw)} cm`;
  $("#size").value=Math.round(pl.w*1000);$("#rot").value=Math.round(pl.r);$("#rotLbl").textContent=Math.round(pl.r)+"°";
  $$("#presets .chip").forEach(b=>{const q=b._p;b.setAttribute("aria-pressed",String(pl.view===S.view&&Math.abs(q[1]-pl.x)<.005&&Math.abs(q[2]-pl.y)<.005))});
  $$("#ltabs .ltab small").forEach((s,i)=>{if(LOGOS[i])s.textContent=where(LOGOS[i])});
}
const ptrs=new Map();let drag=null;
function stagePt(e){const r=stage.getBoundingClientRect();return{x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height,W:r.width,H:r.height,px:e.clientX-r.left,py:e.clientY-r.top}}
box.addEventListener("pointerdown",e=>{
  e.preventDefault();box.focus({preventScroll:true});box.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,stagePt(e));
  const pl=A().pl,p=stagePt(e),h=(e.target.closest("[data-h]")||{dataset:{}}).dataset.h||"m";
  const cx=pl.x*p.W,cy=pl.y*p.H;
  drag={h,pl,x0:pl.x,y0:pl.y,w0:pl.w,r0:pl.r,p0:p,d0:Math.hypot(p.px-cx,p.py-cy)||1,a0:Math.atan2(p.py-cy,p.px-cx)};
  if(ptrs.size===2)startPinch();
  box.classList.add("dragging");
});
function startPinch(){const [a,b]=[...ptrs.values()],pl=A().pl;drag={h:"pinch",pl,w0:pl.w,r0:pl.r,d0:Math.hypot(a.px-b.px,a.py-b.py)||1,a0:Math.atan2(b.py-a.py,b.px-a.px)}}
box.addEventListener("pointermove",e=>{
  if(!drag||!ptrs.has(e.pointerId))return;ptrs.set(e.pointerId,stagePt(e));
  const p=stagePt(e),pl=drag.pl;
  if(drag.h==="pinch"){if(ptrs.size<2)return;const [a,b]=[...ptrs.values()];pl.w=clampW(drag.w0*Math.hypot(a.px-b.px,a.py-b.py)/drag.d0);pl.r=normR(drag.r0+(Math.atan2(b.py-a.py,b.px-a.px)-drag.a0)*180/Math.PI)}
  else if(drag.h==="m"){
    let nx=drag.x0+(p.x-drag.p0.x),ny=drag.y0+(p.y-drag.p0.y);
    nx=Math.max(0,Math.min(1,nx));ny=Math.max(0,Math.min(1,ny));
    const snap=Math.abs(nx-.5)<.008;if(snap)nx=.5;$("#guide").classList.toggle("on",snap);
    pl.x=nx;pl.y=ny;
  }else{
    const cx=pl.x*p.W,cy=pl.y*p.H;
    if(drag.h==="s")pl.w=clampW(drag.w0*Math.hypot(p.px-cx,p.py-cy)/drag.d0);
    else{let r=drag.r0+(Math.atan2(p.py-cy,p.px-cx)-drag.a0)*180/Math.PI;r=normR(r);if(e.shiftKey)r=Math.round(r/15)*15;else for(const s of[-180,-90,0,90,180])if(Math.abs(r-s)<4)r=s;pl.r=r}
  }
  render();
});
function endDrag(e){ptrs.delete(e.pointerId);if(ptrs.size===1&&drag&&drag.h==="pinch"){drag=null}if(!ptrs.size){drag=null;box.classList.remove("dragging");$("#guide").classList.remove("on");$("#st3").classList.add("done")}}
box.addEventListener("pointerup",endDrag);box.addEventListener("pointercancel",endDrag);
const clampW=w=>Math.max(.02,Math.min(.62,w));
const normR=r=>((r+540)%360)-180;
box.addEventListener("keydown",e=>{
  const pl=A().pl,st=e.shiftKey?.02:.004;let hit=true;
  if(e.key==="ArrowLeft")pl.x=Math.max(0,pl.x-st);else if(e.key==="ArrowRight")pl.x=Math.min(1,pl.x+st);
  else if(e.key==="ArrowUp")pl.y=Math.max(0,pl.y-st);else if(e.key==="ArrowDown")pl.y=Math.min(1,pl.y+st);
  else if(e.key==="+"||e.key==="=")pl.w=clampW(pl.w*1.05);else if(e.key==="-")pl.w=clampW(pl.w/1.05);
  else if(e.key==="]")pl.r=normR(pl.r+(e.shiftKey?15:2));else if(e.key==="[")pl.r=normR(pl.r-(e.shiftKey?15:2));
  else hit=false;
  if(hit){e.preventDefault();render()}
});

/* ---------- producto y vista ---------- */
function presetList(){return presetsFor(S.view)}
function renderPresets(){
  const el=$("#presets");el.innerHTML="";
  presetList().forEach(q=>{const b=document.createElement("button");b.type="button";b.className="chip";b.textContent=q[0];b._p=q;b.setAttribute("aria-pressed","false");
    b.onclick=()=>{const pl=A().pl;pl.view=S.view;pl.x=q[1];pl.y=q[2];pl.w=q[3];pl.r=0;render()};el.appendChild(b)});
}
async function selectProduct(p,ci=0,scroll){
  const capBefore=isCap();
  S.p=p;S.ci=ci;
  // Al pasar entre jockey y prenda, cada logo vuelve a una posición típica libre de la nueva forma.
  if(isCap()!==capBefore){LOGOS.forEach(l=>l.pl=null);LOGOS.forEach(l=>l.pl=freeSpot("front",l));renderTabs()}
  if(isCap()&&S.view==="back")S.view="front";
  $("#vBack").disabled=isCap();$("#vBack").title=isCap()?"Este producto no tiene vista de espalda":"";
  setView(S.view,true);
  const col=p.col[ci];
  $("#pname").innerHTML=`<small>${esc(p.m)}</small>${esc(p.n)}`;$("#chipBrand").textContent=p.m;
  $("#selImg").src=col[3];$("#selName").textContent=p.n;$("#selBrand").textContent=`${p.m} · ${p.col.length} ${p.col.length===1?"color":"colores"}`;
  $("#colName").textContent=col[0];
  const sw=$("#swatches");sw.innerHTML="";
  p.col.forEach((c,i)=>{const b=document.createElement("button");b.type="button";b.className="sw";b.style.setProperty("--c",c[2]||"#777");b.title=c[0];b.setAttribute("aria-label",c[0]);b.setAttribute("aria-pressed",String(i===ci));b.onclick=()=>selectProduct(p,i);sw.appendChild(b)});
  $$(".pc").forEach(e=>e.setAttribute("aria-current",String(e.dataset.id===p.id)));
  if(await buildGarment())render();
  if(scroll)$(".work").scrollIntoView({behavior:"smooth",block:"start"});
}
function setView(v,quiet){
  S.view=v;$("#vFront").setAttribute("aria-pressed",String(v==="front"));$("#vBack").setAttribute("aria-pressed",String(v==="back"));
  renderPresets();if(!quiet)render();
}
$("#vFront").onclick=()=>setView("front");
$("#vBack").onclick=()=>{if(!isCap())setView("back")};
$("#btnAddHere").onclick=()=>{if(LOGOS.length<MAXL&&!A().sample)pickNew(S.view);else{A().pl=freeSpot(S.view,A());render()}};
$("#btnDup").onclick=()=>{
  if(LOGOS.length>=MAXL)return;const s=A(),l=newLogo(S.view);
  Object.assign(l,{orig:s.orig,base:s.base,c:s.c,hasAlpha:s.hasAlpha,bg:s.bg.slice(),mode:s.mode,tol:s.tol,tint:s.tint,name:s.name});
  LOGOS.push(l);selectLogo(LOGOS.length-1);toast(`Logo ${AI+1}: el mismo logo en ${where(l).toLowerCase()}`);
};
$("#btnRemove").onclick=()=>{
  if(LOGOS.length<2)return;const n=AI+1;LOGOS.splice(AI,1);
  $("#st2").classList.toggle("done",LOGOS.some(x=>!x.sample));
  selectLogo(Math.min(AI,LOGOS.length-1));toast(`Logo ${n} quitado`);
};
$("#btnCenter").onclick=()=>{const pl=A().pl;pl.x=.5;pl.view=S.view;render()};
$("#size").oninput=e=>{A().pl.w=clampW(e.target.value/1000);render()};
$("#rot").oninput=e=>{A().pl.r=+e.target.value;render()};
$("#btnChange").onclick=()=>$("#productos").scrollIntoView({behavior:"smooth"});

/* ---------- controles de logo (se aplican al logo activo) ---------- */
function setMode(m){const l=A();l.mode=m;syncLogoUI();processLogo(l)}
$$("[data-mode]").forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
let tolT;$("#tol").oninput=e=>{const l=A();l.tol=+e.target.value;$("#tolOut").textContent=l.tol;clearTimeout(tolT);tolT=setTimeout(()=>processLogo(l),40)};
$$("[data-tint]").forEach(b=>b.onclick=()=>{const l=A();l.tint=b.dataset.tint;$$("[data-tint]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));applyTint(l)});
$$("[data-fin]").forEach(b=>b.onclick=()=>{S.fin=b.dataset.fin;$$("[data-fin]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));render()});
$("#cvOrig").addEventListener("click",e=>{
  const c=e.currentTarget,r=c.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*c.width),y=Math.floor((e.clientY-r.top)/r.height*c.height);
  const d=c.getContext("2d").getImageData(x,y,1,1).data;if(d[3]<128){toast("Ese punto ya es transparente");return}
  const l=A();l.bg=[d[0],d[1],d[2]];if(l.mode==="no")l.mode="todo";syncLogoUI();processLogo(l);toast("Color de fondo elegido");
});
$("#btnDarkChk").onclick=e=>{const w=$("#cutWrap");w.classList.toggle("dark");e.target.textContent=w.classList.contains("dark")?"Ver en claro":"Ver en oscuro"};
$("#file").onchange=e=>{loadFile(e.target.files[0],false);e.target.value=""};
$("#fileNew").onchange=e=>{loadFile(e.target.files[0],true,pending&&pending.view);pending=null;e.target.value=""};
const dz=$("#drop");
["dragenter","dragover"].forEach(t=>{dz.addEventListener(t,e=>{e.preventDefault();dz.classList.add("over")});stage.addEventListener(t,e=>{e.preventDefault();stage.classList.add("drop")})});
["dragleave","drop"].forEach(t=>{dz.addEventListener(t,e=>{e.preventDefault();dz.classList.remove("over")});stage.addEventListener(t,e=>{e.preventDefault();stage.classList.remove("drop")})});
// En el recuadro se cambia el logo activo; sobre la prenda o pegando se suma uno nuevo si queda espacio.
dz.addEventListener("drop",e=>loadFile(e.dataTransfer.files[0],false));
stage.addEventListener("drop",e=>loadFile(e.dataTransfer.files[0],true,S.view));
document.addEventListener("paste",e=>{const f=[...(e.clipboardData?.files||[])].find(f=>/^image\//.test(f.type));if(f){e.preventDefault();loadFile(f,true,S.view)}});

/* ---------- catálogo ---------- */
function renderFilters(){
  const el=$("#filters");
  el.innerHTML=CATS.map(([k,n])=>{const c=k==="todos"?DATA.length:DATA.filter(p=>p.c===k).length;return `<button type="button" class="chip" data-cat="${k}" aria-pressed="${S.filter===k}">${n} <span style="opacity:.6">${c}</span></button>`}).join("");
  el.querySelectorAll("[data-cat]").forEach(b=>b.onclick=()=>{S.filter=b.dataset.cat;renderFilters();renderGrid()});
}
const norm=s=>s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
function renderGrid(){
  const q=norm(S.q.trim()),words=q.split(/\s+/).filter(Boolean);
  const list=DATA.filter(p=>(S.filter==="todos"||p.c===S.filter)&&words.every(w=>norm(p.n+" "+p.m+" "+p.c).includes(w)));
  $("#grid").innerHTML=list.length?list.map(p=>`<button type="button" class="pc" data-id="${p.id}" aria-current="${S.p&&S.p.id===p.id}"><span class="ph"><img src="${p.col[0][3]}" alt="" loading="lazy"></span><span class="tx"><small>${esc(p.m)}</small><b>${esc(p.n)}</b><em>${p.col.length} ${p.col.length===1?"color":"colores"} · Probar mi logo</em></span></button>`).join(""):`<p class="noresults">No encontramos prendas con “${esc(S.q)}”. Prueba con polera, camisa o chaqueta.</p>`;
  $$("#grid .pc").forEach(b=>b.onclick=()=>selectProduct(DATA.find(p=>p.id===b.dataset.id),0,true));
}
$("#q").oninput=e=>{S.q=e.target.value;renderGrid()};

/* ---------- exportar, descargar y cotizar ---------- */
function exportViews(){
  const views=["front","back"].filter(v=>G[v]&&LOGOS.some(l=>l.c&&l.pl.view===v));
  if(!views.length)views.push(S.view);
  const W=1050,H=1200,out=mkCanvas(W*views.length+(views.length-1)*20,H+90),x=out.getContext("2d");
  x.fillStyle="#fff";x.fillRect(0,0,out.width,out.height);
  views.forEach((v,i)=>{const c=mkCanvas(W,H);compose(c,v);x.drawImage(c,i*(W+20),0)});
  x.fillStyle=CFG.color;x.fillRect(0,H,out.width,90);
  x.fillStyle="#fff";x.font=`700 32px ${CFG.letra}`;x.fillText(CFG.marca,28,H+56);const ancho=x.measureText(CFG.marca).width;
  x.font=`500 22px ${CFG.letra}`;
  const col=S.p.col[S.ci][0],n=placed().length;
  x.fillText(`${S.p.n} · ${col} · ${S.fin==="bordado"?"Bordado":"Estampado"}${n>1?` · ${n} logos`:""}`.slice(0,96),28+ancho+28,H+55,out.width-ancho-84);
  return {canvas:out,views};
}
const archivo=()=>`${CFG.archivo}-mi-logo-${norm(S.p.n).replace(/[^a-z0-9]+/g,"-").slice(0,40)}.png`;
function descargar(url){const a=document.createElement("a");a.href=url;a.download=archivo();document.body.appendChild(a);a.click();a.remove()}
$("#btnDl").onclick=()=>openModal("preview",exportViews().canvas);
// Logos que quedan en la prenda, con su número, ubicación y medida aproximada.
function placed(){return LOGOS.map((l,i)=>({l,i})).filter(({l})=>l.c&&(l.pl.view==="front"||G.back))}
function logoLines(){
  const f=v=>v.toFixed(1).replace(".",",");
  return placed().map(({l,i})=>{const cw=l.pl.w*cmW(),ch=cw*l.c.height/l.c.width,q=presetOf(l);
    return `Logo ${i+1} · ${l.pl.view==="front"?"Frente":"Espalda"}${q?", "+q[0].toLowerCase():""} · ≈ ${f(cw)} × ${f(ch)} cm${l.name?" · "+l.name:l.sample?" · logo de ejemplo":""}`});
}
function summary(){
  return `<div class="sum"><span><b>${esc(S.p.n)}</b> · ${esc(S.p.m)}</span><span>Color: <b>${esc(S.p.col[S.ci][0])}</b> · Técnica: <b>${S.fin==="bordado"?"Bordado":"Estampado"}</b></span>${logoLines().map(t=>`<span>${esc(t)}</span>`).join("")}</div>`;
}
function openModal(kind,canvas){
  const url=canvas.toDataURL("image/png");
  $("#mPv").className="pv"+(canvas.width>1200?" two":"");
  $("#mPv").innerHTML=`<img src="${url}" alt="Vista previa de la prenda con tu logo">`;
  if(kind==="preview"){
    $("#mFm").innerHTML=`<h3 id="mT">Tu <span class="mk">diseño</span></h3><button type="button" class="pillbtn accent big" id="mSave">Guardar imagen</button><button type="button" class="pillbtn outline big" id="mGoQuote">Cotizar este diseño</button><p class="note">En el teléfono también puedes mantener presionada la imagen y elegir “Guardar”.</p>`;
    $("#mSave").onclick=()=>descargar(url);
    $("#mGoQuote").onclick=()=>openModal("quote",exportViews().canvas);
  }else{
    const n=placed().length,tl=n>1?"tus logos":"tu logo";
    $("#mFm").innerHTML=`<h3 id="mT">Cotizar con <span class="mk">${tl}</span></h3>${summary()}
    <form id="qf" class="fm" style="padding:0">
      <div class="two"><div class="field"><label for="qN">Nombre</label><input id="qN" required autocomplete="name"></div><div class="field"><label for="qE">Empresa</label><input id="qE" autocomplete="organization"></div></div>
      <div class="two"><div class="field"><label for="qM">Correo</label><input id="qM" type="email" required autocomplete="email"></div><div class="field"><label for="qT">Teléfono</label><input id="qT" type="tel" autocomplete="tel" placeholder="+56 9"></div></div>
      <div class="two"><div class="field"><label for="qC">Cantidad</label><input id="qC" type="number" min="1" value="24" required></div><div class="field"><label for="qS">Tallas</label><select id="qS"><option>Surtidas (te preguntamos)</option><option>Solo una talla</option><option>Aún no sé</option></select></div></div>
      <div class="field"><label for="qO">Comentarios</label><textarea id="qO" rows="2" placeholder="Ej: fecha de entrega, colores del bordado"></textarea></div>
      <div class="enviar2"><button class="pillbtn accent big" type="submit">Enviar solicitud</button><button class="pillbtn wa big" type="button" id="qWa">Enviar por WhatsApp</button></div>
      <p class="fine">Te descargamos la imagen del diseño para que nos la envíes junto a ${tl}.</p>
    </form>`;
    $("#qf").onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector("button[type=submit]");b.disabled=true;b.textContent="Enviando…";
      const lines=logoLines();
      const datos={_subject:`${CFG.asunto}: ${$("#qE").value||$("#qN").value}`,_template:"table",_captcha:"false",_replyto:$("#qM").value,
        Nombre:$("#qN").value,Empresa:$("#qE").value,Correo:$("#qM").value,Telefono:$("#qT").value,Cantidad:$("#qC").value,Tallas:$("#qS").value,
        Prenda:`${S.p.m} · ${S.p.n} (cód. ${S.p.k})`,Color:S.p.col[S.ci][0],Personalizacion:S.fin,Logos:lines.join(" | "),Comentarios:$("#qO").value,
        Nota:`Solicitud desde el simulador de logo. El cliente adjuntará la imagen y ${tl.replace("tu","su")} respondiendo el correo.`};
      let ok=false;try{const r=await fetch(CFG.formulario,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(datos)});const j=await r.json();ok=r.ok&&String(j.success)==="true"}catch(_){}
      descargar(url);
      const wa=waTexto();
      $("#mFm").innerHTML=ok?`<div class="ok"><h3 id="mT">¡Listo! Solicitud enviada</h3><p class="note">Te responderemos con el precio. Descargamos la imagen de tu diseño: adjúntala junto a ${tl} cuando respondas nuestro correo.</p><button type="button" class="pillbtn outline" id="mClose2">Seguir diseñando</button></div>`:`<div class="ok"><h3 id="mT">No se pudo enviar</h3><p class="note">Descargamos la imagen de tu diseño. Escríbenos por WhatsApp y adjúntala.</p><a class="pillbtn wa" href="${esc(wa)}" target="_blank" rel="noopener">Abrir WhatsApp</a> <button type="button" class="pillbtn outline" id="mClose2">Cerrar</button></div>`;$("#mClose2").onclick=closeModal};
    const waTexto=()=>{return `https://wa.me/${CFG.whatsapp}?text=`+encodeURIComponent([`Hola ${CFG.saludo}, quiero cotizar esta prenda con ${tl}:`,`${S.p.n} (cód. ${S.p.k}), color ${S.p.col[S.ci][0].toLowerCase()}, ${S.fin}`,...logoLines(),cant&&`Cantidad: ${cant}`,"Adjunto la imagen del diseño."].filter(Boolean).join("\n"))};
    let cant="24";$("#qC").addEventListener("input",e=>{cant=e.target.value.trim()});
    $("#qWa").onclick=()=>{descargar(url);window.open(waTexto(),"_blank","noopener")};
  }
  $("#ov").hidden=false;document.body.style.overflow="hidden";setTimeout(()=>$("#mX").focus(),30);
}
function closeModal(){$("#ov").hidden=true;document.body.style.overflow=""}
$("#mX").onclick=closeModal;$("#ov").addEventListener("click",e=>{if(e.target.id==="ov")closeModal()});
addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#ov").hidden)closeModal()});
const quote=()=>openModal("quote",exportViews().canvas);
$("#btnQuote").onclick=quote;

/* ---------- inicio ---------- */
renderFilters();renderGrid();
LOGOS.push(newLogo("front"));setLogoSource(LOGOS[0],sampleLogo(),true);
// bordar-mi-logo.html?p=<id del producto>&c=<color> abre directo esa prenda y color.
{const qp=new URLSearchParams(location.search),p=DATA.find(x=>x.id===qp.get("p"))||DATA.find(x=>x.k===CFG.inicial)||DATA[0];
 if(p)selectProduct(p,Math.max(0,p.col.findIndex(c=>c[0]===qp.get("c"))));}
if(document.fonts)Promise.all(["118px Anton","700 32px "+CFG.letra].map(f=>document.fonts.load(f))).then(()=>LOGOS.forEach(l=>{if(l.sample)setLogoSource(l,sampleLogo(),true)}),()=>{});
})();
