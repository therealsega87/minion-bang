import { check, finish, settings } from "./helpers/fight.mjs";

const collection = class extends Map { [Symbol.iterator]() { return this.values(); } };
const sceneTokens = new collection();
Object.assign(canvas.scene, { tokens: sceneTokens });
game.i18n.format = (key, data) => (key.endsWith("DefaultName") ? `${data.name} band` : `${key} ${JSON.stringify(data)}`);
globalThis.foundry.applications.api.ApplicationV2 = class {};
const calls = [];
globalThis.getDocumentClass = () => ({ create: async () => combat });
const combat = { groups: [], combatants: [], async createEmbeddedDocuments(type, data) { calls.push([type, data]); return data.map(d => ({ id: d._id ?? "x", ...d })).reverse(); } };

const { BandsBoard } = await import("../scripts/ui/bands-board.js");
const { applyBoard, staleText, targetOf } = await import("../scripts/ui/bands-window.js");
const { bandTitle } = await import("../scripts/band-names.js");

const type = (name, count, cr = 1) => ({ key: name, name, cr, maximum: 5, members: Array.from({ length: count }, (_, i) => ({ id: `${name[0]}${i}`, name, img: `${name}.webp` })) });
const live = (id, name, members, extra = {}) => ({ id, name, members: members.map(m => ({ id: m, name: "Kobold", img: "k.webp", creature: "Kobold" })), rolled: false, color: "#ee9b3a", mode: undefined, captain: members[0], ...extra });
function make({ mode = "proposed", types = [type("Goblin", 9), type("Orc", 3)], groups = [], leftOut = 0 } = {}) {
  settings.bandSizeMode = mode;
  return new BandsBoard({ types, live: groups, leftOut });
}
const sizes = board => board.context().types.map(t => t.bands.map(b => b.members.length));

