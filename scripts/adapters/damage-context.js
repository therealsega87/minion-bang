import { givesOverkill, overkillAllowance, resolveHit } from "../engine/minion-rules.js";
import { proposeOverkillTargets } from "../engine/overkill.js";
import { currentRules } from "../minion-rules-setting.js";
import { filterMeleeCandidates, filterRangedLineCandidates } from "../engine/geometry.js";
import { bearingDegrees } from "../engine/overkill-view.js";
import { clampSelection } from "../engine/selection-limit.js";
import { requestOverkillConfirmation } from "../net/socket.js";
import { MODULE_ID, debugLog, warnLog, errorLog, escapeHtml } from "../log.js";
import { isMinionActor, statBlockKey } from "../minion-flags.js";
import { possibleOpportunityAttack, killRecord, markDefeated } from "../combat-state.js";
import { updateWithKillCredit } from "./combat-stats-credit.js";
import { isRealDeath } from "../engine/minion-kill.js";
import { DEATH_FLAG_PATH, expectMinionDeath, newDeathId } from "./minion-kill-hook.js";
import { recordOverkill, undoOverkill } from "./overkill-undo.js";
import { HITS_PATH, hitsOf, withoutHit } from "./hit-count.js";
import { explainHit } from "./rule-messages.js";
import { interceptDamage, markHandled, originMessageUuid } from "./unattributed-damage.js";
import { bandOf } from "./band-lookup.js";

const DEFAULT_IMAGE = "icons/svg/mystery-man.svg";

function autoSelectEnabled() {
  try {
    return game.settings.get(MODULE_ID, "autoSelectProposal") !== false;
  } catch {
    return true;
  }
}

const round1 = value => Math.round(value * 10) / 10;
const listOrNone = items => (items.length ? items.join(", ") : "(none)");
const describeKill = record => `killed by ${record?.attackerName ?? "unknown"}, `
  + `round ${record?.round ?? "-"}, turn ${record?.turn ?? "-"}`;

function classifyOrigin(capture, options) {
  const attack = capture.attack;
  const saved = options?.midi?.saved === true;
  let origin = "otherEffect";
  if (attack?.hasAttackRoll) origin = "attackHit";
  else if (attack?.hasSavingThrow) origin = saved ? "savedSave" : "failedSave";
  debugLog(`Classification: activity ${attack?.activityType ?? "unknown"}, `
    + `attack roll ${attack?.hasAttackRoll === true}, saving throw ${attack?.hasSavingThrow === true}, `
    + `saved ${saved} -> ${origin}.`);
  return origin;
}

function computeEffectiveDamage(capture) {
  const { default: base = 0, other = 0, bonus = 0 } = capture.damage ?? {};
  const total = base + other + bonus;
  debugLog(`Damage passes: default ${base}, other ${other}, bonus ${bonus} -> effective ${Math.floor(total)}. `
    + `Healing ${capture.healing ?? 0}, temp HP ${capture.tempHp ?? 0}.`);
  return Math.max(0, Math.floor(total));
}

function capturedData(options) {
  return options?.minionBang ?? options?.midi?.minionBang ?? null;
}

function raisesHitPoints(actor, updates) {
  const next = updates?.["system.attributes.hp.value"];
  const current = actor.system?.attributes?.hp?.value;
  return Number.isFinite(next) && Number.isFinite(current) && next > current;
}

const UNIT_ALIASES = {
  ft: "ft", "ft.": "ft", feet: "ft", foot: "ft",
  m: "m", "m.": "m", meter: "m", meters: "m", metre: "m", metres: "m", metro: "m", metri: "m"
};

function normalizeUnits(units) {
  return UNIT_ALIASES[String(units ?? "").trim().toLowerCase()] ?? null;
}

function sceneUnits() {
  return normalizeUnits(canvas.scene?.grid?.units);
}

function toSceneUnits(value, fromUnits) {
  const from = normalizeUnits(fromUnits) ?? "ft";
  const to = sceneUnits();
  if (!Number.isFinite(value) || !to || from === to) return value;
  return globalThis.dnd5e?.utils?.convertLength?.(value, from, to, { strict: false }) ?? value;
}

