import { bandMark, SINGLE_COLOR } from "../engine/band-colors.js";
import { BAND_SIZE_MODES, canAddBands } from "../engine/band-size.js";
import { addBand, assignMember, bandMembers, createTypeModel, effectiveCaptain, evaluateModel, renameBand, setBandCaptain, setBandColor, setBandMode } from "../engine/band-window-model.js";
import { createExistingModel, hasPendingChanges, setExistingCaptain, setExistingColor, setExistingMode, shownCaptain, syncExistingModel } from "../engine/existing-bands.js";
import { INITIATIVE_MODES } from "../engine/group-initiative.js";
import { textColorOn } from "../engine/mark-shapes.js";
import { bandTitle, defaultBandName } from "../band-names.js";
import { currentSizeMode } from "../band-size-setting.js";
import { currentInitiativeMode } from "../adapters/group-initiative.js";

const MODE_ORDER = [INITIATIVE_MODES.CAPTAIN, INITIATIVE_MODES.AVERAGE, INITIATIVE_MODES.HIGHEST, INITIATIVE_MODES.LOWEST, INITIATIVE_MODES.MEDIAN];
const NO_COLOR = "#808080";
const text = (key, data) => (data ? game.i18n.format(`MINIONBANG.Bands.${key}`, data) : game.i18n.localize(`MINIONBANG.Bands.${key}`));

export function buildModels(types, takenNames = [], usedColors = [], sizeMode = currentSizeMode()) {
  const taken = [...takenNames];
  const used = [...usedColors];
  return types.map(type => {
    const model = createTypeModel({ ...type, name: defaultBandName(type.name), takenNames: [...taken], usedColors: [...used], sizeMode });
    // The band is "Goblin band 1", not "Goblin 1": that is what the minions are called.
    model.name = type.name;
    taken.push(...model.names);
    used.push(...model.colors);
    return model;
  });
}

function modeOptions(chosen) {
  const usual = text("ModeDefault", { mode: text(`ModeShort.${currentInitiativeMode()}`) });
  return [
    { value: "", label: usual, selected: chosen === null },
    ...MODE_ORDER.map(mode => ({ value: mode, label: text(`ModeShort.${mode}`), selected: chosen === mode }))
  ];
}

const usesCaptain = mode => (mode ?? currentInitiativeMode()) === INITIATIVE_MODES.CAPTAIN;

// Everything the bands window knows and does, without the page: what is chosen, where it can go, what is wrong.
// Minions are known by the id of their token.
export class BandsBoard {
  constructor({ types = [], live = [], leftOut = 0 } = {}) {
    this.selected = new Set();
    this.openGear = null;
    this.blockedText = "";
    this.rebuild({ types, live, leftOut });
  }

  // Back to the proposal, with the minions that are there now.
  rebuild({ types, live, leftOut = 0 }) {
    this.models = buildModels(types, live.map(group => group.name), live.map(group => group.color));
    this.existing = createExistingModel(live);
    this.images = new Map(live.flatMap(group => group.members.map(member => [member.id, member.img])));
    this.leftOut = leftOut;
    this.blockedText = "";
    this.openGear = null;
    this.setSelected([...this.selected]);
  }

  syncExisting(live) {
    this.existing = syncExistingModel(this.existing, live);
    for (const member of live.flatMap(group => group.members)) this.images.set(member.id, member.img);
    this.setSelected([...this.selected]);
  }

  get memberIds() {
    return this.models.flatMap(model => model.members.map(member => member.id));
  }

  typeOf(id) {
    return this.models.findIndex(model => model.members.some(member => member.id === id));
  }

  groupOf(id) {
    return this.existing.groups.find(group => group.members.some(member => member.id === id)) ?? null;
  }

  has(id) {
    return this.typeOf(id) >= 0 || this.groupOf(id) !== null;
  }

  setSelected(ids) {
    this.selected = new Set(ids.filter(id => this.has(id)));
  }

  toggleSelected(id) {
    if (this.selected.has(id)) this.selected.delete(id);
    else if (this.has(id)) this.selected.add(id);
  }

  // A band takes only its own creature. With nothing selected every band is an open door.
  canReceive(typeIndex, ids = [...this.selected]) {
    return ids.length === 0 || ids.some(id => this.typeOf(id) === typeIndex);
  }

