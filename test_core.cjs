
const fs=require('fs'),assert=require('assert');require('./core.js');
const Q=global.SBES;
const head=(p)=>`FTP ALL 2
ELL "WGS-84" 6378137 298.257223563
PRO "TME" 111 .9996 0 0 0 500000 10000000
TND 10:00:00 9/30/2026
TDF test.tid
SVF test.VEL
LIN 2
PTS ${p[0][0]} ${p[0][1]} 0
PTS ${p[1][0]} ${p[1][1]} 0
EOH 0
`;
const row=(x,y,z,i)=>`${i},${x},${y},10:00:00.000,${z},0,0,${z+.05},0,0,0,0,0`;
let m=Q.parse(head([[300000,9240000-20],[300000,9240000+20]])+Array.from({length:20},(_,i)=>row(300001,9240000-19+2*i,5,i)).join('\n'),'M.EDT');
let c=Q.parse(head([[299980,9240000],[300020,9240000]])+Array.from({length:20},(_,i)=>row(299981+2*i,9240001,5.1,i)).join('\n'),'S1.EDT');
assert.equal(m.family,'NS');assert.equal(c.family,'EW');
let hit=Q.crossings(Q.group([m,c],'NS'),{});assert.equal(hit.length,1);assert(Math.abs(hit[0].x-300001)<1e-7);assert(Math.abs(hit[0].y-9240001)<1e-7);
let o={order:'Order 1a',radius:5,perSide:1,channel:1};let res=Q.evaluate(hit,o)[0];
assert.equal(res.pts.length,4);assert(Math.abs(res.delta-.1)<1e-6);assert.equal(res.status,'Dalam batas');assert(res.pts.every(p=>p.d<=5));
for(let p of res.pts){let f=p.file===m.name?m:c;assert.equal(p.x,f.x[p.i]);assert.equal(p.y,f.y[p.i]);assert.equal(p.z,f.z1[p.i]);assert.equal(p.row,f.row[p.i]);}
assert.equal(Q.evaluate(hit,{...o,radius:1})[0].status,'Dalam batas');
let partial=Q.evaluate(hit,{...o,radius:1,perSide:2})[0];
assert.equal(partial.status,'Dalam batas');
assert(partial.nMain>=1&&partial.nCross>=1);
assert([partial.nMminus,partial.nMplus,partial.nCminus,partial.nCplus].some(n=>n===0));
assert.equal(Q.evaluate(hit,{...o,perSide:2})[0].pts.length,8);
assert.equal(Q.crossings(Q.group([m,c],'EW'),{}).length,1);

