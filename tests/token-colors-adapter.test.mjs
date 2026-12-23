const hooks = [];
globalThis.Hooks = { on: (name, fn) => hooks.push({ name, fn }) };
const fire = (name, ...args) => hooks.filter(h => h.name === name).forEach(h => h.fn(...args));

import { FakeGraphics } from "./helpers/pixi.mjs";
globalThis.PIXI = { Graphics: FakeGraphics, Text: class {} };

const settings = { groupsEnabled: true };
const state = { gm: true };
globalThis.game = {
  combats: [],
  user: { get isGM() { return state.gm; } },
  settings: { get: (m, k) => settings[k] },
  modules: { get: () => ({ active: false }) },
  users: { get activeGM() { return { isSelf: state.gm }; } }
};

const written = [];
function makeScene(id, tokenSpecs) {
  const docs = tokenSpecs.map(spec => ({
    id: spec.id,
    ring: { enabled: spec.ring === undefined ? true : spec.ring },
    _source: { ring: { colors: { ring: spec.color ?? null } } },
    flags: spec.saved ? { "minion-bang": { ringOriginal: spec.saved } } : {}
  }));
  const scene = {
    id,
    tokens: docs,
    async updateEmbeddedDocuments(type, changes) { written.push([id, type, changes]); }
  };
  return scene;
}
const objects = new Map();
let scene = null;
globalThis.canvas = {
  get scene() { return scene; },
  tokens: { get: id => objects.get(id) }
};
const makeObject = () => ({ w: 100, h: 100, destroyed: false, children: [], addChild(g) { this.children.push(g); return g; } });

function combatWith(sceneRef, entries) {
  return {
    scene: sceneRef,
    combatants: entries.map(e => ({
      tokenId: e.token,
      group: e.color === undefined ? null : { getFlag: (module, key) => (module === "minion-bang" && key === "color" ? e.color : undefined) }
    }))
  };
}

const mod = await import("../scripts/adapters/token-colors.js");
const flush = () => new Promise(resolve => setTimeout(resolve, mod.TOKEN_COLORS_DELAY_MS + 30));

let failures = 0;
function check(label, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) failures += 1;
  console.log(`${pass ? "  OK " : "FAIL "} ${label}`);
  if (!pass) console.log(`      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`);
}
const liveCircles = id => objects.get(id).children.filter(g => !g.destroyed).length;
function reset() {
  written.length = 0;
  hooks.length = 0;
  objects.clear();
  state.gm = true;
  settings.groupsEnabled = true;
  game.combats = [];
}

{
  reset();
  scene = makeScene("s1", [{ id: "a", color: "#111111" }, { id: "b", ring: false }, { id: "c" }]);
  for (const id of ["a", "b", "c"]) objects.set(id, makeObject());
  game.combats = [combatWith(scene, [{ token: "a", color: "#ff0000" }, { token: "b", color: "#00ff00" }, { token: "c" }])];
  await mod.reconcileTokenColors();
  check("every token of a band is marked, with or without a ring, and nothing is written", [["a", "b", "c"].map(liveCircles), written.length], [[1, 1, 0], 0]);
  state.gm = false;
  await mod.reconcileTokenColors();
  check("a player sees no mark of the bands", [["a", "b", "c"].map(liveCircles), mod.desiredMarks()], [[0, 0, 0], {}]);
  state.gm = true;
  game.combats[0].combatants[0].isDefeated = true;
  check("who has fallen is said", [mod.desiredMarks().a.fallen, mod.desiredMarks().b.fallen], [true, false]);
}

{
  reset();
  scene = makeScene("s1", [{ id: "a", color: "#ff0000", saved: { value: "#111111" } }]);
  objects.set("a", makeObject());
  game.combats = [combatWith(scene, [{ token: "a", color: "#ff0000" }])];
  await mod.reconcileTokenColors();
  check("a ring coloured by 1.8.0 goes back, even during the combat, and the saved flag is removed", written, [["s1", "Token", [{ _id: "a", "ring.colors.ring": "#111111", "flags.minion-bang.-=ringOriginal": null }]]]);
  written.length = 0;
  state.gm = false;
  await mod.reconcileTokenColors();
  check("player: nothing is written, nothing is drawn", [written.length, liveCircles("a")], [0, 0]);
}

{
  reset();
  scene = makeScene("s1", [{ id: "a" }]);
  const other = makeScene("s2", [{ id: "z", color: "#ff0000", saved: { value: null } }]);
  objects.set("a", makeObject());
  game.combats = [combatWith(other, [])];
  await mod.reconcileTokenColors();
  check("the scene of a combat that is not the viewed one is restored too", written, [["s2", "Token", [{ _id: "z", "ring.colors.ring": null, "flags.minion-bang.-=ringOriginal": null }]]]);
}

{
  reset();
  scene = makeScene("s1", [{ id: "a" }]);
  objects.set("a", makeObject());
  game.combats = [combatWith(scene, [{ token: "a", color: "#ff0000" }])];
  settings.groupsEnabled = false;
  await mod.reconcileTokenColors();
  check("with the groups off nothing is marked", liveCircles("a"), 0);
}

{
  reset();
  scene = makeScene("s1", [{ id: "a" }]);
  objects.set("a", makeObject());
  mod.registerTokenColors();
  check("the hooks are registered", hooks.map(h => h.name).filter(n => !n.includes("oken")).sort(), ["canvasReady", "canvasTearDown", "createCombatant", "createCombatantGroup", "deleteCombat", "deleteCombatant", "deleteCombatantGroup", "updateCombatant", "updateCombatantGroup"].sort());
  await flush();
  game.combats = [combatWith(scene, [{ token: "a", color: "#ff0000" }])];
  fire("updateCombatantGroup");
  fire("createCombatant");
  check("changes are collected", liveCircles("a"), 0);
  await flush();
  check("after the delay the mark is there", liveCircles("a"), 1);
  fire("canvasTearDown");
  check("leaving the scene clears it", liveCircles("a"), 0);
}

console.log(failures === 0 ? "\nAll token colour checks passed.\n" : `\n${failures} token colour check(s) failed.\n`);
process.exit(failures === 0 ? 0 : 1);
