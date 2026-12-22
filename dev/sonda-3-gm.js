// Minion! - Sonda 3, parte del GM. Uso nella console del GM:
//   import("/modules/minion-bang/sonda-3-gm.js?" + Date.now())
// Prepara scena, personaggio, banda e impostazioni, guida la sonda del giocatore e scrive il TXT.
import { MB, NAMES, NEEDED, REPLY, STATE, WORLD, aboutMinion, bringMinion, captureConsole, dropEffects, parse, recentLogs, text, until, wait } from "./sonda-3-comune.js";

const HERO = ["dnd5e.heroes", "4Jsv5vYaJ1atUEDV"]; // Zanna, maga gnoma
const SPELLS = "dnd5e.spells24";
const PLAYER_NAME = "Giocatore Sonda";
const BACKUP = "sonda3Backup";
const DC = 13;
const MARK = { flags: { world: { minionSonda: true } } };
const MINION_KEYS = ["groupsEnabled", "groupSavesMode"];

// Salvate nel mondo, perché le legge anche il client del giocatore. Alla fine tornano quelle di prima.
const MIDI_TEST = {
  autoCheckSaves: "allShow", autoCheckHit: "all", autoApplyDamage: "yesCard", autoItemEffects: "applyRemove", autoTarget: "always",
  autoRollAttack: true, autoRollDamage: "always", autoFastForward: ["attack", "damage", "save", "check"], consumeResource: "none",
  gmAutoAttack: true, gmAutoDamage: "always", gmAutoFastForward: ["attack", "damage", "save", "check"], gmConsumeResource: "none",
  rollNPCSaves: "auto", rollNPCLinkedSaves: "auto", playerRollSaves: "none", gmDoReactions: "none", doReactions: "none",
  requiresTargets: "none", concentrationAutomation: false, addDead: "none", optionalRulesEnabled: false, useCustomSounds: false, savesBeforeDamage: false
};

const lines = [];
const summary = [];
const minionLogs = [];
const say = (line = "") => lines.push(line);
const equals = (label, actual, expected) => ({ label, ok: text(actual) === text(expected), actual: text(actual), expected: text(expected) });

function verdict(name, checks) {
  const failed = checks.filter(check => !check.ok);
  summary.push({ name, ok: failed.length === 0, failed: failed.map(check => check.label) });
  say(`ESITO: ${failed.length ? "DA VERIFICARE" : "OK"}`);
  for (const check of checks) say(`  [${check.ok ? "OK" : "NO"}] ${check.label}: atteso ${check.expected}, ottenuto ${check.actual}`);
}

function environmentReady() {
  const missing = NEEDED.filter(id => !game.modules.get(id)?.active);
  if (missing.length) {
    ui.notifications.error(`Sonda: questi moduli non sono attivi: ${missing.join(", ")}.`, { permanent: true });
    return false;
  }
  return true;
}

// ---------------------------------------------------------------- settings

const readSettings = () => ({
  midi: JSON.parse(JSON.stringify(game.settings.get("midi-qol", "ConfigSettings"))),
  minion: Object.fromEntries(MINION_KEYS.map(key => [key, game.settings.get(MB, key)])),
  scene: game.scenes.active?.flags?.world?.minionSonda ? null : game.scenes.active?.id ?? null
});

async function restoreSettings(backup) {
  await game.settings.set("midi-qol", "ConfigSettings", backup.midi);
  for (const [key, value] of Object.entries(backup.minion)) await game.settings.set(MB, key, value);
  await game.scenes.get(backup.scene)?.activate();
}

// ---------------------------------------------------------------- scene, hero, minions

async function removeOldProbes() {
  const mine = doc => doc.flags?.world?.minionSonda === true;
  for (const collection of [game.combats, game.scenes, game.actors, game.folders]) {
    for (const doc of collection.filter(mine)) await doc.delete();
  }
}

