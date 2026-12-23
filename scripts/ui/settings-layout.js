import { profileOf } from "../engine/minion-rules.js";
import { BAND_SIZE_MODES } from "../engine/band-size.js";
import { currentRules } from "../minion-rules-setting.js";
import { currentUnattributedOptions } from "../unattributed-setting.js";
import { maximumsTableIsCustom } from "../maximums-setting.js";
import { versionReport } from "../version-gate.js";
import { MODULE_ID, errorLog } from "../log.js";
import { inlineHints } from "./inline-hints.js";

// Foundry lists the settings of a module one after the other. Here the same rows are put in order, under four
// titles. Rows are moved, never rebuilt: if anything fails, Foundry's own list is still there and still works.
export const SECTIONS = [
  { id: "Rules", scope: "World", keys: ["editRules", "editUnattributed"] },
  { id: "Bands", scope: "World", keys: ["groupsEnabled", "groupInitiativeMode", "groupSavesMode", "bandSizeMode", "editMaximums", "suggestBands"] },
  { id: "Look", scope: "User", keys: ["bandsLayout", "bandsMini", "tokenMark", "panelOpacity"] },
  { id: "Help", scope: null, keys: ["assistance", "debugLogging"] }
];

const NEEDS_BANDS = ["groupInitiativeMode", "groupSavesMode", "bandSizeMode", "editMaximums"];
const text = key => game.i18n.localize(`MINIONBANG.${key}`);

function helpSummary() {
  const { compatible, untested } = versionReport();
  if (!compatible) return { text: text("Settings.Summary.Inactive"), state: "bad" };
  return untested.length ? { text: text("Settings.Summary.Untested"), state: "warn" } : { text: text("Settings.Summary.Ok"), state: "good" };
}

// What a button's window is set to, readable without opening it.
const SUMMARIES = {
  editRules: () => ({ text: text(`Settings.Summary.${profileOf(currentRules())}`) }),
  editUnattributed: () => {
    const options = currentUnattributedOptions();
    return { text: text(`Unattributed.Choice.${options.chatCard || options.manualEdit ? options.action : "off"}`) };
  },
  editMaximums: () => ({ text: text(maximumsTableIsCustom() ? "Settings.Summary.TableCustom" : "Settings.Summary.TableDefault") }),
  assistance: helpSummary
};

function make(tag, className, content = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = content;
  return element;
}

function rowsByKey(tab) {
  const rows = new Map();
  for (const field of tab.querySelectorAll("[data-key], [name]")) {
    const id = field.dataset.key ?? field.getAttribute("name");
    if (!id?.startsWith(`${MODULE_ID}.`)) continue;
    const row = field.closest(".form-group");
    if (row) rows.set(id.slice(MODULE_ID.length + 1), { row, field });
  }
  return rows;
}

export function refreshSummaries(root = globalThis.document) {
  for (const place of root?.querySelectorAll?.("[data-minion-bang-summary]") ?? []) {
    try {
      const { text: value, state = "" } = SUMMARIES[place.dataset.minionBangSummary]();
      place.textContent = value;
      place.dataset.state = state;
    } catch (error) {
      errorLog("The value of a setting could not be shown:", error);
    }
  }
}

function setAvailable({ row, field }, available) {
  row.classList.toggle("minion-bang-unavailable", !available);
  field.disabled = !available;
}

export function arrangeSettings(tab) {
  if (!tab || tab.querySelector(".minion-bang-settings-title")) return false;
  const rows = rowsByKey(tab);
  const rest = Array.from(tab.children).filter(child => !Array.from(rows.values()).some(({ row }) => row === child));

  const ordered = [];
  for (const section of SECTIONS) {
    const present = section.keys.filter(key => rows.has(key));
    if (present.length === 0) continue;
    const title = make("h4", "minion-bang-settings-title", text(`Settings.Section.${section.id}`));
    if (section.scope) title.append(make("small", "", text(`Settings.Scope.${section.scope}`)));
    ordered.push(title, ...present.map(key => rows.get(key).row));
  }
  const known = new Set(SECTIONS.flatMap(section => section.keys));
  ordered.push(...Array.from(rows).filter(([key]) => !known.has(key)).map(([, { row }]) => row));

  for (const [key, { row, field }] of rows) {
    if (!SUMMARIES[key]) continue;
    const place = make("span", "minion-bang-settings-value");
    place.dataset.minionBangSummary = key;
    row.querySelector(".form-fields")?.insertBefore(place, field);
  }

  const bands = rows.get("groupsEnabled")?.field;
  if (bands) {
    const refresh = () => {
      for (const key of NEEDS_BANDS) if (rows.has(key)) setAvailable(rows.get(key), bands.checked);
      if (rows.has("suggestBands")) setAvailable(rows.get("suggestBands"), !bands.checked);
    };
    bands.addEventListener("change", refresh);
    refresh();
  }

  const size = rows.get("bandSizeMode");
  if (size) {
    const note = make("p", "minion-bang-note");
    size.row.append(note);
    const refresh = () => {
      note.hidden = size.field.value === BAND_SIZE_MODES.PROPOSED;
      note.textContent = note.hidden ? "" : text(`BandSize.Note.${size.field.value}`);
      note.classList.toggle("minion-bang-warning", size.field.value === BAND_SIZE_MODES.FREE);
    };
    size.field.addEventListener("change", refresh);
    refresh();
  }

  tab.replaceChildren(...rest, ...ordered);
  inlineHints(tab);
  refreshSummaries(tab);
  return true;
}

export function registerSettingsLayout() {
  Hooks.on("renderSettingsConfig", (app, html) => {
    try {
      const root = html?.querySelector ? html : html?.[0];
      arrangeSettings(root?.querySelector(`.tab[data-tab="${MODULE_ID}"]`));
    } catch (error) {
      errorLog("The settings could not be put in order, Foundry's list is used:", error);
    }
  });
}
