import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {getChatGPTUser} from '../../chatgpt-auth';
import C from '../../../lib/grade';
import {build} from '../../../lib/plays';
import {setupSchema,repSchema,evaluation,common,fields,type Rep,type Answer} from '../../../lib/protocol';
export const dynamic='force-dynamic';
const random=()=>crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
const day=86400000;
const secret=z.string().regex(/^[0-9a-f]{64}$/);
const role=z.enum(['q','w']);
const error=(message:string,status=400)=>new Response(JSON.stringify({error:message}),{status,headers:{'content-type':'application/json','Cache-Control':'private, no-store'}});
const reply=(obj:unknown)=>Response.json(obj,{headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
const db=()=>env.DB!;
const sql=(s:string,...params:any[])=>db().prepare(s).bind(...params);
const now=()=>Date.now();
const missing=()=>error('This link has expired, was replaced or is closed. Ask the coach for a new link.',410);
type Row=Record<string,any>;
const coachFields='id,owner,partner,title,q,w,created,expires,active,qtime,wtime,revision,json_array_length(details) AS count';
const summary=(row:Row,uid:string)=>({id:row.id,title:row.title,q:row.q,w:row.w,created:row.created,expires:row.expires,active:row.active,revision:row.revision,owner:uid===row.owner,shared:!!row.partner,qtime:row.qtime,wtime:row.wtime,count:row.count});
function details(row:Row,uid:string){
 const reps:Rep[]=JSON.parse(row.details);
 const reviews=JSON.parse(row.review||'[]');
 const owner=row.owner===uid;
 const visible=!!(row.qtime&&row.wtime);
 const items=visible?reps.map((p,i)=>{
  const it={q:JSON.parse(row.qanswers)[i],w:JSON.parse(row.wanswers)[i],...reviews[i]};
  return {...it,g:C.grade(p,it)}
 }):null;
 return {...summary(row,uid),count:reps.length,reps,items,
  qlink:row.qtime?null:row.qlink,wlink:row.wtime?null:row.wlink,
  ...(owner?{invite:row.invite,inviteUntil:row.inviteUntil}:{}),review:reviews};
}
const findCoach=(id:string,uid:string)=>sql('SELECT * FROM assignments WHERE id=? AND (owner=? OR partner=?)',id,uid,uid).first<Row>();
const findPlayer=(t:string,r:string)=>sql(`SELECT * FROM assignments WHERE ${r}link=? AND expires>? AND active=1`,t,now()).first<Row>();
function tasks(reps:Rep[],r:string){
 return reps.map((p:Rep)=>({
  id:p.id,tag:p.tag,ask:p.ask,width:p.width,height:p.height,board:p.board,sample:p.sample,two:p.two,angle:p.angle,
  snap:p.snap,cut:p.cut,scale:p.scale,sync:p.sync,credit:p.credit,spots:p.spots,
  options:Object.fromEntries((r==='q'?fields:common).map(k=>[k,p.options[k]]))
 }))
}
function checked(raw:unknown,reps:Rep[],r:string){
 const a=z.array(evaluation).length(reps.length).parse(raw);
 return a.map((answer,i)=>{
  const p=reps[i];if(p.id!==answer.play||(!answer.pins.length&&answer.blocked!==true))throw new Error('play');
  const ans:Answer={play:p.id,pins:answer.pins.map(m=>{
   const found=p.spots.find(x=>m.i!=null&&x.i===m.i&&Math.hypot(m.x-x.x,m.y-x.y)<.08);
   return {x:m.x,y:m.y,i:found?m.i:null}
  }),note:answer.note};
  for(const k of r==='q'?fields:common){
   const value=(answer as any)[k];if(!p.options[k]?.includes(value))throw new Error('answer');
   ans[k]=value
  }
  return ans
 })
}
async function add(uid:string,d:any,reps:Rep[],mac=false){
 const input=setupSchema.parse(d);
 if(input.q.toLowerCase()===input.w.toLowerCase())return error('Enter different player names or aliases.');
 const count=await sql('SELECT count(*) n FROM assignments WHERE owner=?',uid).first<{n:number}>();
 if((count?.n||0)>=100)return error('Remove an older set before creating another.');
 const id=crypto.randomUUID(),key=mac?random():null;
 const created=now();
 const stmt=sql(`INSERT INTO assignments(id,owner,title,q,w,qlink,wlink,details,created,expires,active,mac) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
 id,uid,input.title,input.q,input.w,random(),random(),JSON.stringify(reps),created,created+input.days*day,mac?0:1,key);
 if(mac){
  const code=secret.parse(d.code);
  const [result]=await db().batch([
   sql('DELETE FROM pairing WHERE owner=? AND code=? AND expiry>?',uid,code,created),
   sql(`INSERT INTO assignments(id,owner,title,q,w,qlink,wlink,details,created,expires,active,mac) SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE changes()=1`,
    id,uid,input.title,input.q,input.w,random(),random(),JSON.stringify(reps),created,created+input.days*day,0,key)
  ]);
  if(!result.meta.changes||!(await findCoach(id,uid)))return error('Generate a new code in your coach dashboard.',403);
 }else await stmt.run();
 return reply({id,mac:key})
}
function filmKey(row:Row,n:number,c:number){return 'plays/'+row.id+'/'+n+'-'+c+'.mp4'}
function hasMovie(p:Rep,c:number){return p&&p.board==null&&!p.sample&&(c===0||p.two)}
async function movie(d:any,viewer:string){
 const c=z.number().int().min(0).max(1).parse(d.camera);
 const n=z.number().int().min(0).max(11).parse(d.index);
 const r=d.token?role.parse(d.role):null;
 const row=r?await findPlayer(secret.parse(d.token),r):viewer?await findCoach(z.string().uuid().parse(d.id),viewer):null;
 if(!row||row.active===0||(r&&row[r+'time']))return missing();
 const p=JSON.parse(row.details)[n];
 if(!hasMovie(p,c))return error('View unavailable.',404);
 const obj=await env.BUCKET!.get(filmKey(row,n,c));
 if(!obj)return error('View unavailable.',404);
 return new Response(obj.body,{headers:{'content-type':'video/mp4','content-length':String(obj.size),'cache-control':'private, no-store','x-content-type-options':'nosniff'}})
}
async function bridge(d:any){
 if(d.action==='stage'){
  if(JSON.stringify(d).length>950000)return error('Reduce the number of reps or choice labels in this set.');
  const pair=await sql('SELECT owner FROM pairing WHERE code=? AND expiry>?',secret.parse(d.code),now()).first<Row>();
  if(!pair)return error('That connection code has expired or was used.',403);
  const reps=z.array(repSchema).min(1).max(12).parse(d.reps);
  for(const p of reps){
   if(p.cut<=p.snap||fields.some(k=>!p.options[k]?.length)||p.two&&(!p.scale||p.sync==null))return error('Check the decision clocks and options.');
   if(p.sample)p.rep='none'
  }
  return add(pair.owner,d,reps,true)
 }
 const row=await sql('SELECT * FROM assignments WHERE id=? AND mac=?',z.string().uuid().parse(d.id),secret.parse(d.mac)).first<Row>();
 if(!row)return error('This set is disconnected.',403);
 if(d.action==='sync'){
  const ready=!!row.qtime&&!!row.wtime;
  return reply({active:row.active===1&&row.expires<=now()?-1:row.active,qtime:row.qtime,wtime:row.wtime,q:ready?JSON.parse(row.qanswers):null,w:ready?JSON.parse(row.wanswers):null,review:ready?JSON.parse(row.review||'[]'):[]})
 }
 if(d.action==='finish'&&row.active===1)return reply({ok:true});
 if(row.active!==0||row.created+30*60000<now())return error('Create a new draft.');
 const reps:Rep[]=JSON.parse(row.details);
 if(d.action==='finish'){
  for(let n=0;n<reps.length;n++)for(let c=0;c<2;c++)if(hasMovie(reps[n],c)&&!await env.BUCKET!.head(filmKey(row,n,c)))return error('A camera upload is incomplete.');
  await sql('UPDATE assignments SET active=1, revision=revision+1 WHERE id=? AND active=0',row.id).run();return reply({ok:true})
 }
 const i=z.number().int().min(0).max(11).parse(d.index),c=z.number().int().min(0).max(1).parse(d.camera);
 if(!hasMovie(reps[i],c))return error('Unknown view.');
 const s=z.string().min(64).max(16000000).parse(d.media);
 const decoded=atob(s);
 if(decoded.slice(4,8)!=='ftyp')return error('Invalid camera file.');
 const bytes=new Uint8Array(decoded.length);
 for(let k=0;k<bytes.length;k++)bytes[k]=decoded.charCodeAt(k);
 await env.BUCKET!.put(filmKey(row,i,c),bytes,{httpMetadata:{contentType:'video/mp4'}});
 return reply({ok:true})
}
export async function POST(req:Request){
 try{
  if(!req.headers.get('content-type')?.includes('application/json'))return error('JSON required.',415);
  if(Number(req.headers.get('content-length'))>16500000)return error('Clip too large. Shorten the rep.',413);
  const origin=req.headers.get('origin');
  if(origin&&origin!==new URL(req.url).origin)return error('Use a Readback link.',403);
  const d=await req.json() as any;
  if(!d||typeof d.action!=='string')return error('Missing action.');
  if(['stage','clip','finish','sync'].includes(d.action))return await bridge(d);
  if(d.action==='open'||d.action==='submit'){
   const r=role.parse(d.role),t=secret.parse(d.token),row=await findPlayer(t,r);
   if(!row)return missing();
   if(row[r+'time'])return reply({received:true,role:r,time:row[r+'time']});
   const reps=JSON.parse(row.details);
   if(d.action==='open')return reply({name:row[r],role:r,reps:tasks(reps,r),expires:row.expires});
   let answers;try{answers=checked(d.answers,reps,r)}catch{return error('Complete each field before submitting.')}
   const when=now();
   const write=await sql(`UPDATE assignments SET ${r}answers=?,${r}time=?,revision=revision+1 WHERE ${r}link=? AND ${r}time IS NULL AND active=1 AND expires>?`,
    JSON.stringify(answers),when,t,when).run();
   if(!write.meta.changes)return missing();
   return reply({received:true,role:r,time:when})
  }
  if(d.action==='movie'&&d.token)return await movie(d,'');
  const user=await getChatGPTUser();
  if(d.action==='session')return reply({name:user?.displayName||user?.email||null});
  if(!user)return error('Sign in as a coach to continue.',401);
  const uid=user.userId;
  if(d.action==='movie')return await movie(d,uid);
  if(d.action==='pair'){
   const code=random(),expiry=now()+15*60000;
   await sql('INSERT INTO pairing(owner,code,expiry) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET code=excluded.code,expiry=excluded.expiry',uid,code,expiry).run();
   return reply({code,expiry})
  }
  if(d.action==='claim'){
   const t=secret.parse(d.token);
   const pending=await sql('SELECT id,owner FROM assignments WHERE invite=? AND inviteUntil>?',t,now()).first<Row>();
   if(!pending)return missing();
   if(uid===pending.owner)return error('This is your invitation. Open it with the other coach’s account.');
   const w=await sql('UPDATE assignments SET partner=?,invite=NULL,inviteUntil=NULL,revision=revision+1 WHERE invite=? AND inviteUntil>? AND partner IS NULL',uid,t,now()).run();
   if(!w.meta.changes)return missing();return reply({id:pending.id})
  }
  if(d.action==='list'){
   const list=await sql(`SELECT ${coachFields} FROM assignments WHERE owner=? OR partner=? ORDER BY created DESC LIMIT 180`,uid,uid).all<Row>();
   return reply({sets:list.results.map(r=>summary(r,uid))})
  }
  if(d.action==='create'){
   const looks=z.array(z.number().int().min(0).max(3)).min(1).max(4).parse(d.looks);
   return await add(uid,d,[...new Set(looks)].map(n=>build(n,crypto.randomUUID())))
  }
  const id=z.string().uuid().parse(d.id);
  const row=await findCoach(id,uid);
  if(!row)return error('This set is unavailable to your account.',404);
  if(d.action==='get')return reply(d.since===row.revision?{unchanged:true}:details(row,uid));
  if(d.action==='review'){
   if(!row.qtime||!row.wtime)return error('Wait for both reads.');
   const pick=z.enum(['match','different','hold','']).optional(),tech=z.enum(['Pending','Clean','Needs work','Unclear']);
   const review=z.object({verify:z.object({q:pick,w:pick}),execution:z.object({q:tech,w:tech,note:z.string().max(400)}),fix:z.string().max(460)}).parse(d.review);
   const reviews=JSON.parse(row.review||'[]'),idx=z.number().int().min(0).max(JSON.parse(row.details).length-1).parse(d.index);
   reviews[idx]=review;
   const wr=await sql('UPDATE assignments SET review=?,revision=revision+1 WHERE id=? AND revision=? AND (owner=? OR partner=?)',JSON.stringify(reviews),id,d.revision,uid,uid).run();
   if(!wr.meta.changes)return error('New results arrived. Refresh before saving.',409);
  }else{
   if(row.owner!==uid)return error('Only the set owner can change access.',403);
   if(d.action==='delete'){
    await sql('DELETE FROM assignments WHERE id=? AND owner=?',id,uid).run();
    const media:string[]=[];JSON.parse(row.details).forEach((p:Rep,i:number)=>{for(let c=0;c<2;c++)if(hasMovie(p,c))media.push(filmKey(row,i,c))});
    if(media.length)await env.BUCKET!.delete(media);
    return reply({ok:true})
   }
   if(row.active===0)return error('Finish the upload first.');
   if(d.action==='invite'&&!row.partner)await sql('UPDATE assignments SET invite=?,inviteUntil=?,revision=revision+1 WHERE id=?',random(),now()+day,id).run();
   else if(d.action==='unshare')await sql('UPDATE assignments SET partner=NULL,invite=NULL,inviteUntil=NULL,revision=revision+1 WHERE id=?',id).run();
   else if(d.action==='close')await sql('UPDATE assignments SET active=-1,qlink=NULL,wlink=NULL,revision=revision+1 WHERE id=?',id).run();
   else if(d.action==='rotate')await sql('UPDATE assignments SET active=1,qlink=?,wlink=?,expires=?,revision=revision+1 WHERE id=?',random(),random(),now()+day*7,id).run();
   else return error('Unknown action.')
  }
  const changed=await findCoach(id,uid);return changed?reply(details(changed,uid)):missing()
 }catch(e){
  if(e instanceof z.ZodError||e instanceof SyntaxError)return error('Check this link or the required fields.');
  return error('Could not complete the request. Please retry.',500)
 }
}
