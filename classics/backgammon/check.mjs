#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  BACKGAMMON RULES CHECK — node classics/backgammon/check.mjs
//    1 · the start: fifteen checkers each, 167 pips each, mirrored
//    2 · moving: by each die, never onto two or more of theirs; a blot is hit to the bar; a checker on the
//        bar must come in first, and a closed home board keeps it out (the turn passes)
//    3 · both dice must be used when they can; when only one can, the larger one if it can; a double is
//        four moves
//    4 · bearing off: only with every checker home; the exact die, or a bigger one from the furthest
//        point back; fifteen off wins, and a gammon or backgammon is told apart
//    5 · every legal step has its own text; random games keep thirty checkers and always end
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const empty = (turn = 0) => ({ pts: new Array(24).fill(0), bar: [0, 0], off: [0, 0], turn, dice: [], rolled: null, plies: 0, winner: -1 });
const texts = (s) => R.moves(s).map((m) => R.enc(m)).sort().join(' ');
const total = (s, sd) => s.bar[sd] + s.off[sd] + s.pts.reduce((a, v) => a + (sd ? Math.max(0, -v) : Math.max(0, v)), 0);

// 1
{
  const s = R.start();
  check(total(s, 0) === 15 && total(s, 1) === 15 && R.pips(s, 0) === 167 && R.pips(s, 1) === 167, 'the start');
  check(s.pts.every((v, i) => v === -s.pts[23 - i]), 'the sides mirror each other');
  check(R.needsDice(s) && R.moves(s).length === 0, 'nothing moves before the dice');
  R.setDice(s, [3, 1]);
  check(texts(s) === ['13-10', '24-21', '24-23', '6-3', '6-5', '8-5', '8-7'].sort().join(' '), `opening 3-1: ${texts(s)}`);
}
// 2
{
  const s = empty(); s.pts[10] = 1; s.pts[7] = -2; s.pts[8] = -1; R.setDice(s, [3, 2]);   // side 0 on its 11; 8 closed, 9 a blot
  check(!R.moves(s).some((m) => m.to === 7), 'a point with two of theirs is closed');
  const hit = R.moves(s).find((m) => m.to === 8);
  const info = R.play(s, hit);
  check(info.hit && s.bar[1] === 1 && s.pts[8] === 1, 'a blot is hit to the bar');
  const b = empty(1); b.bar[1] = 1; b.pts[20] = -2; b.pts[3] = 2; R.setDice(b, [4, 6]);  // side 1 enters at index die-1: 3 (closed) or 5
  check(R.moves(b).every((m) => m.from === 'bar') && texts(b) === 'b-19', `the bar first: ${texts(b)}`);
  const closed = empty(1); closed.bar[1] = 1; closed.pts[20] = -3; for (let i = 0; i < 6; i++) closed.pts[i] = 2; R.setDice(closed, [2, 5]);
  check(R.moves(closed).length === 1 && R.moves(closed)[0].pass, 'a closed board: the turn passes');
  R.play(closed, R.moves(closed)[0]);
  check(closed.turn === 0 && R.needsDice(closed), 'after a pass the other side rolls');
}
// 3
{
  // side 0 on its 3 and 1; dice 6-1: only... with a checker at index 2, a 6 can't move (not all home? all home → bear off)
  const s = empty(); s.pts[12] = 1; s.pts[6] = -2; s.pts[11] = -2; R.setDice(s, [6, 1]);
  // 13 → 7 (6) closed; 13 → 12 (1) closed: nothing moves
  check(R.moves(s)[0]?.pass, 'nothing to move');
  const t = empty(); t.pts[12] = 1; t.pts[5] = -2; t.pts[9] = -2; R.setDice(t, [6, 1]);   // 13-7 then 7-6 closed? 7→6 index 6→5 closed; 13-12 then 12-6 = index 11→5 closed
  // only one die can be played whichever first: must be the 6 (the larger)
  check(texts(t) === '13-7', `only one die playable: the larger (${texts(t)})`);
  const u = empty(); u.pts[20] = 1; u.pts[14] = -2; u.pts[18] = -2; R.setDice(u, [2, 4]);   // 21: 2 → 19 closed, 4 → 17 ok, then 2 → 15 closed. 4 then 2: 17→15 closed. 2 first impossible
  check(texts(u) === '21-17', `one die only: ${texts(u)}`);
  const v = empty(); v.pts[15] = 2; R.setDice(v, [3, 3]);
  let n = 0; while (v.turn === 0 && !R.result(v)) { R.play(v, R.moves(v)[0]); n++; }
  check(n === 4, `a double is four moves (${n})`);
  // both dice must be used: 24 with 5-6 where 24-18 then 18-13 is the only full play
  const w = empty(); w.pts[23] = 1; w.pts[19] = -2; w.pts[10] = 1; w.pts[4] = -2; w.pts[5] = -2; R.setDice(w, [6, 5]);
  const firsts = texts(w);
  check(!firsts.includes('11-5') && !firsts.includes('11-6'), `steps that leave a die unused are left out (${firsts})`);
}
// 4
{
  const s = empty(); s.pts[12] = 1; s.pts[3] = 2; R.setDice(s, [6, 4]);
  check(!R.moves(s).some((m) => m.to === 'off'), 'no bearing off with a checker outside home');
  const h = empty(); h.pts[3] = 2; h.pts[1] = 1; R.setDice(h, [6, 2]);
  check(texts(h) === ['2-o', '4-2', '4-o6'].sort().join(' '), `bearing off: exact or a bigger die from the furthest back (${texts(h)})`);
  const x = empty(); x.pts[0] = 1; x.off[0] = 14; x.pts[12] = -15; R.setDice(x, [1, 2]);
  R.play(x, R.moves(x).find((m) => m.to === 'off'));
  check(R.result(x) === 'win0' && R.margin(x) === 'gammon', `fifteen off wins: a gammon (${R.margin(x)})`);
  const y = empty(); y.pts[0] = 1; y.off[0] = 14; y.pts[3] = -1; y.pts[12] = -14; R.setDice(y, [1, 2]);
  R.play(y, R.moves(y).find((m) => m.to === 'off'));
  check(R.margin(y) === 'backgammon', 'a checker left in the winner\'s home: a backgammon');
  const z = empty(); z.pts[0] = 1; z.off[0] = 14; z.pts[20] = -10; z.off[1] = 5; R.setDice(z, [1, 2]);
  R.play(z, R.moves(z).find((m) => m.to === 'off'));
  check(R.margin(z) === 'single', 'a plain win');
}
// 5
let a = 11, games = 0, plies = 0;
const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
const roll = () => [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)];
for (let g = 0; g < 150; g++) {
  const s = R.start(); R.setDice(s, [4, 2]);
  let n = 0, ok = true;
  while (!R.result(s) && n < 4000 && ok) {
    if (R.needsDice(s)) R.setDice(s, roll());
    const l = R.moves(s), names = l.map((m) => R.enc(m));
    ok = check(new Set(names).size === names.length, `game ${g}: two steps share a text (${names.join(' ')})`);
    R.play(s, l[Math.floor(rnd() * l.length)]); n++;
    ok = ok && check(total(s, 0) === 15 && total(s, 1) === 15, `game ${g}: checkers made or lost`);
  }
  check(R.result(s), `game ${g}: no end after ${n} steps`);
  games++; plies += n;
}

if (fails.length) { console.error(`✗ backgammon rules: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log(`✓ backgammon rules: the start, closed points, hits, the bar, both dice, the larger die, doubles, bearing off, gammons; ${games} random games (${plies} steps)`);
