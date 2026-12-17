#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  MANCALA ENGINE TEST — node classics/mancala/test.mjs
//  Proves the computer opponent (engine.js):
//    1 · its turns are legal at every level and seed count: it sows again after landing in its store and
//        stops when the turn passes (or the game ends)
//    2 · Hard opens with the free turn; Medium and Hard take a big capture
//    3 · the same position, level and seed give the same turn
//    4 · the levels are in order: Medium beats Easy, Hard beats Medium
//    5 · Hard answers inside its time
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { think } from './engine.js';
import { legalTurns, sameSeed, match, timeCap, dice } from '../../tools/lib/duel-test.mjs';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const HARD = { depth: 60, nodes: 250000 };   // Hard without the clock, so the test is the same on every machine
let n = 0;
for (const seeds of ['3', '4', '6']) n += legalTurns(R, think, ['easy', 'medium', 'hard'], { check, games: 2, every: 4, opts: { seeds }, budget: { hard: HARD } });

// 2 · the opening free turn (pit 2 of four seeds lands in the store) and a big capture
{
  const s = R.start({ seeds: 4 });
  check(think(R.clone(s), { level: HARD, rng: dice(1) }).steps[0].pit === 2, 'hard: misses the opening free turn');
  const c = { pits: [0, 1, 0, 0, 1, 0, 10, 1, 1, 1, 0, 9, 1, 10], turn: 0, plies: 20, over: false, seeds: 4 };   // pit 1 → 2 (empty), across is 10 with 0… pit 4 → 5 (empty), across 7 has 1
  c.pits[10] = 0; c.pits[11] = 0; c.pits[10] = 9;   // across pit 2 is pit 10: nine seeds
  for (const level of ['medium', HARD]) check(think(R.clone(c), { level, rng: dice(1) }).steps[0].pit === 1, `${level.depth ? 'hard' : level}: misses a capture of ten`);
}
// 3
sameSeed(R, think, 'easy', { check });
sameSeed(R, think, 'medium', { check });
sameSeed(R, think, HARD, { check });
// 4
const me = match(R, think, 'medium', 'easy', { n: 8, seed: 3 });
const hm = match(R, think, HARD, 'medium', { n: 8, seed: 1 });
check(me >= 7, `medium only scored ${me}/8 against easy`);
check(hm >= 7, `hard only scored ${hm}/8 against medium`);
// 5
timeCap(R, think, 'hard', 400, { check });

if (fails.length) { console.error(`✗ mancala engine: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log(`✓ mancala engine: ${n} turns legal, free turns and captures taken; medium vs easy ${me}/8, hard vs medium ${hm}/8 (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
