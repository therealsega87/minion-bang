import { MODULE_ID, debugLog, warnLog } from "./log.js";

const registered = new Set();

function ownerOf(prototype, name) {
  let owner = prototype ?? null;
  while (owner && !Object.hasOwn(owner, name)) owner = Object.getPrototypeOf(owner);
  return owner;
}

// Wraps a method of Foundry, dnd5e or Midi-QOL. `build(original)` returns the replacement.
// It goes through libWrapper, like the other modules: libWrapper then knows the order of the wrappers and
// reports no conflict. `target` is the global path, such as "CONFIG.Combat.documentClass.prototype.resetAll".
// type WRAPPER: the original is always called. MIXED: it can be skipped.
// Without libWrapper the method is replaced directly. Returns true only the first time.
export function wrapMethod({ target, prototype, name, build, type = "WRAPPER" }) {
  const owner = ownerOf(prototype, name);
  if (typeof owner?.[name] !== "function") return false;
  if (typeof globalThis.libWrapper?.register === "function") {
    if (registered.has(target)) return false;
    try {
      globalThis.libWrapper.register(MODULE_ID, target, function (wrapped, ...args) {
        return build(wrapped).apply(this, args);
      }, type);
      registered.add(target);
      debugLog(`${target}: wrapped with libWrapper (${type}).`);
      return true;
    } catch (error) {
      warnLog(`${target}: libWrapper refused the wrapper, the method is replaced directly.`, error);
    }
  }
  if (owner[name].minionBangWrapped) return false;
  const wrapped = build(owner[name]);
  wrapped.minionBangWrapped = true;
  owner[name] = wrapped;
  return true;
}
