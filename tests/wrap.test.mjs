globalThis.game = { settings: { get: () => false } };
const { wrapMethod } = await import("../scripts/wrap.js");

let failures = 0;
function check(label, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  if (!pass) failures += 1;
  console.log(`${pass ? "  OK " : "FAIL "} ${label}`);
  if (!pass) console.log(`      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`);
}

class Base { roll(x) { return `base ${x}`; } }
class Child extends Base {}
const options = extra => ({ target: "CONFIG.X.prototype.roll", prototype: Child.prototype, name: "roll", build: original => function (x) { return `[${original.call(this, x)}]`; }, ...extra });

check("a method that does not exist is left alone", wrapMethod(options({ name: "missing" })), false);

const calls = [];
globalThis.libWrapper = { register: (...args) => calls.push(args) };
const before = Base.prototype.roll;
check("with libWrapper: registered once", [wrapMethod(options()), wrapMethod(options()), calls.length], [true, false, 1]);
check("with libWrapper: module, path and type", [calls[0][0], calls[0][1], calls[0][3]], ["minion-bang", "CONFIG.X.prototype.roll", "WRAPPER"]);
check("with libWrapper: the method is not touched directly", Base.prototype.roll === before, true);
check("with libWrapper: the wrapper calls the chain", calls[0][2].call({}, x => `chain ${x}`, 1), "[chain 1]");
wrapMethod(options({ target: "other", type: "MIXED" }));
check("with libWrapper: MIXED is passed on", calls[1][3], "MIXED");

delete globalThis.libWrapper;
check("without libWrapper: replaced directly, once", [wrapMethod(options({ target: "direct" })), wrapMethod(options({ target: "direct" })), new Child().roll(2)], [true, false, "[base 2]"]);

console.log(failures === 0 ? "\nAll wrap checks passed.\n" : `\n${failures} wrap check(s) failed.\n`);
process.exit(failures === 0 ? 0 : 1);
