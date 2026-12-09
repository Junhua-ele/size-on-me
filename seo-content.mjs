import { anchors, clothingPosition, kinds, necklaceDrop } from "./dist/model.mjs";
import { comparisonHash } from "./dist/try-on-context.mjs";

const dressLength = 110;
const dress = { type: "dress", length: dressLength };
const referenceNeck = 36;
const necklaceItems = kinds.necklace.demo.slice(0, 2).map(({ length }) => ({ length }));
export const necklaceLengths = [...necklaceItems.map(({ length }) => length), 50.8, 60.96]
  .map(length => [Math.round(length / 2.54), Number(length.toFixed(1))]);

const preview = (kind, items, profile, unit = "cm") =>
  "/compare/" + comparisonHash({ v: 1, kind, items, profile, unit, mode3d: false });

const dressRows = [160, 175].map(height => {
  const profile = { height };
  const { end } = clothingPosition(profile, dress, "dress");
  const belowKnee = Math.round(end - anchors(profile).knee);
  return `<tr><th scope="row">${height} cm</th><td>About ${belowKnee} cm below the knee</td><td><a href="${preview("clothing", [dress], profile)}">Preview at ${height} cm</a></td></tr>`;
}).join("");

export const toolSeo = {
  bag: {
    intro: "Compare two handbags on the same adjustable body reference. Enter the bag dimensions and strap measurements to see where each bag sits when worn crossbody or on one shoulder.",
    description: "Compare handbag sizes on the same body reference. Enter bag dimensions, strap drop or total strap length to preview crossbody or shoulder fit.",
  },
  clothing: {
    intro: "Enter your height and a garment’s length to estimate where the hem will fall. Compare dresses, tops, skirts or pants using the measurement point listed by the retailer.",
    title: "Clothing Length Visualizer, a garment sizer",
    h1: "Clothing length visualizer, a garment sizer",
    lastModified: "2026-12-05",
    description: "Preview dress length by height and see where the hem lands. Compare lengths for dresses, tops, skirts and pants with this garment sizer.",
    guide: ["garment-length", "How to measure garment length"],
    extra: `<section class="guides" id="dress-length-by-height">
      <h2>Where will this dress length hit?</h2>
      <p>The same 110 cm (43.3 in) dress falls farther below the knee on the shorter figure in this example. Both estimates start at the shoulder and use reference body proportions for fields left blank.</p>
      <table class="comparison-table">
        <caption>Dress length by height for a 110 cm shoulder-to-hem dress</caption>
        <thead><tr><th scope="col">Height</th><th scope="col">Estimated hem</th><th scope="col">Size diagram</th></tr></thead>
        <tbody>${dressRows}</tbody>
      </table>
      <p>For your own preview, choose Dress, enter the retailer’s shoulder-to-hem length and adjust your height. If you know your shoulder-to-waist and waist-to-knee measurements, you can enter those too.</p>
    </section>
    <section class="guides" id="garment-sizer-answers">
      <h2>What does a garment sizer show?</h2>
      <p>A garment sizer puts a listed length on a body at your height so you can see the hem before you order. Enter your height and the length from the listing; this clothing length visualizer marks where that hem falls. Compare two lengths, share the result, or download the diagram. It does not choose a bust, waist, or hip size. Use the size chart for those.</p>
      <h2>How do you read garment length?</h2>
      <p>Garment length is the distance from the point the retailer starts measuring to the hem, and that starting point changes the answer. Shoulder-to-hem runs from the shoulder, or from the high point of the shoulder when the listing says HPS, down to the hem of a dress, coat, or top. Waist-to-hem starts at the top of the waistband, which is how skirts are usually measured. For trousers, the inseam is the inner length from the crotch seam to the hem, and the outseam is the outer length from the waistband to the hem. A 30 in inseam is not a 30 in outseam. Match the starting point in the listing before you compare two numbers.</p>
      <h2>Where does the same clothes length fall on another height?</h2>
      <p>Clothes length stays fixed while the body under it changes. The 110 cm shoulder-to-hem dress in the table above lands about 30 cm below the knee at 160 cm and about 23 cm below the knee at 175 cm. Heels, torso length, and where you want the hem to sit all move that line, so read the length on your own height rather than on a model.</p>
      <h2>Should a clothing meter reading go in centimetres or inches?</h2>
      <p>A clothing meter is the tape you run from the retailer starting point to the hem. Read the marks you actually used, centimetres or inches, and enter that same unit. One inch is 2.54 cm, so 110 cm is 43.3 in and 100 cm is 39.4 in. If the listing is in inches, switch the page to inches and type the listed figure. Converting it yourself and then switching units counts the length twice.</p>
      <p>Measuring steps are in <a href="/guides/garment-length/">how to measure garment length</a>. Other body references start on the <a href="/">home page</a>.</p>
    </section>`,
  },
  necklace: {
    intro: "Compare necklace lengths on an adjustable neck and see where each chain or pendant falls. Enter the chain length you actually wear and add pendant height separately.",
    description: "Compare 16-inch and 18-inch necklace lengths on an adjustable neck. See where chains and pendants fall and check common lengths in inches and cm.",
    guide: ["necklace-length", "How to measure a necklace"],
    extra: `<section class="guides" id="necklace-length-chart">
      <h2>Where does an 18-inch necklace fall?</h2>
      <p>On the 36 cm reference neck, the lowest point of an 18-inch chain sits about ${Math.round(necklaceDrop(necklaceItems[1], referenceNeck))} cm below the neck base in the size diagram. A 16-inch chain sits about ${Math.round(necklaceDrop(necklaceItems[0], referenceNeck))} cm below it. Both estimates use plain chains without pendants. Neck circumference and chain shape change the result.</p>
      <table class="comparison-table">
        <caption>Necklace length chart in inches and centimetres</caption>
        <thead><tr><th scope="col">Inches</th><th scope="col">Centimetres</th></tr></thead>
        <tbody>${necklaceLengths.map(([inch, cm]) => `<tr><th scope="row">${inch} in</th><td>${cm} cm</td></tr>`).join("")}</tbody>
      </table>
      <p><a href="${preview("necklace", necklaceItems, { neck: referenceNeck })}">Compare the 16-inch and 18-inch chains in the size diagram</a>.</p>
    </section>`,
  },
  bracelet: {
    extra: `<section class="guides" id="bangle-inner-diameter">
      <h2>Find bangle size by inside diameter</h2>
      <p>Measure straight across the inside opening of a round bangle that already fits. If you only have a tape measure, measure around the widest part of your hand with your thumb tucked, then enter that number and the bangle’s inside diameter to check the opening. A clasp bracelet uses wrist circumference instead.</p>
      <p>The opening check assumes a round bangle. For oval or hinged bangles, use the seller’s fit and opening measurements.</p>
    </section>`,
  },
  earring: {
    extra: `<section class="guides" id="hoop-size-comparison">
      <h2>Hoop earring size comparison</h2>
      <p>Compare a 14 mm hoop with a 24 mm hoop on the same ear reference. Enter the listed hoop diameter for a plain hoop. For a drop earring, enter its total length from the piercing to the lowest point.</p>
      <p><a href="${preview("earring", kinds.earring.demo.slice(0, 2).map(({ diameter }) => ({ diameter })), {})}">Compare the 14 mm and 24 mm hoops</a>.</p>
    </section>`,
  },
};

