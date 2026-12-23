import { highlightCandidates, setCandidateStrength, setCandidateHover, clearHighlights } from "./map-highlight.js";
import { damageSplit, letterCandidates } from "../engine/overkill-view.js";
import { bindSelectionLimit } from "./selection-binding.js";
import { createDialogRegistry } from "./dialog-registry.js";
import { MODULE_ID } from "../log.js";

const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/overkill-dialog.hbs`;
const overkillDialogs = createDialogRegistry();

function readAnswer(form) {
  const checked = form.querySelectorAll('input[name="minion-bang-target"]:checked');
  return { selectedIds: Array.from(checked).map(el => el.value) };
}

const PANEL_WIDTH = 400;

// The panel sits on the right, next to Foundry's sidebar, so the map stays visible.
export function panelPosition(viewportWidth, sidebarWidth) {
  const width = Number.isFinite(viewportWidth) ? viewportWidth : 1280;
  const sidebar = Number.isFinite(sidebarWidth) ? sidebarWidth : 0;
  return { width: PANEL_WIDTH, left: Math.max(16, Math.round(width - sidebar - PANEL_WIDTH - 24)), top: 80 };
}

function sidebarWidth() {
  const element = globalThis.ui?.sidebar?.element;
  const rect = element?.getBoundingClientRect?.();
  return rect && Number.isFinite(rect.width) ? rect.width : 0;
}

const text = (key, data) => (data ? game.i18n.format(`MINIONBANG.Overkill.${key}`, data) : game.i18n.localize(`MINIONBANG.Overkill.${key}`));

// The numbers behind the choice, for who wants to check them.
function calculationText({ attackerName, weaponName, damage, excess, hpEach }) {
  const split = damageSplit({ damage, excess });
  return split.show
    ? text("Calculation", { attacker: attackerName, weapon: weaponName, damage, target: split.target, excess, hp: hpEach })
    : text("Source", { attacker: attackerName, weapon: weaponName });
}

const guarded = new WeakSet();

// Closed by hand (the X or Escape), the window first asks mayClose. The buttons and closeOverkillDialog always close it.
function guardClose(dialog, mayClose) {
  if (typeof mayClose !== "function" || guarded.has(dialog)) return;
  guarded.add(dialog);
  const close = dialog.close;
  let asking = false;
  dialog.close = async function (options = {}) {
    if (options.submitted || options.minionBang) return close.call(this, options);
    if (asking) return this;
    asking = true;
    try {
      if (!(await mayClose())) return this;
    } finally {
      asking = false;
    }
    return close.call(this, options);
  };
}

export async function promptOverkillDialog(payload, { mayClose = null } = {}) {
  const { requestId, attackerName, proposed, others, shortfall, maxSelectable, autoSelect = true, distanceUnits = "ft",
    askOpportunityAttack = false, fallenNames = [] } = payload;
  const lettered = letterCandidates(proposed, others);
  // "All those in range" has no limit but the list.
  const limit = Math.min(Number.isFinite(maxSelectable) ? maxSelectable : lettered.length, lettered.length);
  const limitText = selected => text("Limit", { max: limit, selected });
  const confirmText = count => text("ConfirmCount", { count });
  const formatDistance = d => `${Math.round(d * 10) / 10} ${distanceUnits}`;

  const proposedSet = new Set(proposed.map(c => c.id));
  const candidates = lettered.map(c => ({
    ...c,
    checked: proposedSet.has(c.id) && autoSelect,
    distanceLabel: formatDistance(c.distance),
    hasBearing: Number.isFinite(c.bearing)
  }));
  const labels = new Map(lettered.map(c => [c.id, c.letter]));
  const chosenAtOpen = autoSelect ? Math.min(proposed.length, limit) : 0;

  const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE_PATH, {
    headline: limit === 1 ? text("HeadlineOne") : text("Headline", { count: limit }),
    calculation: calculationText(payload),
    candidates, shortfall,
    fallenText: fallenNames.length > 0 ? text("Fallen", { names: fallenNames.join(", ") }) : "",
    opportunityText: askOpportunityAttack ? text("OpportunityHint", { attacker: attackerName }) : "",
    bearingTitle: text("Bearing"),
    limitText: limitText(chosenAtOpen)
  });

  const proposedIds = proposed.map(c => c.id);
  const otherIds = others.map(c => c.id);
  if (autoSelect) highlightCandidates(proposedIds, otherIds, labels);
  else highlightCandidates([], [...proposedIds, ...otherIds], labels);

  let result;
  try {
    result = await foundry.applications.api.DialogV2.wait({
      window: { title: "MINIONBANG.Overkill.Title", icon: "minion-bang-icon minion-bang-icon-overkill" },
      classes: ["minion-bang-overkill-window", "minion-bang-panel"],
      position: panelPosition(globalThis.innerWidth, sidebarWidth()),
      content,
      buttons: [
        {
          action: "confirm",
          label: confirmText(chosenAtOpen),
          icon: "minion-bang-icon minion-bang-icon-overkill",
          default: true,
          callback: (event, button) => readAnswer(button.form)
        },
        { action: "cancel", label: "MINIONBANG.Overkill.NobodyElse", icon: "fa-solid fa-xmark", callback: () => null }
      ],
      rejectClose: false,
      render: (event, dialog) => {
        guardClose(dialog, mayClose);
        overkillDialogs.add(requestId, dialog);
        const limitLine = dialog.element.querySelector(".minion-bang-limit");
        const confirm = dialog.element.querySelector('button[data-action="confirm"]');
        const confirmLabel = dialog.element.querySelector('button[data-action="confirm"] span') ?? confirm;
        for (const row of dialog.element.querySelectorAll("[data-candidate]")) {
          row.addEventListener("mouseenter", () => setCandidateHover(row.dataset.candidate, true));
          row.addEventListener("mouseleave", () => setCandidateHover(row.dataset.candidate, false));
        }
        bindSelectionLimit(dialog.element, {
          max: limit,
          onChange: (id, checked) => setCandidateStrength(id, checked),
          onCount: count => {
            if (limitLine) limitLine.textContent = limitText(count);
            if (confirmLabel) confirmLabel.textContent = confirmText(count);
            // With nobody chosen, "Nobody else falls" is the button that says it.
            if (confirm) confirm.disabled = count === 0;
          }
        });
      }
    });
  } finally {
    overkillDialogs.remove(requestId);
    clearHighlights();
  }

  return result && typeof result === "object" ? result : null;
}

export function closeOverkillDialog(requestId) {
  overkillDialogs.close(requestId);
}

export function isOverkillDialogOpen(requestId) {
  return overkillDialogs.has(requestId);
}
