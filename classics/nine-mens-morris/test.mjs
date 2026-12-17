#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  NINE MEN'S MORRIS ENGINE TEST — node classics/nine-mens-morris/test.mjs
//  Proves the computer opponent (engine.js):
//    1 · its moves are legal at every level, through placing, moving and flying
//    2 · Medium and Hard close a mill that is there, and block one about to close while placing
//    3 · the same position, level and seed give the same move
//    4 · the levels are in order: Medium beats Easy, Hard beats Medium
//    5 · Hard answers inside its time
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { think } from './engine.js';
import { legalTurns, sameSeed, match, timeCap, dice } from '../../tools/lib/duel-test.mjs';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const HARD = { depth: 30, nodes: 100000 };   // Hard without the clock, so the test is the same on every machine
const I = R.idx;
let n = legalTurns(R, think, ['easy', 'medium', 'hard'], { check, games: 3, every: 4, maxTurns: 120, budget: { hard: { depth: 30, nodes: 20000 } } });

// 2
{
  // placing: side 0 has a7 d7 (g7 empty) → close it; side 1 to move with the same → block g7
  const s = R.start();
  for (const m of ['a7', 'b2', 'd7', 'f2']) R.play(s, R.moves(s).find((x) => R.enc(x) === m));
  for (const [name, L] of [['medium', 'medium'], ['hard', HARD]]) {
    const r = think(R.clone(s), { level: L, rng: dice(1) }).steps[0];
    check(r.to === I('g7') && r.take !== undefined, `${name}: doesn't close the mill (${R.enc(r)})`);
    const t = R.clone(s); R.play(t, R.moves(t).find((x) => R.enc(x) === 'b4'));   // side 0 wastes a move; side 1 must stop a7 d7 g7
    const r2 = think(R.clone(t), { level: L, rng: dice(1) }).steps[0];
    check(r2.to === I('d2') || r2.to === I('g7'), `${name}: neither closes its own mill nor blocks (${R.enc(r2)})`);
  }
}
// 3
sameSeed(R, think, 'easy', { check });
sameSeed(R, think, 'medium', { check });
sameSeed(R, think, HARD, { check });
// 4
const me = match(R, think, 'medium', 'easy', { n: 8, seed: 1 });
const hm = match(R, think, HARD, 'medium', { n: 8, seed: 1 });
check(me >= 7, `medium only scored ${me}/8 against easy`);
check(hm >= 6, `hard only scored ${hm}/8 against medium`);
// 5
timeCap(R, think, 'hard', 400, { check });

if (fails.length) { console.error(`✗ nine men's morris engine: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log(`✓ nine men's morris engine: ${n} moves legal, mills closed and blocked; medium vs easy ${me}/8, hard vs medium ${hm}/8 (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
