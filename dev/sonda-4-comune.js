// Minion! - Sonda 4: parti usate sia dalla sonda del GM sia da quella del giocatore.
import { MB, NAMES, docOf, namesOf, text, until, withTimeout } from "./sonda-3-comune.js";

export const STATE = "sonda4";
export const REPLY = "sonda4";
export const OVERKILL = ".minion-bang-overkill-dialog";
export const HIT = ".minion-bang-hit-dialog";

export const windowWith = selector => Array.from(foundry.applications.instances.values()).find(app => app.rendered && app.element?.querySelector?.(selector)) ?? null;
export const press = (app, action) => app.element.querySelector(`button[data-action="${action}"]`).click();

export async function closeWindows() {
  for (const selector of [OVERKILL, HIT]) for (let app = windowWith(selector); app; app = windowWith(selector)) await app.close();
}

// Aspetta la finestra dell'overkill, legge i minion proposti e conferma.
export async function confirmOverkill(ms) {
  const app = await until(() => windowWith(OVERKILL), ms, 100);
  if (!app) return null;
  const boxes = Array.from(app.element.querySelectorAll('input[name="minion-bang-target"]'));
  const seen = { offered: boxes.length, checked: boxes.filter(box => box.checked).length };
  press(app, "confirm");
  return seen;
}

export async function cast(item, targets) {
  const midiOptions = { configureDialog: false, targetsToUse: new Set(targets), ignoreUserTargets: true };
  const workflow = await withTimeout(MidiQOL.completeItemUse(item,
    { consume: false, create: { measuredTemplate: false }, concentration: { begin: false }, midiOptions }, { configure: false }, {}), 40000, item.name);
  return {
    completed: Boolean(workflow), damage: workflow?.damageTotal ?? null, hits: namesOf(workflow?.hitTargets), saves: namesOf(workflow?.saves),
    targets: Array.from(workflow?.targets ?? []).map(docOf).map(doc => doc?.name), cardUuid: workflow?.itemCardUuid ?? null
  };
}

// L'1 naturale manca sempre: in quel caso si ripete l'attacco.
export async function strike(item, target) {
  let result = null;
  for (let i = 0; i < 5; i++) {
    result = await cast(item, [target]);
    if (result.hits.includes(target.name)) return { ...result, tries: i + 1 };
  }
  return { ...result, tries: 5 };
}

// Quello che si vede su questo client: contatori sui token e stato delle bande nel tracker.
export function readScreen(scene) {
  const badges = {};
  for (const token of scene.tokens) {
    const badge = token.object?.minionBangHits;
    if (NAMES.includes(token.name) && badge && !badge.destroyed) badges[token.name] = badge.text;
  }
  const tracker = Array.from(ui.combat.element?.querySelectorAll(".minion-bang-band-status") ?? []).map(el => ({
    count: el.lastElementChild?.textContent ?? "", up: el.querySelectorAll("i.up").length, down: el.querySelectorAll("i.down").length
  }));
  return { badges, tracker };
}

export const problemText = error => text(error).slice(0, 600);
export { MB };
