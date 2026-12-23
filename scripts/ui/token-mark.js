import { BACKDROP, DARK, LIGHT, normalizeMarkStyle, styleOverTokens, tagPoint, textColorOn } from "../engine/mark-shapes.js";
import { colorToNumber } from "../engine/band-colors.js";
import { MODULE_ID, errorLog } from "../log.js";

// Below the tokens (700) and above the drawings (600) of Foundry's primary canvas.
const UNDER_TOKENS = 699;
const handles = new Set();
const sets = new Set();
let following = false;
let grey = false;

// Darkvision and the like repaint everything under the interface, the marks below the tokens too.
function seesWithoutColour() {
  return Boolean(canvas.visibility?.visionModeData?.source?.visionMode?.canvas?.shader);
}

export function markStyle() {
  try {
    return normalizeMarkStyle(game.settings.get(MODULE_ID, "tokenMark"));
  } catch {
    return normalizeMarkStyle(null);
  }
}

function addText(graphics, label, { x, y }, size, color) {
  try {
    const PreciseText = globalThis.foundry?.canvas?.containers?.PreciseText ?? PIXI.Text;
    const text = new PreciseText(String(label), { fontFamily: "Signika", fontSize: Math.round(size), fontWeight: "bold", fill: color });
    text.anchor?.set?.(0.5, 0.5);
    text.position?.set?.(x, y);
    graphics.addChild(text);
  } catch {
    // Without text support the mark stays without its number.
  }
}

function disc(graphics, x, y, r, color, alpha = 1) {
  graphics.lineStyle(0);
  graphics.beginFill(color, alpha);
  graphics.drawCircle(x, y, r);
  graphics.endFill();
}

function drawBase(graphics, w, h, color, outline) {
  const s = Math.min(w, h);
  const [x, y] = [w / 2, h / 2];
  disc(graphics, x + s * 0.03, y + s * 0.035, s * 0.56, 0x000000, 0.16);
  disc(graphics, x + s * 0.02, y + s * 0.025, s * 0.53, 0x000000, 0.28);
  disc(graphics, x, y, s * 0.515, outline);
  disc(graphics, x, y, s * 0.48, color);
  disc(graphics, x, y, s * 0.405, colorToNumber(BACKDROP), 0.95);
}

function drawBorder(graphics, w, h, color, outline) {
  const s = Math.min(w, h);
  graphics.lineStyle(s * 0.105, outline, 1);
  graphics.drawCircle(w / 2, h / 2, s * 0.45);
  graphics.lineStyle(s * 0.065, color, 1);
  graphics.drawCircle(w / 2, h / 2, s * 0.45);
}

function drawSquare(graphics, w, h, color, outline, selected, fill = 0.32) {
  const s = Math.min(w, h);
  const line = s * 0.05;
  graphics.lineStyle(line, color, 1, 0);
  graphics.beginFill(color, fill);
  graphics.drawRect(0, 0, w, h);
  graphics.endFill();
  if (!selected) return;
  graphics.lineStyle(line, outline, 1, 0);
  graphics.drawRect(0, 0, w, h);
}

function drawArc(graphics, w, h, color, outline) {
  const s = Math.min(w, h);
  const [x, y, r] = [w / 2, h / 2, s * 0.48];
  for (const [width, paint] of [[s * 0.115, outline], [s * 0.07, color]]) {
    graphics.lineStyle({ width, color: paint, alpha: 1, cap: "round" });
    const [from, to] = [Math.PI * 0.12, Math.PI * 0.88];
    graphics.moveTo(x + r * Math.cos(from), y + r * Math.sin(from));
    graphics.arc(x, y, r, from, to);
  }
}

function drawTag(graphics, w, h, place, hex, label, outline) {
  const s = Math.min(w, h);
  const point = tagPoint(place, w, h);
  if (place === "square") {
    const side = s * 0.36;
    graphics.lineStyle(0);
    graphics.beginFill(colorToNumber(hex), 1);
    graphics.drawPolygon([0, h - side, side, h, 0, h]);
    graphics.endFill();
    addText(graphics, label, { x: s * 0.11, y: h - s * 0.12 }, s * 0.2, textColorOn(hex));
    return;
  }
  disc(graphics, point.x, point.y, point.r + s * 0.025, outline);
  disc(graphics, point.x, point.y, point.r, colorToNumber(hex));
  addText(graphics, label, point, point.r * 1.45, textColorOn(hex));
}

