import { createMarkSet } from "./token-mark.js";

// The marks while the bands window is open: above those of the bands already in the combat.
const marks = createMarkSet();
let teardownRegistered = false;

export function clearBandRings() {
  marks.clear();
}

// entries: { id, color, label, single, selected, emphasis }
export function showBandRings(entries) {
  marks.clear();
  if (!teardownRegistered) {
    Hooks.on("canvasTearDown", () => marks.clear());
    teardownRegistered = true;
  }
  for (const { id, color, label = null, single = false, selected = false, emphasis = false } of entries) {
    marks.set(id, { color, label, selected, emphasis, alpha: single && !selected && !emphasis ? 0.7 : 1, order: 0.2 });
  }
}
