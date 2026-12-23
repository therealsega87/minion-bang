import { isHexColor } from "./band-colors.js";

// The four ways to mark a token. Everybody picks one for their own screen.
export const MARK_STYLES = Object.freeze(["base", "border", "square", "arc"]);
export const DARK = "#0b0a13";
export const LIGHT = "#ffffff";
// Behind the picture of a token. Many pictures are cut out, and some are dark, some light: halfway, all can be seen.
export const BACKDROP = "#77727f";

export function normalizeMarkStyle(value) {
  return MARK_STYLES.includes(value) ? value : "base";
}

// Darkvision takes the colour away from what is under the tokens: then the mark is drawn over them.
export function styleOverTokens(style) {
  return style === "base" ? "border" : style;
}

const channel = value => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);

export function luminance(color) {
  const [r, g, b] = [1, 3, 5].map(at => channel(parseInt(color.slice(at, at + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const contrast = (a, b) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

// Dark or white, whichever reads better on the colour.
export function textColorOn(color) {
  if (!isHexColor(color)) return LIGHT;
  return contrast(color, DARK) >= contrast(color, LIGHT) ? DARK : LIGHT;
}

// Where the number goes and how big it is, as shares of the shorter side.
export const TAG_PLACES = Object.freeze({
  base: { x: 0.15, y: 0.85, r: 0.15 },
  border: { x: 0.5, y: 0.93, r: 0.145 },
  square: { x: 0.12, y: 0.87, r: 0 },
  arc: { x: 0.5, y: 0.93, r: 0.145 },
  center: { x: 0.5, y: 0.5, r: 0.21 }
});

// The point of a tag on a token that may not be square: the bottom and the left stay the reference.
export function tagPoint(place, width, height) {
  const side = Math.min(width, height);
  const { x, y, r } = TAG_PLACES[place];
  return {
    x: x === 0.5 ? width / 2 : x * side,
    y: y === 0.5 ? height / 2 : height - (1 - y) * side,
    r: r * side
  };
}
