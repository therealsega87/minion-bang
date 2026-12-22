import { applyCapture, applyMinionDamage } from "./adapters/damage-context.js";
import { registerHpEditWatch, wrapCardMenu } from "./adapters/unattributed-damage.js";
import { registerHitCountReset } from "./adapters/hit-count.js";
import { registerBandStatus } from "./ui/band-status.js";
import { registerHitBadges } from "./ui/hit-badges.js";
import { registerDamageCapture } from "./adapters/damage-capture.js";
import { initSocket } from "./net/socket.js";
import { registerSettings } from "./settings.js";
import { announceGroupsStatus } from "./groups-status.js";
import { registerAutoGroups, reconcileAllCombats } from "./adapters/auto-groups.js";
import { registerGroupInitiative, wrapInitiativeGroupingKey } from "./adapters/group-initiative.js";
import { registerGroupSaves } from "./adapters/group-saves.js";
import { registerTurnSync } from "./adapters/turn-sync.js";
import { registerTokenColors } from "./adapters/token-colors.js";
import { registerRingRepair } from "./adapters/ring-repair.js";
import { registerBandTurns } from "./adapters/band-turns.js";
import { registerBandsButton } from "./ui/bands-button.js";
import { openBandsWindow } from "./ui/bands-window.js";
import { registerMinionCharacterFlag, registerMinionTokenHudToggle } from "./ui/minion-toggle.js";
import { registerMinionDeathWatch, registerPreviousHpTransport } from "./adapters/minion-kill-hook.js";
import { MINION_KILL_SCHEMA_VERSION } from "./engine/minion-kill.js";
import { isMinionActor } from "./minion-flags.js";
import { announceVersions, moduleActive } from "./version-gate.js";
import { MODULE_ID, MODULE_TITLE, infoLog, errorLog } from "./log.js";

// With versions Minion! doesn't know, it registers its settings and nothing else: no hooks, no changes to
// Foundry or Midi-QOL, nothing written. The GM is told what to fix.
Hooks.once("socketlib.ready", () => {
  if (moduleActive()) initSocket();
});

// Public API, on every client. Existing members are kept.
function extendApi(members) {
  const self = game.modules.get(MODULE_ID);
  if (!self) return;
  self.api = Object.assign(self.api ?? {}, members);
}

Hooks.once("init", () => {
  registerSettings();
  extendApi({
    active: moduleActive(),
    isMinion: actor => isMinionActor(actor ?? null),
    minionKillSchemaVersion: MINION_KILL_SCHEMA_VERSION
  });
});

Hooks.once("i18nInit", () => {
  if (moduleActive()) registerMinionCharacterFlag();
});

Hooks.once("ready", () => {
  announceVersions();
  if (!moduleActive()) return;
  initSocket();
  registerDamageCapture();

  const version = game.modules.get(MODULE_ID)?.version ?? "unknown";
  infoLog(`${MODULE_TITLE} ${version} ready (${game.user.isGM ? "GM" : "player"}).`);
  announceGroupsStatus();
  registerTurnSync();
  registerTokenColors();
  registerRingRepair();
  wrapInitiativeGroupingKey();
  registerPreviousHpTransport();
  registerGroupSaves();
  registerBandStatus();
  registerHitBadges();

  if (!game.user.isGM) return;

  registerMinionTokenHudToggle();
  registerAutoGroups();
  registerGroupInitiative();
  registerBandTurns();
  registerBandsButton();
  extendApi({ openBandsWindow });
  registerMinionDeathWatch();
  registerHitCountReset();
  registerHpEditWatch(applyCapture);
  wrapCardMenu();
  reconcileAllCombats();

  Hooks.on("dnd5e.preApplyDamage", (actor, amount, updates, options) => {
    try {
      return applyMinionDamage(actor, amount, updates, options);
    } catch (err) {
      errorLog("Error while applying minion damage:", err);
    }
  });
});
