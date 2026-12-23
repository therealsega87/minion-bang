const handlers = new Map();
globalThis.Hooks = {
  once(name, fn) {
    if (!handlers.has(name)) handlers.set(name, []);
    handlers.get(name).push(fn);
  },
  on(name, fn) {
    if (!handlers.has(name)) handlers.set(name, []);
    handlers.get(name).push(fn);
  }
};

class FakeApplication {}
globalThis.foundry = { applications: { api: { ApplicationV2: FakeApplication } } };
globalThis.canvas = { scene: null };
class FakeCombatant { getInitiativeGroupingKey() { return null; } }
class TrackerForTests { _onUpdateInitiative() {} }
class CombatForTests { _sortCombatants() { return 0; } }
globalThis.CONFIG = { DND5E: { characterFlags: {} }, Combatant: { documentClass: FakeCombatant }, Combat: { documentClass: CombatForTests }, ui: { combat: TrackerForTests } };
globalThis.document = { createElement: () => ({}) };

const registered = {};
const consoleLines = [];
const originalInfo = console.info;
console.info = (...args) => consoleLines.push(args.join(" "));

const minionModule = { version: "9.9.9", active: true };
const settingValues = {};
const activeModules = new Set(["minion-bang"]);
const notifications = [];
globalThis.ui = { notifications: { info: (text, options) => notifications.push({ text, options }), warn: (text, options) => notifications.push({ text, options }) } };

const versions = { "midi-qol": "14.7.4", dae: "14.6.13", socketlib: "1.1.4", "lib-wrapper": "1.13.5.1" };
globalThis.game = {
  version: "14.371",
  system: { id: "dnd5e", version: "6.1.2" },
  user: { isGM: false },
  modules: { get: id => (id === "minion-bang" ? minionModule : { version: versions[id], active: id in versions || activeModules.has(id) }) },
  settings: {
    get: (module, key) => settingValues[key] ?? false,
    register: (module, key, data) => { registered[key] = { module, ...data }; },
    registerMenu: (module, key, data) => { registered[`menu:${key}`] = { module, ...data }; }
  },
  i18n: { localize: key => key, format: key => key }
};

await import("../scripts/main.js");
const { getRecentLogs } = await import("../scripts/log.js");

function startAs(isGM) {
  game.user.isGM = isGM;
  handlers.delete("dnd5e.preApplyDamage");
  handlers.delete("renderTokenHUD");
  handlers.delete("createCombatant");
  handlers.delete("updateCombatant");
  handlers.delete("createCombatantGroup");
  handlers.delete("updateCombatantGroup");
  handlers.delete("deleteCombatantGroup");
  handlers.delete("updateCombat");
  handlers.delete("deleteCombat");
  handlers.delete("renderCombatTracker");
  handlers.delete("deleteCombatant");
  handlers.delete("canvasReady");
  handlers.delete("canvasTearDown");
  handlers.delete("updateToken");
  if (minionModule.api) delete minionModule.api.openBandsWindow;
  handlers.delete("updateActor");
  handlers.delete("preUpdateActor");
  handlers.delete("createActiveEffect");
  handlers.delete("deleteActiveEffect");
  consoleLines.length = 0;
  notifications.length = 0;
  for (const fn of handlers.get("ready") ?? []) fn();
}

let failures = 0;
function check(label, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) failures += 1;
  console.log(`${pass ? "  OK " : "FAIL "} ${label}`);
  if (!pass) {
    console.log(`      expected: ${JSON.stringify(expected)}`);
    console.log(`      actual:   ${JSON.stringify(actual)}`);
  }
}

