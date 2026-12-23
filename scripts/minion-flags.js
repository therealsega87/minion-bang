const MCDM_MODULE_ID = "mcdm-flee-mortals-where-evil-lives";

export const MINION_FLAG_SCOPE = "dnd5e";
export const MINION_FLAG_KEY = "minionBangMinion";

export function hasManualMinionFlag(actor) {
  return actor?.flags?.[MINION_FLAG_SCOPE]?.[MINION_FLAG_KEY] === true;
}

// Flee, Mortals! says so itself: nothing to mark by hand.
export function isMinionFromBook(actor) {
  return actor?.flags?.[MCDM_MODULE_ID]?.role === "minion";
}

export function isMinionActor(actor) {
  if (!actor) return false;
  if (isMinionFromBook(actor)) return true;
  return hasManualMinionFlag(actor);
}

export function challengeRatingOf(actor) {
  const cr = actor?.system?.details?.cr;
  return typeof cr === "number" && Number.isFinite(cr) && cr >= 0 ? cr : null;
}

// The stat block a minion comes from. An unlinked token's actor takes the token's name ("Goblin (2)",
// or any name the GM gives it), so the name is read from the world actor the token was made from.
function statBlockActor(actor) {
  return (actor?.isToken ? actor.token?.baseActor : null) ?? actor ?? null;
}

// Two minions are the same creature when both its identifier and its name are the same. The identifier is the compendium
// entry it was imported from, or the world actor. The name tells apart a changed copy: "Goblin" and "Goblin boss".
export function statBlockKey(actor) {
  if (!actor) return null;
  const base = statBlockActor(actor);
  const source = actor._stats?.compendiumSource ?? base._stats?.compendiumSource ?? null;
  // The world actor was deleted: what is left is the compendium entry or, without one, the name of the token.
  if (actor.isToken && !actor.token?.baseActor) return source ?? actor.name ?? null;
  const name = base.name ?? actor.name ?? null;
  const id = source ?? base.uuid ?? base.id ?? null;
  if (name === null) return id;
  return id === null ? name : `${id}|${name}`;
}

// The name of that stat block, for a band: "Goblin", not the first token's "Goblin (3)".
export function statBlockName(actor) {
  return statBlockActor(actor)?.name ?? actor?.name ?? null;
}

export async function setManualMinionFlag(actor, on) {
  if (hasManualMinionFlag(actor) !== on) await actor.setFlag(MINION_FLAG_SCOPE, MINION_FLAG_KEY, on);
}
