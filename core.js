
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
 let n=0,sp=[],ns=0,ew=0,total=0,valid1=0,valid2=0,paired=0;
 for(let j=start;j<rows.length;j++){if(!rows[j].trim())continue;let f=rows[j].split(',');if(f.length<13)throw Error('Short EDT row '+(j+1));let E=num(f[1]),N=num(f[2]);if(!Number.isFinite(E)||!Number.isFinite(N))continue;
 let hv=num(f[12]);if(Number.isFinite(hv)&&hv!==0)throw Error('Nonzero heave: reduction not verified');
 let a=num(f[4])+num(f[6])+num(f[10])+num(f[11]),b=num(f[7])+num(f[9])+num(f[10])+num(f[11]);
 x[n]=E;y[n]=N;row[n]=j+1;let tt=f[3].split(':').map(num);t[n]=tt.length===3&&tt.every(Number.isFinite)?Math.round((tt[0]*3600+tt[1]*60+tt[2])*1000):4294967295;
 z1[n]=[0,1].includes(num(f[5]))&&Number.isFinite(a)?a:NaN;z2[n]=[0,1].includes(num(f[8]))&&Number.isFinite(b)?b:NaN;
 fill1[n]=num(f[5])===2||([0,1].includes(num(f[5]))&&!Number.isFinite(num(f[4])));fill2[n]=num(f[8])===2||([0,1].includes(num(f[8]))&&!Number.isFinite(num(f[7])));if(Number.isFinite(z1[n]))valid1++;if(Number.isFinite(z2[n]))valid2++;if(Number.isFinite(z1[n])&&Number.isFinite(z2[n]))paired++;
 if(n&&row[n]===row[n-1]+1&&(Number.isFinite(z1[n])||Number.isFinite(z2[n]))&&(Number.isFinite(z1[n-1])||Number.isFinite(z2[n-1]))){let dx=E-x[n-1],dy=N-y[n-1],d=Math.hypot(dx,dy);if(d>.01&&d<=10){if(n%5===0)sp.push(d);total+=d;if(Math.abs(dx)<=Math.abs(dy)*.57735)ns+=d;if(Math.abs(dy)<=Math.abs(dx)*.57735)ew+=d}}
 n++}
 if(!n)throw Error('No sounding records');
 p=p.filter((q,i)=>!i||dist(q,p[i-1])>1e-6);
 let pn=0,pe=0,pt=0;for(let i=1;i<p.length;i++){let dx=p[i][0]-p[i-1][0],dy=p[i][1]-p[i-1][1],d=Math.hypot(dx,dy);pt+=d;if(Math.abs(dx)<=Math.abs(dy)*.57735)pn+=d;if(Math.abs(dy)<=Math.abs(dx)*.57735)pe+=d}
 let pf=pt&&pn/pt>=.8?'NS':pt&&pe/pt>=.8?'EW':'Review',af=total&&ns/total>=.7?'NS':total&&ew/total>=.7?'EW':'Review';
 let family=af;
 let note=[];if(!h.TDF&&!h.TFN)note.push('Tide metadata missing');if(!h.SVF)note.push('SVP metadata missing');if(p.length<2)note.push('No planned line');
 return {name,h,p,x:x.subarray(0,n),y:y.subarray(0,n),z1:z1.subarray(0,n),z2:z2.subarray(0,n),row:row.subarray(0,n),t:t.subarray(0,n),fill1:fill1.subarray(0,n),fill2:fill2.subarray(0,n),n,pf,af,family,spacing:median(sp),valid1,valid2,paired,note:note.join('; ')};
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
function geometry(g,opt){
 const f=g.f,n=f.n,edge=new Uint8Array(Math.max(0,n-1));
 const maxGap=opt.maxGap??3,maxTime=opt.maxTime??3;
 for(let i=0;i<n-1;i++){
  if(!valid(f,i)||!valid(f,i+1)||f.row[i+1]!==f.row[i]+1)continue;
  let d=Math.hypot(f.x[i+1]-f.x[i],f.y[i+1]-f.y[i]);
  if(d<.000001||d>maxGap)continue;
  let t=f.t[i],s=f.t[i+1];if(t===4294967295||s===4294967295)continue;
  let dt=s-t;if(dt< -43200000)dt+=86400000;if(dt<0||dt>1000*maxTime)continue;
  edge[i]=1;
 }
 // A local tangent is used only for directional screening and side naming,
 // never to move a segment or estimate a depth.
 const ux=new Float32Array(edge.length),uy=new Float32Array(edge.length),eligible=new Uint8Array(edge.length);
 let cos=Math.cos((opt.localAngle??45)*Math.PI/180);
 for(let i=0;i<edge.length;i++)if(edge[i]){
  let lo=i,hi=i+1;while(lo>0&&lo>i-5&&edge[lo-1])lo--;
  while(hi<edge.length&&hi<i+6&&edge[hi])hi++;
  let dx=f.x[hi]-f.x[lo],dy=f.y[hi]-f.y[lo],l=Math.hypot(dx,dy);
  if(l<.01)continue;
  ux[i]=dx/l;uy[i]=dy/l;
  if(Math.abs(g.family==='NS'?uy[i]:ux[i])+1e-7>=cos)eligible[i]=1;
 }
 return {edge,ux,uy,eligible};
}
const coord=(f,i)=>[f.x[i],f.y[i]];
function crossings(groups,minAngle=60,opt={}){
 const size=Math.max(10,2*(opt.maxGap??3)),grid=new Map(),out=[];
 const mains=groups.filter(g=>g.role==='M'),cs=groups.filter(g=>g.role==='C');
 for(const g of groups)g.geom=geometry(g,opt);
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
     if(angle+1e-5<minAngle)continue;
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
function select(hit,grp,channel,r,k,fill,all=false){
 let isM=grp.role==='M',idx=isM?hit.mEdge:hit.cEdge,u=isM?hit.um:hit.uc,f=grp.f,edge=grp.geom.edge;
 let cu=canonical(u),forward=cu[0]*u[0]+cu[1]*u[1]>=0;
 function side(start,step){
  let arr=[],label=grp.role+((step>0)===forward?'+':'−');
  for(let i=start;i>=0&&i<f.n;i+=step){
   if(i!==start&&!edge[step>0?i-1:i])break;
   let dx=f.x[i]-hit.x,dy=f.y[i]-hit.y,d=Math.hypot(dx,dy);
   if(d>r+1e-8)break; // do not jump out of the local occupation and back in
   let z=channel===1?f.z1[i]:f.z2[i],source=channel;
   if(!Number.isFinite(z)&&fill&&(channel===1?f.fill1[i]:f.fill2[i])){z=channel===1?f.z2[i]:f.z1[i];source=3-channel}
   if(Number.isFinite(z))arr.push({file:f.name,i,row:f.row[i],time:f.t[i],x:f.x[i],y:f.y[i],z,z1:f.z1[i],z2:f.z2[i],source,d,s:dx*cu[0]+dy*cu[1],side:label});
  }
  arr.sort((a,b)=>a.d-b.d||a.i-b.i);return all?arr:arr.slice(0,k);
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
 const [a,b]=orders[opt.order],all=opt.mode==='all',metric=opt.metric||'ci95';
 return hits.map(h=>{
 let m=select(h,h.m,opt.channel,opt.radius,opt.k,opt.fill,all),
     c=select(h,h.c,opt.channel,opt.radius,opt.k,opt.fill,all);
 let pts=[...m.a,...m.b,...c.a,...c.b],required=all?1:opt.k,
     ok=[m.a,m.b,c.a,c.b].every(q=>q.length>=required);
 let local=pooled(pts.map(p=>p.z)),ms=pooled([...m.a,...m.b].map(p=>p.z)),cs=pooled([...c.a,...c.b].map(p=>p.z));
 let zm=ms.mean,zc=cs.mean,delta=ok?zc-zm:NaN,d=Math.abs(local.mean),
     limit=ok?Math.hypot(a,b*d):NaN,
     value=ok?({ci95:local.ci95,u95:local.u95,delta:Math.abs(delta)})[metric]:NaN;
 return {...h,pts,mainFile:m.file,crossFile:c.file,zm,zc,delta,limit,
  nMain:ms.n,nCross:cs.n,meanDepth:local.mean,sdLocal:local.sd,se:local.se,ci95:local.ci95,u95:local.u95,sumsq:local.sumsq,value,metric,
  status:!ok||!Number.isFinite(value)?'Tidak diuji':value<=limit?'Dalam batas':'Di luar batas'};
 });
}
function timeText(t){if(t===4294967295)return '';return new Date(t).toISOString().slice(11,23)}
g.SBES={orders,parse,group,crossings,evaluate,stats,pooled,quant,timeText};
})(typeof globalThis!=='undefined'?globalThis:this);