  // target: { type, band } for a band, { alone: true } for "Alone". Returns how many moved.
  move(ids, target) {
    let moved = 0;
    for (const id of ids) {
      const typeIndex = this.typeOf(id);
      if (typeIndex < 0 || (!target.alone && target.type !== typeIndex)) continue;
      this.models[typeIndex] = assignMember(this.models[typeIndex], id, target.alone ? null : target.band);
      this.selected.delete(id);
      moved += 1;
    }
    return moved;
  }

  moveSelected(target) {
    return this.move([...this.selected], target);
  }

  // The two minions change places.
  swap(id, other) {
    const typeIndex = this.typeOf(id);
    if (typeIndex < 0 || id === other || this.typeOf(other) !== typeIndex) return false;
    const { assignment } = this.models[typeIndex];
    const [mine, theirs] = [assignment[id], assignment[other]];
    if (mine === theirs) return false;
    this.models[typeIndex] = assignMember(assignMember(this.models[typeIndex], id, theirs), other, mine);
    this.selected.delete(id);
    return true;
  }

  // Dropped on a minion of another band: with fixed sizes they swap, or the band would be too big.
  drop(ids, target) {
    if (ids.length === 1 && target.member && !target.alone) {
      const typeIndex = this.typeOf(ids[0]);
      if (this.models[typeIndex]?.sizeMode === BAND_SIZE_MODES.PROPOSED && this.swap(ids[0], target.member)) return 1;
    }
    return this.move(ids, target);
  }

  // The number of a band moves the selection there, 0 to "Alone".
  pressKey(key) {
    if (this.selected.size === 0 || !/^[0-9]$/.test(String(key))) return false;
    if (key === "0") return this.moveSelected({ alone: true }) > 0;
    for (const [type, model] of this.models.entries()) {
      const band = model.names.findIndex(name => bandMark(name) === key);
      if (band >= 0) return this.moveSelected({ type, band }) > 0;
    }
    return false;
  }

  addBand(typeIndex) {
    const others = this.models.filter((_, index) => index !== typeIndex);
    this.models[typeIndex] = addBand(this.models[typeIndex], {
      takenNames: [...others.flatMap(model => model.names), ...this.existing.groups.map(group => group.name)],
      usedColors: [...others.flatMap(model => model.colors), ...this.existing.groups.map(group => group.color)]
    });
  }

  // The one selected minion, if it can become the captain of its band.
  captainChoice() {
    if (this.selected.size !== 1) return null;
    const [id] = this.selected;
    const typeIndex = this.typeOf(id);
    if (typeIndex >= 0) {
      const model = this.models[typeIndex];
      const band = model.assignment[id];
      return band !== null && usesCaptain(model.modes[band]) && effectiveCaptain(model, band) !== id ? id : null;
    }
    const group = this.groupOf(id);
    return group && !group.rolled && usesCaptain(group.mode) && shownCaptain(group) !== id ? id : null;
  }

  makeCaptain() {
    const id = this.captainChoice();
    if (id === null) return false;
    const typeIndex = this.typeOf(id);
    if (typeIndex >= 0) this.models[typeIndex] = setBandCaptain(this.models[typeIndex], this.models[typeIndex].assignment[id], id);
    else this.existing = setExistingCaptain(this.existing, this.groupOf(id).id, id);
    this.selected.clear();
    return true;
  }

  // field: "name", "color" or "mode". where: { type, band } or { group }.
  edit(where, field, value) {
    if (where.group) {
      if (field === "color") this.existing = setExistingColor(this.existing, where.group, value);
      if (field === "mode") this.existing = setExistingMode(this.existing, where.group, value || null);
      return;
    }
    const model = this.models[where.type];
    if (field === "name") this.models[where.type] = renameBand(model, where.band, value);
    if (field === "color") this.models[where.type] = setBandColor(model, where.band, value);
    if (field === "mode") this.models[where.type] = setBandMode(model, where.band, value || null);
  }

  problems() {
    const keys = { count: "Count", name: "Name", tooSmall: "TooSmall", tooBig: "TooBig" };
    return this.models.flatMap(model => evaluateModel(model).errors.map(error => text(`Error.${keys[error.code]}`, {
      band: bandMark(model.names[error.band]) || error.band + 1, expected: error.expected, actual: error.actual, maximum: model.maximum
    })));
  }

  get hasEdits() {
    return hasPendingChanges(this.existing);
  }

  get canApply() {
    return this.blockedText === "" && this.problems().length === 0 && (this.models.length > 0 || this.hasEdits);
  }

  portrait(member, captain) {
    return { id: member.id, name: member.name, img: member.img ?? this.images.get(member.id), captain, selected: this.selected.has(member.id) };
  }

