import { MODULE_ID, escapeHtml, warnLog } from "../log.js";

export const COLLECT_MS = 400;

// One message for all the minions of the same attack.
const pending = new Map();

const KEYS = {
  noDamage: "NoDamage", normal: "Normal", ruleUnharmed: "RuleUnharmed", reachesMax: "ReachesMax",
  belowMax: "BelowMax", ruleFalls: "RuleFalls", lastHit: "LastHit", takesHit: "TakesHit"
};

async function post(id) {
  const entry = pending.get(id);
  pending.delete(id);
  const data = {
    content: `<div class="minion-bang-explain"><strong>${game.i18n.localize("MINIONBANG.Explain.Title")}</strong><ul>${entry.lines.map(line => `<li>${line}</li>`).join("")}</ul></div>`,
    flags: { [MODULE_ID]: { explain: true } }
  };
  if (entry.audience === "gm") data.whisper = ChatMessage.getWhisperRecipients("GM").map(user => user.id);
  await ChatMessage.create(data);
}

export function explainHit({ rules, actor, origin, result, effectiveDamage, hpMax, attack }) {
  if (rules.explain === "off") return;
  const id = attack?.attackId ?? "none";
  if (!pending.has(id)) {
    pending.set(id, { lines: [], audience: rules.explain });
    setTimeout(() => post(id).catch(error => warnLog("The rule could not be explained in the chat:", error)), COLLECT_MS);
  }
  pending.get(id).lines.push(game.i18n.format(`MINIONBANG.Explain.${KEYS[result.why]}`, {
    name: escapeHtml(actor.token?.name ?? actor.name),
    origin: game.i18n.localize(`MINIONBANG.Explain.Origin.${origin}`),
    damage: effectiveDamage, max: hpMax, hits: result.hits ?? 0, needed: rules.hits
  }));
}
