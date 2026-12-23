import { MODULE_ID, debugLog, errorLog } from "../log.js";
import { applyExistingChanges, readLiveGroups } from "../adapters/existing-bands.js";
import { applyBandPlan, checkPlan } from "../adapters/band-apply.js";
import { collectBandTypes } from "../adapters/band-source.js";
import { buildApplyPlan } from "../engine/band-apply.js";
import { pendingChanges } from "../engine/existing-bands.js";
import { isHorizontal, nextLayout, normalizeLayout, placeWindow, takenBy } from "../engine/window-place.js";
import { groupsActive } from "../groups-status.js";
import { BandsBoard } from "./bands-board.js";
import { clearBandRings, showBandRings } from "./band-rings.js";
import { currentView, frameTokens, moveCamera, showToken } from "./camera.js";
import { takeOverDrag } from "./map-drag.js";
import { edgeDepth, interfaceEdges } from "./screen-space.js";

const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/bands-window.hbs`;
const HOVER_DELAY_MS = 180;
const WATCHED = ["deleteToken", "createToken", "createCombatant", "deleteCombatant", "updateCombatant", "createCombatantGroup", "updateCombatantGroup", "deleteCombatantGroup"];
const TYPING = "input, select, textarea, [contenteditable='true'], prose-mirror";
let openWindow = null;

const text = (key, data) => (data ? game.i18n.format(`MINIONBANG.Bands.${key}`, data) : game.i18n.localize(`MINIONBANG.Bands.${key}`));

function setting(key, fallback) {
  try { return game.settings.get(MODULE_ID, key); } catch { return fallback; }
}

const currentLayout = () => normalizeLayout(setting("bandsLayout", "right"));
const isMini = () => setting("bandsMini", false) === true;

function readWorld(options) {
  const { types, leftOut } = collectBandTypes(options);
  return { types, leftOut, live: readLiveGroups() };
}

// "", or who is not there any more. The proposal has to be made again.
export function staleText(board) {
  const check = checkPlan({ groups: [{ memberIds: board.memberIds }], singles: [] });
  if (check.ok) return "";
  const names = new Map(board.models.flatMap(model => model.members.map(member => [member.id, member.name])));
  return text("Stale", { names: [...check.missing, ...check.inCombat].map(id => names.get(id) ?? id).join(", ") });
}

// Writes the board: the changes to the bands already in the combat, then the new ones. True when all went well.
export async function applyBoard(board) {
  board.blockedText = staleText(board);
  if (!board.canApply) return false;
  const pending = pendingChanges(board.existing);
  if (pending.length > 0) {
    try {
      const done = await applyExistingChanges(pending);
      ui.notifications.info(text("ExistingApplied", { count: done.updated }));
    } catch (error) {
      errorLog("The existing bands could not be updated:", error);
      ui.notifications.error(text("ExistingFailed"));
      return false;
    }
  }
  if (board.models.length === 0) return true;
  const plan = buildApplyPlan(board.models);
  try {
    const result = await applyBandPlan(plan);
    ui.notifications.info(text("Applied", { groups: result.groups, singles: plan.singles.length }));
  } catch (error) {
    errorLog("The bands could not be applied:", error);
    ui.notifications.error(text("ApplyFailed", { groups: error.partial?.groups ?? 0, combatants: error.partial?.combatants ?? 0 }));
    return false;
  }
  return true;
}

// The band, "Alone" or minion under a point of the window.
export function targetOf(element) {
  const place = element?.closest?.("[data-target]");
  if (!place) return null;
  if (place.dataset.target === "alone") return { alone: true };
  return { type: Number(place.dataset.type), band: Number(place.dataset.band), member: element.closest("[data-member]")?.dataset.member ?? null };
}

const whereOf = element => (element.dataset.group ? { group: element.dataset.group } : { type: Number(element.dataset.type), band: Number(element.dataset.band) });

function createWindowClass() {
  const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
  return class BandsWindow extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id: "minion-bang-bands",
      classes: ["minion-bang-bands-window", "minion-bang-panel"],
      window: { title: "MINIONBANG.Bands.Title", icon: "minion-bang-icon minion-bang-icon-band", resizable: false },
      position: { width: "auto", height: "auto" },
      actions: {
        apply() { return this.apply(); },
        reset() { return this.reset(); },
        includeAll() { return this.reset({ all: true }); },
        addBand(event, target) { this.board.addBand(Number(target.dataset.type)); return this.render(); },
        member(event, target) { return this.clickMember(target.dataset.member); },
        moveHere(event, target) { return this.moveTo(targetOf(target)); },
        gear(event, target) { this.board.openGear = this.board.openGear === target.dataset.key ? null : target.dataset.key; return this.render(); },
        captain() { this.board.makeCaptain(); return this.render(); },
        layout() { return game.settings.set(MODULE_ID, "bandsLayout", nextLayout(currentLayout())); },
        mini() { return game.settings.set(MODULE_ID, "bandsMini", !isMini()); }
      }
    };

    static PARTS = { body: { template: TEMPLATE_PATH, scrollable: [".minion-bang-bands-scroll"] } };

    constructor(world, options = {}) {
      super(options);
      this.board = new BandsBoard(world);
      this.hovered = null;
      this.scene = canvas.scene;
    }

    async _prepareContext() {
      const mini = isMini();
      return { ...this.board.context(), mini, full: !mini, horizontal: isHorizontal(currentLayout()) };
    }

    async _renderFrame(options) {
      const frame = await super._renderFrame(options);
      const close = frame.querySelector('.window-header [data-action="close"]');
      for (const [action, icon] of [["layout", "fa-table-columns"], ["mini", "fa-window-minimize"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `header-control icon fa-solid ${icon}`;
        button.dataset.action = action;
        close?.before(button);
      }
      return frame;
    }

    _onRender() {
      const layout = currentLayout();
      const mini = isMini();
      this.element.classList.toggle("horizontal", isHorizontal(layout));
      this.element.classList.toggle("mini", mini);
      const label = (action, value) => {
        const button = this.element.querySelector(`.window-header [data-action="${action}"]`);
        if (!button) return;
        button.dataset.tooltip = value;
        button.setAttribute("aria-label", value);
      };
      label("layout", text("LayoutButton", { layout: game.i18n.localize(`MINIONBANG.BandsLayout.${layout}`) }));
      label("mini", text(mini ? "MiniOff" : "MiniOn"));
      this.wireBody();
      this.place();
      this.watch();
      this.redraw();
    }

    // ---- the page

    wireBody() {
      const root = this.element.querySelector(".window-content");
      const on = (selector, type, run) => {
        for (const element of root.querySelectorAll(selector)) element.addEventListener(type, event => run(element, event));
      };
      on("[data-member]", "pointerenter", element => this.hover(element.dataset.member));
      on("[data-member]", "pointerleave", () => this.hover(null));
      on("[data-member][draggable]", "dragstart", (element, event) => {
        const ids = this.dragged(element.dataset.member);
        event.dataTransfer.setData("text/plain", JSON.stringify({ minionBang: ids }));
        this.dragging = ids;
      });
      on("[data-member][draggable]", "dragend", () => { this.dragging = null; this.showTarget(null); });
      root.ondragover = event => {
        const target = this.dragging && targetOf(event.target);
        this.showTarget(target ? event.target : null);
        if (target) event.preventDefault();
      };
      root.ondrop = event => {
        const target = targetOf(event.target);
        if (!this.dragging || !target) return;
        event.preventDefault();
        this.dropOn(this.dragging, target);
      };
      // Anywhere on a band, when something is selected.
      root.onclick = event => {
        if (this.board.selected.size === 0 || event.target.closest(`button, a, label, [data-action], ${TYPING}`)) return;
        const target = targetOf(event.target);
        if (target) this.moveTo(target);
      };
      on("[data-edit]", "change", element => {
        this.board.edit(whereOf(element), element.dataset.edit, element.value);
        this.render();
      });
      on("[data-edit=color]", "input", element => {
        this.board.edit(whereOf(element), "color", element.value);
        element.closest("[data-key]")?.style.setProperty("--minion-bang-band-color", element.value);
        this.redraw();
      });
    }

    dragged(id) {
      return this.board.selected.has(id) ? [...this.board.selected] : [id];
    }

    showTarget(element) {
      const place = element?.closest?.("[data-target]") ?? null;
      const good = place && !place.classList.contains("off") && (!this.dragging || place.dataset.target === "alone" || this.board.canReceive(Number(place.dataset.type), this.dragging));
      for (const other of this.element?.querySelectorAll(".minion-bang-drop") ?? []) if (other !== place || !good) other.classList.remove("minion-bang-drop");
      if (good) place.classList.add("minion-bang-drop");
    }

    clickMember(id) {
      this.board.toggleSelected(id);
      if (!this.board.selected.has(id)) this.releaseOnMap([id]);
      return this.render();
    }

    moveTo(target) {
      if (!target || this.board.selected.size === 0) return undefined;
      const before = [...this.board.selected];
      this.board.moveSelected(target);
      this.releaseOnMap(before.filter(id => !this.board.selected.has(id)));
      return this.render();
    }

    dropOn(ids, target) {
      this.board.drop(ids, target);
      this.dragging = null;
      this.releaseOnMap(ids.filter(id => !this.board.selected.has(id)));
      return this.render();
    }

    hover(id) {
      if (this.hovered === id) return;
      this.hovered = id;
      this.redraw();
      clearTimeout(this.hoverTimer);
      if (id) this.hoverTimer = setTimeout(() => showToken(id, this.free()), HOVER_DELAY_MS);
    }

    redraw() {
      try {
        if (this.rendered) showBandRings(this.board.marks(this.hovered));
      } catch (error) {
        errorLog("The bands could not be drawn on the map:", error);
      }
    }

    // ---- the place on the screen and the map

    free() {
      const { left, top, right, bottom } = this.edges ?? interfaceEdges();
      const taken = this.taken ?? { side: "right", size: 0 };
      const free = { left, top, right: globalThis.innerWidth - right, bottom: globalThis.innerHeight - bottom };
      free[taken.side] += taken.side === "left" || taken.side === "top" ? taken.size : -taken.size;
      return free;
    }

    place({ measure = false } = {}) {
      const layout = currentLayout();
      const mode = `${layout} ${isMini()}`;
      const moved = this.placed && (Math.abs(this.position.left - this.placed.left) > 2 || Math.abs(this.position.top - this.placed.top) > 2);
      if (moved && !measure && mode === this.mode) return;
      if (measure || !this.edges || mode !== this.mode) this.edges = interfaceEdges();
      const screen = { width: globalThis.innerWidth, height: globalThis.innerHeight };
      const { style } = this.element;
      const edges = this.edgesFor(layout, screen);
      const limits = placeWindow({ layout, edges, screen, size: { width: 0, height: 0 } });
      style.setProperty("--minion-bang-max-width", `${limits.maxWidth}px`);
      style.setProperty("--minion-bang-max-height", `${limits.maxHeight}px`);
      const size = { width: this.element.offsetWidth, height: this.element.offsetHeight };
      const { left, top } = placeWindow({ layout, edges, screen, size });
      this.setPosition({ left, top });
      this.placed = { left: this.position.left, top: this.position.top };
      this.taken = takenBy({ layout, size });
      if (mode !== this.mode || measure) {
        this.mode = mode;
        this.frame();
      }
    }

    // A window on one side has only to clear what is above and below it, not the whole width of the screen.
    edgesFor(layout, screen) {
      if (isHorizontal(layout)) return this.edges;
      const width = this.element.offsetWidth;
      const left = layout === "left" ? this.edges.left : screen.width - this.edges.right - width;
      return { ...this.edges, top: edgeDepth("top", left, left + width), bottom: edgeDepth("bottom", left, left + width) };
    }

    frame() {
      this.savedView ??= currentView();
      const ids = [...this.board.memberIds, ...this.board.existing.groups.flatMap(group => group.members.map(member => member.id))];
      frameTokens(ids, this.free());
    }

    releaseOnMap(ids) {
      this.syncing = true;
      for (const id of ids) {
        const token = canvas.tokens?.get(id);
        if (token?.controlled) token.release();
      }
      this.syncing = false;
    }

    startGhost(id, point) {
      this.dragging = this.dragged(id);
      this.ghost = document.createElement("div");
      this.ghost.className = "minion-bang-ghost";
      const image = document.createElement("img");
      image.src = canvas.tokens.get(id)?.document.texture.src ?? "";
      this.ghost.append(image);
      if (this.dragging.length > 1) this.ghost.append(String(this.dragging.length));
      document.body.append(this.ghost);
      this.moveGhost(point);
    }

    moveGhost({ x, y }) {
      if (!this.ghost) return;
      this.ghost.style.translate = `${x}px ${y}px`;
      const under = document.elementFromPoint(x, y);
      this.showTarget(this.element.contains(under) ? under : null);
    }

    dropGhost({ x, y }) {
      const under = document.elementFromPoint(x, y);
      const target = this.element.contains(under) ? targetOf(under) : null;
      const ids = this.dragging;
      this.endGhost();
      if (target && ids) this.dropOn(ids, target);
    }

    endGhost() {
      this.ghost?.remove();
      this.ghost = null;
      this.dragging = null;
      this.showTarget(null);
    }

    // ---- what happens around the window while it is open

    watch() {
      if (this.stops) return;
      const hook = (name, run) => { const id = Hooks.on(name, run); return () => Hooks.off(name, id); };
      let timer = null;
      const refresh = () => {
        clearTimeout(timer);
        timer = setTimeout(() => this.refreshWorld(), 50);
      };
      const listen = (target, type, run, options) => { target.addEventListener(type, run, options); return () => target.removeEventListener(type, run, options); };
      this.stops = [
        ...WATCHED.map(name => hook(name, refresh)),
        hook("controlToken", () => this.readSelection()),
        hook("canvasTearDown", () => { this.savedView = null; this.close(); }),
        hook("collapseSidebar", () => setTimeout(() => this.rendered && this.place({ measure: true }), 350)),
        hook("preUpdateToken", (token, changes) => {
          if (changes?.x === undefined && changes?.y === undefined) return undefined;
          this.explainLock();
          return false;
        }),
        listen(globalThis, "resize", () => this.rendered && this.place({ measure: true })),
        // Before Foundry, which uses the numbers for the macros and Escape for its own menu.
        listen(globalThis, "keydown", event => this.pressKey(event), { capture: true }),
        takeOverDrag({
          isMember: id => this.board.typeOf(id) >= 0,
          onStart: (id, point) => this.startGhost(id, point),
          onMove: point => this.moveGhost(point),
          onDrop: point => this.dropGhost(point),
          onEnd: () => this.endGhost()
        })
      ];
      this.readSelection();
      // On a slow computer the sidebar ends its movement late: only then its place is known.
      const sidebar = document.querySelector?.("#sidebar");
      if (sidebar) {
        let ended = null;
        this.stops.push(listen(sidebar, "transitionend", () => {
          clearTimeout(ended);
          ended = setTimeout(() => this.settle(), 100);
        }), () => clearTimeout(ended));
      }
      // The sidebar may still be opening while the window appears.
      for (const delay of [400, 1500]) {
        const again = setTimeout(() => this.settle(), delay);
        this.stops.push(() => clearTimeout(again));
      }
    }

    settle() {
      if (!this.rendered) return;
      const now = interfaceEdges();
      if (Object.keys(now).some(side => Math.abs(now[side] - this.edges[side]) > 12)) this.place({ measure: true });
    }

    unwatch() {
      for (const stop of this.stops ?? []) stop();
      this.stops = null;
    }

    explainLock() {
      const now = Date.now();
      if (now - (this.explained ?? 0) < 5000) return;
      this.explained = now;
      ui.notifications.info(text("TokensLocked"));
    }

    readSelection() {
      if (this.syncing) return;
      const controlled = (canvas.tokens?.controlled ?? []).map(token => token.id).filter(id => this.board.has(id));
      const before = [...this.board.selected].join();
      this.board.setSelected(controlled);
      if ([...this.board.selected].join() !== before) this.render();
    }

    pressKey(event) {
      if (event.ctrlKey || event.altKey || event.metaKey || event.target?.closest?.(TYPING)) return;
      let done = false;
      if (event.key === "Escape" && this.board.selected.size > 0) {
        this.releaseOnMap([...this.board.selected]);
        this.board.setSelected([]);
        done = true;
      } else if (this.board.selected.size > 0 && /^[0-9]$/.test(event.key)) {
        const before = [...this.board.selected];
        this.board.pressKey(event.key);
        this.releaseOnMap(before.filter(id => !this.board.selected.has(id)));
        done = true;
      }
      if (!done) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      this.render();
    }

    refreshWorld() {
      if (this.applying || !this.rendered) return;
      this.board.syncExisting(readLiveGroups());
      this.board.blockedText = staleText(this.board);
      this.board.leftOut = collectBandTypes({ only: this.board.memberIds }).leftOut;
      this.render();
    }

    reset(options = {}) {
      const all = options.all === true || this.board.leftOut === 0;
      this.board.rebuild(readWorld({ all, only: all ? null : this.board.memberIds }));
      this.mode = null;
      return this.render();
    }

    async apply() {
      if (this.applying) return false;
      this.applying = true;
      let done = false;
      try {
        done = await applyBoard(this.board);
      } catch (error) {
        errorLog("The bands could not be applied:", error);
        ui.notifications.error(text("ApplyFailed", { groups: 0, combatants: 0 }));
      } finally {
        this.applying = false;
      }
      if (done) await this.close();
      else this.refreshWorld();
      return done;
    }

    _onClose(options) {
      clearTimeout(this.hoverTimer);
      this.endGhost();
      this.unwatch();
      clearBandRings();
      if (this.savedView && canvas.scene === this.scene) moveCamera(this.savedView);
      if (openWindow === this) openWindow = null;
      return super._onClose?.(options);
    }
  };
}

// The setting of the place or of the small version changed: the open window follows.
export function refreshBandsWindow() {
  if (openWindow?.rendered) openWindow.render().catch(error => errorLog("The bands window could not be redrawn:", error));
}

export async function openBandsWindow() {
  if (!game.user?.isGM) return false;
  if (!groupsActive()) {
    ui.notifications.warn(text("GroupsOff"));
    return false;
  }
  // A second click must not throw away what the GM is arranging.
  if (openWindow?.rendered) {
    openWindow.bringToFront?.();
    return true;
  }
  try {
    const world = readWorld();
    if (world.types.length === 0 && world.live.length === 0) {
      ui.notifications.info(text("NoCandidates"));
      return false;
    }
    const BandsWindow = createWindowClass();
    openWindow = new BandsWindow(world);
    await openWindow.render({ force: true });
    debugLog(`Bands window: ${world.types.length} creatures, ${world.live.length} bands in the combat.`);
    return true;
  } catch (error) {
    openWindow = null;
    errorLog("The bands window could not be opened:", error);
    ui.notifications.error(text("OpenFailed"));
    return false;
  }
}
