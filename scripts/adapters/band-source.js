import { maximumForCr } from "../engine/band-maximums.js";
import { challengeRatingOf, isMinionActor, statBlockKey, statBlockName } from "../minion-flags.js";
import { currentMaximumsTable } from "../maximums-setting.js";

function tokenImage(token) {
  return token.texture?.src ?? token.actor?.img ?? "icons/svg/mystery-man.svg";
}

// The middle of a token on the map.
export function tokenPlace(token) {
  const size = token.parent?.grid?.size ?? canvas.grid?.size ?? 100;
  return { x: token.x + ((token.width ?? 1) * size) / 2, y: token.y + ((token.height ?? 1) * size) / 2 };
}

function tokensInCombat() {
  const ids = new Set();
  for (const combatant of game.combat?.combatants ?? []) {
    if (combatant.tokenId) ids.add(combatant.tokenId);
  }
  return ids;
}

export function selectedTokenDocuments() {
  return Array.from(canvas.tokens?.controlled ?? []).map(token => token.document ?? token);
}

export function eligibleTokens(tokens) {
  const inCombat = tokensInCombat();
  return tokens.filter(token => {
    const actor = token.actor;
    if (!actor || inCombat.has(token.id)) return false;
    return isMinionActor(actor) && challengeRatingOf(actor) !== null;
  });
}

export function groupByStatBlock(tokens) {
  const table = currentMaximumsTable();
  const types = new Map();
  for (const token of tokens) {
    const key = statBlockKey(token.actor);
    if (!types.has(key)) {
      const cr = challengeRatingOf(token.actor);
      types.set(key, { key, name: statBlockName(token.actor) ?? token.name, cr, maximum: maximumForCr(cr, table), members: [] });
    }
    types.get(key).members.push({ id: token.id, name: token.name ?? token.actor.name, img: tokenImage(token), ...tokenPlace(token) });
  }
  return Array.from(types.values()).sort((a, b) => a.name.localeCompare(b.name));
}

// The minions to arrange: the selected ones if there are any, or all those of the scene. leftOut: how many of the
// scene stay out, so the window can offer to take them all.
// only: the ids to take, instead of the selected ones.
export function collectBandTypes({ all = false, only = null } = {}) {
  const scene = eligibleTokens(Array.from(canvas.scene?.tokens ?? []));
  const wanted = only ? scene.filter(token => only.includes(token.id)) : all ? [] : eligibleTokens(selectedTokenDocuments());
  const tokens = wanted.length > 0 ? wanted : scene;
  return { types: groupByStatBlock(tokens), leftOut: scene.length - tokens.length };
}