function tokenDistance(attackerToken, token) {
  const distance = globalThis.MidiQOL?.computeDistance?.(attackerToken, token, { wallsBlock: false, includeCover: false });
  if (Number.isFinite(distance) && distance >= 0) return distance;
  const measured = canvas.grid?.measurePath?.([attackerToken.center, token.center]);
  return measured?.distance ?? Infinity;
}

function tokenCenter(token) {
  return { x: token.center?.x ?? token.x, y: token.center?.y ?? token.y };
}

const EXCLUDED_STATUS_IDS = ["invisible", "ethereal"];

function excludingStatus(token) {
  const statuses = token.actor?.statuses;
  if (!statuses?.has) return null;
  const ids = new Set(EXCLUDED_STATUS_IDS);
  if (CONFIG.specialStatusEffects?.INVISIBLE) ids.add(CONFIG.specialStatusEffects.INVISIBLE);
  return [...ids].find(id => statuses.has(id)) ?? null;
}

function concealmentReason(token) {
  if (token.document?.hidden === true) return "hidden";
  return excludingStatus(token);
}

// Which other minions the rules let the overkill reach, wherever they stand.
function candidateFilter(rules, hitToken, hitActor) {
  if (rules.overkillTargets === "anyMinion") return () => true;
  if (rules.overkillTargets === "band") {
    const band = bandOf(hitToken.document);
    if (band) return token => bandOf(token.document)?.id === band.id;
    debugLog("The hit minion has no band: the overkill passes to its stat block.");
  }
  const key = statBlockKey(hitActor);
  return token => key !== null && statBlockKey(token.actor) === key;
}

function findCandidates(rules, hitToken, hitActor, excludedUuids = []) {
  if (!canvas.tokens) return [];
  const allowed = candidateFilter(rules, hitToken, hitActor);
  const excluded = new Set(excludedUuids);
  const concealed = [];
  const found = canvas.tokens.placeables.filter(t => {
    if (t.id === hitToken?.id) return false;
    if (excluded.has(t.document?.uuid)) return false;
    if (!t.actor) return false;
    if (t.document?.combatant?.isDefeated) return false;
    if ((t.actor.system?.attributes?.hp?.value ?? 0) <= 0) return false;
    if (!isMinionActor(t.actor)) return false;
    if (!allowed(t)) return false;
    const reason = concealmentReason(t);
    if (reason) {
      concealed.push(`${t.id} (${reason})`);
      return false;
    }
    return true;
  });
  if (concealed.length) debugLog(`Minions left out of the overkill (hidden or with an excluding status): ${concealed.join(", ")}.`);
  return found;
}

function meleeCandidatesForToken(attackerToken, otherTokens) {
  return otherTokens.map(t => ({
    id: t.id,
    name: t.name,
    distanceFromAttacker: tokenDistance(attackerToken, t)
  }));
}

function rangedCandidatesForToken(attackerToken, hitToken, otherTokens) {
  const origin = tokenCenter(attackerToken);
  const target = tokenCenter(hitToken);
  const lineX = target.x - origin.x;
  const lineY = target.y - origin.y;
  const lineLenPixels = Math.hypot(lineX, lineY) || 1;
  const ux = lineX / lineLenPixels;
  const uy = lineY / lineLenPixels;
  const grid = canvas.scene?.grid;
  const unitsPerPixel = grid ? grid.distance / grid.size : 0;

  return otherTokens.map(t => {
    const c = tokenCenter(t);
    const vx = c.x - origin.x;
    const vy = c.y - origin.y;
    return {
      id: t.id,
      name: t.name,
      alongLine: (vx * ux + vy * uy) * unitsPerPixel,
      perpendicular: Math.abs(vx * uy - vy * ux) * unitsPerPixel
    };
  });
}

function documentOf(actor, options) {
  return (options?.midi?.targetUuid && fromUuidSync(options.midi.targetUuid))
    || actor.token
    || canvas.tokens?.placeables.find(t => t.actor?.uuid === actor.uuid)?.document
    || null;
}

function attackIdOf(capture, options) {
  return capture?.attack?.attackId ?? originMessageUuid(options);
}

