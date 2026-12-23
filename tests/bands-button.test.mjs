import { FakeElement, makeDocument } from "./helpers/fake-dom.mjs";
import { check, finish, settings } from "./helpers/fight.mjs";
import { trackerState } from "../scripts/engine/tracker-state.js";

globalThis.document = makeDocument();
const { drawTrackerPart, readState, registerBandsButton } = await import("../scripts/ui/bands-button.js");

const base = { status: "on", suggest: true, declined: false, hasCombat: true, started: false, minions: 14, loose: 0, bands: 0 };
const kind = change => { const s = trackerState({ ...base, ...change }); return s.count === undefined ? s.kind : `${s.kind} ${s.count}`; };
check("bands on: split, add, small icon or nothing", [kind({ loose: 14 }), kind({ loose: 3, bands: 2 }), kind({ bands: 3 }), kind({ minions: 0 })], ["split 14", "add 3", "icon", "none"]);
check("bands off: the invitation, while a combat is prepared", [kind({ status: "off" }), kind({ status: "off", hasCombat: false }), kind({ status: "off", started: true })], ["invite 14", "none", "none"]);
check("bands off: not with one minion, not after a no, not after never", [kind({ status: "off", minions: 1 }), kind({ status: "off", declined: true }), kind({ status: "off", suggest: false })], ["none", "none", "none"]);
check("another module runs the groups: nothing", kind({ status: "blocked", loose: 14 }), "none");

function tracker() {
  const root = new FakeElement({ tag: "section" });
  const header = new FakeElement({ tag: "header", className: "combat-tracker-header" });
  const controls = new FakeElement({ className: "control-buttons" });
  root.append(header);
  header.append(controls);
  return { root, header };
}
{
  const { root, header } = tracker();
  drawTrackerPart(root, { kind: "split", count: 14 });
  const button = drawTrackerPart(root, { kind: "split", count: 14 });
  check("drawn twice, there is one button, with the count", [header.children.length, button.children[1].textContent], [2, 'MINIONBANG.Tracker.Split {"count":14}']);
  check("nothing to show: the button goes away", [drawTrackerPart(root, { kind: "none" }), header.children.length], [null, 1]);
  const invite = drawTrackerPart(root, { kind: "invite", count: 14 });
  check("the invitation has three answers", invite.querySelectorAll("button").map(b => b.textContent), ["MINIONBANG.Tracker.Yes", "MINIONBANG.Tracker.No", "MINIONBANG.Tracker.Never"]);
  const saved = [];
  game.settings.set = async (id, key, value) => { saved.push([key, value]); };
  canvas.scene.setFlag = async (id, key, value) => { saved.push([key, value]); };
  const [, no, never] = invite.querySelectorAll("button");
  no.fire("click"); never.fire("click");
  check("no is for this scene, never for the world", saved, [["noBands", true], ["suggestBands", false]]);
}
check("a missing root is ignored", [drawTrackerPart(null, { kind: "icon" }), drawTrackerPart({}, { kind: "icon" })], [null, null]);

{
  const minion = id => ({ id, actor: { flags: { dnd5e: { minionBangMinion: true } }, system: { details: { cr: 1 } } } });
  const plain = { id: "p", actor: { flags: {}, system: { details: { cr: 1 } } } };
  canvas.scene.tokens = [minion("a"), minion("b"), minion("c"), plain];
  settings.groupsEnabled = true;
  const combat = { combatants: [{ tokenId: "a" }], groups: [{ members: [{ actor: minion("a").actor }] }, { members: [{ actor: plain.actor }] }] };
  game.combat = combat;
  check("the state is read from the scene and the combat", readState(combat), { kind: "add", count: 2 });
  settings.groupsEnabled = false;
  check("bands off: every minion counts, in the combat or not", readState(combat), { kind: "invite", count: 3 });
}
{
  const { root, header } = tracker();
  registerBandsButton();
  Hooks.callAll("renderCombatTracker", { viewed: game.combat }, [root]);
  check("the tracker is watched, jQuery-like argument included", header.children.length, 2);
}
{
  game.user.isGM = false;
  const { root, header } = tracker();
  const seen = [];
  const on = Hooks.on;
  Hooks.on = name => seen.push(name);
  registerBandsButton();
  Hooks.on = on;
  check("a player never gets it", [seen, header.children.length], [[], 1]);
}
finish("tracker button");
