'use strict';
const $=id=>document.getElementById(id), on=(id,fn)=>$(id).addEventListener('click',fn);
const portable=$('replayData')?JSON.parse($('replayData').textContent):null;
let inspectSample=!!portable?.isDemo;
const v=$('video'),cv=$('overlay'),ctx=cv.getContext('2d');
const colors=['#d7ff4f','#ffce4c','#ff98b0','#f3f8ff','#c2a2ff','#ffa677','#8dffbb','#ffe993'];
const safeColor='#68ebff';
let play=null,job='',sourceName='',review=null,mode='all',tool=null,draft=[],draftIds=[],editing=-1,active=-1,origin=null;
let toastTimer,token=0,raf=0,manualShellKey='',uploading=null;
const clamp=(a,l,h)=>Math.max(l,Math.min(h,a)),sec=s=>Number(s).toFixed(2)+'s',pos=()=>v.currentTime*play.rate;
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const fields=['preShell','postShell'];
const label=n=>n===null?'Unclear':n+' high';
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4300)}
function show(id){for(let part of ['home','loading','review'])$(part).hidden=id!==part}
function modal(html){$('dialogBody').innerHTML=html;$('modal').showModal()}
function setError(text){show('home');$('startError').hidden=!text;$('startError').textContent=text}
function resetMode(){active=-1;setMode('all')}
function goFrame(f){if(!play)return;v.pause();v.currentTime=clamp(f/play.rate,0,Math.max(0,play.duration-.035));paint()}
function getTrack(id){return play.tracks.find(t=>t.id===id)}
function route(id){return {id,points:null}}
async function api(path,body,signal){
 const opts=body===undefined?{}:{method:'POST',headers:{'X-Readback':'local','Content-Type':'application/octet-stream'},body};
 const r=await fetch('/api/'+path,{...opts,signal});
 const message=await r.json();
 if(!r.ok || message.error)throw Error(message.error||'Unable to open the clip.');
 return message;
}
function failure(e){return e instanceof TypeError?'Could not reach the local processor. Reopen Readback and try again.':e.message}
function progress(n,stage,detail){
 $('fill').style.width=n+'%';$('percent').textContent=n+'%';$('stage').textContent=stage;$('stepName').textContent=detail;
}
async function processFilm(file,id){
 if(!file&&!id)return;
 if(file && (!file.size||file.size>180*1024*1024))return setError('Choose a video from 1.5 to 18 seconds, up to 180 MB.');
 const ticket=++token;
 sourceName=file?file.name:(sessionStorage.getItem(id)||'Play review');
 $('progressFile').textContent=sourceName;
 show('loading');progress(0,'Opening film','Preparing the local copy');
 try{
  if(file){
   const response=await api('clip',file);
   if(ticket!==token){api(response.id+'/delete','').catch(()=>{});return}
   id=response.id;
   sessionStorage.setItem(id,sourceName);
   history.replaceState(null,'','#review-'+id);
  }
  job=id;
  while(ticket===token){
   const r=await api(id+'/status');
   if(ticket!==token)return;
   if(r.result){r.result.asset=r.asset;openFilm(r.result,'/api/'+id+'/clip.mp4');return}
   progress(r.progress,r.stage,r.total?'Frame '+r.count+' of '+r.total:'Working on this device');
   await new Promise(resolve=>setTimeout(resolve,320));
  }
 }catch(e){if(ticket===token){clearJob();setError(failure(e))}}
}
function clearJob(){
 token++;v.pause();v.removeAttribute('src');v.load();play=null;
 if(job){api(job+'/delete','').catch(()=>{});sessionStorage.removeItem(job)}
 job='';$('file').value='';history.replaceState(null,'',location.pathname);setError('');window.scrollTo(0,0)
}
function initReview(){
 review={routes:play.routes.map(route),preShell:structuredClone(play.preShell),postShell:structuredClone(play.postShell),end:Math.min(play.transforms.length-1,play.snap+44),notes:''};
}
function openFilm(data,url,saved=null){
 $('reviewStudy').hidden=!!(portable||inspectSample||document.body.hasAttribute('data-pitch-only'));
 $('reviewKey').hidden=!saved?.focus;
 if($('coachTrack'))$('coachTrack').hidden=!job||!data.asset;
 if($('quickPair'))$('quickPair').hidden=!job||!data.asset;
 play=data;if(saved)review=saved;else initReview();
 cv.width=play.w;cv.height=play.h;$('screen').style.setProperty('--aspect',play.w+'/'+play.h);
 $('filename').textContent=sourceName;$('filename').title=sourceName;
 $('scrub').max=play.duration;$('scrub').value=0;$('notes').value=review.notes;
 $('adjustments').hidden=$('shellEdit').hidden=true;origin=null;$('setOrigin').textContent='Mark ball spot';
 $('safeties').checked=true;$('line').checked=false;$('speed').value='1';
 v.src=url;v.playbackRate=1;
 v.onloadedmetadata=()=>{goFrame(play.snap);refresh()};
 v.onerror=()=>{if(play&&v.getAttribute('src'))toast('Video playback failed. Open this review in Chrome or Safari.')};
 show('review');endTool();resetMode();refresh();window.scrollTo(0,0)
}
function applyMatrix(m,x,y){
 const z=m[6]*x+m[7]*y+m[8];
 return [(m[0]*x+m[1]*y+m[2])/z,(m[3]*x+m[4]*y+m[5])/z]
}
function projection(f){
 f=clamp(f,0,play.transforms.length-1);
 let i=Math.floor(f),a=play.transforms[i],b=play.transforms[Math.min(i+1,play.transforms.length-1)];
 return a.map((v,j)=>v+(b[j]-v)*(f-i))
}
function fromScreen(x,y){
 let [a,b,c,d,e,f,g,h,i]=projection(pos());
 return applyMatrix([e*i-f*h,c*h-b*i,b*f-c*e,f*g-d*i,a*i-c*g,c*d-a*f,d*h-e*g,b*g-a*h,a*e-b*d],x,y)
}
function at(t,f){
 const val=clamp(f-t.start,0,t.points.length-1),i=Math.floor(val),p=t.points[i],q=t.points[Math.min(i+1,t.points.length-1)];
 return [p[0]+(q[0]-p[0])*(val-i),p[1]+(q[1]-p[1])*(val-i)]
}
function line(points,color,width,alpha=1,dash=[]){
 if(points.length<2)return;
 ctx.save();ctx.globalAlpha=alpha;ctx.lineJoin=ctx.lineCap='round';ctx.setLineDash(dash);
 ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
 ctx.strokeStyle='rgba(3,15,12,.67)';ctx.lineWidth=width+3;ctx.stroke();
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.restore();
}
function bubble(p,text,c,r=15,fill=true){
 const [x,y]=p;ctx.save();ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
 ctx.fillStyle=fill?c:'#0d241dcc';ctx.fill();ctx.strokeStyle=fill?'#0f261f':c;ctx.stroke();
 if(text){ctx.font='bold '+(r+1)+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fill?'#0b241d':c;ctx.fillText(text,x,y+.7)}
 ctx.restore()
}
function arrow(pts,c){
 const [x,y]=pts.at(-1);
 let p=pts.findLast(a=>Math.hypot(x-a[0],y-a[1])>=16)||pts[0];
 if(Math.hypot(x-p[0],y-p[1])<9)return;
 let angle=Math.atan2(y-p[1],x-p[0]);
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(-14,-9);ctx.lineTo(-10,0);ctx.lineTo(-14,9);ctx.closePath();
 ctx.strokeStyle='#10251e';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=c;ctx.fill();ctx.restore()
}
function pathFor(r,until){
 if(r.points)return r.points;
 const t=getTrack(r.id);if(!t)return [];
 const start=Math.max(t.start,play.snap),end=Math.min(t.end,until,review.end);
 if(end<start)return [];
 const pts=[at(t,start)];
 for(let i=start+1;i<end;i++)pts.push(at(t,i));
 if(end>start)pts.push(at(t,end));
 return pts
}
function pickable(){
 return play.tracks.filter(t=>t.start<=play.snap+1 && t.end>=play.snap+3)
}
function paint(){
 if(!play||!review)return;
 const f=pos(),m=projection(f),screen=p=>applyMatrix(m,...p),vivid=mode!=='clean';
 ctx.clearRect(0,0,cv.width,cv.height);
 if(vivid&&($('line').checked||tool==='spot')){
  const [x,y]=origin||play.origin;
  line([screen([x,-350]),screen([x,play.h+350])],'#ffcf64',2.4,.92,[10,10]);bubble(screen([x,y]),'', '#ffcf64',7);
 }
 if(vivid&&tool!=='select'&&tool!=='safety'){
  review.routes.forEach((r,i)=>{
   if(editing===i||active>=0&&active!==i)return;
   const pts=pathFor(r,mode==='trail'&&!r.points?f:review.end).map(screen);
   if(!pts.length)return;
   let c=colors[i%colors.length];
   const partial=!r.points&&getTrack(r.id).partial;
   line(pts,c,active===i?6:4.8,1,partial?[12,6]:[]);arrow(pts,c);
   bubble(pts[0],String.fromCharCode(65+i),c,14);
   if(!r.points){
    let t=getTrack(r.id);
    if(f>=t.start && f>play.snap+.4 && f<=Math.min(t.end,review.end)+.2)bubble(screen(at(t,f)),'',c,7)
   }
  });
 }
 if(vivid&&$('safeties').checked&&tool!=='safety'&&tool!=='select'){
  let shell=f<(play.snap+review.postShell.frame)*.5?review.preShell:review.postShell;
  let markers=[];
  if(shell.manual){
   if(Math.abs(f-shell.frame)<1.3)markers=shell.markers||[];
  }else{
   for(let id of shell.ids){
    let t=getTrack(id);
    if(!t||f<t.start-1||f>t.end+1)continue;
    let p=at(t,f);
    markers.push(p);
    if(f>play.snap && f<=review.postShell.frame+8){
     const path=[];
     for(let i=Math.max(t.start,play.snap);i<f;i++)path.push(screen(at(t,i)));
     line([...path,screen(p)],safeColor,3,.96,[7,7])
    }
   }
  }
  for(const p of markers){
   let [x,y]=screen(p);ctx.save();ctx.beginPath();ctx.ellipse(x,y,25,10,0,0,Math.PI*2);
   ctx.strokeStyle='#133838';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle=safeColor;ctx.lineWidth=3.5;ctx.stroke();ctx.restore();
   bubble([x+28,y-16],'S',safeColor,13)
  }
 }
 if(tool==='select')pickable().forEach(t=>bubble(screen(at(t,play.snap)),draftIds.includes(t.id)?'✓':'+',draftIds.includes(t.id)?colors[draftIds.indexOf(t.id)%8]:'#fff',15,draftIds.includes(t.id)));
 if(tool==='draw'){const pts=draft.map(screen);line(pts,colors[(editing<0?review.routes.length:editing)%8],4);pts.forEach(p=>bubble(p,'','#fff',6))}
 if(tool==='safety')draft.forEach(p=>bubble(screen(p),'S',safeColor,15));
 const focusVisible=vivid&&!tool&&v.paused&&!v.seeking&&review.focus?.marks&&Math.abs(v.currentTime-review.focus.at)<.015;
 $('reviewEvidence').hidden=!focusVisible;
 if(focusVisible){
  $('reviewEvidence').textContent=[review.focus.ask,review.focus.note].filter(Boolean).join(' ')||review.focus.marks.map(m=>m.label).join('  ·  ');
  const unit=Math.min(480/play.w,270/play.h);
  markFilm(ctx,review.focus.marks,(play.w-480/unit)/2,(play.h-270/unit)/2,480/unit)
 }
 $('scrub').value=v.currentTime;
 $('clock').textContent=sec(v.currentTime)+' / '+sec(play.duration);
 [...$('shells').children].forEach((el,i)=>el.classList.toggle('active',Math.abs(review[fields[i]].frame-f)<.55));
}
function tick(){paint();if(!v.paused)raf=requestAnimationFrame(tick)}
function togglePlay(){
 if(!play)return;
 if(tool&&tool!=='draw')return toast('Finish the current edit first.');
 if(v.paused){if(v.currentTime>=play.duration-.05)v.currentTime=0;v.play().catch(()=>toast('Unable to play this video.'))}
 else v.pause()
}
function setMode(m){mode=m;['all','trail','clean'].forEach(k=>$(k).classList.toggle('selected',k===m));paint()}
function renderShells(){
 $('shells').innerHTML=fields.map((k,i)=>{
  let s=review[k];return '<button title="Go to the '+(i?'post':'pre')+'-snap frame"><small>'+(i?'Post-snap':'Pre-snap')+'</small><strong>'+label(s.count)+'</strong><span>'+sec(s.frame/play.rate)+'</span></button>'
 }).join('');
 [...$('shells').children].forEach((el,i)=>el.onclick=()=>{endTool();$('safeties').checked=true;resetMode();goFrame(review[fields[i]].frame)});
 let a=review.preShell.count,b=review.postShell.count;
 $('estimate').textContent=fields.some(k=>review[k].manual)?'Coach edited':'Estimate';
 $('rotation').textContent=a===null||b===null?'Check the film':a===b?'Same deep count':a+' → '+b+' deep';
 $('shellEdit').innerHTML=fields.map((k,i)=>'<div class="adjustRow"><label>'+(i?'Post':'Pre')+' <select aria-label="'+(i?'Post':'Pre')+'-snap shell">'+[null,0,1,2,3].map(n=>'<option '+(review[k].count===n?'selected':'')+' value="'+n+'">'+label(n)+'</option>').join('')+'</select></label><button class="textbtn">Mark safeties</button></div>').join('')+'<p class="muted">Mark each safety at the feet. Hand-placed markers appear at that snapshot only.</p><button id="autoShell" class="textbtn">Restore estimates</button>';
 [...$('shellEdit').querySelectorAll('select')].forEach((el,i)=>el.onchange=()=>{
  let k=fields[i];review[k]={frame:review[k].frame,count:JSON.parse(el.value),ids:[],manual:true,markers:[]};refresh()
 });
 [...$('shellEdit').querySelectorAll('button.textbtn:not(#autoShell)')].forEach((el,i)=>el.onclick=()=>{
  manualShellKey=fields[i];goFrame(review[manualShellKey].frame);beginTool('safety')
 });
 on('autoShell',()=>{endTool();fields.forEach(k=>review[k]=structuredClone(play[k]));refresh()})
}
function renderRoutes(){
 $('routeCount').textContent=review.routes.length;
 $('routeList').innerHTML=review.routes.length?'':'<p class="muted">No routes selected. Pick tracked players at the snap or sketch their paths.</p>';
 review.routes.forEach((r,i)=>{
  let row=document.createElement('div');row.className='route';
  let letter=String.fromCharCode(65+i);
  row.innerHTML='<button class="name" title="Isolate route '+letter+'"><span class="swatch" style="background:'+colors[i%8]+'">'+letter+'</span>'+(i===active?'Show all':'Route '+letter)+'</button><span class="grow"></span><span class="type">'+(r.points?'Drawn':getTrack(r.id).partial?'Partial':sec((Math.min(review.end,getTrack(r.id).end)-play.snap)/play.rate))+'</span><button class="round" title="Redraw route '+letter+'">'+icon('pencil')+'</button><button class="round" title="Remove route '+letter+'">'+icon('x')+'</button>';
  let [focus,edit,remove]=row.querySelectorAll('button');
  focus.onclick=()=>{if(tool)endTool();active=active===i?-1:i;setMode('all');renderRoutes()};
  edit.onclick=()=>{goFrame(play.snap);beginTool('draw',i)};
  remove.onclick=()=>{endTool();review.routes.splice(i,1);active=-1;refresh()};
  $('routeList').append(row)
 })
}
function refresh(){
 if(!play)return;
 renderShells();renderRoutes();
 $('warning').hidden=!play.warnings.length;$('warning').textContent=play.warnings.join(' ');
 const jumps=[play.preShell.frame,play.snap,play.post];
 $('ticks').innerHTML=jumps.map(f=>'<i style="left:'+100*f/play.rate/play.duration+'%"></i>').join('');
 ['Pre','Snap','Post'].forEach((name,i)=>{
  const el=$('jump'+name);
  el.innerHTML=name+' <b>'+sec(jumps[i]/play.rate)+'</b>';el.onclick=()=>{endTool();goFrame(jumps[i])}
 });
 $('attack').textContent=play.direction===1?'Offense →':'← Offense';
 $('cutoff').textContent=sec(review.end/play.rate);
 $('defaultEnd').textContent=review.end<play.transforms.length-1?'Show through end':'First 5.5s';
 $('defaultEnd').hidden=play.snap+44>=play.transforms.length-1&&review.end===play.transforms.length-1;
 $('direction').value=play.direction;$('snapTime').value=play.snap/play.rate;$('postTime').value=play.post/play.rate;
 $('snapTime').max=(play.transforms.length-3)/play.rate;$('postTime').max=(play.transforms.length-1)/play.rate;
 $('pick').disabled=!pickable().length;
 paint()
}