// Midi-QOL 14.7 says when its damage card is undoing an attack. Before that, an undo is a negative amount from an
// attack this minion already took, writing hit points that aren't lower than now.
function isUndo(actor, amount, updates, options, attackId) {
  if (options?.midiUndo !== undefined) return options.midiUndo === true;
  if (!(amount < 0) || !attackId || !hitsOf(actor).includes(attackId)) return false;
  return !(updates?.["system.attributes.hp.value"] < (actor.system?.attributes?.hp?.value ?? 0));
}

export function applyMinionDamage(actor, amount, updates, options) {
  if (!isMinionActor(actor)) return;

  const capture = capturedData(options);
  const attackId = attackIdOf(capture, options);
  const undoing = isUndo(actor, amount, updates, options, attackId);

  // A hit that only counted changed no hit points: undoing it takes it off the count.
  if (undoing && !raisesHitPoints(actor, updates) && attackId && hitsOf(actor).includes(attackId)) {
    updates[HITS_PATH] = withoutHit(actor, attackId);
    debugLog(`${actor.name}: hit undone, ${updates[HITS_PATH].length} left.`);
    markHandled(actor);
    return;
  }

  const hpMax = actor.system?.attributes?.hp?.max;
  if (!Number.isFinite(hpMax) || hpMax <= 0) {
    warnLog(`${actor.name}: invalid hit point maximum, skipping.`);
    return;
  }

  if (raisesHitPoints(actor, updates)) {
    if (!capture && !attackId) {
      debugLog(`${actor.name}: hit points raised without Midi-QOL damage data (likely a manual edit), ignored.`);
      return;
    }
    debugLog(`${actor.name}: this update raises the hit points (undo or healing), left untouched.`);
    if ((actor.system?.attributes?.hp?.value ?? 0) <= 0) {
      if (hitsOf(actor).length > 0) updates[HITS_PATH] = undoing ? withoutHit(actor, attackId) : [];
      const hitDocument = documentOf(actor, options);
      cancelOverkill(hitDocument?.uuid, attackId).then(() => undoOverkill(hitDocument, actor, attackId))
        .catch(err => errorLog("Error while undoing the overkill:", err));
    }
    return;
  }

  if (!capture) {
    const answer = interceptDamage({ actor, tokenDocument: documentOf(actor, options), amount, updates, options, apply: applyCapture });
    if (answer === "wait") return false;
    if (!answer) {
      debugLog(`${actor.name}: damage without an attack Minion! knows about, ordinary damage.`);
      markHandled(actor);
      return;
    }
    return applyCapture({ actor, capture: answer.capture, updates, options: answer.options });
  }
  return applyCapture({ actor, capture, updates, options });
}

// Applies the minion rules to one hit. Writes the result in "updates"; false: the minion takes nothing.
export function applyCapture({ actor, capture, updates, options }) {
  const rules = currentRules();
  const hpMax = actor.system.attributes.hp.max;
  const hpNow = actor.system?.attributes?.hp?.value ?? 0;
  const alreadyDown = hpNow <= 0;
  const effectiveDamage = computeEffectiveDamage(capture);
  if (effectiveDamage === 0 && ((capture.healing ?? 0) > 0 || (capture.tempHp ?? 0) > 0)) {
    debugLog(`${actor.name}: healing or temporary hit points with no damage, update left untouched.`);
    return;
  }

  const origin = classifyOrigin(capture, options);
  const taken = hitsOf(actor);
  const result = resolveHit({ rules, origin, effectiveDamage, hpMax, hitsTaken: taken.length });
  debugLog(`${actor.name}: origin ${origin}, effective damage ${effectiveDamage}, max HP ${hpMax}, `
    + `hits taken ${taken.length} of ${rules.hits} -> ${result.action} (${result.why}).`);
  if (!alreadyDown) explainHit({ rules, actor, origin, result, effectiveDamage, hpMax, attack: capture.attack });
  if (result.action === "unharmed") return false;
  markHandled(actor);

  const hitDocument = documentOf(actor, options);
  if (result.action === "normal") {
    if (!alreadyDown && updates["system.attributes.hp.value"] <= 0) recordDeath({ actor, updates, hitDocument, attack: capture.attack });
    return;
  }
  const attackId = capture.attack?.attackId ?? foundry.utils.randomID();
  if (result.action === "hit") {
    if (alreadyDown) return false;
    updates["system.attributes.hp.value"] = hpNow;
    updates["system.attributes.hp.temp"] = actor.system.attributes.hp.temp ?? 0;
    updates[HITS_PATH] = [...taken, attackId];
    return;
  }

  updates["system.attributes.hp.value"] = 0;
  updates["system.attributes.hp.temp"] = 0;
  if (rules.hits > 1) updates[HITS_PATH] = [...taken, attackId];
  recordDeath({ actor, updates, hitDocument, attack: capture.attack });
  if (alreadyDown) {
    debugLog(`${actor.name} was already at 0 hit points: no overkill.`);
    return;
  }
  try {
    const overkill = prepareOverkill({ rules, actor, capture, options, effectiveDamage, hpMax, hitDocument });
    if (overkill) enqueueOverkill({ ...overkill, attack: capture.attack, hitActorUuid: actor.uuid });
  } catch (error) {
    // The minion falls all the same.
    overkillLost(capture.attack?.attackerName, error);
  }
}

