import { statBlockKey, statBlockName } from "../scripts/minion-flags.js";

const worldGoblin = { name: "Goblin", isToken: false, _stats: { compendiumSource: null } };
const tokenOf = (base, tokenName, compendiumSource = base._stats?.compendiumSource ?? null) => ({
  name: tokenName,
  isToken: true,
  token: { baseActor: base },
  _stats: { compendiumSource }
});
const mcdmGoblin = { name: "Goblin Minion", isToken: false, _stats: { compendiumSource: "Compendium.mcdm.monsters.Actor.abc" } };

const cases = [
  ["no actor has no key", () => statBlockKey(null), null],
  ["a world actor is keyed by its name", () => statBlockKey(worldGoblin), "Goblin"],
  ["an unlinked token is keyed by its world actor's name, not the token's", () => statBlockKey(tokenOf(worldGoblin, "Goblin (2)")), "Goblin"],
  ["two renamed tokens of the same actor share the key",
    () => statBlockKey(tokenOf(worldGoblin, "Snik")) === statBlockKey(tokenOf(worldGoblin, "Grub")), true],
  ["the compendium source wins over any name", () => statBlockKey(tokenOf(mcdmGoblin, "Goblin (7)")), "Compendium.mcdm.monsters.Actor.abc"],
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
