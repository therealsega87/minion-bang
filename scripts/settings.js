import { MODULE_ID } from "./log.js";
import { moduleActive, showVersions } from "./version-gate.js";
import { runDiagnostics } from "./diagnostics.js";
import { announceGroupsStatus } from "./groups-status.js";
import { reconcileAllCombats } from "./adapters/auto-groups.js";
import { announceGroupSaves } from "./adapters/group-saves.js";
import { onRulesChanged } from "./ui/hit-badges.js";
import { openRulesDialog } from "./ui/rules-dialog.js";
import { openUnattributedDialog } from "./ui/unattributed-dialog.js";
import { openMaximumsDialog } from "./ui/maximums-dialog.js";

class DiagnosticsMenu extends foundry.applications.api.ApplicationV2 {
  async render() {
    await runDiagnostics();
    return this;
  }
}

class MaximumsMenu extends foundry.applications.api.ApplicationV2 {
  async render() {
    await (moduleActive() ? openMaximumsDialog() : showVersions());
    return this;
  }
}

class RulesMenu extends foundry.applications.api.ApplicationV2 {
  async render() {
    await (moduleActive() ? openRulesDialog() : showVersions());
    return this;
  }
}

class UnattributedMenu extends foundry.applications.api.ApplicationV2 {
  async render() {
    await (moduleActive() ? openUnattributedDialog() : showVersions());
    return this;
  }
}

class VersionsMenu extends foundry.applications.api.ApplicationV2 {
  async render() {
    await showVersions();
    return this;
  }
}

// While Minion! is inactive a setting can be changed, but nothing reacts to it.
const whenActive = react => () => {
  if (moduleActive()) react();
};

export function registerSettings() {
  game.settings.register(MODULE_ID, "untestedVersions", { scope: "world", config: false, type: String, default: "" });

  game.settings.register(MODULE_ID, "debugLogging", {
    name: "MINIONBANG.Settings.Debug.Name",
    hint: "MINIONBANG.Settings.Debug.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, "autoSelectProposal", {
    name: "MINIONBANG.Settings.AutoSelect.Name",
    hint: "MINIONBANG.Settings.AutoSelect.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "groupsEnabled", {
    name: "MINIONBANG.Settings.Groups.Name",
    hint: "MINIONBANG.Settings.Groups.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    onChange: whenActive(() => {
      announceGroupsStatus();
      reconcileAllCombats();
    })
  });

  game.settings.register(MODULE_ID, "groupInitiativeMode", {
    name: "MINIONBANG.Settings.GroupMode.Name",
    hint: "MINIONBANG.Settings.GroupMode.Hint",
    scope: "world",
    config: true,
    type: String,
    default: "captain",
    choices: {
      captain: "MINIONBANG.GroupMode.captain",
      average: "MINIONBANG.GroupMode.average",
      highest: "MINIONBANG.GroupMode.highest",
      lowest: "MINIONBANG.GroupMode.lowest",
      median: "MINIONBANG.GroupMode.median"
    }
  });

  game.settings.register(MODULE_ID, "groupSavesMode", {
    name: "MINIONBANG.Settings.GroupSaves.Name",
    hint: "MINIONBANG.Settings.GroupSaves.Hint",
    scope: "world",
    config: true,
    type: String,
    default: "off",
    choices: {
      off: "MINIONBANG.GroupSaves.off",
      five: "MINIONBANG.GroupSaves.five",
      band: "MINIONBANG.GroupSaves.band"
    },
    onChange: whenActive(() => announceGroupSaves())
  });

  game.settings.register(MODULE_ID, "maximumsTable", {
    scope: "world",
    config: false,
    type: String,
    default: "",
    onChange: whenActive(() => reconcileAllCombats())
  });

  game.settings.register(MODULE_ID, "minionRules", {
    scope: "world",
    config: false,
    type: String,
    default: "",
    onChange: whenActive(() => onRulesChanged())
  });

  game.settings.register(MODULE_ID, "damageWithoutAttack", {
    scope: "world",
    config: false,
    type: String,
    default: ""
  });

  game.settings.registerMenu(MODULE_ID, "editRules", {
    name: "MINIONBANG.Settings.Rules.Name",
    label: "MINIONBANG.Settings.Rules.Label",
    hint: "MINIONBANG.Settings.Rules.Hint",
    icon: "fa-solid fa-scale-balanced",
    type: RulesMenu,
    restricted: true
  });

  game.settings.registerMenu(MODULE_ID, "editUnattributed", {
    name: "MINIONBANG.Settings.Unattributed.Name",
    label: "MINIONBANG.Settings.Unattributed.Label",
    hint: "MINIONBANG.Settings.Unattributed.Hint",
    icon: "fa-solid fa-circle-question",
    type: UnattributedMenu,
    restricted: true
  });

  game.settings.registerMenu(MODULE_ID, "editMaximums", {
    name: "MINIONBANG.Settings.Maximums.Name",
    label: "MINIONBANG.Settings.Maximums.Label",
    hint: "MINIONBANG.Settings.Maximums.Hint",
    icon: "fa-solid fa-table-list",
    type: MaximumsMenu,
    restricted: true
  });

  game.settings.registerMenu(MODULE_ID, "checkVersions", {
    name: "MINIONBANG.Settings.Versions.Name",
    label: "MINIONBANG.Settings.Versions.Label",
    hint: "MINIONBANG.Settings.Versions.Hint",
    icon: "fa-solid fa-plug-circle-check",
    type: VersionsMenu,
    restricted: true
  });

  game.settings.registerMenu(MODULE_ID, "runDiagnostics", {
    name: "MINIONBANG.Settings.Diagnostics.Name",
    label: "MINIONBANG.Settings.Diagnostics.Label",
    hint: "MINIONBANG.Settings.Diagnostics.Hint",
    icon: "fa-solid fa-stethoscope",
    type: DiagnosticsMenu,
    restricted: false
  });
}
