// Minion! - Sonda 3, parte del GIOCATORE. Uso nella console del giocatore:
//   import("/modules/minion-bang/sonda-3-giocatore.js?" + Date.now())
// Aspetta le istruzioni della sonda del GM, lancia gli incantesimi e rimanda i risultati al GM.
import { MB, NAMES, REPLY, STATE, WORLD, captureConsole, docOf, groupsFromLogs, namesOf, parse, recentLogs, text, until, wait, withTimeout } from "./sonda-3-comune.js";

const stateOf = scene => parse(scene?.flags?.world?.[STATE]);
const testScene = () => game.scenes.find(scene => ["waiting", "ready"].includes(stateOf(scene)?.phase)) ?? null;
const reply = data => game.user.update({ [`flags.world.${REPLY}`]: JSON.stringify(data) });

async function cast(state, scene, getRecentLogs, captured) {
  const caster = scene.tokens.get(state.casterToken);
  const item = caster?.actor?.items.get(state.item);
  if (!item) throw new Error("Non trovo l'incantesimo di prova sul personaggio");
  const targets = state.targets.map(id => scene.tokens.get(id));
  await until(() => game.settings.get(MB, "groupSavesMode") === state.mode, 5000);

  const localRolls = [];
  const rollHook = Hooks.on("dnd5e.rollSavingThrow", (rolls, data) => localRolls.push(data?.subject?.token?.name ?? data?.subject?.name ?? "?"));
  const startedAt = new Date().toISOString();
  const firstError = captured.entries.length;
  const midiOptions = { configureDialog: false };
  if (!state.manual) Object.assign(midiOptions, { targetsToUse: new Set(targets), ignoreUserTargets: true });
  else canvas.tokens.setTargets([]);

  let workflow = null;
  let problem = null;
  try {
    workflow = await withTimeout(MidiQOL.completeItemUse(item,
      { consume: false, create: { measuredTemplate: state.manual }, concentration: { begin: false }, midiOptions },
      { configure: false }, {}), state.manual ? 95000 : 60000, item.name);
    if (!workflow) problem = new Error(state.manual ? "Area non piazzata, oppure lancio non completato" : "Midi-QOL non ha completato il lancio");
  } catch (error) {
    problem = error;
  }
  await wait(500);
  Hooks.off("dnd5e.rollSavingThrow", rollHook);

  const logs = getRecentLogs().filter(entry => entry.time >= startedAt);
  const saved = namesOf(workflow?.saves);
  const targeted = Array.from(workflow?.targets?.documents ?? workflow?.targets ?? []).map(docOf).filter(token => NAMES.includes(token?.name));
  return {
    run: state.run, step: state.step, problem: problem ? text(problem).slice(0, 600) : null, damage: workflow?.damageTotal ?? null,
    hits: namesOf(workflow?.hitTargets), localRolls, groups: groupsFromLogs(logs),
    rows: targeted.map(token => {
      const roll = workflow.targetSaveDetails?.[token.uuid]?.saveRoll;
      return { name: token.name, total: roll?.total ?? null, detail: roll?.result ?? null, own: [undefined, null, token.uuid].includes(roll?.options?.["midi-qol"]?.targetUuid), saved: saved.includes(token.name) };
    }),
    logs: logs.map(entry => `[${entry.level}] ${entry.text}`.slice(0, 900)).slice(-40),
    errors: captured.entries.slice(firstError).map(entry => entry.slice(0, 700)).slice(0, 10)
  };
}

async function main() {
  if (game.user.isGM) return ui.notifications.error("Questa sonda va lanciata dal giocatore, non dal GM.");
  if (game.world.id !== WORLD) return ui.notifications.error(`La sonda funziona solo nel mondo "${WORLD}".`);
  if (globalThis.minionSondaRunning) return ui.notifications.warn("La sonda è già in corso.");
  globalThis.minionSondaRunning = true;
  const captured = captureConsole();
  try {
    const getRecentLogs = await recentLogs();
    ui.notifications.info("Sonda del giocatore pronta: aspetto quella del GM.");
    const scene = await until(testScene, 300000, 500);
    if (!scene) return ui.notifications.error("Non ho trovato la sonda del GM. Avviala e poi rilancia questa.", { permanent: true });
    const { run } = stateOf(scene);
    if (canvas.scene?.id !== scene.id) await scene.view();
    const drawn = await until(() => canvas.ready && canvas.scene?.id === scene.id && scene.tokens.size >= 9 && scene.tokens.contents.every(token => token.object), 30000);
    if (!drawn) throw new Error("La scena di prova non si è caricata");

    await reply({
      run, step: 0, hello: true,
      info: {
        minion: game.modules.get(MB)?.version, midi: game.modules.get("midi-qol")?.version,
        hooked: MidiQOL.Workflow?.prototype?.queueTargetSaveRoll?.minionBangWrapped === true,
        midiSaves: MidiQOL.configSettings()?.autoCheckSaves, role: game.user.role
      }
    });
    ui.notifications.info("Sonda del giocatore collegata al GM. Non toccare nulla finché non te lo chiedo.");

    let last = 0;
    for (;;) {
      const state = await until(() => {
        const now = stateOf(game.scenes.get(scene.id));
        if (!now || now.run !== run || now.phase === "done") return { stop: true };
        return now.phase === "ready" && now.step > last ? now : null;
      }, 180000, 200);
      if (!state || state.stop) break;
      last = state.step;
      if (state.manual) ui.notifications.warn("ORA TOCCA A TE: piazza l'area sulla mappa sopra gli 8 minion e fai clic. Hai 80 secondi.", { permanent: true });
      let result;
      try {
        result = await cast(state, game.scenes.get(scene.id), getRecentLogs, captured);
      } catch (error) {
        result = { run, step: state.step, problem: text(error).slice(0, 600), rows: [], groups: [], localRolls: [], hits: [], logs: [], errors: [] };
      }
      await reply(result);
    }
    ui.notifications.info("Sonda del giocatore finita. Il risultato è sul client del GM.", { permanent: true });
  } catch (error) {
    ui.notifications.error(`Sonda del giocatore interrotta: ${error.message}`, { permanent: true });
    throw error;
  } finally {
    captured.stop();
    globalThis.minionSondaRunning = false;
  }
}

if (globalThis.game?.ready) main();
else console.warn("Sonda Minion!: entra prima nel mondo di prova.");
