// Verify the presenter clock independently of the raw player and locally exported answers.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const web=name=>fs.readFileSync(path.join(__dirname,'web',name),'utf8');
const js=web('app.js'),html=web('index.html');
const data=JSON.parse(html.split('id="pitchData">')[1].split('</script>')[0]);
const {groups,cuts,full}=data.catalog;
const source=js.slice(js.indexOf('const readFields ='),js.indexOf('const pitchOnly='))+
 js.slice(js.indexOf('const publicNotice='),js.indexOf("const shelf=$('videoShelf')"));
const {firstDeck,angleRep,stopGoRep,readScreen,filmModel,studyDeck}=vm.runInNewContext(source+
 '\n;({firstDeck,angleRep,stopGoRep,readScreen,filmModel,studyDeck})');
assert.equal(cuts.length,36);
assert.equal(new Set(cuts.map(c=>c.filename)).size,cuts.length);
assert.equal(full.length,36);
assert.equal(new Set(full.map(g=>g.id)).size,full.length);
for(const g of full)assert.ok(g.game&&/^[\w-]{11}$/.test(g.id));
for(const c of cuts){
 assert.ok(groups[c.key]&&c.ask&&c.at>0&&c.at<c.duration);
 assert.equal(Buffer.from(c.media.slice(0,40),'base64').toString('ascii',4,8),'ftyp')
}
for(const interval of [10,12,15]){
 const classic=firstDeck(data.play,interval);
 const guided=[...data.views,data].map(({play})=>{
  const rep=play.study?angleRep(play.study,true):stopGoRep(true);
  const model=filmModel(rep,play,true,true);
  assert.equal(readScreen(model,play).duration,play.study?22:36);
  return readScreen(model,play,interval)
 });
 const extra=cuts.map((c,i)=>studyDeck(c,groups[c.key],i,cuts.length,interval));
 const decks=[classic,...guided,...extra];
 assert.equal(decks.reduce((n,r)=>n+r.duration,0),70*interval);
 for(const r of decks){
  assert.equal(r.duration,r.count*interval);
  for(let k=0;k<r.count;k++){
   assert.equal(r.stops[k],k*interval);
   for(const t of [k*interval,(k+1)*interval-.001])assert.equal(r.timing(t).k,k)
  }
  for(let frame=0;frame<r.duration*24;frame++){
   const t=frame/24,p=r.timing(t);
   assert.equal(p.k,Math.floor(t/interval));assert.ok(Number.isFinite(p.time)&&p.time>=0&&p.speed>=0)
  }
 }
 cuts.forEach((c,i)=>{
  const r=extra[i];
  assert.equal(c.marks.length,2);assert.ok(c.note&&c.ask);
  for(const pin of c.marks)assert.ok(pin.label&&pin.x>0&&pin.x<480&&pin.y>0&&pin.y<270&&pin.r>0);
  // Slide time can start partway through a clip. The key is always measured in source time.
  const start=c.at-r.timing(0).time;
  assert.equal(r.timing(start-.01).speed,1);
  assert.equal(r.timing(start+.01).held,true);
  assert.equal(r.timing(r.focus).time,c.at);
  assert.equal(r.timing(start+2.99).time,c.at);
  assert.ok(r.timing(interval-.001).time>c.at);
  assert.equal(r.timing(interval-.001).speed,0)
 });
}
console.log('All 70 slides verified at 10, 12 and 15 seconds. Each cut pauses and finishes. Export clocks remain independent.');
