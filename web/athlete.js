/* Also embedded, without the staff application, in each blind assignment. */
function RBAthlete(root, packet, submit, exit) {
 'use strict';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const by=s=>root.querySelector('[data-ath="'+s+'"]');
 const answers=[];
 const role=packet.role==='q'?'QB':'WR';
 let index=0,urls=[];
 function release(){
  root.querySelectorAll('video').forEach(v=>{v.onloadedmetadata=v.onerror=null;v.pause();v.removeAttribute('src');v.load()});
  urls.forEach(u=>URL.revokeObjectURL(u));urls=[]
 }
 function source(base64){
  const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
  const url=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));
  urls.push(url);return url
 }
 const button=(key,text,css='')=>'<button type="button" data-ath="'+key+'" class="'+css+'">'+text+'</button>';
 function deliver(data){
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  a.href=u;a.download='Readback-'+role+'-'+packet.token.slice(0,8)+'.json';root.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),10000)
 }
 function render(){
  release();
  const r=packet.reps[index],board=!!r.images;
  let pins=[],playing=false,t=r.cut,marks=false,raf=0;
  const total=packet.reps.length;
  const title=role+'  /  '+esc(packet.name);
  const inputs=Object.entries(r.options).map(([key,values])=>'<label>'+esc(values[0])+'<select required name="'+key+'"><option value="">Choose…</option>'+values.slice(1).map(x=>'<option>'+esc(x)+'</option>').join('')+'</select></label>').join('');
  root.innerHTML=`<div class="athBody">
   <div class="athTop"><b>Readback &nbsp; / &nbsp; ${title}</b><span>Rep ${index+1} of ${total}</span>${exit?button('exit','Exit'):''}</div>
   <div class="athGrid"><div>
   <div class="athStage" style="aspect-ratio:${r.width}/${r.height}">
   ${board?'<img alt="Field at decision" data-ath="board">':'<video data-ath="film" muted playsinline preload="auto"></video>'}
   <div data-ath="marks" class="athMarks" role="group" aria-label="Mark the defender at decision"></div></div>
   <div class="athBar">${button('run',board?'Set':'Replay')}${button('cut','Decision')}<input aria-label="Read time" type="range" data-ath="time" min="0" max="${r.cut}" step="${board?1:1/24}" value="${r.cut}"><span data-ath="clock"></span></div>
   <div class="athTools">${button('spots','Show players')}${button('clear','Clear marks')}<span data-ath="status" aria-live="polite"></span></div>
   <p>At decision, mark the feet of the defender who controls the route. Mark both for a safety pair. Leave the film unmarked if the read is hidden.</p>
   ${r.second?'<div class="athAlt"><b>'+esc(r.angle)+'</b><video data-ath="other" muted playsinline preload="auto"></video><small data-ath="sync"></small></div>':''}
   ${r.credit?'<p>'+esc(r.credit)+'</p>':''}</div>
   <form data-ath="form">
    <span class="athOver">${esc(r.tag)}</span>
    <h2>${esc(r.ask)}</h2>
    <div class="athFields">${inputs}</div>
    <label>What changed your read? <span>Optional</span><textarea maxlength="320" name="note" rows="2"></textarea></label>
    <p data-ath="msg" role="status">Your response is independent. Locked answers cannot be changed.</p>
    <button class="athGo" data-ath="lock" type="submit">${index+1===total?'Lock my reads':'Lock &amp; continue'} →</button>
   </form></div></div>`;
  const v=by('film'),b=by('other'),overlay=by('marks');
  function pause(){
   playing=false;cancelAnimationFrame(raf);
   v?.pause();b?.pause();
   by('run').textContent=board?'Set':'Replay'
  }
  function paint(){
   const end=Math.abs(t-r.cut)<.005;
   if(board)by('board').src=r.images[end?1:0];
   by('clock').textContent=board?(end?'Decision':'Set'):(t-r.snap>=0?'+':'')+(t-r.snap).toFixed(2)+' s';
   by('time').value=t;
   if(b&&b.readyState>=1){
    const when=(t-r.snap)*r.scale+r.sync,valid=when>=-.001&&when<b.duration;
    if(!playing||!valid||Math.abs(b.currentTime-when)>.05)b.currentTime=Math.min(b.duration-.01,Math.max(0,when));
    b.style.visibility=valid?'visible':'hidden';
    by('sync').textContent=valid?'Synchronized · mark on main view':'Outside this angle';
    if(playing&&valid&&b.paused)b.play().catch(()=>{})
   }
   const flag=(p,txt,c)=>'<i class="'+c+'" style="left:'+p.x+'%;top:'+p.y+'%">'+txt+'</i>';
   overlay.innerHTML=end?((marks?r.spots.map(s=>flag(s,'','athSpot')).join(''):'')+pins.map((s,i)=>flag(s,i+1,'athPin')).join('')):'';
   by('status').textContent=!end?'Go to decision to mark':pins.length?pins.length+' marked'+(pins.some(p=>p.i==null)?' · manual':''):'No mark';
   by('spots').textContent=marks?'Hide players':'Show players'
  }
  function seek(n){
   pause();t=n;
   if(v&&v.readyState>=1)v.currentTime=t;
   paint()
  }
  if(v){
   v.onloadedmetadata=()=>seek(t);
   v.onerror=()=>{by('msg').textContent='This browser could not play the clip. Open the file in Safari or Chrome.'};
   v.src=source(r.movie)
  }
  if(b){b.onloadedmetadata=paint;b.src=source(r.second);b.playbackRate=r.scale}
  by('time').oninput=e=>seek(+e.target.value);
  by('run').onclick=async()=>{
   if(playing){pause();return}
   seek(0);
   if(board)return;
   playing=true;by('run').textContent='Pause';
   try{await v.play()}catch{pause();return}
   function advance(){
    if(!playing)return;
    t=v.currentTime;
    if(t>=r.cut-.002||v.ended)return seek(r.cut);
    paint();raf=requestAnimationFrame(advance)
   }
   advance()
  };
  by('cut').onclick=()=>seek(r.cut);
  by('spots').onclick=()=>{marks=!marks;seek(r.cut)};
  by('clear').onclick=()=>{pins=[];paint()};
  overlay.onclick=e=>{
   if(Math.abs(t-r.cut)>.005||playing){seek(r.cut);return}
   if(v&&(v.seeking||v.readyState<2))return;
   const box=overlay.getBoundingClientRect();
   const pt={x:+((e.clientX-box.left)*100/box.width).toFixed(3),y:+((e.clientY-box.top)*100/box.height).toFixed(3)};
   const hits=r.spots.map(s=>[Math.hypot((s.x-pt.x)*r.width/100,(s.y-pt.y)*r.height/100),s]).sort((a,b)=>a[0]-b[0]);
   const match=hits[0]&&hits[0][0]<r.width*.026&&(!hits[1]||hits[1][0]-hits[0][0]>r.width*.004)?hits[0][1]:null;
   if(pins.length>=2)pins=[];
   if(!match||!pins.some(p=>p.i===match.i))pins.push(match||pt);
   paint()
  };
  if(exit)by('exit').onclick=()=>{if(confirm('Leave without submitting this assignment?')){pause();release();exit()}};
  by('form').onsubmit=async e=>{
   e.preventDefault();pause();
   const data=Object.fromEntries(new FormData(e.target));
   if(v&&v.readyState<2){by('msg').textContent='Wait for the film to load before submitting.';return}
   if(!pins.length&&!confirm('Submit without a visible key? This read will need review.'))return;
   by('lock').disabled=true;
   answers[index]={...data,pins,play:r.id};
   if(index+1<total){index++;render();return}
   const payload={type:'readback-1',token:packet.token,role:packet.role,answers};
   try{
    if(submit)await submit(payload);
    release();
    root.innerHTML='<div class="athBody athDone"><span class="athOver">'+title+'</span><h2>Answers locked</h2><p>'+total+' reps complete. '+(exit?'Hand the screen back to the coach.':'Save the response and return just the JSON file to your coach.')+'</p>'+button('return',exit?'Return to staff':'Save response','athGo')+'</div>';
    by('return').onclick=()=>exit?exit():deliver(payload);
    if(!exit)deliver(payload)
   }catch(err){by('lock').disabled=false;by('msg').textContent=err.message}
  };
  paint();
  root.scrollTop=0;root.closest('dialog')?.scrollTo(0,0);
  if(!exit)window.scrollTo(0,0)
 }
 render()
}
