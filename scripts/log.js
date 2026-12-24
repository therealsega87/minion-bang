export const MODULE_ID = "minion-bang";
export const MODULE_TITLE = "Minion!";

// The DEV build is a separate module ("minion-bang-dev") made by the release workflow from the same code:
// only MODULE_ID and MODULE_TITLE above change. It can sit next to the stable module without replacing it.
export const STABLE_MODULE_ID = "minion-bang";
export const IS_DEV_BUILD = MODULE_ID !== STABLE_MODULE_ID;

const BUFFER_SIZE = 200;
const PROBLEMS_SIZE = 50;
const buffer = [];
// Warnings and errors apart: a fight writes hundreds of ordinary lines, and would push out the ones the report is for.
const problems = [];

function describe(value) {
  if (typeof value === "string") return value;
  if (value instanceof Error) return `${value.name}: ${value.message}${value.stack ? `\n${value.stack}` : ""}`;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function remember(level, args) {
  const problem = level === "warn" || level === "error";
  const list = problem ? problems : buffer;
  list.push({ level, time: new Date().toISOString(), text: args.map(describe).join(" ") });
  if (list.length > (problem ? PROBLEMS_SIZE : BUFFER_SIZE)) list.shift();
}

function isDebugEnabled() {
  try {
    return game.settings.get(MODULE_ID, "debugLogging") === true;
  } catch {
    return false;
  }
}

export function debugLog(...args) {
  remember("debug", args);
  if (isDebugEnabled()) console.log(`%c[${MODULE_TITLE}]`, "color:#c77;font-weight:bold", ...args);
}

export function infoLog(...args) {
  remember("info", args);
  console.info(`[${MODULE_TITLE}]`, ...args);
}

export function warnLog(...args) {
  remember("warn", args);
  console.warn(`[${MODULE_TITLE}]`, ...args);
}

export function errorLog(...args) {
  remember("error", args);
  console.error(`[${MODULE_TITLE}]`, ...args);
}

export function getRecentLogs() {
  return [...buffer, ...problems].sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
}

const HTML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };

export function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, character => HTML_ESCAPES[character]);
}