export const strapDropDiagram = `<figure class="measurement-diagram">
  <svg viewBox="0 0 360 190" width="360" height="190" role="img" aria-labelledby="strap-diagram-title strap-diagram-desc">
    <title id="strap-diagram-title">How to measure crossbody strap drop and total strap length</title>
    <desc id="strap-diagram-desc">A solid line runs straight down from the inside peak of the hanging strap to the top edge of the bag. A dashed line follows the curved strap between the bag’s two attachment points.</desc>
    <rect x="77" y="118" width="128" height="54" rx="8" fill="#e3e9df" stroke="#33493f" stroke-width="2"/>
    <path d="M88 118 C74 14 205 14 194 118" fill="none" stroke="#33493f" stroke-width="7"/>
    <path d="M88 118 C74 14 205 14 194 118" fill="none" stroke="#fffdf9" stroke-width="2" stroke-dasharray="5 4"/>
    <path d="M141 45 V118 M134 45 h14 M134 118 h14" fill="none" stroke="#8a4935" stroke-width="2"/>
    <path d="M142 78 h76 M198 53 h22" fill="none" stroke="#33493f"/>
    <circle cx="88" cy="118" r="3" fill="#33493f"/><circle cx="194" cy="118" r="3" fill="#33493f"/>
    <g font-size="14" fill="#253931" font-family="system-ui, sans-serif">
      <text x="224" y="83">Strap drop</text>
      <text x="224" y="58">Total strap length</text>
    </g>
  </svg>
  <figcaption>Measure straight down for strap drop. Follow the strap between its attachment points for total strap length.</figcaption>
</figure>`;

