'use client';
import {useState,useRef,useEffect} from 'react';
import {captions,roleName,Rep,Answer} from '../lib/protocol';

export type Action=(d:any)=>Promise<any>;
export async function api(d:any,movie=false):Promise<any>{
 const res=await fetch('/api/read',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d),cache:'no-store'});
 if(res.ok&&movie)return res.blob();
 const result:any=await res.json().catch(()=>({error:'Connection interrupted. Check your signal and retry.'}));
 if(!res.ok||result.error)throw Object.assign(Error(result.error||'Try again shortly.'),{status:res.status});
 return result
}
type Mark=Rep['spots'][number];
const initial=(p:Rep)=>({play:p.id,note:'',pins:[]} as Answer);
const credit=<small className="credit">FOX Sports · <a href="https://www.youtube.com/watch?v=vQ7n7nGcTWE" target="_blank" rel="noreferrer">Michigan vs Northwestern</a> · Cropped, muted and retimed · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a></small>;
export function Evidence({p,marks,onPin,index,access,review=false}:{p:Rep;marks:{pin:Mark;label:string;color:string}[];onPin?:(m:Mark)=>void;index:number;access:any;review?:boolean}){
 const [at,setAt]=useState(true),[other,setOther]=useState(false),[playing,play]=useState(false),[dots,show]=useState(false);
 const [sources,load]=useState<string[]>([]),[error,fail]=useState(''),[attempt,retry]=useState(0);
 const ref=useRef<HTMLVideoElement>(null);
 const board=p.board!=null;
 const camera=other?1:0;
 const stop=other?(p.cut-p.snap)*p.scale!+p.sync!:p.cut;
 useEffect(()=>{
  if(board||p.sample)return;
  let cancelled=false;const objects:string[]=[];
  fail('');load([]);
  (async()=>{
   try{
    for(let i=0;i<(p.two?2:1);i++){
     const blob=await api({...access,action:'movie',index,camera:i},true);
     if(cancelled)return;
     objects.push(URL.createObjectURL(blob));load([...objects])
    }
   }catch(e:any){if(!cancelled)fail(e.message)}
  })();
  return ()=>{cancelled=true;objects.forEach(u=>URL.revokeObjectURL(u))}
 },[index,attempt,p.id]);
 function seek(end:boolean){
  play(false);setAt(end);const video=ref.current;
  if(video){video.pause();if(video.readyState)video.currentTime=end?Math.min(stop,video.duration-.012):0}
 }
 const movie=p.sample?'/look3-'+camera+'.mp4':sources[camera];
 const visible=at&&!other;
 return <div className="evidence">
  <div className="toolbar between"><div className="segments">{board?<><button className={!at?'chosen':''} onClick={()=>seek(false)}>Set</button><button className={at?'chosen':''} onClick={()=>seek(true)}>Decision</button></>:<>
   <button disabled={!movie} onClick={()=>{if(playing)seek(true);else if(ref.current){seek(false);play(true);ref.current.play().catch(()=>seek(true))}}}>{playing?'Freeze':'Replay'}</button>
   <button className={at?'chosen':''} onClick={()=>seek(true)}>Decision</button></>}</div>
   <span className="meta">{board?(at?'FIELD #2  /  +14':'2 × 2'):at?'+'+(p.cut-p.snap).toFixed(2)+' SEC':'TO THE READ'}</span></div>
  <div className={'frame '+(onPin?'touch':'')} style={{aspectRatio:other?'16/9':p.width+'/'+p.height}} onClick={e=>{
   if(!onPin||!visible||(!board&&!ref.current?.readyState))return;
   const b=e.currentTarget.getBoundingClientRect(),x=100*(e.clientX-b.left)/b.width,y=100*(e.clientY-b.top)/b.height;
   const nearest=p.spots.map(s=>({s,d:Math.hypot(s.x-x,(s.y-y)*p.height/p.width)})).sort((a,b)=>a.d-b.d);
   const hit=nearest[0]&&nearest[0].d<3.2&&(!nearest[1]||nearest[1].d-nearest[0].d>.42);
   onPin(hit?nearest[0].s:{i:null,x,y})
  }}>
  {board?<img alt="Four verticals on the left hash" src={at?'/look'+p.board+'.svg':'/set.svg'}/>:movie?<video ref={ref} key={movie+attempt} playsInline muted preload="auto" src={movie} onLoadedMetadata={()=>seek(true)} onEnded={()=>seek(true)} onError={()=>fail('This view could not load. Retry in Safari or Chrome.')}/>:<span>Loading film…</span>}
  {visible&&dots&&p.spots.map((m,k)=><i className="spot" key={k} style={{left:m.x+'%',top:m.y+'%'}}/>)}
  {visible&&marks.map(({pin,label,color},j)=><b key={j} className={'mark '+color} style={{left:pin.x+'%',top:pin.y+'%'}}>{label}</b>)}
  </div>
  {error&&<p role="alert">{error} <button onClick={()=>{fail('');setOther(false);setAt(true);play(false);retry(x=>x+1)}}>Retry</button></p>}
  <div className="toolbar between">
   {p.two?<div className="segments"><button className={!other?'chosen':''} onClick={()=>{seek(true);setOther(false)}}>Main</button>
   <button className={other?'chosen':''} onClick={()=>{seek(true);setOther(true)}}>{p.angle||'Second view'}</button></div>:null}
   {onPin&&p.spots.length>0&&<button className="text" disabled={!visible} onClick={()=>show(!dots)}>{dots?'Hide':'Show'} spots</button>}
   {!review&&<span className="small">{other?'Mark on main view':board?'Teaching diagram':'Finish hidden'}</span>}
  </div>
  {p.sample?credit:p.credit?<small className="credit">{p.credit}</small>:null}
 </div>
}
export function Athlete({link}:{link:{role:string;token:string}}){
 const [packet,set]=useState<any>(),[index,next]=useState(0),[answers,change]=useState<Answer[]>([]),[error,fail]=useState(''),[busy,wait]=useState(false),[received,finish]=useState(0),[attempt,retry]=useState(0);
 const role=roleName(link.role);
 useEffect(()=>{
  let active=true;
  fail('');
  api({action:'open',...link}).then(x=>{if(!active)return;if(x.received){finish(x.time);return}
   set(x);change(x.reps.map(initial))
  }).catch(e=>{if(active)fail(e.message)});
  return ()=>{active=false}
 },[link.token,attempt]);
 if(received)return <div className="center card"><div className="success">✓</div><div className="eyebrow">{role} · SUBMITTED</div><h1>Coach has your read.</h1><p>Saved {new Date(received).toLocaleString()}. Your answers are locked. You can close this tab.</p></div>;
 if(!packet)return <div className="center card"><h2>{error||'Opening your read…'}</h2>{error&&<button onClick={()=>retry(x=>x+1)}>Try again</button>}</div>;
 const a=answers[index],p:Rep=packet.reps[index];
 const update=(changes:any)=>{change(answers.map((v,j)=>j===index?{...v,...changes}:v));fail('')};
 const ready=Object.keys(p.options).every(k=>a[k])&&(a.pins.length||a.blocked);
 async function commit(){
  if(!ready||busy)return;
  if(index+1<answers.length){next(index+1);window.scrollTo(0,0);return}
  wait(true);fail('');
  try{const response=await api({...link,action:'submit',answers});finish(response.time);window.scrollTo(0,0)}
  catch(e:any){fail(e.message+' Your picks are still here.')}finally{wait(false)}
 }
 return <div className="player">
  <div className="between"><strong>{packet.name} · {role}</strong><span className="meta">REP {index+1} OF {answers.length}</span></div>
  <div className="progress">{answers.map((_,i)=><i key={i} className={i<=index?'now':''}/>)}</div>
  <section className="split">
   <div className="pinTop">
    <h2>{p.tag}</h2>
    <Evidence key={p.id} index={index} p={p} access={link} onPin={m=>{
     if(a.pins.some(x=>x.i!=null&&x.i===m.i))return;
     update({pins:a.pins.length===2?[m]:[...a.pins,m],blocked:false})
    }} marks={a.pins.map((pin,j)=>({pin,label:String(j+1),color:'lime'}))}/>
    <div className="between compact"><b>{a.blocked?'Key not visible':a.pins.length?a.pins.length+' marked':'Mark the key'}</b><button className="text" onClick={()=>update({pins:[],blocked:!a.pins.length&&!a.blocked})}>{a.pins.length?'Clear marks':a.blocked?'Undo':'Can’t see key'}</button></div>
    <p className="small">{p.board!=null?'Tap the defender or both safeties at Decision.':'Tap the defender’s feet on the main view at Decision. Mark both if you read a pair.'}</p>
   </div>
   <div className="card form">
    <div className="eyebrow">YOUR READ</div><h2>{p.ask}</h2>
    <div className="fields">{Object.entries(p.options).map(([k,values])=><label key={k}>{captions[k]}<select value={a[k]||''} onChange={e=>update({[k]:e.target.value})}><option value="">Choose…</option>{values.map(t=><option key={t}>{t}</option>)}</select></label>)}</div>
    <label>What changed your read? <span className="small">Optional</span><textarea rows={2} maxLength={320} value={a.note} onChange={e=>update({note:e.target.value})}/></label>
    {!ready&&<p className="small">Choose each answer and mark the key or flag it as hidden.</p>}
    {error&&<p role="alert">{error}</p>}
    <div className="toolbar">{index>0&&<button disabled={busy} onClick={()=>{next(index-1);window.scrollTo(0,0)}}>Back</button>}
    <button className="main grow" disabled={!ready||busy} onClick={commit}>{busy?'Sending…':index<answers.length-1?'Next rep':'Lock and send to coach'}</button></div>
    <small>Only staff can review your answers. Keep this link private.</small>
   </div>
  </section>
 </div>
}
