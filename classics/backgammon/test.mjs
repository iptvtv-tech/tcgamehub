#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  BACKGAMMON ENGINE TEST — node classics/backgammon/test.mjs
//  Proves the computer opponent (engine.js):
//    1 · its turns are legal at every level: every step legal, and the turn uses all the dice it can
//    2 · Medium and Hard hit a blot when hitting is clearly best, and make a point rather than leave blots
//    3 · the same position, level and seed give the same turn
//    4 · the levels are in order over many games (dice make single games a lottery): Medium beats Easy
//        and Hard beats Medium more often than not
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { think } from './engine.js';
import { legalTurns, sameSeed, match, dice } from '../../tools/lib/duel-test.mjs';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const n = legalTurns(R, think, ['easy', 'medium', 'hard'], { check, games: 4, every: 3, maxTurns: 120 });
const empty = (turn = 0) => ({ pts: new Array(24).fill(0), bar: [0, 0], off: [0, 0], turn, dice: [], rolled: null, plies: 0, winner: -1 });
const after = (s, steps) => { const t = R.clone(s); for (const m of steps) R.play(t, R.moves(t).find((x) => R.enc(x) === R.enc(m))); return t; };

// 2 · the opening 3-1: make the 5-point (8-5 6-5)
{
  const s = R.start(); R.setDice(s, [3, 1]);
  for (const level of ['medium', 'hard']) {
    const steps = think(R.clone(s), { level, rng: dice(1) }).steps.map((m) => R.enc(m)).sort().join(' ');
    check(steps === '6-5 8-5', `${level}: opens 3-1 with ${steps}`);
  }
  // a blot of theirs in our home board within reach, and our checkers safe whatever: hit it
  const h = empty(); h.pts[7] = 3; h.pts[5] = 4; h.pts[12] = 8; h.pts[3] = -1; h.pts[23 - 0] = -14; R.setDice(h, [4, 2]);
  for (const level of ['medium', 'hard']) {
    const t = after(h, think(R.clone(h), { level, rng: dice(2) }).steps);
    check(t.bar[1] === 1, `${level}: doesn't hit a blot on its 4-point`);
  }
}
// 3
sameSeed(R, think, 'easy', { check });
sameSeed(R, think, 'medium', { check });
sameSeed(R, think, 'hard', { check });
// 4
const me = match(R, think, 'medium', 'easy', { n: 20, seed: 7 });
const hm = match(R, think, 'hard', 'medium', { n: 30, seed: 7 });
check(me >= 16, `medium only won ${me}/20 against easy`);
check(hm >= 17, `hard only won ${hm}/30 against medium`);

if (fails.length) { console.error(`✗ backgammon engine: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log(`✓ backgammon engine: ${n} turns legal, opens 3-1 with the 5-point, hits a blot; medium vs easy ${me}/20, hard vs medium ${hm}/30 (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
