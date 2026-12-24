import { groupsActive } from "../groups-status.js";
import { debugLog, errorLog } from "../log.js";
import { bandSize, isBeingFilled } from "./create-groups.js";
import { COLOR_FLAG, readGroupFlag } from "./group-flags.js";

// Long enough for another GM who is making a band to put its members in.
export const EMPTY_BANDS_DELAY_MS = 2000;

const timers = new Map();

// A band nobody is in keeps its number and its colour busy. Only the bands made or coloured by Minion! have a colour:
// the other groups are left alone.
export async function removeEmptyBands(combat) {
  if (!combat || !game.combats?.has(combat.id)) return 0;
  if (game.users?.activeGM?.isSelf !== true || !groupsActive()) return 0;
  const empty = Array.from(combat.groups?.values?.() ?? [])
    .filter(group => readGroupFlag(group, COLOR_FLAG) !== undefined && !isBeingFilled(group.id) && bandSize(combat, group.id) === 0)
    .map(group => group.id);
  if (empty.length === 0) return 0;
  await combat.deleteEmbeddedDocuments("CombatantGroup", empty);
  debugLog(`Empty bands removed: ${empty.length}.`);
  return empty.length;
}

function schedule(combat) {
  if (!combat) return;
  clearTimeout(timers.get(combat.id));
  timers.set(combat.id, setTimeout(() => {
    timers.delete(combat.id);
    removeEmptyBands(combat).catch(error => errorLog("The empty bands could not be removed:", error));
  }, EMPTY_BANDS_DELAY_MS));
}

export function registerEmptyBands() {
  Hooks.on("deleteCombatant", combatant => schedule(combatant.parent));
  Hooks.on("updateCombatant", (combatant, changes) => {
    if (changes?.group !== undefined) schedule(combatant.parent);
  });
  for (const combat of game.combats ?? []) schedule(combat);
}