function place(handle) {
  const { token, under } = handle;
  if (!under || under.destroyed || token.destroyed) return;
  under.position.set(token.x, token.y);
  under.visible = token.visible;
  under.renderable = token.renderable !== false;
  under.elevation = token.document?.elevation ?? 0;
  under.sort = token.document?.sort ?? 0;
}

function followTokens() {
  if (following || typeof globalThis.Hooks?.on !== "function") return;
  following = true;
  Hooks.on("refreshToken", token => {
    for (const handle of handles) if (handle.token === token) place(handle);
  });
  Hooks.on("initializeVisionMode", () => {
    if (seesWithoutColour() === grey) return;
    grey = !grey;
    for (const redraw of sets) redraw();
  });
  Hooks.on("destroyToken", token => {
    for (const handle of [...handles]) if (handle.token === token) handle.destroy();
  });
}

// Marks a token. label: the number of the band, or the letter of an overkill row.
// labelPlace "center" puts it in the middle of the token. shape: false draws only the label. Returns a handle with destroy().
export function markToken(token, { color, label = null, labelPlace = null, shape: withShape = true, style = markStyle(), selected = false, emphasis = false, alpha = 1, order = 0 }) {
  const paint = colorToNumber(color);
  const outline = colorToNumber(selected || emphasis ? LIGHT : DARK);
  const [w, h] = [token.w, token.h];
  const handle = { token, under: null, over: null, destroyed: false };

  grey = seesWithoutColour();
  const shown = grey ? styleOverTokens(style) : style;
  const below = !grey && (style === "base" || style === "square");
  const shape = new PIXI.Graphics();
  if (!withShape) {
    // Only the label.
  } else if (shown === "base") drawBase(shape, w, h, paint, outline);
  else if (shown === "square") drawSquare(shape, w, h, paint, outline, selected || emphasis, below ? 0.32 : 0.12);
  else if (shown === "arc") drawArc(shape, w, h, paint, outline);
  else drawBorder(shape, w, h, paint, outline);
  if (withShape && below && canvas.primary?.addChild) {
    shape.sortLayer = UNDER_TOKENS + order;
    shape.eventMode = "none";
    shape.alpha = alpha;
    handle.under = canvas.primary.addChild(shape) ?? shape;
    canvas.primary.sortDirty = true;
  } else handle.over = shape;

  const over = handle.over ?? new PIXI.Graphics();
  if (emphasis) {
    over.lineStyle(Math.min(w, h) * 0.05, colorToNumber(LIGHT), 0.95);
    over.drawCircle(w / 2, h / 2, Math.min(w, h) * 0.58);
  }
  if (label !== null && label !== undefined && label !== "") drawTag(over, w, h, labelPlace ?? style, color, label, outline);
  over.eventMode = "none";
  over.alpha = alpha;
  handle.over = over;
  token.addChild(over);

  handle.destroy = () => {
    if (handle.destroyed) return;
    handle.destroyed = true;
    handles.delete(handle);
    for (const part of [handle.under, handle.over]) if (part && !part.destroyed) part.destroy({ children: true });
  };
  handles.add(handle);
  followTokens();
  place(handle);
  return handle;
}

// A set of marks drawn and cleared together.
export function createMarkSet() {
  const marks = new Map();
  const wanted = new Map();
  const clear = () => {
    for (const mark of marks.values()) mark.destroy();
    marks.clear();
    wanted.clear();
  };
  const set = (id, options) => {
    marks.get(id)?.destroy();
    marks.delete(id);
    wanted.delete(id);
    const token = canvas.tokens?.get(id);
    if (!options || !token || token.destroyed) return;
    try {
      marks.set(id, markToken(token, options));
      wanted.set(id, options);
    } catch (error) {
      // A mark is an aid: without it the damage and the bands must go on.
      errorLog("A mark could not be drawn on a token:", error);
    }
  };
  sets.add(() => { for (const [id, options] of [...wanted]) set(id, options); });
  return { clear, set, has: id => marks.has(id), ids: () => [...marks.keys()] };
}
