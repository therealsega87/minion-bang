// What Minion! shows at the top of the combat tracker.
// loose: minions of the scene that are not in the combat yet. bands: bands already in the combat.
export function trackerState({ status, suggest, declined, hasCombat, started, minions, loose, bands }) {
  if (status === "off") {
    return suggest && !declined && hasCombat && !started && minions >= 2 ? { kind: "invite", count: minions } : { kind: "none" };
  }
  if (status !== "on") return { kind: "none" };
  if (loose > 0) return { kind: bands > 0 ? "add" : "split", count: loose };
  return bands > 0 ? { kind: "icon" } : { kind: "none" };
}
