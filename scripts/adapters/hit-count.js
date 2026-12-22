import { MODULE_ID, debugLog, warnLog } from "../log.js";
import { isMinionActor } from "../minion-flags.js";

// The hits a minion has taken, when the rules want more than one: one attack id each, so an undo takes off the
// right one.
export const HITS_FLAG = "hits";
export const HITS_PATH = `flags.${MODULE_ID}.${HITS_FLAG}`;

export function hitsOf(actor) {
  const hits = actor?.flags?.[MODULE_ID]?.[HITS_FLAG];
  return Array.isArray(hits) ? hits : [];
}

export function withoutHit(actor, attackId) {
  const hits = [...hitsOf(actor)];
  const index = hits.lastIndexOf(attackId);
  if (index >= 0) hits.splice(index, 1);
  return hits;
}

export async function clearHits(combat) {
  for (const combatant of Array.from(combat?.combatants?.values?.() ?? [])) {
    const actor = combatant.actor;
    if (!isMinionActor(actor) || hitsOf(actor).length === 0) continue;
    try {
      await actor.update({ [HITS_PATH]: [] });
    } catch (error) {
      warnLog(`${actor.name}: the hits taken could not be cleared.`, error);
    }
  }
}

export function registerHitCountReset() {
  Hooks.on("deleteCombat", combat => {
    if (game.users?.activeGM?.isSelf !== true) return;
    clearHits(combat).then(() => debugLog("Hits taken by the minions cleared at the end of the combat."));
  });
}
