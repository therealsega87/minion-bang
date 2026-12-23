// Creatures that stand together go in the same band. The sizes are given; only who goes where changes.
const PASSES = 30;
const TURNS = 10;

const placed = item => Number.isFinite(item?.x) && Number.isFinite(item?.y);
const square = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

function centre(items) {
  const sum = items.reduce((at, item) => ({ x: at.x + item.x, y: at.y + item.y }), { x: 0, y: 0 });
  return { x: sum.x / items.length, y: sum.y / items.length };
}

const byDistance = (from, items) => items.map((item, index) => ({ item, index, far: square(from, item) }))
  .sort((a, b) => a.far - b.far || a.index - b.index).map(entry => entry.item);

// The items nearest to a point. Without a place on the map, the first ones.
export function nearestTo(from, items, count) {
  if (from.length === 0 || ![...from, ...items].every(placed)) return items.slice(0, count);
  return byDistance(centre(from), items).slice(0, count);
}

const spread = band => {
  const middle = centre(band);
  return band.reduce((total, item) => total + square(item, middle), 0);
};

// Each band starts from the creature farthest from the others and takes those around it.
function fill(items, sizes) {
  let left = [...items];
  return sizes.map(size => {
    const seed = byDistance(centre(left), left).at(-1);
    const band = byDistance(seed, left).slice(0, size);
    const taken = new Set(band);
    left = left.filter(item => !taken.has(item));
    return band;
  });
}

// Two creatures change places as long as the bands get tighter.
function tighten(bands) {
  for (let pass = 0; pass < PASSES; pass += 1) {
    let better = false;
    for (let a = 0; a < bands.length; a += 1) {
      for (let b = a + 1; b < bands.length; b += 1) {
        for (let i = 0; i < bands[a].length; i += 1) {
          for (let j = 0; j < bands[b].length; j += 1) {
            const [p, q] = [bands[a][i], bands[b][j]];
            const [from, to] = [centre(bands[a]), centre(bands[b])];
            const [n, m] = [bands[a].length, bands[b].length];
            const change = square(q, from) - square(p, from) - square(p, q) / n
              + square(p, to) - square(q, to) - square(p, q) / m;
            if (change > -1e-6) continue;
            bands[a][i] = q;
            bands[b][j] = p;
            better = true;
          }
        }
      }
    }
    if (!better) break;
  }
  return bands;
}

// items: { id, x, y } in the order they were made. sizes: how many in each band, from the biggest. Returns the ids of
// each band. Bands of the same size go from left to right. Without a place on the map, the order they were made.
export function nearBands(items, sizes) {
  const total = sizes.reduce((sum, size) => sum + size, 0);
  if (total !== items.length || sizes.some(size => !Number.isInteger(size) || size < 1)) {
    throw new Error(`nearBands: ${sizes.join(" + ")} is not ${items.length}`);
  }
  if (sizes.length < 2 || !items.every(placed)) {
    let from = 0;
    return sizes.map(size => items.slice(from, from += size).map(item => item.id));
  }
  // The small band can be anywhere on the map: every turn is tried, and the tightest result wins.
  let best = null;
  const tried = new Set();
  for (let turn = 0; turn < sizes.length && tried.size < TURNS; turn += 1) {
    const order = [...sizes.slice(turn), ...sizes.slice(0, turn)];
    if (tried.has(order.join())) continue;
    tried.add(order.join());
    const bands = tighten(fill(items, order));
    const cost = bands.reduce((sum, band) => sum + spread(band), 0);
    if (best === null || cost < best.cost - 1e-6) best = { bands, cost };
  }
  const made = new Map(items.map((item, index) => [item.id, index]));
  const middles = new Map(best.bands.map(band => [band, centre(band)]));
  best.bands.sort((a, b) => middles.get(a).x - middles.get(b).x || middles.get(a).y - middles.get(b).y);
  return sizes.map(size => {
    const [band] = best.bands.splice(best.bands.findIndex(entry => entry.length === size), 1);
    return band.map(item => item.id).sort((a, b) => made.get(a) - made.get(b));
  });
}
