
'use strict';
const $=id=>document.getElementById(id), Q=SBES;
const cfg={responsive:true,displaylogo:false,scrollZoom:true};
let files=[],groups=[],results=[],selected=null,page=0,lastOpt=null,dirty=true,trackScreen=null,selectedTrack=null;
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
function setDirty(){dirty=true;results=[];selected=null;lastOpt=null;trackScreen=null;selectedTrack=null;['exportCross','exportPts','exportClass'].forEach(id=>$(id).disabled=true);$('run').disabled=true;$('crossID').innerHTML='<option value="">Hitung ulang</option>';$('summary').innerHTML='';$('resultTable').innerHTML='';$('pointTable').innerHTML='';$('detailInfo').textContent='Klasifikasi berubah. Terapkan lalu hitung ulang.';for(let id of ['resultMap','hist','scatter','detail','screenMap','trackDetail'])Plotly.purge($(id));$('trackSummary').innerHTML='';$('trackTable').innerHTML='';$('trackDetailInfo').textContent='Terapkan klasifikasi untuk menjalankan screening.';$('exportTrackFlags').disabled=true;$('exportTrackAll').disabled=true;$('calcStats').innerHTML='';$('runStatus').textContent='Terapkan klasifikasi sebelum menghitung.'}
$('mainFamily').onchange=()=>{if(files.length){setDirty();renderCatalog()}};
function renderCatalog(){let planMap=new Map();for(let g of groups)for(let f of g.files)planMap.set(f.name,g.id);$('catalog').innerHTML=table(['File EDT','Lajur ID','PTS (metadata)','Plan (metadata)','Aktual','Klasifikasi','Peran','N','Valid D1','Valid D2','Spasi median (m)','Catatan'],files.map((f,i)=>`<tr><td title="${esc(f.name)}">${esc(f.name)}</td><td>${esc(dirty?'—':planMap.get(f.name)||'—')}</td><td>${f.p.length}</td><td>${f.pf}</td><td>${f.af}</td><td><select data-i="${i}" aria-label="Klasifikasi file">${['NS','EW','Review'].map(s=>`<option ${f.family===s?'selected':''}>${s}</option>`).join('')}</select></td><td>${roles(f)}</td><td>${count(f.n)}</td><td>${count(f.valid1)}</td><td>${count(f.valid2)}</td><td>${fmt(f.spacing)}</td><td>${esc(f.note)}</td></tr>`));$('catalog').querySelectorAll('select').forEach(e=>e.onchange=()=>{files[+e.dataset.i].family=e.value;setDirty();renderCatalog()})}
function sourceSpacing(){let s=files.map(f=>f.spacing).filter(Number.isFinite);return Q.quant(s,.5)}

