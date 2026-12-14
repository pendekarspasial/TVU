
(function(g){
'use strict';
const orders={'Exclusive':[.15,.0075],'Special':[.25,.0075],'Order 1a':[.5,.013],'Order 1b':[.5,.013],'Order 2':[1,.023]};
const num=s=>s==null||!String(s).trim()?NaN:Number(s);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const median=a=>quant(a,.5);
function quant(a,p){if(!a.length)return NaN;const b=Array.from(a).sort((x,y)=>x-y),j=(b.length-1)*p,i=Math.floor(j);return b[i]+(b[Math.min(i+1,b.length-1)]-b[i])*(j-i)}
function stats(a){let n=a.length;if(!n)return {n:0,bias:NaN,sd:NaN,rmse:NaN,mae:NaN,p95:NaN};let sum=0,ss=0,ab=0;for(const v of a){sum+=v;ss+=v*v;ab+=Math.abs(v)}return {n,bias:sum/n,sd:n>1?Math.sqrt(a.reduce((s,v)=>s+(v-sum/n)**2,0)/(n-1)):NaN,rmse:Math.sqrt(ss/n),mae:ab/n,p95:quant(a.map(Math.abs),.95)}}
function parse(text,name){
 let h={},p=[],rows=text.split(/\r?\n/),start=-1;
 for(let j=0;j<rows.length;j++){let s=rows[j].trim().replace(/^\uFEFF/,'');let [k,...v]=s.split(/\s+/);if(k==='PTS'){let q=v.slice(0,2).map(num);if(q.length===2&&q.every(Number.isFinite))p.push(q)}else h[k]=v.join(' ');if(k==='EOH'){start=j+1;break}}
 if(h.FTP!=='ALL 2'||start<0)throw Error('Only FTP ALL 2 supported');
 let pr=(h.PRO||'').split(/\s+/);if(!/WGS[- ]?84/i.test(h.ELL||'')||pr[0]!=='"TME"'||pr.length!==8||![111,.9996,0,0,0,500000,10000000].every((v,i)=>Math.abs(num(pr[i+1])-v)<1e-5))throw Error('Only verified WGS84 UTM49S EDT supported');
 const N=rows.length-start,x=new Float64Array(N),y=new Float64Array(N),z1=new Float64Array(N),z2=new Float64Array(N),row=new Uint32Array(N),t=new Uint32Array(N),fill1=new Uint8Array(N),fill2=new Uint8Array(N);
 let n=0,sp=[],dtsp=[],ns=0,ew=0,total=0,valid1=0,valid2=0,paired=0;
 for(let j=start;j<rows.length;j++){if(!rows[j].trim())continue;let f=rows[j].split(',');if(f.length<13)throw Error('Short EDT row '+(j+1));let E=num(f[1]),N=num(f[2]);if(!Number.isFinite(E)||!Number.isFinite(N))continue;
 let hv=num(f[12]);if(Number.isFinite(hv)&&hv!==0)throw Error('Nonzero heave: reduction not verified');
 let a=num(f[4])+num(f[6])+num(f[10])+num(f[11]),b=num(f[7])+num(f[9])+num(f[10])+num(f[11]);
 x[n]=E;y[n]=N;row[n]=j+1;let tt=f[3].split(':').map(num);t[n]=tt.length===3&&tt.every(Number.isFinite)?Math.round((tt[0]*3600+tt[1]*60+tt[2])*1000):4294967295;
 z1[n]=[0,1].includes(num(f[5]))&&Number.isFinite(a)?a:NaN;z2[n]=[0,1].includes(num(f[8]))&&Number.isFinite(b)?b:NaN;
 fill1[n]=num(f[5])===2||([0,1].includes(num(f[5]))&&!Number.isFinite(num(f[4])));fill2[n]=num(f[8])===2||([0,1].includes(num(f[8]))&&!Number.isFinite(num(f[7])));if(Number.isFinite(z1[n]))valid1++;if(Number.isFinite(z2[n]))valid2++;if(Number.isFinite(z1[n])&&Number.isFinite(z2[n]))paired++;
 if(n&&row[n]===row[n-1]+1&&(Number.isFinite(z1[n])||Number.isFinite(z2[n]))&&(Number.isFinite(z1[n-1])||Number.isFinite(z2[n-1]))){
  let dx=E-x[n-1],dy=N-y[n-1],d=Math.hypot(dx,dy);
  if(d>.01&&d<=10){sp.push(d);total+=d;if(Math.abs(dx)<=Math.abs(dy)*.57735)ns+=d;if(Math.abs(dy)<=Math.abs(dx)*.57735)ew+=d}
  let t0=t[n-1],t1=t[n];if(t0!==4294967295&&t1!==4294967295){let dt=t1-t0;if(dt< -43200000)dt+=86400000;if(dt>0&&dt<=10000)dtsp.push(dt)}
 }
 n++}
 if(!n)throw Error('No sounding records');
 p=p.filter((q,i)=>!i||dist(q,p[i-1])>1e-6);
 let pn=0,pe=0,pt=0;for(let i=1;i<p.length;i++){let dx=p[i][0]-p[i-1][0],dy=p[i][1]-p[i-1][1],d=Math.hypot(dx,dy);pt+=d;if(Math.abs(dx)<=Math.abs(dy)*.57735)pn+=d;if(Math.abs(dy)<=Math.abs(dx)*.57735)pe+=d}
 let pf=pt&&pn/pt>=.8?'NS':pt&&pe/pt>=.8?'EW':'Review',af=total&&ns/total>=.7?'NS':total&&ew/total>=.7?'EW':'Review';
 let family=af;
 let note=[];if(!h.TDF&&!h.TFN)note.push('Tide metadata missing');if(!h.SVF)note.push('SVP metadata missing');if(p.length<2)note.push('No planned line');
 return {name,h,p,x:x.subarray(0,n),y:y.subarray(0,n),z1:z1.subarray(0,n),z2:z2.subarray(0,n),row:row.subarray(0,n),t:t.subarray(0,n),fill1:fill1.subarray(0,n),fill2:fill2.subarray(0,n),n,pf,af,family,spacing:median(sp),spacingP95:quant(sp,.95),timeSpacing:median(dtsp),timeSpacingP95:quant(dtsp,.95),valid1,valid2,paired,note:note.join('; ')};
}

// Actual-only: each original EDT occupation retains its own line identity.
function group(files,mainFamily){
 let groups=files.filter(f=>f.family!=='Review').map(f=>({files:[f],f,family:f.family,role:f.family===mainFamily?'M':'C'}));
 groups.sort((a,b)=>a.role.localeCompare(b.role)||a.f.name.localeCompare(b.f.name));
 let counts={M:0,C:0};for(const g of groups)g.id=g.role+String(++counts[g.role]).padStart(4,'0');
 return groups;
}
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
function intersect(a,b,c,d){
 let u=[b[0]-a[0],b[1]-a[1]],v=[d[0]-c[0],d[1]-c[1]],det=cross(u,v);
 if(Math.abs(det)<1e-10)return null;
 let w=[c[0]-a[0],c[1]-a[1]],t=cross(w,v)/det,s=cross(w,u)/det;
 if(t< -1e-8||t>1+1e-8||s< -1e-8||s>1+1e-8)return null;
 t=Math.max(0,Math.min(1,t));s=Math.max(0,Math.min(1,s));
 return {x:a[0]+t*u[0],y:a[1]+t*u[1],t,s};
}
function canonical(u){return (Math.abs(u[1])>=Math.abs(u[0])?u[1]:u[0])<0?u.map(x=>-x):u}
function valid(f,i){return Number.isFinite(f.z1[i])||Number.isFinite(f.z2[i])}
function geometry(g){
 const f=g.f,n=f.n,edge=new Uint8Array(Math.max(0,n-1));
 const spacing=Number.isFinite(f.spacing)?f.spacing:.5;
 const spacing95=Number.isFinite(f.spacingP95)?f.spacingP95:spacing;
 const dt=Number.isFinite(f.timeSpacing)?f.timeSpacing:.25;
 const dt95=Number.isFinite(f.timeSpacingP95)?f.timeSpacingP95:dt;
 // Internal continuity checks are automatic and data-derived; they are not user parameters.
 const maxGap=Math.max(4*spacing,3*spacing95,.5);
 const maxTime=Math.max(4*dt,3*dt95,1);
 const ux=new Float32Array(edge.length),uy=new Float32Array(edge.length),eligible=edge;
 for(let i=0;i<n-1;i++){
  if(!valid(f,i)||!valid(f,i+1)||f.row[i+1]!==f.row[i]+1)continue;
  let dx=f.x[i+1]-f.x[i],dy=f.y[i+1]-f.y[i],d=Math.hypot(dx,dy);
  if(d<.000001||d>maxGap)continue;
  let t=f.t[i],s=f.t[i+1];
  if(t!==4294967295&&s!==4294967295){let delta=s-t;if(delta< -43200000)delta+=86400000;if(delta<0||delta>1000*maxTime)continue}
  edge[i]=1;ux[i]=dx/d;uy[i]=dy/d;
 }
 return {edge,ux,uy,eligible,maxGap,maxTime};
}
const coord=(f,i)=>[f.x[i],f.y[i]];
function crossings(groups,opt={}){
 const size=Math.max(10,2*(opt.maxGap??3)),grid=new Map(),out=[];
 const mains=groups.filter(g=>g.role==='M'),cs=groups.filter(g=>g.role==='C');
 for(const g of groups)g.geom=geometry(g);
 const bounds=(f,i)=>[Math.floor(Math.min(f.x[i],f.x[i+1])/size),Math.floor(Math.max(f.x[i],f.x[i+1])/size),Math.floor(Math.min(f.y[i],f.y[i+1])/size),Math.floor(Math.max(f.y[i],f.y[i+1])/size)];
 // Spatial hash of eligible CROSS segments; no full point-pair distance matrix.
 for(let j=0;j<cs.length;j++){let c=cs[j],f=c.f;
  for(let i=0;i<c.geom.edge.length;i++)if(c.geom.eligible[i]){
   let [x0,x1,y0,y1]=bounds(f,i);
   for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){let key=x+','+y,a=grid.get(key);if(!a)grid.set(key,a=[]);a.push(j,i)}
  }
 }
 for(const m of mains){let f=m.f,byCross=new Map();
  for(let i=0;i<m.geom.edge.length;i++)if(m.geom.eligible[i]){
   let [x0,x1,y0,y1]=bounds(f,i);
   for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
    let a=grid.get(x+','+y);if(!a)continue;
    for(let z=0;z<a.length;z+=2){let c=cs[a[z]],j=a[z+1],cf=c.f;
     // If both segments occur in multiple cells, process their pair once.
     let [cx0,cx1,cy0,cy1]=bounds(cf,j);
     if(x!==Math.max(x0,cx0)||y!==Math.max(y0,cy0))continue;
     if(Math.max(f.x[i],f.x[i+1])<Math.min(cf.x[j],cf.x[j+1])||Math.max(cf.x[j],cf.x[j+1])<Math.min(f.x[i],f.x[i+1])||Math.max(f.y[i],f.y[i+1])<Math.min(cf.y[j],cf.y[j+1])||Math.max(cf.y[j],cf.y[j+1])<Math.min(f.y[i],f.y[i+1]))continue;
     let h=intersect(coord(f,i),coord(f,i+1),coord(cf,j),coord(cf,j+1));if(!h)continue;
     let um=[m.geom.ux[i],m.geom.uy[i]],uc=[c.geom.ux[j],c.geom.uy[j]];
     let angle=Math.acos(Math.min(1,Math.abs(um[0]*uc[0]+um[1]*uc[1])))*180/Math.PI;
     let arr=byCross.get(c);if(!arr)byCross.set(c,arr=[]);
     let mi=i+h.t,ci=j+h.s;
     // Adjacent segments meeting at a vertex can report the same event.
     if(arr.some(v=>Math.abs(v.mi-mi)<1e-6&&Math.abs(v.ci-ci)<1e-6))continue;
     arr.push({...h,m,c,mi,ci,mEdge:i,cEdge:j,um,uc,angle});
    }
   }
  }
  for(let c of cs){let hits=byCross.get(c)||[];hits.sort((a,b)=>a.mi-b.mi||a.ci-b.ci);hits.forEach((h,i)=>out.push({...h,id:'TVU-'+m.id+'-'+c.id+'-'+String(i+1).padStart(2,'0')}))}
 }
 return out;
}
function select(hit,grp,channel,r,maxPerSide=null){
 let isM=grp.role==='M',idx=isM?hit.mEdge:hit.cEdge,u=isM?hit.um:hit.uc,f=grp.f,edge=grp.geom.edge;
 let cu=canonical(u),forward=cu[0]*u[0]+cu[1]*u[1]>=0;
 function side(start,step){
  let arr=[],label=grp.role+((step>0)===forward?'+':'−');
  for(let i=start;i>=0&&i<f.n;i+=step){
   if(i!==start&&!edge[step>0?i-1:i])break;
   let dx=f.x[i]-hit.x,dy=f.y[i]-hit.y,d=Math.hypot(dx,dy);
   if(d>r+1e-8)break;
   let z=channel===1?f.z1[i]:f.z2[i];
   if(Number.isFinite(z))arr.push({file:f.name,i,row:f.row[i],time:f.t[i],x:f.x[i],y:f.y[i],z,z1:f.z1[i],z2:f.z2[i],source:channel,d,s:dx*cu[0]+dy*cu[1],side:label});
  }
  arr.sort((a,b)=>a.d-b.d||a.i-b.i);
  return Number.isFinite(maxPerSide)?arr.slice(0,maxPerSide):arr;
 }
 let back=side(idx,-1),ahead=side(idx+1,1);
 return {a:forward?back:ahead,b:forward?ahead:back,file:f.name};
}
function pooled(z){
 const s=stats(z),se=s.n>1?s.sd/Math.sqrt(s.n):NaN;
 return {n:s.n,mean:s.bias,sd:s.sd,se,ci95:1.96*se,u95:1.96*s.sd,
  sumsq:s.n?z.reduce((a,v)=>a+(v-s.bias)**2,0):NaN};
}
function evaluate(hits,opt){
 const [a,b]=orders[opt.order],cap=Number.isFinite(opt.perSide)?opt.perSide:null,metric=opt.metric||'ci95';
 return hits.map(h=>{
 let m=select(h,h.m,opt.channel,opt.radius,cap),
     c=select(h,h.c,opt.channel,opt.radius,cap);
 let mp=[...m.a,...m.b],cp=[...c.a,...c.b],pts=[...mp,...cp];
 let local=pooled(pts.map(p=>p.z)),ms=pooled(mp.map(p=>p.z)),cs=pooled(cp.map(p=>p.z));
 // A detected geometric crossing is calculable when both occupations contribute
 // at least one native sounding inside the radius; all four quadrants need not be populated.
 let ok=mp.length>=1&&cp.length>=1&&local.n>=2;
 let zm=ms.mean,zc=cs.mean,delta=ok?zc-zm:NaN,d=Math.abs(local.mean),
     limit=ok?Math.hypot(a,b*d):NaN,
     value=ok?({ci95:local.ci95,u95:local.u95,delta:Math.abs(delta)})[metric]:NaN;
 return {...h,pts,mainFile:m.file,crossFile:c.file,zm,zc,delta,limit,
  nMain:ms.n,nCross:cs.n,nMminus:m.a.length,nMplus:m.b.length,nCminus:c.a.length,nCplus:c.b.length,
  meanDepth:local.mean,sdLocal:local.sd,se:local.se,ci95:local.ci95,u95:local.u95,sumsq:local.sumsq,value,metric,
  status:!ok?'Sampel tidak cukup':value<=limit?'Dalam batas':'Di luar batas'};
 });
}
function timeText(t){if(t===4294967295)return '';return new Date(t).toISOString().slice(11,23)}


