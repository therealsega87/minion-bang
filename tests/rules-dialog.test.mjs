import { FakeElement } from "./helpers/fake-dom.mjs";
import { check, finish } from "./helpers/fight.mjs";
import { FLEE_MORTALS, PROFILES, normalizeRules, profileOf } from "../scripts/engine/minion-rules.js";
import { bindProfile, readRules, rulesContext, showRules } from "../scripts/ui/rules-dialog.js";
import { readOptions } from "../scripts/ui/unattributed-dialog.js";

CONFIG.DND5E = { damageTypes: { fire: { label: "Fire" }, cold: { label: "Cold" } } };

// The fields of rules-dialog.hbs, built from the same data the template gets.
function form(rules) {
  const context = rulesContext(rules);
  const root = new FakeElement();
  const select = (dataset, choices) => { const el = new FakeElement({ tag: "select", dataset }); el.value = String(choices.find(c => c.selected)?.value ?? ""); root.append(el); return el; };
  const box = (dataset, value, checked) => { const el = new FakeElement({ tag: "input", dataset }); Object.assign(el, { value, checked }); root.append(el); return el; };
  select({ profile: "" }, context.profiles);
  for (const field of [...context.fall, ...context.overkill, context.explain]) select({ rule: field.name }, field.choices);
  select({ rule: "hits" }, context.hits);
  box({ ruleTraits: "" }, "on", context.traitsFirst);
  for (const s of context.sources) box({ ruleList: "overkillSources" }, s.value, s.checked);
  for (const t of context.types) box({ ruleList: "excludedTypes" }, t.value, t.checked);
  const all = root.querySelectorAll.bind(root);
  const matches = (el, selector) => {
    const [, tag, attr, value] = selector.trim().match(/^(\w+)\[data-([a-z-]+)(?:="([^"]*)")?\]$/);
    return el.tag === tag && el.matches(`[data-${attr}${value === undefined ? "" : `="${value}"`}]`);
  };
  root.querySelectorAll = selector => all("*") && root.children.filter(el => selector.split(",").some(part => matches(el, part)));
  root.querySelector = selector => root.querySelectorAll(selector)[0] ?? null;
  bindProfile(root);
  return root;
}
const field = (root, name) => root.querySelector(`select[data-rule="${name}"]`);
const pick = (el, value) => { el.value = value; el.fire("change"); };

const same = (a, b) => JSON.stringify(normalizeRules(a)) === JSON.stringify(normalizeRules(b));
for (const [name, rules] of Object.entries(PROFILES)) check(`${name}: shown and read back`, [form(rules).querySelector("select[data-profile]").value, same(readRules(form(rules)), rules)], [name, true]);
{
  const root = form(FLEE_MORTALS);
  const profile = root.querySelector("select[data-profile]");
  pick(profile, "sturdy");
  check("choosing a profile fills the form", [field(root, "hits").value, profileOf(readRules(root))], ["2", "sturdy"]);
  pick(field(root, "hits"), "3");
  check("changing one rule turns it into custom", profile.value, "custom");
  pick(field(root, "hits"), "2");
  check("and back, when the form matches a profile again", profile.value, "sturdy");
  const fire = root.querySelectorAll('input[data-rule-list="excludedTypes"]').find(el => el.value === "fire");
  fire.checked = true; fire.fire("change");
  check("excluded types are read", [readRules(root).excludedTypes, profile.value], [["fire"], "custom"]);
  pick(field(root, "explain"), "gm");
  showRules(root, normalizeRules(FLEE_MORTALS));
  check("a profile doesn't touch the chat option", field(root, "explain").value, "gm");
}
{
  const root = new FakeElement();
  const boxes = [["chatCard", false], ["manualEdit", true]].map(([option, checked]) => Object.assign(new FakeElement({ tag: "input", dataset: { option } }), { checked }));
  const selects = [["action", "auto"], ["moment", "always"], ["fallback", "other"], ["preselected", "failedSave"]].map(([option, value]) => Object.assign(new FakeElement({ tag: "select", dataset: { option } }), { value }));
  root.querySelectorAll = selector => (selector.startsWith("input") ? boxes : selects);
  check("options for damage without an attack are read", readOptions(root), { action: "auto", moment: "always", fallback: "other", preselected: "failedSave", chatCard: false, manualEdit: true });
}

finish("rules dialog");