function recordDeath({ actor, updates, hitDocument, attack }) {
  const record = killRecord(attack?.attackerTokenUuid, attack?.attackerName);
  updates[`flags.${MODULE_ID}.killedBy`] = record;
  debugLog(`Hit points set to 0, ${describeKill(record)}.`);
  if (hitDocument) Promise.resolve().then(() => markDefeated(hitDocument));
  if (!isRealDeath(actor.system?.attributes?.hp?.value, 0)) return;
  updates[DEATH_FLAG_PATH] = newDeathId();
  expectMinionDeath(updates[DEATH_FLAG_PATH], { tokenDocument: hitDocument, cause: "direct", attack: attack ?? null });
}

function prepareOverkill({ rules, actor, capture, options, effectiveDamage, hpMax, hitDocument }) {
  const context = capture.attack;
  if (!context) {
    debugLog("No attack details for this target (damage applied without an attack): no overkill.");
    return null;
  }

  if (!context.hasAttackRoll || !givesOverkill(rules, context.actionType)) {
    debugLog(`No overkill: the rules don't give it to this kind of hit (actionType: ${context.actionType ?? "unknown"}).`);
    return null;
  }

  const { excess, additionalCount: allowance } = overkillAllowance(rules, effectiveDamage, hpMax);
  if (allowance === 0) {
    debugLog("No overkill: not enough excess damage.");
    return null;
  }

  if (context.attackerType !== "character") {
    debugLog(`No overkill: ${context.attackerName ?? "the attacker"} is not a player character `
      + `(${context.attackerType ?? "unknown type"}).`);
    return null;
  }

  if (!hitDocument?.object || hitDocument.parent !== canvas.scene) {
    warnLog("Overkill skipped: the GM is not viewing the scene where the attack happened.");
    ui.notifications?.warn(game.i18n.localize("MINIONBANG.Notify.SceneNotViewed"));
    return null;
  }
  const hitToken = hitDocument.object;

  const attackerToken = (context.attackerTokenUuid && fromUuidSync(context.attackerTokenUuid)?.object)
    ?? canvas.tokens?.placeables.find(t => t.actor?.uuid === options?.midi?.sourceActorUuid);
  if (!attackerToken) {
    warnLog("Overkill skipped: the attacker's token is not on the scene.");
    ui.notifications?.warn(game.i18n.format("MINIONBANG.Notify.NoAttackerToken", { attacker: context.attackerName ?? "" }));
    return null;
  }

  const others = findCandidates(rules, hitToken, actor, context.targetUuids);
  const excludedTargets = (context.targetUuids ?? []).filter(u => u !== hitDocument.uuid);
  if (excludedTargets.length) debugLog(`Other targets of the same attack, excluded: ${excludedTargets.join(", ")}.`);
  debugLog(`Minions the rules allow on the scene (${rules.overkillTargets}): ${listOrNone(others.map(o => o.id))}.`);

  const units = canvas.scene?.grid?.units || "ft";
  const eligible = candidatesInReach({ rules, context, attackerToken, hitToken, others, units });
  if (!eligible) return null;
  debugLog(`In range: ${listOrNone(eligible.map(c => c.id))}.`);

  const byProximityToHit = eligible.map(c => {
    const token = others.find(o => o.id === c.id);
    return { id: c.id, distance: token ? tokenDistance(hitToken, token) : Infinity };
  });
  debugLog(`Distance from the hit minion: ${listOrNone(byProximityToHit.map(c => `${c.id} ${round1(c.distance)}`))}.`);
  const additionalCount = Number.isFinite(allowance) ? allowance : eligible.length;
  const { proposed, shortfall } = proposeOverkillTargets(byProximityToHit, additionalCount);
  const proposedIds = new Set(proposed.map(p => p.id));
  const otherEligible = byProximityToHit
    .filter(e => !proposedIds.has(e.id))
    .sort((a, b) => a.distance - b.distance);
  const attackerCenter = tokenCenter(attackerToken);
  const withNames = list => list.map(c => {
    const token = others.find(o => o.id === c.id);
    return {
      id: c.id,
      uuid: token?.document?.uuid ?? null,
      distance: c.distance,
      bearing: token ? bearingDegrees(attackerCenter, tokenCenter(token)) : null,
      name: token?.name ?? token?.actor?.name ?? c.id,
      img: token?.document?.texture?.src ?? token?.actor?.img ?? DEFAULT_IMAGE
    };
  });

  debugLog(`Overkill: excess ${excess}, up to ${additionalCount} more minions.`);
  debugLog(`Proposed: ${listOrNone(proposed.map(c => c.id))}. Shortfall: ${shortfall}. Preselected: ${autoSelectEnabled() ? "yes" : "no (setting off)"}.`);
  if (eligible.length === 0) return null;

  const attackerActor = attackerToken.actor;
  const decidingUserId = rules.chooser === "gm" ? null : resolveDecidingUserId(attackerActor, context.userId);
  const opportunity = rules.opportunity === "allowed"
    ? { ask: false, reason: "the rules allow the overkill on opportunity attacks" }
    : possibleOpportunityAttack(attackerToken.document);
  debugLog(`Possible opportunity attack: ${opportunity.ask ? "yes" : "no"} (${opportunity.reason}).`);
  const payload = {
    askOpportunityAttack: opportunity.ask,
    // An opportunity attack may give no overkill: somebody has to answer, even when the choice is automatic.
    automatic: rules.chooser === "auto" && !opportunity.ask,
    hitsNeeded: rules.hits,
    killRecord: killRecord(context.attackerTokenUuid, context.attackerName),
    attackId: context.attackId ?? null,
    hitTokenUuid: hitDocument.uuid,
    attackerName: attackerActor?.name ?? game.i18n.localize("MINIONBANG.Unknown"),
    hitTokenName: hitToken.name,
    hitTokenImg: hitToken.document?.texture?.src ?? hitToken.actor?.img ?? DEFAULT_IMAGE,
    weaponName: context.itemName ?? game.i18n.localize("MINIONBANG.Unattributed.UnknownWeapon"),
    proposed: withNames(proposed),
    others: withNames(otherEligible),
    distanceUnits: units,
    damage: effectiveDamage,
    excess,
    hpEach: hpMax,
    shortfall,
    maxSelectable: additionalCount,
    noLimit: !Number.isFinite(allowance),
    autoSelect: autoSelectEnabled()
  };

  return { decidingUserId, payload };
}

