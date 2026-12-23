import { MODULE_ID, debugLog, errorLog } from "../log.js";
import { groupsActive } from "../groups-status.js";
import { bandMark } from "../engine/band-colors.js";
import { ringsToRestore } from "../engine/token-color-plan.js";
import { clearBandMarkers, showBandMarkers } from "../ui/band-markers.js";
import { isStanding } from "./standing.js";
import { COLOR_FLAG, readGroupFlag } from "./group-flags.js";

export const TOKEN_COLORS_DELAY_MS = 100;
export const RING_SAVED_FLAG = "ringOriginal";

let timer = null;

function isActiveGm() {
  return game.users?.activeGM?.isSelf === true;
}

// How each token of a band is marked, for the GM only: the players find out the bands by playing.
// { tokenId: { color, label, fallen } }.
export function desiredMarks() {
  const marks = {};
  if (!game.user?.isGM || !groupsActive()) return marks;
  for (const combat of game.combats ?? []) {
    for (const combatant of combat.combatants ?? []) {
      const color = readGroupFlag(combatant.group, COLOR_FLAG);
      if (!combatant.tokenId || typeof color !== "string") continue;
      marks[combatant.tokenId] = { color, label: bandMark(combatant.group.name), fallen: !isStanding(combatant) };
    }
  }
  return marks;
}

function scenesInUse() {
  const scenes = new Set();
  if (canvas.scene) scenes.add(canvas.scene);
  for (const combat of game.combats ?? []) {
    if (combat.scene) scenes.add(combat.scene);
  }
  return scenes;
}

// Until 1.8.0 the dynamic rings of the tokens took the colour of the band, written in the scene. Now every token has the
// same mark, drawn on the screen of the GM: the rings still coloured get their own colour back.
async function restoreRings(scene) {
  const restores = ringsToRestore(Array.from(scene.tokens ?? []).map(token => ({ id: token.id, saved: token.flags?.[MODULE_ID]?.[RING_SAVED_FLAG] })));
  if (restores.length === 0) return;
  await scene.updateEmbeddedDocuments("Token", restores.map(({ id, value }) => ({ _id: id, "ring.colors.ring": value, [`flags.${MODULE_ID}.-=${RING_SAVED_FLAG}`]: null })));
  debugLog(`Token rings: ${restores.length} back to their own colour on scene ${scene.id}.`);
}

export async function reconcileTokenColors() {
  if (canvas.scene) showBandMarkers(desiredMarks());
  else clearBandMarkers();
  if (!isActiveGm()) return;
  for (const scene of scenesInUse()) await restoreRings(scene);
}

export function scheduleTokenColors() {
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    reconcileTokenColors().catch(error => errorLog("Token colors failed:", error));
  }, TOKEN_COLORS_DELAY_MS);
}

export function registerTokenColors() {
  const names = [
    "createCombatant", "updateCombatant", "deleteCombatant",
    "createCombatantGroup", "updateCombatantGroup", "deleteCombatantGroup",
    "deleteCombat", "canvasReady"
  ];
  for (const name of names) Hooks.on(name, () => scheduleTokenColors());
  Hooks.on("canvasTearDown", () => clearBandMarkers());
  scheduleTokenColors();
}