function trackMetrics(f){
 const n=f.n, validDepth=i=>Number.isFinite(f.z1[i])||Number.isFinite(f.z2[i]);
 const spacing=Number.isFinite(f.spacing)&&f.spacing>0?f.spacing:.5;
 const spacing95=Number.isFinite(f.spacingP95)&&f.spacingP95>0?f.spacingP95:spacing;
 const dt=Number.isFinite(f.timeSpacing)&&f.timeSpacing>0?f.timeSpacing:.25;
 const dt95=Number.isFinite(f.timeSpacingP95)&&f.timeSpacingP95>0?f.timeSpacingP95:dt;
 const maxGap=Math.max(4*spacing,3*spacing95,.5),maxTime=Math.max(4*dt,3*dt95,1);
 const edges=new Uint8Array(Math.max(0,n-1)),edgeLen=new Float64Array(Math.max(0,n-1));
 let total=0,ns=0,ew=0,other=0,segments=[],cur=null;
 for(let i=0;i<n-1;i++){
  if(!Number.isFinite(f.x[i])||!Number.isFinite(f.y[i])||!Number.isFinite(f.x[i+1])||!Number.isFinite(f.y[i+1])||f.row[i+1]!==f.row[i]+1){cur=null;continue}
  const dx=f.x[i+1]-f.x[i],dy=f.y[i+1]-f.y[i],d=Math.hypot(dx,dy);
  if(!(d>.01&&d<=maxGap)){cur=null;continue}
  const t0=f.t[i],t1=f.t[i+1];
  if(t0!==4294967295&&t1!==4294967295){
   let delta=t1-t0;if(delta< -43200000)delta+=86400000;
   if(delta<0||delta>1000*maxTime){cur=null;continue}
  }
  edges[i]=1;edgeLen[i]=d;total+=d;
  const ax=Math.abs(dx),ay=Math.abs(dy);
  if(ax<=ay*.5773502692)ns+=d;
  else if(ay<=ax*.5773502692)ew+=d;
  else other+=d;
  if(!cur||cur.end!==i){
   cur={start:i,end:i+1,length:0};segments.push(cur);
  }
  cur.end=i+1;cur.length+=d;
 }
 let chordSum=0,largest=0;
 for(const s of segments){
  const chord=Math.hypot(f.x[s.end]-f.x[s.start],f.y[s.end]-f.y[s.start]);
  chordSum+=Math.min(chord,s.length);largest=Math.max(largest,s.length);
 }
 const straightness=total>0?chordSum/total:NaN;
 const dominant=Math.max(ns,ew),dominantFraction=total>0?dominant/total:0;
 const detectedFamily=ns>=ew?'NS':'EW';
 const validIdx=[],depthIdx=[];
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(let i=0;i<n;i++)if(Number.isFinite(f.x[i])&&Number.isFinite(f.y[i])){
  validIdx.push(i);if(validDepth(i))depthIdx.push(i);
  minX=Math.min(minX,f.x[i]);maxX=Math.max(maxX,f.x[i]);
  minY=Math.min(minY,f.y[i]);maxY=Math.max(maxY,f.y[i]);
 }
 // PCA-based cross-track spread around the principal axis, using at most 1,000 native XY records.
 let p95Cross=NaN,elongation=NaN;
 if(validIdx.length>=3){
  const stride=Math.max(1,Math.ceil(validIdx.length/1000)),sample=[];
  for(let j=0;j<validIdx.length;j+=stride){let i=validIdx[j];sample.push([f.x[i],f.y[i]])}
  const mx=sample.reduce((s,p)=>s+p[0],0)/sample.length,my=sample.reduce((s,p)=>s+p[1],0)/sample.length;
  let xx=0,yy=0,xy=0;
  for(const p of sample){const x=p[0]-mx,y=p[1]-my;xx+=x*x;yy+=y*y;xy+=x*y}
  xx/=sample.length;yy/=sample.length;xy/=sample.length;
  const tr=xx+yy,disc=Math.sqrt(Math.max(0,(xx-yy)*(xx-yy)+4*xy*xy));
  const l1=(tr+disc)/2,l2=Math.max(0,(tr-disc)/2);
  elongation=Math.sqrt(l1/Math.max(l2,1e-12));
  let ux,uy;
  if(Math.abs(xy)>1e-12){ux=xy;uy=l1-xx;const z=Math.hypot(ux,uy);ux/=z;uy/=z}
  else if(xx>=yy){ux=1;uy=0}else{ux=0;uy=1}
  const normal=[-uy,ux],res=sample.map(p=>Math.abs((p[0]-mx)*normal[0]+(p[1]-my)*normal[1]));
  p95Cross=quant(res,.95);
 }
 const pts=[];
 if(validIdx.length){
  const stride=Math.max(1,Math.ceil(validIdx.length/240));
  for(let j=0;j<validIdx.length;j+=stride){const i=validIdx[j];pts.push([f.x[i],f.y[i]])}
  const last=validIdx[validIdx.length-1],p=pts[pts.length-1];
  if(!p||p[0]!==f.x[last]||p[1]!==f.y[last])pts.push([f.x[last],f.y[last]]);
 }
 return {
  file:f.name,family:f.family,detectedFamily:f.af,role:null,n:f.n,validN:depthIdx.length,
  pathLength:total,segmentCount:segments.length,largestSegmentShare:total?largest/total:0,
  straightness,dominantFraction,offAxisFraction:1-dominantFraction,nsLength:ns,ewLength:ew,otherLength:other,
  p95CrossTrack:p95Cross,elongation,spacing:f.spacing,spacingP95:f.spacingP95,
  minX,maxX,minY,maxY,bboxWidth:maxX-minX,bboxHeight:maxY-minY,
  sample:pts,reasons:[],duplicateWith:[],overlapWith:[],status:'Normal'
 };
}
function gridNearestStats(from,to,tol){
 const cell=tol,grid=new Map();
 for(const p of to){
  const x=Math.floor(p[0]/cell),y=Math.floor(p[1]/cell),k=x+','+y;
  let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(p);
 }
 const ds=[];let matched=0;
 for(const p of from){
  const gx=Math.floor(p[0]/cell),gy=Math.floor(p[1]/cell);let best=Infinity;
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   const a=grid.get((gx+dx)+','+(gy+dy));if(!a)continue;
   for(const q of a){const d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<best)best=d}
  }
  ds.push(best);if(best<=tol)matched++;
 }
 return {coverage:ds.length?matched/ds.length:0,medianDistance:median(ds.filter(Number.isFinite))};
}

