import { warnLog } from "../log.js";

// The groups just made, still without members: nobody has to take them for empty bands.
const filling = new Set();

export const isBeingFilled = groupId => filling.has(groupId);

// Counted on the combatants: the list kept by the group can be one step behind.
export function bandSize(combat, groupId) {
  return Array.from(combat?.combatants?.values?.() ?? combat?.combatants ?? []).filter(entry => (entry._source?.group ?? entry.group?.id ?? entry.group) === groupId).length;
}

// Makes the groups of a combat and returns their ids in the order of the data. Foundry returns the new documents in
// any order, so the ids are chosen here: matching by position gives a band the members of another one.
// Whoever calls this puts the members in, and then calls finishGroups, even after an error.
export async function createGroups(combat, data) {
  const ids = data.map(() => foundry.utils.randomID());
  if (data.length === 0) return ids;
  for (const id of ids) filling.add(id);
  try {
    await combat.createEmbeddedDocuments("CombatantGroup", data.map((entry, index) => ({ _id: ids[index], ...entry })), { keepId: true });
  } catch (error) {
    for (const id of ids) filling.delete(id);
    throw error;
  }
  return ids;
}

// Takes away the ones left without members. Returns how many. It never throws: it runs after an error too, which is the
// one to be told.
export async function finishGroups(combat, ids) {
  for (const id of ids) filling.delete(id);
  const empty = ids.filter(id => (combat?.groups?.has?.(id) ?? true) && bandSize(combat, id) === 0);
  if (empty.length === 0) return 0;
  try {
    await combat.deleteEmbeddedDocuments("CombatantGroup", empty);
    return empty.length;
  } catch (error) {
    warnLog("The bands left empty could not be removed:", error);
    return 0;
  }
}
