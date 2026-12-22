// The Workflow below follows Midi-QOL 14.7.4: checkSaves asks every target in order through queueTargetSaveRoll,
// with one moduleRequests object for the whole round, then waits for all the promises.
const settings = { groupSavesMode: "five", groupsEnabled: true, autoCheckSaves: "allShow" };
const activeModules = new Set();
const notifications = [];

globalThis.Roll = class Roll {
  constructor(total, options = {}) { this.total = total; this.options = options; }
  toJSON() { return { total: this.total, options: this.options }; }
  static fromJSON(json) { const data = JSON.parse(json); return new Roll(data.total, data.options); }
};
globalThis.ui = { notifications: { warn: text => notifications.push(text) } };
globalThis.game = {
  user: { isGM: true },
  modules: { get: id => ({ active: activeModules.has(id) }) },
  settings: { get: (module, key) => (module === "midi-qol" ? { autoCheckSaves: settings.autoCheckSaves } : settings[key]) },
  i18n: { localize: key => key },
  combat: null,
  combats: new Map()
};
console.info = () => {};
console.warn = () => {};

class Workflow {
  constructor() { this.asked = []; this.dice = 0; }
  queueTargetSaveRoll({ target }) {
    this.asked.push(target.name);
    this.dice += 1;
    return { promise: Promise.resolve([new Roll(this.dice)]), requestCard: `card ${target.name}` };
  }
  async checkSaves(targets, { details = {}, simulate = false } = {}) {
    this.asked = [];
    const moduleRequests = {};
    const promises = [];
    this.cards = [];
    for (const target of targets) {
      const saveDetails = { rollType: "save", rollAbilities: ["dex"], rollDC: 15, isFriendly: false, ...details, ...target.details };
      const { promise, requestCard } = this.queueTargetSaveRoll({ target, saveDetails, moduleRequests, displayOptions: { simulate } });
      if (promise) promises.push(promise);
      if (requestCard) this.cards.push(requestCard);
    }
    this.results = await Promise.all(promises);
    return this.results.map(rolls => rolls[0].total);
  }
}
class SavesFirstWorkflow extends Workflow {}

const mod = await import("../scripts/adapters/group-saves.js");

let failures = 0;
function check(label, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) failures += 1;
  console.log(`${pass ? "  OK " : "FAIL "} ${label}`);
  if (!pass) console.log(`      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`);
}

let nextId = 0;
function goblin({ name = "Goblin", minion = true, hp = 6, actor = {}, details = {} } = {}) {
  const id = `t${++nextId}`;
  const document = {
    documentName: "Token", id, name: `${name} ${id}`, parent: { id: "scene" },
    actor: {
      name,
      flags: minion ? { dnd5e: { minionBangMinion: true } } : {},
      system: { attributes: { hp: { value: hp }, ac: { cover: 0 } }, abilities: { dex: { mod: 2, save: { value: 2, roll: { bonus: "" } } } }, rolls: { ability: { save: { bonus: "" } } } },
      conditionRollReductions: {},
      appliedRules: new Map(),
      ...actor
    }
  };
  return { document, name: document.name, details };
}
const band = (size, options) => Array.from({ length: size }, () => goblin(options));

function fight(bands) {
  const groups = new Map();
  const combatants = new Map();
  bands.forEach((members, index) => {
    groups.set(`g${index}`, { id: `g${index}`, name: `Band ${index}` });
    for (const { document } of members) {
      combatants.set(document.id, { tokenId: document.id, sceneId: "scene", _source: { group: `g${index}` } });
    }
  });
  game.combat = { groups, combatants };
}

check("without Midi-QOL the step is not found", [mod.wrapMidiSaveStep(), mod.describeGroupSavesStatus()], [false, "five, not working: Midi-QOL's save step was not found"]);
mod.registerGroupSaves();
check("the GM is told that every minion rolls its own", notifications.splice(0), ["MINIONBANG.GroupSaves.Unavailable"]);
globalThis.MidiQOL = { Workflow };
mod.registerGroupSaves();
const wrappedOnce = Workflow.prototype.queueTargetSaveRoll;
mod.registerGroupSaves();
check("the step is wrapped once, with no warning", [Workflow.prototype.queueTargetSaveRoll === wrappedOnce, notifications.length, mod.describeGroupSavesStatus()], [true, 0, "five"]);

const workflow = new Workflow();
const run = async (targets, options) => { workflow.dice = 0; return workflow.checkSaves(targets, options); };

