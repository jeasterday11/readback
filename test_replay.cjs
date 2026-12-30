/* Exercises the exported replay, timing limits and sample/real answer separation.
   Uses built-in Node modules only. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname,'web/index.html'),'utf8');
const film = JSON.parse(html.split('id="pitchData">')[1].split('</script>')[0]);
const js = fs.readFileSync(path.join(__dirname,'web/app.js'),'utf8');
const pure = js.slice(js.indexOf('const readFields ='),js.indexOf('const pitchOnly='))+
             js.slice(js.indexOf('function mountReel('),js.indexOf('async function reelMedia'));
const {readScreen,stopGoRep,filmModel,filmDifference,assembleReel} = vm.runInNewContext(pure+
 '\n;({readScreen,stopGoRep,filmModel,filmDifference,assembleReel})');
let n=0;
const seen=[];
const ctx=new Proxy({}, {get:(obj,name)=>{
 if(name==='measureText')return str=>({width:str.length*12});
 if(name==='createLinearGradient')return ()=>({addColorStop(){}});
 if(name==='fillText')return s=>seen.push(String(s));
 return ()=>{};
}});
const sample = stopGoRep(true), model=filmModel(sample,film.play,true,true);
assert.equal(model.gap,'Corner cushion');
assert.equal(model.q.key,'Corner');
assert.equal(model.w.key,'Corner');
assert.ok(model.diff&&!model.shared&&model.example);
assert.equal(model.grade,'No assignment grade');
const R = readScreen(model,film.play);
assert.equal(R.duration,36);assert.equal(R.count,7);
for(let i=0;i<R.duration*24;i++){
 const t=i/24,{k,time,f}=R.timing(t);
 assert.ok(time>=0&&time<film.play.duration);
 if(k<5)assert.ok(time<=2.5);
 if(k>=2&&k<=4)assert.equal(time,2.5);
 if(k===6)assert.equal(time,2.5);
 seen.length=0;
 R.draw(ctx,{width:1280,height:720},t);
 assert.ok(!seen.some(v=>/undefined|NaN|^null$/.test(v)));
 if(k<5)assert.ok(!seen.some(s=>/touchdown|19-yard|milton/i.test(s)));
 if(k===4)assert.ok(seen.includes('Stop')&&seen.includes('Go'));
 n++;
}
for(const cue of ['Cushion holds','Cushion closes','Unclear']){
 for(const branch of ['Stay vertical','Stop','Unclear']){
  const s=stopGoRep(true);s.w.cue=cue;s.w.branch=branch;
  const diff=filmDifference(s);
  if(cue==='Cushion closes')assert.equal(diff.first,'cue');
  if(cue==='Cushion holds'&&branch==='Stay vertical')assert.equal(diff.first,'branch');
  if(branch==='Unclear')assert.ok(!diff.diff&&!diff.shared);
  assert.equal(diff.d.state,'hold');
  const deck=readScreen(filmModel(s,film.play,true,false),film.play);
  seen.length=0;deck.draw(ctx,{width:1280,height:720},19.5);
  assert.ok(!seen.some(v=>/undefined|NaN|^null$|Sample answers/.test(v)));
  if(branch==='Stop')assert.ok(!seen.includes('Go'));
  if(cue==='Cushion holds'&&branch==='Stop')assert.equal(diff.title,'Both expect the same route.');
  n++
 }
}
const common={pre:'2 high',post:'1 high',key:'Apex',cue:'Carries',branch:'Bend'};
const full={rep:'none',title:'Example staff check',freeze:2.25,q:{...common,note:'Private detail A',pin:[36,49]},w:{...common,note:'Private detail B',branch:'Stay vertical',pin:[65,37]},fix:'Keep the release the same. Change the key.'};
const staffModel=filmModel(full,film.play,false,false);
const rep=readScreen(staffModel,null);
for (const t of [0,4,9,14,18.5,26,32]){
 seen.length=0;rep.draw(ctx,{width:1280,height:720},t);
 assert.ok(!seen.some(v=>/Davis|Milton|UCF|undefined|NaN|Sample answers|19-yard/i.test(v)));
 n++
}
const result=assembleReel(staffModel,null,film.media);
assert.ok(!result.includes('Private detail'));
assert.ok(!result.includes('Sample answers · UCF'));
assert.ok(result.includes(film.media));
new vm.Script(result.split('<script>').at(-1).split('</script>')[0]);
const safe=assembleReel({...staffModel,focus:'text </script><div> escaped'},null,'a');
assert.equal(safe.split('</script>').length,3);
if(process.argv[2]){
 fs.writeFileSync(path.join(process.argv[2],'custom.html'),result);
 fs.writeFileSync(path.join(process.argv[2],'sample.html'),assembleReel(model,film.play,film.media));
}
console.log('Validated '+n+' render frames and read variations, including standalone HTML.');
