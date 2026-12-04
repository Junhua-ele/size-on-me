import {Vector3,Euler,Quaternion} from "./vendor/three/three.module.min.js";
import {weldNormals} from "./fitting-avatar.mjs";

const step=1.5;
const margin=.36;
const gravity=981; // centimetres per second squared
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const v=(x,y,z)=>new Vector3(x,y,z);

function hull(points){
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const walk=values=>{
  const out=[];
  for(const point of values){
   while(out.length>=2&&cross(out.at(-2),out.at(-1),point)<=.00001)out.pop();
   out.push(point);
  }
  return out;
 };
 const outline=walk(points).slice(0,-1).concat(walk(points.reverse()).slice(0,-1));
 if(outline.length<3)return [];
 return outline.map(([x,z],i)=>{
  const [nx,nz]=outline[(i+1)%outline.length];
  const length=Math.hypot(nx-x,nz-z);
  return [(nz-z)/length,(x-nx)/length,((nz-z)*x+(x-nx)*z)/length];
 });
}

// Intersect the actual posed skin and clothing triangles with horizontal planes.
// Arms are separate convex sections so the space between the arm and torso stays open.
export function avatarContact(avatar, minY, maxY, withArms=true){
 const lower=Math.floor(minY/step),upper=Math.ceil(maxY/step)+1;
 const slices=Array.from({length:upper-lower+1},()=>[[],[],[]]);
 for(const name of ["skin","top","jeans"]){
  const object=avatar.getObjectByName(name);
  const {geometry}=object;
  const position=geometry.getAttribute("position");
  const indices=geometry.index.array;
  const weights=object.userData.armWeight;
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i],b=indices[i+1],c=indices[i+2];
   const ids=[a,b,c];
   const ys=ids.map(j=>position.getY(j));
   const start=Math.max(lower,Math.ceil(Math.min(...ys)/step));
   const end=Math.min(upper,Math.floor(Math.max(...ys)/step));
   if(end<start)continue;
   const arm=ids.reduce((sum,j)=>sum+(weights?.[j]||0),0)/(255*3)>.55;
   if(arm&&!withArms)continue;
   const part=arm?(position.getX(a)+position.getX(b)+position.getX(c)>0?1:2):0;
   for(let band=start;band<=end;band++){
    const y=band*step;
    for(let k=0;k<3;k++){
     const next=(k+1)%3;
     if((ys[k]<y)===(ys[next]<y)||ys[k]===ys[next])continue;
     const t=(y-ys[k])/(ys[next]-ys[k]),j=ids[k],l=ids[next];
     slices[band-lower][part].push([mix(position.getX(j),position.getX(l),t),mix(position.getZ(j),position.getZ(l),t)]);
    }
   }
  }
 }
 const outline=slices.map(parts=>parts.map(hull).filter(p=>p.length));
 function at(y){
  const i=Math.round(y/step)-lower;
  return outline[i]||[];
 }
 function space(point,clearance=0){
  let depth=Infinity;
  for(const polygon of at(point.y)){
   let largest=-Infinity;
   for(const [nx,nz,c] of polygon)largest=Math.max(largest,nx*point.x+nz*point.z-c-clearance);
   depth=Math.min(depth,largest);
  }
  return depth;
 }
 function cast(point,dx,dz,clearance=margin){
  let hit=-Infinity;
  for(const polygon of at(point.y)){
   let enter=-Infinity,exit=Infinity;
   for(const [nx,nz,c] of polygon){
    const delta=c+clearance-nx*point.x-nz*point.z;
    const direction=nx*dx+nz*dz;
    if(Math.abs(direction)<1e-6){if(delta<0){enter=1;exit=0;break;}continue;}
    if(direction>0)exit=Math.min(exit,delta/direction);
    else enter=Math.max(enter,delta/direction);
    if(enter>exit)break;
   }
   if(enter<=exit&&Number.isFinite(exit))hit=Math.max(hit,exit);
  }
  return hit;
 }
 // Points inside the mesh are pushed through their nearest plane. The
 // prescribed path keeps the strap on the same side of the shoulder.
 function push(point,clearance){
  for(let pass=0;pass<2;pass++){
   let moved=false;
   for(const poly of at(point.y)){
    let nearest=-Infinity,normal;
    for(const plane of poly){
     const [nx,nz,c]=plane;
     const distance=nx*point.x+nz*point.z-c-clearance;
     if(distance>nearest){nearest=distance;normal=plane;}
    }
    if(nearest<0){
     point.x-=normal[0]*nearest;point.z-=normal[1]*nearest;moved=true;
    }
   }
   if(!moved)break;
  }
  return point;
 }
 function crown(x,z,nominal){
  for(let dy=7.5;dy>=-6;dy-=step){
   const y=nominal+dy;
   if(space(v(x,y,z),.10)<=0)return y+.75;
  }
  return nominal;
 }
 return {cast,push,crown,space};
}