export const garmentMeasuringGuide = `<p>Garment length is the distance from the point where a retailer starts measuring down to the hem. The number only helps when you know that starting point, because a 110 cm dress measured from the shoulder and a 110 cm skirt measured from the waist sit in completely different places. This guide shows how to measure garment length at each starting point, how the same clothes length lands on different heights, and how to convert centimetres to inches.</p>
  <h2>How to measure garment length: shoulder-to-hem vs. waist-to-hem</h2>
  <p>Lay the garment flat and let the tape follow the seam or line the retailer names without stretching the fabric. For shoulder-to-hem, start at the shoulder point and measure straight down to the bottom edge; if the listing says high point shoulder (HPS), start where the shoulder meets the neckline. For waist-to-hem, start at the top of the waistband and measure to the hem. Note whether the retailer measures the front, back or side of an uneven hem, and never mix a shoulder-to-hem number with a waist-to-hem chart. Once you have that starting point, preview where the hem falls on your height in the <a href="/clothing-length-visualizer/">clothing length visualizer</a>.</p>
  <h2>Where the same garment length lands on different heights</h2>
  <p>Length is absolute, but the body under it is not: a 110 cm (43.3 in) shoulder-to-hem dress reaches about 30 cm below the knee on a 160 cm figure and about 23 cm below the knee on a 175 cm figure. Heels, torso length and where you like a hem to sit all move that reference line, so treat the landing point as an estimate and preview your own height rather than comparing two numbers on their own.</p>
  <h2>Clothes length in centimetres and inches</h2>
  <p>One inch is 2.54 cm, so a 110 cm garment length is about 43.3 in and a 45 in length is about 114.3 cm. Retailers switch between the two systems, and a listing that rounds to the nearest inch can be off by more than a centimetre. Convert before you compare: 100 cm is 39.4 in, 120 cm is 47.2 in and 130 cm is 51.2 in. Enter the number in the unit the retailer used and let the visualizer convert it.</p>
  <h2>Inseam and outseam: inner length and outer length</h2>
  <p>For trousers the inseam is the inner length from the crotch seam down the inside leg to the hem, and the outseam is the outer length from the top of the waistband down the outside leg to the hem. A 30 in inseam and a 30 in outseam are not the same garment. Select the same starting point in the <a href="/clothing-length-visualizer/">clothing length visualizer</a> that the retailer used in the listing.</p>
  <h2>How to read garment length on a size chart</h2>
  <p>When a size chart lists clothes length, check which measurement it describes before comparing sizes: a top is usually shoulder-to-hem, a skirt waist-to-hem, a pair of trousers inseam or outseam. If the chart gives no starting point, ask the seller rather than guessing, because a 4 cm difference between two sizes is easy to lose to a different reference point.</p>
  <h2>Questions about garment length</h2>
  <details><summary>What does garment length mean?</summary><p>It is the measured distance from the retailer’s starting point to the hem. Shoulder-to-hem for a dress or top, waist-to-hem for a skirt, inseam or outseam for trousers. The number means little without the starting point.</p></details>
  <details><summary>Is clothes length measured from the shoulder or the waist?</summary><p>Both are used. Dresses, coats and tops are usually measured from the shoulder, skirts from the waistband, and trousers from the crotch seam (inseam) or the waistband (outseam). Read the label on the size chart first.</p></details>
  <details><summary>How do I convert a garment length between cm and inches?</summary><p>Multiply inches by 2.54 to get centimetres, or divide centimetres by 2.54 to get inches. A 43 in length is 109.2 cm and a 110 cm length is 43.3 in.</p></details>
  <details><summary>Where does the same garment length land on different heights?</summary><p>The listed length stays the same, but the body under it does not. A 110 cm shoulder-to-hem dress falls about 30 cm below the knee at 160 cm and about 23 cm below the knee at 175 cm. Torso length and heels shift that line, so compare the number on your own height rather than on someone else’s.</p></details>
  <details><summary>How do I measure clothes length, and how is it different from garment length?</summary><p>Lay a garment you already own flat and measure from the same starting point the retailer uses for garment length, such as the shoulder, waistband or inseam, down to the hem without stretching the fabric. Clothes length is that measurement of a piece that fits you; garment length is the number on the listing, and the two only compare when both use the same starting point.</p></details>
  <p><a href="/clothing-length-visualizer/#dress-length-by-height">See where the same dress length falls at 160 cm and 175 cm</a>, or go back to the <a href="/">body reference on the home page</a>.</p>`;

