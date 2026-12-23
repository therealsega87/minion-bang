import { MINION_FLAG_KEY, isMinionActor, isMinionFromBook, setManualMinionFlag } from "../minion-flags.js";

export function registerMinionCharacterFlag() {
  CONFIG.DND5E.characterFlags[MINION_FLAG_KEY] = {
    name: game.i18n.localize("MINIONBANG.Flag.Name"),
    hint: game.i18n.localize("MINIONBANG.Flag.Hint"),
    section: game.i18n.localize("MINIONBANG.Flag.Section"),
    type: Boolean
  };
}

// The button works on every selected token, not only on the one with the menu open.
export function toggleTargets(token, controlled = []) {
  const tokens = controlled.some(entry => entry === token) ? controlled : [token];
  const actors = new Map(tokens.filter(entry => entry?.actor).map(entry => [entry.actor.uuid ?? entry.id, entry.actor]));
  return [...actors.values()].filter(actor => !isMinionFromBook(actor));
}

function tooltip(actor, count) {
  const first = game.i18n.localize(isMinionFromBook(actor) ? "MINIONBANG.Hud.FromBook" : "MINIONBANG.Hud.Toggle");
  return count > 1 ? `${first}<br>${game.i18n.format("MINIONBANG.Hud.Several", { count })}` : first;
}

export function registerMinionTokenHudToggle() {
  Hooks.on("renderTokenHUD", (app, html) => {
    if (!game.user.isGM) return;
    const actor = app.object?.actor;
    if (!actor) return;

    const root = html instanceof HTMLElement ? html : html?.[0];
    const container = root?.querySelector(".col.right") ?? root;
    if (!container) return;

    const targets = () => toggleTargets(app.object, canvas.tokens?.controlled ?? []);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "control-icon minion-bang-toggle";
    button.classList.toggle("active", isMinionActor(actor));
    button.dataset.tooltipHtml = tooltip(actor, targets().length);
    button.setAttribute("aria-label", game.i18n.localize("MINIONBANG.Flag.Name"));
    button.setAttribute("aria-pressed", String(isMinionActor(actor)));
    const icon = document.createElement("i");
    icon.className = "minion-bang-icon minion-bang-icon-minion";
    icon.inert = true;
    button.append(icon);
    button.addEventListener("click", async event => {
      event.preventDefault();
      event.stopPropagation();
      const on = !isMinionActor(actor);
      const list = targets();
      if (list.length === 0) return;
      // With the menu open on a minion of the book, the others follow what most of them are not yet.
      const wanted = isMinionFromBook(actor) ? !list.every(isMinionActor) : on;
      for (const target of list) await setManualMinionFlag(target, wanted);
      button.classList.toggle("active", isMinionActor(actor));
      button.setAttribute("aria-pressed", String(isMinionActor(actor)));
    });

    container.appendChild(button);
  });
}
