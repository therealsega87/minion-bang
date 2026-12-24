import { installPixi } from "./pixi.mjs";
// A small Foundry for the tests of the damage rules: a character, some minions, chat, dialogs and hooks.
const handlers = new Map();
let nextHook = 1;
globalThis.Hooks = {
  on(name, fn) { handlers.set(name, [...(handlers.get(name) ?? []), { id: nextHook, fn }]); return nextHook++; },
  off(name, id) { handlers.set(name, (handlers.get(name) ?? []).filter(h => h.id !== id)); },
  call(name, ...args) { for (const { fn } of handlers.get(name) ?? []) if (fn(...args) === false) return false; return true; },
  callAll(name, ...args) { for (const { fn } of handlers.get(name) ?? []) fn(...args); }
};
globalThis.document = { createElement: () => ({}) };
installPixi();
globalThis.CONFIG = { specialStatusEffects: { DEFEATED: "dead", INVISIBLE: "invisible" } };

export const settings = {};
export const chat = [];
export const dialogs = [];
export const answers = [];
export const notices = [];
const registry = new Map();
const tokens = [];
let ids = 0;

const getProperty = (object, path) => path.split(".").reduce((value, key) => value?.[key], object);
function setProperty(object, path, value) {
  const keys = path.split(".");
  const last = keys.pop();
  keys.reduce((target, key) => (target[key] ??= {}), object)[last] = value;
}
const expand = flat => { const out = {}; for (const [key, value] of Object.entries(flat)) setProperty(out, key, value); return out; };

globalThis.fromUuidSync = uuid => registry.get(uuid) ?? null;
globalThis.ui = { notifications: { warn: t => notices.push(t), info: t => notices.push(t), error: t => notices.push(t) } };
globalThis.ChatMessage = { create: async data => { chat.push(data); }, getWhisperRecipients: () => [{ id: "gm" }] };
globalThis.foundry = {
  utils: { randomID: () => `id${++ids}`, getProperty },
  applications: {
    handlebars: { renderTemplate: async (path, data) => { dialogs.push({ path, data }); return ""; } },
    // Every window answers with the next function in "answers", given the data of its template.
    api: { DialogV2: { wait: async () => { const next = answers.shift(); return next ? next(dialogs.at(-1).data) : null; } } }
  }
};
const scene = { id: "s", grid: { units: "ft", distance: 5, size: 100 } };
globalThis.canvas = { scene, grid: scene.grid, tokens: { get placeables() { return tokens; }, get: id => tokens.find(t => t.id === id) } };
globalThis.MidiQOL = {
  configSettings: () => ({ singleDamageCalculation: true, addDead: "none" }),
  computeDistance: (a, b) => (Math.max(Math.abs(a.center.x - b.center.x), Math.abs(a.center.y - b.center.y)) / 100) * 5
};
globalThis.game = {
  modules: { get: () => ({ active: false }) },
  settings: { get: (module, key) => settings[key] ?? (key === "autoSelectProposal" ? true : undefined) },
  i18n: { localize: key => key, format: (key, data) => `${key} ${JSON.stringify(data)}` },
  user: { id: "gm", isGM: true },
  users: { players: [], activeGM: { id: "gm", isSelf: true } },
  combat: null, combats: new Map(), messages: { contents: [] }
};

export function makeToken(id, x, y, { type = "npc", minion = true, hp = 6, source = "Compendium.goblin" } = {}) {
  const actor = {
    id: `A${id}`, name: id, isToken: true, type, uuid: `Actor.${id}`, img: "x", _stats: { compendiumSource: source },
    flags: minion ? { dnd5e: { minionBangMinion: true } } : {}, statuses: new Set(), updates: [],
    system: { attributes: { hp: { value: hp, max: hp, temp: 0 } } },
    getFlag(scope, key) { return this.flags[scope]?.[key]; },
    async setFlag(scope, key, value) { setProperty(this.flags, `${scope}.${key}`, value); },
    async unsetFlag(scope, key) { delete this.flags[scope]?.[key]; },
    async toggleStatusEffect(status, { active }) { this.statuses[active ? "add" : "delete"](status); },
    testUserPermission: () => false,
    async update(flat, options = {}) {
      const changes = expand(flat);
      if (Hooks.call("preUpdateActor", this, changes, options) === false) return;
      this.updates.push(flat);
      const hpChanges = changes.system?.attributes?.hp ?? {};
      Object.assign(this.system.attributes.hp, hpChanges);
      for (const [scope, values] of Object.entries(changes.flags ?? {})) this.flags[scope] = { ...this.flags[scope], ...values };
      Hooks.callAll("updateActor", this, changes, options);
    }
  };
  const token = { id, name: id, actor, center: { x: x * 100 + 50, y: y * 100 + 50 }, x: x * 100, y: y * 100, w: 100, h: 100, addChild: g => g };
  token.document = { documentName: "Token", id, uuid: `Token.${id}`, name: id, actor, parent: scene, object: token, texture: { src: "i" }, baseActor: { name: minion ? "Goblin" : id, uuid: minion ? "Actor.goblin" : `Actor.base-${id}` } };
  actor.token = token.document;
  registry.set(token.document.uuid, token.document);
  tokens.push(token);
  return token;
}

