import * as T from "./vendor/three/three.module.min.js";

const root="/assets/avatar/";
let loaded;
let avatar;
const configs={
 skin:{file:"skin.jpg",roughness:.83},
 eyes:{file:"eyes.jpg",roughness:.38},
 hair:{file:"hair.png",roughness:.73,alphaTest:.36,side:T.DoubleSide},
 top:{color:0xe5ded0,roughness:.93,side:T.DoubleSide},
 jeans:{color:0x6c777a,roughness:.94,side:T.DoubleSide},
 shoes:{color:0x776b60,roughness:.84,side:T.DoubleSide}
};

function preparePart(data){
 const welds=new Map();
 data.weld.forEach((id,index)=>{
  if(!welds.has(id))welds.set(id,[]);
  welds.get(id).push(index);
 });
 return {
  positions:Float32Array.from(data.vertices,val=>val/100),
  uv:new T.Float32BufferAttribute(data.uv.map(v=>v/65535),2),
  index:new T.Uint16BufferAttribute(data.faces,1),
  mobility:Uint8Array.from(data.mobility),
  seams:[...welds.values()].filter(list=>list.length>1)
 };
}
export function loadAvatar(){
 if(loaded)return loaded;
 const loader=new T.TextureLoader();
 loaded=Promise.all([
  fetch(root+"fitting-avatar.json?v=2").then(response=>{
   if(!response.ok)throw new Error("Avatar mesh not available");
   return response.json();
  }),
  ...Object.entries(configs).map(async([key,{file}])=>{
   if(!file)return [key,null];
   const map=await loader.loadAsync(root+file);
   map.colorSpace=T.SRGBColorSpace;
   map.anisotropy=4;
   return [key,map];
  })
 ]).then(([data,...textures])=>{
  avatar={
   sections:data.sections,
   landmarks:data.landmarks,
   parts:Object.entries(data.parts).map(([key,part])=>[key,preparePart(part)]),
   textures:Object.fromEntries(textures)
  };
 }).catch(error=>{loaded=null;throw error;});
 return loaded;
}

const smooth=t=>t*t*(3-2*t);
const clamp=T.MathUtils.clamp;
const mix=T.MathUtils.lerp;
function interpolate(rows,input,curve=x=>x){
 const j=rows.findIndex(a=>a[0]>=input);
 if(j===0)return rows[0].slice(1);
 if(j===-1)return rows.at(-1).slice(1);
 const a=rows[j-1],b=rows[j],t=curve(clamp((input-a[0])/(b[0]-a[0]),0,1));
 return a.slice(1).map((x,i)=>mix(x,b[i+1],t));
}

export function weldNormals(geometry,seams){
 const normals=geometry.getAttribute("normal");
 const result=new T.Vector3();
 for(const group of seams){
  result.set(0,0,0);
  for(const index of group){
   result.x+=normals.getX(index);
   result.y+=normals.getY(index);
   result.z+=normals.getZ(index);
  }
  result.normalize();
  for(const index of group)normals.setXYZ(index,result.x,result.y,result.z);
 }
}

export function fittingAvatar(group,{p,H,g,garments=[],detail={}}){
 if(!avatar)throw new Error("Avatar has not loaded");
 const u=H/165;
 const [chestRef,waistRef,hipRef]=avatar.sections;
 const desired=[g.chest,g.waist,g.hip];
 const shape=avatar.sections.map(([at,w,d,z],i)=>[
  at,clamp(desired[i].width/(w*u),.58,2.45),clamp(desired[i].depth/(d*u),.58,2.45),w,z
 ]);
 const chestY=p.shoulder+(p.waist-p.shoulder)*.47;
 const mapping=[
  [0,0],[.18,p.shoulder],[chestRef[0],chestY],[waistRef[0],p.waist],[hipRef[0],p.hip],
  [.526,p.crotch],[.69,p.knee],[.949,p.ankle],[1,H]
 ];
 const scales=[[.18,1,1,15,chestRef[3]],...shape,[.67,1,1,10,0]];
 const cover=garments.filter(({type})=>type==="inseam"||type==="outseam").map(({item,type})=>(type==="inseam"?p.crotch:p.waist)+item.length);
 const neckRatio=clamp((detail.neck||36)/36,.70,1.37);
 const earRatio=clamp((detail.ear||6)/6,.67,1.50);
 const project=(x,y,z,arm)=>{
  const d=1-y/165;
  const [sx,sz,width,center]=interpolate(scales,d,smooth);
  const armX=x+Math.sign(x)*(sx-1)*width*.86;
  const baseX=mix(x*sx,armX,arm);
  const baseZ=center+(z-center)*mix(sz,1,arm);
  const neckWeight=neckRatio===1?0:smooth(clamp(1-Math.abs(d-.154)/.044,0,1));
  const neckScale=mix(1,neckRatio,neckWeight);
  const [earX,earY,earZ]=avatar.landmarks.ear;
  const earWeight=earRatio===1?0:smooth(clamp(1-Math.hypot((Math.abs(x)-earX)*1.5,(y-earY)*.46,z-earZ)/3.8,0,1));
  return [baseX*u*neckScale,H-interpolate(mapping,d)[0]+(y-earY)*(earRatio-1)*earWeight*u,((baseZ-2)*neckScale+2)*u];
 };
 for(const [key,part] of avatar.parts){
  if(key==="covered"&&!cover.length)continue;
  if(detail.handOnly&&key!=="skin")continue;
  const pos=new Float32Array(part.positions.length);
  for(let i=0;i<part.mobility.length;i++){
   const x=part.positions[i*3],y=part.positions[i*3+1],z=part.positions[i*3+2];
   pos.set(project(x,y,z,part.mobility[i]/255),i*3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.BufferAttribute(pos,3));
  geo.setAttribute("uv",part.uv);
  if(key==="covered"){
   const keep=[];
   const index=part.index.array;
   const lowest=Math.max(...cover);
   for(let j=0;j<index.length;j+=3){
    const a=index[j],b=index[j+1],c=index[j+2];
    const d=H-(pos[a*3+1]+pos[b*3+1]+pos[c*3+1])/3;
    if(d>=Math.max(p.crotch,lowest-.8)&&d<=p.ankle+1.4)keep.push(a,b,c);
   }
   geo.setIndex(keep);
  }else if(detail.handOnly){
   const keep=[],indices=part.index.array;
   for(let j=0;j<indices.length;j+=3){
    const face=[indices[j],indices[j+1],indices[j+2]];
    if(face.every(i=>part.mobility[i]>150&&pos[i*3]>0&&pos[i*3+1]<H-p.waist+3))keep.push(...face);
   }
   geo.setIndex(keep);
  }else geo.setIndex(part.index);
  geo.computeVertexNormals();
  weldNormals(geo,part.seams);
  const setup=key==="covered"?"skin":key;
  const {file,...options}=configs[setup];
  const paint=new T.MeshStandardMaterial({...options,map:avatar.textures[setup]});
  const rendered=new T.Mesh(geo,paint);
  rendered.name=key;
  rendered.userData.armWeight=part.mobility;
  if(key==="skin"||key==="top")rendered.userData.normalSeams=part.seams;
  group.add(rendered);
 }
 const landmarks=Object.fromEntries(Object.entries(avatar.landmarks).map(([key,[x,y,z]])=>[key,new T.Vector3(...project(x,y,z,["ear","neck"].includes(key)?0:1))]));
 return {chestY,center:avatar.sections.map(row=>row[3]*u),landmarks};
}
