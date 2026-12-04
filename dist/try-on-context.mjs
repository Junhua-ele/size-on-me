export const tryOnTypes = new Map([
  ['bag', 'bags'], ['necklace', 'necklaces'], ['earring', 'earrings'],
  ['bracelet', 'braceles'], ['clothing', 'tops'],
]);

const clothingTypes = new Map([
  ['dress', 'dresses'], ['skirt', 'bottoms'], ['inseam', 'bottoms'], ['outseam', 'bottoms'],
]);

export function tryOnType(kind, garment) {
  return (kind === 'clothing' && clothingTypes.get(garment)) || tryOnTypes.get(kind);
}

export function readComparison(hash) {
  try {
    if (hash.length > 6000) return null;
    const value = JSON.parse(decodeURIComponent(hash.slice(1)));
    if (value?.v === 1 && Array.isArray(value.items) && value.items.length) return value;
  } catch {}
  return null;
}

export function comparisonHash(state) {
  return '#' + encodeURIComponent(JSON.stringify(state));
}
