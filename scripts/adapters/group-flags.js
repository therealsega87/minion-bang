import { MODULE_ID } from "../log.js";

export const ALONE_FLAG = "alone";
export const COLOR_FLAG = "color";
export const MODE_FLAG = "mode";
export const CAPTAIN_FLAG = "captain";
// Sizes chosen by the GM: newcomers are not added to this band.
export const BY_HAND_FLAG = "byHand";
export const LOCK_FLAG = "lockedInitiative";
// The GM typed the initiative of the band: it stays until the field is emptied, the band is rolled again
// from its menu, or the initiative is reset. Other rolls do not change it.
export const TYPED_FLAG = "typedInitiative";

export function readGroupFlag(group, key) {
  return group?.getFlag?.(MODULE_ID, key) ?? group?.flags?.[MODULE_ID]?.[key];
}

export function isMarkedAlone(combatant) {
  return readGroupFlag(combatant, ALONE_FLAG) === true;
}
