// node games/neon-snake/test.mjs [--levels 30] [--seeds 3000]
// Regression test (29 Oct 2026 review): food must only appear where the snake can get to it.
// The reachability search treated portal squares as floor, but moving into a portal comes out of
// the other one, so a pocket whose only way in was a portal square counted as reachable. Builds
// thousands of real boards (tools/lib/headless.mjs), spawns food on each, and checks every piece
// with an independent search that moves exactly the way the game's step() does.
// Also pins the eased snake (difficulty standard, 7 Dec 2026): it speeds up 5% a level to at most
// 2.5 × (0.066 s a step at the fastest; was 7%, 3 ×, 0.055 s), and the blocks come in at most 10
// clusters, one more a level from level 3 (was up to 14, two more a level).
import { loadGame, reporter } from '../../tools/lib/headless.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', 30), SEEDS = arg('--seeds', 3000);
const NS = await loadGame('neon-snake');
const t = reporter('neon-snake');

// where can the head get to? state = cell; a move into a portal exits the other one, one step on
function reach(g, COLS, ROWS) {
  const ok = (x, y) => (g.solid ? (x < 0 || y < 0 || x >= COLS || y >= ROWS ? null : [x, y]) : [(x + COLS) % COLS, (y + ROWS) % ROWS]);
  const P = g.portals, isP = (c) => P && P.some((p) => p.x === c[0] && p.y === c[1]);
  const h = g.snake[0], seen = new Set([`${h.x},${h.y}`]), q = [[h.x, h.y]];
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let c = ok(x + dx, y + dy);
      if (c && isP(c)) { const o = P[0].x === c[0] && P[0].y === c[1] ? P[1] : P[0]; c = ok(o.x + dx, o.y + dy); }
      if (!c || isP(c) || g.obstacles.has(c[1] * COLS + c[0]) || seen.has(`${c[0]},${c[1]}`)) continue;
      seen.add(`${c[0]},${c[1]}`); q.push(c);
    }
  }
  return seen;
}

let boards = 0, foods = 0;
for (let level = 1; level <= LEVELS; level++) {
  if (level % 5 === 0) continue;
  let bad = 0;
  for (let seed = 1; seed <= SEEDS && bad < 2; seed++) {
    const s = NS.start({ seed: seed * 389 + level, level }), g = s.game;
    const COLS = 20, ROWS = 20;                           // games/neon-snake/game.js board
    boards++;
    for (let k = 0; k < 6; k++) g.spawnFood();
    const R = reach(g, COLS, ROWS);
    // the game's own map of reachable squares must agree on every free square (a pocket behind
    // a portal used to count as reachable, so food could spawn there)
    const mine = g.reachableCells();
    const isP = (x, y) => g.portals && g.portals.some((p) => p.x === x && p.y === y);
    let wrong = null;
    for (let y = 0; y < ROWS && !wrong; y++) for (let x = 0; x < COLS; x++) {
      if (g.obstacles.has(y * COLS + x) || isP(x, y)) continue;
      if (!!mine[y * COLS + x] !== R.has(`${x},${y}`)) { wrong = [x, y, !!mine[y * COLS + x]]; break; }
    }
    if (wrong) { t.fail(`level ${level} seed ${seed}: square ${wrong[0]},${wrong[1]} is ${wrong[2] ? 'counted reachable but isn\'t' : 'reachable but not counted'}`); bad++; continue; }
    for (const f of g.foods) {
      foods++;
      if (g.obstacles.has(f.y * COLS + f.x)) { t.fail(`level ${level} seed ${seed}: food on a wall at ${f.x},${f.y}`); bad++; break; }
      if (!R.has(`${f.x},${f.y}`)) { t.fail(`level ${level} seed ${seed}: food at ${f.x},${f.y} can't be reached${g.portals ? ' (portals on this level)' : ''}`); bad++; break; }
    }
  }
}
// Dead ends (found by the benchmark, 30 Oct 2026): on solid-wall levels fruit must never sit in a
// one-square-wide dead end, where the snake can't turn round. Independent check: a square is in a
// dead end when peeling off squares with one open neighbour, again and again, removes it.
function deadSquares(g) {
  const open = (x, y) => x >= 0 && y >= 0 && x < 20 && y < 20 && !g.obstacles.has(y * 20 + x);
  const gone = new Set(); let changed = true;
  while (changed) {
    changed = false;
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
      if (!open(x, y) || gone.has(`${x},${y}`)) continue;
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => open(x + a, y + b) && !gone.has(`${x + a},${y + b}`)).length;
      if (n <= 1) { gone.add(`${x},${y}`); changed = true; }
    }
  }
  return gone;
}
let solidBoards = 0, deadFood = 0, withDeadEnds = 0;
for (let level = 4; level <= LEVELS; level++) {
  if (level % 5 === 0) continue;
  for (let seed = 1; seed <= Math.ceil(SEEDS / 4); seed++) {
    const s = NS.start({ seed: seed * 613 + level, level }), g = s.game;
    if (!g.solid) continue;
    solidBoards++;
    const gone = deadSquares(g); if (gone.size) withDeadEnds++;
    for (let k = 0; k < 12; k++) { g.foods = []; g.spawnFood(); const f = g.foods[0]; if (gone.has(`${f.x},${f.y}`) && deadFood++ < 3) t.fail(`level ${level} seed ${seed}: fruit at ${f.x},${f.y} is in a dead end — eating it means a certain crash`); }
  }
}
for (const level of [3, 7, 13, 30]) {
  const g = NS.start({ seed: 1, level, unlimited: true }).game;
  if (g.bonus) continue;
  const want = Math.max(0.066, 0.165 / Math.min(2.5, 1.05 ** (level - 1)));
  t.check(Math.abs(g.stepTime - want) < 1e-9, `level ${level}: a step takes ${g.stepTime.toFixed(4)} s, not ${want.toFixed(4)}`);
  t.check(g.obstacles.size <= 3 * Math.min(10, 2 + (level - 3)), `level ${level}: ${g.obstacles.size} blocks (at most 3 in each of ${Math.min(10, 2 + (level - 3))} clusters)`);
}
t.done(`${boards} boards: reachable squares worked out right, ${foods} food spawns all reachable; ${solidBoards} solid-wall boards (${withDeadEnds} with dead ends), no fruit in a dead end`);