export const necklaceMeasuringGuide = `<p>Necklace length is the wearable length of the chain, measured along the chain itself rather than across the circle it makes when worn. That single number decides where the chain sits: at the collarbone, across the chest or below it. This guide shows how to measure a necklace you already own, how to read the length a listing gives, and where 16, 18 and 20 inch chains land on the body.</p>
  <h2>How to measure a necklace in three ways</h2>
  <ol>
    <li><strong>Tape measure along the chain.</strong> Fasten the chain, lay it flat on a table and run a soft tape measure from the clasp to the opposite end, following the chain rather than pulling it straight. This is the same number the retailer lists as the necklace length.</li>
    <li><strong>String or paper plus a ruler.</strong> If you have no tape measure, lay a piece of string or a strip of paper along the chain, mark both ends, then measure the marked string against a ruler. The result is the necklace length in cm or inches, whichever your ruler shows.</li>
    <li><strong>Clasp and extender.</strong> Count the clasp itself, because it is part of the chain the neck carries. Count the extender only up to the ring you actually fasten: a 16 inch chain with a 2 inch extender is a 16 inch necklace when closed at the first ring and an 18 inch necklace at the last one. Record the length you wear, not the maximum the extender allows.</li>
  </ol>
  <h2>Where 16, 18 and 20 inch necklaces fall</h2>
  <table class="comparison-table">
    <caption>Necklace length and where the chain sits</caption>
    <thead><tr><th scope="col">Length</th><th scope="col">Centimetres</th><th scope="col">Where it sits</th></tr></thead>
    <tbody>
      <tr><th scope="row">16 in</th><td>40.6 cm</td><td>At the collarbone, close to the base of the neck</td></tr>
      <tr><th scope="row">18 in</th><td>45.7 cm</td><td>Across the chest, the classic pendant position</td></tr>
      <tr><th scope="row">20 in</th><td>50.8 cm</td><td>Below the chest, on the upper ribcage</td></tr>
    </tbody>
  </table>
  <p>A 16 inch chain sits at the collarbone. An 18 inch chain drops to the chest and is the length most pendants are designed for. A 20 inch chain falls below the chest. Neck circumference, posture and whether the chain carries a pendant all move the lowest point by a centimetre or two, so use these as the starting positions, not exact marks.</p>
  <h2>Reading necklace length on a listing</h2>
  <p>Listings usually give the chain length alone and the pendant height separately. Add the two only when you want the bottom of the pendant, and keep the chain length on its own when you compare two necklaces. A 16 inch chain and a 40.6 cm chain are the same necklace; convert before you compare numbers in different units.</p>
  <h2>Questions about necklace length</h2>
  <details><summary>Is a necklace measured with the clasp open or closed?</summary><p>Measure the chain end to end with the clasp included, either open and laid straight or fastened and laid flat. Both give the wearable length. Do not measure the circle the chain makes when worn, because that is shorter than the chain.</p></details>
  <details><summary>Does an extender count towards necklace length?</summary><p>Only the part you actually use. If you fasten the clasp at the first ring of a 2 inch extender, the necklace is the base length; at the last ring it is the base length plus 2 inches.</p></details>
  <details><summary>Where does an 18 inch necklace sit?</summary><p>On most adults an 18 inch chain sits across the chest, just below the collarbone, which is why it is the usual pendant length. A 16 inch chain sits at the collarbone and a 20 inch chain sits below the chest.</p></details>
  <p><a href="/necklace-length-visualizer/#necklace-length-chart">Compare 16, 18 and 20 inch chains on a neck reference</a>, or see the <a href="/">full body and jewelry reference on the home page</a>.</p>`;

