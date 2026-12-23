import { check, finish, settings } from "./helpers/fight.mjs";
import { installPixi } from "./helpers/pixi.mjs";
import { DARK, LIGHT, BACKDROP, MARK_STYLES, contrast, normalizeMarkStyle, tagPoint, textColorOn } from "../scripts/engine/mark-shapes.js";
import { BAND_PALETTE } from "../scripts/engine/band-colors.js";
import { fitView, isInView } from "../scripts/engine/camera-fit.js";
import { nextLayout, normalizeLayout, placeWindow, takenBy } from "../scripts/engine/window-place.js";

check("an unknown style is the base", [normalizeMarkStyle("x"), normalizeMarkStyle("arc")], ["base", "arc"]);
check("the number reads well on every colour of the bands", BAND_PALETTE.filter(color => contrast(color, textColorOn(color)) < 4.5), []);
check("dark text on orange, white on purple", [textColorOn("#ee9b3a"), textColorOn("#911eb4"), textColorOn("red")], [DARK, LIGHT, LIGHT]);
check("the number stays at the bottom left of a large token", [tagPoint("base", 100, 100), tagPoint("base", 200, 100)].map(p => [p.x, p.y, p.r]), [[15, 85, 15], [15, 85, 15]]);

check("black and white pictures both stand out from what is behind them", [contrast(BACKDROP, "#000000") > 3, contrast(BACKDROP, LIGHT) > 3], [true, true]);

const pixi = installPixi();
canvas.tokens = { get: id => pixi.objects.get(id) };
canvas.primary = pixi.primary;
const { createMarkSet } = await import("../scripts/ui/token-mark.js");
const marks = createMarkSet();
const token = pixi.makeToken("a");
const seen = {};
for (const style of MARK_STYLES) {
  settings.tokenMark = style;
  marks.set("a", { color: "#3a9bee", label: "1" });
  seen[style] = [pixi.under().length, pixi.over("a").length, pixi.label("a")];
}
check("base and square are under the token, border and arc over it, the number always over", seen, { base: [1, 1, "1"], border: [0, 1, "1"], square: [1, 1, "1"], arc: [0, 1, "1"] });

settings.tokenMark = "base";
marks.set("a", { color: "#3a9bee", label: "1" });

canvas.visibility = { visionModeData: { source: { visionMode: { canvas: { shader: class {} } } } } };
Hooks.callAll("initializeVisionMode", canvas.visibility);
check("with darkvision the base becomes a ring over the token, with its number", [pixi.under().length, pixi.over("a").length, pixi.label("a")], [0, 1, "1"]);
canvas.visibility.visionModeData.source = null;
Hooks.callAll("initializeVisionMode", canvas.visibility);
check("without it, the base is back under the token", [pixi.under().length, pixi.over("a").length, pixi.label("a")], [1, 1, "1"]);
Object.assign(token, { x: 300, y: 200, visible: false });
Hooks.callAll("refreshToken", token);
check("the base follows the token, and hides with it", [pixi.under()[0].at, pixi.under()[0].visible], [[300, 200], false]);
check("the base is drawn just below the tokens", pixi.under()[0].sortLayer, 699);
Hooks.callAll("destroyToken", token);
check("the base goes away with the token", pixi.under().length, 0);
marks.set("a", { color: "#26242e", label: "C", shape: false });
check("only the label, without the shape", [pixi.under().length, pixi.label("a")], [0, "C"]);
marks.clear();
check("clearing leaves nothing", [pixi.under().length, pixi.over("a").length], [0, 0]);
marks.set("missing", { color: "#3a9bee" });
const error = console.error;
console.error = () => {};
marks.set("a", { color: "not a colour" });
console.error = error;
check("a missing token and a wrong colour stop nothing", marks.ids(), []);

// The camera
const screen = { width: 1000, height: 800 };
const free = { left: 0, top: 0, right: 600, bottom: 800 };
const boxes = [{ x: 0, y: 0, width: 100, height: 100 }, { x: 900, y: 300, width: 100, height: 100 }];
const view = fitView({ boxes, free, screen, margin: 0, min: 0.3, max: 1 });
check("every token is in the free part of the screen", [view.scale, view.fits, boxes.every(box => isInView({ box, view, free, screen }))], [0.6, true, true]);
check("the zoom stops at its limit, and it says so", (v => [v.scale, v.fits])(fitView({ boxes: [boxes[0], { x: 9000, y: 0, width: 100, height: 100 }], free, screen, margin: 0, min: 0.3, max: 1 })), [0.3, false]);
check("few tokens are not blown up", fitView({ boxes: [boxes[0]], free, screen, margin: 0, min: 0.3, max: 1 }).scale, 1);
check("no tokens, no move", fitView({ boxes: [], free, screen }), null);

// The place of the window
const edges = { left: 90, right: 50, top: 40, bottom: 80 };
const big = { width: 1920, height: 1080 };
const at = (layout, size) => { const p = placeWindow({ layout, edges, screen: big, size }); return [p.left, p.top]; };
check("right and left: next to the interface", [at("right", { width: 380, height: 600 }), at("left", { width: 380, height: 600 })], [[1482, 48], [98, 48]]);
check("bottom and top: in the middle of the free part", [at("bottom", { width: 1000, height: 190 }), at("top", { width: 1000, height: 190 })], [[480, 802], [480, 48]]);
check("a window too wide stays inside", at("bottom", { width: 5000, height: 190 })[0], 98);
check("the four places, one after the other", ["right", "bottom", "left", "top"].map(nextLayout), ["bottom", "left", "top", "right"]);
check("an unknown place is on the right", normalizeLayout("nowhere"), "right");
check("the side taken from the map", [takenBy({ layout: "right", size: { width: 380, height: 600 } }), takenBy({ layout: "top", size: { width: 900, height: 130 } })], [{ side: "right", size: 388 }, { side: "top", size: 138 }]);
finish("token marks, camera and window place");
