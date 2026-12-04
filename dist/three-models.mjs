import * as T from "./vendor/three/three.module.min.js";
import {anchors,bagPosition} from "./model.mjs";
import {torsoSections} from "./figure.mjs";
import {fittingAvatar} from "./fitting-avatar.mjs";
import {jewelryScene} from "./jewelry-3d.mjs";
import {avatarContact,crossbodyFit,moveArmOutsideBags} from "./crossbody-fit.mjs";

const tau = 2*Math.PI;
const palette=[0x315b52,0x9f5138,0x685b83];
const v=(x,y,z)=>new T.Vector3(x,y,z);
const mix=T.MathUtils.lerp;
const clamp=T.MathUtils.clamp;

function material(color,options={}){
 return new T.MeshStandardMaterial({color,roughness:.76,...options});
}
function mesh(group,geometry,paint,position){
 const obj=new T.Mesh(geometry,paint);
 if(position)obj.position.copy(position);
 group.add(obj);
 return obj;
}
function tube(group,points,r,paint,closed=false,smooth=true){
 const curve=smooth?new T.CatmullRomCurve3(points,closed,"centripetal"):new T.CurvePath();
 if(!smooth){
  for(let i=1;i<points.length;i++)curve.add(new T.LineCurve3(points[i-1],points[i]));
  if(closed)curve.add(new T.LineCurve3(points.at(-1),points[0]));
 }
 return mesh(group,new T.TubeGeometry(curve,Math.min(128,points.length*3),r,8,closed),paint);
}

