#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  FIVE IN A ROW RULES CHECK — node classics/five-in-a-row/check.mjs
//    1 · the start: 225 empty points, side 0 to move, every point a move; names run a1 (bottom left) to o15
//        and the middle is h8
//    2 · five in a line wins in all four directions, six or more wins too, four does not, a broken line
//        does not, and a line never runs off one edge onto the next row
//    3 · a taken point can't be played, and nothing can be played once the game is won
//    4 · random games: turns alternate, every win holds five of the winner's stones in a line through the
//        last stone, and a full board with no five is a draw
// ─────────────────────────────────────────────────────────────
import { start, moves, play, result, clone, lineThrough, lineKind, name, enc, N, CELLS, CENTRE } from './rules.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const at = (c, r) => (N - r) * N + c;   // column 0–14, row 1–15 from the bottom

// 1
{
  const s = start();
  check(s.cells.length === 225 && moves(s).length === 225 && s.turn === 0, 'the start');
  check(name(at(0, 1)) === 'a1' && name(at(14, 15)) === 'o15' && name(CENTRE) === 'h8' && enc({ at: CENTRE }) === 'h8', 'point names');
  const names = new Set(); for (let i = 0; i < CELLS; i++) names.add(name(i));
  check(names.size === CELLS, 'every point has its own name');
}
// 2
function line(points, other = []) {
  const s = start();
  const n = Math.max(points.length, other.length + 1);
  for (let k = 0; k < points.length; k++) {
    play(s, { at: points[k] });
    if (result(s)) break;
    const o = other[k] ?? at(2 * k, 15);   // the other side's stones: spread along the top row, never a line
    if (k < n - 1 && !result(s)) play(s, { at: o });
  }
  return s;
}
const dirs = { across: [1, 0], 'up and down': [0, 1], 'on a slant': [1, 1], 'the other slant': [1, -1] };
for (const [what, [dc, dr]] of Object.entries(dirs)) {
  const c0 = 5, r0 = dr < 0 ? 12 : 4;
  const pts = [0, 1, 2, 3, 4].map((k) => at(c0 + dc * k, r0 + dr * k));
  const s = line(pts);
  check(result(s) === 'win0' && s.line.length === 5 && s.line.every((i) => pts.includes(i)), `five ${what} wins`);
  check(lineKind(s.line) === (what === 'the other slant' ? 'on a slant' : what), `five ${what}: lineKind says ${lineKind(s.line)}`);
  const four = line(pts.slice(0, 4));
  check(!result(four), `four ${what} does not win`);
}
{
  // six: X X X _ X X then fill the gap
  const pts = [at(2, 3), at(3, 3), at(4, 3), at(6, 3), at(7, 3), at(5, 3)];
  const s = line(pts);
  check(result(s) === 'win0' && s.line.length === 6, 'six in a row wins');
  const broken = line([at(2, 3), at(3, 3), at(4, 3), at(6, 3), at(7, 3)]);
  check(!result(broken), 'a broken line does not win');
  // across the right edge onto the next row: o5 n5 m5 + a4 b4 are not a line
  const wrap = start();
  wrap.cells[at(12, 5)] = wrap.cells[at(13, 5)] = wrap.cells[at(14, 5)] = wrap.cells[at(0, 4)] = wrap.cells[at(1, 4)] = 1;
  check(!lineThrough(wrap.cells, at(14, 5)) && !lineThrough(wrap.cells, at(0, 4)), 'a line does not run off the edge');
}
// 3
{
  const s = start();
  play(s, { at: CENTRE });
  let threw = false; try { play(clone(s), { at: CENTRE }); } catch { threw = true; }
  check(threw && moves(s).length === 224 && !moves(s).some((m) => m.at === CENTRE), 'a taken point is not a move');
  const w = line([0, 1, 2, 3, 4].map((k) => at(3 + k, 8)));
  check(moves(w).length === 0, 'no moves once the game is won');
  threw = false; try { play(w, { at: 0 }); } catch { threw = true; }
  check(threw, 'a stone after the win is refused');
}
// 4
let a = 9, games = 0, wins = 0;
const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
for (let g = 0; g < 300; g++) {
  const s = start();
  while (!result(s)) {
    const l = moves(s), before = s.turn, m = l[Math.floor(rnd() * l.length)];
    play(s, m);
    check(s.cells[m.at] === before + 1 && (result(s) || s.turn === 1 - before), `game ${g}: the stone or the turn`);
  }
  const r = result(s);
  if (r !== 'draw') {
    wins++;
    const side = r === 'win0' ? 1 : 2;
    check(s.line.length >= 5 && s.line.includes(s.last) && s.line.every((i) => s.cells[i] === side), `game ${g}: the winning line`);
  } else {
    check(s.plies === CELLS && s.cells.every((v, i) => !lineThrough(s.cells, i)), `game ${g}: a draw with a five on the board`);
  }
  games++;
}
check(wins > 250, `only ${wins} of ${games} random games had a winner`);

if (fails.length) { console.error(`✗ five in a row rules: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log(`✓ five in a row rules: point names, five in every direction (six too, not four, not broken, not off the edge), taken points; ${games} random games (${wins} won)`);
