// Makes the groups of a combat and returns their ids in the order of the data. Foundry returns the new documents in
// any order, so the ids are chosen here: matching by position gives a band the members of another one.
export async function createGroups(combat, data) {
  const ids = data.map(() => foundry.utils.randomID());
  if (data.length > 0) await combat.createEmbeddedDocuments("CombatantGroup", data.map((entry, index) => ({ _id: ids[index], ...entry })), { keepId: true });
  return ids;
}
