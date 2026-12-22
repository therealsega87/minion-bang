import { answers, applyDamage, check, dialogs, finish, hpOf, makeToken, newFight, pause, settings, startCombat } from "./helpers/fight.mjs";
import { DEFAULT_OPTIONS, buildCapture, kindFromCard, normalizeOptions, parseOptions, serializeOptions } from "../scripts/engine/unattributed-damage.js";
import { applyCapture, applyMinionDamage } from "../scripts/adapters/damage-context.js";
import { BATCH_MS, registerHpEditWatch, wrapCardMenu } from "../scripts/adapters/unattributed-damage.js";
import { registerMinionDeathWatch } from "../scripts/adapters/minion-kill-hook.js";

registerMinionDeathWatch();
registerHpEditWatch(applyCapture);
Hooks.on("dnd5e.preApplyDamage", (actor, amount, updates, options) => applyMinionDamage(actor, amount, updates, options));
const kills = [];
Hooks.on("minion-bang.minionKill", event => kills.push([event.victim.name, event.cause, event.attacker?.name ?? null]));
const applied = [];
Hooks.on("dnd5e.applyDamage", (actor, amount) => applied.push([actor.name, amount]));

const options = changes => { settings.damageWithoutAttack = serializeOptions({ ...DEFAULT_OPTIONS, ...changes }); };
const settle = () => pause(BATCH_MS + 60);
const hitWindows = () => dialogs.filter(d => d.path.includes("hit-dialog"));
const overkillWindows = () => dialogs.filter(d => d.path.includes("overkill"));
const pickNearest = data => ({ selectedIds: data.candidates.filter(c => c.checked).map(c => c.id), opportunityAttack: false });
// What the GM's window returns when only the kind of hit is changed.
const say = (kind, attacker) => data => ({
  attacker: attacker === undefined ? data.attackers.find(a => a.selected)?.tokenUuid ?? null : attacker,
  rows: data.rows.map(row => ({ damage: row.damage, kind: kind ?? row.kinds.find(k => k.selected).value }))
});

function card(attacker, { type = "attack", action = "mwak", range = { reach: 5, value: 20, units: "ft" }, uuid = "ChatMessage.m" } = {}) {
  const item = { name: "Sword", uuid: "Item.sword", system: { range } };
  return {
    uuid, system: {}, getAssociatedActor: () => attacker.actor, getAssociatedToken: () => attacker.document, getAssociatedItem: () => item,
    getAssociatedActivity: () => (type ? { type, item, getActionType: () => action } : undefined)
  };
}
function fight(changes = {}) {
  const all = newFight();
  options(changes);
  startCombat([all.hero, ...all.minions]);
  kills.length = applied.length = 0;
  return all;
}

check("the kind of hit read from a card", [
  kindFromCard({ activityType: "attack", actionType: "rwak" }), kindFromCard({ activityType: "attack", actionType: "rsak" }),
  kindFromCard({ activityType: "save" }), kindFromCard({ activityType: "save", saved: true }), kindFromCard({ activityType: "damage" }), kindFromCard({})
], ["weaponAttack", "spellAttack", "failedSave", "savedSave", "other", null]);
check("options: unknown values take the default, the default is stored as empty", [Object.entries(DEFAULT_OPTIONS).every(([k, v]) => normalizeOptions({ action: "x", chatCard: 1 })[k] === v), serializeOptions({}), parseOptions(serializeOptions({ manualEdit: true })).manualEdit], [true, "", true]);
check("another attacker than the card's: the weapon's reach is not used", buildCapture({ kind: "weaponAttack", damage: 5, attackId: "a", attacker: { tokenUuid: "B" }, card: { actionType: "rwak", attackerTokenUuid: "A", rangeValue: 80 } }).attack.actionType, "mwak");

