import { MODULE_ID, debugLog, warnLog, escapeHtml } from "../log.js";
import { fightOf } from "./combat-lookup.js";
import { DEATH_FLAG } from "./minion-kill-hook.js";
import { HITS_PATH, hitsOf, withoutHit } from "./hit-count.js";

export const OVERKILL_FLAG = "overkill";

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function removeDead(actor) {
  const dead = CONFIG.specialStatusEffects.DEFEATED;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (!actor.statuses?.has(dead)) return;
    try {
      await actor.toggleStatusEffect(dead, { active: false });
      return;
    } catch (error) {
      debugLog(`${actor.name}: the Dead status was already being removed (${error.message}).`);
      if (actor.statuses?.has(dead)) await pause(250);
    }
  }
}

export const MIDI_GRACE_MS = 1000;

function midiRemovesDead() {
  const settings = globalThis.MidiQOL?.configSettings?.() ?? {};
  return Boolean(settings.addDead) && settings.addDead !== "none";
}

async function standUpOne(tokenDocument, midiHandled) {
  const actor = tokenDocument?.actor;
  if (!actor) return;
  if (midiHandled && actor.statuses?.has(CONFIG.specialStatusEffects.DEFEATED)) {
    debugLog(`${tokenDocument.name}: Midi-QOL left the Dead status, Minion! removes it.`);
  }
  await removeDead(actor);
  const combatant = fightOf(tokenDocument)?.combatant;
  if (!combatant?.defeated) return;
  try {
    await combatant.update({ defeated: false });
  } catch (error) {
    debugLog(`${tokenDocument.name}: the defeated mark was already being removed (${error.message}).`);
  }
}

export async function standUp(tokenDocuments) {
  const midiHandled = midiRemovesDead();
  if (midiHandled) await pause(MIDI_GRACE_MS);
  for (const tokenDocument of tokenDocuments) await standUpOne(tokenDocument, midiHandled);
}

export async function recordOverkill(hitTokenUuid, record) {
  const actor = hitTokenUuid ? fromUuidSync(hitTokenUuid)?.actor : null;
  if (!actor || !record.attackId || record.victims.length === 0) return;
  await actor.setFlag(MODULE_ID, OVERKILL_FLAG, record);
  debugLog(`${actor.name}: overkill remembered for undo (${record.victims.length} minions).`);
}

export async function undoOverkill(hitDocument, hitActor, attackId) {
  const record = hitActor.getFlag?.(MODULE_ID, OVERKILL_FLAG);
  if (!record || !attackId || record.attackId !== attackId) {
    await standUp([hitDocument]);
    return 0;
  }
  const raised = [];
  const failed = [];
  for (const victim of record.victims ?? []) {
    const document = fromUuidSync(victim.tokenUuid);
    const actor = document?.actor;
    if (!actor) continue;
    if (victim.hitOnly) {
      try {
        if (hitsOf(actor).includes(attackId)) await actor.update({ [HITS_PATH]: withoutHit(actor, attackId) });
      } catch (error) {
        warnLog(`${document.name}: the hit could not be taken off after the undo:`, error);
        failed.push(document.name);
      }
      continue;
    }
    if ((actor.system?.attributes?.hp?.value ?? 0) > 0) continue;
    if (actor.getFlag(MODULE_ID, DEATH_FLAG) !== victim.deathId) {
      debugLog(`${document.name}: killed again since the overkill, left down.`);
      continue;
    }
    try {
      await actor.update({
        "system.attributes.hp.value": victim.hp,
        "system.attributes.hp.temp": victim.temp ?? 0,
        ...(hitsOf(actor).length > 0 ? { [HITS_PATH]: withoutHit(actor, attackId) } : {})
      });
    } catch (error) {
      warnLog(`${document.name} could not stand up again after the undo:`, error);
      failed.push(document.name);
      continue;
    }
    raised.push(document);
  }
  if (failed.length > 0) ui.notifications?.error(game.i18n.format("MINIONBANG.Notify.UndoFailed", { names: failed.join(", ") }));
  debugLog(`Overkill undone: ${raised.length} minions stand up again.`);
  try {
    await hitActor.unsetFlag(MODULE_ID, OVERKILL_FLAG);
    if (raised.length > 0) {
      const text = game.i18n.format("MINIONBANG.Chat.OverkillUndone", { attacker: escapeHtml(record.attackerName ?? ""), count: raised.length });
      await ChatMessage.create({ content: `<p>${text}</p>`, whisper: ChatMessage.getWhisperRecipients("GM").map(user => user.id) });
    }
  } catch (error) {
    warnLog("The undo could not be told in the chat:", error);
  }
  await standUp([hitDocument, ...raised]);
  return raised.length;
}
