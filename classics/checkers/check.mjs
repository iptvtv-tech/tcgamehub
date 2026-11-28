#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  CHECKERS CHECK — node classics/checkers/check.mjs
//  Proves the rules of English draughts (checkers): the starting position; the published move counts
//  from the start (7, 49, 302, 1,469, 7,361, 36,768, 179,740 — every legal line to 7 moves, which only
//  a correct rule set matches); men step and jump forward only, kings both ways; taking is compulsory
//  and a jump goes on while it can; crowning ends the move; no piece or no move loses; 40 quiet moves
//  each is a draw; and 2,000 random games keep every piece on a dark square, never grow a side, and end.
//  Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import { start, moves, play, result, perft, count, dark, QUIET_LIMIT } from './checkers.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const sq = (r, c) => r * 8 + c;
const empty = (turn = 0) => ({ board: new Int8Array(64), turn, quiet: 0, plies: 0 });

// ── the start ──
{
  const s = start();
  check(count(s, 0) === 12 && count(s, 1) === 12, '12 pieces each');
  check([...s.board].every((v, i) => !v || dark(i)), 'pieces only on dark squares');
  check(s.board[sq(7, 0)] === 1 && s.board[sq(0, 1)] === -1 && s.turn === 0, 'side 0 at the bottom, moving first');
  const want = [7, 49, 302, 1469, 7361, 36768, 179740];
  want.forEach((n, d) => check(perft(s, d + 1) === n, `${n} lines at depth ${d + 1} (got ${perft(s, d + 1)})`));
}
// ── hand-made positions ──
{
  let s = empty(); s.board[sq(5, 2)] = 1;
  check(moves(s).map((m) => m.path[0]).sort().join() === [sq(4, 1), sq(4, 3)].sort().join(), 'a man steps diagonally forward only');
  s = empty(); s.board[sq(4, 3)] = 2;
  check(moves(s).length === 4, 'a king steps all four ways');
  s = empty(); s.board[sq(5, 2)] = 1; s.board[sq(4, 3)] = -1; s.board[sq(6, 6)] = 1;
  let ms = moves(s);
  check(ms.length === 1 && ms[0].captures[0] === sq(4, 3) && ms[0].path[0] === sq(3, 4), 'taking is compulsory: the only move is the jump');
  s = empty(); s.board[sq(4, 3)] = 1; s.board[sq(5, 4)] = -1;
  check(moves(s).every((m) => !m.captures.length), 'a man doesn\'t jump backwards');
  s = empty(); s.board[sq(4, 3)] = 2; s.board[sq(5, 4)] = -1;
  check(moves(s).length === 1 && moves(s)[0].captures.length === 1, 'a king jumps backwards');
  s = empty(); s.board[sq(7, 0)] = 1; s.board[sq(6, 1)] = -1; s.board[sq(4, 3)] = -1; s.board[sq(2, 5)] = -1;
  ms = moves(s);
  check(ms.length === 1 && ms[0].captures.length === 3 && ms[0].path.join() === [sq(5, 2), sq(3, 4), sq(1, 6)].join(), 'a jump goes on while it can (three in one move)');
  s = empty(); s.board[sq(2, 1)] = 1; s.board[sq(1, 2)] = -1; s.board[sq(1, 4)] = -1;
  ms = moves(s);
  check(ms.length === 1 && ms[0].path.length === 1, 'crowning ends the move (no jumping on as a new king)');
  play(s, ms[0]);
  check(s.board[sq(0, 3)] === 2 && s.turn === 1, 'a man reaching the far row is crowned');
  s = empty(1); s.board[sq(3, 3)] = -1; s.board[sq(4, 2)] = 1; s.board[sq(4, 4)] = 1; s.board[sq(5, 1)] = 1; s.board[sq(5, 5)] = 1;
  check(result(s) === 'win0', 'a side with no move loses');
  s = empty(1); s.board[sq(5, 2)] = 1;
  check(result(s) === 'win0', 'a side with no pieces loses');
  s = empty(); s.board[sq(5, 2)] = 2; s.board[sq(0, 1)] = -2; s.quiet = QUIET_LIMIT;
  check(result(s) === 'draw', '40 moves each without a capture or crowning is a draw');
  s = empty(); s.board[sq(5, 2)] = 1; s.board[sq(4, 3)] = -1; s.quiet = 30; play(s, moves(s)[0]);
  check(s.quiet === 0 && count(s, 1) === 0, 'a capture removes the piece and resets the quiet count');
}
// ── random games ──
{
  let a = 99; const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const tally = { win0: 0, win1: 0, draw: 0 };
  for (let g = 0; g < 2000 && fails.length < 15; g++) {
    const s = start();
    let r = null, n = [12, 12];
    for (let k = 0; k < 400 && !(r = result(s)); k++) {
      const ms = moves(s), m = ms[Math.floor(rnd() * ms.length)];
      check(m.path.every((x) => dark(x) && !s.board[x] || x === m.from), `game ${g}: a move lands on a taken or light square`);
      play(s, m);
      const c = [count(s, 0), count(s, 1)];
      check(c[0] <= n[0] && c[1] <= n[1] && [...s.board].every((v, i) => !v || dark(i)), `game ${g}: pieces grew or left the dark squares`);
      n = c;
    }
    if (check(r, `game ${g}: didn't end in 400 plies`)) tally[r]++;
  }
  check(tally.win0 > 0 && tally.win1 > 0 && tally.draw > 0, `random games end every way (${JSON.stringify(tally)})`);
}
if (fails.length) { console.log(`✗ checkers: ${fails.length} problem(s)`); for (const x of fails.slice(0, 15)) console.log(`    ${x}`); process.exit(1); }
console.log(`✓ checkers — the published checkers move counts to depth 7, the rules hold, and 2,000 random games end cleanly (${((Date.now() - t0) / 1000).toFixed(1)} s)`);