function pathLength(points){
 let total=0;
 for(let i=1;i<points.length;i++)total+=points[i].distanceTo(points[i-1]);
 return total;
}
function resample(points,segments){
 const measures=[0];
 for(let i=1;i<points.length;i++)measures.push(measures.at(-1)+points[i].distanceTo(points[i-1]));
 const length=measures.at(-1);
 const out=[points[0].clone()];
 let i=1;
 for(let j=1;j<segments;j++){
  const target=length*j/segments;
  while(i<measures.length-1&&measures[i]<target)i++;
  const fraction=(target-measures[i-1])/Math.max(.00001,measures[i]-measures[i-1]);
  out.push(points[i-1].clone().lerp(points[i],fraction));
 }
 return [...out,points.at(-1).clone()];
}

function anchorsOnShoulder(body,contact){
 const y=body.H-body.p.shoulder;
 const x=-body.shoulder*.76;
 // Trace a smooth bridge over the actual left shoulder, from shirt front to back.
 const front=contact.cast(v(x,y,0),0,1,.60);
 const back=contact.cast(v(x,y,0),0,-1,.60);
 return Array.from({length:9},(_,i)=>{
  const t=i/8;
  const z=mix(Number.isFinite(front)?front:7,Number.isFinite(back)?-back:-6,t);
  return v(x,contact.crown(x,z,y+.25),z);
 });
}

function fitPath(body,contact,shoulder,hooks,passes){
 const front=shoulder[0],back=shoulder.at(-1);
 const nodes=(a,b,fromSide)=>{
  const out=[];
  for(let i=0;i<=20;i++){
   const t=i/20;
   const point=a.clone().lerp(b,t);
   if(fromSide){
    const rim=Math.sin(Math.PI*clamp((t-.65)/.35,0,1))*(body.u*2.1);
    point.x+=rim;
   }
   const direction=fromSide?-1:1;
   const edge=contact.cast(v(point.x,point.y,0),0,direction,.58);
   if(i>0&&i<20&&Number.isFinite(edge)){
    if(!fromSide||t<.73)point.z=direction*Math.max(direction*point.z,edge);
    else contact.push(point,.71);
   }
   out.push(point);
  }
  return out;
 };
 const path=[...nodes(hooks[0],front,false).slice(0,-1),...shoulder,...nodes(back,hooks[1],true).slice(1)];
 for(let iteration=0;iteration<passes;iteration++){
  for(let i=1;i<path.length-1;i++){
   if(i>=20&&i<20+shoulder.length)continue;
   const point=path[i];
   const neighbor=path[i-1].clone().add(path[i+1]).multiplyScalar(.5);
   point.lerp(neighbor,.43);
   point.y-=.018;
   contact.push(point,.58);
  }
 }
 return path;
}

function makeBagRay(fit,spacing){
 const axis=new Quaternion().setFromEuler(fit.rotation).invert();
 const direction=v(1,0,0).applyQuaternion(axis).toArray();
 const bounds=fit.dimensions.map((dimension,i)=>dimension*.5+(i===1?spacing:1.05));
 return (point)=>{
  const origin=point.clone().sub(fit.center).applyQuaternion(axis).toArray();
  let low=-Infinity,high=Infinity;
  for(let i=0;i<3;i++){
   if(Math.abs(direction[i])<1e-6){if(Math.abs(origin[i])>bounds[i])return 0;continue;}
   const a=(-bounds[i]-origin[i])/direction[i],b=(bounds[i]-origin[i])/direction[i];
   low=Math.max(low,Math.min(a,b));high=Math.min(high,Math.max(a,b));
   if(low>high)return 0;
  }
  return Number.isFinite(high)&&high>0?high:0;
 };
}

