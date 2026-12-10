import {kinds,bodyFields,relevant,toCm,parseSpecs,strapRangeKeys,hasStrapRange,garmentTypes,anchors,bagPosition,clothingPosition,necklaceDrop,ringSize} from "./model.mjs";
import {drawing} from "./drawing.mjs";
import {referenceGirths} from "./figure.mjs";
import {comparisonHash,readComparison,tryOnType} from "./try-on-context.mjs";

const $=s=>document.querySelector(s);
const escape=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initial=document.body.dataset.tool;
const read=key=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
let profile=read("som.profile")||{};
let unit=read("som.unit")==="in"?"in":"cm";
let kind=kinds[initial]?initial:"bag";
let mode3d=read("som.view")!=="diagram";
let threeView=null,threePending=false,threeFailed=false;
let active=0, overlay=false, side=false, carry="crossbody", view="top", pasteText="", candidates=null, status="";
let entryMode=null, longestStrap=false;
let items=structuredClone(kinds[kind].demo.slice(0,2));
let previewOut;
const tool=$("#tool");
const garmentGirth={top:"chest",dress:"chest",skirt:"hip",inseam:"waist",outseam:"waist"};
const asUnit=n=>n==null?"":Number((unit==="in"?n/2.54:n).toFixed(3));
const measure=n=>Number((unit==="in"?n/2.54:n).toFixed(1))+" "+unit;
const char=i=>String.fromCharCode(65+i);
const button=(action,label,extra="")=>'<button type="button" data-action="'+action+'" '+extra+'>'+label+'</button>';
const choose=(map,selected,action)=>'<div class="chips">'+Object.entries(map).map(([key,name])=>button(action,escape(name),'data-value="'+key+'" aria-pressed="'+(key===selected)+'"')).join("")+'</div>';
const number=(scope,key,label,value,placeholder)=>'<label>'+label+' ('+unit+')<input type="number" inputmode="decimal" min=".01" max="'+(unit==="cm"?400:157.49)+'" step="any" data-'+scope+'="'+key+'" value="'+asUnit(value)+'"'+(placeholder?' placeholder="'+asUnit(placeholder)+'"':'')+'></label>';
const presets=()=>structuredClone(kinds[kind].demo.slice(0,2));
const shareDialog=$("#share-dialog");
// Funnel events for the tool. /site-analytics.js already loads the site's own
// analytics tag on every page, so nothing new is loaded or configured here:
// each event is handed to the tag the page already carries. Names are
// snake_case and params are plain scalars so they read in the current stats.
const trackedEvents=new Set();
const toolNames={bag:"handbag_size_visualizer",necklace:"necklace_length_visualizer",clothing:"clothing_length_visualizer",bracelet:"bracelet_size_visualizer",earring:"earring_size_visualizer",ring:"ring_size_visualizer"};
function trackEvent(name,params){
 const clean={};
 for(const [key,value] of Object.entries({page_path:location.pathname,...params})){
  if(value===null||value===undefined||value==="")continue;
  clean[key]=typeof value==="number"?value:String(value);
 }
 if(typeof window.gtag==="function"){try{window.gtag("event",name,clean);}catch{}}
 else{
  const api=window.siteAnalytics||window.shipsiteAnalytics;
  if(api&&typeof api.track==="function"){try{api.track(name,clean);}catch{}}
  else{try{(window.dataLayer=window.dataLayer||[]).push({event:name,...clean});}catch{}}
 }
 try{document.dispatchEvent(new CustomEvent("site:analytics",{detail:{event:name,params:clean}}));}catch{}
}
function trackOnce(key,name,params){
 if(trackedEvents.has(key))return;
 trackedEvents.add(key);
 trackEvent(name,params);
}
function trackToolUse(method){
 trackOnce("tool_used:"+kind,"tool_used",{tool_kind:kind,tool_name:toolNames[kind]||kind,input_method:method});
}
const necklaceSegment=length=>{
 const inches=length/2.54;
 return inches<16?"choker":inches<18?"collarbone":inches<20?"princess":inches<26?"matinee":inches<35?"opera":"rope";
};
function toolOutcome(k){
 const item=items[active]&&Object.keys(items[active]).length?items[active]:items.find(candidate=>candidate&&Object.keys(candidate).length);
 if(!item)return null;
 if(k==="bag")return item.width&&item.height?{result_kind:item.strap||item.drop?"bag_placement":"bag_size",result_value:Math.round(item.width)}:null;
 if(k==="clothing")return item.length?{result_kind:"garment_hem",result_value:Math.round(item.length)}:null;
 if(k==="necklace")return item.length?{result_kind:"necklace_drop",result_band:necklaceSegment(item.length)}:null;
 if(k==="bracelet")return item.length?{result_kind:"bracelet_length"}:item.diameter?{result_kind:"bracelet_diameter"}:null;
 if(k==="earring")return item.length?{result_kind:"earring_drop"}:item.diameter?{result_kind:"hoop_diameter"}:null;
 if(k==="ring")return item.diameter?{result_kind:"ring_size"}:null;
 return null;
}
function trackToolResult(method){
 const outcome=toolOutcome(kind);
 if(!outcome)return;
 trackOnce("tool_result:"+kind+":"+outcome.result_kind,"tool_result",{tool_kind:kind,tool_name:toolNames[kind]||kind,input_method:method,result_unit:"cm",...outcome});
}

