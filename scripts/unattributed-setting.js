import { parseOptions, serializeOptions } from "./engine/unattributed-damage.js";
import { MODULE_ID, errorLog } from "./log.js";

let reportedCorrupt = null;

export function currentUnattributedOptions() {
  let stored = "";
  try {
    stored = game.settings.get(MODULE_ID, "damageWithoutAttack");
  } catch {
    stored = "";
  }
  if (typeof stored !== "string") return parseOptions("");
  try {
    return parseOptions(stored);
  } catch (error) {
    if (reportedCorrupt !== stored) {
      reportedCorrupt = stored;
      errorLog("The stored options for damage without an attack are not valid, the defaults are used:", error);
    }
    return parseOptions("");
  }
}

export async function saveUnattributedOptions(options) {
  await game.settings.set(MODULE_ID, "damageWithoutAttack", serializeOptions(options));
}