function pointSegmentDistance2(px,py,s){
 const vx=s.bx-s.ax,vy=s.by-s.ay,den=vx*vx+vy*vy;
 const t=den>0?Math.max(0,Math.min(1,((px-s.ax)*vx+(py-s.ay)*vy)/den)):0;
 const dx=px-(s.ax+t*vx),dy=py-(s.ay+t*vy);
 return dx*dx+dy*dy;
}
function buildPlannedIndex(files,radius=10){
 const segments=[],seen=new Set(),planFiles=new Set();
 for(const f of files){
  const p=f.p||[];
  if(p.length<2)continue;
  planFiles.add(f.name);
  for(let i=0;i<p.length-1;i++){
   const a=p[i],b=p[i+1];
   if(!a||!b||![a[0],a[1],b[0],b[1]].every(Number.isFinite))continue;
   const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
   if(len<0.5)continue;
   const ka=Math.round(a[0]*10)+','+Math.round(a[1]*10);
   const kb=Math.round(b[0]*10)+','+Math.round(b[1]*10);
   const key=ka<kb?ka+'|'+kb:kb+'|'+ka;
   if(seen.has(key))continue;
   seen.add(key);
   segments.push({
    ax:a[0],ay:a[1],bx:b[0],by:b[1],dx,dy,len,
    ux:dx/len,uy:dy/len,
    minX:Math.min(a[0],b[0]),maxX:Math.max(a[0],b[0]),
    minY:Math.min(a[1],b[1]),maxY:Math.max(a[1],b[1]),
    sources:[f.name]
   });
  }
 }
 const cellSize=50,grid=new Map();
 for(let i=0;i<segments.length;i++){
  const s=segments[i],steps=Math.max(1,Math.ceil(s.len/(cellSize*.5)));
  let last='';
  for(let j=0;j<=steps;j++){
   const t=j/steps,x=s.ax+t*s.dx,y=s.ay+t*s.dy;
   const key=Math.floor(x/cellSize)+','+Math.floor(y/cellSize);
   if(key===last)continue;
   last=key;
   let a=grid.get(key);if(!a)grid.set(key,a=[]);a.push(i);
  }
 }
 return {
  segments,grid,cellSize,planFiles:planFiles.size,
  maxSearchDistance:Math.max(100,Math.min(300,radius*5)),
  stamps:new Uint32Array(segments.length),queryStamp:0
 };
}
function nearestPlannedDistance(x,y,ux,uy,index){
 if(!index.segments.length||!Number.isFinite(ux)||!Number.isFinite(uy))return Infinity;
 const cell=index.cellSize,cx=Math.floor(x/cell),cy=Math.floor(y/cell);
 const r=Math.ceil(index.maxSearchDistance/cell)+1;
 let best2=index.maxSearchDistance*index.maxSearchDistance,found=false;
 let stamp=++index.queryStamp;
 if(stamp>=4294967295){index.stamps.fill(0);index.queryStamp=stamp=1}
 for(let dx=-r;dx<=r;dx++)for(let dy=-r;dy<=r;dy++){
  const a=index.grid.get((cx+dx)+','+(cy+dy));if(!a)continue;
  for(const id of a){
   if(index.stamps[id]===stamp)continue;
   index.stamps[id]=stamp;
   const s=index.segments[id];
   // A perpendicular crossing of a planned line is not treated as following that line.
   const alignment=Math.abs(ux*s.ux+uy*s.uy);
   if(alignment<0.75)continue;
   const d2=pointSegmentDistance2(x,y,s);
   if(d2<best2){best2=d2;found=true}
  }
 }
 return found?Math.sqrt(best2):Infinity;
}
function plannedRouteMetrics(f,index,radius){
 const ids=[];
 for(let i=0;i<f.n;i++)if(Number.isFinite(f.x[i])&&Number.isFinite(f.y[i]))ids.push(i);
 if(!index.segments.length||!ids.length){
  return {planSampleN:0,planMatchedN:0,planCoverage:0,planP50:NaN,planP95:NaN,
   planLongestRun:0,planOnLength:0,planPathLength:0,planRadius:radius,
   planMaxSearch:index.maxSearchDistance,planStatus:index.segments.length?'Tidak dapat dinilai':'Planned line tidak tersedia'};
 }
 const stride=Math.max(1,Math.ceil(ids.length/1500)),take=[];
 for(let j=0;j<ids.length;j+=stride)take.push(ids[j]);
 const last=ids[ids.length-1];if(take[take.length-1]!==last)take.push(last);
 const ds=[],inside=[];
 let matched=0,pathLength=0,onLength=0,run=0,longestRun=0;
 const spacing=Number.isFinite(f.spacing)&&f.spacing>0?f.spacing:.5;
 const spacing95=Number.isFinite(f.spacingP95)&&f.spacingP95>0?f.spacingP95:spacing;
 const maxStep=Math.max(4*spacing,3*spacing95,.5);
 for(let j=0;j<take.length;j++){
  const i=take[j],prev=take[Math.max(0,j-1)],next=take[Math.min(take.length-1,j+1)];
  let tx=f.x[next]-f.x[prev],ty=f.y[next]-f.y[prev],tn=Math.hypot(tx,ty);
  if(!(tn>1e-8)){
   if(j<take.length-1){tx=f.x[take[j+1]]-f.x[i];ty=f.y[take[j+1]]-f.y[i];tn=Math.hypot(tx,ty)}
   if(!(tn>1e-8)&&j>0){tx=f.x[i]-f.x[take[j-1]];ty=f.y[i]-f.y[take[j-1]];tn=Math.hypot(tx,ty)}
  }
  const d=tn>1e-8?nearestPlannedDistance(f.x[i],f.y[i],tx/tn,ty/tn,index):Infinity;
  const capped=Number.isFinite(d)?d:index.maxSearchDistance;
  ds.push(capped);
  const hit=Number.isFinite(d)&&d<=radius;
  inside.push(hit);if(hit)matched++;
  if(j>0){
   const pi=take[j-1],rowGap=f.row[i]-f.row[pi],gap=Math.hypot(f.x[i]-f.x[pi],f.y[i]-f.y[pi]);
   const contiguous=rowGap>0&&rowGap<=stride*2.5&&gap<=maxStep*rowGap*1.8;
   if(contiguous){
    pathLength+=gap;
    if(hit&&inside[j-1]){onLength+=gap;run+=gap;longestRun=Math.max(longestRun,run)}
    else run=0;
   }else run=0;
  }
 }
 const coverage=take.length?matched/take.length:0;
 const minRun=Math.max(50,4*radius);
 const meaningful=longestRun>=minRun||coverage>=.15;
 return {
  planSampleN:take.length,planMatchedN:matched,planCoverage:coverage,
  planP50:quant(ds,.5),planP95:quant(ds,.95),planLongestRun:longestRun,
  planOnLength:onLength,planPathLength:pathLength,planRadius:radius,
  planMaxSearch:index.maxSearchDistance,
  planStatus:meaningful?'Masuk planned line':'Di luar planned line'
 };
}
function screenTracks(files,mainFamily='NS',planRadius=10){
 const radius=Number.isFinite(+planRadius)&&+planRadius>0?+planRadius:10;
 const index=buildPlannedIndex(files,radius);
 const out=files.map(f=>{
  const m=trackMetrics(f);
  m.role=f.family==='Review'?'Review':f.family===mainFamily?'Main':'Cross';
  const p=plannedRouteMetrics(f,index,radius);
  Object.assign(m,p);
  m.status=p.planStatus;
  m.candidate=m.status==='Di luar planned line';
  m.reasons=[];
  if(m.status==='Di luar planned line'){
   m.reasons.push(`Lintasan tidak memiliki segmen bermakna yang mengikuti planned line dalam radius ${radius.toFixed(1)} m (coverage ${(m.planCoverage*100).toFixed(1)}%; segmen terpanjang ${m.planLongestRun.toFixed(1)} m).`);
  }else if(m.status==='Planned line tidak tersedia'){
   m.reasons.push('Tidak ada geometri planned line PTS pada seluruh file EDT yang dimuat.');
  }else if(m.status==='Tidak dapat dinilai'){
   m.reasons.push('Koordinat aktual tidak cukup untuk evaluasi.');
  }
  m.reason=m.reasons.join('; ');
  delete m.sample;
  return m;
 });
 return {
  items:out,planSegments:index.segments,planSegmentCount:index.segments.length,
  planFileCount:index.planFiles,planRadius:radius,
  maxSearchDistance:index.maxSearchDistance
 };
}


g.SBES={orders,parse,group,crossings,evaluate,stats,pooled,quant,timeText,screenTracks};
})(typeof globalThis!=='undefined'?globalThis:this);