async function spellData() {
  const pack = game.packs.get(SPELLS);
  const make = async (id, name, { dc = DC, weak = false, area = false } = {}) => {
    const item = (await pack.getDocument(id)).toObject();
    delete item._id;
    item.name = name;
    item.system.method = "atwill";
    item.system.prepared = 1;
    if (!area) item.system.target.template.type = "";
    item.system.target.affects.type = "creature";
    item.system.target.affects.count = "";
    for (const activity of Object.values(item.system.activities)) {
      if (activity.save) activity.save.dc = { calculation: "", formula: String(dc) };
      if (weak) Object.assign(activity.damage.parts[0], { number: 1, denomination: 6 });
    }
    return item;
  };
  return {
    fireball: await make("phbsplFireball00", "Palla di fuoco (sonda)"),
    allFail: await make("phbsplFireball00", "Palla di fuoco CD 40 (sonda)", { dc: 40, weak: true }),
    allSave: await make("phbsplFireball00", "Palla di fuoco CD 1 (sonda)", { dc: 1, weak: true }),
    area: await make("phbsplFireball00", "Palla di fuoco con area (sonda)", { area: true }),
    hypnotic: await make("phbsplHypnoticPa", "Trama ipnotica (sonda)"),
    fireBolt: await make("phbsplFireBolt00", "Dardo di fuoco (sonda)")
  };
}

async function build(run, backup) {
  const folder = await Folder.implementation.create({ name: "Minion! - Sonda", type: "Actor", ...MARK });
  const bring = async ([packId, id]) => {
    const pack = game.packs.get(packId);
    if (!pack) throw new Error(`Compendio ${packId} non trovato`);
    return game.actors.importFromCompendium(pack, id, { folder: folder.id, "flags.world.minionSonda": true });
  };
  const hero = await bring(HERO);
  const minion = await bringMinion(bring);
  // Qualunque giocatore si colleghi puo' usare il personaggio di prova.
  await hero.update({ "ownership.default": CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER });
  const wanted = await spellData();
  const items = await hero.createEmbeddedDocuments("Item", Object.values(wanted));
  const spells = Object.fromEntries(Object.entries(wanted).map(([key, data]) => [key, items.find(item => item.name === data.name).id]));

  const scene = await Scene.implementation.create({
    name: "Minion! - Sonda", width: 2000, height: 1500, padding: 0, tokenVision: false,
    grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 5, units: "ft" },
    flags: { world: { minionSonda: true, [BACKUP]: JSON.stringify(backup), [STATE]: JSON.stringify({ run, step: 0, phase: "preparing" }) } }
  });
  await scene.activate();
  await until(() => canvas.ready && canvas.scene?.id === scene.id, 20000);

  const place = async (actor, data) => (await actor.getTokenDocument({ hidden: false, ...data }, { parent: scene })).toObject();
  const data = [await place(hero, { name: "Zanna", x: 300, y: 700, actorLink: true, disposition: CONST.TOKEN_DISPOSITIONS.FRIENDLY })];
  for (let i = 0; i < 8; i++) {
    data.push(await place(minion, { name: NAMES[i], x: 1000 + (i % 4) * 100, y: 600 + Math.floor(i / 4) * 100, actorLink: false, disposition: CONST.TOKEN_DISPOSITIONS.HOSTILE }));
  }
  const created = await scene.createEmbeddedDocuments("Token", data);
  const byName = name => created.find(token => token.name === name);
  await until(() => created.every(token => token.object), 10000);

  const combat = await Combat.implementation.create({ scene: scene.id, active: true, ...MARK });
  await combat.createEmbeddedDocuments("Combatant", scene.tokens.map(token => ({ tokenId: token.id, sceneId: scene.id, actorId: token.actorId, hidden: false })));
  const band = await until(() => Array.from(combat.groups).find(group => Array.from(group.members ?? []).length === 8), 10000);
  if (!band) throw new Error("La banda da 8 non si e' formata");
  await combat.rollAll();
  await wait(500);
  await combat.startCombat();
  return { scene, combat, band, spells, casterToken: byName("Zanna"), tokens: NAMES.map(byName) };
}

async function reset(tokens, combat) {
  for (const token of tokens) {
    const actor = token.actor;
    await dropEffects(actor);
    await actor.update({ "system.attributes.hp.value": actor.system.attributes.hp.max, "system.attributes.hp.temp": 0 });
    const combatant = combat.combatants.find(c => c.tokenId === token.id);
    if (combatant?.defeated) await combatant.update({ defeated: false });
  }
}

