import { escapeHtml } from "../log.js";
import { createDialogRegistry } from "./dialog-registry.js";

const waitingDialogs = createDialogRegistry();

// "decide", or "cancel": closing the window means that nobody else falls.
export async function promptWaitingDialog({ requestId, playerName, attackerName }) {
  // The same request can wait twice: what closed the first window does not close this one.
  waitingDialogs.remove(requestId);
  try {
    const result = await foundry.applications.api.DialogV2.wait({
      window: { title: "MINIONBANG.Overkill.Title", icon: "minion-bang-icon minion-bang-icon-overkill" },
      position: { width: 420 },
      content: `<p>${game.i18n.format("MINIONBANG.Waiting.Text", {
        player: escapeHtml(playerName ?? game.i18n.localize("MINIONBANG.Waiting.APlayer")),
        attacker: escapeHtml(attackerName ?? "")
      })}</p>`,
      buttons: [
        { action: "decide", label: "MINIONBANG.Waiting.Decide", icon: "fa-solid fa-user-shield", callback: () => "decide" },
        { action: "cancel", label: "MINIONBANG.Overkill.NobodyElse", icon: "fa-solid fa-xmark", callback: () => "cancel" }
      ],
      rejectClose: false,
      render: (event, dialog) => waitingDialogs.add(requestId, dialog)
    });
    return result === "decide" ? "decide" : "cancel";
  } finally {
    waitingDialogs.remove(requestId);
  }
}

export function closeWaitingDialog(requestId) {
  waitingDialogs.close(requestId);
}
