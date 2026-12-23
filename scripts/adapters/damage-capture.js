import { currentRules } from "../minion-rules-setting.js";

const NON_DAMAGE_TYPES = new Set(["healing", "temphp"]);
const PASSES = ["default", "other", "bonus"];

// The attacks and spells under way on each target, the newest last: { attack, workflow }. Two can overlap, while one of them
// waits for a saving throw or a reaction.
const usesByTarget = new Map();

function singleDamageCalculation() {
  return globalThis.MidiQOL?.configSettings?.()?.singleDamageCalculation === true;
}

function attachPayload(options, payload) {
  options.minionBang = payload;
  if (options.midi && typeof options.midi === "object") options.midi.minionBang = payload;
}

const passesByTarget = new Map();

// Midi-QOL leaves one of these in the options when it calculates the damage of an attack or of a spell. applyTokenDamage,
// which macros call, never does: its only calculation is complete, and belongs to no attack, even in the middle of one.
function belongsToAttack(midi) {
  return Object.hasOwn(midi, "challengeModeAR") || midi.applyDamage === true || Boolean(midi.itemCardUuid);
}

function emptyPayload(attack) {
  return { damage: { default: 0, other: 0, bonus: 0 }, healing: 0, tempHp: 0, attack };
}

function addPass(payload, name, damages, options, multiplier = 1) {
  payload.damage[name] = sumDamage(damages, options, currentRules(), multiplier);
  payload.healing += sumOfType(damages, "healing");
  payload.tempHp += sumOfType(damages, "temphp");
}

// An attack that ended without damage must not explain the next damage of the same minion. Midi-QOL says that an attack
// has ended late, when the next one on the same minion may have started: only the data of this one go.
function forgetAttack(workflow) {
  for (const token of workflow?.targets ?? []) {
    const uuid = tokenUuid(token);
    const use = usesByTarget.get(uuid)?.find(entry => entry.workflow === workflow);
    if (use) dropUse(uuid, use);
  }
}

function dropUse(uuid, use) {
  const left = (usesByTarget.get(uuid) ?? []).filter(entry => entry !== use);
  if (left.length > 0) usesByTarget.set(uuid, left);
  else usesByTarget.delete(uuid);
  if (use && passesByTarget.get(uuid)?.use === use) passesByTarget.delete(uuid);
}

// The use this damage comes from. Midi-QOL 14.7 names its card; before, only who made it and with what kind of item.
function useOf(midi) {
  let found = usesByTarget.get(midi.targetUuid) ?? [];
  if (midi.itemCardUuid) return found.findLast(({ workflow }) => workflow.itemCardUuid === midi.itemCardUuid) ?? null;
  for (const same of [
    ({ workflow }) => workflow.actor?.uuid === midi.sourceActorUuid,
    ({ workflow }) => workflow.item?.type === midi.itemType,
    ({ attack }) => attack.hasSavingThrow === (midi.saved === true)
  ]) {
    const closer = found.filter(same);
    if (closer.length > 0) found = closer;
  }
  return found.at(-1) ?? null;
}

// Midi-QOL 14.7 hands out canvas Tokens in its token sets and workflow.token; from 14.8 they are
// TokenDocuments, and from 14.9 a TokenDocument no longer has a `document` shim. Accept both.
function tokenUuid(token) {
  if (!token) return null;
  if (token.documentName === "Token") return token.uuid ?? null;
  return token.document?.uuid ?? null;
}