export function newFight() {
  for (const key of Object.keys(settings)) delete settings[key];
  chat.length = dialogs.length = answers.length = notices.length = tokens.length = 0;
  registry.clear();
  game.messages.contents = [];
  game.combat = null;
  game.combats = new Map();
  const hero = makeToken("Akra", 0, 0, { type: "character", minion: false });
  const minions = [makeToken("g0", 1, 0), makeToken("g1", 0, 1), makeToken("g2", 1, 1), makeToken("g3", -1, 0)];
  return { hero, minions };
}

export function startCombat(all, bands = []) {
  const groups = new Map(bands.map((_, i) => [`b${i}`, { id: `b${i}`, name: `Band ${i}` }]));
  const combatants = new Map(all.map(token => [`c${token.id}`, {
    id: `c${token.id}`, tokenId: token.id, sceneId: "s", token: token.document, actor: token.actor, defeated: false,
    _source: { group: bands.findIndex(band => band.includes(token)) >= 0 ? `b${bands.findIndex(band => band.includes(token))}` : null },
    async update(data) { Object.assign(this, data); }
  }]));
  game.combat = { id: "fight", started: true, round: 1, turn: 0, groups, combatants, combatant: combatants.get(`c${all[0].id}`), getCombatantsByToken: doc => [...combatants.values()].filter(c => c.tokenId === doc.id) };
  game.combats = new Map([["fight", game.combat]]);
}

// The way dnd5e and Midi-QOL apply damage: the hook first, then the update unless the hook stops it.
export async function applyDamage(token, amount, options = {}) {
  const { hp } = token.actor.system.attributes;
  const updates = { "system.attributes.hp.value": Math.max(0, Math.min(hp.max, hp.value - amount)), "system.attributes.hp.temp": hp.temp };
  if (Hooks.call("dnd5e.preApplyDamage", token.actor, amount, updates, options) === false) return false;
  await token.actor.update(updates);
  return true;
}

// A Midi-QOL attack or spell on some targets.
export async function midiUse({ attacker, targets, damage, type = "slashing", activity = "attack", actionType = "mwak", range = { reach: 5, value: 60, units: "ft" }, saved = [], id = "ChatMessage.card", value = d => d }) {
  Hooks.callAll("midi-qol.DamageRollComplete", {
    itemCardUuid: id, activity: { type: activity, getActionType: () => actionType }, item: { name: "Sword", uuid: "Item.sword", system: { range } },
    token: attacker, actor: attacker.actor, targets
  });
  const used = [];
  for (const token of targets) {
    const didSave = saved.includes(token);
    // The mark Midi-QOL leaves on the damage of an attack, in every version Minion! works with.
    const options = { midi: { targetUuid: token.document.uuid, challengeModeAR: 0, saved: didSave, saveMultiplier: 0.5 } };
    const damages = [{ type, value: damage }];
    Hooks.callAll("midi-qol.dnd5ePreCalculateDamage", token.actor, damages, options);
    damages[0].value = value(didSave ? Math.floor(damage / 2) : damage, token);
    Hooks.callAll("midi-qol.dnd5eCalculateDamage", token.actor, damages, options);
    await applyDamage(token, damages[0].value, options);
    used.push(options);
  }
  return used;
}

export const pause = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms));
export const hpOf = list => list.map(token => token.actor.system.attributes.hp.value);

let failures = 0;
export function check(label, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) failures += 1;
  console.log(`${pass ? "  OK " : "FAIL "} ${label}`);
  if (!pass) console.log(`      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`);
}
export function finish(what) {
  console.log(failures === 0 ? `\nAll ${what} checks passed.\n` : `\n${failures} check(s) failed.\n`);
  process.exit(failures === 0 ? 0 : 1);
}

console.info = () => {};
console.warn = () => {};