function endTool(){
 tool=null;editing=-1;draft=[];draftIds=[];
 $('toolrow').hidden=true;cv.classList.remove('editing');$('scrub').disabled=false;
 $('save').disabled=false;paint()
}
function beginTool(kind,edit=-1){
 if(!play)return;
 endTool();v.pause();resetMode();tool=kind;editing=edit;
 draftIds=review.routes.filter(r=>r.id).map(r=>r.id);
 $('toolrow').hidden=false;cv.classList.add('editing');$('undo').hidden=['select','spot'].includes(kind);
 if(!document.fullscreenElement)$('player').scrollIntoView({block:'start'});
 $('done').hidden=kind==='spot';$('scrub').disabled=kind!=='draw';$('save').disabled=true;
 $('tooltext').textContent={
  select:'Click a player’s marker to add or remove a route.',
  draw:'Click the start, each break, then the end. Scrub the film to follow the receiver.',
  spot:'Click the ball at the line of scrimmage, then recalculate.',
  safety:'Click at the feet of each deep safety. Choose Done to save this read.'
 }[kind];
 if(kind==='safety')$('safeties').checked=true;
 paint()
}
function finishTool(){
 if(tool==='draw'){
  if(draft.length<2)return toast('Add at least two points.');
  let r={id:null,points:draft};
  if(editing<0)review.routes.push(r);else review.routes[editing]=r;
 }
 if(tool==='select'){
  const custom=review.routes.filter(r=>r.points);
  review.routes=[...draftIds.map(route),...custom]
 }
 if(tool==='safety'){
  if(!draft.length)return toast('Mark a safety, or use the shell menu for 0 high or Unclear.');
  review[manualShellKey]={count:draft.length,frame:review[manualShellKey].frame,markers:draft,manual:true,ids:[]}
 }
 endTool();refresh()
}
function canvasClick(e){
 if(!tool)return togglePlay();
 const rect=cv.getBoundingClientRect(),x=(e.clientX-rect.left)*cv.width/rect.width,y=(e.clientY-rect.top)*cv.height/rect.height;
 if(tool==='select'){
  const nearest=pickable().map(t=>{
   const [a,b]=applyMatrix(projection(play.snap),...at(t,play.snap));
   return [Math.hypot(a-x,b-y),t.id]
  }).sort((a,b)=>a[0]-b[0])[0];
  if(!nearest||nearest[0]>54)return toast('Click a circled player.');
  if(draftIds.includes(nearest[1]))draftIds=draftIds.filter(i=>i!==nearest[1]);
  else if(draftIds.length+review.routes.filter(r=>r.points).length>=8)return toast('Select up to eight routes.');
  else draftIds.push(nearest[1]);
 }else if(tool==='spot'){
  origin=fromScreen(x,y);$('line').checked=true;endTool();$('setOrigin').textContent='Ball spot set ✓'
 }else{
  if(tool==='safety'&&draft.length>=3)return toast('Up to three deep safeties can be marked.');
  v.pause();draft.push(fromScreen(x,y))
 }
 paint()
}
async function recalculate(auto){
 let snap=Math.round(Number($('snapTime').value)*play.rate),post=Math.round(Number($('postTime').value)*play.rate);
 if(!auto&&(!Number.isFinite(snap+post)||snap<0||snap>play.transforms.length-3||post<snap+2||post>=play.transforms.length))return toast('Choose a post frame at least 0.25 seconds after the snap, within the clip.');
 let values={snap,post,direction:Number($('direction').value)};
 if(origin)values.origin=origin;
 const id=job;
 $('apply').disabled=$('reset').disabled=true;
 try{
  const result=await api(job+'/adjust',JSON.stringify(auto?{}:values));
  if(id!==job)return;
  result.asset=play.asset;play=result;initReview();review.notes=$('notes').value;
  if(auto){origin=null;$('setOrigin').textContent='Mark ball spot'}
  endTool();resetMode();refresh();goFrame(play.snap);$('adjustments').hidden=true;
  toast(auto?'Restored automatic estimates':'Updated the routes and shell')
 }catch(e){toast(failure(e))}
 finally{$('apply').disabled=$('reset').disabled=false}
}
function saveFile(blob,suffix){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;
 a.download=sourceName.replace(/\.[a-z0-9]{2,5}$/i,'').replace(/[^\p{L}\p{N} ._-]/gu,'_').slice(0,80)+' - '+suffix;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
async function savePage(){
 v.pause();$('modal').close();$('save').disabled=true;
 try{
  toast('Preparing the offline review…');
  const id=job;
  let template,media;
  if(portable||pitchOnly){
   let copy=document.documentElement.cloneNode(true);
   const dataNode=copy.querySelector('#replayData')||copy.querySelector('#pitchData');
   dataNode.id='replayData';dataNode.textContent='';
   copy.querySelector('#pitchFilm').removeAttribute('src');
   for(const id of ['shelfTitles','cutTeam','cutPoint','cutAsk','cutEvidence','cutLabel1','cutLabel2','deskTitle','deskQuestion','deskEvidence','deskKeys','deskNote','deskCredit','deskStorage','mineTab'])copy.querySelector('#'+id)?.replaceChildren();
   copy.querySelector('#mineTab').textContent='My clips';
   copy.querySelector('#deskTitle').removeAttribute('title');
   copy.querySelector('#deskVideo').removeAttribute('src');
   copy.querySelector('body').removeAttribute('data-pitch-only');
   copy.querySelector('#returnDemo').hidden=true;
   copy.querySelector('video').removeAttribute('src');
   copy.querySelector('#dialogBody').textContent='';copy.querySelector('#toast').hidden=true;
   template='<!doctype html>'+copy.outerHTML;
   media=portable?portable.media:hostedDemo?await reelMedia({url:sampleURL}):'data:video/mp4;base64,'+sample.media;
   if(hostedDemo){
    copy.querySelector('body').removeAttribute('data-hosted-demo');
    copy.querySelector('#demoTeam').hidden=true;
    template='<!doctype html>'+copy.outerHTML
   }
  }else{
   const [markup,style,script,video]=await Promise.all(['/index.html','/app.css','/app.js',v.src].map(async(url,i)=>{
    const res=await fetch(url);if(!res.ok)throw Error('Open the clip again to export.');return i===3?res.blob():res.text()
   }));
   const close='</scr'+'ipt>';
   template=markup.replace('<link rel="icon" href="/mark.svg">','').replace('<link rel="stylesheet" href="/app.css">',()=>'<style>'+style+'</style>').replace('<script src="/app.js">'+close,()=>'<script type="application/json" id="replayData">'+close+'<script>'+script+close);
   media=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(video)})
  }
  if(job!==id)return;
  template=template.replace(/<script src="\/(team|checks|athlete)\.js"><\/script>|<link rel="stylesheet" href="\/(team|athlete)\.css">/g,'');
  template=template.replace(/<script type="application\/json" id="pitchData">[\s\S]*?<\/script>/,'');
  let data=JSON.stringify({play,review,media,name:sourceName,isDemo:inspectSample}).replace(/</g,'\\u003c');
  const needle='<script type="application/json" id="replayData">';
  if(!template.includes(needle))throw Error('Offline export failed. Try the still frame instead.');
  template=template.replace(needle,()=>needle+data);
  saveFile(new Blob([template],{type:'text/html;charset=utf-8'}),'Readback.html');
  toast('Review prepared. Open the downloaded HTML file in a browser.')
 }catch(e){toast(e.message||'Could not create the review.')}
 finally{$('save').disabled=false}
}
function saveFrame(){
 v.pause();$('modal').close();
 const pic=document.createElement('canvas');pic.width=play.w;pic.height=play.h+(inspectSample?102:68);
 const c=pic.getContext('2d');c.drawImage(v,0,0);c.drawImage(cv,0,0);
 c.fillStyle='#112b25';c.fillRect(0,play.h,play.w,68);
 c.fillStyle='#d1f85c';c.font='bold 24px Arial';c.fillText('Readback',24,play.h+42);
 c.fillStyle='#fff';c.font='21px Arial';c.fillText('Pre  '+label(review.preShell.count)+'     →     Post  '+label(review.postShell.count)+'       /       '+sec(v.currentTime),188,play.h+42);
 c.textAlign='right';c.font='16px Arial';c.fillText('Shell estimate  ·  Verify on film',play.w-24,play.h+41);
 if(inspectSample){
  c.fillStyle='#112b25';c.fillRect(0,play.h+68,play.w,34);
  c.textAlign='left';c.fillStyle='#c5dcd3';c.font='16px Arial';
  c.fillText('Adapted from “Milton Touchdown Pass to Davis” by elisfkc · Wikimedia Commons · Cropped, graded and annotated · CC BY-SA 2.0 · creativecommons.org/licenses/by-sa/2.0/',24,play.h+87,play.w-48)
 }
 pic.toBlob(blob=>saveFile(blob,'Frame.png'))
}
on('save',()=>{
 v.pause();
 modal('<h2>Save review</h2><p><strong>Interactive review</strong> includes the muted clip, editable overlays and notes. Share the HTML file with authorized staff. They can open it in a desktop browser without Readback.</p><p><strong>Still frame</strong> saves the current view and both shell labels as a PNG.</p><button class="primary" id="exportHTML">Download interactive review</button><button class="secondary" id="exportPNG">Download still frame</button>');
 on('exportHTML',savePage);on('exportPNG',saveFrame)
});
on('openHelp',()=>{
 v.pause();modal('<h2>Film guide</h2><p><strong>Start with one primary view.</strong> Use a steady high sideline shot of a pass, with the offense moving left or right. Include 1–2 seconds before the snap and the first several seconds after it. Use a 1.5–18 second landscape clip, up to 180 MB.</p><p><strong>Check the read.</strong> Green and gold paths trace likely releases. Blue S markers show possible deep safeties. Pre is 0.25s before the estimated snap when available. Post defaults to 1.5s after it or the last available sample.</p><p>Shell refers to visible deep alignment. A two-high look alone cannot establish Cover 2, quarters or match rules. Off-screen players, officials, collisions, camera cuts and late rotation can change the read.</p><p><strong>Film controls.</strong> Space toggles playback. Arrow keys step through the clip. Click a route to isolate it, or use the pencil to redraw. Hand-drawn routes stay visible in Live trails.</p><p><strong>Team room.</strong> Track a receiver and defender at the decision, add a second angle, then save a rep to assign it. A missing key requires review. The staff library persists on this Mac.</p><p><strong>Local only.</strong> Save before leaving. A new clip clears the current review. Saved HTML includes the muted video.</p>')
});
on('newClip',()=>{
 v.pause();modal('<h2>Start a new play?</h2><p>This clears the current film and edits from this session. Save the review first if you need it.</p><button id="confirmNew" class="primary">Clear and choose a clip</button><button id="stay" class="secondary">Keep reviewing</button>');
 on('confirmNew',()=>{$('modal').close();if(inspectSample)exitExample();else clearJob();$('file').click()});on('stay',()=>$('modal').close())
});
on('drop',e=>{if(e.target!==$('file'))$('file').click()});
$('file').onchange=e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length>1)studyRoom.personalInput(files,true);else if(files.length)processFilm(files[0])};
['dragenter','dragover','dragleave','drop'].forEach(key=>window.addEventListener(key,e=>{
 if($('readRoom').open||$('teamRoom')?.open||!showingSample&&$('filmDesk').open){if($('filmDesk').open)e.preventDefault();return}
 e.preventDefault();
 if(showingSample){
  const hinted=key==='dragenter'||key==='dragover';
  $('dropHint').hidden=!hinted||shelf.open||studyRoom.deskOpen();
  if(key==='drop')studyRoom.personalInput(e.dataTransfer.files);
  return
 }
 if($('home').hidden||portable)return;
 if(key==='drop'&&e.dataTransfer.files.length>1){$('drop').classList.remove('over');studyRoom.personalInput(e.dataTransfer.files,true);return}
 $('drop').classList.toggle('over',key==='dragover'||key==='dragenter');
 if(key==='drop')processFilm(e.dataTransfer.files[0])
}));
on('cancel',clearJob);
on('setEnd',()=>{
 if(pos()<play.snap+1)return toast('Move to the last route frame after the snap.');
 review.end=clamp(Math.round(pos()),play.snap+1,play.transforms.length-1);endTool();refresh()
});
on('defaultEnd',()=>{
 review.end=review.end<play.transforms.length-1?play.transforms.length-1:Math.min(play.snap+44,play.transforms.length-1);
 endTool();refresh()
});
on('playPause',togglePlay);
on('back',()=>{if(!tool||tool==='draw')goFrame(pos()-play.rate/24)});
on('forward',()=>{if(!tool||tool==='draw')goFrame(pos()+play.rate/24)});
$('speed').onchange=()=>{v.playbackRate=Number($('speed').value)};
on('full',async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if($('player').requestFullscreen)await $('player').requestFullscreen();
  else toast('Expand your browser window to enlarge the film.')
 }catch{toast('Full screen is unavailable in this browser.')}
});
on('overlay',canvasClick);
$('scrub').oninput=e=>{v.pause();v.currentTime=+e.target.value;paint()};
v.onplay=()=>{$('playPause').innerHTML=icon('pause');cancelAnimationFrame(raf);tick()};
v.onpause=()=>{$('playPause').innerHTML=icon('play');cancelAnimationFrame(raf);paint()};
v.onseeked=paint;v.ontimeupdate=paint;v.onloadeddata=paint;
for(let m of ['all','trail','clean'])on(m,()=>{if(tool)endTool();active=-1;renderRoutes();setMode(m)});
$('line').onchange=$('safeties').onchange=paint;
on('editShell',()=>{endTool();$('shellEdit').hidden=!$('shellEdit').hidden});
on('adjust',()=>{endTool();$('adjustments').hidden=!$('adjustments').hidden});
on('setSnap',()=>{
 let f=clamp(Math.round(pos()),0,play.transforms.length-3);
 $('snapTime').value=f/play.rate;$('postTime').value=Math.min(f+12,play.transforms.length-1)/play.rate
});
on('setPost',()=>{$('postTime').value=clamp(Math.round(pos()),0,play.transforms.length-1)/play.rate});
on('setOrigin',()=>{goFrame(+$('snapTime').value*play.rate);beginTool('spot')});
on('apply',()=>recalculate(false));on('reset',()=>recalculate(true));
on('pick',()=>{goFrame(play.snap);beginTool('select')});
on('draw',()=>{if(review.routes.length>=8)return toast('Remove a route before drawing another.');goFrame(play.snap);beginTool('draw')});
on('undo',()=>{draft.pop();paint()});on('discard',endTool);on('done',finishTool);
$('notes').oninput=()=>{review.notes=$('notes').value};
window.addEventListener('keydown',e=>{
 if($('readRoom').open||$('teamRoom')?.open)return;
 if(showingSample||!play||$('modal').open||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;
 if(e.key==='Escape'&&tool)return endTool();
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();togglePlay()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();$(e.key==='ArrowLeft'?'back':'forward').click()}
});
if(portable){
 sourceName=portable.name;$('workspace').textContent='Shared review';$('localLabel').textContent='Offline file';
 $('privacy').textContent='This review contains the film. Save a copy to keep new edits.';
 $('newClip').hidden=$('adjust').hidden=true;
 $('demoByline').hidden=!inspectSample;$('returnDemo').hidden=true;
 openFilm(portable.play,portable.media,portable.review)
}else{
 const id=location.hash.match(/^#review-([0-9a-f]{32})$/);
 if(id)processFilm(null,id[1]);
 setInterval(()=>{if(job&&play)fetch('/api/'+job+'/status').catch(()=>{})},120000);
}


// One-rep comparison. The key comes exclusively from a staff entry or a drawn example.
const readFields = {
 pre:['Pre-snap shell','0 high','1 high','2 high','3+ high'],
 post:['At decision','0 high','1 high','2 high','3+ high'],
 key:['Route key','Safety pair','Field safety','Boundary safety','Apex','Corner','Mike','Other'],
 cue:['Key reaction','Middle open','Post closes','Caps stem','Widens','Carries','Sits inside','Sits outside','Passes off','Other'],
 branch:['WR branch','Bend','Stay vertical','Settle','Break in','Break out','Stop','Other'],
 window:['QB window','Mike carries','Mike sits','Apex carries','Corner squats','Safety caps','Clear lane','Pressure','Other'],
 action:['QB decision','Target WR','Work next','Check down','Hot answer','Reset / escape','Other']
};
const common=['pre','post','key','cue','branch'], checks=[...common,'window','action'];
const why = {
 pre:'Rebuild the formation at the snap. Count the deep safeties together and leave an off-screen player unresolved.',
 post:'Freeze at the same stem depth. Trace each safety from the set to the decision before naming the middle.',
 key:'Name the defender controlling the receiver’s conversion. Separate that player from the defender who can take the throw away.',
 cue:'Hold the release constant. Change only the key’s leverage or rotation and make both players say what changed.',
 branch:'Keep the defense identical. Have the receiver walk the stem and break while the QB points to the expected landmark.',
 window:'Keep the conversion intact. Show the same stem against a defender sitting low and then carrying under the throw.',
 action:'Replay the window with the protection and outlet declared. Make the QB choose the ball location or the next answer on time.'
};
function readVerdict(staff,q,w,rep){
 const unknown=v=>!v||v==='Unclear'||v==='Other';
 const split=common.filter(k=>!unknown(q[k])&&!unknown(w[k])&&q[k]!==w[k]);
 const agree=[q.branch,w.branch].some(unknown)?'Branch unresolved':q.branch===w.branch?'Same branch':'Different branches';
 const hold=(title,reason)=>({title,reason,split,agree,state:'hold',misses:[]});
 if(rep==='miss')return hold('Scout look missed','Rebuild the defensive reaction on the card. Repeat the rep before evaluating the offense.');
 if(rep==='unclear')return hold('Rep unresolved','A blocked view, pressure or a broken play changed the rep. Recreate it with the keys visible.');
 if(staff&&rep==='ok'&&[q,w].some(a=>Object.hasOwn(a,'pin')&&!a.pin))return hold('Verify the read','A defender mark is missing. Use Team room to confirm the key and compare assignments.');
 if(staff&&(q.pin||w.pin)&&(!q.pin||!w.pin||Math.hypot(q.pin[0]-w.pin[0],q.pin[1]-w.pin[1])>3))return hold('Verify defender marks','The two marks need review. Confirm the defender on the decision frame in Team room.');
 if(!staff)return hold('Discussion only', 'The call or evidence is unconfirmed. Compare the two answers and locate the key. Leave the assignment ungraded.');
 if(checks.some(k=>unknown(staff[k])))return hold('Hold the grade','The call, view or staff answer needs review. Mark the decision point again with a clean look.');
 if(checks.some(k=>unknown(q[k]))||common.some(k=>unknown(w[k])))return hold('Read unresolved','At least one answer needs a second look. Locate the key on a wider angle and ask again with the outcome hidden.');
 const misses=[];
 for(const k of checks){
  const who=[...(q[k]!==staff[k]?['QB']:[]),...(common.includes(k)&&w[k]!==staff[k]?['WR']:[])];
  if(who.length)misses.push({k,who:who.join(' + ')});
 }
 const first=misses[0];
 if(!first)return {title:'Both match the rule',state:'pass',reason:'The reported reads fit this install. Verify the actual stem, timing and ball placement on the full rep.',misses,agree,split};
 let title=first.who+' · '+({pre:'pre-snap picture',post:'rotation read',key:'defender ID',cue:'key reaction',branch:'route conversion',window:'throwing window',action:'ball decision'})[first.k];
 if(first.k==='branch'&&q.branch===w.branch)title='Both chose the wrong branch';
 if(first.k==='action'&&q.branch===w.branch)title='Route right, QB decision off';
 return {title,state:'review',reason:why[first.k],misses,agree,split}
}
const scenarios=[
 {name:'Mike carries',post:'2 high',cue:'Middle open',branch:'Bend',window:'Mike carries',action:'Check down',
 line:'Both expect the bend. The Mike gains depth under it. The back is free, so the QB should come off the bend.',
 scout:'Hold both safeties wide. Send the Mike up the inside shoulder of field #2. Give the back a clean angle underneath.',
 fix:'Keep both safeties split. Alternate the Mike carrying the bend and sitting short. Keep the WR on the bend and make the QB change answers.'},
 {name:'Mike sits',post:'2 high',cue:'Middle open',branch:'Bend',window:'Mike sits',action:'Target WR',
 line:'The safeties widen and the Mike settles short. Here the lane above him is clean. A vertical stem past the conversion point misses the window.',
 scout:'Widen both safeties again. Keep the Mike below the bend and the apex underneath. Leave the lane above the Mike open.',
 fix:'Show this split look twice. Walk the stem to +14, bend inside, then change only the Mike’s depth. The QB must identify the new window.'},
 {name:'Late spin',post:'1 high',cue:'Post closes',branch:'Stay vertical',window:'Apex carries',action:'Work next',
 line:'The field safety closes the post and the boundary safety spins down. The field apex carries #2. This tag keeps the stem vertical and moves the QB on.',
 scout:'Start split. Spin the boundary safety down, close the post with the field safety and carry field #2 with the apex.',
 fix:'Alternate the late spin and the split look from the same alignment. Call the middle at +14. On the spin, keep #2 vertical and progress off a carried seam.'}
];
function repKey(i){
 const {post,cue,branch,window,action}=scenarios[i];
 return {pre:'2 high',post,key:'Safety pair',cue,branch,window,action}
}
function exampleReads(i){
 const staff=repKey(i),q={...staff},w={...staff};
 delete w.window;delete w.action;
 if(i===0)q.action='Target WR';
 if(i===1)w.branch='Stay vertical';
 if(i===2){q.post=w.post='2 high';q.cue=w.cue='Middle open';q.branch=w.branch='Bend'}
 return {staff,q,w}
}

// Original half-field teaching board. Coordinates are diagram yards, facing upfield.
function readBoard(variant,t,finish){
 const spin=variant===2, rise=variant===0, p=Math.min(t,1), extra=Math.max(0,t-1);
 const X=x=>x*18,Y=y=>410-y*16.4;
 const lime='#d7fb5e',aqua='#83e7f9',gold='#ffd083',off='#e9f5ec',chalk='#658e7b';
 const pts=path=>path.map(([x,y])=>X(x)+','+Y(y)).join(' ');
 let b='<svg viewBox="0 0 960 545" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two by two formation on the left hash. Offense attacks up the board. Follow the field slot, safeties, Mike and field apex.">';
 const txt=(x,y,s,c=off,size=16,anchor='middle')=>b+=`<text x="${x}" y="${y}" font-family="Arial, sans-serif" font-size="${size}" font-weight="700" text-anchor="${anchor}" fill="${c}">${s}</text>`;
 const line=(x,y,x2,y2,c,w=1,d=0)=>b+=`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${d?'stroke-dasharray="'+d+'"':''}/>`;
 const trace=(a,c,w=4,d=0,op=1)=>b+=`<polyline points="${pts(a)}" fill="none" stroke="${c}" opacity="${op}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${d?'stroke-dasharray="'+d+'"':''}/>`;
 b+='<rect width="960" height="545" fill="#103b32"/>';
 for(let y=-5;y<=20;y++){
  const v=Y(y);
  if(y%5===0){
   line(0,v,960,v,!y?'#c4ded0':y===15?'#72987a':'#356051',!y?2:1,y===15?'9 6':0);
   if(y>0&&y<=20)for(const x of [124,836])txt(x,v-7,'+'+y,'#81a996',15)
  }else for(const x of [1,20,33.333,52.333])line(X(x)-6,v,X(x)+6,v,chalk,1.5)
 }
 line(480,34,480,404,'#416e5d',1,'4 8');
 txt(25,29,'BOUNDARY',off,16,'start');txt(935,29,'FIELD',lime,16,'end');
 txt(480,28,'MIDDLE','#83a99b',14);
 txt(25,530,'LEFT HASH   /   2 × 2',off,15,'start');
 txt(935,530,'OFFENSE   ↑',off,15,'end');
 function dot(x,y,label,c,def=false,r=16){
  const a=X(x),v=Y(y);
  if(!label&&def){line(a-7,v-7,a+7,v+7,c,3);line(a-7,v+7,a+7,v-7,c,3);return}
  b+=`<circle cx="${a}" cy="${v}" r="${r}" fill="${label&&c!==off?c:'#12382f'}" stroke="${c}" stroke-width="${def?3:2.7}"/>`;
  if(label)txt(a,v+6,label,c===off?off:'#112b25',label.length>1?15:18);
 }
 const mid=[35.33,14],end=spin?[35.33,21]:[27.4,20.6];
 const tween=(a,z,k)=>[a[0]+(z[0]-a[0])*k,a[1]+(z[1]-a[1])*k];
 let players=[];
 function motion(a,z,c,label,def=true,lw=3,way=null){
  let f=way?tween(way,z,extra):tween(a,z,p);
  if(way&&p<1)f=tween(a,way,p);
  if(t>.02)trace(way&&t>1?[a,way,f]:[a,f],c,lw,def?'8 7':0,c===off?.45:.93);
  players.push(()=>dot(...f,label,c,def,label?16:9))
 }
 // Four down, two stacked linebackers, a field nickel, two corners and two safeties.
 for(const x of [15.7,18.5,21.7,24.6])dot(x,1.1-p*.38,'','#9abcae',true);
 for(const x of [16,18,20,22,24])dot(x,-.7-p*.9,'',off,false,9);
 dot(20,-4.8-p*1.55,'Q',off);
 motion([2.7,-.5],[2.7,15.2],off,'1',false);
 motion([12,-2],[16.3,14],off,'2',false);
 motion([50.6,-.5],[50.6,15.2],off,'1',false);
 const back=tween([23,-4.5],[27.4,-2],Math.min(1,p*2.65));
 const outlet=p<=.38?back:tween([27.4,-2],[25.1,2.95],(p-.38)/.62);
 if(p>.02)trace(p<=.38?[[23,-4.5],back]:[[23,-4.5],[27.4,-2],outlet],off,3,0,.55);
 players.push(()=>dot(...outlet,'R',off));
 motion([3.7,5.8],[4.7,17.5],'#a9cabc','');
 motion([49.7,6.7],[48.7,17.5],'#a9cabc','');
 motion([14.5,4.5],[17,8.3],'#a9cabc','');
 motion([17,12.4],spin?[10.2,6.5]:[9.8,18.6],aqua,'S');
 motion([35,12.4],spin?[26.7,19.1]:[43.8,18.6],aqua,'S');
 motion([31.5,4.1],spin?[33,13.8]:[38,6.2],aqua,'A');
 motion([24.8,4.8],rise?[30.2,14.7]:[25.6,6.1],gold,'M',true,4);
 if(finish&&t>=1){
  trace([mid,end],lime,4,'5 9',.58);

 }
 motion([35.33,-2],end,lime,'2',false,5,mid);
 for(const f of players)f();
 if(p>.99&&!extra)txt(666,174,'+14',lime,16,'start');
 b+='</svg>';return b
}


// The two practice answers are intentionally different. They are not statements by UCF players.
const stopGoFrame=2.5;
function stopGoRep(example=false){
 return {mode:'film',quick:true,stage:example?'example':'qb',title:'Far #1 · Stop or go?',freeze:stopGoFrame,
  prompt:'At the freeze, is the corner holding his cushion or is the receiver closing it?',
  staff:null,rep:'none',fix:'Keep the split and release the same. Have the corner bail on one rep and squat on the next. Ask both players when the stop converts to a go.',
  q:example?{key:'Corner',cue:'Cushion holds',branch:'Stop',note:'I expect #1 to throttle down and work back to me.'}:null,
  w:example?{key:'Corner',cue:'Cushion closes',branch:'Stay vertical',note:'I can close the gap. Keep climbing past the corner.'}:null}
}
// Compare independent responses in teaching order, including when the install is unverified.
function filmDifference(s){
 const {q,w}=s;
 const keys=s.quick?['cue','branch']:common;
 const valid=v=>v&&v!=='Unclear'&&v!=='Other';
 const d=readVerdict(s.staff,q,w,s.rep);
 const first=keys.find(k=>d.split.includes(k));
 const missing=keys.some(k=>!valid(q[k])||!valid(w[k]));
 const branchKnown=valid(q.branch)&&valid(w.branch);
 const names={pre:'Pre-snap shell',post:'Post-snap shell',key:'Route key',cue:s.study?.read||(s.quick?'Corner cushion':'Key reaction'),branch:'Route choice'};
 const diff=branchKnown&&q.branch!==w.branch;
 const shared=branchKnown&&q.branch===w.branch;
 const name=first?names[first]:missing?'Read incomplete':d.state==='review'?d.title:d.state==='hold'&&!s.quick?'Review evidence':'Reads align';
 const title=!first&&d.state==='review'?d.title:diff?(first==='branch'&&!missing?'Same cue. Different routes.':s.quick&&first==='cue'?(s.study?'Same key. Different reads.':'Same corner. Different reads.'):'Different route choices.'):
  !shared?'Route choice unresolved.':first?'Same route. Different reads.':missing?'Same route. Check the cue.':'Both expect the same route.';
 const next=s.fix||(s.rep==='miss'?'Repeat the called defensive reaction before grading this pair.':s.rep==='unclear'?'Find a clean rep with the key visible.':
  first?why[first]:missing?'Recheck the key from a wider angle.':d.state==='review'?d.reason:'Change the defensive reaction. Test the same two players on a fresh rep.');
 const action=s.study?(first==='cue'?'Agree on the '+s.study.read.toLowerCase()+' before calling the route.':first==='branch'?'Check the conversion rule and name the landmark.':missing?'Check the missing read together.':'Change the reaction and repeat the read.'):s.quick?diff?'Agree on the cushion that triggers the stop.':!shared?'Replay the stem from a wider angle.':first?'Clarify the cue even though the routes match.':missing?'Verify the corner’s cushion together.':'Change the cushion and test it again.':(first?'Check the '+name.toLowerCase()+' first.':missing?'Review the missing evidence.':'Verify both answers against the call.');
 return {d,keys,missing,first,name,diff,shared,title,next,action}
}
function filmModel(s,play,publicFilm,example=false,review=null){
 const {d,keys,first,name,diff,shared,title,next,action,missing}=filmDifference(s);
 const response=a=>{
  const b={key:a.key||'Unclear'};for(const k of keys)b[k]=a[k]||'Unclear';
  if(a===s.q&&!s.quick){b.window=a.window||'Unclear';b.action=a.action||'Unclear'}
  if(a.pin)b.pin=a.pin.map(n=>Math.min(100,Math.max(0,+n||0)));
  return b
 };
 const shell=side=>{
  const x=review?.[side]||play[side]||{};
  return {count:x.count??null,time:(x.frame||0)/play.rate}
 };
 return {example,publicFilm,study:s.study,quick:!!s.quick,focus:s.title,cut:s.freeze,snap:play.snap/play.rate,
  duration:play.duration,pre:shell('preShell'),post:shell('postShell'),
  q:response(s.q),w:response(s.w),first:first||'',gap:name,diff,shared,title,action,missing,
  next,grade:d.state==='hold'?'No assignment grade':d.state==='pass'?'Matches staff rule':'Review staff rule',
  splits:d.split.filter(k=>keys.includes(k)),keys,
  values:keys.map(k=>[readFields[k][0],s.q[k],s.w[k],k])}
}

// Each double-camera movie holds one 16:9 feed above the other. All views use
// the same decoded frame, including on a seek or on an exported paired replay.
function angleRep(study,example=false){
 const answer=([cue,route])=>example?{key:study.key,cue:study.cues[cue][0],branch:study.routes[route][0]}:null;
 return {mode:'film',quick:true,study,stage:example?'example':'qb',title:study.title,freeze:study.cut,
  prompt:study.prompt,staff:null,rep:'none',fix:study.fix,q:answer(study.choices[0]),w:answer(study.choices[1])}
}
function angleScreen(m,interval=0){
 const a=m.study,dual=a.cams.length>1,clipEnd=(a.frames-1)/24,cut=a.cut;
 const stops=interval?Array.from({length:8},(_,i)=>i*interval):[0,2.5,5.5,8.25,11,14.75,19.25,22],names=['The look','Freeze','QB read','WR read','Compare','Outcome','Next rep'];
 const eventTimes=[0,a.snap,cut,a.throw,a.caught,clipEnd-.03,clipEnd+.001],events=['Set','Snap','Decision','Throw','Catch','Finish'];
 const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v)),mix=(x,y,u)=>x+(y-x)*u;
 const offset=t=>(t<a.snap?'−':'+')+Math.abs(t-a.snap).toFixed(2)+' s';
 const led=m.example?'Sample answers':'Your answers';
 const join=(str,k)=>str==='Unclear'?(k.startsWith('QB')?'QB':'WR')+' leaves the finish open.':k+' · '+str;
 const difference=m.first==='cue'?'The first difference is the '+a.read.toLowerCase()+'.':m.first==='branch'?'They agree on the cue. Check the rule for the break.':m.missing?'A read is missing. Ask for another look.':'Both reported the same reaction and finish.';
 const titles=[a.title,a.focus,join(m.q.branch,'QB expects'),join(m.w.branch,'WR chooses'),m.title,a.result,a.takeaway];
 const notes=[a.prompt,a.hint,a.key+'   /   '+m.q.cue,a.key+'   /   '+m.w.cue,difference,a.detail,a.fix];
 const state={camera:'auto',raw:false};
 const spoken=k=>state.raw?a.game+' · '+events[k]:[a.game,led,titles[k],notes[k]].join(' · ');
 function timing(seconds){
  const cuts=state.raw?eventTimes:stops,t=clamp(seconds,0,cuts.at(-1)-.00001),k=cuts.findIndex(v=>v>t)-1,age=t-cuts[k];
  if(state.raw)return {k,time:Math.min(clipEnd,t),age,t,speed:t<clipEnd?1:0,f:t*8};
  let time=cut,speed=0;
  if(k===0){time=Math.min(a.snap-.08,age*.55);speed=time<a.snap-.08?.55:0}
  if(k===1){speed=(cut-a.snap+.08)/2.38;time=Math.min(cut,a.snap-.08+age*speed);if(time>=cut)speed=0}
  if(k===5){speed=(clipEnd-cut)/4.15;time=Math.min(clipEnd,cut+age*speed);if(time>=clipEnd)speed=0}
  return {k,time,age,t,speed,f:time*8}
 }
 function draw(c,film,seconds){
  const {k,time,age}=timing(seconds),raw=state.raw,view=state.camera;
  const decision=Math.abs(time-cut)<.022,playback=raw||k===5,compare=!raw&&k===4;
  const green='#d1f85c',blue='#85e4ff',ink='#0b211b',panel='#16372e',line='#35584c',paper='#f1f8f2',sub='#bed6cd',dim='#95b8ac',amber='#ffd081';
  const face='"Helvetica Neue", Helvetica, Arial, sans-serif',mono='Menlo, Consolas, monospace';
  function text(s,x,y,z,color=paper,w=1520,bold=true,align='left',font=face){
   c.fillStyle=color;c.font=(bold?'bold ':'')+z+'px '+font;c.textAlign=align;c.textBaseline='middle';c.fillText(String(s),x,y,w)
  }
  const cap=(s,x,y,col=dim,w=700,right=false,z=18)=>text(s,x,y,z,col,w,true,right?'right':'left',mono);
  function wrap(s,x,y,z,w,col=paper,bold=true,rows=3){
   c.font=(bold?'bold ':'')+z+'px '+face;let row='',i=1;
   for(const word of s.split(' ')){
    if(i<rows&&row&&c.measureText(row+' '+word).width>w){text(row,x,y,z,col,w,bold);row='';i++;y+=z*1.23}
    row+=(row?' ':'')+word
   }
   if(row)text(row,x,y,z,col,w,bold)
  }
  function rect(x,y,w,h,r,col,stroke){
   c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill();
   if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke()}
  }
  function path(p,col,width,dash=[]){
   c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.lineJoin=c.lineCap='round';c.lineWidth=width;c.setLineDash(dash);c.strokeStyle=col;c.stroke();c.setLineDash([])
  }
  function thin(y,x=1194,w=334){path([[x,y],[x+w,y]],line,2)}
  function ring(x,y,col,rx=19,h=7){
   c.beginPath();c.ellipse(x,y,rx,h,0,0,Math.PI*2);c.lineWidth=8;c.strokeStyle='#0b211be6';c.stroke();c.lineWidth=4;c.strokeStyle=col;c.stroke()
  }
  function arrow(p,col,u){
   const q=[p[0]];
   for(let j=0;j<2;j++){
    const v=clamp(u*2-j);if(v<=.001)break;
    q.push([mix(p[j][0],p[j+1][0],v),mix(p[j][1],p[j+1][1],v)])
   }
   if(q.length<2)return;
   path(q,ink,10,[13,10]);path(q,col,6,[13,10]);
   const [b,e]=q.slice(-2),angle=Math.atan2(e[1]-b[1],e[0]-b[0]);
   const end=n=>[e[0]-18*Math.cos(angle+n),e[1]-18*Math.sin(angle+n)];
   path([end(.57),e,end(-.57)],ink,11);path([end(.57),e,end(-.57)],col,6)
  }
  function camera(n,x,y,W,H,opt={}){
   const pair=opt.pair,who=opt.who,roleColor=who==='QB'?blue:green;
   const projection=!!who&&decision;
   const hasRoute=!n||a.paths[n]?.length;
   const [cx,cy,z]=a.zoom[n],zoom=pair?z:1,sw=1280/zoom,sh=sw*H/W;
   const sx=clamp(cx-sw/2,0,1280-sw),sy=clamp(cy-sh/2,0,720-sh);
   const point=([x,y])=>[(x-sx)*W/sw,(y-sy)*H/sh];
   c.save();c.translate(x,y);c.beginPath();c.roundRect(0,0,W,H,15);c.clip();
   if(n&&time<a.starts-.0001){
    rect(0,0,W,H,12,panel);
    text('Behind the QB',W/2,H/2-24,32,paper,W-32,true,'center');
    text('Replay starts at the snap',W/2,H/2+24,23,sub,W-40,false,'center');c.restore();return
   }
   c.drawImage(film,sx,sy+720*n,sw,sh,0,0,W,H);
   const set=time<a.snap-.06&&!n;
   function mark(pos,name,col,side,up=100){
    const [px,py]=point(pos),tx=clamp(px+side*56,40,W-43);
    let ty=py-up;
    if(ty<30)ty=py+76;
    const stem=ty<py?-1:1;
    const pts=[[px+side*9,py+stem*(stem>0?11:36)],[tx,ty-16*stem]];
    path(pts,ink,5);path(pts,col,2.5);
    const b=27+name.length*12;rect(tx-b/2,ty-17,b,34,8,col);
    text(name,tx,ty+1,18,ink,b-9,true,'center',mono);ring(px,py,col,W>900?23:18)
   }
   if(set&&!raw&&k===0){
    const side=a.set[0][0]<a.set[1][0]?-1:1;
    for(let j=0;j<2;j++)mark(a.set[j],a.setTags[j],j?blue:green,j?-side:side,86)
   }
   if(decision){
    if(hasRoute){
     const [r,d]=a.marks[n],dir=r[0]<d[0]?-1:1;
     if(projection&&m.quick){
      const ans=who==='QB'?m.q:m.w,idx=a.routes.findIndex(row=>row[0]===ans.branch);
      if(idx>=0)arrow([r,...a.paths[n][idx]].map(point),roleColor,clamp((age-.04)/.76))
     }
     mark(r,a.tag,green,dir,pair?106:122);mark(d,a.keyTag,blue,-dir,pair?91:114)
    }else{
     mark(a.marks[n][0],'QB',blue,1,159);
     rect(18,H-56,W-36,39,8,'#0b211beb');text('Slot off screen   /   Check the wide view',W/2,H-36,20,paper,W-54,true,'center')
    }
   }
   c.restore()
  }
  function colCam(n,x,y,w,h,desc){
   rect(x,y,w,h,18,panel,line);cap(a.cams[n].toUpperCase(),x+22,y+34,n?blue:green,365);
   cap(offset(time),x+w-22,y+34,paper,144,true);
   camera(n,x+10,y+65,w-20,(w-20)*9/16);
   wrap(desc,x+24,y+h-83,23,w-48,sub,false,3)
  }
  function compareCard(i){
   const x=i?810:44,col=i?green:blue,role=i?'WR':'QB',answer=i?m.w:m.q;
   rect(x,99,746,594,18,panel,line);
   cap(i?'WR   /   CHOSEN ROUTE':'QB   /   EXPECTED ROUTE',x+22,136,col,443,false,20);
   cap(offset(cut),x+721,136,sub,165,true,19);
   const n=dual&&((!i&&view==='split')||(view==='reverse'&&(a.id==='michigan'||!i)))?1:0;
   camera(n,x+14,172,718,359,{pair:true,who:role});
   cap(a.read.toUpperCase(),x+25,565,dim,310);cap('ROUTE',x+388,565,dim);
   path([[x+359,549],[x+359,639]],line,2);
   text(answer.cue,x+25,611,34,paper,311);text(answer.branch,x+388,611,35,col,332);
   text(a.cams[n]+'   /   '+(n&&a.id==='wsu'?'Receiver outside the frame':a.routes.some(v=>v[0]===answer.branch)?'Dashed path is a prediction':'No route selected'),x+25,663,20,sub,680,false)
  }
  c.save();rect(0,0,1600,900,0,ink);
  rect(43,25,49,49,13,green);path([[56,61],[66,51],[66,40],[81,40]],ink,4);path([[75,34],[81,40],[75,46]],ink,4);path([[74,54],[83,62]],ink,4);
  text('Readback',109,51,34,paper,177);path([[301,35],[301,68]],line,2);
  text(a.game,330,51,28,paper,526);cap(a.situation,900,52,green,380);
  text(raw?'Film study':led+'   /   Call unknown',1555,52,20,raw?sub:amber,299,true,'right');
  const receiver=k===2?'QB':k===3?'WR':null;
  const autoSplit=(k===1||k===5||raw)&&dual;
  const split=dual&&(view==='split'||(view==='auto'&&autoSplit))&&!compare;
  const alt=dual&&(view==='reverse'||(view==='auto'&&k===2&&a.id==='michigan'&&!raw));
  const showResult=!raw&&k===5&&time>=(a.id==='wsu'?5.34:a.caught-.04);
  if(compare) {compareCard(0);compareCard(1)}
  else if(split){
   const left=raw?'Use the wide shot to follow the receiver’s stem.':k===5?'Estimated shell   /   '+a.pre+'  →  '+a.post+'. '+(a.id==='michigan'?'Check the safety’s width.':'Track the slot to the boundary.'):k===1?'Find '+a.tag+' and check the spacing before the throw.':k===0?a.prompt:receiver?receiver+'   /   '+(k===2?m.q:m.w).branch:a.instruction;
   const right=playback?(a.id==='michigan'?'Check the throwing lane between the rushers.':'Watch the ball leave Minshew’s hand, then find the catch.'):a.extra;
   colCam(0,44,100,746,600,left);colCam(1,810,100,746,600,right)
  }else{
   const n=alt&&time>=a.starts?1:0;
   rect(44,100,1096,601,18,panel,line);
   cap(a.cams[n].toUpperCase()+(alt&&!n?'    /    REPLAY STARTS AT SNAP':''),66,137,green,735,false,20);
   cap(offset(time)+'    /    EST. SNAP',1116,137,sub,308,true);
   const role=raw?null:receiver;
   camera(n,56,171,1072,518,{who:role,pair:!raw&&!!role});
   const x=1192;rect(1162,100,394,601,18,panel,line);cap(a.subject.toUpperCase(),x,144,green,329);
   if(!raw&&receiver){
    const player=k===2?m.q:m.w,col=k===2?blue:green;
    text(receiver+' read',x,208,44,paper,320);thin(248);
    cap(a.read.toUpperCase(),x,297);text(player.cue,x,346,34,paper,331);
    rect(x-4,394,343,132,13,k===2?'#163f43':'#2a4d31');
    cap(k===2?'EXPECTED ROUTE':'CHOSEN ROUTE',x+15,431,col,306);
    text(player.branch,x+15,479,36,col,309);
    wrap(n&&a.id==='wsu'?'The receiver is outside the tight frame.':player.branch==='Unclear'?'No finish selected.':'Dashed path shows the prediction.',x,587,24,330,sub,false,3)
   }else{
    wrap(playback?'Defensive shell':k===6?'Next rep':a.title,x,213,37,329,paper,true,2);
    thin(300);
    if(k===6&&!raw){
     cap('SCOUT LOOK',x,345);wrap(a.takeaway,x,397,27,328,paper,true,4);thin(542);text('No assignment grade',x,620,24,amber,326)
    }else{
     cap(playback?'PRE-SNAP':'KEY',x,346);
     text(playback?a.pre:a.key,x,391,32,paper,329);thin(439);
     cap(playback?'AT THE READ':'DECISION',x,484);
     text(playback?(time<cut?'—':a.post):offset(cut),x,533,33,blue,326);
     wrap(playback?a.shell:'Same cutoff for both players.',x,600,21,330,sub,false,3)
    }
   }
  }
  let title=titles[k],note=notes[k];
  if(raw){title=events[k]+'   /   '+offset(time);note=a.extra}
  else if(k===5){title=showResult?a.result+'   /   '+a.game:split?'One throw. Two angles.':'Watch where the ball goes.';note=showResult?a.detail:a.shell}
  else if(k===2||k===3)note=a.key+'   /   '+(k===2?m.q:m.w).cue+'   /   '+(k===2?'WR':'QB')+' answer hidden.';
  else if(k===4)note=difference+' '+(m.shared?'They chose the same finish.':m.diff?'They chose different finishes.':'');
  else if(k===6){title=m.first?'First difference   /   '+m.gap:m.missing?'Check the missing read':'The reported reads agree.';note=a.fix}
  text(title,44,751,39,paper,1078);wrap(note,45,801,23,1070,sub,false,2);
  cap((raw?'FILM':String(k+1).padStart(2,'0')+' / 07'),1160,750,green);
  cap((raw?'FRAME '+Math.round(time*24):names[k]).toUpperCase(),1555,750,sub,240,true);
  const progress=raw?eventTimes:stops;
  const seg=395/(progress.length-1);
  for(let i=0;i<progress.length-1;i++){
   const w=seg-6,x=1160+i*seg;if(!raw)rect(x,798,w,6,3,line);
   if(i<=k&&!raw)rect(x,798,i<k?w:clamp(age/(progress[k+1]-progress[k]))*w,6,3,green)
  }
  const fox=!!a.original;
  text(a.credit+'   /   '+(fox?'FOX College Football Highlights':'SMU vs Louisville 2025')+'   ·   '+a.license+'   ·   '+(fox?'Retimed, paired':'Cropped')+', muted and annotated',45,870,16,dim,840,false);
  text((fox?a.original.replace('https://www.','')+'   ·   ':'Wikimedia Commons   ·   ')+a.licenseURL.replace('https://',''),1555,870,16,dim,652,false,'right')
  c.restore()
 }
 return {draw,timing,spoken,state,events,eventTimes,stops,names,count:names.length,duration:stops.at(-1),clipEnd}
}

