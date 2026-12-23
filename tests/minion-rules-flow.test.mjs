import { answers, chat, check, dialogs, finish, hpOf, makeToken, midiUse, newFight, pause, settings, startCombat } from "./helpers/fight.mjs";
import { FLEE_MORTALS, PROFILES, serializeRules } from "../scripts/engine/minion-rules.js";
import { registerDamageCapture } from "../scripts/adapters/damage-capture.js";
import { applyMinionDamage } from "../scripts/adapters/damage-context.js";
import { registerMinionDeathWatch } from "../scripts/adapters/minion-kill-hook.js";
import { clearHits, hitsOf } from "../scripts/adapters/hit-count.js";
import { COLLECT_MS } from "../scripts/adapters/rule-messages.js";

game.modules.get = id => ({ active: id === "midi-qol" });
registerDamageCapture();
registerMinionDeathWatch();
Hooks.on("dnd5e.preApplyDamage", (actor, amount, updates, options) => applyMinionDamage(actor, amount, updates, options));
const kills = [];
Hooks.on("minion-bang.minionKill", event => kills.push([event.victim.name, event.cause]));

const use = rules => { settings.minionRules = serializeRules({ ...FLEE_MORTALS, ...rules }); kills.length = 0; };
const confirmAll = data => ({ selectedIds: data.candidates.filter(c => c.checked).map(c => c.id), opportunityAttack: false });
const overkillWindow = () => dialogs.filter(d => d.path.includes("overkill"));

