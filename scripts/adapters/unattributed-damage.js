import { wrapMethod } from "../wrap.js";
import { buildCapture, kindFromCard } from "../engine/unattributed-damage.js";
import { currentUnattributedOptions } from "../unattributed-setting.js";
import { isMinionActor } from "../minion-flags.js";
import { fightOf, startedCombat } from "./combat-lookup.js";
import { promptHitDialog } from "../ui/hit-dialog.js";
import { MODULE_ID, debugLog, errorLog, infoLog } from "../log.js";

// Damage applied to several tokens arrives one token at a time: wait this long, then ask once for all of them.
export const BATCH_MS = 80;
// The same damage on the same token again within this time is a double click.
export const REPEAT_MS = 1500;

const HP_VALUE = "system.attributes.hp.value";
const HP_TEMP = "system.attributes.hp.temp";
const LAST_MESSAGES = 20;

// ---------------------------------------------------------------- hit point changes Minion! already looked at

const handled = new Map();

// dnd5e and Midi-QOL update the actor right after dnd5e.preApplyDamage: that update is not an edit by hand.
export function markHandled(actor) {
  clearTimeout(handled.get(actor.uuid));
  handled.set(actor.uuid, setTimeout(() => handled.delete(actor.uuid), 2000));
}

function takeHandled(actor) {
  if (!handled.has(actor.uuid)) return false;
  clearTimeout(handled.get(actor.uuid));
  handled.delete(actor.uuid);
  return true;
}

// ---------------------------------------------------------------- what the chat card says

// "Apply damage" in the right-click menu of a message: Midi-QOL 13 applies it without saying which message it was.
let menuMessage = null;

function originMessage(options) {
  return options?.originatingMessage ?? options?.origin ?? menuMessage;
}

export function wrapCardMenu() {
  return wrapMethod({
    target: "CONFIG.ChatMessage.documentClass.prototype.applyChatCardDamage",
    prototype: globalThis.CONFIG?.ChatMessage?.documentClass?.prototype,
    name: "applyChatCardDamage",
    build: original => function (...args) {
      const before = menuMessage;
      menuMessage = this;
      // dnd5e calls dnd5e.preApplyDamage before its first pause, so the message is needed only until this returns.
      try { return original.apply(this, args); } finally { menuMessage = before; }
    }
  });
}

export function originMessageUuid(options) {
  return originMessage(options)?.uuid ?? options?.midi?.minionBangMessage ?? options?.midi?.itemCardUuid ?? null;
}

function cardOf(message) {
  let activity = message?.getAssociatedActivity?.() ?? null;
  if (!activity) {
    // A damage roll can be a message of its own: the card it was rolled from knows the activity.
    const origin = message?.getOriginatingMessage?.();
    if (!origin || origin === message) return null;
    message = origin;
    activity = message.getAssociatedActivity?.() ?? null;
  }
  if (!activity) return null;
  const actor = message.getAssociatedActor?.() ?? activity.actor ?? null;
  const token = message.getAssociatedToken?.() ?? canvas.tokens?.placeables.find(t => t.actor && t.actor.uuid === actor?.uuid)?.document ?? null;
  const attackMode = message.system?.attackMode ?? message.flags?.dnd5e?.roll?.attackMode ?? null;
  const item = activity.item ?? message.getAssociatedItem?.() ?? null;
  const range = item?.system?.range ?? activity.range ?? {};
  return {
    messageUuid: message.uuid,
    userId: message.author?.id ?? null,
    activityType: activity.type ?? null,
    actionType: activity.type === "attack" ? activity.getActionType?.(attackMode) ?? activity.actionType ?? null : null,
    attackMode,
    itemName: item?.name ?? null,
    itemUuid: item?.uuid ?? null,
    reach: range.reach ?? null,
    rangeValue: range.value ?? null,
    rangeUnits: range.units ?? null,
    attackerTokenUuid: token?.uuid ?? null,
    attacker: token ? describeAttacker(token) : null
  };
}