// One canvas renderer for the in-app player, portable staff replay and exported MP4.
function readScreen(model,tracks,interval=0){
 if(model.study)return angleScreen(model,interval);
 const m=model,sample=m.publicFilm&&m.quick,quick=m.quick,ft=m.cut;
 const blue='#85e4ff',green='#d1f85c',amber='#ffd081',paper='#f3f8f3',secondary='#bed1c8',
       dim='#8fb2a3',ink='#102a23',base='#0b211b',panel='#15362c',divider='#36594c';
 const w=1096,h=616.5,at=i=>stops[i],stops=interval?Array.from({length:8},(_,i)=>i*interval):[0,4,7.5,12,16.5,23,29.5,36];
 const names=['The look','Freeze','QB read','WR read','Compare','Outcome','Next rep'];
 const count=names.length,duration=stops[count];
 const clamp=(a,l=0,r=1)=>Math.min(r,Math.max(l,a)),mix=(a,b,n)=>a+(b-a)*n;
 const ease=n=>clamp(n)**2*(3-2*clamp(n));
 const answer=a=>a.branch==='Stay vertical'?'Go':a.branch;
 const prompt=quick?'Does far #1 stop or go?':m.focus;
 const delta=ft-m.snap,stamp='+'+Math.max(0,delta).toFixed(2)+' s';
 const close=m.title;
 const viewTag=m.example?'Sample answers': 'Submitted answers';
 const stageTime=i=>(i<10?'0':'')+i;
 const cueLine=a=>quick?a.cue==='Cushion holds'?'The corner keeps his depth.':a.cue==='Cushion closes'?'The receiver closes the gap.':'Cushion is unclear.':(a.key||'Unclear')+'  /  '+(a.cue||'Unclear');
 const means=a=>a.branch==='Stop'?'Throttle down and work back to the ball.':a.branch==='Stay vertical'?'Keep climbing up the field.':'Leave the route open for discussion.';
 const explain=m.first?m.gap+'  ·  '+m.q[m.first]+'  /  '+m.w[m.first]:m.missing?'Ask for a clearer look before grading.':'Both players reported the same cue and route.';
 const mainGap=m.gap;
 const titles=[prompt,quick?'Read the space between #1 and the corner.':'Where does the route decision happen?',
  quick?'QB expects '+(answer(m.q)==='Go'?'a go.':answer(m.q)==='Stop'?'a stop.':'an unclear route.'):'QB expects '+m.q.branch.toLowerCase()+'.',
  quick?(answer(m.w)==='Go'?'WR chooses to go.':answer(m.w)==='Stop'?'WR chooses to stop.':'WR leaves it open.'):'WR chooses '+m.w.branch.toLowerCase()+'.',
  close,sample?'The film shows a 19-yard touchdown.':'Now watch the route finish.',m.action];
 const notes=[quick?'The QB predicts the route. The receiver answers independently. Then we roll the film.':'The QB predicts the receiver’s finish. The receiver answers separately.',
  quick?'Watch the far sideline. Both players get this exact frame before the throw.':'Both players see the same cutoff. Watch the marked key before deciding.',
  quick?cueLine(m.q)+' '+means(m.q):'QB reads '+cueLine(m.q)+'. The receiver’s answer is hidden.',
  quick?cueLine(m.w)+' '+means(m.w):'WR reads '+cueLine(m.w)+'. The QB’s answer stays hidden until comparison.',
  quick&&m.first==='cue'?'The first difference is the cushion. '+(m.diff?'The QB and WR expect different finishes.':m.shared?'They still choose the same route.':'The finish is unresolved.'):explain,
  sample?'Milton to Davis. The result cannot tell us what either player was thinking.':'Check the stem and timing against the two answers. Keep execution separate.',
  quick?'Same split and release. Alternate bail and squat. Have both players call the route.':m.next];
 const spoken=k=>[names[k]+'.',viewTag+'.',titles[k],notes[k]].join(' ');
 function timing(seconds){
  const t=clamp(seconds,0,duration-.00001), k=stops.findIndex(u=>u>t)-1,age=t-at(k);
  let time=ft,speed=0;
  const hold=(a,b,x)=>{
   time=Math.min(b,a+x*age);speed=time>=b?0:x;
  };
  const start=Math.max(0,Math.min(m.snap-.25,ft-.1));
  if(k===0)hold(Math.max(0,start-1),start,1);
  if(k===1)hold(Math.max(start,ft-3.1),ft,clamp((ft-start)/3,.25,1));
  if(k===5)hold(ft,sample?47/8:Math.min(m.duration-.055,ft+6.15),sample?.5625:clamp((m.duration-ft-.20)/6,.25,1));
  return {t,k,age,speed,time:Math.max(0,time),f:Math.max(0,time)*8}
 }
 function draw(c,film,seconds){
  const {t,k,age,speed,time,f}=timing(seconds);
  const mono='Menlo, Consolas, monospace',font='"Helvetica Neue", Helvetica, Arial, sans-serif';
  const text=(str,x,y,size,color=paper,bold=false,width=1600,align='left',type=font)=>{
   c.save();c.font=(bold?'bold ':'normal ')+size+'px '+type;c.textBaseline='middle';c.textAlign=align;c.fillStyle=color;
   c.fillText(String(str),x,y,width);c.restore()
  };
  const cap=(s,x,y,color=dim,width=800,align='left',size=18)=>text(s,x,y,size,color,true,width,align,mono);
  function box(x,y,width,height,r,col,border=null){
   c.beginPath();c.roundRect(x,y,width,height,r);c.fillStyle=col;c.fill();
   if(border){c.lineWidth=1.5;c.strokeStyle=border;c.stroke()}
  }
  function dot(x,y,r,col,border='',lw=2){
   c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill();
   if(border){c.lineWidth=lw;c.strokeStyle=border;c.stroke()}
  }
  function line(points,col,lw=2,dash=[]){
   c.save();c.lineCap=c.lineJoin='round';c.lineWidth=lw;c.strokeStyle=col;c.setLineDash(dash);c.beginPath();
   for(let j=0;j<points.length;j++){if(j)c.lineTo(...points[j]);else c.moveTo(...points[j])}
   c.stroke();c.restore()
  }
  const rule=(y,x=1194,end=1526)=>line([[x,y],[end,y]],divider,1.6);
  function wrap(s,x,y,width,z,col=secondary,bold=false,max=3,step=1.32){
   c.save();c.font=(bold?'bold ':'normal ')+z+'px '+font;
   const words=s.split(/\s+/);let a='',i=0;
   for(const word of words){
    if(a&&c.measureText(a+' '+word).width>width){
      if(i===max-1){a=a+'…';break}
      text(a,x,y+z*i++*step,z,col,bold,width);a=word
    }else a+=(a?' ':'')+word
   }
   if(a)text(a,x,y+i*z*step,z,col,bold,width);
   c.restore()
  }
  function tag(label,x,y,col,dark=false){
   const width=label.length*11.2+30;
   box(x-width*.5,y-18,width,36,9,dark?'rgba(8,29,22,.90)':col);
   cap(label,x,y+1,dark?col:ink,width-12,'center',18)
  }
  function ring(x,y,rx,ry,col){
   c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);
   c.strokeStyle='#092b24';c.lineWidth=8;c.stroke();c.strokeStyle=col;c.lineWidth=4;c.stroke()
  }
  function caption(x,y,label,col,side,up=100){
   const u=x+side*45,v=y-up;
   line([[x,y-58],[u,v+16]],'#0d2a20',5);
   line([[x,y-58],[u,v+16]],col,2.5);
   tag(label,u,v,col)
  }
  function sketch(a,z,d,color,progress){
   // Dashed schematic choice from the common freeze, never treated as an observed track.
   const pts=[a,z,d],lengths=pts.slice(1).map((p,i)=>Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1]));
   let remain=(lengths[0]+lengths[1])*progress,seg=[a];
   for(let i=0;i<2&&remain>.01;i++){
    const n=clamp(remain/lengths[i]);seg.push([mix(pts[i][0],pts[i+1][0],n),mix(pts[i][1],pts[i+1][1],n)]);remain-=lengths[i]
   }
   if(seg.length<2)return;
   line(seg,'#112722e6',10,[14,10]);line(seg,color,6.2,[14,10]);
   const [p,q]=seg.slice(-2),ang=Math.atan2(q[1]-p[1],q[0]-p[0]);
   const head=side=>[q[0]-18*Math.cos(ang+side*.56),q[1]-18*Math.sin(ang+side*.56)];
   line([head(1),q,head(-1)],'#112722',10);line([head(1),q,head(-1)],color,6)
  }
  function filmWindow(x,y,W,H,opt={}){
   const {role=null,pair=false,practice=false}=opt;
   const player=role==='QB'?m.q:role==='WR'?m.w:null;
   const roleColor=role==='QB'?blue:green;
   const grow=ease((t-4.7)/2.7);
   let zoom=sample?(k===0?1.05+.09*ease(age/3):k===1?1.14+1.06*grow:k===5?1.27+.44*ease(age/4):k===6?1.63:2.2):1;
   if(pair)zoom=1.97;
   const iw=film.videoWidth||film.width||1280,ih=film.videoHeight||film.height||720;
   const scale=sample?W/1280*zoom:Math.min(W/iw,H/ih);
   const sw=W/scale,sh=H/scale;
   const p1=sample?Math.min(51.96,Math.max(0,f)):0;
   let sx=sample?(k===5?(1280-sw)*(.47+.35*ease(age/3.5)):clamp(636-sw/2,0,1280-sw)):0;
   let sy=sample?(k===5?(720-sh)*.36:clamp(275-sh/2,0,720-sh)):0;
   const point=(a,b)=>[(a-sx)*scale,(b-sy)*scale];
   c.save();c.translate(x,y);c.beginPath();c.roundRect(0,0,W,H,pair?13:18);c.clip();
   c.fillStyle='#071611';c.fillRect(0,0,W,H);
   if(sample)c.drawImage(film,sx,sy,sw,sh,0,0,W,H);
   else c.drawImage(film,(W-iw*scale)/2,(H-ih*scale)/2,iw*scale,ih*scale);
   const shade=c.createLinearGradient(0,0,0,H);
   shade.addColorStop(0,'rgba(5,20,14,.54)');shade.addColorStop(.29,'rgba(5,20,14,0)');
   shade.addColorStop(.71,'rgba(5,20,14,0)');shade.addColorStop(1,'rgba(5,20,14,.72)');
   c.fillStyle=shade;c.fillRect(0,0,W,H);
   if(sample){
    const mat=tracks.transforms[Math.floor(p1)].map((v,i)=>mix(v,tracks.transforms[Math.ceil(p1)][i],p1%1));
    function loc(index,step){
     const tr=tracks.tracks[index],u=clamp(step-tr.start,0,tr.points.length-1),j=Math.floor(u);
     const a=tr.points[j],b=tr.points[j+1]||a;
     const xx=mix(a[0],b[0],u-j),yy=mix(a[1],b[1],u-j),z=mat[6]*xx+mat[7]*yy+mat[8];
     return point((mat[0]*xx+mat[1]*yy+mat[2])/z,(mat[3]*xx+mat[4]*yy+mat[5])/z)
    }
    function trace(i,end,col,lw){
     if(end<=10)return;const pp=[];
     for(let a=10;a<end;a++)pp.push(loc(i,a));pp.push(loc(i,end));
     line(pp,'#10241dce',lw+4);line(pp,col,lw)
    }
    const [rx,ry]=loc(0,p1);
    if(k===0){
     const [ax,ay]=loc(3,p1);
     ring(ax,ay,24,8,blue);caption(ax,ay,'DEEP',blue,1,109);
     ring(rx,ry,21,8,green);caption(rx,ry,'FAR #1',green,-1,98);
     for(let j=1;j<3;j++){const [x,y]=loc(j,p1);ring(x,y,19,7,j===1?amber:'#f49eaf')}
    }else if(k===5){
     if(p1<34){
      c.save();c.globalAlpha=(1-ease((p1-28)/6))*.83;
      trace(1,Math.min(25,p1),amber,4);trace(2,Math.min(24,p1),'#ffa0b6',4);c.restore()
     }
     trace(0,Math.min(p1,47),green,5);
     if(p1<47.8){
      ring(rx,ry,22,8,green);caption(rx,ry,'DAVIS',green,-1,105)
     }
     if(p1>25.5&&p1<32){
      for(const i of [3,4]){const [dx,dy]=loc(i,p1);ring(dx,dy,19,7,blue)}
     }
    }else{
     if(k===1&&p1<18){
      c.save();c.globalAlpha=1-ease((p1-15)/3);
      trace(1,p1,amber,4);trace(2,p1,'#ffa0b6',4);c.restore()
     }
     trace(0,Math.min(20,p1),paper,pair?4:5);
     ring(rx,ry,pair?23:28,pair?8:10,green);
     if(p1>=19.98){
      const [cx,cy]=point(684,268);
      ring(cx,cy,pair?22:28,pair?8:10,blue);
      if(!practice){
       caption(rx,ry,'#1',green,-1,pair?109:166);caption(cx,cy,'CB',blue,1,pair?109:166)
      }
      if(k===1||k===6){
       const barY=Math.max(69,ry-133);line([[rx+8,barY],[cx-8,barY]],paper,2,[5,6]);
       tag('CUSHION',(cx+rx)/2,barY-3,paper,true)
      }
      if(player&&quick){
       const u=ease((age-.32)/1.08);
       if(player.branch==='Stop')sketch([rx+20,ry+3],point(653,274),point(616,310),roleColor,u);
       if(player.branch==='Stay vertical')sketch([rx+20,ry+4],point(678,284),point(828,302),roleColor,u)
      }
     }
    }
   }
   if(!sample&&player?.pin){
    const [a,b]=player.pin;const ax=(W-iw*scale)/2+iw*scale*a/100,ay=(H-ih*scale)/2+ih*scale*b/100;
    ring(ax,ay,24,24,roleColor);tag(role+' KEY',clamp(ax,69,W-69),ay<69?ay+52:ay-51,roleColor)
   }
   if(!pair){
    let slug=k===0?'PRE-SNAP':k===5?'GAME FILM':k===6?'REVISIT':k===1?'TO THE READ':'SAME FREEZE';
    tag(slug,103,42,secondary,true);
    const suffix=(time>=m.snap?'+':'−')+Math.abs(time-m.snap).toFixed(2)+' s';
    tag(suffix,W-94,42,paper,true);
    if(player&&quick)tag('DASHED  /  PREDICTION',164,H-68,roleColor,true);
    if(k===5&&sample)tag('SOLID  /  REVIEWED PATH',174,H-68,green,true);
    line([[27,H-25],[W-27,H-25]],'#ffffff55',4);
    const xp=27+(W-54)*clamp(time/m.duration);
    line([[27,H-25],[xp,H-25]],green,4);dot(xp,H-25,6,green)
   }
   c.restore()
  }
  function reportShell(x,y,side,label,active=true){
   const n=m[side].count;
   cap(label,x,y,dim,145,'left',16);
   text(active?(n==null?'Unclear':n+' high'):'—',x,y+42,34,active?blue:dim,true,152)
  }
  function resultCard(i){
   const x=i?810:44,W=746,a=i?m.w:m.q,col=i?green:blue,role=i?'WR':'QB';
   box(x,105,W,614,19,panel,divider);
   cap(i?'WR   /   CHOSEN ROUTE':'QB   /   EXPECTED ROUTE',x+24,146,col,492,'left',20);
   cap(stamp,x+W-24,146,secondary,160,'right',19);
   filmWindow(x+14,181,W-28,351,{role,pair:true});
   cap((m.first&&m.first!=='branch'?m.gap:quick?'CORNER CUSHION':'KEY REACTION').toUpperCase(),x+27,577,dim,330,'left',17);
   cap('ROUTE',x+438,577,dim);
   const cue=a[m.first&&m.first!=='branch'?m.first:'cue']||'Unclear';
   text(cue,x+27,627,34,paper,true,371);
   line([[x+411,565],[x+411,656]],divider,2);
   text(quick?answer(a):a.branch,x+438,627,39,col,true,282);
   text(quick?'Dashed path = prediction':role==='QB'&&a.action?a.window+' · '+a.action:cueLine(a),x+27,681,21,secondary,false,675)
  }
  c.save();c.fillStyle=base;c.fillRect(0,0,1600,900);
  box(44,26,50,50,13,green);dot(57,62,4.5,green,ink,4);
  line([[60,59],[68,50],[68,41],[82,41]],ink,4);line([[76,35],[82,41],[76,47]],ink,4);
  line([[75,56],[82,63]],ink,4);line([[82,56],[75,63]],ink,4);
  text('Readback',109,52,34,paper,true,173);line([[304,35],[304,69]],divider,2);
  cap('READ CHECK',330,53,green,200,'left',20);
  if(m.publicFilm)text('UCF  vs  FAU     /     2018',566,52,22,secondary,true,340);
  else text('Film review',566,52,22,secondary,true);
  const header=m.example?'Game film   /   Sample answers   /   UCF call unknown':(m.publicFilm?'UCF film   /   Your answers':'Staff film   /   Submitted answers');
  text(header,1554,52,22,m.example?amber:secondary,true,604,'right');
  if(k===4){
   resultCard(0);resultCard(1)
  }else{
   filmWindow(44,104,w,h,{role:k===2?'QB':k===3?'WR':null,practice:k===6});
   box(1164,104,392,h,19,panel,divider);
   const x=1193;
   if(k<2){
    cap(quick?'FAR SIDE    /    #1':'TEACHING CLIP',x,151,green);
    if(quick){
     text('Stop or go?',x,211,44,paper,true,334);
     wrap('How much cushion does the corner give the receiver?',x,275,326,25,secondary,false,3);
    }else wrap(m.focus,x,216,330,31,paper,true,4);
    rule(367);
    cap(k===0?'DEFENSIVE SHELL':'DECISION FRAME',x,410);
    if(k===0){
     reportShell(x,463,'pre','PRE-SNAP');reportShell(x+173,463,'post','POST-SNAP',false);
     text('Estimate from this angle',x,559,20,secondary,false,326)
    }else{
     text(stamp,x,473,42,paper,true,319);
     text('from the estimated snap',x,520,22,secondary,false,321)
    }
    rule(594);dot(x+8,650,6,green);
    text(k===0?'Outcome hidden':'Same cutoff for both',x+26,650,24,paper,true,302)
   }else if(k===2||k===3){
    const a=k===2?m.q:m.w,col=k===2?blue:green;
    cap(k===2?'01    /    QUARTERBACK':'02    /    RECEIVER',x,151,col);
    text(k===2?'QB read':'WR read',x,214,43,paper,true,319);
    rule(262);cap('KEY',x,306);
    text(a.key,x,348,30,paper,true,333);
    cap(quick?'CORNER REACTION':'REACTION',x,416);
    text(a.cue,x,457,30,paper,true,331);
    box(x-4,514,342,132,14,k===2?'#163f43':'#294b32');
    cap(k===2?'EXPECTED ROUTE':'CHOSEN ROUTE',x+16,549,col,312,'left',17);
    text(quick?answer(a):a.branch,x+15,600,39,col,true,304);
    text(k===2&&!quick&&a.action?a.window+' · '+a.action:k===2?'WR answer hidden':'QB answer hidden',x,684,21,secondary,false,325)
   }else if(k===5){
    cap('AFTER THE REVEAL',x,151,green);
    text(sample?'UCF vs FAU':'Play review',x,210,43,paper,true,337);
    rule(259);text('Defensive shell',x,310,26,paper,true);
    reportShell(x,369,'pre','PRE-SNAP',time>=m.pre.time);reportShell(x+177,369,'post','POST-SNAP',time>=m.post.time);
    text('Estimated depth only',x,467,21,secondary);
    rule(510);
    if(sample){
     if(time<4.95){cap('FAR-SIDE TARGET',x,562);text('Davis',x,621,37,green,true)}
     else{cap('GAME RESULT',x,562);text('19-yard TD',x,621,42,green,true)}
    }else wrap(m.grade,x,575,314,27,green,true,3)
   }else{
    cap(m.first?'FIRST DIFFERENCE':'READ CHECK',x,147,m.first?amber:green);
    text(mainGap,x,199,35,paper,true,328);
    rule(245);
    for(let i=0;i<2;i++){
     const a=i?m.w:m.q,Y=299+79*i;
     cap(i?'WR':'QB',x,Y,i?green:blue);
     text(quick?answer(a):a.branch,x+81,Y,31,paper,true,245)
    }
    rule(435);cap('NEXT REP',x,480,green);
    wrap(quick?'Change only the corner’s depth. Repeat the read.':m.next,x,529,328,25,paper,true,4,1.18);
    text(m.grade,x,677,20,secondary,true,325)
   }
  }
  const title=k===5&&sample&&time<4.95?'Now watch the actual route.':titles[k];
  const detail=k===5&&sample&&time<4.95?'Follow the far receiver through the window. The colored lines trace reviewed movement.':notes[k];
  text(title,44,771,39,paper,true,1072);
  if(detail.length<101)text(detail,45,821,23,secondary,false,1080);
  else wrap(detail,45,808,1082,21,secondary,false,2,1.22);
  cap(stageTime(k+1)+' / 07',1159,771,green);
  cap(names[k].toUpperCase(),1555,771,secondary,229,'right');
  for(let n=0;n<count;n++){
   const x=1161+n*57;box(x,815,50,6,3,divider);
   const u=clamp((t-at(n))/(at(n+1)-at(n)));
   if(u>.01)box(x,815,50*u,6,3,green)
  }
  if(m.publicFilm){
   text((k>=5?'“Milton Touchdown Pass to Davis”':'UCF game film')+' by elisfkc   ·   Wikimedia Commons   ·   Trimmed, muted, graded & annotated   ·   CC BY-SA 2.0',45,873,15.5,dim,false,1100);
   text('creativecommons.org/licenses/by-sa/2.0/',1555,873,15.5,dim,false,396,'right')
  }else{text('Readback    /    Staff review    ·    Recorded responses and film',45,873,17,dim);text('For authorized viewers',1555,873,17,dim,false,440,'right')}
  c.restore()
 }
 return {draw,timing,spoken,stops,names,count,duration}
}

