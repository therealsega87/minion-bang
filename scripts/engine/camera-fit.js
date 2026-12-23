// Where the map has to go so that some tokens are inside the free part of the screen.
// boxes: { x, y, width, height } in map units. free: { left, top, right, bottom } in screen pixels.
// The zoom stays between min and max: with a free part too small for the tokens, "fits" is false.
export function fitView({ boxes, free, screen, margin = 100, min = 0.3, max = 1 }) {
  if (!Array.isArray(boxes) || boxes.length === 0) return null;
  const left = Math.min(...boxes.map(box => box.x)) - margin;
  const top = Math.min(...boxes.map(box => box.y)) - margin;
  const right = Math.max(...boxes.map(box => box.x + box.width)) + margin;
  const bottom = Math.max(...boxes.map(box => box.y + box.height)) + margin;
  const width = Math.max(1, free.right - free.left);
  const height = Math.max(1, free.bottom - free.top);
  const needed = Math.min(width / (right - left), height / (bottom - top));
  const scale = Math.min(max, Math.max(min, needed));
  return {
    x: (left + right) / 2 - ((free.left + free.right) / 2 - screen.width / 2) / scale,
    y: (top + bottom) / 2 - ((free.top + free.bottom) / 2 - screen.height / 2) / scale,
    scale,
    fits: needed >= min
  };
}

// Is a box of the map inside the free part of the screen, with this view?
export function isInView({ box, view, free, screen }) {
  const left = (box.x - view.x) * view.scale + screen.width / 2;
  const top = (box.y - view.y) * view.scale + screen.height / 2;
  return left >= free.left && top >= free.top
    && left + box.width * view.scale <= free.right && top + box.height * view.scale <= free.bottom;
}
