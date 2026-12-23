import { MODULE_ID } from "./log.js";
import { scheduleTokenColors } from "./adapters/token-colors.js";
import { LAYOUTS } from "./engine/window-place.js";
import { MARK_STYLES } from "./engine/mark-shapes.js";
import { refreshBandsWindow } from "./ui/bands-window.js";
import { BAND_SIZE_MODES } from "./engine/band-size.js";
import { moduleActive, showVersions } from "./version-gate.js";
import { runDiagnostics } from "./diagnostics.js";
import { announceGroupsStatus } from "./groups-status.js";
import { reconcileAllCombats } from "./adapters/auto-groups.js";
import { announceGroupSaves } from "./adapters/group-saves.js";
import { onRulesChanged } from "./ui/hit-badges.js";
import { openRulesDialog } from "./ui/rules-dialog.js";
import { openUnattributedDialog } from "./ui/unattributed-dialog.js";
import { openMaximumsDialog } from "./ui/maximums-dialog.js";
import { refreshSummaries, registerSettingsLayout } from "./ui/settings-layout.js";

class AssistanceMenu extends foundry.applications.api.ApplicationV2 {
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

// While Minion! is inactive a setting can be changed, but nothing reacts to it.
const whenActive = react => () => {
  if (moduleActive()) react();
};

export function applyPanelOpacity(value) {
  const opacity = Number.isFinite(Number(value)) ? Math.min(1, Math.max(0.6, Number(value))) : 1;
  globalThis.document?.documentElement?.style?.setProperty?.("--minion-bang-panel-opacity", String(opacity));
  // Fully solid by default: Foundry's own windows let a little of the map through.
  return opacity;
}

export function registerSettings() {
  game.settings.register(MODULE_ID, "untestedVersions", { scope: "world", config: false, type: String, default: "" });
  game.settings.register(MODULE_ID, "bandsLayout", {
    name: "MINIONBANG.Settings.Layout.Name",
    hint: "MINIONBANG.Settings.Layout.Hint",
    scope: "client",
    config: true,
    type: String,
    default: "right",
    choices: Object.fromEntries(LAYOUTS.map(layout => [layout, `MINIONBANG.BandsLayout.${layout}`])),
    onChange: whenActive(() => refreshBandsWindow())
  });

  game.settings.register(MODULE_ID, "bandsMini", {
    name: "MINIONBANG.Settings.Mini.Name",
    hint: "MINIONBANG.Settings.Mini.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false,
    onChange: whenActive(() => refreshBandsWindow())
  });

  game.settings.register(MODULE_ID, "tokenMark", {
    name: "MINIONBANG.Settings.Mark.Name",
    hint: "MINIONBANG.Settings.Mark.Hint",
    scope: "client",
    config: true,
    type: String,
    default: "base",
    choices: Object.fromEntries(MARK_STYLES.map(style => [style, `MINIONBANG.TokenMark.${style}`])),
    onChange: whenActive(() => {
      scheduleTokenColors();
      refreshBandsWindow();
    })
  });

  game.settings.register(MODULE_ID, "panelOpacity", {
    name: "MINIONBANG.Settings.Opacity.Name",
    hint: "MINIONBANG.Settings.Opacity.Hint",
    scope: "client",
    config: true,
    type: Number,
    range: { min: 0.6, max: 1, step: 0.05 },
    default: 1,
    onChange: value => applyPanelOpacity(value)
  });
  applyPanelOpacity(game.settings.get(MODULE_ID, "panelOpacity"));

  game.settings.register(MODULE_ID, "debugLogging", {
    name: "MINIONBANG.Settings.Debug.Name",
    hint: "MINIONBANG.Settings.Debug.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false
  });

  // Changed in the window of the minion rules, next to who chooses.
  game.settings.register(MODULE_ID, "autoSelectProposal", { scope: "world", config: false, type: Boolean, default: true });

  game.settings.register(MODULE_ID, "groupsEnabled", {
    name: "MINIONBANG.Settings.Groups.Name",
    hint: "MINIONBANG.Settings.Groups.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    onChange: whenActive(() => {
      announceGroupsStatus({ notify: true });
      reconcileAllCombats();
      ui.combat?.render();
      scheduleTokenColors();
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

  game.settings.register(MODULE_ID, "bandSizeMode", {
    name: "MINIONBANG.Settings.BandSize.Name",
    hint: "MINIONBANG.Settings.BandSize.Hint",
    scope: "world",
    config: true,
    type: String,
    default: BAND_SIZE_MODES.PROPOSED,
    choices: Object.fromEntries(Object.values(BAND_SIZE_MODES).map(mode => [mode, `MINIONBANG.BandSize.${mode}`]))
  });

  game.settings.register(MODULE_ID, "suggestBands", {
    name: "MINIONBANG.Settings.Suggest.Name",
    hint: "MINIONBANG.Settings.Suggest.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: whenActive(() => ui.combat?.render())
  });

  game.settings.register(MODULE_ID, "maximumsTable", {
    scope: "world",
    config: false,
    type: String,
    default: "",
    onChange: () => {
      refreshSummaries();
      if (moduleActive()) reconcileAllCombats();
    }
  });

  game.settings.register(MODULE_ID, "minionRules", {
    scope: "world",
    config: false,
    type: String,
    default: "",
    onChange: () => {
      refreshSummaries();
      if (moduleActive()) onRulesChanged();
    }
  });

  game.settings.register(MODULE_ID, "damageWithoutAttack", {
    scope: "world",
    config: false,
    type: String,
    default: "",
    onChange: () => refreshSummaries()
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

  game.settings.registerMenu(MODULE_ID, "assistance", {
    name: "MINIONBANG.Settings.Assistance.Name",
    label: "MINIONBANG.Settings.Assistance.Label",
    hint: "MINIONBANG.Settings.Assistance.Hint",
    icon: "fa-solid fa-stethoscope",
    type: AssistanceMenu,
    restricted: false
  });

  registerSettingsLayout();
}
