import { FakeElement, makeDocument } from "./helpers/fake-dom.mjs";
import { check, finish, newFight, settings, startCombat } from "./helpers/fight.mjs";
globalThis.document = makeDocument();
FakeElement.prototype.setAttribute = function (name, value) { this.attrs[name] = value; };
Object.defineProperty(FakeElement.prototype, "style", { get() { return (this.styles ??= { setProperty: (k, v) => { this.styles[k] = v; } }); } });

const { drawBandStatus } = await import("../scripts/ui/band-status.js");
const { badgeText } = await import("../scripts/ui/hit-badges.js");

// What dnd5e's tracker draws: one row per group, with the rows of its members inside.
function tracker(groups) {
  const root = new FakeElement();
  for (const tokens of groups) {
    const row = new FakeElement({ className: "combatant combatant-group" });
    row.append(new FakeElement({ className: "group-numbers" }));
    for (const token of tokens) row.append(new FakeElement({ className: "combatant", dataset: { combatantId: `c${token.id}` } }));
    root.append(row);
  }
  return root;
}
const read = root => root.querySelectorAll(".minion-bang-band-status").map(el => [el.children.filter(c => c.tag === "i").map(c => c.className).join(" "), el.children.at(-1).textContent]);

const { hero, minions } = newFight();
startCombat([hero, ...minions], [minions]);
settings.groupsEnabled = true;
const root = tracker([minions]);
check("a full band: four dots", [drawBandStatus(root, game.combat), read(root)], [1, [["up up up up", "4/4"]]]);
game.user.isGM = false;
check("a player sees the plain row of dnd5e", [drawBandStatus(root, game.combat), read(root)], [0, []]);
game.user.isGM = true;
drawBandStatus(root, game.combat);
minions[1].actor.system.attributes.hp.value = 0;
game.combat.combatants.get("cg2").isDefeated = true;
drawBandStatus(root, game.combat);
check("one at 0 hit points and one defeated: two left, drawn once", read(root), [["up up down down", "2/4"]]);
minions[1].actor.system.attributes.hp.value = 6;
drawBandStatus(root, game.combat);
check("one stands up again", read(root), [["up up up down", "3/4"]]);
check("the count is readable without the colours", root.querySelector(".minion-bang-band-status").attrs["aria-label"], 'MINIONBANG.BandStatus.Label {"standing":3,"total":4}');
const partial = tracker([minions.slice(0, 2)]);
drawBandStatus(partial, game.combat);
check("members the tracker doesn't show are not counted", read(partial), [["up up", "2/2"]]);
for (const token of minions) token.actor.flags = {};
drawBandStatus(root, game.combat);
check("a group with no minion: nothing", read(root), []);
settings.groupsEnabled = false;
check("shared turns and bands off: nothing", drawBandStatus(root, game.combat), 0);
check("no combat: nothing", drawBandStatus(root, null), 0);

const minion = { flags: { dnd5e: { minionBangMinion: true }, "minion-bang": { hits: ["a"] } }, system: { attributes: { hp: { value: 6 } } } };
check("hit badge: shown only when hits are counted and the minion is up", [badgeText(minion, 2), badgeText(minion, 1), badgeText({ ...minion, system: { attributes: { hp: { value: 0 } } } }, 2), badgeText({ ...minion, flags: { dnd5e: { minionBangMinion: true } } }, 2)], ["1/2", null, null, null]);

finish("band status");
