import {bagPosition,clothingPosition,necklaceDrop} from "./model.mjs";
import {figure} from "./figure.mjs";

const tones=["#245344","#9b533e","#5d577b"];
const stroke="#9b9fa0";
const cloth="#f8f7f3";
const label=(x,y,str)=>'<text x="'+x+'" y="'+y+'" fill="#3d4b40" font-family="system-ui" font-size="9">'+str+'</text>';
const path=(d,fill,line=stroke,width=1.2)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+line+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round"/>';
const line=(x,y,x2,y2,color=stroke,dash="")=>'<line x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'" stroke="'+color+'" stroke-dasharray="'+dash+'" />';
const rect=(x,y,w,h,c,opacity=1,rx=3)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+c+'" fill-opacity="'+opacity+'"/>';
const ellipse=(x,y,rx,ry,c,fill="none",width=1.5)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" stroke="'+c+'" stroke-width="'+width+'" fill="'+fill+'"/>';
const paper="#fdfcf8";
const skinLight=paper;
const ink="#30363a";
const detail=(d,color=ink,width=.8)=>path(d,"none",color,width);

function leatherBag(x,y,w,h,color,side,estimated){
 const r=Math.min(5,w*.13,h*.19);
 const panel="M"+r+" 0 H"+(w-r)+" Q"+w+" 0 "+w+" "+r+" V"+(h-r)+" Q"+w+" "+h+" "+(w-r)+" "+h+" H"+r+" Q0 "+h+" 0 "+(h-r)+" V"+r+" Q0 0 "+r+" 0 Z";
 const highlight=color,edge=color;
 const front=detail("M"+(w*.035)+" "+(h*.18)+" Q"+(w*.52)+" "+(h*.34)+" "+(w*.965)+" "+(h*.18),color,.8)+
  detail("M"+(w*.06)+" "+(h*.76)+" V"+(h*.9)+" H"+(w*.94)+" V"+(h*.76),color,.6)+
  rect(w*.425,h*.24,w*.15,h*.13,highlight,.98,1)+rect(w*.465,h*.275,w*.07,h*.06,edge,1,.35);
 const profile=detail("M"+(w*.23)+" 1 L"+(w*.16)+" "+(h*.91)+" H"+(w*.81)+" L"+(w*.73)+" 1",highlight,.8);
 const hardware=side?"":ellipse(w*.13,h*.075,1.7,1.4,highlight,"none",.7)+ellipse(w*.87,h*.075,1.7,1.4,highlight,"none",.7);
 return '<g transform="translate('+x+' '+y+')" opacity="'+(estimated?.64:1)+'">'+
  path(panel,paper,edge,1.15)+(side?profile:front)+hardware+'</g>';
}
function garmentShape(b,type,start,end,color){
 const left=130-b.chestWidth,right=130+b.chestWidth;
 const scale=b.s;
 const length=end-start;
 let outline,folds;
 if(type==="top"||type==="dress"){
  const sleeve=start+Math.min(27,length*.37);
  const inset=type==="dress"?Math.min(18,length*.12):0;
  outline="M117 "+start+" Q130 "+(start+15)+" 143 "+start+" L164 "+(start+3)+" Q174 "+(start+7)+" 179 "+sleeve+" L162 "+(sleeve+3)+" L"+right+" "+(sleeve-5)+" Q"+(right-5)+" "+(start+length*.53)+" "+(right+inset)+" "+end+" L"+(left-inset)+" "+end+" Q"+(left+5)+" "+(start+length*.53)+" "+left+" "+(sleeve-5)+" L98 "+(sleeve+3)+" L81 "+sleeve+" Q86 "+(start+7)+" 96 "+(start+3)+" Z";
  folds="M98 "+(start+7)+" L"+left+" "+(sleeve-5)+" M162 "+(start+7)+" L"+right+" "+(sleeve-5)+" M110 "+(end-2)+" q4 -9 3 -14 M150 "+(end-2)+" q-4 -9 -3 -14";
 }else if(type==="skirt"){
  const width=b.hipWidth+Math.min(21,length*.1);
  outline="M"+(130-b.waistWidth)+" "+start+" H"+(130+b.waistWidth)+" Q"+(130+width*.84)+" "+(start+length*.42)+" "+(130+width)+" "+end+" H"+(130-width)+" Q"+(130-width*.84)+" "+(start+length*.42)+" "+(130-b.waistWidth)+" "+start+" Z";
  folds="M"+(130-b.waistWidth+2)+" "+(start+5)+" H"+(130+b.waistWidth-2)+" M119 "+(start+8)+" L108 "+(end-3)+" M140 "+(start+8)+" L151 "+(end-3);
 }else{
  const waist=b.y(b.p.waist);
  const crotch=Math.min(end-1,b.y(b.p.crotch));
  outline="M"+(130-b.waistWidth)+" "+waist+" H"+(130+b.waistWidth)+" Q165 "+(crotch-7)+" 160 "+(crotch+6)+" L153 "+end+" H136 L130 "+crotch+" L124 "+end+" H107 L100 "+(crotch+6)+" Q95 "+(crotch-7)+" "+(130-b.waistWidth)+" "+waist+" Z";
  folds="M107 "+(waist+5)+" H153 M130 "+(waist+5)+" v"+Math.max(0,Math.min(crotch-waist-5,22*scale));
 }
 return '<g fill-opacity=".065">'+path(outline,color,color,1.2)+detail(folds,color,.72)+'</g>';
}
export function drawing(kind,profile,items,view,carry,side=false){
 let base="", overlays="", viewBox="0 4 260 306";
 if(kind==="bag"||kind==="clothing"){
  const b=figure(profile,kind,side);
  base=b.base;
  items.forEach(({item,i})=>{
   const c=tones[i],dash=i?"4 3":"";
   if(kind==="bag"){
    const p=bagPosition(profile,item,carry);
    if(!item.width||!item.height||(side&&!item.depth))return;
    const w=(side?item.depth:item.width)*b.s,h=item.height*b.s;
    const x=side?b.bagX-3:carry==="hand"?b.handX-w*.47:b.bagX+9-w/2;
    const y=p.top==null?b.y(b.p.hip):b.y(p.top);
    if(p.range)overlays+=rect(x-5,b.y(p.range[0]),w+10,(p.range[1]-p.range[0])*b.s+h,c,.10);
    if(p.top!=null&&carry!=="hand"){
     const sh=b.y(b.p.shoulder);
     const strap=side?"M"+b.shoulderX+" "+sh+" Q"+(x+3)+" "+((sh+y)/2)+" "+(x+w*.5)+" "+y:carry==="shoulder"?"M"+(x+3)+" "+y+" Q"+(b.bagX+8)+" "+(sh-11)+" "+(x+w-3)+" "+y:"M"+b.shoulderX+" "+(sh+5)+" Q121 "+(sh+24)+" "+(x+w*.87)+" "+y;
     overlays+=detail(strap,c,2.65)+detail(strap,paper,1.1);
    }
    if(!side&&carry==="hand")overlays+=path("M"+(x+w*.22)+" "+y+" q"+(w*.28)+" -24 "+(w*.56)+" 0","none",c,2);
    overlays+=leatherBag(x,y,w,h,c,side,p.top==null);
   }else{
    const type=item.type||view;
   const g=clothingPosition(profile,item,type);
    if(!g)return;
    const start=b.y(g.start),end=b.y(g.end);
    overlays+=garmentShape(b,type,start,end,c)+line(72,start,187,start,c,"3 4")+line(65,end,202,end,c,dash)+ellipse(202,end,2.5,2.5,c,c)+label(210,end+3,String.fromCharCode(65+i));
   }
  });
 } else if(kind==="necklace"){
  const neck=profile.neck||36, s=4.25, nw=neck/Math.PI*s;
  viewBox="0 0 260 280";
  base=path("M"+(130-nw/2)+" 42 L"+(130-nw/2)+" 82 Q96 96 58 101 Q21 112 13 157 L7 280 H253 L247 157 Q239 112 202 101 Q164 96 "+(130+nw/2)+" 82 L"+(130+nw/2)+" 42 Z",paper)+path("M"+(130-nw/2-5)+" 83 Q130 139 "+(130+nw/2+5)+" 83 Q180 98 205 103 Q239 111 247 157 L253 280 H7 L13 157 Q21 111 55 103 Q80 98 "+(130-nw/2-5)+" 83 Z",cloth)+detail("M49 109 Q75 96 103 102 M157 102 Q185 96 211 109",stroke,1.2)+detail("M73 194 Q130 223 187 194 M45 130 Q38 185 44 255 M215 130 Q222 185 216 255",stroke,.85)+line(30,103,230,103,stroke,"4 5")+label(32,98,"COLLARBONE");
  base=path("M"+(130-nw*.59)+" 16 Q130 8 "+(130+nw*.59)+" 16 Q"+(130+nw*.64)+" 34 "+(130+nw*.49)+" 47 Q130 66 "+(130-nw*.49)+" 47 Z",skinLight,ink,.85)+base;
  items.forEach(({item,i})=>{
   const d=necklaceDrop(item,neck);if(d==null)return;
   const y=78+d*s,c=tones[i];
   overlays+=path("M"+(130-nw/2)+" 78 C"+(126-nw/2)+" "+(78+(y-78)*.7)+" 116 "+y+" 130 "+y+" C144 "+y+" "+(134+nw/2)+" "+(78+(y-78)*.7)+" "+(130+nw/2)+" 78","none",c,2);
   if(item.pendant){const h=item.pendant*s,w=Math.min(8,h*.34);overlays+=ellipse(130,y+1.2,1.6,1.4,c,"none",.8)+path("M130 "+y+" Q"+(130+w)+" "+(y+h*.36)+" "+(130+w)+" "+(y+h*.59)+" Q"+(130+w)+" "+(y+h)+" 130 "+(y+h)+" Q"+(130-w)+" "+(y+h)+" "+(130-w)+" "+(y+h*.59)+" Q"+(130-w)+" "+(y+h*.36)+" 130 "+y+" Z",c,c,.65)+detail("M"+(130-w*.65)+" "+(y+h*.55)+" Q"+(130-w*.75)+" "+(y+h*.79)+" 130 "+(y+h*.87),paper,.7);}
   overlays+=line(139,y,211,y,c,"3 4")+label(216,y+3,String.fromCharCode(65+i));
  });
 }else{
  viewBox="0 0 260 260";
  if(kind==="earring"){
   const s=22,ear=(profile.ear||6)*s,top=50,pierce=top+ear*.82;
   base=path("M116 "+top+" C160 "+(top-16)+" 170 "+(top+ear*.27)+" 155 "+(top+ear*.5)+" C144 "+(top+ear*.65)+" 151 "+(top+ear*.86)+" 131 "+(top+ear)+" Q105 "+(top+ear+4)+" 104 "+(top+ear*.76)+" Q87 "+(top+ear*.15)+" 116 "+top+" Z",paper)+path("M109 "+(top+ear*.63)+" Q98 "+(top+ear*.17)+" 125 "+(top+ear*.12)+" Q151 "+(top+ear*.11)+" 145 "+(top+ear*.44),"none");
   base+=detail("M132 "+(top+ear*.22)+" C112 "+(top+ear*.28)+" 113 "+(top+ear*.42)+" 132 "+(top+ear*.51)+" Q139 "+(top+ear*.55)+" 132 "+(top+ear*.68)+" M118 "+(top+ear*.62)+" Q126 "+(top+ear*.72)+" 138 "+(top+ear*.72),stroke,1.3);
   items.forEach(({item,i})=>{const c=tones[i];if(item.diameter)overlays+=ellipse(124,pierce+item.diameter*s*.5,item.diameter*s*.38,item.diameter*s*.5,c,"none",2.7)+ellipse(124,pierce,2.8,2.8,"#ad8952",c,.8);if(item.length){const end=pierce+item.length*s;overlays+=line(124,pierce,124,end-3,c)+path("M124 "+(end-8)+" l4 4 -4 4 -4 -4 Z",c,"#bd9d65",.9);}});
  }else if(kind==="ring"){
   const s=24, diameter=(profile.finger||5.5)/Math.PI*s;
   const x=130-diameter/2,r=130+diameter/2;
   base=path("M"+x+" 222 L"+(x+1)+" 83 Q"+(x-1)+" 42 130 39 Q"+(r+1)+" 42 "+(r-1)+" 83 L"+r+" 222 Z",skinLight,ink,.8)+rect(130-diameter*.27,48,diameter*.54,32,"#f5f4ef",.85,7)+detail("M"+(x+4)+" 104 Q130 109 "+(r-4)+" 104 M"+(x+5)+" 111 Q130 115 "+(r-5)+" 111",stroke,.95)+line(65,135,195,135,stroke,"4 5");
   items.forEach(({item,i})=>{const c=tones[i];if(item.diameter)overlays+=ellipse(130,136,item.diameter*s/2,7,c,"none",3);if(item.face){const w=item.face*s/2;overlays+=path("M"+(130-w)+" 129 L"+(130-w*.66)+" 120 H"+(130+w*.66)+" L"+(130+w)+" 129 L"+(130+w*.65)+" 138 H"+(130-w*.65)+" Z",c,"#c7a36a",1.1)+detail("M"+(130-w)+" 129 H"+(130+w)+" M"+(130-w*.66)+" 120 L130 129 L"+(130+w*.65)+" 138","#fff0d1",.75);}});
  }else{
   const s=12, wrist=(profile.wrist||16)/Math.PI*s;
   base=path("M"+(130-wrist*.8)+" 260 Q"+(130-wrist/2)+" 177 "+(130-wrist/2)+" 123 Q97 99 93 64 Q93 52 103 61 L115 84 L119 23 Q123 14 128 24 L130 65 L137 16 Q142 9 147 20 L146 66 L154 28 Q161 22 164 31 L158 75 L170 56 Q177 50 179 62 L169 100 Q163 114 "+(130+wrist/2)+" 123 Q"+(130+wrist/2)+" 177 "+(130+wrist*.8)+" 260 Z",paper);
   base+=detail("M117 85 Q133 94 149 83 M111 103 Q130 114 153 100 M"+(133-wrist/2)+" 131 Q130 138 "+(127+wrist/2)+" 131 M122 34 L123 57 M139 28 L138 56 M155 42 L151 61",stroke,.85);
   items.forEach(({item,i})=>{const d=item.diameter||item.length/Math.PI;if(d){const w=d*s/2,y=136+i*3,c=tones[i];overlays+=ellipse(130,y,w,11,c,"none",item.diameter?3:2);if(!item.diameter){for(const offset of [-.72,-.38,0,.38,.72])overlays+=ellipse(130+w*offset,y+Math.sqrt(1-offset*offset)*11,2.6,2.3,"#d5b77b",c,.8);}}});
  }
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+viewBox+'" role="img" aria-label="Estimated scaled '+kind+' diagram">'+base+overlays+'</svg>';
}
