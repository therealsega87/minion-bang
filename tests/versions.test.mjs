import { COMBINATIONS, checkVersions, compareVersions, stateOf } from "../scripts/engine/versions.js";

let failures = 0;
function check(label, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) failures += 1;
  console.log(`${pass ? "  OK " : "FAIL "} ${label}`);
  if (!pass) console.log(`      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`);
}

const on = version => ({ version, active: true });
const world = (foundry, dnd5e, midi, dae, changes = {}) => ({
  foundry, system: { id: "dnd5e", version: dnd5e },
  modules: { "midi-qol": on(midi), dae: on(dae), socketlib: on("v1.1.4"), "lib-wrapper": on("1.13.5.1"), ...changes }
});
const result = installed => {
  const report = checkVersions(installed);
  return [report.compatible, report.combination, report.problems.map(row => `${row.id}:${row.state}`), report.untested.map(row => row.id)];
};

check("versions are compared by their numbers", [compareVersions("14.10", "14.9") > 0, compareVersions("v1.1.4", "1.1.4"), compareVersions("1.1.2a", "1.1.3") < 0, compareVersions("14", "14.0.0"), compareVersions("5.3.3", "5.3.10") < 0], [true, 0, true, 0, true]);
check("a range: old, first, tested, newer, too new", ["1.9", "2.0", "2.5", "2.6", "3.0"].map(v => stateOf(v, { min: "2.0", below: "3", tested: "2.5" })), ["old", "ok", "ok", "untested", "new"]);
for (const entry of COMBINATIONS) {
  check(`${entry.id}: the tested versions are in their own ranges`, [entry.foundry, entry.system, ...Object.values(entry.modules)].map(range => stateOf(range.tested, range)), ["ok", "ok", "ok", "ok"]);
}

check("Foundry 13 with dnd5e 5.3.3", result(world("13.351", "5.3.3", "13.0.74", "13.0.34")), [true, "foundry13-dnd5e53", [], []]);
check("Foundry 14 with dnd5e 6.1.2", result(world("14.371", "6.1.2", "14.7.4", "14.6.13")), [true, "foundry14-dnd5e61", [], []]);
check("Foundry 14 with dnd5e 5.3.3", result(world("14.371", "5.3.3", "14.0.21", "14.0.23")), [true, "foundry14-dnd5e53", [], []]);
check("a newer Midi-QOL of the same line works, but is untested", result(world("14.371", "6.1.2", "14.8.0", "14.6.13")), [true, "foundry14-dnd5e61", [], ["midi-qol"]]);
check("the Midi-QOL of another dnd5e", result(world("14.371", "5.3.3", "14.7.4", "14.6.13")), [false, "foundry14-dnd5e53", ["midi-qol:new", "dae:new"], []]);
check("and the other way round", result(world("14.371", "6.1.2", "14.0.21", "14.0.23")), [false, "foundry14-dnd5e61", ["midi-qol:old", "dae:old"], []]);
check("an old Midi-QOL on Foundry 13", result(world("13.351", "5.3.3", "13.0.60", "13.0.34")), [false, "foundry13-dnd5e53", ["midi-qol:old"], []]);
check("a dnd5e that doesn't exist yet", result(world("14.371", "6.2.0", "14.7.4", "14.6.13")), [false, "foundry14-dnd5e61", ["dnd5e:new"], []]);
check("a Foundry that doesn't exist yet", result(world("15.360", "6.1.2", "14.7.4", "14.6.13")), [false, "foundry14-dnd5e61", ["foundry:new"], []]);
check("an old Foundry", result(world("12.343", "5.3.3", "13.0.74", "13.0.34"))[2].includes("foundry:old"), true);
check("a module that is not enabled, one that is not installed", result(world("13.351", "5.3.3", "13.0.74", "13.0.34", { dae: { version: "13.0.34", active: false }, socketlib: undefined })), [false, "foundry13-dnd5e53", ["dae:off", "socketlib:missing"], []]);
check("another game system", result({ ...world("14.371", "6.1.2", "14.7.4", "14.6.13"), system: { id: "pf2e", version: "6.1.2" } })[2], ["dnd5e:wrong"]);

console.log(failures ? `${failures} failed` : "All version checks passed.");
process.exit(failures ? 1 : 0);