{
  const { hero, minions } = fight();
  answers.push(say(), pickNearest);
  const went = await applyDamage(minions[0], 13, { originatingMessage: card(hero) });
  check("card damage without a target: stopped until the GM answers", [went, hpOf(minions)[0]], [false, 6]);
  await settle();
  const { data } = hitWindows()[0];
  check("the window already knows who hit, with what, how much", [data.itemName, data.attackers.find(a => a.selected)?.name, data.rows.map(r => [r.damage, r.kinds.find(k => k.selected).value])], ["Sword", "Akra", [[13, "weaponAttack"]]]);
  await pause();
  check("confirmed: the overkill opens and two more fall", [overkillWindows().length, hpOf(minions)], [1, [0, 0, 0, 6]]);
  check("the kills have their attacker", [kills[0], kills.length], [["g0", "direct", "Akra"], 3]);
  check("other modules hear about the damage once", applied, [["g0", 13]]);
}
{
  const { hero, minions } = fight();
  answers.push(() => null);
  await applyDamage(minions[0], 4, { originatingMessage: card(hero) });
  await settle();
  check("window closed: the damage stays as it was", [hpOf(minions)[0], kills.length], [2, 0]);
  options({ fallback: "other" });
  await applyDamage(minions[1], 4, { originatingMessage: card(hero) });
  await settle();
  check("window closed, counts as other damage: 4 on 6 does nothing", hpOf(minions)[1], 6);
}
{
  const { hero, minions } = fight();
  answers.push(data => ({ attacker: null, rows: data.rows.map((r, i) => ({ damage: r.damage, kind: i === 0 ? "savedSave" : "failedSave" })) }));
  const message = card(hero, { type: "save" });
  for (const token of minions) await applyDamage(token, 5, { originatingMessage: message, multiplier: token === minions[0] ? 0.5 : 1 });
  await settle();
  check("four minions, one window", [hitWindows().length, hitWindows()[0].data.rows.length], [1, 4]);
  check("each row starts with its own save", hitWindows()[0].data.rows.map(r => r.kinds.find(k => k.selected).value), ["savedSave", "failedSave", "failedSave", "failedSave"]);
  check("each row has its own result", hpOf(minions), [6, 0, 0, 0]);
}
{
  const { hero, minions } = fight();
  answers.push(say(), say());
  const message = card(hero);
  await applyDamage(minions[0], 3, { originatingMessage: message });
  await applyDamage(minions[0], 3, { originatingMessage: message });
  await settle();
  check("double click: one window, one minion down", [hitWindows().length, kills.length], [1, 1]);
}
{
  const { hero, minions } = fight();
  await applyDamage(minions[0], 4, { originatingMessage: card(hero, { type: "damage", action: null }) });
  await settle();
  check("a card with neither attack nor save (magic missile): no window, other damage", [hitWindows().length, hpOf(minions)[0]], [0, 6]);
  await applyDamage(minions[0], 6, { originatingMessage: card(hero, { type: "damage", action: null }) });
  check("magic missile that reaches its maximum: it falls", hpOf(minions)[0], 0);
}
// The GM applies by hand the damage of an attack that had its target.
{
  const { hero, minions } = fight();
  const message = card(hero, { uuid: "ChatMessage.targets" });
  message.flags = { dnd5e: { targets: [{ uuid: minions[0].actor.uuid }, { uuid: minions[1].actor.uuid }] } };
  answers.push(pickNearest);
  await applyDamage(minions[0], 7, { originatingMessage: message });
  await applyDamage(minions[0], 7, { originatingMessage: message });
  await settle();
  check("dnd5e 5, a target on the card: no question, the overkill leaves the other target alone", [hitWindows().length, overkillWindows().length, hpOf(minions)], [0, 1, [0, 6, 0, 6]]);
  await applyDamage(minions[3], 3, { originatingMessage: message });
  await settle();
  check("same card on a minion that wasn't a target: asked", hitWindows().length, 1);
}
{
  const { hero, minions } = fight();
  game.combat = null;
  const message = card(hero, { type: "save", action: null, uuid: "ChatMessage.save" });
  message.system = { targets: [{ token: minions[0].document.uuid, saved: true }, { token: minions[1].document.uuid, saved: false }] };
  await applyDamage(minions[0], 3, { originatingMessage: message });
  await applyDamage(minions[1], 3, { originatingMessage: message });
  await settle();
  check("dnd5e 6, a save, out of combat too: who passed holds, who failed falls", [hitWindows().length, hpOf(minions).slice(0, 2)], [0, [6, 0]]);
}
{
  const { hero, minions } = fight();
  class Message { applyChatCardDamage() { return applyDamage(minions[0], 3, { multiplier: 1, ignore: true }); } }
  class MidiMessage extends Message {}
  CONFIG.ChatMessage = { documentClass: MidiMessage };
  check("right-click menu: wrapped once", [wrapCardMenu(), wrapCardMenu()], [true, false]);
  answers.push(say());
  await Object.assign(new MidiMessage(), card(hero, { uuid: "ChatMessage.menu" })).applyChatCardDamage();
  await settle();
  check("right-click menu of Midi-QOL 13, which doesn't say the message: asked, with the attacker", [hitWindows()[0]?.data.itemName, hpOf(minions)[0]], ["Sword", 0]);
  await applyDamage(minions[1], 3, { ignore: true });
  await settle();
  check("afterwards a number typed on the bar is again an edit by hand", [hitWindows().length, hpOf(minions)[1]], [1, 3]);
}
{
  const { hero, minions } = fight({ action: "auto" });
  answers.push(pickNearest);
  await applyDamage(minions[0], 7, { originatingMessage: card(hero) });
  await settle();
  check("deciding from the card: no question, minion and overkill", [hitWindows().length, hpOf(minions)], [0, [0, 0, 6, 6]]);
  await applyDamage(minions[2], 3, { originatingMessage: card(hero, { type: null, uuid: "ChatMessage.plain" }) });
  check("deciding from a card that says nothing: ordinary damage", hpOf(minions)[2], 3);
}
{
  const { hero, minions } = fight();
  game.messages.contents = [card(hero, { uuid: "ChatMessage.last" })];
  answers.push(say());
  const midi = { totalDamage: 3, sourceActorUuid: hero.actor.uuid };
  await applyDamage(minions[0], 3, { midi });
  await settle();
  check("Midi-QOL's tray without the message: the attacker's last card is used", [hitWindows()[0]?.data.itemName, hpOf(minions)[0], midi.minionBangMessage], ["Sword", 0, "ChatMessage.last"]);
}
{
  const { minions } = fight();
  await applyDamage(minions[0], 3, { midi: { totalDamage: 3 }, ignore: true });
  await settle();
  check("a number typed on the token bar: left alone by default", [hitWindows().length, hpOf(minions)[0]], [0, 3]);
  await minions[1].actor.update({ "system.attributes.hp.value": 2 });
  await settle();
  check("the sheet edited by hand: left alone by default", [hitWindows().length, hpOf(minions)[1]], [0, 2]);
}
{
  const { minions } = fight({ manualEdit: true });
  answers.push(say("failedSave"), say("failedSave"));
  await applyDamage(minions[0], 3, { midi: { totalDamage: 3 }, ignore: true });
  await settle();
  check("token bar, option on: asked once", [hitWindows().length, hpOf(minions)[0]], [1, 0]);
  await minions[1].actor.update({ "system.attributes.hp.value": 2, "system.attributes.hp.temp": 1 });
  check("sheet, option on: the hit points wait, the rest of the edit goes through", [minions[1].actor.system.attributes.hp.value, minions[1].actor.system.attributes.hp.temp], [6, 1]);
  await settle();
  check("sheet, option on: asked, it falls", [hitWindows().length, hpOf(minions)[1]], [2, 0]);
  check("the current turn's character is proposed", hitWindows()[1].data.attackers.find(a => a.selected)?.name, "Akra");
  await minions[1].actor.update({ "system.attributes.hp.value": 6 });
  await settle();
  check("healing by hand is never asked about", hitWindows().length, 2);
}
{
  const { minions } = fight({ manualEdit: true });
  answers.push(() => null);
  await minions[0].actor.update({ "system.attributes.hp.value": 2 });
  await settle();
  check("sheet, window closed: the edit is applied, without asking again", [hitWindows().length, hpOf(minions)[0]], [1, 2]);
}
{
  const all = newFight();
  options({});
  await applyDamage(all.minions[0], 3, { originatingMessage: card(all.hero) });
  await settle();
  check("out of combat: not asked by default", [hitWindows().length, hpOf(all.minions)[0]], [0, 3]);
  options({ moment: "always" });
  answers.push(say());
  await applyDamage(all.minions[1], 3, { originatingMessage: card(all.hero) });
  await settle();
  check("always: asked out of combat too", [hitWindows().length, hpOf(all.minions)[1]], [1, 0]);
}
{
  const { hero, minions } = fight({ action: "off" });
  await applyDamage(minions[0], 3, { originatingMessage: card(hero) });
  await settle();
  check("switched off: as before", [hitWindows().length, hpOf(minions)[0]], [0, 3]);
}
{
  const { hero } = fight();
  const wolf = makeToken("wolf", 2, 2, { minion: false });
  await applyDamage(wolf, 3, { originatingMessage: card(hero) });
  await applyDamage(hero, 3, { originatingMessage: card(hero) });
  await settle();
  check("creatures that aren't minions: nothing changes", [hitWindows().length, hpOf([wolf, hero])], [0, [3, 3]]);
}
{
  const { hero, minions } = fight();
  answers.push(say(), pickNearest);
  const options = { originatingMessage: card(hero), midi: { sourceActorUuid: hero.actor.uuid } };
  await applyDamage(minions[0], 13, options);
  await settle();
  const updates = { "system.attributes.hp.value": 6 };
  const stored = { midi: { ...options.midi }, midiUndo: true };
  applyMinionDamage(minions[0].actor, -6, updates, stored);
  await minions[0].actor.update(updates);
  await pause(60);
  check("undone from Midi-QOL's card: the overkill victims stand up too", hpOf(minions), [6, 6, 6, 6]);
}

finish("damage without an attack");
