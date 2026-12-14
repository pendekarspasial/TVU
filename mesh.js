
(function(g){
function tin(p,edge){
 // Bowyer-Watson, translated coordinates for UTM numerical stability.
 if(p.length<3)return [[],[],[]];const x0=p[0].x,y0=p[0].y;
 let a=p.map(q=>[q.x-x0,q.y-y0]),n=a.length,span=1;
 for(let q of a)span=Math.max(span,Math.abs(q[0]),Math.abs(q[1]));
 a.push([-32*span,-16*span],[32*span,-16*span],[0,32*span]);
 function tri(i,j,k){let A=a[i],B=a[j],C=a[k],bx=B[0]-A[0],by=B[1]-A[1],cx=C[0]-A[0],cy=C[1]-A[1],d=2*(bx*cy-by*cx);if(Math.abs(d)<1e-12)return null;
 let bb=bx*bx+by*by,cc=cx*cx+cy*cy,ux=(cy*bb-by*cc)/d,uy=(bx*cc-cx*bb)/d;return {i,j,k,x:A[0]+ux,y:A[1]+uy,r:ux*ux+uy*uy}}
 let ts=[tri(n,n+1,n+2)],done=[];
 let ids=Array.from({length:n},(_,i)=>i).sort((i,j)=>a[i][0]-a[j][0]||a[i][1]-a[j][1]);
 for(let id of ids){let P=a[id],keep=[],edges=new Map();for(let t of ts){let dx=P[0]-t.x,dy=P[1]-t.y;if(dx>0&&dx*dx>t.r+1e-8){done.push(t);continue}
 if(dx*dx+dy*dy<=t.r+Math.max(1e-8,t.r*1e-12)){for(let [i,j] of [[t.i,t.j],[t.j,t.k],[t.k,t.i]]){let key=i<j?i+','+j:j+','+i;if(edges.has(key))edges.delete(key);else edges.set(key,[i,j])}}else keep.push(t)}
 for(let [i,j] of edges.values()){let q=tri(i,j,id);if(q)keep.push(q)}ts=keep}
 let out=[[],[],[]],d=(i,j)=>Math.hypot(a[i][0]-a[j][0],a[i][1]-a[j][1]);
 for(let t of done.concat(ts)){let {i,j,k}=t;if(i>=n||j>=n||k>=n||Math.max(d(i,j),d(j,k),d(k,i))>edge)continue;out[0].push(i);out[1].push(j);out[2].push(k)}return out
}
g.makeTIN=tin
})(globalThis);
