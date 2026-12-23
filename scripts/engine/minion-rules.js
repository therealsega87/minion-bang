// The minion rules as data. The default is Flee, Mortals!: what Minion! did before the rules could be changed.

export const OUTCOMES = Object.freeze({
  FALLS: "falls",
  AT_MAX: "atMax",
  UNHARMED: "unharmed",
  NORMAL: "normal"
});

export const ORIGINS = Object.freeze(["attackHit", "failedSave", "savedSave", "otherEffect"]);
export const OVERKILL_SOURCES = Object.freeze(["mwak", "rwak", "msak", "rsak"]);
export const MAX_HITS = 5;

const CHOICES = {
  attackHit: [OUTCOMES.FALLS, OUTCOMES.AT_MAX, OUTCOMES.NORMAL],
  failedSave: [OUTCOMES.FALLS, OUTCOMES.AT_MAX, OUTCOMES.NORMAL],
  savedSave: [OUTCOMES.AT_MAX, OUTCOMES.UNHARMED, OUTCOMES.FALLS, OUTCOMES.NORMAL],
  otherEffect: [OUTCOMES.AT_MAX, OUTCOMES.UNHARMED, OUTCOMES.FALLS, OUTCOMES.NORMAL],
  overkillTargets: ["sameStatBlock", "band", "anyMinion"],
  overkillReach: ["weapon", "nearTarget", "unlimited"],
  overkillCount: ["ceil", "floor", "one", "all"],
  opportunity: ["never", "allowed"],
  chooser: ["player", "gm", "auto"],
  explain: ["off", "gm", "everyone"]
};

export const FLEE_MORTALS = Object.freeze({
  attackHit: OUTCOMES.FALLS,
  failedSave: OUTCOMES.FALLS,
  savedSave: OUTCOMES.AT_MAX,
  otherEffect: OUTCOMES.AT_MAX,
  hits: 1,
  traitsFirst: true,
  excludedTypes: Object.freeze([]),
  overkillSources: Object.freeze(["mwak", "rwak"]),
  overkillTargets: "sameStatBlock",
  overkillReach: "weapon",
  overkillCount: "ceil",
  opportunity: "never",
  chooser: "player",
  explain: "off"
});

export const PROFILES = Object.freeze({
  fleeMortals: FLEE_MORTALS,
  generous: Object.freeze({ ...FLEE_MORTALS, overkillSources: OVERKILL_SOURCES, opportunity: "allowed" }),
  sturdy: Object.freeze({ ...FLEE_MORTALS, hits: 2, overkillSources: Object.freeze(["mwak"]) })
});
export const CUSTOM_PROFILE = "custom";

export function ruleChoices(name) {
  return [...(CHOICES[name] ?? [])];
}

// Rules read from a setting or a form: anything missing or not valid takes the Flee, Mortals! value.
export function normalizeRules(raw) {
  const rules = {};
  for (const [name, choices] of Object.entries(CHOICES)) {
    rules[name] = choices.includes(raw?.[name]) ? raw[name] : FLEE_MORTALS[name];
  }
  const hits = Number(raw?.hits);
  rules.hits = Number.isInteger(hits) && hits >= 1 && hits <= MAX_HITS ? hits : FLEE_MORTALS.hits;
  rules.traitsFirst = typeof raw?.traitsFirst === "boolean" ? raw.traitsFirst : FLEE_MORTALS.traitsFirst;
  rules.excludedTypes = Array.isArray(raw?.excludedTypes)
    ? [...new Set(raw.excludedTypes.filter(type => typeof type === "string" && type))].sort()
    : [];
  rules.overkillSources = Array.isArray(raw?.overkillSources)
    ? OVERKILL_SOURCES.filter(source => raw.overkillSources.includes(source))
    : [...FLEE_MORTALS.overkillSources];
  return rules;
}

const ruleText = rules => {
  const clean = normalizeRules(rules);
  return JSON.stringify(Object.keys(clean).sort().map(name => [name, clean[name]]));
};

// The profile some rules belong to. "explain" is about the chat, not about the rules: it does not count.
export function profileOf(rules) {
  const text = ruleText({ ...rules, explain: FLEE_MORTALS.explain });
  return Object.keys(PROFILES).find(name => ruleText(PROFILES[name]) === text) ?? CUSTOM_PROFILE;
}

// The rules that differ from Flee, Mortals!. "explain" is about the chat: it does not count.
export function changedRules(rules) {
  const clean = normalizeRules(rules);
  return Object.keys(FLEE_MORTALS).filter(name => name !== "explain" && JSON.stringify(clean[name]) !== JSON.stringify(FLEE_MORTALS[name]));
}

export function parseRules(stored) {
  if (!stored) return normalizeRules(null);
  return normalizeRules(JSON.parse(stored));
}

// Empty for the default rules, so a world that never touched them keeps following them.
export function serializeRules(rules) {
  const clean = normalizeRules(rules);
  return ruleText(clean) === ruleText(FLEE_MORTALS) ? "" : JSON.stringify(clean);
}

// What happens to a minion that takes damage.
// action: "falls", "hit" (one of the hits it can take), "unharmed" or "normal" (ordinary damage).
export function resolveHit({ rules, origin, effectiveDamage, hpMax, hitsTaken = 0 }) {
  if (!ORIGINS.includes(origin)) throw new Error(`resolveHit: unknown origin ("${origin}")`);
  if (!Number.isFinite(effectiveDamage) || effectiveDamage < 0) throw new Error(`resolveHit: invalid effectiveDamage (${effectiveDamage})`);
  if (!Number.isFinite(hpMax) || hpMax <= 0) throw new Error(`resolveHit: invalid hpMax (${hpMax})`);

  if (effectiveDamage === 0) return { action: "unharmed", why: "noDamage" };
  const outcome = rules[origin];
  if (outcome === OUTCOMES.NORMAL) return { action: "normal", why: "normal" };
  if (outcome === OUTCOMES.UNHARMED) return { action: "unharmed", why: "ruleUnharmed" };
  if (outcome === OUTCOMES.AT_MAX) {
    return effectiveDamage >= hpMax ? { action: "falls", why: "reachesMax" } : { action: "unharmed", why: "belowMax" };
  }
  const hits = hitsTaken + 1;
  return hits >= rules.hits
    ? { action: "falls", why: rules.hits > 1 ? "lastHit" : "ruleFalls", hits }
    : { action: "hit", why: "takesHit", hits };
}

export function givesOverkill(rules, actionType) {
  return rules.overkillSources.includes(actionType);
}

// How many more minions can fall. "all" has no limit but the ones in range.
export function overkillAllowance(rules, effectiveDamage, hpMax) {
  const excess = effectiveDamage - hpMax;
  if (!(excess > 0)) return { excess: Math.max(0, excess), additionalCount: 0 };
  const counts = { ceil: Math.ceil(excess / hpMax), floor: Math.floor(excess / hpMax), one: 1, all: Infinity };
  return { excess, additionalCount: counts[rules.overkillCount] };
}
