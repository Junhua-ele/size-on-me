import {anchors} from "./model.mjs";

const ink="#30363a";
const pencil="#9b9fa0";
const paper="#fdfcf8";
const c=130;
const round=n=>Number(n.toFixed(2));
const points=(...nums)=>nums.map(round).join(" ");
const outline=(d,extra="")=>'<path d="'+d+'" fill="'+paper+'" stroke="'+ink+'" stroke-width="1.09" stroke-linecap="round" stroke-linejoin="round" '+extra+'/>';
const guide=(d,dash="")=>'<path d="'+d+'" fill="none" stroke="'+pencil+'" stroke-width=".64" stroke-linecap="round" stroke-dasharray="'+dash+'"/>';
const mark=(x,y,value)=>'<text x="'+x+'" y="'+y+'" fill="#61686b" font-family="system-ui" font-size="7.2" letter-spacing=".5">'+value+'</text>';

export const referenceGirths={chest:88,waist:70,hip:96};

// Elliptical cross-sections give front width and side depth from each circumference.
// The axis ratios approximate the neutral standing model, independently for each level.
export function torsoSections(profile,scale){
 return Object.fromEntries(Object.entries({chest:.65,waist:.68,hip:.67}).map(([key,ratio])=>{
  const circumference=profile[key]||referenceGirths[key];
  const unitPerimeter=Math.PI*(3*(1+ratio)-Math.sqrt((3+ratio)*(1+3*ratio)));
  const width=circumference*scale/unitPerimeter;
  return [key,{width,depth:width*ratio}];
 }));
}

function frontFigure(b){
 const {y,p,sections}=b;
 const bust=sections.chest.width, waist=sections.waist.width, hip=sections.hip.width;
 const sh=y(p.shoulder), chest=b.chestY, w=y(p.waist), h=y(p.hip), crotch=y(p.crotch), knee=y(p.knee), ankle=y(p.ankle);
 const shoulder=Math.max(29,bust*.95+6);
 const innerShoulder=shoulder-6;
 const thigh=Math.max(15,hip*.48);
 const ankleInner=c-5,ankleOuter=c-18;
 const kneeOuter=c-Math.max(20,thigh+3);
 const crown=y(0),jaw=y(p.height*.123);
 const left=(...coords)=>points(...coords.flatMap(([half,v])=>[c-half,v]));
 const right=(...coords)=>points(...coords.flatMap(([half,v])=>[c+half,v]));
 const handX=Math.max(hip+9,shoulder+7);
 const elbowX=Math.max(bust+8,shoulder+4);
 const e=w+10, wrist=h+13;
 const arm="M"+left([innerShoulder,sh])+" C"+left([shoulder+5,sh-1],[shoulder+7,sh+11],[shoulder+8,sh+22])+
  " C"+left([elbowX+5,e-15],[elbowX+5,e-4],[elbowX+5,e])+
  " Q"+left([handX+5,wrist-15],[handX+4,wrist])+" q-2 6 -1 14 q2 3 5 -2 l3 -9 q2 2 3 -1 l-2 -8 "+
  " Q"+left([handX-4,wrist-14],[elbowX-4,e])+" Q"+left([elbowX-3,e-14],[innerShoulder-2,sh+21])+" Z";
 const armDraw=outline(arm)+guide("M"+left([elbowX+3,e-4])+" Q"+left([elbowX,e],[elbowX-3,e+1]));
 const torso="M"+left([9,jaw-3])+" Q"+left([8,sh-12],[12,sh-8])+" C"+left([17,sh-4],[shoulder-4,sh-3],[shoulder,sh+4])+
  " Q"+left([innerShoulder+1,sh+12],[bust, chest])+" C"+left([bust,chest+13],[waist,w-12],[waist,w])+
  " C"+left([waist,w+10],[hip,h-12],[hip,h])+
  " C"+left([hip,h+19],[c-kneeOuter,knee-17],[c-kneeOuter,knee])+
  " C"+left([c-kneeOuter,knee+18],[c-ankleOuter,ankle-13],[c-ankleOuter,ankle])+
  " L"+points(ankleOuter-4,ankle+8)+" Q"+points(ankleOuter-5,ankle+13,ankleOuter+1,ankle+13)+" H"+(ankleInner-1)+
  " Q"+points(ankleInner+2,ankle+9,ankleInner,ankle)+" C"+left([5,ankle-12],[10,knee+12],[10,knee])+
  " Q"+left([11,crotch+19],[0,crotch])+" Q"+right([11,crotch+19],[10,knee])+
  " C"+right([10,knee+12],[5,ankle-12],[5,ankle])+" Q"+right([3,ankle+9],[6,ankle+13])+
  " H"+(c+19)+" Q"+right([23,ankle+13],[23,ankle+8])+" L"+right([18,ankle])+
  " C"+right([18,ankle-13],[c-kneeOuter,knee+18],[c-kneeOuter,knee])+
  " C"+right([c-kneeOuter,knee-17],[hip,h+19],[hip,h])+
  " C"+right([hip,h-12],[waist,w+10],[waist,w])+" C"+right([waist,w-12],[bust,chest+13],[bust,chest])+
  " Q"+right([innerShoulder+1,sh+12],[shoulder,sh+4])+" C"+right([shoulder-4,sh-3],[17,sh-4],[12,sh-8])+
  " Q"+right([8,sh-12],[9,jaw-3])+" Z";
 const head="M"+points(c,crown)+" C"+points(c+18,crown,c+18,jaw-14,c+12,jaw-6)+
  " Q"+points(c+6,jaw,c,jaw)+" Q"+points(c-6,jaw,c-12,jaw-6)+" C"+points(c-18,jaw-14,c-18,crown,c,crown)+" Z";
 const construction=guide("M"+left([23,sh+1])+" Q"+left([16,sh+9],[1,sh+8])+" M"+right([23,sh+1])+" Q"+right([16,sh+9],[1,sh+8]))+
  guide("M"+left([bust-1,chest])+" Q"+left([bust*.53,chest+12],[2,chest+5])+" M"+right([bust-1,chest])+" Q"+right([bust*.53,chest+12],[2,chest+5]))+
  guide("M"+left([waist-2,w])+" Q"+points(c,w+5,c+waist-2,w))+
  guide("M"+left([hip-1,h])+" Q"+left([hip*.50,h+6],[0,crotch-1])+" Q"+right([hip*.50,h+6],[hip-1,h]))+
  guide("M"+points(c,sh+8,c,crotch-2),"2 3")+
  guide("M"+points(kneeOuter+3,knee-2,kneeOuter+10,knee+4,c-13,knee)+" M"+points(2*c-kneeOuter-3,knee-2,2*c-kneeOuter-10,knee+4,c+13,knee));
 const center=guide("M"+points(c,crown+3,c,jaw-8)+" M"+points(c-12,jaw-19,c+12,jaw-19),"2 3");
 return {base:armDraw+'<g transform="translate(260) scale(-1 1)">'+armDraw+'</g>'+outline(torso,'data-body-outline="front"')+outline(head)+center+construction,
  shoulderX:c-shoulder,bagX:c+hip,handX:c+handX};
}

