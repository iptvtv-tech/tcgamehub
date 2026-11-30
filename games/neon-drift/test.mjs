// node games/neon-drift/test.mjs
// Regression test (found by the benchmark, 30 Oct 2026): the title screen's attract race follows
// the third rival, but a boss race (levels 5, 10, 15, 20) has only one. Losing your last life at a
// boss and pressing Menu threw an error every frame (the backdrop froze, the console filled up).
// Plays the real game headless (tools/lib/headless.mjs).
import { loadGame, reporter } from '../../tools/lib/headless.mjs';
import { botPlay } from '../../tools/lib/bot-play.mjs';
import B from './bench.mjs';

const G = await loadGame('neon-drift');
const t = reporter('neon-drift');
for (const boss of [5, 10, 15, 20]) {
  const s = G.start({ seed: boss, level: boss - 1 }), g = s.game;
  g.startLevel(boss, false);                       // the run reaches the boss
  s.state = 'over'; g.idle(1 / 60);                // game over there…
  s.state = 'title';                               // …and the player taps Menu
  let err = null;
  try { for (let i = 0; i < 120; i++) g.idle(1 / 60); } catch (e) { err = e; }
  t.check(!err, `level ${boss} boss: the title screen after a game over throws "${err?.message}"`);
  try { G.start({ seed: 1, level: boss }); } catch (e) { t.fail(`starting straight at the level ${boss} boss throws "${e.message}"`); }
}

// Regression test (found by the benchmark, 30 Nov 2026): the rivals decided whether to boost out
// of a bend with Math.random instead of the seeded dice, so the same Daily Challenge race went
// differently for different players, and the expert bot once failed level 7 on GitHub. The same
// seed must give the same race whatever Math.random says (it may only move smoke and sparks).

const realRandom = Math.random;
function race(level, seed, value) {
  Math.random = () => value;
  try {
    const trace = [];
    let n = 0;
    const r = botPlay(G, B, { level, seed, mistake: false, limit: 45, each(g) {
      if (++n % 120 === 0) trace.push(g.rivals.map((rv) => `${rv.d.toFixed(2)}/${rv.v.toFixed(2)}/${rv.boostT.toFixed(3)}`).join(' ') + ` | ${g.p.prog.toFixed(2)}`);
      return null;
    } });
    return trace.join('\n') + `\ncleared ${r.cleared} after ${r.secs.toFixed(2)} s`;
  } finally { Math.random = realRandom; }
}
for (const level of [2, 7, 10, 12, 19]) {            // races only: 3, 8, 13 and 18 are coin rushes
  for (const seed of [1, 2]) {
    const low = race(level, seed, 0), high = race(level, seed, 0.9999);
    const lines = [low.split('\n'), high.split('\n')];
    const at = lines[0].findIndex((l, i) => l !== lines[1][i]);
    t.check(low === high, `level ${level} seed ${seed}: the race changes with Math.random (first difference after ${at + 1} s)`);
  }
}
t.done('the title screen runs after a game over at every boss; the same seed gives the same race, whatever Math.random says');
