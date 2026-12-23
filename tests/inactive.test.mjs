// Minion! loaded in a world with the wrong Midi-QOL: it must do nothing but tell the GM.
const handlers = new Map();
const add = (name, fn) => handlers.set(name, [...(handlers.get(name) ?? []), fn]);
globalThis.Hooks = { once: add, on: add, callAll() {} };
const windows = [];
class FakeApplication {}
globalThis.foundry = { applications: {
  api: { ApplicationV2: FakeApplication, DialogV2: { wait: async options => { windows.push(options.window.title); } } },
  handlebars: { renderTemplate: async (path, data) => { windows.push(data.rows.filter(row => !row.good).map(row => [row.name, row.installed, row.state])); return ""; } }
} };
class FakeCombatant { getInitiativeGroupingKey() { return null; } }
class FakeCombat { resetAll() {} rollInitiative() {} }
globalThis.CONFIG = { DND5E: { characterFlags: {} }, Combatant: { documentClass: FakeCombatant }, Combat: { documentClass: FakeCombat } };
class Workflow { queueTargetSaveRoll() {} }
globalThis.MidiQOL = { Workflow };
let sockets = 0;
globalThis.socketlib = { registerModule: () => { sockets += 1; return { register() {} }; } };
globalThis.canvas = { scene: null };
globalThis.ui = { notifications: { warn() {}, error() {} } };
console.warn = () => {};
const registered = {};
const menus = {};
const self = { version: "1.8.0", active: true };
const modules = { "minion-bang": self, "midi-qol": { version: "13.0.74", active: true }, dae: { version: "14.6.13", active: true }, socketlib: { version: "1.1.4", active: true }, "lib-wrapper": { version: "1.13.5.1", active: true } };
globalThis.game = {
  version: "14.371", system: { id: "dnd5e", version: "6.1.2" }, user: { isGM: true }, modules: { get: id => modules[id] }, combats: [],
  settings: { get: () => true, set: async () => {}, register: (id, key, data) => { registered[key] = data; }, registerMenu: (id, key, data) => { menus[key] = data; } },
  i18n: { localize: key => key, format: key => key }
};
let failures = 0;
function check(label, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) failures += 1;
  console.log(`${pass ? "  OK " : "FAIL "} ${label}`);
  if (!pass) console.log(`      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`);
}
const settle = () => new Promise(resolve => setTimeout(resolve, 10));

await import("../scripts/main.js");
// The order of the settings is for everybody: it changes nothing in the game.
const before = [...handlers.keys(), "renderSettingsConfig"].sort();
for (const name of ["socketlib.ready", "init", "i18nInit", "ready"]) for (const fn of handlers.get(name) ?? []) fn();
await settle();
check("no hook is registered", [...handlers.keys()].sort(), before);
check("nothing is wrapped", [Workflow.prototype.queueTargetSaveRoll.minionBangWrapped, FakeCombatant.prototype.getInitiativeGroupingKey.minionBangWrapped, FakeCombat.prototype.resetAll.minionBangWrapped].filter(Boolean), []);
check("no socket, no Minion box on the sheets", [sockets, Object.keys(CONFIG.DND5E.characterFlags).length], [0, 0]);
check("the api says it", [self.api.active, typeof self.api.isMinion, typeof self.api.openBandsWindow], [false, "function", "undefined"]);
check("the GM sees what is wrong", windows, [[["Midi-QOL", "13.0.74", "MINIONBANG.Versions.State.old"]], "MINIONBANG.Versions.InactiveTitle"]);
check("the settings are still there", ["groupsEnabled", "minionRules", "damageWithoutAttack", "groupSavesMode"].every(key => key in registered), true);
for (const data of Object.values(registered)) data.onChange?.();
check("changing them has no effect", [...handlers.keys()].sort(), before);
windows.length = 0;
await new menus.editRules.type().render();
check("the rules window gives way to the version check", windows.at(-1), "MINIONBANG.Versions.InactiveTitle");
windows.length = 0;
game.user.isGM = false;
for (const fn of handlers.get("ready")) fn();
await settle();
check("a player is not bothered", windows, []);

console.log(failures ? `${failures} failed` : "All inactive checks passed.");
process.exit(failures ? 1 : 0);
