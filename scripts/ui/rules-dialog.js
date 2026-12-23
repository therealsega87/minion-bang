import { CUSTOM_PROFILE, FLEE_MORTALS, MAX_HITS, changedRules, OVERKILL_SOURCES, PROFILES, normalizeRules, profileOf, ruleChoices } from "../engine/minion-rules.js";
import { currentRules, saveRules } from "../minion-rules-setting.js";
import { MODULE_ID, errorLog } from "../log.js";
import { inlineHints } from "./inline-hints.js";

const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/rules-dialog.hbs`;
const FALL_RULES = ["attackHit", "failedSave", "savedSave", "otherEffect"];
const OVERKILL_RULES = ["overkillTargets", "overkillReach", "overkillCount", "opportunity", "chooser"];
const text = key => game.i18n.localize(`MINIONBANG.Rules.${key}`);

function choiceField(name, value) {
  return {
    name, label: text(`${name}.Label`),
    choices: ruleChoices(name).map(choice => ({ value: choice, selected: choice === value, label: text(`${name}.${choice}`) }))
  };
}

function damageTypes(excluded) {
  return Object.entries(CONFIG.DND5E?.damageTypes ?? {})
    .map(([value, { label }]) => ({ value, label: label ?? value, checked: excluded.includes(value) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

function originalText(name) {
  const value = FLEE_MORTALS[name];
  if (name === "hits") return String(value);
  if (name === "traitsFirst") return text(value ? "On" : "Off");
  if (name === "excludedTypes") return text("None");
  if (Array.isArray(value)) return value.map(entry => text(`${name}.${entry}`)).join(", ");
  return text(`${name}.${value}`);
}

export function rulesContext(rules, preselect = true) {
  const profile = profileOf(rules);
  return {
    profiles: [...Object.keys(PROFILES), CUSTOM_PROFILE].map(value => ({ value, custom: value === CUSTOM_PROFILE, selected: value === profile, label: text(`Profile.${value}`) })),
    fall: FALL_RULES.map(name => choiceField(name, rules[name])),
    hits: Array.from({ length: MAX_HITS }, (_, i) => ({ value: i + 1, selected: i + 1 === rules.hits })),
    traitsFirst: rules.traitsFirst,
    sources: OVERKILL_SOURCES.map(value => ({ value, label: text(`overkillSources.${value}`), checked: rules.overkillSources.includes(value) })),
    overkill: OVERKILL_RULES.map(name => choiceField(name, rules[name])),
    types: damageTypes(rules.excludedTypes),
    preselect,
    explain: choiceField("explain", rules.explain)
  };
}

export function readRules(root) {
  const checked = name => Array.from(root.querySelectorAll(`input[data-rule-list="${name}"]`)).filter(input => input.checked).map(input => input.value);
  const raw = { traitsFirst: root.querySelector("input[data-rule-traits]").checked, excludedTypes: checked("excludedTypes"), overkillSources: checked("overkillSources") };
  for (const select of root.querySelectorAll("select[data-rule]")) raw[select.dataset.rule] = select.value;
  return normalizeRules(raw);
}

export function showRules(root, rules) {
  for (const select of root.querySelectorAll("select[data-rule]")) {
    if (select.dataset.rule !== "explain") select.value = String(rules[select.dataset.rule]);
  }
  root.querySelector("input[data-rule-traits]").checked = rules.traitsFirst;
  for (const name of ["excludedTypes", "overkillSources"]) {
    for (const input of root.querySelectorAll(`input[data-rule-list="${name}"]`)) input.checked = rules[name].includes(input.value);
  }
}

// Marks what differs from Flee, Mortals!, with the original value, and what has no effect right now.
export function refreshRules(root) {
  const rules = readRules(root);
  const changed = changedRules(rules);
  for (const note of root.querySelectorAll("p[data-rule-note]")) {
    const name = note.dataset.ruleNote;
    note.hidden = !changed.includes(name);
    note.textContent = note.hidden ? "" : game.i18n.format("MINIONBANG.Rules.Changed", { original: originalText(name) });
  }
  const custom = root.querySelector("option[data-custom]");
  if (custom) custom.textContent = changed.length ? game.i18n.format("MINIONBANG.Rules.CustomCount", { count: changed.length }) : text("Profile.custom");
  const types = root.querySelector("span[data-types-count]");
  if (types) types.textContent = rules.excludedTypes.length ? String(rules.excludedTypes.length) : text("None");
  const preselect = root.querySelector("input[data-preselect]");
  if (preselect) preselect.disabled = rules.chooser === "auto";
}

// Picking a profile fills the form; changing any rule moves the profile to the one the form now matches.
export function bindProfile(root) {
  const profile = root.querySelector("select[data-profile]");
  profile.addEventListener("change", () => {
    if (PROFILES[profile.value]) showRules(root, normalizeRules(PROFILES[profile.value]));
    refreshRules(root);
  });
  for (const field of root.querySelectorAll("select[data-rule], input[data-rule-traits], input[data-rule-list]")) {
    field.addEventListener("change", () => {
      profile.value = profileOf(readRules(root));
      refreshRules(root);
    });
  }
  refreshRules(root);
}

export async function openRulesDialog() {
  const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE_PATH, rulesContext(currentRules(), game.settings.get(MODULE_ID, "autoSelectProposal")));
  const answer = await foundry.applications.api.DialogV2.wait({
    window: { title: "MINIONBANG.Rules.Title", icon: "fa-solid fa-scale-balanced" },
    position: { width: 640, top: 30 },
    content,
    buttons: [
      { action: "save", label: "MINIONBANG.Rules.Save", icon: "fa-solid fa-check", default: true, callback: (event, button) => ({ rules: readRules(button.form), preselect: button.form.querySelector("input[data-preselect]").checked }) },
      { action: "cancel", label: "MINIONBANG.Rules.Cancel", icon: "fa-solid fa-xmark", callback: () => null }
    ],
    rejectClose: false,
    render: (event, dialog) => {
      bindProfile(dialog.element);
      inlineHints(dialog.element);
    }
  });
  if (!answer || typeof answer !== "object") return false;
  const { rules, preselect } = answer;
  try {
    await saveRules(rules);
    if (preselect !== game.settings.get(MODULE_ID, "autoSelectProposal")) await game.settings.set(MODULE_ID, "autoSelectProposal", preselect);
  } catch (error) {
    errorLog("Minion rules not saved:", error);
    ui.notifications.error(text("NotSaved"));
    return false;
  }
  ui.notifications.info(game.i18n.format("MINIONBANG.Rules.Saved", { profile: text(`Profile.${profileOf(rules)}`) }));
  return true;
}
