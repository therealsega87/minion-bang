import { createMarkSet } from "./token-mark.js";

// Overkill candidates on the map, each with the letter of its row in the overkill window. Those who fall are red with a
// white edge, which stands out on a red band too; the others have only the letter, on a dark disc.
const FALLS = "#ff3b30";
const STAYS = "#26242e";

const marks = createMarkSet();
const strength = new Map();
let labels = new Map();
let drawing = 0;

function draw(id, hovered = false) {
  const falls = strength.get(id) === true;
  marks.set(id, { color: falls ? FALLS : STAYS, label: labels.get(id) ?? null, labelPlace: "center", selected: falls, shape: falls, emphasis: hovered, order: 0.4 });
}

// Returns what takes the marks off. A window can end its closing after the next one has drawn: then it leaves them alone.
export function highlightCandidates(strongIds, weakIds, candidateLabels = null) {
  clearHighlights();
  if (candidateLabels) labels = new Map(candidateLabels);
  for (const id of weakIds) strength.set(id, false);
  for (const id of strongIds) strength.set(id, true);
  for (const id of strength.keys()) draw(id);
  drawing += 1;
  const mine = drawing;
  return () => { if (mine === drawing) clearHighlights(); };
}

export function setCandidateStrength(tokenId, strong) {
  strength.set(tokenId, strong);
  draw(tokenId);
}

// The row under the mouse in the window.
export function setCandidateHover(tokenId, hovered) {
  if (strength.has(tokenId)) draw(tokenId, hovered);
}

export function clearHighlights() {
  marks.clear();
  strength.clear();
}

Hooks.on("canvasTearDown", () => clearHighlights());
