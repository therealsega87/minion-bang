import { promptOverkillDialog, closeOverkillDialog, isOverkillDialogOpen } from "../ui/overkill-dialog.js";
import { promptWaitingDialog, closeWaitingDialog } from "../ui/waiting-dialog.js";
import { MODULE_ID, debugLog, errorLog, warnLog } from "../log.js";
import { registerMinionKillRelay } from "../adapters/minion-kill-hook.js";

// How long the GM's window waits for the player's client to say if the player's window is still open.
export const STILL_OPEN_MS = 3000;

let socket = null;

export function initSocket() {
  if (socket) return;
  if (typeof socketlib === "undefined") {
    warnLog("socketlib not found: the overkill dialog can only be shown to the GM.");
    return;
  }
  socket = socketlib.registerModule(MODULE_ID);
  socket.register("promptOverkill", (payload) => promptOverkillDialog(payload));
  socket.register("closeOverkill", (requestId) => closeOverkillDialog(requestId));
  socket.register("isOverkillOpen", (requestId) => isOverkillDialogOpen(requestId));
  registerMinionKillRelay(socket);
}

// No answer in time, or an error: the player's window counts as closed, or the GM could be stuck.
async function openOnPlayer(userId, requestId) {
  let timer = null;
  const late = new Promise(resolve => { timer = setTimeout(() => resolve(false), STILL_OPEN_MS); });
  try {
    return await Promise.race([socket.executeAsUser("isOverkillOpen", userId, requestId), late]) === true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function askHere(request, signal) {
  const stop = () => closeOverkillDialog(request.requestId);
  signal?.addEventListener("abort", stop, { once: true });
  try {
    return await promptOverkillDialog(request);
  } finally {
    signal?.removeEventListener("abort", stop);
  }
}

// Who falls to the overkill, or null for nobody. signal: the attack was undone, every window closes.
export async function requestOverkillConfirmation(userId, payload, { signal = null } = {}) {
  if (signal?.aborted) return null;
  const requestId = foundry.utils.randomID();
  const request = { ...payload, requestId };
  if (!userId || userId === game.user.id || !socket) {
    if (userId && !socket) warnLog("socketlib unavailable: the GM decides instead of the player.");
    debugLog("Overkill decided by the GM.");
    return askHere(request, signal);
  }

  const playerName = game.users.get(userId)?.name;

  return new Promise(resolve => {
    let settled = false;
    let deciding = false;
    let playerGone = false;
    const abort = () => finish(null, "the undo of the attack");

    function finish(result, decidedBy) {
      if (settled) return;
      settled = true;
      signal?.removeEventListener("abort", abort);
      debugLog(`Overkill decided by ${decidedBy}.`);
      closeWaitingDialog(requestId);
      closeOverkillDialog(requestId);
      if (decidedBy !== "the player" && !playerGone) socket.executeAsUser("closeOverkill", userId, requestId).catch(() => {});
      resolve(result);
    }

    // Closing this window by hand means "nobody else falls", but not while the player can still choose.
    async function mayClose() {
      if (settled || playerGone || !(await openOnPlayer(userId, requestId)) || settled) return true;
      ui.notifications?.warn(game.i18n.format("MINIONBANG.Overkill.StillOpen", { player: playerName ?? game.i18n.localize("MINIONBANG.Waiting.APlayer") }));
      return false;
    }

    async function decideHere(decidedBy) {
      if (settled || deciding) return;
      deciding = true;
      closeWaitingDialog(requestId);
      try {
        finish(await promptOverkillDialog(request, { mayClose }), decidedBy);
      } catch (error) {
        errorLog("The overkill window could not be shown to the GM:", error);
        finish(null, "nobody (the window failed)");
      }
    }

    signal?.addEventListener("abort", abort, { once: true });

    socket.executeAsUser("promptOverkill", userId, request)
      .then(result => finish(result, "the player"))
      .catch(error => {
        playerGone = true;
        if (settled || deciding) return undefined;
        warnLog(`Could not reach ${playerName ?? userId} (${error.message}): the GM decides.`);
        return decideHere("the GM (player unreachable)");
      });

    promptWaitingDialog({ requestId, playerName, attackerName: payload.attackerName })
      .then(choice => {
        if (settled || deciding) return undefined;
        return choice === "decide" ? decideHere("the GM (on behalf of the player)") : finish(null, "the GM (cancelled)");
      })
      // Without this window the player still chooses.
      .catch(error => errorLog("The waiting window could not be shown:", error));
  });
}
