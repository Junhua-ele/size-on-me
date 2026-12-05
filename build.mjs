import { copyFileSync,mkdirSync,readdirSync,readFileSync,writeFileSync } from "node:fs";
import { build as bundle } from "esbuild";
import { escapeHtml,lookupAbout,lookupDiscovery,lookupFeedback,lookupMetadata,lookupPage,lookupPages } from "./size-lookup/content.mjs";
import { anchors,kinds,ringSizes } from "./dist/model.mjs";
import { tryOnTypes } from "./dist/try-on-context.mjs";
import { pricingPage } from "./pricing.mjs";
import { garmentMeasuringGuide, handbagSizeVisualizer, necklaceLengths, strapDropDiagram, toolSeo } from "./seo-content.mjs";
import { acceptableUseContent, supportLink, termsContent } from "./policies.mjs";

const origin=new URL(process.argv[2]||"https://sizechart2.com").origin;
const site="Size on Me";
const paths={bags:"/bag-size-visualizer/",jewelry:"/jewelry-size-visualizer/",clothing:"/clothing-length-visualizer/"};
const guideData=[
 ["strap-drop","How to measure strap drop","Hang the bag from its strap. Measure straight down from the inside peak of the strap to the top edge of the bag. For an adjustable strap, measure both ends of the range. For crossbody placement, measure the vertical drop from your shoulder to the top of a reference bag while wearing it the same way.","bag"],
 ["necklace-length","How to measure a necklace","Unfasten the chain, lay it flat, and measure the wearable length from clasp to closing ring. If the chain has an extender, record the length you actually use. Measure pendants separately from the point where they hang to their bottom edge.","necklace"],
 ["garment-length","How to measure garment length","For shoulder-to-hem length, lay the garment flat and measure from the shoulder point stated by the retailer. For a skirt, use the top of the waistband when the listing specifies waist-to-hem. Measure a pants inseam from the crotch seam to the hem, and an outseam from the waistband to the hem.","clothing"]
];
const notes={
 bag:"Measure the exterior bag body without handles. Strap drop is the vertical distance from the inside peak of the strap to the top of the bag. If only the total strap length is listed, you can still compare bag size.",
 necklace:"Measure the usable chain length, including the part of the extension you actually wear. Add pendant height for a separate pendant-bottom estimate.",
 bracelet:"Use wrist circumference for a flexible bracelet and inside diameter for a rigid bangle. For rigid designs, measure around the widest point of your hand with the thumb tucked.",
 earring:"Use the diameter for a hoop or stud, and measure the full drop from piercing to bottom for a dangling design.",
 ring:"Measure the inside diameter of a ring that fits, or enter your finger circumference in My measurements. Check the seller’s own sizing chart before ordering.",
 clothing:"Check where the retailer starts measuring. Shoulder-to-hem, waist-to-hem, inseam and outseam use different reference points."
};
const categories=Object.entries(paths).map(([key,url])=>'<a data-category="'+key+'" href="'+url+'">'+key[0].toUpperCase()+key.slice(1)+'</a>').join("");
const siteHeader = (route, { toolControls = true } = {}) => {
 const current = href => route === href ? ' aria-current="page"' : "";
 return `<header><div class="wrap bar"><a class="brand" href="/"><svg class="mark" width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect x="4" y="5" width="19" height="16" rx="3" fill="none" stroke="currentColor"/><path d="M8 6v5m4-5v3m4-3v5m4-5v3" fill="none" stroke="currentColor"/></svg>Size on Me</a><nav aria-label="Main navigation">${categories}<a href="/size-charts/">Size charts</a><a href="/ai-try-on/"${current("/ai-try-on/")}>AI Try-On</a><a href="/pricing/"${current("/pricing/")}>Pricing</a><a href="/account/"${current("/account/")}>Account</a></nav>${toolControls ? '<div class="bar-right"><button type="button" id="units" data-action="units">cm / in</button><button type="button" data-action="profile">My measurements</button></div>' : ""}</div></header>`;
};
const siteFooter = (extra = "") => `<footer><div class="wrap"><a class="brand" href="/">Size on Me</a><nav aria-label="Site information"><a href="/methodology/">Methodology</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/acceptable-use/">Acceptable Use Policy</a><a href="/contact/">Feedback</a>${supportLink}</nav>${extra}</div></footer>`;
const guides=()=>'<section class="guides"><h2>How to measure</h2><div class="guide-grid">'+guideData.map(([slug,title,content])=>'<article class="guide-card"><h3><a href="/guides/'+slug+'/">'+title+'</a></h3><p>'+content.split(". ")[0]+'.</p></article>').join("")+'</div></section>';
const link=key=>'/'+kinds[key].path+'/';
const jewelryLinks=["necklace","bracelet","earring","ring"].map(key=>'<li><a href="'+link(key)+'">'+kinds[key].title+'</a> · '+notes[key]+'</li>').join("");
const workspace=previewTitle=>'<section class="studio" id="studio"><nav class="category" id="jewelry-links" aria-label="Jewelry tools" hidden></nav><div class="entry-actions actions" aria-label="Start a comparison"><button type="button" class="solid" data-action="paste" aria-controls="editor" aria-pressed="false">Paste product specs</button><button type="button" data-action="manual" aria-controls="editor" aria-pressed="false">Enter dimensions</button><button type="button" data-action="demo">Try example</button></div><section class="editor" id="editor" aria-label="Product measurements"><div class="panel-head"><h2>Product measurements</h2></div><div class="body-panel" id="editor-body"></div></section><section class="preview" aria-label="Preview"><div class="visual-head"><h2 id="preview-title" tabindex="-1">'+escapeHtml(previewTitle)+'</h2><div class="actions" id="view-buttons"></div></div><div id="visuals" class="visuals"></div><div id="three-stage" class="three-stage" hidden><canvas tabindex="0" role="img" aria-label="Interactive 3D comparison. Drag to rotate or use arrow keys. Press plus or minus to zoom."></canvas><div class="three-captions"></div></div><p id="three-status" class="three-status" role="status"></p><div id="bag-preview-controls" class="bag-preview-controls"></div><div class="summary" id="results" aria-live="polite"></div><div class="preview-actions actions"><button type="button" data-action="swap">Swap A/B</button><button type="button" data-action="share">Share comparison</button><button type="button" data-action="export">Download diagram</button></div><details class="body-adjustment" id="body-adjustment"><summary>Adjust body measurements (optional)</summary><div id="body-adjustment-fields"></div></details></section></section>';
const profile='<dialog id="profile-dialog"><h2>My measurements</h2><p>Measurements stay in this browser. Use a tape measure for the fields you want to calibrate.</p><div class="fields" id="profile-fields"></div><form method="dialog" class="actions"><button class="solid">Done</button><button type="button" data-action="clear-profile">Clear measurements</button></form></dialog>';
const sharing='<dialog id="share-dialog"><h2>Share comparison</h2><p>The link includes item measurements and view settings. People with access to this site can open it.</p><label><input type="checkbox" id="include-body" style="width:auto;min-height:0"> Include my measurements</label><label for="share-link" class="wide">Comparison link</label><input type="url" id="share-link" readonly><p id="share-status" role="status"></p><form method="dialog" class="actions"><button type="button" class="solid" data-action="copy">Copy link</button><button>Done</button></form></dialog>';
const indexedPages=new Map();
function page(route,title,desc,content,tool="",index=true){
 const type=tryOnTypes.get(tool);
 if(type||tool==="compare"){
  const entry='<p class="try-on-entry" data-try-on-entry><a href="/ai-try-on/'+(type?'?type='+type:'')+'">'+(tool==="bag"?'Try this bag on my photo':'Try this item on my photo')+'</a></p>';
  const galleryAnchor=tool==='bag'?'bag-example':tool==='clothing'?'clothing-example':type?'jewelry-example':'examples';
  const gallery='<p class="try-on-entry" data-try-on-gallery><a href="/ai-try-on/#'+galleryAnchor+'">See AI try-on examples</a></p>';
 content=content.replace('</div><details class="body-adjustment"', '</div>'+entry+gallery+'<details class="body-adjustment"');
 }
 const dir="dist"+route;
 mkdirSync(dir,{recursive:true});
 const lookup=route==="/size-charts/";
 const metadata=lookupPages[route];
 if(metadata){ title=metadata.title; desc=metadata.description; }
 if(index)indexedPages.set(route,{title,description:desc});
 const siteVerification = route === "/" && origin === "https://sizechart2.com"
  ? '<meta name="waffo-verify" content="2829a14ec36a60a33685b57537a6a2e3">' : "";
 const schema=metadata?lookupMetadata(route,origin,site):(tool&&tool!=="compare")?'<script type="application/ld+json">'+JSON.stringify({"@context":"https://schema.org","@type":"WebApplication",name:title,description:desc,applicationCategory:"LifestyleApplication",operatingSystem:"Any",offers:{"@type":"Offer",price:0,priceCurrency:"USD"}})+'</script>':"";
 writeFileSync(dir+"index.html",'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+(metadata?escapeHtml(title):title)+' | '+site+'</title><meta name="description" content="'+(metadata?escapeHtml(desc):desc)+'">'+(index?(origin?'<link rel="canonical" href="'+origin+route+'">':""):'<meta name="robots" content="noindex">')+'<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/style.css">'+(route==="/pricing/"?'<link rel="stylesheet" href="/pricing.css">':"")+(lookup||route.startsWith("/size-charts/")||route==="/contact/"?'<link rel="stylesheet" href="/size-lookup.css">':"")+schema+siteVerification+'</head><body data-tool="'+tool+'"><a href="#main" class="skip">Skip to content</a>'+siteHeader(route)+'<main class="wrap" id="main">'+content+'</main>'+siteFooter()+profile+sharing+'<script type="module" src="/app.mjs"></script>'+(lookup?'<script type="module" src="/lookup-assets/client.js"></script>':'')+(route==="/contact/"?'<script type="module" src="/site-feedback.mjs"></script>':'')+'</body></html>');
}
const hero=(title,subtitle)=>'<div class="hero"><div><h1>'+title+'</h1><p>'+subtitle+'</p></div><p class="hero-aside">Compare product dimensions on the same body reference.</p></div>';
const studio=(title,subtitle,more,previewTitle=kinds.bag.title)=>hero(title,subtitle)+'<nav class="category" aria-label="Preview categories">'+categories+'</nav><div id="tool">'+workspace(previewTitle)+'</div>'+more;
// The home page reads its section order from size-lookup/home.json, so the order can change without touching this file.
const homeContent=JSON.parse(readFileSync(new URL("./size-lookup/home.json",import.meta.url),"utf8"));
// Home is the question router described by the payload's "home" block; the size-chart sections stay untouched for /size-charts/.
const homePage=homeContent.home??{
 title:"Size charts and on-body previews",
 description:"See how a bag, necklace or garment measures up on you. Enter product dimensions or paste a listing and compare at the same scale.",
 h1:"See how it sizes up on you",
 heroText:"Compare bags, jewelry and clothing on a body reference you can adjust to your measurements.",
 sections:homeContent.sections,
};
const homeIsTool=section=>section.id==="tool"||section.id==="tool-first"||/^tool\b/i.test(section.title??"");
const homeTargets={bag:"/handbag-size-visualizer/",necklace:link("necklace"),clothing:link("clothing"),jewelry:paths.jewelry,charts:"/size-charts/"};
const homeHref=href=>homeTargets[href]??href;
const homeItem=({title,body,href})=>'<li>'+(href?'<a href="'+escapeHtml(homeHref(href))+'"><strong>'+escapeHtml(title)+'</strong></a>':'<strong>'+escapeHtml(title)+'</strong>')+(body?': '+escapeHtml(body):"")+'</li>';
const homeList=items=>items?.length?'<ul>'+items.map(homeItem).join("")+'</ul>':"";
const homeLinkList=links=>links?.length?'<ul class="tool-links">'+links.map(({href,label})=>'<li><a href="'+escapeHtml(homeHref(href))+'">'+escapeHtml(label)+'</a></li>').join("")+'</ul>':"";
const homeNotesBlock=section=>'<section class="guides" id="'+escapeHtml(section.id)+'"><h2>'+escapeHtml(section.title)+'</h2>'
 +(section.body?'<p>'+escapeHtml(section.body)+'</p>':'')
 +homeList(section.items)+homeLinkList(section.links)
 +(section.table?'<p><a href="/size-charts/#'+escapeHtml(section.id)+'">See the full table on the size chart page</a></p>':'')
 +'</section>';
const homeToolBlock=section=>hero(escapeHtml(homePage.h1),escapeHtml(homePage.heroText))
 +'<nav class="category" aria-label="Preview categories">'+categories+'</nav>'
 +'<section class="guides" id="'+escapeHtml(section.id)+'"><h2>'+escapeHtml(section.title)+'</h2>'
 +(section.body?'<p>'+escapeHtml(section.body)+'</p>':'')+'</section>'
 +'<div id="tool">'+workspace(kinds.bag.title)+'</div>'
 +homeList(section.items)
 +'<p class="sizing-lookup-link"><a href="/size-charts/">Look up an international clothing size</a></p>';
const homeBlocks=homePage.sections.map(section=>homeIsTool(section)?homeToolBlock(section):homeNotesBlock(section));
if(!homePage.sections.some(homeIsTool))homeBlocks.unshift(homeToolBlock({id:"tool-first",title:"Tool first: paste specs or enter dimensions"}));
page("/",homePage.title,homePage.description,homeBlocks.join("")+guides(),"bag");
const strapGuidePath="/guides/strap-drop/";
const crossbodyExampleId="crossbody-example";
const crossbodyExampleRows=kinds.bag.demo.slice(0,2).map(({width,height,depth,drop},index)=>
 [index===0?"Bag A":"Bag B", width+" × "+height+" × "+depth+" cm", drop+" cm",
  index===0?"About 4.7 cm above the hip":"Near the hip"]);
const crossbodyExample=`<section class="guides" id="${crossbodyExampleId}">
  <h2>Crossbody bag fit example</h2>
  <p>A crossbody bag often sits near the hip. To find a position you like, compare the listed strap and bag dimensions with a bag you can already reach comfortably.</p>
  <p>In the default 3D standing preview, the smaller bag sits a little above the hip and the larger bag sits near the hip. Both are shown on the same 165 cm (about 5 ft 5 in) reference figure.</p>
  <table class="comparison-table">
   <caption>Default crossbody comparison</caption>
   <thead><tr><th scope="col">Bag</th><th scope="col">Width × height × depth</th><th scope="col">Strap drop</th><th scope="col">Estimated top of bag</th></tr></thead>
   <tbody>${crossbodyExampleRows.map(([label,dimensions,drop,position])=>`<tr><th scope="row">${label}</th><td>${dimensions}</td><td>${drop}</td><td>${position}</td></tr>`).join("")}</tbody>
  </table>
  <p>Both the bag dimensions and strap drop change in this example. The tool infers total strap length from the entered drop, and your own measurements can change where the bag sits. See <a href="/methodology/">how the estimate works</a>.</p>
 </section>`;
for(const [key,k] of Object.entries(kinds)){
 const seo=toolSeo[key]??{};
 const guideLink=seo.guide?`<p><a href="/guides/${seo.guide[0]}/">${seo.guide[1]}</a>.</p>`:"";
 const more='<section class="guides"><h2>Where to measure</h2><p class="muted">'+notes[key]+'</p>'+guideLink+(key==="bag"?'<p>Read the <a href="'+strapGuidePath+'">strap drop measuring guide</a>, including what to measure if the seller lists total strap length.</p>':"")+(key==="ring"?'<div class="reading" style="min-height:0;padding:12px 0"><table class="comparison-table"><caption>US ring size chart by inside diameter</caption><thead><tr><th scope="col">US size</th><th scope="col">Inside diameter (mm)</th></tr></thead><tbody>'+ringSizes.map(([size,mm])=>'<tr><td>'+size+'</td><td>'+mm+'</td></tr>').join("")+'</tbody></table><p>If you measure about 17.3 mm across the inside of a ring that fits, the chart points to about a US size 7. Match the inside edge with the <a href="/ring-size-guide/print/">printable ring size template</a> at 100% scale.</p></div>':"")+'</section>';
 const intro=seo.intro??"Enter dimensions or paste product specs to compare items at the same scale.";
 const extra=key==="bag"?crossbodyExample:seo.extra??"";
 page(link(key),k.title,seo.description??notes[key],studio(k.title,intro,more+extra,k.title),key);
}
// New page: handbag size visualizer. The first screen is the tool; the copy comes from the seo-content payload.
const handbag=handbagSizeVisualizer;
const handbagBody=anchors({height:165});
const handbagTorso=Math.round(handbagBody.hip-handbagBody.shoulder);
const handbagField=(bag,field,label,value)=>'<label>'+label+' <input type="number" inputmode="decimal" id="bag-'+bag+'-'+field+'" data-bag="'+bag+'" data-field="'+field+'" min="0" step="0.5" value="'+value+'"></label>';
const handbagBagFields=(bag,label,values)=>'<h3>'+label+'</h3><div class="fields">'
 +handbagField(bag,"width","Width",values.width)+handbagField(bag,"height","Height",values.height)
 +handbagField(bag,"depth","Depth",values.depth)+handbagField(bag,"drop","Strap drop",values.drop)+'</div>';
const handbagTool='<section class="studio" id="handbag-tool" aria-label="Handbag size visualizer">'
 +'<section class="editor" aria-label="Bag measurements"><div class="panel-head"><h2>Bag measurements</h2></div><div class="body-panel" id="bag-editor-body">'
 +'<div class="fields"><label>Units <select id="bag-unit" data-unit><option value="cm" selected>Centimetres</option><option value="in">Inches</option></select></label>'
 +'<label>Body height <input type="number" inputmode="decimal" id="body-height" data-body="height" min="120" max="220" step="1" value="165"></label>'
 +'<label>Shoulder-to-hip torso <input type="number" inputmode="decimal" id="body-torso" data-body="torso" min="24" max="70" step="1" value="'+handbagTorso+'"></label></div>'
 +handbagBagFields("a","Bag A",{width:20,height:11,depth:7,drop:49})
 +handbagBagFields("b","Bag B",{width:26,height:15,depth:8,drop:53})
 +'<p class="muted">Measure the bag body without handles. Strap drop runs straight down from the inside peak of the strap to the top edge of the bag.</p>'
 +'</div></section>'
 +'<section class="preview" aria-label="Preview"><div class="visual-head"><h2 id="bag-preview-title" tabindex="-1">On the body</h2></div>'
 +'<div id="bag-visuals" class="visuals" style="--count:2"></div>'
 +'<div class="summary" id="bag-summary" aria-live="polite"><p>Enter bag measurements to draw both bags on the same body reference.</p></div>'
 +'<noscript><p class="muted">Enable JavaScript to draw the bags on the body reference.</p></noscript>'
 +'</section></section>';
const handbagHero='<div class="hero"><div><h1>'+escapeHtml(handbag.h1)+'</h1><p>'+escapeHtml(handbag.intro)+'</p></div><p class="hero-aside">Enter a bag, set your height, and see the proportion before you buy.</p></div>';
const handbagTable=({caption,columns,rows})=>'<table class="comparison-table"><caption>'+escapeHtml(caption)+'</caption><thead><tr>'
 +columns.map(column=>'<th scope="col">'+escapeHtml(column)+'</th>').join("")+'</tr></thead><tbody>'
 +rows.map(cells=>'<tr>'+cells.map((cell,index)=>index===0?'<th scope="row">'+escapeHtml(cell)+'</th>':'<td>'+escapeHtml(cell)+'</td>').join("")+'</tr>').join("")
 +'</tbody></table>';
const handbagSection=({id,title,paragraphs,table})=>'<section class="guides" id="'+escapeHtml(id)+'"><h2>'+escapeHtml(title)+'</h2>'
 +(paragraphs??[]).map(text=>'<p>'+escapeHtml(text)+'</p>').join("")
 +(table?handbagTable(table):"")+'</section>';
const handbagSteps='<section class="guides" id="how-to-use"><h2>'+escapeHtml(handbag.toolLead)+'</h2><ol>'
 +handbag.toolSteps.map(step=>'<li>'+escapeHtml(step)+'</li>').join("")+'</ol></section>';
const handbagLink=({href,label,note})=>'<li><a href="'+escapeHtml(href)+'">'+escapeHtml(label)+'</a>: '+escapeHtml(note)+'</li>';
const handbagLinks='<section class="guides" id="related-tools"><h2>Related tools and guides</h2><ul>'
 +handbagLink(handbag.links.hub)+handbag.links.siblings.map(handbagLink).join("")+handbag.links.guides.map(handbagLink).join("")+handbagLink(handbag.links.related)
 +'</ul></section>';
const handbagFaq='<section class="guides" id="faq"><h2>Handbag size visualizer questions</h2>'
 +handbag.faq.map(({question,answer})=>'<details><summary>'+escapeHtml(question)+'</summary><p>'+escapeHtml(answer)+'</p></details>').join("")+'</section>';
const handbagSchema='<script type="application/ld+json">'+JSON.stringify({"@context":"https://schema.org","@type":"WebApplication",name:handbag.h1,url:origin+handbag.route,description:handbag.description,applicationCategory:"LifestyleApplication",operatingSystem:"Any",offers:{"@type":"Offer",price:0,priceCurrency:"USD"}})+'</script>'
 +'<script type="application/ld+json">'+JSON.stringify({"@context":"https://schema.org","@type":"FAQPage",mainEntity:handbag.faq.map(({question,answer})=>({"@type":"Question",name:question,acceptedAnswer:{"@type":"Answer",text:answer}}))})+'</script>';
const handbagContent=handbagHero
 +'<nav class="category" aria-label="Preview categories">'+categories+'<a href="'+handbag.route+'" aria-current="page">Handbag size visualizer</a></nav>'
 +handbagTool+handbagSteps+handbag.sections.map(handbagSection).join("")+handbagLinks+handbagFaq+handbagSchema
 +'<script type="module" src="/bag-visualizer.mjs"></script>';
page(handbag.route,handbag.title,handbag.description,handbagContent,"");
const read=(title,content)=>'<article class="reading"><h1>'+title+'</h1>'+content+'</article>';
page('/pricing/', 'Pricing', 'Compare Free, Plus and Pro for size comparisons and AI photo try-on for bags, clothing and jewelry.', pricingPage);
page('/account/','Your account','Sign in to view your subscription and remaining uses.',read('Your account',`<section class="account-panel" aria-label="Account details">
  <p id="account-status" role="status">Loading account…</p>
  <a class="button solid" id="google-login" href="/auth/google" target="_top" hidden>Continue with Google</a>
  <div id="account-details" hidden>
    <dl class="account-data">
      <dt>Email</dt><dd id="account-email"></dd>
      <dt>Subscription</dt><dd id="account-subscription"></dd>
      <dt>Plan</dt><dd id="account-tier"></dd>
      <dt>Remaining uses</dt><dd id="account-remaining"></dd>
    </dl>
    <div class="actions">
      <button id="account-billing" type="button" hidden>Manage subscription</button>
      <form action="/auth/logout" method="post"><button type="submit">Sign out</button></form>
    </div>
  </div>
  <p><a href="/pricing/">View plans</a></p>
</section><script type="module" src="/account.mjs"></script>`),'',false);
page("/compare/","Shared size comparison","Open a shared Size on Me comparison.",studio("Shared size comparison","Edit the items and measurements to see how the comparison changes.",""),"compare",false);
page("/jewelry-size-visualizer/","Jewelry Size Visualizer","Preview pendant, earring, bracelet and ring dimensions.",read("Jewelry size visualizer",'<p>See how a chain falls, how big an earring looks, or how much room there is around your wrist.</p><ul>'+jewelryLinks+'</ul>'));
page("/size-charts/","Size Charts","Convert US, UK, EU and five other size systems using your measurements or a worn size.",lookupPage+'<div class="reading lookup-visual-references" id="visual-references"><h2>Visual size references</h2>'+'<h2>Bag width examples</h2><table><tr><th>Illustrative bag</th><th>Width</th><th>Height</th></tr><tr><td>Mini</td><td>20 cm</td><td>11 cm</td></tr><tr><td>Small</td><td>26 cm</td><td>15 cm</td></tr></table><p><a href="'+link("bag")+'">Compare these bag dimensions</a>.</p><h2>Common necklace lengths</h2><table><tr><th>Inches</th><th>Centimeters</th></tr>'+necklaceLengths.map(([inch,cm])=>'<tr><td>'+inch+'</td><td>'+cm.toFixed(1)+'</td></tr>').join("")+'</table><p><a href="'+link("necklace")+'#necklace-length-chart">See where 16-inch and 18-inch necklaces fall</a>.</p><h2>More sizing tools</h2><ul>'+jewelryLinks+'<li><a href="'+link("clothing")+'">Clothing Length Visualizer</a></li></ul></div>');
page("/size-charts/about/",lookupPages["/size-charts/about/"].title,lookupPages["/size-charts/about/"].description,lookupAbout);
page("/profile/","My Measurements","Manage measurements stored in this browser.",read("My measurements",'<p>Change the measurements used in your visual comparisons. They are stored on this device.</p><button type="button" class="solid" data-action="profile">Edit my measurements</button>'),"",false);
guideData.forEach(([slug,title,content,key])=>{
 const next=slug==="strap-drop"
  ? `<h2>Strap drop vs. total strap length</h2>
     ${strapDropDiagram}
     <p>Two bags can have the same total strap length and sit differently because of their shape and where the strap attaches.</p>
     <p>If the retailer lists only total strap length, enter it in the visualizer’s Total strap length field and use the 3D view to estimate where the bag sits. See the <a href="${link(key)}#${crossbodyExampleId}">49 cm and 53 cm crossbody comparison</a> for an example using strap drop.</p>`
  : `<p><a href="${link(key)}#necklace-length-chart">Compare the fit of common necklace lengths</a>.</p>`;
 const body=key==="clothing"?garmentMeasuringGuide:"<p>"+content+"</p>"+next;
 const description=key==="bag"?"Learn how to measure crossbody strap drop, how it differs from total strap length and how to read both measurements on a handbag listing.":content.split(". ")[0]+".";
 page("/guides/"+slug+"/",title,description,read(title,body));
});
page("/methodology/","Methodology","How Size on Me estimates item proportions and placement.",read("How estimates work",'<h2>Shared scale</h2><p>All items in a comparison use the same diagram scale. The standing figure uses reference proportions for missing fields. Chest, waist and hip circumferences set the width and depth of three separate rounded cross-sections. The curves between them form the front and side profile. The 3D view uses the same dimensions in centimetres. For crossbody bags, the standing simulation settles the bag under gravity until its strap supports it, with contact computed from the posed torso, clothing and arm surfaces. The full strap length takes priority when entered. With strap drop alone, the tool estimates the length. Jewelry close-ups share the same fitted avatar. The necklace follows the neckline, earrings attach at the ear, and rings and bracelets use a cross-section of the finger or wrist. These are static fitting estimates.</p><h2>Bag and garment placement</h2><p>Bag size is drawn directly from its dimensions. Position is estimated from carry type and strap drop, with optional reference-bag calibration for crossbody wear. Garment length is added to the selected measurement start.</p><h2>Jewelry</h2><p>Chain shape and drape are illustrative. Necklace estimates combine chain length with neck circumference and add the pendant separately. Ring sizes are nearest-reference US estimates. Always check the seller’s size definitions.</p>'));
page("/privacy/","Privacy","How measurements and comparisons are stored.",read("Privacy",'<p>The tool calculates in your browser. It saves measurement fields and unit preferences on the current device. You can clear measurements from My Measurements. Product specs are parsed on-device.</p><p>A link carries product measurements in its fragment. If you choose to include body measurements, anyone with the link and access to the site can read them. Downloading a diagram exports the visible preview. The site loads fonts through Google Fonts.</p><p>When you sign in with Google, we store your verified email, an internal account identifier, your subscription status and plan, and your remaining uses. These details keep your account available across devices.</p><p>When you subscribe, Waffo Pancake hosts checkout and the billing portal. We send an internal account identifier to link your order, and keep billing references and paid periods to manage access. Payment card details are handled by Waffo.</p><p>When you use AI Virtual Try-On, the service temporarily stages your person and product photos in Alibaba Cloud Object Storage. Alibaba Cloud Content Moderation checks the uploads and generated images. Aidge AiTryOn processes the approved inputs to generate the preview. We request deletion of the temporary objects that we stage after processing. See the <a href="/acceptable-use/#content-moderation">Acceptable Use Policy</a> for how safety checks work.</p><p>The size conversion tool works locally in the browser. If you send feedback, the site stores your name if supplied, email address, message and submission time so the report can be reviewed and answered. For privacy questions or deletion requests, email '+supportLink+'.</p>'),"",false);
page("/terms/","Terms of Service","Terms for using Size on Me, including subscriptions, cancellations and refunds.",read("Terms of Service", termsContent));
page("/acceptable-use/","Acceptable Use Policy","Size on Me AI try-on content standards, moderation, reporting and enforcement.",read("Acceptable Use Policy", acceptableUseContent));
page("/contact/",lookupPages["/contact/"].title,lookupPages["/contact/"].description,lookupFeedback);
page("/contact/received/","Feedback received","Confirmation that your feedback was received.",read("Feedback received",'<p>Thanks. Your message was received.</p><p><a href="/size-charts/">Back to the size charts</a></p>'),"",false);
page("/ring-size-guide/print/","Printable Ring Template","Printable inside-diameter reference chart.",read("Printable ring template",'<p>Print at 100% or Actual Size. Measure the calibration line before using the circles. Lay a ring over a circle and align the ring’s inside edge.</p><svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="12mm" viewBox="0 0 60 12" aria-label="50 millimeter calibration line"><path d="M5 2v4m0-2h50m0-2v4" fill="none" stroke="currentColor" stroke-width=".3"/><text x="25" y="10" font-size="3">50 mm</text></svg><div style="display:flex;flex-wrap:wrap">'+ringSizes.map(([size,mm])=>'<svg xmlns="http://www.w3.org/2000/svg" width="28mm" height="31mm" viewBox="0 0 28 31" aria-label="US '+size+'"><circle cx="14" cy="13" r="'+(mm/2)+'" fill="none" stroke="currentColor" stroke-width=".2"/><text x="14" y="29" text-anchor="middle" font-size="3">US '+size+'</text></svg>').join("")+'</div>'),"",false);
mkdirSync('dist/ai-try-on/gallery',{recursive:true});
const tryOnLanding=readFileSync('ai-try-on/index.html','utf8')
 .replace(/<!-- local-try-on-header -->[\s\S]*?<!-- \/local-try-on-header -->/, siteHeader('/ai-try-on/', { toolControls:false }))
 .replace('<!-- local-try-on-workbench -->', '<p class="try-on-unavailable" id="hosted-access" role="status">Checking AI try-on availability…</p><p id="hosted-actions" hidden><a id="hosted-sign-in" href="/account/">Sign in with Google</a><a id="hosted-upgrade" href="/pricing/">See plans</a></p>')
 .replace(/<form id="preview-unlock"[\s\S]*?<\/form>/, '')
 .replace('<div class="workbench">', '<div class="workbench" hidden>')
 .replace(/<footer><div class="wrap">([\s\S]*?)<\/div><\/footer>/, (_, contents) => siteFooter(contents))
 .replaceAll('https://sizechart2.com',origin);
writeFileSync('dist/ai-try-on/index.html',tryOnLanding);
for(const name of ['try-on.css','try-on.mjs','LICENSE-PoseWear.txt',...readdirSync('ai-try-on/gallery').filter(name=>name.endsWith('.jpg')).map(name=>'gallery/'+name)]){
 copyFileSync('ai-try-on/'+name,'dist/ai-try-on/'+name);
}
mkdirSync("dist",{recursive:true});
copyFileSync("bag-visualizer.mjs","dist/bag-visualizer.mjs");
indexedPages.set("/ai-try-on/",{
 title:"AI Virtual Try-On",
 description:"Preview clothing, bags and jewelry on your photo or browse before-and-after examples.",
});
const discovery=lookupDiscovery(origin,site,indexedPages);
writeFileSync("dist/llms.txt",discovery.map);
writeFileSync("dist/llms-full.txt",discovery.full);
const lastModified=new Map([["/handbag-size-visualizer/","2026-12-05"]]);
writeFileSync("dist/sitemap.xml",[
 '<?xml version="1.0" encoding="UTF-8"?>',
 '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
 ...Array.from(indexedPages.keys(),route=>"  <url><loc>"+escapeHtml(origin+route)+"</loc>"+(lastModified.get(route)?"<lastmod>"+lastModified.get(route)+"</lastmod>":"")+"</url>"),
 "</urlset>",
 "",
].join("\n"));
writeFileSync("dist/robots.txt",[
 "User-agent: *",
 "Allow: /",
 "Disallow: /api/",
 "Disallow: /auth/",
 "Disallow: /ai-try-on/api/",
 "",
 "Sitemap: "+origin+"/sitemap.xml",
 "",
].join("\n"));

await bundle({
 entryPoints:["size-lookup/client.ts"], outdir:"dist/lookup-assets", bundle:true,
 format:"esm", splitting:true, jsx:"automatic", minify:true, legalComments:"inline",
 chunkNames:"chunks/[name]-[hash]", define:{"process.env.NODE_ENV":"\"production\""},
});
await import("./scripts/build-worker.mjs");
