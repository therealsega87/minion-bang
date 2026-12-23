import { wrapMethod } from "../wrap.js";
import { GROUP_SAVE_MODES, openRoll, rollLimit, stableText } from "../engine/group-saves.js";
import { groupsActive } from "../groups-status.js";
import { isMinionActor, statBlockKey } from "../minion-flags.js";
import { bandOf } from "./band-lookup.js";
import { MODULE_ID, debugLog, errorLog, infoLog, warnLog } from "../log.js";

// Midi-QOL asks each target for its save through this method of its Workflow class, and uses the promise it
// returns. There is no hook that can hand a target somebody else's roll, so the method is wrapped.
const MIDI_STEP = "queueTargetSaveRoll";

let stepWrapped = false;

export function groupSavesMode() {
  let mode = GROUP_SAVE_MODES.OFF;
  try {
    mode = game.settings.get(MODULE_ID, "groupSavesMode");
  } catch {
    mode = GROUP_SAVE_MODES.OFF;
  }
  return Object.values(GROUP_SAVE_MODES).includes(mode) ? mode : GROUP_SAVE_MODES.OFF;
}

// With Midi-QOL's automatic saves off, nobody rolls through Midi-QOL and there is nothing to share.
function midiChecksSaves() {
  try {
    return (game.settings.get("midi-qol", "ConfigSettings")?.autoCheckSaves ?? "none") !== "none";
  } catch {
    return false;
  }
}

export function describeGroupSavesStatus() {
  const mode = groupSavesMode();
  if (mode === GROUP_SAVE_MODES.OFF) return "off";
  if (!stepWrapped) return `${mode}, not working: Midi-QOL's save step was not found`;
  if (!groupsActive()) return `${mode}, waiting for shared turns and bands`;
  if (!midiChecksSaves()) return `${mode}, waiting for Midi-QOL's automatic saves`;
  return mode;
}

function tokenDocumentOf(target) {
  return target?.documentName === "Token" ? target : target?.document ?? null;
}

function trackerState(tracker) {
  if (!tracker) return null;
  const { willFail, willSucceed, minValue, maxValue } = tracker.modifiers ?? {};
  // minValue and maxValue can be infinite, which JSON would turn into null.
  return { mode: tracker.advantageMode, willFail, willSucceed, min: String(minValue), max: String(maxValue) };
}

// What a dnd5e roll field does to the roll. How many sources give the advantage makes no difference, and a field
// that was never touched is the same as an empty one.
function rollField(field) {
  const { bonus, min, max, mode, fail, success } = field ?? {};
  return { bonus: bonus || null, min: min ?? null, max: max ?? null, mode: mode ?? 0, fail: fail || null, success: success || null };
}

function saveRules(actor) {
  const rules = [];
  for (const category of ["save", "d20"]) {
    for (const [type, changes] of actor.appliedRules?.get?.(category) ?? []) {
      for (const change of changes) rules.push(stableText([category, type, change.value]));
    }
  }
  return rules.sort();
}

// Everything that can make this creature's save differ from that of another one of its band. Two creatures
// share a roll only when all of it is the same.
export function saveCircumstances(actor, details) {
  const abilities = details.rollAbilities ?? [];
  const system = actor.system ?? {};
  return {
    advantage: details.advantage === true,
    disadvantage: details.disadvantage === true,
    tracker: trackerState(details.modifierTracker),
    choices: abilities.map(id => trackerState(details.advantageByChoice?.[id]?.tracker)),
    dc: details.rollDC ?? null,
    friendly: details.isFriendly === true,
    cover: abilities.includes("dex") ? details.saveCover ?? system.attributes?.ac?.cover ?? 0 : 0,
    abilities: abilities.map(id => {
      const { mod, save } = system.abilities?.[id] ?? {};
      return { id, mod, value: save?.value, roll: rollField(save?.roll) };
    }),
    everySave: rollField(system.rolls?.ability?.save),
    // Before dnd5e 6 a bonus such as Bless is kept here, as a formula.
    bonuses: system.rolls ? null : [system.bonuses?.abilities?.save ?? "", ...abilities.map(id => system.abilities?.[id]?.bonuses?.save ?? "")],
    rules: saveRules(actor),
    reductions: actor.conditionRollReductions ?? {},
    optionalBonuses: actor.flags?.["midi-qol"]?.optional ?? {}
  };
}