// Play a timed sequence of live footage and held frames. Seek to each boundary
// so a fast chapter jump cannot reveal the result on an earlier question.
function filmPlayback(video,canvas,R,notify,failure){
 const c=canvas.getContext('2d');
 let active=false,running=false,pos=0,lastTick=0,raf=0,chapter=-1,previousSpeed=-1,busy=false;
 const publish=()=>notify({pos,running,k:R.timing(pos).k});
 function paint(){
  if(!active||video.seeking||video.readyState<2)return;
  const {time,speed,k,age}=R.timing(pos);
  if(Math.abs(video.currentTime-time)>(speed?.165:R.cutups?.009:.044))return;
  const showPrediction=!R.classic&&!running&&!R.state?.raw&&k>=2&&k<=4&&age<1.5;
  R.draw(c,video,showPrediction?R.stops[k]+1.5:pos);R.onTime?.(time)
 }
 function sync(force=false){
  if(!active)return;
  const p=R.timing(pos),change=chapter!==p.k;
  const desired=p.time;
  if(change){chapter=p.k;publish()}
  if(!video.readyState)return;
  const hold=!running||p.speed===0;
  if(hold&&!video.paused)video.pause();
  const difference=Math.abs(video.currentTime-desired);
  const refresh=force||change||previousSpeed!==p.speed;
  previousSpeed=p.speed;
  if((refresh&&difference>.004)||(!video.seeking&&difference>(hold?.03:.132))){
   video.currentTime=desired
  }
  if(!hold){
   if(Math.abs(video.playbackRate-p.speed)>.0001)video.playbackRate=p.speed;
   if(video.paused&&!busy&&!video.seeking&&video.readyState>=2){
    busy=true;video.play().catch(e=>{
     if(e.name==='NotAllowedError'&&active){running=false;publish();video.pause()}
    }).finally(()=>{busy=false})
   }
  }
  paint()
 }
 function tick(now){
  if(!running||!active)return;
  const dt=Math.max(0,now-lastTick);lastTick=now;
  if(video.readyState>=2&&!video.seeking){
   const old=R.timing(pos);
   const next=pos+Math.min(.16,dt/1000);
   if(next>=R.duration&&R.onEnd){R.onEnd();return}
   pos=next%R.duration;
   if(!R.state?.raw&&old.speed===0&&R.timing(pos).k===old.k&&old.age>1.55&&Math.floor(old.age*10)===Math.floor((old.age+dt/1000)*10)&&!R.classic&&!R.cutups){raf=requestAnimationFrame(tick);return}
  }
  sync();if(running)raf=requestAnimationFrame(tick)
 }
 function cue(at,play){
  active=true;running=play;
  cancelAnimationFrame(raf);pos=Math.min(R.duration-.002,Math.max(0,at));
  lastTick=performance.now();publish();sync(true);
  if(running)raf=requestAnimationFrame(tick)
 }
 function stop(){active=false;running=false;cancelAnimationFrame(raf);video.pause();publish()}
 function ready(){if(active)sync()}
 function failed(){if(active){stop();failure()}}
 const events={loadedmetadata:ready,loadeddata:ready,seeked:ready,error:failed};
 Object.entries(events).forEach(([k,v])=>video.addEventListener(k,v));
 function destroy(){stop();Object.entries(events).forEach(([k,v])=>video.removeEventListener(k,v))}
 return {cue,stop,destroy,position:()=>pos,isPlaying:()=>running,toggle:()=>cue(pos,!running),
  step:d=>cue(R.stops[(R.timing(pos).k+R.count+d)%R.count]+.001,running)}
}
function mediaURL(media){
 const str=atob(media.slice(media.indexOf(',')+1)),bytes=new Uint8Array(str.length);
 for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
 return URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}))
}

/* Readback film room. The browser and pitch video use the same shot list. */
const pitchStops = [0,6.5,10,14.75,18.25,23.25,26];
const pitchNames = ['Game film','Pre-snap','Releases','Post-snap','Target','Touchdown'];
function pitchTiming(seconds,interval=12) {
  const cursor=Math.min(interval*6-.0001,Math.max(0,seconds));
  const k=Math.floor(cursor/interval),elapsed=cursor-k*interval;
  // Keep the original game clock and hold the teaching frame for discussion.
  const span=pitchStops[k+1]-pitchStops[k],age=Math.min(span-.005,elapsed),t=pitchStops[k]+age;
  const f=[Math.min(t*8,51),8,8+age*4,27,27+age*4,47][k];
  const speed=elapsed>=span-.005||k===0&&f>=51?0:[1,0,.5,0,.5,0][k];
  return {t,k,f,speed,age,progress:elapsed/interval};
}
function drawPitch(c,film,data,seconds,interval=12){
  const {t,k,f,speed,age,progress}=pitchTiming(seconds,interval);
  const lime='#d2fc56',cyan='#63e4f5',white='#f2f7f3',soft='#aec4ba',muted='#86a79b';
  const tint=['#d2fc56','#ffcd5a','#ff9eae'];
  const font='"Helvetica Neue", Helvetica, Arial, sans-serif',mono='Menlo,monospace';
  const sat=n=>Math.max(0,Math.min(1,n)),ease=n=>sat(n)**2*(3-2*sat(n));
  const mix=(a,b,p)=>a+(b-a)*p;
  const tx=(str,x,y,size,color,weight=500,opt={})=>{
    c.save();c.fillStyle=color;c.font=(weight>=580?'bold ':'normal ')+size+'px '+(opt.mono?mono:font);c.textBaseline='middle';c.textAlign=opt.align||'left';
    if(opt.ls && 'letterSpacing' in c)c.letterSpacing=opt.ls+'px';
    c.fillText(str,x,y,opt.width||1800);c.restore()
  };
  function box(x,y,w,h,r,col,stroke=''){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill();
    if(stroke){c.lineWidth=1.5;c.strokeStyle=stroke;c.stroke()}
  }
  function line(pts,col,w,dash=[]){
    c.save();c.lineWidth=w;c.lineCap=c.lineJoin='round';c.strokeStyle=col;c.setLineDash(dash);
    c.beginPath();pts.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke();c.restore()
  }
  function dot(x,y,r,col,border='',w=2){
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=col;c.fill();
    if(border){c.strokeStyle=border;c.lineWidth=w;c.stroke()}
  }
  function tag(s,x,y,col,r=16){
    dot(x,y,r,col,'#0f2b25',2.2);tx(s,x,y+.7,r*1.12,'#10261f',800,{align:'center'})
  }
  function trackAt(index,step){
    const track=data.tracks[index];
    const u=Math.min(Math.max(step-track.start,0),track.points.length-1);
    const i=Math.floor(u),a=track.points[i],b=track.points[i+1]||a;
    const x=mix(a[0],b[0],u-i),y=mix(a[1],b[1],u-i);
    const m=camera;
    const z=m[6]*x+m[7]*y+m[8];
    return [((m[0]*x+m[1]*y+m[2])/z-sx)*scale,((m[3]*x+m[4]*y+m[5])/z-sy)*scale]
  }
  const camera=data.transforms[Math.floor(f)].map((v,i)=>mix(v,data.transforms[Math.ceil(f)][i],f%1));
  c.save();c.fillStyle='#0c211d';c.fillRect(0,0,1600,900);
  // Masthead
  box(44,26,50,50,13,lime);
  dot(57,62,4.5,lime,'#0d2a21',4);
  line([[60,59],[68,50],[68,41],[82,41]],'#0d2a21',4);
  line([[76,35],[82,41],[76,47]],'#0d2a21',4);
  line([[75,56],[82,63]],'#0d2a21',4);line([[82,56],[75,63]],'#0d2a21',4);
  tx('Readback',108,52,34,white,720,{ls:-1.3});
  line([[307,36],[307,68]],'#45645b',1.6);
  tx('FILM ROOM',335,53,17,soft,600,{ls:2,mono:true});
  dot(1219,51,5.5,lime);
  tx('Guided demo   /   Reviewed overlays',1556,52,19,soft,500,{align:'right'});
  // Film window. An eased detail crop moves to the far receiver on the scoring throw.
  const width=1096,height=616.5,zoom=k===0?1:(k===1?1.04+.09*ease(age/2.8):1.13+.40*ease((t-18.25)/3.2));
  const scale=width/1280*zoom;
  const sx=(1280-width/scale)*(.39+.53*ease((t-18.25)/3.2));
  const sy=(720-height/scale)*(.50-.13*ease((t-18.25)/3.2));
  c.save();c.translate(44,104);c.beginPath();c.roundRect(0,0,width,height,19);c.clip();
  if(film)c.drawImage(film,sx,sy,width/scale,height/scale,0,0,width,height);
  const shade=c.createLinearGradient(0,0,0,height);
  shade.addColorStop(0,'rgba(7,21,18,.68)');shade.addColorStop(.27,'rgba(7,21,18,0)');
  shade.addColorStop(.75,'rgba(7,21,18,0)');shade.addColorStop(1,'rgba(7,21,18,.5)');
  c.fillStyle=shade;c.fillRect(0,0,width,height);
  if(k){
    // Draw observed travel in a common field reference as the camera follows the pass.
    function trace(id,end,col,lw=5,defense=false){
      const start=10,pts=[];
      for(let j=start;j<end;j++)pts.push(trackAt(id,j));
      pts.push(trackAt(id,end));
      const dash=defense?[7,8]:[];
      if(pts.length>1){
        line(pts,'rgba(7,24,20,.76)',lw+3,dash);
        line(pts,col,lw,dash)
      }
      return pts.at(-1)
    }
    if(k>=2){
      for(let i=2;i>=0;i--){
        c.save();
        if(i)c.globalAlpha=1-.87*ease((t-18.25)/.65);
        const last=trace(i,Math.max(10,Math.min(f,[47,25,24][i])),tint[i],i?4.5:5.6);
        const [x,y]=trackAt(i,10);
        if(x>4)tag('ABC'[i],x,y,tint[i],16);
        if(f>=13){
          dot(...last,i?6:8,tint[i],'#112f22',2.5);
          if(i===0 && k>=4){
            const [dx,dy]=last;
            let cyc=(age*1.3)%1;
            dot(dx,dy,12+cyc*19,'transparent','rgba(211,255,101,'+(.95*(1-cyc))+')',3.4);
            const ty=dy-114;
            line([[dx,dy-71],[dx,ty+19]],lime,2);
            box(dx-54,ty-18,108,35,10,lime);
            tx('DAVIS',dx,ty+1,17,'#112c25',800,{align:'center',ls:1.3})
          }
        }
        c.restore()
      }
    }else{
      for(let i=0;i<3;i++){let [x,y]=trackAt(i,8);tag('ABC'[i],x,y,tint[i],15)}
    }
    if(k<=3 || t<19.5){
      c.save();c.globalAlpha=1-ease((t-18.25)/1.25);
      const defenders=(k>=3||f>18)?[3,4]:[3];
      for(let id of defenders){
        let [x,y]=trackAt(id,f);
        if(k>=2&&f>12)trace(id,f,cyan,3,true);
        c.beginPath();c.ellipse(x,y,26,9,0,0,Math.PI*2);
        c.strokeStyle='#092f38';c.lineWidth=6;c.stroke();c.strokeStyle=cyan;c.lineWidth=3.5;c.stroke();
        let side=id===3?-1:1;
        if(k===1)side=1;
        const lx=x+side*54,ly=y-(id===3?83:39);
        line([[x+side*19,y-43],[lx,ly]],'#092e35',4);
        line([[x+side*19,y-43],[lx,ly]],cyan,2);
        tag('S',lx,ly,cyan,16)
      }
      c.restore()
    }
    if(k===3){
      const p1=trackAt(3,f),p2=trackAt(4,f);
      line([[p1[0]+24,p1[1]+5],[p2[0]-18,p2[1]-8]],cyan,2,[3,5]);
    }
  }
  let slug=k===0?'GAME FILM':k===1?'PRE-SNAP':k===3?'POST-SNAP':k===5?'TOUCHDOWN':'REPLAY';
  box(23,23,170,39,9,'rgba(8,27,22,.89)');dot(43,42.5,5,k===1||k===3?cyan:lime);
  tx(slug,59,43,17,white,650,{mono:true,ls:1});
  const code=k===0?'1×':speed?'0.5×':(f<10?'−':'+')+(Math.abs(f-10)/8).toFixed(2)+' s';
  box(width-141,23,118,39,9,'rgba(8,27,22,.89)');
  tx(code,width-82,43,18,white,600,{align:'center',mono:true});
  // Time ruler follows the underlying clip, independent of presentation freezes.
  line([[25,height-23],[width-25,height-23]],'#ffffff55',4);
  line([[25,height-23],[25+(width-50)*f/52,height-23]],lime,4);
  dot(25+(width-50)*f/52,height-23,6,lime);
  c.restore();
  // The analysis rail reveals only information already shown in the shot.
  box(1164,104,392,height,19,'#15352d','#2d4b41');
  tx('COLLEGE FOOTBALL',1193,145,16,muted,600,{mono:true,ls:1.6});
  tx('UCF vs FAU',1191,198,43,white,700,{ls:-1.3});
  tx('2nd down    /    FAU 19',1193,243,22,soft,500);
  line([[1192,277],[1528,277]],'#38584c',1.5);
  tx('Defensive shell',1192,315,24,white,660);
  tx('EST.',1527,315,15,muted,600,{mono:true,align:'right',ls:1.1});
  for(let j=0;j<2;j++){
    const x=1192+j*176,ready=k>=(j?3:1),focus=(j?k===3:k===1);
    box(x,344,160,107,13,focus?'#234d46':'#102b25',focus?cyan:'#365348');
    tx(j?'POST-SNAP':'PRE-SNAP',x+16,372,15,soft,600,{mono:true,ls:.8});
    tx(ready?(j?'2 high':'1 high'):'—',x+16,416,33,ready?cyan:'#6d8a7e',650,{ls:-1.1});
  }
  line([[1192,483],[1528,483]],'#38584c',1.5);
  tx('Receiver paths',1192,521,24,white,660);
  for(let j=0;j<3;j++){
    let y=574+j*52,col=tint[j];
    tag('ABC'[j],1209,y,col,16);
    tx(['Davis','Slot','Near side'][j],1241,y,22,j?soft:white,j?520:680);
    if(j===0 && k>=4){
      box(1433,y-15,94,30,7,lime);
      tx(k===5?'19-YD TD':'TARGET',1480,y+1,15,'#0f281f',720,{mono:true,align:'center'})
    }else{
      let x=1449;
      const trail=data.tracks[j].points.slice(10,[47,25,24][j]+1);
      const start=trail[0],end=trail.at(-1);
      const length=j===0?75:Math.round((end[0]-start[0])/6.5);
      const px=trail.map(p=>[x+length*(p[0]-start[0])/(end[0]-start[0]),y+6*(p[1]-start[1])/23]);
      line(px,col,3);
      const [ex,ey]=px.at(-1);
      line([[ex-8,ey-7],[ex,ey],[ex-8,ey+7]],col,3)
    }
  }
  const captions=['Watch the 19-yard touchdown.','One safety starts deep.','Follow the three releases.','A second defender gains depth.','Davis breaks inside.','Milton finds Davis for six.'];
  const details=['UCF attacks the end zone to the right. Watch the receiver on the far side.','The blue ring marks the lone deep defender between the corners.','Davis pushes vertically. The two near-side receivers engage defenders.','Two defenders now show similar depth. Check the film before naming the coverage.','Follow the green trace as Davis crosses the corner’s face toward the goal line.','Davis gets behind both deep defenders for a 19-yard score.'];
  tx(captions[k],44,774,37,white,670,{ls:-.9,width:1080});
  tx(details[k],45,820,22,soft,460,{width:1080});
  tx(String(k+1).padStart(2,'0')+' / 06',1166,770,19,lime,600,{mono:true});
  tx(pitchNames[k].toUpperCase(),1556,770,17,soft,630,{mono:true,align:'right',ls:1.4});
  for(let n=0;n<6;n++){
    const x=1166+n*66;box(x,809,58,6,3,'#37584b');
    const u=n<k?1:n===k?progress:0;
    if(u>.01)box(x,809,58*u,6,3,lime)
  }
  tx('“Milton Touchdown Pass to Davis” by elisfkc   ·   Wikimedia Commons   ·   Trimmed, muted, graded & annotated   ·   CC BY-SA 2.0',45,873,15.5,'#95aea4',470,{width:1150});
  tx('creativecommons.org/licenses/by-sa/2.0/',1555,873,15.5,'#95aea4',480,{align:'right'});
  c.restore()
}

