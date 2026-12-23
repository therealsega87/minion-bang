import { check, finish } from "./helpers/fight.mjs";
import { canAddBands, checkBandSize, normalizeSizeMode } from "../scripts/engine/band-size.js";
import { addBand, assignMember, buildPlan, createTypeModel, evaluateModel } from "../scripts/engine/band-window-model.js";

const throws = run => { try { run(); return false; } catch { return true; } };
const type = (count, sizeMode) => createTypeModel({
  key: "g", name: "Goblin band", cr: 1, maximum: 5, sizeMode,
  members: Array.from({ length: count }, (_, i) => ({ id: `m${i}`, name: "Goblin", img: "x" }))
});
const move = (model, ids, band) => ids.reduce((m, id) => assignMember(m, id, band), model);

check("an unknown or missing mode means the proposed sizes", [normalizeSizeMode(undefined), normalizeSizeMode("x"), normalizeSizeMode("free")], ["proposed", "proposed", "free"]);
check("bands can be added only when the sizes are free", ["proposed", "upTo", "free"].map(canAddBands), [false, true, true]);
const size = (sizeMode, actual) => { const r = checkBandSize({ sizeMode, actual, expected: 4, maximum: 5 }); return [r.ok, r.reason, r.over]; };
check("proposed: exactly the proposed size", [size("proposed", 4), size("proposed", 3), size("proposed", 0)], [[true, null, false], [false, "count", false], [false, "count", false]]);
check("up to: 2 to the proposed maximum, or empty", [0, 1, 2, 5, 6].map(n => size("upTo", n)), [[true, null, false], [false, "tooSmall", false], [true, null, false], [true, null, false], [false, "tooBig", true]]);
check("free: from 2 up, with a flag over the proposed maximum", [0, 1, 5, 9].map(n => size("free", n)), [[true, null, false], [false, "tooSmall", false], [true, null, false], [true, null, true]]);

check("proposed: no band can be added and moving one minion is an error, as before", [throws(() => addBand(type(9, "proposed"))), evaluateModel(move(type(9, "proposed"), ["m0"], 1)).ok], [true, false]);
{
  let model = addBand(type(10, "upTo"), { takenNames: ["Goblin band 7"], usedColors: [] });
  check("a new band has its own name, colour and no members", [model.names.length, model.names[2], new Set(model.colors).size, evaluateModel(model).ok], [3, "Goblin band 8", 3, true]);
  check("an empty band is not created", buildPlan(model).bands.map(b => b.memberIds.length), [5, 5]);
  model = move(model, ["m0"], 2);
  check("one minion alone is not a band", evaluateModel(model).errors, [{ code: "tooSmall", band: 2, expected: 0, actual: 1 }]);
  model = move(model, ["m1", "m5"], 2);
  check("4, 3 and 3... every minion once", buildPlan(model).bands.map(b => b.memberIds.length), [3, 4, 3]);
}
{
  const all = move(type(10, "free"), ["m5", "m6", "m7", "m8", "m9"], 0);
  check("free: ten in one band, the empty one is dropped, and the band is flagged", [buildPlan(all).bands.map(b => b.memberIds.length), evaluateModel(all).bands[0].over], [[10], true]);
  check("up to: the same is refused", evaluateModel({ ...all, sizeMode: "upTo" }).errors[0].code, "tooBig");
}
finish("band size");
