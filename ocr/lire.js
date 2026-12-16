/* Lecture du poids sur une photo de balance — 100 % sur le téléphone, rien n'est envoyé. */
(function(){
let worker=null,loading=null;
function load(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('chargement'));document.head.appendChild(s)})}
async function getWorker(onStatus){
  if(worker)return worker;
  if(loading)return loading;
  loading=(async()=>{
    if(!window.Tesseract)await load('ocr/tesseract.min.js');
    const base=new URL('ocr/',location.href).href;
    const w=await Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base,gzip:true,workerBlobURL:false,
      logger:m=>{if(onStatus&&m.status)onStatus(m)}});
    await w.setParameters({tessedit_char_whitelist:'0123456789.,',tessedit_pageseg_mode:'11',user_defined_dpi:'300'});
    worker=w;return w;
  })().catch(e=>{loading=null;throw e});
  return loading;
}
async function loadBitmap(file,max){
  let bm;
  try{bm=await createImageBitmap(file,{imageOrientation:'from-image'})}
  catch(e){bm=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(file)})}
  const w0=bm.width||bm.naturalWidth,h0=bm.height||bm.naturalHeight,k=Math.min(1,max/Math.max(w0,h0));
  const c=document.createElement('canvas');c.width=Math.round(w0*k);c.height=Math.round(h0*k);
  c.getContext('2d').drawImage(bm,0,0,c.width,c.height);return c;
}
function gray(c){
  const x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height),p=d.data,n=c.width*c.height,g=new Uint8ClampedArray(n);
  for(let i=0;i<n;i++)g[i]=(p[i*4]*0.299+p[i*4+1]*0.587+p[i*4+2]*0.114)|0;
  return g;
}
function toCanvas(g,w,h,inv){
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),d=x.createImageData(w,h);
  for(let i=0;i<g.length;i++){const v=inv?255-g[i]:g[i];d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=v;d.data[i*4+3]=255}
  x.putImageData(d,0,0);return c;
}
function stretch(g){
  const h=new Uint32Array(256);for(const v of g)h[v]++;
  const n=g.length;let a=0,lo=0,hi=255,s=0;
  for(;lo<255&&(s+=h[lo])<n*.01;lo++);s=0;for(;hi>0&&(s+=h[hi])<n*.01;hi--);
  const r=Math.max(40,hi-lo),o=new Uint8ClampedArray(n);
  for(let i=0;i<n;i++)o[i]=Math.max(0,Math.min(255,(g[i]-lo)*255/r));return o;
}
function otsu(g){
  const h=new Float64Array(256);for(const v of g)h[v]++;const n=g.length;let sum=0;for(let i=0;i<256;i++)sum+=i*h[i];
  let wb=0,sb=0,best=0,t=128;for(let i=0;i<256;i++){wb+=h[i];if(!wb)continue;const wf=n-wb;if(!wf)break;sb+=i*h[i];const mb=sb/wb,mf=(sum-sb)/wf,v=wb*wf*(mb-mf)*(mb-mf);if(v>best){best=v;t=i}}
  return t;
}
function binar(g,t,inv){const o=new Uint8ClampedArray(g.length);for(let i=0;i<g.length;i++){const b=g[i]>t;o[i]=(inv?!b:b)?255:0}return o}
/* nettoie la photo : enlève un reflet en divisant par un fond flou */
function flat(g,w,h){
  const s=8,sw=Math.ceil(w/s),sh=Math.ceil(h/s),sm=new Float32Array(sw*sh);
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){let m=0,c=0;for(let j=0;j<s;j++)for(let i=0;i<s;i++){const X=x*s+i,Y=y*s+j;if(X<w&&Y<h){m=Math.max(m,g[Y*w+X]);c++}}sm[y*sw+x]=m}
  // flou léger du fond
  const bl=new Float32Array(sm.length);
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){let a=0,c=0;for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const X=x+i,Y=y+j;if(X>=0&&Y>=0&&X<sw&&Y<sh){a+=sm[Y*sw+X];c++}}bl[y*sw+x]=a/c}
  const o=new Uint8ClampedArray(g.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const b=bl[(y>>3)*sw+(x>>3)]||1;o[y*w+x]=Math.min(255,g[y*w+x]*255/Math.max(b,60))}
  return o;
}
function parse(txt){
  const t=txt.replace(/,/g,'.').replace(/[^0-9.]/g,'');
  if(!t)return null;
  let m=t.match(/^(\d{2,3})\.(\d)\d*$/);if(m)return {kg:parseFloat(m[1]+'.'+m[2]),dec:true};
  m=t.match(/^\.?(\d{3,4})$/);
  if(m){const s=m[1];if(s.length===4)return {kg:parseFloat(s.slice(0,3)+'.'+s[3]),dec:true,guess:true};if(s.length===3){const v=parseFloat(s.slice(0,2)+'.'+s[2]);const w=parseInt(s,10);return {kg:v>=30?v:w,dec:true,guess:true}}}
  m=t.match(/^(\d{2,3})$/);if(m)return {kg:parseInt(m[1],10),dec:false};
  return null;
}
function lines(words){
  // regroupe les mots voisins sur la même ligne
  const ws=words.filter(w=>w.text&&w.bbox).map(w=>({t:w.text.trim(),x0:w.bbox.x0,x1:w.bbox.x1,y0:w.bbox.y0,y1:w.bbox.y1})).sort((a,b)=>a.x0-b.x0);
  const out=[];
  for(const w of ws){
    const h=w.y1-w.y0;let L=null;
    for(const l of out){const ov=Math.min(l.y1,w.y1)-Math.max(l.y0,w.y0);if(ov>0.5*Math.min(h,l.y1-l.y0)&&w.x0-l.x1<Math.max(h,l.y1-l.y0)*1.2){L=l;break}}
    if(L){L.t+=w.t;L.x1=Math.max(L.x1,w.x1);L.y0=Math.min(L.y0,w.y0);L.y1=Math.max(L.y1,w.y1)}else out.push({...w});
  }
  return out;
}

