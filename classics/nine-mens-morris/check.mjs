#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  NINE MEN'S MORRIS RULES CHECK — node classics/nine-mens-morris/check.mjs
//    1 · the board: 24 points, 16 mills of three, 32 lines between neighbours (corners have 2, the middle
//        ring's joins 4); no line or mill crosses the centre
//    2 · placing: nine each, any empty point; a mill must take a piece, and only a piece outside a mill
//        unless every one is in a mill; no mill, no take
//    3 · moving: only along a line to an empty neighbour; down to three, a piece flies anywhere
//    4 · the end: down to two loses (counting pieces still to place), no move on your turn loses, fifty
//        moves each with nothing taken is a draw
//    5 · random games: pieces are never made or lost except by a take, every game ends
// ─────────────────────────────────────────────────────────────
import { start, moves, play, result, clone, MILLS, ADJ, NAMES, idx, enc, inMill, QUIET_DRAW } from './rules.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const I = (n) => idx(n);
/** A moving-phase position: side 0 on `a`, side 1 on `b`. */
function pos(a, b, turn = 0) {
  const s = start();
  for (const n of a) s.cells[I(n)] = 1;
  for (const n of b) s.cells[I(n)] = 2;
  s.hand = [0, 0]; s.men = [a.length, b.length]; s.turn = turn; s.plies = 18;
  return s;
}
const has = (s, text) => moves(s).some((m) => enc(m) === text);

// 1
check(NAMES.length === 24 && new Set(NAMES).size === 24, '24 points');
check(MILLS.length === 16 && MILLS.every((m) => m.length === 3), '16 mills of three');
const links = ADJ.reduce((a, l) => a + l.length, 0) / 2;
check(links === 32, `${links} lines between points`);
check(ADJ[I('a7')].length === 2 && ADJ[I('d6')].length === 4 && ADJ[I('d7')].length === 3 && ADJ[I('c4')].length === 3, 'neighbour counts');
check(!ADJ[I('c4')].includes(I('e4')) && !ADJ[I('d5')].includes(I('d3')), 'nothing crosses the centre');
check(!MILLS.some((m) => m.includes(I('c4')) && m.includes(I('e4'))), 'no mill across the centre');
// 2
{
  const s = start();
  check(moves(s).length === 24 && moves(s).every((m) => m.from === undefined && m.take === undefined), 'placing: 24 empty points, nothing to take');
  for (const n of ['a7', 'b6', 'd7', 'd6', 'a4']) play(s, moves(s).find((m) => enc(m) === n));
  check(!has(s, 'f6') && has(s, 'f6xa7') && has(s, 'f6xd7') && has(s, 'f6xa4'), 'a mill must take');
  play(s, moves(s).find((m) => enc(m) === 'f6xa4'));
  check(s.men[0] === 2 && s.hand[0] === 6 && s.cells[I('a4')] === 0, 'the take leaves the board');
  // side 1's b6 d6 f6 is a mill, so side 0's mill on the top row takes g1, the one piece outside it
  const t = pos(['a7', 'd7', 'a1'], ['b6', 'd6', 'f6', 'g1'], 0);
  t.hand = [1, 0]; t.men = [3, 4];
  const takes = moves(t).filter((m) => m.to === I('g7')).map((m) => NAMES[m.take]);
  check(takes.join() === 'g1', `a piece in a mill is safe while another is not (could take ${takes})`);
  const u = pos(['a7', 'd7', 'a1'], ['b6', 'd6', 'f6'], 0); u.hand = [1, 0]; u.men = [3, 3];
  check(moves(u).filter((m) => m.to === I('g7')).length === 3, 'when every piece is in a mill, any may be taken');
  let threw = false; try { play(clone(u), { to: I('g7') }); } catch { threw = true; }
  check(threw, 'a mill without a take is refused');
  threw = false; try { play(clone(u), { to: I('g4'), take: I('b6') }); } catch { threw = true; }
  check(threw, 'a take without a mill is refused');
}
// 3
{
  const s = pos(['a7', 'b4', 'c3', 'e3'], ['g1', 'f2', 'e4', 'd1'], 0);
  check(has(s, 'a7-d7') && has(s, 'a7-a4') && !has(s, 'a7-g7') && !has(s, 'a7-b6'), 'a piece moves along a line to the next point only');
  const f = pos(['a7', 'b4', 'c3'], ['g1', 'f2', 'e4', 'd1'], 0);
  check(has(f, 'a7-g7') && has(f, 'b4-e5') && moves(f).every((m) => m.from !== undefined), 'down to three: fly anywhere');
}
// 4
{
  const w = pos(['a7', 'd7', 'f4'], ['f2', 'e4', 'd1'], 0);   // f4 flies (three pieces) to g7 → mill
  play(w, moves(w).find((x) => enc(x) === 'f4-g7xe4'));
  check(result(w) === 'win0' && w.why === 'pieces', 'down to two loses');
  // blocked: side 1's pieces all hemmed in
  const bb = pos(['a4', 'd7', 'b4', 'd6', 'd1', 'g4', 'f4', 'c4'], ['a7', 'b6', 'a1', 'g7', 'f6'], 0);
  // side 1 has one free point left next to its pieces; side 0 fills it
  const free1 = (s) => { let n = 0; for (let i = 0; i < 24; i++) if (s.cells[i] === 2) for (const j of ADJ[i]) if (!s.cells[j]) n++; return n; };
  let blocked = false;
  for (const m of moves(bb)) { const t = clone(bb); play(t, m); if (t.why === 'blocked') { blocked = result(t) === 'win0' && free1(t) === 0; break; } }
  check(blocked, 'leaving the other side no move wins');
  // fifty moves each with nothing taken
  const q = pos(['a7', 'g1', 'b2'], ['g7', 'a1', 'f6'], 0);
  q.men = [4, 4]; q.cells[I('d5')] = 1; q.cells[I('d3')] = 2;
  let n = 0;
  while (!result(q) && n < 300) { const l = moves(q).filter((m) => m.take === undefined); if (!l.length) break; play(q, l[n % l.length]); n++; }
  check(result(q) === 'draw' && n === QUIET_DRAW, `fifty moves each with nothing taken is a draw (after ${n}: ${result(q)})`);
}
// 5
let a = 3, games = 0, ends = { pieces: 0, blocked: 0, draw: 0 };
const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
for (let g = 0; g < 300; g++) {
  const s = start();
  let n = 0;
  while (!result(s) && n < 2000) {
    const l = moves(s); const before = clone(s); const m = l[Math.floor(rnd() * l.length)];
    const info = play(s, m);
    const lost = (before.men[1 - before.turn] - s.men[1 - before.turn]);
    if (!check(lost === (info.mill ? 1 : 0) && s.men[before.turn] + s.hand[before.turn] === before.men[before.turn] + before.hand[before.turn], `game ${g}: pieces made or lost`)) break;
    if (!check(s.cells.filter((v) => v === 1).length === s.men[0] && s.cells.filter((v) => v === 2).length === s.men[1], `game ${g}: the count`)) break;
    n++;
  }
  const r = result(s);
  check(r, `game ${g}: no end after ${n} moves`);
  ends[r === 'draw' ? 'draw' : s.why]++;
  games++;
}
check(ends.pieces && ends.draw, `random games end down to two and drawn: ${JSON.stringify(ends)}`);

if (fails.length) { console.error(`✗ nine men's morris rules: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log(`✓ nine men's morris rules: the board, placing, mills and takes, moving, flying, the three ways to end; ${games} random games (${ends.pieces} down to two, ${ends.blocked} blocked, ${ends.draw} drawn)`);
