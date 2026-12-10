/* SBES geometry & discrepancy engine, browser/Node ES module. */
export const IHO={Exclusive:[.15,.0075],Special:[.25,.0075],'Order 1a':[.5,.013],'Order 1b':[.5,.013],'Order 2':[1,.023]};
export const defaults={depth:1,fill:false,tol:20,window:30,gap:15,dominance:.70,minlen:80,merge:5,minAngle:55,ratio:1.3,mode:'auto',manualAz:0};
const mod=(a,b)=>((a%b)+b)%b;
export const diff=(a,b)=>Math.abs(mod(a-b+90,180)-90);
const axis=(x,y)=>mod(Math.atan2(x,y)*180/Math.PI,180);
const avg=(a,w)=>{let x=0,y=0; for(let i=0;i<a.length;i++){let v=a[i]*Math.PI/90;x+=w[i]*Math.cos(v);y+=w[i]*Math.sin(v);}return mod(Math.atan2(y,x)*90/Math.PI,180)};
const med=a=>{a.sort((x,y)=>x-y);return a.length?(a[(a.length-1)>>1]+a[a.length>>1])/2:NaN};
const number=s=>s===undefined||s.trim()===''?NaN:Number(s);
const finite=Number.isFinite;
// Raw arrays preserve deleted records as gaps. Output stride: E,N,Z,direction,record,substituted.
export function parseEDT(text,id,name,p){
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/), h={};let i=0;
 for(;i<lines.length;i++){let m=lines[i].trim().match(/^(\S+)\s*(.*)$/);if(!m)continue; h[m[1]]=m[2];if(m[1]==='EOH'){i++;break;}}
 if(h.FTP!=='ALL 2'||!('EOH'in h))throw Error('Format bukan HYPACK FTP ALL 2');
 const pr=(h.PRO||'').trim().split(/\s+/),v=pr.slice(1).map(Number);const eq=(a,b)=>Math.abs(a-b)<1e-5;
 if(!(h.ELL||'').toUpperCase().replace(/[-\s]/g,'').includes('WGS84')||pr[0].replace(/"/g,'')!=='TME'||v.length!==7||!v.every(finite)||!v.slice(1,6).every((x,j)=>eq(x,[.9996,0,0,0,500000][j]))||!(eq(v[6],0)||eq(v[6],1e7))||!eq((v[0]+177)/6,Math.round((v[0]+177)/6))||v[0]<-177||v[0]>177)throw Error('CRS bukan konfigurasi WGS84 UTM yang didukung');
 const crs=`WGS84 / UTM ${Math.round((v[0]+183)/6)}${v[6]>0?'S':'N'}`;
 let raw=new Float64Array((lines.length-i)*6),n=0,valid=0,subs=0;
 for(;i<lines.length;i++){if(!lines[i].trim())continue;let f=lines[i].trim().split(',');if(f.length<13)throw Error('Record EDT kurang dari 13 kolom');let x=number(f[1]),y=number(f[2]),d1=number(f[4]),f1=number(f[5]),s1=number(f[6]),d2=number(f[7]),f2=number(f[8]),s2=number(f[9]),tide=number(f[10]),draft=number(f[11]),heave=number(f[12]);
 if((finite(draft)&&draft!==0)||(finite(heave)&&heave!==0))throw Error('Draft/heave nonnol: konvensi koreksi belum diverifikasi');
 let z1=d1+s1+tide+draft,z2=d2+s2+tide+draft,ok1=finite(z1)&&(f1===0||f1===1),ok2=finite(z2)&&(f2===0||f2===1),z=p.depth===1?z1:z2,ok=p.depth===1?ok1:ok2,other=p.depth===1?ok2:ok1,flag=p.depth===1?f1:f2,d=p.depth===1?d1:d2,filled=false;
 if(!ok&&p.fill&&other&&(flag===2||((flag===0||flag===1)&&!finite(d)))){z=p.depth===1?z2:z1;ok=true;filled=true;}
 if(!finite(x)||!finite(y)||!ok)z=NaN;else{valid++;if(filled)subs++;}
 raw.set([x,y,z,NaN,n+1,filled?1:0],n*6);n++;
 }
 if(!valid)throw Error('Tidak ada sounding valid');raw=raw.subarray(0,n*6);
 const chunks=[],weights=[];let total=0;
 function segment(lo,hi){if(hi-lo<2)return;let dist=0,last=lo,lastDist=0;for(let j=lo+1;j<hi;j++){let a=j*6,b=a-6;dist+=Math.hypot(raw[a]-raw[b],raw[a+1]-raw[b+1]);if(dist-lastDist>=p.window||j===hi-1){let w=dist-lastDist,k=last*6,dx=raw[a]-raw[k],dy=raw[a+1]-raw[k+1];if(w>=p.window*.25&&Math.hypot(dx,dy)>=.75*w){let az=axis(dx,dy);chunks.push(az);weights.push(w);for(let q=last;q<=j;q++)raw[q*6+3]=az;}last=j;lastDist=dist;}}total+=dist;}
 let lo=0;for(let j=1;j<n;j++){let a=j*6,b=a-6;if(!finite(raw[a+2])||!finite(raw[b+2])||Math.hypot(raw[a]-raw[b],raw[a+1]-raw[b+1])>p.gap){segment(lo,j);lo=j;}}segment(lo,n);
 let az=NaN,dominance=0,reason='';if(!chunks.length||total<p.minlen)reason='Jalur terlalu pendek / tidak kontinu';else{let best=-1,peak=0;const hist=new Float64Array(180);chunks.forEach((a,j)=>hist[Math.floor(a)%180]+=weights[j]);for(let k=0;k<180;k++){let s=0;for(let d=-Math.floor(p.tol);d<=Math.floor(p.tol);d++)s+=hist[mod(k+d,180)];if(s>best){best=s;peak=k;}}let a=[],w=[];chunks.forEach((x,j)=>{if(diff(x,peak)<=p.tol){a.push(x);w.push(weights[j]);}});az=avg(a,w);dominance=chunks.reduce((s,x,j)=>s+(diff(x,az)<=p.tol?weights[j]:0),0)/total;if(dominance<p.dominance)reason='Orientasi campuran / tidak dominan';}
 let points=new Float64Array(valid*6),j=0;for(let k=0;k<raw.length;k+=6)if(finite(raw[k+2])){points.set(raw.subarray(k,k+6),j);j+=6;}
 return {id,name,points,crs,az,dominance,length:total,valid,subs,reason,group:'Review',family:'—',notes:[!(h.TDF||h.TFN)?'Header tide tidak ditemukan':'',!h.SVF?'Header SV tidak ditemukan':''].filter(Boolean).join('; ')};
}
export function classify(tracks,p){
 let remaining=tracks.filter(t=>!t.reason&&finite(t.az)&&t.group!=='Error'),families=[];
 for(let k=0;k<2&&remaining.length;k++){let peak=0,best=0;for(let a=0;a<180;a++){if(k&&diff(a,families[0].az)<p.minAngle)continue;let n=remaining.filter(t=>diff(t.az,a)<=p.tol).length;if(n>best){peak=a;best=n;}}if(!best)break;let s=remaining.filter(t=>diff(t.az,peak)<=p.tol),az=avg(s.map(t=>t.az),s.map(()=>1));s=remaining.filter(t=>diff(t.az,az)<=p.tol);if(!s.length||(k&&diff(az,families[0].az)<p.minAngle))break;
 let nx=Math.cos(az*Math.PI/180),ny=-Math.sin(az*Math.PI/180),offsets=[];for(let t of s){let v=[];for(let i=0;i<t.points.length;i+=6)if(finite(t.points[i+3])&&diff(t.points[i+3],az)<=30)v.push(t.points[i]*nx+t.points[i+1]*ny);if(v.length)offsets.push(med(v));}offsets.sort((a,b)=>a-b);let groups=[];for(let v of offsets){let g=groups.at(-1);if(!g||v-med(g)>p.merge)groups.push([v]);else g.push(v);}let centers=groups.map(med),spacing=med(centers.slice(1).map((v,j)=>v-centers[j]));let family=String.fromCharCode(65+k);s.forEach(t=>t.family=family);families.push({family,az,files:s.length,lanes:centers.length,spacing,ids:s.map(t=>t.id),group:'Review'});let ids=new Set(s.map(t=>t.id));remaining=remaining.filter(t=>!ids.has(t.id));}
 let main=-1,decision='Dua keluarga jalur belum teridentifikasi; review manual.';if(families.length===2){let [a,b]=families,small=a.spacing<=b.spacing?0:1,big=a.lanes>=b.lanes?0:1,fs=families;if(p.mode==='manual'){let d=fs.map(f=>diff(f.az,p.manualAz));if(Math.min(...d)<=p.tol){main=d[0]<=d[1]?0:1;decision='Azimuth Main ditentukan pengguna.';}else decision='Azimuth manual tidak cocok.';}else if(finite(a.spacing)&&finite(b.spacing)&&Math.min(a.spacing,b.spacing)>0&&Math.max(a.spacing,b.spacing)/Math.min(a.spacing,b.spacing)>=p.ratio){if(fs[small].lanes>=fs[1-small].lanes){main=small;decision='Main: spacing lebih rapat dan jumlah lajur tidak lebih sedikit.';}else decision='Spacing dan jumlah lajur bertentangan; review diperlukan.';}else if(Math.min(a.lanes,b.lanes)>0&&Math.max(a.lanes,b.lanes)>=2*Math.min(a.lanes,b.lanes)&&(!finite(a.spacing)||!finite(b.spacing)||fs[big].spacing<=fs[1-big].spacing)){main=big;decision='Main: jumlah lajur unik dominan; spacing kurang konklusif.';}else decision='Bukti geometri belum cukup; review diperlukan.';}
 if(main>=0)families.forEach((f,k)=>{f.group=k===main?'Main':'Cross';});let m=new Map(families.flatMap(f=>f.ids.map(id=>[id,f.group])));tracks.forEach(t=>{if(t.group!=='Error')t.group=m.get(t.id)||'Review';if(t.group==='Review'&&!t.reason)t.reason='Perlu konfirmasi keluarga jalur';});return {families,decision};
}
export const eligible=(t,i,p)=>!(p.native&&t.points[i+5])&&(!p.aligned||(finite(t.az)&&finite(t.points[i+3])&&diff(t.points[i+3],t.az)<=p.tol));
// Uniform spatial hash. Each Cross sounding receives its nearest Main within max radius.
export function match(tracks,p){let radius=Math.max(...p.radii),main=tracks.filter(t=>t.group==='Main'),cross=tracks.filter(t=>t.group==='Cross'),grid=new Map(),mc=0,cc=0;const key=(x,y)=>`${x},${y}`;
 for(let t of main)for(let i=0;i<t.points.length;i+=6)if(eligible(t,i,p)){let a=t.points,k=key(Math.floor(a[i]/radius),Math.floor(a[i+1]/radius)),b=grid.get(k);if(!b)grid.set(k,b=[]);b.push(t,i);mc++;}
 if(!mc)throw Error('Main kosong setelah filter');let rows=[];let [a,b]=IHO[p.order];for(let t of cross)for(let i=0;i<t.points.length;i+=6)if(eligible(t,i,p)){cc++;let q=t.points,x=q[i],y=q[i+1],cx=Math.floor(x/radius),cy=Math.floor(y/radius),best=radius*radius,bt=null,bi=0;for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){let bucket=grid.get(key(cx+dx,cy+dy));if(!bucket)continue;for(let k=0;k<bucket.length;k+=2){let tr=bucket[k],j=bucket[k+1],v=tr.points,d=(x-v[j])**2+(y-v[j+1])**2;if(d<=best&&(!bt||d<best||tr.id<bt.id||(tr.id===bt.id&&j<bi))){best=d;bt=tr;bi=j;}}}if(bt){let v=bt.points,z=q[i+2]-v[bi+2],lim=Math.hypot(a,b*Math.abs(v[bi+2]));rows.push([x,y,q[i+2],t.id,q[i+4],q[i+5],v[bi],v[bi+1],v[bi+2],bt.id,v[bi+4],v[bi+5],Math.sqrt(best),z,Math.abs(z),lim,Math.abs(z)<=lim]);}}
 if(!cc)throw Error('Cross kosong setelah filter');return {rows,mc,cc};}
