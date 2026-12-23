// Blue and orange first: they differ in lightness as well as hue, so the first two bands stay apart
// for players who do not tell red from green. The order of the first six keeps them as far apart as possible with
// every kind of colour blindness.
export const BAND_PALETTE = Object.freeze([
  "#3a9bee", "#ee9b3a", "#911eb4", "#e6194b", "#42d4f4",
  "#469990", "#3cb44b", "#f032e6", "#bfef45", "#fabed4",
  "#9a6324", "#800000"
]);

export const SINGLE_COLOR = "#9e9e9e";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value) {
  return typeof value === "string" && HEX_COLOR.test(value);
}

export function colorToNumber(color) {
  if (!isHexColor(color)) {
    throw new Error(`colorToNumber: not a #rrggbb color (${color})`);
  }
  return parseInt(color.slice(1), 16);
}

export function pickFreeColors(count, usedColors = []) {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`pickFreeColors: the count must be a whole number of at least 0 (${count})`);
  }
  if (!Array.isArray(usedColors)) {
    throw new Error("pickFreeColors: the used colors must be an array");
  }
  const uses = new Map(BAND_PALETTE.map(color => [color, 0]));
  for (const color of usedColors) {
    if (!isHexColor(color)) continue;
    const key = color.toLowerCase();
    if (uses.has(key)) uses.set(key, uses.get(key) + 1);
  }
  const picked = [];
  for (let i = 0; i < count; i += 1) {
    let best = BAND_PALETTE[0];
    for (const color of BAND_PALETTE) {
      if (uses.get(color) < uses.get(best)) best = color;
    }
    uses.set(best, uses.get(best) + 1);
    picked.push(best);
  }
  return picked;
}

// What a band's label on the tokens says: the number at the end of its name, or its first letter.
export function bandMark(name) {
  const text = String(name ?? "").trim();
  const number = text.match(/(\d{1,2})$/);
  if (number) return number[1];
  return Array.from(text)[0]?.toUpperCase() ?? "";
}
