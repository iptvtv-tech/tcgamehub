#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  BLOCK DROP CHECK — node classics/block-drop/check.mjs
//  Proves the rules in drop.js: every shape has four blocks and four turns that come back round; the
//  shape order never repeats a shape three times running, never keeps one away for more than 12, and
//  is even over a long run; turning nudges off walls and the floor; full rows break away and the rows
//  above drop; the points table, chains and the clean-well bonus; the level every 10 rows; setting
//  after a rest; the game ends when a shape has no room; the same seed and moves give the same game;
//  and the drop of the day differs every day for two years. Then a bot plays whole games on many seeds
//  through the controls, with the rules checked after every shape. Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import { Drop, W, H, ROWS, HIDDEN, KINDS, SHAPES, ROW_POINTS, CHAIN_POINTS, CHAIN_CAP, CLEAN_POINTS, LINES_PER_LEVEL, LOCK_DELAY, DROUGHT, fallTime, dailySeed } from './drop.js';
import { choose, playTo } from './bot.js';
import { mulberry32 } from '../../assets/js/rng.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();

// ── the shapes ──
check(KINDS.length === 7, 'seven shapes');
for (const k of KINDS) {
  const { rots, n } = SHAPES[k];
  check(rots.length === 4 && rots.every((r) => r.length === 4), `${k}: four blocks in every turn`);
  check(rots.every((r) => r.every(([x, y]) => x >= 0 && y >= 0 && x < n && y < n)), `${k}: stays in its box`);
  const back = rots[3].map(([x, y]) => [n - 1 - y, x]);
  check(JSON.stringify(back) === JSON.stringify(rots[0]), `${k}: four turns come back round`);
  check(rots.every((r) => { const s = new Set(r.map((c) => c.join())); return [...s].every((c) => { const [x, y] = c.split(',').map(Number); return r.length === 1 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => s.has(`${x + dx},${y + dy}`)); }); }), `${k}: blocks touch`);
}
check(W === 11 && H === 18, 'the well is 11 wide and 18 deep');

// ── the shape order ──
{
  const g = new Drop(12345);
  const seq = [];
  for (let i = 0; i < 70000; i++) seq.push(g.draw());
  let triple = 0, worst = 0;
  const last = Object.fromEntries(KINDS.map((k) => [k, -1])), count = Object.fromEntries(KINDS.map((k) => [k, 0]));
  seq.forEach((k, i) => {
    if (i >= 2 && seq[i - 1] === k && seq[i - 2] === k) triple++;
    worst = Math.max(worst, i - last[k] - 1); last[k] = i; count[k]++;
  });
  check(triple === 0, `a shape came three times running ${triple} times`);
  check(worst <= DROUGHT, `a shape stayed away for ${worst} draws (${DROUGHT} at most)`);
  for (const k of KINDS) check(Math.abs(count[k] / seq.length - 1 / 7) < 0.012, `${k}: ${(100 * count[k] / seq.length).toFixed(1)}% of shapes (should be about 14.3%)`);
  const a = new Drop(99), b = new Drop(99), c = new Drop(100);
  const sa = Array.from({ length: 50 }, () => a.draw()).join(), sb = Array.from({ length: 50 }, () => b.draw()).join(), sc = Array.from({ length: 50 }, () => c.draw()).join();
  check(sa === sb && sa !== sc, 'the order comes from the seed alone');
}