for (const fn of handlers.get("init") ?? []) fn();
check("settings: debug logging is per client and off", [registered.debugLogging?.scope, registered.debugLogging?.default], ["client", false]);
check("settings: preselection is a world setting, on by default", [registered.autoSelectProposal?.scope, registered.autoSelectProposal?.default, registered.autoSelectProposal?.type === Boolean], ["world", true, true]);
check("settings: preselection is changed in the rules window, not in the list", registered.autoSelectProposal?.config, false);
check("settings: the band sizes are the proposed ones by default", [registered.bandSizeMode?.scope, registered.bandSizeMode?.default, Object.keys(registered.bandSizeMode?.choices ?? {})], ["world", "proposed", ["proposed", "upTo", "free"]]);
check("settings: the bands are suggested, for the world", [registered.suggestBands?.scope, registered.suggestBands?.default], ["world", true]);
check("settings: shared turns and bands is a world setting, off by default", [registered.groupsEnabled?.scope, registered.groupsEnabled?.default, registered.groupsEnabled?.type === Boolean, registered.groupsEnabled?.config], ["world", false, true, true]);
check("settings: the group initiative mode is a world choice, one roll per group by default", [registered.groupInitiativeMode?.scope, registered.groupInitiativeMode?.default, registered.groupInitiativeMode?.type === String, Object.keys(registered.groupInitiativeMode?.choices ?? {})], ["world", "captain", true, ["captain", "average", "highest", "lowest", "median"]]);
check("settings: group saving throws are a world choice, off by default", [registered.groupSavesMode?.scope, registered.groupSavesMode?.default, registered.groupSavesMode?.config, Object.keys(registered.groupSavesMode?.choices ?? {})], ["world", "off", true, ["off", "five", "band"]]);
check("settings: the maximum table is stored for the world, hidden, empty means default", [registered.maximumsTable?.scope, registered.maximumsTable?.config, registered.maximumsTable?.default, registered.maximumsTable?.type === String], ["world", false, "", true]);
check("settings: rules and damage without an attack are stored for the world, hidden, empty means default", ["minionRules", "damageWithoutAttack"].map(key => [registered[key]?.scope, registered[key]?.config, registered[key]?.default]), [["world", false, ""], ["world", false, ""]]);
check("settings: their menus are for the GM only", ["menu:editRules", "menu:editUnattributed"].map(key => [registered[key]?.restricted, typeof registered[key]?.type]), [[true, "function"], [true, "function"]]);
check("settings: the maximum table menu is for the GM only", [registered["menu:editMaximums"]?.restricted, typeof registered["menu:editMaximums"]?.type], [true, "function"]);
check("settings: one help window, for everybody", [registered["menu:assistance"]?.restricted, "menu:runDiagnostics" in registered, "menu:checkVersions" in registered], [false, false, false]);
const api = minionModule.api;
check("api after init: isMinion and the schema version, on every client", [typeof api?.isMinion, api?.minionKillSchemaVersion], ["function", 1]);
check("api.isMinion: null and undefined are not minions", [api.isMinion(null), api.isMinion(undefined)], [false, false]);
check("api.isMinion: a Flee, Mortals! minion, a minion marked by hand, an ordinary creature", [
  api.isMinion({ flags: { "mcdm-flee-mortals-where-evil-lives": { role: "minion" } } }),
  api.isMinion({ flags: { dnd5e: { minionBangMinion: true } } }),
  api.isMinion({ flags: { "mcdm-flee-mortals-where-evil-lives": { role: "solo" } } })
], [true, true, false]);

startAs(false);
check("player: the version is written to the console", consoleLines.some(l => l.includes("Minion! 9.9.9 ready (player).")), true);
check("player: no damage hook registered", handlers.has("dnd5e.preApplyDamage"), false);
check("player: no Token HUD hook registered", handlers.has("renderTokenHUD"), false);
check("player: the initiative grouping key of dnd5e 6 is wrapped on every client", FakeCombatant.prototype.getInitiativeGroupingKey.minionBangWrapped, true);
check("player: no grouping hook; only the turn synchronisation and token colour hooks", [(handlers.get("createCombatant") ?? []).length, (handlers.get("updateCombatant") ?? []).length, (handlers.get("createCombatantGroup") ?? []).length, (handlers.get("updateCombatantGroup") ?? []).length, (handlers.get("deleteCombatantGroup") ?? []).length], [1, 2, 2, 2, 2]);

check("player: only the band status is drawn in the tracker, the api has no bands window but keeps isMinion", [(handlers.get("renderCombatTracker") ?? []).length, typeof minionModule.api?.openBandsWindow, typeof minionModule.api?.isMinion], [1, "undefined", "function"]);
check("player: no minion death watch, but the previous hit points travel with its updates", [(handlers.get("updateActor") ?? []).length, (handlers.get("preUpdateActor") ?? []).length], [3, 1]);
check("player: the ring repair and the tracker watch hit points and the Dead status", [(handlers.get("updateActor") ?? []).length, (handlers.get("createActiveEffect") ?? []).length, (handlers.get("deleteActiveEffect") ?? []).length], [3, 2, 2]);
check("player: no band turn hooks, only the colour one on the end of a combat", [handlers.has("updateCombat"), (handlers.get("deleteCombat") ?? []).length], [false, 1]);

