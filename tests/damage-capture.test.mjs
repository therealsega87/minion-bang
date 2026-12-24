import { applyDamage, check, finish, midiUse, newFight, pause, settings, startCombat } from "./helpers/fight.mjs";
import { applyMinionDamage } from "../scripts/adapters/damage-context.js";
import { registerDamageCapture } from "../scripts/adapters/damage-capture.js";
import { markDefeated, possibleOpportunityAttack } from "../scripts/combat-state.js";
import { startedCombat } from "../scripts/adapters/combat-lookup.js";

game.modules.get = () => ({ active: true });
let single = true;
MidiQOL.configSettings = () => ({ singleDamageCalculation: single, addDead: "none" });
registerDamageCapture();
Hooks.on("dnd5e.preApplyDamage", (actor, amount, updates, options) => applyMinionDamage(actor, amount, updates, options));

const hp = token => token.actor.system.attributes.hp.value;
function calculate(token, value, options) {
  const damages = [{ type: "fire", value }];
  Hooks.callAll("midi-qol.dnd5ePreCalculateDamage", token.actor, damages, options);
  Hooks.callAll("midi-qol.dnd5eCalculateDamage", token.actor, damages, options);
  return options;
}
// What MidiQOL.applyTokenDamage passes: no trace of an attack, one calculation.
const macroOptions = token => ({ midi: { targetUuid: token.document.uuid, sourceActorUuid: token.actor.uuid, saved: false, saveMultiplier: 1, isHit: true } });
const attack = (attacker, token, extra = {}) => Hooks.callAll("midi-qol.DamageRollComplete", {
  itemCardUuid: "M", activity: { type: "attack", getActionType: () => "mwak" }, item: { name: "Sword", system: { range: { reach: 5, units: "ft" } } }, token: attacker, actor: attacker.actor, targets: [token], ...extra
});

