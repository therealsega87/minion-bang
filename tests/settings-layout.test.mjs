import { check, finish, settings } from "./helpers/fight.mjs";
import { FakeElement, makeDocument } from "./helpers/fake-dom.mjs";
import { SECTIONS, arrangeSettings } from "../scripts/ui/settings-layout.js";

globalThis.document = makeDocument();
Object.assign(game, { version: "14.371", system: { id: "dnd5e", version: "6.1.2" } });

// A tab as Foundry draws it: first the buttons, then the values, in the order they were registered.
function makeTab(keys, values = {}) {
  const tab = new FakeElement({ tag: "section" });
  for (const key of keys) {
    const row = new FakeElement({ className: "form-group" });
    const fields = new FakeElement({ className: "form-fields" });
    const button = ["editRules", "editUnattributed", "editMaximums", "assistance"].includes(key);
    const field = new FakeElement(button ? { tag: "button", dataset: { key: `minion-bang.${key}` } } : { tag: "input", attrs: { name: `minion-bang.${key}` } });
    Object.assign(field, values[key] ?? {});
    fields.append(field);
    row.append(fields);
    row.key = key;
    row.field = field;
    tab.append(row);
  }
  return tab;
}
const row = (tab, key) => tab.children.find(child => child.key === key);
const off = (tab, key) => [row(tab, key).classList.contains("minion-bang-unavailable"), row(tab, key).field.disabled];
const ALL = ["assistance", "editMaximums", "editUnattributed", "editRules", "panelOpacity", "tokenMark", "bandsMini", "bandsLayout", "debugLogging", "groupsEnabled", "groupInitiativeMode", "groupSavesMode", "bandSizeMode", "suggestBands"];

{
  const tab = makeTab(ALL, { groupsEnabled: { checked: false }, bandSizeMode: { value: "proposed" } });
  check("the rows are put in order under the titles", [arrangeSettings(tab), tab.children.map(child => child.key ?? child.textContent.split(".").at(-1))], [true, SECTIONS.flatMap(s => [s.id, ...s.keys])]);
  check("a second time changes nothing", arrangeSettings(tab), false);
  check("bands off: what needs them is unavailable, the suggestion is not", [off(tab, "groupSavesMode"), off(tab, "editMaximums"), off(tab, "suggestBands")], [[true, true], [true, true], [false, false]]);
  row(tab, "groupsEnabled").field.checked = true;
  row(tab, "groupsEnabled").field.fire("change");
  check("bands on: the other way round, at once", [off(tab, "groupSavesMode"), off(tab, "suggestBands")], [[false, false], [true, true]]);
  const note = row(tab, "bandSizeMode").children.at(-1);
  const size = value => { row(tab, "bandSizeMode").field.value = value; row(tab, "bandSizeMode").field.fire("change"); return [note.hidden, note.textContent, note.classList.contains("minion-bang-warning")]; };
  check("the sizes: a note when they are free, a warning when there is no limit", [note.hidden, size("upTo"), size("free"), size("proposed")[0]], [true, [false, "MINIONBANG.BandSize.Note.upTo", false], [false, "MINIONBANG.BandSize.Note.free", true], true]);
}
{
  settings.minionRules = JSON.stringify({ hits: 3 });
  const tab = makeTab(ALL);
  arrangeSettings(tab);
  const summary = key => row(tab, key).children[0].children[0].textContent;
  check("the value in use is next to the button", [summary("editRules"), summary("editUnattributed"), summary("editMaximums")], ["MINIONBANG.Settings.Summary.custom", "MINIONBANG.Unattributed.Choice.ask", "MINIONBANG.Settings.Summary.TableDefault"]);
}
{
  const tab = makeTab(["panelOpacity", "debugLogging", "assistance", "somethingNew"]);
  arrangeSettings(tab);
  check("a player sees only the titles that have something, and an unknown setting stays", tab.children.map(c => c.key ?? c.textContent.split(".").at(-1)), ["Look", "panelOpacity", "Help", "assistance", "debugLogging", "somethingNew"]);
}
{
  const { inlineHints } = await import("../scripts/ui/inline-hints.js");
  FakeElement.prototype.setAttribute ??= function (name, value) { this.attrs[name] = value; };
  const make = (tag, className = "", textContent = "") => Object.assign(new FakeElement({ tag, className }), { textContent });
  const build = (rootClass = "") => {
    const parts = { root: make("div", rootClass), group: make("div", "form-group"), label: make("label", "", "Name"), input: make("input"), hint: make("p", "hint", " What it does. "), note: make("p", "minion-bang-note", "Careful") };
    parts.group.append(parts.label, parts.input, parts.hint, parts.note);
    parts.root.append(parts.group);
    return parts;
  };
  const { root, label, input, hint, note } = build();
  check("the explanation goes behind an i next to the name", [inlineHints(root), label.dataset.tooltipText, label.children.map(c => c.className), hint.hidden], [1, "What it does.", ["fa-solid fa-circle-info"], true]);
  check("a screen reader still reads it with the field, and a note stays in view", [input.attrs["aria-describedby"] === hint.id, Boolean(hint.id), note.hidden], [true, true, false]);
  check("a second time adds nothing", [inlineHints(root), label.children.length], [0, 1]);
  const theirs = build("crlngn-hints");
  check("where another module already does it, nothing is added", [inlineHints(theirs.root), inlineHints(theirs.group), theirs.hint.hidden], [0, 0, false]);
}
check("no tab, no change", arrangeSettings(null), false);
finish("settings layout");