export const handbagSizeBands = {
  caption: "Handbag size bands and where each one sits on a 165 cm reference figure",
  columns: ["Band", "Typical width × height", "What it carries", "Where it sits on a 165 cm body"],
  rows: [
    ["Mini", "16 × 11 cm (6.3 × 4.3 in)", "Phone, card case, keys", "At the hip, about half the width of the front of the torso"],
    ["Small", "22 × 15 cm (8.7 × 5.9 in)", "Phone, small wallet, sunglasses", "Across the hip, about two thirds of the front torso width"],
    ["Medium", "28 × 20 cm (11.0 × 7.9 in)", "Wallet, bottle, pouch", "From the waist to the top of the hip, close to the full front torso width"],
    ["Large", "35 × 25 cm (13.8 × 9.8 in)", "Laptop up to 13 in, folder, pouch", "From the waist to mid-hip, wider than the front of the torso so its sides pass the waist line"],
    ["Tote", "38 × 30 cm (15.0 × 11.8 in), handles with a 22 cm (8.7 in) drop", "Laptop, A4 folder, bottle, pouch", "Held in the hand or carried on the shoulder, the body hangs at the waist and the top sits under the arm"],
  ],
};

export const handbagStrapDropTable = {
  caption: "Crossbody strap drop that brings the top of the bag to the waist, hip or seat",
  columns: ["Height", "Top of bag at the waist", "Top of bag at the hip", "Top of bag at the seat"],
  rows: [
    ["155 cm (5 ft 1 in)", "About 35 cm (13.8 in)", "About 50 cm (19.7 in)", "About 54 cm (21.3 in)"],
    ["165 cm (5 ft 5 in)", "About 37 cm (14.6 in)", "About 53 cm (20.9 in)", "About 57 cm (22.4 in)"],
    ["175 cm (5 ft 9 in)", "About 39 cm (15.4 in)", "About 56 cm (22.0 in)", "About 60 cm (23.6 in)"],
  ],
};

export const handbagMeasurementConversions = {
  caption: "Bag width and height in centimetres and inches",
  columns: ["Centimetres", "Inches"],
  rows: [["18 cm", "7.1 in"], ["20 cm", "7.9 in"], ["22 cm", "8.7 in"], ["24 cm", "9.4 in"], ["26 cm", "10.2 in"], ["28 cm", "11.0 in"], ["30 cm", "11.8 in"], ["35 cm", "13.8 in"]],
};

