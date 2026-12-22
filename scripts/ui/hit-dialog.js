import { HIT_KINDS } from "../engine/unattributed-damage.js";
import { MODULE_ID } from "../log.js";

const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/hit-dialog.hbs`;
const DEFAULT_IMAGE = "icons/svg/mystery-man.svg";

const kindOptions = selected => HIT_KINDS.map(value => ({
  value, selected: value === selected, label: game.i18n.localize(`MINIONBANG.Unattributed.Kind.${value}`)
}));

function readAnswer(form) {
  const damages = Array.from(form.querySelectorAll("[data-hit-damage]"));
  const kinds = Array.from(form.querySelectorAll("[data-hit-kind]"));
  return {
    attacker: form.querySelector("[data-hit-attacker]")?.value || null,
    rows: damages.map((input, index) => ({ damage: Math.max(0, Math.floor(Number(input.value) || 0)), kind: kinds[index].value }))
  };
}

// Asks the GM who hit, how and how hard. Null: leave the damage as it was.
export async function promptHitDialog({ itemName, attackers, rows }) {
  const sameKind = rows.every(row => row.kind === rows[0].kind);
  const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE_PATH, {
    itemName, attackers, noAttacker: !attackers.some(attacker => attacker.selected), several: rows.length > 1,
    allKinds: kindOptions(sameKind ? rows[0].kind : null),
    mixedKinds: !sameKind,
    rows: rows.map(row => ({ ...row, img: row.img ?? DEFAULT_IMAGE, kinds: kindOptions(row.kind) }))
  });
  const answer = await foundry.applications.api.DialogV2.wait({
    window: { title: "MINIONBANG.Unattributed.Title", icon: "fa-solid fa-circle-question" },
    position: { width: 440 },
    content,
    buttons: [
      { action: "confirm", label: "MINIONBANG.Unattributed.Confirm", icon: "fa-solid fa-check", default: true, callback: (event, button) => readAnswer(button.form) },
      { action: "leave", label: "MINIONBANG.Unattributed.Leave", icon: "fa-solid fa-xmark", callback: () => null }
    ],
    rejectClose: false,
    render: (event, dialog) => {
      const all = dialog.element.querySelector("[data-hit-all]");
      all?.addEventListener("change", () => {
        for (const select of dialog.element.querySelectorAll("[data-hit-kind]")) if (all.value) select.value = all.value;
      });
    }
  });
  return answer && typeof answer === "object" ? answer : null;
}
