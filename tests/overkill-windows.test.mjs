import { answers, chat, check, dialogs, finish, hpOf, makeToken, midiUse, newFight, notices, pause, settings, startCombat } from "./helpers/fight.mjs";
import { applyMinionDamage, registerOverkillWatch } from "../scripts/adapters/damage-context.js";
import { registerDamageCapture } from "../scripts/adapters/damage-capture.js";
import { STILL_OPEN_MS, initSocket } from "../scripts/net/socket.js";

game.modules.get = () => ({ active: true });
registerDamageCapture();
registerOverkillWatch();
Hooks.on("dnd5e.preApplyDamage", (actor, amount, updates, options) => applyMinionDamage(actor, amount, updates, options));

// Windows that stay open until the test presses something. press(null) is the X.
const open = [];
const plainWait = foundry.applications.api.DialogV2.wait;
foundry.applications.api.DialogV2.wait = config => new Promise(resolve => {
  const template = dialogs.at(-1);
  const kind = config.buttons.some(button => button.action === "decide") ? "waiting" : "overkill";
  const element = { querySelector: () => null, querySelectorAll: () => [] };
  const dialog = { element, async close() { window.isOpen = false; resolve(null); return this; } };
  const window = {
    kind, isOpen: true, data: kind === "overkill" ? template?.data : null,
    x: () => dialog.close(),
    async press(value) { window.isOpen = false; resolve(value); await dialog.close({ submitted: true }); }
  };
  open.push(window);
  config.render?.(null, dialog);
});
const now = kind => open.filter(window => window.isOpen && window.kind === kind);
const nearest = window => ({ selectedIds: window.data.candidates.filter(c => c.checked).map(c => c.id) });

// The other client: "player" says how it behaves.
let handlersOfPlayer = {};
const sent = [];
const registered = {};
globalThis.socketlib = { registerModule: () => ({ register(name, run) { registered[name] = run; }, executeAsUser: async (name, user, ...args) => { sent.push([name, user]); return handlersOfPlayer[name]?.(...args); } }) };
initSocket();

function fight({ players = [] } = {}) {
  open.length = sent.length = 0;
  handlersOfPlayer = { promptOverkill: () => new Promise(() => {}), isOverkillOpen: () => true };
  const all = newFight();
  startCombat([all.hero, ...all.minions]);
  game.users.players = players;
  game.users.get = id => players.find(player => player.id === id);
  all.hero.actor.testUserPermission = () => true;
  return all;
}
const anna = { id: "anna", name: "Anna", active: true };
const bruno = { id: "bruno", name: "Bruno", active: true };
async function undo(token, options, id) {
  const updates = { "system.attributes.hp.value": 6, "system.attributes.hp.temp": 0 };
  if (Hooks.call("dnd5e.preApplyDamage", token.actor, -6, updates, { ...options, midiUndo: true, originatingMessage: { uuid: id } }) !== false) await token.actor.update(updates);
}

