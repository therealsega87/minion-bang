import { drawTokenRing } from "./token-ring.js";

// Overkill candidates on the map: red rings, strong for the chosen ones and weak for the others,
// each with the number of its row in the overkill panel.
const RING_COLOR = 0xff3b30;
const STRONG = { width: 4, alpha: 0.9 };
const WEAK = { width: 2, alpha: 0.3 };
const HOVER = { width: 8, alpha: 1 };

const activeRings = new Map();
const strength = new Map();
let labels = new Map();

function drawRing(token, style) {
  return drawTokenRing(token, RING_COLOR, style, labels.get(token.id) ?? null);
}

function replaceRing(tokenId, style) {
  const existing = activeRings.get(tokenId);
  if (existing) {
    if (!existing.destroyed) existing.destroy({ children: true });
    activeRings.delete(tokenId);
  }
  const token = canvas.tokens?.get(tokenId);
  if (!token || token.destroyed) return;
  activeRings.set(tokenId, drawRing(token, style));
}

export function highlightCandidates(strongIds, weakIds, candidateLabels = null) {
  clearHighlights();
  if (candidateLabels) labels = new Map(candidateLabels);
  for (const id of strongIds) {
    const token = canvas.tokens?.get(id);
    if (!token) continue;
    strength.set(id, true);
    activeRings.set(id, drawRing(token, STRONG));
  }
  for (const id of weakIds) {
    if (activeRings.has(id)) continue;
    const token = canvas.tokens?.get(id);
    if (!token) continue;
    strength.set(id, false);
    activeRings.set(id, drawRing(token, WEAK));
  }
}

export function setCandidateStrength(tokenId, strong) {
  strength.set(tokenId, strong);
  replaceRing(tokenId, strong ? STRONG : WEAK);
}

// The row under the mouse in the panel: its token gets a thicker ring until the mouse leaves.
export function setCandidateHover(tokenId, hovered) {
  if (!strength.has(tokenId)) return;
  replaceRing(tokenId, hovered ? HOVER : (strength.get(tokenId) ? STRONG : WEAK));
}

export function clearHighlights() {
  for (const graphics of activeRings.values()) {
    if (!graphics.destroyed) graphics.destroy({ children: true });
  }
  activeRings.clear();
  strength.clear();
}

Hooks.on("canvasTearDown", () => clearHighlights());
