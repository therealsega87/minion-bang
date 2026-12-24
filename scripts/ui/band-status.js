import { bandMark } from "../engine/band-colors.js";
import { bandStatus } from "../engine/band-status.js";
import { textColorOn } from "../engine/mark-shapes.js";
import { bandTitle } from "../band-names.js";
import { groupsActive } from "../groups-status.js";
import { isMinionActor, statBlockName } from "../minion-flags.js";
import { CAPTAIN_FLAG, COLOR_FLAG, readGroupFlag } from "../adapters/group-flags.js";
import { groupMode } from "../adapters/group-initiative.js";
import { INITIATIVE_MODES } from "../engine/group-initiative.js";
import { isStanding } from "../adapters/standing.js";
import { scheduleTokenColors } from "../adapters/token-colors.js";
import { errorLog } from "../log.js";
import { hoverBandMarkers } from "./band-markers.js";
import { frameTokens } from "./camera.js";

const OWN = "minion-bang-in-tracker";
const ROW = "minion-bang-band-row";

function make(tag, className, content = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = content;
  return element;
}

function statusElement(status) {
  const element = make("span", `${OWN} minion-bang-band-status`);
  const label = game.i18n.format("MINIONBANG.BandStatus.Label", { standing: status.standing, total: status.total });
  element.setAttribute("aria-label", label);
  element.dataset.tooltip = label;
  for (const up of status.dots ?? []) element.append(make("i", up ? "up" : "down"));
  element.append(make("span", "", `${status.standing}/${status.total}`));
  return element;
}

function markElement(mark, color, tokenIds) {
  // Not a <button>: the modules that restyle the tracker redraw every button in it.
  const button = make("span", `${OWN} minion-bang-disc`, mark);
  button.setAttribute("role", "button");
  button.tabIndex = 0;
  button.dataset.tooltip = game.i18n.localize("MINIONBANG.BandStatus.Find");
  button.setAttribute("aria-label", `${mark}: ${game.i18n.localize("MINIONBANG.BandStatus.Find")}`);
  button.style.setProperty("--minion-bang-band-color", color);
  button.style.setProperty("--minion-bang-band-text", textColorOn(color));
  // dnd5e opens and closes the group with a click anywhere on the row.
  const show = event => {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    frameTokens(tokenIds);
  };
  button.addEventListener("click", show);
  button.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") show(event); });
  return button;
}

function initiativeOf(group, members) {
  const values = [group.initiative, ...members.map(member => member.initiative)];
  return values.find(value => typeof value === "number" && Number.isFinite(value)) ?? null;
}

// The row says the name, the number of the band with its colour, who is standing and the initiative.
// If dnd5e or another module draws it in another way, only the count is added and the rest is left alone.
function rewriteRow(row, { group, members, status, color, mark }) {
  const name = row.querySelector(".group-header .token-name .name");
  const numbers = row.querySelector(".group-numbers");
  const initiative = row.querySelector(".group-header .token-initiative");
  if (!name || !numbers || !initiative || !color || !mark) return false;

  const first = members.find(member => isMinionActor(member.actor)) ?? members[0];
  name.textContent = bandTitle(group.name, statBlockName(first.actor));
  name.prepend(markElement(mark, color, members.map(member => member.tokenId).filter(Boolean)));

  const fallen = status.standing === 0;
  numbers.replaceChildren(fallen ? make("span", OWN, game.i18n.localize("MINIONBANG.BandStatus.Fallen")) : statusElement(status));
  const value = initiativeOf(group, members);
  if (value !== null) initiative.prepend(make("span", `${OWN} minion-bang-initiative`, String(value)));

  row.classList.add(ROW);
  row.classList.toggle("minion-bang-fallen", fallen);
  row.dataset.minionBangGroup = group.id;
  row.style.setProperty("--minion-bang-band-color", color);

  const captain = groupMode(group) === INITIATIVE_MODES.CAPTAIN ? readGroupFlag(group, CAPTAIN_FLAG) : null;
  for (const child of row.querySelectorAll("[data-combatant-id]")) {
    const member = members.find(entry => entry.id === child.dataset.combatantId);
    if (!captain || member?.tokenId !== captain) continue;
    const crown = make("i", `${OWN} minion-bang-icon minion-bang-icon-captain`);
    crown.dataset.tooltip = game.i18n.localize("MINIONBANG.Bands.Captain");
    child.querySelector(".token-name .name")?.prepend(crown);
  }
  if (!row.dataset.minionBangHover) {
    row.dataset.minionBangHover = "1";
    row.addEventListener("mouseenter", () => hoverBandMarkers(members.map(member => member.tokenId)));
    row.addEventListener("mouseleave", () => hoverBandMarkers([]));
  }
  return true;
}

// Writes on each band of minions drawn by dnd5e's tracker, for the GM only. The players see the plain row of dnd5e,
// without number, colour or count: the bands are the GM's business.
export function drawBandStatus(root, combat) {
  if (!root?.querySelectorAll) return 0;
  for (const old of root.querySelectorAll(`.${OWN}`)) old.remove();
  if (!game.user?.isGM || !combat || !groupsActive()) return 0;
  let drawn = 0;
  for (const row of root.querySelectorAll(".combatant-group")) {
    const ids = new Set(Array.from(row.querySelectorAll("[data-combatant-id]")).map(child => child.dataset.combatantId));
    const members = Array.from(ids).map(id => combat.combatants.get(id)).filter(Boolean);
    const groupId = members[0]?._source?.group;
    const group = groupId ? combat.groups?.get(groupId) : null;
    if (!group || !members.some(member => isMinionActor(member.actor))) continue;
    const status = bandStatus(members.map(member => ({ standing: isStanding(member) })));
    if (!rewriteRow(row, { group, members, status, color: readGroupFlag(group, COLOR_FLAG), mark: bandMark(group.name) })) {
      const place = row.querySelector(".group-numbers") ?? row.querySelector(".token-name");
      if (!place) continue;
      place.append(statusElement(status));
    }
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

// Calls back when a minion falls or stands up, with or without a change to its hit points.
export function onMinionStateChange(callback) {
  Hooks.on("updateActor", (actor, changes) => {
    if (changes?.system?.attributes?.hp !== undefined && isMinionActor(actor)) callback();
  });
  for (const hook of ["createActiveEffect", "deleteActiveEffect"]) {
    Hooks.on(hook, effect => {
      if (effect?.statuses?.size && isMinionActor(effect.parent)) callback();
    });
  }
}

export function registerBandStatus() {
  Hooks.on("renderCombatTracker", (app, html) => {
    try {
      drawBandStatus(html?.querySelectorAll ? html : html?.[0], app.viewed ?? game.combat);
    } catch (error) {
      errorLog("The band status could not be drawn:", error);
    }
  });
  onMinionStateChange(() => {
    scheduleRedraw();
    scheduleTokenColors();
  });
}
