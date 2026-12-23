// Damage that reaches a minion without an attack Minion! knows about: the settings and the data of the hit
// the GM describes. Pure functions.

export const HIT_KINDS = Object.freeze(["weaponAttack", "spellAttack", "failedSave", "savedSave", "other"]);

const CHOICES = {
  action: ["ask", "auto", "off"],
  moment: ["combat", "always"],
  fallback: ["asBefore", "other"],
  preselected: HIT_KINDS
};

export const DEFAULT_OPTIONS = Object.freeze({
  chatCard: true,
  manualEdit: false,
  action: "ask",
  moment: "combat",
  fallback: "asBefore",
  preselected: "weaponAttack"
});

export function normalizeOptions(raw) {
  const options = {};
  for (const [name, choices] of Object.entries(CHOICES)) {
    options[name] = choices.includes(raw?.[name]) ? raw[name] : DEFAULT_OPTIONS[name];
  }
  for (const name of ["chatCard", "manualEdit"]) {
    options[name] = typeof raw?.[name] === "boolean" ? raw[name] : DEFAULT_OPTIONS[name];
  }
  return options;
}

export function optionChoices(name) {
  return [...(CHOICES[name] ?? [])];
}

export function parseOptions(stored) {
  return normalizeOptions(stored ? JSON.parse(stored) : null);
}

export function serializeOptions(options) {
  const clean = normalizeOptions(options);
  return Object.keys(DEFAULT_OPTIONS).every(name => clean[name] === DEFAULT_OPTIONS[name]) ? "" : JSON.stringify(clean);
}

// The kind of hit a chat card stands for. Null: the card does not say.
export function kindFromCard({ activityType = null, actionType = null, saved = false }) {
  if (activityType === "attack") return actionType === "msak" || actionType === "rsak" ? "spellAttack" : "weaponAttack";
  if (activityType === "save") return saved ? "savedSave" : "failedSave";
  return activityType ? "other" : null;
}

// The same data damage-capture.js reads from a Midi-QOL attack, built from what the GM (or the card) says.
export function buildCapture({ kind, damage, attacker = null, card = null, attackId, targetUuids = [] }) {
  if (!HIT_KINDS.includes(kind)) throw new Error(`buildCapture: unknown kind (${kind})`);
  if (!Number.isFinite(damage) || damage < 0) throw new Error(`buildCapture: invalid damage (${damage})`);
  const isAttack = kind === "weaponAttack" || kind === "spellAttack";
  const isSpell = kind === "spellAttack";
  const known = card?.actionType ?? null;
  const fits = isSpell ? ["msak", "rsak"] : ["mwak", "rwak"];
  // The weapon on the card is the attacker's: with another attacker its reach means nothing.
  const usable = isAttack && fits.includes(known) && (!card?.attackerTokenUuid || card.attackerTokenUuid === attacker?.tokenUuid);
  return {
    damage: { default: damage, other: 0, bonus: 0 },
    healing: 0,
    tempHp: 0,
    simulated: true,
    attack: {
      itemName: card?.itemName ?? null,
      attackId,
      // Who rolled, if the attacker is the one of the card.
      userId: card?.attackerTokenUuid && card.attackerTokenUuid === attacker?.tokenUuid ? card.userId ?? null : null,
      itemUuid: card?.itemUuid ?? null,
      activityType: isAttack ? "attack" : kind === "other" ? "damage" : "save",
      attackMode: usable ? card.attackMode ?? null : null,
      actionType: isAttack ? (usable ? known : isSpell ? "rsak" : "mwak") : null,
      hasAttackRoll: isAttack,
      hasSavingThrow: kind === "failedSave" || kind === "savedSave",
      reach: usable ? card.reach ?? null : null,
      rangeValue: usable ? card.rangeValue ?? null : null,
      rangeUnits: usable ? card.rangeUnits ?? null : null,
      attackerTokenUuid: attacker?.tokenUuid ?? null,
      attackerName: attacker?.name ?? null,
      attackerType: attacker?.type ?? null,
      targetUuids
    }
  };
}