// Sections use downward centimetres from the crown, with front-facing +Z.
function sectionAt(rows,d){
 const index=rows.findIndex(row=>row[0]>=d);
 if(index===0)return rows[0];
 if(index===-1)return rows.at(-1);
 const a=rows[index-1],b=rows[index];
 const t=clamp((d-a[0])/(b[0]-a[0]),0,1);
 return a.map((n,i)=>mix(n,b[i],t));
}
function loft(group,H,rows,paint){
 const positions=[],indices=[],uv=[],sides=36,steps=Math.max(14,rows.length*5);
 for(let j=0;j<=steps;j++){
  const d=mix(rows[0][0],rows.at(-1)[0],j/steps);
  const [,rx,rz,x,z]=sectionAt(rows,d);
  for(let i=0;i<=sides;i++){
   const angle=i/sides*tau;
   positions.push(x+Math.cos(angle)*rx,H-d,z+Math.sin(angle)*rz);
   uv.push(i/sides,j/steps);
   if(j&&i){
    const p=j*(sides+1)+i;
    indices.push(p-1,p-sides-2,p,p-sides-2,p-sides-1,p);
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
 geo.setIndex(indices);
 geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
 geo.computeVertexNormals();
 return mesh(group,geo,paint);
}
function bodyModel(group,profile,garments){
 const p=anchors(profile),H=p.height,g=torsoSections(profile,1),u=H/165;
 const {chestY,center}=fittingAvatar(group,{p,H,g,garments});
 const neckY=p.shoulder-5*u;
 const shoulder=Math.max(g.chest.width*1.12,17*u);
 const torso=[
  [neckY-3*u,5*u,4.1*u,0,2.15*u],
  [neckY,5.6*u,4.5*u,0,2.25*u],
  [p.shoulder,shoulder,Math.max(6.8*u,g.chest.depth*.74),0,center[0]*.58],
  [chestY,g.chest.width,g.chest.depth,0,center[0]],
  [p.waist,g.waist.width,g.waist.depth,0,center[1]],
  [p.hip,g.hip.width,g.hip.depth,0,center[2]],
  [mix(p.hip,p.crotch,.60),g.hip.width*.92,g.hip.depth*.86,0,center[2]*.9],
  [p.crotch-1.1*u,g.hip.width*.65,g.hip.depth*.54,0,center[2]*.85],
  [p.crotch+.5*u,.15,.15,0,center[2]*.8]
 ];
 const shells=new Map();
 for(const name of ["top","jeans"]){
  const source=group.getObjectByName(name).geometry.getAttribute("position");
  for(let i=0;i<source.count;i++){
   const band=Math.round((H-source.getY(i))/2.25);
   if(!shells.has(band))shells.set(band,[]);
   shells.get(band).push([source.getX(i),source.getZ(i)]);
  }
 }
 return {p,H,u,torso,shoulder,g,shells,avatar:group};
}
function frontSurface(body,d,x){
 const [,rx,rz,cx,cz]=sectionAt(body.torso,d);
 const xf=clamp((x-cx)/Math.max(rx,.01),-1,1);
 const guess=rz*Math.sqrt(1-xf*xf);
 let front=cz+guess,back=cz-guess;
 const band=Math.round(d/2.25);
 for(const k of [band-1,band,band+1])for(const [px,pz] of body.shells.get(k)||[]){
  const distance=Math.abs(px-x);
  if(distance>2.6)continue;
  front=Math.max(front,pz-distance*.27);
  back=Math.min(back,pz+distance*.27);
 }
 return {z:(front-back)/2,center:(front+back)/2};
}
function bagOutline(width,height){
 const w=width/2,h=height/2,r=Math.min(width,height)*.115;
 const s=new T.Shape();
 s.moveTo(-w+r,-h);s.lineTo(w-r,-h);s.quadraticCurveTo(w,-h,w,-h+r);s.lineTo(w,h-r);
 s.quadraticCurveTo(w,h,w-r,h);s.lineTo(-w+r,h);s.quadraticCurveTo(-w,h,-w,h-r);
 s.lineTo(-w,-h+r);s.quadraticCurveTo(-w,-h,-w+r,-h);
 return s;
}
function strapPoints(body,from,to,carry,sign){
 const {H,p,shoulder,u}=body;
 const supportX=(carry==="crossbody"?-sign:sign)*shoulder*.78;
 const crown=H-p.shoulder-.5*u;
 const supportSection=frontSurface(body,p.shoulder,supportX);
 const wrapRadius=supportSection.z+1.1*u;
 const points=[];
 for(let i=0;i<=18;i++){
  const t=i/18;
  const x=mix(from.x,supportX,t),y=mix(from.y,crown,t);
  const surface=frontSurface(body,H-y,x);
  const front=surface.center+surface.z+1.12*u;
  const z=i===0?from.z:Math.max(front,mix(from.z,front,Math.min(1,t*4)));
  points.push(v(x,y,z));
 }
 for(let i=1;i<=12;i++){
  const a=i/12*Math.PI;
  points.push(v(supportX,crown+Math.sin(a)*2.0*u,supportSection.center+Math.cos(a)*wrapRadius));
 }
 for(let i=1;i<=22;i++){
  const t=i/22,y=mix(crown,to.y,t);
  const xGuide=mix(supportX,to.x,t);
  const sideClearance=t>.70?Math.sin((t-.70)/.30*Math.PI)*(body.g.hip.width*.25+2*u):0;
  const x=xGuide+sign*sideClearance;
  const surface=frontSurface(body,H-y,x);
  const back=surface.center-surface.z-1.12*u;
  const z=t<.72?back:mix(back,to.z,(t-.72)/.28);
  points.push(v(x,y,z));
 }
 return points;
}
function ribbon(group,points,width,paint,contact){
 const positions=[],indices=[];
 points.forEach((point,i)=>{
  const tangent=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
  const normal=v(point.x*.32,i>15&&i<35?7:0,point.z).normalize();
  const span=tangent.cross(normal).normalize().multiplyScalar(width*.5);
  const left=point.clone().sub(span),right=point.clone().add(span);
  if(contact&&i>0&&i<points.length-1){contact.push(left,.34);contact.push(right,.34);}
  positions.push(...left.toArray(),...right.toArray());
  if(i){const j=i*2;indices.push(j-2,j,j-1,j-1,j,j+1);}
 });
 const geometry=new T.BufferGeometry();
 geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 return mesh(group,geometry,paint);
}
function chainLength(points,closed=false){
 let total=closed?points[0].distanceTo(points.at(-1)):0;
 for(let i=1;i<points.length;i++)total+=points[i].distanceTo(points[i-1]);
 return total;
}

function prepareCrossbody(body,profile,items){
 const usable=items.filter(({item})=>item.width&&item.height&&(item.strap||item.drop));
 if(!usable.length)return;
 const {H,p,u,avatar}=body;
 const height=Math.max(...usable.map(({item})=>item.height));
 const min=H-Math.min(H,p.hip+height+45*u),max=H-p.shoulder+12*u;
 const torso=avatarContact(avatar,min,max,false);
 const collide=()=>avatarContact(avatar,min,max);
 const solve=contact=>new Map(usable.map(({item,i})=>{
  const depth=item.depth||Math.min(item.width*.3,9);
  const initial=bagPosition(profile,item,"crossbody").top??p.hip;
  return [i,crossbodyFit(body,contact,initial,item.width,item.height,depth,item.width*.42,item.strap,torso)];
 }));
 body.contact=collide();
 body.fits=solve(body.contact);
 if(moveArmOutsideBags(body,[...body.fits.values()])>.02){
  body.contact=collide();
  body.fits=solve(body.contact);
  if(moveArmOutsideBags(body,[...body.fits.values()])>.12){
   body.contact=collide();
   body.fits=solve(body.contact);
  }
 }
}

function bag(group,profile,body,item,carry,index,overlay){
 if(!item.width||!item.height)return;
 const {H,p,u}=body;
 const width=item.width,height=item.height,depth=item.depth||Math.min(width*.3,9);
 const sign=1;
 const initial=bagPosition(profile,item,carry).top??p.hip;
 const bagGroup=new T.Group();
 const paint=material(palette[index],{roughness:.49,transparent:overlay,opacity:overlay?.72:1});
 const brass=material(0xb78f58,{metalness:.54,roughness:.28});
 const piping=material(0x48392e,{roughness:.58,side:T.DoubleSide});
 const angle=-.48;
 const hookOffset=width*.42;
 const x=sign*(body.g.hip.width+width*.19);
 function pose(top){
  const surface=frontSurface(body,top+height*.25,x-width*.36);
  const z=surface.z+surface.center+depth*.68+1.15*u;
  const center=v(x,H-top-height*.5,z);
  const rotation=new T.Euler(.02,angle,-.085);
  const hook=a=>v(a,height/2-.55,0).applyEuler(rotation).add(center);
  const hooks=[hook(-hookOffset),hook(hookOffset)];
  return {center,rotation,hooks};
 }
 const fit=body.fits?.get(index);
 let top=initial;
 if(!fit&&item.strap&&carry!=="hand"){
  let lo=p.shoulder+5*u,hi=Math.min(H-height-3,p.hip+34*u);
  if(hi>lo){
   for(let i=0;i<19;i++){
    const mid=(lo+hi)/2;
    const {hooks}=pose(mid);
    const length=chainLength(strapPoints(body,...hooks,carry,sign));
    if(length<item.strap)lo=mid;else hi=mid;
   }
   top=(lo+hi)/2;
  }
 }
 const {center,rotation,hooks}=fit||pose(top);
 bagGroup.position.copy(center);bagGroup.rotation.copy(rotation);group.add(bagGroup);
 const bagBody=new T.ExtrudeGeometry(bagOutline(width,height),{depth,steps:1,bevelEnabled:false,curveSegments:8});
 bagBody.translate(0,0,-depth/2);
 mesh(bagGroup,bagBody,paint);
 const flapHeight=height*.47,flap=new T.ExtrudeGeometry(bagOutline(width*.966,flapHeight),{depth:.35,bevelEnabled:true,bevelSize:.17,bevelThickness:.16,bevelSegments:2,curveSegments:7});
 mesh(bagGroup,flap,paint,v(0,height*.22,depth/2+.11));
 mesh(bagGroup,new T.BoxGeometry(width*.14,height*.12,.56),brass,v(0,height*.055,depth/2+.65));
 for(const sign of [-1,1]){
  const ring=mesh(bagGroup,new T.TorusGeometry(.75,.20,10,22),brass,v(sign*hookOffset,height/2,0));
  ring.rotation.y=Math.PI*.20;
 }
 if(carry==="hand"){
  const hand=v(x-2*u,center.y+height/2+8*u,center.z+.15);
  tube(group,[hooks[0],v(hand.x-4,hand.y-2,hand.z),hand,v(hand.x+4,hand.y-2,hand.z),hooks[1]],.63,piping);
 }else if(fit){
  ribbon(group,fit.path,1.65*u,piping,body.contact);
 }else if(item.drop||item.strap){
  ribbon(group,strapPoints(body,...hooks,carry,sign),1.65*u,piping);
 }
 if(fit)return {top:fit.top,range:fit.range,depthEstimated:!item.depth};
 if(item.strap&&carry!=="hand")return {top,depthEstimated:!item.depth};
}
const fabricBump=(()=>{
 const width=32;
 const data=new Uint8Array(width*width);
 for(let y=0;y<width;y++)for(let x=0;x<width;x++){
  const thread=14*Math.cos(x/width*tau*4)+10*Math.sin(y/width*tau*4);
  data[y*width+x]=Math.round(127+thread+7*Math.sin((x+y)/width*tau*4));
 }
 const texture=new T.DataTexture(data,width,width,T.RedFormat);
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.repeat.set(34,34);
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
 texture.generateMipmaps=true;texture.needsUpdate=true;
 return texture;
})();
function hem(group,garment,pants,index){
 const coords=garment.geometry.getAttribute("position");
 garment.geometry.computeBoundingBox();
 const low=garment.geometry.boundingBox.min.y;
 const finish=material(new T.Color(palette[index]).multiplyScalar(.70),{roughness:.98});
 const loops=pants?[1,-1]:[0];
 for(const leg of loops){
  const points=[];
  const center=new T.Vector3();
  const seen=new Set();
  for(let i=0;i<coords.count;i++){
   if(coords.getY(i)>low+1.25||(leg&&leg*coords.getX(i)<0))continue;
   const point=v(coords.getX(i),coords.getY(i)+.09,coords.getZ(i));
   const key=point.toArray().map(x=>Math.round(x*6)).join(",");
   if(seen.has(key))continue;
   seen.add(key);points.push(point);center.add(point);
  }
  if(points.length<7)continue;
  center.multiplyScalar(1/points.length);
  points.sort((a,b)=>Math.atan2(a.z-center.z,a.x-center.x)-Math.atan2(b.z-center.z,b.x-center.x));
  points.forEach(point=>{point.x=mix(center.x,point.x,1.022);point.z=mix(center.z,point.z,1.022);});
  tube(group,points,.06,finish,true,false);
 }
}

function clearTorso(body,geometry){
 const {H,p,torso}=body;
 const positions=geometry.getAttribute("position");
 body.garmentContact??=avatarContact(body.avatar,0,H-p.waist+4,false);
 for(let i=0;i<positions.count;i++){
  const y=positions.getY(i),d=H-y;
  if(d<p.waist-1.1)continue;
  const [,,,cx,cz]=sectionAt(torso,Math.min(d,p.hip));
  const x=positions.getX(i)-cx,z=positions.getZ(i)-cz,length=Math.hypot(x,z);
  if(length<.1)continue;
  const nx=x/length,nz=z/length;
  const edge=Math.max(...[-.75,0,.75].map(dy=>body.garmentContact.cast(v(cx,y+dy,cz),nx,nz,.70)));
  if(Number.isFinite(edge)&&edge>length)positions.setXYZ(i,cx+nx*edge,y,cz+nz*edge);
 }
 geometry.computeVertexNormals();geometry.computeBoundingSphere();
}

function remapApparel(group,body,template,end,paint,type){
 const {p,H,g,u}=body;
 const geo=template.geometry.clone();
 const pos=geo.getAttribute("position");
 geo.computeBoundingBox();
 const shortest=Math.max(1,geo.boundingBox.min.y);
 const leg=type==="inseam"||type==="outseam";
 const pivot=H-(leg?p.crotch:p.shoulder+15*u);
 const targetHem=H-end;
 const stretch=clamp((pivot-targetHem)/Math.max(3,pivot-shortest),.12,5);
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i);
  if(y>=pivot)continue;
  const newY=pivot-(pivot-y)*stretch;
  const increase=leg?0:clamp(((H-newY)-p.waist)/Math.max(p.hip-p.waist,5)*.26,0,.43);
  const flare=type==="dress"?clamp(((H-newY)-p.hip)*.007,0,.40):0;
  pos.setXYZ(i,pos.getX(i)*(1+increase+flare),newY,(pos.getZ(i)-g.waist.depth*.25)*(1+increase*.45+flare*.9)+g.waist.depth*.25);
 }
 geo.computeVertexNormals();geo.computeBoundingSphere();
 return mesh(group,geo,paint);
}
function garment(group,body,item,type,index,overlay){
 if(!item.length)return;
 const {p,H,torso,g}=body;
 const pants=type==="inseam"||type==="outseam";
 const skirt=type==="skirt";
 const start=pants||skirt?p.waist:p.shoulder;
 const end=Math.min(H+1,(type==="inseam"?p.crotch:start)+item.length);
 if(end<=start)return;
 const paint=material(palette[index],{side:T.DoubleSide,transparent:overlay,opacity:overlay?.68:1,bumpMap:fabricBump,bumpScale:.05,roughness:.92});
 if(!skirt){
  const name=pants?"jeans":"top";
  const template=body.avatar.getObjectByName(name);
  const apparel=remapApparel(group,body,template,end,paint,type);
  if(!pants)clearTorso(body,apparel.geometry);
  if(!overlay)hem(group,apparel,pants,index);
  return;
 }
 const at=[start,...torso.map(row=>row[0]).filter(d=>d>start&&d<end&&d<p.hip),end];
 const rows=at.map(d=>{
  const [,rx,rz,x,z]=sectionAt(torso,Math.min(d,p.hip));
  const flare=clamp((d-p.waist)*.16,0,13);
  return [d,rx+2.7+flare,rz+2.4+flare*.4,x,z];
 });
 const apparel=loft(group,H,rows,paint);
 clearTorso(body,apparel.geometry);
 if(!overlay)hem(group,apparel,false,index);
}
export function modelScene({kind,profile,items,allItems=items,view,carry}){
 const group=new T.Group();
 const full=kind==="bag"||kind==="clothing";
 if(full){
  const garments=kind==="clothing"?items.filter(({item})=>item.length).map(({item})=>({item,type:item.type||view})):[];
  const body=bodyModel(group,profile,garments);
  if(kind==="bag"&&carry==="crossbody")prepareCrossbody(body,profile,allItems);
  if(garments.some(({type})=>type==="top"||type==="dress"))group.getObjectByName("top").visible=false;
  if(garments.some(({type})=>type==="inseam"||type==="outseam"))group.getObjectByName("jeans").visible=false;
  const fits={};
  items.forEach(({item,i})=>{
   if(kind==="bag")fits[i]=bag(group,profile,body,item,carry,i,items.length>1);
   else garment(group,body,item,item.type||view,i,items.length>1);
  });
  return {group,target:v(0,body.H*.49,0),height:body.H*1.13,fits};
 }
 return jewelryScene(group,{kind,profile,items,allItems});
}
