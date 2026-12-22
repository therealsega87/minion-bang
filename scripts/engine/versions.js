// The versions Minion! works with. Pure: no Foundry in here.
//
// Below "min", or from "below" on, Minion! would read data that isn't there: it stays inactive.
// Above "tested" but still in range, it works and the GM is told once that nobody tried that version yet.

export const COMBINATIONS = Object.freeze([
  {
    id: "foundry13-dnd5e53",
    foundry: { min: "13.351", below: "14", tested: "13.351" },
    system: { min: "5.3.3", below: "5.4", tested: "5.3.3" },
    modules: {
      "midi-qol": { min: "13.0.74", below: "14", tested: "13.0.74" },
      dae: { min: "13.0.31", below: "14", tested: "13.0.34" }
    }
  },
  {
    id: "foundry14-dnd5e53",
    foundry: { min: "14.368", below: "15", tested: "14.371" },
    system: { min: "5.3.3", below: "5.4", tested: "5.3.3" },
    modules: {
      "midi-qol": { min: "14.0.21", below: "14.1", tested: "14.0.21" },
      dae: { min: "14.0.19", below: "14.1", tested: "14.0.23" }
    }
  },
  {
    id: "foundry14-dnd5e61",
    foundry: { min: "14.367", below: "15", tested: "14.371" },
    system: { min: "6.1.0", below: "6.2", tested: "6.1.2" },
    modules: {
      "midi-qol": { min: "14.7.2", below: "15", tested: "14.7.4" },
      dae: { min: "14.6.11", below: "15", tested: "14.6.13" }
    }
  }
]);

// The same for every combination.
const LIBRARIES = Object.freeze({
  "lib-wrapper": { min: "1.12", below: "2", tested: "1.13.5.1" },
  socketlib: { min: "1.1.0", below: "2", tested: "1.1.4" }
});

export const SYSTEM_ID = "dnd5e";
export const REQUIRED_MODULES = Object.freeze(["midi-qol", "dae", "socketlib", "lib-wrapper"]);
export const STATES = Object.freeze({ OK: "ok", UNTESTED: "untested", OLD: "old", NEW: "new", MISSING: "missing", OFF: "off", WRONG: "wrong" });
const BLOCKING = new Set([STATES.OLD, STATES.NEW, STATES.MISSING, STATES.OFF, STATES.WRONG]);

const parts = version => String(version ?? "").trim().replace(/^v/i, "").split(".").map(part => Number.parseInt(part, 10) || 0);

// Negative, zero or positive, like a sort function. "v1.1.4" and "1.1.2a" are read by their numbers.
export function compareVersions(a, b) {
  const [left, right] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

export function stateOf(version, range) {
  if (compareVersions(version, range.min) < 0) return STATES.OLD;
  if (compareVersions(version, range.below) >= 0) return STATES.NEW;
  return compareVersions(version, range.tested) > 0 ? STATES.UNTESTED : STATES.OK;
}

const major = version => parts(version)[0];

// The combination this world is closest to: same Foundry generation, then same major version of dnd5e.
export function closestCombination({ foundry, system }) {
  const newest = COMBINATIONS.at(-1);
  const generation = COMBINATIONS.filter(entry => major(entry.foundry.min) === major(foundry));
  if (generation.length === 0) return COMBINATIONS.findLast(entry => major(entry.system.min) === major(system.version)) ?? newest;
  return generation.find(entry => major(entry.system.min) === major(system.version)) ?? generation.at(-1);
}

// installed: { foundry, system: {id, version}, modules: { id: {version, active} } }
export function checkVersions(installed) {
  const combination = closestCombination(installed);
  const rows = [{ id: "foundry", installed: installed.foundry, range: combination.foundry, state: stateOf(installed.foundry, combination.foundry) }];
  const { system } = installed;
  rows.push({ id: SYSTEM_ID, installed: system.id === SYSTEM_ID ? system.version : `${system.id} ${system.version}`, range: combination.system, state: system.id === SYSTEM_ID ? stateOf(system.version, combination.system) : STATES.WRONG });
  for (const id of REQUIRED_MODULES) {
    const range = combination.modules[id] ?? LIBRARIES[id];
    const found = installed.modules[id];
    const state = !found ? STATES.MISSING : !found.active ? STATES.OFF : stateOf(found.version, range);
    rows.push({ id, installed: found?.version ?? null, range, state });
  }
  return {
    combination: combination.id,
    rows,
    compatible: !rows.some(row => BLOCKING.has(row.state)),
    problems: rows.filter(row => BLOCKING.has(row.state)),
    untested: rows.filter(row => row.state === STATES.UNTESTED)
  };
}