// ── a well built by hand ──
const fill = (g, rows) => {   // rows from the bottom: strings of '#' and '.'
  g.grid.fill(0);
  rows.forEach((r, i) => [...r].forEach((ch, x) => { if (ch === '#') g.grid[(ROWS - 1 - i) * W + x] = 1; }));
};
const put = (g, kind, rot = 0, x) => {
  g.cur = { kind, rot, x: x ?? Math.floor((W - SHAPES[kind].n) / 2), y: 0 };
  g.lowest = 0; g.resets = 0; g.lockT = 0; g.fallT = 0;
};
{
  // four rows each missing the last column: a standing bar there clears all four
  const g = new Drop(1); g.level = 3;
  fill(g, ['##########.', '##########.', '##########.', '##########.', '#####......']);
  put(g, 'bar', 1, W - 3);   // turned once the bar stands in column 2 of its box
  check(g.cells().every(([x]) => x === W - 1), 'a standing bar fills the last column');
  const before = g.score, d = g.dropDistance();
  g.slam();
  const clear = g.events.find((e) => e.type === 'clear');
  check(clear && clear.count === 4, 'four full rows break away together');
  check(g.score - before === 2 * d + ROW_POINTS[4] * 3, `four rows at level 3 score ${ROW_POINTS[4] * 3} (+${2 * d} for the slam), got ${g.score - before}`);
  check(g.rows()[ROWS - 1].join('') === '11111000000', 'the row above drops into place');
  check(g.lines === 4 && g.cleared[4] === 1, 'four rows counted');
}
{
  // chains: two clearing shapes in a row; then the clean-well bonus
  const g = new Drop(2);
  fill(g, ['#########..', '#########..']);
  put(g, 'cube', 0, W - 2);
  const s0 = g.score; g.slam();
  const e1 = g.events.find((e) => e.type === 'clear');
  check(e1 && e1.count === 2 && e1.clean && g.cleans === 1, 'a cube clears two rows and empties the well');
  check(e1.points === ROW_POINTS[2] + CLEAN_POINTS, `two rows plus a clean well at level 1 score ${ROW_POINTS[2] + CLEAN_POINTS}, got ${e1.points}`);
  check(g.score - s0 === e1.points + 2 * (ROWS - 2), 'the slam points are added');
  g.events.length = 0;
  fill(g, ['##########.', '###........']);
  put(g, 'bar', 1, W - 3); g.slam();
  const e2 = g.events.find((e) => e.type === 'clear');
  check(e2 && e2.chain === 2 && e2.points === ROW_POINTS[1] + CHAIN_POINTS, `a second clearing shape in a row adds ${CHAIN_POINTS} (chain 2), got ${e2?.points}`);
  g.events.length = 0;
  put(g, 'cube', 0, 0); g.slam();
  check(g.chain === 0, 'a shape that clears nothing ends the chain');
  g.chain = 40; g.events.length = 0;
  fill(g, ['##########.', '###........']); put(g, 'bar', 1, W - 3); g.slam();
  const e3 = g.events.find((e) => e.type === 'clear');
  check(e3 && e3.points === ROW_POINTS[1] + CHAIN_POINTS * (CHAIN_CAP - 1), `a long chain counts up to ${CHAIN_CAP} (got ${e3?.points})`);
}
{
  // levels
  const g = new Drop(3);
  for (let i = 0; i < 12; i++) {
    fill(g, ['##########.']);
    put(g, 'bar', 1, W - 3); g.slam();
  }
  check(g.lines === 12 && g.level === 1 + Math.floor(12 / LINES_PER_LEVEL), `level ${g.level} after 12 rows`);
  check(g.events.some((e) => e.type === 'level' && e.level === 2), 'the level-up is announced');
  check(fallTime(1) === 0.8 && fallTime(2) < fallTime(1) && fallTime(20) >= 0.05 && fallTime(30) === fallTime(20), 'speeds climb to level 20 and stop');
}
{
  // turning: off the left wall, off the right wall, off the floor; a cube does not turn
  const g = new Drop(4); g.grid.fill(0);
  put(g, 'bar', 1, -2); check(g.fits(g.cur), 'a standing bar against the left wall fits');
  check(g.turn(1) && g.cells().every(([x]) => x >= 0) && g.fits(g.cur), 'a bar turned at the left wall is nudged off it');
  put(g, 'bar', 1, W - 3); check(g.turn(1) && g.cells().every(([x]) => x < W), 'a bar turned at the right wall is nudged off it');
  put(g, 'bar', 0, 3); g.cur.y = ROWS - 2;
  check(g.fits(g.cur) && g.turn(1) && g.fits(g.cur) && g.cells().every(([, y]) => y < ROWS), 'a flat bar on the floor can stand up');
  put(g, 'cube'); check(!g.turn(1), 'a cube has nothing to turn');
  fill(g, ['#.#########', '#.#########', '#.#########']);
  put(g, 'hookR', 0, 4); g.cur.y = ROWS - 5;
  check(!g.move(-9), 'no move into a wall');
}
{
  // setting: a shape rests LOCK_DELAY on the stack, a move restarts the wait, but only so often
  const g = new Drop(5); g.grid.fill(0);
  put(g, 'tee', 0, 4); g.cur.y = g.cur.y + g.dropDistance();
  const p0 = g.pieces;
  g.step(LOCK_DELAY * 0.8); check(g.pieces === p0, 'still loose before the wait is up');
  g.move(1); g.step(LOCK_DELAY * 0.8); check(g.pieces === p0, 'a move on the stack restarts the wait');
  g.step(LOCK_DELAY * 0.3); check(g.pieces === p0 + 1, 'sets once the wait is up');
  put(g, 'tee', 0, 4); g.cur.y += g.dropDistance();
  let steps = 0;
  while (g.pieces === p0 + 1 && steps < 200) { g.move(steps % 2 ? 1 : -1); g.step(LOCK_DELAY * 0.5); steps++; }
  check(steps < 40, `endless shuffling on the stack can't keep a shape loose (set after ${steps} moves)`);
  // falling: a shape falls one row per fallTime
  const f = new Drop(6); f.grid.fill(0);
  const y0 = f.cur.y; f.step(fallTime(1) * 3 + 0.001);
  check(f.cur.y === y0 + 3, `falls 3 rows in 3 × ${fallTime(1)} s (fell ${f.cur.y - y0})`);
  const s = new Drop(6); s.grid.fill(0);
  const sc = s.score; s.step(0.31, true);
  check(s.cur.y - y0 >= 9 && s.score - sc === s.cur.y - y0, 'holding ↓ falls fast, a point a row');
}
{
  // the end: no room for the next shape
  const g = new Drop(7);
  for (let y = HIDDEN; y < ROWS; y++) for (let x = 0; x < W; x++) g.grid[y * W + x] = x === 0 ? 0 : 1;
  g.grid.fill(1, 0, W * HIDDEN); g.grid[0] = 0; g.grid[W] = 0;
  g.cur = { kind: 'cube', rot: 0, x: 4, y: 0 };
  g.spawn();
  check(g.over && g.events.some((e) => e.type === 'over'), 'the game ends when a new shape has no room');
  const n = g.pieces; g.move(1); g.slam(); g.step(1);
  check(g.pieces === n, 'nothing moves after the end');
}