function lastCardBy(actorUuid) {
  const messages = Array.from(game.messages?.contents ?? []).slice(-LAST_MESSAGES).reverse();
  for (const message of messages) {
    if (message.getAssociatedActor?.()?.uuid !== actorUuid) continue;
    const card = cardOf(message);
    if (card) return card;
  }
  return null;
}

function describeAttacker(token) {
  return { tokenUuid: token.uuid, name: token.actor?.name ?? token.name, type: token.actor?.type ?? null };
}

// The targets a card recorded. dnd5e 5 keeps actors, dnd5e 6 tokens and actors.
function recordedTargets(message) {
  const list = message?.system?.targets ?? message?.flags?.dnd5e?.targets ?? [];
  return Array.from(list).filter(Boolean);
}

function targetOnCard(message, { actor, tokenDocument }) {
  const mine = new Set([actor.uuid, tokenDocument?.uuid].filter(Boolean));
  const lookIn = [message, message?.getOriginatingMessage?.()];
  for (const source of lookIn) {
    const found = recordedTargets(source).find(target => [target.token, target.actor, target.uuid].some(uuid => mine.has(uuid)));
    if (found) return { found, all: recordedTargets(source) };
  }
  return null;
}

function tokenUuidsOf(targets) {
  const tokenOf = uuid => canvas.tokens?.placeables.find(token => token.actor?.uuid === uuid)?.document.uuid ?? null;
  return targets.map(target => target.token ?? tokenOf(target.uuid ?? target.actor)).filter(Boolean);
}

function savedOnCard(options, target) {
  if (options?.midi?.saved === true || target?.saved === true) return true;
  return Number.isFinite(options?.multiplier) && options.multiplier < 1;
}

// ---------------------------------------------------------------- who can have hit

// The characters of the fight, or of the scene when there is none. The card's attacker first, then whose turn it is.
export function possibleAttackers(preferredUuid, minionDocument = null) {
  const combat = startedCombat(minionDocument);
  const documents = combat
    ? Array.from(combat.combatants?.values?.() ?? []).map(combatant => combatant.token)
    : Array.from(canvas.tokens?.placeables ?? []).map(token => token.document);
  const preferred = preferredUuid ? fromUuidSync(preferredUuid) : null;
  const seen = new Set();
  const list = [];
  for (const token of [preferred, ...documents]) {
    if (!token?.actor || seen.has(token.uuid)) continue;
    if (token !== preferred && token.actor.type !== "character") continue;
    seen.add(token.uuid);
    list.push(describeAttacker(token));
  }
  const turnUuid = combat?.combatant?.token?.uuid;
  const selected = preferred ? preferred.uuid : list.some(entry => entry.tokenUuid === turnUuid) ? turnUuid : null;
  return { list, selected };
}

// ---------------------------------------------------------------- damage that reaches a minion

function inFight(tokenDocument) {
  return fightOf(tokenDocument)?.combat.started === true;
}

