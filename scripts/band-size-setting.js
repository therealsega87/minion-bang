import { normalizeSizeMode } from "./engine/band-size.js";
import { MODULE_ID } from "./log.js";

export function currentSizeMode() {
  try {
    return normalizeSizeMode(game.settings.get(MODULE_ID, "bandSizeMode"));
  } catch {
    return normalizeSizeMode(null);
  }
}