  bandContext(model, typeIndex, evaluation, size) {
    const { index, actual, expected, over, countOk } = evaluation;
    const color = model.colors[index];
    const captain = usesCaptain(model.modes[index]) ? effectiveCaptain(model, index) : null;
    const members = bandMembers(model, index).map(member => this.portrait(member, member.id === captain));
    const key = `new-${typeIndex}-${index}`;
    return {
      key, type: typeIndex, band: index, color, textColor: textColorOn(color),
      mark: bandMark(model.names[index]),
      title: bandTitle(model.names[index], model.name),
      name: model.names[index],
      count: size.fixed ? `${actual}/${expected}` : over ? text("Over", { actual, maximum: model.maximum }) : String(actual),
      over, wrong: !countOk, members, thumb: members[0]?.img ?? model.members[0].img,
      off: !this.canReceive(typeIndex), gear: this.openGear === key, modeOptions: modeOptions(model.modes[index])
    };
  }

  context() {
    const problems = this.problems();
    const selectedHere = [...this.selected].filter(id => this.typeOf(id) >= 0);
    const alone = this.models.flatMap(model => model.members.filter(member => model.assignment[member.id] === null)).map(member => this.portrait(member, false));
    const marks = this.models.flatMap((model, type) => (this.canReceive(type) ? model.names.map(bandMark) : [])).filter(mark => /^[1-9]$/.test(mark));
    const fixed = this.models.some(model => model.sizeMode === BAND_SIZE_MODES.PROPOSED);
    return {
      types: this.models.map((model, index) => ({
        index, name: model.name, canAdd: canAddBands(model.sizeMode), off: !this.canReceive(index),
        info: text("TypeInfo", { count: model.members.length, maximum: model.maximum }),
        bands: evaluateModel(model).bands.map(band => this.bandContext(model, index, band, { fixed: model.sizeMode === BAND_SIZE_MODES.PROPOSED }))
      })),
      hasNew: this.models.length > 0,
      alone: { members: alone, count: alone.length, color: SINGLE_COLOR, textColor: textColorOn(SINGLE_COLOR), off: this.selected.size > 0 && selectedHere.length === 0 },
      existing: this.existing.groups.map(group => {
        const color = group.color ?? NO_COLOR;
        const captain = usesCaptain(group.mode) ? shownCaptain(group) : null;
        const key = `live-${group.id}`;
        return {
          key, id: group.id, color, textColor: textColorOn(color), mark: bandMark(group.name), title: bandTitle(group.name, group.members[0]?.creature),
          count: String(group.members.length), rolled: group.rolled, gear: this.openGear === key, modeOptions: modeOptions(group.mode),
          members: group.members.map(member => this.portrait(member, member.id === captain)), thumb: this.images.get(group.members[0]?.id),
          off: this.selected.size > 0
        };
      }),
      selection: this.selected.size === 0 ? null : {
        label: text(this.selected.size === 1 ? "SelectedOne" : "Selected", { count: this.selected.size }),
        captain: this.captainChoice() !== null,
        hint: selectedHere.length > 0 ? text("MoveHint", { keys: marks.join(", ") }) : ""
      },
      help: this.models.length === 0 ? "" : text(fixed ? "HelpFixed" : "Help"),
      problem: this.blockedText || problems.join(" "),
      leftOut: this.leftOut > 0 ? text("IncludeAll", { count: this.leftOut + this.memberIds.length }) : "",
      applyLabel: text(this.models.length > 0 ? "Apply" : "Save"),
      canApply: this.canApply
    };
  }

  // How the tokens are marked on the map while the window is open.
  marks(hovered = null) {
    const marks = this.models.flatMap(model => model.members.map(member => {
      const band = model.assignment[member.id];
      return {
        id: member.id, single: band === null, color: band === null ? SINGLE_COLOR : model.colors[band],
        label: band === null ? null : bandMark(model.names[band]), selected: this.selected.has(member.id), emphasis: hovered === member.id
      };
    }));
    for (const group of this.existing.groups) {
      const edited = group.color !== null && group.color !== group.original.color;
      for (const member of group.members) {
        const selected = this.selected.has(member.id);
        if (edited || selected || hovered === member.id) marks.push({ id: member.id, single: false, color: group.color ?? NO_COLOR, label: bandMark(group.name), selected, emphasis: hovered === member.id });
      }
    }
    return marks;
  }
}
