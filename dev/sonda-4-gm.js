// Minion! - Sonda 4, parte del GM: regole dei minion (#12), danni senza attacco (#13), stato delle bande nel tracker (#4).
// Uso nella console del GM:
//   import("/modules/minion-bang/sonda-4-gm.js?" + Date.now())
// Prima le prove del GM da solo, poi una prova a mano, poi quelle col giocatore. Alla fine rimette le impostazioni e scrive il TXT.
import { NAMES, NEEDED, WORLD, aboutMinion, bringMinion, captureConsole, dropEffects, failDexSaves, groupsFromLogs, parse, recentLogs, text, until, wait } from "./sonda-3-comune.js";
import { HIT, MB, OVERKILL, REPLY, STATE, cast, closeWindows, confirmOverkill, press, readScreen, strike, windowWith } from "./sonda-4-comune.js";

const HERO = ["dnd5e.heroes", "4Jsv5vYaJ1atUEDV"]; // Zanna, maga gnoma
const PLAYER_NAME = "Giocatore Sonda";
const BACKUP = "sonda4Backup";
const MARK = { flags: { world: { minionSonda: true } } };
const MINION_KEYS = ["groupsEnabled", "groupSavesMode", "minionRules", "damageWithoutAttack", "autoSelectProposal"];
const HP = "system.attributes.hp.value";
const MIDI_TEST = {
  autoCheckSaves: "allShow", autoCheckHit: "all", autoApplyDamage: "yesCard", autoItemEffects: "applyRemove", autoTarget: "always",
  autoRollAttack: true, autoRollDamage: "always", autoFastForward: ["attack", "damage", "save", "check"], consumeResource: "none",
  gmAutoAttack: true, gmAutoDamage: "always", gmAutoFastForward: ["attack", "damage", "save", "check"], gmConsumeResource: "none",
  rollNPCSaves: "auto", rollNPCLinkedSaves: "auto", playerRollSaves: "none", gmDoReactions: "none", doReactions: "none",
  requiresTargets: "none", concentrationAutomation: false, addDead: "none", optionalRulesEnabled: false, useCustomSounds: false, savesBeforeDamage: false
};

