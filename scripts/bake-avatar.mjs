import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";

// Usage: node scripts/bake-avatar.mjs <MakeHuman data directory> <extracted system assets directory>
const [engine,assets]=process.argv.slice(2);
assert.ok(engine&&assets,"Use the MakeHuman data and system asset directories.");
const lines=file=>readFileSync(file,"utf8").split(/\r?\n/);
function obj(file){
 const vertices=[],uv=[],faces=[];
 let group="default";
 for(const line of lines(file)){
  const [kind,...p]=line.trim().split(/\s+/);
  if(kind==="v")vertices.push(p.map(Number));
  if(kind==="vt")uv.push(p.map(Number));
  if(kind==="g")group=p[0];
  if(kind==="f")faces.push({group,points:p.map(w=>w.split("/").slice(0,2).map(x=>+x-1))});
 }
 return {vertices,uv,faces};
}
const base=obj(join(engine,"3dobjs/base.obj"));
const rig=JSON.parse(readFileSync(join(engine,"rigs/default.mhskel"),"utf8"));
const weights=JSON.parse(readFileSync(join(engine,"rigs/default_weights.mhw"),"utf8")).weights;
const female=base.vertices.map(p=>p.slice());
for(const ancestry of ["asian","african","caucasian"]){
 for(const line of lines(join(engine,"targets/macrodetails",ancestry+"-female-young.target"))){
  if(!/^\d/.test(line))continue;
  const [index,...delta]=line.split(/\s+/).map(Number);
  delta.forEach((value,axis)=>female[index][axis]+=value/3);
 }
}
const mean=(values)=>values[0].map((_,i)=>values.reduce((sum,p)=>sum+p[i],0)/values.length);
const arm=Array.from({length:female.length},()=>[0,0,0,0]);
for(const [bone,vertices] of Object.entries(weights)){
 const side=bone.slice(-2);
 if(side!==".L"&&side!==".R")continue;
 const ancestry=[];
 for(let current=bone;current;current=rig.bones[current]?.parent)ancestry.push(current);
 if(!ancestry.includes("upperarm01"+side))continue;
 const offset=side===".L"?0:2;
 for(const [index,amount] of vertices){
  arm[index][offset]+=amount;
  if(ancestry.includes("lowerarm01"+side))arm[index][offset+1]+=amount;
 }
}
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const smooth=t=>{const x=clamp(t,0,1);return x*x*(3-2*x);};
function pivotRotate(p,pivot,axis,angle){
 const a=axis===0?1:0,b=axis===0?2:1;
 const sin=Math.sin(angle),cos=Math.cos(angle);
 const x=p[a]-pivot[a],y=p[b]-pivot[b];
 const out=p.slice();
 out[a]=pivot[a]+cos*x-sin*y;
 out[b]=pivot[b]+sin*x+cos*y;
 return out;
}
const arms=[["L",-1],["R",1]].map(([side,sign])=>{
 const from=bone=>mean(rig.joints[rig.bones[bone+"."+side].head].map(i=>female[i]));
 const shoulder=from("upperarm01"),elbow=from("lowerarm01");
 const rotation=sign*.465;
 return {shoulder,elbow:pivotRotate(elbow,shoulder,2,rotation),rotation};
});
function pose(point,weights){
 let result=point.slice();
 for(const [index,transform] of arms.entries()){
  const [amount,lower]=weights.slice(index*2,index*2+2);
  if(amount<.0001)continue;
  const up=pivotRotate(point,transform.shoulder,2,transform.rotation);
  const down=pivotRotate(up,transform.elbow,0,.42);
  const applied=up.map((x,i)=>mix(x,down[i],clamp(lower/amount,0,1)));
  result=result.map((x,i)=>x+(applied[i]-point[i])*amount);
 }
 // Bring the relaxed stance in at the ankles, leaving the pelvis aligned.
 const stance=smooth((-point[1]-.5)/7);
 result[0]-=Math.sign(result[0])*.93*stance;
 return result;
}
const bodyPos=female.map((p,i)=>pose(p,arm[i]));

function proxy(name,object){
 const file=join(assets,name);
 const data=obj(file+".obj"),mapping=[],remove=new Set();
 const scale=[1,1,1];
 let read="";
 for(const line of lines(file+".mhclo")){
  const value=line.trim();
  if(!value||value.startsWith("#"))continue;
  const words=value.split(/\s+/);
  const key=words[0];
  if(/^[xyz]_scale$/.test(key)){
   const axis="xyz".indexOf(key[0]);
   scale[axis]=Math.abs(female[+words[1]][axis]-female[+words[2]][axis])/(+words[3]);
  }else if(key==="verts")read="verts";
  else if(key==="delete_verts")read="delete";
  else if(/^\d/.test(key)&&read==="verts")mapping.push(words.map(Number));
  else if(/^\d/.test(key)&&read==="delete"){
   let previous;
   for(let i=0;i<words.length;i++){
    if(words[i]==="-"){
     const end=Number(words[++i]);
     for(let j=previous+1;j<=end;j++)remove.add(j);
     previous=end;
    }else if(/^\d+$/.test(words[i])){
     previous=+words[i];remove.add(previous);
    }
   }
  }else if(key==="weights")read="";
 }
 assert.equal(mapping.length,data.vertices.length,name+" vertex mapping");
 const influences=[];
 const positions=mapping.map((entry,i)=>{
  if(entry.length===1){influences.push(arm[entry[0]]);return bodyPos[entry[0]];}
  const ids=entry.slice(0,3),weights=entry.slice(3,6),local=entry.slice(6,9);
  const blend=(source,axis)=>ids.reduce((acc,id,k)=>acc+source[id][axis]*weights[k],0);
  const bone=arm[0].map((_,axis)=>blend(arm,axis));
  influences.push(bone);
  const point=local.map((delta,axis)=>blend(female,axis)+delta*scale[axis]);
  return pose(point,bone);
 });
 return {name:object,data,positions,influences,remove};
}