// The original film breakdown is independent of the seven-stage read comparison.
function firstDeck(data,interval=12){
 const timing=t=>{const p=pitchTiming(t,interval);return {...p,time:p.f/data.rate}};
 const lines=['UCF vs FAU. Watch the 19-yard touchdown.','One high before the snap.','Follow the three releases.','Two high estimate after the snap.','Davis on the far side.','Milton finds Davis for six.'];
 return {classic:true,draw:(c,film,t)=>drawPitch(c,film,data,t,interval),timing,
  stops:pitchStops.map((_,i)=>i*interval),count:pitchNames.length,duration:interval*6,
  spoken:k=>pitchNames[k]+'. '+lines[k]}
}
const pitchOnly=document.body.hasAttribute('data-pitch-only');
const presentation=$('guided'),sampleFilm=$('pitchFilm'),pitchCanvas=$('demoCanvas');
const chapterButtons=Array.from($('chapters').querySelectorAll('button'));
const params=new URLSearchParams(location.search);
const slideLength=Number(params.get('seconds'));
let pace=[10,12,15].includes(slideLength)?slideLength:12;
if(!slideLength)try{const p=Number(localStorage.getItem('rb-tempo'));if([10,12,15].includes(p))pace=p}catch{}
if($('tempo'))$('tempo').value=String(pace);
const games=['michigan','wsu','smu','ucf'],requested=params.get('play');
let sample=null,sampleURL=null,showingSample=false,running=false,pitchPlayer=null,pitchDeck=null;
let selected=games.includes(requested)?requested:'michigan',camera=params.get('view')||'auto',advance=params.get('loop')!=='1';
const hostedDemo=document.body.hasAttribute('data-hosted-demo');
let firstPass=!games.includes(requested)&&params.get('mode')!=='reads';
let library={},inspection=false,returnTime=0,wasRunning=true,beforePreview=false;
const filmURL=item=>item.url||(item.url=mediaURL(item.media));
function prepareSample(){
 if(sample)return;
 sample=JSON.parse($('pitchData').textContent);
 const catalog=sample.catalog;
 archive=catalog.cuts;groupNames=catalog.groups;official=catalog.full;
 $('totalFilm').textContent=String(archive.length+6);
 $('shelfBtn').title='Six guided camera views and '+archive.length+' coaching cutups';
 $('cutTab').textContent='Cutups · '+archive.length;
 $('gamesTab').textContent='Full games · '+official.length;
 delete sample.catalog;
 for(const item of sample.views)library[item.play.study.id]=item;
 delete sample.views;library.ucf=sample;
 sampleURL=filmURL(sample);sampleFilm.muted=true
}
function readSource(){
 prepareSample();
 const id=showingSample?selected:(games.includes(requested)?requested:'ucf');
 const item=library[id];
 return {raw:item.play,url:filmURL(item),demo:true,name:item.play.study?.game||'UCF vs FAU',media:item.media}
}
const current=()=>library[selected]?.play.study;
function cameraState(){
 const a=current(),dual=!!a&&a.cams.length===2;
 if(!dual||!['reverse','wide','split','auto'].includes(camera))camera='auto';
 if(pitchDeck?.state)pitchDeck.state.camera=camera;
 $('gameChoice').querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.game===selected)));
 $('camChoice').querySelectorAll('button').forEach(btn=>{
  const v=btn.dataset.cam;
  btn.hidden=!dual&&v!=='wide';btn.disabled=!dual;
  if(v==='wide')btn.textContent=a?a.cams[0]:'Low sideline';
  if(v==='reverse')btn.textContent=a?.cams[1]||'Reverse';
  btn.setAttribute('aria-pressed',String(dual?v===camera:v==='wide'))
 });
 cycleLabel();$('tempo').disabled=inspection;
 $('inspectPlay').textContent=inspection?'Back to demo':'Inspect play';
 $('filmSlider').hidden=!inspection;
 $('restart').title=inspection?'Replay from the set':'Restart this play';
 const original=!!pitchDeck.classic;
 presentation.classList.toggle('filmFirst',original);
 $('repsBar').hidden=original;
 $('guidedRead').hidden=$('moreGames').hidden=!original;
 $('filmFirst').hidden=$('readPitch').hidden=$('sampleCard').hidden=original;
 $('demoTeam').hidden=!hostedDemo;
 const steps=original?['Film','Pre-snap','Routes','Post-snap','Target','TD']:inspection?pitchDeck.events:['Set','Freeze','QB','WR','Compare','Result','Next rep'];
 chapterButtons.forEach((btn,i)=>{btn.hidden=!steps[i];btn.textContent=steps[i]||''});
 if(!pitchOnly&&showingSample){
  const val=original?'?demo=1':'?demo=1&play='+selected+(camera==='auto'?'':'&view='+camera)+(advance?'':'&loop=1');
  history.replaceState(null,'',location.pathname+val)
 }
}
function advanceGame(){
 if(inspection){pitchPlayer.cue(pitchDeck.clipEnd,false);return}
 if(advance&&selected==='ucf'&&archive.length)return startCuts(0);
 showGame(advance?games[(games.indexOf(selected)+1)%games.length]:selected,advance?'auto':camera,true,0)
}
function showGame(id,cam='auto',autoplay=true,t=0,classic=false){
 if(pitchPlayer)pitchPlayer.destroy();
 setCutMode(false);
 selected=id;inspection=false;camera=cam;firstPass=classic;
 const item=library[id],a=item.play.study;
 if(classic){pitchDeck=firstDeck(item.play,pace);pitchDeck.onEnd=()=>{if(advance)showGame('michigan','auto',true);else pitchPlayer.cue(0,true)}}
 else{
  const rep=a?angleRep(a,true):stopGoRep(true);
  pitchDeck=readScreen(filmModel(rep,item.play,true,true),item.play,pace);
  pitchDeck.onEnd=advanceGame
 }
 pitchDeck.onTime=t=>{if(inspection)$('filmSlider').value=t};
 const url=filmURL(item);
 if(sampleFilm.getAttribute('src')!==url){
  sampleFilm.src=url;
  const c=pitchCanvas.getContext('2d');c.fillStyle='#0b211b';c.fillRect(0,0,1600,900);
  c.fillStyle='#d1f85c';c.font='bold 30px system-ui';c.textAlign='center';c.fillText('Loading film…',800,450)
 }
 document.title=classic?'Readback — UCF vs FAU · Film room':'Readback — '+(a?.game||'UCF vs FAU')+' · Read check';
 pitchCanvas.setAttribute('aria-label',classic?'UCF vs FAU. Three receiver paths and an estimated change from one high to two high.':(a?.game||'UCF vs FAU')+' · '+(a?.cams.join(' and ')||'Low sideline')+'. College game film with sample read check responses.');
 $('demoFault').hidden=true;cameraState();
 pitchPlayer=filmPlayback(sampleFilm,pitchCanvas,pitchDeck,({k,running:status})=>{
  running=status;
  $('autoplay').setAttribute('aria-label',running?'Pause demo':'Resume demo');
  $('autoplay').innerHTML=icon(running?'pause':'play');
  chapterButtons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===k)));
  $('spokenDemo').textContent=pitchDeck.spoken(k);
  if(pitchDeck.classic){
   const captions=['Watch the 19-yard touchdown.','One safety starts deep.','Follow the three releases.','A second defender gains depth.','Davis breaks inside.','Milton finds Davis for six.'];
   const details=['UCF attacks the end zone to the right. Watch the receiver on the far side.','The blue ring marks the lone deep defender between the corners.','Davis pushes vertically. The two near-side receivers engage defenders.','Two defenders now show similar depth. Check the film before naming the coverage.','Follow the green trace as Davis crosses the corner’s face toward the goal line.','Davis gets behind both deep defenders for a 19-yard score.'];
   $('phoneStage').textContent='0'+(k+1)+' / 06   ·   '+pitchNames[k];
   $('phoneCall').textContent=captions[k];$('phoneCue').textContent=details[k];
   $('filmPre').textContent=k>=1?'1 high':'—';$('filmPost').textContent=k>=3?'2 high':'—'
  }
 },()=>{$('demoFault').hidden=false});
 pitchPlayer.cue(t,autoplay)
}
function startPitch(){
 prepareSample();v.pause();if(tool)endTool();
 showingSample=true;
 $('homeDemo').hidden=pitchOnly;
 presentation.hidden=false;document.body.classList.add('presenting');
 if(firstPass)showGame('ucf','wide',true,0,true);
 else showGame(selected,camera)
}
function stopPitch(){
 pitchPlayer?.stop();showingSample=false;
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 presentation.hidden=true;document.body.classList.remove('presenting');document.title='Readback — Film room'
}
function toggleStudy(){
 if(!current())return takeControl();
 const R=pitchDeck;
 if(!inspection){
  returnTime=pitchPlayer.position();wasRunning=running;
  const at=R.timing(returnTime).time;
  inspection=R.state.raw=true;
  R.stops=R.eventTimes;R.count=R.events.length;R.duration=R.clipEnd+.001;
  $('filmSlider').max=R.clipEnd;cameraState();pitchPlayer.cue(at,false)
 }else{
  showGame(selected,camera,wasRunning,returnTime)
 }
}
$('filmSlider').oninput=e=>{if(inspection)pitchPlayer.cue(+e.target.value,false)};
$('gameChoice').addEventListener('click',e=>{
 const id=e.target.closest('[data-game]')?.dataset.game;
 if(id)showGame(id,'auto',true)
});
$('camChoice').addEventListener('click',e=>{
 const cam=e.target.closest('[data-cam]')?.dataset.cam;
 if(!cam)return;
 camera=cam;cameraState();
 pitchPlayer.cue(pitchPlayer.position(),running)
});
on('cycle',()=>{advance=!advance;if(pitchDeck.cutups)cycleLabel();else cameraState()});
const pov=$('povDialog');
on('helmet',()=>{beforePreview=running;pitchPlayer.cue(pitchPlayer.position(),false);pov.showModal()});
pov.addEventListener('close',()=>{if(beforePreview&&showingSample)pitchPlayer.cue(pitchPlayer.position(),true)});
on('povLocal',()=>{beforePreview=false;pov.close();showGame('michigan','split',false,5.08)});