// ── the drop of the day ──
{
  const seen = new Set();
  const d0 = Date.parse('2026-12-01T00:00:00Z');
  for (let i = 0; i < 731; i++) seen.add(dailySeed(new Date(d0 + i * 86400000).toISOString().slice(0, 10)));
  check(seen.size === 731, 'a different drop every day for two years');
  check(dailySeed('2027-01-01') === dailySeed('2027-01-01'), 'the same drop for everyone on a day');
}

// ── whole games: a bot plays through the controls, the rules checked after every shape ──
const play = (seed, skill, maxPieces, randSeed) => {
  const g = new Drop(seed), rand = mulberry32(randSeed);
  let missed = 0, lastScore = 0;
  while (!g.over && g.pieces < maxPieces) {
    const to = choose(g, skill, rand);
    if (!to) break;
    if (!playTo(g, to)) missed++;
    g.events.length = 0;
    const rows = g.rows();
    if (!check(rows.every((r) => r.every((v) => v >= 0 && v <= 7)), `seed ${seed}: a square holds ${rows.flat().find((v) => v > 7)}`)) break;
    if (!check(rows.every((r) => r.some((v) => !v)), `seed ${seed}: a full row stayed in the well`)) break;
    if (!check(g.over || g.fits(g.cur), `seed ${seed}: the new shape overlaps the stack`)) break;
    if (!check(g.score >= lastScore, `seed ${seed}: the score went down`)) break;
    if (!check(g.level === Math.min(20, 1 + Math.floor(g.lines / LINES_PER_LEVEL)), `seed ${seed}: level ${g.level} after ${g.lines} rows`)) break;
    lastScore = g.score;
  }
  return { g, missed };
};
let expertLines = 0, casualLines = 0, missed = 0, expertEnds = 0;
const SEEDS = 12;
for (let s = 0; s < SEEDS; s++) {
  const e = play(1000 + s, 1, 1500, s);
  expertLines += e.g.lines; missed += e.missed; if (e.g.over) expertEnds++;
  const c = play(1000 + s, 0.55, 1500, 77 + s);
  casualLines += c.g.lines;
  const again = play(1000 + s, 0.55, 1500, 77 + s);
  check(again.g.score === c.g.score && again.g.pieces === c.g.pieces, `seed ${1000 + s}: the same moves don't give the same game`);
}
check(missed === 0, `the bot couldn't reach ${missed} places it chose`);
check(expertLines / SEEDS > 300, `the expert bot clears ${Math.round(expertLines / SEEDS)} rows a game (should be well over 300: the game can be played for a long time)`);
check(casualLines / SEEDS >= 5, `a casual bot clears ${Math.round(casualLines / SEEDS)} rows a game`);

if (fails.length) {
  console.log(`✗ block-drop: ${fails.length} problem(s)`);
  for (const f of fails.slice(0, 30)) console.log(`    ${f}`);
  process.exit(1);
}
console.log(`✓ block-drop — shapes, order, turning, clears, points, levels, setting and the end all hold; ${SEEDS} seeds played: expert ${Math.round(expertLines / SEEDS)} rows a game (${expertEnds} topped out in 1,500 shapes), casual ${Math.round(casualLines / SEEDS)} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
