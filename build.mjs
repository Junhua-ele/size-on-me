import { copyFileSync,mkdirSync,readdirSync,readFileSync,writeFileSync } from "node:fs";
import { build as bundle } from "esbuild";
import { escapeHtml,lookupAbout,lookupDiscovery,lookupFeedback,lookupMetadata,lookupPage,lookupPages } from "./size-lookup/content.mjs";
import { kinds,ringSizes } from "./dist/model.mjs";
import { tryOnTypes } from "./dist/try-on-context.mjs";
import { pricingPage } from "./pricing.mjs";
import { garmentMeasuringGuide, necklaceLengths, strapDropDiagram, toolSeo } from "./seo-content.mjs";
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
page("/","Size charts and on-body previews","See how a bag, necklace or garment measures up on you. Enter product dimensions or paste a listing and compare at the same scale.",studio('See how it <i>sizes up</i> on you.','Compare bags, jewelry and clothing on a body reference you can adjust to your measurements.', '<p class="sizing-lookup-link"><a href="/size-charts/">Convert clothing, shoe and ring sizes</a></p>'+guides()),"bag");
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
const necklaceLengthVisualizer=`
<section class="guides" id="necklace-length-visualizer">
  <h2>Necklace length visualizer: where 14 to 30 inches land</h2>
  <p>Pick a chain length below. The chain on the figure moves to the point that length reaches, measured straight down from the neck-base line, and every inch figure carries its centimetre equivalent.</p>
  <div style="display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start">
    <fieldset style="border:1px solid currentColor;border-radius:8px;padding:10px 16px">
      <legend>Chain length</legend>
      <label style="display:block;margin:3px 0"><input type="radio" name="necklace-length" value="14" style="width:auto;min-height:0"> 14 in · 35.6 cm</label>
      <label style="display:block;margin:3px 0"><input type="radio" name="necklace-length" value="16" style="width:auto;min-height:0"> 16 in · 40.6 cm</label>
      <label style="display:block;margin:3px 0"><input type="radio" name="necklace-length" value="18" checked style="width:auto;min-height:0"> 18 in · 45.7 cm</label>
      <label style="display:block;margin:3px 0"><input type="radio" name="necklace-length" value="20" style="width:auto;min-height:0"> 20 in · 50.8 cm</label>
      <label style="display:block;margin:3px 0"><input type="radio" name="necklace-length" value="24" style="width:auto;min-height:0"> 24 in · 61.0 cm</label>
      <label style="display:block;margin:3px 0"><input type="radio" name="necklace-length" value="30" style="width:auto;min-height:0"> 30 in · 76.2 cm</label>
      <p class="muted" style="max-width:230px">Read on the site’s 36 cm reference neck, as a plain chain with no pendant.</p>
    </fieldset>
    <figure style="margin:0">
      <svg viewBox="0 0 200 264" width="200" height="264" style="max-width:100%;height:auto" role="img" aria-labelledby="necklace-figure-title">
        <title id="necklace-figure-title">A necklace length drawn on a neck and chest figure, with the drop point marked</title>
        <ellipse cx="100" cy="40" rx="26" ry="32" fill="none" stroke="currentColor" stroke-width="1.5"></ellipse>
        <path d="M86 62 L86 86 C86 93 72 97 57 106 C41 116 34 134 34 164 L34 258 L166 258 L166 164 C166 134 159 116 143 106 C128 97 114 93 114 86 L114 62" fill="none" stroke="currentColor" stroke-width="1.5"></path>
        <line x1="34" y1="86" x2="166" y2="86" stroke="currentColor" stroke-width="0.75" stroke-dasharray="4 4" opacity="0.4"></line>
        <text x="118" y="82" font-size="8" fill="currentColor">neck base</text>
        <line id="necklace-guide" x1="100" y1="86" x2="100" y2="115" stroke="currentColor" stroke-width="1" stroke-dasharray="3 3" opacity="0.7"></line>
        <path id="necklace-chain" d="M86 74 Q82 107 100 115 Q118 107 114 74" fill="none" stroke="currentColor" stroke-width="2"></path>
        <circle id="necklace-drop" cx="100" cy="115" r="3" fill="currentColor"></circle>
        <text id="necklace-drop-label" x="106" y="111" font-size="9" fill="currentColor">9 cm</text>
      </svg>
      <figcaption id="necklace-caption" aria-live="polite" style="max-width:270px">18 in (45.7 cm) is a princess length: the chain falls just below the collarbone, at the top of the chest, about 9 cm below the neck base.</figcaption>
    </figure>
  </div>
  <table class="comparison-table">
    <caption>Necklace length chart: inches, centimetres, name and where the chain lands</caption>
    <thead><tr><th scope="col">Length</th><th scope="col">Centimetres</th><th scope="col">Name</th><th scope="col">Where it lands</th><th scope="col">Drop on the figure</th></tr></thead>
    <tbody>
      <tr><th scope="row">14 in</th><td>35.6 cm</td><td>Choker</td><td>At the base of the throat, above the collarbone</td><td>3 cm</td></tr>
      <tr><th scope="row">16 in</th><td>40.6 cm</td><td>Choker / collar</td><td>On the collarbone</td><td>6 cm</td></tr>
      <tr><th scope="row">18 in</th><td>45.7 cm</td><td>Princess (collarbone chain)</td><td>Just below the collarbone, top of the chest</td><td>9 cm</td></tr>
      <tr><th scope="row">20 in</th><td>50.8 cm</td><td>Matinee</td><td>A hand’s width below the collarbone, upper chest</td><td>12 cm</td></tr>
      <tr><th scope="row">24 in</th><td>61.0 cm</td><td>Matinee</td><td>Mid-chest, at about the second or third button</td><td>18 cm</td></tr>
      <tr><th scope="row">30 in</th><td>76.2 cm</td><td>Opera</td><td>Lower chest, above the bust line</td><td>27 cm</td></tr>
      <tr><th scope="row">36 in</th><td>91.4 cm</td><td>Rope</td><td>Below the bust, usually worn doubled or knotted</td><td>about 36 cm</td></tr>
    </tbody>
  </table>
  <p class="muted">Drop is measured straight down from the dashed neck-base line. A larger neck circumference uses up more of the chain, so the same length hangs a little higher; a smaller neck lets it drop a little lower.</p>
</section>
<section class="guides" id="necklace-length-segments">
  <h2>Choker, princess, matinee, opera, rope</h2>
  <p>Those names are the trade’s shorthand for where a chain lands, and the ranges overlap at the edges. Shops use them loosely, so read the inch or centimetre figure on the listing rather than the name alone.</p>
  <dl>
    <div><dt>Choker — 14 to 16 in (35.6 to 40.6 cm)</dt><dd>Worn closest to the throat. A 14-inch chain sits above the collarbone and a 16-inch one rests on it. It is the length that reads as a collar, and the one that disappears under a crew neck.</dd></div>
    <div><dt>Princess — 18 in (45.7 cm)</dt><dd>The everyday length: just under the collarbone, at the top of the chest. It is where most single pendants are photographed, and it is also called a collarbone chain.</dd></div>
    <div><dt>Matinee — 20 to 24 in (50.8 to 61 cm)</dt><dd>On the chest, a hand’s width to a palm’s width below the collarbone. It sits over a jumper or a high neckline rather than under it, and a heavier pendant balances better here than on a princess chain.</dd></div>
    <div><dt>Opera — 28 to 36 in (71 to 91 cm)</dt><dd>Lower chest to below the bust. Often worn long and doubled once, which brings the chain back up to a matinee landing point.</dd></div>
    <div><dt>Rope — 36 in (91.4 cm) and longer</dt><dd>Hangs below the bust and is meant to be doubled, knotted or layered. The figures here stop at 30 inches; past that, each extra inch adds about 1.5 cm of drop.</dd></div>
  </dl>
</section>
<section class="guides" id="necklace-height-neckline">
  <h2>Same length, different body and neckline</h2>
  <p>The inch figure is fixed; where it lands is not. Two things move it: the neck-to-bust distance on the person wearing the chain, and what is worn underneath.</p>
  <h3>Height and torso length</h3>
  <dl>
    <div><dt>Shorter torso (roughly under 160 cm / 5 ft 3 in)</dt><dd>The same chain reaches lower in proportion. An 18-inch chain can already sit at the top of the chest and a 20-inch chain at mid-chest, so a length the chart calls matinee reads as princess here.</dd></div>
    <div><dt>Around the chart’s reference (about 165 cm / 5 ft 5 in)</dt><dd>The drop figures were read on this reference with a 36 cm neck. Start from the chart and adjust by one step.</dd></div>
    <div><dt>Longer torso (roughly over 172 cm / 5 ft 8 in)</dt><dd>The neck-to-bust distance is longer, so a chain stops higher relative to the body. A 20-inch chain that reaches mid-chest on the chart can still sit on the upper chest; go one step longer for the same landing point. Torso length varies far less than total height suggests, so one step is usually enough.</dd></div>
  </dl>
  <h3>Crew neck, V-neck and turtleneck</h3>
  <table class="comparison-table">
    <caption>The same four chain lengths over three necklines</caption>
    <thead><tr><th scope="col">Neckline</th><th scope="col">16 in</th><th scope="col">18 in</th><th scope="col">20 in</th><th scope="col">24 in</th></tr></thead>
    <tbody>
      <tr><th scope="row">Crew neck</th><td>At the collar edge, and easily hidden by it</td><td>Shows just below the collar</td><td>On the chest, clear of the collar</td><td>Mid-chest, over the fabric</td></tr>
      <tr><th scope="row">V-neck</th><td>At the collarbone, above the V</td><td>Top of the V, with a pendant in the opening</td><td>Inside the V, the usual pendant length</td><td>Near the point of a deep V</td></tr>
      <tr><th scope="row">Turtleneck</th><td>On the knit, close to the throat</td><td>Just below the collar of the knit</td><td>Upper chest, in front of the knit</td><td>Mid-chest, in front of the knit</td></tr>
    </tbody>
  </table>
</section>
<section class="guides" id="necklace-measure-drop">
  <h2>How to measure the drop you want</h2>
  <ol>
    <li>Tie a piece of string or ribbon loosely around your neck, the way a chain would sit.</li>
    <li>Slide the loop until the front hangs where you want the pendant, or the lowest point of the chain, to land: on the collarbone, at the top of the chest, or at mid-chest.</li>
    <li>Mark the string where the two ends meet, take it off, and measure the loop from the mark to the end. That is the chain length to buy, in cm or inches.</li>
    <li>Add the pendant separately. A 2 cm pendant on an 18-inch chain puts its bottom edge about 11 cm below the neck base rather than 9 cm; measure a pendant from the point where the chain passes through it to its lowest edge.</li>
  </ol>
  <p>To check a chain you already own, unfasten it, lay it flat and measure from the inside of the clasp to the closing ring. If it has an extender, record the length you actually wear rather than the full chain. <a href="/guides/necklace-length/">How to measure a necklace</a> covers the flat measurement in more detail.</p>
</section>
<section class="guides" id="necklace-faq">
  <h2>Necklace length questions</h2>
  <details><summary>What length is a choker?</summary><p>A choker is 14 to 16 inches, which is 35.6 to 40.6 cm. A 14-inch choker sits above the collarbone at the base of the throat, and a 16-inch one rests on the collarbone itself.</p></details>
  <details><summary>Where does an 18-inch necklace fall?</summary><p>An 18-inch chain (45.7 cm) is a princess length: it hangs just below the collarbone, at the top of the chest, about 9 cm below the neck base on the site’s 36 cm reference neck. A pendant adds its own height below that point, so measure the pendant separately.</p></details>
  <details><summary>How do I convert necklace length to cm?</summary><p>Multiply the inches by 2.54. An 18-inch chain is 18 × 2.54 = 45.7 cm, a 20-inch chain is 50.8 cm, a 24-inch chain is 61.0 cm and a 30-inch chain is 76.2 cm. Going the other way, divide the centimetres by 2.54: a 45 cm chain is about 17.7 inches.</p></details>
  <details><summary>What length is a matinee necklace?</summary><p>Matinee covers 20 to 24 inches, or 50.8 to 61 cm: the upper chest at 20 inches and mid-chest at 24 inches. It is the range that sits over a jumper or a high neckline rather than under it.</p></details>
  <details><summary>Does the same chain fall differently on a tall person?</summary><p>Yes. A longer neck-to-bust distance means the same chain stops higher up the body, so a 20-inch chain that reads as matinee on the chart can still sit on the upper chest on a tall frame. Adjust by one step rather than three.</p></details>
  <details><summary>What necklace length works with a V-neck?</summary><p>An 18-inch chain meets the top of the V and puts a pendant in the opening; a 20-inch chain sits inside the V, which is the usual pendant length. On a deep V a 24-inch chain can land near the point.</p></details>
  <details><summary>How do I measure the length I want without a tape measure?</summary><p>Use a piece of string and a ruler, or a length of cord you can straighten afterwards. Loop the string to the landing point you want, mark it, then measure the loop; the loop length is the chain length.</p></details>
</section>
<section class="guides" id="necklace-more-tools">
  <h2>Keep comparing</h2>
  <p><a href="/">Compare bags, necklaces and clothing on the same body reference</a>: the homepage tool puts two items side by side at one scale, with your own measurements in the body panel.</p>
  <ul>
    <li><a href="/jewelry-size-visualizer/">Jewelry size visualizer</a>: earrings, bracelets and rings on a fitted avatar.</li>
    <li><a href="/bag-size-visualizer/">Bag size visualizer</a>: strap drop and bag body on the same figure.</li>
    <li><a href="/clothing-length-visualizer/">Clothing length visualizer</a>: where a hem lands.</li>
    <li><a href="/earring-size-visualizer/">Earring size visualizer</a>: drop length against the face.</li>
    <li><a href="/bracelet-size-guide/">Bracelet size guide</a> and <a href="/ring-size-guide/">ring size guide</a>: circumference and inside diameter.</li>
    <li><a href="/size-charts/#visual-references">Size chart visual references</a>: common necklace lengths in centimetres beside the bag and shoe references.</li>
    <li><a href="/guides/necklace-length/">How to measure a necklace</a> · <a href="/guides/strap-drop/">How to measure strap drop</a> · <a href="/methodology/">How the estimates are made</a>.</li>
  </ul>
</section>
<script>
(function () {
  var figure = document.getElementById('necklace-length-visualizer');
  if (!figure) return;
  var lengths = {
    '14': [35.6, 3, 'choker', 'sits at the base of the throat, above the collarbone'],
    '16': [40.6, 6, 'collar', 'rests on the collarbone'],
    '18': [45.7, 9, 'princess', 'falls just below the collarbone, at the top of the chest'],
    '20': [50.8, 12, 'matinee', 'lands a hand’s width below the collarbone, on the upper chest'],
    '24': [61.0, 18, 'matinee', 'reaches mid-chest, at about the second or third button'],
    '30': [76.2, 27, 'opera', 'hangs on the lower chest, above the bust line']
  };
  var chain = document.getElementById('necklace-chain');
  var drop = document.getElementById('necklace-drop');
  var guide = document.getElementById('necklace-guide');
  var label = document.getElementById('necklace-drop-label');
  var caption = document.getElementById('necklace-caption');
  function render(inches) {
    var entry = lengths[inches];
    if (!entry) return;
    var cm = entry[0];
    var below = entry[1];
    var name = entry[2];
    var where = entry[3];
    var yLow = Math.round(86 + below * 3.2);
    var half = Math.round(9 + below * 1.05);
    var control = Math.round(74 + (yLow - 74) * 0.8);
    chain.setAttribute('d', 'M86 74 Q' + (100 - half) + ' ' + control + ' 100 ' + yLow + ' Q' + (100 + half) + ' ' + control + ' 114 74');
    drop.setAttribute('cy', String(yLow));
    guide.setAttribute('y2', String(yLow));
    label.setAttribute('y', String(yLow - 4));
    label.textContent = below + ' cm';
    var article = /^[aeiou]/.test(name) ? 'an ' : 'a ';
    caption.textContent = inches + ' in (' + cm.toFixed(1) + ' cm) is ' + article + name + ' length: the chain ' + where + ', about ' + below + ' cm below the neck base.';
  }
  var inputs = figure.querySelectorAll('input[name="necklace-length"]');
  for (var i = 0; i < inputs.length; i += 1) {
    inputs[i].addEventListener('change', function (event) {
      if (event.target.checked) render(event.target.value);
    });
  }
  var checked = figure.querySelector('input[name="necklace-length"]:checked');
  if (checked) render(checked.value);
})();
</script>`;
for(const [key,k] of Object.entries(kinds)){
 const seo=toolSeo[key]??{};
 const guideLink=seo.guide?`<p><a href="/guides/${seo.guide[0]}/">${seo.guide[1]}</a>.</p>`:"";
 const more='<section class="guides"><h2>Where to measure</h2><p class="muted">'+notes[key]+'</p>'+guideLink+(key==="bag"?'<p>Read the <a href="'+strapGuidePath+'">strap drop measuring guide</a>, including what to measure if the seller lists total strap length.</p>':"")+(key==="ring"?'<div class="reading" style="min-height:0;padding:12px 0"><table class="comparison-table"><caption>US ring size chart by inside diameter</caption><thead><tr><th scope="col">US size</th><th scope="col">Inside diameter (mm)</th></tr></thead><tbody>'+ringSizes.map(([size,mm])=>'<tr><td>'+size+'</td><td>'+mm+'</td></tr>').join("")+'</tbody></table><p>If you measure about 17.3 mm across the inside of a ring that fits, the chart points to about a US size 7. Match the inside edge with the <a href="/ring-size-guide/print/">printable ring size template</a> at 100% scale.</p></div>':"")+'</section>';
 const intro=seo.intro??"Enter dimensions or paste product specs to compare items at the same scale.";
 const extra=key==="bag"?crossbodyExample:seo.extra??"";
 page(link(key),k.title,seo.description??notes[key],studio(k.title,intro,more+extra+(key==="necklace"?necklaceLengthVisualizer:""),k.title),key);
}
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
indexedPages.set("/ai-try-on/",{
 title:"AI Virtual Try-On",
 description:"Preview clothing, bags and jewelry on your photo or browse before-and-after examples.",
});
const discovery=lookupDiscovery(origin,site,indexedPages);
writeFileSync("dist/llms.txt",discovery.map);
writeFileSync("dist/llms-full.txt",discovery.full);
// The date a route's content last changed for real, written into the sitemap.
const contentChangedAt=new Map([["/necklace-length-visualizer/","2026-12-05"]]);
writeFileSync("dist/sitemap.xml",[
 '<?xml version="1.0" encoding="UTF-8"?>',
 '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
 ...Array.from(indexedPages.keys(),route=>{
  const changed=contentChangedAt.get(route);
  return "  <url><loc>"+escapeHtml(origin+route)+"</loc>"+(changed?"<lastmod>"+changed+"</lastmod>":"")+"</url>";
 }),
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