{
  const { hero, minions } = fight();
  const [used] = await midiUse({ attacker: hero, targets: [minions[0]], damage: 13, id: "M1" });
  await pause();
  await undo(minions[0], used, "M1");
  await pause(80);
  check("the attack is undone with the window open: it closes, nobody else falls, the GM is told", [now("overkill").length, hpOf(minions), notices.includes("MINIONBANG.Notify.OverkillUndone"), chat.length], [0, [6, 6, 6, 6], true, 0]);
}
{
  const { hero, minions } = fight();
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 13, id: "M1b" });
  await pause();
  await minions[0].actor.update({ "system.attributes.hp.value": 6 });
  await pause();
  check("the hit minion is put back on its feet by hand, or by Midi-QOL's undo: the window closes", [now("overkill").length, hpOf(minions)], [0, [6, 6, 6, 6]]);
}
{
  const { hero, minions } = fight();
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 13, id: "M2" });
  await pause();
  await undo(minions[0], {}, "another attack");
  await pause(80);
  check("any other way the hit minion stands up again closes the window too", [now("overkill").length, hpOf(minions)], [0, [6, 6, 6, 6]]);
}
{
  const { hero, minions } = fight();
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M3" });
  await pause();
  await midiUse({ attacker: hero, targets: [minions[1]], damage: 6, id: "M4" });
  const first = now("overkill")[0];
  check("the first window proposes g1, which another attack takes down meanwhile", [nearest(first).selectedIds, hpOf(minions)], [["g1"], [0, 0, 6, 6]]);
  await first.press({ selectedIds: ["g1"] });
  await pause();
  const again = now("overkill")[0];
  check("the choice is asked again among those standing, and says why", [again?.data.candidates.map(c => c.id), again?.data.fallenText.includes("g1")], [["g2", "g3"], true]);
  await again.press(nearest(again));
  await pause();
  check("the overkill is not lost", hpOf(minions), [0, 0, 0, 6]);
}
{
  const { hero, minions } = fight();
  const twin = makeToken("g4", 0, -1);
  startCombat([hero, ...minions, twin]);
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M5" });
  await pause();
  await midiUse({ attacker: hero, targets: [twin], damage: 12, id: "M6" });
  await pause();
  await now("overkill")[0].press({ selectedIds: ["g1"] });
  await pause();
  check("a window that waited its turn does not offer who fell in the meantime", now("overkill")[0].data.candidates.map(c => c.id).sort(), ["g2", "g3"]);
  await now("overkill")[0].press({ selectedIds: ["g3"] });
  await pause();
  check("and its choice counts", hpOf(minions), [0, 0, 6, 0]);
}
{
  const { hero, minions } = fight({ players: [anna] });
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M7" });
  await pause();
  check("the player chooses, the GM waits", [now("waiting").length, now("overkill").length, sent[0]], [1, 0, ["promptOverkill", "anna"]]);
  await midiUse({ attacker: hero, targets: [minions[1]], damage: 12, id: "M8" });
  await now("waiting")[0].x();
  await pause();
  check("the GM closes the waiting window: nobody else falls, the player's window closes", [hpOf(minions), sent.some(([name]) => name === "closeOverkill"), chat[0]?.content.includes("NoOverkill")], [[0, 0, 6, 6], true, true]);
  check("the next overkill is not blocked", [now("waiting").length, sent.filter(([name]) => name === "promptOverkill").length], [1, 2]);
  await now("waiting")[0].x();
  await pause();
}
{
  const { hero, minions } = fight({ players: [anna] });
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M9" });
  await pause();
  await now("waiting")[0].press("decide");
  await pause();
  const mine = now("overkill")[0];
  check("the GM decides: the waiting window leaves its place", [now("waiting").length, Boolean(mine)], [0, true]);
  await mine.x();
  await pause();
  check("the player's window is still open: the GM's cannot be closed, and a notice says it", [mine.isOpen, notices.some(n => n.includes("StillOpen") && n.includes("Anna"))], [true, true]);
  handlersOfPlayer.isOverkillOpen = () => false;
  await mine.x();
  await pause();
  check("the player's window is gone: the GM's closes, and nobody else falls", [mine.isOpen, hpOf(minions)], [false, [0, 6, 6, 6]]);
}
{
  const { hero, minions } = fight({ players: [anna] });
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M10" });
  await pause();
  await now("waiting")[0].press("decide");
  await pause();
  await now("overkill")[0].press({ selectedIds: ["g2"] });
  await pause();
  check("the buttons of the GM's window always work", hpOf(minions), [0, 6, 0, 6]);
}
{
  const { hero, minions } = fight({ players: [anna] });
  let answer;
  handlersOfPlayer.promptOverkill = () => new Promise(resolve => { answer = resolve; });
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M11" });
  await pause();
  await now("waiting")[0].press("decide");
  await pause();
  answer({ selectedIds: ["g3"] });
  await pause();
  check("the player answers first: the GM's window closes by itself", [now("overkill").length, hpOf(minions)], [0, [0, 6, 6, 0]]);
}
{
  const { hero, minions } = fight({ players: [anna] });
  let leave;
  handlersOfPlayer.promptOverkill = () => new Promise((_, reject) => { leave = reject; });
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M12" });
  await pause();
  await now("waiting")[0].press("decide");
  await pause();
  leave(new Error("disconnected"));
  await pause();
  check("the player leaves while the GM decides: no second window", now("overkill").length, 1);
  await now("overkill")[0].x();
  await pause();
  check("and now it can be closed", [now("overkill").length, hpOf(minions)], [0, [0, 6, 6, 6]]);
}
{
  const { hero, minions } = fight({ players: [anna] });
  handlersOfPlayer.promptOverkill = async () => { throw new Error("offline"); };
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M13" });
  await pause();
  check("the player cannot be reached: the GM's window opens, the waiting one closes", [now("overkill").length, now("waiting").length], [1, 0]);
  await now("overkill")[0].press({ selectedIds: ["g1"] });
  await pause();
  check("the GM's choice counts", hpOf(minions), [0, 0, 6, 6]);
}
{
  const { hero, minions } = fight({ players: [anna, bruno] });
  // The attack is read on Bruno's client, then the GM's takes over.
  game.user.id = "bruno";
  const back = Hooks.on("midi-qol.dnd5ePreCalculateDamage", () => { game.user.id = "gm"; });
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M14" });
  Hooks.off("midi-qol.dnd5ePreCalculateDamage", back);
  await pause();
  check("two owners: the one who rolled chooses", sent[0], ["promptOverkill", "bruno"]);
  await now("waiting")[0].x();
  await pause();
  bruno.character = { id: hero.actor.id };
  await midiUse({ attacker: hero, targets: [minions[1]], damage: 12, id: "M15" });
  await pause();
  check("the GM rolled: the player whose character it is", sent.filter(([name]) => name === "promptOverkill").at(-1), ["promptOverkill", "bruno"]);
  await now("waiting")[0].x();
  await pause();
}
{
  // The undo arrives from another GM while the victims are being taken down.
  const { hero, minions } = fight();
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 18, id: "M16" });
  await pause();
  const update = minions[1].actor.update;
  minions[1].actor.update = async function (...args) {
    await update.apply(this, args);
    minions[1].actor.update = update;
    await minions[0].actor.update({ "system.attributes.hp.value": 6 });
  };
  await now("overkill")[0].press({ selectedIds: ["g1", "g2"] });
  await pause(80);
  check("undone halfway by another GM: those already down stand up again, the others are not touched", hpOf(minions), [6, 6, 6, 6]);
}
{
  const { hero, minions } = fight();
  settings.autoSelectProposal = false;
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 18, id: "M17" });
  await pause();
  await midiUse({ attacker: hero, targets: [minions[1]], damage: 1, id: "M18" });
  await now("overkill")[0].press({ selectedIds: ["g1", "g2"] });
  await pause();
  check("asked again without the preselection: the one already chosen stays checked", now("overkill")[0].data.candidates.map(c => [c.id, c.checked]), [["g2", true], ["g3", false]]);
  await now("overkill")[0].press({ selectedIds: ["g2", "g3"] });
  await pause();
  delete settings.autoSelectProposal;
}
{
  const { hero, minions } = fight();
  const wait = foundry.applications.api.DialogV2.wait;
  foundry.applications.api.DialogV2.wait = async () => { throw new Error("no window"); };
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M19" });
  await pause();
  foundry.applications.api.DialogV2.wait = wait;
  check("a window that cannot open: the GM is told, the minion falls all the same", [notices.some(n => n.includes("OverkillLost")), hpOf(minions)], [true, [0, 6, 6, 6]]);
  await midiUse({ attacker: hero, targets: [minions[1]], damage: 12, id: "M20" });
  await pause();
  check("and the next overkill works", now("overkill").length, 1);
  await now("overkill")[0].press(null);
  await pause();
}
{
  const { hero, minions } = fight();
  settings.minionRules = JSON.stringify({ hits: 2 });
  minions[1].actor.update = async () => { throw new Error("refused"); };
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 1, id: "M21" });
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 18, id: "M22" });
  await pause();
  await now("overkill")[0].press({ selectedIds: ["g1", "g2"] });
  await pause();
  check("a hit that cannot be written does not stop the others", minions.map(m => m.actor.flags["minion-bang"]?.hits?.length ?? 0), [2, 0, 1, 0]);
  delete settings.minionRules;
}
{
  const { hero, minions } = fight({ players: [anna] });
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M23" });
  await pause();
  const template = foundry.applications.handlebars.renderTemplate;
  foundry.applications.handlebars.renderTemplate = async () => { throw new Error("no template"); };
  await now("waiting")[0].press("decide");
  await pause();
  check("the GM's window fails: the waiting window is back, the player can still choose", now("waiting").length, 1);
  await now("waiting")[0].press("decide");
  await pause();
  foundry.applications.handlebars.renderTemplate = template;
  check("it fails again: the overkill ends and does not block the next", [now("waiting").length, chat.some(c => c.content.includes("NoOverkill"))], [0, true]);
}
{
  const { highlightCandidates } = await import("../scripts/ui/map-highlight.js");
  const { minions } = fight();
  const drawn = [];
  minions[1].addChild = graphics => { drawn.push(graphics); return graphics; };
  const first = highlightCandidates(["g1"], []);
  const second = highlightCandidates(["g1"], []);
  first();
  check("a window that ends late leaves the marks of the next one", drawn.at(-1).destroyed === true, false);
  second();
  check("the last one takes them off", drawn.at(-1).destroyed, true);
}
{
  // The player's side: what the GM asks through the socket.
  const { hero, minions } = fight();
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M24" });
  await pause();
  const requestId = "R1";
  await now("overkill")[0].press(null);
  await pause();
  const answer = registered.promptOverkill({ requestId, attackerName: "Akra", proposed: [{ id: "g1", name: "g1", distance: 5 }], others: [], maxSelectable: 1, excess: 6, damage: 12 });
  await pause();
  check("the player's client knows that its window is open", [registered.isOverkillOpen(requestId), registered.isOverkillOpen("other")], [true, false]);
  registered.closeOverkill(requestId);
  check("the GM closes it from afar, with no answer", [await answer, registered.isOverkillOpen(requestId)], [null, false]);
}
{
  const { hero, minions } = fight({ players: [anna] });
  const [used] = await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M25" });
  await pause();
  await undo(minions[0], used, "M25");
  await pause(80);
  check("undone while the player chooses: both windows close", [now("waiting").length, sent.filter(([name]) => name === "closeOverkill").length, hpOf(minions)], [0, 1, [6, 6, 6, 6]]);
}
{
  const { hero, minions } = fight({ players: [anna] });
  handlersOfPlayer.isOverkillOpen = () => new Promise(() => {});
  await midiUse({ attacker: hero, targets: [minions[0]], damage: 12, id: "M26" });
  await pause();
  await now("waiting")[0].press("decide");
  await pause();
  const mine = now("overkill")[0];
  mine.x();
  await pause(STILL_OPEN_MS - 500);
  const before = mine.isOpen;
  await pause(700);
  check("the player's client does not answer: after three seconds the GM's window closes", [before, mine.isOpen], [true, false]);
}
{
  // Real updates take time: the undo arrives while the victims are falling.
  const { hero, minions } = fight();
  for (const minion of minions) {
    const { update } = minion.actor;
    minion.actor.update = async function (...args) { await pause(20); return update.apply(this, args); };
  }
  const [used] = await midiUse({ attacker: hero, targets: [minions[0]], damage: 24, id: "M27" });
  await pause();
  now("overkill")[0].press({ selectedIds: ["g1", "g2", "g3"] });
  await pause(30);
  await undo(minions[0], used, "M27");
  await pause(300);
  check("undone while they fall: everybody is back", [hpOf(minions), minions[0].actor.flags["minion-bang"]?.overkill === undefined], [[6, 6, 6, 6], true]);
}
foundry.applications.api.DialogV2.wait = plainWait;
answers.length = 0;
finish("overkill window");
