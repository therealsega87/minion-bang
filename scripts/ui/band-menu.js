import { CAPTAIN_FLAG, LOCK_FLAG, readGroupFlag } from "../adapters/group-flags.js";
import { groupsActive } from "../groups-status.js";
import { isMinionActor } from "../minion-flags.js";
import { MODULE_ID, errorLog } from "../log.js";
import { openBandsWindow } from "./bands-window.js";
import { frameTokens } from "./camera.js";

// The right click on the row of a band. dnd5e's own menu is only for the single creatures.
const HEADER = ".minion-bang-band-row > .group-header";
const EVENT = "minion-bang-menu";
const ready = new WeakSet();

const groupOf = (combat, element) => combat?.groups?.get(element?.closest?.("[data-minion-bang-group]")?.dataset.minionBangGroup) ?? null;
const membersOf = group => Array.from(group?.members ?? []);

export async function rerollBand(combat, group) {
  const members = membersOf(group);
  if (members.length === 0) return false;
  if (readGroupFlag(group, LOCK_FLAG) !== undefined) await group.unsetFlag(MODULE_ID, LOCK_FLAG);
  await combat.updateEmbeddedDocuments("Combatant", members.map(member => ({ _id: member.id, initiative: null })));
  await group.update({ initiative: null });
  const captain = members.find(member => member.tokenId === readGroupFlag(group, CAPTAIN_FLAG));
  await combat.rollInitiative(captain ? [captain.id] : members.map(member => member.id));
  return true;
}

export function menuEntries(getCombat) {
  const run = action => target => {
    const combat = getCombat();
    const group = groupOf(combat, target);
    if (group) Promise.resolve(action(combat, group)).catch(error => errorLog("The menu of the band failed:", error));
  };
  const entry = (key, icon, action) => {
    const label = `MINIONBANG.Tracker.${key}`;
    // Foundry 14 has "label" and "onClick"; Foundry 13 has "name" and "callback".
    if ((game.release?.generation ?? 14) >= 14) return { label, icon, onClick: (event, target) => run(action)(target) };
    return { name: label, icon: `<i class="${icon}"></i>`, callback: target => run(action)(target?.closest ? target : target?.[0]) };
  };
  return [
    entry("MenuFind", "fa-solid fa-location-crosshairs", (combat, group) => frameTokens(membersOf(group).map(member => member.tokenId).filter(Boolean))),
    entry("MenuEdit", "fa-solid fa-pen", () => openBandsWindow()),
    entry("MenuReroll", "fa-solid fa-dice-d20", rerollBand)
  ];
}

export function attachBandMenu(root, app) {
  if (!root?.addEventListener || ready.has(root)) return false;
  ready.add(root);
  const Menu = foundry.applications.ux.ContextMenu.implementation ?? foundry.applications.ux.ContextMenu;
  new Menu(root, HEADER, menuEntries(() => app.viewed ?? game.combat), { eventName: EVENT, jQuery: false, fixed: true });
  root.addEventListener("contextmenu", event => {
    const header = event.target?.closest?.(HEADER);
    const group = header && groupOf(app.viewed ?? game.combat, header);
    if (!group || !membersOf(group).some(member => isMinionActor(member.actor))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    header.dispatchEvent(new PointerEvent(EVENT, { bubbles: true, cancelable: true, clientX: event.clientX, clientY: event.clientY }));
  }, { capture: true });
  return true;
}

export function registerBandMenu() {
  Hooks.on("renderCombatTracker", (app, html) => {
    if (!groupsActive()) return;
    try {
      attachBandMenu(html?.querySelector ? html : html?.[0], app);
    } catch (error) {
      errorLog("The menu of the bands could not be added:", error);
    }
  });
}
