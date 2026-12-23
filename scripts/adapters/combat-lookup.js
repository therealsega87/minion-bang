// The combat a token fights in. The GM can have another one on the screen: game.combat is only the first to look at.
function allCombats() {
  return [...new Set([game.combat, ...Array.from(game.combats?.values?.() ?? [])])].filter(Boolean);
}

function combatantIn(combat, tokenDocument) {
  const listed = combat.getCombatantsByToken?.(tokenDocument)?.[0];
  if (listed) return listed;
  const sceneId = tokenDocument.parent?.id;
  return Array.from(combat.combatants?.values?.() ?? combat.combatants ?? [])
    .find(entry => entry.tokenId === tokenDocument.id && !(entry.sceneId && sceneId && entry.sceneId !== sceneId)) ?? null;
}

// { combat, combatant }, or null. A combat already started comes before one still being prepared.
export function fightOf(tokenDocument) {
  if (!tokenDocument) return null;
  const found = allCombats().map(combat => ({ combat, combatant: combatantIn(combat, tokenDocument) })).filter(entry => entry.combatant);
  return found.find(entry => entry.combat.started) ?? found[0] ?? null;
}

// The combat going on around a token, or the one on the screen for a token outside of every combat.
export function startedCombat(tokenDocument = null) {
  const own = fightOf(tokenDocument)?.combat;
  if (own?.started) return own;
  return game.combat?.started ? game.combat : null;
}