function restore(){
  const value=readComparison(location.hash);
  if(!value||!Object.hasOwn(kinds,value.kind)||(initial!=="compare"&&value.kind!==initial))return;
  kind=value.kind;
  const valid=num=>typeof num==="number"&&Number.isFinite(num)&&num>0&&num<=400;
 items=value.items.slice(0,kind==="necklace"?3:2).map(raw=>({ ...Object.fromEntries(kinds[kind].fields.filter(([key])=>valid(raw?.[key])).map(([key])=>[key,raw[key]])), ...(kind==="clothing"&&Object.hasOwn(garmentTypes,raw?.type)?{type:raw.type}:{}) }));
  if(kind==="bag")items.forEach((item,i)=>{
   for(const [key,maxKey] of Object.entries(strapRangeKeys)){
    const max=value.items[i]?.[maxKey];
    if(valid(max)&&max>item[key])item[maxKey]=max;
   }
  });
  longestStrap=value.longestStrap===true;
  if(["crossbody","shoulder","hand"].includes(value.carry))carry=value.carry;
  if(garmentTypes[value.view])view=value.view;
  if(typeof value.mode3d==="boolean")mode3d=value.mode3d;
  overlay=Boolean(value.overlay);
  side=Boolean(value.side)&&kind==="bag";
  if(value.unit==="cm"||value.unit==="in")unit=value.unit;
  if(value.profile&&typeof value.profile==="object")profile=Object.fromEntries(Object.keys(bodyFields).filter(key=>valid(value.profile[key])).map(key=>[key,value.profile[key]]));
  if(Number.isInteger(value.active)&&value.active>=0&&value.active<items.length)active=value.active;
}
function renderProfile(){
 const display=$("#profile-fields");
 if(display)display.innerHTML=Object.entries(bodyFields).map(([key,label])=>number("body",key,escape(label),profile[key])).join("");
}
function setUnit(){
 $("#units").textContent=unit==="cm"?"cm / in":"in / cm";
 $("#units").setAttribute("aria-label","Current unit "+unit+". Switch measuring unit");
}
function renderBodyAdjustment(){
 const measurements=relevant[kind];
 const primary=measurements.slice(0,kind==="bag"||kind==="clothing"?4:1);
 const extra=measurements.slice(primary.length);
 const fields=keys=>'<div class="fields">'+keys.map(key=>number("body",key,escape(bodyFields[key]),profile[key],referenceGirths[key])).join("")+'</div>';
 const calibration=$("#calibration")?.open;
 $("#body-adjustment-fields").innerHTML=fields(primary)+(extra.length?'<details id="calibration" '+(calibration?"open":"")+'><summary>More body measurements</summary>'+fields(extra)+'</details>':"");
}
function parsedMeasurements(k){
 if(!candidates)return "";
 const {values,matches,issues}=candidates;
 const rows=k.fields.filter(([key])=>matches[key]).map(([key,label])=>{
  const {source,unit:sourceUnit}=matches[key];
  const converted=asUnit(values[key])+(hasStrapRange(values,key)?"–"+asUnit(values[strapRangeKeys[key]]):"")+" "+unit;
  return '<li><strong>'+label+' · '+converted+'</strong><small>From '+escape(source)+' (unit: '+escape(sourceUnit)+')</small></li>';
 });
 return '<div id="spec-review">'+(rows.length?'<p class="status"><strong>Check before applying</strong></p><ul>'+rows.join("")+'</ul>':"")+(issues.length?'<ul class="status">'+issues.map(issue=>'<li>'+escape(issue)+'</li>').join("")+'</ul>':"")+'</div>';
}
function renderEditor(){
 if(!tool)return;
 const k=kinds[kind], item=items[active];
 const paste=entryMode==="paste";
 const isJewelry=["necklace","bracelet","earring","ring"].includes(kind);
 const select=kind==="clothing"?'<label>Garment and measurement start<select id="garment">'+Object.entries(garmentTypes).map(([key,value])=>'<option value="'+key+'" '+(key===(item.type||view)?"selected":"")+'>'+value+'</option>').join("")+'</select></label>':"";
 $("#studio").classList.toggle("editor-open",entryMode!==null);
 for(const mode of ["paste","manual"])$("[data-action="+mode+"]").setAttribute("aria-pressed",String(entryMode===mode));
 $("#jewelry-links").hidden=!isJewelry;
 $("#jewelry-links").innerHTML=isJewelry?["necklace","bracelet","earring","ring"].map(x=>'<a href="/'+kinds[x].path+'/" '+(kind===x?'aria-current="page"':'')+'>'+kinds[x].name+'</a>').join(""):"";
 $("#editor-body").innerHTML=
   '<div class="item-menu"><div class="chips" aria-label="Item to edit">'+items.map((_,i)=>button("pick","Item "+char(i),'data-value="'+i+'" aria-pressed="'+(i===active)+'"')).join("")+'</div>'+button(items.length<(kind==="necklace"?3:2)?"add":"remove",items.length<(kind==="necklace"?3:2)?'Add item':'Remove item '+char(active))+'</div>'+
   (select?'<div class="fields">'+select+'</div>':"")+
   (paste?'<div class="paste"><label>Specs for item '+char(active)+'<textarea id="specs" placeholder="'+escape(k.sample)+'">'+escape(pasteText)+'</textarea></label><div class="actions">'+button("parse","Read specs")+(candidates&&Object.keys(candidates.values).length?button("apply","Apply dimensions",'class="solid"'):"")+'</div>'+parsedMeasurements(k)+'<p id="spec-status" class="status muted" role="status">'+escape(status)+'</p></div>':
   '<div class="fields">'+k.fields.map(([key,label])=>number("item",key,escape(label),item[key])).join("")+'</div>'+(kind==="bag"?'<details '+(Object.keys(strapRangeKeys).some(key=>hasStrapRange(item,key))?"open":"")+'><summary>Adjustable strap (optional)</summary><p class="status muted">Use the shortest setting above and enter the longest here.</p><div class="fields">'+number("item","dropMax","Maximum strap drop",item.dropMax)+number("item","strapMax","Maximum total strap length",item.strapMax)+'</div></details>':""))+
   button("show-preview","View preview",'class="mobile-preview-link"');
 $("#preview-title").textContent=k.title;
 const chosen={bag:"bags",clothing:"clothing"}[kind]||"jewelry";
 document.querySelectorAll("[data-category]").forEach(a=>{if(a.dataset.category===chosen)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
 setUnit();
 renderPreview();
}
function placement(number,p){
 const landmarks=[["waist",p.waist],["hip",p.hip],["knee",p.knee],["ankle",p.ankle]];
 const [label,y]=landmarks.reduce((a,b)=>Math.abs(a[1]-number)<Math.abs(b[1]-number)?a:b);
 const delta=number-y;
 return Math.abs(delta)<2?"near the "+label:measure(Math.abs(delta))+(delta<0?" above the ":" below the ")+label;
}
function description(item,fit){
 if(kind==="bag"){
  if(!item.width||!item.height)return "Enter bag width and height.";
  const size=measure(item.width)+" wide × "+measure(item.height)+" high";
  if(fit){
   const precise=size+". Bag top "+placement(fit.top,anchors(profile))+"; base "+placement(fit.top+item.height,anchors(profile))+".";
   const note=fit.range==="short"?" The entered strap is too short for this pose. The shortest supported position is shown.":fit.range==="long"?" The entered strap exceeds the simulated range. The lowest supported position is shown.":!item.strap?" Strap length inferred from the strap drop.":"";
   return precise+note+(fit.depthEstimated?" Bag depth is estimated.":"");
  }
  const pos=bagPosition(profile,item,carry);
  if(side&&!item.depth)return "Enter bag depth to show the side view.";
  if(item.strap&&carry!=="hand")return size+". Open the 3D view to see where this total strap length places the bag.";
  if(pos.top==null)return size+". Bag position on the diagram is for scale.";
  if(pos.range)return size+". Estimated bag top spans "+placement(pos.range[0],anchors(profile))+" to "+placement(pos.range[1],anchors(profile))+".";
  return size+". Bag top "+placement(pos.top,anchors(profile))+"; base "+placement(pos.top+item.height,anchors(profile))+".";
 }
 if(kind==="necklace"){
  if(!item.length)return "Enter chain length.";
  if(fit?.notice)return fit.notice;
  const depth=fit?.neckDrop??necklaceDrop(item,profile.neck||36);
  if(depth==null)return "The effective chain length is shorter than the neck circumference.";
  return "Chain low point about "+measure(depth)+" below the neck base"+(item.pendant?", pendant bottom about "+measure(depth+item.pendant)+" below it":"")+". "+(fit?.neckLimited?"Part of the chain exceeds the simulated range.":"");
 }
 if(kind==="clothing"){
  const type=item.type||view;
  const result=clothingPosition(profile,item,type);
  const girth=profile[garmentGirth[type]];
  return result?garmentTypes[type]+". Hem "+placement(result.end,anchors(profile))+"."+ (girth&&item.girth?" Garment − body "+garmentGirth[type]+": "+(item.girth>=girth?"+":"−")+measure(Math.abs(item.girth-girth))+".":""):"Enter garment length.";
 }
 if(kind==="bracelet"){
  if(fit?.notice)return fit.notice;
  const wrist=profile.wrist||16;
  if(item.diameter){
   const hand=profile.hand;
   return "Inner diameter "+measure(item.diameter)+(hand?". Circular opening circumference "+(item.diameter*Math.PI>=hand?"meets or exceeds":"is smaller than")+" your measured hand circumference.":" · add hand circumference for an opening check.");
  }
  if(item.length){const delta=item.length-wrist;return measure(Math.abs(delta))+(delta<0?" smaller than the wrist circumference.":" of length beyond the wrist circumference.");}
  return "Enter bracelet length or inner diameter.";
 }
 if(kind==="ring"){
  if(fit?.notice)return fit.notice;
  const size=item.diameter&&ringSize(item.diameter*10);
  return (item.diameter?"Inside diameter "+measure(item.diameter)+(size?" · approximately US "+size:" · outside the chart")+". ":"")+(item.face?"Face width "+measure(item.face)+".":"")||"Enter inside diameter or face width.";
 }
 return (item.diameter?"Diameter "+measure(item.diameter)+". ":"")+(item.length?"Total drop "+measure(item.length)+".":"")||"Enter diameter or total drop.";
}
function draw(items){return drawing(kind,profile,items,view,carry,side);}
function updateThree(groups,previewItems){
 const host=$("#three-stage");
 const enabled=mode3d&&!threeFailed;
 host.hidden=!enabled||!threeView;
 $("#visuals").hidden=enabled&&Boolean(threeView);
 $("#three-status").textContent=enabled&&!threeView?"Loading 3D preview…":threeFailed?"3D requires WebGL 2. The size diagram is available below.":"";
 if(!enabled)return;
 if(threeView){
  return threeView.update({kind,profile,view,carry,side},groups.map(group=>group.map(i=>({item:previewItems[i],i}))));
 }
 if(threePending)return;
 threePending=true;
 const failed=()=>{threeView=null;threeFailed=true;threePending=false;renderPreview();};
 import("./three-view.mjs").then(async({createThreeView})=>{
  const {loadAvatar}=await import("./fitting-avatar.mjs");
  await loadAvatar();
  threeView=createThreeView(host,failed);threePending=false;renderPreview();
 }).catch(failed);
}
function renderPreview(){
 if(!tool)return;
 const groups=overlay?[[...items.keys()]]:items.map((_,i)=>[i]);
 const ranges=kind==="bag"&&items.some(item=>Object.keys(strapRangeKeys).some(key=>hasStrapRange(item,key)));
 const previewItems=ranges&&longestStrap?items.map(item=>({ ...item,...Object.fromEntries(Object.entries(strapRangeKeys).filter(([key])=>hasStrapRange(item,key)).map(([key,maxKey])=>[key,item[maxKey]])) })):items;
 const template=groups.map(group=>'<figure class="figure">'+draw(group.map(i=>({item:previewItems[i],i})))+'<figcaption>'+group.map(i=>"Item "+char(i)).join(" · ")+'</figcaption></figure>').join("");
 $("#visuals").style.setProperty("--count",groups.length);
 $("#visuals").innerHTML=template;
 const fits=updateThree(groups,previewItems)||{};
 previewOut={groups,items:previewItems};
 const deltas=kinds[kind].fields.flatMap(([key,label])=>{
  const a=previewItems[0]?.[key],b=previewItems[1]?.[key];
  return a&&b?[label+": "+(a===b?"same":measure(Math.abs(b-a))+(b>a?" larger on B":" larger on A"))]:[];
 });
 let basis="The preview uses your measurements where entered and reference proportions elsewhere.";
 if(mode3d&&threeView)basis+=" Drag to rotate both views.";
 if(kind==="bag"&&carry==="crossbody")basis+=Object.values(fits).some(Boolean)?" Crossbody position is calculated for a standing pose with gravity, strap length and body contact.":" Crossbody placement is approximate. A reference bag helps calibrate it.";
 if(kind==="necklace"&&!profile.neck)basis+=" Reference neck: "+measure(36)+".";
 if(kind==="bracelet"&&!profile.wrist)basis+=" Reference wrist: "+measure(16)+".";
 if(kind==="ring"&&profile.finger){const n=ringSize(profile.finger/Math.PI*10);if(n)basis+=" Measured finger circumference corresponds approximately to US "+n+".";}
 $("#results").innerHTML=previewItems.map((item,i)=>{
  const limits=kind==="bag"?kinds.bag.fields.filter(([key])=>hasStrapRange(items[i],key)).map(([key,label])=>label+": "+measure(items[i][key])+"–"+measure(items[i][strapRangeKeys[key]])):[];
  return "<p><strong>"+char(i)+"</strong> · "+escape(description(item,fits[i]))+(limits.length?" <small>"+escape(limits.join(" · "))+"</small>":"")+"</p>";
 }).join("")+(deltas.length?"<p><strong>A/B difference</strong> · "+escape(deltas.join(" · "))+"</p>":"")+"<small>"+escape(basis)+"</small>";
 $("#view-buttons").innerHTML=(threeFailed?"":button("mode",mode3d?"Size diagram":"3D view"))+(mode3d&&threeView?button("reset-camera","Reset angle"):"")+(items.length>1?button("overlay",overlay?"Side by side":"Overlay",'aria-pressed="'+overlay+'"'):"")+(kind==="bag"?button("side",side?"Front view":"Side view",'aria-pressed="'+side+'"'):"");
 const controls=$("#bag-preview-controls");
 const selectedControl=document.activeElement?.dataset;
 controls.innerHTML=kind==="bag"?choose({crossbody:"Crossbody",shoulder:"Shoulder",hand:"Handheld"},carry,"carry")+(ranges&&carry!=="hand"?choose({shortest:"Shortest strap",longest:"Longest strap"},longestStrap?"longest":"shortest","strap-setting"):""):"";
 if(["carry","strap-setting"].includes(selectedControl?.action))controls.querySelector('[data-value="'+selectedControl.value+'"]')?.focus({preventScroll:true});
 const tryOnEntry=$("[data-try-on-entry]");
 if(tryOnEntry){
  const style=tryOnType(kind,items[active]?.type||view);
  tryOnEntry.hidden=!style;
  if(style){
   const href='/ai-try-on/?type='+style+comparisonHash({...comparisonState(),active,source:location.pathname});
   const link=tryOnEntry.querySelector('a');
   link.href=href;
   link.textContent=(kind==="bag"?"Try bag ":"Try item ")+char(active)+" on my photo";
  }
 }
}
function clearPaste(){pasteText="";candidates=null;status="";}
function comparisonState(){
 return {v:1,kind,items,unit,carry,view,overlay,side,mode3d,...(longestStrap?{longestStrap}: {})};
}
function makeLink(){
 const data=comparisonState();
 if($("#include-body").checked)data.profile=Object.fromEntries(relevant[kind].filter(key=>profile[key]).map(key=>[key,profile[key]]));
 return location.origin+"/compare/"+comparisonHash(data);
}
function exportImage(){
 if(!previewOut)return;
 const {items}=previewOut;
 const width=previewOut.groups.length*270;
 const source='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="400"><rect width="100%" height="100%" fill="#faf8f4"/><text x="14" y="24" font-family="sans-serif" font-size="16">'+kinds[kind].title+'</text>'+previewOut.groups.map((group,i)=>'<g transform="translate('+(i*270)+' 32)">'+draw(group.map(j=>({item:items[j],i:j}))).replace('<svg ','<svg width="260" height="310" ')+'<text x="10" y="329" font-family="sans-serif" font-size="12">'+escape(group.map(j=>char(j)+": "+kinds[kind].fields.filter(([key])=>items[j][key]).slice(0,2).map(([key])=>measure(items[j][key])).join(" × ")).join(" / "))+'</text></g>').join("")+'</svg>';
 const url=URL.createObjectURL(new Blob([source],{type:"image/svg+xml"}));
 const a=document.createElement("a");a.href=url;a.download="size-on-me-comparison.svg";a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
document.addEventListener("input",event=>{
 const field=event.target;
 if(field.id==="specs"){
  pasteText=field.value;
  candidates=null;
  status="";
  $("#spec-review")?.remove();
  $("[data-action=apply]")?.remove();
  $("#spec-status").textContent="";
  return;
 }
 const key=field.dataset.body||field.dataset.item;
 if(!key)return;
 if(field.validity.badInput||field.validity.rangeOverflow||field.validity.rangeUnderflow)return;
 const target=field.dataset.body?profile:items[active];
 if(!field.value)delete target[key];else target[key]=toCm(field.valueAsNumber,unit);
 if(field.dataset.body){
  save("som.profile",profile);
  document.querySelectorAll('[data-body="'+key+'"]').forEach(linked=>{if(linked!==field)linked.value=asUnit(target[key]);});
 }
 renderPreview();
 trackToolUse(field.dataset.body?"body_measurements":"manual");
 trackToolResult(field.dataset.body?"body_measurements":"manual");
});
document.addEventListener("change",event=>{if(event.target.id==="garment"){items[active].type=event.target.value;renderPreview();trackToolResult("manual");}});
document.addEventListener("click",async event=>{
 const el=event.target.closest("[data-action]");
 if(!el)return;
 const action=el.dataset.action,value=el.dataset.value;
 switch(action){
 case "units":unit=unit==="cm"?"in":"cm";save("som.unit",unit);setUnit();renderProfile();if(tool){candidates=null;status="";renderBodyAdjustment();renderEditor();}return;
 case "profile":renderProfile();$("#profile-dialog").showModal();return;
 case "clear-profile":profile={};save("som.profile",profile);renderProfile();if(tool){renderBodyAdjustment();renderPreview();}return;
 case "carry":carry=value;renderPreview();return;
 case "strap-setting":longestStrap=value==="longest";renderPreview();return;
 case "paste":case "manual":
  entryMode=action;renderEditor();
  $(action==="paste"?"#specs":"[data-item]")?.focus();
  return;
 case "show-preview":entryMode=null;renderEditor();$("#preview-title").focus();return;
 case "pick":active=Number(value);clearPaste();break;
 case "add":items.push({});active=items.length-1;clearPaste();break;
 case "remove":items.splice(active,1);active=Math.max(0,active-1);clearPaste();break;
 case "swap":if(items.length>1){[items[0],items[1]]=[items[1],items[0]];clearPaste();}break;
 case "demo":items=presets();active=0;longestStrap=false;entryMode=null;clearPaste();renderEditor();trackToolUse("example");trackToolResult("example");$("#preview-title").focus();return;
 case "mode":mode3d=!mode3d;save("som.view",mode3d?"3d":"diagram");renderPreview();$("#view-buttons [data-action=mode]")?.focus();return;
 case "reset-camera":threeView?.reset();return;
 case "overlay":overlay=!overlay;renderPreview();$("#view-buttons [data-action=overlay]")?.focus();return;
 case "side":side=!side;renderPreview();$("#view-buttons [data-action=side]")?.focus();return;
 case "parse":{
  candidates=parseSpecs(pasteText,kind,unit);
  status=Object.keys(candidates.values).length?(kind==="bag"?"Check labels and units against the listing. Unlabeled bag dimensions use width × height × depth.":"Check the measurements and their starting points against the listing."):"No supported dimensions found. Try a label and a unit, such as "+kinds[kind].sample+".";
  if(Object.keys(candidates.values).length)trackToolUse("paste");
  break;
 }
 case "apply":{
  if(!candidates)return;
  const {values}=candidates;
  for(const [key,maxKey] of Object.entries(strapRangeKeys)){
   if(key in values&&!(maxKey in values))delete items[active][maxKey];
  }
  Object.assign(items[active],values);
  candidates=null;
  status="";
  longestStrap=false;
  entryMode=null;
  renderEditor();
  $("#preview-title").focus();
  trackToolUse("paste");
  trackToolResult("paste");
  return;
 }
 case "share":$("#include-body").checked=false;$("#share-link").value=makeLink();$("#share-status").textContent="";shareDialog.showModal();return;
 case "copy":try{await navigator.clipboard.writeText($("#share-link").value);$("#share-status").textContent="Link copied.";}catch{$("#share-link").select();$("#share-status").textContent="Copy the selected link.";}return;
 case "export":exportImage();return;
 }
 renderEditor();
 if(action==="parse")($(".paste [data-action=apply]")||$(".paste [data-action=parse]"))?.focus();
 if(action==="pick"||action==="add"||action==="remove")$("[data-action=pick][data-value='"+active+"']")?.focus();
});
$("#include-body")?.addEventListener("change",()=>{$("#share-link").value=makeLink();});
if(tool)restore();
setUnit();
if(tool)renderBodyAdjustment();
renderEditor();
