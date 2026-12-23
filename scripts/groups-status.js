import { MODULE_ID, infoLog } from "./log.js";

export const SCI_MODULE_ID = "squad-combat-initiative";

export const GROUPS_STATUS = Object.freeze({
  OFF: "off",
  ON: "on",
  BLOCKED: "blocked"
});

export function resolveGroupsStatus({ enabled, conflictActive }) {
  if (typeof enabled !== "boolean" || typeof conflictActive !== "boolean") {
    throw new Error("resolveGroupsStatus: enabled and conflictActive must be booleans");
  }
  if (!enabled) return GROUPS_STATUS.OFF;
  return conflictActive ? GROUPS_STATUS.BLOCKED : GROUPS_STATUS.ON;
}

export function getGroupsStatus() {
  let enabled = false;
  try {
    enabled = game.settings.get(MODULE_ID, "groupsEnabled") === true;
  } catch {
    enabled = false;
  }
  const conflictActive = game.modules.get(SCI_MODULE_ID)?.active === true;
  return resolveGroupsStatus({ enabled, conflictActive });
}

export function groupsActive() {
  return getGroupsStatus() === GROUPS_STATUS.ON;
}

const STATUS_TEXT = {
  [GROUPS_STATUS.OFF]: "off",
  [GROUPS_STATUS.ON]: "on",
  [GROUPS_STATUS.BLOCKED]: "stepping aside for Squad Combat Initiative"
};

export function describeGroupsStatus(status = getGroupsStatus()) {
  return STATUS_TEXT[status];
}

// Another module already runs the groups: Minion! steps aside. The check is silent. The GM is told only when the two
// would really meet: when the bands are turned on, or when a combat starts being prepared.
export function announceGroupsStatus({ notify = false } = {}) {
  const status = getGroupsStatus();
  infoLog(`Shared turns and bands: ${describeGroupsStatus(status)}.`);
  if (notify) tellAboutOverlap(status);
  return status;
}

function tellAboutOverlap(status = getGroupsStatus()) {
  if (status !== GROUPS_STATUS.BLOCKED || !game.user.isGM) return false;
  ui.notifications.info(game.i18n.localize("MINIONBANG.Groups.StepAside"));
  return true;
}

export function registerOverlapNotice() {
  let told = false;
  Hooks.on("createCombat", () => {
    if (!told) told = tellAboutOverlap();
  });
}
