/* Run with node test_readcheck.cjs. Uses only the pure drill logic in the shipped app. */
const assert=require('node:assert/strict');
const vm=require('node:vm');
const js=require('node:fs').readFileSync(__dirname+'/web/app.js','utf8');
const functions=js.slice(js.indexOf('const readFields ='),js.indexOf('const pitchOnly=',js.indexOf('function readBoard(')));
const {readVerdict,repKey,exampleReads,readBoard,common,checks}=vm.runInNewContext(functions+'\n;({readVerdict,repKey,exampleReads,readBoard,common,checks})');
let n=0;
for(const i of [0,1,2]){
 const staff=repKey(i),q={...staff},w=Object.fromEntries(common.map(k=>[k,staff[k]]));
 const verdict=(qb=q,wr=w,ok='ok',key=staff)=>readVerdict(key,qb,wr,ok);
 assert.equal(verdict().state,'pass');
 assert.equal(verdict(q,w,'miss',null).title,'Scout look missed');
 assert.equal(verdict(q,w,'unclear',null).state,'hold');
 assert.equal(verdict(q,w,'none',null).title,'Discussion only');
 assert.equal(verdict({...q,branch:'Settle'},{...w,branch:'Settle'}).title,'Both chose the wrong branch');
 assert.equal(verdict({...q,action:'Hot answer'}).title,'Route right, QB decision off');
 assert.equal(verdict({...q,key:'Corner'}).misses[0].k,'key');
 assert.equal(verdict(q,{...w,key:'Corner'}).split[0],'key');
 const sample=exampleReads(i);
 assert.equal(verdict(sample.q,sample.w).misses[0].k,['action','branch','post'][i]);
 n+=9;
 for(const which of checks){
  assert.equal(verdict({...q,[which]:'Unclear'}).state,'hold');
  assert.equal(verdict(q,w,'ok',{...staff,[which]:'Other'}).state,'hold');
  n+=2
 }
 for(const t of [0,.5,1,2]){
  const markup=readBoard(i,t,t===2);
  assert.ok(!/NaN|undefined/.test(markup));n++
 }
 assert.ok(readBoard(i,1,false).includes('+14'));n++
}
console.log(n+' coaching checks passed.');