// Null when the reach is needed but unknown.
function candidatesInReach({ rules, context, attackerToken, hitToken, others, units }) {
  if (rules.overkillReach === "unlimited") return others.map(t => ({ id: t.id, distance: tokenDistance(hitToken, t) }));
  if (rules.overkillReach === "nearTarget") {
    const reach = canvas.scene?.grid?.distance ?? 5;
    debugLog(`Overkill geometry: within ${reach} ${units} of the hit minion.`);
    return others.map(t => ({ id: t.id, distance: tokenDistance(hitToken, t) })).filter(c => c.distance <= reach);
  }
  const what = `${context.attackerName}, ${context.itemName}, mode ${context.attackMode ?? "default"}, ${context.actionType}`;
  if (context.actionType === "mwak" || context.actionType === "msak") {
    const reach = toSceneUnits(context.reach ?? 5, context.reach != null ? context.rangeUnits : "ft");
    debugLog(`Overkill geometry: ${what}, reach ${reach} ${units}.`);
    const measured = meleeCandidatesForToken(attackerToken, others);
    debugLog(`Distance from the attacker: ${listOrNone(measured.map(c => `${c.id} ${round1(c.distanceFromAttacker)}`))}.`);
    return filterMeleeCandidates(measured, reach);
  }
  const shortRange = toSceneUnits(Number(context.rangeValue ?? NaN), context.rangeUnits);
  if (!Number.isFinite(shortRange) || shortRange <= 0) {
    warnLog("Ranged overkill detected but the weapon's short range is unknown.");
    ui.notifications?.warn(game.i18n.format("MINIONBANG.Notify.NoRange", { weapon: context.itemName ?? "" }));
    return null;
  }
  const lineWidth = canvas.scene?.grid?.distance ?? 5;
  debugLog(`Overkill geometry: ${what}, short range ${shortRange} ${units}, line width ${lineWidth} ${units}.`);
  const measured = rangedCandidatesForToken(attackerToken, hitToken, others);
  const positions = measured.map(c => `${c.id} ${round1(c.alongLine)} / ${round1(c.perpendicular)}`);
  debugLog(`Position along / off the line: ${listOrNone(positions)}.`);
  return filterRangedLineCandidates(measured, shortRange, lineWidth);
}