function sideFigure(b){
 const {y,p,sections}=b;
 const sh=y(p.shoulder), chest=b.chestY, w=y(p.waist), h=y(p.hip),k=y(p.knee),a=y(p.ankle),cr=y(p.crotch);
 const top=y(0),jaw=y(p.height*.123);
 const chestFront=c+sections.chest.depth*1.22, chestBack=c-sections.chest.depth*.78;
 const waistFront=c+sections.waist.depth*1.03, waistBack=c-sections.waist.depth*.97;
 const hipFront=c+sections.hip.depth*.82,hipBack=c-sections.hip.depth*1.18;
 const silhouette="M"+points(c-5,jaw-4)+" Q"+points(c-10,sh-11,c-15,sh)+" C"+
  points(chestBack,sh+13,chestBack,chest-4,chestBack,chest)+" Q"+points(waistBack,w-12,waistBack,w)+
  " C"+points(waistBack,w+12,hipBack,h-15,hipBack,h)+" C"+points(hipBack,h+18,c-12,k-23,c-11,k)+
  " Q"+points(c-13,k+25,c-9,a)+" Q"+points(c-13,a+12,c-6,a+13)+" H"+(c+21)+
  " Q"+points(c+26,a+8,c+17,a+5)+" L"+points(c+9,a+1)+" C"+points(c+5,a-13,c+10,k+17,c+13,k)+
  " C"+points(c+16,k-14,hipFront,cr+18,hipFront,h)+" C"+points(hipFront,h-11,waistFront,w+11,waistFront,w)+
  " C"+points(waistFront,w-12,chestFront,chest+12,chestFront,chest)+" Q"+points(chestFront,chest-7,c+13,sh+10)+
  " Q"+points(c+2,sh,c+4,jaw-4)+" Z";
 const face="M"+points(c-5,top)+" C"+points(c+10,top,c+16,top+12,c+15,top+17)+" L"+
  points(c+20,top+24)+" L"+points(c+15,top+26)+" Q"+points(c+17,jaw,c+8,jaw)+" C"+
  points(c-7,jaw,c-11,jaw-10,c-14,jaw-16)+" Q"+points(c-19,top+3,c-5,top)+" Z";
 const arm=guide("M"+points(c-8,sh+2,c+5,sh+3)+" Q"+points(c+11,sh+12,c+8,sh+27)+" Q"+points(c+7,w,c+11,h+13)+
  " q4 9 0 13 q-3 0 -6 -10 Q"+points(c-2,w+3,c-9,sh+23)+" Q"+points(c-12,sh+8,c-8,sh+2));
 return {base:outline(silhouette,'data-body-outline="side"')+outline(face)+arm+
  guide("M"+points(chestBack,chest,chestFront,chest)+" M"+points(waistBack,w,waistFront,w)+" M"+points(hipBack,h,hipFront,h),"2 3"),
  shoulderX:c,bagX:hipFront,handX:c+11};
}

function rule(y,name,measured){
 const d="M25 "+y+" H235";
 return guide(d,measured?"3 3":"2 5")+mark(27,y-4,name);
}
export function figure(profile,kind,side){
 const p=anchors(profile),s=278/p.height,y=n=>round(16+n*s);
 const sections=torsoSections(profile,s);
 const chestY=y(p.shoulder+Math.min((p.waist-p.shoulder)*.55,p.height*.105));
 const measures=rule(chestY,"CHEST",profile.chest)+rule(y(p.waist),"WAIST",profile.waist)+rule(y(p.hip),"HIP",profile.hip);
 const b={p,s,y,sections,chestY,chestWidth:sections.chest.width,waistWidth:sections.waist.width,hipWidth:sections.hip.width};
 const model=side?sideFigure(b):frontFigure(b);
 return {...b,...model,base:model.base+measures+(kind==="clothing"?rule(y(p.knee),"KNEE",false)+rule(y(p.ankle),"ANKLE",false):"")};
}

