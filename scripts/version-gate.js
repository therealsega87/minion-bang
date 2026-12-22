import { REQUIRED_MODULES, checkVersions } from "./engine/versions.js";
import { MODULE_ID, errorLog, infoLog, warnLog } from "./log.js";
import { promptVersionsDialog } from "./ui/versions-dialog.js";

let report = null;

function installedVersions() {
  const modules = {};
  for (const id of REQUIRED_MODULES) {
    const module = game.modules.get(id);
    if (module) modules[id] = { version: module.version, active: module.active === true };
  }
  return { foundry: game.version, system: { id: game.system.id, version: game.system.version }, modules };
}

// Versions can't change without a reload: one check per page is enough.
export function versionReport() {
  report ??= checkVersions(installedVersions());
  return report;
}

export function moduleActive() {
  return versionReport().compatible;
}

const describe = row => `${row.id} ${row.installed ?? "not installed"} (${row.state}, needs ${row.range.min} or later, below ${row.range.below})`;

export function describeVersions() {
  const { compatible, problems, untested } = versionReport();
  if (!compatible) return `INACTIVE: ${problems.map(describe).join("; ")}`;
  return untested.length ? `active, not tested yet with: ${untested.map(row => `${row.id} ${row.installed}`).join(", ")}` : "active, all versions tested";
}

export async function showVersions() {
  try {
    await promptVersionsDialog(versionReport());
  } catch (error) {
    errorLog("The version check window could not be shown:", error);
    ui.notifications?.error(game.i18n.localize("MINIONBANG.Versions.Inactive"), { permanent: true });
  }
}

// Tells the GM what is wrong, at every load until it is fixed. A version nobody tried yet is mentioned only once.
export function announceVersions() {
  const { compatible, untested } = versionReport();
  if (!compatible) {
    warnLog(`Minion! ${describeVersions()}`);
    return game.user.isGM ? showVersions() : undefined;
  }
  infoLog(`Versions: ${describeVersions()}.`);
  if (!game.user.isGM || untested.length === 0) return undefined;
  const seen = untested.map(row => `${row.id} ${row.installed}`).join(", ");
  if (game.settings.get(MODULE_ID, "untestedVersions") === seen) return undefined;
  ui.notifications.warn(game.i18n.format("MINIONBANG.Versions.Untested", { list: seen }));
  return game.settings.set(MODULE_ID, "untestedVersions", seen).catch(error => errorLog("The version notice could not be remembered:", error));
}