// Damage about to be applied to a minion with no attack behind it.
// "wait": blocked, the GM is asked. { capture, options }: Minion! knows enough. Null: leave it as it is.
export function interceptDamage({ actor, tokenDocument, amount, updates, options = {}, apply }) {
  const settings = currentUnattributedOptions();
  if (settings.action === "off" || !(amount > 0)) return null;
  if ((actor.system?.attributes?.hp?.value ?? 0) <= 0) return null;
  const message = originMessage(options);
  // Applied by hand, but to a target of the attack: nothing to ask.
  const targeted = message ? targetOnCard(message, { actor, tokenDocument }) : null;
  if (settings.moment === "combat" && !targeted && !inFight(tokenDocument)) return null;

  const sourceUuid = options.midi?.sourceActorUuid ?? null;
  const fromCard = Boolean(message || sourceUuid);
  if (fromCard ? !settings.chatCard : !settings.manualEdit) return null;

  const card = message ? cardOf(message) : sourceUuid ? lastCardBy(sourceUuid) : null;
  const kind = card ? kindFromCard({ ...card, saved: savedOnCard(options, targeted?.found) }) : null;
  const attackId = card?.messageUuid ?? message?.uuid ?? `${MODULE_ID}.${foundry.utils.randomID()}`;
  // Midi-QOL keeps these options on its damage card: its undo finds the attack again.
  if (options.midi && typeof options.midi === "object") options.midi.minionBangMessage = attackId;

  const known = kind === "other" || (kind !== null && (settings.action === "auto" || targeted !== null));
  if (known) {
    if (isRepeat({ actor, amount, source: attackId })) {
      debugLog(`${actor.name}: the same damage again right away, taken as a double click.`);
      return "wait";
    }
    debugLog(`${actor.name}: damage from a chat card${targeted ? " that targeted it" : ""}, taken as "${kind}" without asking.`);
    const targetUuids = [...new Set([tokenDocument?.uuid, ...tokenUuidsOf(targeted?.all ?? [])].filter(Boolean))];
    return simulatedHit({ kind, damage: amount, attacker: card.attacker, card, attackId, tokenDocument, targetUuids });
  }
  if (settings.action === "auto") return null;

  enqueue({
    actor, tokenDocument, amount, apply, card, attackId, options, source: message?.uuid ?? sourceUuid ?? "manual",
    kind: kind ?? settings.preselected,
    lost: { hp: actor.system.attributes.hp.value - (updates[HP_VALUE] ?? actor.system.attributes.hp.value), temp: (actor.system.attributes.hp.temp ?? 0) - (updates[HP_TEMP] ?? actor.system.attributes.hp.temp ?? 0) }
  });
  return "wait";
}

function simulatedHit({ kind, damage, attacker, card, attackId, tokenDocument, targetUuids }) {
  return {
    capture: buildCapture({ kind, damage, attacker, card, attackId, targetUuids }),
    options: { midi: { targetUuid: tokenDocument?.uuid ?? null, saved: kind === "savedSave" } }
  };
}

// ---------------------------------------------------------------- one window for all the minions hit together

let batch = [];
let batchTimer = null;
let windows = Promise.resolve();
const recent = new Map();

function isRepeat(entry) {
  const key = `${entry.actor.uuid}|${entry.source}|${entry.amount}`;
  const now = Date.now();
  for (const [other, at] of recent) if (now - at > REPEAT_MS) recent.delete(other);
  if (recent.has(key)) return true;
  recent.set(key, now);
  return false;
}

function enqueue(entry) {
  if (isRepeat(entry)) {
    debugLog(`${entry.actor.name}: the same damage again right away, taken as a double click.`);
    return;
  }
  batch.push(entry);
  clearTimeout(batchTimer);
  batchTimer = setTimeout(() => {
    const entries = batch;
    batch = [];
    for (const group of groupBySource(entries).values()) {
      windows = windows.then(() => resolveBatch(group)).catch(error => errorLog("The damage without an attack could not be resolved:", error));
    }
  }, BATCH_MS);
}

function groupBySource(entries) {
  const groups = new Map();
  for (const entry of entries) groups.set(entry.source, [...(groups.get(entry.source) ?? []), entry]);
  return groups;
}

