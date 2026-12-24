import { groupsActive } from "../groups-status.js";
import { wrapMethod } from "../wrap.js";

const nameOf = combatant => {
  const base = combatant.token?.baseActor;
  return `${base?.name ?? ""}.${base?.id ?? ""}`;
};

const placeOf = combatant => (combatant.group ? `${combatant.group.name}.${combatant.group.id}` : nameOf(combatant));

// With the same initiative dnd5e sorts by creature and then by name: the members of two bands would be mixed, and each
// minion would have a turn of its own. Here a band stays together. Zero: dnd5e's order is fine.
export function compareTies(a, b) {
  if (a.initiative !== b.initiative || (!a.group && !b.group) || a.group?.id === b.group?.id) return 0;
  return placeOf(a).localeCompare(placeOf(b), game.i18n.lang) || (String(a.group?.id ?? "") < String(b.group?.id ?? "") ? -1 : 1);
}

// On every client: each one sorts the turns by itself. Foundry passes this method to a sort, without "this".
export function wrapTurnOrder() {
  return wrapMethod({
    target: "CONFIG.Combat.documentClass.prototype._sortCombatants",
    prototype: globalThis.CONFIG?.Combat?.documentClass?.prototype,
    name: "_sortCombatants",
    type: "MIXED",
    build: original => function (a, b) {
      const order = groupsActive() ? compareTies(a, b) : 0;
      return order !== 0 ? order : original.call(this, a, b);
    }
  });
}
