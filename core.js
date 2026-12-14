
(function(g){
'use strict';
const orders={'Exclusive':[.15,.0075],'Special':[.25,.0075],'Order 1a':[.5,.013],'Order 1b':[.5,.013],'Order 2':[1,.023]};
const num=s=>s==null||!String(s).trim()?NaN:Number(s);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const median=a=>quant(a,.5);
function quant(a,p){if(!a.length)return NaN;const b=Array.from(a).sort((x,y)=>x-y),j=(b.length-1)*p,i=Math.floor(j);return b[i]+(b[Math.min(i+1,b.length-1)]-b[i])*(j-i)}
function stats(a){let n=a.length;if(!n)return {n:0,bias:NaN,sd:NaN,rmse:NaN,mae:NaN,p95:NaN};let sum=0,ss=0,ab=0;for(const v of a){sum+=v;ss+=v*v;ab+=Math.abs(v)}return {n,bias:sum/n,sd:n>1?Math.sqrt(Math.max(0,(ss-sum*sum/n)/(n-1))):NaN,rmse:Math.sqrt(ss/n),mae:ab/n,p95:quant(a.map(Math.abs),.95)}}
function parse(text,name){
 let h={},p=[],rows=text.split(/\r?\n/),start=-1;
 for(let j=0;j<rows.length;j++){let s=rows[j].trim().replace(/^\uFEFF/,'');let [k,...v]=s.split(/\s+/);if(k==='PTS'){let q=v.slice(0,2).map(num);if(q.length!==2||!q.every(Number.isFinite))throw Error('PTS invalid');p.push(q)}else h[k]=v.join(' ');if(k==='EOH'){start=j+1;break}}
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
 let family=pf===af?pf:'Review';
 let note=[];if(!h.TDF&&!h.TFN)note.push('Tide metadata missing');if(!h.SVF)note.push('SVP metadata missing');if(p.length<2)note.push('No planned line');
 return {name,h,p,x:x.subarray(0,n),y:y.subarray(0,n),z1:z1.subarray(0,n),z2:z2.subarray(0,n),row:row.subarray(0,n),t:t.subarray(0,n),fill1:fill1.subarray(0,n),fill2:fill2.subarray(0,n),n,pf,af,family,spacing:median(sp),valid1,valid2,paired,note:note.join('; ')};
}
function group(files,mainFamily){
 let map=new Map();for(const f of files){if(f.family==='Review'||f.p.length<2)continue;
 // exact waypoint sequence (0.01 m), reversed equivalent; distinct designs not conflated.
 let a=f.p.map(q=>q.map(v=>v.toFixed(2)).join(',')).join(';'),b=f.p.slice().reverse().map(q=>q.map(v=>v.toFixed(2)).join(',')).join(';'),key=f.family+'|'+(a<b?a:b);
 if(!map.has(key))map.set(key,{p:f.p,files:[],family:f.family,role:f.family===mainFamily?'M':'C'});
 map.get(key).files.push(f)}
 let groups=Array.from(map.values());groups.sort((a,b)=>a.role.localeCompare(b.role)||a.p[0][0]-b.p[0][0]||a.p[0][1]-b.p[0][1]||a.files[0].name.localeCompare(b.files[0].name));
 let counts={M:0,C:0};for(let a of groups){a.id=a.role+String(++counts[a.role]).padStart(4,'0');a.files.sort((x,y)=>x.name.localeCompare(y.name));a.box=[Math.min(...a.p.map(q=>q[0])),Math.max(...a.p.map(q=>q[0])),Math.min(...a.p.map(q=>q[1])),Math.max(...a.p.map(q=>q[1]))]}return groups
}
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
function intersect(a,b,c,d,minAngle){let u=[b[0]-a[0],b[1]-a[1]],v=[d[0]-c[0],d[1]-c[1]],lu=Math.hypot(...u),lv=Math.hypot(...v);if(!lu||!lv)return null;let det=cross(u,v),angle=Math.acos(Math.min(1,Math.abs((u[0]*v[0]+u[1]*v[1])/lu/lv)))*180/Math.PI;if(angle<minAngle||Math.abs(det)<1e-9)return null;let w=[c[0]-a[0],c[1]-a[1]],t=cross(w,v)/det,s=cross(w,u)/det;if(t< -1e-9||t>1+1e-9||s< -1e-9||s>1+1e-9)return null;
 return {x:a[0]+t*u[0],y:a[1]+t*u[1],um:u.map(q=>q/lu),uc:v.map(q=>q/lv),angle}}
function crossings(groups,minAngle){let out=[];for(const m of groups.filter(q=>q.role==='M'))for(const c of groups.filter(q=>q.role==='C')){let a=m.box,b=c.box;if(a[0]>b[1]||a[1]<b[0]||a[2]>b[3]||a[3]<b[2])continue;let hits=[];
 for(let i=1;i<m.p.length;i++)for(let j=1;j<c.p.length;j++){let h=intersect(m.p[i-1],m.p[i],c.p[j-1],c.p[j],minAngle);if(h&&!hits.some(q=>Math.hypot(q.x-h.x,q.y-h.y)<.01))hits.push(h)}
 hits.sort((a,b)=>a.x-b.x||a.y-b.y);hits.forEach((h,i)=>out.push({...h,m,c,id:m.id+'-'+c.id+'-'+String(i+1).padStart(2,'0')}))}
 return out}
function canonical(u){return (Math.abs(u[1])>=Math.abs(u[0])?u[1]:u[0])<0?u.map(x=>-x):u}
function select(hit,grp,u,channel,r,k,fill,localAngle){
 u=canonical(u);let best=null,partial=null;const r2=r*r;
 for(const f of grp.files){let neg=[],pos=[];for(let i=0;i<f.n;i++){let dx=f.x[i]-hit.x,dy=f.y[i]-hit.y,d2=dx*dx+dy*dy;if(d2>r2)continue;
 let z=channel===1?f.z1[i]:f.z2[i],source=channel;if(!Number.isFinite(z)&&fill&&(channel===1?f.fill1[i]:f.fill2[i])){z=channel===1?f.z2[i]:f.z1[i];source=3-channel}if(!Number.isFinite(z))continue;
 // Reject local transit only for selection, never alter source.
 if(localAngle<90){let lo=Math.max(0,i-5),hi=Math.min(f.n-1,i+5);let vx=f.x[hi]-f.x[lo],vy=f.y[hi]-f.y[lo],l=Math.hypot(vx,vy);
 if(l>.05&&Math.abs(vx*u[0]+vy*u[1])/l<Math.cos(localAngle*Math.PI/180))continue}
 let s=dx*u[0]+dy*u[1];let p={file:f.name,i,row:f.row[i],time:f.t[i],x:f.x[i],y:f.y[i],z,z1:f.z1[i],z2:f.z2[i],source,d:Math.sqrt(d2),s,side: s<0?(grp.role==='M'?'M−':'C−'):(grp.role==='M'?'M+':'C+')};
 (s<0?neg:pos).push(p)}
 neg.sort((a,b)=>a.d-b.d||a.i-b.i);pos.sort((a,b)=>a.d-b.d||a.i-b.i);let a=neg.slice(0,k),b=pos.slice(0,k),score=[...a,...b].reduce((s,p)=>s+p.d,0);
 let q={a,b,score,file:f.name};let count=a.length+b.length;if(!partial||count>partial.a.length+partial.b.length||count===partial.a.length+partial.b.length&&score<partial.score)partial=q;
 if(a.length===k&&b.length===k&&(!best||score<best.score))best=q}
 return best||partial||{a:[],b:[],file:''}}
function evaluate(hits,opt){let [a,b]=orders[opt.order];return hits.map(h=>{let m=select(h,h.m,h.um,opt.channel,opt.radius,opt.k,opt.fill,opt.localAngle),c=select(h,h.c,h.uc,opt.channel,opt.radius,opt.k,opt.fill,opt.localAngle);
 let pts=[...m.a,...m.b,...c.a,...c.b],ok=[m.a,m.b,c.a,c.b].every(q=>q.length===opt.k);
 let mean=q=>q.reduce((s,p)=>s+p.z,0)/q.length,zm=ok?mean([...m.a,...m.b]):NaN,zc=ok?mean([...c.a,...c.b]):NaN,delta=zc-zm,d=Math.abs((zc+zm)/2),limit=Math.hypot(a,b*d),local=stats(pts.map(p=>p.z));
 return {...h,pts,mainFile:m.file,crossFile:c.file,zm,zc,delta,limit,sdLocal:local.sd,ci95:ok?1.96*local.sd/Math.sqrt(pts.length):NaN,status:!ok?'Tidak diuji':Math.abs(delta)<=limit?'Dalam batas':'Di luar batas'}})}
function timeText(t){if(t===4294967295)return '';return new Date(t).toISOString().slice(11,23)}
g.SBES={orders,parse,group,crossings,evaluate,stats,quant,timeText};
})(typeof globalThis!=='undefined'?globalThis:this);
