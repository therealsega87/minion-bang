import { fightOf, startedCombat } from "./adapters/combat-lookup.js";
import { debugLog, warnLog } from "./log.js";

// A hit outside the attacker's own turn may be an opportunity attack, which gives no overkill: the window says so.
export function possibleOpportunityAttack(attackerTokenDocument) {
  const { combat, combatant } = fightOf(attackerTokenDocument) ?? {};
  if (!combat?.started) return { ask: false, reason: "the attacker is not in a combat" };
  if (combat.combatant?.id !== combatant.id) return { ask: true, reason: "not the attacker's turn" };
  return { ask: false, reason: "attacker's own turn" };
}

export function killRecord(attackerTokenUuid, attackerName) {
  const combat = startedCombat(attackerTokenUuid ? fromUuidSync(attackerTokenUuid) : null);
  return {
    attackerTokenUuid: attackerTokenUuid ?? null,
    attackerName: attackerName ?? null,
    combatId: combat?.id ?? null,
    round: combat?.round ?? null,
    turn: combat?.turn ?? null
  };
}

function midiDefeatHandling() {
  const settings = globalThis.MidiQOL?.configSettings?.() ?? {};
  const deadStatus = !!settings.addDead && settings.addDead !== "none";
  return { deadStatus, defeated: deadStatus && settings.markNonPlayerDefeated === true };
}

export async function markDefeated(tokenDocument) {
  const actor = tokenDocument?.actor;
  if (!actor) return;
  const fight = fightOf(tokenDocument);
  const midi = midiDefeatHandling();
  // Midi-QOL marks only in the combat on the screen.
  if (fight?.combat !== game.combat) midi.defeated = false;
  const deadId = CONFIG.specialStatusEffects.DEFEATED;
  const combatant = fight?.combatant ?? null;
  let statusBy = "Midi-QOL";
  let defeatedBy = "Midi-QOL";

  try {
    if (!midi.deadStatus) {
      statusBy = "Minion!";
      if (!actor.statuses?.has(deadId)) await actor.toggleStatusEffect(deadId, { active: true, overlay: true });
    }
    if (!combatant) defeatedBy = null;
    else if (!midi.defeated) {
      defeatedBy = "Minion!";
      if (!combatant.defeated) await combatant.update({ defeated: true });
    }
    const defeatedText = defeatedBy ? `defeated mark by ${defeatedBy}` : "no combat";
    debugLog(`${tokenDocument.name}: Dead status by ${statusBy}, ${defeatedText}.`);
  } catch (err) {
    warnLog(`${tokenDocument.name}: could not be marked as defeated.`, err);
  }
}
