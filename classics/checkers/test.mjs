#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  CHECKERS ENGINE TEST — node classics/checkers/test.mjs
//  Proves the computer opponent (engine.js):
//    1 · it only ever plays legal moves (whole jump sequences when it must take), at every level, in
//        positions from random games, and says so when it has no move
//    2 · it doesn't give pieces away: medium and hard never step into a capture that a safe move avoids,
//        and with a choice of jumps hard takes the one that wins more
//    3 · it can finish a won endgame: three kings against one, hard wins against hard's best defence
//    4 · the same position, level and seed always give the same move, budgets are kept, and the time
//        cap stops a search
//    5 · the levels are in order: in short matches (both sides, fixed seeds, scored by the result or
//        by material) medium beats easy and hard beats medium
//    6 · the hint, and repetition: a side that is ahead won't walk back into a repeated position
// ─────────────────────────────────────────────────────────────
import { start, moves, play, result, clone, count } from './checkers.js';
import { think, hash, LEVELS } from './engine.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const dice = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const same = (a, b) => a && b && a.from === b.from && a.path.join() === b.path.join();
const NO_BLUNDER = () => 0.99;
/** A position from a list of pieces: [square, value] (1 man / 2 king of side 0, -1 / -2 side 1). */
const position = (pieces, turn = 0) => { const board = new Int8Array(64); for (const [i, v] of pieces) board[i] = v; return { board, turn, quiet: 0, plies: 20 }; };
const sq = (r, c) => r * 8 + c;

// ── 1 · legal moves only ──
{
  const rnd = dice(5);
  let positions = 0;
  for (let g = 0; g < 25 && positions < 120; g++) {
    const s = start();
    for (let ply = 0; ply < 70 && !result(s); ply++) {
      const legal = moves(s);
      if (ply % 5 === 2) {
        for (const level of ['easy', 'medium', 'hard']) {
          const r = think(s, { level: { ...LEVELS[level], nodes: 4000 }, rng: dice(positions * 3 + 1) });
          check(legal.some((m) => same(m, r.move)), `game ${g} ply ${ply}: ${level} played an illegal move`);
        }
        positions++;
      }
      play(s, legal[Math.floor(rnd() * legal.length)]);
    }
  }
  check(positions >= 80, `only ${positions} positions tried`);
  check(think(position([[sq(0, 1), 1], [sq(7, 0), -1]], 0), { level: 'hard' }).move === null, 'with no legal move it still played one');
}

// ── 2 · no pieces given away; the better jump ──
for (const level of ['medium', 'hard']) {
  // side 0's man on (5,2) can go to (4,1), safe, or (4,3), where the man on (3,4) jumps it
  const s = position([[sq(5, 2), 1], [sq(3, 4), -1], [sq(0, 7), -2]], 0);
  const r = think(s, { level, rng: dice(2) });
  check(r.move.path[0] === sq(4, 1), `${level} stepped into a capture (to ${r.move.path[0]})`);
}
{
  // two jumps on offer: one takes a single man, the other a double jump taking two
  const s = position([[sq(6, 1), 1], [sq(6, 5), 1], [sq(5, 2), -1], [sq(5, 6), -1], [sq(3, 6), -1], [sq(0, 1), -2]], 0);
  const r = think(s, { level: 'hard' });
  check(r.move.captures.length === 2, `hard took ${r.move.captures.length} piece(s) when a double jump was there`);
}

// ── 3 · a won endgame: three kings against one ──
{
  const s = position([[sq(7, 0), 2], [sq(7, 2), 2], [sq(6, 1), 2], [sq(0, 7), -2]], 0);
  const past = [];
  let res = null, n = 0;
  while (!(res = result(s)) && n < 120) { const r = think(s, { level: 'hard', past }); past.push(hash(s)); play(s, r.move); n++; }
  check(res === 'win0', `three kings against one: ${res || 'no result'} after ${n} half-moves`);
}

// ── 4 · repeatable, within budget, time cap ──
{
  const s = start(); play(s, moves(s)[2]); play(s, moves(s)[3]);
  for (const level of ['easy', 'medium', 'hard']) {
    const a = think(s, { level, rng: dice(9) }), b = think(s, { level, rng: dice(9) });
    check(same(a.move, b.move), `${level}: the same position and seed gave different moves`);
    check(a.nodes <= LEVELS[level].nodes * 1.1 + 2000, `${level}: ${a.nodes} nodes, over its budget`);
  }
  const t = Date.now(); think(s, { level: { ...LEVELS.hard, nodes: 1e9 }, timeMs: 300 });
  check(Date.now() - t < 1200, `the time cap did not stop the search (${Date.now() - t} ms for 300)`);
}

// ── 5 · the levels are in order ──
function match(a, b, games, seed, plies) {
  let pa = 0;
  for (let g = 0; g < games; g++) {
    const s = start(), first = g % 2 ? b : a, rng = dice(seed + g * 97), past = [];
    let res = null, n = 0;
    while (!(res = result(s)) && n < plies) {
      const lv = s.turn === 0 ? first : (first === a ? b : a);
      const r = think(s, { level: lv, rng, past });
      past.push(hash(s)); play(s, r.move); n++;
    }
    if (!res) {
      const worth = (side) => { let w = 0; for (const v of s.board) if (v && (v > 0 ? 0 : 1) === side) w += Math.abs(v) === 2 ? 1.5 : 1; return w; };
      const d = worth(0) - worth(1);
      res = d >= 1 ? 'win0' : d <= -1 ? 'win1' : 'draw';
    }
    const aSide = first === a ? 0 : 1;
    pa += res === 'draw' ? 0.5 : res === `win${aSide}` ? 1 : 0;
  }
  return pa / games;
}
const me = match('medium', 'easy', 6, 31, 120);
check(me >= 0.7, `medium scored only ${(me * 100).toFixed(0)}% against easy`);
const hm = match({ ...LEVELS.hard, nodes: 80000 }, 'medium', 4, 47, 100);
check(hm >= 0.6, `hard scored only ${(hm * 100).toFixed(0)}% against medium`);

// ── 6 · the hint, and repetition ──
{
  const s = position([[sq(5, 2), 1], [sq(3, 4), -1], [sq(0, 7), -2]], 0);
  check(think(s, { level: 'hint' }).move.path[0] === sq(4, 1), 'the hint stepped into a capture');
  // a king up: the position after the king's step back was seen before, so it should not go there
  const up = position([[sq(4, 3), 2], [sq(7, 0), 2], [sq(0, 7), -2]], 0);
  const back = clone(up); play(back, moves(back).find((m) => m.from === sq(4, 3) && m.path[0] === sq(5, 2)));
  const r = think(up, { level: 'hard', past: [hash(back)] });
  const after = clone(up); play(after, r.move);
  check(hash(after) !== hash(back), 'a winning side walked into a repetition');
}

const secs = ((Date.now() - t0) / 1000).toFixed(1);
if (fails.length) { console.log(`✗ checkers engine: ${fails.length} problem(s)`); for (const x of fails.slice(0, 15)) console.log(`    ${x}`); process.exit(1); }
console.log(`✓ checkers engine — legal moves only, no pieces given away, the bigger jump, three kings win, repeatable within budget; medium beat easy ${(me * 100).toFixed(0)}%, hard beat medium ${(hm * 100).toFixed(0)}% (${secs} s)`);