export const columns=['Easting','Northing','Z_cross','Cross_ID','Cross_record','Cross_substituted','Main_E','Main_N','Z_main','Main_ID','Main_record','Main_substituted','Distance_m','DeltaZ_m','AbsDeltaZ_m','TVU_limit_m','Within_limit'];
export function statistics(rows){let n=rows.length;if(!n)return {Pairs:0};let sum=0,sq=0,abs=0,max=0,pass=0,values=[],ids=new Set();for(let r of rows){sum+=r[13];sq+=r[13]**2;abs+=r[14];max=Math.max(max,r[14]);pass+=Number(r[16]);values.push(r[14]);ids.add(`${r[3]},${r[9]}`);}let bias=sum/n,ss=0;for(let r of rows)ss+=(r[13]-bias)**2;values.sort((a,b)=>a-b);let k=.95*(n-1),i=Math.floor(k),p95=values[i]+(k-i)*(values[Math.ceil(k)]-values[i]);return {Pairs:n,'Bias (m)':bias,'SD (m)':n>1?Math.sqrt(ss/(n-1)):null,'RMSE (m)':Math.sqrt(sq/n),'MAE (m)':abs/n,'P95 |ΔZ| (m)':p95,'Max |ΔZ| (m)':max,'Within limit (%)':100*pass/n,'Outside limit':n-pass,'Unique file pairs':ids.size};}
export function sample(a,n){if(a.length<=n)return a;return Array.from({length:n},(_,i)=>a[Math.floor(i*(a.length-1)/(n-1))]);}
