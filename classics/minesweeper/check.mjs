#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  MINESWEEPER CHECK — node classics/minesweeper/check.mjs
//  Proves: the levels, the mines (right count, never on or next to the start square, the same board
//  from the same seed), the numbers, playing (an area opens around a 0, a mine loses, flags block,
//  tapping a number with its flags placed opens the rest), and the promise "never a guess":
//    • every deduction the solver makes, on 300 Beginner and 40 Intermediate boards, is tried against
//      EVERY layout of mines that fits what the player can see (and the mine count) — a square it calls
//      safe is safe in all of them, a mine is a mine in all of them;
//    • a true 50/50 is refused;
//    • every deal of the day for two years (from 1 Dec 2026) is made and cleared by logic, and playing
//      the solver's deductions with the game's own moves wins it.
//  Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import { LEVELS, layMines, numbers, neighbours, newPlay, open, toggleFlag, chord, flagsLeft, solve, makeBoard, dailyBoard, rng } from './mines.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const board = (w, h, mines, start) => { const mine = new Uint8Array(w * h); mines.forEach((i) => { mine[i] = 1; }); return { w, h, m: mines.length, mine, start }; };

// ── levels, mines, numbers ──
check(LEVELS.beginner.w * LEVELS.beginner.h === 81 && LEVELS.beginner.m === 10 && LEVELS.intermediate.m === 40 && LEVELS.expert.w === 30 && LEVELS.expert.h === 16 && LEVELS.expert.m === 99, 'the three classic levels');
for (const lv of Object.values(LEVELS)) {
  const r = rng(42), b = layMines(lv, lv.w + 1, r), nb = neighbours(lv.w, lv.h);
  check(b.mine.reduce((a, x) => a + x, 0) === lv.m, `${lv.id}: ${lv.m} mines laid`);
  check(!b.mine[b.start] && nb[b.start].every((j) => !b.mine[j]), `${lv.id}: no mine on or next to the start square`);
  check(layMines(lv, lv.w + 1, rng(42)).mine.join() === b.mine.join(), `${lv.id}: the same seed lays the same mines`);
}
{
  const b = board(3, 3, [0, 8], 4), n = numbers(b);
  check(n.join() === '-1,1,0,1,2,1,0,1,-1', `numbers count the mines around (got ${n.join()})`);
  check(neighbours(3, 3)[4].length === 8 && neighbours(3, 3)[0].length === 3, 'a middle square has 8 neighbours, a corner 3');
}
// ── playing ──
{
  const b = board(5, 5, [24], 0), s = newPlay(b);
  const got = open(s, 0);
  check(got.length === 24 && s.won, 'a 0 opens the area around it — here the whole board but the mine, which wins');
  const s2 = newPlay(board(5, 5, [24, 23], 0));
  check(toggleFlag(s2, 24) && open(s2, 24).length === 0 && !s2.lost, 'a flagged square can\'t be opened');
  check(flagsLeft(s2) === 1, 'the mine counter counts flags down');
  open(s2, 18);
  check(s2.open[18] && !s2.lost, 'a number opens just itself');
  check(chord(s2, 18).length === 0, 'tapping a number without all its flags does nothing');
  toggleFlag(s2, 23); const c = chord(s2, 18);
  check(c.length > 0 && !s2.lost && s2.won, 'tapping a number with its flags placed opens the rest');
  const s3 = newPlay(board(5, 5, [24], 0)); open(s3, 24);
  check(s3.lost && open(s3, 0).length === 0, 'opening a mine loses, and nothing opens after');
}
// ── the solver ──
{
  const b = board(6, 2, [5], 0);                    // two squares at the end touch the same two 1s: a coin toss
  check(!solve(b).solved, 'a true 50/50 is refused');
  check(solve(board(5, 1, [4], 0)).solved, 'a board logic can finish is cleared');
}

