import { isMinionFromBook, statBlockKey, statBlockName } from "../scripts/minion-flags.js";
import { toggleTargets } from "../scripts/ui/minion-toggle.js";

const byHand = id => ({ id, actor: { uuid: `A.${id}`, flags: {} } });
const fromBook = id => ({ id, actor: { uuid: `A.${id}`, flags: { "mcdm-flee-mortals-where-evil-lives": { role: "minion" } } } });
const [one, two, book] = [byHand("1"), byHand("2"), fromBook("3")];

const worldGoblin = { name: "Goblin", isToken: false, _stats: { compendiumSource: null } };
const tokenOf = (base, tokenName, compendiumSource = base._stats?.compendiumSource ?? null) => ({
  name: tokenName,
  isToken: true,
  token: { baseActor: base },
  _stats: { compendiumSource }
});
const mcdmGoblin = { name: "Goblin Minion", isToken: false, _stats: { compendiumSource: "Compendium.mcdm.monsters.Actor.abc" } };

const cases = [
  ["a creature of Flee, Mortals! says so itself", () => [isMinionFromBook(book.actor), isMinionFromBook(one.actor), isMinionFromBook(null)], [true, false, false]],
  ["the token button works on every selected token, not on those of the book", () => toggleTargets(one, [one, two, book]).map(a => a.uuid), ["A.1", "A.2"]],
  ["with another selection, only on the token with the menu open", () => toggleTargets(one, [two]).map(a => a.uuid), ["A.1"]],
  ["tokens of the same actor count once", () => toggleTargets(one, [one, { id: "9", actor: one.actor }]).length, 1],
  ["no actor has no key", () => statBlockKey(null), null],
  ["a world actor is keyed by its name", () => statBlockKey(worldGoblin), "Goblin"],
  ["an unlinked token is keyed by its world actor's name, not the token's", () => statBlockKey(tokenOf(worldGoblin, "Goblin (2)")), "Goblin"],
  ["two renamed tokens of the same actor share the key",
    () => statBlockKey(tokenOf(worldGoblin, "Snik")) === statBlockKey(tokenOf(worldGoblin, "Grub")), true],
  ["a creature of a compendium is keyed by its entry and its name", () => statBlockKey(tokenOf(mcdmGoblin, "Goblin (7)")), "Compendium.mcdm.monsters.Actor.abc|Goblin Minion"],
  ["a changed copy with another name is another creature", () => statBlockKey(mcdmGoblin) === statBlockKey({ ...mcdmGoblin, name: "Goblin Boss" }), false],
  ["two world actors with the same name and no compendium are two creatures", () => statBlockKey({ ...worldGoblin, uuid: "Actor.a" }) === statBlockKey({ ...worldGoblin, uuid: "Actor.b" }), false],
  ["tokens of a deleted world actor are still told by their compendium entry", () => statBlockKey({ name: "Goblin (2)", isToken: true, token: { baseActor: null }, _stats: { compendiumSource: "Compendium.x" } }), "Compendium.x"],
  ["a token whose world actor is gone falls back to its own name",
    () => statBlockKey({ name: "Lost", isToken: true, token: { baseActor: null }, _stats: {} }), "Lost"],
  ["a band is named after the world actor, not the first token", () => statBlockName(tokenOf(worldGoblin, "Goblin (3)")), "Goblin"],
  ["a linked actor's band name is its own name", () => statBlockName(worldGoblin), "Goblin"]
];

let failed = 0;
for (const [label, run, expected] of cases) {
  let actual;
  try { actual = run(); } catch (error) { actual = `threw: ${error.message}`; }
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) failed++;
  console.log(`${pass ? "  OK" : "FAIL"}  ${label}${pass ? "" : `\n      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`}`);
}
console.log(`\n${cases.length - failed} passed, ${failed} failed, ${cases.length} total.\n`);
process.exit(failed === 0 ? 0 : 1);