function screenFilePoints(f,max=250){
 let x=[],y=[],row=[],stride=Math.max(1,Math.ceil(f.n/max));
 for(let i=0;i<f.n;i+=stride)if(Number.isFinite(f.z1[i])||Number.isFinite(f.z2[i])){x.push(f.x[i]);y.push(f.y[i]);row.push(f.row[i])}
 return {x,y,row};
}
function renderTrackScreen(){
 if(!trackScreen)return;
 const items=trackScreen.items,flagged=items.filter(m=>m.status!=='Normal');
 const duplicate=items.filter(m=>m.status==='Potensi duplikat').length;
 const review=items.filter(m=>m.status==='Perlu ditinjau').length;
 cards('trackSummary',[
  ['File EDT',count(items.length)],
  ['Normal',count(items.length-flagged.length)],
  ['Perlu ditinjau',count(review)],
  ['Potensi duplikat',count(duplicate)],
  ['Toleransi cek duplikat',fmt(trackScreen.duplicateTolerance,2)+' m']
 ]);
 const groups=[
  {key:'main',name:'Main · normal',color:'#8799a7',test:m=>m.status==='Normal'&&m.role==='Main'},
  {key:'cross',name:'Cross · normal',color:'#28a6b7',test:m=>m.status==='Normal'&&m.role==='Cross'},
  {key:'review',name:'Perlu ditinjau',color:'#d28b25',test:m=>m.status==='Perlu ditinjau'},
  {key:'duplicate',name:'Potensi duplikat',color:'#c83b42',test:m=>m.status==='Potensi duplikat'}
 ];
 const byName=new Map(items.map(m=>[m.file,m]));
 const traces=groups.map(g=>{
  let x=[],y=[],custom=[];
  for(const f of files){const m=byName.get(f.name);if(!m||!g.test(m))continue;const p=screenFilePoints(f,220);for(let i=0;i<p.x.length;i++){x.push(p.x[i]);y.push(p.y[i]);custom.push(f.name)}}
  return {type:'scattergl',mode:'markers',name:g.name,x,y,customdata:custom,marker:{size:3,color:g.color,opacity:.8},hovertemplate:'%{customdata}<br>E %{x:.2f}<br>N %{y:.2f}<extra></extra>'};
 });
 plot('screenMap',traces,layout('Pemeriksaan anomali trackline aktual (preview sounding asli)',{margin:{l:85,r:20,t:65,b:55}}))
 .then(()=>{$('screenMap').removeAllListeners('plotly_click');$('screenMap').on('plotly_click',e=>{let name=e.points?.[0]?.customdata;if(name)chooseTrack(name,true)})});
 const rows=flagged.sort((a,b)=>(a.status==='Potensi duplikat'?-1:1)-(b.status==='Potensi duplikat'?-1:1)||a.pathLength-b.pathLength)
 .map(m=>`<tr class="click" data-file="${esc(m.file)}"><td>${esc(m.file)}</td><td style="color:${m.status==='Potensi duplikat'?'#bd3030':'#a36b16'}"><b>${esc(m.status)}</b></td><td>${esc(m.role)}</td><td>${esc(m.detectedFamily||'Review')}</td><td>${count(m.validN)}</td><td>${fmt(m.pathLength,1)}</td><td>${fmt(m.straightness,3)}</td><td>${fmt(m.dominantFraction*100,1)}%</td><td>${fmt(m.p95CrossTrack,2)}</td><td>${m.segmentCount}</td><td>${esc([...m.duplicateWith,...m.overlapWith].join(' | ')||'—')}</td><td>${esc(m.reason)}</td></tr>`);
 $('trackTable').innerHTML=flagged.length?table(['File EDT / path','Status','Peran','Orientasi otomatis','N valid','Panjang lintasan (m)','Straightness','Konsistensi arah','P95 deviasi sumbu (m)','Segmen kontinu','File berimpit / terkait','Alasan ditandai'],rows):'<div class="notice">Tidak ada file yang terindikasi anomali berdasarkan pemeriksaan otomatis. Ini bukan jaminan seluruh lintasan valid; tetap periksa peta dan katalog.</div>';
 $('trackTable').querySelectorAll('[data-file]').forEach(e=>e.onclick=()=>chooseTrack(e.dataset.file,true));
 $('exportTrackFlags').disabled=!flagged.length;$('exportTrackAll').disabled=!items.length;
 if(!selectedTrack||!items.some(m=>m.file===selectedTrack))selectedTrack=flagged[0]?.file||items[0]?.file||null;
 if(selectedTrack)chooseTrack(selectedTrack,false);
 else{$('trackDetailInfo').textContent='Pilih data EDT untuk memulai screening.';Plotly.purge($('trackDetail'))}
}
function chooseTrack(name,scroll){
 selectedTrack=name;
 const f=files.find(x=>x.name===name),m=trackScreen?.items.find(x=>x.file===name);
 if(!f||!m)return;
 const partners=[...m.duplicateWith,...m.overlapWith];
 const traces=[];
 const makeTrace=(file,color,label)=>{
  const p=screenFilePoints(file,500);
  traces.push({type:'scattergl',mode:'markers',name:label,x:p.x,y:p.y,customdata:p.row,
   marker:{size:file.name===name?5:4,color,opacity:.8},
   hovertemplate:file.name+'<br>Row EDT %{customdata}<br>E %{x:.2f}<br>N %{y:.2f}<extra></extra>'});
 };
 makeTrace(f,m.status==='Potensi duplikat'?'#c83b42':'#1769a4','File dipilih');
 for(const partnerName of partners){const pf=files.find(x=>x.name===partnerName);if(pf)makeTrace(pf,'#e09a27','File overlap: '+partnerName)}
 const reasons=m.reason||'Tidak ada indikator anomali yang melewati ambang screening.';
 $('trackDetailInfo').innerHTML=`<b>${esc(m.file)}</b> · <span style="font-weight:700;color:${m.status==='Potensi duplikat'?'#bd3030':m.status==='Normal'?'#16834b':'#a36b16'}">${esc(m.status)}</span><br>Peran: ${esc(m.role)} · Orientasi otomatis: ${esc(m.detectedFamily||'Review')} · Jumlah record: ${count(m.n)} · Sounding valid: ${count(m.validN)}<br>Panjang lintasan: ${fmt(m.pathLength,2)} m · Straightness: ${fmt(m.straightness,3)} · Konsistensi arah: ${fmt(m.dominantFraction*100,1)}% · P95 deviasi sumbu: ${fmt(m.p95CrossTrack,2)} m · Segmen kontinu: ${m.segmentCount}<br><b>Alasan:</b> ${esc(reasons)}${partners.length?'<br><b>File yang berpotensi berimpit:</b> '+partners.map(esc).join(' | '):''}<br><span class="hint">Screening ini hanya memberi indikasi. File tidak diubah atau dihapus.</span>`;
 plot('trackDetail',traces,layout('Detail lintasan · '+m.file,{margin:{l:85,r:20,t:60,b:55}}));
 if(scroll)$('trackDetailInfo').scrollIntoView({behavior:'smooth',block:'center'});
}
function apply(){setDirty();groups=Q.group(files,$('mainFamily').value);dirty=false;renderCatalog();let p={Main:{x:[],y:[]},Cross:{x:[],y:[]},Review:{x:[],y:[]}};let total=files.reduce((s,f)=>s+f.n,0),stride=Math.max(1,Math.ceil(total/140000));for(let f of files){let q=p[roles(f)];for(let i=0;i<f.n;i+=stride)if(Number.isFinite(f.z1[i])||Number.isFinite(f.z2[i])){q.x.push(f.x[i]);q.y.push(f.y[i])}}
 plot('overview',[...Object.entries(p).map(([k,v])=>xyTrace(v.x,v.y,k,{Main:'#8193a2',Cross:'#23a4b4',Review:'#d99a43'}[k]))],layout('Lajur aktual (preview sampling)'));
 trackScreen=Q.screenTracks(files,$('mainFamily').value);renderTrackScreen();$('run').disabled=!groups.some(g=>g.role==='M')||!groups.some(g=>g.role==='C');$('exportClass').disabled=false;$('runStatus').textContent=`${groups.filter(g=>g.role==='M').length} main file · ${groups.filter(g=>g.role==='C').length} cross file · ${files.filter(f=>f.family==='Review').length} review file`;cards('inputStats',[['File EDT',count(files.length)],['Record XY',count(total)],['Median spasi sounding',fmt(sourceSpacing(),3)+' m'],['Kedua kanal valid',count(files.reduce((s,f)=>s+f.paired,0))]]);}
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