async function resolveBatch(entries) {
  const { card } = entries[0];
  let list = [];
  let answer = null;
  infoLog(`Damage without an attack on ${entries.map(e => e.actor.name).join(", ")}: asking the GM.`);
  try {
    const found = possibleAttackers(card?.attackerTokenUuid, entries[0].tokenDocument);
    list = found.list;
    answer = await promptHitDialog({
      itemName: card?.itemName ?? null,
      attackers: list.map(attacker => ({ ...attacker, selected: attacker.tokenUuid === found.selected })),
      rows: entries.map((entry, index) => ({
        index, name: entry.tokenDocument?.name ?? entry.actor.name, img: entry.tokenDocument?.texture?.src ?? entry.actor.img, damage: entry.amount, kind: entry.kind
      }))
    });
  } catch (error) {
    // The damage was stopped to ask: without the window it goes on as if the GM had closed it.
    errorLog("The window for the damage could not be shown:", error);
    ui.notifications?.warn(game.i18n.localize("MINIONBANG.Unattributed.WindowFailed"));
  }
  const attacker = answer ? list.find(entry => entry.tokenUuid === answer.attacker) ?? null : null;
  const targetUuids = entries.map(entry => entry.tokenDocument?.uuid).filter(Boolean);
  const settings = currentUnattributedOptions();
  for (const [index, entry] of entries.entries()) {
    const row = answer?.rows[index];
    try {
      if (row) await applyHit(entry, { kind: row.kind, damage: row.damage, attacker, card, targetUuids });
      else if (settings.fallback === "other") await applyHit(entry, { kind: "other", damage: entry.amount, attacker: null, card: null, targetUuids });
      else await applyOrdinary(entry);
    } catch (error) {
      errorLog(`${entry.actor.name}: the damage could not be applied:`, error);
      ui.notifications?.error(game.i18n.format("MINIONBANG.Unattributed.Failed", { name: entry.actor.name }));
    }
  }
}

function ordinaryUpdates({ actor, lost }) {
  const { value, temp } = actor.system.attributes.hp;
  return { [HP_VALUE]: Math.max(0, value - Math.max(0, lost.hp)), [HP_TEMP]: Math.max(0, (temp ?? 0) - Math.max(0, lost.temp)) };
}

async function write(entry, updates) {
  await entry.actor.update(updates, { [MODULE_ID]: { simulated: true } });
  // The hook dnd5e calls after its own damage, which Minion! stopped: other modules listen to it.
  if (!entry.byHand) Hooks.callAll("dnd5e.applyDamage", entry.actor, entry.amount, entry.options);
}

async function applyHit(entry, { kind, damage, attacker, card, targetUuids }) {
  const { capture, options } = simulatedHit({ kind, damage, attacker, card, attackId: entry.attackId, tokenDocument: entry.tokenDocument, targetUuids });
  const updates = ordinaryUpdates(entry);
  if (entry.apply({ actor: entry.actor, capture, updates, options }) === false) return;
  await write(entry, updates);
}

async function applyOrdinary(entry) {
  debugLog(`${entry.actor.name}: the GM left the damage as it was.`);
  await write(entry, ordinaryUpdates(entry));
}

// ---------------------------------------------------------------- hit points edited by hand on a sheet

export function interceptHpEdit(actor, changes, options, apply) {
  const next = changes?.system?.attributes?.hp?.value;
  if (typeof next !== "number" || !isMinionActor(actor)) return;
  const known = takeHandled(actor);
  if (known || options?.[MODULE_ID]?.simulated || changes.flags?.[MODULE_ID]) return;
  const settings = currentUnattributedOptions();
  if (settings.action !== "ask" || !settings.manualEdit) return;
  const { value: now } = actor.system.attributes.hp;
  if (!(next < now) || now <= 0) return;
  const tokenDocument = actor.token ?? canvas.tokens?.placeables.find(t => t.actor?.uuid === actor.uuid)?.document ?? null;
  if (settings.moment === "combat" && !inFight(tokenDocument)) return;

  // Only the hit points wait for the answer: the rest of the edit goes through.
  delete changes.system.attributes.hp.value;
  enqueue({
    actor, tokenDocument, amount: now - next, apply, card: null, options: {}, source: "manual", byHand: true,
    attackId: `${MODULE_ID}.${foundry.utils.randomID()}`, kind: settings.preselected, lost: { hp: now - next, temp: 0 }
  });
}

export function registerHpEditWatch(apply) {
  Hooks.on("preUpdateActor", (actor, changes, options) => {
    try {
      interceptHpEdit(actor, changes, options, apply);
    } catch (error) {
      errorLog("The hit point edit could not be read:", error);
    }
  });
}
