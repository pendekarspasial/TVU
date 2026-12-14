
'use strict';
const $=id=>document.getElementById(id), Q=SBES;
const cfg={responsive:true,displaylogo:false,scrollZoom:true};
let files=[],groups=[],results=[],selected=null,page=0,lastOpt=null,dirty=true,trackScreen=null,selectedTrack=null,excludedTracks=new Set();
let eraseEnabled=false,eraseRows=new Map(),eraseWholeFiles=new Set(),pendingEraseRows=new Map(),pendingEraseConfirmed=new Set(),eraseBatches=[];
const colors={'Dalam batas':'#16834b','Di luar batas':'#c33439','Sampel tidak cukup':'#c48a2f'};
const fmt=(v,n=3)=>Number.isFinite(v)?v.toFixed(n):'—';
const count=v=>Number(v).toLocaleString('id-ID');
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const sleep=()=>new Promise(r=>setTimeout(r,0));
function table(head,rows){return '<table><thead><tr>'+head.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>'}
function tr(c){return '<tr>'+c.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>'}
function cards(id,a){$(id).innerHTML=a.map(([l,v])=>`<div class="card"><small>${esc(l)}</small><strong>${esc(v)}</strong></div>`).join('')}
function layout(title,extra={}){return {title:{text:title,font:{size:15}},margin:{l:75,r:20,t:48,b:55},paper_bgcolor:'#fff',plot_bgcolor:'#fff',font:{color:'#153448'},legend:{orientation:'h',y:1.04,x:0},xaxis:{title:'Easting (m)',tickformat:'.0f',gridcolor:'#e6edf1',automargin:true},yaxis:{title:'Northing (m)',tickformat:'.0f',gridcolor:'#e6edf1',scaleanchor:'x',scaleratio:1,automargin:true},...extra}}
function xyTrace(x,y,name,color,mode='markers',extra={}){return {type:'scattergl',x,y,name,mode,marker:{size:4,color},line:{color,width:1},hoverinfo:'skip',...extra}}
function plot(id,traces,lay){return Plotly.react($(id),traces,lay,cfg)}
function csv(name,head,rows){let cell=v=>{if(v==null||typeof v==='number'&&!Number.isFinite(v))return '';let s=String(v);if(typeof v==='string'&&/^[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};let blob=new Blob(['\ufeff',head.map(cell).join(',')+'\r\n',...rows.map(r=>r.map(cell).join(',')+'\r\n')],{type:'text/csv;charset=utf-8'});let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function roles(f){return f.family==='Review'?'Review':f.family===$('mainFamily').value?'Main':'Cross'}
function setDirty(){dirty=true;results=[];selected=null;lastOpt=null;trackScreen=null;selectedTrack=null;excludedTracks=new Set();eraseEnabled=false;eraseRows=new Map();eraseWholeFiles=new Set();pendingEraseRows=new Map();pendingEraseConfirmed=new Set();eraseBatches=[];['exportCross','exportPts','exportClass'].forEach(id=>$(id).disabled=true);$('run').disabled=true;$('crossID').innerHTML='<option value="">Hitung ulang</option>';$('summary').innerHTML='';$('resultTable').innerHTML='';$('pointTable').innerHTML='';$('detailInfo').textContent='Klasifikasi berubah. Terapkan lalu hitung ulang.';for(let id of ['resultMap','hist','scatter','detail','screenMap','trackDetail'])Plotly.purge($(id));$('trackSummary').innerHTML='';$('trackTable').innerHTML='';$('trackDetailInfo').textContent='Terapkan klasifikasi untuk menjalankan screening.';['exportTrackFlags','exportTrackAll','exportCandidateKML','exportCandidateCSV','exportExcludedList','exportExcludedCSV','exportCleanCSV','exportCleanXYZ','exportEraseLog','eraseConfirm','eraseUndo','eraseReset','eraseSelectAll','eraseClearChecks'].forEach(id=>{if($(id))$(id).disabled=true});if($('eraseToggle')){$('eraseToggle').disabled=true;$('eraseToggle').textContent='Aktifkan eraser';}if($('eraseTable'))$('eraseTable').innerHTML='';if($('eraseSummary'))$('eraseSummary').innerHTML='';$('calcStats').innerHTML='';$('runStatus').textContent='Terapkan klasifikasi sebelum menghitung.'}
$('mainFamily').onchange=()=>{if(files.length){setDirty();renderCatalog()}};
function renderCatalog(){let planMap=new Map();for(let g of groups)for(let f of g.files)planMap.set(f.name,g.id);$('catalog').innerHTML=table(['File EDT','Lajur ID','PTS (metadata)','Plan (metadata)','Aktual','Klasifikasi','Peran','N','Valid D1','Valid D2','Spasi median (m)','Catatan'],files.map((f,i)=>`<tr><td title="${esc(f.name)}">${esc(f.name)}</td><td>${esc(dirty?'—':planMap.get(f.name)||'—')}</td><td>${f.p.length}</td><td>${f.pf}</td><td>${f.af}</td><td><select data-i="${i}" aria-label="Klasifikasi file">${['NS','EW','Review'].map(s=>`<option ${f.family===s?'selected':''}>${s}</option>`).join('')}</select></td><td>${roles(f)}</td><td>${count(f.n)}</td><td>${count(f.valid1)}</td><td>${count(f.valid2)}</td><td>${fmt(f.spacing)}</td><td>${esc(f.note)}</td></tr>`));$('catalog').querySelectorAll('select').forEach(e=>e.onchange=()=>{files[+e.dataset.i].family=e.value;setDirty();renderCatalog()})}
function sourceSpacing(){let s=files.map(f=>f.spacing).filter(Number.isFinite);return Q.quant(s,.5)}

function screenFilePoints(f,max=250){
 let x=[],y=[],row=[],stride=Math.max(1,Math.ceil(f.n/max));
 for(let i=0;i<f.n;i+=stride)if(Number.isFinite(f.z1[i])||Number.isFinite(f.z2[i])){x.push(f.x[i]);y.push(f.y[i]);row.push(f.row[i])}
 return {x,y,row};
}

function screenFilePoints(f,max=250){
 let x=[],y=[],row=[],stride=Math.max(1,Math.ceil(f.n/max));
 for(let i=0;i<f.n;i+=stride)if(Number.isFinite(f.z1[i])||Number.isFinite(f.z2[i])){x.push(f.x[i]);y.push(f.y[i]);row.push(f.row[i])}
 return {x,y,row};
}
function sampledTrackXY(f,max=1000){
 const ids=[];
 for(let i=0;i<f.n;i++)if(Number.isFinite(f.x[i])&&Number.isFinite(f.y[i])&&(Number.isFinite(f.z1[i])||Number.isFinite(f.z2[i])))ids.push(i);
 if(!ids.length)return [];
 const stride=Math.max(1,Math.ceil(ids.length/max)),out=[];
 for(let j=0;j<ids.length;j+=stride){let i=ids[j];out.push([f.x[i],f.y[i]])}
 const last=ids[ids.length-1],p=out[out.length-1];
 if(!p||p[0]!==f.x[last]||p[1]!==f.y[last])out.push([f.x[last],f.y[last]]);
 return out;
}
function sampledTrackLine(f,max=1800){
 const ids=[];
 for(let i=0;i<f.n;i++)if(Number.isFinite(f.x[i])&&Number.isFinite(f.y[i])&&(Number.isFinite(f.z1[i])||Number.isFinite(f.z2[i])))ids.push(i);
 if(!ids.length)return {x:[],y:[],row:[]};
 const stride=Math.max(1,Math.ceil(ids.length/max)),take=[];
 for(let j=0;j<ids.length;j+=stride)take.push(ids[j]);
 const last=ids[ids.length-1];if(take[take.length-1]!==last)take.push(last);
 const baseGap=Math.max(4*(f.spacing||.5),3*(f.spacingP95||f.spacing||.5),.5);
 const x=[],y=[],row=[];let prev=-1;
 for(const i of take){
  if(prev>=0){
   const d=Math.hypot(f.x[i]-f.x[prev],f.y[i]-f.y[prev]);
   if(i-prev>stride*2.5||d>baseGap*Math.max(1,i-prev)*1.8){x.push(null);y.push(null);row.push(null)}
  }
  x.push(f.x[i]);y.push(f.y[i]);row.push(f.row[i]);prev=i;
 }
 return {x,y,row};
}
function bboxGap(a,b){
 const dx=Math.max(0,a.minX-b.maxX,b.minX-a.maxX);
 const dy=Math.max(0,a.minY-b.maxY,b.minY-a.maxY);
 return Math.hypot(dx,dy);
}
function nearestSampleDistance(a,b,cell){
 if(!a.length||!b.length)return Infinity;
 const grid=new Map(),c=Math.max(1,cell);
 for(const p of a){const k=Math.floor(p[0]/c)+','+Math.floor(p[1]/c);let q=grid.get(k);if(!q)grid.set(k,q=[]);q.push(p)}
 let best=Infinity;
 for(const p of b){
  const gx=Math.floor(p[0]/c),gy=Math.floor(p[1]/c);
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   const q=grid.get((gx+dx)+','+(gy+dy));if(!q)continue;
   for(const v of q){const d=Math.hypot(p[0]-v[0],p[1]-v[1]);if(d<best)best=d;if(best<.05)return best}
  }
 }
 return best;
}
function nearbyTracks(f,range){
 const selectedMetric=trackScreen?.items.find(m=>m.file===f.name);
 const base=sampledTrackXY(f,1200),out=[];
 if(!base.length)return out;
 const partnerNames=new Set([...(selectedMetric?.duplicateWith||[]),...(selectedMetric?.overlapWith||[])]);
 for(const other of files){
  if(other.name===f.name)continue;
  const m=trackScreen?.items.find(x=>x.file===other.name);
  const partner=partnerNames.has(other.name);
  if(m&&selectedMetric&&bboxGap(selectedMetric,m)>range&&!partner)continue;
  const pts=sampledTrackXY(other,600);if(!pts.length)continue;
  const d=nearestSampleDistance(base,pts,range);
  if(d<=range||partner)out.push({file:other,distance:d,role:roles(other),partner});
 }
 out.sort((a,b)=>a.distance-b.distance);
 return out.slice(0,40);
}
function trackTrace(f,color,label,width=1.4,showlegend=false){
 const p=sampledTrackLine(f,1800);
 return {type:'scattergl',mode:'lines+markers',name:label,x:p.x,y:p.y,customdata:p.row,
  line:{color,width},marker:{size:2.5,color,opacity:.8},
  opacity:.95,showlegend,hovertemplate:esc(f.name)+'<br>Row EDT %{customdata}<br>E %{x:.2f}<br>N %{y:.2f}<extra></extra>'};
}
function updateTrackControls(){
 const flagged=trackScreen?.items.filter(m=>m.candidate)||[];
 const marked=new Set([...excludedTracks,...eraseWholeFiles]).size;
 if(trackScreen)cards('trackSummary',[
  ['File EDT',count(trackScreen.items.length)],
  ['Masuk planned line',count(trackScreen.items.filter(m=>m.status==='Masuk planned line').length)],
  ['Di luar planned line',count(flagged.length)],
  ['Tidak dapat dinilai',count(trackScreen.items.filter(m=>m.status==='Planned line tidak tersedia'||m.status==='Tidak dapat dinilai').length)],
  ['File dengan PTS',count(trackScreen.planFileCount)],
  ['Segmen planned line',count(trackScreen.planSegmentCount)],
  ['Radius koridor',fmt(trackScreen.planRadius,1)+' m'],
  ['Dikonfirmasi dikeluarkan',count(marked)]
 ]);
 const hasFlagged=flagged.length>0,hasFiles=files.length>0,hasMarked=marked>0;
 for(const id of ['exportTrackFlags','exportTrackAll','exportCandidateKML','exportCandidateCSV'])$(id).disabled=!hasFiles||id==='exportTrackFlags'&&!hasFlagged||id==='exportCandidateKML'&&!hasFlagged||id==='exportCandidateCSV'&&!hasFlagged;
 $('exportExcludedList').disabled=!hasMarked;$('exportExcludedCSV').disabled=!hasMarked;
 $('exportCleanCSV').disabled=!hasFiles;$('exportCleanXYZ').disabled=!hasFiles;
 if($('exportEraseLog'))$('exportEraseLog').disabled=totalEraseRows(eraseRows)===0&&eraseWholeFiles.size===0&&excludedTracks.size===0;
 if($('eraseToggle'))$('eraseToggle').disabled=!hasFiles;
}

function plannedLineTrace(segments,name='Planned line (PTS EDT)',filter=null){
 const x=[],y=[];
 for(const s of segments||[]){
  if(filter&&!filter(s))continue;
  x.push(s.ax,s.bx,null);y.push(s.ay,s.by,null);
 }
 return {type:'scattergl',mode:'lines',name,x,y,line:{color:'#294b59',width:1.5,dash:'dash'},hoverinfo:'skip'};
}

function plannedBoundaryTraces(segments,radius){
 const leftX=[],leftY=[],rightX=[],rightY=[];
 for(const s of segments||[]){
  const nx=-(s.by-s.ay)/s.len,ny=(s.bx-s.ax)/s.len;
  leftX.push(s.ax+nx*radius,s.bx+nx*radius,null);
  leftY.push(s.ay+ny*radius,s.by+ny*radius,null);
  rightX.push(s.ax-nx*radius,s.bx-nx*radius,null);
  rightY.push(s.ay-ny*radius,s.by-ny*radius,null);
 }
 return [
  {type:'scattergl',mode:'lines',name:`Batas koridor +${fmt(radius,0)} m`,x:leftX,y:leftY,line:{color:'#b9cbd1',width:1,dash:'dot'},hoverinfo:'skip'},
  {type:'scattergl',mode:'lines',name:`Batas koridor −${fmt(radius,0)} m`,x:rightX,y:rightY,line:{color:'#b9cbd1',width:1,dash:'dot'},hoverinfo:'skip'}
 ];
}
function planSegmentsNear(metric,range){
 const segs=trackScreen?.planSegments||[],pad=Math.max(100,range),ranked=[];
 for(const s of segs){
  const box={minX:s.minX,maxX:s.maxX,minY:s.minY,maxY:s.maxY};
  const d=bboxGap(metric,box);
  if(d<=pad)ranked.push({s,d});
 }
 if(!ranked.length&&segs.length){
  for(const s of segs){
   const box={minX:s.minX,maxX:s.maxX,minY:s.minY,maxY:s.maxY};
   ranked.push({s,d:bboxGap(metric,box)});
  }
  ranked.sort((a,b)=>a.d-b.d);ranked.splice(8);
 }
 return ranked.map(v=>v.s);
}

function pointInPolygon(x,y,px,py){
 let inside=false,n=Math.min(px.length,py.length);
 for(let i=0,j=n-1;i<n;j=i++){
  const xi=px[i],yi=py[i],xj=px[j],yj=py[j];
  const crosses=((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi+1e-30)+xi);
  if(crosses)inside=!inside;
 }
 return inside;
}
function totalEraseRows(map){
 let n=0;for(const ids of map.values())n+=ids instanceof Set?ids.size:ids.length;return n;
}
function isPointRemoved(f,i){
 return excludedTracks.has(f.name)||eraseWholeFiles.has(f.name)||!!eraseRows.get(f.name)?.has(i);
}
function collectPolygonSoundings(poly){
 const px=poly?.x||[],py=poly?.y||[];
 if(Math.min(px.length,py.length)<3)return new Map();
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(let i=0;i<Math.min(px.length,py.length);i++){minX=Math.min(minX,px[i]);maxX=Math.max(maxX,px[i]);minY=Math.min(minY,py[i]);maxY=Math.max(maxY,py[i]);}
 const found=new Map();
 for(const f of files){
  if(excludedTracks.has(f.name)||eraseWholeFiles.has(f.name))continue;
  const ids=[];
  for(let i=0;i<f.n;i++){
   const x=f.x[i],y=f.y[i];
   if(!Number.isFinite(x)||!Number.isFinite(y)||x<minX||x>maxX||y<minY||y>maxY)continue;
   if(!Number.isFinite(f.z1[i])&&!Number.isFinite(f.z2[i]))continue;
   if(eraseRows.get(f.name)?.has(i))continue;
   if(pointInPolygon(x,y,px,py))ids.push(i);
  }
  if(ids.length)found.set(f.name,ids);
 }
 return found;
}
function renderErasePanel(){
 const pendingFiles=[...pendingEraseRows.keys()];
 const pendingN=totalEraseRows(pendingEraseRows);
 const committedRows=totalEraseRows(eraseRows);
 const committedFiles=eraseWholeFiles.size;
 const mode=$('eraseMode')?.value||'points';
 cards('eraseSummary',[
  ['File terdampak (seleksi)',count(pendingFiles.length)],
  ['Sounding dalam area',count(pendingN)],
  ['Sounding dihapus (terkonfirmasi)',count(committedRows)],
  ['EDT dikeluarkan utuh',count(committedFiles)]
 ]);
 const rows=pendingFiles.map(name=>{
  const f=files.find(v=>v.name===name),ids=pendingEraseRows.get(name)||[];
  const valid=f?f.n:0;
  const action=mode==='file'?`Seluruh EDT · ${count(valid)} record`:`Area lasso · ${count(ids.length)} sounding`;
  return `<tr><td><input type="checkbox" data-erase-confirm="${esc(name)}" ${pendingEraseConfirmed.has(name)?'checked':''}></td><td>${esc(name)}</td><td>${esc(roles(f||{family:'Review'}))}</td><td>${count(ids.length)}</td><td>${count(valid)}</td><td>${esc(action)}</td></tr>`;
 });
 $('eraseTable').innerHTML=rows.length?table(['Konfirmasi','File EDT','Peran','Sounding terpilih','Total record','Tindakan saat konfirmasi'],rows):'<div class="notice">Belum ada area yang dipilih. Aktifkan eraser, lalu gambar poligon mengelilingi bagian trackline yang ingin dikeluarkan.</div>';
 $('eraseTable').querySelectorAll('input[data-erase-confirm]').forEach(el=>el.addEventListener('change',()=>{
  if(el.checked)pendingEraseConfirmed.add(el.dataset.eraseConfirm);else pendingEraseConfirmed.delete(el.dataset.eraseConfirm);
  renderErasePanel();
 }));
 $('eraseConfirm').disabled=pendingEraseConfirmed.size===0;
 $('eraseUndo').disabled=eraseBatches.length===0;
 $('eraseReset').disabled=committedRows===0&&committedFiles===0;
 $('eraseSelectAll').disabled=pendingFiles.length===0;
 $('eraseClearChecks').disabled=pendingEraseConfirmed.size===0;
 $('exportEraseLog').disabled=committedRows===0&&committedFiles===0&&excludedTracks.size===0;
 $('eraseToggle').disabled=files.length===0;
 $('eraseToggle').textContent=eraseEnabled?'Matikan eraser':'Aktifkan eraser';
}
function eraseOverlayTraces(){
 const traces=[];
 const add=(map,name,color,size)=>{
  let x=[],y=[],custom=[];
  for(const [file,ids] of map){
   const f=files.find(v=>v.name===file);if(!f)continue;
   const arr=Array.from(ids),stride=Math.max(1,Math.ceil(arr.length/25000));
   for(let j=0;j<arr.length;j+=stride){
    const i=arr[j];x.push(f.x[i]);y.push(f.y[i]);custom.push([file,f.row[i]]);
   }
  }
  if(x.length)traces.push({type:'scattergl',mode:'markers',name,x,y,customdata:custom,marker:{size,color,opacity:.95,line:{width:.5,color:'#fff'}},hovertemplate:'%{customdata[0]}<br>Row EDT %{customdata[1]}<br>E %{x:.2f}<br>N %{y:.2f}<extra></extra>'});
 };
 add(eraseRows,'Sudah dikonfirmasi erase','#d12e36',5);
 add(pendingEraseRows,'Pratinjau area erase','#f0a51a',6);
 if(eraseWholeFiles.size){
  const map=new Map();
  for(const name of eraseWholeFiles){const f=files.find(v=>v.name===name);if(!f)continue;const ids=[];for(let i=0;i<f.n;i++)if(Number.isFinite(f.x[i])&&Number.isFinite(f.y[i])&&(Number.isFinite(f.z1[i])||Number.isFinite(f.z2[i])))ids.push(i);map.set(name,ids)}
  add(map,'EDT dikeluarkan utuh','#9d2530',4);
 }
 return traces;
}
function handleErasePolygon(ev){
 if(!eraseEnabled)return;
 const poly=ev?.lassoPoints;
 if(!poly||!poly.x||!poly.y||Math.min(poly.x.length,poly.y.length)<3){
  $('eraseStatus').textContent='Poligon tidak terbaca. Coba gambar ulang dengan tool lasso.';
  return;
 }
 pendingEraseRows=collectPolygonSoundings(poly);
 pendingEraseConfirmed=new Set();
 const n=totalEraseRows(pendingEraseRows),nf=pendingEraseRows.size;
 $('eraseStatus').textContent=n?`Pratinjau: ${count(n)} sounding pada ${count(nf)} file EDT. Centang file yang akan diproses, lalu konfirmasi.`:'Tidak ada sounding valid di dalam area. Perbesar atau gambar ulang poligon.';
 renderErasePanel();
 renderTrackScreen();
}
function confirmErase(){
 const mode=$('eraseMode').value,batch={mode,rows:new Map(),files:[]};
 for(const name of pendingEraseConfirmed){
  if(mode==='file'){
   if(!eraseWholeFiles.has(name)){eraseWholeFiles.add(name);batch.files.push(name)}
  }else{
   const ids=pendingEraseRows.get(name)||[],target=eraseRows.get(name)||new Set(),added=[];
   for(const i of ids)if(!target.has(i)){target.add(i);added.push(i)}
   if(added.length){eraseRows.set(name,target);batch.rows.set(name,added)}
  }
 }
 if(batch.files.length||batch.rows.size)eraseBatches.push(batch);
 const n=totalEraseRows(batch.rows),nf=batch.files.length;
 $('eraseStatus').textContent=`Erase dikonfirmasi: ${count(n)} sounding pada ${count(batch.rows.size)} file dan ${count(nf)} file EDT utuh. File sumber tidak diubah.`;
 pendingEraseRows=new Map();pendingEraseConfirmed=new Set();
 renderErasePanel();updateTrackControls();renderTrackScreen();
}
function undoErase(){
 const b=eraseBatches.pop();if(!b)return;
 for(const name of b.files)eraseWholeFiles.delete(name);
 for(const [name,ids] of b.rows){
  const set=eraseRows.get(name);if(!set)continue;
  for(const i of ids)set.delete(i);
  if(!set.size)eraseRows.delete(name);
 }
 $('eraseStatus').textContent='Keputusan erase terakhir dibatalkan.';
 renderErasePanel();updateTrackControls();renderTrackScreen();
}
function resetErase(){
 if(!confirm('Batalkan seluruh keputusan eraser? Pengecualian file dari tabel screening tidak berubah.'))return;
 eraseRows=new Map();eraseWholeFiles=new Set();pendingEraseRows=new Map();pendingEraseConfirmed=new Set();eraseBatches=[];
 $('eraseStatus').textContent='Seluruh keputusan eraser dibatalkan.';
 renderErasePanel();updateTrackControls();renderTrackScreen();
}
function exportEraseLog(){
 const rows=[];
 for(const f of files){
  const whole=eraseWholeFiles.has(f.name)||excludedTracks.has(f.name),ids=whole?Array.from({length:f.n},(_,i)=>i):(eraseRows.get(f.name)?[...eraseRows.get(f.name)]:[]);
  for(const i of ids){
   if(!Number.isFinite(f.z1[i])&&!Number.isFinite(f.z2[i]))continue;
   rows.push([f.name,f.row[i],Q.timeText(f.t[i]),f.x[i],f.y[i],f.z1[i],f.z2[i],roles(f),whole?'Seluruh EDT':'Sounding dalam area lasso']);
  }
 }
 csv('SBES_log_erase.csv',['File EDT','EDT physical row','Waktu','Easting (m)','Northing (m)','Depth 1 (m)','Depth 2 (m)','Peran','Tindakan'],rows);
}
function renderTrackScreen(){
 if(!trackScreen)return;
 const items=trackScreen.items,flagged=items.filter(m=>m.candidate);
 const groups=[
  {name:'Main · masuk planned line',color:'#8799a7',test:m=>m.status==='Masuk planned line'&&m.role==='Main'},
  {name:'Cross · masuk planned line',color:'#28a6b7',test:m=>m.status==='Masuk planned line'&&m.role==='Cross'},
  {name:'Review · masuk planned line',color:'#7185b5',test:m=>m.status==='Masuk planned line'&&m.role==='Review'},
  {name:'Di luar planned line',color:'#d28b25',test:m=>m.candidate},
  {name:'Tidak dapat dinilai',color:'#aeb9c1',test:m=>m.status!=='Masuk planned line'&&!m.candidate}
 ];
 const byName=new Map(items.map(m=>[m.file,m]));
 const traces=groups.map(g=>{
  let x=[],y=[],custom=[];
  for(const f of files){
   const m=byName.get(f.name);if(!m||!g.test(m))continue;
   const p=screenFilePoints(f,220);
   for(let i=0;i<p.x.length;i++){x.push(p.x[i]);y.push(p.y[i]);custom.push(f.name)}
  }
  return {type:'scattergl',mode:'markers',name:g.name,x,y,customdata:custom,marker:{size:3,color:g.color,opacity:.82},hovertemplate:'%{customdata}<br>E %{x:.2f}<br>N %{y:.2f}<extra></extra>'};
 });
 const plan=plannedLineTrace(trackScreen.planSegments);
 plan.showlegend=true;
 const mapTraces=trackScreen.planSegmentCount?[...plannedBoundaryTraces(trackScreen.planSegments,trackScreen.planRadius),plan,...traces,...eraseOverlayTraces()]:[...traces,...eraseOverlayTraces()];
 plot('screenMap',mapTraces,layout('Screening trackline aktual · planned line · eraser',{margin:{l:85,r:20,t:65,b:55},dragmode:eraseEnabled?'lasso':'pan',uirevision:'screen-map'}))
 .then(()=>{
  $('screenMap').removeAllListeners('plotly_click');
  $('screenMap').removeAllListeners('plotly_selected');
  $('screenMap').on('plotly_click',e=>{let name=e.points?.[0]?.customdata;if(typeof name==='string')chooseTrack(name,true)});
  $('screenMap').on('plotly_selected',handleErasePolygon);
 });
 const rows=flagged.sort((a,b)=>a.planCoverage-b.planCoverage)
 .map(m=>`<tr class="click" data-file="${esc(m.file)}"><td><input type="checkbox" data-exclude="${esc(m.file)}" aria-label="Konfirmasi keluarkan ${esc(m.file)}" ${excludedTracks.has(m.file)?'checked':''}></td><td>${esc(m.file)}</td><td style="color:#a36b16"><b>${esc(m.status)}</b></td><td>${esc(m.role)}</td><td>${count(m.validN)}</td><td>${fmt(m.planCoverage*100,1)}%</td><td>${fmt(m.planP50,1)}</td><td>${fmt(m.planP95,1)}${m.planP95>=m.planMaxSearch?' (≥)':''}</td><td>${fmt(m.planLongestRun,1)}</td><td>${esc(m.reason)}</td></tr>`);
 $('trackTable').innerHTML=flagged.length?table(['Keluarkan?','File EDT / path','Status','Peran','N valid','Coverage koridor (%)','P50 jarak rencana (m)','P95 jarak rencana (m)','Segmen terpanjang dalam koridor (m)','Alasan ditandai'],rows):'<div class="notice">Tidak ada file yang terindikasi benar-benar berada di luar planned line. Penyimpangan lokal beberapa meter tidak otomatis ditandai selama lintasan masih memiliki segmen yang mengikuti koridor rencana. Tetap periksa hasil peta sebelum menetapkan dataset akhir.</div>';
 $('trackTable').querySelectorAll('tr[data-file]').forEach(e=>e.addEventListener('click',()=>chooseTrack(e.dataset.file,true)));
 $('trackTable').querySelectorAll('input[data-exclude]').forEach(e=>{
  e.addEventListener('click',ev=>ev.stopPropagation());
  e.addEventListener('change',ev=>{
   ev.stopPropagation();if(e.checked)excludedTracks.add(e.dataset.exclude);else excludedTracks.delete(e.dataset.exclude);
   updateTrackControls();
   if(selectedTrack===e.dataset.exclude)chooseTrack(selectedTrack,false);
  });
 });
 updateTrackControls();
 renderErasePanel();
 if(!selectedTrack||!items.some(m=>m.file===selectedTrack))selectedTrack=flagged[0]?.file||items[0]?.file||null;
 if(selectedTrack)chooseTrack(selectedTrack,false);
 else{$('trackDetailInfo').textContent='Pilih data EDT untuk memulai screening.';Plotly.purge($('trackDetail'))}
}
function chooseTrack(name,scroll){
 selectedTrack=name;
 const f=files.find(x=>x.name===name),m=trackScreen?.items.find(x=>x.file===name);
 if(!f||!m)return;
 const rawRange=Number($('contextRadius')?.value)||50,range=Math.max(5,Math.min(1000,rawRange));
 const neighbors=nearbyTracks(f,range);
 const traces=[],shownRoles=new Set();
 const nearbyPlans=planSegmentsNear(m,range);
 if(nearbyPlans.length)traces.push(...plannedBoundaryTraces(nearbyPlans,m.planRadius),plannedLineTrace(nearbyPlans,'Planned line sekitar'));
 for(const n of neighbors){
  const color=n.role==='Main'?'#7f909d':n.role==='Cross'?'#32a9bd':'#8a83b5';
  const label=n.role==='Main'?'Main sekitar':n.role==='Cross'?'Cross sekitar':'Review sekitar';
  traces.push(trackTrace(n.file,color,label,1.2,!shownRoles.has(n.role)));shownRoles.add(n.role);
 }
 const selectedColor=m.candidate?'#d28b25':'#f0bd18';
 traces.push(trackTrace(f,selectedColor,'File terpilih · '+f.name,3,true));
 const neighborList=neighbors.slice(0,18).map(n=>`${esc(n.file.name)} (${Number.isFinite(n.distance)?fmt(n.distance,1)+' m':'terkait'})`).join('<br>');
 const marked=excludedTracks.has(name);
 const statusColor=m.candidate?'#b87918':m.status==='Masuk planned line'?'#16834b':'#71808b';
 $('trackDetailInfo').innerHTML=`<b>${esc(m.file)}</b> · <span style="font-weight:700;color:${statusColor}">${esc(m.status)}</span><br>Peran aktual: ${esc(m.role)} · Orientasi: ${esc(m.detectedFamily||'Review')} · Record: ${count(m.n)} · Sounding valid: ${count(m.validN)}<br><b>Evaluasi planned line:</b> radius ${fmt(m.planRadius,1)} m · coverage ${fmt(m.planCoverage*100,1)}% (${count(m.planMatchedN)} dari ${count(m.planSampleN)} sampel) · P50 jarak ${fmt(m.planP50,1)} m · P95 jarak ${fmt(m.planP95,1)} m · segmen terpanjang dalam koridor ${fmt(m.planLongestRun,1)} m.<br>Panjang lintasan aktual: ${fmt(m.pathLength,1)} m · Planned segments dalam proyek: ${count(trackScreen.planSegmentCount)}.<br><b>Garis putus-putus:</b> planned line dari metadata PTS EDT. <b>File kandidat:</b> ${m.candidate?'terindikasi tidak mengikuti planned line':'masih memiliki segmen yang mengikuti planned line'}.<br><b>Jalur aktual sekitar:</b> ${neighbors.length} file ditampilkan (maks. 40) dalam jangkauan ${fmt(range,1)} m. File terpilih ditampilkan kuning/oranye; Main sekitar abu-abu; Cross sekitar toska; Review sekitar ungu.<br><b>File di sekitar:</b><br>${neighborList||'Tidak ditemukan jalur aktual lain dalam jangkauan ini.'}<br><b>Keputusan:</b> ${marked?'Dikonfirmasi untuk dikeluarkan dari dataset ekspor bersih.':'Belum dikonfirmasi; file tetap dipertahankan.'}<br><span class="hint">Sounding dan koordinat asli tidak diubah. Centang pada tabel hanya mengatur pengecualian saat ekspor.</span>`;
 plot('trackDetail',traces,layout('Konteks spasial · aktual terhadap planned line',{margin:{l:85,r:20,t:60,b:55}}));
 if(scroll)$('trackDetailInfo').scrollIntoView({behavior:'smooth',block:'center'});
}
$('contextRadius').onchange=()=>{if(selectedTrack)chooseTrack(selectedTrack,false)};
$('eraseToggle').onclick=()=>{
 eraseEnabled=!eraseEnabled;
 $('eraseToggle').textContent=eraseEnabled?'Matikan eraser':'Aktifkan eraser';
 $('eraseStatus').textContent=eraseEnabled?'Eraser aktif: gambar poligon bebas pada peta untuk memilih sounding atau file EDT.':'Eraser nonaktif. Peta kembali ke mode pan/zoom.';
 if($('screenMap').data)Plotly.relayout($('screenMap'),{dragmode:eraseEnabled?'lasso':'pan'});
};
$('eraseMode').onchange=()=>{
 pendingEraseConfirmed=new Set();
 $('eraseStatus').textContent=$('eraseMode').value==='file'?'Mode seluruh file: file EDT yang tersentuh poligon akan dikeluarkan utuh setelah dicentang dan dikonfirmasi.':'Mode area: hanya sounding di dalam poligon yang dikeluarkan; bagian lain dari file tetap dipertahankan.';
 renderErasePanel();
};
$('eraseSelectAll').onclick=()=>{pendingEraseConfirmed=new Set(pendingEraseRows.keys());renderErasePanel()};
$('eraseClearChecks').onclick=()=>{pendingEraseConfirmed.clear();renderErasePanel()};
$('eraseConfirm').onclick=confirmErase;
$('eraseUndo').onclick=undoErase;
$('eraseReset').onclick=resetErase;
$('exportEraseLog').onclick=exportEraseLog;
$('planRadius').onchange=()=>{
 if(!files.length||dirty)return;
 const r=Number($('planRadius').value);
 if(!(r>0&&r<=50)){alert('Radius koridor planned line harus lebih dari 0 dan maksimal 50 m.');$('planRadius').value=trackScreen?.planRadius||10;return}
 excludedTracks.clear();selectedTrack=null;
 trackScreen=Q.screenTracks(files,$('mainFamily').value,r);
 renderTrackScreen();
};
function apply(){setDirty();groups=Q.group(files,$('mainFamily').value);dirty=false;renderCatalog();let p={Main:{x:[],y:[]},Cross:{x:[],y:[]},Review:{x:[],y:[]}};let total=files.reduce((s,f)=>s+f.n,0),stride=Math.max(1,Math.ceil(total/140000));for(let f of files){let q=p[roles(f)];for(let i=0;i<f.n;i+=stride)if(Number.isFinite(f.z1[i])||Number.isFinite(f.z2[i])){q.x.push(f.x[i]);q.y.push(f.y[i])}}
 plot('overview',[...Object.entries(p).map(([k,v])=>xyTrace(v.x,v.y,k,{Main:'#8193a2',Cross:'#23a4b4',Review:'#d99a43'}[k]))],layout('Lajur aktual (preview sampling)'));
 trackScreen=Q.screenTracks(files,$('mainFamily').value,Number($('planRadius').value)||10);renderTrackScreen();$('run').disabled=!groups.some(g=>g.role==='M')||!groups.some(g=>g.role==='C');$('exportClass').disabled=false;$('runStatus').textContent=`${groups.filter(g=>g.role==='M').length} main file · ${groups.filter(g=>g.role==='C').length} cross file · ${files.filter(f=>f.family==='Review').length} review file`;cards('inputStats',[['File EDT',count(files.length)],['Record XY',count(total)],['Median spasi sounding',fmt(sourceSpacing(),3)+' m'],['Kedua kanal valid',count(files.reduce((s,f)=>s+f.paired,0))]]);}
$('apply').onclick=apply;
$('load').onclick=async()=>{let input=[...$('folder').files,...$('files').files];if(!input.length){$('progress').textContent='Pilih data dahulu.';return}setDirty();files=[];groups=[];$('load').disabled=true;$('apply').disabled=true;let issues=[],seen=new Set(),n=0;
 const ingest=(name,txt)=>{if(seen.has(name)){issues.push(name+': duplicate path skipped');return}seen.add(name);try{files.push(Q.parse(txt,name))}catch(e){issues.push(name+': '+e.message)}};
 try{for(let f of input){if(/\.edt$/i.test(f.name)){ingest(f.webkitRelativePath||f.name,await f.text());n++}else if(/\.zip$/i.test(f.name)){let z=await JSZip.loadAsync(f);let entries=Object.values(z.files).filter(e=>!e.dir&&/\.edt$/i.test(e.name)).sort((a,b)=>a.name.localeCompare(b.name));for(let e of entries){ingest(f.name+'/'+e.name,await e.async('string'));n++;if(n%5===0){$('progress').textContent=`Membaca ${n} EDT...`;await sleep()}}}if(n%5===0){$('progress').textContent=`Membaca ${n} EDT...`;await sleep()}}
 files.sort((a,b)=>a.name.localeCompare(b.name));
 let auto=sourceSpacing();
 if(Number.isFinite(auto)&&auto>0){let r=Math.max(.05,Math.round(auto*100)/100);$('radius').value=r;$('radiusHint').textContent=`Default otomatis: ${fmt(auto,3)} m (median jarak sounding aktual dari seluruh file EDT). Radius dapat diubah bila diperlukan.`}
 else{$('radius').value=1;$('radiusHint').textContent='Spasi sounding tidak dapat diestimasi dari data; radius awal 1,00 m. Silakan periksa data.'}
 $('errors').textContent=issues.join('\n')||'Tidak ada error parser.';$('progress').textContent=`${files.length} file berhasil · ${issues.length} peringatan/error. Spasi dihitung dari seluruh pasangan record sounding valid yang berurutan.`;if(files.length){$('apply').disabled=false;apply()}else{renderCatalog();Plotly.purge($('overview'));$('inputStats').innerHTML=''}
 }catch(e){$('progress').textContent='Gagal: '+e.message;$('errors').textContent=issues.join('\n');if(files.length){$('apply').disabled=false;renderCatalog()}}finally{$('load').disabled=false}};
$('orders').innerHTML=table(['Survey order','a (m)','b'],Object.entries(Q.orders).map(([o,[a,b]])=>tr([o,a,b])));
function options(){let ps=$('perSide').value;let opt={order:$('order').value,radius:+$('radius').value,perSide:ps==='all'?null:+ps,metric:$('metric').value,channel:+$('channel').value};if(!(opt.radius>0&&opt.radius<=100&&(opt.perSide===null||Number.isInteger(opt.perSide)&&opt.perSide>=1&&opt.perSide<=5)))throw Error('Radius atau jumlah sounding per sisi tidak valid');return opt}
$('run').onclick=async()=>{if(dirty)return;try{let opt=options();$('run').disabled=true;$('runStatus').textContent='Mencari perpotongan segmen aktual...';await sleep();let hits=Q.crossings(groups,opt);results=[];for(let i=0;i<hits.length;i+=40){results.push(...Q.evaluate(hits.slice(i,i+40),opt));$('runStatus').textContent=`Evaluasi ${Math.min(i+40,hits.length)} / ${hits.length} crossing`;await sleep()}lastOpt=opt;page=0;renderResults();$('runStatus').textContent=`Selesai · ${count(results.length)} crossing aktual. Parameter: ${opt.order}, r=${opt.radius} m, ${opt.perSide===null?'semua sounding dalam radius':'maks. '+opt.perSide+' per sisi'}, D${opt.channel}, ${metricName(opt.metric)}.`; }catch(e){$('runStatus').textContent='Gagal: '+e.message}finally{$('run').disabled=false}};
const metricName=m=>({ci95:'1,96 SE (CI rata-rata)',u95:'1,96 SD (sebaran lokal)',delta:'|Mean Cross − Mean Main|'})[m];
function renderResults(){let tested=results.filter(r=>Number.isFinite(r.value)),ok=tested.filter(r=>r.status==='Dalam batas').length,s=Q.stats(tested.map(r=>r.delta)),v=Q.stats(tested.map(r=>r.value));cards('summary',[['Crossing geometris',count(results.length)],['Crossing dihitung',count(s.n)],['Sampel tidak cukup',count(results.length-s.n)],['Dalam batas',count(ok)],['Di luar batas',count(s.n-ok)],['Dalam batas (%)',fmt(s.n?ok/s.n*100:NaN,2)],['Rata-rata '+metricName(lastOpt.metric)+' (m)',fmt(v.bias,4)],['P95 indikator (m)',fmt(v.p95,4)],['Bias ΔZ (m)',fmt(s.bias,4)],['SD ΔZ (m)',fmt(s.sd,4)],['RMSE ΔZ (m)',fmt(s.rmse,4)],['MAE ΔZ (m)',fmt(s.mae,4)],['P95 |ΔZ| (m)',fmt(s.p95,4)]]);
 let bg={M:{x:[],y:[]},C:{x:[],y:[]}},stride=Math.max(1,Math.ceil(files.reduce((s,f)=>s+f.n,0)/140000));for(let g of groups){let v=bg[g.role],f=g.f;for(let i=0;i<f.n;i+=stride)if(Number.isFinite(f.z1[i])||Number.isFinite(f.z2[i])){v.x.push(f.x[i]);v.y.push(f.y[i])}}
 let tt=[xyTrace(bg.M.x,bg.M.y,'Main aktual (preview)','#b5c1c9'),xyTrace(bg.C.x,bg.C.y,'Cross aktual (preview)','#84c7d2')];for(let state of Object.keys(colors)){let rr=results.filter(r=>r.status===state);tt.push(xyTrace(rr.map(r=>r.x),rr.map(r=>r.y),state,colors[state],'markers',{marker:{color:colors[state],size:7,symbol:'circle-open',line:{width:1}},customdata:rr.map(r=>r.id),hoverinfo:undefined,hovertemplate:'%{customdata}<br>Pusat aktual (bukan sounding)<extra></extra>'}))}
 plot('resultMap',tt,layout('Lokasi pusat crossing (simbol geometris, bukan sounding)')).then(()=>{$('resultMap').removeAllListeners('plotly_click');$('resultMap').on('plotly_click',e=>{let id=e.points[0].customdata;if(id)choose(id,true)})});
 plot('hist',[{type:'histogram',x:tested.map(r=>r.value),marker:{color:'#087f86'},name:metricName(lastOpt.metric)}],layout('Histogram indikator per crossing',{xaxis:{title:metricName(lastOpt.metric)+' (m)'},yaxis:{title:'Jumlah crossing'}}));
 let [a,b]=Q.orders[lastOpt.order],max=tested.reduce((v,r)=>Math.max(v,Math.abs(r.meanDepth)),1),dd=Array.from({length:101},(_,i)=>max*i/100);plot('scatter',[{type:'scattergl',mode:'markers',name:metricName(lastOpt.metric),x:tested.map(r=>Math.abs(r.meanDepth)),y:tested.map(r=>r.value),marker:{size:5,color:tested.map(r=>colors[r.status])},text:tested.map(r=>r.id)},{type:'scatter',mode:'lines',name:lastOpt.order,x:dd,y:dd.map(d=>Math.hypot(a,b*d)),line:{color:'#d19535'}}],layout('Indikator terhadap batas numerik IHO',{xaxis:{title:'Kedalaman representatif (m)'},yaxis:{title:metricName(lastOpt.metric)+' (m)'}}));
 $('crossID').innerHTML=results.length?results.map(r=>`<option value="${r.id}">${r.id} · ${r.status}</option>`).join(''):'<option value="">Tidak ada crossing</option>';['exportCross','exportPts'].forEach(id=>$(id).disabled=!results.length);renderTable();if(results.length)choose((results.find(r=>r.status==='Di luar batas')||results.find(r=>Number.isFinite(r.delta))||results[0]).id,false);else{selected=null;Plotly.purge($('detail'));$('pointTable').innerHTML='';$('calcStats').innerHTML='';$('detailInfo').textContent='Tidak ada perpotongan segmen aktual antara kelompok Main dan Cross.'}}
function filtered(){let s=$('search').value.toLowerCase(),f=$('filter').value;return results.filter(r=>(!f||r.status===f)&&(!s||[r.id,r.mainFile,r.crossFile].join(' ').toLowerCase().includes(s)))}
function renderTable(){let r=filtered(),pages=Math.max(1,Math.ceil(r.length/100));page=Math.max(0,Math.min(page,pages-1));$('page').textContent=`${page+1}/${pages} · ${count(r.length)} crossing`;let a=r.slice(page*100,(page+1)*100);$('resultTable').innerHTML=table(['TVU ID','Status','Easting','Northing','N total','N main','N cross','Mean gabungan (m)','SD (m)','SE (m)','1,96 SE (m)','1,96 SD (m)','ΔZ (m)','Indikator (m)','Batas IHO (m)'],a.map(x=>`<tr class="click" data-id="${x.id}"><td><b>${x.id}</b></td><td style="color:${colors[x.status]}">${x.status}</td>${[fmt(x.x,2),fmt(x.y,2),x.pts.length,x.nMain,x.nCross,fmt(x.meanDepth,4),fmt(x.sdLocal,4),fmt(x.se,4),fmt(x.ci95,4),fmt(x.u95,4),fmt(x.delta,4),fmt(x.value,4),fmt(x.limit,4)].map(v=>'<td>'+esc(v)+'</td>').join('')}</tr>`));$('resultTable').querySelectorAll('[data-id]').forEach(e=>e.onclick=()=>choose(e.dataset.id,true));$('prev').disabled=page===0;$('next').disabled=page===pages-1}
$('prev').onclick=()=>{page--;renderTable()};$('next').onclick=()=>{page++;renderTable()};$('search').oninput=$('filter').onchange=()=>{page=0;renderTable()};
function choose(id,scroll){selected=results.find(r=>r.id===id)||null;if(!selected)return;$('crossID').value=id;detail();if(scroll)$('crossID').scrollIntoView({behavior:'smooth',block:'center'})}
$('crossID').onchange=()=>choose($('crossID').value,false);$('viewRadius').onchange=detail;
function detail(){let h=selected;if(!h||!lastOpt)return;let vr=Math.max(lastOpt.radius*2.5,+$('viewRadius').value||2.5),traces=[];
 for(let [g,col,label] of [[h.m,'#8395a4','Main'],[h.c,'#3cacc0','Cross']]){let x=[],y=[],text=[];for(let f of g.files)for(let i=0;i<f.n;i++){if(Math.abs(f.x[i]-h.x)>vr||Math.abs(f.y[i]-h.y)>vr)continue;let z=lastOpt.channel===1?f.z1[i]:f.z2[i];if(!Number.isFinite(z))continue;x.push(f.x[i]);y.push(f.y[i]);text.push(`${esc(f.name)} · row ${f.row[i]} · Z ${fmt(z)}`)}traces.push(xyTrace(x,y,label+' aktual (semua titik dalam jendela)',col,'markers',{marker:{size:5,color:col,opacity:.65},text,hoverinfo:undefined,hovertemplate:'%{text}<br>E %{x:.2f}<br>N %{y:.2f}<extra></extra>'}));let i=g.role==='M'?h.mEdge:h.cEdge,f=g.f;traces.push(xyTrace([f.x[i],f.x[i+1]],[f.y[i],f.y[i+1]],label+' segmen aktual',col,'lines',{line:{color:col,width:2}}))}

 let r=lastOpt.radius;traces.push(xyTrace([h.x],[h.y],'Pusat aktual (bukan sounding)','#111','markers',{marker:{size:13,color:'#111',symbol:'x'},hoverinfo:'text',text:['Perpotongan dua segmen aktual (tanpa Z)']}));
 for(let role of ['M','C']){let pp=h.pts.filter(p=>p.side.startsWith(role));traces.push(xyTrace(pp.map(p=>p.x),pp.map(p=>p.y),role+' sounding dipakai',role==='M'?'#1769a4':'#d05231','markers+text',{marker:{size:12,color:role==='M'?'#1769a4':'#d05231',line:{width:1,color:'white'}},text:pp.map(p=>p.side+' '+fmt(p.z,2)+'m'),textposition:'top center',hoverinfo:undefined,customdata:pp.map(p=>[esc(p.file),p.row,fmt(p.d),p.source]),hovertemplate:'%{text}<br>%{customdata[0]}<br>Row %{customdata[1]}<br>Radius %{customdata[2]} m<br>Source D%{customdata[3]}<extra></extra>'}))}
 plot('detail',traces,layout(h.id+' · sounding asli', {margin:{l:95,r:25,t:110,b:55},legend:{orientation:'h',y:1.14,x:0},xaxis:{constrain:'domain',title:'Easting (m)',range:[h.x-vr,h.x+vr],tickformat:'.2f'},yaxis:{constrain:'domain',title:'Northing (m)',range:[h.y-vr,h.y+vr],scaleanchor:'x',scaleratio:1,tickformat:'.2f'},shapes:[{type:'circle',xref:'x',yref:'y',x0:h.x-r,x1:h.x+r,y0:h.y-r,y1:h.y+r,line:{color:'#a87625',dash:'dot',width:2},fillcolor:'rgba(213,177,81,.08)'}]}));
 let sideCounts=`M− ${h.nMminus}, M+ ${h.nMplus}, C− ${h.nCminus}, C+ ${h.nCplus}`;
 let why=h.status==='Sampel tidak cukup'?'<br>Crossing geometris terdeteksi, tetapi radius belum mencakup sounding valid dari kedua lajur. Perbesar radius bila sesuai dengan jarak sounding aktual.':'';
 $('detailInfo').innerHTML=`<b>${h.id} · <span style="color:${colors[h.status]}">${h.status}</span></b> · radius ${r} m · D${lastOpt.channel}<br>Main: ${esc(h.mainFile||'—')}<br>Cross: ${esc(h.crossFile||'—')}<br>Mean main ${fmt(h.zm)} m · mean cross ${fmt(h.zc)} m · ΔZ ${fmt(h.delta)} m · ${metricName(lastOpt.metric)} = ${fmt(h.value,6)} m · batas ${fmt(h.limit,6)} m (screening numerik, bukan sertifikasi).<br>Jumlah sounding per sisi: ${sideCounts}.${why}`;
 cards('calcStats',[['n gabungan',count(h.pts.length)],['n main / cross',h.nMain+' / '+h.nCross],['Mean (m)',fmt(h.meanDepth,6)],['Σ kuadrat selisih (m²)',fmt(h.sumsq,8)],['SD sampel (m)',fmt(h.sdLocal,6)],['SE (m)',fmt(h.se,6)],['CI 95% · 1,96 SE (m)',fmt(h.ci95,6)],['Batas bawah CI (m)',fmt(h.meanDepth-h.ci95,6)],['Batas atas CI (m)',fmt(h.meanDepth+h.ci95,6)],['1,96 SD (m)',fmt(h.u95,6)]]);
 $('pointTable').innerHTML=table(['Sisi','File sumber','Row fisik EDT','Waktu','Easting','Northing','Depth 1','Depth 2','Z dipakai','Sumber kanal','Jarak pusat (m)','D2 − D1 (m)','Z − mean (m)','(Z − mean)² (m²)'],h.pts.map(p=>tr([p.side,p.file,p.row,Q.timeText(p.time),fmt(p.x,2),fmt(p.y,2),fmt(p.z1),fmt(p.z2),fmt(p.z),p.source,fmt(p.d),fmt(p.z2-p.z1),fmt(p.z-h.meanDepth,6),fmt((p.z-h.meanDepth)**2,8)])));
}


function downloadText(name,content,mime='text/plain;charset=utf-8'){
 const blob=new Blob([content],{type:mime}),a=document.createElement('a');
 a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function candidateMetrics(){return trackScreen?trackScreen.items.filter(m=>m.candidate):[]}
function fileObjects(names){const set=new Set(names);return files.filter(f=>set.has(f.name))}
function csvCell(v){
 if(v==null||typeof v==='number'&&!Number.isFinite(v))return '';
 let s=String(v);if(typeof v==='string'&&/^[=+@-]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
function exportSoundingCSV(fileList,name,extraStatus='',filterRemoved=false){
 const chunks=['\ufeff'+['File EDT','EDT physical row','Waktu','Easting (m)','Northing (m)','Depth 1 (m)','Depth 2 (m)','Peran','Status screening','Keputusan ekspor'].map(csvCell).join(',')+'\r\n'];
 let n=0;
 for(const f of fileList){
  const m=trackScreen?.items.find(x=>x.file===f.name),status=m?.status||'Tidak dapat dinilai',role=roles(f);
  for(let i=0;i<f.n;i++){
   if(filterRemoved&&isPointRemoved(f,i))continue;
   if(!Number.isFinite(f.z1[i])&&!Number.isFinite(f.z2[i]))continue;
   chunks.push([f.name,f.row[i],Q.timeText(f.t[i]),f.x[i],f.y[i],f.z1[i],f.z2[i],role,status,extraStatus||'Belum diputuskan'].map(csvCell).join(',')+'\r\n');
   n++;
  }
 }
 if(!n){alert('Tidak ada sounding valid pada kelompok file yang dipilih.');return}
 downloadText(name,chunks,'text/csv;charset=utf-8');
}
function exportSoundingXYZ(fileList,name,channel,filterRemoved=false){
 const chunks=[],idx=channel===2?2:1;let n=0;
 for(const f of fileList)for(let i=0;i<f.n;i++){
  if(filterRemoved&&isPointRemoved(f,i))continue;
  const z=idx===1?f.z1[i]:f.z2[i];
  if(!Number.isFinite(z))continue;
  chunks.push(`${f.x[i].toFixed(3)} ${f.y[i].toFixed(3)} ${z.toFixed(3)}\n`);n++;
 }
 if(!n){alert('Tidak ada sounding valid pada kanal yang dipilih.');return}
 downloadText(name,chunks,'text/plain;charset=utf-8');
}
function xmlEsc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]))}
function utm49sToLonLat(E,N){
 const a=6378137, f=1/298.257223563, k0=.9996, e2=f*(2-f), ep2=e2/(1-e2);
 const x=E-500000,y=N-10000000;
 const M=y/k0,mu=M/(a*(1-e2/4-3*e2*e2/64-5*e2*e2*e2/256));
 const e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2));
 const phi1=mu+(3*e1/2-27*Math.pow(e1,3)/32)*Math.sin(2*mu)
  +(21*e1*e1/16-55*Math.pow(e1,4)/32)*Math.sin(4*mu)
  +(151*Math.pow(e1,3)/96)*Math.sin(6*mu)+(1097*Math.pow(e1,4)/512)*Math.sin(8*mu);
 const s=Math.sin(phi1),c=Math.cos(phi1),t=Math.tan(phi1);
 const N1=a/Math.sqrt(1-e2*s*s),T1=t*t,C1=ep2*c*c,R1=a*(1-e2)/Math.pow(1-e2*s*s,1.5);
 const D=x/(N1*k0);
 const lat=phi1-(N1*t/R1)*(D*D/2-(5+3*T1+10*C1-4*C1*C1-9*ep2)*Math.pow(D,4)/24
  +(61+90*T1+298*C1+45*T1*T1-252*ep2-3*C1*C1)*Math.pow(D,6)/720);
 const lon=(111*Math.PI/180)+(D-(1+2*T1+C1)*Math.pow(D,3)/6
  +(5-2*C1+28*T1-3*C1*C1+8*ep2+24*T1*T1)*Math.pow(D,5)/120)/c;
 return [lon*180/Math.PI,lat*180/Math.PI];
}
function kmlSegments(f,maxPoints=3000){
 const segments=[];let current=[],prev=-1;
 const maxGap=Math.max(4*(f.spacing||.5),3*(f.spacingP95||f.spacing||.5),.5);
 const flush=()=>{if(current.length)segments.push(current);current=[];prev=-1};
 for(let i=0;i<f.n;i++){
  const valid=Number.isFinite(f.x[i])&&Number.isFinite(f.y[i])&&(Number.isFinite(f.z1[i])||Number.isFinite(f.z2[i]));
  if(!valid){flush();continue}
  if(prev>=0){
   const d=Math.hypot(f.x[i]-f.x[prev],f.y[i]-f.y[prev]);
   if(f.row[i]!==f.row[prev]+1||d>maxGap){flush()}
  }
  current.push([f.x[i],f.y[i]]);prev=i;
 }
 flush();
 return segments.map(seg=>{
  if(seg.length<=maxPoints)return seg;
  const step=Math.ceil((seg.length-1)/(maxPoints-1)),out=[];
  for(let i=0;i<seg.length;i+=step)out.push(seg[i]);
  if(out[out.length-1]!==seg[seg.length-1])out.push(seg[seg.length-1]);
  return out;
 }).filter(seg=>seg.length>=2);
}
function exportCandidateKML(){
 const ms=candidateMetrics(),candidates=fileObjects(ms.map(m=>m.file));
 if(!candidates.length){alert('Tidak ada kandidat untuk diekspor.');return}
 const parts=['<?xml version="1.0" encoding="UTF-8"?>',
 '<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>SBES QC · Kandidat anomali</name>',
 '<description>File EDT yang tidak memiliki segmen bermakna mengikuti planned line dalam radius terpilih. Jalur kandidat berwarna kuning. File sumber tidak diubah.</description>',
 '<Style id="candidate"><LineStyle><color>ff00ffff</color><width>4</width></LineStyle><IconStyle><color>ff00ffff</color></IconStyle></Style>'];
 for(const f of candidates){
  const m=trackScreen.items.find(x=>x.file===f.name),segments=kmlSegments(f);
  parts.push(`<Placemark><name>${xmlEsc(f.name)}</name><styleUrl>#candidate</styleUrl><description>${xmlEsc(m?.status||'Di luar planned line')} | ${xmlEsc(m?.reason||'')}</description><ExtendedData><Data name="role"><value>${xmlEsc(m?.role||roles(f))}</value></Data><Data name="status"><value>${xmlEsc(m?.status||'')}</value></Data><Data name="records"><value>${f.n}</value></Data></ExtendedData><MultiGeometry>`);
  for(const seg of segments){
   const coords=seg.map(p=>{const ll=utm49sToLonLat(p[0],p[1]);return `${ll[0].toFixed(8)},${ll[1].toFixed(8)},0`}).join(' ');
   parts.push(`<LineString><tessellate>1</tessellate><coordinates>${coords}</coordinates></LineString>`);
  }
  parts.push('</MultiGeometry></Placemark>');
 }
 parts.push('</Document></kml>');
 downloadText('SBES_kandidat_anomali_kuning.kml',parts,'application/vnd.google-earth.kml+xml');
}
$('exportTrackFlags').onclick=()=>{
 if(!trackScreen)return;
 const flagged=candidateMetrics();
 const lines=['# SBES Crossing QC — kandidat file untuk pemeriksaan manual',
 '# Tidak ada file yang dihapus atau dimodifikasi oleh aplikasi.',
 '# Centang pada tabel hanya mencatat keputusan pengecualian untuk ekspor dataset bersih.',
 ...flagged.map(m=>`${m.file}  |  ${m.status}  |  ${m.reason}${m.duplicateWith.length||m.overlapWith.length?'  |  terkait: '+[...m.duplicateWith,...m.overlapWith].join('; '):''}`)];
 downloadText('kandidat_file_EDT_perlu_review.txt',lines.join('\r\n'));
};
$('exportTrackAll').onclick=()=>{
 if(!trackScreen)return;
 const head=['File','Status','Candidate','Role','DetectedFamily','AssignedFamily','Records','ValidSoundings',
  'PlanSampleN','PlanMatchedN','PlanCoverage_pct','PlanRadius_m','PlanP50Distance_m','PlanP95Distance_m',
  'PlanLongestInCorridorRun_m','PlanInCorridorLength_m','ActualPathLength_m','PlanMaxSearchDistance_m','Reasons'];
 const rows=trackScreen.items.map(m=>[m.file,m.status,m.candidate,m.role,m.detectedFamily,m.family,m.n,m.validN,
  m.planSampleN,m.planMatchedN,m.planCoverage*100,m.planRadius,m.planP50,m.planP95,
  m.planLongestRun,m.planOnLength,m.pathLength,m.planMaxSearch,m.reason]);
 csv('screening_planned_line_EDT.csv',head,rows);
};
$('exportCandidateKML').onclick=exportCandidateKML;
$('exportCandidateCSV').onclick=()=>exportSoundingCSV(fileObjects(candidateMetrics().map(m=>m.file)),'soundings_kandidat_anomali.csv');
$('exportExcludedList').onclick=()=>{
 const names=[...new Set([...excludedTracks,...eraseWholeFiles])];
 if(!names.length)return;
 downloadText('file_dikonfirmasi_dikeluarkan.txt',['# File yang dikonfirmasi untuk dikeluarkan dari dataset ekspor bersih','# File EDT asli tidak dihapus otomatis.',...names].join('\r\n'));
};
$('exportExcludedCSV').onclick=()=>exportSoundingCSV(fileObjects([...new Set([...excludedTracks,...eraseWholeFiles])]),'soundings_file_dikonfirmasi_dikeluarkan.csv','Dikonfirmasi dikeluarkan');
$('exportCleanCSV').onclick=()=>{
 exportSoundingCSV(files,'SBES_dataset_bersih.csv','Dipertahankan',true);
};
$('exportCleanXYZ').onclick=()=>{
 const ch=+$('xyzChannel').value||1;
 exportSoundingXYZ(files,`SBES_dataset_bersih_Depth${ch}.xyz`,ch,true);
};
$('exportCross').onclick=()=>csv('crossing_results.csv',['CrossingID','MainLineID','CrossLineID','MainFile','CrossFile','E','N','Radius_m','MedianSoundingSpacing_m','MaxSoundingsPerSide','MainEdgeRowStart','MainEdgeRowEnd','CrossEdgeRowStart','CrossEdgeRowEnd','Metric','Channel','Order','N','NMain','NCross','NMminus','NMplus','NCminus','NCplus','MeanPooled','SumSquaredDeviations','SampleSD','SE','CI95HalfWidth','CI95Lower','CI95Upper','Local1.96SD','MeanMain','MeanCross','DeltaCrossMinusMain','AbsDelta','SelectedMetricValue','IHO_Limit','Status'],results.map(r=>[r.id,r.m.id,r.c.id,r.mainFile,r.crossFile,r.x,r.y,lastOpt.radius,sourceSpacing(),lastOpt.perSide,r.m.f.row[r.mEdge],r.m.f.row[r.mEdge+1],r.c.f.row[r.cEdge],r.c.f.row[r.cEdge+1],lastOpt.metric,lastOpt.channel,lastOpt.order,r.pts.length,r.nMain,r.nCross,r.nMminus,r.nMplus,r.nCminus,r.nCplus,r.meanDepth,r.sumsq,r.sdLocal,r.se,r.ci95,r.meanDepth-r.ci95,r.meanDepth+r.ci95,r.u95,r.zm,r.zc,r.delta,Math.abs(r.delta),r.value,r.limit,r.status]));
$('exportPts').onclick=()=>csv('crossing_native_soundings.csv',['CrossingID','Side','SourceFile','EDT_PhysicalRow','Time','E','N','NativeD1','NativeD2','Z_used','SourceChannel','DistanceToCenter','AlongSigned','D2_minus_D1','DeviationFromPooledMean','SquaredDeviation'],results.flatMap(r=>r.pts.map(p=>[r.id,p.side,p.file,p.row,Q.timeText(p.time),p.x,p.y,p.z1,p.z2,p.z,p.source,p.d,p.s,p.z2-p.z1,p.z-r.meanDepth,(p.z-r.meanDepth)**2])));
$('exportClass').onclick=()=>{let ids=new Map();groups.forEach(g=>g.files.forEach(f=>ids.set(f.name,g.id)));csv('classification.csv',['File','LineID','HeaderDateTime','LNN','RDF','PlanFamily','ActualFamily','AssignedFamily','Role','N','ValidD1','ValidD2','MedianSpacing','SpacingP95','MedianTimeStep_ms','Note'],files.map(f=>[f.name,ids.get(f.name),f.h.TND,f.h.LNN,f.h.RDF,f.pf,f.af,f.family,roles(f),f.n,f.valid1,f.valid2,f.spacing,f.spacingP95,f.timeSpacing,f.note]))};
