import { normalizeOptions, optionChoices } from "../engine/unattributed-damage.js";
import { currentUnattributedOptions, saveUnattributedOptions } from "../unattributed-setting.js";
import { MODULE_ID, errorLog } from "../log.js";

const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/unattributed-dialog.hbs`;
const CHOICE_FIELDS = ["action", "moment", "fallback", "preselected"];
const text = key => game.i18n.localize(`MINIONBANG.Unattributed.${key}`);

export function readOptions(root) {
  const raw = {};
  for (const input of root.querySelectorAll("input[data-option]")) raw[input.dataset.option] = input.checked;
  for (const select of root.querySelectorAll("select[data-option]")) raw[select.dataset.option] = select.value;
  return normalizeOptions(raw);
}

// With "nothing" the other choices have no effect; closing the window matters only when a window is shown.
export function refreshOptions(root) {
  const { action } = readOptions(root);
  for (const select of root.querySelectorAll("select[data-option]")) {
    const name = select.dataset.option;
    if (name === "action") continue;
    select.disabled = action === "off" || (name === "fallback" && action !== "ask");
  }
}

export async function openUnattributedDialog() {
  const options = currentUnattributedOptions();
  const content = await foundry.applications.handlebars.renderTemplate(TEMPLATE_PATH, {
    cases: ["chatCard", "manualEdit"].map(name => ({ name, checked: options[name], label: text(`Option.${name}`) })),
    fields: CHOICE_FIELDS.map(name => ({
      name, label: text(`Option.${name}`),
      choices: optionChoices(name).map(value => ({ value, selected: options[name] === value, label: text(name === "preselected" ? `Kind.${value}` : `Choice.${value}`) }))
    }))
  });
  const answer = await foundry.applications.api.DialogV2.wait({
    window: { title: "MINIONBANG.Settings.Unattributed.Name", icon: "fa-solid fa-circle-question" },
    position: { width: 540 },
    content,
    buttons: [
      { action: "save", label: "MINIONBANG.Rules.Save", icon: "fa-solid fa-check", default: true, callback: (event, button) => readOptions(button.form) },
      { action: "cancel", label: "MINIONBANG.Rules.Cancel", icon: "fa-solid fa-xmark", callback: () => null }
    ],
    rejectClose: false,
    render: (event, dialog) => {
      const root = dialog.element;
      root.querySelector('select[data-option="action"]').addEventListener("change", () => refreshOptions(root));
      refreshOptions(root);
    }
  });
  if (!answer || typeof answer !== "object") return false;
  try {
    await saveUnattributedOptions(answer);
  } catch (error) {
    errorLog("Options for damage without an attack not saved:", error);
    ui.notifications.error(game.i18n.localize("MINIONBANG.Rules.NotSaved"));
    return false;
  }
  return true;
}
