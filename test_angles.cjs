// Run with `node test_angles.cjs` from the source directory. No network or external JS packages.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const web=f=>fs.readFileSync(path.join(__dirname,'web',f),'utf8');
const html=web('index.html'),js=web('app.js'),films=JSON.parse(html.split('id="pitchData">')[1].split('</script>')[0]);
const pure=js.slice(js.indexOf('const readFields ='),js.indexOf('const pitchOnly='))+
 js.slice(js.indexOf('function mountReel('),js.indexOf('async function reelMedia'));
const {angleRep,readScreen,filmDifference,filmModel,assembleReel}=vm.runInNewContext(pure+'\n;({angleRep,readScreen,filmDifference,filmModel,assembleReel})');
let n=0;
const seen=[],videoReads=[];
const ctx=new Proxy({},{get:(_,k)=>{
 if(k==='measureText')return s=>({width:s.length*11});
 if(k==='fillText')return s=>seen.push(String(s));
 if(k==='drawImage')return (src,...args)=>{
  for(const v of args)assert.ok(Number.isFinite(v));
  const [x,y,w,h]=args;
  assert.ok(x>=0&&x+w<=1280.01&&y>=0&&y+h<=src.height+.01,'camera crop');
  assert.ok(y+h<=720.01||y>=720,'adjacent view');
  videoReads.push(y>=720?1:0)
 };
 return ()=>{}
}});
assert.deepEqual(films.views.map(v=>v.play.study.id),['michigan','wsu','smu']);
assert.equal(new Set([...films.views.map(f=>f.media),films.media]).size,4);
for(const {play,media} of films.views){
 const a=play.study,dual=a.cams.length===2,img={width:1280,height:dual?1440:720};
 assert.ok(a.snap<a.cut&&a.cut<a.throw&&a.throw<a.caught&&a.caught<play.duration);
 assert.equal(Buffer.from(media.slice(0,40),'base64').toString('ascii',4,8),'ftyp');
 const s=angleRep(a,true),model=filmModel(s,play,true,true),R=readScreen(model,play);
 assert.equal(model.grade,'No assignment grade');
 assert.equal(model.first,a.id==='wsu'?'branch':'cue');
 assert.equal(model.shared,a.id==='smu');
 for(const cam of dual?['auto','wide','reverse','split']:['auto']){
  R.state.camera=cam;
  for(let i=0;i<R.duration*24;i++){
   const t=i/24,{k,time}=R.timing(t);
   assert.ok(time>=0&&time<play.duration);
   if(k<5)assert.ok(time<=a.cut);
   if([2,3,4,6].includes(k))assert.equal(time,a.cut);
   seen.length=videoReads.length=0;
   R.draw(ctx,img,t);
   assert.ok(!seen.some(v=>/undefined|NaN|^null$/.test(v)));
   if(k<5)assert.ok(!seen.some(v=>v.includes(a.result)));
   if(k===4)assert.ok(seen.includes(model.q.branch)&&seen.includes(model.w.branch));
   if(time<a.starts)assert.ok(!videoReads.includes(1));
   if(dual&&k===5&&['auto','split'].includes(cam))assert.deepEqual(videoReads,[0,1]);
   n++
  }
  R.state.raw=true;
  for(const t of [0,a.snap,a.cut,a.throw,a.caught,R.clipEnd]){
   assert.equal(R.timing(t).time,t);R.draw(ctx,img,t);n++
  }
  R.state.raw=false
 }
 const options=o=>[...o.map(v=>v[0]),'Unclear'];
 for(const qc of options(a.cues))for(const wc of options(a.cues))for(const qb of options(a.routes))for(const wb of options(a.routes)){
  const test={...s,q:{key:a.key,cue:qc,branch:qb},w:{key:a.key,cue:wc,branch:wb}};
  const diff=(x,y)=>x!==y&&x!=='Unclear'&&y!=='Unclear';
  const result=filmDifference(test);
  assert.equal(result.first,diff(qc,wc)?'cue':diff(qb,wb)?'branch':undefined);
  assert.equal(result.d.state,'hold');
  const paired=readScreen(filmModel(test,play,true,false),play);
  seen.length=0;paired.draw(ctx,img,12.7);
  assert.ok(seen.includes(qb)&&seen.includes(wb));
  assert.ok(!seen.some(v=>/Sample answers|undefined|NaN/.test(v)));
  n++
 }
 const page=assembleReel(model,play,media);
 assert.ok(page.includes(media)&&!page.includes(films.media));
 const script=page.split('<script>').at(-1).split('</script>')[0];
 new vm.Script(script);assert.ok(script.includes('function angleScreen('));
 if(process.argv[2])fs.writeFileSync(path.join(process.argv[2],a.id+'.html'),page)
}
console.log(n+' multi-angle frames and response combinations passed.')
