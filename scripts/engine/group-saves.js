export const GROUP_SAVE_MODES = Object.freeze({
  OFF: "off",
  FIVE: "five",
  BAND: "band"
});

const ROLL_LIMITS = {
  [GROUP_SAVE_MODES.OFF]: 0,
  [GROUP_SAVE_MODES.FIVE]: 5,
  [GROUP_SAVE_MODES.BAND]: Infinity
};

// How many creatures one roll can count for. 0: every creature rolls its own.
export function rollLimit(mode) {
  return ROLL_LIMITS[mode] ?? 0;
}

// The same text for the same data, whatever the order of the keys.
export function stableText(value) {
  if (value instanceof Set) return stableText([...value].map(stableText).sort());
  if (value instanceof Map) return stableText([...value].map(stableText).sort());
  if (Array.isArray(value)) return `[${value.map(stableText).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map(key => `${key}:${stableText(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

// The roll a creature can use: one already open for its key, with room left. Null: it has to roll.
export function openRoll(rolls, key, limit) {
  const roll = rolls.get(key);
  return roll && roll.members.length < limit ? roll : null;
}
