// node games/vine-swing/test.mjs
// Plays the real Vine Swing headless (tools/lib/headless.mjs) and proves:
//   1 · levels can be finished after a real mistake (the benchmark's bot lets go into the river,
//       then plays on) with the game's rules holding at every step; a splash costs one life and
//       puts the gibbon back on the last vine it held
//   2 · after a start or a fall the vine holds itself, and a button still held from before counts:
//       letting it go flies (it used to need a fresh press, so the gibbon hung there for good)
//   3 · held on, every swing settles at the AMP height (a fast catch settles back down)
//   4 · without the button held a flight never catches a vine
//   5 · FRUIT SWING (bonus): the river costs nothing, and it ends on its 20 s timer
//   6 · the same seed builds the same canopy (Daily Challenge)
import { loadGame, reporter, STEP } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { AMP, RIVER } from './world.js';

const G = await loadGame('vine-swing');
const B = (await import('./bench.mjs')).default;
const t = reporter('vine-swing');

// ── 1 · finishable after a real mistake ──
let runs = 0;
for (let level = 1; level <= 19; level++) {
  if (level % 5 === 0) continue;
  for (let seed = 1; seed <= 3; seed++) {
    const r = botPlay(G, B, { level, seed });
    runs++;
    t.check(r.cleared, `level ${level} seed ${seed}: ${why(r)}`);
    t.check(r.mistakeMade, `level ${level} seed ${seed}: the mistake never happened`);
  }
}

// ── 2 · a held button after a fall lets go when released ──
{
  const s = G.start({ seed: 3, level: 2 }), g = s.game;
  s.hold(['action']); s.run(1);
  s.hold([]); s.run(0.05);                              // let go on a small swing: into the river
  t.check(!!g.fly, 'letting go did not fly');
  s.hold(['action']);                                   // ...and keep holding through the fall
  s.run(6, (sh) => sh.livesLost > 0 && sh.state === 'playing');
  t.check(s.livesLost === 1, `the fall cost ${s.livesLost} lives (wanted 1)`);
  t.check(!!g.swing && g.swing.vine === g.lastVine, 'not back on the last vine after the fall');
  s.run(0.5);
  t.check(!g.ready, 'still holding itself with the button held down');
  s.hold([]); s.run(0.05);
  t.check(!!g.fly, 'letting go of a button held through the fall did not fly');
  // and with nothing pressed the vine holds itself
  const s2 = G.start({ seed: 4, level: 1 });
  s2.run(5);
  t.check(!!s2.game.swing && !s2.game.fly, 'the gibbon let go at the start of a level before any press');
}

// ── 3 · swings settle at AMP ──
{
  const s = G.start({ seed: 9, level: 6 }), g = s.game;
  s.hold(['action']); s.run(8);
  let top = 0; s.run(4, () => { top = Math.max(top, Math.abs(g.swing.th)); return false; });
  t.check(Math.abs(top - AMP) < 0.06, `the settled swing reaches ${top.toFixed(3)} rad (AMP ${AMP})`);
  g.swing.om *= 2.2;                                    // a very fast catch
  s.run(10);
  top = 0; s.run(4, () => { top = Math.max(top, Math.abs(g.swing.th)); return false; });
  t.check(Math.abs(top - AMP) < 0.08, `after a fast catch the swing settles at ${top.toFixed(3)} rad`);
}

// ── 4 · no catch without the button ──
{
  let caught = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const s = G.start({ seed, level: 3 }), g = s.game;
    s.hold(['action']); s.run(4);
    s.hold([]);
    s.run(4, () => { if (g.swing && g.swing.vine.i > 0) caught++; return s.state !== 'playing'; });
  }
  t.check(caught === 0, `${caught} flights caught a vine with the button up`);
}

// ── 5 · the bonus round ──
{
  const s = G.start({ seed: 2, level: 5, unlimited: false }), g = s.game;
  t.check(s.bonus, 'level 5 is not a bonus round');
  for (let k = 0; k < 6; k++) { s.hold(['action']); s.run(1.3); s.hold([]); s.run(1.2); }
  t.check(s.livesLost === 0, `the fruit swing cost ${s.livesLost} lives`);
  s.hold(['action']);
  s.run(25, (sh) => sh.cleared > 0);
  t.check(s.cleared === 1, 'the fruit swing did not end on its timer');
}

// ── 6 · seeded ──
{
  const a = G.start({ seed: 77, level: 8 }).game, b = G.start({ seed: 77, level: 8 }).game;
  t.check(JSON.stringify(a.vines) === JSON.stringify(b.vines) && JSON.stringify(a.goal) === JSON.stringify(b.goal), 'the same seed built two different canopies');
  t.check(a.vines.every((v) => v.y + v.L < RIVER), 'a vine hangs into the river');
}

t.done(`${runs} levels finished after a real mistake; the held button, the swing height, catching, the fruit swing and the seed all check out`);
