// The band of a token, in the combat on screen or in any other.
export function bandOf(tokenDocument) {
  if (!tokenDocument) return null;
  const sceneId = tokenDocument.parent?.id;
  const combats = new Set([game.combat, ...Array.from(game.combats?.values?.() ?? [])]);
  for (const combat of combats) {
    for (const combatant of Array.from(combat?.combatants?.values?.() ?? [])) {
      if (combatant.tokenId !== tokenDocument.id) continue;
      if (combatant.sceneId && sceneId && combatant.sceneId !== sceneId) continue;
      const groupId = combatant._source?.group;
      const group = groupId ? combat.groups?.get(groupId) : null;
      if (group) return group;
    }
  }
  return null;
}