export const handbagVisualizerLinks = {
  hub: { href: "/", label: "Home: bag, necklace and garment previews on one reference", note: "The hub for every preview category and the size lookup." },
  siblings: [
    { href: "/", label: "Body reference on the home page" },
    { href: "/bag-size-visualizer/", label: "Bag size visualizer workspace for a full A/B comparison" },
    { href: "/necklace-length-visualizer/", label: "Necklace length visualizer" },
    { href: "/jewelry-size-visualizer/", label: "Jewelry size visualizer" },
    { href: "/clothing-length-visualizer/", label: "Clothing length visualizer" },
  ],
  guides: [
    { href: "/guides/strap-drop/", label: "How to measure strap drop" },
    { href: "/guides/necklace-length/", label: "How to measure a necklace" },
    { href: "/guides/garment-length/", label: "How to measure garment length" },
    { href: "/methodology/", label: "How the placement estimates work" },
  ],
};

export const handbagVisualizerFaq = [
  {
    question: "What can a handbag size visualizer show that a product photo cannot?",
    answer: "A photo shows a bag next to a model whose height you do not know. The handbag size visualizer draws the listed width, height and strap drop on a body at your own height, so the bag is judged against a figure you set rather than against a stranger in a lookbook, and two bags can be compared at the same scale.",
  },
  {
    question: "How do I use the handbag size visualizer on this page?",
    answer: "Enter the bag body width, height and depth, then the strap drop measured straight down from the inside peak of the strap to the top edge of the bag. Set the reference height to your own and switch between crossbody and shoulder carry. Add a second bag to see both on the same figure.",
  },
  {
    question: "How long should a crossbody strap drop be?",
    answer: "There is no single correct number, because the drop decides where the bag sits and that is a matter of taste. The top of the bag usually lands between the waist and the upper thigh: about 35 to 39 cm brings it to the waist, 45 to 56 cm to the hip and 54 to 60 cm to the seat, depending on your height. At 165 cm a 37 cm drop puts the top edge at the waist and a 53 cm drop puts it at the hip. Add the bag height to the drop to see where its lower edge lands.",
  },
  {
    question: "Why does the same strap drop look different on two people?",
    answer: "A strap keeps its length while the body under it changes. A 50 cm drop sits at the hip on a 155 cm figure, about 3 cm above the hip line at 165 cm and about 6 cm above it at 175 cm, closer to the waist. Torso length moves the line again at the same height, so a long torso carries the bag lower against the waist than a short one.",
  },
  {
    question: "How do I convert bag width and height between centimetres and inches?",
    answer: "One inch is 2.54 cm. Divide a centimetre figure by 2.54 to get inches: 28 cm is 11.0 in, 30 cm is 11.8 in, 20 cm is 7.9 in. Multiply inches by 2.54 to go the other way: 12 in is 30.5 cm and 10 in is 25.4 cm. Read the unit the listing uses, enter that number, and let the page toggle convert it rather than converting twice.",
  },
  {
    question: "What does a 28 cm bag look like on a 165 cm body?",
    answer: "Enter 28 × 20 cm at a 165 cm reference height. The front of that figure measures roughly 28 cm across at the waist, so an 11 in wide bag is about as wide as the body in a straight-on view and its sides stop at the waist line. With a 53 cm crossbody drop the top edge sits at the hip and a 20 cm tall body reaches to the upper thigh. On a shorter reference the same bag covers a larger share of the frame.",
  },
  {
    question: "Does the visualizer use strap drop or total strap length?",
    answer: "Either, but they are not the same number. Strap drop is measured straight down from the inside peak of the strap to the top edge of the bag, while total strap length follows the whole strap between its two attachment points, so it counts both sides of the loop and is roughly twice the drop. Enter whichever the listing gives and note which field you used, or the result will look wrong for the wrong reason.",
  },
  {
    question: "Can I compare two bags side by side?",
    answer: "Yes. Bag A and bag B sit on the same figure at the same scale, so a mini and a medium can be judged against each other instead of in two separate photos. Swap A and B to check which reads larger, and use the bag size visualizer workspace when you want the full comparison with saved measurements.",
  },
];

