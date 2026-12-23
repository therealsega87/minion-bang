import { applyCapture, applyMinionDamage, registerOverkillWatch } from "./adapters/damage-context.js";
import { registerHpEditWatch, wrapCardMenu } from "./adapters/unattributed-damage.js";
import { registerHitCountReset } from "./adapters/hit-count.js";
import { registerBandStatus } from "./ui/band-status.js";
import { registerHitBadges } from "./ui/hit-badges.js";
import { registerDamageCapture } from "./adapters/damage-capture.js";
import { initSocket } from "./net/socket.js";
import { registerSettings } from "./settings.js";
import { announceGroupsStatus, registerOverlapNotice } from "./groups-status.js";
import { registerAutoGroups, reconcileAllCombats } from "./adapters/auto-groups.js";
import { registerEmptyBands } from "./adapters/empty-bands.js";
import { registerGroupInitiative, wrapInitiativeGroupingKey } from "./adapters/group-initiative.js";
import { registerGroupSaves } from "./adapters/group-saves.js";
import { registerTurnSync } from "./adapters/turn-sync.js";
import { registerTokenColors } from "./adapters/token-colors.js";
import { registerRingRepair } from "./adapters/ring-repair.js";
import { wrapTurnOrder } from "./adapters/turn-order.js";
import { registerBandTurns } from "./adapters/band-turns.js";
import { registerBandsButton } from "./ui/bands-button.js";
import { registerBandMenu } from "./ui/band-menu.js";
import { openBandsWindow } from "./ui/bands-window.js";
import { registerMinionCharacterFlag, registerMinionTokenHudToggle } from "./ui/minion-toggle.js";
import { registerMinionDeathWatch, registerPreviousHpTransport } from "./adapters/minion-kill-hook.js";
import { MINION_KILL_SCHEMA_VERSION } from "./engine/minion-kill.js";
import { isMinionActor } from "./minion-flags.js";
import { announceVersions, moduleActive } from "./version-gate.js";
import { IS_DEV_BUILD, MODULE_ID, MODULE_TITLE, STABLE_MODULE_ID, infoLog, errorLog } from "./log.js";

// The DEV build steps aside when the stable module is active in the same world: two copies would apply the
// minion rules twice. The stable module never steps aside.
function yieldsToStable() {
  return IS_DEV_BUILD && game.modules.get(STABLE_MODULE_ID)?.active === true;
}

// With versions Minion! doesn't know, it registers its settings and nothing else: no hooks, no changes to
// Foundry or Midi-QOL, nothing written. The GM is told what to fix.
Hooks.once("socketlib.ready", () => {
  if (!yieldsToStable() && moduleActive()) initSocket();
});

// Public API, on every client. Existing members are kept.
function extendApi(members) {
  const self = game.modules.get(MODULE_ID);
  if (!self) return;
  self.api = Object.assign(self.api ?? {}, members);
}

Hooks.once("init", () => {
  if (yieldsToStable()) return;
  registerSettings();
  extendApi({
    active: moduleActive(),
    isMinion: actor => isMinionActor(actor ?? null),
    minionKillSchemaVersion: MINION_KILL_SCHEMA_VERSION
  });
});

Hooks.once("i18nInit", () => {
  if (!yieldsToStable() && moduleActive()) registerMinionCharacterFlag();
});

// Before Foundry loads the combats: it sorts their turns only once, and every client must have the same order.
Hooks.once("setup", () => {
  if (!yieldsToStable() && moduleActive()) wrapTurnOrder();
});

Hooks.once("ready", () => {
  if (yieldsToStable()) {
    const message = `${MODULE_TITLE} is off: ${STABLE_MODULE_ID} is active in this world. Turn one of the two off.`;
    infoLog(message);
    if (game.user.isGM) ui.notifications.warn(message, { permanent: true });
    return;
  }
  announceVersions();
  if (!moduleActive()) return;
  initSocket();
  registerDamageCapture();
  // First of all: if something below fails, minions still fall.
  if (game.user.isGM) {
    registerOverkillWatch();
    Hooks.on("dnd5e.preApplyDamage", (actor, amount, updates, options) => {
      try {
        return applyMinionDamage(actor, amount, updates, options);
      } catch (err) {
        errorLog("Error while applying minion damage:", err);
      }
    });
  }

  const version = game.modules.get(MODULE_ID)?.version ?? "unknown";
  infoLog(`${MODULE_TITLE} ${version} ready (${game.user.isGM ? "GM" : "player"}).`);
  announceGroupsStatus();
  if (game.user.isGM) registerOverlapNotice();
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
  registerEmptyBands();
  registerBandTurns();
  registerBandsButton();
  registerBandMenu();
  extendApi({ openBandsWindow });
  registerMinionDeathWatch();
  registerHitCountReset();
  registerHpEditWatch(applyCapture);
  wrapCardMenu();
  reconcileAllCombats();
});