// ---------------------------------------------------------------- the tests

function plan({ tokens, combat, band }) {
  const status = (indexes, id) => async () => { for (const i of indexes) await tokens[i].actor.toggleStatusEffect(id, { active: true }); };
  const together = (label, names) => result => [equals(label, result.groups.some(group => [...group].sort().join("+") === names), true)];
  let second = null;
  const move = groupId => combat.updateEmbeddedDocuments("Combatant", tokens.slice(4).map(token => ({ _id: combat.combatants.find(c => c.tokenId === token.id).id, group: groupId })));
  return [
    { name: "G1 Disattivati", mode: "off", spell: "fireball", sizes: Array(8).fill(1) },
    { name: "G2 Un tiro ogni 5 (regola del manuale)", mode: "five", spell: "fireball", sizes: [5, 3] },
    { name: "G3 Un tiro per tutta la banda", mode: "band", spell: "fireball", sizes: [8] },
    { name: "G4 Tutti falliscono (CD 40)", mode: "five", spell: "allFail", dc: 40, sizes: [5, 3], extra: r => [equals("minion a 0 PF", r.rows.filter(row => row.hp === 0).length, 8)] },
    { name: "G5 Tutti si salvano (CD 1)", mode: "five", spell: "allSave", dc: 1, sizes: [5, 3], extra: r => [equals("minion illesi", r.rows.filter(row => row.hp === row.max).length, 8)] },
    { name: "G6 M3 trattenuto", mode: "five", spell: "fireball", sizes: [5, 2, 1], prepare: status([2], "restrained"), extra: together("M3 tira da solo", "M3") },
    {
      name: "G7 M1 e M2 benedetti", mode: "band", spell: "fireball", sizes: [6, 2], extra: together("M1 e M2 insieme", "M1+M2"),
      prepare: async () => {
        const bless = (await game.packs.get(SPELLS).getDocument("phbsplBless00000")).effects.contents[0].toObject();
        delete bless._id;
        for (const token of tokens.slice(0, 2)) await token.actor.createEmbeddedDocuments("ActiveEffect", [foundry.utils.deepClone(bless)]);
      }
    },
    { name: "G8 M7 e M8 dietro mezza copertura", mode: "band", spell: "fireball", sizes: [6, 2], prepare: status([6, 7], "coverHalf"), extra: together("M7 e M8 insieme", "M7+M8") },
    {
      name: "G9 Trama ipnotica (Saggezza)", mode: "five", spell: "hypnotic", sizes: [5, 3], damage: false,
      extra: r => [equals("effetto solo su chi ha fallito", r.rows.filter(row => row.effects.includes("Hypnotized")).map(row => row.name), r.rows.filter(row => !row.saved).map(row => row.name))]
    },
    {
      name: "G10 Due bande mescolate", mode: "band", spell: "fireball", sizes: [4, 4], order: [0, 4, 1, 5, 2, 6, 3, 7],
      prepare: async () => { [second] = await combat.createEmbeddedDocuments("CombatantGroup", [{ name: "Seconda banda (sonda)" }]); await move(second.id); await wait(500); },
      cleanup: async () => { await move(band.id); await second?.delete(); await wait(300); },
      extra: r => [equals("nessun gruppo misto", r.groups.map(g => [...g].sort().join("+")).sort(), ["M1+M2+M3+M4", "M5+M6+M7+M8"])]
    },
    { name: "G11 Attacco con incantesimo (controllo)", mode: "five", spell: "fireBolt", attack: true, order: [0] },
    { name: "G12 Area piazzata a mano dal giocatore", mode: "five", spell: "area", manual: true }
  ];
}

const bySize = groups => groups.map(group => (Array.isArray(group) ? group.length : group)).sort((a, b) => b - a);
const chunks = count => Array.from({ length: Math.ceil(count / 5) }, (_, i) => Math.min(5, count - i * 5));