export const handbagSizeVisualizer = {
  path: "/handbag-size-visualizer/",
  title: "Handbag Size Visualizer: See a Bag on Your Body",
  h1: "Handbag size visualizer: see a bag on your body",
  lastModified: "2026-12-05",
  description: "Use this handbag size visualizer to put bag width, height and crossbody strap drop on an adjustable body reference, and compare two bags side by side.",
  intro: `The handbag size visualizer is the tool at the top of this page. Enter a bag’s width, height, depth and strap drop, and it draws that bag on an adjustable body reference so you can see the proportions before you buy. Set the height to your own, switch between crossbody and shoulder carry, and add a second bag to compare two sizes side by side at the same scale.`,
  toolSteps: [
    "Enter the bag body width, height and depth without handles, straps or charms.",
    "Enter the strap drop, measured straight down from the inside peak of the strap to the top edge of the bag.",
    "If the listing gives total strap length instead, enter that and check which field the tool is reading.",
    "Set the reference height to your own and switch between crossbody and shoulder carry.",
    "Add bag B and read the two bags against the same figure.",
  ],
  sections: [
    {
      id: "handbag-size-visualizer-tool",
      title: "The tool comes first: width, height and strap drop on a body you set",
      body: [
        `The first screen is the visualizer, not an article about it. Type a bag’s width, height and depth in centimetres or inches, add the strap drop or the total strap length, and the reference figure draws the bag at scale in the place it would hang. Nothing is uploaded: the drawing is built in your browser from the numbers you type.`,
        `A second bag turns the page into a comparison. A 22 cm bag and a 28 cm bag can be judged against each other on the same figure rather than in two product photos taken at different distances. Swap A and B to check which reads larger, and change the reference height to see how the same pair looks on a shorter or taller frame.`,
        `Width decides how much of the body a bag covers in a front view; height decides how far it hangs from its top edge to its lower edge. A wide, shallow half-moon and a narrow, tall bucket can share a band name and sit very differently, which is why the numbers matter more than the label.`,
      ],
    },
    {
      id: "handbag-size-bands",
      title: "Mini, small, medium, large and tote: where each size band sits",
      body: [
        `Bag names are not standardised. One shop’s medium is another shop’s small, so the bands below are tied to a typical width and height rather than to a label. The last column places each band on a 165 cm reference figure at hip level, which is where a crossbody bag usually hangs.`,
        `Read the band as a starting point for a listing, then enter the actual numbers in the tool. Two centimetres of width is visible on a body, and the depth matters when the bag is turned sideways under an arm.`,
      ],
      table: "sizeBands",
      after: `To see two bags from different bands next to each other, open the <a href="/bag-size-visualizer/">bag size visualizer comparison workspace</a> or add bag B here. If the bag is a tote carried on the shoulder, read the strap or handle drop first, because the drop decides the height on the body more than the bag’s own measurements do.`,
    },
    {
      id: "crossbody-strap-drop",
      title: "Crossbody strap drop: where the same length lands on different heights",
      body: [
        `Strap drop is measured straight down from the inside peak of the strap to the top edge of the bag, with the bag hanging. It is a fixed length, but the body under it is not, so the same strap ends in a different place on different people. A 50 cm drop sits at the hip on a 155 cm figure, rides about 3 cm above the hip line at 165 cm and about 6 cm above it at 175 cm, closer to the waist.`,
        `Height alone does not settle it. Two people of the same height carry the same bag differently when one has a long torso and short legs, because the waist and hip sit at a different distance below the shoulder. If you know your shoulder-to-waist and shoulder-to-hip measurements, enter them in the body fields and the estimate moves with your own frame.`,
      ],
      table: "strapDrop",
      after: `The table gives the drop that brings the top edge of the bag to a landmark. To find where the bag ends rather than where it starts, add its height: a 20 cm tall bag hung from a 53 cm drop at 165 cm starts at the hip and reaches to the upper thigh. The measuring method, including what to do when a listing gives total strap length instead of drop, is in the <a href="/guides/strap-drop/">strap drop guide</a>.`,
    },
    {
      id: "handbag-measuring-how-to",
      title: "How to measure your own bag and strap drop, and how to read a listing",
      body: [
        `Measure a bag you already own flat on a table, tape pulled straight but not tight, and write the numbers in the same unit the listing uses.`,
      ],
      steps: [
        "Width: lay the bag on its back and measure the widest point of the body from side to side.",
        "Height: measure from the base to the top edge of the bag body, not to the handle or the strap.",
        "Depth: measure the base from the front seam to the back seam, with the bag filled enough to hold its shape.",
        "Strap drop: hang the bag from the strap and measure straight down from the inside peak of the strap to the top edge of the bag.",
        "Adjustable strap: measure both ends of the range, at the shortest and the longest setting.",
        "Total strap length: run the tape along the whole strap between its two attachment points, counting both sides of the loop.",
      ],
      listing: `Reading a product listing is the same job in reverse. Listings often give width, height and depth in whatever order the retailer chose, and a strap figure can be a drop or a total length without saying which. A 90 cm total strap length and a 45 cm drop can describe the same strap, because the total counts both sides of the loop, so never compare a drop figure from one listing with a total figure from another. Convert centimetres and inches before comparing too, because a listing that rounds to the nearest inch can be off by more than a centimetre.`,
      conversions: "conversions",
      after: `When a listing gives only total strap length, halve it for a rough drop and check the result against the bag’s own height before trusting it. Anything you measure on your own bag can be entered directly, and the <a href="/guides/strap-drop/">strap drop guide</a> covers the diagram of drop against total length.`,
    },
  ],
  faq: handbagVisualizerFaq,
  links: handbagVisualizerLinks,
  footnote: `Comparing more than bags? The <a href="/">home page</a> holds the body and jewelry references, and the same figures run the <a href="/necklace-length-visualizer/">necklace length visualizer</a>, the <a href="/clothing-length-visualizer/">clothing length visualizer</a> and the <a href="/jewelry-size-visualizer/">jewelry size visualizer</a>. For the method behind the placement estimate, see <a href="/methodology/">how the estimates work</a>.`,
};