// Every layout of mines on the hidden squares that fits what the player can see. Is there one where
// square `cell` is `value` (1 mine, 0 safe)?
function possible(b, know, cell, value) {
  const { w, h, m } = b, N = w * h, nb = neighbours(w, h), num = numbers(b);
  const cons = [];
  for (let i = 0; i < N; i++) {
    if (!know.open[i] || num[i] <= 0) continue;
    const cells = []; let left = num[i];
    for (const j of nb[i]) { if (know.mine[j]) left--; else if (!know.open[j]) cells.push(j); }
    if (cells.length) cons.push({ cells, left });
  }
  const front = [...new Set(cons.flatMap((c) => c.cells))];
  const hidden = []; for (let i = 0; i < N; i++) if (!know.open[i] && !know.mine[i]) hidden.push(i);
  const others = hidden.length - front.length, remaining = m - know.mine.reduce((a, x) => a + x, 0);
  const idx = new Map(front.map((c, k) => [c, k])), val = new Int8Array(front.length).fill(-1);
  const consOf = front.map(() => []); cons.forEach((c, k) => c.cells.forEach((j) => consOf[idx.get(j)].push(k)));
  const ok = (k) => consOf[k].every((ci) => {
    const c = cons[ci]; let mines = 0, open = 0;
    for (const j of c.cells) { const v = val[idx.get(j)]; if (v === 1) mines++; else if (v === -1) open++; }
    return mines <= c.left && mines + open >= c.left;
  });
  const inFront = idx.has(cell);
  if (inFront) val[idx.get(cell)] = value;
  if (inFront && !ok(idx.get(cell))) return false;
  const order = front.map((_, k) => k).filter((k) => !(inFront && k === idx.get(cell)));
  const go = (p, f) => {
    if (p === order.length) {
      const rest = remaining - f;
      if (inFront) return rest >= 0 && rest <= others;
      return value === 1 ? rest >= 1 && rest <= others : rest >= 0 && rest <= others - 1;
    }
    const k = order[p];
    for (const v of [0, 1]) { val[k] = v; if (ok(k) && go(p + 1, f + v)) { val[k] = -1; return true; } }
    val[k] = -1; return false;
  };
  return go(0, inFront ? value : 0);
}
let rounds = 0, deductions = 0;
for (const [lv, n] of [[LEVELS.beginner, 300], [LEVELS.intermediate, 40]]) {
  for (let s = 1; s <= n && fails.length < 15; s++) {
    const b = makeBoard(lv, 900000 + s);
    if (!check(b, `${lv.id} seed ${900000 + s}: no board made`)) continue;
    const r = solve(b, { onRound: (k) => {
      rounds++;
      for (const c of k.safe) { deductions++; check(!possible(b, k, c, 1), `${lv.id} seed ${b.seed}: square ${c} was called safe, but a mine fits there`); }
      for (const c of k.mines) { deductions++; check(!possible(b, k, c, 0), `${lv.id} seed ${b.seed}: square ${c} was called a mine, but it could be safe`); }
    } });
    check(r.solved && r.sound, `${lv.id} seed ${b.seed}: not cleared by logic`);
  }
}
// ── two years of deals of the day, played with the game's own moves ──
let days = 0, maxTries = 0;
for (let d = 0; d < 730 && fails.length < 15; d++) {
  const key = new Date(Date.UTC(2026, 11, 1) + d * 86400000).toISOString().slice(0, 10);
  const b = dailyBoard(key);
  if (!check(b && b.w === 16 && b.h === 16 && b.m === 40, `${key}: no Intermediate board made`)) continue;
  maxTries = Math.max(maxTries, b.tries);
  const s = newPlay(b);
  open(s, b.start);
  const r = solve(b, { onRound: (k) => { k.mines.forEach((c) => { if (!s.flag[c]) toggleFlag(s, c); }); k.safe.forEach((c) => open(s, c)); } });
  check(r.solved && s.won && !s.lost, `${key}: the deal of the day isn't won by logic with the game's moves`);
  check(dailyBoard(key).mine.join() === b.mine.join() && dailyBoard(key).start === b.start, `${key}: the deal of the day isn't the same twice`);
  days++;
}
check(dailyBoard('2026-12-01').mine.join() !== dailyBoard('2026-12-02').mine.join(), 'each day has its own board');
// Expert boards come out quickly enough to make on the page
{ const a = Date.now(); for (let s = 1; s <= 20; s++) check(makeBoard(LEVELS.expert, 4242 + s), `expert seed ${4242 + s}: no board made`); check(Date.now() - a < 4000, `20 Expert boards took ${Date.now() - a} ms`); }

if (fails.length) { console.log(`✗ minesweeper: ${fails.length} problem(s)`); for (const x of fails.slice(0, 15)) console.log(`    ${x}`); process.exit(1); }
console.log(`✓ minesweeper — the rules hold; ${deductions} solver deductions in ${rounds} rounds proven against every possible layout; ${days} deals of the day cleared by logic (most tries ${maxTries}) (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