{
  const members = band(5);
  fight([members]);
  check("a band of five: one roll", [await run(members), workflow.asked.length], [[1, 1, 1, 1, 1], 1]);
  check("only the creature that rolls has a request card", workflow.cards.length, 1);
  const rolls = workflow.results.map(result => result[0]);
  rolls[0].options.targetUuid = "first";
  check("every creature has its own copy of the roll", [new Set(rolls).size, rolls[1].options.targetUuid ?? null, rolls[1] instanceof Roll], [5, null, true]);
  check("the next effect rolls again", [(await workflow.checkSaves(members))[0], workflow.asked.length], [2, 1]);
  check("only the members the effect targets", await run(members.slice(2)), [1, 1, 1]);
  workflow.dice = 0;
  const other = new SavesFirstWorkflow();
  check("the other Midi-QOL workflows share too", await other.checkSaves(members), [1, 1, 1, 1, 1]);
  check("tokens given as documents work the same", await run(members.map(m => Object.assign(m.document, { details: {} }))), [1, 1, 1, 1, 1]);
}
{
  const members = band(8);
  fight([members]);
  check("a band of eight with the rule of the book: five and three", await run(members), [1, 1, 1, 1, 1, 2, 2, 2]);
  settings.groupSavesMode = "band";
  check("a band of eight, one roll for the whole band", await run(members), Array(8).fill(1));
  settings.groupSavesMode = "off";
  check("off: everyone rolls", await run(members), [1, 2, 3, 4, 5, 6, 7, 8]);
  settings.groupSavesMode = "something";
  check("an unknown mode counts as off", workflow.asked.length && (await run(members)).at(-1), 8);
  settings.groupSavesMode = "five";
}
{
  const one = band(3), two = band(2);
  fight([one, two]);
  check("two bands never share, even mixed on the map", await run([one[0], two[0], one[1], two[1], one[2]]), [1, 2, 1, 2, 1]);
  settings.groupsEnabled = false;
  check("shared turns and bands off: everyone rolls", await run(one), [1, 2, 3]);
  mod.announceGroupSaves();
  check("the GM is told that the bands are needed", notifications.splice(0), ["MINIONBANG.GroupSaves.NeedsBands"]);
  settings.groupsEnabled = true;
  settings.autoCheckSaves = "none";
  mod.announceGroupSaves();
  check("the GM is told that Midi-QOL's automatic saves are needed", [notifications.splice(0), mod.describeGroupSavesStatus()], [["MINIONBANG.GroupSaves.NeedsMidiSaves"], "five, waiting for Midi-QOL's automatic saves"]);
  settings.autoCheckSaves = "allShow";
  activeModules.add("squad-combat-initiative");
  check("bands blocked by Squad Combat Initiative: everyone rolls", await run(one), [1, 2, 3]);
  activeModules.clear();
  const { combat } = game;
  game.combat = null;
  check("no combat: everyone rolls", await run(one), [1, 2, 3]);
  game.combats = new Map([["c", combat]]);
  check("a combat that is not on screen still counts", await run(one), [1, 1, 1]);
  game.combats = new Map();
}

const sharesWith = async changes => {
  const members = [...band(2), goblin(changes)];
  fight([members]);
  const totals = await run(members);
  return totals[2] === totals[0];
};
const system = goblin().document.actor.system;
const withSystem = changes => ({ actor: { system: { ...system, ...changes } } });
const splits = {
  "disadvantage (restrained)": { details: { disadvantage: true } },
  "an automatic failure (paralyzed)": { details: { modifierTracker: { advantageMode: 0, modifiers: { willFail: true, willSucceed: false, minValue: -Infinity, maxValue: Infinity } } } },
  "a minimum on the die": { details: { modifierTracker: { advantageMode: 0, modifiers: { willFail: false, willSucceed: false, minValue: 10, maxValue: Infinity } } } },
  "cover worked out by Midi-QOL": { details: { saveCover: 2 } },
  "the cover status": withSystem({ attributes: { hp: { value: 6 }, ac: { cover: 5 } } }),
  "a bonus to every save (bless)": withSystem({ rolls: { ability: { save: { bonus: "1d4" } } } }),
  "a bonus to this save": withSystem({ abilities: { dex: { mod: 2, save: { value: 2, roll: { bonus: "+1" } } } } }),
  "exhaustion": { actor: { conditionRollReductions: { exhaustion: -2 } } },
  "a d20 rule of dnd5e 6": { actor: { appliedRules: new Map([["d20", new Map([["bonus", [{ value: "1d4" }]]])]]) } },
  "another stat block": { name: "Orc" }
};
for (const [label, changes] of Object.entries(splits)) check(`rolls apart: ${label}`, await sharesWith(changes), false);
check("shares: hurt but standing, same circumstances", await sharesWith(withSystem({ attributes: { hp: { value: 1 }, ac: { cover: 0 } } })), true);
check("shares: an empty bonus is the same as no bonus", await sharesWith(withSystem({ rolls: { ability: { save: undefined } } })), true);
{
  const restrained = count => ({ ...withSystem({ abilities: { dex: { mod: 2, save: { value: 2, roll: { mode: -1, modeCounts: { disadvantages: { count } } } } } } }), details: { disadvantage: true } });
  const members = [goblin(restrained(1)), goblin(restrained(2))];
  fight([members]);
  check("shares: disadvantage from one source or from two", await run(members), [1, 1]);
}
check("shares: a rule that has nothing to do with saves", await sharesWith({ actor: { appliedRules: new Map([["attack", new Map([["bonus", [{ value: "2" }]]])]]) } }), true);
check("rolls apart: not a minion", await sharesWith({ minion: false }), false);
check("rolls apart: already down", await sharesWith({ hp: 0 }), false);

{
  const members = band(3);
  fight([members]);
  check("cover does not count for a Wisdom save", await (async () => {
    members[2].details = { saveCover: 5 };
    const totals = await run(members, { details: { rollAbilities: ["wis"] } });
    members[2].details = {};
    return totals;
  })(), [1, 1, 1]);
  check("ability checks are not shared", await run(members, { details: { rollType: "check" } }), [1, 2, 3]);
  check("concentration is not shared", await run(members, { details: { isConcentrationCheck: true } }), [1, 2, 3]);
  check("a simulated save is left to Midi-QOL", await run(members, { simulate: true }), [1, 2, 3]);
  const mixed = [members[0], ...band(1), members[1]];
  mixed[1].details = {};
  check("a creature outside the band does not break the order of the results", await run(mixed), [1, 2, 1]);
  Object.defineProperty(members[1].document.actor, "conditionRollReductions", { get() { throw new Error("broken"); } });
  const error = console.error;
  console.error = () => {};
  check("an error on one creature: it rolls its own and the others still share", await run(members), [1, 2, 1]);
  console.error = error;
}

console.log(failures === 0 ? "\nAll group saving throw checks passed.\n" : `\n${failures} check(s) failed.\n`);
process.exit(failures === 0 ? 0 : 1);
