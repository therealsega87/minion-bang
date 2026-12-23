const settings = { maximumsTable: "" };
let answer = true;
const questions = [];

const tokenList = [];
const selected = [];
const combatants = [];

globalThis.game = {
  settings: { get: (module, key) => settings[key] },
  i18n: { localize: key => key },
  user: { isGM: true },
  get combat() { return { combatants }; }
};
globalThis.ui = { notifications: { warn: () => {} } };
globalThis.canvas = { scene: { tokens: tokenList }, tokens: { controlled: selected } };
globalThis.foundry = {
  applications: {
    api: {
      DialogV2: {
        confirm: async config => { questions.push(config); return answer; }
      }
    }
  }
};

const { eligibleTokens, groupByStatBlock, collectBandTypes, selectedTokenDocuments } = await import("../scripts/adapters/band-source.js");

let counter = 0;
function token(name, { minion = true, cr = 0.25, source = "Compendium.x.goblin", img = "tok.png", actorName = name } = {}) {
  counter += 1;
  return {
    id: `T${counter}`,
    name: `${name} ${counter}`,
    texture: { src: img },
    x: 200, y: 300, width: 2, height: 1,
    actor: {
      name: actorName,
      img: "actor.png",
      flags: minion ? { dnd5e: { minionBangMinion: true } } : {},
      system: { details: { cr } },
      _stats: { compendiumSource: source }
    }
  };
}

function reset() {
  tokenList.length = 0;
  selected.length = 0;
  combatants.length = 0;
  questions.length = 0;
  settings.maximumsTable = "";
  answer = true;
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
const idsOf = list => list.map(t => t.id);

{
  reset();
  const a = token("Goblin");
  const b = token("Goblin", { minion: false });
  const c = token("Goblin", { cr: null });
  const d = token("Goblin", { cr: -1 });
  const e = token("Goblin", { cr: "2" });
  const f = token("Goblin");
  const noActor = { id: "TX", name: "ghost", actor: null };
  combatants.push({ tokenId: f.id });
  check("only minions with a valid CR that are not in the combat are eligible", idsOf(eligibleTokens([a, b, c, d, e, f, noActor])), [a.id]);
  check("a CR of 0 is valid", eligibleTokens([token("Rat", { cr: 0 })]).length, 1);
  check("a token without actor is ignored", eligibleTokens([noActor]), []);
}

{
  reset();
  const orc1 = token("Orc", { source: "Compendium.x.orc", cr: 5 });
  const gob1 = token("Goblin", { source: "Compendium.x.goblin", cr: 0.25 });
  const gob2 = token("Goblin", { source: "Compendium.x.goblin", cr: 0.25 });
  const types = groupByStatBlock([orc1, gob1, gob2]);
  check("types are grouped by stat block and sorted by name", types.map(t => [t.name, t.members.length]), [["Goblin", 2], ["Orc", 1]]);
  check("each type carries the maximum of its CR from the default table", types.map(t => t.maximum), [5, 8]);
  check("each type carries its CR and key", types.map(t => [t.cr, t.key]), [[0.25, "Compendium.x.goblin|Goblin"], [5, "Compendium.x.orc|Orc"]]);
  check("members carry id, name, image and the middle of the token", types[0].members[0], { id: gob1.id, name: gob1.name, img: "tok.png", x: 300, y: 350 });
  settings.maximumsTable = JSON.stringify([{ cr: 0, max: 3 }]);
  check("the maximum comes from the table edited by the GM", groupByStatBlock([gob1])[0].maximum, 3);
}

{
  reset();
  const a = token("Goblin", { source: "Compendium.x.goblin" });
  const b = token("Goblin", { source: "Compendium.x.other-goblin" });
  check("two stat blocks with the same name stay apart", groupByStatBlock([a, b]).length, 2);
  const noImage = { ...token("Rat"), texture: undefined };
  check("a token without image uses the image of its actor", groupByStatBlock([noImage])[0].members[0].img, "actor.png");
  const noImageNoActor = { ...token("Rat"), texture: undefined };
  noImageNoActor.actor.img = undefined;
  check("without any image a default one is used", groupByStatBlock([noImageNoActor])[0].members[0].img, "icons/svg/mystery-man.svg");
}

{
  reset();
  const numbered = token("Goblin");
  numbered.actor.name = "Goblin (1)";
  numbered.actor.isToken = true;
  numbered.actor.token = { baseActor: { name: "Goblin" } };
  check("an unlinked token numbered by Foundry is named after its stat block", groupByStatBlock([numbered])[0].name, "Goblin");
}

{
  reset();
  const [a, b] = [token("Goblin"), token("Goblin")];
  const c = token("Orc", { source: "Compendium.x.orc", cr: 5 });
  tokenList.push(a, b, c);
  const read = result => [result.types.map(type => type.members.map(m => m.id)), result.leftOut];
  check("nothing selected: every minion of the scene", read(collectBandTypes()), [[[a.id, b.id], [c.id]], 0]);
  selected.push({ document: a });
  check("one selected: only that one, and how many are left out", read(collectBandTypes()), [[[a.id]], 2]);
  check("all of them, whatever is selected", read(collectBandTypes({ all: true })), [[[a.id, b.id], [c.id]], 0]);
  check("only those already in the window", read(collectBandTypes({ only: [b.id] })), [[[b.id]], 2]);
}

console.log(failures === 0 ? "\nAll band source checks passed.\n" : `\n${failures} band source check(s) failed.\n`);
process.exit(failures === 0 ? 0 : 1);
