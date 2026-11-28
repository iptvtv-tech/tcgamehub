#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  SUDOKU CHECK — node classics/sudoku/check.mjs
//  Proves: the houses, the answer counter, full grids, and the promise "one answer, solved by logic,
//  graded honestly": for every puzzle made here (a sample at each level and two years of puzzles of the
//  day from 1 Dec 2026) — exactly one answer; the clues are symmetric; the same seed makes the same
//  puzzle; the logic solver finishes it with nothing harder than its level allows, and in strict mode
//  (every placement and every rubbed-out pencil mark compared with the answer) never makes a wrong
//  step; and it needs its level's hardest step (an Expert really needs an Expert step). Each solving
//  step is seen at work at least once. Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import { LEVELS, HOUSES, PEERS, countSolutions, fullGrid, logicSolve, grade, makePuzzle, dailyPuzzle, dailyLevel, clash, rng } from './sudoku.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();

// ── the grid ──
check(HOUSES.length === 27 && HOUSES.every((h) => new Set(h).size === 9), '27 houses of 9 squares');
check(Array.from({ length: 81 }, (_, i) => HOUSES.filter((h) => h.includes(i)).length).every((n) => n === 3), 'every square is in a row, a column and a box');
check(PEERS.every((p) => p.length === 20), 'every square has 20 peers');
{
  const full = fullGrid(rng(5));
  check(full.every((d) => d >= 1 && d <= 9) && !clash(full), 'a full grid keeps the rules');
  check(fullGrid(rng(5)).join() === full.join() && fullGrid(rng(6)).join() !== full.join(), 'the same seed makes the same grid');
  check(countSolutions(full).count === 1, 'a full grid has one answer');
  check(countSolutions(new Array(81).fill(0), 2).count === 2, 'an empty grid has many answers');
  const bad = full.slice(); bad[1] = bad[0];
  check(clash(bad) && countSolutions(bad).count === 0, 'a grid with a clash has none');
  const one = full.slice(); one[0] = 0; one[40] = 0;
  const r = logicSolve(one);
  check(r.solved && r.grid.join() === full.join() && grade(one) === 'easy', 'two gaps fill in by singles');
}

// ── puzzles: a sample at each level, then two years of puzzles of the day ──
const used = {};
let made = 0;
function proveOne(p, label, level) {
  if (!check(p, `${label}: no puzzle made`)) return;
  made++;
  const { puzzle, answer } = p;
  check(countSolutions(puzzle, 2).count === 1, `${label}: not exactly one answer`);
  check(puzzle.every((d, i) => d === 0 || d === answer[i]), `${label}: a clue disagrees with the answer`);
  check(puzzle.every((d, i) => !d === !puzzle[80 - i]), `${label}: the clues aren't symmetric`);
  const lv = LEVELS[level], givens = puzzle.filter(Boolean).length;
  check(givens >= lv.givens[0] && givens <= lv.givens[1], `${label}: ${givens} clues, outside ${lv.givens.join('–')} for ${level}`);
  try {
    const r = logicSolve(puzzle, { answer, maxRank: lv.rank === 2 ? 1 : lv.rank });
    check(r.solved && r.grid.join() === answer.join(), `${label}: logic up to ${level} doesn't finish it`);
    for (const s of r.steps) used[s.name] = (used[s.name] || 0) + 1;
    if (lv.rank >= 3) check(!logicSolve(puzzle, { maxRank: lv.rank - 1 }).solved, `${label}: it doesn't need a ${level} step`);
    check(grade(puzzle) === level, `${label}: graded ${grade(puzzle)}, not ${level}`);
  } catch (err) { check(false, `${label}: a wrong step — ${err.message}`); }
}
for (const [level, n] of [['easy', 40], ['medium', 40], ['hard', 40], ['expert', 30]]) {
  for (let s = 1; s <= n && fails.length < 15; s++) {
    const p = makePuzzle(level, 700000 + s);
    proveOne(p, `${level} seed ${700000 + s}`, level);
    if (s === 1 && p) check(makePuzzle(level, 700001)?.puzzle.join() === p.puzzle.join(), `${level}: the same seed doesn't make the same puzzle`);
  }
}
const weekSeen = new Set();
for (let d = 0; d < 730 && fails.length < 15; d++) {
  const key = new Date(Date.UTC(2026, 11, 1) + d * 86400000).toISOString().slice(0, 10), level = dailyLevel(key);
  weekSeen.add(`${new Date(`${key}T00:00:00Z`).getUTCDay()}:${level}`);
  proveOne(dailyPuzzle(key), `puzzle of the day ${key}`, level);
}
check(dailyLevel('2026-11-30') === 'easy' && dailyLevel('2026-12-02') === 'medium' && dailyLevel('2026-12-04') === 'hard' && dailyLevel('2026-12-06') === 'expert', 'Monday Easy, Wednesday Medium, Friday Hard, Sunday Expert');
check(weekSeen.size === 7, 'each weekday keeps its level');
check(dailyPuzzle('2026-12-01').puzzle.join() !== dailyPuzzle('2026-12-08').puzzle.join(), 'each day has its own puzzle');
for (const name of ['single', 'hidden single', 'pointing', 'pairs and triples', 'X-Wing', 'XY-Wing']) check(used[name] > 0, `the ${name} step was never needed — is it working?`);

if (fails.length) { console.log(`✗ sudoku: ${fails.length} problem(s)`); for (const x of fails.slice(0, 15)) console.log(`    ${x}`); process.exit(1); }
console.log(`✓ sudoku — ${made} puzzles (a sample at each level + 730 puzzles of the day): one answer each, solved by logic with no wrong step, graded to their level; steps used ${Object.entries(used).map(([k, v]) => `${k} ${v}`).join(', ')} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
