import { MODULE_ID } from "../log.js";

const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/versions-dialog.hbs`;
const NAMES = { foundry: "Foundry VTT", dnd5e: "D&D 5e (dnd5e)", "midi-qol": "Midi-QOL", dae: "DAE", socketlib: "socketlib", "lib-wrapper": "libWrapper" };
const GOOD = new Set(["ok", "untested"]);

export function versionsContext({ compatible, rows }) {
  const text = key => game.i18n.localize(`MINIONBANG.Versions.${key}`);
  return {
    compatible,
    rows: rows.map(row => ({
      name: NAMES[row.id] ?? row.id,
      installed: row.installed ?? "-",
      needed: game.i18n.format("MINIONBANG.Versions.Range", { min: row.range.min, below: row.range.below }),
      state: text(`State.${row.state}`),
      good: GOOD.has(row.state)
    }))
  };
}

export function versionsContent(report) {
  return foundry.applications.handlebars.renderTemplate(TEMPLATE_PATH, versionsContext(report));
}

export async function promptVersionsDialog(report) {
  const content = await versionsContent(report);
  await foundry.applications.api.DialogV2.wait({
    window: { title: report.compatible ? "MINIONBANG.Versions.Title" : "MINIONBANG.Versions.InactiveTitle", icon: "fa-solid fa-plug-circle-exclamation" },
    position: { width: 560 },
    content,
    buttons: [{ action: "close", label: "MINIONBANG.Versions.Close", icon: "fa-solid fa-check", default: true }],
    rejectClose: false
  });
}