for (single of [true, false]) {
  const { hero, minions: [goblin] } = newFight();
  startCombat([hero, goblin]);
  const seen = [];
  for (let i = 0; i < 4; i += 1) {
    const options = calculate(goblin, 2, macroOptions(goblin));
    await applyDamage(goblin, 2, options);
    seen.push([options.midi.minionBang?.damage.default, options.midi.minionBang?.attack, hp(goblin)]);
  }
  check(`the damage of a macro is read the same way every time (single calculation: ${single})`, seen, Array(4).fill([2, null, 6]));
  await applyDamage(goblin, 6, calculate(goblin, 6, macroOptions(goblin)));
  check("a macro that reaches the maximum takes the minion down", hp(goblin), 0);
}
for (const [what, run] of [["a fumble", (h, g) => attack(h, g, { isFumble: true })], ["an attack that ended without damage", (h, g) => { attack(h, g); Hooks.callAll("midi-qol.RollComplete", { targets: [g] }); }]]) {
  single = true;
  const { hero, minions: [goblin] } = newFight();
  startCombat([hero, goblin]);
  run(hero, goblin);
  await applyDamage(goblin, 1, calculate(goblin, 1, macroOptions(goblin)));
  check(`${what} does not explain the next damage`, hp(goblin), 6);
}
{
  single = false;
  const { hero, minions: [goblin] } = newFight();
  startCombat([hero, goblin]);
  attack(hero, goblin);
  const options = () => ({ midi: { targetUuid: goblin.document.uuid, challengeModeAR: 0, isHit: true } });
  const first = calculate(goblin, 4, options());
  calculate(goblin, 3, options());
  calculate(goblin, 2, options());
  check("the three parts of an attack end up in one hit", [first.midi.minionBang.damage, first.midi.minionBang.attack.attackerName], [{ default: 4, other: 3, bonus: 2 }, "Akra"]);
  calculate(goblin, 1, first);
  check("the preview of the damage card changes nothing", first.midi.minionBang.damage.default, 4);
}
{
  // Midi-QOL ends the first attack after the second one has rolled its damage.
  single = true;
  const { hero, minions: [goblin] } = newFight();
  startCombat([hero, goblin]);
  const use = id => ({ itemCardUuid: id, activity: { type: "attack", getActionType: () => "mwak" }, item: { name: "Sword", system: { range: {} } }, token: hero, actor: hero.actor, targets: [goblin] });
  const [first, second] = [use("A"), use("B")];
  Hooks.callAll("midi-qol.DamageRollComplete", first);
  Hooks.callAll("midi-qol.DamageRollComplete", second);
  Hooks.callAll("midi-qol.RollComplete", first);
  const options = calculate(goblin, 3, { midi: { targetUuid: goblin.document.uuid, challengeModeAR: 0 } });
  await applyDamage(goblin, 3, options);
  check("the late end of an attack leaves the next one alone: its hit counts", [options.midi.minionBang.attack?.attackId, hp(goblin)], ["B", 0]);
}
{
  const { hero, minions: [goblin] } = newFight();
  startCombat([hero, goblin]);
  attack(hero, goblin);
  await applyDamage(goblin, 1, calculate(goblin, 1, macroOptions(goblin)));
  check("a macro in the middle of an attack is not that attack", hp(goblin), 6);
  await applyDamage(goblin, 3, calculate(goblin, 3, { midi: { targetUuid: goblin.document.uuid, challengeModeAR: 0 } }));
  check("and the attack still counts", hp(goblin), 0);
}
{
  const { hero, minions: [goblin] } = newFight();
  startCombat([hero, goblin]);
  settings.minionRules = JSON.stringify({ traitsFirst: false });
  const read = order => {
    MidiQOL.configSettings = () => ({ singleDamageCalculation: true, addDead: "none", saveDROrder: order });
    const options = { midi: { targetUuid: goblin.document.uuid, challengeModeAR: 0, saved: true, saveMultiplier: 0.5 } };
    // With "Save..." the damage is halved before the hook where Minion! reads it.
    calculate(goblin, order.startsWith("Save") ? 6 : 12, options);
    return options.midi.minionBang.damage.default;
  };
  check("a saving throw halves the damage once, whatever the order of Midi-QOL", ["DRSaveDr", "SaveDRDr", "SaveDrDR"].map(read), [6, 6, 6]);
  MidiQOL.configSettings = () => ({ singleDamageCalculation: true, addDead: "none" });
  const macro = { ...macroOptions(goblin), multiplier: 0.5 };
  macro.midi.saved = true;
  const damages = [{ type: "fire", value: 10 }];
  Hooks.callAll("midi-qol.dnd5ePreCalculateDamage", goblin.actor, damages, macro);
  damages[0].value = 5;
  Hooks.callAll("midi-qol.dnd5eCalculateDamage", goblin.actor, damages, macro);
  check("the saving throw of a macro counts too", macro.midi.minionBang.damage.default, 5);
  delete settings.minionRules;
}
for (const [version, extra] of [["Midi-QOL 14.7", id => ({ itemCardUuid: id })], ["before", () => ({})]]) {
  // The spell waits for its saving throws while somebody hits the same minion.
  single = true;
  MidiQOL.configSettings = () => ({ singleDamageCalculation: true, addDead: "none" });
  const { hero, minions: [goblin] } = newFight();
  startCombat([hero, goblin]);
  const use = (id, type, item) => ({ itemCardUuid: id, activity: { type, getActionType: () => "mwak" }, item: { name: id, type: item, system: { range: {} } }, token: hero, actor: hero.actor, targets: [goblin] });
  Hooks.callAll("midi-qol.DamageRollComplete", use("spell", "save", "spell"));
  Hooks.callAll("midi-qol.DamageRollComplete", use("sword", "attack", "weapon"));
  const read = (id, itemType) => calculate(goblin, 2, { midi: { targetUuid: goblin.document.uuid, challengeModeAR: 0, sourceActorUuid: hero.actor.uuid, itemType, ...extra(id) } }).midi.minionBang.attack?.itemName;
  check(`a spell and an attack that overlap keep their own data (${version})`, [read("spell", "spell"), read("sword", "weapon")], ["spell", "sword"]);
}
{
  const { hero, minions } = newFight();
  startCombat([hero, ...minions]);
  MidiQOL.configSettings = () => ({ addDead: "overlay", markNonPlayerDefeated: true });
  await markDefeated(minions[0].document);
  check("Midi-QOL marks in the combat on the screen", game.combat.combatants.get("cg0").defeated, false);
  const fight = game.combat;
  game.combat = { id: "other", started: false, combatants: new Map(), combatant: null };
  await markDefeated(minions[0].document);
  check("in another one Minion! does", fight.combatants.get("cg0").defeated, true);
  MidiQOL.configSettings = () => ({ singleDamageCalculation: single, addDead: "none" });
}
{
  const { hero, minions } = newFight();
  startCombat([hero, ...minions]);
  const fight = game.combat;
  game.combat = { id: "other", started: false, combatants: new Map(), combatant: null };
  game.combats.set("other", game.combat);
  await markDefeated(minions[0].document);
  check("another combat on the screen: the minion is marked in its own", fight.combatants.get("cg0").defeated, true);
  check("another combat on the screen: the opportunity attack is recognised", [possibleOpportunityAttack(minions[0].document).ask, possibleOpportunityAttack(hero.document).ask], [true, false]);
  check("the combat of a token, and none when nothing has started", [startedCombat(hero.document)?.id, startedCombat(null)], ["fight", null]);
}
{
  const { hero, minions } = newFight();
  startCombat([hero, ...minions]);
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 1 });
  await pause();
  check("an ordinary attack still takes a minion down", hp(minions[0]), 0);
}
finish("damage capture");
