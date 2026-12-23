import { check, finish } from "./helpers/fight.mjs";
import { nearBands, nearestTo } from "../scripts/engine/near-bands.js";
import { planGrouping } from "../scripts/engine/group-plan.js";
import { createTypeModel } from "../scripts/engine/band-window-model.js";

const at = (id, x, y) => ({ id, x, y });
const left = [[1, 1], [2, 1], [1, 2], [2, 2], [3, 2]].map(([x, y], i) => at(`l${i}`, x * 100, y * 100));
const right = [[20, 1], [21, 1], [20, 2], [21, 2]].map(([x, y], i) => at(`r${i}`, x * 100, y * 100));
const far = [[1, 30], [2, 30], [1, 31], [2, 31], [3, 31]].map(([x, y], i) => at(`f${i}`, x * 100, y * 100));
const mixed = [right[0], left[0], far[0], left[1], right[1], far[1], left[2], far[2], right[2], left[3], far[3], right[3], left[4], far[4]];
const letters = bands => bands.map(band => band.map(id => id[0]).join(""));

check("three crowds, three bands, however they were made", letters(nearBands(mixed, [5, 5, 4])).sort(), ["fffff", "lllll", "rrrr"]);
check("the small band is last, the others go from left to right", nearBands([...right, at("r4", 2200, 200), ...left], [5, 5]).map(b => b[0][0]), ["l", "r"]);
check("inside a band, the order they were made", nearBands(mixed, [5, 5, 4])[2], ["r0", "r1", "r2", "r3"]);
check("the one on its own is the one left out", nearBands([...left.slice(0, 2), at("x", 9000, 9000), ...left.slice(2)], [5, 1]), [["l0", "l1", "l2", "l3", "l4"], ["x"]]);
check("without a place on the map, the order they were made", nearBands([{ id: "a" }, { id: "b" }, { id: "c" }], [2, 1]), [["a", "b"], ["c"]]);
check("all on the same spot", nearBands(["a", "b", "c", "d"].map(id => at(id, 5, 5)), [2, 2]).flat().sort(), ["a", "b", "c", "d"]);
check("sizes that do not add up are an error", (() => { try { nearBands(left, [2, 2]); } catch { return "error"; } return "nothing"; })(), "error");
check("the nearest ones to a band", nearestTo(left, [right[0], far[0], at("n", 400, 200)], 1).map(item => item.id), ["n"]);

const plan = planGrouping([...left.map(item => ({ ...item, key: "g", groupId: null })), ...right.map(item => ({ ...item, key: "g", groupId: "OLD" })), { ...at("r9", 2200, 100), key: "g", groupId: null }], { g: 5 });
check("a newcomer goes to the band next to it", [plan.add, letters(plan.create.map(c => c.memberIds))], [[{ groupId: "OLD", memberIds: ["r9"] }], ["lllll"]]);

const model = createTypeModel({ key: "g", name: "Goblin", cr: 0.25, maximum: 5, members: mixed });
check("the window proposes the same", [model.expected, ["l0", "l4", "f0", "f4", "r0", "r3"].map(id => model.assignment[id]).filter((v, i, all) => i % 2 && v === all[i - 1]).length, model.assignment.r0], [[5, 5, 4], 3, 2]);

let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const crowd = Array.from({ length: 200 }, (_, i) => at(`m${i}`, random() * 9000, random() * 9000));
const from = performance.now();
const bands = nearBands(crowd, [...Array.from({ length: 39 }, () => 5), 4, 1]);
const time = performance.now() - from;
check("200 minions: everybody once, and quickly", [new Set(bands.flat()).size, time < 1500], [200, true]);
console.log(`      200 minions in ${Math.round(time)} ms`);
finish("bands of neighbours");
