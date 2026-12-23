import { runEngineSelfTests } from "./engine/self-test.js";
import { getRecentLogs, MODULE_ID, MODULE_TITLE } from "./log.js";
import { describeVersions, versionReport } from "./version-gate.js";
import { versionsContent } from "./ui/versions-dialog.js";
import { describeGroupsStatus, SCI_MODULE_ID } from "./groups-status.js";
import { describeGroupSavesStatus } from "./adapters/group-saves.js";
import { describeRules } from "./minion-rules-setting.js";
import { currentUnattributedOptions } from "./unattributed-setting.js";
import { maximumsTableIsCustom } from "./maximums-setting.js";

const MCDM_MODULE_ID = "mcdm-flee-mortals-where-evil-lives";

function gatherVersions() {
  return {
    "Minion! version": game.modules.get(MODULE_ID)?.version ?? "unknown",
    "Version check": describeVersions(),
    "Foundry VTT version": game.version,
    "Game system": `${game.system.id} ${game.system.version}`,
    "Midi-QOL active": game.modules.get("midi-qol")?.active ?? false,
    "Midi-QOL version": game.modules.get("midi-qol")?.version ?? "n/a",
    "socketlib active": game.modules.get("socketlib")?.active ?? false,
    "socketlib version": game.modules.get("socketlib")?.version ?? "n/a",
    "DAE version": game.modules.get("dae")?.version ?? "n/a",
    "libWrapper version": game.modules.get("lib-wrapper")?.version ?? "n/a",
    "Flee, Mortals! module active": game.modules.get(MCDM_MODULE_ID)?.active ?? false,
    "Squad Combat Initiative active": game.modules.get(SCI_MODULE_ID)?.active ?? false,
    "Shared turns and bands status": describeGroupsStatus(),
    "Group saving throws status": describeGroupSavesStatus()
  };
}

function gatherSettings() {
  const settings = {};
  const entries = [["Debug logging", "debugLogging"], ["Preselect the proposed minions", "autoSelectProposal"], ["Shared turns and bands", "groupsEnabled"], ["Group initiative mode", "groupInitiativeMode"], ["Group saving throws", "groupSavesMode"], ["Band sizes", "bandSizeMode"], ["Suggest the bands", "suggestBands"]];
  for (const [label, key] of entries) {
    try {
      settings[label] = game.settings.get(MODULE_ID, key);
    } catch {
      settings[label] = "unavailable";
    }
  }
  try {
    settings["Maximum band table"] = maximumsTableIsCustom() ? "custom" : "default";
  } catch {
    settings["Maximum band table"] = "unavailable";
  }
  settings["Minion rules"] = describeRules();
  settings["Damage without an attack"] = JSON.stringify(currentUnattributedOptions());
  return settings;
}

function buildReportText(versions, settings, selfTest, logs) {
  const lines = [];
  lines.push(`${MODULE_TITLE} diagnostics report`);
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push("");

  lines.push("== Versions ==");
  for (const [key, value] of Object.entries(versions)) lines.push(`${key}: ${value}`);
  lines.push("");

  lines.push("== Settings ==");
  for (const [key, value] of Object.entries(settings)) lines.push(`${key}: ${value}`);
  lines.push("");

  lines.push(`== Engine self-test: ${selfTest.passed}/${selfTest.total} passed ==`);
  for (const c of selfTest.cases) {
    lines.push(`[${c.pass ? "OK" : "FAIL"}] ${c.label}${c.error ? ` (threw: ${c.error})` : ""}`);
  }
  lines.push("");

  lines.push(`== Recent log entries (${logs.length}) ==`);
  for (const entry of logs) lines.push(`[${entry.time}] [${entry.level}] ${entry.text}`);

  return lines.join("\n");
}

export async function runDiagnostics() {
  const versions = gatherVersions();
  const settings = gatherSettings();
  const selfTest = runEngineSelfTests();
  const logs = getRecentLogs();
  const report = buildReportText(versions, settings, selfTest, logs);

  const failedCases = selfTest.cases.filter(c => !c.pass);
  const counts = { passed: selfTest.passed, total: selfTest.total, failed: failedCases.length };
  const summaryKey = failedCases.length === 0 ? "MINIONBANG.Diagnostics.Passed" : "MINIONBANG.Diagnostics.Failed";
  const summary = `<p>${game.i18n.format(summaryKey, counts)}</p>`;

  const content = await versionsContent(versionReport());
  await foundry.applications.api.DialogV2.wait({
    window: { title: "MINIONBANG.Diagnostics.Title", icon: "fa-solid fa-stethoscope" },
    position: { width: 560 },
    content: `${content}${summary}<p>${game.i18n.localize("MINIONBANG.Diagnostics.SaveHint")}</p>`,
    buttons: [
      {
        action: "save",
        label: "MINIONBANG.Diagnostics.Save",
        icon: "fa-solid fa-download",
        default: true,
        callback: () => {
          foundry.utils.saveDataToFile(report, "text/plain", `minion-bang-diagnostics-${Date.now()}.log`);
          return true;
        }
      },
      { action: "close", label: "MINIONBANG.Diagnostics.Close", icon: "fa-solid fa-xmark" }
    ],
    rejectClose: false
  });
}