async function runTest(test, step, context) {
  const { run, scene, combat, tokens, spells, casterToken, player, getRecentLogs, captured } = context;
  say("");
  say(`----- ${test.name} -----`);
  await reset(tokens, combat);
  await game.settings.set(MB, "groupSavesMode", test.mode);
  await test.prepare?.();
  await wait(400);

  const rolled = [];
  const messages = [];
  const rollHook = Hooks.on("dnd5e.rollSavingThrow", (rolls, data) => rolled.push({ name: data?.subject?.token?.name ?? "?", total: rolls?.[0]?.total, formula: rolls?.[0]?.formula }));
  const messageHook = Hooks.on("createChatMessage", message => messages.push(message.type));
  const startedAt = new Date().toISOString();
  const firstError = captured.entries.length;
  const targets = (test.order ?? NAMES.map((_, i) => i)).map(i => tokens[i]);
  let result = null;
  try {
    await scene.update({ [`flags.world.${STATE}`]: JSON.stringify({
      run, step, phase: "ready", mode: test.mode, item: spells[test.spell], casterToken: casterToken.id,
      targets: targets.map(token => token.id), manual: test.manual === true
    }) });
    result = await until(() => {
      const answer = parse(game.users.get(player.id)?.flags?.world?.[REPLY]);
      return answer?.run === run && answer.step === step ? answer : null;
    }, test.manual ? 120000 : 80000);
    await wait(1200);
  } finally {
    Hooks.off("dnd5e.rollSavingThrow", rollHook);
    Hooks.off("createChatMessage", messageHook);
  }

  const gmLogs = getRecentLogs().filter(entry => entry.time >= startedAt).map(entry => `[${entry.level}] ${entry.text}`);
  minionLogs.push(`--- ${test.name}: client del giocatore`, ...(result?.logs ?? []), `--- ${test.name}: client del GM`, ...gmLogs);
  if (!result) {
    say("ERRORE: il giocatore non ha risposto in tempo.");
    verdict(test.name, [equals("risposta del giocatore", false, true)]);
    return;
  }
  const seen = name => tokens[NAMES.indexOf(name)];
  result.rows = result.rows.map(row => {
    const { hp } = seen(row.name).actor.system.attributes;
    return { ...row, hp: hp.value, max: hp.max, effects: seen(row.name).actor.effects.map(effect => effect.name) };
  });
  const gmErrors = captured.entries.slice(firstError);

  if (result.problem) say(`ERRORE sul client del giocatore: ${result.problem}`);
  say(`Tiri fatti dal GM: ${rolled.length} (${rolled.map(r => `${r.name}=${r.total} [${r.formula}]`).join("; ") || "nessuno"}). Tiri fatti dal giocatore: ${result.localRolls.length}`);
  say(`Gruppi secondo Minion! (client del giocatore): ${result.groups.map(group => group.join("+")).join(" | ") || "nessuno"}`);
  say(`Danno tirato: ${result.damage ?? "-"}. Messaggi in chat: ${messages.join(", ") || "nessuno"}`);
  for (const row of result.rows) {
    say(`  ${row.name}: totale ${row.total ?? "-"} (${row.detail ?? "-"}), ${row.total === null ? "nessun tiro" : row.saved ? "SUPERATO" : "FALLITO"}, PF ${row.hp}/${row.max}${row.effects.length ? `, effetti: ${row.effects.join(", ")}` : ""}`);
  }
  for (const [who, errors] of [["giocatore", result.errors], ["GM", gmErrors]]) {
    if (errors.length) say(`  Avvisi ed errori sul client del ${who}: ${errors.length}`);
    for (const entry of errors.slice(0, 6)) say(`    ${entry.slice(0, 400)}`);
  }

  const checks = [equals("lancio completato", result.problem, null)];
  const noMinionErrors = equals("nessun errore che cita Minion!", [...result.errors, ...gmErrors].filter(aboutMinion).length, 0);
  if (test.attack) {
    const hit = result.hits.includes(targets[0].name);
    say(`Attacco: ${hit ? "COLPITO" : "MANCATO"}`);
    checks.push(equals("nessun tiro salvezza", rolled.length + result.localRolls.length, 0),
      equals("PF dopo l'attacco", result.rows[0]?.hp, hit ? 0 : result.rows[0]?.max), noMinionErrors);
    verdict(test.name, checks);
    return;
  }
  if (test.manual) checks.push(equals("l'area ha preso almeno un minion", result.rows.length > 0, true));
  const sizes = test.sizes ?? chunks(result.rows.length);
  const totalOf = name => result.rows.find(row => row.name === name)?.total;
  checks.push(
    equals("numero di tiri", rolled.length + result.localRolls.length, sizes.length),
    equals("i minion li tira il GM", result.localRolls.length, 0),
    equals("ogni bersaglio ha un risultato", result.rows.length > 0 && result.rows.every(row => row.total !== null), true),
    equals("il giocatore vede i totali tirati dal GM", rolled.every(r => totalOf(r.name) === r.total), true)
  );
  if (test.mode !== "off") {
    checks.push(equals("dimensione dei gruppi", bySize(result.groups), bySize(sizes)),
      equals("stesso totale dentro ogni gruppo", result.groups.every(group => group.every(name => totalOf(name) === totalOf(group[0]))), true));
  }
  checks.push(
    equals("ogni copia del tiro appartiene al suo minion", result.rows.filter(row => !row.own).map(row => row.name), []),
    equals("esito coerente con la CD", result.rows.filter(row => row.total !== null && row.saved !== row.total >= (test.dc ?? DC)).map(row => row.name), [])
  );
  // Fallito: 0 PF. Superato: cade solo se la meta' del danno raggiunge i PF massimi.
  if (test.damage !== false) checks.push(equals("PF secondo il tratto Minion", result.rows.map(row => row.hp), result.rows.map(row => (!row.saved || Math.floor(result.damage / 2) >= row.max ? 0 : row.max))));
  checks.push(noMinionErrors, ...(test.extra?.(result) ?? []));
  verdict(test.name, checks);
}

