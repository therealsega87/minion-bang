// Minion! - Sonda 4, parte del GIOCATORE. Uso nella console del giocatore:
//   import("/modules/minion-bang/sonda-4-giocatore.js?" + Date.now())
// Aspetta le istruzioni della sonda del GM, attacca, risponde alle finestre dell'overkill e rimanda quello che vede.
import { WORLD, captureConsole, parse, recentLogs, text, until, wait } from "./sonda-3-comune.js";
import { MB, OVERKILL, REPLY, STATE, closeWindows, confirmOverkill, problemText, readScreen, strike, windowWith } from "./sonda-4-comune.js";

const stateOf = scene => parse(scene?.flags?.world?.[STATE]);
const testScene = () => game.scenes.find(scene => ["waiting", "ready"].includes(stateOf(scene)?.phase)) ?? null;
const reply = data => game.user.update({ [`flags.world.${REPLY}`]: JSON.stringify(data) });

async function play(state, scene, getRecentLogs, captured) {
  const startedAt = new Date().toISOString();
  const firstError = captured.entries.length;
  const out = { run: state.run, step: state.step, problem: null, attack: null, window: null };
  await until(() => game.settings.get(MB, "minionRules") === state.rules, 5000);
  await closeWindows();
  try {
    // La finestra puo' aprirsi mentre l'attacco e' ancora in corso: le due cose vanno insieme.
    const watching = state.expectWindow ? confirmOverkill(25000) : null;
    if (state.action === "attack") out.attack = await strike(scene.tokens.get(state.casterToken).actor.items.get(state.item), scene.tokens.get(state.target));
    else await reply({ run: state.run, step: state.step, watching: true });
    if (watching) out.window = await watching;
    else {
      await wait(3000);
      out.window = windowWith(OVERKILL) ? "aperta ma non prevista" : null;
    }
  } catch (error) {
    out.problem = problemText(error);
  }
  await wait(2000);
  Object.assign(out, readScreen(scene));
  out.logs = getRecentLogs().filter(entry => entry.time >= startedAt).map(entry => `[${entry.level}] ${entry.text}`.slice(0, 600)).slice(-30);
  out.errors = captured.entries.slice(firstError).map(entry => entry.slice(0, 600)).slice(0, 10);
  out.done = true;
  return out;
}

async function main() {
  if (game.user.isGM) return ui.notifications.error("Questa sonda va lanciata dal giocatore, non dal GM.");
  if (game.world.id !== WORLD) return ui.notifications.error(`La sonda funziona solo nel mondo "${WORLD}".`);
  if (globalThis.minionSondaRunning) return ui.notifications.warn("La sonda è già in corso.");
  globalThis.minionSondaRunning = true;
  const captured = captureConsole();
  try {
    const getRecentLogs = await recentLogs();
    ui.notifications.info("Sonda del giocatore pronta: aspetto che quella del GM finisca la sua parte.", { permanent: true });
    const scene = await until(testScene, 900000, 500);
    if (!scene) throw new Error("La sonda del GM non e' arrivata alla parte del giocatore entro 15 minuti");
    const { run } = stateOf(scene);
    if (canvas.scene?.id !== scene.id) await scene.view();
    const drawn = await until(() => canvas.ready && canvas.scene?.id === scene.id && scene.tokens.size >= 9 && scene.tokens.contents.every(token => token.object), 30000);
    if (!drawn) throw new Error("La scena di prova non si e' caricata");
    await reply({ run, step: 0, info: { minion: game.modules.get(MB)?.version, role: game.user.role } });
    ui.notifications.info("Sonda del giocatore collegata al GM. Non toccare nulla.");

    let last = 0;
    for (;;) {
      const state = await until(() => {
        const now = stateOf(game.scenes.get(scene.id));
        if (!now || now.run !== run || now.phase === "done") return { stop: true };
        return now.phase === "ready" && now.step > last ? now : null;
      }, 180000, 200);
      if (!state || state.stop) break;
      last = state.step;
      await reply(await play(state, game.scenes.get(scene.id), getRecentLogs, captured));
    }
    ui.notifications.info("Sonda del giocatore finita. Il risultato e' sul client del GM.", { permanent: true });
  } catch (error) {
    ui.notifications.error(`Sonda del giocatore interrotta: ${text(error).split("\n")[0]}`, { permanent: true });
    throw error;
  } finally {
    captured.stop();
    globalThis.minionSondaRunning = false;
  }
}

if (globalThis.game?.ready) main();
else console.warn("Sonda Minion!: entra prima nel mondo di prova.");
