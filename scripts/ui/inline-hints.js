// The explanation of a setting behind an "i" next to its name, the way Foundry 14 does in its palettes: the label carries
// the text as a tooltip. The original line stays, hidden: Foundry searches the settings in it too, and screen readers
// read it with the field.
let made = 0;

// Carolingian UI can do the same thing to every window. Two icons on one name would be too many.
function alreadyDone(root) {
  const place = root.closest?.(".crlngn-hints") ?? root.querySelector?.(".crlngn-hints");
  if (place) return true;
  try {
    return game.modules.get("crlngn-ui")?.active === true && game.settings.get("crlngn-ui", "v2-hoverable-settings-hints") === true;
  } catch {
    return false;
  }
}

export function inlineHints(root) {
  if (!root?.querySelectorAll || alreadyDone(root)) return 0;
  let count = 0;
  for (const hint of root.querySelectorAll("p.hint")) {
    const group = hint.closest(".form-group");
    const label = group?.querySelector("label");
    if (!label || hint.hidden || label.classList.contains("info")) continue;
    const icon = document.createElement("i");
    icon.className = "fa-solid fa-circle-info";
    icon.inert = true;
    label.classList.add("info");
    label.dataset.tooltipText = hint.textContent.trim();
    label.append(icon);
    hint.hidden = true;
    hint.id ||= `minion-bang-hint-${(made += 1)}`;
    group.querySelector("input, select, button")?.setAttribute("aria-describedby", hint.id);
    count += 1;
  }
  return count;
}
