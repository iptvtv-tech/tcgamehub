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
// Difficulty standard (9 Dec 2026): the floor rises faster all the way: 15 s on level 1, 0.75 s
// quicker a level to 8 s by level 10 and 5.9 s from level 14 (it used to stop at 8 s on level 13,
// so levels 14-20 were no harder than 9-13), never slower than the level before; and the 6th
// crystal colour comes in on level 7 (was 9).
let prev = Infinity;
for (let level = 1; level <= 20; level++) {
  const g = G.start({ seed: 1, level }).game;
  if (g.bonus) continue;
  const want = Math.max(5.9, 15 - (level - 1) * 0.75);
  t.check(Math.abs(g.pushEvery - want) < 1e-9, `level ${level}: the floor rises every ${g.pushEvery} s (want ${want.toFixed(2)})`);
  t.check(g.pushEvery <= prev + 1e-9, `level ${level}: the floor rises more slowly (${g.pushEvery} s) than on an earlier level (${prev} s)`);
  t.check(g.nColors === (level >= 7 ? 6 : level >= 4 ? 5 : 4), `level ${level}: ${g.nColors} crystal colours (want ${level >= 7 ? 6 : level >= 4 ? 5 : 4})`);
  prev = g.pushEvery;
}
t.check(G.start({ seed: 1, level: 14 }).game.pushEvery === 5.9 && Math.abs(G.start({ seed: 1, level: 11 }).game.pushEvery - 7.5) < 1e-9, 'the floor should rise every 7.5 s on level 11 and 5.9 s on level 14');
t.done(`${boards} fresh boards, none with a ready-made group; the floor speeds up to the last level; 6 colours from level 7`);
