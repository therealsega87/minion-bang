import { bearingDegrees, damageSplit, letterCandidates, letterFor } from "../scripts/engine/overkill-view.js";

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

const o = { x: 100, y: 100 };
check("a token above is at 0 degrees", bearingDegrees(o, { x: 100, y: 0 }), 0);
check("a token to the right is at 90 degrees", bearingDegrees(o, { x: 200, y: 100 }), 90);
check("a token below is at 180 degrees", bearingDegrees(o, { x: 100, y: 200 }), 180);
check("a token to the left is at 270 degrees", bearingDegrees(o, { x: 0, y: 100 }), 270);
check("a token up and right is at 45 degrees", bearingDegrees(o, { x: 200, y: 0 }), 45);
check("the same point has no bearing", bearingDegrees(o, { x: 100, y: 100 }), null);
check("missing coordinates have no bearing", bearingDegrees(o, {}), null);

check("12 damage, 9 of them overkill", damageSplit({ damage: 12, excess: 9 }), { target: 3, overkill: 9, show: true });
check("no excess: no bar", damageSplit({ damage: 3, excess: 0 }), { target: 0, overkill: 0, show: false });
check("missing numbers: no bar", damageSplit({}), { target: 0, overkill: 0, show: false });
check("excess as large as the damage is not valid: no bar", damageSplit({ damage: 5, excess: 5 }), { target: 0, overkill: 0, show: false });

const lettered = letterCandidates([{ id: "a" }, { id: "b" }], [{ id: "c" }]);
check("candidates get letters, the proposed ones first", lettered.map(c => [c.id, c.letter]), [["a", "A"], ["b", "B"], ["c", "C"]]);
check("after Z comes AA", [letterFor(25), letterFor(26), letterFor(52)], ["Z", "AA", "BA"]);
check("no candidates: an empty list", letterCandidates(), []);

console.log(failures === 0 ? "\nAll overkill view checks passed." : `\n${failures} overkill view check(s) failed.`);
if (failures > 0) process.exit(1);
