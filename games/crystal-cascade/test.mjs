// node games/crystal-cascade/test.mjs
// Regression test (found by the benchmark, 30 Oct 2026): a fresh board (a new level, or the board
// rebuilt after a lost life) sometimes started with a ready-made group of 3: the builder re-picked
// a clashing colour at random up to 8 times and could miss the one safe colour (~1 board in 350).
// Builds real boards headless (tools/lib/headless.mjs).
import { loadGame, reporter } from '../../tools/lib/headless.mjs';

const G = await loadGame('crystal-cascade');
const t = reporter('crystal-cascade');
let boards = 0, bad = 0;
for (let level = 1; level <= 20; level++) for (let seed = 1; seed <= 200; seed++) {
  const s = G.start({ seed, level }), g = s.game;
  if (g.bonus) continue;
  boards++;
  const gr = g.findGroups();
  if (gr.length && ++bad <= 5) t.fail(`level ${level} seed ${seed}: the fresh board starts with ${gr.length} ready-made group(s) of 3+`);
}
// Difficulty standard (9 Dec 2026): the floor keeps rising faster after level 13 (it stopped at
// 8 s there, so levels 14-20 were no harder than 9-13): 15 s on level 1 to 8 s on 13, then 0.3 s
// quicker a level to 5.9 s on level 20, never slower than the level before.
let prev = Infinity;
for (let level = 1; level <= 20; level++) {
  const g = G.start({ seed: 1, level }).game;
  if (g.bonus) continue;
  const want = level <= 13 ? Math.max(8, 15 - (level - 1) * 0.6) : 8 - (level - 13) * 0.3;
  t.check(Math.abs(g.pushEvery - want) < 1e-9, `level ${level}: the floor rises every ${g.pushEvery} s (want ${want.toFixed(2)})`);
  t.check(g.pushEvery <= prev + 1e-9, `level ${level}: the floor rises more slowly (${g.pushEvery} s) than on an earlier level (${prev} s)`);
  prev = g.pushEvery;
}
t.check(Math.abs(G.start({ seed: 1, level: 19 }).game.pushEvery - 6.2) < 1e-9, 'level 19: the floor should rise every 6.2 s');
t.done(`${boards} fresh boards, none with a ready-made group; the floor speeds up to the last level`);
