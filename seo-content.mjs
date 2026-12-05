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
    description: "Preview dress length by height and see where the hem lands. Compare lengths for dresses, tops, skirts and pants on an adjustable body reference.",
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
  <p><a href="/clothing-length-visualizer/#dress-length-by-height">See where the same dress length falls at two heights</a>.</p>`;

const toInches = (cm) => Number((cm / 2.54).toFixed(1));
const bagDimensions = ({ width, height, depth }) =>
  width + " × " + height + " × " + depth + " cm (" +
  toInches(width) + " × " + toInches(height) + " × " + toInches(depth) + " in)";

const sizeBandSpecs = [
  {
    id: "mini", label: "Mini", width: 18, height: 12, depth: 7,
    sitsOnBody: "On the 165 cm reference figure at a 50 cm crossbody drop the top edge lands under the armpit, level with the lower ribcage, and the base stops well above the waist.",
    holds: "A phone, a card holder and keys. The bag body is roughly the height of your hand.",
  },
  {
    id: "small", label: "Small", width: 23, height: 15, depth: 8,
    sitsOnBody: "On the 165 cm reference figure the top edge reaches the natural waist and the base stops just above the hip bone.",
    holds: "Adds a small wallet and sunglasses. This is the size most crossbody product photos are shot at.",
  },
  {
    id: "medium", label: "Medium", width: 28, height: 18, depth: 10,
    sitsOnBody: "On the 165 cm reference figure the base rests at the widest point of the hip and the top edge sits about a hand above it.",
    holds: "A small tablet, a full-size wallet and a water bottle.",
  },
  {
    id: "large", label: "Large", width: 33, height: 24, depth: 13,
    sitsOnBody: "On the 165 cm reference figure the bag body covers most of the hip and the base reaches the top of the thigh.",
    holds: "A laptop up to 13 inches, a notebook and a light layer.",
  },
  {
    id: "tote", label: "Tote", width: 38, height: 30, depth: 14,
    sitsOnBody: "Carried on one shoulder on the 165 cm reference figure, the base stops around the hip and the top edge sits near the underarm.",
    holds: "A 15-inch laptop and files. The handle drop decides the hang more than a crossbody strap does.",
  },
];

export const handbagSizeBands = sizeBandSpecs.map(({ width, height, depth, ...band }) => ({
  ...band, width, height, depth,
  dimensions: bagDimensions({ width, height, depth }),
  widthIn: toInches(width), heightIn: toInches(height), depthIn: toInches(depth),
}));

export const handbagStrapDropGuide = {
  intro: "Crossbody strap drop is the vertical distance from the inside peak of the strap to the top edge of the bag. The same drop lands in a different place on every body, because torso length moves the waist and hip as much as total height does. The rows below are estimates for a short torso at 155 cm (5 ft 1 in) and a long torso at 175 cm (5 ft 9 in); your own measurements in the tool replace both.",
  columns: ["Strap drop", "Short torso (155 cm reference)", "Long torso (175 cm reference)"],
  rows: [
    {
      id: "waist", drop: "38–45 cm (15–17.7 in)",
      shortTorso: "Top edge sits just under the bust, near the natural waist.",
      longTorso: "Top edge sits at the lower ribcage, still above the natural waist.",
    },
    {
      id: "hip", drop: "46–54 cm (18.1–21.3 in)",
      shortTorso: "Top edge reaches the hip bone and the base hangs toward the seat.",
      longTorso: "Top edge sits at the natural waist and the base stops above the hip.",
    },
    {
      id: "seat", drop: "55–65 cm (21.7–25.6 in)",
      shortTorso: "The whole bag sits on the hip and the base rests against the seat.",
      longTorso: "Top edge reaches the hip bone and the base hangs below it.",
    },
  ],
};

const conversionWidths = [18, 20, 23, 26, 28, 30, 33, 38];

export const handbagSizeVisualizerFaq = [
  {
    question: "What is a handbag size visualizer?",
    answer: "A tool that draws a bag at its listed width, height and depth on a body reference you can set to your own height, so you see the proportion before you buy. Enter the dimensions and a strap drop, and the same screen draws a second bag beside the first for an A/B comparison.",
  },
  {
    question: "How long should a crossbody strap drop be?",
    answer: "Most crossbody bags are listed between 46 and 60 cm of drop. Under about 45 cm the top of the bag sits near the waist; between 46 and 54 cm it lands near the hip bone; beyond 55 cm the bag sits on the hip or lower, against the seat. Torso length shifts each of those ranges, so check the drop against your own shoulder-to-hip length rather than your total height alone.",
  },
  {
    question: "How do I convert bag width and height between centimetres and inches?",
    answer: "Divide the centimetre figure by 2.54 to get inches, and multiply inches by 2.54 to get centimetres. A 28 cm wide bag is about 11.0 in; a 33 cm bag is about 13.0 in. Round to one decimal place and compare like with like, since some listings give the body only and others include the base or the handles.",
  },
  {
    question: "What does a 28 cm bag look like on a 165 cm body?",
    answer: "A 28 cm wide, 18 cm tall bag spans most of the front of the torso at the waist and covers the hip when it hangs crossbody, with the base at the widest point of the hip. On a 165 cm (5 ft 5 in) reference figure it reads as a medium bag: large enough for a small tablet and a full-size wallet, small enough that the hip is still visible on both sides.",
  },
  {
    question: "Should I measure my own bag or trust the listing?",
    answer: "Both, in that order. Measure a bag you already carry so you know your own reference point, then read the listing with the same method: bag body width and height without handles, depth across the base, and strap drop straight down from the inside peak of the strap to the top edge of the bag. If the listing gives total strap length instead, enter that field in the tool and let it estimate the drop.",
  },
];

export const handbagSizeVisualizerLinks = {
  hub: {
    href: "/",
    label: "Size on Me home",
    note: "Hub link. The home page splits into bags, necklaces and garments and hands each question to its own tool.",
  },
  siblings: [
    { href: "/bag-size-visualizer/", label: "Bag size visualizer", note: "The original bag comparison, with 3D carry previews and a saved strap calibration." },
    { href: "/clothing-length-visualizer/", label: "Clothing length visualizer", note: "Where a dress, top, skirt or pair of trousers ends on the same body reference." },
    { href: "/jewelry-size-visualizer/", label: "Jewelry size visualizer", note: "Necklace, bracelet, earring and ring scale on the same fitted avatar." },
    { href: "/size-charts/", label: "International clothing size lookup", note: "Convert US, UK, EU and other labels from a worn size or body measurements." },
  ],
  guides: [
    { href: "/guides/strap-drop/", label: "How to measure strap drop", note: "The measuring guide behind the strap drop section on this page." },
    { href: "/guides/garment-length/", label: "How to measure garment length", note: "Shoulder-to-hem, waist-to-hem, inseam and outseam, for the clothing side of the comparison." },
    { href: "/methodology/", label: "How the estimate works", note: "How the standing simulation settles a bag and how missing body fields are filled." },
  ],
  related: {
    href: "/bag-size-visualizer/#crossbody-example",
    label: "49 cm and 53 cm crossbody comparison",
    note: "A worked example of two drops on the same reference figure.",
  },
};

export const handbagSizeVisualizer = {
  route: "/handbag-size-visualizer/",
  title: "Handbag Size Visualizer: See a Bag on Your Body",
  h1: "Handbag Size Visualizer",
  description: "Enter a bag’s width, height and crossbody strap drop and see the proportion on an adjustable body reference. Compare two handbags side by side before you buy.",
  intro: "The first screen is the tool. Enter the bag width, height and depth, add the strap drop or total strap length, set the body reference to your own height, and the diagram draws the bag where it would sit. Add a second bag to compare two sizes side by side on the same figure. Nothing to install and no account needed to see the result.",
  toolLead: "How to use the handbag size visualizer",
  toolSteps: [
    "Enter the bag width, height and depth in centimetres or inches. Use the bag body only, without handles.",
    "Add the strap drop, measured straight down from the inside peak of the strap to the top edge of the bag. If the listing gives total strap length, enter that instead.",
    "Set the body reference height and, if you know them, your own shoulder-to-waist and waist-to-hip lengths.",
    "Add a second bag and compare the two on the same figure. The drop that puts one bag at the hip can put the other at the waist.",
  ],
  sections: [
    {
      id: "size-bands",
      title: "Mini, small, medium, large and tote: where each one sits",
      paragraphs: [
        "A size band is a shortcut, not a standard. Two bags sold as medium can differ by five centimetres in width. The bands below use one example set of dimensions each, measured across the bag body without handles, so you can see the proportion before you enter your own numbers.",
        "Where a bag sits depends on the strap drop as much as on the bag size. Read the two sections together: the band tells you how much bag you are carrying, and the drop tells you where it hangs.",
      ],
      table: {
        caption: "Common handbag size bands and where each sits on a 165 cm (5 ft 5 in) reference body",
        columns: ["Band", "Example width × height × depth", "Where it sits", "What it holds"],
        rows: handbagSizeBands.map((band) => [band.label, band.dimensions, band.sitsOnBody, band.holds]),
      },
    },
    {
      id: "crossbody-strap-drop",
      title: "Crossbody strap drop: where the same length lands",
      paragraphs: [
        handbagStrapDropGuide.intro,
        "Two people of the same height can wear the same bag at different points, because a longer torso pushes the waist and hip lower. That is why the tool asks for height and lets you adjust the torso fields rather than assuming one body shape.",
        "If a listing gives only total strap length, enter it in the total strap length field and the tool estimates the drop. The estimate assumes the strap runs over the shoulder and the bag hangs free; a wide strap, a padded shoulder pad or a bag worn across the body on the opposite hip will shift the result.",
      ],
      table: {
        caption: "Where a crossbody strap drop lands on a shorter and a longer torso",
        columns: handbagStrapDropGuide.columns,
        rows: handbagStrapDropGuide.rows.map((row) => [row.drop, row.shortTorso, row.longTorso]),
      },
    },
    {
      id: "cm-and-inches",
      title: "Converting bag width and height between cm and inches",
      paragraphs: [
        "Divide centimetres by 2.54 to get inches, and multiply inches by 2.54 to get centimetres. Listings mix the two, and some quote the widest point of the base while others quote the top opening, so convert first and then compare the same measurement point.",
        "The conversion matters most at the edges of a band. A bag listed as 11 inches wide is 27.9 cm, which reads as a medium bag in the table above; a bag listed as 12 inches is 30.5 cm and starts to read as a large one.",
      ],
      table: {
        caption: "Common handbag widths in centimetres and inches",
        columns: ["Centimetres", "Inches"],
        rows: conversionWidths.map((cm) => [String(cm), String(toInches(cm))]),
      },
    },
    {
      id: "how-to-measure",
      title: "How to measure your own bag and strap drop",
      paragraphs: [
        "Bag body: lay the bag flat and measure the widest point across the front for the width, from the base seam to the top edge for the height, and across the base for the depth. Leave handles, tassels and shoulder straps out of all three numbers.",
        "Strap drop: hang the bag from its strap and measure straight down from the inside peak of the strap to the top edge of the bag. For an adjustable strap, measure both ends of the range and record the setting you actually use.",
        "Total strap length: unfasten the strap and measure its full wearable length end to end. Flip the bag and halve it if the strap is sewn on at both ends.",
        "Reading a product listing: check which point the seller used. A drop measured from the top of the strap sits higher than a drop measured from the middle of a padded shoulder pad, and a bag measured with its base gusset can read a centimetre or two wider than the body alone.",
        "Comparing two bags: put both sets of numbers into the tool and look at the gap between the two tops of the bags, not only at the difference in width. A five-centimetre drop difference moves the bag further than a five-centimetre width difference shows.",
      ],
    },
  ],
  faq: handbagSizeVisualizerFaq,
  links: handbagSizeVisualizerLinks,
};


