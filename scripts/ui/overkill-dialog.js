import { highlightCandidates, setCandidateStrength, setCandidateHover, clearHighlights } from "./map-highlight.js";
import { damageSplit, numberCandidates } from "../engine/overkill-view.js";
import { bindSelectionLimit } from "./selection-binding.js";
import { MODULE_ID, debugLog, escapeHtml } from "../log.js";

const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/overkill-dialog.hbs`;
const openOverkillDialogs = new Map();

function readAnswer(form) {
  const checked = form.querySelectorAll('input[name="minion-bang-target"]:checked');
  const opportunity = form.querySelector('input[name="minion-bang-opportunity"]:checked');
  return {
    selectedIds: Array.from(checked).map(el => el.value),
    opportunityAttack: opportunity?.value === "yes"
  };
}

const PANEL_WIDTH = 380;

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

export async function promptOverkillDialog(payload) {
  const { requestId, attackerName, hitTokenName, hitTokenImg, weaponName, proposed, others, shortfall,
    maxSelectable, autoSelect = true, distanceUnits = "ft", askOpportunityAttack = false,
    damage = null, excess = null, hpEach = null } = payload;
  const limitText = selected => game.i18n.format("MINIONBANG.Overkill.Limit", { max: maxSelectable, selected });
  const confirmText = count => (count > 0
    ? game.i18n.format("MINIONBANG.Overkill.ConfirmCount", { count })
    : game.i18n.localize("MINIONBANG.Overkill.Confirm"));
  const formatDistance = d => `${Math.round(d * 10) / 10} ${distanceUnits}`;

  const numbered = numberCandidates(proposed, others);
  const proposedSet = new Set(proposed.map(c => c.id));
  const candidates = numbered.map(c => ({
    ...c,
    checked: proposedSet.has(c.id) && autoSelect,
    distanceLabel: formatDistance(c.distance),
    hasBearing: Number.isFinite(c.bearing)
  }));
  const labels = new Map(numbered.map(c => [c.id, String(c.number)]));

  const introHtml = game.i18n.format("MINIONBANG.Overkill.Intro", {
    attacker: escapeHtml(attackerName),
    target: escapeHtml(hitTokenName),
    weapon: escapeHtml(weaponName)
  });

  const bar = damageSplit({ damage, excess });
  const damageText = bar.show
    ? game.i18n.format("MINIONBANG.Overkill.Damage", { weapon: weaponName, damage, excess })
    : "";
  const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE_PATH, {
    introHtml, hitTokenName, hitTokenImg, candidates, shortfall, askOpportunityAttack, maxSelectable,
    bar, damageText,
    countTitle: game.i18n.format("MINIONBANG.Overkill.CountTitle", { count: maxSelectable }),
    bearingTitle: game.i18n.localize("MINIONBANG.Overkill.Bearing"),
    barTargetText: bar.show ? game.i18n.format("MINIONBANG.Overkill.BarTarget", { hp: bar.target }) : "",
    barOverkillText: bar.show ? game.i18n.format("MINIONBANG.Overkill.BarOverkill", { excess, count: maxSelectable, hp: hpEach }) : "",
    limitText: limitText(autoSelect ? proposed.length : 0)
  });

  const proposedIds = proposed.map(c => c.id);
  const otherIds = others.map(c => c.id);
  if (autoSelect) highlightCandidates(proposedIds, otherIds, labels);
  else highlightCandidates([], [...proposedIds, ...otherIds], labels);

  let result;
  try {
    result = await foundry.applications.api.DialogV2.wait({
      window: { title: "MINIONBANG.Overkill.Title", icon: "fa-solid fa-skull-crossbones" },
      classes: ["minion-bang-overkill-window", "minion-bang-panel"],
      position: panelPosition(globalThis.innerWidth, sidebarWidth()),
      content,
      buttons: [
        {
          action: "confirm",
          label: confirmText(autoSelect ? Math.min(proposed.length, maxSelectable) : 0),
          icon: "fa-solid fa-check",
          default: true,
          callback: (event, button) => readAnswer(button.form)
        },
        { action: "cancel", label: "MINIONBANG.Overkill.Cancel", icon: "fa-solid fa-xmark", callback: () => null }
      ],
      rejectClose: false,
      render: (event, dialog) => {
        if (requestId) openOverkillDialogs.set(requestId, dialog);
        const limitLine = dialog.element.querySelector(".minion-bang-limit");
        const list = dialog.element.querySelector(".minion-bang-candidates");
        const allIds = [...proposed, ...others].map(c => c.id);
        const confirmLabel = dialog.element.querySelector('button[data-action="confirm"] span')
          ?? dialog.element.querySelector('button[data-action="confirm"]');
        for (const row of dialog.element.querySelectorAll("[data-candidate]")) {
          row.addEventListener("mouseenter", () => setCandidateHover(row.dataset.candidate, true));
          row.addEventListener("mouseleave", () => setCandidateHover(row.dataset.candidate, false));
        }
        bindSelectionLimit(dialog.element, {
          max: maxSelectable,
          onChange: (id, checked) => setCandidateStrength(id, checked),
          onCount: count => {
            if (limitLine) limitLine.textContent = limitText(count);
            if (confirmLabel) confirmLabel.textContent = confirmText(count);
          },
          onLockChange: (locked, selectedIds) => {
            list?.classList.toggle("minion-bang-locked", locked);
            if (locked) {
              clearHighlights();
              if (limitLine) limitLine.textContent = game.i18n.localize("MINIONBANG.Overkill.Locked");
              debugLog("Opportunity attack chosen in the dialog: overkill choices locked.");
            } else {
              highlightCandidates(selectedIds, allIds.filter(id => !selectedIds.includes(id)), labels);
              debugLog("Opportunity attack unchosen in the dialog: overkill choices restored.");
            }
          }
        });
      }
    });
  } finally {
    if (requestId) openOverkillDialogs.delete(requestId);
    clearHighlights();
  }

  return result && typeof result === "object" ? result : null;
}

export function closeOverkillDialog(requestId) {
  openOverkillDialogs.get(requestId)?.close();
}