let overkillQueue = Promise.resolve();
// The overkills still waiting for an answer or being applied.
const pendingOverkills = new Set();

function overkillLost(attackerName, error) {
  errorLog("The overkill could not be completed:", error);
  ui.notifications?.error(game.i18n.format("MINIONBANG.Notify.OverkillLost", { attacker: attackerName ?? "" }));
}

// fallen: the hit points of the hit minion have reached zero. undoing: the one who undoes the attack takes care of who fell.
function enqueueOverkill({ decidingUserId, payload, attack, hitActorUuid }) {
  if (pendingOverkills.size > 0) debugLog(`Overkill dialog queued behind ${pendingOverkills.size} other(s).`);
  const entry = { decidingUserId, payload, attack, hitActorUuid, started: false, fallen: false, undoing: false, stop: new AbortController(), done: null };
  pendingOverkills.add(entry);
  entry.done = overkillQueue
    .then(() => runOverkillConfirmation(entry))
    .catch(error => overkillLost(payload.attackerName, error))
    .finally(() => { pendingOverkills.delete(entry); });
  overkillQueue = entry.done;
}

// The attack is undone while its overkill is still open: the windows close and nobody else falls. If the overkill is
// already being applied, this waits for its end, so that the undo finds everybody who fell.
async function cancelOverkill(hitTokenUuid, attackId) {
  if (!hitTokenUuid || !attackId) return;
  const entries = [...pendingOverkills].filter(({ payload }) => payload.hitTokenUuid === hitTokenUuid && payload.attackId === attackId);
  for (const entry of entries) {
    entry.undoing = true;
    entry.stop.abort();
  }
  await Promise.all(entries.filter(entry => entry.started).map(entry => entry.done));
}

const attackUndone = entry => entry.stop.signal.aborted;

// The hit minion can be back on its feet without the damage card: Midi-QOL's undo of the whole attack, another GM, a change
// by hand. Its overkill stops there too.
export function registerOverkillWatch() {
  Hooks.on("updateActor", (actor, changes) => {
    if (changes?.system?.attributes?.hp?.value === undefined) return;
    const standing = (actor.system?.attributes?.hp?.value ?? 0) > 0;
    for (const entry of pendingOverkills) {
      if (entry.hitActorUuid !== actor.uuid) continue;
      if (!standing) entry.fallen = true;
      else if (entry.fallen) entry.stop.abort();
    }
  });
}

