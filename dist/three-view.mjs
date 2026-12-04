import * as T from "./vendor/three/three.module.min.js";
import {modelScene} from "./three-models.mjs";

const degrees=T.MathUtils.degToRad;
function disposeModel(root){
 const used=new Set();
 root.traverse(obj=>{
  if(obj.geometry)used.add(obj.geometry);
  if(obj.material)used.add(obj.material);
 });
 used.forEach(resource=>resource.dispose());
}
function sceneWithLight(group){
 const scene=new T.Scene();
 scene.background=new T.Color(0xf6f3ed);
 const light=new T.HemisphereLight(0xfbf7f2,0xb9afa6,1.75);
 const key=new T.DirectionalLight(0xfff8ed,1.92);
 key.position.set(80,150,120);
 const rim=new T.DirectionalLight(0xdbe6f2,1.25);
 rim.position.set(-90,100,-80);
 scene.add(group,light,key,rim);
 return scene;
}
export function createThreeView(host,fail){
 const canvas=host.querySelector("canvas");
 const captions=host.querySelector(".three-captions");
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"low-power"});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.05;
 const camera=new T.OrthographicCamera();
 let scenes=[],modelKey="",yaw=degrees(17),pitch=degrees(7),zoom=1,lastSide=false,lastKind="";
 let pointer=null,frame=0,disposed=false;
 function paint(){
  frame=0;
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(disposed||!width||!height||!scenes.length)return;
  renderer.setSize(width,height,false);
  renderer.setScissorTest(true);
  scenes.forEach(({scene,target,height:range},i)=>{
   const x=Math.round(width*i/scenes.length),w=Math.round(width*(i+1)/scenes.length)-x;
   const a=w/height;
   const h=range*Math.max(1,.51/a)/zoom;
   camera.left=-h*a/2;camera.right=h*a/2;
   camera.top=h/2;camera.bottom=-h/2;camera.near=.01;camera.far=4000;
   const distance=Math.max(range*2,30);
   camera.position.set(
    target.x+Math.sin(yaw)*Math.cos(pitch)*distance,
    target.y+Math.sin(pitch)*distance,
    target.z+Math.cos(yaw)*Math.cos(pitch)*distance
   );
   camera.lookAt(target);camera.updateProjectionMatrix();
   renderer.setViewport(x,0,w,height);
   renderer.setScissor(x,0,w,height);
   renderer.render(scene,camera);
  });
  renderer.setScissorTest(false);
 }
 function draw(){if(!disposed&&!frame)frame=requestAnimationFrame(paint);}
 function update(options,groups){
  const {side,kind}=options;
  const changedAngle=side!==lastSide||kind!==lastKind;
  lastSide=side;lastKind=kind;
  const {side:ignored,...state}=options;
  const key=JSON.stringify([state,groups]);
  if(key!==modelKey){
   scenes.forEach(({group})=>disposeModel(group));
   const allItems=groups.flat();
   scenes=groups.map(group=>{
    const model=modelScene({...options,items:group,allItems});
    return {...model,scene:sceneWithLight(model.group)};
   });
   modelKey=key;
   captions.style.setProperty("--count",scenes.length);
   captions.replaceChildren(...groups.map(group=>{
    const label=document.createElement("span");
    label.textContent=group.map(({i})=>"Item "+String.fromCharCode(65+i)).join(" · ");
    return label;
   }));
  }
  if(changedAngle)reset();else draw();
  return Object.assign({},...scenes.map(({fits})=>fits));
 }
 function reset(){yaw=degrees(lastSide?87:scenes[0]?.yaw??17);pitch=degrees(7);zoom=1;draw();}
 canvas.addEventListener("pointerdown",event=>{
  if(event.button!==0||pointer)return;
  pointer={id:event.pointerId,x:event.clientX,y:event.clientY};
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add("dragging");
 });
 canvas.addEventListener("pointermove",event=>{
  if(pointer?.id!==event.pointerId)return;
  yaw-=(event.clientX-pointer.x)*.012;
  pitch=T.MathUtils.clamp(pitch+(event.clientY-pointer.y)*.009,-.65,.65);
  pointer={id:event.pointerId,x:event.clientX,y:event.clientY};
  draw();
 });
 const end=()=>{
  pointer=null;
  canvas.classList.remove("dragging");
 };
 canvas.addEventListener("lostpointercapture",end);
 canvas.addEventListener("pointercancel",end);
 canvas.addEventListener("keydown",event=>{
  switch(event.key){
  case "ArrowLeft":yaw-=.14;break;
  case "ArrowRight":yaw+=.14;break;
  case "ArrowUp":pitch=Math.min(.65,pitch+.10);break;
  case "ArrowDown":pitch=Math.max(-.65,pitch-.10);break;
  case "+":case "=":zoom=Math.min(2,zoom*1.12);break;
  case "-":zoom=Math.max(.68,zoom/1.12);break;
  case "Home":reset();break;
  default:return;
  }
  event.preventDefault();
  draw();
 });
 const resize=new ResizeObserver(draw);
 resize.observe(canvas);
 canvas.addEventListener("webglcontextlost",()=>{
  disposed=true;
  cancelAnimationFrame(frame);
  resize.disconnect();
  scenes.forEach(({group})=>disposeModel(group));
  renderer.dispose();
  fail();
 },{once:true});
 return {update,reset};
}
