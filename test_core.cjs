
const fs=require('fs'),assert=require('assert');require('./core.js');require('./mesh.js');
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
let hit=Q.crossings(Q.group([m,c],'NS'),60);assert.equal(hit.length,1);
let o={order:'Order 1a',radius:5,k:1,channel:1,fill:false,localAngle:45};let res=Q.evaluate(hit,o)[0];
assert.equal(res.pts.length,4);assert(Math.abs(res.delta-.1)<1e-6);assert.equal(res.status,'Dalam batas');assert(res.pts.every(p=>p.d<=5));
for(let p of res.pts){let f=p.file===m.name?m:c;assert.equal(p.x,f.x[p.i]);assert.equal(p.y,f.y[p.i]);assert.equal(p.z,f.z1[p.i]);assert.equal(p.row,f.row[p.i]);}
assert.equal(Q.evaluate(hit,{...o,radius:1})[0].status,'Tidak diuji');
assert.equal(Q.evaluate(hit,{...o,k:2})[0].pts.length,8);
assert.equal(Q.crossings(Q.group([m,c],'EW'),60).length,1);
let mesh=makeTIN([{x:300000,y:9240000},{x:300001,y:9240000},{x:300000,y:9240001},{x:300001,y:9240001}],2);assert.equal(mesh[0].length,2);
assert.equal(makeTIN([{x:0,y:0},{x:100,y:0},{x:0,y:100}],60)[0].length,0);
let actual=null;if(process.argv[2]){actual=Q.parse(fs.readFileSync(process.argv[2],'utf8'),'sample.EDT');assert.equal(actual.n,7215);assert.equal(actual.valid1,6714);assert.equal(actual.valid2,6970);assert.equal(actual.paired,6619);}
console.log(JSON.stringify({synthetic:{crossings:hit.length,selected:res.pts.map(p=>[p.side,p.x,p.y,p.z]),delta:res.delta,status:res.status,triangles:mesh[0].length},actual:actual?{n:actual.n,valid1:actual.valid1,valid2:actual.valid2,paired:actual.paired,family:actual.family,medianSpacing:actual.spacing}:null},null,2));
