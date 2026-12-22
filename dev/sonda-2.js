// Minion! - Sonda 2: tiri salvezza di gruppo.
// Uso (console del GM o macro di tipo Script):  import("/modules/minion-bang/sonda-2.js?" + Date.now())
// Crea una scena e gli attori di prova, lancia gli incantesimi da sola e scrive un TXT nella cartella del mondo.
// Le impostazioni cambiate tornano come prima alla fine. Scena, attori e combattimento restano nel mondo.

const WORLD = "minion-test";
const MB = "minion-bang";
const NEEDED = ["lib-wrapper", "socketlib", "dae", "midi-qol", MB];
const CASTER = ["dnd5e.actors24", "mmMage0000000000"];
const SPELLS = "dnd5e.spells24";
const DC = 13;
const shared = await import(new URL("./sonda-3-comune.js", import.meta.url).href);
const { dropEffects, failDexSaves, testEffect } = shared;
const FLAG = "flags.world.minionSonda";

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const isPlain = value => Array.isArray(value) || value === null || [Object, undefined].includes(value?.constructor);
function text(value) {
  if (typeof value === "string") return value;
  if (value instanceof Error) return `${value.name}: ${value.message}\n${value.stack ?? ""}`;
  if (typeof value === "object" && !isPlain(value)) return `[${value.constructor.name}${value.name ? ` ${value.name}` : ""}]`;
  try { return JSON.stringify(value) ?? String(value); } catch { return String(value); }
}

async function until(condition, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await condition()) return true;
    await wait(100);
  }
  return false;
}

