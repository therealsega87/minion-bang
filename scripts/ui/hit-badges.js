import { hitsOf } from "../adapters/hit-count.js";
import { currentRules } from "../minion-rules-setting.js";
import { isMinionActor } from "../minion-flags.js";
import { MODULE_ID, errorLog } from "../log.js";

const NAME = "minionBangHits";

export function badgeText(actor, needed) {
  const taken = hitsOf(actor).length;
  if (needed <= 1 || taken === 0 || !isMinionActor(actor)) return null;
  if ((actor.system?.attributes?.hp?.value ?? 0) <= 0) return null;
  return `${taken}/${needed}`;
}

export function refreshBadge(token) {
  if (!token || token.destroyed) return;
  const old = token[NAME];
  if (old && !old.destroyed) old.destroy();
  token[NAME] = null;
  const label = badgeText(token.actor, currentRules().hits);
  if (!label) return;
  const style = CONFIG.canvasTextStyle.clone();
  style.fontSize = Math.max(18, Math.round(Math.min(token.w, token.h) * 0.24));
  const text = new foundry.canvas.containers.PreciseText(label, style);
  text.anchor.set(1, 0);
  text.position.set(token.w - 2, 2);
  text.eventMode = "none";
  token[NAME] = token.addChild(text);
}

function refreshAll() {
  for (const token of canvas.tokens?.placeables ?? []) safely(token);
}

function safely(token) {
  try { refreshBadge(token); } catch (error) { errorLog("The hits taken could not be drawn on the token:", error); }
}

export function registerHitBadges() {
  Hooks.on("canvasReady", refreshAll);
  Hooks.on("drawToken", safely);
  Hooks.on("updateActor", (actor, changes) => {
    if (changes?.flags?.[MODULE_ID] === undefined && changes?.system?.attributes?.hp === undefined) return;
    if (!isMinionActor(actor)) return;
    for (const token of canvas.tokens?.placeables ?? []) if (token.actor?.uuid === actor.uuid) safely(token);
  });
}

export function onRulesChanged() {
  refreshAll();
}
