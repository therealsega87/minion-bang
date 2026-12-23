// A combatant that still counts for its band.
export function isStanding(combatant) {
  if (combatant.isDefeated) return false;
  const hp = combatant.actor?.system?.attributes?.hp?.value;
  return typeof hp !== "number" || hp > 0;
}
