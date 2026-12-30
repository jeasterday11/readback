/* Shared, deterministic staff logic. No video-only inference of intent. */
'use strict';
const RBChecks=(()=>{
 const fields=['pre','post','key','cue','branch','window','action'],shared=fields.slice(0,5);
 const label={pre:'Pre-snap shell',post:'Shell at decision',identity:'Defender ID',key:'Route key',cue:'Key reaction',branch:'Conversion',window:'QB window',action:'QB decision',execution:'Execution',film:'Film evidence'};
 const drills={
  pre:'Hold the formation and motion. Have both players locate each deep defender before the snap.',
  post:'Present the same two-high set twice. Rotate only once. At the landmark, both players name who closed the post.',
  identity:'Keep the split the same. Have both players point out the exact conversion defender before the snap and track him to the decision.',
  key:'Separate the route key from the defender who can close the throwing lane. Have both players point to each one.',
  cue:'Hold the release constant. Change only the key’s leverage and have both players name the trigger before calling the branch.',
  branch:'Freeze the key’s reaction. Walk the stem to the conversion landmark and have the QB mark the expected break.',
  window:'Keep the receiver on the same branch. Alternate the underneath defender carrying and sitting. Have the QB locate the window.',
  action:'Declare the protection and outlet. Recreate the lane and take it away on the next rep. Require an on-time QB answer.',
  execution:'Keep the read constant. Check the stem, depth, throw clock and placement against the staff standard.',
  film:'Get the key in frame and verify the install. Repeat with clean protection before grading.'
 };
 const unknown=x=>!x||x==='Unclear'||x==='Other';
 const id=()=>crypto.randomUUID();
 const names=({q,w})=>q+'  /  '+w;
 function hit(spots,p,w,h){
  const candidates=spots.map(s=>[Math.hypot((s.x-p.x)*w/100,(s.y-p.y)*h/100),s])
   .sort((a,b)=>a[0]-b[0]);
  if(!candidates.length||candidates[0][0]>w*.031)return null;
  if(candidates[1]&&candidates[1][0]-candidates[0][0]<w*.004)return null;
  return candidates[0][1]
 }
 function ids(pins){return pins?.length&&pins.every(s=>s.i!=null)?pins.map(s=>s.i).sort().join(','):''}
 function verify(p,it,role){
  const a=it[role];
  if(!a?.pins?.length||!p.keys?.length)return 'hold';
  if(['match','different','hold'].includes(it.verify?.[role]))return it.verify[role];
  const ref=ids(p.keys),who=ids(a.pins);
  if(!p.confirmed||!ref||!who||a.pins.length!==p.keys.length)return 'hold';
  const actual=a.pins.every(m=>p.spots.some(t=>t.i===m.i&&Math.hypot(t.x-m.x,t.y-m.y)<.08));
  if(!actual||new Set(a.pins.map(t=>t.i)).size!==a.pins.length)return 'hold';
  // A different mark triggers human identity review before attribution.
  return ref===who?'match':'hold'
 }
 function grade(p,it){
  const {q,w}=it;
  if(!q||!w)return null;
  const diff=shared.filter(k=>!unknown(q[k])&&!unknown(w[k])&&q[k]!==w[k]);
  const flags={q:verify(p,it,'q'),w:verify(p,it,'w')};
  const incomplete=shared.some(k=>unknown(q[k])||unknown(w[k]));
  let hold=p.rep==='miss'?'Scout look missed':p.rep==='unclear'?'View or play compromised':p.rep!=='ok'?'Discussion only':
   !p.confirmed||!p.keys?.length||!p.wr?'Confirm receiver and key':
   !p.visible?'Key or safety out of view':
   fields.some(k=>unknown(p.staff[k]))?'Staff rule incomplete':incomplete?'Shared answer unclear':
   Object.values(flags).includes('hold')?'Verify defender marks':'';
  const knownQ=fields.slice(5).every(k=>!unknown(q[k]));
  const roles=['q','w'];
  const misses=[];
  const mismatch=(role,k)=>it[role][k]!==p.staff[k]&&!p.alt?.[k]?.includes(it[role][k]);
  for(const k of ['pre','post','identity','key','cue','branch','window','action']){
   const qbOnly=k==='window'||k==='action';
   if(hold||qbOnly&&!knownQ)continue;
   const bad=(qbOnly?['q']:roles).filter(r=>k==='identity'?flags[r]==='different':mismatch(r,k));
   if(bad.length)misses.push({k,roles:bad})
  }
  const unresolved=Object.values(flags).includes('hold');
  const sameDef=flags.q==='match'&&flags.w==='match'||!unresolved&&ids(q.pins)&&ids(q.pins)===ids(w.pins)&&flags.q===flags.w;
  if(!unresolved&&!sameDef)diff.splice(diff.filter(k=>['pre','post'].includes(k)).length,0,'identity');
  const assignment=misses.filter(m=>!['window','action'].includes(m.k));
  const decision=misses.filter(m=>['window','action'].includes(m.k));
  const outcome=(ms)=>ms.length?ms[0].roles.map(r=>r==='q'?'QB':'WR').join(' + ')+' · '+label[ms[0].k]:'Matches install';
  const exec=it.execution||{};
  const tech=roles.filter(r=>exec[r]==='Needs work');
  if(!hold&&tech.length)misses.push({k:'execution',roles:tech});
  const first=misses[0];
  const key=first?.k||diff[0]||'';
  const both={pre:'Both missed the pre-snap shell',post:'Both missed the rotation',identity:'Both marked the wrong defender',key:'Both chose the wrong key',cue:'Both missed the trigger',branch:'Both chose the wrong route',execution:'Both need a technique correction'};
  const head=hold||(!knownQ&&!first?'QB answer unclear':first?(first.roles.length===2?both[first.k]||'Review both players':(first.roles[0]==='q'?'QB · ':'WR · ')+label[first.k]):diff.length?'Different reads within tolerance':'Both match the install');
  const fix=hold?(p.rep==='miss'?'Rebuild the called scout reaction. Repeat before grading.':drills.film):
   !knownQ&&!first?'Confirm the QB window and decision on a clean look.':drills[key]||'Keep the look unseen. Change one defensive cue and repeat.';
  return {hold,knownQ,flags,misses,first,key,head,diff,agreement:diff.length?'Split · '+label[diff[0]]:
   incomplete||unresolved?'Unverified':'Same read', assignment:hold?'Held':outcome(assignment),
   decision:hold||!knownQ?'Held':decision.length?label[decision[0].k]+' off':'Matches install',
   execution:roles.map(r=>(r==='q'?'QB':'WR')+' '+(exec[r]||'Pending')).join(' · '),
   fix,repeat:!hold&&!!first}
 }
 function createSet(q,w,plays,title,parent=null){
  return {id:id(),tokens:{q:id(),w:id()},created:Date.now(),q,w,title,parent,items:plays.map(play=>({play}))}
 }
 const identity=p=>p.board!=null?'board'+p.board:p.a;
 const player=x=>x.trim().toLowerCase().replace(/\s+/g,' ');
 function related(s,t){return player(s.q)===player(t.q)||player(s.w)===player(t.w)}
 function events(db){
  const plays=new Map(db.plays.map(p=>[p.id,p]));
  return db.sets.flatMap(s=>s.items.map((it,j)=>{
   const p=plays.get(it.play),g=grade(p,it),ref=s.id+'/'+j;
   const child=db.sets.find(t=>t.parent===ref);
   return {p,g,s,it,j,ref,child}
  }))
 }
 // One follow-up per missed rep. Reserve the new primary clip for both players.
 function schedule(db){
  let added=0;
  const rows=events(db);
  for(const {s,p,it,g,ref,child} of rows){
   if(!g?.repeat||child||s.archived||it.skip)continue;
   const seen=new Set(db.sets.filter(t=>related(s,t)).flatMap(t=>t.items.map(item=>identity(db.plays.find(r=>r.id===item.play)))));
   const fresh=db.plays.filter(r=>r.install===p.install&&r.rep==='ok'&&r.visible&&r.confirmed&&!seen.has(identity(r)));
   const next=fresh.find(r=>r.staff[g.key]===p.staff[g.key])||fresh[0];
   if(!next)continue;
   const follow=createSet(s.q,s.w,[next.id],'Retest · '+label[g.key],ref);
   follow.focus=g.key;follow.targets=g.first.roles;
   db.sets.unshift(follow);added++
  }
  return added
 }
 function summarize(rows){
  const done=rows.filter(e=>e.g),known=done.filter(e=>!e.g.hold);
  const counts={};
  for(const e of known)for(const m of e.g.misses){
   const c=counts[m.k]??={k:m.k,n:0,q:0,w:0};
   c.n++;
   for(const r of m.roles)c[r]++
  }
  return {total:done.length,held:done.length-known.length,graded:known.length,
    split:known.filter(e=>e.g.diff.length).length,
    sharedMiss:known.filter(e=>!e.g.diff.length&&e.g.misses.some(m=>m.roles.length===2&&m.k!=='execution')).length,
    errors:Object.values(counts).sort((a,b)=>b.n-a.n)}
 }
 return {fields,shared,label,drills,grade,verify,id,names,hit,ids,createSet,events,schedule,summarize,player}
})();
if(typeof module!=='undefined')module.exports=RBChecks;
