/* Local staff workspace. The portable pitch and the athlete pack don't load this file. */
'use strict';
(()=>{
if(portable||pitchOnly)return;
const C=RBChecks, keys=C.fields;
const dialog=document.createElement('dialog');
dialog.id='teamRoom';document.body.append(dialog);
let db,view='',staging=null,editor=null,editing=false,busy=false,assigning=[],lastPage='plays',lastPair='',timer;
const q=s=>dialog.querySelector(s), all=s=>Array.from(dialog.querySelectorAll(s)), el=id=>q('#'+id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=n=>new Date(n).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
const titles={plays:'Film library',installs:'Installs',sets:'Assignments',report:'Pair history',practice:'Practice'};
const roleName=r=>r==='q'?'QB':'WR';
const installFor=id=>db.installs.find(i=>i.id===id),findPlay=id=>db.plays.find(p=>p.id===id),findSet=id=>db.sets.find(s=>s.id===id);
const installName=i=>i?i.name+' · v'+i.version:'No install';
const options=(array,val)=>array.map(a=>{const [k,t]=Array.isArray(a)?a:[a,a];return `<option value="${esc(k)}" ${String(k)===String(val)?'selected':''}>${esc(t)}</option>`}).join('');
const button=(act,txt,kind='secondary',data='',extra='')=>`<button type="button" class="${kind}" data-op="${act}" data-value="${esc(data)}" ${extra}>${txt}</button>`;
const input=(key,label,val='',required=false,attr='')=>`<label>${label}<input name="${key}" value="${esc(val)}" ${required?'required':''} maxlength="160" ${attr}></label>`;
const area=(k,label,val='',ph='')=>`<label>${label}<textarea rows="2" name="${k}" placeholder="${esc(ph)}" maxlength="460">${esc(val)}</textarea></label>`;
const select=(k,label,items,val)=>`<label>${label}<select name="${k}">${options(items,val)}</select></label>`;
const pill=(s,c='')=>`<span class="tmPill ${c}">${esc(s)}</span>`;
const split=s=>[...new Set((s||'').split('|').map(x=>x.trim()).filter(Boolean))];
const vocabulary=(i,k)=>[...new Set([...readFields[k].slice(1).filter(x=>x!=='Other'),...split(i?.words?.[k]),'Unclear'])];
const choices=(i,a)=>keys.map(k=>select('choose_'+k,esc(C.label[k]),vocabulary(i,k),a?.[k]||'Unclear')).join('');
const pick=(data,prefix)=>Object.fromEntries(keys.map(k=>[k,data[prefix+k]?.trim()||'']));
const keySummary=a=>esc([a.pre+' → '+a.post,a.key,a.cue,a.branch].join('  ·  '));
const content=(name,sub,actions='')=>`<div class="tmTitle"><div><h1>${esc(name)}</h1><p>${esc(sub)}</p></div><div class="tmActions">${actions}</div></div>`;
const message=s=>`<div class="tmHint">${esc(s)}</div>`;
const metric=(n,t)=>`<div><strong>${esc(n)}</strong><span>${esc(t)}</span></div>`;
const empty=(title,sub,action='')=>`<div class="tmBlock tmEmpty"><h2>${esc(title)}</h2><p>${esc(sub)}</p>${action}</div>`;
const byForm=form=>Object.fromEntries(new FormData(form));
const commonTags=p=>pill(installName(installFor(p.install)))+pill(p.board!=null?'Diagram':p.b?'2 angles':'Sideline')+pill(p.rep==='ok'?'Verified install':'Hold',p.rep==='ok'?'good':'warn');
const getData=url=>fetch(url).then(r=>{if(!r.ok)throw Error('Could not open the local film. Reopen the room.');return r});
const media=k=>'/api/film/'+k+'/clip.mp4';
const saveAs=(blob,name)=>{
 const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;
 dialog.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
};
const textURL=s=>'data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(s)));
const getBoard=(n,t)=>textURL(readBoard(n,t,t>1));
function say(msg){
 const notice=el('tmNotice');if(!notice)return toast(msg);
 notice.textContent=msg;notice.hidden=false;clearTimeout(timer);timer=setTimeout(()=>notice.hidden=true,5200)
}
function block(on,text){
 busy=on;dialog.classList.toggle('tmBusy',on);
 const panel=el('tmWaiting');
 if(!panel)return;
 panel.hidden=!on;panel.textContent=text||'Saving…';
 const main=el('tmMain');if(main)main.inert=on
}
async function attempt(f){
 try{await f()}catch(err){console.error(err);say(err.message||'Could not complete this step.')}finally{if(busy)block(false)}
}
async function save(update){
 const next=structuredClone(db);update(next);
 const added=C.schedule(next);
 block(true);
 const ans=await api('team',JSON.stringify({data:next}));
 next.rev=ans.rev;db=next;block(false);
 if(added)setTimeout(()=>say(added+' fresh retest'+(added===1?'':'s')+' queued in Assignments.'),100)
}
function cleanup(){
 editor?.stop?.();editor=null;
 dialog.querySelectorAll('video').forEach(video=>{video.pause();video.removeAttribute('src');video.load()})
}
function close(){
 if(busy||editing&&!confirm('Discard unsaved changes?'))return;
 cleanup();editing=false;staging=null;dialog.close();dialog.innerHTML='';
 if(params.has('team'))history.replaceState(null,'',location.pathname+location.hash)
}
dialog.oncancel=e=>{e.preventDefault();if(view!=='athlete')close()};
function page(tab,html,edit=false){
 cleanup();view=tab;editing=edit;
 if(!dialog.open)dialog.showModal();
 dialog.innerHTML=`<div id="tmMain">
 <div class="tmNav"><div class="tmBrand"><img src="/mark.svg" alt=""> Readback</div>
 <nav>${Object.entries(titles).map(([k,n])=>button('go',n,k===tab?'tmActive':'',k)).join('')}</nav>
 ${button('close','Film room ↗','tmExit')}</div>
 <main class="tmPage">${html}</main></div><div id="tmWaiting" role="status" hidden></div><div id="tmNotice" role="status" hidden></div>`;
 dialog.scrollTop=0
}
async function open(tab){
 if(view==='athlete'&&dialog.open)return;
 v.pause();
 const [library,cloud]=await Promise.all([api('team'),api('cloud')]);
 db=library;teamURL=cloud.origin;assigning=[];
 if(tab==='prepare')return prepare();
 go(tab||'plays')
}
function go(tab){
 lastPage=tab;
 if(tab==='installs')return installs();
 if(tab==='sets')return sets();
 if(tab==='practice')return practice();
 if(tab==='report')return report();
 filmHome()
}
const fresh=(type)=>button('add',icon('plus')+' '+type,'primary');
function filmHome(){
 const allRows=C.events(db),stats=C.summarize(allRows);
 const active=db.sets.filter(s=>!s.archived&&s.items.some(it=>!it.q||!it.w));
 const todo=allRows.filter(r=>r.g?.repeat&&!r.child&&!r.it.skip&&!r.s.archived);
 const title=content('Film library','Prepare a decision, collect two independent reads, then test the correction.',button('install','New install')+fresh('Add film'));
 const overview=`<section class="tmStats">${metric(db.plays.length,'Saved reps')+metric(active.length,'Open sets')+metric(stats.graded,'Graded reps')+metric(todo.length,'Need fresh film')}</section>`;
 const start=`<section class="tmWelcome"><div><div class="tmK">STAFF WALKTHROUGH &nbsp; / &nbsp; FOUR VERTICALS</div><h2>Same branch. Different problem.</h2>
 <p>Explore three 2×2 looks, compare a sample QB and WR, and open a blind retest. All responses in the example are illustrative.</p>
 <div class="tmActions">${button('demo','Load practice example →','primary')+button('sample','Analyze Michigan film','secondary')}</div></div><img src="${getBoard(2,1)}" alt="Four verticals against a late spin"></section>`;
 const pending=active.length?button('go','Open assignments ('+active.length+')','secondary','sets'):'';
 page('plays',title+overview+(!db.plays.length?start:'')+`<div class="tmSection"><h2>Saved reps</h2><div class="tmActions">
 ${pending}${db.plays.length?button('assign','Build assignment','primary')+button('sample','Try Michigan','textbtn'):''}</div></div>
 ${db.plays.length?'<div class="tmGrid">'+db.plays.map(p=>`<article class="tmBlock"><div class="tmActions">${commonTags(p)}</div><h3>${esc(p.name)}</h3><p>${esc(p.tag)} · ${p.board!=null?'Decision at +14':'Decision +'+(p.cut-p.snap).toFixed(2)+' s'}</p>
 <div class="tmActions">${button('preview','Review','secondary small',p.id)}${button('assign','Assign','primary small',p.id)}
 ${p.board==null?button('fork','Edit a copy','textbtn',p.id):''}${button('delPlay','Remove','textbtn',p.id)}</div></article>`).join('')+'</div>':'<p>Choose Add film to use a practice clip, or try the examples above.</p>'}
 <div class="tmSection"><p>Stored on this Mac · Choose an assignment to sync. Use aliases and share only with authorized staff and players.</p>${db.plays.length&&!db.sets.some(s=>s.sample)?button('demo','Practice example','textbtn'):''}</div>`)
}
function installs(){
 page('installs',content('Install library','Keep each version tied to its original play calls and graded reps.',button('install','New install','primary'))+
 (db.installs.length?`<div class="tmGrid">${db.installs.map(i=>`<section class="tmBlock">${pill('Version '+i.version,'good')}<h3>${esc(i.name)}</h3><p>${esc(i.tag)} · ${esc(i.landmark)}</p><p>${keySummary(i.staff)}</p>
 <div class="tmActions">${button('install','Review & revise','secondary small',i.id)}${button('add','Prepare rep','primary small',i.id)}${button('delInstall','Remove','textbtn',i.id)}</div></section>`).join('')}</div>`:
 empty('Start with your rules','Define the formation, landmark, key, exceptions and player vocabulary.',button('install','Create install','primary'))))
}
function baseInstall(){
 return {name:'Four verticals',tag:'2×2 · Field #2',landmark:'Left hash · +14 yards · top of drop',ask:'Which defender controls the conversion? What branch do you expect?',exception:'Clean release and pocket, free back. Hold the grade if pressure beats the landmark.',staff:repKey(1),words:{},drill:'Change only the Mike’s depth. Keep the conversion and compare the window.'}
}
function editInstall(i,back){
 const a=i||baseInstall();
 page('installs',content(i?installName(i):'Create an install','The tag and prompt are visible to players. Rules, exceptions and corrections stay with staff.',button('cancelInstall','Cancel'))+`<form class="tmBlock" id="tmInstall">
 <div class="tmCols">${input('name','Concept',a.name,true)}${input('tag','Formation, tag & receiver',a.tag,true)}
 ${input('landmark','Landmark & QB timing · staff',a.landmark)}${input('ask','Question for both players',a.ask,true)}
 ${area('exception','Protection, outlet & exceptions',a.exception)}${area('drill','Practice prescription',a.drill)}</div>
 <h3>Staff rule</h3><p>Set the default answer for this look. Adjust it when the defense changes. Add your own terms separated by | before choosing a default.</p>
 <div class="tmCols">${keys.map(k=>`<div class="tmVocab">${input('word_'+k,C.label[k]+' · add terms',a.words[k]||'',false,'placeholder="Optional"')}${select('choose_'+k,'Default',vocabulary(a,k),a.staff[k])}</div>`).join('')}</div>
 <div class="tmActions"><button class="primary">${i?'Save new version':'Save install'}</button>${button('cancelInstall','Cancel','textbtn')}</div></form>`,true);
 const form=el('tmInstall');
 all('[data-op="cancelInstall"]').forEach(b=>b.onclick=()=>{editing=false;back?back():installs()});
 for(const k of keys)form.elements['word_'+k].oninput=e=>{
  const sel=form.elements['choose_'+k];sel.innerHTML=options(vocabulary({words:{[k]:e.target.value}},k),sel.value)
 };
 form.onsubmit=e=>{e.preventDefault();attempt(async()=>{
  const d=byForm(form);
  if(!d.name.trim()||!d.ask.trim()||!d.tag.trim())return say('Add a concept, receiver and question.');
  const key=i?.family||C.id(),ver=Math.max(0,...db.installs.filter(x=>x.family===key).map(x=>x.version))+1;
  const rec={id:C.id(),family:key,version:ver,words:pick(d,'word_'),staff:pick(d,'choose_')};
  for(const k of ['name','tag','landmark','ask','exception','drill'])rec[k]=d[k].trim();
  await save(next=>next.installs.unshift(rec));
  if(back)back(rec);else installs()
 })}
}

async function uploadClip(file,path){
 if(!file||file.size>180*1024*1024)throw Error('Choose a landscape clip up to 180 MB.');
 const {id}=await api(path,file);
 while(true){
  const status=await api(id+'/status');
  if(status.result)return {id,...status};
  block(true,(path.includes('camera')?'Second angle · ':'')+status.stage+' · '+status.progress+'%');
  await new Promise(ok=>setTimeout(ok,320))
 }
}
function chooseFile(accept,fn,multiple=false){
 const picker=document.createElement('input');picker.type='file';picker.accept=accept;picker.multiple=multiple;
 picker.onchange=()=>{if(picker.files.length)attempt(()=>fn(multiple?[...picker.files]:picker.files[0]))};picker.click()
}
const types='.mov,.mp4,.m4v,.webm';
async function ingest(file,installId,sample=false){
 block(true,'Preparing local analysis…');
 const j=await uploadClip(sample?'sample':file,sample?'sample/clip':'clip');
 j.result.asset=j.asset;
 const st={analysis:j.result,url:'/api/'+j.id+'/clip.mp4',key:j.id};
 const p=draftPlay(j.result,sample?'Michigan vs Northwestern':file.name,installId);
 if(sample){
  const second=await uploadClip('sample','sample/camera');
  let inst=db.installs.find(x=>x.publicMichigan);
  if(!inst){
   inst={...baseInstall(),name:'Cross or climb · public film',version:1,id:C.id(),family:C.id(),publicMichigan:true,
    words:{cue:'Holds depth | Drives downhill',branch:'Cross | Climb'},landmark:'Crossing stem · #4',exception:'Sample discussion. The Michigan call and actual reads are unknown.',
    drill:'Hold the fake and release constant. Change the post safety’s depth. Name the crossing landmark.',
    staff:Object.fromEntries(keys.map(k=>[k,'Unclear']))};
   await save(d=>d.installs.unshift(inst))
  }
  Object.assign(p,{install:inst.id,staff:{...inst.staff},drill:inst.drill});
  st.burl='/api/'+second.id+'/clip.mp4';
  Object.assign(p,{b:second.asset,angle:'Behind QB',snap:.5,sync:.5,cut:1.75,scale:1,rep:'none',sample:true,
   tag:'Michigan · #4',ask:'Where is the post safety at the decision? Mark him and choose the next break.',
   credit:'Michigan vs Northwestern, FOX Sports · cropped, muted and retimed · CC BY 3.0 · https://creativecommons.org/licenses/by/3.0/ · https://www.youtube.com/watch?v=vQ7n7nGcTWE'})
 }
 block(false);startSetup(st,p)
}
function draftPlay(a,name,installId){
 const i=installFor(installId)||db.installs.find(x=>!x.publicMichigan&&!x.name.startsWith('Demo ·'))||baseInstall();
 const snap=a.snap/a.rate;
 return {id:C.id(),name:name.replace(/\.(mp4|webm|mov|m4v)$/i,''),install:i.id||'',a:a.asset,b:null,angle:'End zone',
  snap,cut:Math.min((a.transforms.length-1)/a.rate,snap+1.25),scale:1,sync:snap,tag:i.tag,ask:i.ask,staff:{...i.staff},drill:i.drill,
  width:a.w,height:a.h,keys:[],wr:null,rep:'none',visible:false,confirmed:false,alt:{},context:'',spots:[],tracks:{},branches:[]}
}
function startSetup(st,p){
 staging={st,p};
 if(!p.install){
  editInstall(null,i=>{
   if(!i){staging=null;return filmHome()}
   Object.assign(p,{install:i.id,staff:{...i.staff},drill:i.drill});
   if(!p.sample)Object.assign(p,{tag:i.tag,ask:i.ask});
   setup(st,p)
  });return
 }
 setup(st,p)
}
function prepare(){
 if(!job||!play?.asset)return say('Open a clip in the film room first.');
 endTool();v.pause();
 const p=draftPlay(play,sourceName);
 if(v.currentTime>p.snap+.1)p.cut=Math.min((play.transforms.length-1)/play.rate,Math.round(v.currentTime*24)/24);
 p.context=review.notes||'';
 startSetup({analysis:play,url:v.src,key:job,fromReview:true},p)
}
const frameAt=(an,t)=>clamp(Math.round(an.rate*t),0,an.transforms.length-1);
const project=(a,point,f)=>applyMatrix(a.transforms[f],...point);
function inverse(a,xy,f){
 const [u,b,c,d,e,k,g,h,i]=a.transforms[f];
 return applyMatrix([e*i-k*h,c*h-b*i,b*k-c*e,k*g-d*i,u*i-c*g,c*d-u*k,d*h-e*g,b*g-u*h,u*e-b*d],...xy)
}
function visibleSpots(a,t,includeEstimates=false){
 const f=frameAt(a,t);
 return a.tracks.filter(tr=>tr.start<=f&&tr.end>=f&&(includeEstimates||!tr.seen||tr.seen.includes(f))).map(tr=>{
  const [x,y]=project(a,at(tr,f),f);
  return {i:tr.id,x:+(100*x/a.w).toFixed(3),y:+(100*y/a.h).toFixed(3)}
 }).filter(s=>s.x>0&&s.y>0&&s.x<100&&s.y<100)
}
function playerTime(p,t){return (t-p.snap)*p.scale+p.sync}
function markerAt(p,a,key,t){
 const trace=p.tracks[key];if(!trace)return null;
 const f=frameAt(a,t),pt=trace[f];if(!pt)return null;
 const [x,y]=project(a,pt.xy,f);
 return {i:pt.obs?pt.i:null,x:+(100*x/a.w).toFixed(3),y:+(100*y/a.h).toFixed(3)}
}
function syncMarks(p,a){
 p.spots=visibleSpots(a,p.cut);
 const choose=k=>{
  const s=markerAt(p,a,k,p.cut);
  return s&&s.x>0&&s.y>0&&s.x<100&&s.y<100?s:null
 };
 p.wr=choose('wr');p.keys=[choose('d1'),choose('d2')].filter(Boolean)
}
function depthAt(a,p,pre,post){
 const early=Math.max(0,Math.round(p.snap*a.rate)-2);
 const read=Math.min(a.transforms.length-1,Math.floor(p.cut*a.rate+.0001));
 const sample=(idx,edited)=>edited?.manual&&edited.frame===idx?edited:a.depthSeries?.[idx]||[pre,post].find(v=>v.frame===idx);
 const describe=(s,f)=>s?' '+label(s.count)+(s.review?' · verify':'')+' at '+sec(f/a.rate):' unavailable';
 const s=sample(early,pre),t=sample(read,post);
 const from=early>=p.snap*a.rate?null:s;
 return 'Pre'+describe(from,early)+'  /  Decision'+describe(t,read)+'. '+(Math.abs(p.snap-a.snap/a.rate)>.07?'Original alignment estimate. ':'')+'Check on film before confirming.'
}
function colorOf(k){return {wr:'#dbff56',d1:'#58e3ff',d2:'#ffcf60'}[k]}
const roleLabels={wr:'WR',d1:'D1',d2:'D2'};
function drawFocus(canvas,p,a,t,target='',spots=false,history=true){
 const c=canvas.getContext('2d'),f=frameAt(a,t),w=canvas.width,h=canvas.height;
 c.clearRect(0,0,w,h);
 function circle(x,y,color,n,rad=13){
  c.beginPath();c.arc(x,y,rad,0,2*Math.PI);c.fillStyle=color;c.fill();
  c.strokeStyle='#102821';c.lineWidth=2;c.stroke();
  if(n){c.fillStyle='#0c251c';c.font='bold 15px Arial';c.textAlign='center';c.fillText(n,x,y+5)}
 }
 if(spots)for(const s of visibleSpots(a,t))circle(s.x*w/100,s.y*h/100,'#fff9','',9);
 for(const [key,trace] of Object.entries(p.tracks)){
  const color=colorOf(key);let prev;
  if(history)for(let j=frameAt(a,p.snap);j<=f;j++){
   const point=trace[j];if(!point){prev=null;continue}
   const pos=project(a,point.xy,f);
   if(prev){
    c.beginPath();c.moveTo(...prev);c.lineTo(...pos);c.setLineDash(point.obs?[]:[7,6]);
    c.lineWidth=6;c.strokeStyle='#102b24a0';c.stroke();c.strokeStyle=color;c.lineWidth=3.8;c.stroke();c.setLineDash([])
   }
   prev=pos
  }
  if(trace[f])circle(...project(a,trace[f].xy,f),color,roleLabels[key],key===target?21:18)
 }
 if(p.wr&&Math.abs(t-p.cut)<.03)p.branches.forEach((s,k)=>{
  const x=p.wr.x*w/100,y=p.wr.y*h/100,ex=s.x*w/100,ey=s.y*h/100;
  c.lineWidth=4;c.strokeStyle=k?'#ffcc61':'#e1ff66';c.setLineDash([9,7]);c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke();c.setLineDash([]);
  circle(ex,ey,c.strokeStyle,k?'B':'A',16)
 })
}
function setup(st,p){
 const a=st.analysis,max=(a.transforms.length-1)/a.rate;
 staging={st,p};const i=installFor(p.install);
 const video=`<div class="tmMedia"><div class="tmStage" style="aspect-ratio:${a.w}/${a.h}">
  <video id="tmFilm" src="${st.url}" playsinline muted preload="auto"></video><canvas id="tmOverlay" aria-label="Pick a player at the feet" width="${a.w}" height="${a.h}"></canvas></div>
  <div class="tmControl">${button('run','Play','tmBtn')+button('prev','−1f','tmBtn')+button('next','+1f','tmBtn')}<input id="tmSlider" aria-label="Film position" type="range" min="0" max="${max}" step="${1/24}"><output id="tmTime"></output></div></div>`;
 const pre=st.fromReview?review.preShell:a.preShell,post=st.fromReview?review.postShell:a.postShell;
 page('plays',content('Prepare a read','Mark the receiver and the actual key at the decision. Scrub both ways to check their paths.',button('cancelPrep','Cancel')+button('savePlay','Save rep →','primary'))+`<div class="tmLayout">
 <div class="tmSticky">${video}
 <div class="tmBlock tmTools">
 <div class="tmActions">${button('snap','Set snap','secondary small')+button('freeze','Set decision','primary small')+button('jumpCut','Go to decision','textbtn')+button('jumpSnap','Go to snap','textbtn')}</div>
 <div id="tmTiming"></div>
 <div class="tmActions">${Object.entries(roleLabels).map(([k,val])=>button('target',k==='wr'?'Receiver':k==='d1'?'Defender 1':'Defender 2','tmTarget',k)).join('')}
 ${button('dots','Show players','textbtn')+button('undo','Undo','textbtn')}</div>
 <div id="tmTrackList"></div>
 <div class="tmActions">${select('tracking','', [['auto','Follow selected track'],['join','Join a fragment'],['flow','Trace from feet'],['point','Correct one frame']],'auto')}
 ${button('clear','Clear player','textbtn')+button('branch','Mark A / B','textbtn')}</div>
 <p id="tmTip">Choose a role and tap a player’s feet at any time. Dashed segments are estimates. Unobserved gaps remain open.</p>
 </div>
 <div id="tmCamera" class="tmBlock"></div>
 </div>
 <form class="tmBlock tmForm" id="tmSetup">
 <span class="tmK">01 &nbsp; / &nbsp; INSTALL</span>
 ${input('name','Rep name · staff only',p.name,true)}
 ${select('install','Install version',db.installs.map(o=>[o.id,installName(o)]),p.install)}
 <div class="tmActions">${button('newRule','New install','textbtn')+button('reviseRule','Revise version','textbtn')}</div>
 <p id="tmRule"></p>
 ${input('tag','Formation & receiver · shown to players',p.tag,true)}
 ${area('ask','Shared question',p.ask)}
 <span class="tmK">02 &nbsp; / &nbsp; EVIDENCE</span>
 <div class="tmHint" id="tmDepth"></div>
 ${select('rep','Rep status',p.sample?[['none','Public film · discussion only']]:[['none','Unknown call · discussion'],['ok','Verified install · clean rep'],['miss','Scout look missed'],['unclear','Compromised or partial view']],p.rep)}
 <label class="tmCheck"><input type="checkbox" name="visible" ${p.visible?'checked':''}>I can confirm the shell and key at the decision.</label>
 <label class="tmCheck"><input type="checkbox" name="confirmed" ${p.confirmed?'checked':''}>I verified the selected receiver and defender paths.</label>
 <span class="tmK">03 &nbsp; / &nbsp; STAFF KEY</span>
 <div class="tmCols" id="tmChoices">${choices(i,p.staff)}</div>
 <details><summary>Accepted alternatives &amp; landmarks</summary>
 <p>Each checked answer is also valid for this field. Use a separate rep for a different combination of rules.</p>
 <div id="tmAlt"></div>
 ${input('branchA','Landmark A',p.branchA||'')+input('branchB','Landmark B',p.branchB||'')}</details>
 ${area('context','Decision, late rotation & exceptions',p.context,'e.g. Boundary spins at +12. Pressure after release.')}
 ${area('drill','Next practice look',p.drill)}
 <button class="primary">Save rep to library</button>
 ${p.credit?'<p>'+esc(p.credit)+'</p>':''}
 </form></div>`,true);
 const film=el('tmFilm'),canvas=el('tmOverlay'),range=el('tmSlider'),form=el('tmSetup'),f=form.elements;
 let target='wr',dots=true,time=p.cut,branch=false,undo=[],frame=0,syncEdit=false;
 editor={stop(){cancelAnimationFrame(frame)}};
 function resetProof(){f.confirmed.checked=false;f.visible.checked=false}
 function record(){
  undo.push(structuredClone({tracks:p.tracks,branches:p.branches,cut:p.cut,snap:p.snap}));
  if(undo.length>20)undo.shift()
 }
 function readForm(){
  const d=byForm(form);
  for(const k of ['name','tag','ask','drill','context','install','branchA','branchB'])p[k]=d[k]?.trim()||'';
  p.staff=pick(d,'choose_');p.rep=d.rep;p.visible=f.visible.checked;p.confirmed=f.confirmed.checked;
  p.alt=Object.fromEntries(keys.map(k=>[k,new FormData(form).getAll('alt_'+k)]));
  syncMarks(p,a)
 }
 function rule(){
  const inst=installFor(p.install);
  el('tmRule').textContent=[inst.landmark,inst.exception].filter(Boolean).join(' · ');
  el('tmAlt').innerHTML=keys.map(k=>`<details><summary>${C.label[k]}</summary><div class="tmActions">${vocabulary(inst,k).filter(x=>x!=='Unclear').map(x=>`<label class="tmCheck"><input type="checkbox" name="alt_${k}" value="${esc(x)}" ${p.alt[k]?.includes(x)?'checked':''}>${esc(x)}</label>`).join('')}</div></details>`).join('')
 }
 rule();
 function useInstall(rec){
  if(rec){
   Object.assign(p,{install:rec.id,tag:rec.tag,staff:{...rec.staff},alt:{},ask:rec.ask,drill:rec.drill,rep:'none',visible:false,confirmed:false})
  }
  setup(st,p)
 }
 f.install.onchange=()=>{readForm();useInstall(installFor(f.install.value))};
 const act=(k,cb)=>all('[data-op="'+k+'"]').forEach(b=>b.onclick=()=>attempt(()=>cb(b.dataset.value,b)));
 function second(){return el('tmSecond')}
 function align(){
  const b=second();if(!b||syncEdit||b.readyState<1)return;
  const targetTime=playerTime(p,time),ok=targetTime>=-.001&&targetTime<b.duration;
  b.style.visibility=ok?'visible':'hidden';
  if(!ok||film.paused)b.pause();
  if(film.paused||Math.abs(b.currentTime-targetTime)>.055)b.currentTime=clamp(targetTime,0,b.duration-.01);
  if(ok&&!film.paused&&b.paused)b.play().catch(()=>{});
  b.playbackRate=p.scale;
  el('tmSync').textContent=ok?'Linked at '+sec(targetTime)+' · '+p.scale.toFixed(3)+'×':'No matching frame';
  el('tmBTime').value=b.currentTime
 }
 function draw(){
  range.value=time;
  el('tmTime').textContent=sec(time)+' / '+sec(max);
  drawFocus(canvas,p,a,time,target,dots);
  align()
 }
 function seek(t){
  film.pause();cancelAnimationFrame(frame);time=clamp(t,0,max);
  if(film.readyState>=1)film.currentTime=time;
  q('[data-op=run]').textContent='Play';draw()
 }
 function state(){
  syncMarks(p,a);
  el('tmDepth').textContent=depthAt(a,p,pre,post);
  el('tmTiming').textContent='Snap '+sec(p.snap)+'   /   Decision '+sec(p.cut)+'   /   +'+sec(p.cut-p.snap);
  all('[data-op=target]').forEach(b=>b.setAttribute('aria-pressed',String(!branch&&target===b.dataset.value)));
  q('[data-op=dots]').textContent=dots?'Hide players':'Show players';
  el('tmTrackList').innerHTML=Object.keys(roleLabels).map(k=>{
   const trace=p.tracks[k],m=markerAt(p,a,k,p.cut);if(!trace)return '';
   const n=Object.keys(trace).map(Number).sort((l,r)=>l-r);
   const gaps=1+n.at(-1)-n[0]-n.length;
   return `<span><b style="background:${colorOf(k)}">${roleLabels[k]}</b> ${sec(n[0]/a.rate)} – ${sec(n.at(-1)/a.rate)} · ${!m?'missing at freeze':m.i==null?'check freeze':'Track '+m.i}${gaps?' · '+gaps+' missing':''}</span>`
  }).join('');
  draw()
 }
 function camera(){
  const box=el('tmCamera');
  box.innerHTML=`<div class="tmSection"><h3>Second camera</h3>${button(p.b?'removeB':'addB',p.b?'Remove':'Add angle','secondary small')}</div>`+
   (p.b?`<div class="tmCols">${input('angle','View',p.angle)}<div id="tmSync"></div></div>
   <video id="tmSecond" playsinline muted src="${st.burl}" preload="auto"></video>
   <input type="range" id="tmBTime" min="0" step="${1/24}" value="0" aria-label="Second angle position">
   <div class="tmActions">${button('lockB','Match snap','primary small')+button('stretch','Match decision','secondary small')+button('link','Relink','textbtn')}</div>
   <p>Scrub this view to its snap and match it. For slow motion, also match the decision. Relink restores the current clock.</p>`:'<p>Sync an end-zone, tight or behind-QB clip of this same play.</p>');
  act('addB',()=>chooseFile(types,async file=>{
   block(true,'Preparing second view…');
   const j=await uploadClip(file,'camera');block(false);p.b=j.asset;st.burl='/api/'+j.id+'/clip.mp4';p.scale=1;p.sync=p.snap;syncEdit=true;resetProof();camera()
  }));
  if(!p.b)return;
  const b=second(),slider=el('tmBTime');
  box.querySelector('input[name=angle]').oninput=e=>p.angle=e.target.value;
  b.onloadedmetadata=()=>{slider.max=b.duration-1/24;if(syncEdit){b.currentTime=clamp(p.sync,0,b.duration-.04);slider.value=b.currentTime;el('tmSync').textContent='Confirm snap'}else align()};
  slider.oninput=()=>{syncEdit=true;seek(time);b.pause();b.style.visibility='visible';b.currentTime=+slider.value;el('tmSync').textContent='Unlinked · '+sec(+slider.value)};
  act('lockB',()=>{p.sync=+slider.value;p.scale=1;syncEdit=false;seek(p.snap);resetProof()});
  act('stretch',()=>{
   const r=(+slider.value-p.sync)/(p.cut-p.snap);
   if(!(r>=.5&&r<=4))return say('Check the snap and decision. Supported camera speeds are 0.5–4×.');
   p.scale=r;syncEdit=false;seek(p.cut);resetProof()
  });
  act('link',()=>{syncEdit=false;align()});
  act('removeB',()=>{b.pause();p.b=null;syncEdit=false;resetProof();camera()})
 }
 film.onloadedmetadata=()=>seek(time);
 range.oninput=()=>seek(+range.value);
 act('run',async()=>{
  if(!film.paused)return seek(film.currentTime);
  if(time>=max-.04)seek(0);
  await film.play();q('[data-op=run]').textContent='Pause';
  function tick(){
   if(film.paused||film.currentTime>=max)return seek(film.currentTime);
   time=film.currentTime;draw();frame=requestAnimationFrame(tick)
  }
  tick()
 });
 act('next',()=>seek(time+1/24));act('prev',()=>seek(time-1/24));
 act('jumpSnap',()=>seek(p.snap));act('jumpCut',()=>seek(p.cut));
 act('snap',()=>{if(time>=p.cut)return say('Mark the snap before the decision.');record();p.snap=Math.round(time*24)/24;resetProof();state()});
 act('freeze',()=>{if(time<=p.snap)return say('Move to a post-snap frame.');record();p.cut=Math.round(time*24)/24;p.branches=[];resetProof();seek(p.cut);state()});
 act('target',k=>{branch=false;target=k;el('tmTip').textContent='Tap the feet. Use Join a fragment on another frame to extend a broken track.';state()});
 act('dots',()=>{dots=!dots;state()});
 act('clear',()=>{record();if(branch)p.branches=[];else delete p.tracks[target];resetProof();state()});
 act('undo',()=>{if(!undo.length)return;Object.assign(p,undo.pop());resetProof();state()});
 act('branch',()=>{if(!p.wr)return say('Select a receiver visible at the decision.');branch=true;seek(p.cut);el('tmTip').textContent='Tap two possible finish landmarks. Add their names under Accepted alternatives. These are coaching predictions.';state()});
 canvas.onclick=e=>attempt(async()=>{
  seek(Math.round(time*24)/24);record();
  const rect=canvas.getBoundingClientRect(),point={x:(e.clientX-rect.left)/rect.width*100,y:(e.clientY-rect.top)/rect.height*100};
  if(branch){
   if(p.branches.length===2)p.branches=[];
   p.branches.push(point);if(p.branches.length===2){branch=false;el('tmTip').textContent='Landmarks saved for the staff reveal.'}
   state();return
  }
  const mode=q('[name=tracking]').value,f=frameAt(a,time),px=[point.x*a.w/100,point.y*a.h/100];
  const hit=C.hit(visibleSpots(a,time,true),point,a.w,a.h);
  const tr=hit&&a.tracks.find(t=>t.id===hit.i);
  const trace=mode==='auto'?{}:structuredClone(p.tracks[target]||{});
  if(mode==='point')trace[f]={xy:inverse(a,px,f),obs:false};
  else if(tr&&mode!=='flow'){
   for(let n=tr.start;n<=tr.end;n++)trace[n]={i:tr.id,xy:at(tr,n),obs:!tr.seen||tr.seen.includes(n)};
   if(!trace[f].obs)say('Joined across a detection gap. Verify the dashed section on film.');
  }else{
   block(true,'Following the selected player in both directions…');
   const data=await api('trace',JSON.stringify({key:st.key,frame:f,x:px[0],y:px[1],height:a.unit}));
   block(false);
   for(const [n,point] of Object.entries(data.points))trace[n]={xy:inverse(a,point,+n),obs:false};
   say('Motion estimate · verify at the freeze or add another fragment.')
  }
  p.tracks[target]=trace;resetProof();state()
 });
 act('newRule',()=>{readForm();editInstall(null,useInstall)});
 act('reviseRule',()=>{readForm();editInstall(installFor(p.install),useInstall)});
 act('cancelPrep',()=>{if(confirm('Discard this draft?')){editing=false;staging=null;st.fromReview?close():filmHome()}});
 async function commit(){
  if(!form.reportValidity())return;seek(time);readForm();
  if(!p.ask||!p.tag||!p.name)return say('Add a name, tag and question.');
  if(p.wr&&p.keys.length&&p.tracks.d2&&!p.tracks.d1)return say('Select Defender 1 before adding Defender 2.');
  if(p.cut<=p.snap||p.cut>max+.001)return say('Choose a decision after the snap.');
  if(p.b&&(syncEdit||!second().duration||playerTime(p,p.cut)>=second().duration||playerTime(p,p.cut)<0))return say('Match the second camera to the snap and check that it reaches the decision.');
  if(p.rep==='ok'){
   if(p.tracks.d1&&!markerAt(p,a,'d1',p.cut)||p.tracks.d2&&!markerAt(p,a,'d2',p.cut))return say('A selected defender is missing at the decision. Confirm the mark there or clear that player.');
   if(!p.visible||!p.confirmed||!p.wr||!p.keys.length)return say('Confirm a visible receiver, defender and shell, or select discussion only.');
   if(keys.some(k=>!p.staff[k]||p.staff[k]==='Unclear'))return say('Finish the staff key or use a discussion-only rep.');
   if(p.staff.key==='Safety pair'&&p.keys.length!==2)return say('Mark both safeties for this rule.');
   const pins=[p.wr,...p.keys];
   if(pins.some((m,j)=>pins.slice(0,j).some(n=>m.i!=null&&m.i===n.i||Math.hypot(m.x-n.x,m.y-n.y)<.6)))return say('Each role needs a distinct player.');
  }
  p.evidence=depthAt(a,p,pre,post);
  p.created=Date.now();
  await save(next=>next.plays.unshift(structuredClone(p)));
  if(st.fromReview&&play?.asset===p.a&&p.wr?.i&&!review.routes.some(r=>r.id===p.wr.i)&&review.routes.length<8){
   review.routes.push(route(p.wr.i));refresh()
  }
  staging=null;editing=false;filmHome();say('Saved to the film library.')
 }
 form.onsubmit=e=>{e.preventDefault();attempt(commit)};act('savePlay',commit);
 camera();state();if(film.readyState)seek(time)
}

function demo(){
 const prior=db.sets.find(s=>s.sample);
 if(prior)return detail(prior.id);
 return attempt(async()=>{
  const i={...baseInstall(),name:'Demo · Four verticals',id:C.id(),family:C.id(),version:1};
  const reps=[0,1,2].map(board=>{
   const spin=board===2,staff=repKey(board),spot=(i,x,y)=>({i,x:x*18/9.6,y:(410-y*16.4)/5.45});
   const pair=[spot(1,spin?10.2:9.8,spin?6.5:18.6),spot(2,spin?26.7:43.8,spin?19.1:18.6)];
   const spots=[...pair,spot(3,spin?33:38,spin?13.8:6.2),spot(4,board===0?30.2:25.6,board===0?14.7:6.1)];
   return {id:C.id(),name:'Demo · '+scenarios[board].name,install:i.id,tag:i.tag,ask:i.ask,board,keys:pair,
    visible:true,confirmed:true,rep:'ok',staff,alt:{},drill:scenarios[board].fix,context:scenarios[board].line,
    width:960,height:545,snap:0,cut:1,spots,wr:spot(8,35.33,14),created:Date.now()}
  });
  const s=C.createSet('Demo QB','Demo WR',[reps[2].id,reps[0].id],'Sample · 2×2 reads');
  s.sample=true;
  for(const [idx,n] of [2,0].entries()){
   const ex=exampleReads(n);
   for(const role of ['q','w'])s.items[idx][role]={...ex[role],pins:reps[n].keys,note:'Illustrative answer'}
  }
  await save(next=>{
   next.installs.unshift(i);next.plays.push(...reps);next.sets.unshift(s)
  });
  detail(s.id)
 })
}
function assign(preselected=''){
 assigning=preselected?[preselected]:[];
 if(!db.plays.length)return filmHome();
 page('sets',content('Build an assignment','One QB, one receiver and a common decision on every rep.',button('go','Cancel','secondary','sets'))+`<form id="tmAssign" class="tmBlock">
 <div class="tmThree">${input('title','Set name','Practice · '+date(Date.now()),true)}
 ${['q','w'].map(r=>input(r,roleName(r)+' alias','',true,'list="tmRoster'+r+'" placeholder="Name or roster ID"')+
 `<datalist id="tmRoster${r}">${options(db.roster.filter(x=>x.role===r).map(x=>x.name))}</datalist>`).join('')}</div>
 <div class="tmSection"><h3>Choose 1–12 reps</h3><button class="primary" id="tmBuild">Assign selected</button></div>
 <p>Players see the question and tag. Each gets an independent packet without the staff key or the finish. Keep extra reps unassigned for automatic retests.</p>
 ${db.plays.map(p=>`<label class="tmPick"><input type="checkbox" name="play" value="${p.id}" ${assigning.includes(p.id)?'checked':''}><span><b>${esc(p.name)}</b><small>${esc(p.tag)}</small></span><span class="tmActions">${commonTags(p)}</span></label>`).join('')}
 </form>`,true);
 const form=el('tmAssign');
 form.onsubmit=e=>{e.preventDefault();attempt(async()=>{
  const d=byForm(form),chosen=new FormData(form).getAll('play'),q=d.q.trim(),w=d.w.trim();
  if(!q||!w||!d.title.trim()||C.player(q)===C.player(w))return say('Enter a set name and two distinct player aliases.');
  if(!chosen.length||chosen.length>12)return say('Choose between one and twelve plays.');
  const set=C.createSet(q,w,chosen,d.title.trim());
  await save(next=>{
   for(const role of ['q','w'])if(!next.roster.some(x=>x.role===role&&C.player(x.name)===C.player(set[role])))next.roster.push({role,name:set[role]});
   next.sets.unshift(set)
  });
  detail(set.id)
 })}
}
const done=(s,r)=>s.items.every(it=>!!it[r]);
const status=s=>s.archived?'Archived':done(s,'q')&&done(s,'w')?'Complete':done(s,'q')?'Waiting for WR':done(s,'w')?'Waiting for QB':'Open';
function setRow(s){
 return `<div class="tmRow"><div>${pill(status(s),status(s)==='Complete'?'good':'')} ${s.online?pill('Cloud'):''} ${s.parent?pill('Automatic retest','warn'):''}
 <h3>${esc(s.title)}</h3><p>${esc(C.names(s))} · ${s.items.length} rep${s.items.length>1?'s':''} · ${date(s.created)}</p></div>
 <div class="tmActions">${button('detail','Open →','primary small',s.id)}</div></div>`
}
function sets(){
 page('sets',content('Assignments','Open a set to collect reads, review a pair or return responses from another device.',cloudLink('coach','Coach dashboard')+button('assign','New assignment','primary'))+
 (db.sets.length?`<div class="tmBlock">${db.sets.filter(s=>!s.archived).map(setRow).join('')||'<p>All sets archived.</p>'}</div>
 <details class="tmBlock"><summary>Archived sets · ${db.sets.filter(s=>s.archived).length}</summary>${db.sets.filter(s=>s.archived).map(setRow).join('')}</details>`:
 empty('No assignments yet','Choose one or more saved reps and two player aliases.',db.plays.length?button('assign','Build a set','primary'):button('go','Open film library','primary','plays'))))
}
function freezeSVG(p,t){return getBoard(p.board,t)}
function itemOptions(p,r){
 const i=installFor(p.install);
 return Object.fromEntries((r==='q'?keys:C.shared).map(k=>[k,[C.label[k],...vocabulary(i,k)]]))
}
async function cutMovie(k,time){
  const res=await getData('/api/film/'+k+'/cut/'+Math.max(0,Math.floor(time*24+.00001))+'.mp4');
  const blob=await res.blob();
  return new Promise((ok,fail)=>{
   const f=new FileReader();f.onload=()=>ok(f.result.split(',')[1]);f.onerror=fail;f.readAsDataURL(blob)
  })
 }
async function makePacket(set,role){
 const packet={role,token:set.tokens[role],name:set[role],reps:[]};
 for(let i=0;i<set.items.length;i++){
  block(true,'Preparing blind rep '+(i+1)+' of '+set.items.length+'…');
  const p=findPlay(set.items[i].play);
  const r={id:p.id,options:itemOptions(p,role),tag:p.tag,ask:p.ask,width:p.width,height:p.height,
   snap:p.snap,cut:p.cut,credit:p.credit,spots:p.spots};
  if(p.board!=null)r.images=[freezeSVG(p,0),freezeSVG(p,1)];
  else{
   r.movie=await cutMovie(p.a,p.cut);
   if(p.b)Object.assign(r,{second:await cutMovie(p.b,playerTime(p,p.cut)),sync:p.sync,scale:p.scale,angle:p.angle})
  }
  packet.reps.push(r)
 }
 return packet
}
function validateAnswers(set,payload,role){
 if(payload?.type!=='readback-1'||payload.token!==set.tokens[role]||payload.role!==role||!Array.isArray(payload.answers)||payload.answers.length!==set.items.length)
  throw Error('Wrong set or role. Select the matching Readback response.');
 if(done(set,role)||set.archived)throw Error('This role is already locked or the set is archived.');
 const responses=set.items.map((item,j)=>{
  const p=findPlay(item.play),a=payload.answers[j],out={};
  if(!a||a.play!==p.id||!Array.isArray(a.pins)||a.pins.length>2)throw Error('Invalid play or mark count.');
  for(const [k,choices] of Object.entries(itemOptions(p,role))){
   if(!choices.slice(1).includes(a[k]))throw Error('A required answer is missing or invalid.');
   out[k]=a[k]
  }
  out.note=String(a.note||'').slice(0,320);
  out.pins=a.pins.map(m=>{
   if(!m||![m.x,m.y].every(x=>Number.isFinite(x)&&x>=0&&x<=100))throw Error('Invalid player mark.');
   return {x:m.x,y:m.y,i:p.spots.find(t=>t.i===m.i&&Math.hypot(t.x-m.x,t.y-m.y)<.08)?.i??null}
  });
  return out
 });
 return responses
}
async function receive(set,payload,role){
 const responses=validateAnswers(set,payload,role);
 await save(next=>{
  const target=next.sets.find(t=>t.id===set.id);
  target.items.forEach((item,j)=>item[role]=responses[j]);
  target[role+'Time']=Date.now()
 })
}
async function launch(s,role,file){
 if(done(s,role)||s.archived)return;
 const packet=await makePacket(s,role);
 if(file){
  const css=await (await getData('/athlete.css')).text();
  const js=await (await getData('/athlete.js')).text();
  const payload=JSON.stringify(packet).replace(/</g,'\\u003c');
  const doc=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; media-src blob: data:; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>Readback · ${roleName(role)} read</title><style>body{margin:0;background:#f5f7f3}${css}</style></head>
  <body><main id="ath"></main><script type="application/json" id="packet">${payload}</script><script>${js}
  RBAthlete(document.getElementById('ath'),JSON.parse(document.getElementById('packet').textContent))</script></body></html>`;
  saveAs(new Blob([doc],{type:'text/html'}),'Readback-'+roleName(role)+'-'+s.tokens[role].slice(0,8)+'.html');
  say('Player file saved. Use the matching Import button for the returned JSON.');return
 }
 cleanup();editing=false;view='athlete';block(false);
 dialog.innerHTML='<div id="tmMain"></div><div id="tmWaiting" role="status" hidden></div><div id="tmNotice" hidden></div>';
 RBAthlete(el('tmMain'),packet,payload=>receive(s,payload,role),()=>detail(s.id))
}

let teamURL='';
const cloudLink=(hash,label)=>teamURL?'<a class="tmCloudLink" rel="noopener noreferrer" target="_blank" href="'+esc(teamURL+'/#'+hash)+'">'+label+' ↗</a>':'';
const remote=d=>api('remote',JSON.stringify(d));
const credentials=s=>({id:s.online.id,mac:s.online.mac});
let checking=false;
function cloudPanel(s){
 const c=s.online;
 if(c&&c.origin!==teamURL)return '<div class="tmBlock"><p>This assignment belongs to a different or earlier dashboard. Open it in the original app or disconnect this pairing.</p>'+button('unlinkSync','Disconnect this Mac','textbtn')+'</div>';
 if(!teamURL)return '';
 if(!c){
  if(s.archived||done(s,'q')||done(s,'w'))return '';
  return '<details class="tmBlock tmCloud" id="tmPair"><summary>Sync to cloud</summary>'+
   '<p>Send separate phone links and get both reads back automatically. First, '+cloudLink('connect','generate a connection code')+' under your coach account.</p>'+
   '<p>Only pair with a staff account you trust. This uploads this set’s aliases, teaching rules and muted views through the decision. Only share authorized film. Links last 7 days.</p>'+
   '<form id="tmCloudForm"><label>One-time code<input type="password" autocomplete="off" required id="tmCode" spellcheck="false" placeholder="Paste coach code"></label><button class="primary">Upload this set</button></form></details>'
 }
 const complete=done(s,'q')&&done(s,'w');
 const state=c.pending?'Draft · Upload not finished':complete?'Both answers saved on this Mac':c.active<0?'Player links closed':c.qtime?'QB received · Waiting for WR':c.wtime?'WR received · Waiting for QB':'Waiting for both reads';
 return '<section class="tmBlock tmCloud" id="tmSync" data-set="'+esc(s.id)+'"><div class="tmK">CLOUD ASSIGNMENT</div><h2>'+state+'</h2>'+
 '<p>'+cloudLink('set='+c.id,'Open coach dashboard')+' to share player links, invite a coach, review results or close access.</p>'+
 '<p id="tmConnection" role="status">'+(complete?'Staff edits stay in the workspace where they were made.':s.archived?'Reopen this set to check for player responses.':c.pending?'Retry the upload within 30 minutes or remove this draft in the coach dashboard.':'Checking automatically while this set is open. The coach dashboard works with this Mac offline.')+'</p>'+
 '<div class="tmActions">'+(complete||s.archived?'':c.pending?button('resumeSync','Retry upload','primary'):button('fetchSync','Check now','secondary'))+
 (complete?'':button('unlinkSync','Disconnect this Mac','textbtn'))+'</div><small>Archiving, disconnecting or deleting here leaves the cloud copy and player links in place.</small></section>'
}
function toCloud(set){
 return set.items.map(item=>{
  const p=findPlay(item.play);
  const {id,name,tag,ask,width,height,board,angle,snap,cut,sync,scale,spots,staff,alt,keys,wr,rep,visible,confirmed,drill,credit}=p;
  const sample=!!p.sample&&snap===.5&&cut===1.75&&sync===.5&&scale===1&&!!p.b;
  const options=Object.fromEntries(Object.entries(itemOptions(p,'q')).map(([k,o])=>[k,o.slice(1)]));
  return {id,name,tag,ask,width,height,board,angle,snap,cut,sync,scale,spots,staff,alt,keys,wr,rep,visible,confirmed,drill,credit,sample,options,two:!!p.b}
 })
}
async function uploadSet(s,code){
 if(!teamURL||(s.online&&s.online.origin!==teamURL)||s.archived||done(s,'q')||done(s,'w')||busy)return;
 const reps=toCloud(s);
 if(!s.online){
  if(!/^[a-f0-9]{64}$/.test(code))throw Error('Copy the full connection code from Connect Mac in the coach dashboard.');
  if(s.title.length>90||s.q.length>60||s.w.length>60)throw Error('Use a set name under 91 characters and aliases under 61 characters.');
  block(true,'Connecting to your coach account…');
  const auth=await remote({action:'stage',code,title:s.title,q:s.q,w:s.w,days:7,reps});
  if(!auth.mac||!auth.id)throw Error('Could not connect to your coach account.');
  await save(next=>next.sets.find(t=>t.id===s.id).online={id:auth.id,mac:auth.mac,pending:true,origin:teamURL});
  s=findSet(s.id);detail(s.id)
 }
 if(!s.online.pending)return;
 for(const [index,p] of reps.entries()){
  if(p.board!=null||p.sample)continue;
  const play=findPlay(p.id);
  for(let camera=0;camera<(p.two?2:1);camera++){
   block(true,'Uploading rep '+(index+1)+' of '+reps.length+' · angle '+(camera+1)+'…');
   const media=await cutMovie(camera?play.b:play.a,camera?playerTime(play,p.cut):p.cut);
   if(media.length>16000000)throw Error('A view is over 12 MB. Shorten the play before assigning it.');
   await remote({action:'clip',...credentials(s),index,camera,media})
  }
 }
 block(true,'Opening the assignment…');
 await remote({action:'finish',...credentials(s)});
 await save(next=>{next.sets.find(t=>t.id===s.id).online.pending=false});
 detail(s.id);say('Ready. Open the coach dashboard to copy each link.')
}
async function syncSet(manual=false){
 const panel=el('tmSync');
 if(!panel||!dialog.open||busy||checking||document.hidden)return;
 const s=findSet(panel.dataset.set);
 if(!teamURL||!s?.online||s.online.origin!==teamURL||s.archived||s.online.pending||done(s,'q')&&done(s,'w'))return;
 const live=()=>panel===el('tmSync')&&dialog.open&&!busy&&s===findSet(s.id);
 checking=true;
 try{
  if(manual)el('tmConnection').textContent='Checking…';
  const result=await remote({action:'sync',...credentials(s)});
  if(!live())return;
  const {qtime,wtime,active}=result;
  if(qtime&&wtime){
   const read=r=>validateAnswers(s,{type:'readback-1',token:s.tokens[r],role:r,answers:result[r]},r);
   const a=read('q'),b=read('w');
   await save(next=>{
    const t=next.sets.find(x=>x.id===s.id);
    t.items.forEach((it,j)=>{
     it.q=a[j];it.w=b[j];
     const review=result.review?.[j];
     if(review){it.verify=review.verify;it.execution=review.execution;it.fix=review.fix}
    });
    t.qTime=qtime;t.wTime=wtime;Object.assign(t.online,{qtime,wtime,active})
   });
   detail(s.id);say('Both reads received. Open a rep to compare.');return
  }
  if(s.online.qtime!==qtime||s.online.wtime!==wtime||s.online.active!==active){
   await save(next=>Object.assign(next.sets.find(t=>t.id===s.id).online,{qtime,wtime,active}));detail(s.id)
  }
  if(el('tmConnection'))el('tmConnection').textContent='Auto sync on · Checked '+new Date().toLocaleTimeString()+'. Results return to the dashboard even when this Mac is offline.'
 }catch(err){
  if(busy)block(false);
  if(panel===el('tmSync'))el('tmConnection').textContent=err.message+' Trying again automatically.'
 }finally{checking=false}
}
setInterval(()=>syncSet(),8000);
document.addEventListener('visibilitychange',()=>syncSet());

function detail(id){
 const s=findSet(id),locked=done(s,'q')&&done(s,'w');
 const parent=C.events(db).find(e=>e.ref===s.parent);
 const controls=button('go','All sets','secondary','sets')+button('pair','Pair history','primary',id);
 page('sets',content(s.title,C.names(s)+' · '+s.items.length+(s.items.length===1?' rep · ':' reps · ')+date(s.created),controls)+
 (s.sample?message('Sample responses on teaching diagrams. Use the fresh retest to collect new answers.'):parent?message('Retest for '+parent.p.name+' · '+C.label[s.focus]+'. Review the correction on the original rep first.'):'')+
 cloudPanel(s)+
 (s.archived?message('Archived · return to active sets to collect new answers.'):locked||s.online?'':`<div class="tmDuo">
 ${['q','w'].map(r=>`<div class="tmBlock"><div class="tmK">${roleName(r)} · ${done(s,r)?'LOCKED':'UNANSWERED'}</div><h2>${esc(s[r])}</h2>
 ${done(s,r)?'<p>Answers hidden until both players finish.</p>':`<div class="tmActions">${button('take','Start here','primary',r)+button('packet','Save player file','secondary',r)+button('bring','Import JSON','textbtn',r)}</div>`}</div>`).join('')}
 </div>${message('Use Start here in a supervised meeting, or send each player their own HTML file. They return a JSON response. Files include muted film through the decision and must stay with authorized viewers.')}`)+`
 <section class="tmBlock"><h2>${locked?'Read comparison':'Rep list'}</h2>
 ${s.items.map((it,j)=>{
  const p=findPlay(it.play),g=C.grade(p,it);
  return `<div class="tmRow"><div><span class="tmK">REP ${j+1} &nbsp; / &nbsp; ${esc(p.name)}</span>
  <h3>${g?esc(g.head):'Waiting for both reads'}</h3><div class="tmActions">${g?pill(g.agreement)+pill(g.decision==='Held'?'QB held':g.decision==='Matches install'?'QB decision matches':g.decision,g.decision==='Matches install'?'good':'warn'):commonTags(p)}</div></div>
  ${locked?button('review','Open rep →','primary small',String(j)):''}</div>`
 }).join('')}</section>
 <div class="tmActions">
 ${parent?button('detail','Original set','secondary',parent.s.id):''}
 ${locked?button('reportSet','Save staff report','secondary'):''}
 ${button('archive',s.archived?'Reopen set':'Archive set','textbtn')}
 ${button('deleteSet','Delete set','textbtn')}</div>`);
 const local=(action,fn)=>all('[data-op="'+action+'"]').forEach(b=>b.onclick=()=>attempt(()=>fn(b.dataset.value)));
 if(el('tmCloudForm'))el('tmCloudForm').onsubmit=e=>{e.preventDefault();attempt(()=>uploadSet(s,el('tmCode').value.trim()))};
 local('resumeSync',()=>uploadSet(s));
 local('fetchSync',()=>syncSet(true));
 local('unlinkSync',async()=>{
  if(!confirm('Leave the cloud set active and stop syncing this Mac? Use the coach dashboard to close the links.'))return;
  await save(next=>{delete next.sets.find(t=>t.id===s.id).online});detail(s.id)
 });
 if(s.online&&!locked&&!s.online.pending)setTimeout(()=>syncSet(),350);
 local('take',r=>launch(s,r,false));local('packet',r=>launch(s,r,true));
 local('bring',r=>chooseFile('.json',async file=>{
  if(file.size>1024*1024)throw Error('Choose a response JSON under 1 MB.');
  let data;try{data=JSON.parse(await file.text())}catch{throw Error('Select a Readback response JSON file.')}
  await receive(s,data,r);detail(s.id)
 }));
 local('review',j=>inspect(findPlay(s.items[j].play),s,+j));
 local('archive',async()=>{await save(d=>{d.sets.find(x=>x.id===id).archived=!s.archived});sets()});
 local('deleteSet',async()=>{
  if(!confirm(s.online?'Delete the local copy? Cloud answers and links will remain available.':'Delete this set and its responses? This cannot be undone.'))return;
  await save(d=>{
   d.sets=d.sets.filter(x=>x.id!==s.id);
   d.sets.forEach(t=>{if(t.parent?.startsWith(s.id+'/'))t.parent=null});
   if(s.parent){
    const [root,j]=s.parent.split('/');const item=d.sets.find(t=>t.id===root)?.items[j];if(item)item.skip=true
   }
   d.roster=d.roster.filter(x=>d.sets.some(t=>C.player(t[x.role])===C.player(x.name)))
  });sets()
 });
 local('reportSet',()=>downloadReport(C.events(db).filter(e=>e.s.id===id),s.title))
}

function gradeStrip(g){
 return `<div class="tmGrades">${[['Agreement',g.agreement],['Assignment',g.assignment],['QB decision',g.decision],['Execution',g.execution]].map(([lab,val])=>`<div><small>${lab}</small><b>${esc(val)}</b></div>`).join('')}</div>`
}
function resultsTable(p,it){
 const row=(name,q,w,s)=>`<tr><th>${esc(name)}</th><td>${esc(q)}</td><td>${esc(w)}</td><td>${esc(s)}</td></tr>`;
 const loc=pins=>pins?.map(s=>s.i!=null?'Track '+s.i:'Check mark').join(' + ')||'Unmarked';
 return `<table class="tmTable"><thead><tr><th>Read</th><th>QB</th><th>WR</th><th>Staff</th></tr></thead><tbody>
 ${row('Marks',loc(it.q.pins),loc(it.w.pins),loc(p.keys))}
 ${keys.map(k=>row(C.label[k],it.q[k],it.w[k]||'—',p.rep==='ok'?[...new Set([p.staff[k],...p.alt[k]||[]])].join(' / '):'—')).join('')}
 ${row('Execution',it.execution?.q||'Pending',it.execution?.w||'Pending','—')}
 </tbody></table>`
}
const displayMarks=(data,t,color)=>data?.map((m,j)=>`<span style="left:${m.x}%;top:${m.y}%;--mark:${color}"><b>${t}${data.length>1?j+1:''}</b></span>`).join('')||'';
async function inspect(p,set,j){
 const it=set?.items[j],g=it?C.grade(p,it):null;
 const board=p.board!=null;
 const row=it&&C.events(db).find(e=>e.s.id===set.id&&e.j===j);
 const img=board?`<img id="tmBoard" src="${getBoard(p.board,1)}" alt="Read diagram">`:`<video id="tmLook" muted playsinline preload="auto" src="${media(p.a)}"></video><canvas id="tmTrace" width="${p.width}" height="${p.height}"></canvas>`;
 const section=`<div class="tmSticky">
 <div class="tmMedia">
 <div class="tmStage" style="aspect-ratio:${p.width}/${p.height}">${img}<div id="tmPins" class="tmPins"></div></div>
 <div class="tmControl">${button('replay',board?'Set':'To decision','tmBtn')+button('atCut','Decision','tmBtn')+button('finish',board?'Finish':'Full rep','tmBtn')}
 <input type="range" aria-label="Replay position" id="tmSeek" step="${board?1:1/24}" min="0" max="${board?2:p.cut}" value="${p.cut}"><output id="tmClock"></output></div>
 </div>
 ${it?`<div class="tmActions">${['Staff','QB','WR','Compare'].map((r,n)=>button('markView',r,'tmTarget',String(n))).join('')}<p>Marks at decision</p></div>`:''}
 ${p.b?`<div class="tmBlock"><div class="tmSection"><strong>${esc(p.angle)}</strong><span id="tmLink"></span></div><video id="tmOther" src="${media(p.b)}" playsinline muted></video></div>`:''}
 <div class="tmBlock"><span class="tmK">${esc(installName(installFor(p.install)))} · ${esc(p.tag)}</span><h3>${esc(p.ask)}</h3>
 <p>${esc(p.context)}</p>${p.evidence?message('Depth estimate · '+p.evidence):''}<p>${esc(installFor(p.install)?.exception)}</p>
 ${p.branches?.length?'<p>Landmarks · A '+esc(p.branchA||'First finish')+' · B '+esc(p.branchB||'Second finish')+'</p>':''}
 ${p.credit?'<p>'+esc(p.credit)+'</p>':''}</div>
 </div>`;
 const verify=it&&p.rep==='ok'?['q','w'].map(r=>{
  const flag=g.flags[r];
  if(!it[r].pins.length)return message(roleName(r)+' did not mark a defender. Recheck on another rep.');
  return select('id'+r,roleName(r)+' mark · '+(flag==='match'?'matches':flag==='different'?'different':'check film'),
   [['',flag==='match'&&!it.verify?.[r]?'Matched track':'Review automatically'],['match','Staff confirms same key'],['different','Staff confirms different key'],['hold','Unclear · hold']],it.verify?.[r])
 }).join(''):'';
 const execution=it?.execution||{};
 const right=it?`<div>
  <section class="tmBlock"><span class="tmK">STAFF REVIEW</span><h2>${esc(g.head)}</h2>
  ${resultsTable(p,it)}
  ${g.misses.length?message(g.misses.map(m=>m.roles.map(roleName).join(' + ')+' · '+C.label[m.k]).join('  /  ')):''}
  ${['q','w'].map(r=>it[r].note?`<p><b>${roleName(r)}</b> &nbsp; ${esc(it[r].note)}</p>`:'').join('')}
  </section>
  <form id="tmGrade" class="tmBlock tmForm">
  <h3>Staff verification</h3><p>Compare marks at the same freeze. Resolve a different ID only after checking the film.</p>
  ${verify}
  <div class="tmCols">${['q','w'].map(r=>select('tech'+r,roleName(r)+' execution',['Pending','Clean','Needs work','Unclear'],execution[r])).join('')}</div>
  <p>Choose Needs work to flag a technique correction. Record execution after watching the finish.</p>
  ${area('note','Timing, depth & placement',execution.note)}
  <span class="tmK">NEXT PRACTICE</span><b>${esc(g.fix)}</b><p>${esc(p.drill)}</p>
  ${area('fix','Staff prescription',it.fix||'','Next look, technique and coaching cue')}
  <button class="primary">Save staff review</button>
  ${row.child?button('detail','Open retest →','secondary',row.child.id):g.repeat?message(it.skip?'Automatic follow-up dismissed.':'Waiting for an unseen rep on this install.'):''}
  </form></div>`:
  `<div class="tmBlock"><div class="tmActions">${commonTags(p)}</div><h2>Staff reference</h2>
   ${p.rep==='ok'?keys.map(k=>`<div class="tmRow"><strong>${esc(C.label[k])}</strong><span>${esc([p.staff[k],...p.alt[k]||[]].join(' / '))}</span></div>`).join(''):message('The call or picture is unverified. Discussion only.')}
   <h3>Practice look</h3><p>${esc(p.drill)}</p><div class="tmActions">${button('assign','Assign this rep','primary',p.id)}${board?'':button('fork','Edit a copy','secondary',p.id)}</div></div>`;
 page(it?'sets':'plays',content(p.name,it?C.names(set)+' · '+(set.sample?'Sample answers':'Independent responses'):p.tag,it?button('detail','Back to set','secondary',set.id)+button('oneReport','Save card','secondary')+button('staffExport','Save staff replay','primary'):button('go','Film library','secondary','plays'))+(it?gradeStrip(g):'')+`<div class="tmLayout">${section}${right}</div>`);
 const b=el('tmOther'),v=el('tmLook'),slider=el('tmSeek');
 let raf=0,show=0,now=p.cut,limit=p.cut;
 function update(t){
  now=t;slider.value=t;
  el('tmClock').textContent=board?['Set','Decision','Finish'][t]:sec(t);
  const frozen=Math.abs(t-p.cut)<.032;
  if(board)el('tmBoard').src=getBoard(p.board,t);
  else{
   const cnv=el('tmTrace');
   if(show===0)drawFocus(cnv,p,analysis,t);
   else cnv.getContext('2d').clearRect(0,0,p.width,p.height);
   if(b&&b.readyState){
    const x=playerTime(p,t),ok=x>=0&&x<b.duration;
    b.style.visibility=ok?'visible':'hidden';
    el('tmLink').textContent=ok?'Synced · '+sec(x):'Outside angle';
    if(!ok||v.paused)b.pause();
    if(ok&&(v.paused||Math.abs(b.currentTime-x)>.052))b.currentTime=x;
    b.playbackRate=p.scale;
    if(ok&&!v.paused&&b.paused)b.play().catch(()=>{})
   }
  }
  const marks=show===0?board?displayMarks(p.keys,'S','#a7f6dd'):'':show===1?displayMarks(it.q.pins,'QB','#81deff'):show===2?displayMarks(it.w.pins,'WR','#d9ff60'):displayMarks(it.q.pins,'QB','#81deff')+displayMarks(it.w.pins,'WR','#d9ff60');
  el('tmPins').innerHTML=frozen?marks:'';
  all('[data-op=markView]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.value===show)))
 }
 function seek(t){
  cancelAnimationFrame(raf);
  if(v){v.pause();if(v.readyState)v.currentTime=t}
  update(t)
 }
 function run(end){
  if(board)return seek(end===1?0:2);
  if(!v.paused){seek(v.currentTime);return}
  limit=end;seek(0);
  function loop(){
   if(v.paused||v.ended||v.currentTime>=limit)return seek(Math.min(v.currentTime,limit));
   update(v.currentTime);raf=requestAnimationFrame(loop)
  }
  v.play().then(loop).catch(()=>say('Playback unavailable. Reopen the film.'))
 }
 let analysis;
 const binding={stop(){cancelAnimationFrame(raf)}};editor=binding;
 if(!board){
  analysis=await (await getData('/api/film/'+p.a+'/analysis')).json();
  if(editor!==binding)return;
  v.onloadedmetadata=()=>{slider.max=v.duration-.02;seek(p.cut)};
  if(v.readyState)v.onloadedmetadata();
  if(b)b.onloadedmetadata=()=>update(now)
 }
 seek(p.cut);
 slider.oninput=()=>seek(+slider.value);
 q('[data-op=finish]').onclick=()=>run(board?2:v.duration-.02);
 q('[data-op=atCut]').onclick=()=>seek(p.cut);
 q('[data-op=replay]').onclick=()=>run(p.cut);
 all('[data-op=markView]').forEach(btn=>btn.onclick=()=>{show=+btn.dataset.value;seek(p.cut)});
 if(!it)return;
 q('[data-op=staffExport]').onclick=()=>attempt(()=>staffExport(row));
 q('[data-op=oneReport]').onclick=()=>downloadReport([row],p.name);
 el('tmGrade').onsubmit=e=>{e.preventDefault();attempt(async()=>{
  const d=byForm(e.target);
  await save(next=>{
   const item=next.sets.find(s=>s.id===set.id).items[j];
   item.verify={q:d.idq,w:d.idw};item.execution={q:d.techq,w:d.techw,note:d.note};item.fix=d.fix;
   const newGrade=C.grade(p,item);
   if(row.child&&!newGrade.repeat){
    const child=next.sets.find(s=>s.id===row.child.id);
    if(child&&!child.items.some(i=>i.q||i.w))child.archived=true
   }
  });
  await inspect(findPlay(p.id),findSet(set.id),j);say('Staff review saved.')
 })}
}
function correction(row){
 const {it,p,g}=row;return it.fix||[g.fix,p.drill].filter(Boolean).join(' ')
}
function followState(row){
 if(!row.child)return row.it.skip?'Dismissed':row.g?.repeat?'Needs fresh film':'—';
 const s=row.child,it=s.items[0],g=C.grade(findPlay(it.play),it);
 if(!g)return s.archived?'Archived':'Retest queued';
 if(g.hold||(!g.knownQ&&['action','window'].includes(s.focus))||s.focus==='execution'&&(s.targets||row.g.first?.roles||[]).some(r=>!['Clean','Needs work'].includes(it.execution?.[r])))return 'Retest needs review';
 return g.misses.some(m=>m.k===s.focus)?'Miss repeated':'Cue cleared'
}
function practice(){
 const rows=C.events(db).filter(r=>r.g&&!r.s.archived&&(r.g.repeat||r.g.hold||!r.g.knownQ));
 page('practice',content('Practice plan','Each confirmed miss reserves a fresh rep from the same install version for that pair.',button('plan','Save plan','secondary')+fresh('Add film'))+
 (rows.length?rows.map(r=>`<section class="tmBlock"><div class="tmSection"><span class="tmK">${esc(C.names(r.s))} · ${esc(r.p.name)}</span>${pill(r.g.hold?'Held':followState(r),followState(r)==='Cue cleared'?'good':'warn')}</div>
 <h2>${esc(r.g.head)}</h2><p>${esc(correction(r))}</p>
 <div class="tmActions">${button('repRef','Review marks','secondary small',r.ref)}
 ${r.child?button('detail','Open retest','primary small',r.child.id):r.g.repeat?button('add','Add fresh look','primary small',r.p.install)+button('skip',r.it.skip?'Resume retest':'Dismiss retest','textbtn',r.ref):''}</div></section>`).join(''):
 empty('No corrections queued','Complete a set to get a drill and a retest for each verified miss.',button('go','Open assignments','secondary','sets'))));
 q('[data-op=plan]').onclick=()=>rows.length?downloadReport(rows,'Practice plan'):say('No practice items yet.')
}
function report(){
 const pairs=[...new Map(db.sets.map(s=>[C.player(s.q)+'|'+C.player(s.w),s])).values()];
 let pair=pairs.find(s=>s.id===lastPair)||pairs[0];lastPair=pair?.id||'';
 if(!pair)return page('report',content('Pair history','Use the same player aliases to link reps across sessions.')+empty('No pairs yet','Assign a set to see recurring errors by role.',button('go','Assignments','primary','sets')));
 const data=C.events(db).filter(e=>C.player(e.s.q)===C.player(pair.q)&&C.player(e.s.w)===C.player(pair.w));
 const rows=data.filter(e=>e.g),stats=C.summarize(rows);
 const repeated=rows.filter(r=>followState(r)==='Miss repeated').length,cleared=rows.filter(r=>followState(r)==='Cue cleared').length;
 page('report',content('Pair history','Includes archived reps. Held reads stay out of assignment error counts.',button('pairReport','Save pair report','primary'))+
 `<div class="tmBlock">${select('pair','Quarterback / receiver',pairs.map(s=>[s.id,C.names(s)]),lastPair)}
 <div class="tmStats">${metric(stats.graded,'Graded')+metric(stats.held,'Held')+metric(stats.split,'Split reads')+metric(stats.sharedMiss,'Shared misses')}</div>
 <p>${cleared} cleared cue${cleared===1?'':'s'} · ${repeated} repeated miss${repeated===1?'':'es'} on graded retests. A cleared cue can still have a separate issue.</p>
 </div><div class="tmBlock"><h2>Recurring corrections</h2>
 ${stats.errors.length?stats.errors.map(x=>`<div class="tmRow"><div><strong>${esc(C.label[x.k])}</strong><p>QB ${x.q} · WR ${x.w}</p></div><div class="tmBar"><i style="width:${100*x.n/stats.graded}%"></i></div>${pill(x.n+(x.n===1?' rep':' reps'),x.n>1?'warn':'')}</div>`).join(''):'<p>No verified misses in this pair yet.</p>'}
 </div><div class="tmBlock"><h2>Read history</h2>
 ${data.map(x=>`<div class="tmRow"><div><span class="tmK">${date(x.s.created)} · ${esc(installName(installFor(x.p.install)))}${x.s.sample?' · SAMPLE':''}</span>
 <h3>${esc(x.p.name)}</h3><p>${esc(x.g?.head||status(x.s))} ${x.child?' · '+followState(x):''}</p></div>
 ${x.g?button('repRef','Open rep →','secondary small',x.ref):button('detail','Open set','secondary small',x.s.id)}</div>`).join('')}</div>`);
 q('[name=pair]').onchange=e=>{lastPair=e.target.value;report()};
 q('[data-op=pairReport]').onclick=()=>rows.length?downloadReport(rows,C.names(pair)):say('Finish both reads to generate a report.')
}
// This viewer travels with a staff copy only. There are no submission tokens here.
function staffViewer(data,draw){
 const get=id=>document.getElementById(id);
 const {p,meta}=data,film=get('primary'),other=get('second'),track=get('paths'),range=get('timeline');
 let stop=p.cut,t=p.cut,running=false,raf=0,view='staff';
 function paint(){
  const frozen=Math.abs(t-p.cut)<.025;
  range.value=t;
  get('clock').textContent=p.board!=null?['Set','Decision','Finish'][t]:t.toFixed(2)+' s';
  if(film){
   if(view==='staff')draw(track,p,meta,t);
   else track.getContext('2d').clearRect(0,0,track.width,track.height);
   if(other&&other.readyState){
    const tt=p.sync+(t-p.snap)*p.scale,valid=tt>=0&&tt<other.duration;
    other.hidden=!valid;
    if(!valid||!running)other.pause();
    if(valid&&(!running||Math.abs(tt-other.currentTime)>.05))other.currentTime=tt;
    if(valid&&running&&other.paused)other.play().catch(()=>{})
   }
  }else get('diagram').src=data.images[t];
  for(const key of ['q','w'])get('pins'+key).hidden=!(frozen&&(view===key||view==='both'))
 }
 function seek(time){
  running=false;cancelAnimationFrame(raf);t=time;
  if(film){film.pause();if(film.readyState)film.currentTime=t}
  paint()
 }
 function replay(full){
  if(!film)return seek(full?2:0);
  if(running)return seek(film.currentTime);
  stop=full?film.duration-.02:p.cut;seek(0);running=true;
  function tick(){
   if(!running)return;
   t=film.currentTime;
   if(t>=stop||film.ended)return seek(stop);
   paint();raf=requestAnimationFrame(tick)
  }
  film.play().then(tick).catch(()=>seek(p.cut))
 }
 get('toRead').onclick=()=>replay(false);get('end').onclick=()=>replay(true);
 get('decision').onclick=()=>seek(p.cut);
 get('marks').onchange=e=>{view=e.target.value;seek(p.cut)};
 range.oninput=e=>seek(+e.target.value);
 if(film){
  film.onloadedmetadata=()=>{range.max=film.duration-.02;seek(p.cut)};
  if(film.readyState)film.onloadedmetadata();
  if(other){other.playbackRate=p.scale;other.onloadedmetadata=paint}
 }
 seek(p.cut)
}
async function staffExport(row){
 const {p,it}=row;
 block(true,'Building staff replay with full film and answers…');
 const data={p:{board:p.board,snap:p.snap,cut:p.cut,sync:p.sync,scale:p.scale,tracks:p.tracks,branches:p.branches,wr:p.wr}};
 let movie;
 if(p.board!=null){
  data.images=[0,1,2].map(t=>getBoard(p.board,t));
  movie='<img id="diagram" alt="Practice diagram">'
 }else{
  const a=await (await getData('/api/film/'+p.a+'/analysis')).json();
  data.meta={rate:a.rate,transforms:a.transforms};
  async function read(key){
   const file=await (await getData(media(key))).blob();
   return new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=fail;r.readAsDataURL(file)})
  }
  movie=`<video muted playsinline id="primary" src="${await read(p.a)}"></video><canvas id="paths" width="${p.width}" height="${p.height}"></canvas>`;
  if(p.b)movie+=`</div><div class="other"><video muted playsinline id="second" src="${await read(p.b)}"></video>`
 }
 const code=`const roleLabels={wr:'WR',d1:'D1',d2:'D2'},clamp=(x,l,h)=>Math.max(l,Math.min(x,h)),frameAt=${frameAt.toString()},project=${project.toString()};
 ${applyMatrix.toString()}
 ${colorOf.toString()}
 ${drawFocus.toString()}
 (${staffViewer.toString()})(JSON.parse(document.getElementById('payload').textContent),drawFocus);`;
 const marks=`<div id="pinsq">${displayMarks(it.q.pins,'QB','#81deff')}</div><div id="pinsw">${displayMarks(it.w.pins,'WR','#d9ff60')}</div>`;
 const body=`<style>
 .frame,.other{position:relative;background:#0c271f;border-radius:12px;overflow:hidden;margin:10px 0}.frame canvas,video,#diagram{display:block;width:100%;height:auto}.frame canvas{position:absolute;inset:0}.other{max-width:520px}.frame #pinsq,.frame #pinsw{position:absolute;inset:0;z-index:2}.frame span{position:absolute;border:3px solid var(--mark);width:4%;aspect-ratio:1.35;border-radius:50%;transform:translate(-50%,-50%)}.frame b{position:absolute;white-space:nowrap;background:var(--mark);font-size:12px;padding:2px 4px;bottom:110%}#pinsw b{bottom:auto;top:105%}[hidden]{display:none!important}.controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.controls>*{padding:9px;accent-color:#235841}button,select{background:#174432;color:white;border:none;border-radius:7px;cursor:pointer}.controls input{flex:1;min-width:80px}</style>
 <p>Full staff replay · Keep with authorized staff. Includes player answers and coaching notes.</p>
 <div class="frame" style="aspect-ratio:${p.width}/${p.height}">${marks}${movie}</div>
 <div class="controls"><button id="toRead">Set to read</button><button id="decision">Decision</button><button id="end">Finish</button>
 <select id="marks" aria-label="Decision marks"><option value="staff">Staff</option><option value="q">QB</option><option value="w">WR</option><option value="both">Compare</option></select>
 <input aria-label="Replay position" id="timeline" type="range" min="0" max="${p.board!=null?2:p.cut}" step="${p.board!=null?1:1/24}"><output id="clock"></output></div>
 <small>${esc(p.credit)} ${esc(p.evidence)}</small>
 <script type="application/json" id="payload">${JSON.stringify(data).replace(/</g,'\\u003c')}</script>
 <script>${code}</script>`;
 downloadReport([row],p.name,body);
 say('Staff replay saved · includes the finish and staff review.')
}

function downloadReport(rows,title,movie=''){
 const stats=C.summarize(rows);
 const body=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>Readback · ${esc(title)}</title><style>body{font:15px/1.4 -apple-system,Arial,sans-serif;max-width:920px;color:#143c30;margin:30px auto;padding:0 14px;overflow-wrap:anywhere}h2,p{margin:9px 0}section{border-top:2px solid #2f6054;padding:15px 0;margin:20px 0;break-inside:avoid}.tmGrades{display:flex;gap:12px;flex-wrap:wrap;padding:12px;background:#ebf1e8}small{display:block}table{border-collapse:collapse;width:100%;margin:14px 0}td,th{font-size:13px;text-align:left;padding:5px;border-bottom:1px solid #dfe6de} @media print{body{font-size:12px}td,th{font-size:11px}}</style></head><body>
 <small>READBACK &nbsp; / &nbsp; STAFF ONLY · ${date(Date.now())}</small><h1>${esc(title)}</h1>
 ${movie}
 <p>${stats.graded} graded · ${stats.held} held · ${stats.split} splits · ${stats.sharedMiss} shared misses</p>
 <p>${stats.errors.map(m=>C.label[m.k]+' '+m.n+' (QB '+m.q+', WR '+m.w+')').join(' · ')}</p>
 ${rows.map(({p,it,s,g,child})=>`<section><small>${date(s.created)} · ${esc(C.names(s))} · ${esc(installName(installFor(p.install)))} ${s.sample?'· SAMPLE ANSWERS':''}</small><h2>${esc(p.name)} · ${esc(g.head)}</h2>
 <p>${esc(p.tag)} · ${esc(p.context)}</p>${gradeStrip(g)}${resultsTable(p,it)}
 <p>QB · ${esc(it.q.note)}<br>WR · ${esc(it.w.note)}</p>
 <p>Execution · ${esc(it.execution?.note||'Pending')}</p><b>Practice · ${esc(followState({it,g,child}))}</b><p>${esc(correction({it,p,g}))}</p></section>`).join('')}
 <small>Reported answers · Execution requires staff observation · ${movie?'Full film or teaching diagram included':'No video included'}</small></body></html>`;
 saveAs(new Blob([body],{type:'text/html'}),'Readback-Staff-'+(movie?'Replay-':'Card-')+date(Date.now()).replace(/\W/g,'-')+'.html')
}

async function action(op,value){
 switch(op){
 case 'close':return close();
 case 'go':
  if(editing&&!confirm('Discard unsaved changes?'))return;
  editing=false;staging=null;return go(value);
 case 'demo':return demo();
 case 'sample':return ingest(null,null,true);
 case 'add':return chooseFile(types,file=>ingest(file,value));
 case 'install':return editInstall(installFor(value));
 case 'delInstall':
  if(db.plays.some(p=>p.install===value))return say('Keep this version while it has saved reps.');
  if(confirm('Remove this unused install version?')){await save(d=>{d.installs=d.installs.filter(i=>i.id!==value)});installs()}
  return;
 case 'delPlay':
  if(db.sets.some(s=>s.items.some(it=>it.play===value)))return say('This rep belongs to a set. Remove the set first.');
  if(confirm('Remove the rep and any film no longer in use?')){await save(d=>{d.plays=d.plays.filter(p=>p.id!==value)});filmHome()}
  return;
 case 'assign':return assign(value);
 case 'detail':return detail(value);
 case 'preview':return inspect(findPlay(value));
 case 'fork':{
  const p=structuredClone(findPlay(value));p.name+=' · copy';p.id=C.id();
  const analysis=await (await getData('/api/film/'+p.a+'/analysis')).json();
  startSetup({analysis,key:p.a,url:media(p.a),burl:p.b?media(p.b):''},p);return
 }
 case 'repRef':{
  const r=C.events(db).find(e=>e.ref===value);
  return inspect(r.p,r.s,r.j)
 }
 case 'pair':{
  const s=findSet(value),pair=db.sets.filter(t=>C.player(t.q)===C.player(s.q)&&C.player(t.w)===C.player(s.w)).at(-1);
  lastPair=pair.id;return report()
 }
 case 'skip':{
  const [id,j]=value.split('/');
  await save(d=>{const it=d.sets.find(s=>s.id===id).items[j];it.skip=!it.skip});return practice()
 }
 }
}
dialog.addEventListener('click',e=>{
 const b=e.target.closest('[data-op]');
 if(!b||b.onclick||busy)return;
 attempt(()=>action(b.dataset.op,b.dataset.value))
});
window.RBTeam={prepare:()=>attempt(()=>open('prepare'))};
for(const id of ['teamHome','openTeam','coachTrack']){
 const b=$(id);if(!b)continue;
 b.hidden=id==='coachTrack';b.onclick=()=>attempt(()=>open(id==='coachTrack'?'prepare':'plays'))
}
if(params.get('team')==='1')attempt(()=>open('plays'))
})()
