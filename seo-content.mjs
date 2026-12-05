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
    description: "Use this clothing length visualizer and garment sizer to see where a hem, waist or cuff lands at your height. Compare dress, top, skirt and trouser lengths in cm or inches.",
    lastModified: "2026-12-05",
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
    <section class="guides" id="garment-sizer">
      <h2>What does a garment sizer tell you?</h2>
      <p>A garment sizer answers one question: where will this length land on me? Enter your height and the length the listing gives you, and the figure drops the hem, waist or cuff onto a body at that height. A 110 cm dress ends well below the knee at 160 cm and closer to the knee at 175 cm, so the height carries as much of the answer as the number does.</p>
    </section>
    <section class="guides" id="garment-length">
      <h2>Which garment length is the listing quoting?</h2>
      <p>Check the starting point in the listing before you type the number. A garment length measured shoulder-to-hem (sometimes written HPS, high point shoulder) starts where the shoulder meets the neckline; a waist-to-hem length starts at the top of a skirt or trouser waistband. Mixing the two shifts the result by the whole torso, which is the difference between a midi and a floor-skimming hem. <a href="/guides/garment-length/">How to measure garment length</a> walks through both.</p>
    </section>
    <section class="guides" id="clothes-length">
      <h2>Does clothes length mean inseam or outseam?</h2>
      <p>On trousers, clothes length means one of two numbers. The inseam runs from the crotch seam down the inside leg to the hem; the outseam runs from the waistband down the outside of the leg. Pick the same starting point the retailer used in the visualizer. An outseam entered where an inseam belongs places the hem far lower than it will sit.</p>
    </section>
    <section class="guides" id="clothing-meter">
      <h2>What does a clothing meter read: centimetres or inches?</h2>
      <p>A clothing meter — a soft dressmaker’s tape, or the metric edge of a retractable one — reads in centimetres, while many listings quote inches. Type either into the height and length fields; the answer converts before it draws. For a garment laid flat, measure the width and double it rather than guessing the body it fits.</p>
      <p>To see lengths beside the rest of the wardrobe, <a href="/">the tools on the home page</a> place bags and jewellery on the same reference body.</p>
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

export const garmentMeasuringGuide = `<p>Use the starting point named in the retailer’s measurements. Lay the garment flat before measuring and let the tape follow the specified seam or line without stretching the fabric.</p>
  <h2>Shoulder-to-hem measurement</h2>
  <p>To measure a dress or top, start at the shoulder point specified by the retailer and measure straight down to the bottom edge. If the listing says high point shoulder (HPS), start where the shoulder meets the neckline.</p>
  <h2>Waist-to-hem measurement</h2>
  <p>For a skirt measured from the waist, start at the top of the waistband and measure to the bottom edge. Note whether the retailer uses the front, back or side for an uneven hem.</p>
  <h2>Inseam vs. outseam</h2>
  <p>Measure the inseam from the crotch seam down the inside leg to the hem. Measure the outseam from the top of the waistband down the outside leg to the hem. Select the same starting point in the visualizer.</p>
  <p><a href="/clothing-length-visualizer/#garment-sizer">Open the clothing length visualizer and garment sizer to see where the same garment length falls at two heights</a>.</p>`;