{
  const board = make();
  const { types, alone, applyLabel, canApply } = board.context();
  check("the proposal: every band with its own number and colour", [types.map(t => t.bands.map(b => b.mark)), new Set(types.flatMap(t => t.bands.map(b => b.color))).size], [[["1", "2"], ["3"]], 3]);
  check("the name has no number, which is in the disc", types[0].bands.map(b => b.title), ["Goblin", "Goblin"]);
  check("counts, and it can be applied", [types.flatMap(t => t.bands.map(b => b.count)), alone.count, canApply, applyLabel], [["5/5", "4/4", "3/3"], 0, true, "MINIONBANG.Bands.Apply"]);
  check("the first of each band is the captain", types[0].bands.map(b => b.members.filter(m => m.captain).map(m => m.id)), [["G0"], ["G5"]]);
}
{
  const board = make();
  board.setSelected(["G0", "nobody"]);
  check("only its minions can be selected", [...board.selected], ["G0"]);
  const { types, selection } = board.context();
  check("with a goblin selected, the orcs are not a destination", types.map(t => [t.off, ...t.bands.map(b => b.off)]), [[false, false, false], [true, true]]);
  check("the words say which keys work", [selection.captain, selection.hint], [false, 'MINIONBANG.Bands.MoveHint {"keys":"1, 2"}']);
  check("key 3 is the orcs: nothing moves", [board.pressKey("3"), board.selected.size], [false, 1]);
  check("key 2 moves it", [board.pressKey("2"), sizes(board)[0], board.selected.size], [true, [4, 5], 0]);
  check("with fixed sizes it is a mistake, explained with the number of the band", [board.context().canApply, board.context().problem.includes('"band":"1"')], [false, true]);
  check("a key with nothing selected is left to Foundry", [board.pressKey("1"), board.pressKey("x")], [false, false]);
}
{
  const board = make();
  board.drop(["G0"], { type: 0, band: 1, member: "G6" });
  const [first, second] = board.context().types[0].bands.map(b => b.members.map(m => m.id));
  check("fixed sizes: dropped on another minion, they swap", [first.includes("G6"), second.includes("G0"), sizes(board)[0], board.canApply], [true, true, [5, 4], true]);
  check("dropped on the orcs, nothing happens", [board.drop(["G1"], { type: 1, band: 0, member: "O0" }), sizes(board)], [0, [[5, 4], [3]]]);
  const free = make({ mode: "free" });
  free.drop(["G0"], { type: 0, band: 1, member: "G6" });
  check("free sizes: it moves", sizes(free)[0], [4, 5]);
}
{
  const board = make({ mode: "free" });
  board.addBand(0);
  check("a new band goes on with the numbers, after those of the orcs", board.context().types[0].bands.map(b => b.mark), ["1", "2", "4"]);
  board.setSelected(["G0", "G1", "O0"]);
  check("goblins and an orc selected: only the goblins move, the orc stays selected", [board.moveSelected({ type: 0, band: 2 }), [...board.selected]], [2, ["O0"]]);
  board.moveSelected({ alone: true });
  check("alone", board.context().alone.members.map(m => m.id), ["O0"]);
  board.move(["G2", "G3", "G4"], { type: 0, band: 1 });
  const { bands } = board.context().types[0];
  check("more than proposed: a warning, not a mistake", [bands[1].over, bands[1].count, board.canApply], [true, 'MINIONBANG.Bands.Over {"actual":7,"maximum":5}', true]);
  check("the empty one stays in the window and will not be made", [sizes(board)[0], bands[0].mark], [[0, 7, 2], "1"]);
}
{
  const board = make();
  board.setSelected(["G2"]);
  check("one selected minion can become the captain", board.captainChoice(), "G2");
  board.makeCaptain();
  check("and it does", [board.context().types[0].bands[0].members.find(m => m.captain).id, board.selected.size], ["G2", 0]);
  board.setSelected(["G2"]);
  check("the captain already is", board.captainChoice(), null);
  board.edit({ type: 0, band: 0 }, "mode", "average");
  board.setSelected(["G1"]);
  check("no captain when everybody rolls", [board.captainChoice(), board.context().types[0].bands[0].members.some(m => m.captain)], [null, false]);
  board.edit({ type: 0, band: 0 }, "name", "The Red Hand 1");
  board.edit({ type: 0, band: 0 }, "color", "#123456");
  const [band] = board.context().types[0].bands;
  check("name and colour from the gear", [band.title, band.color, band.textColor], ["The Red Hand", "#123456", "#ffffff"]);
}
{
  const board = make({ types: [], groups: [live("g1", "Kobold band 1", ["K1", "K2"]), live("g2", "Kobold band 2", ["K3"], { rolled: true })] });
  check("only bands already in the combat: nothing to save yet", [board.canApply, board.context().applyLabel, board.context().existing.map(g => [g.mark, g.title, g.count])], [false, "MINIONBANG.Bands.Save", [["1", "Kobold", "2"], ["2", "Kobold", "1"]]]);
  board.setSelected(["K2"]);
  board.makeCaptain();
  check("their captain can change until they roll", [board.canApply, board.existing.groups[0].captain], [true, "K2"]);
  board.setSelected(["K3"]);
  check("not after", board.captainChoice(), null);
  board.edit({ group: "g2" }, "color", "#3a9bee");
  check("the colour always", board.marks().filter(m => m.id === "K3").map(m => [m.color, m.label]), [["#3a9bee", "2"]]);
  board.syncExisting([live("g2", "Kobold band 2", ["K3"], { rolled: true })]);
  check("a band that is gone leaves the window, the edits of the other stay", board.existing.groups.map(g => [g.id, g.color]), [["g2", "#3a9bee"]]);
}
{
  const board = make({ groups: [live("g1", "Kobold band 1", ["K1"])], leftOut: 3 });
  check("the numbers go on after the bands of the combat, with other colours", [board.context().types.flatMap(t => t.bands.map(b => b.mark)), board.models[0].colors.includes("#ee9b3a")], [["2", "3", "4"], false]);
  check("some were left out: the window offers to take them all", board.context().leftOut, 'MINIONBANG.Bands.IncludeAll {"count":15}');
  const marks = board.marks("G1");
  check("on the map: the minions of the window, the one under the mouse lit up, not the bands of the combat", [marks.length, marks.filter(m => m.emphasis).map(m => m.id)], [12, ["G1"]]);
}
{
  const element = (dataset, inside = {}) => ({ closest: selector => (selector === "[data-target]" ? { dataset } : selector === "[data-member]" ? inside.member ?? null : null) });
  check("where something is dropped", [targetOf(null), targetOf(element({ target: "alone" })), targetOf(element({ target: "band", type: "1", band: "0" }, { member: { dataset: { member: "O1" } } }))], [null, { alone: true }, { type: 1, band: 0, member: "O1" }]);
  check("titles", [bandTitle("Goblin band 2", "Goblin"), bandTitle("Goblin 2", "Goblin"), bandTitle("The Red Hand", "Goblin"), bandTitle("7", "Goblin")], ["Goblin", "Goblin", "The Red Hand", "7"]);
}
{
  const board = make();
  check("tokens that are not there: said by name", staleText(board).startsWith("MINIONBANG.Bands.Stale"), true);
  check("and nothing is applied", [await applyBoard(board), calls.length, board.blockedText !== ""], [false, 0, true]);
  for (const id of board.memberIds) sceneTokens.set(id, { id, actorId: `A${id}`, hidden: false });
  board.setSelected(["G8"]);
  const [mine] = [...board.models[0].members].filter(m => m.id === "G8");
  check("now it can be applied", [await applyBoard(board), calls.map(c => c[0])], [true, ["CombatantGroup", "Combatant"]]);
  const [[, groups], [, members]] = calls;
  const nameOf = id => groups.find(g => g._id === members.find(m => m.tokenId === id).group).name;
  check("every minion in its own band, whatever order Foundry answers in", [nameOf("G0"), nameOf(mine.id), nameOf("O2")], ["Goblin band 1", "Goblin band 2", "Orc band 3"]);
  const error = console.error;
  console.error = () => {};
  combat.createEmbeddedDocuments = async () => { throw new Error("boom"); };
  check("a failure leaves the window as it is", await applyBoard(board), false);
  console.error = error;
}
finish("bands window");