// ---------------------------------------------------------------- report

async function writeReport(captured) {
  const failed = summary.filter(entry => !entry.ok);
  const content = [
    "MINION! - SONDA 3: TIRI SALVEZZA DI GRUPPO LANCIATI DA UN GIOCATORE",
    `Data: ${new Date().toLocaleString("it-IT")}`, "",
    `RIEPILOGO: ${summary.length - failed.length} prove OK, ${failed.length} da verificare, su ${summary.length}`,
    ...summary.map(entry => `  [${entry.ok ? "OK" : "!!"}] ${entry.name}${entry.ok ? "" : ` -> ${entry.failed.join("; ")}`}`), "",
    ...lines,
    "", "===== LOG DI MINION! =====", ...minionLogs,
    "", `===== AVVISI ED ERRORI IN CONSOLE DEL GM (${captured.entries.length}) =====`, ...captured.entries.map(entry => entry.slice(0, 1500))
  ].join("\r\n");
  const name = `minion-sonda-3-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.txt`;
  let saved = null;
  try {
    saved = await foundry.applications.apps.FilePicker.implementation.upload("data", `worlds/${game.world.id}`, new File([content], name, { type: "text/plain" }), {}, { notify: false });
  } catch (error) {
    console.error(error);
  }
  if (!saved?.path) foundry.utils.saveDataToFile(content, "text/plain", name);
  ui.notifications.info(`Sonda finita: ${summary.length - failed.length} prove OK, ${failed.length} da verificare. File: ${saved?.path ? `Data/${saved.path}` : name}`, { permanent: true });
  console.log(content);
}

// ---------------------------------------------------------------- main