function buildAttackDetails(workflow) {
  const activity = workflow?.activity;
  const attackMode = workflow?.attackMode ?? null;
  const range = workflow?.item?.system?.range ?? activity?.range ?? {};
  return {
    itemName: workflow?.item?.name ?? "unknown item",
    attackId: workflow?.itemCardUuid ?? null,
    // Midi-QOL runs the attack on the client of whoever rolled it.
    userId: game.user?.id ?? null,
    itemUuid: workflow?.item?.uuid ?? null,
    activityType: activity?.type ?? null,
    attackMode,
    actionType: activity?.getActionType?.(attackMode) ?? activity?.actionType ?? null,
    hasAttackRoll: activity?.type === "attack",
    hasSavingThrow: activity?.type === "save",
    reach: range.reach ?? null,
    rangeValue: range.value ?? null,
    rangeUnits: range.units ?? null,
    attackerTokenUuid: tokenUuid(workflow?.tokenDocument ?? workflow?.token),
    attackerName: workflow?.actor?.name ?? null,
    attackerType: workflow?.actor?.type ?? null,
    targetUuids: Array.from(workflow?.targets ?? []).map(tokenUuid).filter(Boolean)
  };
}

// The damage as rolled, before resistances: Midi-QOL works on the same list from here to its last step.
const rolledValues = new WeakMap();

// The damage that counts for the minion rules. Rules that ignore resistances and immunities take it as rolled,
// with only the saving throw applied. With the orders "Save..." Midi-QOL has already applied it there.
function sumDamage(damages, options, rules, multiplier) {
  const rolled = rules.traitsFirst ? null : rolledValues.get(damages);
  const savedBefore = String(globalThis.MidiQOL?.configSettings?.()?.saveDROrder ?? "").startsWith("Save");
  const saveMultiplier = options?.midi?.saved && !savedBefore ? Number(options.midi.saveMultiplier ?? 1) : 1;
  return (damages ?? []).reduce((total, damage, index) => {
    if (NON_DAMAGE_TYPES.has(damage.type) || rules.excludedTypes.includes(damage.type)) return total;
    const value = rolled ? rolled[index] * saveMultiplier * multiplier : damage.value;
    return total + (Number(value) || 0);
  }, 0);
}

function sumOfType(damages, type) {
  return (damages ?? [])
    .filter(d => d.type === type)
    .reduce((total, d) => total + Math.abs(Number(d.value) || 0), 0);
}

export function registerDamageCapture() {
  if (!game.modules.get("midi-qol")?.active) return;

  Hooks.on("midi-qol.DamageRollComplete", (workflow) => {
    // After a fumble Midi-QOL calculates no damage.
    if (workflow?.isFumble) return;
    const attack = buildAttackDetails(workflow);
    for (const token of workflow?.targets ?? []) {
      const uuid = tokenUuid(token);
      if (!uuid) continue;
      usesByTarget.set(uuid, [...(usesByTarget.get(uuid) ?? []).filter(entry => entry.workflow !== workflow), { attack, workflow }]);
      passesByTarget.delete(uuid);
    }
  });

  Hooks.on("midi-qol.RollComplete", workflow => forgetAttack(workflow));

  Hooks.on("midi-qol.dnd5ePreCalculateDamage", (actor, damages) => {
    if (Array.isArray(damages)) rolledValues.set(damages, damages.map(damage => damage.value));
  });

  Hooks.on("midi-qol.dnd5eCalculateDamage", (actor, damages, options) => {
    const uuid = options?.midi?.targetUuid;
    if (!uuid) return;

    let entry = passesByTarget.get(uuid);
    // The damage card calculates again, for its preview, with the options of a hit already read.
    if (options.midi.minionBang && options.midi.minionBang !== entry?.payload) return;
    if (!belongsToAttack(options.midi)) {
      const payload = emptyPayload(null);
      // applyTokenDamage puts the saving throw in the multiplier.
      addPass(payload, PASSES[0], damages, options, Number(options.multiplier ?? 1));
      attachPayload(options, payload);
      return;
    }
    if (!entry) {
      const use = useOf(options.midi);
      entry = { payload: emptyPayload(use?.attack ?? null), use, pass: 0 };
      attachPayload(options, entry.payload);
      passesByTarget.set(uuid, entry);
    }

    addPass(entry.payload, PASSES[entry.pass], damages, options);
    entry.pass += 1;

    if (entry.pass >= PASSES.length || singleDamageCalculation()) {
      passesByTarget.delete(uuid);
      dropUse(uuid, entry.use);
    }
  });
}
