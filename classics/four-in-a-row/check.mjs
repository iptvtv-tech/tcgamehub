#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  FOUR IN A ROW RULES CHECK — node classics/four-in-a-row/check.mjs
//    1 · every distinct position after 0–8 discs, counted, matches the published counts (OEIS A212693:
//        1, 7, 49, 238, 1120, 4263, 16422, 54859, 184275), so drops, full columns and wins are right
//    2 · a four is found across, up and down and on both slants, anywhere, and five in a line counts
//    3 · a full board with no four is a draw; nothing can be played after a win; a full column refuses
// ─────────────────────────────────────────────────────────────
import { start, moves, play, result, clone, landing, lineThrough, enc, COLS, ROWS } from './rules.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };

// 1 · position counts
{
  const want = [1, 7, 49, 238, 1120, 4263, 16422, 54859, 184275];
  let layer = new Map([[start().cells.join(''), start()]]);
  for (let n = 1; n < want.length; n++) {
    const next = new Map();
    for (const s of layer.values()) for (const m of moves(s)) { const t = clone(s); play(t, m); next.set(t.cells.join(''), t); }
    check(next.size === want[n], `after ${n} discs: ${next.size} positions, want ${want[n]}`);
    layer = next;
  }
}
// 2 · lines in every direction
{
  const at = (r, c) => r * COLS + c;
  const DIRS = { across: [0, 1], 'up and down': [1, 0], slant: [1, 1], 'other slant': [1, -1] };
  let lines = 0;
  for (const [name, [dr, dc]] of Object.entries(DIRS)) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const cellsOf = []; for (let k = 0; k < 4; k++) cellsOf.push([r + dr * k, c + dc * k]);
    if (cellsOf.some(([rr, cc]) => rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS)) continue;
    lines++;
    const cells = new Array(42).fill(0);
    for (const [rr, cc] of cellsOf) cells[at(rr, cc)] = 2;
    for (const [rr, cc] of cellsOf) check(lineThrough(cells, at(rr, cc))?.length === 4, `${name} line at ${r},${c} not found through ${rr},${cc}`);
    cells[at(...cellsOf[3])] = 1;
    check(!lineThrough(cells, at(...cellsOf[0])), `${name} three at ${r},${c} counted as four`);
  }
  check(lines === 69, `${lines} lines of four on the board (want 69)`);
  const five = new Array(42).fill(0); for (let c = 0; c < 5; c++) five[at(5, c)] = 1;
  check(lineThrough(five, at(5, 2))?.length === 5, 'five in a line is a win too');
}
// 3 · draws, after a win, full columns
{
  // a known full board with no four: columns filled in this order
  const s = start();
  const order = [0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 2, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 2, 4, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4, 6, 6, 6, 6, 6, 6];
  for (const c of order) { if (result(s)) break; play(s, { col: c }); }
  check(s.plies === 42 && result(s) === 'draw', `the full board should be a draw (plies ${s.plies}, result ${result(s)})`);
  check(moves(s).length === 0, 'moves on a full board');
  const w = start();
  for (const c of [0, 1, 0, 1, 0, 1, 0]) play(w, { col: c });
  check(result(w) === 'win0' && moves(w).length === 0, 'four up and down in column 1 wins, and stops the game');
  const f = start();
  for (let k = 0; k < 6; k++) play(f, { col: 3 });
  check(landing(f, 3) === -1 && !moves(f).some((m) => m.col === 3), 'a full column takes no more');
  let threw = false; try { play(f, { col: 3 }); } catch { threw = true; }
  check(threw, 'dropping into a full column throws');
  check(moves(start()).map(enc).join('') === '1234567', 'columns are written 1–7');
}

if (fails.length) { console.error(`✗ four in a row rules: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log('✓ four in a row rules: position counts to 8 discs, lines in every direction, draws and full columns');
