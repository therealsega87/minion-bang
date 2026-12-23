// While the bands window is open, tokens are not moved on the map: the minions of the window are dragged onto a band
// instead, and the others stay where they are. The way Foundry handles the drag is put back when the window closes.
const ACTIONS = ["dragLeftStart", "dragLeftMove", "dragLeftDrop", "dragLeftCancel"];

const pointOf = event => {
  const source = event?.nativeEvent ?? event;
  return { x: event?.clientX ?? source?.clientX ?? 0, y: event?.clientY ?? source?.clientY ?? 0 };
};

export function takeOverDrag({ isMember, onStart, onMove, onDrop, onEnd }) {
  const saved = new Map();

  function take(token) {
    const manager = token?.mouseInteractionManager;
    if (!manager?.callbacks || saved.has(token)) return;
    const { callbacks, permissions } = manager;
    saved.set(token, { manager, callbacks: Object.fromEntries(ACTIONS.map(name => [name, callbacks[name]])), permission: permissions.dragLeftStart });
    // Asked every time: the window can take in more minions while it is open.
    permissions.dragLeftStart = () => isMember(token.id);
    callbacks.dragLeftStart = event => { onStart(token.id, pointOf(event)); };
    callbacks.dragLeftMove = event => { onMove(pointOf(event)); };
    // False: Foundry leaves the token where it was.
    callbacks.dragLeftDrop = event => { onDrop(pointOf(event)); return false; };
    callbacks.dragLeftCancel = () => { onEnd(); };
  }

  for (const token of canvas.tokens?.placeables ?? []) take(token);
  const hook = Hooks.on("drawToken", take);

  return () => {
    Hooks.off("drawToken", hook);
    for (const [token, { manager, callbacks, permission }] of saved) {
      if (token.destroyed) continue;
      Object.assign(manager.callbacks, callbacks);
      if (permission === undefined) delete manager.permissions.dragLeftStart;
      else manager.permissions.dragLeftStart = permission;
    }
    saved.clear();
  };
}
