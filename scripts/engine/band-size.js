import { MIN_BAND_SIZE } from "./band-split.js";

// How far the GM can go from the proposed sizes of the bands.
// proposed: the sizes are the proposed ones, creatures can only be swapped.
// upTo: any size up to the proposed one. free: any size.
export const BAND_SIZE_MODES = Object.freeze({ PROPOSED: "proposed", UP_TO: "upTo", FREE: "free" });

export function normalizeSizeMode(value) {
  return Object.values(BAND_SIZE_MODES).includes(value) ? value : BAND_SIZE_MODES.PROPOSED;
}

export function canAddBands(sizeMode) {
  return sizeMode === BAND_SIZE_MODES.UP_TO || sizeMode === BAND_SIZE_MODES.FREE;
}

// Says if a band of this size can be made. An empty band is fine when sizes are free: it is not created.
// "over" is not an error: the band is bigger than proposed, and the GM is warned.
export function checkBandSize({ sizeMode, actual, expected, maximum }) {
  if (sizeMode === BAND_SIZE_MODES.PROPOSED) return { ok: actual === expected, reason: actual === expected ? null : "count", over: false };
  if (actual === 0) return { ok: true, reason: null, over: false };
  if (actual < MIN_BAND_SIZE) return { ok: false, reason: "tooSmall", over: false };
  const over = actual > maximum;
  if (over && sizeMode === BAND_SIZE_MODES.UP_TO) return { ok: false, reason: "tooBig", over };
  return { ok: true, reason: null, over };
}
