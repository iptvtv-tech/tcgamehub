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

// Difficulty standard (9 Dec 2026): the rivals get faster every race. Race 1 as before (their top
// speed scaled by 0.78), then +0.02 a race to 0.96 on race 10 and after (the quickest then drives at
// about 95% of your top speed); on the black-ice races (9, 14, 19) they are 5% slower, like you.
const ease = (l) => (0.78 + (Math.min(10, l) - 1) * 0.02) * (l >= 9 && l % 5 === 4 ? 0.95 : 1);
for (let level = 1; level <= 20; level++) {
  const g = G.start({ seed: 1, level }).game;
  if (g.bonus) continue;
  const fastest = Math.max(...g.rivals.map((rv) => rv.vmax)) / g.maxV;
  const want = ease(level) * (level % 5 === 0 ? Math.min(1.02, 0.91 + 0.013 * (level / 5 - 1)) : 0.91 + Math.min(0.08, (level - 1) * 0.01));
  t.check(Math.abs(fastest - want) < 1e-9, `race ${level}: the quickest rival's top speed is ${fastest.toFixed(4)} of yours (want ${want.toFixed(4)})`);
}
{
  const r1 = G.start({ seed: 1, level: 1 }).game, r12 = G.start({ seed: 1, level: 12 }).game;
  t.check(Math.abs(Math.max(...r1.rivals.map((rv) => rv.vmax)) / r1.maxV - 0.78 * 0.91) < 1e-9, 'race 1: the rivals should be as quick as before (0.78 × 0.91 of your top speed at most)');
  t.check(Math.abs(Math.max(...r12.rivals.map((rv) => rv.vmax)) / r12.maxV - 0.96 * 0.99) < 1e-9, 'race 12: the quickest rival should drive at 0.96 × 0.99 of your top speed');
}
t.done('the title screen runs after a game over at every boss; the same seed gives the same race, whatever Math.random says; the rivals get faster every race');
