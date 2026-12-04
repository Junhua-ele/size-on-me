import * as T from "./vendor/three/three.module.min.js";
import {anchors} from "./model.mjs";
import {torsoSections} from "./figure.mjs";
import {fittingAvatar,weldNormals} from "./fitting-avatar.mjs";
import {avatarContact} from "./crossbody-fit.mjs";

const tau=Math.PI*2;
const metals=[0xe6b95e,0xd3896a,0xc2c9cb];
const v=(x,y,z)=>new T.Vector3(x,y,z);
const front=v(0,0,1);
const clamp=T.MathUtils.clamp;
const mix=T.MathUtils.lerp;
const metal=i=>new T.MeshStandardMaterial({color:metals[i],metalness:.54,roughness:.3});
function mesh(group,geometry,material,position){
 const piece=new T.Mesh(geometry,material);
 if(position)piece.position.copy(position);
 group.add(piece);return piece;
}
function bead(group,point,radius,paint,scale){
 const piece=mesh(group,new T.SphereGeometry(radius,16,10),paint,point);
 if(scale)piece.scale.set(...scale);
 return piece;
}
function tube(group,points,radius,paint,closed=false,linear=false){
 const curve=linear?new T.CurvePath():new T.CatmullRomCurve3(points,closed,"centripetal");
 if(linear){
  for(let i=1;i<points.length;i++)curve.add(new T.LineCurve3(points[i-1],points[i]));
  if(closed)curve.add(new T.LineCurve3(points.at(-1),points[0]));
 }
 return mesh(group,new T.TubeGeometry(curve,Math.max(24,points.length*2),radius,8,closed),paint);
}
function facet(group,point,width,height,depth,paint){
 const g=new T.OctahedronGeometry(1);
 const obj=mesh(group,g,paint,point);
 obj.scale.set(width*.5,height*.5,depth*.5);
 return obj;
}
function chainLength(points){
 let length=points.at(-1).distanceTo(points[0]);
 for(let i=1;i<points.length;i++)length+=points[i].distanceTo(points[i-1]);
 return length;
}
function necklace(group,contact,body,item,index){
 if(!item.length)return;
 const chain=item.length+(item.ext||0);
 if(chain<(body.profile.neck||36))return {notice:"The chain is shorter than the neck circumference."};
 const {H,p,u,landmarks}=body;
 const anchor=H-p.shoulder+8.5*u;
 const centerZ=landmarks.neck.z;
 function route(drop,count=76){
  return Array.from({length:count},(_,i)=>{
   const angle=i/count*tau;
   const nx=Math.sin(angle),nz=Math.cos(angle),forward=Math.max(0,nz);
   const y=anchor-1.25*u*Math.abs(nx)-Math.pow(forward,2.15)*(2*u+drop);
   const origin=v(0,y,centerZ);
   const hit=contact.cast(origin,nx,nz,.32);
   const radial=Number.isFinite(hit)?Math.max(1,hit):(body.profile.neck||36)/tau+.33;
   return origin.addScaledVector(v(nx,0,nz),radial);
  });
 }
 const first=route(0);
 if(chain+.45<chainLength(first))return {notice:"The chain is too short to follow this neckline."};
 let lo=0,hi=Math.min(H*.36,chain*.52);
 const limit=chainLength(route(hi));
 for(let i=0;i<16;i++){
  const mid=(lo+hi)/2;
  if(chainLength(route(mid))<chain)lo=mid;else hi=mid;
 }
 const raw=route((lo+hi)/2);
 const clearancePath=raw.map((point,i)=>{
  const smooth=point.clone().multiplyScalar(.56).addScaledVector(raw[(i+raw.length-1)%raw.length],.22).addScaledVector(raw[(i+1)%raw.length],.22);
  const theta=i/raw.length*tau,dx=Math.sin(theta),dz=Math.cos(theta);
  const origin=v(0,smooth.y,centerZ);
  const clearance=dz>.44?.54:.30;
  const edge=Math.max(...[-.62,0,.62].map(dy=>contact.cast(v(0,origin.y+dy,centerZ),dx,dz,clearance)));
  const length=Math.max(smooth.clone().sub(origin).dot(v(dx,0,dz)),Number.isFinite(edge)?edge:0);
  return origin.addScaledVector(v(dx,0,dz),length);
 });
 // Spread local collision corrections across nearby links so the chain
 // clears the collar without taking sharp turns between mesh slices.
 const knots=clearancePath.map(point=>Math.hypot(point.x,point.z-centerZ));
 const points=clearancePath.map((point,i)=>{
  let r=knots[i];
  for(let step=-5;step<=5;step++){
   const near=(i+knots.length+step)%knots.length;
   r=Math.max(r,knots[near]-Math.abs(step)*.15);
  }
  const theta=i/knots.length*tau;
  return v(Math.sin(theta)*r,point.y,centerZ+Math.cos(theta)*r);
 });
 const paint=metal(index);
 const chainMesh=tube(group,points,.123,paint,true,true);
 chainMesh.name="necklace chain";
 const clasp=points[points.length/2];
 bead(group,clasp,.25,paint,[.8,.6,1.25]);
 if(item.pendant){
  const h=item.pendant;
  const frontPoint=points[0];
  const bail=mesh(group,new T.TorusGeometry(.19,.035,8,24),paint,frontPoint.clone().add(v(0,-.14,.18)));
  bail.rotation.y=.12;
  const point=frontPoint.clone().add(v(0,-h*.53,.31));
  const fabric=contact.cast(v(point.x,point.y,centerZ),0,1,.39);
  if(Number.isFinite(fabric))point.z=Math.max(point.z,centerZ+fabric);
  const form=new T.Shape();
  form.moveTo(0,h*.50);
  form.bezierCurveTo(h*.08,h*.20,h*.29,h*.01,h*.25,-h*.19);
  form.bezierCurveTo(h*.21,-h*.62,-h*.21,-h*.62,-h*.25,-h*.19);
  form.bezierCurveTo(-h*.29,h*.01,-h*.08,h*.20,0,h*.50);
  const thickness=Math.min(.25,h*.11);
  const geo=new T.ExtrudeGeometry(form,{depth:thickness,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:2,curveSegments:12,steps:1});
  const pendant=mesh(group,geo,paint,point);
  pendant.name="necklace pendant";
  if(h>.75)facet(group,point.clone().add(v(0,-h*.12,thickness+.05)),h*.25,h*.28,.13,new T.MeshStandardMaterial({color:0xf4e9d5,roughness:.23,metalness:.28}));
 }
 return {neckDrop:anchor-points[0].y,neckLimited:chain>limit+.45};
}
function earrings(group,body,item,index){
 if(!item.diameter&&!item.length)return;
 const at=body.landmarks.ear.clone();
 const outward=v(.92,0,.39).normalize();
 at.addScaledVector(outward,.22);
 const paint=metal(index);
 bead(group,at,.16,paint,[.85,1,.85]);
 if(item.diameter){
  const r=item.diameter*.5;
  const hoop=mesh(group,new T.TorusGeometry(r,.08,10,72),paint,at.clone().add(v(0,-r,0)).addScaledVector(outward,.07));
  hoop.quaternion.setFromUnitVectors(front,outward);
 }
 if(item.length){
  const end=at.clone().add(v(0,-item.length,0)).addScaledVector(outward,.30);
  const gem=Math.min(.54,Math.max(.18,item.length*.16));
  const drop=end.clone().add(v(0,gem*.52,0));
  if(at.distanceTo(drop)>.08)tube(group,[at,at.clone().lerp(drop,.54),drop],.056,paint);
  facet(group,drop,gem*.9,gem,.17,paint);
 }
}
const perimeter=(a,b)=>Math.PI*(3*(a+b)-Math.sqrt((3*a+b)*(a+3*b)));
function handSection(skin,base,axis,limit,defaultA,defaultB){
 const position=skin.geometry.getAttribute("position");
 const indices=skin.geometry.index.array;
 const normal=front.clone().addScaledVector(axis,-front.dot(axis)).normalize();
 const transverse=new T.Vector3().crossVectors(axis,normal).normalize();
 let a0=Infinity,a1=-Infinity,b0=Infinity,b1=-Infinity,samples=0;
 const delta=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3();
 for(let i=0;i<indices.length;i+=3){
  for(let side=0;side<3;side++){
   x.fromBufferAttribute(position,indices[i+side]).sub(base);
   y.fromBufferAttribute(position,indices[i+(side+1)%3]).sub(base);
   const ax=x.dot(axis),ay=y.dot(axis);
   if((ax<0)===(ay<0)||ax===ay)continue;
   delta.copy(x).lerp(y,ax/(ax-ay));
   if(delta.lengthSq()>limit*limit)continue;
   const a=delta.dot(transverse),b=delta.dot(normal);
   a0=Math.min(a0,a);a1=Math.max(a1,a);b0=Math.min(b0,b);b1=Math.max(b1,b);samples++;
  }
 }
 const center=base.clone();
 if(samples<4)return {axis,normal,transverse,center,a:defaultA,b:defaultB};
 center.addScaledVector(transverse,(a1+a0)/2).addScaledVector(normal,(b1+b0)/2);
 return {axis,normal,transverse,center,a:Math.max(defaultA*.62,(a1-a0)*.5),b:Math.max(defaultB*.62,(b1-b0)*.5)};
}
function adjustSkin(skin,section,circumference,local){
 if(!circumference)return;
 const factor=clamp(circumference/perimeter(section.a,section.b),.55,1.65);
 const pos=skin.geometry.getAttribute("position");
 const point=new T.Vector3(),relative=new T.Vector3();
 const limit=Math.max(section.a,section.b)*1.55;
 for(let i=0;i<pos.count;i++){
  point.fromBufferAttribute(pos,i);
  if(point.x<=0||point.distanceToSquared(section.center)>(local+limit)**2)continue;
  relative.copy(point).sub(section.center);
  const along=relative.dot(section.axis);
  relative.addScaledVector(section.axis,-along);
  const radius=relative.length();
  if(radius>limit||Math.abs(along)>local)continue;
  const influence=(1-clamp(Math.abs(along)/local,0,1))*(1-clamp((radius-limit*.75)/(limit*.25),0,1));
  point.addScaledVector(relative,(factor-1)*influence);
  pos.setXYZ(i,point.x,point.y,point.z);
 }
 skin.geometry.computeVertexNormals();
 weldNormals(skin.geometry,skin.userData.normalSeams);
 pos.needsUpdate=true;
 section.a*=factor;section.b*=factor;
}
function ellipse(section,a,b,offset=new T.Vector3()){
 return Array.from({length:56},(_,i)=>{
  const theta=i/56*tau;
  return section.center.clone().add(offset).addScaledVector(section.transverse,a*Math.cos(theta)).addScaledVector(section.normal,b*Math.sin(theta));
 });
}
function handJewelry(group,kind,section,item,index){
 if(kind==="ring"&&!item.diameter&&!item.face)return;
 if(kind==="bracelet"&&!item.length&&!item.diameter)return;
 const measured=perimeter(section.a,section.b);
 const threshold=Math.max(section.a,section.b);
 const paint=metal(index);
 let shape=section;
 if(item.diameter&&item.diameter*.5+.06<threshold){
  paint.dispose();
  return {notice:kind==="ring"?"The inside diameter is too small for the displayed finger.":"The inside diameter is too small to sit around the displayed wrist."};
 }
 if(kind==="bracelet"&&!item.diameter&&item.length+.1<measured){
  paint.dispose();
  return {notice:"This bracelet is shorter than the displayed wrist circumference."};
 }
 if(item.diameter){
  const r=item.diameter*.5+(kind==="ring"?.074:.095);
  const slack=clamp(r-threshold-.12,0,.6);
  const down=v(0,-1,0).addScaledVector(section.axis,section.axis.y);
  if(down.lengthSq()>.001)down.normalize().multiplyScalar(slack);
  if(kind==="bracelet")shape={...section,center:section.center.clone().add(down)};
  tube(group,ellipse(shape,r,r),kind==="ring"?.075:.115,paint,true);
 }else if(kind==="bracelet"){
  const factor=Math.max(1,(item.length||measured)/measured);
  const spread=Math.max(.08,(factor-1)*Math.min(section.a,section.b)*.72);
  const down=v(0,-1,0).addScaledVector(section.axis,section.axis.y).normalize().multiplyScalar(spread*.67);
  const points=ellipse(section,section.a*factor+.04,section.b*factor+.04,down);
  tube(group,points,.09,paint,true);
  for(let i=0;i<points.length;i+=4)bead(group,points[i],.14,paint,[1,.9,.9]);
 }
 if(kind==="ring"&&item.face){
  const z=Math.max(section.b,(item.diameter||0)*.5)+.16;
  const stone=section.center.clone().addScaledVector(section.normal,z);
  bead(group,stone,1,paint,[item.face*.48,.13,.33]);
  facet(group,stone.clone().addScaledVector(section.normal,.15),item.face*.79,.42,.20,new T.MeshStandardMaterial({color:0xdbebe7,metalness:.30,roughness:.22}));
 }
}
export function jewelryScene(group,{kind,profile,items,allItems}){
 const p=anchors(profile),H=p.height,g=torsoSections(profile,1);
 const handOnly=kind==="bracelet"||kind==="ring";
 const {landmarks}=fittingAvatar(group,{p,H,g,detail:{handOnly,neck:kind==="necklace"?profile.neck:undefined,ear:kind==="earring"?profile.ear:undefined}});
 const body={p,H,u:H/165,landmarks,profile};
 const fits={};
 if(kind==="necklace"){
  const contact=avatarContact(group,H-p.hip,H-p.shoulder+12*body.u,false);
  items.forEach(({item,i})=>{fits[i]=necklace(group,contact,body,item,i);});
  return {group,target:v(0,H-p.shoulder-9*body.u,2),height:58*body.u,yaw:13,fits};
 }
 if(kind==="earring"){
  items.forEach(({item,i})=>earrings(group,body,item,i));
  const drop=Math.max(0,...allItems.map(({item})=>Math.max(item.length||0,item.diameter||0)));
  return {group,target:landmarks.ear.clone().add(v(-2,-Math.max(4,drop*.40),1)),height:(34+Math.max(0,drop-6)*.42)*body.u,yaw:73,fits};
 }
 const skin=group.getObjectByName("skin");
 const wrist=kind==="bracelet";
 const base=wrist?landmarks.wrist.clone().lerp(landmarks.palm,-.38):landmarks.ringRoot.clone().lerp(landmarks.ringJoint,.49);
 const axis=wrist?landmarks.palm.clone().sub(landmarks.wrist).normalize():landmarks.ringJoint.clone().sub(landmarks.ringRoot).normalize();
 const section=handSection(skin,base,axis,wrist?4.6:1.04,wrist?2.15:.75,wrist?1.65:.61);
 adjustSkin(skin,section,wrist?profile.wrist:profile.finger,wrist?3.8:1.1);
 items.forEach(({item,i})=>{fits[i]=handJewelry(group,kind,section,item,i);});
 const target=section.center.clone().lerp(wrist?landmarks.ringRoot:landmarks.palm,wrist?.42:.19);
 return {group,target,height:(wrist?29:17)*body.u,yaw:wrist?47:33,fits};
}