// The one who rolled the attack chooses. Without a player who did (the GM rolled, or the roll is unknown): the player whose
// character this is, or any owner who is connected.
function resolveDecidingUserId(attackerActor, rolledBy = null) {
  if (!attackerActor) return null;
  const owners = game.users.players.filter(user => user.active && attackerActor.testUserPermission(user, "OWNER"));
  const chosen = owners.find(user => user.id === rolledBy)
    ?? owners.find(user => user.character && user.character.id === attackerActor.id)
    ?? owners[0];
  return chosen?.id ?? null;
}

async function announceNoOverkill(payload) {
  await ChatMessage.create({
    content: `<p>${game.i18n.format("MINIONBANG.Chat.NoOverkill", { attacker: escapeHtml(payload.attackerName) })}</p>`
  });
}

const standsStill = candidate => {
  const actor = candidate.uuid ? fromUuidSync(candidate.uuid)?.actor : null;
  return Boolean(actor) && (actor.system?.attributes?.hp?.value ?? 0) > 0;
};

// The same choice among those still standing. keep: the ones already chosen, which come back first and checked.
function amongStanding(payload, keep = []) {
  const all = [...payload.proposed, ...payload.others];
  const left = all.filter(standsStill);
  if (left.length === all.length) return payload;
  const max = payload.noLimit ? left.length : payload.maxSelectable;
  const kept = left.filter(candidate => keep.includes(candidate.id));
  const rest = left.filter(candidate => !keep.includes(candidate.id)).sort((a, b) => a.distance - b.distance);
  const order = [...kept, ...rest];
  return { ...payload, keptIds: kept.map(candidate => candidate.id), proposed: order.slice(0, max), others: order.slice(max), maxSelectable: max, shortfall: Math.max(0, max - left.length) };
}

// Who falls: { payload, selectedIds }, or null when nobody else does. Another attack can take down a chosen minion while the
// window is open: if somebody else can take the place, the choice is asked again, so that no part of the overkill is lost.
async function chooseWhoFalls(entry) {
  let payload = amongStanding(entry.payload);
  for (;;) {
    if (payload.proposed.length + payload.others.length === 0) return { payload, selectedIds: [] };
    const answer = payload.automatic
      ? { selectedIds: payload.proposed.map(c => c.id) }
      : await requestOverkillConfirmation(entry.decidingUserId, payload, { signal: entry.stop.signal });
    if (!Array.isArray(answer?.selectedIds)) return null;
    if (attackUndone(entry)) return null;
    const next = amongStanding(payload, answer.selectedIds);
    const standing = new Set([...next.proposed, ...next.others].map(c => c.id));
    const lost = [...payload.proposed, ...payload.others].filter(c => answer.selectedIds.includes(c.id) && !standing.has(c.id));
    const chosen = answer.selectedIds.filter(id => standing.has(id));
    if (lost.length === 0 || chosen.length >= Math.min(next.maxSelectable, standing.size)) {
      return { payload, selectedIds: lost.length > 0 ? chosen : answer.selectedIds };
    }
    debugLog(`Chosen but already down: ${lost.map(c => c.id).join(", ")}. The choice is asked again.`);
    payload = { ...next, fallenNames: lost.map(c => c.name) };
  }
}