function withTimeout(promise, ms, label) {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label}: nessuna risposta dopo ${ms / 1000} secondi (forse una finestra aperta)`)), ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

async function modulesReady() {
  const missing = NEEDED.filter(id => !game.modules.get(id));
  if (missing.length) {
    ui.notifications.error(`Sonda: Foundry non vede questi moduli: ${missing.join(", ")}. Chiudi e riapri Foundry, poi riprova.`, { permanent: true });
    return false;
  }
  if (game.modules.get(MB).version !== "1.8.0") {
    ui.notifications.error(`Sonda: Foundry vede ancora Minion! ${game.modules.get(MB).version}. Chiudi e riapri Foundry, poi riprova.`, { permanent: true });
    return false;
  }
  const off = NEEDED.filter(id => !game.modules.get(id).active);
  if (!off.length) return true;
  const yes = await foundry.applications.api.DialogV2.confirm({
    window: { title: "Sonda Minion!" },
    content: `<p>In questo mondo sono spenti: <strong>${off.map(id => game.modules.get(id).title).join(", ")}</strong>.</p><p>Li attivo e ricarico la pagina? Dopo il ricaricamento lancia di nuovo la sonda.</p>`
  });
  if (!yes) return false;
  const active = foundry.utils.deepClone(game.settings.get("core", "moduleConfiguration"));
  for (const id of NEEDED) active[id] = true;
  await game.settings.set("core", "moduleConfiguration", active);
  foundry.utils.debouncedReload();
  return false;
}

// ---------------------------------------------------------------- report

const lines = [];
const summary = [];
const captured = [];
const minionLogs = [];
const say = (line = "") => lines.push(line);
let getRecentLogs = () => [];

function verdict(name, checks, notes = []) {
  const failed = checks.filter(check => !check.ok);
  summary.push({ name, ok: failed.length === 0, failed: failed.map(check => check.label) });
  say(`ESITO: ${failed.length ? "DA VERIFICARE" : "OK"}`);
  for (const check of checks) say(`  [${check.ok ? "OK" : "NO"}] ${check.label}: atteso ${check.expected}, ottenuto ${check.actual}`);
  for (const note of notes) say(`  nota: ${note}`);
}

const equals = (label, actual, expected) => ({ label, ok: text(actual) === text(expected), actual: text(actual), expected: text(expected) });

// ---------------------------------------------------------------- scene and actors

async function removeOldProbe() {
  const mine = doc => doc.flags?.world?.minionSonda === true;
  for (const collection of [game.combats, game.scenes, game.actors, game.folders]) {
    for (const doc of collection.filter(mine)) await doc.delete();
  }
}

async function build() {
  const mark = { flags: { world: { minionSonda: true } } };
  const folder = await Folder.implementation.create({ name: "Minion! - Sonda", type: "Actor", ...mark });
  const bring = async (packId, id, changes) => {
    const pack = game.packs.get(packId);
    if (!pack) throw new Error(`Compendio ${packId} non trovato`);
    const actor = await game.actors.importFromCompendium(pack, id, { folder: folder.id, [FLAG]: true, ...changes }, { keepId: false });
    if (!actor) throw new Error(`Attore ${id} non trovato in ${packId}`);
    return actor;
  };
  const caster = await bring(...CASTER, {});
  const { bringMinion } = await import(new URL("./sonda-3-comune.js", import.meta.url).href);
  const minion = await bringMinion(([packId, id]) => bring(packId, id, {}));

  const scene = await Scene.implementation.create({
    name: "Minion! - Sonda", width: 2000, height: 1500, padding: 0, tokenVision: false,
    grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 5, units: "ft" }, ...mark
  });
  await scene.view();
  await until(() => canvas.ready && canvas.scene?.id === scene.id, 15000);

  const place = async (actor, name, x, y, disposition) =>
    (await actor.getTokenDocument({ name, x, y, disposition, actorLink: false, hidden: false }, { parent: scene })).toObject();
  const data = [await place(caster, "Mago SRD", 300, 700, CONST.TOKEN_DISPOSITIONS.FRIENDLY)];
  for (let i = 0; i < 8; i++) data.push(await place(minion, `M${i + 1}`, 900 + (i % 4) * 200, 500 + Math.floor(i / 4) * 200, CONST.TOKEN_DISPOSITIONS.HOSTILE));
  const created = await scene.createEmbeddedDocuments("Token", data);
  const byName = name => created.find(token => token.name === name);
  const tokens = Array.from({ length: 8 }, (_, i) => byName(`M${i + 1}`));
  await until(() => created.every(token => token.object), 10000);
  return { scene, casterToken: byName("Mago SRD"), tokens };
}

async function prepareSpells(casterActor) {
  const pack = game.packs.get(SPELLS);
  const spell = async (id, name, change = () => {}) => {
    const item = (await pack.getDocument(id)).toObject();
    delete item._id;
    item.name = name;
    item.system.method = "atwill";
    item.system.prepared = 1;
    // Senza area: i bersagli li indica la sonda, perche' un'area va piazzata col mouse.
    item.system.target.template.type = "";
    item.system.target.affects.type = "creature";
    item.system.target.affects.count = "";
    for (const activity of Object.values(item.system.activities)) {
      if (activity.save) activity.save.dc = { calculation: "", formula: String(DC) };
      change(activity);
    }
    return item;
  };
  const weak = dc => activity => {
    activity.save.dc.formula = String(dc);
    Object.assign(activity.damage.parts[0], { number: 1, denomination: 6 });
  };
  const items = await casterActor.createEmbeddedDocuments("Item", [
    await spell("phbsplFireball00", "Palla di fuoco (sonda)"),
    await spell("phbsplFireball00", "Palla di fuoco CD 40 (sonda)", weak(40)),
    await spell("phbsplFireball00", "Palla di fuoco CD 1 (sonda)", weak(1)),
    await spell("phbsplHypnoticPa", "Trama ipnotica (sonda)"),
    await spell("phbsplHypnoticPa", "Trama ipnotica CD 1 (sonda)", activity => { activity.save.dc.formula = "1"; }),
    await spell("phbsplFireBolt00", "Dardo di fuoco (sonda)")
  ]);
  const find = name => items.find(item => item.name === name);
  return {
    fireball: find("Palla di fuoco (sonda)"),
    allFail: find("Palla di fuoco CD 40 (sonda)"),
    allSave: find("Palla di fuoco CD 1 (sonda)"),
    hypnoticSave: find("Trama ipnotica CD 1 (sonda)"),
    hypnotic: find("Trama ipnotica (sonda)"),
    fireBolt: find("Dardo di fuoco (sonda)")
  };
}

// ---------------------------------------------------------------- settings

const MIDI_TEST = {
  autoCheckSaves: "allShow", autoCheckHit: "all", autoApplyDamage: "yesCard", autoItemEffects: "applyRemove",
  gmAutoAttack: true, gmAutoDamage: "always", gmAutoFastForward: ["attack", "damage", "save", "check"], gmConsumeResource: "none",
  rollNPCSaves: "auto", rollNPCLinkedSaves: "auto", gmDoReactions: "none", doReactions: "none",
  concentrationAutomation: false, addDead: "none", optionalRulesEnabled: false, useCustomSounds: false, savesBeforeDamage: false
};

const midiConfig = () => MidiQOL.configSettings();
const applyMidi = values => Object.assign(midiConfig(), foundry.utils.deepClone(values));
const setMinion = (key, value) => game.settings.set(MB, key, value);

// ---------------------------------------------------------------- one cast

async function reset(tokens, combat) {
  for (const token of tokens) {
    const actor = token.actor;
    await dropEffects(actor);
    await actor.update({ "system.attributes.hp.value": actor.system.attributes.hp.max, "system.attributes.hp.temp": 0 });
    const combatant = combat?.combatants.find(c => c.tokenId === token.id);
    if (combatant?.defeated) await combatant.update({ defeated: false });
  }
  await wait(300);
}

const docOf = member => (member?.documentName === "Token" ? member : member?.document ?? null);
const uuidsOf = set => new Set(Array.from(set?.documents ?? set ?? []).map(member => docOf(member)?.uuid));

async function cast(item, targets) {
  applyMidi(MIDI_TEST);
  const rolled = [];
  const messages = [];
  const rollHook = Hooks.on("dnd5e.rollSavingThrow", (rolls, data) => {
    rolled.push({ name: data?.subject?.token?.name ?? data?.subject?.name ?? "?", total: rolls?.[0]?.total, formula: rolls?.[0]?.formula });
  });
  const messageHook = Hooks.on("createChatMessage", message => messages.push({ type: message.type, rolls: message.rolls?.length ?? 0 }));
  const startedAt = new Date().toISOString();
  const firstError = captured.length;
  let workflow = null;
  let problem = null;
  try {
    workflow = await withTimeout(MidiQOL.completeItemUse(item,
      { consume: false, create: { measuredTemplate: false }, concentration: { begin: false },
        midiOptions: { targetsToUse: new Set(targets), ignoreUserTargets: true, configureDialog: false } },
      { configure: false }, {}), 60000, item.name);
  } catch (error) {
    problem = error;
  }
  await wait(1200);
  Hooks.off("dnd5e.rollSavingThrow", rollHook);
  Hooks.off("createChatMessage", messageHook);

  const logs = getRecentLogs().filter(entry => entry.time >= startedAt);
  minionLogs.push(...logs);
  const groups = new Map();
  for (const { text: line } of logs) {
    const own = line.match(/: (\S+) rolls\. Circumstances/);
    const shared = line.match(/: (\S+) uses the roll of (\S+) \(/);
    if (own) groups.set(own[1], [own[1]]);
    if (shared) groups.get(shared[2])?.push(shared[1]);
  }
  const saves = uuidsOf(workflow?.saves);
  const rows = targets.map(token => {
    const roll = workflow?.targetSaveDetails?.[token.uuid]?.saveRoll;
    return {
      name: token.name, uuid: token.uuid, total: roll?.total ?? null, formula: roll?.formula ?? null, detail: roll?.result ?? null,
      rollTarget: roll?.options?.["midi-qol"]?.targetUuid ?? null, saved: saves.has(token.uuid),
      hp: token.actor.system.attributes.hp.value, max: token.actor.system.attributes.hp.max,
      effects: token.actor.effects.map(effect => effect.name)
    };
  });
  return { workflow, problem, rolled, messages, logs, groups: [...groups.values()], rows, errors: captured.slice(firstError), damage: workflow?.damageTotal ?? null };
}

function describe(result, setup) {
  if (setup) say(`Preparazione: ${setup}`);
  if (result.problem) say(`ERRORE: ${text(result.problem)}`);
  say(`Tiri salvezza fatti davvero: ${result.rolled.length} (${result.rolled.map(r => `${r.name}=${r.total} [${r.formula}]`).join("; ") || "nessuno"})`);
  say(`Gruppi secondo Minion!: ${result.groups.map(group => group.join("+")).join(" | ") || "nessuno"}`);
  say(`Danno tirato: ${result.damage ?? "-"}. Messaggi in chat: ${result.messages.map(m => m.type).join(", ") || "nessuno"}`);
  for (const row of result.rows) {
    say(`  ${row.name}: totale ${row.total ?? "-"} (${row.detail ?? "-"}), ${row.total === null ? "nessun tiro" : row.saved ? "SUPERATO" : "FALLITO"}, PF ${row.hp}/${row.max}${row.effects.length ? `, effetti: ${row.effects.join(", ")}` : ""}`);
  }
  if (result.errors.length) {
    say(`  Avvisi ed errori in console: ${result.errors.length}`);
    for (const entry of result.errors.slice(0, 8)) say(`    ${entry.slice(0, 400)}`);
  }
}

// Atteso dal tratto Minion: fallito = 0 PF; superato = cade solo se la meta' del danno raggiunge i PF massimi.
const expectedHp = (row, damage) => (!row.saved || Math.floor(damage / 2) >= row.max ? 0 : row.max);

async function saveTest(name, { item, targets, sizes, setup, dc = DC, damage = true, extra = () => [], notes = [] }) {
  say("");
  say(`----- ${name} -----`);
  const result = await cast(item, targets);
  describe(result, setup);
  const checks = [
    equals("lancio completato", !!result.workflow && !result.problem, true),
    equals("numero di tiri", result.rolled.length, sizes.length),
    equals("ogni bersaglio ha un risultato", result.rows.every(row => row.total !== null), true)
  ];
  const grouped = result.groups.length > 0;
  if (sizes.some(size => size > 1) || grouped) checks.push(equals("dimensione dei gruppi", result.groups.map(g => g.length).sort((a, b) => b - a), [...sizes].sort((a, b) => b - a)));
  if (grouped) {
    const totalOf = memberName => result.rows.find(row => row.name === memberName)?.total;
    checks.push(equals("stesso totale dentro ogni gruppo", result.groups.every(group => group.every(member => totalOf(member) === totalOf(group[0]))), true));
  }
  checks.push(equals("ogni copia del tiro appartiene al suo minion", result.rows.filter(row => row.rollTarget && row.rollTarget !== row.uuid).map(row => row.name), []));
  checks.push(equals("esito coerente con la CD", result.rows.filter(row => row.total !== null && row.saved !== row.total >= dc).map(row => row.name), []));
  if (damage) checks.push(equals("PF secondo il tratto Minion", result.rows.map(row => row.hp), result.rows.map(row => expectedHp(row, result.damage ?? 0))));
  checks.push(equals("nessun errore che cita Minion!", result.errors.filter(entry => entry.includes("[Minion!]") || entry.includes("minion-bang/scripts/")).length, 0));
  checks.push(...extra(result));
  verdict(name, checks, notes);
  return result;
}

// ---------------------------------------------------------------- the tests

async function runTests({ scene, tokens, spells }) {
  let combat = null;
  const ready = async (mode, groupsEnabled = true) => {
    await setMinion("groupsEnabled", groupsEnabled);
    await setMinion("groupSavesMode", mode);
    await reset(tokens, combat);
  };
  const ones = count => Array(count).fill(1);
  const step = async (name, run) => {
    ui.notifications.info(`Sonda: ${name}`);
    try {
      await run(name);
    } catch (error) {
      say(`ERRORE della sonda in "${name}": ${text(error)}`);
      summary.push({ name, ok: false, failed: ["la prova si e' interrotta"] });
    }
  };

  await step("01 Fuori dal combattimento, un tiro ogni 5", async name => {
    await ready("five");
    await saveTest(name, { item: spells.fireball, targets: tokens, sizes: ones(8), setup: "nessun combattimento: ognuno deve tirare" });
  });

  await step("02 Creazione automatica della banda", async name => {
    await ready("five");
    combat = await Combat.implementation.create({ scene: scene.id, active: true, flags: { world: { minionSonda: true } } });
    await combat.createEmbeddedDocuments("Combatant", scene.tokens.map(token => ({ tokenId: token.id, sceneId: scene.id, actorId: token.actorId, hidden: false })));
    const full = () => Array.from(combat.groups).find(group => Array.from(group.members ?? []).length === 8);
    await until(full, 8000);
    await combat.rollAll();
    await wait(500);
    await combat.startCombat();
    await wait(500);
    say("");
    say(`----- ${name} -----`);
    const bands = Array.from(combat.groups).map(group => ({ name: group.name, members: Array.from(group.members ?? []).map(member => member.name), initiative: group.initiative }));
    say(`Bande: ${text(bands)}`);
    verdict(name, [equals("bande e membri", bands.map(band => band.members.length), [8]), equals("combattimento iniziato", combat.started, true)]);
  });

  await step("03 Disattivati", async name => {
    await ready("off");
    await saveTest(name, { item: spells.fireball, targets: tokens, sizes: ones(8) });
  });

  await step("04 Un tiro ogni 5 (regola del manuale)", async name => {
    await ready("five");
    await saveTest(name, { item: spells.fireball, targets: tokens, sizes: [5, 3] });
  });

  await step("05 Un tiro per tutta la banda", async name => {
    await ready("band");
    await saveTest(name, { item: spells.fireball, targets: tokens, sizes: [8] });
  });

  await step("06 Solo 3 minion bersagliati", async name => {
    await ready("five");
    await saveTest(name, { item: spells.fireball, targets: tokens.slice(2, 5), sizes: [3] });
  });

  await step("07 Tutti falliscono (CD 40)", async name => {
    await ready("five");
    await saveTest(name, { item: spells.allFail, targets: tokens, sizes: [5, 3], dc: 40, setup: "danno 1d6: devono cadere tutti", extra: r => [equals("minion a 0 PF", r.rows.filter(row => row.hp === 0).length, 8)] });
  });

  await step("08 Tutti si salvano (CD 1)", async name => {
    await ready("five");
    await saveTest(name, { item: spells.allSave, targets: tokens, sizes: [5, 3], dc: 1, setup: "danno 1d6: non deve cadere nessuno", extra: r => [equals("minion illesi", r.rows.filter(row => row.hp === row.max).length, 8)] });
  });

  await step("09 M3 trattenuto", async name => {
    await ready("five");
    await tokens[2].actor.toggleStatusEffect("restrained", { active: true });
    await saveTest(name, { item: spells.fireball, targets: tokens, sizes: [5, 2, 1], setup: "M3 ha svantaggio su Destrezza", extra: r => [equals("M3 tira da solo", r.groups.some(g => g.length === 1 && g[0] === "M3"), true)] });
  });

  await step("10 M1 e M2 benedetti", async name => {
    await ready("band");
    const bless = (await game.packs.get(SPELLS).getDocument("phbsplBless00000")).effects.contents[0].toObject();
    delete bless._id;
    for (const token of tokens.slice(0, 2)) await token.actor.createEmbeddedDocuments("ActiveEffect", [foundry.utils.deepClone(bless)]);
    await saveTest(name, { item: spells.fireball, targets: tokens, sizes: [6, 2], setup: "effetto di Benedizione dell'SRD (+1d4)", extra: r => [equals("M1 e M2 insieme", r.groups.some(g => g.join("+") === "M1+M2"), true)] });
  });

  await step("11 M7 e M8 dietro mezza copertura", async name => {
    await ready("band");
    for (const token of tokens.slice(6)) await token.actor.toggleStatusEffect("coverHalf", { active: true });
    await saveTest(name, { item: spells.fireball, targets: tokens, sizes: [6, 2], setup: "stato di mezza copertura (+2)", extra: r => [equals("M7 e M8 insieme", r.groups.some(g => g.join("+") === "M7+M8"), true)] });
  });

  await step("12 M4 fallisce in automatico", async name => {
    await ready("band");
    await tokens[3].actor.createEmbeddedDocuments("ActiveEffect", [failDexSaves()]);
    await saveTest(name, { item: spells.fireball, targets: tokens, sizes: [7, 1], setup: "come un minion paralizzato con le regole delle condizioni di Midi-QOL", extra: r => [equals("M4 ha fallito", r.rows.find(row => row.name === "M4").saved, false)] });
  });

  await step("13 Trama ipnotica: Saggezza, con M7 e M8 in copertura", async name => {
    await ready("five");
    for (const token of tokens.slice(6)) await token.actor.toggleStatusEffect("coverHalf", { active: true });
    await saveTest(name, {
      item: spells.hypnotic, targets: tokens, sizes: [5, 3], damage: false, setup: "la copertura non conta per Saggezza",
      extra: r => [equals("effetto solo su chi ha fallito", r.rows.filter(row => row.effects.includes("Hypnotized")).map(row => row.name), r.rows.filter(row => !row.saved).map(row => row.name))]
    });
  });

  await step("14 Due bande mescolate", async name => {
    await ready("band");
    const [second] = await combat.createEmbeddedDocuments("CombatantGroup", [{ name: "Seconda banda (sonda)" }]);
    const first = combat.combatants.find(c => c.tokenId === tokens[0].id)?._source.group;
    const move = groupId => combat.updateEmbeddedDocuments("Combatant", tokens.slice(4).map(token => ({ _id: combat.combatants.find(c => c.tokenId === token.id).id, group: groupId })));
    await move(second.id);
    await wait(500);
    const mixed = [0, 4, 1, 5, 2, 6, 3, 7].map(index => tokens[index]);
    await saveTest(name, { item: spells.fireball, targets: mixed, sizes: [4, 4], setup: "M1-M4 e M5-M8 in due bande, bersagliati in ordine alternato", extra: r => [equals("nessun gruppo misto", r.groups.map(g => [...g].sort().join("+")).sort(), ["M1+M2+M3+M4", "M5+M6+M7+M8"])] });
    await move(first);
    await second.delete();
    await wait(300);
  });

  await step("15 Turni condivisi e bande spento", async name => {
    await ready("five", false);
    await saveTest(name, { item: spells.fireball, targets: tokens, sizes: ones(8) });
    await setMinion("groupsEnabled", true);
  });

  await step("16 Attacco con incantesimo (controllo)", async name => {
    await ready("five");
    say("");
    say(`----- ${name} -----`);
    const result = await cast(spells.fireBolt, [tokens[0]]);
    describe(result);
    const hit = uuidsOf(result.workflow?.hitTargets).has(tokens[0].uuid);
    say(`Attacco: totale ${result.workflow?.attackTotal ?? "-"}, ${hit ? "COLPITO" : "MANCATO"}`);
    verdict(name, [
      equals("lancio completato", !!result.workflow && !result.problem, true),
      equals("nessun tiro salvezza", result.rolled.length, 0),
      equals("PF dopo l'attacco", result.rows[0].hp, hit ? 0 : result.rows[0].max)
    ]);
  });

  await step("17 Svantaggio da una o due fonti", async name => {
    await ready("band");
    for (const token of tokens.slice(0, 2)) await token.actor.toggleStatusEffect("restrained", { active: true });
    await tokens[1].actor.createEmbeddedDocuments("ActiveEffect", [testEffect("Altro svantaggio (sonda)", { key: "system.abilities.dex.save.roll.mode", type: "add", value: "-1" })]);
    await saveTest(name, { item: spells.fireball, targets: tokens, sizes: [6, 2], setup: "M1 trattenuto, M2 trattenuto e con un secondo svantaggio", extra: r => [equals("M1 e M2 insieme", r.groups.some(g => g.join("+") === "M1+M2"), true)] });
  });

  await step("18 Trama ipnotica superata (CD 1)", async name => {
    await ready("five");
    await saveTest(name, { item: spells.hypnoticSave, targets: tokens, sizes: [5, 3], dc: 1, damage: false, extra: r => [equals("nessuno ipnotizzato", r.rows.filter(row => row.effects.includes("Hypnotized")).length, 0)] });
  });

  await ready("five");
}

// ---------------------------------------------------------------- report file

async function writeReport() {
  const failed = summary.filter(entry => !entry.ok);
  const head = [
    "MINION! - SONDA 2: TIRI SALVEZZA DI GRUPPO",
    `Data: ${new Date().toLocaleString("it-IT")}`,
    "",
    `RIEPILOGO: ${summary.length - failed.length} prove OK, ${failed.length} da verificare, su ${summary.length}`,
    ...summary.map(entry => `  [${entry.ok ? "OK" : "!!"}] ${entry.name}${entry.ok ? "" : ` -> ${entry.failed.join("; ")}`}`),
    ""
  ];
  const tail = [
    "", "===== LOG DI MINION! DURANTE LE PROVE =====",
    ...minionLogs.map(entry => `[${entry.time}] [${entry.level}] ${entry.text}`),
    "", `===== TUTTI GLI AVVISI ED ERRORI IN CONSOLE (${captured.length}) =====`,
    ...captured.map(entry => entry.slice(0, 1500))
  ];
  const content = [...head, ...lines, ...tail].join("\r\n");
  const name = `minion-sonda-2-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.txt`;
  const file = new File([content], name, { type: "text/plain" });
  let saved = null;
  try {
    saved = await foundry.applications.apps.FilePicker.implementation.upload("data", `worlds/${game.world.id}`, file, {}, { notify: false });
  } catch (error) {
    console.error(error);
  }
  if (!saved?.path) foundry.utils.saveDataToFile(content, "text/plain", name);
  const where = saved?.path ? `Data/${saved.path}` : `${name} (scaricato)`;
  ui.notifications.info(`Sonda finita: ${summary.length - failed.length} prove OK, ${failed.length} da verificare. File: ${where}`, { permanent: true });
  console.log(content);
}

// ---------------------------------------------------------------- main

async function main() {
  if (!game.user.isGM) return ui.notifications.error("La sonda va lanciata dal GM.");
  if (game.world.id !== WORLD) return ui.notifications.error(`La sonda funziona solo nel mondo di prova "${WORLD}".`);
  if (!(await modulesReady())) return;
  if (globalThis.minionSondaRunning) return ui.notifications.warn("La sonda è già in corso.");
  globalThis.minionSondaRunning = true;

  const original = { warn: console.warn, error: console.error };
  for (const level of ["warn", "error"]) {
    console[level] = (...args) => { captured.push(`[${level}] ${args.map(text).join(" ")}`); original[level](...args); };
  }
  const onError = event => captured.push(`[eccezione] ${text(event.reason ?? event.error ?? event.message)}`);
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onError);

  const midiBefore = foundry.utils.deepClone(Object.fromEntries(Object.keys(MIDI_TEST).map(key => [key, midiConfig()[key]])));
  const minionBefore = Object.fromEntries(["groupsEnabled", "groupSavesMode", "debugLogging"].map(key => [key, game.settings.get(MB, key)]));
  try {
    ({ getRecentLogs } = await import(new URL("./scripts/log.js", import.meta.url).href));
    say("===== AMBIENTE =====");
    say(`Foundry ${game.version}, dnd5e ${game.system.version}, regole ${game.settings.get("dnd5e", "rulesVersion")}`);
    say(`Moduli attivi: ${game.modules.filter(m => m.active).map(m => `${m.id} ${m.version}`).join(", ")}`);
    say(`Passaggio di Midi-QOL agganciato: ${MidiQOL.Workflow?.prototype?.queueTargetSaveRoll?.minionBangWrapped === true ? "si" : "NO"}`);
    say(`Impostazioni di Midi-QOL prima della sonda: ${text(midiBefore)}`);
    say(`Impostazioni di Minion! prima della sonda: ${text(minionBefore)}`);
    say(`Utenti collegati: ${game.users.filter(u => u.active).map(u => `${u.name}${u.isGM ? " (GM)" : ""}`).join(", ")}`);
    await setMinion("debugLogging", true);

    ui.notifications.info("Sonda avviata: non toccare Foundry per circa un minuto.");
    await removeOldProbe();
    const built = await build();
    const spells = await prepareSpells(built.casterToken.actor);
    const sample = built.tokens[0].actor;
    say(`Minion: ${sample.token.baseActor.name}, GS ${sample.system.details.cr}, PF ${sample.system.attributes.hp.max}, riconosciuto da Minion!: ${game.modules.get(MB).api.isMinion(sample)}`);
    say(`Incantatore: ${built.casterToken.baseActor.name} (SRD 2024). CD normale delle prove: ${DC}`);
    say("I bersagli sono indicati dalla sonda: l'area dell'incantesimo non viene disegnata.");
    await runTests({ ...built, spells });
  } catch (error) {
    say(`ERRORE GENERALE: ${text(error)}`);
    summary.push({ name: "Sonda", ok: false, failed: [text(error).split("\n")[0]] });
  } finally {
    try {
      applyMidi(midiBefore);
      for (const [key, value] of Object.entries(minionBefore)) await setMinion(key, value);
    } catch (error) {
      say(`Impostazioni non ripristinate: ${text(error)}`);
    }
    Object.assign(console, original);
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onError);
    globalThis.minionSondaRunning = false;
    await writeReport();
  }
}

if (globalThis.game?.ready) main();
else console.warn("Sonda Minion!: apri prima il mondo di prova.");
