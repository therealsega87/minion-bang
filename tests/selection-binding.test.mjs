import { bindSelectionLimit } from "../scripts/ui/selection-binding.js";

class FakeInput {
  constructor(value, checked) {
    this.value = value;
    this.checked = checked;
    this.disabled = false;
    this.listeners = [];
  }
  addEventListener(type, fn) {
    if (type === "change") this.listeners.push(fn);
  }
  click() {
    if (this.disabled) return;
    this.checked = !this.checked;
    this.listeners.forEach(fn => fn());
  }
}

function makeRoot(inputs) {
  return {
    querySelectorAll: () => inputs
  };
}

let failures = 0;
function check(label, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) failures += 1;
  console.log(`${pass ? "  OK " : "FAIL "} ${label}`);
  if (!pass) {
    console.log(`      expected: ${JSON.stringify(expected)}`);
    console.log(`      actual:   ${JSON.stringify(actual)}`);
  }
}

function setup(ids, checkedIds, max) {
  const inputs = ids.map(id => new FakeInput(id, checkedIds.includes(id)));
  const rings = new Map(ids.map(id => [id, checkedIds.includes(id)]));
  const counts = [];
  bindSelectionLimit(makeRoot(inputs), {
    max,
    onChange: (id, checked) => rings.set(id, checked),
    onCount: count => counts.push(count)
  });
  const state = () => inputs.filter(i => i.checked).map(i => i.value);
  const ringState = () => ids.filter(id => rings.get(id));
  return { inputs, state, ringState, counts };
}

{
  const t = setup(["a", "b", "c", "d", "e"], ["a"], 1);
  check("10 damage on 6 HP: one box preselected, count starts at 1", t.counts, [1]);
  t.inputs[2].click();
  check("limit 1: checking c unchecks a", t.state(), ["c"]);
  check("limit 1: rings follow the boxes", t.ringState(), ["c"]);
  t.inputs[3].click();
  t.inputs[4].click();
  check("limit 1: after d then e only e stays", t.state(), ["e"]);
  t.inputs[4].click();
  check("limit 1: unchecking the only box leaves none", t.state(), []);
  check("limit 1: counter never exceeds 1", Math.max(...t.counts), 1);
  check("limit 1: last counter value is 0", t.counts.at(-1), 0);
}

{
  const t = setup(["a", "b", "c", "d"], ["a", "b"], 2);
  t.inputs[2].click();
  check("limit 2: checking c drops the oldest (a)", t.state(), ["b", "c"]);
  t.inputs[0].click();
  check("limit 2: checking a again drops b", t.state(), ["a", "c"]);
  t.inputs[2].click();
  t.inputs[3].click();
  check("limit 2: uncheck c then check d keeps both without dropping", t.state(), ["a", "d"]);
  check("limit 2: rings follow the boxes", t.ringState(), ["a", "d"]);
}

{
  const t = setup(["a", "b", "c"], ["a", "b", "c"], 2);
  check("preselection above the limit keeps the first (nearest) ones", t.state(), ["a", "b"]);
  check("trimmed rings match", t.ringState(), ["a", "b"]);
}

{
  const t = setup(["a", "b"], ["a"], undefined);
  t.inputs[1].click();
  check("no limit given: no capping", t.state(), ["a", "b"]);
}

console.log(failures === 0 ? "\nAll selection binding checks passed.\n" : `\n${failures} selection binding check(s) failed.\n`);
process.exit(failures === 0 ? 0 : 1);