// The planned metadata is irrelevant: absent, wrong, or wildly offset.
let m0=Q.parse(head([[310000,9240000],[310000,9240040]]).replace(/^PTS .*$/gm,'')+Array.from({length:41},(_,i)=>row(300000,9240000-20+i,4,i)).join('\n'),'no_plan.EDT');
let c0=Q.parse(head([[299980,9240000],[300020,9240000]])+Array.from({length:40},(_,i)=>row(299980.5+i,9240005.5,4.2,i)).join('\n'),'offset_cross.EDT');
let hh=Q.crossings(Q.group([m0,c0],'NS'),o);
assert.equal(m0.family,'NS');assert.equal(hh.length,1);
assert(Math.abs(hh[0].y-9240005.5)<1e-7);assert.equal(Q.evaluate(hh,o)[0].pts.length,4);
assert(Math.abs(Q.evaluate(hh,o)[0].delta-.2)<1e-6);
// Gap across crossing, near but no actual intersection, and vertex deduplication.
let gap=Q.parse(head([[300000,9239980],[300000,9240020]])+Array.from({length:41},(_,i)=>row(300000,9239980+i,4,i)).filter((_,i)=>i<23||i>29).join('\n'),'gap.EDT');
assert.equal(Q.crossings(Q.group([gap,c0],'NS'),o).length,0);
let near=Q.parse(head([[299980,9240000],[300020,9240000]])+Array.from({length:20},(_,i)=>row(299979+i,9240005.5,4.2,i)).join('\n'),'near.EDT');
assert.equal(Q.crossings(Q.group([m0,near],'NS'),o).length,0);
let vertex=Q.parse(head([[299980,9240000],[300020,9240000]])+Array.from({length:41},(_,i)=>row(299980+i,9240005,4.2,i)).join('\n'),'vertex.EDT');
let vh=Q.crossings(Q.group([m0,vertex],'NS'),o);assert.equal(vh.length,1);
let vr=Q.evaluate(vh,o)[0];assert.equal(vr.pts.length,4);assert.equal(new Set(vr.pts.map(p=>p.file+':'+p.row)).size,4);
// Each physical occupation gets its own line ID even if planned is shared.
let rep={...c0,name:'repeat.EDT'};assert.equal(Q.crossings(Q.group([m0,c0,rep],'NS'),o).length,2);
let timegap={...m0,t:new Uint32Array(m0.t)};for(let i=26;i<timegap.n;i++)timegap.t[i]+=10000;
assert.equal(Q.crossings(Q.group([timegap,c0],'NS'),o).length,0);
// Actual crossing exists but selected radius is too small.
assert.equal(Q.evaluate(hh,{...o,radius:.1})[0].status,'Sampel tidak cukup');
// User's five-sounding numerical example.
let s=Q.pooled([9.22,9.21,9.22,9.20,9.21]);
assert(Math.abs(s.mean-9.212)<1e-10);
assert(Math.abs(s.sd-0.00836660026534)<1e-10);
assert(Math.abs(s.se-0.00374165738677)<1e-10);
assert(Math.abs(s.ci95-0.00733364847887)<1e-10);
assert(Math.abs(res.value-res.ci95)<1e-12);
assert(Math.abs(res.u95-1.96*res.sdLocal)<1e-12);
assert.equal(Q.evaluate(hit,{...o,metric:'delta'})[0].value,Math.abs(res.delta));
assert.equal(Q.evaluate(hit,{...o,metric:'u95'})[0].value,res.u95);
let all=Q.evaluate(hit,{...o,perSide:null})[0];assert(all.pts.length>4);assert.equal(all.status,'Dalam batas');
assert.equal(all.id,res.id);assert.equal(new Set(all.pts.map(p=>p.file+':'+p.row)).size,all.pts.length);
assert(all.pts.every(p=>p.d<=5));
assert.equal(Q.evaluate(hit,{...o,radius:1,perSide:null})[0].status,'Dalam batas');
let actual=null;if(process.argv[2]){actual=Q.parse(fs.readFileSync(process.argv[2],'utf8'),'sample.EDT');assert.equal(actual.n,7215);assert.equal(actual.valid1,6714);assert.equal(actual.valid2,6970);assert.equal(actual.paired,6619);assert(Math.abs(actual.spacing-.454)<.02);}

// File-level anomaly screening is advisory only; it never edits or removes files.
const screen=Q.screenTracks([m0,c0,rep],'NS');
const sm=screen.items.find(x=>x.file===m0.name);
const sc=screen.items.find(x=>x.file===c0.name);
const sr=screen.items.find(x=>x.file===rep.name);
assert.equal(sm.status,'Normal');
assert.equal(sc.status,'Potensi duplikat');
assert(sr.duplicateWith.includes(c0.name));
assert(sc.duplicateWith.includes(rep.name));
let shortLine=Q.parse(head([[310000,9240000-2],[310000,9240000+2]])+
 Array.from({length:5},(_,i)=>row(310000,9239998+i*1,5,i)).join('\n'),'short.EDT');
let screenShort=Q.screenTracks([m0,shortLine],'NS').items.find(x=>x.file===shortLine.name);
assert(screenShort.reasons.some(x=>x.includes('lebih pendek')));
let diagonal=Q.parse(head([[320000,9240000],[320010,9240010]])+
 Array.from({length:11},(_,i)=>row(320000+i,9240000+i,5,i)).join('\n'),'diagonal_review.EDT');
let screenReview=Q.screenTracks([m0,c0,diagonal],'NS').items.find(x=>x.file===diagonal.name);
assert.equal(screenReview.detectedFamily,'Review');
assert.notEqual(screenReview.status,'Normal');

console.log(JSON.stringify({synthetic:{crossings:hit.length,selected:res.pts.map(p=>[p.side,p.x,p.y,p.z]),delta:res.delta,status:res.status},actual:actual?{n:actual.n,valid1:actual.valid1,valid2:actual.valid2,paired:actual.paired,family:actual.family,medianSpacing:actual.spacing}:null},null,2));