async function runOverkillConfirmation(entry) {
  entry.started = true;
  const choice = attackUndone(entry) ? null : await chooseWhoFalls(entry);
  if (attackUndone(entry)) {
    debugLog(`${entry.payload.hitTokenName} is standing again after the hit of ${entry.payload.attackerName}: no overkill.`);
    ui.notifications?.info(game.i18n.localize("MINIONBANG.Notify.OverkillUndone"));
    return;
  }
  const { attack } = entry;
  const payload = choice?.payload ?? entry.payload;
  const answer = { selectedIds: choice?.selectedIds ?? [] };
  if (!answer.selectedIds.length) {
    debugLog(choice ? `No minion selected: nobody else falls to the hit of ${payload.attackerName}.` : `Overkill cancelled: ${payload.attackerName} decided not to overkill.`);
    await announceNoOverkill(payload);
    return;
  }

  const allowed = new Map([...payload.proposed, ...payload.others].map(c => [c.id, c]));
  const limit = Number.isFinite(payload.maxSelectable) ? payload.maxSelectable : allowed.size;
  const { accepted, excess, unknown } = clampSelection(answer.selectedIds, [...allowed.keys()], limit);
  for (const id of unknown) warnLog(`Ignored a selected token that wasn't an overkill candidate: ${id}.`);
  if (excess.length) {
    warnLog(`${answer.selectedIds.length} minions selected but the limit is ${limit}: ignored ${excess.join(", ")}.`);
  }
  const hitsNeeded = payload.hitsNeeded ?? 1;
  const hitId = payload.attackId ?? foundry.utils.randomID();
  const killedNames = [];
  const woundedNames = [];
  const failedNames = [];
  const victims = [];
  for (const id of accepted) {
    if (entry.stop.signal.aborted) break;
    const candidate = allowed.get(id);
    const document = candidate.uuid ? fromUuidSync(candidate.uuid) : null;
    const minion = document?.actor;
    if (!minion) continue;
    if ((minion.system?.attributes?.hp?.value ?? 0) <= 0) {
      debugLog(`${candidate.name} (${id}) is already down, skipped.`);
      continue;
    }
    const taken = hitsOf(minion);
    if (taken.length + 1 < hitsNeeded) {
      try {
        await minion.update({ [HITS_PATH]: [...taken, hitId] });
      } catch (error) {
        errorLog(`${candidate.name} (${id}) could not take the hit of the overkill:`, error);
        failedNames.push(candidate.name);
        continue;
      }
      debugLog(`${candidate.name} (${id}): overkill hit ${taken.length + 1} of ${hitsNeeded}.`);
      woundedNames.push(candidate.name);
      victims.push({ tokenUuid: candidate.uuid, hitOnly: true });
      continue;
    }
    const deathId = newDeathId();
    const before = { tokenUuid: candidate.uuid, deathId, hp: minion.system.attributes.hp.value, temp: minion.system.attributes.hp.temp ?? 0 };
    expectMinionDeath(deathId, { tokenDocument: document, cause: "overkill", attack });
    try {
      await updateWithKillCredit(minion, payload.killRecord, () => minion.update({
        "system.attributes.hp.value": 0,
        "system.attributes.hp.temp": 0,
        [`flags.${MODULE_ID}.killedBy`]: payload.killRecord,
        [DEATH_FLAG_PATH]: deathId,
        ...(hitsNeeded > 1 ? { [HITS_PATH]: [...taken, hitId] } : {})
      }));
    } catch (error) {
      errorLog(`${candidate.name} (${id}) could not be downed by the overkill:`, error);
      failedNames.push(candidate.name);
      continue;
    }
    await markDefeated(document);
    killedNames.push(minion.name);
    victims.push(before);
  }
  try {
    await recordOverkill(payload.hitTokenUuid, { attackId: payload.attackId, attackerName: payload.attackerName, victims });
  } catch (error) {
    warnLog("The overkill could not be remembered for undo:", error);
  }
  // Stopped halfway by something else than the damage card: nobody else puts back on their feet those already down.
  if (attackUndone(entry) && !entry.undoing) {
    const document = fromUuidSync(payload.hitTokenUuid);
    if (document?.actor) await undoOverkill(document, document.actor, payload.attackId);
    return;
  }
  if (failedNames.length > 0) {
    ui.notifications?.error(game.i18n.format("MINIONBANG.Notify.OverkillFailed", { names: failedNames.join(", ") }));
  }

  if (woundedNames.length > 0) {
    const text = game.i18n.format("MINIONBANG.Chat.OverkillHits", { count: woundedNames.length, needed: hitsNeeded });
    await ChatMessage.create({ content: `<p>${text}</p>` });
  }
  debugLog(`Overkill confirmed: ${killedNames.length} more down, ${describeKill(payload.killRecord)}.`);

  if (killedNames.length > 0) {
    const data = {
      attacker: escapeHtml(payload.attackerName),
      target: escapeHtml(payload.hitTokenName),
      count: killedNames.length
    };
    const key = killedNames.length === 1 ? "MINIONBANG.Chat.OneMore" : "MINIONBANG.Chat.ManyMore";
    await ChatMessage.create({ content: `<p>${game.i18n.format(key, data)}</p>` });
  }
}
