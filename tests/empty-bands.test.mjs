const handlers = new Map();
globalThis.Hooks = { on: (name, fn) => handlers.set(name, [...(handlers.get(name) ?? []), fn]) };
const fire = (name, ...args) => (handlers.get(name) ?? []).forEach(fn => fn(...args));
let ids = 0;
let active = true;
globalThis.foundry = { utils: { randomID: () => `n${++ids}` } };
globalThis.game = { combats: new Map(), users: { get activeGM() { return { isSelf: active }; } }, modules: { get: () => null }, settings: { get: (module, key) => key === "groupsEnabled" }, user: { isGM: true } };

const { EMPTY_BANDS_DELAY_MS, registerEmptyBands, removeEmptyBands } = await import("../scripts/adapters/empty-bands.js");
const { bandSize, createGroups, finishGroups, isBeingFilled } = await import("../scripts/adapters/create-groups.js");

const band = (id, ours = true) => ({ id, flags: ours ? { "minion-bang": { color: "#3a9bee" } } : {} });
function makeCombat(groups, members) {
  const combat = {
    id: "c", groups: new Map(groups.map(group => [group.id, group])), combatants: members.map(([id, group]) => ({ id, _source: { group } })),
    async createEmbeddedDocuments(type, data) { for (const entry of data) this.groups.set(entry._id, { id: entry._id, ...entry }); },
    async deleteEmbeddedDocuments(type, gone) { for (const id of gone) this.groups.delete(id); }
  };
  game.combats = new Map([["c", combat]]);
  return combat;
}
const left = combat => [...combat.groups.keys()];
let failures = 0;
function check(label, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) failures += 1;
  console.log(`${pass ? "  OK " : "FAIL "} ${label}`);
  if (!pass) console.log(`      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`);
}

{
  const combat = makeCombat([band("full"), band("empty"), band("theirs", false)], [["m", "full"]]);
  check("only the empty bands of Minion! go away", [await removeEmptyBands(combat), left(combat)], [1, ["full", "theirs"]]);
}
{
  const combat = makeCombat([band("empty")], []);
  active = false;
  check("a GM who is not the active one removes nothing", [await removeEmptyBands(combat), left(combat)], [0, ["empty"]]);
  active = true;
}
{
  const combat = makeCombat([], []);
  const [id] = await createGroups(combat, [{ name: "Goblin band 1", flags: band("x").flags }]);
  check("a band just made waits for its members", [isBeingFilled(id), await removeEmptyBands(combat), left(combat).length], [true, 0, 1]);
  check("if nobody comes, it is taken away", [await finishGroups(combat, [id]), left(combat), isBeingFilled(id)], [1, [], false]);
}
{
  const combat = makeCombat([band("b")], [["m", "b"]]);
  registerEmptyBands();
  check("the members are counted on the combatants", bandSize(combat, "b"), 1);
  const [gone] = combat.combatants.splice(0, 1);
  fire("deleteCombatant", { ...gone, parent: combat });
  await new Promise(resolve => setTimeout(resolve, EMPTY_BANDS_DELAY_MS + 40));
  check("the last member leaves the combat: the band goes too", left(combat), []);
}
console.log(failures === 0 ? "\nAll empty band checks passed.\n" : `\n${failures} empty band check(s) failed.\n`);
process.exit(failures === 0 ? 0 : 1);