// Lean the right arm outward where it overlaps any of the bags being compared.
// The shoulder stays fixed and the forearm moves smoothly as a unit.
export function moveArmOutsideBags(body,fits){
 if(!fits.length)return 0;
 const {H,p,u,avatar}=body;
 const shoulder=H-p.shoulder;
 const scaleY=Math.max(10*u,p.waist-p.shoulder+7*u);
 const bend=y=>{const t=clamp((shoulder-y)/scaleY,0,1);return t*t*(3-2*t);};
 const rays=fits.map(fit=>makeBagRay(fit,2.5*u));
 const parts=["skin","top"].map(name=>avatar.getObjectByName(name));
 let shift=0;
 const point=new Vector3();
 for(const part of parts){
  const pos=part.geometry.getAttribute("position");
  const weights=part.userData.armWeight;
  for(let i=0;i<pos.count;i++){
   if(pos.getX(i)<=0||weights[i]<204)continue;
   const influence=bend(pos.getY(i))*weights[i]/255;
   if(influence<.22)continue;
   point.fromBufferAttribute(pos,i);
   for(const ray of rays)shift=Math.max(shift,ray(point)/influence);
  }
 }
 if(!shift)return 0;
 shift=Math.min(shift,24*u);
 for(const part of parts){
  const {geometry}=part;
  const pos=geometry.getAttribute("position");
  const weights=part.userData.armWeight;
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i);
   if(x>0&&weights[i])pos.setX(i,x+shift*bend(pos.getY(i))*weights[i]/255);
  }
  pos.needsUpdate=true;
  geometry.computeVertexNormals();
  weldNormals(geometry,part.userData.normalSeams);
  geometry.computeBoundingSphere();
 }
 return shift;
}

export function crossbodyFit(body,contact,initial,width,height,depth,offset,strapLength,torsoContact=contact){
 const {H,p,u,g}=body;
 // Rest on the front outer quadrant of the hip, with the rear face against the body.
 const yaw=54*Math.PI/180;
 const normal=v(Math.sin(yaw),0,Math.cos(yaw));
 const shoulder=anchorsOnShoulder(body,contact);
 function place(top,passes=3){
  const rotation=new Euler(.015,yaw,-.065);
  const center=v(g.hip.width*.76,H-top-height*.5,5.2*u);
  const samples=[];
  for(const px of [-.46,-.23,0,.23,.46]){
   for(const py of [-.48,-.24,0,.24,.48])samples.push(v(width*px,height*py,-depth*.5));
  }
  // Include side corners as the bag turns around the right arm.
  for(const x of [-.48,.48])for(const y of [-.45,0,.45])samples.push(v(width*x,height*y,-depth*.13));
  let displacement=-Infinity;
  for(const point of samples){
   point.applyEuler(rotation).add(center);
   displacement=Math.max(displacement,torsoContact.cast(point,normal.x,normal.z,.44));
  }
  if(Number.isFinite(displacement))center.addScaledVector(normal,displacement);
  else center.addScaledVector(normal,depth*.45);
  const hook=x=>v(x,height*.5-.38,0).applyEuler(rotation).add(center);
  const hooks=[hook(-offset),hook(offset)];
  const path=fitPath(body,contact,shoulder,hooks,passes);
  return {center,rotation,hooks,path,length:pathLength(path)};
 }
 const lo=p.shoulder+Math.max(6,u*8);
 const hi=Math.max(lo+2,Math.min(H-height-3,p.hip+u*28));
 const target=strapLength||place(clamp(initial,lo,hi),12).length;
 let high=hi,low=lo;
 const shortest=place(low,12).length, longest=place(high,12).length;
 for(let i=0;i<16;i++){
  const mid=(low+high)/2;
  if(place(mid,12).length<=target)low=mid;
  else high=mid;
 }
 // Gravity lowers the bag until the strap is taut. Contact constrains the
 // horizontal position at each height, with the strap attached to both hooks.
 const stop=target<shortest?lo:target>longest?hi:low;
 let top=Math.max(lo,stop-13),speed=0;
 for(let frame=0;frame<48;frame++){
  const dt=1/120;
  speed=(speed+gravity*dt)*.965;
  top+=speed*dt;
  if(top>=stop){top=stop;break;}
 }
 const pose=place(top,12);
 let path=resample(pose.path,68);
 // Subdivide before the final projection so the rendered ribbon stays
 // clear through concavities between simulation points.
 path=path.map((point,i)=>i===0||i===path.length-1?point:contact.push(point,.74));
 return {...pose,path,top,dimensions:[width,height,depth],range:target<shortest?"short":target>longest?"long":null};
}
