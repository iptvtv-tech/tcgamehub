#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  DOTS AND BOXES ENGINE TEST — node classics/dots-and-boxes/test.mjs
//  Proves the computer opponent (engine.js):
//    1 · its turns are legal at every level: it keeps going after closing a box and stops after a line
//        that closes nothing (or the game ends)
//    2 · Medium and Hard take a box that is there, and never draw a third side while a safe line exists
//    3 · Hard's endgame is exact: in positions with nothing safe left, its turn scores as well as a full
//        search of every line (which takes in leaving the last two boxes of a chain when that wins)
//    4 · the same position, level and seed give the same turn
//    5 · the levels are in order on every board size: Medium beats Easy, Hard beats Medium
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { think, safeLines } from './engine.js';
import { legalTurns, sameSeed, match, dice } from '../../tools/lib/duel-test.mjs';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
let n = 0;
for (const size of ['3', '4', '5']) n += legalTurns(R, think, ['easy', 'medium', 'hard'], { check, games: 2, every: 3, opts: { size } });

// 2 · boxes taken, third sides avoided
{
  const rnd = dice(3);
  let tried = 0;
  for (let g = 0; g < 20; g++) {
    const s = R.start({ size: '4' });
    for (let k = 0; k < 8 + g; k++) { const sl = safeLines(s); if (!sl.length) break; R.play(s, { line: sl[Math.floor(rnd() * sl.length)] }); }
    const safe = safeLines(s);
    if (!safe.length) continue;
    for (const level of ['medium', 'hard']) {
      const r = think(R.clone(s), { level, rng: dice(g) });
      check(safe.includes(r.steps[0].line), `${level}: drew a third side with ${safe.length} safe lines left`);
    }
    tried++;
  }
  // a box with three sides: take it
  const s = R.start({ size: '3' });
  const [t, b, l, r] = R.boxSides(3)[4];
  R.play(s, { line: t }); R.play(s, { line: b }); R.play(s, { line: l });
  for (const level of ['medium', 'hard']) check(think(R.clone(s), { level, rng: dice(1) }).steps[0].line === r, `${level}: leaves a box to take`);
  check(tried >= 10, `only ${tried} safe positions tried`);
}
// 3 · exact endgames
const memo = new Map();
function best(s) {
  if (R.result(s)) return 0;
  const key = s.lines.map((x) => (x ? 1 : 0)).join('');
  if (memo.has(key)) return memo.get(key);
  let b = -Infinity;
  for (const m of R.moves(s)) { const t = R.clone(s), before = t.score[s.turn]; R.play(t, m); const got = t.score[s.turn] - before; const v = t.turn === s.turn ? got + best(t) : got - best(t); if (v > b) b = v; }
  memo.set(key, b);
  return b;
}
{
  const rnd = dice(11);
  let tried = 0;
  for (let g = 0; g < 80 && tried < 20; g++) {
    const s = R.start({ size: '3' });
    while (safeLines(s).length) { const sl = safeLines(s); R.play(s, { line: sl[Math.floor(rnd() * sl.length)] }); }
    if (R.result(s) || R.moves(s).length > 16) continue;
    const want = best(R.clone(s)), me = s.turn;
    const r = think(R.clone(s), { level: 'hard', rng: dice(g) });
    const t = R.clone(s); for (const x of r.steps) R.play(t, { line: x.line });
    const got = (t.score[me] - s.score[me]) - (t.score[1 - me] - s.score[1 - me]) + (R.result(t) ? 0 : -best(t));
    check(got === want, `endgame ${g}: hard's turn ends ${got}, best play ends ${want}`);
    tried++;
  }
  check(tried >= 10, `only ${tried} endgames tried`);
}
// 4
sameSeed(R, think, 'medium', { check, opts: { size: '4' } });
sameSeed(R, think, 'hard', { check, opts: { size: '4' } });
// 5
const scores = [];
for (const size of ['3', '4', '5']) {
  const me = match(R, think, 'medium', 'easy', { n: 6, seed: 2, opts: { size } });
  const hm = match(R, think, 'hard', 'medium', { n: 6, seed: 4, opts: { size } });
  check(me >= 5, `${size}×${size}: medium only scored ${me}/6 against easy`);
  check(hm >= 4, `${size}×${size}: hard only scored ${hm}/6 against medium`);
  scores.push(`${size}×${size} ${me}/6, ${hm}/6`);
}

if (fails.length) { console.error(`✗ dots and boxes engine: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log(`✓ dots and boxes engine: ${n} turns legal, boxes taken, third sides avoided, exact endgames; medium vs easy and hard vs medium: ${scores.join('; ')} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
