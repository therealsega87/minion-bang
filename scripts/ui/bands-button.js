import { trackerState } from "../engine/tracker-state.js";
import { reconcileAllCombats } from "../adapters/auto-groups.js";
import { eligibleTokens } from "../adapters/band-source.js";
import { getGroupsStatus } from "../groups-status.js";
import { challengeRatingOf, isMinionActor } from "../minion-flags.js";
import { MODULE_ID, errorLog } from "../log.js";
import { openBandsWindow } from "./bands-window.js";

const CLASS = "minion-bang-tracker";
const NO_BANDS_FLAG = "noBands";
const REDRAW_DELAY_MS = 100;
const text = (key, data) => (data ? game.i18n.format(`MINIONBANG.Tracker.${key}`, data) : game.i18n.localize(`MINIONBANG.Tracker.${key}`));

function setting(key) {
  try { return game.settings.get(MODULE_ID, key); } catch { return undefined; }
}

const canBeInBand = token => isMinionActor(token.actor) && challengeRatingOf(token.actor) !== null;

export function readState(combat) {
  const tokens = Array.from(canvas.scene?.tokens ?? []);
  const groups = Array.from(combat?.groups ?? []);
  return trackerState({
    status: getGroupsStatus(),
    suggest: setting("suggestBands") !== false,
    declined: canvas.scene?.getFlag?.(MODULE_ID, NO_BANDS_FLAG) === true,
    hasCombat: Boolean(combat),
    started: combat?.started === true,
    minions: tokens.filter(canBeInBand).length,
    loose: eligibleTokens(tokens).length,
    bands: groups.filter(group => Array.from(group.members ?? []).some(member => isMinionActor(member.actor))).length
  });
}

function make(tag, className, content = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = content;
  return element;
}

function makeButton(className, content, action) {
  const button = make("button", className, content);
  button.type = "button";
  button.addEventListener("click", () => {
    Promise.resolve(action()).catch(error => errorLog("A button of the combat tracker failed:", error));
  });
  return button;
}

function icon(name) {
  const element = make("i", `minion-bang-icon minion-bang-icon-${name}`);
  element.inert = true;
  return element;
}

async function turnBandsOn() {
  await game.settings.set(MODULE_ID, "groupsEnabled", true);
  // The window needs to know the bands made now, or it would use their numbers again.
  await reconcileAllCombats();
  await openBandsWindow();
}

async function declineHere() {
  await canvas.scene?.setFlag?.(MODULE_ID, NO_BANDS_FLAG, true);
  refreshTracker();
}

function makeInvite(count) {
  const box = make("section", `${CLASS} minion-bang-invite`);
  const title = make("strong", "", text("InviteTitle", { count }));
  const buttons = make("div", "minion-bang-invite-buttons");
  buttons.append(
    makeButton("", text("Yes"), turnBandsOn),
    makeButton("", text("No"), declineHere),
    makeButton("minion-bang-invite-never", text("Never"), () => game.settings.set(MODULE_ID, "suggestBands", false))
  );
  box.append(title, make("p", "hint", text("InviteText")), buttons);
  return box;
}

export function drawTrackerPart(root, state) {
  if (!root?.querySelector) return null;
  for (const old of root.querySelectorAll(`.${CLASS}`)) old.remove();
  if (state.kind === "none") return null;
  const host = root.querySelector(".combat-tracker-header") ?? root.querySelector("header") ?? root;
  if (state.kind === "invite") {
    const invite = makeInvite(state.count);
    host.append(invite);
    return invite;
  }
  if (state.kind === "icon") {
    const button = makeButton(`${CLASS} inline-control combat-control icon`, "", openBandsWindow);
    button.append(icon("band"));
    button.setAttribute?.("aria-label", text("Edit"));
    button.dataset.tooltip = text("Edit");
    const more = root.querySelector(".encounter-context-menu");
    if (more?.before) more.before(button);
    else host.append(button);
    return button;
  }
  const button = makeButton(`${CLASS} minion-bang-bands-button`, "", openBandsWindow);
  button.append(icon("band"), make("span", "", text(state.kind === "add" ? "Add" : "Split", { count: state.count })));
  host.append(button);
  return button;
}

function draw(app, root) {
  try {
    drawTrackerPart(root, readState(app?.viewed ?? game.combat));
  } catch (error) {
    errorLog("The bands could not be shown in the combat tracker:", error);
  }
}

let timer = null;
// Tokens come and go without the tracker being drawn again.
export function refreshTracker() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    for (const app of [ui.combat, ui.combat?.popout]) if (app?.element) draw(app, app.element);
  }, REDRAW_DELAY_MS);
}

export function registerBandsButton() {
  if (!game.user?.isGM) return;
  Hooks.on("renderCombatTracker", (app, html) => draw(app, html?.querySelector ? html : html?.[0]));
  for (const hook of ["createToken", "deleteToken", "canvasReady"]) Hooks.on(hook, refreshTracker);
}
