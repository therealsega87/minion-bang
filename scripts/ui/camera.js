import { fitView, isInView } from "../engine/camera-fit.js";
import { freeArea } from "./screen-space.js";

const DURATION = 250;
// Tokens never get smaller than this on the screen: the numbers would not be readable.
const SMALLEST_TOKEN = 28;

export function currentView() {
  if (!canvas.stage) return null;
  return { x: canvas.stage.pivot.x, y: canvas.stage.pivot.y, scale: canvas.stage.scale.x };
}

const screenSize = () => ({ width: globalThis.innerWidth, height: globalThis.innerHeight });
const boxOf = token => ({ x: token.document.x, y: token.document.y, width: token.w, height: token.h });

function tokensOf(ids) {
  return ids.map(id => canvas.tokens?.get(id)).filter(token => token && token.visible !== false);
}

export function moveCamera(view) {
  if (!view || !canvas.ready) return Promise.resolve(false);
  return canvas.animatePan({ x: view.x, y: view.y, scale: view.scale, duration: DURATION });
}

// Shows all these tokens in the free part of the screen. Returns false when they do not all fit.
export function frameTokens(ids, free = freeArea()) {
  const tokens = tokensOf(ids);
  if (tokens.length === 0) return null;
  const grid = canvas.grid?.size ?? 100;
  const view = fitView({ boxes: tokens.map(boxOf), free, screen: screenSize(), margin: grid * 0.6, min: SMALLEST_TOKEN / grid, max: Math.max(1, 70 / grid) });
  moveCamera(view);
  return view.fits;
}

// Brings one token into the free part of the screen, without changing the zoom, only if it is out of it.
export function showToken(id, free = freeArea()) {
  const [token] = tokensOf([id]);
  const view = currentView();
  if (!token || !view) return false;
  const box = boxOf(token);
  const screen = screenSize();
  if (isInView({ box, view, free, screen })) return false;
  const target = fitView({ boxes: [box], free, screen, margin: 0, min: view.scale, max: view.scale });
  moveCamera(target);
  return true;
}
