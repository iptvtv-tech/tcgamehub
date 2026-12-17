#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  FOUR IN A ROW ENGINE TEST — node classics/four-in-a-row/test.mjs
//  Proves the computer opponent (engine.js):
//    1 · it only plays legal columns, at every level, in positions from random games
//    2 · Medium and Hard take a win when there is one, and block yours; they never drop under your
//        winning square when another column is safe
//    3 · the same position, level and seed always give the same disc; Hard keeps to its time cap
//    4 · the levels are in order: Medium beats Easy, Hard beats Medium over short matches
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { think, LEVELS } from './engine.js';
import { legalTurns, sameSeed, match, timeCap, dice } from '../../tools/lib/duel-test.mjs';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const quickHard = { ...LEVELS.hard, nodes: 40000, time: false };

// 1
const n = legalTurns(R, think, ['easy', 'medium', 'hard'], { check, games: 6, budget: { hard: quickHard } });

// 2 · tactics: build positions from column lists
const pos = (cols) => { const s = R.start(); for (const c of cols) R.play(s, { col: c }); return s; };
for (const level of ['medium', 'hard']) {
  const L = level === 'hard' ? quickHard : level;
  // side 0 has three across on the bottom (cols 0,1,2) with col 3 open: side 0 to move wins at 4
  const win = pos([0, 0, 1, 1, 2, 5]);
  check(think(win, { level: L, rng: dice(1) }).steps[0].col === 3, `${level}: misses a win across`);
  // side 1 to move must block col 3
  const block = pos([0, 6, 1, 6, 2]);
  check(think(block, { level: L, rng: dice(2) }).steps[0].col === 3, `${level}: doesn't block three across`);
  // up and down: side 0 has three in col 4; side 1 to move must block on top
  const tower = pos([4, 0, 4, 1, 4]);
  check(think(tower, { level: L, rng: dice(3) }).steps[0].col === 4, `${level}: doesn't block three up and down`);
}
{
  // a position where some columns hand the other side a win straight away: Hard picks a safe one
  const s = pos([0, 0, 1, 1, 2, 2, 6, 5, 5]);
  const r = think(R.clone(s), { level: quickHard, rng: dice(4) });
  const t = R.clone(s); R.play(t, r.steps[0]);
  const gives = R.moves(t).some((m) => { const u = R.clone(t); R.play(u, m); return R.result(u) === `win${t.turn}`; });
  const safe = R.moves(s).some((m) => { const u = R.clone(s); R.play(u, m); if (R.result(u)) return true; return !R.moves(u).some((mm) => { const w = R.clone(u); R.play(w, mm); return R.result(w) === `win${u.turn}`; }); });
  check(!gives || !safe, 'hard hands over a win when a safe column exists');
}

// 3
sameSeed(R, think, 'medium', { check });
sameSeed(R, think, quickHard, { check });
timeCap(R, think, 'hard', 300, { check });

// 4 · level order
const me = match(R, think, 'medium', 'easy', { n: 8, seed: 11 });
check(me >= 6, `medium only scored ${me}/8 against easy`);
const hm = match(R, think, { ...LEVELS.hard, nodes: 120000, time: false }, 'medium', { n: 6, seed: 5 });
check(hm >= 4, `hard only scored ${hm}/6 against medium`);

if (fails.length) { console.error(`✗ four in a row engine: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log(`✓ four in a row engine: ${n} turns legal at every level, wins taken and threats blocked, medium ${me}/8 vs easy, hard ${hm}/6 vs medium (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
