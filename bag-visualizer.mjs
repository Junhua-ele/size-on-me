import { anchors, bagPosition } from './model.mjs';
import { drawing } from './drawing.mjs';

const inch = 2.54;
const defaults = { bodyHeight: 165, width: 25, height: 18, depth: 8, drop: 52 };

const element = (id) => document.getElementById(id);

function positive(id) {
  const node = element(id);
  if (!node) return null;
  const value = Number(node.value);
  return Number.isFinite(value) && value > 0 ? value : null;
}

const toCm = (value, unit) => (unit === 'in' ? value * inch : value);
const round = (value) => Math.round(value * 10) / 10;

// Torso length is the shoulder-to-hip span. Every other proportion comes
// from the body height, so the torso field only moves the waist and hip.
function bodyProfile(height, torso) {
  const base = anchors({ height });
  const hipSpan = Math.max(24, base.hip - base.shoulder);
  const waistShare = hipSpan > 0 ? (base.waist - base.shoulder) / hipSpan : 0.62;
  const wanted = torso > 0 ? torso : hipSpan;
  const hip = base.shoulder + Math.max(24, Math.min(wanted, base.knee - base.shoulder - 8));
  const waist = base.shoulder + (hip - base.shoulder) * waistShare;
  const crotch = Math.min(base.knee - 4, hip + Math.max(3, base.crotch - base.hip));
  return { height, shoulder: base.shoulder, waist, hip, crotch };
}

function reading() {
  const unit = element('bag-unit')?.value === 'in' ? 'in' : 'cm';
  const height = toCm(positive('body-height') ?? 0, unit) || defaults.bodyHeight;
  const torso = positive('body-torso');
  const measure = (key, field, fallback) => {
    const value = positive('bag-' + key + '-' + field);
    return value ? toCm(value, unit) : fallback;
  };
  const bags = ['a', 'b'].map((key, index) => ({
    key,
    label: String.fromCharCode(65 + index),
    width: measure(key, 'width', defaults.width),
    height: measure(key, 'height', defaults.height),
    depth: measure(key, 'depth', defaults.depth),
    drop: measure(key, 'drop', defaults.drop),
  }));
  return { unit, height, torso: torso ? toCm(torso, unit) : 0, bags };
}

function where(profile, y) {
  if (!Number.isFinite(y)) return 'outside the figure';
  if (y < profile.waist - 3) return 'above the natural waist';
  if (y <= profile.waist + 3) return 'at the natural waist';
  if (y < profile.hip - 3) return 'between the waist and the hip';
  if (y <= profile.hip + 4) return 'at the hip bone';
  if (y < profile.crotch) return 'below the hip, toward the seat';
  return 'at the seat';
}

function caption(bag) {
  return round(bag.width) + ' × ' + round(bag.height) + ' × ' + round(bag.depth)
    + ' cm · ' + round(bag.drop) + ' cm strap drop';
}

function render() {
  const visuals = element('bag-visuals');
  const summary = element('bag-summary');
  if (!visuals) return;
  const current = reading();
  const profile = bodyProfile(current.height, current.torso);
  const notes = [];
  visuals.innerHTML = current.bags.map((bag, index) => {
    const item = { width: bag.width, height: bag.height, depth: bag.depth, drop: bag.drop };
    const placed = bagPosition(profile, item, 'crossbody');
    const top = placed && Number.isFinite(placed.top) ? placed.top : profile.shoulder + bag.drop;
    notes.push('<p><strong>Bag ' + bag.label + '</strong>: ' + caption(bag) + '. Top edge '
      + where(profile, top) + ', base ' + where(profile, top + bag.height) + '.</p>');
    return '<figure class="figure">'
      + drawing('bag', profile, [{ item, i: index }], 'front', 'crossbody')
      + '<figcaption>Bag ' + bag.label + '<small>' + caption(bag) + '</small></figcaption></figure>';
  }).join('');
  if (summary) {
    summary.innerHTML = '<p>Both bags share one scale on a ' + Math.round(current.height)
      + ' cm figure with a ' + Math.round(profile.hip - profile.shoulder)
      + ' cm shoulder-to-hip torso.</p>' + notes.join('');
  }
}

function convert(next, previous) {
  if (next === previous) return;
  document.querySelectorAll('#handbag-tool input[type=number]').forEach((input) => {
    const value = Number(input.value);
    if (!Number.isFinite(value) || value <= 0) return;
    input.value = String(round(next === 'in' ? value / inch : value * inch));
  });
}

const tool = element('handbag-tool');
if (tool) {
  let unit = element('bag-unit')?.value === 'in' ? 'in' : 'cm';
  tool.querySelectorAll('input[type=number]').forEach((input) => input.addEventListener('input', render));
  const unitField = element('bag-unit');
  if (unitField) unitField.addEventListener('change', (event) => {
    convert(event.target.value, unit);
    unit = event.target.value === 'in' ? 'in' : 'cm';
    render();
  });
  render();
}