function sharingFor(options) {
  const limit = rollLimit(groupSavesMode());
  if (limit === 0 || !groupsActive()) return null;

  const { target, saveDetails, moduleRequests, displayOptions } = options ?? {};
  if (!saveDetails || !moduleRequests || displayOptions?.simulate) return null;
  if (saveDetails.rollType !== "save" || saveDetails.isConcentrationCheck) return null;

  const token = tokenDocumentOf(target);
  const actor = token?.actor;
  if (!isMinionActor(actor)) return null;
  if (!((actor.system?.attributes?.hp?.value ?? 0) > 0)) return null;
  const band = bandOf(token);
  if (!band) return null;

  const circumstances = stableText(saveCircumstances(actor, saveDetails));
  return { limit, band, name: token.name, circumstances, key: stableText([band.id, statBlockKey(actor), circumstances]) };
}

// Midi-QOL writes the target's own data on the roll, so every creature needs its own copy.
export function copyRolls(result) {
  if (Array.isArray(result)) return result.map(copyRolls);
  return result instanceof Roll ? Roll.fromJSON(JSON.stringify(result)) : result;
}

// Open rolls of each round of saves. Midi-QOL makes a new moduleRequests object every time it checks the saves.
const rollsByRequest = new WeakMap();

function queueSave(original, workflow, options, rest) {
  const rollOwn = () => original.call(workflow, options, ...rest);
  let sharing = null;
  try {
    sharing = sharingFor(options);
  } catch (error) {
    errorLog("The shared saving throw could not be prepared, the creature rolls its own:", error);
  }
  if (!sharing) return rollOwn();

  const { limit, band, name, key, circumstances } = sharing;
  let rolls = rollsByRequest.get(options.moduleRequests);
  if (!rolls) rollsByRequest.set(options.moduleRequests, rolls = new Map());

  const open = openRoll(rolls, key, limit);
  if (open) {
    open.members.push(name);
    debugLog(`Saving throw of ${band.name}: ${name} uses the roll of ${open.members[0]} (${open.members.length} creatures).`);
    return { promise: open.promise.then(copyRolls), requestCard: undefined };
  }

  const queued = rollOwn();
  if (queued?.promise) {
    rolls.set(key, { promise: queued.promise, members: [name] });
    debugLog(`Saving throw of ${band.name}: ${name} rolls. Circumstances: ${circumstances}`);
  }
  return queued;
}

export function wrapMidiSaveStep() {
  const prototype = globalThis.MidiQOL?.Workflow?.prototype;
  const original = prototype?.[MIDI_STEP];
  if (typeof original !== "function") {
    stepWrapped = false;
    return false;
  }
  // MIXED: a minion that shares the roll of its band does not call Midi-QOL's step.
  wrapMethod({
    target: `MidiQOL.Workflow.prototype.${MIDI_STEP}`,
    prototype,
    name: MIDI_STEP,
    type: "MIXED",
    build: step => function (options, ...rest) {
      return queueSave(step, this, options, rest);
    }
  });
  stepWrapped = true;
  return true;
}

export function announceGroupSaves() {
  if (groupSavesMode() === GROUP_SAVE_MODES.OFF) return;
  infoLog(`Group saving throws: ${describeGroupSavesStatus()}.`);
  if (!game.user?.isGM) return;
  if (!stepWrapped) {
    warnLog("Group saving throws are on, but this Midi-QOL version has no save step to share: every minion rolls its own.");
    ui.notifications.warn(game.i18n.localize("MINIONBANG.GroupSaves.Unavailable"), { permanent: true });
  } else if (!groupsActive()) {
    ui.notifications.warn(game.i18n.localize("MINIONBANG.GroupSaves.NeedsBands"));
  } else if (!midiChecksSaves()) {
    ui.notifications.warn(game.i18n.localize("MINIONBANG.GroupSaves.NeedsMidiSaves"));
  }
}

export function registerGroupSaves() {
  wrapMidiSaveStep();
  announceGroupSaves();
}
