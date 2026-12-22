import { GROUP_SAVE_MODES, openRoll, rollLimit, stableText } from "../scripts/engine/group-saves.js";

const rolls = new Map([["a", { members: ["1", "2", "3", "4", "5"] }], ["b", { members: ["1"] }]]);

const cases = [
  ["off lets nobody share, five is the rule of the book, band has no limit", () => Object.values(GROUP_SAVE_MODES).map(rollLimit).map(String), ["0", "5", "Infinity"]],
  ["an unknown mode counts as off", () => [undefined, null, "x"].map(rollLimit), [0, 0, 0]],
  ["a roll with room is open", () => openRoll(rolls, "b", 5)?.members.length, 1],
  ["a full roll is closed at five, open without a limit", () => [openRoll(rolls, "a", 5), openRoll(rolls, "a", Infinity)?.members.length], [null, 5]],
  ["a new key has no roll", () => openRoll(rolls, "c", 5), null],
  ["the order of the keys does not change the text", () => stableText({ a: 1, b: [2, { d: 3, c: 4 }] }) === stableText({ b: [2, { c: 4, d: 3 }], a: 1 }), true],
  ["different values give different texts", () => stableText({ a: 1 }) === stableText({ a: 2 }), false],
  ["sets are compared by content", () => [stableText(new Set(["x", "y"])) === stableText(new Set(["y", "x"])), stableText(new Set(["x"])) === stableText(new Set())], [true, false]],
  ["undefined and null are the same", () => stableText({ a: undefined }) === stableText({ a: null }), true]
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