export const homeToolRouting = {
  path: "/",
  title: "Bag Size Comparison on Body: Bags, Necklaces and Clothing",
  h1: "Bag size comparison on body",
  lastModified: "2026-12-05",
  description: "Start a bag size comparison on body, then hand off to the handbag size visualizer, necklace length visualizer, clothing length visualizer or the size chart.",
  intro: `This page is a starting point for one question at a time: how big is this on me? Enter a bag’s dimensions, a chain length or a garment length and the reference answers that question; everything else is handed to the tool built for it.`,
  sections: [
    {
      id: "tool-first",
      title: "Tool first: paste specs or enter dimensions",
      body: [
        `Paste product specs or enter dimensions directly and the reference draws the item at scale. The workspace, the unit toggle, the body fields and the share and download actions all stay where they are; nothing on this page has been removed to make room for text.`,
      ],
    },
    {
      id: "pick-your-question",
      title: "Pick your question: bags / necklaces / garments",
      body: [
        `For a bag size comparison on body, choose Bags. For where a chain falls, choose Necklaces. For where a hem lands, choose Clothing. Each choice opens the fields that fit that question and leaves the others alone.`,
      ],
    },
    {
      id: "handover",
      title: "Each question hands over to its own tool page",
      body: [
        `Bags continue in the <a href="/handbag-size-visualizer/">handbag size visualizer</a>. Chains continue in the <a href="/necklace-length-visualizer/">necklace length visualizer</a>, garments in the <a href="/clothing-length-visualizer/">clothing length visualizer</a>, and a label conversion in the <a href="/size-charts/">international clothing size</a> lookup.`,
      ],
    },
    {
      id: "one-measuring-line",
      title: "One measuring line per item, details stay on its own page",
      body: [
        `Bag: measure the body without handles, and the strap drop straight down from the inside peak of the strap to the top edge.`,
        `Necklace: measure the chain you actually wear, including only the part of an extender you fasten.`,
        `Garment: measure from the starting point the retailer names, shoulder-to-hem or waist-to-hem, down to the hem.`,
        `Those three lines are the whole of it here; each tool page carries the full method, the tables and the questions people ask about that measurement.`,
      ],
    },
  ],
};


