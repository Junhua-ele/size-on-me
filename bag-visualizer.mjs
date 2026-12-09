import { figure } from "./figure.mjs";

const CENTER = 130;
const paper = "#fdfcf8";
const tones = ["#245344", "#9b533e"];
const faint = "#7a6a63";

const number = (value, fallback) => {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const round = value => Math.round(value * 10) / 10;
const text = (x, y, value, color = "#3d4b40", size = 7) =>
  `<text x="${round(x)}" y="${round(y)}" fill="${color}" font-family="system-ui" font-size="${size}">${value}</text>`;

const bagMarkup = ({ x, y, width, height, color }) => {
  const radius = round(Math.min(5, width * 0.14, height * 0.2));
  const handle = `M${round(width * 0.3)} -1 Q${round(width * 0.5)} ${round(-Math.min(height * 0.24, 10))} ${round(width * 0.7)} -1`;
  return `<g transform="translate(${round(x)} ${round(y)})">`
    + `<path d="${handle}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`
    + `<rect x="0" y="0" width="${round(width)}" height="${round(height)}" rx="${radius}" fill="${paper}" stroke="${color}" stroke-width="1.6"/>`
    + `<path d="M${round(width * 0.05)} ${round(height * 0.18)} Q${round(width * 0.5)} ${round(height * 0.33)} ${round(width * 0.95)} ${round(height * 0.18)}" fill="none" stroke="${color}" stroke-width="0.9"/>`
    + `<rect x="${round(width * 0.42)}" y="${round(height * 0.26)}" width="${round(width * 0.16)}" height="${round(height * 0.11)}" rx="1.4" fill="${color}" fill-opacity="0.88"/>`
    + `<path d="M${round(width * 0.07)} ${round(height * 0.74)} V${round(height * 0.9)} H${round(width * 0.93)} V${round(height * 0.74)}" fill="none" stroke="${color}" stroke-width="0.6"/>`
    + "</g>";
};

const strapMarkup = ({ carry, fromX, fromY, x, width, topY, color }) => {
  if (carry === "shoulder") {
    return `<path d="M${round(fromX)} ${round(fromY)} L${round(x + width * 0.2)} ${round(topY)}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>`
      + `<path d="M${round(fromX)} ${round(fromY)} L${round(x + width * 0.8)} ${round(topY)}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>`;
  }
  return `<path d="M${round(fromX)} ${round(fromY)} Q${round(CENTER - 38)} ${round(fromY + (topY - fromY) * 0.62)} ${round(x + width * 0.9)} ${round(topY)}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>`;
};

const landmarkMarks = (waistY, hipY) => {
  const mark = (y, name) => `<path d="M180 ${round(y)} H204" fill="none" stroke="${faint}" stroke-width="0.9" stroke-dasharray="4 3"/>`
    + text(207, round(y) + 2.5, name, faint, 6.2);
  return mark(waistY, "waist") + mark(hipY, "hip");
};

// Draw one bag on the shared figure: width and height are scaled by the same
// factor the body uses, and strap drop sets the top edge below the shoulder.
export function drawBagFigure(profile, bag, options = {}) {
  const { carry = "crossbody", torso = null, tone = 0, name = "A" } = options;
  const body = figure(profile, "bag", false);
  const scale = body.s;
  const color = tones[tone % tones.length];
  const widthCm = clamp(bag.width, 2, 90);
  const heightCm = clamp(bag.height, 2, 90);
  const depthCm = clamp(bag.depth ?? 0, 0, 60);
  const dropCm = clamp(bag.drop, 2, 130);
  const referenceTorso = body.p.hip - body.p.shoulder;
  const torsoDelta = torso == null ? 0 : clamp(torso - referenceTorso, -12, 12);
  const waistCm = body.p.waist + torsoDelta * 0.55;
  const hipCm = body.p.hip + torsoDelta;
  const topCm = body.p.shoulder + dropCm;
  const width = widthCm * scale;
  const height = heightCm * scale;
  const topY = clamp(body.y(topCm), 6, 300 - height);
  const bottomY = topY + height;
  const hipWidth = body.sections.hip.width * 2;
  const x = carry === "shoulder"
    ? clamp(CENTER - width / 2 + hipWidth * 0.42, 6, 254 - width)
    : clamp(CENTER - width / 2, 6, 254 - width);
  const waistY = clamp(body.y(waistCm), 10, 300);
  const hipY = clamp(body.y(hipCm), 10, 300);
  const shoulderY = body.y(body.p.shoulder);
  const fromX = carry === "shoulder" ? 2 * CENTER - body.shoulderX : body.shoulderX;
  let placement;
  if (topCm <= waistCm) placement = `top edge about ${Math.max(1, Math.round(waistCm - topCm))} cm above the waist`;
  else if (topCm <= hipCm) placement = `top edge about ${Math.round(topCm - waistCm)} cm below the waist and ${Math.max(1, Math.round(hipCm - topCm))} cm above the hip`;
  else placement = `top edge about ${Math.round(topCm - hipCm)} cm below the hip`;
  const bodyWidthCm = hipWidth / scale;
  const widthShare = Math.round((widthCm / bodyWidthCm) * 100);
  const rulerY = Math.min(bottomY + 9, 303);
  const ruler = `<path d="M${round(x)} ${round(rulerY)} H${round(x + width)}" fill="none" stroke="${color}" stroke-width="1"/>`
    + `<path d="M${round(x)} ${round(rulerY - 3)} v6 M${round(x + width)} ${round(rulerY - 3)} v6" fill="none" stroke="${color}" stroke-width="1"/>`
    + text(CENTER - 12, round(rulerY + 8), `${Math.round(widthCm)} cm wide`, "#3d4b40", 6.8);
  const aria = `Bag ${name} on a ${Math.round(profile.height)} cm reference: ${Math.round(widthCm)} cm wide, ${Math.round(heightCm)} cm tall with a ${Math.round(dropCm)} cm strap drop, ${placement}.`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 4 260 306" role="img" aria-label="${aria}">`
    + body.base
    + strapMarkup({ carry, fromX, fromY: shoulderY + 2, x, width, topY, color })
    + bagMarkup({ x, y: topY, width, height, color })
    + landmarkMarks(waistY, hipY)
    + ruler
    + "</svg>";
  return {
    svg,
    placement,
    widthShare,
    torsoDelta,
    caption: `${Math.round(widthCm)} × ${Math.round(heightCm)} cm, ${Math.round(dropCm)} cm drop`,
    depth: Math.round(depthCm),
  };
}

const form = document.getElementById("bag-visualizer-form");

if (form) {
  const unitSelect = document.getElementById("bag-units");
  const carrySelect = document.getElementById("bag-carry");
  const heading = document.getElementById("bag-visualizer-title");
  const summary = document.getElementById("bag-visualizer-summary");
  const panelA = document.getElementById("bag-visualizer-figure-a");
  const panelB = document.getElementById("bag-visualizer-figure-b");
  const captionA = document.getElementById("bag-visualizer-caption-a");
  const captionB = document.getElementById("bag-visualizer-caption-b");
  const lengthInputs = [...form.querySelectorAll("input[data-bag-length]")];
  let unit = unitSelect ? unitSelect.value : "cm";

  const field = id => {
    const input = document.getElementById(id);
    return input ? number(input.value, 0) : 0;
  };

  const readBag = (prefix, factor) => ({
    width: field(prefix + "-width") * factor,
    height: field(prefix + "-height") * factor,
    depth: field(prefix + "-depth") * factor,
    drop: field(prefix + "-drop") * factor,
  });

  function render() {
    const factor = unit === "in" ? 2.54 : 1;
    const height = clamp(field("bag-body-height") * factor || 165, 140, 210);
    const torso = field("bag-body-torso") * factor || 58;
    const carry = carrySelect && carrySelect.value === "shoulder" ? "shoulder" : "crossbody";
    const profile = { height };
    const bagA = readBag("bag-a", factor);
    const bagB = readBag("bag-b", factor);
    const a = drawBagFigure(profile, bagA, { carry, torso, tone: 0, name: "A" });
    const b = drawBagFigure(profile, bagB, { carry, torso, tone: 1, name: "B" });
    if (panelA) panelA.innerHTML = a.svg;
    if (panelB) panelB.innerHTML = b.svg;
    if (captionA) captionA.textContent = a.caption;
    if (captionB) captionB.textContent = b.caption;
    if (heading) heading.textContent = `Bag A and bag B on a ${Math.round(height)} cm reference`;
    if (summary) {
      const torsoNote = a.torsoDelta
        ? `The dashed ticks mark a waist and hip for a ${Math.round(torso)} cm shoulder-to-hip torso, ${a.torsoDelta > 0 ? "longer" : "shorter"} than the reference figure, so the lines sit ${Math.abs(a.torsoDelta) < 1 ? "about level with" : "away from"} the reference waist and hip.`
        : `The dashed ticks mark the waist and hip for a ${Math.round(torso)} cm shoulder-to-hip torso.`;
      summary.innerHTML = [
        `<p><strong>Bag A</strong> is ${Math.round(bagA.width)} cm wide, about ${a.widthShare}% of the front torso width at the hip; its ${a.placement}.</p>`,
        `<p><strong>Bag B</strong> is ${Math.round(bagB.width)} cm wide, about ${b.widthShare}% of the front torso width at the hip; its ${b.placement}.</p>`,
        `<small>${torsoNote} Bag A is ${a.depth} cm deep and bag B is ${b.depth} cm deep, which sets how far each bag stands out from the body in a side view; this front view draws width, height and drop. Estimates only: check the seller’s own measurements.</small>`,
      ].join("");
    }
  }

  form.addEventListener("input", event => {
    if (event.target instanceof HTMLSelectElement) return;
    render();
  });
  form.addEventListener("change", () => render());

  if (unitSelect) {
    unitSelect.addEventListener("change", () => {
      const next = unitSelect.value === "in" ? "in" : "cm";
      if (next !== unit) {
        const factor = next === "in" ? 1 / 2.54 : 2.54;
        for (const input of lengthInputs) {
          const current = number(input.value, NaN);
          if (Number.isFinite(current)) input.value = String(Math.round(current * factor * 10) / 10);
        }
        for (const span of form.querySelectorAll("[data-bag-unit]")) span.textContent = next;
        unit = next;
      }
      render();
    });
  }

  render();
}
