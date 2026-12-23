import { createMarkSet } from "./token-mark.js";

const FALLEN = "#8a8a8a";
const marks = createMarkSet();
let hovered = new Set();
let last = {};

export function clearBandMarkers() {
  marks.clear();
}

function options(id) {
  const { color, label, fallen = false } = last[id];
  return { color: fallen ? FALLEN : color, label, alpha: fallen ? 0.75 : 1, emphasis: hovered.has(id) };
}

// wanted: { tokenId: { color, label, fallen } }, every token of a band.
export function showBandMarkers(wanted = {}) {
  marks.clear();
  last = { ...wanted };
  for (const id of Object.keys(last)) marks.set(id, options(id));
}

// The row of a band under the mouse, in the combat tracker: all its tokens light up.
export function hoverBandMarkers(ids = []) {
  const before = hovered;
  hovered = new Set(ids);
  for (const id of new Set([...before, ...hovered])) if (last[id]) marks.set(id, options(id));
}
