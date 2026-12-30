// Node 24+ from the project root. Only this test bundle uses the in-memory adapters.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { DatabaseSync } from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
const con=new DatabaseSync(':memory:');
for(const f of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort()) con.exec(readFileSync('drizzle/'+f,'utf8'));
const DB={prepare:s=>({bind:(...p)=>({
 first:async()=>con.prepare(s).get(...p),
 all:async()=>({results:con.prepare(s).all(...p)}),
 run:async()=>({meta:con.prepare(s).run(...p)})
})}),batch:async stmts=>{const rs=[];for(const s of stmts)rs.push(await s.run());return rs}};
globalThis.fixture={DB,user:null};
const result=await build({entryPoints:['app/api/read/route.ts'],bundle:true,write:false,format:'esm',platform:'node',plugins:[{
 name:'in-memory-tests',setup(b){
  b.onResolve({filter:/^(cloudflare:workers|.*\/chatgpt-auth)$/},x=>({path:x.path,namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const env=globalThis.fixture;export const getChatGPTUser=async()=>env.user;'}))
 }
}]});
const {POST}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
const call=async (uid,action,body={},status=200)=>{
 globalThis.fixture.user=uid?{userId:uid,displayName:uid}:null;
 const resp=await POST(new Request('https://readback.test/api/read',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,action})}));
 assert.equal(resp.status,status,action+' for '+uid+' got '+resp.status+' expected '+status);
 return resp.json()
};
const setup={q:'Q-1',w:'W-2',looks:[0],title:'Tues'};
const {id}=await call('A','create',setup);
const other=await call('A','create',{...setup,looks:[1,3]});
await call(null,'list',{},401);
await call('B','get',{id},404);
await call('C','get',{id},404);
const invitation=(await call('A','invite',{id})).invite;
await call(null,'claim',{token:invitation},401);
await call('A','claim',{token:invitation},400);
assert.equal((await call('B','claim',{token:invitation})).id,id);
await call('C','claim',{token:invitation},410);
assert.equal((await call('B','list')).sets.length,1);
await call('B','get',{id:other.id},404);
for(const action of ['rotate','invite','unshare','delete','close'])await call('B',action,{id},403);
const s=await call('B','get',{id});
assert.ok(!s.owner&&!s.invite&&!s.mac);
const read=(role)=>({role,token:s[role+'link']});
const qb=await call(null,'open',read('q'));
assert.ok(!qb.reps[0].keys&&!qb.reps[0].staff&&!qb.reps[0].name&&!qb.reps[0].drill);
await call(null,'open',{...read('w'),role:'q'},410);
await call(null,'submit',{...read('q'),answers:[]},400);
const p=s.reps[0],payload={play:p.id,pins:p.keys,...p.staff,note:'Read once'};
await call(null,'submit',{...read('q'),answers:[{...payload,pins:[]}]},400);
await call(null,'submit',{...read('q'),answers:[payload]});
await call(null,'submit',{...read('q'),answers:[{...payload,note:'overwrite'}]});
assert.equal((await call('B','get',{id})).items,null);
await call(null,'submit',{...read('w'),answers:[payload]});
const received=await call('B','get',{id});
assert.equal(received.items[0].q.note,'Read once');
assert.equal(received.items[0].w.action,undefined);
const review={id,index:0,revision:received.revision,review:{fix:'Next rep',execution:{q:'Pending',w:'Pending',note:''},verify:{}}};
await call('B','review',review);
await call('A','review',review,409);
assert.equal((await call('A','get',{id})).items[0].fix,'Next rep');
await call('A','unshare',{id});
await call('B','get',{id},404);
await call('B','review',review,404);
assert.equal((await call('B','list')).sets.length,0);
const state=await call('A','get',{id:other.id});
const old={role:'w',token:state.wlink};
await call('A','close',{id:other.id});
await call(null,'open',old,410);
const fresh=await call('A','rotate',{id:other.id});
await call(null,'open',old,410);
await call(null,'open',{...old,token:fresh.wlink});
con.prepare('UPDATE assignments SET expires=0 WHERE id=?').run(other.id);
await call(null,'open',{...old,token:fresh.wlink},410);
const {code}=await call('A','pair');
const stage=await call(null,'stage',{...setup,code,reps:s.reps});
await call(null,'stage',{...setup,code,reps:s.reps},403);
await call(null,'finish',stage);
await call(null,'finish',stage);
await call(null,'sync',{...stage,mac:'a'.repeat(64)},403);
await call('A','delete',{id:stage.id});
await call(null,'sync',stage,403);
console.log('Passed coach isolation, single use invites, review conflict, redaction, locking, expiry, revocation, pairing and delete.');
