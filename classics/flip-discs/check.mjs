#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  FLIP DISCS RULES CHECK — node classics/flip-discs/check.mjs
//    1 · every line of play from the start, counted to 7 discs deep, matches the published counts for this
//        game (4, 12, 56, 244, 1396, 8200, 55092), so placing and flipping are right
//    2 · a disc flips lines in all eight directions at once, never past an empty square or the edge
//    3 · a turn with no flipping square passes (and only then); when neither side can move the game ends
//        with the most discs winning, and a full board ends it at once
// ─────────────────────────────────────────────────────────────
import { start, moves, play, result, clone, flips, count, enc } from './rules.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };

// 1
function perft(s, d) { if (d === 0) return 1; const ms = moves(s); if (!ms.length) return 1; let n = 0; for (const m of ms) { const t = clone(s); play(t, m); n += perft(t, d - 1); } return n; }
[4, 12, 56, 244, 1396, 8200, 55092].forEach((want, i) => { const got = perft(start(), i + 1); check(got === want, `${i + 1} deep: ${got} lines, want ${want}`); });
check(moves(start()).map(enc).sort().join() === 'c4,d3,e6,f5', `the first moves are ${moves(start()).map(enc).sort().join()}`);

// 2 · a star: the middle square traps one disc in each of the eight directions
{
  const cells = new Array(64).fill(0), mid = 3 * 8 + 3;
  for (const [dr, dc] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) {
    cells[(3 + dr) * 8 + 3 + dc] = 2; cells[(3 + 2 * dr) * 8 + 3 + 2 * dc] = 1;
  }
  check(flips(cells, mid, 0).length === 8, `the star flips ${flips(cells, mid, 0).length}, want 8`);
  cells[1 * 8 + 3] = 0;   // a gap at the end of the line up: that line no longer flips
  check(flips(cells, mid, 0).length === 7, 'a line with no disc of yours at its end flips nothing');
  const edge = new Array(64).fill(0); edge[0] = 2; edge[1] = 2;
  check(flips(edge, 2, 0).length === 0, 'a line that runs off the edge flips nothing');
}
// 3 · passes and the end
{
  // side 0 has no move, side 1 does: a pass
  const s = start(); s.cells.fill(0);
  s.cells[0] = 2; s.cells[1] = 1; s.turn = 0;   // side 0 at b1 next to side 1's a1 corner: side 0 can't trap; side 1 can play c1
  check(moves(s).length === 1 && moves(s)[0].pass, 'no flipping square: the only step is a pass');
  play(s, moves(s)[0]);
  check(s.turn === 1 && moves(s).some((m) => m.sq === 2), 'after the pass the other side moves');
  play(s, { sq: 2 });
  check(result(s) === 'win1' && moves(s).length === 0, `nobody can move: the most discs win (${result(s)})`);
  const full = start(); full.cells = full.cells.map((_, i) => (i < 33 ? 1 : 2)); full.cells[63] = 0; full.cells[62] = 1; full.cells[61] = 2;
  // fill the last square by a legal move and the game ends at once
  full.turn = 1;
  const f = flips(full.cells, 63, 1);
  if (check(f.length > 0, 'the last square should flip something')) { play(full, { sq: 63 }); check(result(full) !== null, 'a full board ends the game'); }
  const even = start(); even.cells = even.cells.map((_, i) => (i % 2 ? 1 : 2)); even.passes = 2;
  check(result(even) === 'draw' && count(even, 0) === 32, '32 each is a draw');
}

if (fails.length) { console.error(`✗ flip discs rules: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log('✓ flip discs rules: move counts to 7 deep, flips in every direction, passes and the end');
