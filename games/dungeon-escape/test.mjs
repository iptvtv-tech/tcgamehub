// node games/dungeon-escape/test.mjs
// Regression tests (found by the benchmark, 30 Oct 2026). Builds real mazes headless
// (tools/lib/headless.mjs).
//  1. A Treasure Vault chest could be placed inside a pillar (a quarter of vaults), or two chests
//     on one square: points nobody could collect.
//  2. Two spike traps side by side, each on its own rhythm, could leave no moment to cross both
//     (you need ~0.37 s in each square at full pace); with the stairs or a key behind them the
//     level could never be finished (level 4, seed 7 was one). Traps are never adjacent now.
import { loadGame, reporter } from '../../tools/lib/headless.mjs';

const G = await loadGame('dungeon-escape');
const t = reporter('dungeon-escape');

let vaults = 0;
for (let seed = 1; seed <= 200; seed++) for (const level of [5, 10, 15, 20]) {
  const g = G.start({ seed, level }).game; vaults++;
  const chests = g.items.filter((it) => it.kind === 'chest');
  t.check(chests.length === 3, `vault ${level} seed ${seed}: ${chests.length} chests, not 3`);
  for (const c of chests) t.check(g.open(Math.floor(c.x), Math.floor(c.y)), `vault ${level} seed ${seed}: a chest is inside a pillar at (${c.x}, ${c.y})`);
  t.check(new Set(chests.map((c) => `${c.x},${c.y}`)).size === chests.length, `vault ${level} seed ${seed}: two chests on one square`);
}
let mazes = 0, traps = 0;
for (let level = 3; level <= 20; level++) {
  if (level % 5 === 0) continue;
  for (let seed = 1; seed <= 100; seed++) {
    const g = G.start({ seed, level }).game; mazes++; traps += g.spikes.length;
    const pair = g.spikes.find((a) => g.spikes.some((b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1));
    t.check(!pair, `level ${level} seed ${seed}: two spike traps side by side at (${pair?.x}, ${pair?.y})`);
  }
}

// Difficulty standard (9 Dec 2026): from level 5 the ghouls speed up half as fast as before (+0.028
// squares/s a level, at most 1.6; was +0.056 to 1.92), and a used flash comes back after 10 s (was 14).
const speed = (L) => (L <= 4 ? (1.08 + L * 0.056) * (L < 4 ? 0.85 + (L - 1) * 0.05 : 1) : Math.min(1.6, 1.304 + (L - 4) * 0.028));
for (let level = 1; level <= 20; level++) {
  if (level % 5 === 0) continue;
  const s = G.start({ seed: 3, level }), g = s.game, q = g.ghouls[0];
  q.hunting = true; q.stun = 0; q.tx = Math.floor(q.x); q.ty = Math.floor(q.y); q.x = q.tx + 0.5; q.y = q.ty + 0.5;
  // the player 4 squares' walk from it (close enough to be hunted, too far to be caught this step)
  const seen = new Map([[q.tx + ',' + q.ty, 0]]), todo = [[q.tx, q.ty]];
  for (let k = 0; k < todo.length; k++) {
    const [x, y] = todo[k], d = seen.get(x + ',' + y);
    if (d === 4) { g.p.x = x + 0.5; g.p.y = y + 0.5; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g.open(x + dx, y + dy) && !seen.has((x + dx) + ',' + (y + dy))) { seen.set((x + dx) + ',' + (y + dy), d + 1); todo.push([x + dx, y + dy]); }
  }
  const x0 = q.x, y0 = q.y;
  g.update(1 / 120);
  const v = Math.hypot(q.x - x0, q.y - y0) * 120;
  t.check(Math.abs(v - speed(level)) < 1e-6, `level ${level}: a hunting ghoul runs ${v.toFixed(3)} squares/s (want ${speed(level).toFixed(3)})`);
}
t.check(Math.abs(speed(12) - 1.528) < 1e-9 && speed(20) === 1.6, 'the ghoul speeds should be 1.528 on level 12 and 1.6 at most');
// and one more ghoul every 3 levels, at most 5 (was every 2.5 levels, at most 6)
for (let level = 1; level <= 20; level++) {
  if (level % 5 === 0) continue;
  const n = G.start({ seed: 2, level }).game.ghouls.length, want = Math.min(5, level <= 2 ? 1 : 1 + Math.floor(level / 3));
  t.check(n === want, `level ${level}: ${n} ghouls (want ${want})`);
}
{
  const s = G.start({ seed: 1, level: 6 }), g = s.game;
  g.ghouls = []; g.spikes = []; g.fuel = g.fuelMax = 999; g.flashes = 1; g.flashCharge = 0;
  for (let i = 0; i < 9.9 * 120; i++) g.update(1 / 120);
  t.check(g.flashes === 1, `a used flash came back before 10 s (${g.flashes} flashes after 9.9 s)`);
  for (let i = 0; i < 0.2 * 120; i++) g.update(1 / 120);
  t.check(g.flashes === 2, `a used flash did not come back after 10 s (${g.flashes} flashes after 10.1 s)`);
}
t.done(`${vaults} vaults with every chest on open floor; ${mazes} mazes, ${traps} traps, none side by side; gentler ghouls and a quicker flash`);
