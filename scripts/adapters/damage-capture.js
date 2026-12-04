const NON_DAMAGE_TYPES = new Set(["healing", "temphp"]);
const PASSES = ["default", "other", "bonus"];

const attackByTarget = new Map();

function singleDamageCalculation() {
  return globalThis.MidiQOL?.configSettings?.()?.singleDamageCalculation === true;
}

function attachPayload(options, payload) {
  options.minionBang = payload;
  if (options.midi && typeof options.midi === "object") options.midi.minionBang = payload;
}

const passesByTarget = new Map();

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

function sumDamage(damages) {
  return (damages ?? [])
    .filter(d => !NON_DAMAGE_TYPES.has(d.type))
    .reduce((total, d) => total + (Number(d.value) || 0), 0);
}

function sumOfType(damages, type) {
  return (damages ?? [])
    .filter(d => d.type === type)
    .reduce((total, d) => total + Math.abs(Number(d.value) || 0), 0);
}

export function registerDamageCapture() {
  if (!game.modules.get("midi-qol")?.active) return;

  Hooks.on("midi-qol.DamageRollComplete", (workflow) => {
    const attack = buildAttackDetails(workflow);
    for (const token of workflow?.targets ?? []) {
      const uuid = tokenUuid(token);
      if (!uuid) continue;
      attackByTarget.set(uuid, attack);
      passesByTarget.delete(uuid);
    }
  });

  Hooks.on("midi-qol.dnd5eCalculateDamage", (actor, damages, options) => {
    const uuid = options?.midi?.targetUuid;
    if (!uuid) return;

    let entry = passesByTarget.get(uuid);
    if (!entry) {
      entry = {
        payload: {
          damage: { default: 0, other: 0, bonus: 0 },
          healing: 0,
          tempHp: 0,
          attack: attackByTarget.get(uuid) ?? null
        },
        pass: 0
      };
      attachPayload(options, entry.payload);
      passesByTarget.set(uuid, entry);
    }

    entry.payload.damage[PASSES[entry.pass]] = sumDamage(damages);
    entry.payload.healing += sumOfType(damages, "healing");
    entry.payload.tempHp += sumOfType(damages, "temphp");
    entry.pass += 1;

    if (entry.pass >= PASSES.length || singleDamageCalculation()) {
      passesByTarget.delete(uuid);
      attackByTarget.delete(uuid);
    }
  });
}
