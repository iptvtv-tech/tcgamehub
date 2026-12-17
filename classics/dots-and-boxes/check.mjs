#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  DOTS AND BOXES RULES CHECK — node classics/dots-and-boxes/check.mjs
//    1 · every board size: 2n(n+1) lines, every box has four different lines, every line borders one box
//        (the edge) or two, and the lines between two boxes are exactly the inside ones
//    2 · the fourth side closes a box for the player who drew it, and they go again; a line closing two
//        boxes takes both; a line that closes nothing passes the turn; a drawn line can't be drawn again
//    3 · the game ends when every box is taken: most boxes win, equal is a draw
// ─────────────────────────────────────────────────────────────
import { start, moves, play, result, clone, boxSides, lineBoxes, H, V, SIZES, enc } from './rules.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };

for (const n of SIZES) {
  const s = start({ size: n });
  check(s.lines.length === 2 * n * (n + 1) && moves(s).length === s.lines.length, `${n}×${n}: ${s.lines.length} lines`);
  const sides = boxSides(n), LB = lineBoxes(n);
  check(sides.every((x) => new Set(x).size === 4), `${n}×${n}: a box with a repeated line`);
  const inner = LB.filter((b) => b.length === 2).length, edge = LB.filter((b) => b.length === 1).length;
  check(inner === 2 * n * (n - 1) && edge === 4 * n && inner + edge === s.lines.length, `${n}×${n}: ${inner} inside lines and ${edge} edge lines`);
  check(LB[H(n, 0, 0)].join() === '0' && LB[V(n, 0, 0)].join() === '0' && LB[V(n, 0, 1)].join() === (n > 1 ? '0,1' : '0'), `${n}×${n}: the corner box's lines`);
}
{
  // one box, closed by the player who drew its fourth side; they go again
  const s = start({ size: 3 });
  const [t, b, l, r] = boxSides(3)[0];
  play(s, { line: t }); play(s, { line: b }); play(s, { line: l });   // turns 0, 1, 0 → side 1 to move
  check(s.turn === 1, 'lines that close nothing pass the turn');
  const info = play(s, { line: r });
  check(info.closed.join() === '0' && s.boxes[0] === 2 && s.score[1] === 1 && s.turn === 1, 'the fourth side takes the box and the same player goes again');
  let threw = false; try { play(s, { line: r }); } catch { threw = true; }
  check(threw && !moves(s).some((m) => m.line === r), 'a drawn line can\'t be drawn again');
  // two at once: boxes 0 and 1 share box 0's right side
  const d = start({ size: 3 });
  const [t1, b1, , r1] = boxSides(3)[1];
  for (const x of [t, b, l, t1, b1, r1]) play(d, { line: x });
  const who = d.turn;
  const two = play(d, { line: r });
  check(two.closed.length === 2 && d.score[who] === 2 && d.turn === who, 'one line can close two boxes');
}
{
  // the end: draw every line in order; the boxes add up and the result follows the score
  for (const n of SIZES) {
    const s = start({ size: n });
    let guard = 0;
    while (!result(s) && guard++ < 1000) play(s, moves(s)[0]);
    check(s.score[0] + s.score[1] === n * n && moves(s).length === 0, `${n}×${n}: the boxes add up at the end`);
    const want = s.score[0] > s.score[1] ? 'win0' : s.score[1] > s.score[0] ? 'win1' : 'draw';
    check(result(s) === want, `${n}×${n}: result ${result(s)}, want ${want}`);
  }
  const e = start({ size: 4 }); e.score = [8, 8]; check(result(e) === 'draw', '8 each on 4×4 is a draw');
  check(enc({ line: 17 }) === '17' && clone(start({ size: 5 })).n === 5 && start({ size: 9 }).n === 4, 'lines are written as numbers; an unknown size is 4×4');
}

if (fails.length) { console.error(`✗ dots and boxes rules: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log('✓ dots and boxes rules: lines and boxes on every size, closing boxes and going again, the end');
