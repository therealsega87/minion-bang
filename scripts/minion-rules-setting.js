import { parseRules, profileOf, serializeRules } from "./engine/minion-rules.js";
import { MODULE_ID, errorLog } from "./log.js";

let reportedCorrupt = null;

export function currentRules() {
  let stored = "";
  try {
    stored = game.settings.get(MODULE_ID, "minionRules");
  } catch {
    stored = "";
  }
  if (typeof stored !== "string") return parseRules("");
  try {
    return parseRules(stored);
  } catch (error) {
    if (reportedCorrupt !== stored) {
      reportedCorrupt = stored;
      errorLog("The stored minion rules are not valid, the Flee, Mortals! rules are used:", error);
      if (game.user?.isGM) ui.notifications?.warn(game.i18n.localize("MINIONBANG.Rules.Corrupt"));
    }
    return parseRules("");
  }
}

export async function saveRules(rules) {
  await game.settings.set(MODULE_ID, "minionRules", serializeRules(rules));
}

export function describeRules() {
  const rules = currentRules();
  const profile = profileOf(rules);
  return profile === "custom" ? `custom ${JSON.stringify(rules)}` : profile;
}
