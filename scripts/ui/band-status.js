import { bandStatus } from "../engine/band-status.js";
import { groupsActive } from "../groups-status.js";
import { isMinionActor } from "../minion-flags.js";
import { readGroupFlag, COLOR_FLAG } from "../adapters/group-flags.js";
import { errorLog } from "../log.js";

const CLASS = "minion-bang-band-status";

function isStanding(combatant) {
  if (combatant.isDefeated) return false;
  const hp = combatant.actor?.system?.attributes?.hp?.value;
  return typeof hp !== "number" || hp > 0;
}

function statusElement(status, color) {
  const element = document.createElement("span");
  element.className = CLASS;
  const label = game.i18n.format("MINIONBANG.BandStatus.Label", { standing: status.standing, total: status.total });
  element.setAttribute("aria-label", label);
  element.dataset.tooltip = label;
  if (color) element.style.setProperty("--minion-bang-band-color", color);
  for (const up of status.dots ?? []) {
    const dot = document.createElement("i");
    dot.className = up ? "up" : "down";
    element.append(dot);
  }
  const count = document.createElement("span");
  count.textContent = `${status.standing}/${status.total}`;
  element.append(count);
  return element;
}

// Writes the count next to each band of minions drawn by dnd5e's tracker. Only the members this client can see
// in the tracker are counted: hidden ones stay hidden.
export function drawBandStatus(root, combat) {
  if (!root?.querySelectorAll) return 0;
  for (const old of root.querySelectorAll(`.${CLASS}`)) old.remove();
  if (!combat || !groupsActive()) return 0;
  let drawn = 0;
  for (const row of root.querySelectorAll(".combatant-group")) {
    const ids = new Set(Array.from(row.querySelectorAll("[data-combatant-id]")).map(child => child.dataset.combatantId));
    const members = Array.from(ids).map(id => combat.combatants.get(id)).filter(Boolean);
    const groupId = members[0]?._source?.group;
    const group = groupId ? combat.groups?.get(groupId) : null;
    if (!group || !members.some(member => isMinionActor(member.actor))) continue;
    const place = row.querySelector(".group-numbers") ?? row.querySelector(".token-name");
    if (!place) continue;
    place.append(statusElement(bandStatus(members.map(member => ({ standing: isStanding(member) }))), readGroupFlag(group, COLOR_FLAG)));
    drawn += 1;
  }
  return drawn;
}

function redraw() {
  const tracker = ui.combat;
  for (const app of new Set([tracker, tracker?.popout].filter(Boolean))) {
    if (app.element) drawBandStatus(app.element, app.viewed ?? game.combat);
  }
}

let timer = null;
function scheduleRedraw() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try { redraw(); } catch (error) { errorLog("The band status could not be redrawn:", error); }
  }, 100);
}

export function registerBandStatus() {
  Hooks.on("renderCombatTracker", (app, html) => {
    try {
      drawBandStatus(html?.querySelectorAll ? html : html?.[0], app.viewed ?? game.combat);
    } catch (error) {
      errorLog("The band status could not be drawn:", error);
    }
  });
  Hooks.on("updateActor", (actor, changes) => {
    if (changes?.system?.attributes?.hp !== undefined && isMinionActor(actor)) scheduleRedraw();
  });
  // The Dead status can come or go without any change to the hit points.
  for (const hook of ["createActiveEffect", "deleteActiveEffect"]) {
    Hooks.on(hook, effect => {
      if (effect?.statuses?.size && isMinionActor(effect.parent)) scheduleRedraw();
    });
  }
}
