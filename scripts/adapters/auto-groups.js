import { pickFreeColors } from "../engine/band-colors.js";
import { bandNames } from "../engine/band-window-model.js";
import { planGrouping } from "../engine/group-plan.js";
import { maximumForCr } from "../engine/band-maximums.js";
import { currentMaximumsTable } from "../maximums-setting.js";
import { groupsActive } from "../groups-status.js";
import { challengeRatingOf, isMinionActor, statBlockKey, statBlockName } from "../minion-flags.js";
import { MODULE_ID, debugLog, errorLog } from "../log.js";
import { createGroups, finishGroups } from "./create-groups.js";
import { BY_HAND_FLAG, CAPTAIN_FLAG, COLOR_FLAG, isMarkedAlone, readGroupFlag } from "./group-flags.js";
import { tokenPlace } from "./band-source.js";
import { completeLateGroup } from "./group-initiative.js";

const queues = new Map();
const pending = new Set();

function isActiveGm() {
  return game.users?.activeGM?.isSelf === true;
}

function describeForGrouping(combatant) {
  const actor = combatant.actor;
  if (isMarkedAlone(combatant)) return { key: null, capacity: null };
  if (!isMinionActor(actor)) return { key: null, capacity: null };
  const cr = challengeRatingOf(actor);
  if (cr === null) {
    debugLog(`${actor.name} is a minion without a challenge rating: not grouped.`);
    return { key: null, capacity: null };
  }
  return { key: statBlockKey(actor), capacity: maximumForCr(cr, currentMaximumsTable()) };
}

export function initiativeRolled(combat) {
  return Array.from(combat.combatants).some(combatant => Number.isFinite(combatant.initiative));
}

// The groups made here have a number, a colour and a captain, like those of the window: without them the tracker shows
// several equal rows.
async function applyPlan(combat, plan, nameByKey) {
  const touched = plan.add.map(({ groupId }) => groupId);
  const members = plan.add.flatMap(({ groupId, memberIds }) => memberIds.map(id => ({ _id: id, group: groupId })));
  let made = [];
  if (plan.create.length > 0) {
    const present = Array.from(combat.groups ?? []);
    const taken = present.map(group => group.name);
    const colors = pickFreeColors(plan.create.length, present.map(group => readGroupFlag(group, COLOR_FLAG)));
    const data = plan.create.map(({ key, memberIds }, index) => {
      const [name] = bandNames(game.i18n.format("MINIONBANG.Bands.DefaultName", { name: nameByKey.get(key) ?? String(key) }), 1, taken);
      taken.push(name);
      const captain = Array.from(combat.combatants).find(({ id }) => id === memberIds[0])?.tokenId;
      return { name, flags: { [MODULE_ID]: { [COLOR_FLAG]: colors[index], ...(captain ? { [CAPTAIN_FLAG]: captain } : {}) } } };
    });
    made = await createGroups(combat, data);
    made.forEach((groupId, index) => {
      touched.push(groupId);
      members.push(...plan.create[index].memberIds.map(id => ({ _id: id, group: groupId })));
    });
  }
  try {
    await combat.updateEmbeddedDocuments("Combatant", members);
  } finally {
    await finishGroups(combat, made);
  }
  debugLog(`Automatic bands: ${plan.create.length} made, ${plan.add.length} filled, ${members.length} combatants placed.`);
  return touched;
}

export async function reconcileGroups(combat) {
  if (!combat || !game.combats?.has(combat.id)) return;
  if (!isActiveGm() || !groupsActive()) return;

  if (initiativeRolled(combat)) return;

  const combatants = Array.from(combat.combatants);
  const nameByKey = new Map();
  const capacities = {};
  const byHand = new Set(Array.from(combat.groups ?? []).filter(group => readGroupFlag(group, BY_HAND_FLAG) === true).map(group => group.id));
  const items = combatants.map(combatant => {
    const groupId = combatant._source?.group ?? combatant.group?.id ?? null;
    // A band whose size the GM chose is left alone.
    if (byHand.has(groupId)) return { id: combatant.id, key: null, groupId };
    const { key, capacity } = describeForGrouping(combatant);
    if (key !== null && !nameByKey.has(key)) {
      nameByKey.set(key, statBlockName(combatant.actor) ?? combatant.name);
      capacities[key] = capacity;
    }
    return { id: combatant.id, key, groupId, ...(combatant.token ? tokenPlace(combatant.token) : {}) };
  });

  const plan = planGrouping(items, capacities);
  if (plan.create.length === 0 && plan.add.length === 0) return;
  // Initiative can be rolled while the bands are being made: the value would never reach them.
  for (const groupId of await applyPlan(combat, plan, nameByKey)) await completeLateGroup(combat, groupId);
}

export function scheduleReconcile(combat) {
  if (!combat) return undefined;
  if (pending.has(combat.id)) return queues.get(combat.id);
  pending.add(combat.id);
  const previous = queues.get(combat.id) ?? Promise.resolve();
  const next = previous
    .then(() => {
      pending.delete(combat.id);
      return reconcileGroups(combat);
    })
    .catch(error => errorLog("Automatic grouping failed:", error));
  queues.set(combat.id, next);
  return next;
}

// Resolves when the automatic bands of every combat are ready.
export function reconcileAllCombats() {
  if (!isActiveGm()) return Promise.resolve([]);
  return Promise.all(Array.from(game.combats ?? [], scheduleReconcile));
}

export function registerAutoGroups() {
  Hooks.on("createCombatant", combatant => {
    scheduleReconcile(combatant.parent);
  });
}