const outfit=proxy("clothes/female_casualsuit01/female_casualsuit01","outfit");
const hair=proxy("hair/ponytail01/ponytail01","hair");
const eyes=proxy("eyes/high-poly/high-poly","eyes");
const shoes=proxy("clothes/shoes01/shoes01","shoes");
const ground=Math.min(...shoes.positions.map(p=>p[1]));
const crown=Math.max(...base.faces.filter(f=>f.group==="body").flatMap(f=>f.points.map(([i])=>bodyPos[i][1])));
const unit=165/(crown-ground);
const y=p=>(p[1]-ground)*unit;
const normalized=p=>[p[0]*unit,y(p),(p[2]-.10)*unit];
const bodyFaces=base.faces.filter(f=>f.group==="body");
const hidden=f=>f.points.filter(([v])=>outfit.remove.has(v)||shoes.remove.has(v)).length>=Math.max(3,f.points.length-1);
const skin={data:base,positions:bodyPos,influences:arm};
const sections=[.265,.375,.457].map(fraction=>{
 const level=165*(1-fraction);
 const pts=[];
 for(const face of base.faces){
  if(face.group!=="body")continue;
  face.points.forEach(([i],j)=>{
   const [k]=face.points[(j+1)%face.points.length];
   if(Math.max(arm[i][0]+arm[i][2],arm[k][0]+arm[k][2])>.25) return;
   const a=normalized(bodyPos[i]),b=normalized(bodyPos[k]);
   if((a[1]<level)===(b[1]<level))return;
   const t=(level-a[1])/(b[1]-a[1]);
   pts.push([mix(a[0],b[0],t),mix(a[2],b[2],t)]);
  });
 }
 assert.ok(pts.length>8);
 const width=Math.max(...pts.map(p=>Math.abs(p[0])));
 const front=Math.max(...pts.map(p=>p[1])),back=Math.min(...pts.map(p=>p[1]));
 const depth=(front-back)/2;
 return [fraction,width,depth,(front+back)/2];
});

function compact(part,faces){
 const ids=new Map(),vertices=[],uv=[],mobility=[],weld=[],facesOut=[];
 for(const {points} of faces){
  const face=points.map(([i,t])=>{
   const id=i+"/"+t;
   if(ids.has(id))return ids.get(id);
   const key=ids.size;
   ids.set(id,key);
   const [x,y,z]=normalized(part.positions[i]);
   vertices.push(...[x,y,z].map(a=>Math.round(a*100)));
   uv.push(...(part.data.uv[t]||[0,0]).map(a=>Math.round(a*65535)));
   const a=part.influences[i];
   mobility.push(Math.round(clamp(a[0]+a[2],0,1)*255));
   weld.push(i);
   return key;
  });
  for(let i=1;i<face.length-1;i++)facesOut.push(face[0],face[i],face[i+1]);
 }
 return {vertices,uv,mobility,weld,faces:facesOut};
}

// Separate top from jeans by connected components, retaining the source seams.
function clothingParts(part){
 const adjacent=Array.from({length:part.positions.length},()=>[]);
 for(const {points} of part.data.faces){
  for(let i=1;i<points.length;i++){const [a]=points[0],[b]=points[i];adjacent[a].push(b);adjacent[b].push(a);}
 }
 const tops=new Set(),visited=new Set();
 adjacent.forEach((_,start)=>{
  if(visited.has(start))return;
  const queue=[start];visited.add(start);
  for(let i=0;i<queue.length;i++)for(const j of adjacent[queue[i]])if(!visited.has(j)){visited.add(j);queue.push(j);}
  if(queue.some(i=>y(part.positions[i])>110))queue.forEach(i=>tops.add(i));
 });
 return [part.data.faces.filter(f=>tops.has(f.points[0][0])),part.data.faces.filter(f=>!tops.has(f.points[0][0]))];
}
const [top,jeans]=clothingParts(outfit);
assert.ok(top.length>100&&jeans.length>100);
const posedJoint=(name,end="head")=>{
 const points=rig.joints[rig.bones[name][end]];
 const raw=mean(points.map(i=>female[i]));
 return normalized(pose(raw,name.endsWith(".L")?[1,1,0,0]:[0,0,0,0])).map(v=>Math.round(v*100)/100);
};
const landmarks={
 wrist:posedJoint("wrist.L"),
 palm:posedJoint("wrist.L","tail"),
 ringRoot:posedJoint("finger4-1.L"),
 ringJoint:posedJoint("finger4-2.L"),
 neck:posedJoint("neck03"),
 ear:[7.70,150.16,3.61]
};
const baked={sections,landmarks,parts:{
 skin:compact(skin,bodyFaces.filter(f=>!hidden(f))),
 covered:compact(skin,bodyFaces.filter(hidden)),
 top:compact(outfit,top),
 jeans:compact(outfit,jeans),
 hair:compact(hair,hair.data.faces),
 eyes:compact(eyes,eyes.data.faces.filter(face=>!face.points.every(([,i])=>{
  const [u,v]=eyes.data.uv[i]||[0,0];
  return Math.hypot(u-.937,v-.064)<.108;
 }))),
 shoes:compact(shoes,shoes.data.faces)
}};
mkdirSync("dist/assets/avatar",{recursive:true});
writeFileSync("dist/assets/avatar/fitting-avatar.json",JSON.stringify(baked));
console.log({sections,counts:Object.fromEntries(Object.entries(baked.parts).map(([k,v])=>[k,v.vertices.length/3]))});
