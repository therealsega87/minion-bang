// Pure helpers for the overkill panel of Minion! 2.0: what the panel shows, without Foundry.

// Compass bearing from one point to another on the canvas, in degrees: 0 is up (north), 90 is right (east).
// Canvas y grows downwards. Returns null when the two points coincide or are not numbers.
export function bearingDegrees(from, to) {
  const dx = Number(to?.x) - Number(from?.x);
  const dy = Number(to?.y) - Number(from?.y);
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) return null;
  const degrees = Math.atan2(dx, -dy) * 180 / Math.PI;
  return Math.round((degrees + 360) % 360);
}

// The damage bar: how much of the damage went to the target and how much is overkill.
// Shares are whole numbers for CSS flex-grow; both are 0 when there is nothing to show.
export function damageSplit({ damage, excess }) {
  const total = Number(damage);
  const over = Number(excess);
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(over) || over <= 0 || over >= total) {
    return { target: 0, overkill: 0, show: false };
  }
  return { target: total - over, overkill: over, show: true };
}

// A, B, ... Z, AA, AB... Letters, because creatures and bands already have numbers in their names.
export function letterFor(index) {
  let text = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) text = String.fromCharCode(65 + ((n - 1) % 26)) + text;
  return text;
}

// Candidates in the order the panel lists them (proposed first, then the others), with a letter each.
// The same letter marks the candidate's token on the map.
export function letterCandidates(proposed = [], others = []) {
  return [...proposed, ...others].map((candidate, index) => ({ ...candidate, letter: letterFor(index) }));
}
