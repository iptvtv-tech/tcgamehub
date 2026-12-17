#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  FIVE IN A ROW ENGINE TEST — node classics/five-in-a-row/test.mjs
//  Proves the computer opponent (engine.js):
//    1 · its turns are legal at every level (one stone on an empty point)
//    2 · Medium and Hard make five when they can, block a four, and block an open three
//    3 · Hard wins a won position against its own best defence
//    4 · the same position, level and seed give the same turn
//    5 · the levels are in order: Medium beats Easy, Hard beats Medium
//    6 · Hard answers inside its time
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { think } from './engine.js';
import { legalTurns, sameSeed, match, timeCap, dice } from '../../tools/lib/duel-test.mjs';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const HARD = { depth: 12, width: 12, deepWidth: 8, nodes: 150000, vcf: 14 };   // Hard without the clock
const LV = [['medium', 'medium'], ['hard', HARD]];
const at = (c, r) => (R.N - r) * R.N + c;
/** A position from stones: [side 0's points], [side 1's points], side to move. */
function pos(a, b, turn) {
  const s = R.start();
  for (const i of a) s.cells[i] = 1;
  for (const i of b) s.cells[i] = 2;
  s.plies = a.length + b.length; s.turn = turn;
  return s;
}
const first = (s, level) => think(R.clone(s), { level, rng: dice(5) }).steps[0].at;

// 1
const n = legalTurns(R, think, ['easy', 'medium', 'hard'], { check, games: 2, every: 8, maxTurns: 60, budget: { hard: HARD } });

// 2
{
  // side 0 has four across (d8–g8, both ends open); side 1 to move must block, side 0 to move must win
  const four = [at(3, 8), at(4, 8), at(5, 8), at(6, 8)], junk = [at(3, 3), at(9, 12), at(12, 4)];
  for (const [name, L] of LV) {
    const w = first(pos(four, junk, 0), L);
    check(w === at(2, 8) || w === at(7, 8), `${name}: doesn't make five`);
    const s = pos([at(3, 8), at(4, 8), at(5, 8), at(6, 8)], [at(2, 8), at(9, 12), at(12, 4)], 1);   // closed four: one point to block
    check(first(s, L) === at(7, 8), `${name}: doesn't block a four`);
    const three = pos([at(5, 7), at(6, 7), at(7, 7), at(1, 1)], [at(9, 12), at(12, 4), at(2, 13)], 1);   // open three f7–h7
    const b = first(three, L);
    check([at(4, 7), at(8, 7), at(3, 7), at(9, 7)].includes(b), `${name}: doesn't block an open three (played ${R.name(b)})`);
  }
}
// 3 · a won position: e5 f5 g5 (d5 blocked) and i7 i8 i9 (i10 blocked), side 0 to move. Fours on both lines
//     force blocks until one of them can't be stopped; played out against Hard's own defence
{
  const a = [at(4, 5), at(5, 5), at(6, 5), at(8, 7), at(8, 8), at(8, 9)];
  const b = [at(3, 5), at(8, 10), at(1, 13), at(13, 13), at(13, 1), at(1, 1)];
  const s = pos(a, b, 0);
  // the engine must win however side 1 blocks: play it out, side 1 answering with the strongest block
  let won = false;
  for (let t = 0; t < 12 && !R.result(s); t++) {
    const m = think(R.clone(s), { level: HARD, rng: dice(t) }).steps[0];
    R.play(s, m);
  }
  won = R.result(s) === 'win0';
  check(won, `hard doesn't convert a won position (result ${R.result(s)})`);
}
// 4
sameSeed(R, think, 'easy', { check });
sameSeed(R, think, 'medium', { check });
sameSeed(R, think, HARD, { check });
// 5
const me = match(R, think, 'medium', 'easy', { n: 8, seed: 1 });
const hm = match(R, think, HARD, 'medium', { n: 6, seed: 1 });
check(me >= 7, `medium only scored ${me}/8 against easy`);
check(hm >= 5, `hard only scored ${hm}/6 against medium`);
// 6
timeCap(R, think, 'hard', 400, { check });

if (fails.length) { console.error(`✗ five in a row engine: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log(`✓ five in a row engine: ${n} turns legal, fives made, fours and open threes blocked, a won position won; medium vs easy ${me}/8, hard vs medium ${hm}/6 (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
