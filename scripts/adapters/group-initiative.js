import { computeGroupInitiative, describeGroupInitiative, INITIATIVE_MODES } from "../engine/group-initiative.js";
import { groupsActive } from "../groups-status.js";
import { chooseCaptain, lockDecision, replacementCaptain } from "../engine/band-captain.js";
import { CAPTAIN_FLAG, LOCK_FLAG, MODE_FLAG, TYPED_FLAG, readGroupFlag } from "./group-flags.js";
import { wrapMethod } from "../wrap.js";
import { MODULE_ID, debugLog, infoLog, warnLog, errorLog } from "../log.js";

const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/group-initiative-card.hbs`;
const VALID_MODES = new Set(Object.values(INITIATIVE_MODES));

const queues = new Map();
const busy = new Set();
const dirty = new Set();
const ownRolls = new Set();
const lastCards = new Map();
// Combatants whose initiative the GM is typing in the tracker, and the values typed that wait for their band.
const typing = new Set();
const typedValues = new Map();

function isActiveGm() {
  return game.users?.activeGM?.isSelf === true;
}

export function currentInitiativeMode() {
  let mode = INITIATIVE_MODES.CAPTAIN;
  try {
    mode = game.settings.get(MODULE_ID, "groupInitiativeMode");
  } catch {
    mode = INITIATIVE_MODES.CAPTAIN;
  }
  return VALID_MODES.has(mode) ? mode : INITIATIVE_MODES.CAPTAIN;
}

export function groupMode(group) {
  const chosen = readGroupFlag(group, MODE_FLAG);
  return VALID_MODES.has(chosen) ? chosen : currentInitiativeMode();
}

function isDefeated(member) {
  return member.defeated === true || member.isDefeated === true;
}

function memberInfo(member) {
  return { id: member.id, tokenId: member.tokenId, defeated: isDefeated(member) };
}

async function writeGroupInitiative(group, value) {
  if (group.initiative !== value) await group.update({ initiative: value });
  if (group.initiative !== value) await group.update({ initiative: value });
}

function ownRoll(member) {
  const value = member._source?.initiative;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

async function postSummaryCard(group, mode, members, rolls, result) {
  const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE_PATH, {
    title: game.i18n.format("MINIONBANG.GroupCard.Title", { group: group.name }),
    modeLabel: game.i18n.localize(`MINIONBANG.GroupMode.${mode}`),
    members: members.map((member, index) => ({ name: member.name, img: member.img, initiative: rolls[index] })),
    expression: describeGroupInitiative(mode, rolls),
    result,
    resultLabel: game.i18n.localize("MINIONBANG.GroupCard.Result")
  });
  await ChatMessage.create({
    content,
    whisper: ChatMessage.getWhisperRecipients("GM").map(user => user.id),
    flags: { [MODULE_ID]: { groupInitiative: group.id } }
  });
}

// The band can roll again.
export async function releaseInitiative(group) {
  typedValues.delete(group.id);
  for (const flag of [LOCK_FLAG, TYPED_FLAG]) {
    if (readGroupFlag(group, flag) !== undefined) await group.unsetFlag(MODULE_ID, flag);
  }
}

export async function resetGroupInitiatives(combat) {
  if (!game.user?.isGM || !groupsActive()) return;
  for (const group of Array.from(combat?.groups?.values?.() ?? [])) {
    await releaseInitiative(group);
    if (group.initiative !== null && group.initiative !== undefined) await group.update({ initiative: null });
    debugLog(`Group ${group.name}: initiative reset.`);
  }
}

function wrapDocumentMethod(documentName, name, build) {
  return wrapMethod({
    target: `CONFIG.${documentName}.documentClass.prototype.${name}`,
    prototype: globalThis.CONFIG?.[documentName]?.documentClass?.prototype,
    name,
    build
  });
}

function wrapCombatMethod(name, build) {
  return wrapDocumentMethod("Combat", name, build);
}

export function wrapResetAll() {
  return wrapCombatMethod("resetAll", original => async function (...args) {
    const result = await original.apply(this, args);
    try {
      await resetGroupInitiatives(this);
    } catch (error) {
      errorLog("The group initiative could not be reset:", error);
    }
    return result;
  });
}

export function captainsInsteadOfMembers(combat, ids) {
  const everyone = Array.from(combat?.combatants?.values?.() ?? combat?.combatants ?? []);
  const chosen = [];
  for (const id of ids) {
    let use = id;
    const groupId = everyone.find(combatant => combatant.id === id)?._source?.group;
    const group = groupId ? combat.groups?.get(groupId) : null;
    const captainToken = group ? readGroupFlag(group, CAPTAIN_FLAG) : undefined;
    if (group && captainToken !== undefined && groupMode(group) === INITIATIVE_MODES.CAPTAIN && readGroupFlag(group, LOCK_FLAG) === undefined) {
      const captain = chooseCaptain(Array.from(group.members ?? []).map(memberInfo), captainToken);
      if (captain) use = captain.id;
    }
    if (!chosen.includes(use)) chosen.push(use);
  }
  return chosen;
}

export function ownGroupingKey(combatant) {
  if (!groupsActive()) return null;
  const groupId = combatant?._source?.group;
  const group = groupId ? combatant.parent?.groups?.get(groupId) : null;
  if (!group || groupMode(group) === INITIATIVE_MODES.CAPTAIN) return null;
  return combatant.id;
}

export function wrapInitiativeGroupingKey() {
  return wrapDocumentMethod("Combatant", "getInitiativeGroupingKey", original => function (...args) {
    try {
      const own = ownGroupingKey(this);
      if (own) return own;
    } catch (error) {
      errorLog("The initiative grouping key could not be chosen:", error);
    }
    return original.apply(this, args);
  });
}

// The number Foundry reads in the field of the tracker: "12", "=12", "+2" or "-1". Null when it is no number.
export function typedNumber(raw, current) {
  const text = String(raw ?? "").trim();
  if (text === "") return null;
  const number = /^[+-]/.test(text) ? (current ?? 0) + parseInt(text, 10) : Number(text.replace(/^=/, ""));
  return Number.isFinite(number) ? number : null;
}

// The GM types an initiative in the combat tracker. Rolls and other modules do not pass here, nor does the window that
// configures a combatant.
export function wrapTypedInitiative() {
  return wrapMethod({
    target: "CONFIG.ui.combat.prototype._onUpdateInitiative",
    prototype: globalThis.CONFIG?.ui?.combat?.prototype,
    name: "_onUpdateInitiative",
    build: original => function (...args) {
      const id = args[0]?.target?.closest?.("[data-combatant-id]")?.dataset.combatantId;
      if (!id) return original.apply(this, args);
      const combatant = (this.viewed ?? game.combat)?.combatants?.get?.(id);
      const value = typedNumber(args[0].target.value, combatant?.initiative);
      typing.add(id);
      // Foundry sends nothing when the number is the one the combatant had rolled, even if its band shows another.
      const done = () => {
        if (!typing.delete(id) || value === null || !groupsActive()) return;
        const group = combatant?.parent?.groups?.get(combatant._source?.group);
        if (group) keepTyped(group, value).catch(error => errorLog("The typed initiative could not be kept:", error));
      };
      try {
        const result = original.apply(this, args);
        Promise.resolve(result).then(done, done);
        return result;
      } catch (error) {
        typing.delete(id);
        throw error;
      }
    }
  });
}

// The mark travels with the update: the GM who types may not be the one who looks after the bands.
export function markTyped(combatant, changes, options) {
  if (!typing.has(combatant.id) || changes?.initiative === undefined || !options || typeof options !== "object") return;
  options[MODULE_ID] = { ...(options[MODULE_ID] ?? {}), typedInitiative: true };
}

async function keepTyped(group, value) {
  await group.setFlag(MODULE_ID, LOCK_FLAG, value);
  await group.setFlag(MODULE_ID, TYPED_FLAG, true);
  await writeGroupInitiative(group, value);
  infoLog(`Group ${group.name}: initiative ${value}, typed by the GM.`);
}

export function wrapRollInitiative() {
  return wrapCombatMethod("rollInitiative", original => function (ids, ...rest) {
    if (game.user?.isGM && groupsActive() && ids !== undefined && ids !== null) {
      try {
        ids = captainsInsteadOfMembers(this, [].concat(ids));
      } catch (error) {
        errorLog("The captain could not be chosen for the roll:", error);
      }
    }
    return original.call(this, ids, ...rest);
  });
}

async function completeCaptainGroup(combat, group) {
  const captainToken = readGroupFlag(group, CAPTAIN_FLAG);
  if (captainToken === undefined) return;
  const members = Array.from(group.members ?? []);
  if (members.length === 0) return;

  const locked = readGroupFlag(group, LOCK_FLAG);
  const anyRolled = members.some(member => ownRoll(member) !== null);
  if (!anyRolled) {
    if (locked !== undefined) await group.unsetFlag(MODULE_ID, LOCK_FLAG);
    return;
  }

  const decision = lockDecision(locked, group.initiative);
  if (decision === "keep") return;
  if (decision === "restore") {
    await group.update({ initiative: locked });
    debugLog(`Group ${group.name}: initiative kept at ${locked}.`);
    return;
  }

  const chosen = chooseCaptain(members.map(memberInfo), captainToken);
  if (!chosen) return;
  const captain = members.find(member => member.id === chosen.id);
  let roll = ownRoll(captain);
  if (roll === null) {
    ownRolls.add(group.id);
    try {
      await combat.rollInitiative([captain.id]);
    } finally {
      ownRolls.delete(group.id);
    }
    roll = ownRoll(captain);
  }
  if (roll === null) {
    warnLog(`Group ${group.name}: the captain has not rolled initiative, the group value was not set.`);
    ui.notifications.warn(game.i18n.format("MINIONBANG.GroupInitiative.Incomplete", { group: group.name }));
    return;
  }

  await writeGroupInitiative(group, roll);
  await group.setFlag(MODULE_ID, LOCK_FLAG, roll);
  infoLog(`Group ${group.name} (captain ${captain.name}): initiative ${roll}.`);
}

async function completeGroup(combat, groupId) {
  if (!isActiveGm() || !groupsActive()) return;

  const group = combat.groups?.get(groupId);
  if (!group) return;
  if (typedValues.has(groupId)) {
    const value = typedValues.get(groupId);
    typedValues.delete(groupId);
    if (value !== null) {
      await keepTyped(group, value);
      return;
    }
    // The GM emptied the field: the band goes back to its rolls.
    await releaseInitiative(group);
  }
  if (readGroupFlag(group, TYPED_FLAG) === true) {
    const value = readGroupFlag(group, LOCK_FLAG);
    if (lockDecision(value, group.initiative) === "restore") await writeGroupInitiative(group, value);
    return;
  }
  const mode = groupMode(group);
  if (mode === INITIATIVE_MODES.CAPTAIN) {
    await completeCaptainGroup(combat, group);
    return;
  }
  let members = Array.from(group.members ?? []);
  if (members.length === 0) return;

  const missing = members.filter(member => ownRoll(member) === null);
  if (missing.length > 0) {
    ownRolls.add(groupId);
    try {
      await combat.rollInitiative(missing.map(member => member.id));
    } finally {
      ownRolls.delete(groupId);
    }
    members = Array.from(group.members ?? []);
  }

  const rolls = members.map(ownRoll);
  if (rolls.some(roll => roll === null)) {
    warnLog(`Group ${group.name}: not every member has rolled initiative, the group value was not calculated.`);
    ui.notifications.warn(game.i18n.format("MINIONBANG.GroupInitiative.Incomplete", { group: group.name }));
    return;
  }

  const result = computeGroupInitiative(mode, rolls);
  const changed = group.initiative !== result;
  await writeGroupInitiative(group, result);

  if (missing.length > 0 || changed) infoLog(`Group ${group.name} (${mode}): ${describeGroupInitiative(mode, rolls)}.`);
  const cardKey = JSON.stringify([mode, rolls, result]);
  if (missing.length > 0 || (changed && lastCards.get(groupId) !== cardKey)) {
    lastCards.set(groupId, cardKey);
    await postSummaryCard(group, mode, members, rolls, result);
  }
}

async function processGroup(combat, groupId) {
  if (busy.has(groupId)) {
    dirty.add(groupId);
    return;
  }
  busy.add(groupId);
  try {
    do {
      dirty.delete(groupId);
      await completeGroup(combat, groupId);
    } while (dirty.has(groupId));
  } catch (error) {
    errorLog("Group initiative failed:", error);
    const name = combat.groups?.get(groupId)?.name ?? groupId;
    ui.notifications.warn(game.i18n.format("MINIONBANG.GroupInitiative.Failed", { group: name }));
  } finally {
    busy.delete(groupId);
    dirty.delete(groupId);
  }
}

export function scheduleGroupInitiative(combat, groupId) {
  if (!combat || !groupId) return;
  if (busy.has(groupId)) {
    dirty.add(groupId);
    return;
  }
  const previous = queues.get(groupId) ?? Promise.resolve();
  const next = previous.then(() => processGroup(combat, groupId));
  queues.set(groupId, next);
  return next;
}

// For a band made after some of its members had already rolled.
export async function completeLateGroup(combat, groupId) {
  const group = combat?.groups?.get?.(groupId);
  if (!group) return false;
  const rolls = Array.from(group.members ?? []).map(ownRoll).filter(roll => roll !== null);
  if (rolls.length === 0 || Number.isFinite(group._source?.initiative ?? group.initiative)) return false;
  if (groupMode(group) === INITIATIVE_MODES.CAPTAIN && readGroupFlag(group, CAPTAIN_FLAG) === undefined) await writeGroupInitiative(group, rolls[0]);
  else await scheduleGroupInitiative(combat, groupId);
  debugLog(`Group ${group.name}: initiative rolled before the band was made, now set.`);
  return true;
}

async function passCaptaincy(combatant) {
  if (!isActiveGm() || !groupsActive()) return;
  const combat = combatant.parent;
  const groupId = combatant._source?.group;
  const group = groupId ? combat?.groups?.get(groupId) : null;
  if (!group) return;
  const captainToken = readGroupFlag(group, CAPTAIN_FLAG);
  if (captainToken === undefined || captainToken !== combatant.tokenId) return;
  const next = replacementCaptain(Array.from(group.members ?? []).map(memberInfo), combatant.id);
  if (!next) {
    infoLog(`Group ${group.name}: the captain is out and no member is left to replace the captain.`);
    return;
  }
  await group.setFlag(MODULE_ID, CAPTAIN_FLAG, next.tokenId);
  const name = Array.from(group.members ?? []).find(member => member.id === next.id)?.name ?? next.id;
  infoLog(`Group ${group.name}: the captain is out, the new captain is ${name}.`);
}

function passCaptaincySafely(combatant) {
  passCaptaincy(combatant).catch(error => errorLog("The captain could not be replaced:", error));
}

export function registerGroupInitiative() {
  wrapResetAll();
  wrapRollInitiative();
  wrapTypedInitiative();
  Hooks.on("preUpdateCombatant", markTyped);
  Hooks.on("deleteCombatant", combatant => passCaptaincySafely(combatant));
  Hooks.on("updateCombatant", (combatant, changes, options) => {
    if (changes?.defeated === true) passCaptaincySafely(combatant);
    if (changes?.initiative === undefined) return;
    const groupId = combatant._source?.group;
    const byHand = options?.[MODULE_ID]?.typedInitiative === true;
    if (byHand) typing.delete(combatant.id);
    if (!groupId) return;
    if (changes.initiative === null && !(byHand && readGroupFlag(combatant.parent?.groups?.get(groupId), TYPED_FLAG) === true)) return;
    if (byHand) {
      // Only the active GM uses it: kept elsewhere, it would come back if that GM became the active one.
      if (groupsActive() && isActiveGm()) typedValues.set(groupId, changes.initiative);
    } else if (ownRolls.has(groupId)) return;
    scheduleGroupInitiative(combatant.parent, groupId);
  });
  Hooks.on("updateCombatantGroup", (group, changes) => {
    if (changes?.initiative === undefined) return;
    if (changes.initiative === null && !Array.from(group.members ?? []).some(member => ownRoll(member) !== null)) return;
    scheduleGroupInitiative(group.parent, group.id);
  });
}