/* ===== Lecture directe des chiffres à segments (balances) ===== */
const SEGS={'abcdef':0,'bc':1,'abdeg':2,'abcdg':3,'bcfg':4,'acdfg':5,'acdefg':6,'abc':7,'abcdefg':8,'abcdfg':9,'abcfg':9,'bcdef':0};
function ccl(b,w,h){
  const lab=new Int32Array(w*h),comps=[],st=new Int32Array(w*h);let id=0;
  for(let i=0;i<w*h;i++){
    if(!b[i]||lab[i])continue;
    id++;let sp=0,x0=w,y0=h,x1=0,y1=0,a=0;st[sp++]=i;lab[i]=id;
    while(sp){const p=st[--sp],x=p%w,y=(p-x)/w;a++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      if(x>0&&b[p-1]&&!lab[p-1]){lab[p-1]=id;st[sp++]=p-1}
      if(x<w-1&&b[p+1]&&!lab[p+1]){lab[p+1]=id;st[sp++]=p+1}
      if(y>0&&b[p-w]&&!lab[p-w]){lab[p-w]=id;st[sp++]=p-w}
      if(y<h-1&&b[p+w]&&!lab[p+w]){lab[p+w]=id;st[sp++]=p+w}}
    comps.push({x0,y0,x1:x1+1,y1:y1+1,a});
  }
  return comps;
}
function cluster(comps,e){
  const n=comps.length,par=Array.from({length:n},(_,i)=>i),f=i=>par[i]===i?i:(par[i]=f(par[i]));
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const A=comps[i],B=comps[j];
    if(A.x0-e<B.x1&&B.x0-e<A.x1&&A.y0-e<B.y1&&B.y0-e<A.y1){par[f(i)]=f(j)}}
  const m=new Map();
  for(let i=0;i<n;i++){const r=f(i),c=comps[i],g=m.get(r);
    if(!g)m.set(r,{x0:c.x0,y0:c.y0,x1:c.x1,y1:c.y1});else{g.x0=Math.min(g.x0,c.x0);g.y0=Math.min(g.y0,c.y0);g.x1=Math.max(g.x1,c.x1);g.y1=Math.max(g.y1,c.y1)}}
  return [...m.values()];
}
function zone(b,w,bx,x0,x1,y0,y1){
  const X0=Math.round(bx.x0+x0*(bx.x1-bx.x0)),X1=Math.max(X0+1,Math.round(bx.x0+x1*(bx.x1-bx.x0))),
        Y0=Math.round(bx.y0+y0*(bx.y1-bx.y0)),Y1=Math.max(Y0+1,Math.round(bx.y0+y1*(bx.y1-bx.y0)));
  let s=0,c=0;for(let y=Y0;y<Y1;y++)for(let x=X0;x<X1;x++){c++;if(b[y*w+x])s++}return c?s/c:0;
}
function digitOf(b,w,bx){
  const bw=bx.x1-bx.x0,bh=bx.y1-bx.y0;
  if(bw<0.36*bh)return '1';
  const on=(x0,x1,y0,y1)=>zone(b,w,bx,x0,x1,y0,y1)>0.42;
  const seg={a:on(.28,.72,.02,.17),g:on(.28,.72,.42,.58),d:on(.28,.72,.83,.98),
             f:on(.02,.24,.17,.45),b:on(.76,.98,.17,.45),e:on(.02,.24,.55,.83),c:on(.76,.98,.55,.83)};
  const k=Object.keys(seg).filter(s=>seg[s]).sort().join('');
  return k in SEGS?String(SEGS[k]):null;
}
function trimDot(b,w,c,dots){
  const bh=c.y1-c.y0;
  for(const side of [1,-1]){
    const bw=c.x1-c.x0;let x=side>0?c.x1-1:c.x0,run=0,minY=c.y1,any=false;
    const col=xx=>{let lo=-1,hi=-1;for(let y=c.y0;y<c.y1;y++)if(b[y*w+xx]){if(lo<0)lo=y;hi=y}return [lo,hi]};
    while(x>=c.x0&&x<c.x1&&run<bw*0.35){const [lo,hi]=col(x);if(lo<0){x-=side;if(any)break;run++;continue}
      if(lo<c.y0+bh*0.62){any=false;run=-1;break}any=true;minY=Math.min(minY,lo);run++;x-=side}
    if(any&&run>0&&run<bw*0.35){
      const xs=side>0?x+1:c.x0,xe=side>0?c.x1:x;
      dots.push({x:(xs+xe)/2,y:(minY+c.y1)/2,w:Math.abs(xe-xs)});
      if(side>0)c.x1=x+1;else c.x0=x;
    }
  }
}
function decode7(g,w,h){
  const t0=otsu(g),res=[];
  for(const inv of [false,true])for(const k of [1,0.85,1.15]){
    const t=Math.max(10,Math.min(245,t0*k)),b=binar(g,t,inv);
    let comps=ccl(b,w,h).filter(c=>Math.max(c.x1-c.x0,c.y1-c.y0)>=4&&Math.max(c.x1-c.x0,c.y1-c.y0)<0.6*Math.min(w,h));
    if(comps.length>500)comps=comps.sort((p,q)=>q.a-p.a).slice(0,500);
    for(const e of [2,4,7,11]){
      const cl=cluster(comps,e),dots=[];
      cl.forEach(c=>{if(c.y1-c.y0>=12)trimDot(b,w,c,dots)});
      const small=cl.filter(c=>(c.x1-c.x0)<0.3*h&&(c.y1-c.y0)<0.3*h);
      const it=cl.filter(c=>{const H=c.y1-c.y0,W=c.x1-c.x0;return H>=0.05*h&&H<=0.7*h&&W/H<=0.95});
      let best=null;
      for(const a of it){
        const H=a.y1-a.y0,cy=(a.y0+a.y1)/2;
        let row=it.filter(c=>{const hh=c.y1-c.y0;return hh>0.78*H&&hh<1.28*H&&Math.abs((c.y0+c.y1)/2-cy)<0.3*H}).sort((p,q)=>p.x0-q.x0);
        // coupe aux grands écarts
        let chain=[];let cur=[];
        for(const c of row){if(cur.length&&c.x0-cur[cur.length-1].x1>1.3*H){chain.push(cur);cur=[]}cur.push(c)}chain.push(cur);
        const mine=chain.find(ch=>ch.includes(a))||[];
        if(mine.length>=3&&mine.length<=5){const sc=mine.length*H;if(!best||sc>best.sc)best={sc,row:mine,H}}
      }
      if(!best)continue;
      const row=best.row,H=best.H,str=[];let ok=true;
      for(const c of row){const d=digitOf(b,w,c);if(d===null){ok=false;break}str.push(d)}
      if(!ok)continue;
      const y0=Math.min(...row.map(c=>c.y0)),y1=Math.max(...row.map(c=>c.y1));
      const alld=dots.concat(small.map(c=>({x:(c.x0+c.x1)/2,y:(c.y0+c.y1)/2,w:c.x1-c.x0})));
      let dp=-1;
      for(let i=0;i<row.length-1&&dp<0;i++){
        const L=row[i].x1-0.1*H,R=row[i+1].x0+0.1*H;
        if(alld.some(d=>d.x>=L&&d.x<=R&&d.y>y0+0.6*(y1-y0)&&d.y<y1+0.15*H))dp=i;
      }
      const s=str.join('');let kg;
      if(dp>=0)kg=parseFloat(s.slice(0,dp+1)+'.'+s.slice(dp+1));
      else if(s.length===4)kg=parseFloat(s.slice(0,3)+'.'+s[3]);
      else if(s.length===3)kg=parseFloat(s.slice(0,2)+'.'+s[2]);
      else kg=parseFloat(s);
      if(!(kg>=30&&kg<=300))continue;
      res.push({kg,h:H,dot:dp>=0,n:row.length});
    }
  }
  return res;
}

