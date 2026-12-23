export const LAYOUTS = Object.freeze(["right", "bottom", "left", "top"]);
const GAP = 8;

export function normalizeLayout(value) {
  return LAYOUTS.includes(value) ? value : "right";
}

export function nextLayout(layout) {
  return LAYOUTS[(LAYOUTS.indexOf(normalizeLayout(layout)) + 1) % LAYOUTS.length];
}

export const isHorizontal = layout => layout === "bottom" || layout === "top";

// Where the bands window goes: next to the interface, never over it. edges: how far the interface reaches from each
// side. size: the size of the window. Everything is in screen pixels.
export function placeWindow({ layout, edges, screen, size }) {
  const free = { left: edges.left + GAP, right: screen.width - edges.right - GAP, top: edges.top + GAP, bottom: screen.height - edges.bottom - GAP };
  const maxHeight = Math.max(160, free.bottom - free.top);
  const maxWidth = Math.max(240, free.right - free.left);
  if (!isHorizontal(layout)) {
    return { left: Math.round(layout === "left" ? free.left : free.right - size.width), top: Math.round(free.top), maxHeight, maxWidth };
  }
  const width = Math.min(size.width, maxWidth);
  const height = Math.min(size.height, maxHeight);
  return {
    left: Math.round((free.left + free.right - width) / 2),
    top: Math.round(layout === "top" ? free.top : free.bottom - height),
    maxHeight, maxWidth
  };
}

// The side the window takes from the map, for the camera.
export function takenBy({ layout, size }) {
  return { side: layout, size: (isHorizontal(layout) ? size.height : size.width) + GAP };
}
