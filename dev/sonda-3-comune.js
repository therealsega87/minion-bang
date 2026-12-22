// Minion! - Sonda 3: parti usate sia dalla sonda del GM sia da quella del giocatore.
export const WORLD = "minion-test";
export const MB = "minion-bang";
export const STATE = "sonda3";
export const REPLY = "sonda3";
export const NAMES = Array.from({ length: 8 }, (_, i) => `M${i + 1}`);

const FM = "mcdm-flee-mortals-where-evil-lives";
export const NEEDED = ["lib-wrapper", "socketlib", "dae", "midi-qol", MB];

// Il minion delle prove. Con Flee, Mortals! e' lo Human Apprentice Mage (GS 6, 13 PF); senza, un Mage del sistema
// con gli stessi punti ferita e la casella Minion spuntata.
export async function bringMinion(bring) {
  if (game.modules.get(FM)?.active) return bring([`${FM}.bestiary`, "I2yX5lQMYGmLOPfO"]);
  const actor = await bring(["dnd5e.actors24", "mmMage0000000000"]);
  await actor.update({ name: "Minion di prova", "prototypeToken.name": "Minion di prova", "system.attributes.hp.max": 13, "system.attributes.hp.value": 13, "system.attributes.hp.formula": "", "flags.dnd5e.minionBangMinion": true });
  return actor;
}

// Un effetto di prova. Foundry 14 ha cambiato la forma dei dati degli effetti.
const MODES = { add: 2, override: 5 };
export function testEffect(name, { key, type, value }) {
  const effect = { name, img: "icons/svg/downgrade.svg" };
  if (game.release.generation >= 14) effect.system = { changes: [{ key, type, value }] };
  else effect.changes = [{ key, mode: MODES[type], value }];
  return effect;
}

// Il fallimento automatico sui tiri salvezza di Destrezza: e' un campo di dnd5e 6, prima lo faceva Midi-QOL.
export function failDexSaves() {
  const before6 = game.system.version.startsWith("5.");
  return testEffect("Fallimento automatico (sonda)", before6
    ? { key: "flags.midi-qol.fail.ability.save.dex", type: "override", value: "1" }
    : { key: "system.abilities.dex.save.roll.fail", type: "override", value: "true" });
}

// Uno alla volta: il sistema toglie Bloodied da solo, e se in un gruppo ne manca uno il server di Foundry 13 toglie
// gli altri senza dirlo al client, che continua a vederli.
export async function dropEffects(actor) {
  for (const id of actor.effects.map(effect => effect.id)) {
    if (!actor.effects.has(id)) continue;
    try {
      await actor.deleteEmbeddedDocuments("ActiveEffect", [id]);
    } catch {
      await wait(200);
    }
  }
}

export const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const isPlain = value => Array.isArray(value) || value === null || [Object, undefined].includes(value?.constructor);
export function text(value) {
  if (typeof value === "string") return value;
  if (value instanceof Error) return `${value.name}: ${value.message}\n${value.stack ?? ""}`;
  if (typeof value === "object" && !isPlain(value)) return `[${value.constructor.name}${value.name ? ` ${value.name}` : ""}]`;
  try { return JSON.stringify(value) ?? String(value); } catch { return String(value); }
}

export async function until(condition, ms = 5000, pause = 150) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const value = await condition();
    if (value) return value;
    await wait(pause);
  }
  return null;
}

export function withTimeout(promise, ms, label) {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label}: nessuna risposta dopo ${ms / 1000} secondi`)), ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

export function parse(value) {
  try { return typeof value === "string" ? JSON.parse(value) : null; } catch { return null; }
}

export const docOf = member => (member?.documentName === "Token" ? member : member?.document ?? null);
export const namesOf = set => Array.from(set?.documents ?? set ?? []).map(member => docOf(member)?.name).filter(Boolean);

export function captureConsole() {
  const entries = [];
  const original = { warn: console.warn, error: console.error };
  for (const level of ["warn", "error"]) {
    console[level] = (...args) => { entries.push(`[${level}] ${args.map(text).join(" ")}`); original[level](...args); };
  }
  const onError = event => entries.push(`[eccezione] ${text(event.reason ?? event.error ?? event.message)}`);
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onError);
  return {
    entries,
    stop() {
      Object.assign(console, original);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onError);
    }
  };
}

export const aboutMinion = entry => entry.includes("[Minion!]") || entry.includes("minion-bang/scripts/");

// Lo stesso modulo che Minion! sta usando in questo client, non una copia.
export async function recentLogs() {
  const { getRecentLogs } = await import(new URL("./scripts/log.js", import.meta.url).href);
  return getRecentLogs;
}

export function groupsFromLogs(logs) {
  const groups = new Map();
  for (const { text: line } of logs) {
    const own = line.match(/: (\S+) rolls\. Circumstances/);
    const shared = line.match(/: (\S+) uses the roll of (\S+) \(/);
    if (own) groups.set(own[1], [own[1]]);
    if (shared) groups.get(shared[2])?.push(shared[1]);
  }
  return [...groups.values()];
}