function downloadText(name,content){
 const blob=new Blob([content],{type:'text/plain;charset=utf-8'}),a=document.createElement('a');
 a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
$('exportTrackFlags').onclick=()=>{
 if(!trackScreen)return;
 const flagged=trackScreen.items.filter(m=>m.status!=='Normal');
 const lines=['# SBES Crossing QC — kandidat file untuk pemeriksaan manual',
 '# Tidak ada file yang dihapus atau dimodifikasi oleh aplikasi.',
 '# Periksa setiap file sebelum menghapusnya dari folder kerja.',
 ...flagged.map(m=>`${m.file}  |  ${m.status}  |  ${m.reason}${m.duplicateWith.length||m.overlapWith.length?'  |  terkait: '+[...m.duplicateWith,...m.overlapWith].join('; '):''}`)];
 downloadText('kandidat_file_EDT_perlu_review.txt',lines.join('\r\n'));
};
$('exportTrackAll').onclick=()=>{
 if(!trackScreen)return;
 const head=['File','Status','Role','DetectedFamily','AssignedFamily','Records','ValidSoundings','PathLength_m','LengthRatio','PointRatio','Straightness','DominantDirectionFraction','OffAxisFraction','P95CrossTrack_m','CrossTrackLimit_m','ContinuousSegments','LargestSegmentShare','DuplicateWith','OverlapWith','Reasons'];
 const rows=trackScreen.items.map(m=>[m.file,m.status,m.role,m.detectedFamily,m.family,m.n,m.validN,m.pathLength,m.lengthRatio,m.pointRatio,m.straightness,m.dominantFraction,m.offAxisFraction,m.p95CrossTrack,m.crossTrackLimit,m.segmentCount,m.largestSegmentShare,m.duplicateWith.join('; '),m.overlapWith.join('; '),m.reason]);
 csv('screening_anomali_file_EDT.csv',head,rows);
};
$('exportCross').onclick=()=>csv('crossing_results.csv',['CrossingID','MainLineID','CrossLineID','MainFile','CrossFile','E','N','Radius_m','MedianSoundingSpacing_m','MaxSoundingsPerSide','MainEdgeRowStart','MainEdgeRowEnd','CrossEdgeRowStart','CrossEdgeRowEnd','Metric','Channel','Order','N','NMain','NCross','NMminus','NMplus','NCminus','NCplus','MeanPooled','SumSquaredDeviations','SampleSD','SE','CI95HalfWidth','CI95Lower','CI95Upper','Local1.96SD','MeanMain','MeanCross','DeltaCrossMinusMain','AbsDelta','SelectedMetricValue','IHO_Limit','Status'],results.map(r=>[r.id,r.m.id,r.c.id,r.mainFile,r.crossFile,r.x,r.y,lastOpt.radius,sourceSpacing(),lastOpt.perSide,r.m.f.row[r.mEdge],r.m.f.row[r.mEdge+1],r.c.f.row[r.cEdge],r.c.f.row[r.cEdge+1],lastOpt.metric,lastOpt.channel,lastOpt.order,r.pts.length,r.nMain,r.nCross,r.nMminus,r.nMplus,r.nCminus,r.nCplus,r.meanDepth,r.sumsq,r.sdLocal,r.se,r.ci95,r.meanDepth-r.ci95,r.meanDepth+r.ci95,r.u95,r.zm,r.zc,r.delta,Math.abs(r.delta),r.value,r.limit,r.status]));
$('exportPts').onclick=()=>csv('crossing_native_soundings.csv',['CrossingID','Side','SourceFile','EDT_PhysicalRow','Time','E','N','NativeD1','NativeD2','Z_used','SourceChannel','DistanceToCenter','AlongSigned','D2_minus_D1','DeviationFromPooledMean','SquaredDeviation'],results.flatMap(r=>r.pts.map(p=>[r.id,p.side,p.file,p.row,Q.timeText(p.time),p.x,p.y,p.z1,p.z2,p.z,p.source,p.d,p.s,p.z2-p.z1,p.z-r.meanDepth,(p.z-r.meanDepth)**2])));
$('exportClass').onclick=()=>{let ids=new Map();groups.forEach(g=>g.files.forEach(f=>ids.set(f.name,g.id)));csv('classification.csv',['File','LineID','HeaderDateTime','LNN','RDF','PlanFamily','ActualFamily','AssignedFamily','Role','N','ValidD1','ValidD2','MedianSpacing','SpacingP95','MedianTimeStep_ms','Note'],files.map(f=>[f.name,ids.get(f.name),f.h.TND,f.h.LNN,f.h.RDF,f.pf,f.af,f.family,roles(f),f.n,f.valid1,f.valid2,f.spacing,f.spacingP95,f.timeSpacing,f.note]))};
