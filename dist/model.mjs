export const kinds = {
 bag:{name:"Bags",title:"Handbag Size Visualizer",path:"bag-size-visualizer",fields:[["width","Bag width","width|(?<!strap )length|包宽|宽度"],["height","Bag height","height|包高|高度"],["depth","Bag depth","depth|gusset|厚度"],["drop","Strap drop","handle drop|肩带垂高"],["strap","Total strap length","strap length|肩带长度"]],demo:[{width:20,height:11,depth:7,drop:49},{width:26,height:15,depth:8,drop:53}],sample:"Width: 26 cm, height: 15 cm, depth: 8 cm, strap drop: 53 cm"},
 necklace:{name:"Necklace",title:"Necklace Length Visualizer",path:"necklace-length-visualizer",fields:[["length","Chain length","(?<!pendant\\s+)length|链长"],["pendant","Pendant height","pendant length|pendant|吊坠"],["ext","Extension used","extension|extender|延长链"]],demo:[{length:40.64,pendant:1},{length:45.72,pendant:2},{length:50.8}],sample:"Chain length: 18 in, pendant height: 2 cm"},
 bracelet:{name:"Bracelet",title:"Bracelet & Bangle Size Guide",path:"bracelet-size-guide",fields:[["length","Bracelet length","length|手链长"],["diameter","Bangle inner diameter","inner diameter|diameter|内径"]],demo:[{length:17},{length:19}],sample:"Bracelet length: 18 cm"},
 earring:{name:"Earrings",title:"Earring Size Visualizer",path:"earring-size-visualizer",fields:[["length","Total drop","length|总长"],["diameter","Hoop or stud diameter","diameter|直径"]],demo:[{diameter:1.4},{diameter:2.4,length:3}],sample:"Diameter: 22 mm, total drop: 28 mm"},
 ring:{name:"Ring",title:"Ring Size Guide",path:"ring-size-guide",fields:[["diameter","Inside diameter","inner diameter|diameter|内径"],["face","Ring face width","face width|戒面宽"]],demo:[{diameter:1.65,face:.6},{diameter:1.73,face:1}],sample:"Inside diameter: 17.3 mm, face width: 10 mm"},
 clothing:{name:"Clothing",title:"Clothing Length Visualizer",path:"clothing-length-visualizer",fields:[["length","Garment length","clothing length|dress length|inseam|outseam|length|衣长|裙长|裤长|内长"],["girth","Garment circumference","chest circumference|bust|garment waist|成衣围度|胸围|腰围"]],demo:[{length:62},{length:71}],sample:"Garment length: 68 cm, garment circumference: 104 cm"}
};
export const bodyFields={height:"Height",neck:"Neck circumference",wrist:"Wrist circumference",hand:"Hand circumference at widest point",ear:"Ear height",finger:"Finger circumference",shoulderWaist:"Shoulder to waist",waistKnee:"Waist to knee",inseam:"Body inseam",chest:"Chest circumference",waist:"Waist circumference",hip:"Hip circumference",bagTop:"Shoulder to top of reference crossbody bag (vertical)",referenceDrop:"Strap drop of reference crossbody bag"};
export const relevant={bag:["height","chest","waist","hip","shoulderWaist","bagTop","referenceDrop"],necklace:["neck"],bracelet:["wrist","hand"],earring:["ear"],ring:["finger"],clothing:["height","chest","waist","hip","shoulderWaist","waistKnee","inseam"]};
const unitPattern=/centimet(?:er|re)s?|millimet(?:er|re)s?|inches|inch|cm|mm|in\b|["″”]|厘米|毫米|英寸/.source;
const fractions={"¼":.25,"½":.5,"¾":.75,"⅛":.125,"⅜":.375,"⅝":.625,"⅞":.875,"⅓":1/3,"⅔":2/3,"⅕":.2,"⅖":.4,"⅗":.6,"⅘":.8,"⅙":1/6,"⅚":5/6,"⅐":1/7,"⅑":1/9,"⅒":.1};
const glyphs=Object.keys(fractions).join("");
const num=String.raw`(?:\d+(?:\s+|-)\d+\s*[/⁄]\s*\d+|\d+\s*[/⁄]\s*\d+|\d*\s*[${glyphs}]|\d+(?:[.,]\d+)?|[.,]\d+)`;
const amount=String.raw`(${num})(?:\s*(${unitPattern}))?(?!\d|[.,]\d|\s*(?:[${glyphs}/⁄]|\d+\s*[/⁄]|${unitPattern}|ft\b|feet\b|foot\b|yards?\b|['′]))`;
const rangeSeparator=String.raw`\s*(?:[-‐‑–—−~～]|\bto\b|至)\s*`;
const dimensionSeparator=String.raw`\s*[×xX*]\s*`;
const endOfMeasurement=String.raw`(?!(?:${rangeSeparator}|${dimensionSeparator})[-−+\d.,])`;
// The start guards keep malformed tuples from being accepted starting at a later dimension.
const tupleStart=String.raw`(?<![\d.,/⁄−-])(?<!(?:[×*]|(?<!\p{L})x|(?:cm|mm|in|ft)x)\s*)(?<!\d\s*${rangeSeparator})(?<![\d/⁄]\s+)`;
export const strapRangeKeys={drop:"dropMax",strap:"strapMax"};
export const hasStrapRange=(item,key)=>item[key]>0&&item[strapRangeKeys[key]]>item[key];
export function toCm(value,unit){return value*(/^(mm|millim|毫米)/i.test(unit)?.1:/^(in|["″”]|英寸)/i.test(unit)?2.54:1);}
function readNumber(raw){
 const value=raw.trim(), fraction=fractions[value.at(-1)];
 if(fraction)return Number(value.slice(0,-1).trim())+fraction;
 const ratio=value.match(/^(?:(\d+)[\s-]+)?(\d+)\s*[/⁄]\s*(\d+)$/);
 if(ratio)return Number(ratio[1]||0)+Number(ratio[2])/Number(ratio[3]);
 return Number(value.replace(",","."));
}
export function parseSpecs(text,kind,currentUnit){
 const values={}, matches={}, issues=[], unreadFields=[];
 const valid=value=>value>0&&value<=400;
 const set=(key,source,raw,unit,max)=>{
  values[key]=toCm(readNumber(raw),unit);
  matches[key]={source,unit};
  if(max!==undefined)values[strapRangeKeys[key]]=max;
 };
 for(const [key,label,alias] of kinds[kind].fields){
  const field=String.raw`(?<!\p{L})(?:${label}|${alias})(?!\p{L})`;
  const fieldPrefix=String.raw`${field}\s*(?:\(\s*(${unitPattern})\s*\))?\s*(?:[:：=]\s*|[–—-]\s+)?`;
  const pattern=new RegExp(`(${fieldPrefix}${amount}(?:${rangeSeparator}${amount})?)${endOfMeasurement}`,"iu");
  const match=text.match(pattern);
  if(!match){
   if(new RegExp(field+String.raw`\s*(?:[:：=(−-]|\d)`,"iu").test(text))unreadFields.push([key,label]);
   continue;
  }
  const [,source,labelUnit,low,lowUnit,high,highUnit]=match;
  const unit=lowUnit||highUnit||labelUnit||currentUnit;
  const min=toCm(readNumber(low),unit);
  const max=high===undefined?undefined:toCm(readNumber(high),highUnit||unit);
  const supportsRange=kind==="bag"&&Object.hasOwn(strapRangeKeys,key);
  if(!valid(min)||(max!==undefined&&(!valid(max)||max<min||!supportsRange))){
   issues.push(label+": check the value or enter a single supported measurement.");
   continue;
  }
  set(key,source.trim(),low,unit,max>min?max:undefined);
  if(max>min)matches[key].unit=highUnit&&highUnit!==unit?unit+" / "+highUnit:unit;
 }
 if(kind==="bag"){
  const sep=dimensionSeparator;
  const tuple=text.match(new RegExp(`${tupleStart}${amount}${sep}${amount}(?:${sep}${amount})?${endOfMeasurement}`,"iu"));
  if(tuple){
   const dimensions=text.match(/\b([WLHD])\s*[×xX*]\s*([WLHD])(?:\s*[×xX*]\s*([WLHD]))?\b/i);
   const keyMap={W:"width",L:"width",H:"height",D:"depth"};
   const common=tuple[6]||tuple[4]||tuple[2]||currentUnit;
   const keys=dimensions?dimensions.slice(1,4).map(key=>keyMap[key?.toUpperCase()]):["width","height","depth"];
   const count=tuple[5]===undefined?2:3;
   if(new Set(keys.slice(0,count)).size!==count||keys.slice(0,count).some(key=>!key)||(dimensions?.[3]&&count!==3)){
    issues.push("Bag dimensions: the labels do not match the listed measurements.");
   }else{
    keys.slice(0,count).forEach((key,i)=>{
     const raw=tuple[i*2+1],unit=tuple[i*2+2]||common;
     if(!valid(toCm(readNumber(raw),unit)))issues.push("Bag "+key+": check the number and unit in the listing.");
     else if(values[key]===undefined)set(key,tuple[0].trim(),raw,unit);
    });
   }
  }else if(/\d[^,;\n]{0,24}[×xX*]\s*[\d.,]/.test(text))issues.push("Bag dimensions: enter two or three single measurements separated by ×, with supported units.");
 }
 for(const [key,label] of unreadFields)if(!matches[key])issues.push(label+": check the number and unit in the listing.");
 return {values,matches,issues};
}
export const garmentTypes={top:"Top or jacket · from shoulder",dress:"Dress · from shoulder",skirt:"Skirt · from waist",inseam:"Pants · measured at inseam",outseam:"Pants · measured at outseam"};
export function anchors(profile){
 const height=profile.height||165;
 const shoulder=height*.18;
 const waist=Math.min(height*.54,shoulder+(profile.shoulderWaist||height*.195));
 const hip=waist+height*.082;
 const ankle=height*.95;
 const crotch=Math.min(height*.74,Math.max(hip+height*.028,ankle-(profile.inseam||height*.435)));
 const knee=Math.min(height*.88,Math.max(crotch+height*.07,waist+(profile.waistKnee||height*.305)));
 return {height,shoulder,waist,knee,hip,crotch,ankle};
}
export function bagPosition(profile,item,carry){
 const p=anchors(profile);
 if(carry==="hand")return {top:p.hip+p.height*.09};
 if(carry==="shoulder"&&item.drop)return {top:p.shoulder-4+item.drop};
 if(carry==="crossbody"&&item.drop&&profile.bagTop&&profile.referenceDrop)return {top:p.shoulder+profile.bagTop+item.drop-profile.referenceDrop};
 if(carry==="crossbody"&&item.drop){
  const top=Math.max(p.shoulder,p.shoulder+item.drop-8);
  return {top,range:[Math.max(p.shoulder,top-9),top+9]};
 }
 return {};
}
export function clothingPosition(profile,item,type){
 if(!item.length)return null;
 const p=anchors(profile);
 const start=type==="inseam"?p.crotch:["skirt","outseam"].includes(type)?p.waist:p.shoulder;
 return {start,end:start+item.length};
}
export function necklaceDrop(item,neck=36){
 const chain=(item.length||0)+(item.ext||0);
 if(chain<neck)return null;
 return Math.sqrt((chain-neck)*(chain+neck))*.32;
}
export const ringSizes=[["3",14.1],["3½",14.5],["4",14.9],["4½",15.3],["5",15.7],["5½",16.1],["6",16.5],["6½",16.9],["7",17.3],["7½",17.7],["8",18.1],["8½",18.5],["9",18.9],["9½",19.4],["10",19.8],["10½",20.2],["11",20.6],["11½",21],["12",21.4],["12½",21.8],["13",22.2]];
export function ringSize(diameter){return diameter>=14&&diameter<=22.4?ringSizes.reduce((best,row)=>Math.abs(row[1]-diameter)<Math.abs(best[1]-diameter)?row:best)[0]:null;}
