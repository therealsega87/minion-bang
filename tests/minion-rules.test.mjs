import { FLEE_MORTALS, OVERKILL_SOURCES, PROFILES, givesOverkill, normalizeRules, overkillAllowance, parseRules, profileOf, resolveHit, serializeRules } from "../scripts/engine/minion-rules.js";
import { bandStatus } from "../scripts/engine/band-status.js";

const hit = (changes, origin, effectiveDamage, hitsTaken = 0) => resolveHit({ rules: normalizeRules({ ...FLEE_MORTALS, ...changes }), origin, effectiveDamage, hpMax: 6, hitsTaken }).action;
const throws = fn => { try { fn(); return "no throw"; } catch { return "throws"; } };
const rules = changes => normalizeRules({ ...FLEE_MORTALS, ...changes });

const cases = [
  ["Flee, Mortals!: an attack or a failed save drops it, whatever the damage", () => [hit({}, "attackHit", 1), hit({}, "failedSave", 1)], ["falls", "falls"]],
  ["Flee, Mortals!: a passed save or other damage needs its maximum", () => ["savedSave", "otherEffect"].flatMap(o => [hit({}, o, 5), hit({}, o, 6)]), ["unharmed", "falls", "unharmed", "falls"]],
  ["no damage, no effect, whatever the rule", () => ["attackHit", "failedSave", "savedSave", "otherEffect"].map(o => hit({ [o]: "falls" }, o, 0)), Array(4).fill("unharmed")],
  ["each outcome on an attack", () => ["falls", "atMax", "normal"].map(v => hit({ attackHit: v }, "attackHit", 3)), ["falls", "unharmed", "normal"]],
  ["each outcome on a passed save", () => ["falls", "atMax", "unharmed", "normal"].map(v => hit({ savedSave: v }, "savedSave", 3)), ["falls", "unharmed", "unharmed", "normal"]],
  ["unharmed holds even above its maximum", () => hit({ otherEffect: "unharmed" }, "otherEffect", 50), "unharmed"],
  ["three hits needed", () => [0, 1, 2].map(taken => hit({ hits: 3 }, "attackHit", 9, taken)), ["hit", "hit", "falls"]],
  ["damage that reaches its maximum drops it without counting hits", () => hit({ hits: 3 }, "otherEffect", 6), "falls"],
  ["more hits than needed: it falls", () => hit({ hits: 2 }, "attackHit", 1, 4), "falls"],
  ["an unknown origin is rejected", () => throws(() => hit({}, "magic", 1)), "throws"],
  ["an unknown value takes the default", () => normalizeRules({ attackHit: "x", hits: 99, overkillSources: ["mwak", "zz"], excludedTypes: "fire" }), { ...rules({}), overkillSources: ["mwak"] }],
  ["an attack cannot be made harmless: that would switch the module off", () => normalizeRules({ attackHit: "unharmed" }).attackHit, "falls"],
  ["no source at all is allowed: no overkill", () => OVERKILL_SOURCES.some(s => givesOverkill(rules({ overkillSources: [] }), s)), false],
  ["sources: weapons only by default, spells too in Generous, melee weapons in Sturdy", () => [PROFILES.fleeMortals, PROFILES.generous, PROFILES.sturdy].map(p => OVERKILL_SOURCES.filter(s => givesOverkill(p, s)).length), [2, 4, 1]],
  ["the book's examples: 19 on 6 and 14 on 6", () => [overkillAllowance(FLEE_MORTALS, 19, 6), overkillAllowance(FLEE_MORTALS, 14, 6)], [{ excess: 13, additionalCount: 3 }, { excess: 8, additionalCount: 2 }]],
  ["how many: 13 in excess on 6", () => ["ceil", "floor", "one", "all"].map(c => String(overkillAllowance(rules({ overkillCount: c }), 19, 6).additionalCount)), ["3", "2", "1", "Infinity"]],
  ["no excess, nobody else, even with all", () => overkillAllowance(rules({ overkillCount: "all" }), 6, 6).additionalCount, 0],
  ["the default is stored as empty", () => [serializeRules(FLEE_MORTALS), serializeRules(rules({ hits: 2 })) !== ""], ["", true]],
  ["stored and read again", () => Object.values(PROFILES).map(p => profileOf(parseRules(serializeRules(p)))), ["fleeMortals", "generous", "sturdy"]],
  ["one change makes it custom, the chat option doesn't", () => [profileOf(rules({ hits: 3 })), profileOf(rules({ explain: "gm" }))], ["custom", "fleeMortals"]],
  ["the chat option is not lost when saving", () => parseRules(serializeRules(rules({ explain: "gm" }))).explain, "gm"],
  ["band status: standing first", () => bandStatus([{ standing: false }, { standing: true }, { standing: true }]), { standing: 2, total: 3, dots: [true, true, false] }],
  ["band status: more than ten, only the numbers", () => bandStatus(Array(12).fill({ standing: true })), { standing: 12, total: 12, dots: null }]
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
