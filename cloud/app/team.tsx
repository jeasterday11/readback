'use client';
import {useState,useEffect,useRef} from 'react';
import {Plus,Copy,Share2,Check,MonitorUp,RefreshCw,LockKeyhole,Users,Smartphone,ClipboardCheck} from 'lucide-react';
import {api,Athlete,Evidence} from './read';
import {captions,fields,roleName,Assignment,Rep} from '../lib/protocol';

const fmt=(time:number)=>new Date(time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const looks=['Mike carries','Mike sits','Late spin','Michigan vs Northwestern'];
const prompts=['Split safeties · checkdown','Split safeties · bend','Closed post · stay vertical','Two cameras · discussion only'];
const available=(s:Assignment)=>s.active===1&&s.expires>Date.now();
const status=(s:Assignment)=>s.qtime&&s.wtime?'Complete':s.active===0?'Upload pending':s.active<0?'Closed':!available(s)?'Expired':s.qtime?'Waiting for WR':s.wtime?'Waiting for QB':'Awaiting reads';
const roleLink=(r:string,t?:string)=>location.origin+'/#'+r+'='+t;
const who=(s:Assignment)=>s.q+'  /  '+s.w;
const complete=(s:Assignment)=>!!s.qtime&&!!s.wtime;
function Share({url,label}:{url:string;label:string}){
 const [copied,set]=useState(false),[manual,reveal]=useState(false);
 return <div className="toolbar share">
  <button aria-label={'Copy '+label+' link'} onClick={async()=>{try{await navigator.clipboard.writeText(url);set(true);setTimeout(()=>set(false),2400)}catch{reveal(true)}}}>{copied?<Check/>:<Copy/>}{copied?'Copied':'Copy '+label+' link'}</button>
  {typeof navigator!=='undefined'&&!!navigator.share&&<button aria-label={'Share '+label+' link'} onClick={()=>navigator.share({title:'Readback',url}).catch(()=>{})}><Share2/></button>}
  {manual&&<input aria-label="Link to copy" readOnly value={url} onClick={e=>e.currentTarget.select()}/>}
 </div>
}
function Welcome({signIn}:{signIn:string}){
 return <div className="cover">
  <div className="intro"><div className="eyebrow">PASS GAME &nbsp; / &nbsp; TEAM ROOM</div>
  <h1>Did they see<br/>the same play<span>?</span></h1>
  <p>Freeze the film. Give your QB and receiver separate links. See where their reads split before the next practice.</p>
  <a className="button main" href={signIn} target="_top">Coach sign in with ChatGPT</a>
  <p className="small">Players open their own link on a phone. No app or account required.</p></div>
  <div className="feature"><div className="between"><span className="meta">FOUR VERTICALS</span><span className="badge">Decision · +14</span></div>
  <img src="/look2.svg" alt="Safeties rotating toward a closed post at the conversion point"/>
  <section><div><b>QB expects</b><strong>Bend</strong></div><div><b>WR chooses</b><strong>Stay vertical</strong></div></section>
  <p>Example · Compare the safety rotation before correcting the route.</p></div>
 </div>
}
function NewSet({open,cancel}:{open:(s:string)=>void;cancel:()=>void}){
 const [chosen,pick]=useState([0,1,2]),[error,fail]=useState(''),[busy,wait]=useState(false);
 return <form className="narrow" onSubmit={async e=>{
  e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));wait(true);
  try{const r=await api({...d,days:Number(d.days),action:'create',looks:chosen});open(r.id)}
  catch(err:any){fail(err.message);wait(false)}
 }}>
 <div className="between"><h1>New read check</h1><button type="button" onClick={cancel}>Cancel</button></div>
 <div className="card form">
 <label>Set name · staff only<input required name="title" maxLength={90} defaultValue="Pass game · Read check"/></label>
 <div className="fields"><label>QB alias<input required maxLength={60} name="q" placeholder="QB 1"/></label><label>WR alias<input required maxLength={60} name="w" placeholder="WR 2"/></label></div>
 <h2>Choose reps</h2><p>Use these teaching looks for a first session. To assign your own film, choose Connect Mac in the team room.</p>
 {looks.map((n,i)=><label key={i} className="look"><input type="checkbox" checked={chosen.includes(i)} onChange={e=>pick(e.target.checked?[...chosen,i]:chosen.filter(v=>v!==i))}/><span><strong>{n}</strong><small>{prompts[i]}</small></span></label>)}
 <details><summary>Check the staff rule</summary><p>On this tag, field #2 bends if the post stays open and stays vertical if it closes. Read both safeties at +14. A carrying Mike takes away the bend, with a free back underneath. Work the next read if the apex carries the vertical against a closed post. The public game clip carries no assignment grade.</p></details>
 <label>Player links expire<select name="days" defaultValue="7"><option value="1">After 24 hours</option><option value="7">After 7 days</option><option value="14">After 14 days</option></select></label>
 {error&&<p role="alert">{error}</p>}
 <button type="submit" disabled={!chosen.length||busy} className="main">{busy?'Creating…':'Create player links'}</button>
 </div>
 </form>
}
function Result({s,i,run}:{s:Assignment;i:number;run:(d:any)=>Promise<void>}){
 const p=s.reps![i],it=s.items![i],g=it.g;
 const [view,set]=useState('both'),[busy,wait]=useState(false),[saved,ok]=useState(false);
 const make=(m:Rep['spots'],t:string,color:string)=>m?.map(pin=>({pin,label:t,color}))||[];
 const marks=view==='staff'?make(p.keys,'D','yellow'):[...view==='w'?[]:make(it.q.pins,'Q','cyan'),...view==='q'?[]:make(it.w.pins,'W','lime')];
 return <section className="result">
 <div className="between"><h2>{p.name}</h2><span className="badge">{p.rep==='ok'?'Staff key':'Discussion'}</span></div>
 <h1>{g.head}</h1>
 <div className="grades">{[['Agreement',g.agreement],['Assignment',g.assignment],['QB decision',g.decision],['Execution',g.execution]].map(([name,val])=><div key={name}><small>{name}</small><b>{val}</b></div>)}</div>
 <div className="split">
 <div className="pinTop">
 <Evidence review index={i} p={p} access={{id:s.id}} marks={marks}/>
 <div className="segments">{[['both','Compare'],['q','QB marks'],['w','WR marks'],['staff','Staff']].map(([key,name])=><button key={key} className={view===key?'chosen':''} onClick={()=>set(key)}>{name}</button>)}</div>
 <div className="card correction"><span className="eyebrow">NEXT PRACTICE</span><p>{it.fix||(!g.hold||p.rep!=='none'?g.fix:p.drill)}</p>{p.drill&&p.rep!=='none'&&<p>{p.drill}</p>}</div>
 </div>
 <div>
 <div className="card table">
 <table><thead><tr><th>Read</th><th>QB</th><th>WR</th><th>Staff</th></tr></thead><tbody>
 {fields.map(k=><tr key={k} className={g.misses.some((m:any)=>m.k===k)?'miss':''}><th>{captions[k]}</th><td>{it.q[k]}</td><td>{it.w[k]||'—'}</td><td>{p.rep==='ok'?[p.staff[k],...p.alt?.[k]||[]].join(' / '):'—'}</td></tr>)}
 </tbody></table>
 {['q','w'].map(r=>it[r].note?<p key={r}><strong>{roleName(r)}</strong> · {it[r].note}</p>:null)}
 </div>
 <form key={JSON.stringify(s.review?.[i]||{})} className="card form" onChange={()=>ok(false)} onSubmit={async e=>{
  e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));
  wait(true);ok(false);try{await run({action:'review',revision:s.revision,index:i,review:{verify:{q:d.idq||'',w:d.idw||''},execution:{q:d.techq,w:d.techw,note:d.note},fix:d.fix}});ok(true)}catch{}finally{wait(false)}
 }}>
 <h3>Staff review</h3>
 {p.rep==='ok'&&<div className="fields">{['q','w'].map(r=><label key={r}>{roleName(r)} defender<select name={'id'+r} defaultValue={it.verify?.[r]||''} disabled={!it[r].pins.length}><option value="">{!it[r].pins.length?'Missing mark':'Check track ID'}</option><option value="match">Confirmed same</option><option value="different">Different defender</option><option value="hold">Unclear</option></select></label>)}</div>}
 <p className="small">Judge execution from the full rep. This view stops at the decision.</p>
 <div className="fields">{['q','w'].map(r=><label key={r}>{roleName(r)} execution<select name={'tech'+r} defaultValue={it.execution?.[r]||'Pending'}>{['Pending','Clean','Needs work','Unclear'].map(v=><option key={v}>{v}</option>)}</select></label>)}</div>
 <label>Execution note<textarea name="note" maxLength={400} defaultValue={it.execution?.note}/></label>
 <label>Next practice look<textarea name="fix" maxLength={460} defaultValue={it.fix}/></label>
 <button className="main" disabled={busy}>{saved?'Saved':busy?'Saving…':'Save staff review'}</button>
 </form>
 </div></div></section>
}
function Connect({back}:{back:()=>void}){
 const [code,set]=useState(''),[err,fail]=useState(''),[copied,ok]=useState(false);
 return <section className="center card form"><MonitorUp size={34}/><h1>Connect Mac</h1>
 <p>Use a one-time code to upload a new assignment from the Readback Mac app. Only share this code with the staff member who prepares your film.</p>
 <p>In Team room, open an unanswered assignment, choose <b>Sync to cloud</b> and paste this code. The app uploads both muted angles up to the decision, the staff rule and player aliases.</p>
 {code&&<><label>One assignment · valid for 15 minutes<input readOnly value={code} onFocus={e=>e.currentTarget.select()}/></label>
 <button onClick={()=>navigator.clipboard.writeText(code).then(()=>ok(true)).catch(()=>fail('Select the code above and copy it.'))}>{copied?'Copied':'Copy code'}</button></>}
 <button className="main" onClick={()=>api({action:'pair'}).then(d=>{set(d.code);ok(false)}).catch(e=>fail(e.message))}>{code?'Replace code':'Generate code'}</button>
 {err&&<p role="alert">{err}</p>}<button onClick={back}>Back to assignments</button></section>
}
export default function Team({signIn,signOut}:{signIn:string;signOut:string}){
 const [user,login]=useState<string|null|undefined>(),[hash,setHash]=useState(''),[all,sets]=useState<Assignment[]>([]),[s,select]=useState<Assignment>(),[error,fail]=useState(''),[synced,stamp]=useState(0),[index,jump]=useState(0);
 const revision=useRef(0);
 const link=hash.match(/^#(q|w)=([a-f0-9]{64})$/);
 const id=hash.match(/^#set=([0-9a-f-]{36})$/)?.[1];
 const invite=hash.match(/^#join=([a-f0-9]{64})$/)?.[1];
 function nav(tag=''){location.hash=tag||'coach'}
 useEffect(()=>{
  function refresh(){
   let h=location.hash;
   // Direct role links and returning sign-ins skip the film entirely.
   if(!h&&!new URLSearchParams(location.search).has('team')&&!sessionStorage.getItem('coachInvite')){
    location.replace('/demo'+location.search);
    return false
   }
   if(!h&&sessionStorage.getItem('coachInvite')){
    h='#join='+sessionStorage.getItem('coachInvite');
    history.replaceState(null,'',h)
   }
   if(/^#join=[0-9a-f]{64}$/.test(h))sessionStorage.setItem('coachInvite',h.slice(6));else sessionStorage.removeItem('coachInvite');
   setHash(h);select(undefined);revision.current=0;fail('');jump(0);window.scrollTo(0,0)
  }
  if(refresh()===false)return;
  window.addEventListener('hashchange',refresh);
  api({action:'session'}).then(r=>login(r.name)).catch(e=>{login(null);fail(e.message)});
  return ()=>window.removeEventListener('hashchange',refresh)
 },[]);
 useEffect(()=>{
  if(!user||link||invite)return;
  let live=true,busy=false;
  async function poll(){
   if(busy||document.hidden)return;
   busy=true;
   try{
    const r=await api(id?{action:'get',id,since:revision.current}:{action:'list'});
    if(!live)return;
    if(!id)sets(r.sets);
    else if(!r.unchanged&&r.revision>=revision.current){select(r);revision.current=r.revision}
    stamp(Date.now());fail(v=>v.startsWith('Sync paused')?'':v);
   }catch(e:any){if(live){if(e.status===401||e.status===404){select(undefined);sets([]);revision.current=0;if(e.status===401)login(null)}fail('Sync paused · '+e.message)}}
   finally{busy=false}
  }
  poll();const timer=setInterval(poll,4500);document.addEventListener('visibilitychange',poll);
  return ()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',poll)}
 },[hash,user,id]);
 async function run(d:any){
  fail('');
  try{
   const r=await api({...d,id});
   if(d.action==='delete'){nav('');return}
   if(r.id===id&&location.hash==='#set='+id&&r.revision>=revision.current){revision.current=r.revision;select(r)}
  }catch(e:any){fail(e.message);throw e}
 }
 const act=(action:string,confirmMsg?:string)=>{if(!confirmMsg||confirm(confirmMsg))run({action}).catch(()=>{})};
 const logo=<span className="brand"><img src="/favicon.svg" width="35" height="35" alt=""/>Readback</span>;
 const bar=<header><div>{logo}{link?<span className="sub">Player check</span>:user?<><button className="nav" onClick={()=>{sessionStorage.removeItem('coachInvite');nav('')}}>Assignments</button><div className="end"><span>{user}</span><a href={signOut} target="_top">Sign out</a></div></>:<a className="sub" href="/demo">Film demo</a>}</div></header>;
 if(link)return <>{bar}<main><Athlete key={link[2]} link={{role:link[1],token:link[2]}}/></main></>;
 if(invite)return <>{bar}<main><section className="center card form"><Users size={36}/><h1>Join a coach’s set</h1><p>This invitation grants access to one assignment, its film and player responses. Keep the link private.</p>
 {user?<button className="main" onClick={async()=>{try{const r=await api({action:'claim',token:invite});sessionStorage.removeItem('coachInvite');nav('set='+r.id)}catch(e:any){fail(e.message)}}}>Accept as {user}</button>:<a className="button main" href={signIn} target="_top">Sign in with ChatGPT</a>}
 {error&&<p role="alert">{error}</p>}<button onClick={()=>{sessionStorage.removeItem('coachInvite');nav('coach')}}>Dismiss</button></section></main></>;
 const open=(id:string)=>nav('set='+id);
 function dashboard(){
  const finished=all.filter(complete).length;
  return <>
  <div className="title between"><div><div className="eyebrow">COACH DASHBOARD</div><h1>Assignments</h1></div>
   <div className="toolbar"><a className="button" href="/demo">Film demo</a><button onClick={()=>nav('connect')}><MonitorUp/> Connect Mac</button><button className="main" onClick={()=>nav('new')}><Plus/>New read check</button></div></div>
  {!all.length?<section className="welcome"><div><div className="eyebrow">START A SESSION</div><h2>Two reads.<br/>One decision frame.</h2><p>Choose a practice look or college film, then send the QB and receiver their own links. Both answers return here automatically.</p><button className="bright" onClick={()=>nav('new')}>Create a check</button></div><img src="/look2.svg" alt="Late rotation at the decision"/></section>:
  <><div className="between stats"><strong>{all.length} sets · {finished} complete</strong><span className="meta"><RefreshCw/> {synced?'Auto sync on':'Connecting'}</span></div>
  <div className="list">{all.map(t=><button className="setRow" key={t.id} onClick={()=>open(t.id)}><div><div className="meta">{fmt(t.created)} · {t.count} {t.count===1?'rep':'reps'}{!t.owner?' · shared':''}</div><h3>{t.title}</h3><p>{who(t)}</p></div><span className={'badge '+(complete(t)?'green':'')}>{status(t)}</span></button>)}</div></>}
  <div className="foot"><LockKeyhole/> Only your account and accepted set collaborators can view results. Use player aliases.</div>
  </>
 }
 function detail(t:Assignment){
  return <>
   <div className="title between"><div><div className="eyebrow">{t.count} {t.count===1?'REP':'REPS'} · {status(t)}</div><h1>{t.title}</h1><p>{who(t)}</p></div>
    <div className="meta"><RefreshCw/>{error?'Check connection':'Auto sync on'}</div></div>
   {t.active===0?<p>Upload not finished. Complete it in Readback or delete this draft and retry.</p>:<>
   <div className="roleCards">{(['q','w'] as const).map(r=>{
    const received=t[r==='q'?'qtime':'wtime'],token=t[r==='q'?'qlink':'wlink'];
    return <div className="card" key={r}><div className="between"><span className="eyebrow">{roleName(r)} · {r==='q'?'Quarterback':'Receiver'}</span><span className="meta">{received?<><Check/>Locked</>:available(t)?'Open':'Closed'}</span></div>
    <h2>{t[r]}</h2>{received?<p>Received {fmt(received)}</p>:available(t)&&token?<Share url={roleLink(r,token)} label={roleName(r)}/>:<p>Ask the owner to replace the links.</p>}</div>
   })}</div>
   {!complete(t)&&<div className="foot"><Smartphone/>Anyone with a player link can submit once for that role. Send them separately. {available(t)?'Expires '+fmt(t.expires)+'.':''}</div>}
   </>}
   <details className="access card"><summary>{t.owner?'Coach sharing & access':'Shared access'}</summary>
   {t.owner?<>
    {t.active!==0&&<>
    <p>Invite one other coach to see this set, send the player links and review results. The invitation is single-use and expires after 24 hours.</p>
    <div className="toolbar">{t.shared?<strong>Coach connected</strong>:t.invite&&t.inviteUntil!>Date.now()?<Share url={roleLink('join',t.invite)} label="coach"/>:<button onClick={()=>act('invite')}>Create coach invite</button>}
    {(t.invite||t.shared)&&<button onClick={()=>act('unshare','Remove this coach or cancel their invitation?')}>Remove access</button>}</div>
    {!complete(t)&&<div className="toolbar"><button onClick={()=>act('rotate','Replace both player links for 7 days? Old links will stop working. Locked responses stay locked.')}>Replace player links</button>{available(t)&&<button onClick={()=>act('close','Stop new responses?')}>Close player links</button>}</div>}
    </>}
    <button className="danger" onClick={()=>act('delete','Permanently delete this cloud set, its film and responses?')}>Delete cloud set</button></>:<p>You have access to this assignment only. Its owner manages sharing.</p>}
   </details>
   {t.items?<><div className="toolbar reps">{t.reps!.map((r,j)=><button key={r.id} className={index===j?'main':''} onClick={()=>jump(j)}>{j+1} · {r.name}</button>)}</div>
   <Result key={id+'-'+index} s={t} i={index} run={run}/></>:t.active!==0?<div className="card empty"><ClipboardCheck/><h2>Waiting for both reads</h2><p>Answers stay hidden until both players submit. Leave this page open to watch it update or come back later.</p></div>:null}
  </>
 }
 return <>{bar}<main>{error&&<p role="alert">{error}</p>}
 {user===undefined?<div className="entryBlank" aria-label="Opening Readback"/>:!user?<Welcome signIn={signIn}/>:hash==='#new'?<NewSet open={open} cancel={()=>nav('')}/>:hash==='#connect'?<Connect back={()=>nav('')}/>:id?s?detail(s):<p>{error?'Return to Assignments to check your access.':'Opening assignment…'}</p>:dashboard()}</main></>
}
