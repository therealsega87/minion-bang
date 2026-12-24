globalThis.game = { modules: { get: () => null }, settings: { get: (module, key) => key === "groupsEnabled" }, i18n: { lang: "en" } };
const { compareTies, wrapTurnOrder } = await import("../scripts/adapters/turn-order.js");

// dnd5e's order: by initiative, then by creature, then by name.
class Combat5e {
  _sortCombatants(a, b) {
    if (a.initiative !== b.initiative) return b.initiative - a.initiative;
    return a.token.baseActor.name.localeCompare(b.token.baseActor.name) || a.name.localeCompare(b.name);
  }
}
globalThis.CONFIG = { Combat: { documentClass: Combat5e } };
const [one, two] = [{ id: "g1", name: "Goblin band 1" }, { id: "g2", name: "Goblin band 2" }];
const fighter = (name, group = null, initiative = 12, base = "Goblin") => ({ id: name, name, group, initiative, token: { baseActor: { name: base, id: base } } });
const goblins = [fighter("Goblin 1", one), fighter("Goblin 2", two), fighter("Goblin 3", one), fighter("Goblin 4", two), fighter("Goblin 5", one), fighter("Akra", null, 12, "Akra"), fighter("Zed", null, 12, "Zed"), fighter("Goblin 6"), fighter("Fast", null, 20, "Fast")];
const runs = list => list.map(c => c.group?.id ?? c.name).filter((id, i, all) => id !== all[i - 1]);
let failures = 0;
function check(label, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) failures += 1;
  console.log(`${pass ? "  OK " : "FAIL "} ${label}`);
  if (!pass) console.log(`      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`);
}
const sorted = list => [...list].sort(Combat5e.prototype._sortCombatants);
check("without Minion! two bands with the same initiative are mixed", runs(sorted(goblins)).length > 7, true);
check("the order is wrapped once", [wrapTurnOrder(), wrapTurnOrder()], [true, false]);
check("each band stays together", runs(sorted(goblins)), ["Fast", "Akra", "g1", "g2", "Goblin 6", "Zed"]);
check("inside a band the order is dnd5e's", sorted(goblins).filter(c => c.group === one).map(c => c.name), ["Goblin 1", "Goblin 3", "Goblin 5"]);
const orders = new Set();
for (let i = 0; i < 200; i += 1) orders.add(sorted(goblins.map(value => ({ value, at: Math.sin(i * 97 + value.name.length * 13 + value.name.charCodeAt(value.name.length - 1)) })).sort((a, b) => a.at - b.at).map(entry => entry.value)).map(c => c.name).join());
check("the same order from any starting point, so every client agrees", orders.size, 1);
check("two bands with the same name are told apart", Math.sign(compareTies(fighter("a", { id: "x", name: "B" }), fighter("b", { id: "y", name: "B" }))), -1);
check("another initiative, no band, the same band: dnd5e decides", [compareTies(fighter("a", one, 5), fighter("b", two, 6)), compareTies(fighter("a"), fighter("b")), compareTies(fighter("a", one), fighter("b", one))], [0, 0, 0]);
console.log(failures === 0 ? "\nAll turn order checks passed.\n" : `\n${failures} turn order check(s) failed.\n`);
process.exit(failures === 0 ? 0 : 1);
