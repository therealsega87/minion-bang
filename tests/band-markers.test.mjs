import { check, finish } from "./helpers/fight.mjs";
import { installPixi } from "./helpers/pixi.mjs";

const pixi = installPixi();
canvas.tokens = { get: id => pixi.objects.get(id) };
canvas.primary = pixi.primary;
for (const id of ["a", "b", "c"]) pixi.makeToken(id);
const { clearBandMarkers, hoverBandMarkers, showBandMarkers } = await import("../scripts/ui/band-markers.js");
const { clearBandRings, showBandRings } = await import("../scripts/ui/band-rings.js");
const { clearHighlights, highlightCandidates, setCandidateHover, setCandidateStrength } = await import("../scripts/ui/map-highlight.js");
const colours = id => pixi.over(id).flatMap(g => g.calls.filter(c => c[0] === "beginFill").map(c => c[1]));
const rings = id => pixi.over(id).flatMap(g => g.calls.filter(c => c[0] === "lineStyle" && c[1] > 0)).length;

showBandMarkers({ a: { color: "#ee9b3a", label: "2" }, b: { color: "#ee9b3a", label: "2", fallen: true }, missing: { color: "#ee9b3a", label: "2" } });
check("a mark for each token of a band on the map", [pixi.under().length, pixi.label("a"), pixi.label("b")], [2, "2", "2"]);
check("who has fallen turns grey", [colours("a").at(-1), colours("b").at(-1)], [0xee9b3a, 0x8a8a8a]);
hoverBandMarkers(["a", "missing"]);
check("the band under the mouse lights up", [rings("a"), rings("b")], [1, 0]);
hoverBandMarkers([]);
check("and goes back", rings("a"), 0);
showBandMarkers({ a: { color: "#3a9bee", label: "1" } });
check("drawing again never piles them up", [pixi.under().length, pixi.over("a").length, pixi.over("b").length], [1, 1, 0]);
clearBandMarkers();
clearBandMarkers();
check("clearing can be repeated", pixi.under().length, 0);

showBandRings([{ id: "a", color: "#3a9bee", label: "1", selected: true }, { id: "b", color: "#9e9e9e", single: true }]);
check("the window marks its minions, who is alone is paler and has no number", [pixi.label("a"), pixi.label("b"), pixi.over("b")[0].alpha], ["1", null, 0.7]);
Hooks.callAll("canvasTearDown");
check("leaving the scene clears them", pixi.under().length, 0);
clearBandRings();

highlightCandidates(["a"], ["b", "c"], new Map([["a", "A"], ["b", "B"], ["c", "C"]]));
check("overkill: who falls is red, the others have only the letter", [colours("a").at(-1), colours("b").at(-1), pixi.under().length, pixi.label("c")], [0xff3b30, 0x26242e, 1, "C"]);
setCandidateStrength("b", true);
setCandidateHover("c", true);
check("chosen, it turns red; under the mouse, it lights up", [colours("b").at(-1), rings("c"), pixi.under().length], [0xff3b30, 1, 2]);
setCandidateHover("other", true);
clearHighlights();
check("nothing is left when the window closes", [pixi.under().length, ["a", "b", "c"].map(id => pixi.over(id).length)], [0, [0, 0, 0]]);
finish("marks on the map");