function mountReel(container,model,tracks,url){
 const renderer=readScreen(model,tracks),vid=container.querySelector('video'),canvas=container.querySelector('canvas');
 const chapters=container.querySelector('.reelChapters'),toggle=container.querySelector('.reelToggle'),help=container.querySelector('.reelStatus');
 const player=filmPlayback(vid,canvas,renderer,({k,running})=>{
  toggle.textContent=running?'Pause':'Play';
  [...chapters.children].forEach((button,i)=>button.setAttribute('aria-pressed',i===k?'true':'false'));
  help.textContent=renderer.spoken(k)
 },()=>{container.querySelector('.reelError').hidden=false});
 for(const [i,label] of renderer.names.entries()){
  const b=document.createElement('button');b.innerText=label;b.onclick=()=>player.cue(renderer.stops[i]+.001,player.isPlaying());chapters.append(b)
 }
 const key=e=>{
  if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();player.toggle()}
  if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();player.step(e.key==='ArrowLeft'?-1:1)}
 };
 window.addEventListener('keydown',key);
 canvas.onclick=toggle.onclick=()=>player.toggle();
 container.querySelector('.reelRestart').onclick=()=>player.cue(0,true);
 vid.muted=true;vid.src=url;player.cue(0,true);
 return ()=>{player.destroy();window.removeEventListener('keydown',key);vid.removeAttribute('src');vid.load();container.textContent=''}
}
const reelStyle=`
.reelBox{width:100%;margin:0;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0b211b;color:#e8f1e9;font:14px -apple-system,BlinkMacSystemFont,Arial,sans-serif}
.reelBox video{position:absolute;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none}
.reelBox canvas{position:static;display:block;cursor:pointer;height:auto;width:min(100%,calc((100dvh - 80px)*16/9));max-width:1600px}
.reelTools,.reelChapters{display:flex;align-items:center;justify-content:center;gap:7px;flex-wrap:wrap}
.reelTools{padding:10px 12px 15px;min-height:42px}
.reelBox button{display:inline-flex;border:none;cursor:pointer;align-items:center;justify-content:center;min-height:37px;padding:8px 11px;border-radius:9px;background:#1d4336;color:#e8f4ed;font-size:13px;font-weight:600}
.reelBox .reelToggle{background:#d1f85c;color:#102a23;min-width:66px}
.reelBox button[aria-pressed=true],.reelBox button:hover{background:#325a48;color:#d1f85c}
.reelBox .reelBack{border:1px solid #729089}
.reelStatus{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
.reelError{position:absolute;top:20%;padding:15px;color:white;background:#142d23}
@media(max-width:930px){.reelChapters{order:5;width:100%;gap:3px}.reelTools{padding:9px 3px}.reelBox canvas{width:min(100%,calc((100dvh - 119px)*16/9))}.reelBox button{min-height:33px;padding:7px;font-size:12px}}
@media(max-width:560px){.reelChapters{display:none}.reelBox canvas{width:100%}}
`;
function reelMarkup(embedded){
 return `<div class="reelBox"><video muted playsinline preload="auto" aria-hidden="true"></video><canvas width="1600" height="900" aria-label="Read check. Independent responses, comparison and film."></canvas><div class="reelTools"><button class="reelToggle">Pause</button><button class="reelRestart">Restart</button><div class="reelChapters"></div>${embedded?'<button class="reelBack">Back to answers</button>':''}</div><span class="reelStatus" aria-live="polite"></span><div class="reelError" hidden>Unable to open the film. Use Chrome or Safari on a desktop.</div></div>`
}
function assembleReel(model,tracks,media){
 const close='</scr'+'ipt>';
 // Embed only the display fields. Keep the role notes, source filename and original staff key private.
 const data=JSON.stringify({model,tracks,media}).replace(/</g,'\\u003c');
 const functions=[angleScreen,readScreen,filmPlayback,mediaURL,mountReel].map(f=>f.toString()).join('\n');
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Readback · Paired film review</title><style>body{margin:0;background:#0b211b;min-height:100dvh;display:grid;place-items:center}*{box-sizing:border-box}${reelStyle}</style><body>${reelMarkup(false)}<script type="application/json" id="payload">${data}${close}<script>'use strict';\n${functions}\nconst a=JSON.parse(document.getElementById('payload').textContent);mountReel(document.querySelector('.reelBox'),a.model,a.tracks,mediaURL(a.media));${close}</body></html>`
}
async function reelMedia(source){
 if(portable)return portable.media;
 if(source.demo&&!hostedDemo)return source.media||sample.media;
 const response=await fetch(source.url);
 if(!response.ok)throw new Error('Reopen your film before saving this replay.');
 const blob=await response.blob();
 return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Unable to read the film.'));r.readAsDataURL(blob)})
}
function watchReel(model,tracks,url){
 const d=$('reelDialog');d.innerHTML='<style>'+reelStyle+'</style>'+reelMarkup(true);
 d.showModal();const cleanup=mountReel(d.querySelector('.reelBox'),model,tracks,url);
 d.onclose=()=>{cleanup();d.textContent=''};
 d.querySelector('.reelBack').onclick=()=>d.close()
}
async function saveReel(source,model,tracks,button,status){
 button.disabled=true;status.textContent='Preparing the clip and responses…';
 try{
  const media=await reelMedia(source);
  const html=assembleReel(model,tracks,media);
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='Readback-Paired-Replay.html';button.after(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);status.textContent='Paired replay ready. Open the HTML file in a desktop browser.'
 }catch(err){status.textContent=err.message||'Unable to save the replay.'}
 finally{button.disabled=false}
}

function takeControl(){
 const f=pitchDeck.timing(pitchPlayer.position()).f;
 stopPitch();sourceName='UCF vs FAU · 19-yard touchdown';
 $('workspace').textContent='Demo review';$('localLabel').textContent='Prepared example';
 $('newClip').hidden=pitchOnly;$('adjust').hidden=true;$('returnDemo').hidden=false;
 $('demoByline').hidden=false;$('clipKicker').textContent='REVIEWED EXAMPLE';
 if(!inspectSample){
  inspectSample=true;openFilm(structuredClone(sample.play),sampleURL);
  review.notes='Far-side target. Freeze at 2.50s and compare the outside receiver with the corner. The demo uses illustrative stop and go answers. The low sideline angle limits the read.';
  $('notes').value=review.notes;
  const ready=v.onloadedmetadata;v.onloadedmetadata=()=>{ready();goFrame(f)};
 }else{show('review');goFrame(f);window.scrollTo(0,0)}
 if(v.readyState>=1)goFrame(f);
 $('autoplay').blur()
}
function exitExample(){
 stopPitch();inspectSample=false;
 $('newClip').hidden=false;$('adjust').hidden=false;$('returnDemo').hidden=true;$('demoByline').hidden=true;
 $('workspace').textContent='Film room';$('localLabel').textContent='Local processing';
 $('clipKicker').textContent='PLAY REVIEW';clearJob()
}

on('beginDemo',()=>{firstPass=true;startPitch()});
on('filmFirst',()=>showGame('ucf','wide',true,0,true));
on('guidedRead',()=>showGame('ucf','wide',true));
on('moreGames',()=>showGame('michigan','auto',true));
on('demoTeam',()=>{if(hostedDemo)location.assign('/#coach')});
on('returnDemo',startPitch);on('homeDemo',exitExample);
on('autoplay',()=>pitchPlayer.toggle());on('demoCanvas',()=>pitchPlayer.toggle());
on('restart',()=>pitchPlayer.cue(0,true));on('inspectPlay',toggleStudy);
chapterButtons.forEach((btn,i)=>btn.addEventListener('click',()=>pitchDeck.classic?pitchPlayer.cue(pitchDeck.stops[i]+.001,running):!inspection&&i===1?pitchPlayer.cue(pitchDeck.stops[2]-.045,false):pitchPlayer.cue(pitchDeck.stops[i]+.001,running)));
on('expandDemo',async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(presentation.requestFullscreen)await presentation.requestFullscreen();
 }catch{}
});
window.addEventListener('keydown',e=>{
 if($('readRoom').open||$('reelDialog').open||pov.open||$('videoShelf')?.open||$('filmDesk').open||!showingSample||e.repeat||e.target.closest?.('select,input'))return;
 if(pitchDeck.cutups&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();return moveCut(e.key==='ArrowRight'?1:-1)}
 if(inspection&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
  e.preventDefault();pitchPlayer.cue(pitchPlayer.position()+(e.key==='ArrowLeft'?-1:1)/24,false);return
 }
 const next=e.key==='ArrowRight',prev=e.key==='ArrowLeft';
 if(e.code==='Space'&&e.target.closest?.('button')&&e.target.id!=='autoplay')return;
 if(e.code==='Space'||next||prev)e.preventDefault();
 if(e.code==='Space')pitchPlayer.toggle();
 if(next||prev)pitchPlayer.step(next?1:-1);
 if(e.key==='Escape'&&!document.fullscreenElement&&!pitchOnly)exitExample()
});
// Coordinates refer to a 480 by 270 view of the exact paused frame.
const publicNotice='The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.';
function fitFilm(ctx,img,x,y,w,h){
 const ratio=(img.videoWidth||img.width||16)/(img.videoHeight||img.height||9);
 const width=Math.min(w,h*ratio),height=width/ratio;
 const left=x+(w-width)/2,top=y+(h-height)/2;
 ctx.fillStyle='#06150f';ctx.fillRect(x,y,w,h);
 ctx.drawImage(img,left,top,width,height);
 return {left,top,width,height}
}
function markFilm(c,marks,x=0,y=0,width=1096,active=-1){
 if(!marks?.length)return;
 c.save();c.translate(x,y);c.scale(width/480,width/480);
 c.beginPath();c.rect(0,0,480,270);c.clip();
 c.font='bold 10.5px Helvetica Neue,Arial,sans-serif';c.textBaseline='middle';c.textAlign='left';
 c.lineJoin=c.lineCap='round';
 const placed=[],limit=(v,l,h)=>Math.min(h,Math.max(l,v));
 const colors=['#d1f85c','#80ebff'];
 const line=(col,w,cb)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();cb();c.stroke()};
 for(const [idx,m] of marks.entries()){
  if(!m)continue;
  const col=colors[idx],r=m.r||15,txt=m.label||'Key '+(idx+1);
  const w=Math.min(133,Math.max(51,c.measureText(txt).width+30)),h=19;
  const other=marks[1-idx],dir=other?(m.x<other.x?-1:1):(m.x<240?1:-1);
  let best=null;
  for(const d of [-1,1])for(const side of [dir,0,-dir])for(const extra of [0,26,53]){
   const cx=limit(m.x+side*(w*.39+9+extra*.45),w/2+4,476-w/2);
   const cy=m.y+d*(r+31+extra);
   if(cy<13||cy>248)continue;
   let cost=extra+(side===dir?0:side===0?3:7)+(d===1?5:0)+(cy>215?15:0);
   for(const q of marks)if(q&&Math.abs(q.x-cx)<w/2+q.r+4&&Math.abs(q.y-cy)<q.r+15)cost+=150;
   for(const q of placed)if(Math.abs(q.x-cx)<(q.w+w)/2+5&&Math.abs(q.y-cy)<h+5)cost+=300;
   if(!best||cost<best.cost)best={x:cx,y:cy,w,cost}
  }
  if(!best)continue;
  placed.push(best);
  const dx=best.x-m.x,dy=best.y-m.y,a=Math.atan2(dy,dx);
  const ring=()=>c.arc(m.x,m.y,r,0,Math.PI*2);
  const stem=()=>{c.moveTo(m.x+r*Math.cos(a),m.y+r*Math.sin(a));c.lineTo(best.x,best.y)};
  for(const [color,thick] of [['#041711',4.2],[col,2.1]]){line(color,thick,stem);line(color,thick,ring)}
  if(idx===active){c.setLineDash([2,3]);line('#fff',1,()=>c.arc(m.x,m.y,r+4,0,Math.PI*2));c.setLineDash([])}
  const left=best.x-w/2;
  c.fillStyle='#081c17';c.beginPath();c.roundRect(left-1,best.y-h/2-1,w+2,h+2,5);c.fill();
  c.fillStyle=col;c.beginPath();c.roundRect(left,best.y-h/2,w,h,4);c.fill();
  c.fillStyle='#0b261d';c.beginPath();c.arc(left+10,best.y,6.6,0,Math.PI*2);c.fill();
  c.textAlign='center';c.fillStyle=col;c.fillText(String(idx+1),left+10,best.y+.55,10);
  c.textAlign='left';c.fillStyle='#0a241d';c.fillText(txt,left+21,best.y+.6,w-25)
 }
 c.restore()
}
function studyDeck(cut,group,j,total,interval){
 const [game,year,credit]=group;
 const dur=cut.duration-.055,cue=cut.at,tail=.32;
 // Keep the original film rate. The shortest timer trims the run-out around the focus frame.
 const span=Math.min(dur,interval-3-tail);
 const begin=Math.max(0,Math.min(cue-span*.48,dur-span));
 const end=begin+span,hold=interval-span-tail,start=cue-begin;
 const handed=cut.key==='A'||cut.key==='B',state={cues:true};
 const serial=String(j+1).padStart(2,'0'),tally=serial+' / '+total;
 const title=cut.name,spoken=()=>[game,cut.situation,title,state.cues?cut.marks.map(m=>m.label).join(' and ')+'. '+cut.note:'',cut.ask].filter(Boolean).join('. ');
 const timing=t=>{
  const held=t>=start&&t<start+hold;
  const time=Math.min(end,held?cue:begin+t-(t>=start+hold?hold:0));
  return {k:0,time,t,age:t,held,speed:held||time>=end?0:1,f:time*24}
 };
 function draw(c,video,t){
  const {time,held}=timing(t),green='#d1f85c',blue='#80ebff',paper='#f5fbf6',muted='#b0c9bf';
  const text=(s,x,y,z,col=paper,w=1500,weight=640,align='left',mono=false)=>{
   c.fillStyle=col;c.textBaseline='middle';c.textAlign=align;
   c.font=(weight>=600?'bold ':'normal ')+z+'px '+(mono?'Menlo,monospace':'Helvetica Neue,Arial,sans-serif');
   c.fillText(s,x,y,w)
  };
  const rect=(x,y,w,h,r,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
  const multi=(s,x,y,size,width,color,bold,max=6)=>{
   let line='',count=0;
   c.font=(bold?'bold ':'normal ')+size+'px Helvetica Neue,Arial,sans-serif';
   for(const word of s.split(/\s+/)){
    if(line&&count<max-1&&c.measureText(line+' '+word).width>width){text(line,x,y+count*size*1.22,size,color,width,bold?700:430);line='';count++}
    line+=line?' '+word:word
   }
   text(line,x,y+count*size*1.22,size,color,width,bold?700:430)
  };
  c.save();rect(0,0,1600,900,0,'#0c211d');
  rect(44,26,50,50,13,green);c.strokeStyle='#0d2a21';c.lineWidth=4;c.lineCap=c.lineJoin='round';
  c.beginPath();c.arc(57,62,4.5,0,2*Math.PI);c.stroke();
  for(const [first,...points] of [[[60,59],[68,50],[68,41],[82,41]],[[76,35],[82,41],[76,47]],[[75,56],[82,63]],[[82,56],[75,63]]]){
   c.beginPath();c.moveTo(...first);for(const pt of points)c.lineTo(...pt);c.stroke()
  }
  text('Readback',107,52,34,paper,200);text('FILM ROOM',322,53,17,muted,149,610,'left',true);
  text(game+'  ·  '+year,509,52,29,paper,685);
  text('CUTUP   '+tally,1555,53,20,green,310,610,'right',true);
  c.save();c.beginPath();c.roundRect(44,104,1096,616.5,18);c.clip();
  fitFilm(c,video,44,104,1096,616.5);
  if(!held){
   rect(66,125,268,42,10,'#091d18eb');text(cut.cam.toUpperCase(),82,146,17,paper,234,640,'left',true);
   rect(918,125,201,42,10,'#091d18eb');text('FILM  /  '+time.toFixed(1)+'s',1018,146,18,paper,180,690,'center',true)
  }
  rect(69,693,1045,5,2,'#ffffff60');rect(69,693,Math.max(.2,1045*(time-begin)/span),5,2,green);
  rect(67+1045*start/span,688,4,15,2,blue);
  if(held&&state.cues)markFilm(c,cut.marks,44,104,1096);
  c.restore();
  rect(1164,104,392,616.5,19,'#15352d');
  text(cut.tag.toUpperCase(),1192,148,18,green,328,700,'left',true);
  multi(title,1192,202,32,335,paper,true,3);
  if(state.cues){
   cut.marks.forEach((m,i)=>{
    const y=342+i*52,col=i?blue:green;
    rect(1192,y-16,32,32,10,col);text(String(i+1),1208,y+1,20,'#0d2a21',26,650,'center');
    text(m.label,1238,y,24,col,293)
   });
   rect(1192,442,332,1,0,'#476359');
   text('KEY FRAME   '+cue.toFixed(2)+'s',1192,483,18,muted,328,620,'left',true);
   multi(cut.note,1192,528,22,334,paper,false,7)
  }else{
   text('UNAIDED READ',1192,343,19,muted,330,650,'left',true);
   multi('Name the key and its leverage before you reveal the markers.',1192,399,25,334,paper,false)
  }
  text(cut.situation+'   /   '+cut.cam,44,763,21,muted,1050,600);
  multi(cut.ask,44,807,27,1076,paper,true,2);
  text(held?'HOLD  /  '+Math.ceil(start+hold-t)+'s':t<start?'THE LOOK':'THE FINISH',1167,773,19,held?blue:green,268,650,'left',true);
  text(Math.ceil(interval-t)+'s',1554,774,21,paper,110,700,'right',true);
  rect(1167,811,388,6,3,'#36574c');rect(1167,811,Math.max(.15,388*t/interval),6,3,green);
  text(credit+' · Excerpted, muted and annotated',44,874,16,muted,660,430);
  text(cut.key==='local'?'Private study   ·   Markers added on this device':handed?publicNotice:'via Wikimedia Commons   ·   https://creativecommons.org/licenses/by/3.0/',1556,874,handed?15:16,muted,840,420,'right');
  c.restore()
 }
 return {cutups:true,draw,timing,spoken,stops:[0,interval],count:1,duration:interval,state,focus:start+.03}
}

const shelf=$('videoShelf');
let archive=[],groupNames={},official=[],shelfPage=0,cutNumber=0,shelfResume=false,currentCut=null;
const personal=[];
function myReel(){return personal.filter(x=>x.marks.length&&x.duration>.15)}
function updateMine(){$('mineTab').textContent='My clips'+(personal.length?' · '+personal.length:'')}
function setCutMode(cuts){
 presentation.classList.toggle('moreCuts',cuts);
 $('prevCut').hidden=$('nextCut').hidden=$('cutCount').hidden=!cuts;
 $('inspectPlay').hidden=$('chapters').hidden=cuts;
 $('tempo').disabled=false;
 $('cutKey').hidden=!cuts;
 if(!cuts){currentCut=null;return}
 presentation.classList.add('filmFirst');
 $('repsBar').hidden=$('moreGames').hidden=$('guidedRead').hidden=$('readPitch').hidden=$('sampleCard').hidden=$('filmSlider').hidden=true;
 $('filmFirst').hidden=false;$('demoTeam').hidden=!hostedDemo
}
function cycleLabel(){
 $('cycle').setAttribute('aria-pressed',String(advance));
 $('cycle').textContent=advance?'Play all':'Loop one';
 if(currentCut?.file){
  $('cycle').title=advance?'Cycle only through your marked clips. Select to repeat one.':'Repeat this clip. Select to play your marked clips.';
  return
 }
 $('cycle').title=advance?'Continue through the film demo, four guided reads and all cutups. Select to repeat the current play.':'Repeating this play. Select to play the full sequence.'
}
function startCuts(j,at=0,playNow=true,mine=false){
 const sequence=mine?myReel():archive;
 if(!sequence.length)return showGame('ucf','wide',true,0,true);
 pitchPlayer?.destroy();inspection=false;
 cutNumber=(j+sequence.length)%sequence.length;
 const item=currentCut=sequence[cutNumber],group=mine?['My clips','On this device','Coach film','']:groupNames[item.key];
 setCutMode(true);cycleLabel();
 const count=(cutNumber+1)+' / '+sequence.length;
 $('cutCount').textContent=count;
 $('cutTeam').textContent=group[0];$('cutSeason').textContent=group[1];
 const slide=mine?{...item,marks:item.marks.map(m=>({...m})),note:item.note||'Read the marked frame, then check your prediction against the finish.',ask:item.ask||'What changes the read?'}:item;
 $('cutPoint').textContent=slide.name;$('cutAsk').textContent=slide.ask;
 $('cutLabel1').textContent='1  '+slide.marks[0].label;
 $('cutLabel2').textContent=slide.marks.length>1?'   /   2  '+slide.marks[1].label:'';
 $('cutEvidence').textContent=slide.note;
 $('cutScene').textContent=item.situation+' · '+item.cam;
 $('cutAuthor').textContent=group[2];$('cutAuthor').href=group[3];
 $('cutAuthor').hidden=mine;
 $('cutNotice').textContent=mine?'Local film · Only on this device':['A','B'].includes(item.key)?publicNotice:'Cropped and muted · CC BY 3.0 · Wikimedia Commons';
 $('restart').title='Replay this cut';
 $('demoFault').hidden=true;
 const label=group[0]+' · '+item.name;
 document.title='Readback — '+label;pitchCanvas.setAttribute('aria-label',label);
 pitchDeck=studyDeck(slide,group,cutNumber,sequence.length,pace);
 pitchDeck.onEnd=()=>{
  if(!advance)return pitchPlayer.cue(0,true);
  if(!mine&&cutNumber===archive.length-1)return showGame('ucf','wide',true,0,true);
  moveCut(1)
 };
 pitchDeck.onTime=()=>{const t=pitchPlayer?.position()||0;$('cutClock').textContent=(pitchDeck.timing(t).held?'Discuss':'Film')+' · '+Math.ceil(pace-t)+'s'};
 const url=filmURL(item);
 if(sampleFilm.getAttribute('src')!==url){
  sampleFilm.src=url;const c=pitchCanvas.getContext('2d');
  c.fillStyle='#0c211d';c.fillRect(0,0,1600,900);
  c.fillStyle='#d1f85c';c.textAlign='center';c.font='bold 32px system-ui';c.fillText('Opening cut '+count,800,450)
 }
 pitchPlayer=filmPlayback(sampleFilm,pitchCanvas,pitchDeck,({running:on})=>{
  running=on;$('autoplay').setAttribute('aria-label',on?'Pause demo':'Resume demo');
  $('autoplay').innerHTML=icon(on?'pause':'play');$('spokenDemo').textContent=pitchDeck.spoken()
 },()=>{$('demoFault').hidden=false});
 if(!pitchOnly)history.replaceState(null,'',location.pathname+'?demo=1'+(mine?'':'&clip='+(cutNumber+1))+(advance?'':'&loop=1'));
 pitchPlayer.cue(at,playNow)
}
function moveCut(dir){
 const mine=!!currentCut?.file;
 const i=mine?myReel().indexOf(currentCut):cutNumber;
 startCuts(Math.max(0,i)+dir,0,true,mine)
}
on('cutKey',()=>{if(pitchDeck.cutups)pitchPlayer.cue(pitchDeck.focus,false)});
on('prevCut',()=>moveCut(-1));on('nextCut',()=>moveCut(1));
$('tempo').onchange=e=>{
 const next=Number(e.target.value);
 if(![10,12,15].includes(next)||!pitchPlayer||inspection)return;
 const live=running,progress=pitchPlayer.position()/pace;
 pace=next;try{localStorage.setItem('rb-tempo',String(pace))}catch{}
 if(pitchDeck.cutups){
  const mine=!!currentCut?.file,wasKey=pitchDeck.timing(pitchPlayer.position()).held;
  startCuts(mine?Math.max(0,myReel().indexOf(currentCut)):cutNumber,progress*pace,live,mine);
  if(wasKey&&pitchDeck.cutups)pitchPlayer.cue(pitchDeck.focus,live)
 }
 else showGame(selected,camera,live,progress*pace,!!pitchDeck.classic)
};
function closeShelf(resume=true){
 const again=shelfResume;shelfResume=false;
 shelf.close();
 if(resume&&again&&pitchPlayer)pitchPlayer.cue(pitchPlayer.position(),true)
}
function listShelf(){
 const area=$('shelfTitles'),word=$('shelfSearch').value.trim().toLowerCase(),type=$('shelfSituation').value;
 area.replaceChildren();area.scrollTop=0;
 function row(n,title,sub,action,url){
  const entry=document.createElement(url?'a':'button');
  if(url){entry.href=url;entry.target='_blank';entry.rel='noopener noreferrer'}
  else entry.onclick=()=>{closeShelf(false);action()};
  const num=document.createElement('small'),body=document.createElement('div'),name=document.createElement('b'),info=document.createElement('span'),arrow=document.createElement('i');
  num.textContent=String(n).padStart(2,'0');name.textContent=title;info.textContent=sub;arrow.textContent=url?'↗':'▶';
  body.append(name,info);entry.append(num,body,arrow);area.append(entry)
 }
 if(shelfPage===3){
  personal.forEach((c,j)=>{
   if(![c.name,c.ask,c.note,...c.marks.map(m=>m.label)].join(' ').toLowerCase().includes(word))return;
   row(j+1,c.name,[c.marks.length?c.marks.map(m=>m.label).join(' + ')+' · '+c.at.toFixed(2)+'s':'Tap to place a marker',c.kept?'Saved here':'This tab'].join(' · '),()=>studyRoom.open('local',j))
  });
  $('shelfIntro').textContent='Private study on this device. Only marked clips play in your personal loop.'
 }else if(shelfPage===0){
  row(1,'UCF vs FAU · Film demo','Six slides · Routes and shell',()=>showGame('ucf','wide',true,0,true));
  games.forEach((id,i)=>{
   const a=library[id].play.study;
   row(i+2,(a?.game||'UCF vs FAU')+' · Read check',a?a.cams.join(' + ')+' · '+a.title:'Low sideline · Stop or go?',()=>showGame(id,'auto',true))
  });
  $('shelfIntro').textContent='Four plays · Six camera views. The opening breakdown and final check use the same UCF play.'
 }else if(shelfPage===1){
  archive.forEach((c,j)=>{
   const group=groupNames[c.key];
   if((type&&c.tag!==type)||![group[0],c.name,c.cam,c.tag,c.ask,c.situation,c.note,...c.marks.map(m=>m.label)].join(' ').toLowerCase().includes(word))return;
   row(j+1,c.name,[group[0],c.situation,c.cam,c.marks.map(m=>m.label).join(' + ')].join(' · '),()=>$('atKey').checked?studyRoom.open('cut',j):startCuts(j))
  });
  $('shelfIntro').textContent=area.children.length+' of '+archive.length+' cuts · Each pauses on a coaching question. Replay angles may show the same snap.'
 }else{
  official.forEach(({game,id},j)=>{
   if(game.toLowerCase().includes(word))row(j+1,game,'2025 · ACC Digital Network',null,'https://www.youtube.com/watch?v='+id)
  });
  $('shelfIntro').textContent=area.children.length+' of '+official.length+' full games · Opens the official replay on YouTube. Internet required. No Readback annotations.'
 }
 if(!area.children.length){const p=document.createElement('p');p.textContent=shelfPage===3&&!personal.length?'Choose Add clips or drag video files here. Pause and tap the film to mark the key.':'No matches. Try another team or clear the filter.';area.append(p)}
}
function switchShelf(page){
 shelfPage=page;$('shelfSituation').value='';$('shelfSearch').value='';
 $('shelfKey').hidden=page!==1;
 if(page===3)studyRoom.recover().then(()=>{updateMine();if(shelfPage===3)listShelf()});
 $('shelfFilter').hidden=!page;$('shelfSituation').hidden=page!==1;
 $('shelfSearch').placeholder=page===2?'Search by team':'Find a team or teaching point';
 ['demoTab','cutTab','gamesTab','mineTab'].forEach((k,i)=>$(k).setAttribute('aria-pressed',String(i===page)));
 listShelf()
}
function openShelf(page=1){
 shelfResume=running;
 pitchPlayer.cue(pitchPlayer.position(),false);switchShelf(page);shelf.showModal()
}
on('shelfBtn',()=>openShelf(currentCut?.file?3:1));on('fullBtn',()=>openShelf(2));on('closeShelf',()=>closeShelf());
['demoTab','cutTab','gamesTab','mineTab'].forEach((k,i)=>on(k,()=>switchShelf(i)));
$('shelfSearch').oninput=listShelf;$('shelfSituation').onchange=listShelf;
shelf.addEventListener('cancel',e=>{e.preventDefault();closeShelf()});
shelf.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeShelf()}
});