{
  const { hero, minions } = newFight();
  use({});
  answers.push(confirmAll);
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 13 });
  await pause();
  check("default rules: the hit minion and two more", [hpOf(minions), kills.length], [[0, 0, 0, 6], 3]);
  check("default rules: the rules are not explained in the chat", chat.length, 1);
}
{
  const { hero, minions } = newFight();
  use({ attackHit: "normal" });
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 2 });
  check("ordinary damage on an attack: it loses 2 hit points", hpOf(minions)[0], 4);
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 9, id: "ChatMessage.second" });
  await pause();
  check("ordinary damage that kills: the kill has its attacker, no overkill", [hpOf(minions), kills, overkillWindow().length], [[0, 6, 6, 6], [["g0", "direct"]], 0]);
}
{
  const { hero, minions } = newFight();
  use(PROFILES.sturdy);
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 13 });
  await pause();
  check("sturdy: the first hit is only counted, no overkill", [hpOf(minions)[0], hitsOf(minions[0].actor), overkillWindow().length, kills.length], [6, ["ChatMessage.card"], 0, 0]);
  answers.push(confirmAll);
  const [options] = await midiUse({ attacker: hero, targets: [minions[0]], damage: 13, id: "ChatMessage.two" });
  await pause();
  check("sturdy: the second drops it and the overkill puts one hit on two more", [hpOf(minions), minions.map(m => hitsOf(m.actor).length)], [[0, 6, 6, 6], [2, 1, 1, 0]]);
  check("sturdy: the chat says they hold on", chat.some(m => m.content.includes("OverkillHits") && m.content.includes('"count":2')), true);
  await minions[0].actor.update(undo(minions[0], options, 6));
  await pause(60);
  check("sturdy, undo: the hit minion stands with its first hit, the others lose theirs", [hpOf(minions), minions.map(m => hitsOf(m.actor).length)], [[6, 6, 6, 6], [1, 0, 0, 0]]);
  startCombat([hero, ...minions]);
  await clearHits(game.combat);
  check("the count is cleared at the end of the combat", hitsOf(minions[0].actor), []);
}
function undo(token, options, hp) {
  const updates = { "system.attributes.hp.value": hp };
  options.midiUndo = true;
  applyMinionDamage(token.actor, -hp, updates, options);
  return updates;
}
{
  const { hero, minions } = newFight();
  use(PROFILES.sturdy);
  const [options] = await midiUse({ attacker: hero, targets: [minions[0]], damage: 3 });
  await minions[0].actor.update(undo(minions[0], options, 6));
  check("sturdy: undoing a hit that only counted takes it off", hitsOf(minions[0].actor), []);
}
// Midi-QOL 13 and 14.0 don't say that an undo is an undo, and give a negative amount when applying again too.
{
  const { hero, minions } = newFight();
  use({ ...PROFILES.sturdy, hits: 3 });
  const actor = minions[0].actor;
  const [options] = await midiUse({ attacker: hero, targets: [minions[0]], damage: 3 });
  const replay = hp => {
    const updates = { "system.attributes.hp.value": hp };
    applyMinionDamage(actor, -3, updates, options);
    return actor.update(updates);
  };
  check("older Midi-QOL: one hit counted", [hitsOf(actor).length, options.midiUndo], [1, undefined]);
  await replay(3);
  check("older Midi-QOL: applying the card again is another hit", [hitsOf(actor).length, actor.system.attributes.hp.value], [2, 6]);
  await replay(6);
  check("older Midi-QOL: the undo takes one off", [hitsOf(actor).length, actor.system.attributes.hp.value], [1, 6]);
}
{
  const { hero, minions } = newFight();
  use({});
  await midiUse({ attacker: hero, targets: minions, saved: [minions[1]], damage: 8, activity: "save", actionType: "save" });
  check("a spell: failed saves fall, a passed one with 4 damage on 6 holds", hpOf(minions), [0, 6, 0, 0]);
  const again = newFight();
  use({ savedSave: "falls", failedSave: "atMax" });
  await midiUse({ attacker: again.hero, targets: again.minions, saved: [again.minions[1]], damage: 5, activity: "save", actionType: "save" });
  check("rules turned over: passed falls, failed with 5 on 6 holds", hpOf(again.minions), [6, 0, 6, 6]);
}
{
  const { hero, minions } = newFight();
  use({});
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 8, type: "fire", value: () => 0 });
  check("immune, resistances first: nothing", hpOf(minions)[0], 6);
  use({ traitsFirst: false });
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 5, type: "fire", value: () => 0, id: "ChatMessage.b" });
  check("immune, resistances ignored: it falls", hpOf(minions)[0], 0);
  await midiUse({ attacker: hero, targets: [minions[1]], saved: [minions[1]], damage: 8, activity: "save", actionType: "save", value: () => 0, id: "ChatMessage.c" });
  check("resistances ignored: the save still halves (4 on 6)", hpOf(minions)[1], 6);
  use({ excludedTypes: ["psychic"] });
  await midiUse({ attacker: hero, targets: [minions[2]], damage: 30, type: "psychic", id: "ChatMessage.d" });
  check("an excluded damage type does nothing", hpOf(minions)[2], 6);
}
{
  const { hero, minions } = newFight();
  use({});
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 20, actionType: "msak" });
  check("a spell attack gives no overkill by default", overkillWindow().length, 0);
  const again = newFight();
  use(PROFILES.generous);
  answers.push(confirmAll);
  await midiUse({ attacker: again.hero, targets: [again.minions[0]], damage: 12, actionType: "msak" });
  await pause();
  check("Generous: a melee spell attack takes one more", hpOf(again.minions), [0, 0, 6, 6]);
}
{
  const { hero, minions } = newFight();
  use({ chooser: "auto", overkillCount: "all" });
  startCombat([hero, ...minions]);
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 7 });
  await pause();
  check("nobody chooses, all in range: no window and everyone falls", [overkillWindow().length, hpOf(minions)], [0, [0, 0, 0, 0]]);
}
{
  const { hero, minions } = newFight();
  use({ chooser: "auto" });
  startCombat([minions[3], hero, ...minions.slice(0, 3)]);
  answers.push(confirmAll);
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 7 });
  await pause();
  check("nobody chooses, but it may be an opportunity attack: the window asks", [overkillWindow().length, overkillWindow()[0]?.data.opportunityText?.includes("OpportunityHint")], [1, true]);
  const again = newFight();
  use({ chooser: "auto", opportunity: "allowed" });
  await midiUse({ attacker: again.hero, targets: [again.minions[0]], damage: 7 });
  await pause();
  check("opportunity attacks allowed: no question", [overkillWindow().length, hpOf(again.minions)], [0, [0, 0, 6, 6]]);
}
{
  const { hero, minions } = newFight();
  const orc = makeToken("orc", 0, -1, { source: "Compendium.orc" });
  const far = makeToken("far", 20, 20);
  const wolf = makeToken("wolf", 1, -1, { minion: false });
  startCombat([hero, ...minions, orc, far], [[minions[0], minions[3]], [minions[1], minions[2]]]);
  const who = async rules => {
    dialogs.length = 0;
    use(rules);
    for (const t of [...minions, orc, far]) t.actor.system.attributes.hp.value = 6;
    answers.push(() => null);
    await midiUse({ attacker: hero, targets: [minions[0]], damage: 7 });
    await pause();
    return overkillWindow()[0]?.data.candidates.map(c => c.id).sort() ?? [];
  };
  check("passes to: same stat block", await who({}), ["g1", "g2", "g3"]);
  check("passes to: same band", await who({ overkillTargets: "band" }), ["g3"]);
  check("passes to: any minion, never to other enemies", [await who({ overkillTargets: "anyMinion" }), wolf.actor.system.attributes.hp.value], [["g1", "g2", "g3", "orc"], 6]);
  check("reach: one square around the hit minion", await who({ overkillReach: "nearTarget" }), ["g1", "g2"]);
  check("reach: the whole scene", await who({ overkillReach: "unlimited" }), ["far", "g1", "g2", "g3"]);
}
{
  const { hero, minions } = newFight();
  use({ explain: "gm" });
  await midiUse({ attacker: hero, targets: minions, saved: [minions[1]], damage: 8, activity: "save", actionType: "save" });
  await pause(COLLECT_MS + 60);
  const message = chat.find(m => m.content.includes("minion-bang-explain"));
  check("explained once for the four minions, to the GM only", [chat.length, message?.content.match(/<li>/g)?.length, message?.whisper], [1, 4, ["gm"]]);
  check("the message says why", [message.content.includes("RuleFalls"), message.content.includes("BelowMax")], [true, true]);
}
{
  const { hero, minions } = newFight();
  settings.minionRules = "{not json";
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 1 });
  check("rules that cannot be read: the default ones", hpOf(minions)[0], 0);
}

finish("minion rules flow");
