// A PIXI that only remembers what was drawn.
export class FakeGraphics {
  constructor() {
    this.destroyed = false;
    this.alpha = 1;
    this.calls = [];
    this.children = [];
    this.position = { set: (x, y) => { this.at = [x, y]; } };
    return new Proxy(this, {
      get: (target, key) => (key in target || typeof key === "symbol" ? target[key] : key === "text" || key === "then" ? undefined : (...args) => { target.calls.push([key, ...args]); })
    });
  }
  addChild(child) { this.children.push(child); return child; }
  destroy() { this.destroyed = true; }
}

export function installPixi() {
  globalThis.PIXI = { Graphics: FakeGraphics, Text: class { constructor(text) { this.text = text; } } };
  const objects = new Map();
  const primary = { children: [], addChild(child) { this.children.push(child); return child; } };
  const makeToken = (id, w = 100, h = 100) => {
    const token = { id, w, h, x: 0, y: 0, visible: true, destroyed: false, children: [], document: { elevation: 0, sort: 0 }, addChild(g) { this.children.push(g); return g; } };
    objects.set(id, token);
    return token;
  };
  const alive = list => list.filter(part => !part.destroyed);
  return {
    objects, primary, makeToken,
    over: id => alive(objects.get(id).children),
    under: () => alive(primary.children),
    label: id => alive(objects.get(id).children).flatMap(g => g.children.map(c => c.text))[0] ?? null
  };
}
