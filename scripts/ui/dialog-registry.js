import { warnLog } from "../log.js";

const REMEMBERED = 50;

// The open windows of one kind, by the id of the request they answer, so that they can be closed from elsewhere.
export function createDialogRegistry() {
  const open = new Map();
  // Asked to close before they were drawn: they close as soon as they are.
  const early = new Set();
  // Tells this from the GM who closes the window by hand.
  const close = dialog => Promise.resolve(dialog.close({ minionBang: true })).catch(error => warnLog("A window could not be closed:", error));
  return {
    has: id => open.has(id),
    add(id, dialog) {
      if (!id) return;
      open.set(id, dialog);
      if (early.delete(id)) close(dialog);
    },
    remove(id) {
      open.delete(id);
      early.delete(id);
    },
    close(id) {
      if (!id) return;
      if (open.has(id)) {
        close(open.get(id));
        return;
      }
      early.add(id);
      if (early.size > REMEMBERED) early.delete(early.values().next().value);
    }
  };
}