minionModule.api.custom = "kept";
startAs(true);
check("GM: members already in the api are kept", minionModule.api.custom, "kept");
check("GM: the version is written to the console", consoleLines.some(l => l.includes("Minion! 9.9.9 ready (GM).")), true);
check("GM: the damage hook is registered", (handlers.get("dnd5e.preApplyDamage") ?? []).length, 1);
check("GM: the Token HUD hook is registered", (handlers.get("renderTokenHUD") ?? []).length, 1);
check("GM: the grouping hook, the group initiative hook and the turn synchronisation hooks are registered", [(handlers.get("createCombatant") ?? []).length, (handlers.get("updateCombatant") ?? []).length, (handlers.get("createCombatantGroup") ?? []).length, (handlers.get("updateCombatantGroup") ?? []).length, (handlers.get("deleteCombatantGroup") ?? []).length], [2, 4, 2, 3, 2]);
check("GM: the band turn hooks are registered, a player has none", [(handlers.get("updateCombat") ?? []).length, (handlers.get("deleteCombat") ?? []).length], [1, 3]);
check("GM: the bands button hook is registered and the api opens the window", [(handlers.get("renderCombatTracker") ?? []).length, typeof minionModule.api?.openBandsWindow], [3, "function"]);
check("GM: the api keeps isMinion and the schema version next to the bands window", [typeof minionModule.api?.isMinion, minionModule.api?.minionKillSchemaVersion], ["function", 1]);
check("GM: the minion death watch is registered next to the ring repair", [(handlers.get("updateActor") ?? []).length, (handlers.get("preUpdateActor") ?? []).length], [5, 2]);
check("GM: the ring repair and the tracker watch the Dead status too", [(handlers.get("createActiveEffect") ?? []).length, (handlers.get("deleteActiveEffect") ?? []).length], [2, 2]);
for (const fn of handlers.get("setup") ?? []) fn();
check("every client sorts the turns with the bands together, before the combats are loaded", CombatForTests.prototype._sortCombatants.minionBangWrapped === true, true);
check("GM: a typed initiative is recognised", [(handlers.get("preUpdateCombatant") ?? []).length, TrackerForTests.prototype._onUpdateInitiative.minionBangWrapped === true], [1, true]);
check("the captaincy and the empty bands are looked after by the GM only (the colours are everybody's)", [(handlers.get("deleteCombatant") ?? []).length], [3]);
check("every client watches the changes to mark the tokens", [handlers.has("canvasReady"), handlers.has("updateCombatantGroup"), handlers.has("deleteCombatant")], [true, true, true]);
check("the line also reaches the diagnostics buffer", getRecentLogs().some(l => l.level === "info" && l.text.includes("9.9.9")), true);

startAs(true);
check("groups off: the log says so", consoleLines.some(l => l.includes("Shared turns and bands: off.")), true);
check("groups off: no warning", notifications.length, 0);

activeModules.add("squad-combat-initiative");
startAs(true);
check("groups off with SCI active: no warning", notifications.length, 0);
check("groups off with SCI active: the log says off", consoleLines.some(l => l.includes("Shared turns and bands: off.")), true);

settingValues.groupsEnabled = true;
startAs(true);
check("groups on with SCI active, GM: nothing is said while no combat is prepared", notifications.length, 0);
for (const fn of (handlers.get("createCombat") ?? []).slice(-1)) { fn(); fn(); }
check("groups on with SCI active, GM: told once, when a combat is made", notifications.map(n => n.text), ["MINIONBANG.Groups.StepAside"]);
check("groups on with SCI active, GM: the log says blocked", consoleLines.some(l => l.includes("Shared turns and bands: stepping aside for Squad Combat Initiative.")), true);
check("groups on with SCI active, GM: the diagnostics report says so", getRecentLogs().some(l => l.text.includes("stepping aside for Squad Combat Initiative")), true);

startAs(false);
check("groups on with SCI active, player: no warning", notifications.length, 0);
check("groups on with SCI active, player: the log still says blocked", consoleLines.some(l => l.includes("stepping aside for Squad Combat Initiative")), true);

activeModules.delete("squad-combat-initiative");
startAs(true);
check("groups on without SCI, GM: no warning", notifications.length, 0);
check("groups on without SCI, GM: the log says on", consoleLines.some(l => l.includes("Shared turns and bands: on.")), true);

const onChange = registered.groupsEnabled.onChange;
activeModules.add("squad-combat-initiative");
notifications.length = 0;
game.user.isGM = true;
onChange(true);
check("turning the setting on with SCI active warns the GM at once", notifications.length, 1);
game.user.isGM = false;
notifications.length = 0;
onChange(true);
check("turning the setting on with SCI active does not warn a player", notifications.length, 0);
settingValues.groupsEnabled = false;
game.user.isGM = true;
onChange(false);
check("turning the setting off does not warn", notifications.length, 0);
activeModules.delete("squad-combat-initiative");
settingValues.groupsEnabled = false;

game.modules.get = () => undefined;
startAs(false);
check("module not found: the line says unknown", consoleLines.some(l => l.includes("Minion! unknown ready")), true);

console.info = originalInfo;
console.log(failures === 0 ? "\nAll startup checks passed.\n" : `\n${failures} startup check(s) failed.\n`);
process.exit(failures === 0 ? 0 : 1);
