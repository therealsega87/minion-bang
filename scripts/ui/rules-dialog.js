import { CUSTOM_PROFILE, MAX_HITS, OVERKILL_SOURCES, PROFILES, normalizeRules, profileOf, ruleChoices } from "../engine/minion-rules.js";
import { currentRules, saveRules } from "../minion-rules-setting.js";
import { MODULE_ID, errorLog } from "../log.js";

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

export function rulesContext(rules) {
  const profile = profileOf(rules);
  return {
    profiles: [...Object.keys(PROFILES), CUSTOM_PROFILE].map(value => ({ value, selected: value === profile, label: text(`Profile.${value}`) })),
    fall: FALL_RULES.map(name => choiceField(name, rules[name])),
    hits: Array.from({ length: MAX_HITS }, (_, i) => ({ value: i + 1, selected: i + 1 === rules.hits })),
    traitsFirst: rules.traitsFirst,
    sources: OVERKILL_SOURCES.map(value => ({ value, label: text(`overkillSources.${value}`), checked: rules.overkillSources.includes(value) })),
    overkill: OVERKILL_RULES.map(name => choiceField(name, rules[name])),
    types: damageTypes(rules.excludedTypes),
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

// Picking a profile fills the form; changing any rule moves the profile to the one the form now matches.
export function bindProfile(root) {
  const profile = root.querySelector("select[data-profile]");
  profile.addEventListener("change", () => {
    if (PROFILES[profile.value]) showRules(root, normalizeRules(PROFILES[profile.value]));
  });
  for (const field of root.querySelectorAll("select[data-rule], input[data-rule-traits], input[data-rule-list]")) {
    field.addEventListener("change", () => { profile.value = profileOf(readRules(root)); });
  }
}

export async function openRulesDialog() {
  const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE_PATH, rulesContext(currentRules()));
  const rules = await foundry.applications.api.DialogV2.wait({
    window: { title: "MINIONBANG.Rules.Title", icon: "fa-solid fa-scale-balanced" },
    position: { width: 560, top: 30 },
    content,
    buttons: [
      { action: "save", label: "MINIONBANG.Rules.Save", icon: "fa-solid fa-check", default: true, callback: (event, button) => readRules(button.form) },
      { action: "cancel", label: "MINIONBANG.Rules.Cancel", icon: "fa-solid fa-xmark", callback: () => null }
    ],
    rejectClose: false,
    render: (event, dialog) => bindProfile(dialog.element)
  });
  if (!rules || typeof rules !== "object") return false;
  try {
    await saveRules(rules);
  } catch (error) {
    errorLog("Minion rules not saved:", error);
    ui.notifications.error(text("NotSaved"));
    return false;
  }
  ui.notifications.info(game.i18n.format("MINIONBANG.Rules.Saved", { profile: text(`Profile.${profileOf(rules)}`) }));
  return true;
}
