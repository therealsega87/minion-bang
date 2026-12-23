// What covers the map on each side: Foundry's own interface and whatever the other modules put there. It is
// measured on the page, so nothing has to know which modules are active.
const STEP = 12;
const SAMPLES = 9;
const GAP = 24;
const DEEPEST = 0.45;
const NOT_INTERFACE = "#board, #minion-bang-bands, #chat-notifications, #notifications, #tooltip, #pause, .minion-bang-ghost";

function covers(element) {
  if (!element || element === document.body || element === document.documentElement || element.closest?.(NOT_INTERFACE)) return false;
  // The boxes that only hold the interface are as big as the screen.
  if (element.offsetWidth >= globalThis.innerWidth * 0.95 && element.offsetHeight >= globalThis.innerHeight * 0.95) return false;
  // The other windows can be moved: they do not count. A window that hides its header is part of the interface, such as a
  // combat tracker shown as a bar at the top.
  const header = element.closest?.(".application, .app")?.querySelector?.(":scope > .window-header");
  return !header || header.offsetHeight === 0 || Number(getComputedStyle(header).opacity) === 0;
}

// What is under a point, looking through what does not count: the bands window hides what it covers.
function covered(x, y) {
  return document.elementsFromPoint(x, y).some(covers);
}

// How far the interface reaches from a side, between two points of the other axis.
export function edgeDepth(side, from, to) {
  const [width, height] = [globalThis.innerWidth, globalThis.innerHeight];
  const vertical = side === "top" || side === "bottom";
  const length = vertical ? height : width;
  let depth = 0;
  for (let at = 2; at < length * DEEPEST; at += STEP) {
    if (at - depth > GAP + STEP) break;
    const place = side === "top" || side === "left" ? at : length - at;
    for (let i = 0; i < SAMPLES; i += 1) {
      const across = from + ((to - from) * (i + 0.5)) / SAMPLES;
      if (vertical ? covered(across, place) : covered(place, across)) {
        depth = at + STEP / 2;
        break;
      }
    }
  }
  return depth;
}

export function interfaceEdges() {
  const [width, height] = [globalThis.innerWidth, globalThis.innerHeight];
  // From a fifth of the height down: a bar at the top would look like the side of the screen.
  const left = edgeDepth("left", height * 0.2, height * 0.6);
  const right = edgeDepth("right", height * 0.2, height * 0.6);
  return {
    left, right,
    top: edgeDepth("top", left, width - right),
    bottom: edgeDepth("bottom", left, width - right)
  };
}

// The part of the screen where the map can be seen. taken: { side, size } of the bands window.
export function freeArea(taken = null) {
  const edges = interfaceEdges();
  if (taken) edges[taken.side] += taken.size;
  return { left: edges.left, top: edges.top, right: globalThis.innerWidth - edges.right, bottom: globalThis.innerHeight - edges.bottom };
}