// Personal files stay out of the public demo playlist, team submissions and share links.
const studyRoom=(()=>{
 const panel=$('filmDesk'),video=$('deskVideo'),screen=$('deskFrame'),ctx=screen.getContext('2d');
 const duos={michigan:['Receiver 4','Post safety'],smu:['Receiver 3','Corner'],wsu:['Slot 81','Slot defender']};
 const reads={
  ucf:['Davis is on the far side. Compare his vertical stem with the cushion to the corner’s outside shoulder.'],
  michigan:['The crossing receiver has released inside. Compare his depth with the defender between him and the goal line.','Look through the throwing lane. The crossing receiver is in front of the defender deeper in the middle.'],
  wsu:['The second dark jersey from the top is the slot. The defender is deeper and slightly inside.','The close angle shows the passer and a near rusher. Use Broadcast to see the slot and the defender together.'],
  smu:['The near receiver and the corner are nearly hip to hip. The receiver on the far side is the actual target.']
 };
 function rep(id,view=0){
  const src=library[id],a=src.play.study;
  const names=id==='ucf'?['Davis','Corner']:id==='wsu'&&view?['QB','Rusher 16']:duos[id];
  const coords=id==='ucf'?[[571,237],[681,235]]:id==='wsu'&&view?[[769,235],[646,480]]:a.marks[view];
  const marks=coords.map(([x,y],j)=>({x:x*.375,y:y*.375,r:id==='smu'?8:id==='wsu'&&view?23:12,label:names[j]}));
  const author=id==='ucf'?'elisfkc · CC BY-SA 2.0':id==='smu'?'OutlawRun · CC BY-SA 4.0':'FOX Sports · CC BY 3.0';
  return {id,view,marks,url:filmURL(src),pair:a?.cams.length===2,cam:a?.cams[view]||'Low sideline',
   game:a?.game||'UCF vs FAU',name:a?.title||'Stop or go?',at:a?.cut||2.5,credit:author+' · Wikimedia Commons · Excerpted, muted and annotated',
   note:reads[id][view],ask:id==='wsu'&&view?'When does the rush force a decision?':a?.prompt||'Does the corner maintain enough cushion for Davis to stop, or can he run past him?'}
 }
 let mode='',idx=0,item=null,restore=false,marksOn=true,active=0,visibleArea=null,frameId=0,stopAt=null,identity=0,ready=false,broken=false;
 let previous=[],removePending=false,dbPromise,restored=false,fromHome=false;
 let reviewed=null;
 const editingReview=()=>mode==='review';
 const local=()=>mode==='local'||editingReview(),deskOpen=()=>panel.open;
 const list=()=>editingReview()?[reviewed]:local()?personal:mode==='cut'?archive:games;
 const valid=()=>ready&&item?.marks?.length>0;
 const maxTime=()=>Math.max(0,video.duration-.055);
 const stamp=t=>t<60?t.toFixed(2)+'s':Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0');
 const exact=()=>valid()&&!video.seeking&&Math.abs(video.currentTime-item.at)<.012&&video.paused;
 const database=()=>{
  if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
   const request=indexedDB.open('readback-film-study-v1',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('clips',{keyPath:'uid'});
   request.onerror=()=>reject(request.error);request.onsuccess=()=>resolve(request.result)
  });return dbPromise
 };
 async function changeStore(kind,value){
  const db=await database();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('clips',kind==='getAll'?'readonly':'readwrite'),table=tx.objectStore('clips');
   const job=kind==='getAll'?table.getAll():table[kind](value);
   tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);tx.oncomplete=()=>resolve(job.result)
  })
 }
 async function recover(){
  if(restored)return;
  try{
   const records=await changeStore('getAll');
   for(const record of records){
    if(!(record.file instanceof Blob)||personal.some(x=>x.uid===record.uid))continue;
    personal.push({...record,url:URL.createObjectURL(record.file),kept:true})
   }
   restored=true
  }catch{}
 }
 function storage(s){$('deskStorage').textContent=s}
 async function remember(clip,keep){
  if(!clip?.file)return;
  const rev=clip.rev=(clip.rev||0)+1;
  try{
   const {url,rev:serial,...record}=clip;
   if(keep)await changeStore('put',record);else await changeStore('delete',clip.uid);
   if(clip.rev!==rev)return;
   clip.kept=keep;
   if(item===clip)storage(keep?'Saved in this browser.':'Only in this tab. Closing the tab clears it.')
  }catch{
   if(item===clip&&clip.rev===rev){
    $('deskKeep').checked=!!clip.kept;
    storage(keep?'Could not save locally. Keep the tab open or save a frame.':'Could not clear local storage. Try again before closing.')
   }
  }
 }
 function storeChanges(){if(mode==='local'&&$('deskKeep').checked&&item?.marks.length)remember(item,true)}
 function setMessage(s){$('deskHint').textContent=s}
 function setLoading(s){$('deskLoading').hidden=!s;$('deskLoading').textContent=s}
 function stop(){
  stopAt=null;video.pause();cancelAnimationFrame(frameId);
  $('deskPlay').textContent='Play';$('deskPlay').setAttribute('aria-label','Play film')
 }
 function repaint(){
  if(!ready||!panel.open||video.readyState<2||video.seeking)return;
  const pos=video.currentTime;
  const width=screen.width,height=screen.height;
  if(item.pair){
   ctx.drawImage(video,0,item.view*video.videoHeight/2,video.videoWidth,video.videoHeight/2,0,0,width,height);
   visibleArea={left:0,top:0,width,height}
  }else visibleArea=fitFilm(ctx,video,0,0,width,height);
  if(exact()&&marksOn)markFilm(ctx,item.marks,0,0,width,local()?active:-1);
  $('deskSeek').value=pos;$('deskTime').textContent=stamp(pos);
  $('deskExport').disabled=!exact()||!marksOn;
  $('deskCue').classList.toggle('atKey',!!exact());
  if(!valid())setMessage('Find the moment, then tap a player or space to set marker 1.');
  else if(!exact())setMessage('Markers stay on their frame. Choose Key frame to return.');
  else if(!marksOn)setMessage('Make your read, then reveal the markers to check it.');
  else if(local())setMessage(item.marks.length===1?'Tap a second key or play the slide.':'Select 1 or 2 and tap to move that marker.');
  else setMessage('Paused on the key frame. Replay the lead-in or press Play to see the finish.')
 }
 function seek(t){
  if(!ready)return;
  stop();const dest=clamp(t,0,maxTime());
  if(Math.abs(video.currentTime-dest)>.0005)video.currentTime=dest;
  $('deskTime').textContent=stamp(video.currentTime);$('deskSeek').value=video.currentTime;
  $('deskExport').disabled=true;repaint()
 }
 function playLoop(){
  if(!panel.open||!ready)return;
  if(stopAt!==null&&video.currentTime>=stopAt-.003){const at=stopAt;seek(at);return}
  repaint();if(!video.paused)frameId=requestAnimationFrame(playLoop)
 }
 function start(toKey=false){
  if(!ready)return;
  stop();
  if(toKey){
   if(!valid())return;
   if(item.at<.02){seek(item.at);return}
   stopAt=item.at;video.currentTime=Math.max(0,item.at-2.25)
  }else if(video.ended||video.currentTime>=maxTime())video.currentTime=0;
  const id=identity;
  video.playbackRate=+$('deskRate').value;
  video.play().then(()=>{
   if(id!==identity||video.paused)return;
   $('deskPlay').textContent='Pause';$('deskPlay').setAttribute('aria-label','Pause film');playLoop()
  }).catch(e=>{if(e.name!=='AbortError'&&id===identity)setMessage('Playback blocked. Try Play again or choose a browser-compatible MP4.')})
 }
 function switchPlayback(){if(video.paused)start();else{stop();repaint()}}
 function pins(){
  const present=valid(),count=item.marks.length;
  $('deskAt').textContent=present?'Key frame   '+stamp(item.at):'PLACE A MARKER';
  $('deskEyes').textContent=marksOn?'Hide markers':'Show markers';
  $('deskEyes').setAttribute('aria-pressed',String(marksOn));
  for(const id of ['deskCue','deskEyes','deskLead','deskPresent','deskExport'])$(id).disabled=!present;
  $('deskTick').hidden=!present;
  if(present)$('deskTick').style.left=(item.at/Math.max(.01,maxTime())*100)+'%';
  $('deskRead').hidden=local();$('deskEdit').hidden=!local();$('deskLocal').hidden=mode!=='local';$('deskKeep').parentNode.hidden=editingReview();
  $('pinHow').textContent=editingReview()&&item.estimated?'Estimated from visible tracks. Select a marker and tap the film to correct its position.':'Pause on the read and tap the film to mark a player or space.';
  $('deskQuestion').textContent=item.ask;
  $('deskKeys').replaceChildren();
  if(marksOn)item.marks.forEach((m,i)=>{
   const key=document.createElement('button'),num=document.createElement('b'),name=document.createElement('span');
   num.textContent=i+1;name.textContent=m.label;key.append(num,name);
   key.onclick=()=>seek(item.at);$('deskKeys').append(key)
  });
  $('deskEvidence').textContent=marksOn?item.note:'Name the key before showing the markers.';
  $('deskUndo').disabled=!previous.length;$('resetPins').disabled=!count;
  $('deskKeep').disabled=!count;
  $('pinB').disabled=!count;
  $('pinA').setAttribute('aria-pressed',String(active===0));$('pinB').setAttribute('aria-pressed',String(active===1));
  $('deskEdit').classList.toggle('concealed',!marksOn);
  screen.classList.toggle('pinReady',local()&&marksOn);
  screen.setAttribute('aria-label',local()?'Tap to mark a player or space on the paused frame':item.game+' · '+item.ask);
  repaint()
 }
 function failed(){
  ready=false;broken=true;stop();
  setLoading('This browser cannot play the clip. Try an H.264 MP4.');
  for(const id of ['deskPlay','deskBack','deskForward','deskSeek','deskLead','deskCue','deskPresent','deskExport','deskEyes'])$(id).disabled=true;
  setMessage('Choose another clip or remove this one from My clips.')
 }
 function load(position,view=0){
  stop();identity++;const id=identity;
  const items=list();
  if(!items.length)return close();
  idx=(position+items.length)%items.length;
  item=mode==='guided'?rep(items[idx],view):items[idx];
  ready=broken=removePending=false;previous=[];visibleArea=null;
  active=item.marks.length===1?1:0;
  if(local())marksOn=true;
  $('deskPrev').parentElement.hidden=items.length===1;
  const group=mode==='cut'?groupNames[item.key]:null;
  const title=local()?item.name:mode==='guided'?item.game:group[0]+' · '+item.name;
  $('deskKicker').textContent=editingReview()?'FILM STUDY   /   REVIEW':local()?'MY CLIPS   /   LOCAL STUDY':(mode==='cut'?item.situation:'GUIDED PLAY')+'   /   '+item.cam;
  $('deskTitle').textContent=title;$('deskTitle').title=title;
  $('deskCount').textContent=(idx+1)+' / '+items.length;
  $('deskNext').disabled=$('deskPrev').disabled=items.length<2;
  $('deskRemove').textContent='Remove clip';
  $('deskAngle').hidden=!item.pair;
  if(item.pair)$('deskAngle').textContent=library[item.id].play.study.cams[1-item.view];
  $('deskCredit').textContent=editingReview()?'This frame and your markers will stay with the current review.':local()?'Local file · Your film stays on this device.':group?
    group[2]+' · Excerpted, muted and annotated. '+(['A','B'].includes(item.key)?publicNotice:'Via Wikimedia Commons.'):item.credit;
  $('deskPresent').textContent=editingReview()?'Use frame':local()?'Play my clip':'Play slide';
  if(local()){
   $('labelA').value=item.marks[0]?.label||'';$('labelB').value=item.marks[1]?.label||'';
   $('deskNote').value=item.note||'';$('deskAsk').value=item.ask||'';$('deskKeep').checked=!!item.kept;
   storage(item.kept?'Saved in this browser.':'Only in this tab. Closing the tab clears it.')
  }
  setLoading('Opening film…');setMessage('');$('deskTime').textContent='—';$('deskSeek').value=0;
  ctx.fillStyle='#061611';ctx.fillRect(0,0,screen.width,screen.height);
  for(const k of ['deskPlay','deskBack','deskForward','deskSeek'])$(k).disabled=true;
  pins();panel.scrollTop=0;
  const url=filmURL(item);
  video.onloadedmetadata=()=>{
   if(id!==identity||video.getAttribute('src')!==url)return;
   if(!Number.isFinite(video.duration)||video.duration<=.15||!video.videoWidth)return failed();
   if(local()){item.duration=video.duration;if(!item.marks.length&&!editingReview())item.at=Math.min(2.5,video.duration*.4)}
   $('deskSeek').max=maxTime();
   video.currentTime=clamp(item.at,0,maxTime())
  };
  video.onloadeddata=video.onseeked=()=>{
   if(id!==identity||broken||video.seeking||video.readyState<2)return;
   if(!ready){
    ready=true;setLoading('');
    for(const k of ['deskPlay','deskBack','deskForward','deskSeek'])$(k).disabled=false;
    pins()
   }
   repaint()
  };
  video.onerror=()=>{if(id===identity)failed()};
  video.onended=()=>{if(id===identity){stop();repaint()}};
  video.src=url;video.load()
 }
 function open(kind,position,view=0){
  if(!panel.open){
   restore=showingSample&&running;if(showingSample)pitchPlayer.cue(pitchPlayer.position(),false);
   marksOn=true;panel.showModal()
  }
  mode=kind;load(position,view)
 }
 function close(resume=true){
  identity++;stop();video.onloadedmetadata=video.onloadeddata=video.onseeked=video.onended=video.onerror=null;
  video.removeAttribute('src');video.load();item=null;ready=false;panel.close();
  if(editingReview()){presentation.insertBefore(panel,shelf);reviewed=null;return}
  if(resume&&fromHome){fromHome=false;exitExample();return}
  fromHome=false;
  if(resume&&currentCut?.file){
   const n=myReel().indexOf(currentCut);
   if(n>=0)startCuts(n,pitchPlayer.position(),restore,true);
   else if(myReel().length)startCuts(0,0,false,true);
   else showGame('ucf','wide',false,0,true);
   return
  }
  if(resume&&restore&&pitchPlayer)pitchPlayer.cue(pitchPlayer.position(),true)
 }
 function currentStudy(){
  if(pitchDeck.cutups){
   if(currentCut?.file)return open('local',personal.indexOf(currentCut));
   return open('cut',cutNumber)
  }
  open('guided',games.indexOf(selected),camera==='reverse'&&current()?.cams.length===2?1:0)
 }
 function personalInput(files,home=false){
  if(!files?.length)return;
  const chosen=Array.from(files);
  if(home&&!showingSample){firstPass=true;startPitch();fromHome=true}
  if(shelf.open)closeShelf(false);
  const begin=personal.length;
  for(const file of chosen){
   const name=file.name.replace(/\.[^.]+$/,'').trim().slice(0,64)||'Team film';
   personal.push({uid:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),name,file,cam:'Local film',
    url:URL.createObjectURL(file),tag:'My clips',key:'local',situation:'Coach review',marks:[],at:0,note:'',ask:''})
  }
  updateMine();open('local',begin)
 }
 function label(i){return $(i?'labelB':'labelA').value.trim()||(i?'Second key':'Primary key')}
 function push(){previous.push({at:item.at,marks:item.marks.map(m=>({...m}))});if(previous.length>30)previous.shift()}
 function place(x,y){
  if(!ready||!local()||!visibleArea||!marksOn||video.seeking)return;
  const {left,top,width,height}=visibleArea;
  if(x<left||x>left+width||y<top||y>top+height)return setMessage('Place the marker inside the video.');
  if(!video.paused){stop();repaint()}
  if(valid()&&!exact())return setMessage('Choose Key frame to edit these pins or New frame to move the read.');
  push();
  if(!item.marks.length){item.at=Math.min(maxTime(),video.currentTime);active=0}
  item.marks[active]={x:x*480/screen.width,y:y*270/screen.height,r:15,label:label(active)};
  if(item.marks.length===1)active=1;
  if(Math.abs(video.currentTime-item.at)>.001)seek(item.at);
  pins();storeChanges()
 }
 screen.onclick=e=>{
  if(!local()||!marksOn)return switchPlayback();
  const box=screen.getBoundingClientRect();place((e.clientX-box.left)*screen.width/box.width,(e.clientY-box.top)*screen.height/box.height)
 };
 function reset(){
  if(!local()||!ready)return;
  stop();push();item.marks=[];item.estimated=false;active=0;marksOn=true;pins()
 }
 function undo(){
  if(!local()||!previous.length)return;
  const old=previous.pop();item.at=old.at;item.marks=old.marks;
  active=item.marks.length===1?1:0;marksOn=true;
  if(valid()){if(!exact())seek(item.at);storeChanges()}pins()
 }
 function present(){
  if(!valid())return;
  const choice=item,which=mode,position=idx;
  close(false);
  if(which==='review'){
   review.focus={marks:structuredClone(choice.marks),ask:choice.ask,note:choice.note,at:choice.at,estimated:!!choice.estimated};
   $('reviewKey').hidden=false;jumpReviewKey()
  }else if(which==='local')startCuts(myReel().indexOf(choice),0,true,true);
  else if(which==='cut')startCuts(position);
  else showGame(choice.id,choice.view?'reverse':'auto',true)
 }
 async function remove(){
  if(!local())return;
  if(!removePending){$('deskRemove').textContent='Confirm removal';removePending=true;return}
  const target=item;
  if(target.kept||$('deskKeep').checked){
   try{await changeStore('delete',target.uid)}catch{storage('Could not remove the saved clip. Please try again.');return}
  }
  const pos=personal.indexOf(target);if(pos<0)return;
  personal.splice(pos,1);updateMine();
  if(currentCut===target)showGame('ucf','wide',false,0,true);
  URL.revokeObjectURL(target.url);
  if(target===item){if(!personal.length)close();else load(Math.min(idx,personal.length-1))}
 }
 function exportStill(){
  if(!exact()||!marksOn)return;
  const snap=document.createElement('canvas');snap.width=1280;snap.height=942;
  const c=snap.getContext('2d');
  c.fillStyle='#102a23';c.fillRect(0,0,1280,942);
  const draw=(t,x,y,size,width,color='#eff8f1',bold=false)=>{c.fillStyle=color;c.font=(bold?'bold ':'')+size+'px Helvetica Neue,Arial,sans-serif';c.fillText(t,x,y,width)};
  draw('Readback    /    '+$('deskTitle').textContent,26,39,24,1030,undefined,true);
  draw(stamp(item.at),1110,39,21,142,'#d1f85c',true);
  const canvas=screen;const activeBefore=active;active=-1;repaint();c.drawImage(canvas,0,60);active=activeBefore;repaint();
  draw(item.ask||'What changes the read?',25,823,25,1230,'#d1f85c',true);
  draw(item.note||item.marks.map(m=>m.label).join(' · '),25,870,23,1230);
  draw($('deskCredit').textContent,25,919,17,1230,'#b7cec5');
  const name=item.name.replace(/[^\p{L}\p{N} ._-]/gu,'_').slice(0,55);
  snap.toBlob(blob=>{
   if(!blob)return setMessage('Frame export unavailable.');
   const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='Readback - '+name+'.png';
   panel.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),45000)
  },'image/png')
 }
 on('deskClose',()=>close());on('deskPrev',()=>load(idx-1));on('deskNext',()=>load(idx+1));
 on('deskAngle',()=>load(idx,1-item.view));
 on('deskPlay',switchPlayback);on('deskBack',()=>seek(video.currentTime-1/24));on('deskForward',()=>seek(video.currentTime+1/24));
 $('deskSeek').oninput=e=>seek(+e.target.value);$('deskRate').onchange=e=>{video.playbackRate=+e.target.value};
 on('deskCue',()=>seek(item.at));on('deskLead',()=>start(true));
 on('deskEyes',()=>{marksOn=!marksOn;if(marksOn)seek(item.at);pins()});
 for(const [i,id] of ['pinA','pinB'].entries()){
  on(id,()=>{active=i;if(valid()&&!exact())seek(item.at);pins()});
  const field=$(i?'labelB':'labelA');
  field.oninput=()=>{if(local()&&item.marks[i]){item.marks[i].label=label(i);pins()}};
  field.onchange=storeChanges
 }
 for(const [id,name] of [['deskAsk','ask'],['deskNote','note']]){
  $(id).oninput=e=>{if(local())item[name]=e.target.value.trim()};$(id).onchange=storeChanges
 }
 $('deskKeep').onchange=e=>remember(item,e.target.checked);
 on('deskUndo',undo);on('resetPins',reset);on('deskPresent',present);on('deskExport',exportStill);on('deskRemove',remove);
 panel.addEventListener('cancel',e=>{e.preventDefault();close()});
 panel.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.target.closest('input,textarea,select'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(video.currentTime+(e.key==='ArrowLeft'?-1:1)/24)}
  if(e.key.toLowerCase()==='k'&&valid()){e.preventDefault();seek(item.at)}
  if(e.code==='Space'&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();switchPlayback()}
 });
 function fromReview(entry){reviewed=entry;document.body.append(panel);open('review',0)}
 return {open,currentStudy,personalInput,recover,deskOpen,fromReview}
})();

function pickStudyClips(){$('clipPicker').click()}
on('deskStudy',studyRoom.currentStudy);on('addClips',pickStudyClips);on('addShelf',pickStudyClips);on('quickStudyHome',pickStudyClips);
$('clipPicker').onchange=e=>{
 const files=Array.from(e.target.files);e.target.value='';
 if(files.length)studyRoom.personalInput(files,!showingSample)
};
// Bring the current Mac review into Study without copying its video into the demo.
function studyReviewFrame(){
 if(!play||v.readyState<2||v.seeking)return toast('Wait for the frame to load.');
 if(tool)return toast('Finish the current edit before opening Study.');
 v.pause();
 const f=pos(),M=projection(f),marks=[];
 const scale=Math.min(480/play.w,270/play.h);
 function placeEstimate(p,name){
  if(!p)return;
  const [u,w]=applyMatrix(M,p[0],p[1]);
  if(!Number.isFinite(u+w)||u<0||w<0||u>=play.w||w>=play.h)return;
  const x=(480-play.w*scale)/2+u*scale,y=(270-play.h*scale)/2+Math.max(0,w*scale-6);
  if(marks.some(m=>Math.hypot(m.x-x,m.y-y)<13))return;
  marks.push({x,y,r:13,label:name})
 }
 function live(id){
  const t=getTrack(id);
  return t&&t.start<=f+.01&&t.end>=f-.01?at(t,f):null
 }
 const choices=active>=0?[active]:review.routes.map((_,i)=>i);
 for(const n of choices){
  const route=review.routes[n];
  if(!route||route.points||route.id==null)continue;
  placeEstimate(live(route.id),'Route '+String.fromCharCode(65+n));
  if(marks.length)break
 }
 const shell=f<(play.snap+review.postShell.frame)*.5?review.preShell:review.postShell;
 const points=shell.manual?(Math.abs(f-shell.frame)<.55?shell.markers:[]):shell.ids.map(live);
 for(const p of points||[]){
  if(marks.length===2)break;
  placeEstimate(p,shell.manual?'Deep defender':'Deep estimate')
 }
 const atTime=Math.min(v.currentTime,v.duration-.055);
 const useSaved=review.focus&&Math.abs(atTime-review.focus.at)<.015;
 const input={url:v.currentSrc||v.src,at:atTime,name:sourceName,cam:'Film review',duration:v.duration,ask:'',note:'',marks,estimated:!!marks.length};
 if(useSaved)Object.assign(input,structuredClone(review.focus));
 studyRoom.fromReview(input)
}
function jumpReviewKey(){
 if(!review?.focus||tool)return;
 v.pause();v.currentTime=review.focus.at;
 if(mode==='clean')setMode('all');paint()
}
on('reviewKey',jumpReviewKey);
on('reviewStudy',studyReviewFrame);

