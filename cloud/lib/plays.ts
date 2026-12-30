import lookup from './answers.json';
import { Rep } from './protocol';
export function build(n:number,id:string):Rep {
 const opts=Object.fromEntries(Object.entries(lookup.fields).map(([k,a])=>[k,[...a.slice(1).filter(s=>s!=='Other'),'Unclear']]));
 if(n===3)return {
  id,name:'Michigan vs Northwestern',tag:'Michigan · #4',ask:'How does the post safety react to #4? Mark the safety, then choose the break.',
  sample:true,width:960,height:540,angle:'Behind QB',snap:.5,cut:1.75,sync:.5,scale:1,two:true,
  options:{...opts,key:['Post safety','Corner','Apex','Unclear'],cue:['Holds depth','Drives downhill','Unclear'],branch:['Cross','Climb','Unclear']},
  spots:[],keys:[],staff:{},wr:null,visible:false,confirmed:false,rep:'none',
  drill:'Compare the safety’s depth on the two views. Change the trigger on the next rep.',
  credit:'FOX Sports · Michigan vs Northwestern · Cropped, muted, retimed · CC BY 3.0 · https://www.youtube.com/watch?v=vQ7n7nGcTWE'
 };
 const spin=n===2;
 const at=(i:number,x:number,y:number)=>({i,x:x*18/9.6,y:(410-y*16.4)/5.45});
 const pair=[at(1,spin?10.2:9.8,spin?6.5:18.6),at(2,spin?26.7:43.8,spin?19.1:18.6)];
 return {id,name:['Mike carries','Mike sits','Late spin'][n],tag:'2×2 · Four verticals · Field #2',ask:'At +14, which defender or pair controls the route? What happens next?',
  width:960,height:545,board:n,snap:0,cut:1,two:false,
  spots:[...pair,at(3,spin?33:38,spin?13.8:6.2),at(4,n===0?30.2:25.6,n===0?14.7:6.1)],
  options:opts,keys:pair,staff:lookup.keys[n],wr:at(7,35.33,14),visible:true,confirmed:true,rep:'ok',
  drill:['Keep the bend. Rehearse coming off it when the Mike carries and the back is free.','Keep the post open and have the Mike sit. Throw the bend on time.','Start split, then close the post. Keep #2 vertical and progress off the carried seam.'][n]};
}