// Solo le prove che servono ancora in ogni combinazione. Per farle tutte: sonda-4-gm.js?tutte
const STILL_NEEDED = {
  13: ["M1", "M2", "M3", "M4"],
  "14-5": ["V1", "R4", "S1", "U1", "D7", "T1", "M1", "M2", "M3", "M4", "P1"],
  "14-6": ["M1", "M2", "M3"]
};
const wantedTests = tests => {
  const { generation } = game.release;
  const wanted = STILL_NEEDED[generation === 13 ? 13 : `${generation}-${game.system.version.split(".")[0]}`];
  return import.meta.url.includes("?tutte") || !wanted ? tests : tests.filter(test => wanted.includes(test.name.split(" ")[0]));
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

const setRules = rules => game.settings.set(MB, "minionRules", rules ? JSON.stringify(rules) : "");
const setUnattributed = options => game.settings.set(MB, "damageWithoutAttack", options ? JSON.stringify(options) : "");

// ---------------------------------------------------------------- scene, hero, minions

async function removeOldProbes() {
  const mine = doc => doc.flags?.world?.minionSonda === true;
  for (const collection of [game.combats, game.scenes, game.actors, game.folders]) for (const doc of collection.filter(mine)) await doc.delete();
}

const flat = formula => ({ number: null, denomination: null, bonus: "", types: ["slashing"], custom: { enabled: true, formula: String(formula) } });

function sword(name, damage) {
  return {
    name, type: "weapon", img: "icons/svg/sword.svg",
    system: {
      type: { value: "martialM" }, proficient: 1, equipped: true, damage: { base: flat(damage) },
      range: { value: null, long: null, reach: 40, units: "ft" },
      activities: { minionProbeAtk00: { _id: "minionProbeAtk00", type: "attack", attack: { ability: "none", bonus: "60", flat: false, type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } }
    }
  };
}

async function fireball(name, dc, damage) {
  const item = (await game.packs.get("dnd5e.spells24").getDocument("phbsplFireball00")).toObject();
  delete item._id;
  item.name = name;
  Object.assign(item.system, { method: "atwill", prepared: 1 });
  item.system.target.template.type = "";
  Object.assign(item.system.target.affects, { type: "creature", count: "" });
  for (const activity of Object.values(item.system.activities)) {
    if (!activity.save) continue;
    activity.save.dc = { calculation: "", formula: String(dc) };
    Object.assign(activity.damage.parts[0], { custom: { enabled: true, formula: String(damage) }, scaling: { mode: "", number: null, formula: "" } });
  }
  return item;
}

async function build(run, backup) {
  const folder = await Folder.implementation.create({ name: "Minion! - Sonda", type: "Actor", ...MARK });
  const bring = async ([packId, id]) => game.actors.importFromCompendium(game.packs.get(packId), id, { folder: folder.id, "flags.world.minionSonda": true });
  const hero = await bring(HERO);
  const minion = await bringMinion(bring);
  await hero.update({ "ownership.default": CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER });
  const wanted = {
    big: sword("Spada da 30 (sonda)", 30), small: sword("Spada da 5 (sonda)", 5),
    allSave: await fireball("Palla di fuoco CD 1, 40 danni (sonda)", 1, 40), normalDc: await fireball("Palla di fuoco CD 13, 40 danni (sonda)", 13, 40), allFail: await fireball("Palla di fuoco CD 40, 5 danni (sonda)", 40, 5)
  };
  const made = await hero.createEmbeddedDocuments("Item", Object.values(wanted));
  const items = Object.fromEntries(Object.entries(wanted).map(([key, data]) => [key, made.find(item => item.name === data.name)]));

  const scene = await Scene.implementation.create({
    name: "Minion! - Sonda", width: 2000, height: 1500, padding: 0, tokenVision: false,
    grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 5, units: "ft" },
    flags: { world: { minionSonda: true, [BACKUP]: JSON.stringify(backup), [STATE]: JSON.stringify({ run, step: 0, phase: "preparing" }) } }
  });
  await scene.activate();
  await until(() => canvas.ready && canvas.scene?.id === scene.id, 20000);
  const place = async (actor, data) => (await actor.getTokenDocument({ hidden: false, ...data }, { parent: scene })).toObject();
  const data = [await place(hero, { name: "Zanna", x: 800, y: 700, actorLink: true, disposition: CONST.TOKEN_DISPOSITIONS.FRIENDLY })];
  for (let i = 0; i < 8; i++) data.push(await place(minion, { name: NAMES[i], x: 1000 + (i % 4) * 100, y: 600 + Math.floor(i / 4) * 100, actorLink: false, disposition: CONST.TOKEN_DISPOSITIONS.HOSTILE }));
  const created = await scene.createEmbeddedDocuments("Token", data);
  const byName = name => created.find(token => token.name === name);
  await until(() => created.every(token => token.object), 10000);

  const combat = await Combat.implementation.create({ scene: scene.id, active: true, ...MARK });
  await combat.createEmbeddedDocuments("Combatant", scene.tokens.map(token => ({ tokenId: token.id, sceneId: scene.id, actorId: token.actorId, hidden: false })));
  if (!await until(() => Array.from(combat.groups).some(group => Array.from(group.members ?? []).length === 8), 10000)) throw new Error("La banda da 8 non si e' formata");
  await combat.rollAll();
  await wait(500);
  await combat.startCombat();
  const casterToken = byName("Zanna");
  await heroTurn({ combat, casterToken });
  return { scene, combat, items, casterToken, tokens: NAMES.map(byName) };
}

// Fuori dal turno di Zanna la finestra chiederebbe anche se e' un attacco d'opportunita'.
async function heroTurn({ combat, casterToken }) {
  const turn = combat.turns.findIndex(combatant => combatant.tokenId === casterToken.id);
  if (combat.turn !== turn) await combat.update({ turn });
  await wait(300);
}

async function reset({ tokens, combat, casterToken }) {
  await closeWindows();
  await setRules(null);
  await setUnattributed(null);
  for (const token of tokens) {
    const { actor } = token;
    await dropEffects(actor);
    await actor.update({ [HP]: actor.system.attributes.hp.max, "system.attributes.hp.temp": 0, [`flags.${MB}.hits`]: [] });
    const combatant = combat.combatants.find(c => c.tokenId === token.id);
    if (combatant?.defeated) await combatant.update({ defeated: false });
  }
  await heroTurn({ combat, casterToken });
  // Minion! prende per doppio clic lo stesso danno ripetuto entro un secondo e mezzo.
  await wait(1600);
}

// ---------------------------------------------------------------- tests of the GM alone

const FREE = { chooser: "auto", opportunity: "allowed" };
const expectedFalls = (damage, max) => 1 + Math.min(7, Math.ceil(Math.max(0, damage - max) / max));

function gmTests(built, getRecentLogs) {
  const { tokens, items, scene, combat } = built;
  const max = tokens[0].actor.system.attributes.hp.max;
  const hp = i => tokens[i].actor.system.attributes.hp.value;
  const all = () => tokens.map((_, i) => hp(i));
  const down = () => all().filter(value => value === 0).length;
  const hitsOf = i => tokens[i].actor.flags?.[MB]?.hits?.length ?? 0;
  const settle = (condition, ms = 8000) => until(condition, ms, 150);
  const logSince = time => getRecentLogs().filter(entry => entry.time >= time).map(entry => entry.text).join("\n");
  const attack = async (item, i) => {
    const result = await strike(item, tokens[i]);
    say(`  Attacco su ${NAMES[i]}: danno ${result.damage}, tentativi ${result.tries}, colpiti ${result.hits.join(", ") || "nessuno"}`);
    return result;
  };
  // La carta di un attacco tirato senza bersagli: quella da cui poi il GM applica i danni.
  const card = async item => {
    const result = await cast(item, []);
    const message = (result.cardUuid ? fromUuidSync(result.cardUuid) : null)
      ?? game.messages.contents.findLast(m => m.getAssociatedActivity?.()?.item?.id === item.id);
    if (!message) throw new Error("La carta dell'attacco senza bersagli non c'e'");
    say(`  Carta: ${message.uuid}, tipo ${message.type}, attivita' ${message.getAssociatedActivity?.()?.type ?? "non trovata"}`);
    return message;
  };
  const damage = (i, value, options = {}) => tokens[i].actor.applyDamage([{ value, type: "slashing", properties: new Set() }], options);
  const readHit = app => ({
    attacker: fromUuidSync(app.element.querySelector("[data-hit-attacker]").value || "")?.name ?? null,
    rows: Array.from(app.element.querySelectorAll("[data-hit-damage]")).map(input => Number(input.value)),
    kinds: Array.from(app.element.querySelectorAll("[data-hit-kind]")).map(select => select.value)
  });
  // Con un bersaglio solo la carta dei danni non ha "annulla tutto": c'e' il pulsante del singolo minion.
  const pressUndo = async i => {
    const button = await until(() => Array.from(document.querySelectorAll(`#reverse-${tokens[i].actor.uuid.replaceAll(".", "")}`)).at(-1), 6000);
    button?.click();
    return button;
  };
  // Il vero riquadro dei danni della carta. Con dnd5e 5 Midi-QOL usa il suo, con un altro nome.
  const applyFromTray = async (message, mode) => {
    const find = () => Array.from(ui.chat.element.querySelectorAll(`[data-message-id="${message.id}"] :is(damage-application, midi-damage-application)`)).at(-1);
    const tray = await until(find, 4000);
    if (!tray) {
      const html = ui.chat.element.querySelector(`[data-message-id="${message.id}"]`);
      return `riquadro non trovato; elementi della carta: ${[...new Set(Array.from(html?.querySelectorAll("*") ?? []).map(el => el.localName).filter(name => name.includes("-")))].join(", ") || "nessuno"}`;
    }
    tray.scrollIntoView();
    tray.open = true;
    await wait(600);
    // In dnd5e 6 la lista dei bersagli e' un elemento a parte dentro il riquadro.
    const list = "targetingMode" in tray ? tray : tray.targetList;
    if (mode) list.targetingMode = mode;
    const listed = await until(() => tray.querySelector("[data-target-uuid], recorded-targets option"), 3000);
    if (!listed) return "il riquadro non elenca M1";
    tray.applyButton.click();
    return "applicato";
  };
  // Danni lasciati al GM, come nelle impostazioni di partenza di Midi-QOL.
  const byHand = async run => {
    const before = foundry.utils.deepClone(game.settings.get("midi-qol", "ConfigSettings"));
    await game.settings.set("midi-qol", "ConfigSettings", { ...before, autoApplyDamage: "none", addChatDamageButtons: "both" });
    await wait(500);
    try {
      ui.sidebar.changeTab?.("chat", "primary");
      return await run();
    } finally {
      canvas.tokens.releaseAll();
      await game.settings.set("midi-qol", "ConfigSettings", before);
    }
  };
  // how: "riquadro" o "menu" (clic destro sul messaggio, Applica danni). Con un bersaglio non deve chiedere nulla.
  const handTest = (how, targeted) => () => byHand(async () => {
    await setRules(FREE);
    const message = targeted ? fromUuidSync((await attack(items.big, 0)).cardUuid) : await card(items.big);
    const untouched = hp(0);
    say(`  Bersagli scritti sulla carta: ${text(Array.from(message.system?.targets ?? message.flags?.dnd5e?.targets ?? []).map(t => t.name ?? t.token ?? t.uuid))}`);
    tokens[0].object.control({ releaseOthers: true });
    await wait(500);
    const done = how === "menu" ? (message.applyChatCardDamage(null, 1), "applicato") : await applyFromTray(message, targeted ? null : "selected");
    say(`  Applicazione: ${done}`);
    const app = await until(() => windowWith(HIT), targeted ? 2000 : 5000, 100);
    const seen = app ? readHit(app) : null;
    if (app) press(app, "confirm");
    const expected = expectedFalls(30, max);
    await settle(() => down() === expected);
    return [equals("prima di applicare M1 ha tutti i PF", untouched, max), equals("applicazione riuscita", done, "applicato"),
      equals("finestra", seen, targeted ? null : { attacker: "Zanna", rows: [30], kinds: ["weaponAttack"] }), equals("minion a 0 PF", down(), expected)];
  });
  const hitWindow = () => until(() => windowWith(HIT), 6000, 100);

  return [
    { name: "V1 Controllo delle versioni", async run() {
      const { moduleActive, versionReport } = await import(new URL("./scripts/version-gate.js", import.meta.url).href);
      const { checkVersions } = await import(new URL("./scripts/engine/versions.js", import.meta.url).href);
      const { promptVersionsDialog } = await import(new URL("./scripts/ui/versions-dialog.js", import.meta.url).href);
      const report = versionReport();
      for (const row of report.rows) say(`  ${row.id}: installata ${row.installed}, richiesta da ${row.range.min} a meno di ${row.range.below}, esito ${row.state}`);
      // Una finta versione sbagliata, solo per vedere la finestra: Minion! resta attivo.
      const wrong = checkVersions({ foundry: game.version, system: { id: "dnd5e", version: game.system.version }, modules: { "midi-qol": { version: "12.0.0", active: true }, socketlib: { version: "1.1.4", active: false } } });
      const done = promptVersionsDialog(wrong);
      const app = await until(() => windowWith(".minion-bang-versions"), 6000);
      const red = app?.element.querySelectorAll("tr.bad").length ?? 0;
      await wait(4000);
      if (app) press(app, "close");
      await done;
      return [equals("Minion! e' attivo", moduleActive(), true), equals("versioni tutte provate", report.rows.map(row => row.state), report.rows.map(() => "ok")), equals("la finestra segna in rosso Midi, DAE, socketlib e libWrapper", red, 4)];
    } },
    { name: "R1 Regole predefinite: colpo, overkill scelto dal GM", async run() {
      await setRules({ chooser: "gm" });
      const [result, seen] = await Promise.all([attack(items.big, 0), confirmOverkill(20000)]);
      const expected = expectedFalls(result.damage, max);
      await settle(() => down() === expected);
      return [equals("la finestra dell'overkill si apre dal GM", Boolean(seen), true), equals("minion proposti", seen?.checked, expected - 1), equals("minion a 0 PF", down(), expected)];
    } },
    { name: "R2 Overkill automatico, nessuna finestra", async run() {
      await setRules(FREE);
      const result = await attack(items.big, 0);
      const expected = expectedFalls(result.damage, max);
      await settle(() => down() === expected);
      return [equals("minion a 0 PF", down(), expected), equals("nessuna finestra", Boolean(windowWith(OVERKILL)), false)];
    } },
    { name: "R3 Due colpi per cadere, contatore sul token", async run() {
      await setRules({ ...FREE, hits: 2 });
      await attack(items.big, 0);
      await settle(() => hitsOf(0) === 1);
      await wait(500);
      const first = { hp: hp(0), hits: hitsOf(0), badge: readScreen(scene).badges.M1 ?? null, down: down() };
      const result = await attack(items.big, 0);
      const others = expectedFalls(result.damage, max) - 1;
      const wounded = () => tokens.filter((_, i) => i > 0 && hitsOf(i) === 1).length;
      await settle(() => hp(0) === 0 && wounded() === others);
      await wait(500);
      const badges = Object.values(readScreen(scene).badges);
      return [equals("primo colpo: PF pieni, 1 colpo, scritta 1/2", first, { hp: max, hits: 1, badge: "1/2", down: 0 }), equals("secondo colpo: cade solo M1", [hp(0), down()], [0, 1]),
        equals("l'overkill fa contare un colpo agli altri", wounded(), others), equals("scritte sui token", badges, Array(others).fill("1/2"))];
    } },
    { name: "R4 Annullare il colpo dalla carta dei danni di Midi-QOL", async run() {
      await setRules({ ...FREE, hits: 2 });
      await ui.chat.render({ force: true });
      await attack(items.small, 0);
      await settle(() => hitsOf(0) === 1);
      const before = hitsOf(0);
      const button = await pressUndo(0);
      await settle(() => hitsOf(0) === 0);
      return [equals("il colpo conta", before, 1), equals("pulsante di annullamento trovato", Boolean(button), true), equals("dopo l'annullamento", [hitsOf(0), hp(0)], [0, max])];
    } },
    { name: "U1 Annullare un attacco con overkill: si rialzano tutti", async run() {
      await setRules(FREE);
      const result = await attack(items.big, 0);
      const fallen = expectedFalls(result.damage, max);
      await settle(() => down() === fallen);
      await wait(1000);
      const before = down();
      await pressUndo(0);
      await settle(() => down() === 0);
      await wait(1500);
      const dead = tokens.filter(token => token.actor.statuses.has("dead")).length;
      return [equals("caduti", before, fallen), equals("PF dopo l'annullamento", all(), Array(8).fill(max)), equals("nessuno resta segnato come morto", dead, 0),
        equals("tracker", readScreen(scene).tracker.map(row => row.count), ["8/8"])];
    } },
    { name: "R5 Tiro salvezza superato: predefinito e 'illeso'", async run() {
      const targets = tokens.slice(0, 3);
      const a = await cast(items.allSave, targets);
      await settle(() => down() === 3);
      const standard = down();
      await reset(built);
      await setRules({ savedSave: "unharmed" });
      const b = await cast(items.allSave, targets);
      await wait(2000);
      say(`  Danno ${a.damage} e ${b.damage}; salvi ${a.saves.join(", ")} e ${b.saves.join(", ")}`);
      return [equals("si salvano tutti", [a.saves.length, b.saves.length], [3, 3]), equals("predefinito: meta' danno raggiunge i PF, cadono", standard, 3), equals("regola 'illeso': nessuno perde PF", all(), Array(8).fill(max))];
    } },
    { name: "R6 Tiro salvezza fallito trattato come danno normale", async run() {
      await setRules({ failedSave: "normal" });
      const result = await cast(items.allFail, tokens.slice(0, 2));
      await settle(() => hp(1) < max);
      return [equals("PF di M1 e M2", [hp(0), hp(1)], Array(2).fill(Math.max(0, max - result.damage)))];
    } },
    { name: "R7 Spiegazione in chat, un messaggio solo per attacco", async run() {
      await setRules({ ...FREE, explain: "gm" });
      const known = new Set(game.messages.map(message => message.id));
      const mine = () => game.messages.filter(message => !known.has(message.id) && message.flags?.[MB]?.explain);
      await cast(items.allFail, tokens.slice(0, 3));
      await settle(() => mine().length > 0);
      await wait(1000);
      const [message] = mine();
      say(`  Testo: ${message?.content?.replace(/<[^>]+>/g, " ") ?? "-"}`);
      return [equals("messaggi", mine().length, 1), equals("righe", (message?.content.match(/<li>/g) ?? []).length, 3), equals("solo per i GM", (message?.whisper ?? []).length > 0, true)];
    } },
    { name: "R8 Finestra delle regole: scegli un profilo e salva", async run() {
      const { openRulesDialog } = await import(new URL("./scripts/ui/rules-dialog.js", import.meta.url).href);
      const done = openRulesDialog();
      const app = await until(() => windowWith("select[data-profile]"), 6000);
      if (!app) return [equals("la finestra si apre", false, true)];
      const profile = app.element.querySelector("select[data-profile]");
      const start = profile.value;
      profile.value = "sturdy";
      profile.dispatchEvent(new Event("change", { bubbles: true }));
      await wait(200);
      const { width, height } = app.element.getBoundingClientRect();
      say(`  Finestra ${Math.round(width)}x${Math.round(height)} px, schermo ${window.innerWidth}x${window.innerHeight}`);
      press(app, "save");
      await done;
      return [equals("profilo iniziale", start, "fleeMortals"), equals("la finestra sta nello schermo", height <= window.innerHeight, true), equals("salvata la regola dei due colpi", parse(game.settings.get(MB, "minionRules"))?.hits, 2)];
    } },
    { name: "S1 Tiro di gruppo: chi fallisce in automatico tira da solo", async run() {
      await game.settings.set(MB, "groupSavesMode", "band");
      try {
        await tokens[3].actor.createEmbeddedDocuments("ActiveEffect", [failDexSaves()]);
        const started = new Date().toISOString();
        const result = await cast(items.normalDc, tokens);
        await wait(1500);
        const groups = groupsFromLogs(getRecentLogs().filter(entry => entry.time >= started));
        say(`  Gruppi: ${groups.map(group => group.join("+")).join(" | ") || "nessuno"}. Salvi: ${result.saves.join(", ") || "nessuno"}`);
        return [equals("dimensione dei gruppi", groups.map(group => group.length).sort(), [1, 7]), equals("M4 da solo", groups.some(group => group.join() === "M4"), true),
          equals("M4 fallisce", result.saves.includes("M4"), false)];
      } finally {
        await game.settings.set(MB, "groupSavesMode", "off");
      }
    } },
    { name: "D1 Danni dalla carta, senza bersaglio: finestra e overkill", async run() {
      await setRules(FREE);
      const message = await card(items.big);
      await damage(0, 30, { originatingMessage: message });
      const app = await hitWindow();
      const before = hp(0);
      const seen = app ? readHit(app) : null;
      if (app) press(app, "confirm");
      const expected = expectedFalls(30, max);
      await settle(() => down() === expected);
      return [equals("la finestra e' gia' compilata", seen, { attacker: "Zanna", rows: [30], kinds: ["weaponAttack"] }), equals("finche' non rispondi i PF non cambiano", before, max), equals("minion a 0 PF", down(), expected)];
    } },
    { name: "D2 Tre minion insieme: una finestra sola", async run() {
      await setRules(FREE);
      const message = await card(items.small);
      await Promise.all([0, 1, 2].map(i => damage(i, 5, { originatingMessage: message })));
      const app = await hitWindow();
      const seen = app ? readHit(app) : null;
      if (app) press(app, "confirm");
      await settle(() => down() === 3);
      await wait(700);
      return [equals("righe", seen?.rows, [5, 5, 5]), equals("nessuna seconda finestra", Boolean(windowWith(HIT)), false), equals("PF", all().slice(0, 4), [0, 0, 0, max])];
    } },
    { name: "D3 Chiudere la finestra: danni normali", async run() {
      const message = await card(items.small);
      await damage(0, 5, { originatingMessage: message });
      const app = await hitWindow();
      if (app) press(app, "leave");
      await settle(() => hp(0) !== max);
      return [equals("la finestra si apre", Boolean(app), true), equals("PF di M1", hp(0), max - 5)];
    } },
    { name: "D4 Automatico: nessuna domanda", async run() {
      await setRules(FREE);
      await setUnattributed({ action: "auto" });
      const message = await card(items.big);
      await damage(0, 30, { originatingMessage: message });
      const expected = expectedFalls(30, max);
      await settle(() => down() === expected);
      return [equals("nessuna finestra", Boolean(windowWith(HIT)), false), equals("minion a 0 PF", down(), expected)];
    } },
    { name: "D5 Funzione spenta: come nella 1.7.1", async run() {
      await setUnattributed({ action: "off" });
      const message = await card(items.small);
      await damage(0, 5, { originatingMessage: message });
      await settle(() => hp(0) !== max);
      return [equals("nessuna finestra", Boolean(windowWith(HIT)), false), equals("PF di M1", hp(0), max - 5)];
    } },
    { name: "D6 PF modificati a mano: di base non succede nulla", async run() {
      await tokens[0].actor.update({ [HP]: max - 4 });
      await wait(800);
      return [equals("nessuna finestra", Boolean(windowWith(HIT)), false), equals("PF di M1", hp(0), max - 4)];
    } },
    { name: "D7 PF modificati a mano, opzione accesa: scheda e barra del token", async run() {
      await setUnattributed({ manualEdit: true });
      await tokens[0].actor.update({ [HP]: max - 4 });
      const sheet = await hitWindow();
      const before = hp(0);
      if (sheet) {
        for (const select of sheet.element.querySelectorAll("[data-hit-kind]")) select.value = "failedSave";
        press(sheet, "confirm");
      }
      await settle(() => hp(0) === 0);
      await until(() => !windowWith(HIT), 3000);
      await tokens[1].actor.modifyTokenAttribute("attributes.hp", -3, true, true);
      const bar = await hitWindow();
      if (bar) press(bar, "leave");
      await settle(() => hp(1) !== max);
      return [equals("scheda: finestra aperta, PF in attesa", [Boolean(sheet), before], [true, max]), equals("scheda: tiro salvezza fallito, cade", hp(0), 0), equals("barra: finestra aperta, poi danni normali", [Boolean(bar), hp(1)], [true, max - 3])];
    } },
    { name: "D8 Attacco normale: la finestra nuova non si intromette", async run() {
      await setRules(FREE);
      await setUnattributed({ manualEdit: true });
      const started = new Date().toISOString();
      await attack(items.small, 0);
      await settle(() => hp(0) === 0);
      await wait(700);
      return [equals("nessuna finestra", Boolean(windowWith(HIT)), false), equals("minion a 0 PF", down(), 1), equals("riconosciuto come attacco", logSince(started).includes("attackHit"), true)];
    } },
    { name: "T1 Stato della banda nel tracker", async run() {
      const show = async () => { await ui.combat.render({ force: true }); await wait(600); return readScreen(scene).tracker; };
      const full = await show();
      await setRules(FREE);
      const result = await attack(items.big, 0);
      const fallen = expectedFalls(result.damage, max);
      await settle(() => down() === fallen);
      await wait(800);
      const live = readScreen(scene).tracker;
      // Il segno di morte e' un effetto a parte: finche' resta, il minion conta come caduto.
      for (const { actor } of tokens) {
        await dropEffects(actor);
        await actor.update({ [HP]: max });
      }
      for (const c of combat.combatants) if (c.defeated) await c.update({ defeated: false });
      await wait(800);
      return [equals("banda intera", full, [{ count: "8/8", up: 8, down: 0 }]), equals("si aggiorna da solo dopo l'overkill", live, [{ count: `${8 - fallen}/8`, up: 8 - fallen, down: fallen }]),
        equals("e quando si rialzano", readScreen(scene).tracker.map(row => row.count), ["8/8"])];
    } },
    { name: "M1 A mano dal riquadro, senza bersaglio: chiede", run: handTest("riquadro", false) },
    { name: "M2 A mano dal menu del messaggio, senza bersaglio: chiede", run: handTest("menu", false) },
    { name: "M3 A mano dal riquadro, sul bersaglio dell'attacco: non chiede", run: handTest("riquadro", true) },
    { name: "M4 A mano dal menu, sul bersaglio dell'attacco: non chiede", run: handTest("menu", true) }
  ];
}

// ---------------------------------------------------------------- tests with the player

function playerTests({ tokens, items, casterToken }) {
  const max = tokens[0].actor.system.attributes.hp.max;
  const down = () => tokens.filter(token => token.actor.system.attributes.hp.value === 0).length;
  const ask = { action: "attack", item: items.big.id, casterToken: casterToken.id, target: tokens[0].id };
  const expected = expectedFalls(30, max);
  return [
    { name: "P1 Il giocatore attacca e sceglie l'overkill", rules: null, state: { ...ask, expectWindow: true },
      check: r => [equals("la finestra si apre dal giocatore", r.window?.checked, expected - 1), equals("minion a 0 PF", down(), expected),
        equals("tracker visto dal giocatore", r.tracker.map(row => row.count), [`${8 - expected}/8`])] },
    { name: "P2 Danni dalla carta confermati dal GM, overkill scelto dal giocatore", rules: null, state: { action: "watch", expectWindow: true },
      during: async () => {
        const result = await cast(items.big, []);
        const message = (result.cardUuid ? fromUuidSync(result.cardUuid) : null) ?? game.messages.contents.findLast(m => m.getAssociatedActivity?.()?.item?.id === items.big.id);
        await tokens[0].actor.applyDamage([{ value: 30, type: "slashing", properties: new Set() }], { originatingMessage: message });
        const app = await until(() => windowWith(HIT), 6000, 100);
        if (app) press(app, "confirm");
        return Boolean(app);
      },
      check: (r, gmWindow) => [equals("la domanda arriva al GM", gmWindow, true), equals("la scelta arriva al giocatore", r.window?.checked, expected - 1), equals("minion a 0 PF", down(), expected)] },
    { name: "P3 Regola 'sceglie il GM'", rules: { chooser: "gm" }, state: { ...ask, expectWindow: false }, during: () => confirmOverkill(25000),
      check: (r, gmWindow) => [equals("la finestra si apre dal GM", gmWindow?.checked, expected - 1), equals("dal giocatore non si apre", r.window, null), equals("minion a 0 PF", down(), expected)] },
    { name: "P4 Due colpi: il giocatore vede il contatore", rules: { hits: 2 }, state: { ...ask, expectWindow: false },
      check: r => [equals("nessun overkill al primo colpo", r.window, null), equals("scritta sul token vista dal giocatore", r.badges, { M1: "1/2" }), equals("minion a 0 PF", down(), 0), equals("tracker visto dal giocatore", r.tracker.map(row => row.count), ["8/8"])] }
  ];
}

const answerOf = (player, run, step) => {
  const answer = parse(game.users.get(player.id)?.flags?.world?.[REPLY]);
  return answer?.run === run && answer.step === step ? answer : null;
};

async function runPlayerTest(test, step, { run, scene, player }) {
  await setRules(test.rules);
  await scene.update({ [`flags.world.${STATE}`]: JSON.stringify({ run, step, phase: "ready", rules: game.settings.get(MB, "minionRules"), ...test.state }) });
  if (test.state.action === "watch") await until(() => answerOf(player, run, step)?.watching, 10000);
  const during = test.during ? test.during() : null;
  const result = await until(() => { const answer = answerOf(player, run, step); return answer?.done ? answer : null; }, 90000);
  const seen = await during;
  if (!result) return [equals("risposta del giocatore", false, true)];
  minionLogs.push(`--- ${test.name}: client del giocatore`, ...result.logs);
  if (result.problem) say(`  ERRORE sul client del giocatore: ${result.problem}`);
  if (result.attack) say(`  Attacco: danno ${result.attack.damage}, tentativi ${result.attack.tries}`);
  for (const entry of result.errors.slice(0, 6)) say(`  client del giocatore: ${entry.slice(0, 400)}`);
  return [equals("azione del giocatore completata", result.problem, null), ...test.check(result, seen), equals("nessun errore che cita Minion! dal giocatore", result.errors.filter(aboutMinion).length, 0)];
}

// ---------------------------------------------------------------- report

async function writeReport(captured) {
  const failed = summary.filter(entry => !entry.ok);
  const content = [
    "MINION! - SONDA 4: REGOLE DEI MINION, DANNI SENZA ATTACCO, STATO DELLE BANDE",
    `Data: ${new Date().toLocaleString("it-IT")}`, "",
    `RIEPILOGO: ${summary.length - failed.length} prove OK, ${failed.length} da verificare, su ${summary.length}`,
    ...summary.map(entry => `  [${entry.ok ? "OK" : "!!"}] ${entry.name}${entry.ok ? "" : ` -> ${entry.failed.join("; ")}`}`), "",
    ...lines, "", "===== LOG DI MINION! =====", ...minionLogs,
    "", `===== AVVISI ED ERRORI IN CONSOLE DEL GM (${captured.entries.length}) =====`, ...captured.entries.map(entry => entry.slice(0, 1500))
  ].join("\r\n");
  const name = `minion-sonda-4-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.txt`;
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

async function runAll(tests, context, runner) {
  const { built, getRecentLogs, captured } = context;
  for (const [index, test] of tests.entries()) {
    ui.notifications.info(`Sonda: ${test.name}`);
    say("");
    say(`----- ${test.name} -----`);
    const firstError = captured.entries.length;
    let startedAt = new Date().toISOString();
    try {
      await reset(built);
      startedAt = new Date().toISOString();
      const checks = await runner(test, index + 1);
      const errors = captured.entries.slice(firstError);
      for (const entry of errors.slice(0, 6)) say(`  console: ${entry.slice(0, 400)}`);
      verdict(test.name, [...checks, equals("nessun errore che cita Minion!", errors.filter(aboutMinion).length, 0)]);
    } catch (error) {
      say(`ERRORE della sonda: ${text(error)}`);
      summary.push({ name: test.name, ok: false, failed: ["la prova si e' interrotta"] });
    }
    minionLogs.push(`--- ${test.name}: client del GM`, ...getRecentLogs().filter(entry => entry.time >= startedAt).map(entry => `[${entry.level}] ${entry.text}`));
  }
}

async function main() {
  if (!game.user.isGM) return ui.notifications.error("Questa sonda va lanciata dal GM.");
  if (game.world.id !== WORLD) return ui.notifications.error(`La sonda funziona solo nel mondo "${WORLD}".`);
  const missing = NEEDED.filter(id => !game.modules.get(id)?.active);
  if (missing.length) return ui.notifications.error(`Sonda: questi moduli non sono attivi: ${missing.join(", ")}.`, { permanent: true });
  if (!game.settings.settings.has(`${MB}.minionRules`)) return ui.notifications.error("Sonda: Foundry sta ancora usando i file vecchi di Minion!. Premi Ctrl+F5 e rilancia.", { permanent: true });
  if (globalThis.minionSondaRunning) return ui.notifications.warn("La sonda è già in corso.");
  globalThis.minionSondaRunning = true;

  const captured = captureConsole();
  // Se un giro precedente si e' interrotto, le impostazioni vere sono quelle salvate nella sua scena.
  const interrupted = game.scenes.map(scene => (parse(scene.flags?.world?.[STATE])?.phase !== "done" ? parse(scene.flags?.world?.[BACKUP]) : null)).find(Boolean);
  const backup = interrupted ?? readSettings();
  const run = foundry.utils.randomID();
  let scene = null;
  try {
    const getRecentLogs = await recentLogs();
    ui.notifications.info("Sonda del GM: preparo il mondo di prova.");
    if (!game.users.some(user => !user.isGM)) await User.implementation.create({ name: PLAYER_NAME, role: CONST.USER_ROLES.PLAYER });
    await removeOldProbes();
    await game.settings.set("midi-qol", "ConfigSettings", { ...foundry.utils.deepClone(backup.midi), ...MIDI_TEST });
    await game.settings.set(MB, "groupsEnabled", true);
    await game.settings.set(MB, "groupSavesMode", "off");
    await game.settings.set(MB, "autoSelectProposal", true);
    const built = await build(run, backup);
    scene = built.scene;
    say("===== AMBIENTE =====");
    say(`Foundry ${game.version}, dnd5e ${game.system.version}, moduli: ${game.modules.filter(m => m.active).map(m => `${m.id} ${m.version}`).join(", ")}`);
    say(`PF massimi dei minion: ${built.tokens[0].actor.system.attributes.hp.max}. Mondo in pausa: ${game.paused}`);

    const context = { built, getRecentLogs, captured };
    await runAll(wantedTests(gmTests(built, getRecentLogs)), context, test => test.run());
    await reset(built);

    const withPlayer = wantedTests(playerTests(built));
    if (withPlayer.length) {
      await scene.update({ [`flags.world.${STATE}`]: JSON.stringify({ run, step: 0, phase: "waiting" }) });
      const names = game.users.filter(user => !user.isGM).map(user => `"${user.name}"`).join(" o ");
      ui.notifications.info(`Parte del GM finita. Se non l'hai già fatto, entra come ${names} in una finestra in incognito e lancia la sonda del giocatore. Aspetto 10 minuti.`, { permanent: true });
      const player = await until(() => game.users.find(user => !user.isGM && user.active && parse(user.flags?.world?.[REPLY])?.run === run), 600000, 300);
      if (!player) {
        say("");
        say("Il giocatore non si e' collegato: prove col giocatore non eseguite.");
        summary.push({ name: "P Prove col giocatore", ok: false, failed: ["il giocatore non si e' collegato entro 10 minuti"] });
      } else {
        say(`Giocatore: ${player.name}, ${text(parse(player.flags.world[REPLY]).info)}`);
        await runAll(withPlayer, context, (test, step) => runPlayerTest(test, step, { run, scene, player }));
        await reset(built);
      }
    }
  } catch (error) {
    say(`ERRORE GENERALE: ${text(error)}`);
    summary.push({ name: "Sonda", ok: false, failed: [text(error).split("\n")[0]] });
  } finally {
    try {
      await restoreSettings(backup);
      if (scene) await scene.update({ [`flags.world.${STATE}`]: JSON.stringify({ run, phase: "done" }) });
    } catch (error) {
      say(`Impostazioni non ripristinate: ${text(error)}`);
      ui.notifications.error("La sonda non è riuscita a ripristinare le impostazioni: rilanciala.", { permanent: true });
    }
    captured.stop();
    globalThis.minionSondaRunning = false;
    await writeReport(captured);
  }
}

if (globalThis.game?.ready) main();
else console.warn("Sonda Minion!: apri prima il mondo di prova.");