const query=new URLSearchParams(location.search),roomRequested=query.get('room')==='1',quickRequested=query.get('try')==='1';
if(!portable&&(pitchOnly||query.get('demo')==='1')){
 startPitch();
 if(query.has('clip')&&archive.length)startCuts(Math.max(0,Math.min(archive.length-1,(Math.trunc(Number(query.get('clip')))||1)-1)));
 if(query.get('library')==='1')openShelf();
 else if(query.get('library')==='games')openShelf(2);
 else if(query.get('library')==='mine')openShelf(3);
 else if(query.get('study')==='1')studyRoom.currentStudy()
}
;(()=>{
const room=$('readRoom'), video=$('rcVideo'), left=$('rcLeft'),panel=$('rcPanel'), head=$('rcHeading'), grid=$('rcGrid');
const field=$('rcDiagram'),timeline=$('rcTimeline'),caption=$('rcCaption'),teach=$('rcTeach'),pins=$('rcPins');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(key,label,style='',more='')=>`<button type="button" class="${style}" data-rc="${key}" ${more}>${label}</button>`;
const badge=s=>`<div class="rcOver">${s}</div>`;
const nav=(name,caption)=>`<div>${badge(name)}<h2 tabindex="-1">${caption}</h2></div>`;
const roles={qb:'Quarterback',wr:'Receiver'};
const filmHint='Select the defender who controls the route. At the decision frame, tap the film to mark the key if it is visible.';
let s={},source,raf,frame=0,continuePlay=false,canLeave=false;
const chart=()=>s.mode==='board';
const demo=()=>s.stage==='example';
const reveal=()=>demo()||s.stage==='result';
const learner=()=>!!roles[s.stage];
const stop=()=>{cancelAnimationFrame(raf);raf=0;video.pause()};
const visibleName=()=>source.raw.study?.game||(source.demo?'UCF vs FAU · sideline':source.name);
const install='2×2 · Four verticals · Field #2';
function clearView(){
 stop(); head.innerHTML=panel.innerHTML=teach.innerHTML=caption.innerHTML=timeline.innerHTML=pins.innerHTML=field.innerHTML=$('rcFooter').innerHTML='';
 grid.classList.remove('rcSolo'); left.hidden=false; video.hidden=chart(); field.hidden=!chart();
 pins.classList.remove('rcCanMark');$('rcMedia').classList.toggle('focusPair',!!s.quick&&!s.study);
 $('rcMedia').classList.toggle('studyShot',!!s.study);
 $('rcMedia').classList.toggle('hasViews',s.study?.cams.length===2);
 $('rcMedia').classList.remove('onReplay');room.scrollTop=0;
}
// The fast two-question rep uses the exact cutoff and prompt seen in the film demo.
function openQuick(filled=false){
 s=source.raw.study?angleRep(source.raw.study,filled):stopGoRep(filled);
 if(filled)results();else ask('qb')
}
function quickChoices(qb){
 const fieldset=(name,title,items)=>`<fieldset class="readPick"><legend>${title}</legend><div>${items.map(([label,value,desc])=>`<label><input type="radio" required name="${name}" value="${value}"><span>${label}<small>${desc}</small></span></label>`).join('')}</div></fieldset>`;
 if(s.study){
  const opts=list=>list.map(([name,hint])=>[name,name,hint]).concat([['Unclear','Unclear','Can’t tell']]);
  return fieldset('cue','1   /   '+s.study.read,opts(s.study.cues))+fieldset('branch',qb?'2   /   Which finish do you expect?':'2   /   Which finish would you choose?',opts(s.study.routes))
 }
 return fieldset('cue','1   /   Read the corner',[
  ['Holds','Cushion holds','Gap stays open'],['Closes','Cushion closes','#1 gains ground'],['Unclear','Unclear','Can’t tell']
 ])+fieldset('branch',qb?'2   /   Which route do you expect?':'2   /   Which route would you run?',[
  ['Stop','Stop','Work back'],['Go','Stay vertical','Keep climbing'],['Unclear','Unclear','Need more film']
 ]);
}
function readActions(){
 return `<div class="rcBtns rbMainButtons">${button('watch',icon('play')+' Play comparison','primary')}${button('next',s.quick?'Try again':'Repeat rep','secondary')}</div>
 <div class="rcShare">${button('savereel','Save replay '+icon('saveIcon'),'textbtn')}${button('savecard','Save card','textbtn')}</div>
 <div class="rcFootnote">Replay includes the clip, read comparison and practice prompt. Share only with authorized viewers. The card omits video.</div>`
}
function displayQuick(){
 const gap=filmDifference(s),d=s.verdict=gap.d,chosen=a=>a.branch==='Stay vertical'?'Go':a.branch;
 const row=k=>`<tr ${gap.first===k?'class="rbSplit"':''}><th>${k==='cue'?(s.study?.read||'Cushion'):'Route'}</th>${[s.q,s.w].map(a=>`<td>${esc(k==='cue'?a.cue.replace('Cushion ',''):chosen(a))}</td>`).join('')}</tr>`;
 head.innerHTML=nav((demo()?'Sample answers':'Independent reads')+' &nbsp; / &nbsp; '+esc(s.study?.game||'UCF vs FAU'),esc(s.title))+(s.study?'':button('film','Full film check','secondary'));
 panel.innerHTML=`<div class="rcCard">
 <div class="rcStatus ${gap.first?'review':'hold'}">${gap.first?'First difference · '+gap.name:gap.name}</div>
 <h3>${esc(gap.title)}</h3><p>${esc(gap.action)}</p>
 <table class="rcCompare rbQuick"><thead><tr><th>Decision</th><th>QB expects</th><th>WR chooses</th></tr></thead>
 <tbody><tr><th>Key</th><td>${esc(s.q.key)}</td><td>${esc(s.w.key)}</td></tr>${row('cue')}${row('branch')}</tbody></table>
 <div class="rcFootnote">${demo()?'Illustrative answers':'Your answers'} · Team call unknown. No assignment grade.</div>
 ${readActions()}<div id="rcSaved" aria-live="polite"></div></div>
 <div class="rcSecondary">${button('board','Open drawn reps','textbtn')}<span>${esc(s.study?.short||"UCF vs FAU")} · ${s.study?.year||2018}</span></div>`;
 context();teach.innerHTML=coaching();
 controls();resetTop()
}
function quickLesson(){
 if(s.study)return '<div class="rcExplain"><h4>'+esc(s.study.game)+' · '+esc(s.study.subject)+'</h4><p>'+esc(s.study.hint)+'</p></div>';
 return '<div class="rcExplain"><h4>UCF vs FAU · Far sideline</h4><p>The lime marker is the outside receiver. The blue marker is the corner. Use the freeze and predict the finish before the play continues.</p></div>'
}
function runReplay(action,btn){
 if(chart()||!reveal())return;
 stop();showAt(s.freeze);
 const pack=filmModel(s,source.raw,source.demo,demo(),source.review);
 const tracks=s.quick?source.raw:null;
 if(action==='watch')watchReel(pack,tracks,source.url);
 if(action==='savereel')saveReel(source,pack,tracks,btn,$('rcSaved'))
}

function loadRoom(useFilm){
 continuePlay=running;if(showingSample)pitchPlayer.cue(pitchPlayer.position(),false);
 v.pause();
 if(!play||showingSample||!$('home').hidden){
  source=readSource();
 }else source={raw:play,url:v.src,demo:inspectSample,name:sourceName,review};
 canLeave=false;room.showModal();document.body.classList.add('rcOpen');
 if(useFilm==='quick'||useFilm==='show')openQuick(useFilm==='show');else if(useFilm)setup();else example(0)
}
function finishRoom(){
 if(!room.open)return;
 clearView();video.removeAttribute('src');video.load();room.close();document.body.classList.remove('rcOpen');
 s={};source=null;
 if(!portable&&!pitchOnly&&!showingSample&&(roomRequested||quickRequested))history.replaceState(null,'',location.pathname+location.hash);
 if(showingSample)pitchPlayer.cue(pitchPlayer.position(),continuePlay)
}
function exit(){
 if((learner()||s.stage==='handoff'||s.stage==='result')&&!canLeave){
  canLeave=true; $('rcExit').innerHTML='Discard & close '+icon('x');$('rcExit').focus();return
 }
 finishRoom()
}
room.addEventListener('cancel',e=>{e.preventDefault();exit()});
if($('quickPair'))on('quickPair',()=>loadRoom(true));
on('rcExit',exit); on('readHome',()=>loadRoom(false));on('readPitch',()=>loadRoom('quick'));on('sampleCard',()=>loadRoom('show'));on('tryHome',()=>loadRoom('quick'));on('readFilm',()=>job&&play?.asset&&window.RBTeam?window.RBTeam.prepare():loadRoom(true));
function resetTop(){
 canLeave=false;$('rcExit').innerHTML=(learner()||s.stage==='handoff'||s.stage==='result'?'End rep':'Close')+' '+icon('x');
 const h=head.querySelector('h2');if(h)h.focus({preventScroll:true});room.scrollTop=0;
}
function example(i){
 s={...exampleReads(i),mode:'board',stage:'example',i,rep:'ok',title:install,fix:scenarios[i].fix};
 results()
}
function filmVars(){
 const a=source.raw, snap=a.snap/a.rate;
 return {snap,pre:a.preShell?.frame/a.rate||0,max:Math.max(0,a.duration-.055),offset:s.freeze-snap}
}
const stamp=t=>Number(t).toFixed(3).replace(/0$/,'')+'s';
function timeName(t){
 const v=t-filmVars().snap;
 return stamp(t)+' · '+(Math.abs(v)<.002?'Snap':(v>0?'+':'−')+stamp(Math.abs(v)))
}
function controls(){
 const board=chart(), details=reveal(), edit=s.stage==='setup';
 let keys=board?[[0,'Set'],[.5,'Release'],[1,'Decision']]:[[filmVars().pre,'Set'],[filmVars().snap,'Snap'],[s.freeze,'Decision']];
 if(details)keys.push([board?2:filmVars().max,board?'Finish':'End']);
 const max=board?(details?2:1):(edit||details?filmVars().max:s.freeze);
 timeline.innerHTML=`<div class="rcTransport">${button('roll',icon('play'),'rcCircle','aria-label="Replay to decision" title="Replay to decision"')}<input type="range" id="rcScrub" min="0" max="${max}" step=".001" aria-label="Read timeline"><b id="rcStamp"></b></div><div class="rcStops">${keys.map(([n,label])=>button('jump',label,'','data-at="'+n+'"')).join('')}${!board?button('earlier','− ⅛s')+button('later','+ ⅛s'):''}</div>`;
 $('rcScrub').oninput=e=>{stop();showAt(+e.target.value)};
 if(!board){
  if(s.study?.cams.length===2){
   const b=document.createElement('button');b.type='button';b.className='viewPick';b.id='viewPick';
   const update=()=>{b.textContent='View · '+s.study.cams[s.back?1:0]+' ⇄';b.setAttribute('aria-label','Switch to '+s.study.cams[s.back?0:1])};
   s.back=false;update();b.onclick=()=>{stop();s.back=!s.back;update();showAt(frame)};timeline.querySelector('.rcStops').appendChild(b)
  }
  // Prevent a later setup frame from flashing on a player's turn.
  video.style.visibility=learner()?'hidden':'visible';
  video.onseeked=video.onloadeddata=()=>{
   if(!learner()||video.currentTime<=s.freeze+.001)video.style.visibility='visible'
  };
  video.style.setProperty('--rcRatio',source.raw.w+'/'+source.raw.h);
  if(video.getAttribute('src')!==source.url){video.src=source.url}
  video.onloadedmetadata=()=>{if(!chart()&&room.open&&!left.hidden)showAt(frame)};
  video.onerror=()=>{if(room.open&&!chart()&&video.hasAttribute('src'))caption.textContent='Film unavailable. Reopen the clip and try again.'}
 }
 showAt(board?(details?2:0):(learner()?filmVars().pre:s.freeze));
}
function showAt(t){
 if(!$('rcScrub'))return;
 frame=clamp(t,0,+$('rcScrub').max);
 const board=chart(),atCut=board?Math.abs(frame-1)<.001:Math.abs(frame-s.freeze)<.002;
 $('rcScrub').value=frame;
 $('rcStamp').textContent=board?(frame===0?'Set':atCut?'Read at +14':frame>1?'Branch':'Release'):timeName(frame);
 timeline.querySelector('[data-rc=roll]').innerHTML=icon(raf?'pause':'play');
 timeline.querySelectorAll('[data-at]').forEach(b=>b.setAttribute('aria-pressed',Math.abs(+b.dataset.at-frame)<.002));
 if(board)field.innerHTML=readBoard(s.i,frame,reveal());
 else{
  if(video.readyState>0&&Math.abs(video.currentTime-frame)>.0005)video.currentTime=frame;
  if(learner()&&!video.seeking&&video.readyState>=2&&video.currentTime<=s.freeze+.001)video.style.visibility='visible';
  pins.innerHTML='';pins.classList.toggle('rcCanMark',learner()&&atCut&&!s.quick);
  if(s.study){
   const a=s.study,back=s.back&&frame>=a.starts?1:0;
   $('rcMedia').classList.toggle('onReplay',!!back);
   const label=s.back&&!back?'Wide until the snap':a.cams[back];
   pins.innerHTML=`<span class="viewTag">${esc(label)}</span>`;
   if(atCut){
    const tight=back&&a.id==='wsu';
    const marks=tight?a.marks[back].slice(0,1):a.marks[back];
    pins.innerHTML+=marks.map(([x,y],i)=>`<span class="readRing ${a.id+i}" style="left:${x/12.8}%;top:${y/7.2}%;color:${i||tight?'#85e4ff':'#d1f85c'}"><i><b>${tight?'QB':i?a.keyTag:a.tag}</b></i></span>`).join('')
   }
  }
  if(!s.study&&atCut&&s.quick)pins.innerHTML='<span class="readRing" style="left:41.66%;top:37.28%;color:#d1f85c"><b><i>#1</i></b></span><span class="readRing" style="left:55.40%;top:37.06%;color:#85e4ff"><b><i>CB</i></b></span>';
  if(atCut){
   const markers=learner()?[[s.pin,s.stage.toUpperCase()]]:reveal()?[[s.q.pin,'QB'],[s.w.pin,'WR']]:[];
   for(const [p,r] of markers)if(p)pins.innerHTML+=`<span class="rcPin r${r}" style="left:${p[0]}%;top:${p[1]}%"><i>${r}</i></span>`
  }
  if(s.stage==='setup')$('rcUse').disabled=frame<=filmVars().snap;
  if($('rcPinStatus'))$('rcPinStatus').textContent=s.pin?'Key marked · tap to move it':atCut?'Tap the key on the film':'Select Decision to mark the key';
 }
}
function run(){
 if(raf){stop();showAt(frame);return}
 const board=chart(), start=board?0:Math.max(0,filmVars().pre-.25),end=board?1:s.freeze;
 const base=performance.now(),duration=board?2400:(end-start)*1600;
 const tick=now=>{
  const fraction=Math.min(1,(now-base)/Math.max(duration,80));
  if(fraction>=1)raf=0;else raf=requestAnimationFrame(tick);
  showAt(start+(end-start)*fraction)
 };
 raf=requestAnimationFrame(tick)
}
pins.addEventListener('click',e=>{
 if(!learner()||chart()||s.quick)return;
 if(Math.abs(frame-s.freeze)>.002){stop();showAt(s.freeze);return}
 const r=pins.getBoundingClientRect();
 s.pin=[(100*(e.clientX-r.left)/r.width).toFixed(2),(100*(e.clientY-r.top)/r.height).toFixed(2)];
 showAt(s.freeze)
});
const guideTitle='Example install · Field #2 reads both safeties';
const rules='On the left hash, number outside in. At +14, past the underneath coverage, bend if the middle stays open. Stay vertical if a safety closes the post. The QB then checks the throwing lane. On a bend, target a clean window above a sitting Mike or check down to the free back if the Mike carries. Work next on a carried seam.';
function context(){
 if(chart()){
  caption.innerHTML='<div class="rcLegend"><span><i>2</i>Field slot</span><span><i>S</i>Safety</span><span><i>A</i>Apex</span><span><i>M</i>Mike</span><span><i>R</i>Back</span></div>';
  $('rcFooter').innerHTML='Drawn teaching rep · 10 personnel · Both outside receivers on the line · The slot’s +14 decision is within A.J. Smith’s 13–15 yard teaching range. <a target="_blank" rel="noopener" href="https://blogs.usafootball.com/blog/7368/here">Four verticals teaching reference</a>';
 }else{
  caption.innerHTML=`<div class="rcTime">Decision at <b>${timeName(s.freeze)}</b> · relative to estimated snap</div>`;
  if(s.study){
   const a=s.study;
   $('rcFooter').innerHTML=`<a href="${a.source}" target="_blank" rel="noopener noreferrer">${esc(a.game)} · ${esc(a.credit)}</a> via Wikimedia Commons. Trimmed, muted, retimed and annotated under <a href="${a.licenseURL}" target="_blank" rel="noopener">${a.license}</a>. Team call unknown.`
  }else if(source.demo)$('rcFooter').innerHTML=learner()||s.stage==='setup'?'UCF vs FAU · Film by elisfkc, adapted from Wikimedia Commons under CC BY-SA 2.0. The UCF assignment is unknown.':$('demoByline').innerHTML;
  else $('rcFooter').textContent='Review on this device. Export the teaching card before leaving. Player answers are separate from the film review.'
 }
}
function choices(role,initial={}){
 const fields=role==='wr'?common:checks;
 return '<div class="rcChoices">'+fields.map(k=>{
  const [label,...values]=readFields[k];
  return `<label>${label}<select name="${k}" required><option value="">Choose…</option>${[...values,'Unclear'].map(a=>`<option ${initial[k]===a?'selected':''}>${a}</option>`).join('')}</select></label>`
 }).join('')+'</div>'
}
function setup(prior=false){
 const {snap,max}=filmVars(), time=v.currentTime;
 if(!prior)s={stage:'setup',mode:'film',freeze:Math.min(max,source.demo?stopGoFrame:time>snap+.07&&time<=max?time:snap+.875),title:source.demo?'Far outside receiver · next break':'',rep:'ok'};
 else s={...s,stage:'setup'};
 clearView();head.innerHTML=nav('Film · staff setup','Set the decision frame')+button('board','See drawn example','secondary');
 const qb=s.staff||{},reviewMode=source.demo;
 panel.innerHTML=`<form id="rcSet"><div class="rcCard">${badge('Teaching clip')}<h3>${esc(visibleName())}</h3>
 <p>Pause before the receiver declares the break or the ball leaves. Players can only see film up to that point.</p>
 <label>Concept, tag and receiver<input name="title" value="${esc(s.title)}" maxlength="115" required placeholder="2×2 verts · field #2 · left hash"></label>
 <label>Prompt for both players<input name="prompt" maxlength="168" value="${esc(s.prompt??(reviewMode?'Predict the next break. Mark any deep help you can see.':''))}" placeholder="Which defender controls the conversion?"></label>
 ${reviewMode?'<div class="rcNote">Scouting only. The UCF call is unknown and the low angle limits the safety read. No assignment grade.</div>':
 `<label>Evidence<select name="rep" id="rcEvidence"><option value="none">Unknown call · discussion only</option><option value="ok" ${s.staff?'selected':''}>Install verified · keys visible · clean rep</option><option value="miss" ${s.rep==='miss'?'selected':''}>Scout look missed</option><option value="unclear" ${s.rep==='unclear'?'selected':''}>View blocked, pressure or broken play</option></select></label>
 <div id="rcKey" ${s.staff?'':'hidden'}><p>Enter the staff answer before handing over the screen. Both players identify the receiver’s route key. The QB also answers the window and ball decision. “Other” or “Unclear” holds the grade.</p>${choices('coach',qb)}</div>`}
 <details class="rcExtras"><summary>Staff context &amp; coaching points</summary>
 <label>Situation and formation<input name="context" value="${esc(s.context)}" maxlength="175" placeholder="3rd &amp; 7 · L hash · 10p · 2×2 · RB field"></label>
 <label>Motion, split and stem<input name="stem" value="${esc(s.stem)}" maxlength="175" placeholder="After motion · #2 two outside hash · clear reroute"></label>
 <label>Keys on each side and QB timing<input name="timing" value="${esc(s.timing)}" maxlength="210" placeholder="Field S widens · weak S holds · top of drop"></label>
 <label>Protection, outlet and exceptions<input name="protect" value="${esc(s.protect)}" maxlength="185" placeholder="Back free on angle · pressure voids read"></label></details>
 <label>Next practice look · staff only<input name="fix" value="${esc(s.fix)}" maxlength="220" placeholder="Keep two high. Change only the Mike’s depth."></label>
 <button class="primary rcWide" type="submit">Start QB read ${icon('arrow')}</button></div></form>`;
 if(!reviewMode){
  const refresh=()=>{
   const graded=$('rcEvidence').value==='ok';$('rcKey').hidden=!graded;
   $('rcKey').querySelectorAll('select').forEach(el=>el.disabled=!graded)
  };
  $('rcEvidence').onchange=refresh;refresh()
 }
 $('rcSet').onsubmit=e=>{
  e.preventDefault();const d=Object.fromEntries(new FormData(e.target));
  if(!d.title.trim()){e.target.elements.title.value='';e.target.reportValidity();return}
  for(const k of ['context','stem','timing','protect'])s[k]=d[k]?.trim();
  s.title=d.title.trim();s.prompt=d.prompt.trim();s.fix=d.fix.trim();s.rep=d.rep||'none';
  s.staff=d.rep==='ok'?Object.fromEntries(checks.map(k=>[k,d[k]])):null;
  s.q=s.w=null;ask('qb')
 };
 context();teach.innerHTML=`<div class="rcSetTime">${button('cut','Use current frame','secondary','id="rcUse"')}<p>Use the slider to find the read. Verify the snap and angle in Play setup first.</p></div>`;
 controls();resetTop()
}

function ask(role){
 s.stage=role;s.pin=null;clearView();
 const who=roles[role],qb=role==='qb';
 head.innerHTML=nav((qb?'01':'02')+' / 02 &nbsp;·&nbsp; Independent read',esc(s.title));
 panel.innerHTML=`<form id="rcAnswers" class="rcCard">${badge(qb?'QB · Step 1':'WR · Step 2')}<h3>${who} read</h3>
 <p>${s.quick?esc(s.study?.prompt||'Use the far-side corner as the key. Choose the reaction and route independently.'):esc(s.prompt||'What should the receiver do at the decision frame?')} ${s.quick?'':qb?'Predict the WR’s branch first. Choose the throw separately.':'Choose the branch you would run even if you never get the ball.'}</p>
 ${s.quick?quickChoices(qb):choices(role)}
 <label>What changed? <small>Optional</small><input name="note" maxlength="175" placeholder="Name the landmark or leverage."></label>
 <button class="primary rcWide" type="submit">${qb?'Lock QB read':'Compare reads'} ${icon('arrow')}</button></form>`;
 context();
 teach.innerHTML=s.quick?quickLesson():chart()?'<div class="rcExplain"><h4>Both players</h4><p>Assume clean protection and a free back. You are at the field slot in the progression. Read at +14. Base your answer on the safety movement and the underneath defenders.</p><details class="rcExtras"><summary>Review the install</summary><p>'+rules+'</p></details></div>'
 :`<div class="rcExplain"><h4 id="rcPinStatus"></h4><p>${filmHint}</p>${button('unpin','Clear mark','textbtn')}</div>`;
 $('rcAnswers').onsubmit=e=>{
  e.preventDefault();const data=Object.fromEntries(new FormData(e.target));data.pin=s.pin;if(s.quick)data.key=s.study?.key||'Corner';
  if(qb){s.q=data;handoff()}else{s.w=data;results(true)}
 };
 controls();resetTop();run()
}
function handoff(){
 s.stage='handoff';clearView();left.hidden=true;grid.classList.add('rcSolo');
 panel.innerHTML=`<div class="rcCard rcHandoff">${badge('01 / 02 · QB answer locked')}<h2 tabindex="-1">Pass it to the receiver.</h2><p>The first answer is hidden. Have the QB step away so the receiver can answer independently.</p>${button('wr','Start WR read '+icon('arrow'),'primary')}</div>`;
 resetTop();panel.querySelector('h2').focus({preventScroll:true})
}
function compare(){
 const {q,w,staff}=s;
 const cell=(k,a)=>'<td'+(s.verdict.state!=='hold'&&staff&&a&&staff[k]!==a[k]?' class="rcDiff"':'')+'>'+esc(a?.[k]||'—')+'</td>';
 return `<table class="rcCompare"><thead><tr><th>Read</th><th>QB</th><th>WR</th>${staff?'<th>Rule</th>':''}</tr></thead><tbody>${(s.quick?['key','cue','branch']:checks).map(k=>'<tr><th>'+readFields[k][0]+'</th>'+cell(k,q)+cell(k,common.includes(k)?w:null)+(staff?cell(k,staff):'')+'</tr>').join('')}</tbody></table>`
}
function reasonLine(){
 if(s.quick)return filmDifference(s).action+' These are reported decisions. The team call is unknown.';
 if(s.rep==='miss')return 'Scout look missed. Repeat the intended reaction before grading the offense.';
 if(s.rep==='unclear')return 'A blocked view, pressure or a broken play changed the rep. Recreate it with the keys visible.';
 if(s.verdict.state==='hold')return s.verdict.reason;
 return chart()?scenarios[s.i].line:s.verdict.reason
}
function coaching(){
 const {i,q,w}=s;
 const name=chart()?'Next 7-on-7 rep':'Next practice look';
 const script=s.fix||(!chart()?filmDifference(s).next:!s.staff?'Ask the staff to confirm the call and key. Find a high sideline angle with the complete route and both safeties.':s.verdict.reason);
 const note=(who,data)=>data.note?`<p><b>${who}</b> &nbsp;${esc(data.note)}</p>`:'';
 const notes=[['Situation',s.context],['Stem',s.stem],['Timing',s.timing],['Protection',s.protect]].filter(p=>p[1]);
 const details=notes.length?'<div class="rcExplain"><h4>Staff context</h4>'+notes.map(([label,value])=>'<p><b>'+label+'</b> &nbsp;'+esc(value)+'</p>').join('')+'</div>':'';
 const miss=s.verdict.misses.map(m=>m.who+' · '+readFields[m.k][0]);
 return `<div class="rcScript">${badge(name)}<p>${esc(script)}</p>${chart()?'<details><summary>Scout assignment &amp; pass criteria</summary><p>'+scenarios[i].scout+'</p><p>First verify the scout reaction. Both players must name the branch at +14. The QB also has to identify the lane and choose the correct answer. Verify timing separately on film.</p></details>':''}</div>
 ${details}${q.note||w.note?'<div class="rcExplain"><h4>What changed?</h4>'+note('QB',q)+note('WR',w)+'</div>':''}
 ${miss.length>1?'<div class="rcExplain"><h4>All differences from this rule</h4><p>'+esc(miss.join('  /  '))+'</p></div>':''}`
}
function results(live=false){
 if(live)s.stage='result';
 clearView();if(s.quick){displayQuick();return}
 const {q,w,staff,i}=s,board=chart(),sample=demo();
 const d=s.verdict=readVerdict(staff,q,w,s.rep);
 const actions=board?`<div class="rcExamples">${scenarios.map((a,j)=>button('ex'+j,a.name,'','aria-pressed="'+(j===i)+'"')).join('')}</div>`:button('setup','Edit rep','secondary');
 head.innerHTML=nav(sample?'Staff example &nbsp; / &nbsp; Drawn rep':board?'Independent reads &nbsp; / &nbsp; Drawn rep':'Independent reads &nbsp; / &nbsp; Film',esc(s.title))+actions;
 panel.innerHTML=`<div class="rcCard">
 <div class="rcStatus ${d.state}">${d.state==='hold'?'Ungraded':d.state==='pass'?'On rule':'Review'}<span>·</span>${esc(d.agree)}</div>
 <h3>${s.rep==='miss'?'Scout look missed':s.rep==='unclear'?'Rep unresolved':d.title}</h3>
 <p>${esc(reasonLine())}</p>
 ${compare()}
 ${d.split.length?'<div class="rcFootnote"><b>Players differ</b> · '+d.split.map(k=>readFields[k][0]).join(', ')+'</div>':''}
 <div class="rcFootnote">${sample?'Sample answers':d.state==='hold'?'Answers only':'Player answers'} · ${d.state==='hold'?'No assignment grade':'Shading marks differences from this rule'}</div>
 <details class="rcExtras"><summary>Log execution after the reveal</summary><label>Observed on film · staff only<input id="rcExecution" maxlength="230" placeholder="Stem depth, disruption, throw timing, placement"></label></details>
 ${board?`<div class="rcBtns">${button('next',sample?'Run blind rep':'New blind rep','primary')}${button('savecard','Save card '+icon('saveIcon'),'secondary')}</div>`:readActions()}
 <div id="rcSaved" aria-live="polite"></div></div>
 <div class="rcSecondary">${board?button('film',source.raw.study?'Use this game':source.demo?'Try on UCF film':'Use this clip','textbtn'):button('board','Open drawn reps','textbtn')}${board?'<span>Blind reps change the look.</span>':'<span>Marks show at Decision.</span>'}</div>`;
 context();teach.innerHTML=coaching()+(board?`<details class="rcExplain"><summary>${guideTitle}</summary><p>${rules}</p><p>The four-verticals progression is simplified here. Staff terminology and conversion depth vary.</p></details>`:'<p class="rcMicro">Marks are player references. Confirm the defender visually. The comparison uses their answers, without inferring eye movement or actual assignments from video.</p>');
 controls();resetTop()
}
function card(){
 const {verdict:d,q,w}=s;const execution=$('rcExecution')?.value.trim()||'';
 const img=chart()?readBoard(s.i,1,false):'';
 const name=chart()?'Teaching diagram · '+scenarios[s.i].name:esc(visibleName())+' · '+timeName(s.freeze)+' · relative to estimated snap';
 const marker=a=>a.pin?a.pin.join('%, ')+'%':'Unmarked';
 const sheet=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Readback · Coaching card</title><style>
 body{font:15px/1.4 -apple-system,Arial,sans-serif;max-width:800px;color:#142b25;margin:30px auto;padding:0 16px;overflow-wrap:anywhere}h1,h2,p{margin:8px 0}h1{font-size:23px}h2{font-size:19px}h4{margin:12px 0 2px}table{border-collapse:collapse;width:100%;font-size:14px;margin:12px 0}th,td{border-bottom:1px solid #d7dfd6;text-align:left;padding:6px 4px}th,.rcOver,summary{font-weight:700;color:#21614e}svg{width:100%;max-width:390px;margin:auto;display:block}small,.rcOver{font-size:12px}small{color:#50625d}.rcDiff{color:#9a410d;background:#fef1de;font-weight:bold}.rcDiff:after{content:' *'}.rcOver{text-transform:uppercase;letter-spacing:1px}.rcScript{padding:12px;background:#f3f7ee;margin:14px 0}@media print{body{font-size:11px;margin:0}svg{max-height:168px}table{font-size:11px}th,td{padding:4px}details{break-inside:avoid}}</style><body>
 ${badge('Readback / '+(demo()?'Staff example · sample answers':'Paired read'))}<h1>${esc(s.title)}</h1><small>${name}</small>
 <h2>${esc(s.quick?filmDifference(s).title:s.rep==='miss'?'Scout look missed':s.rep==='unclear'?'Rep unresolved':d.title)} · ${esc(d.agree)}</h2><p>${esc(reasonLine())}</p>
 ${img}${compare()}<small>${d.state==='hold'?'Ungraded discussion.':'* Response differs from this rep’s rule.'} Reported answers only. Check execution separately.</small>
 ${chart()?'':'<p>Key marks at decision (% from left, top) · QB '+marker(q)+' · WR '+marker(w)+'</p>'}${execution?'<p><b>Staff execution note</b> &nbsp;'+esc(execution)+'</p>':''}${coaching().replaceAll('<details>','<details open>')}
 ${chart()?'<small>'+guideTitle+' · '+rules+'</small>':''}<p><b>Scout reaction</b> &nbsp; □ Delivered &nbsp; □ Missed &nbsp; □ Unclear &nbsp; &nbsp;<b>New rep</b> ____________</p></body></html>`;
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([sheet],{type:'text/html;charset=utf-8'}));
 a.download='Readback-Coaching-Card.html';a.href=url;room.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 $('rcSaved').textContent='Card prepared · printable HTML without video.'
}
room.addEventListener('click',e=>{
 const b=e.target.closest('[data-rc]');if(!b)return;
 const k=b.dataset.rc;
 if(k==='roll')run();
 if(k==='jump'||k==='earlier'||k==='later'){stop();showAt(k==='jump'?+b.dataset.at:frame+(k==='later'?.125:-.125))}
 if(k==='cut'){stop();s.freeze=frame;context();controls()}
 if(k==='unpin'){s.pin=null;stop();showAt(s.freeze)}
 if(k==='board')example(0);
 if(k==='film'){if(source.raw.study)openQuick(false);else setup()}
 if(k==='setup')setup(true);
 if(k==='savecard')card();
 if(k==='watch'||k==='savereel')runReplay(k,b);
 if(k.startsWith('ex'))example(+k.slice(2));
 if(k==='wr')ask('wr');
 if(k==='next'){
  if(chart()){
   const i=(s.i+1+Math.floor(Math.random()*2))%3;
   s={mode:'board',i,staff:repKey(i),title:install,fix:scenarios[i].fix,rep:'ok'}
  }else{s.q=s.w=null}
  ask('qb')
 }
});
if(!portable&&quickRequested)loadRoom('quick');else if(!portable&&roomRequested)loadRoom(false);
})();