async function lire(file,onStatus){
  const cv=await loadBitmap(file,1400),w=cv.width,h=cv.height;
  const base=stretch(gray(cv)),fl=flat(base,w,h),t=otsu(fl);
  const variants=[toCanvas(fl,w,h,false),toCanvas(fl,w,h,true),toCanvas(binar(fl,t,false),w,h,false),toCanvas(binar(fl,t,true),w,h,false)];
  // 1) lecture directe des segments, sur une image réduite
  const k2=Math.min(1,900/Math.max(w,h)),w2=Math.round(w*k2),h2=Math.round(h*k2);
  const sc=document.createElement('canvas');sc.width=w2;sc.height=h2;sc.getContext('2d').drawImage(cv,0,0,w2,h2);
  const g0=stretch(gray(sc)),gc=toCanvas(g0,w2,h2,false);
  const dv=new Map();
  const add=rs=>{for(const r of rs){const key=r.kg.toFixed(1),o=dv.get(key)||{kg:r.kg,n:0,h:0,dot:false};o.n++;o.h=Math.max(o.h,r.h);o.dot=o.dot||r.dot;dv.set(key,o)}};
  for(const ang of [0,3,-3,5,-5,8,-8]){
    let gg=g0;
    if(ang){const rc=document.createElement('canvas');rc.width=w2;rc.height=h2;const x=rc.getContext('2d');
      x.fillStyle='rgb('+(g0[0])+','+(g0[0])+','+(g0[0])+')';x.fillRect(0,0,w2,h2);
      x.translate(w2/2,h2/2);x.rotate(ang*Math.PI/180);x.drawImage(gc,-w2/2,-h2/2);gg=gray(rc)}
    add(decode7(flat(gg,w2,h2),w2,h2));add(decode7(gg,w2,h2));
    if(dv.size&&[...dv.values()].some(o=>o.n>=3))break;
  }
  const dl=[...dv.values()].sort((a,b)=>(b.n*(b.dot?1.5:1)-a.n*(a.dot?1.5:1))||(b.h-a.h));
  if(dl.length&&dl[0].n>=3)return {kg:dl[0].kg,sure:true,n:dl[0].n,src:'seg',others:dl.slice(1,3).map(x=>x.kg)};
  // 2) sinon, lecteur de texte (plus lent, moins fiable sur les chiffres à segments)
  const wk=await getWorker(onStatus);
  const votes=new Map();
  for(let i=0;i<variants.length;i++){
    if(onStatus)onStatus({status:'lecture',i:i+1,n:variants.length});
    let r;try{r=await wk.recognize(variants[i])}catch(e){continue}
    const words=[];(r.data.blocks||[]).forEach(b=>(b.paragraphs||[]).forEach(p=>(p.lines||[]).forEach(l=>(l.words||[]).forEach(x=>words.push(x)))));
    const cand=words.length?words:(r.data.words||[]);
    for(const l of lines(cand)){
      const p=parse(l.t);if(!p||!p.dec||p.kg<30||p.kg>300)continue;
      const key=p.kg.toFixed(1),hgt=l.y1-l.y0;
      const v=votes.get(key)||{kg:p.kg,n:0,h:0,dec:p.dec};
      v.n++;v.h=Math.max(v.h,hgt);v.dec=v.dec||p.dec;votes.set(key,v);
    }
  }
  const all=[...votes.values()].sort((a,b)=>(b.n-a.n)||(b.h-a.h));
  if(!all.length)return null;
  if(all[0].n<3)return null;
  return {kg:all[0].kg,sure:false,n:all[0].n,src:'ocr',others:all.slice(1,3).map(x=>x.kg)};
}
async function miniature(file){
  const c=await loadBitmap(file,480);return c.toDataURL('image/jpeg',0.72);
}
window.Balance={lire,miniature,prechauffer:getWorker};
})();