async function main() {
  if (!game.user.isGM) return ui.notifications.error("Questa sonda va lanciata dal GM.");
  if (game.world.id !== WORLD) return ui.notifications.error(`La sonda funziona solo nel mondo "${WORLD}".`);
  if (!environmentReady()) return;
  if (globalThis.minionSondaRunning) return ui.notifications.warn("La sonda è già in corso.");
  globalThis.minionSondaRunning = true;

  const captured = captureConsole();
  // Se un giro precedente si e' interrotto, le impostazioni vere sono quelle salvate nella sua scena.
  const interrupted = game.scenes.map(scene => (parse(scene.flags?.world?.[STATE])?.phase !== "done" ? parse(scene.flags?.world?.[BACKUP]) : null)).find(Boolean);
  const backup = interrupted ?? readSettings();
  let scene = null;
  let run = null;
  try {
    const getRecentLogs = await recentLogs();
    run = foundry.utils.randomID();
    ui.notifications.info("Sonda del GM: preparo il mondo di prova.");
    if (!game.users.some(user => !user.isGM)) {
      await User.implementation.create({ name: PLAYER_NAME, role: CONST.USER_ROLES.PLAYER });
      say(`Creato l'utente "${PLAYER_NAME}", senza password.`);
    }
    await removeOldProbes();
    await game.settings.set("midi-qol", "ConfigSettings", { ...foundry.utils.deepClone(backup.midi), ...MIDI_TEST });
    await game.settings.set(MB, "groupsEnabled", true);
    await game.settings.set(MB, "groupSavesMode", "five");
    const built = await build(run, backup);
    scene = built.scene;
    await scene.update({ [`flags.world.${STATE}`]: JSON.stringify({ run, step: 0, phase: "waiting" }) });

    const names = game.users.filter(user => !user.isGM).map(user => `"${user.name}"`).join(" o ");
    ui.notifications.info(`Pronto. Entra come ${names} da una finestra in incognito e lancia la sonda del giocatore. Aspetto 15 minuti.`, { permanent: true });
    const hello = await until(() => {
      for (const user of game.users) {
        const answer = parse(user.flags?.world?.[REPLY]);
        if (!user.isGM && user.active && answer?.run === run) return { user, answer };
      }
      return null;
    }, 900000, 300);
    if (!hello) throw new Error("Il giocatore non si e' collegato entro 15 minuti");

    const { user: player, answer: { info } } = hello;
    say("===== AMBIENTE =====");
    say(`Foundry ${game.version}, dnd5e ${game.system.version}, moduli: ${game.modules.filter(m => m.active).map(m => `${m.id} ${m.version}`).join(", ")}`);
    say(`Giocatore: ${player.name}, ruolo ${info.role}. Sul suo client: Minion! ${info.minion}, Midi-QOL ${info.midi}`);
    verdict("G0 Collegamento del giocatore", [
      equals("passaggio di Midi-QOL agganciato sul client del giocatore", info.hooked, true),
      equals("controllo dei tiri salvezza letto dal giocatore", info.midiSaves, MIDI_TEST.autoCheckSaves),
      equals("stessa versione di Minion!", info.minion, game.modules.get(MB).version)
    ]);
    ui.notifications.info(`${player.name} collegato: partono le prove. L'ultima chiede a lui di piazzare l'area.`);

    const context = { ...built, run, player, getRecentLogs, captured };
    for (const [index, test] of plan(built).entries()) {
      ui.notifications.info(`Sonda: ${test.name}`);
      try {
        await runTest(test, index + 1, context);
      } catch (error) {
        say(`ERRORE della sonda in "${test.name}": ${text(error)}`);
        summary.push({ name: test.name, ok: false, failed: ["la prova si e' interrotta"] });
      }
      try {
        await test.cleanup?.();
      } catch (error) {
        say(`Pulizia non riuscita dopo "${test.name}": ${text(error)}`);
      }
    }
    await reset(built.tokens, built.combat);
  } catch (error) {
    say(`ERRORE GENERALE: ${text(error)}`);
    summary.push({ name: "Sonda", ok: false, failed: [text(error).split("\n")[0]] });
  } finally {
    try {
      await restoreSettings(backup);
      if (scene) await scene.update({ [`flags.world.${STATE}`]: JSON.stringify({ run, phase: "done" }) });
    } catch (error) {
      say(`Impostazioni non ripristinate: ${text(error)}`);
      ui.notifications.error("La sonda non e' riuscita a ripristinare le impostazioni: rilanciala.", { permanent: true });
    }
    captured.stop();
    globalThis.minionSondaRunning = false;
    await writeReport(captured);
  }
}

if (globalThis.game?.ready) main();
else console.warn("Sonda Minion!: apri prima il mondo di prova.");
