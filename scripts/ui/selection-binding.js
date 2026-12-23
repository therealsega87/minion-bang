import { applySelectionChange } from "../engine/selection-limit.js";

const TARGET_SELECTOR = 'input[name="minion-bang-target"]';

// Keeps the chosen minions within the limit: one more replaces the one chosen first.
export function bindSelectionLimit(root, { max, onChange, onCount }) {
  const inputs = Array.from(root.querySelectorAll(TARGET_SELECTOR));
  const byId = new Map(inputs.map(input => [input.value, input]));
  const limit = Number.isFinite(max) ? max : Infinity;
  let order = inputs.filter(input => input.checked).map(input => input.value);

  if (order.length > limit) {
    const surplus = order.slice(limit);
    order = order.slice(0, limit);
    for (const id of surplus) {
      byId.get(id).checked = false;
      onChange?.(id, false);
    }
  }
  onCount?.(order.length);

  for (const input of inputs) {
    input.addEventListener("change", () => {
      const result = applySelectionChange(order, input.value, input.checked, limit);
      order = result.order;
      for (const id of result.dropped) {
        const dropped = byId.get(id);
        if (dropped) dropped.checked = false;
        onChange?.(id, false);
      }
      input.checked = order.includes(input.value);
      onChange?.(input.value, input.checked);
      onCount?.(order.length);
    });
  }
}
