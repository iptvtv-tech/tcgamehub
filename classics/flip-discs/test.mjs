#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  FLIP DISCS ENGINE TEST — node classics/flip-discs/test.mjs
//  Proves the computer opponent (engine.js):
//    1 · it only places discs where they flip, at every level, and passes only when it must
//    2 · Medium takes a corner that is there for the taking
//    3 · its exact ending is right: in small endings its move scores as well as a brute-force search's
//    4 · the same position, level and seed give the same move; Hard keeps to its time cap
//    5 · the levels are in order: Medium beats Easy, Hard beats Medium
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { think, LEVELS } from './engine.js';
import { legalTurns, sameSeed, match, timeCap, dice } from '../../tools/lib/duel-test.mjs';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const quickHard = { ...LEVELS.hard, nodes: 30000, exact: 8, time: false };

// 1
const n = legalTurns(R, think, ['easy', 'medium', 'hard'], { check, games: 3, every: 4, budget: { hard: quickHard } });

// 2 · a corner: side 0 can take a1 (trapping b2 between a1 and c3)
{
  const s = R.start(); s.cells.fill(0);
  s.cells[9] = 2; s.cells[18] = 1; s.cells[27] = 2; s.cells[28] = 1; s.cells[36] = 2; s.cells[35] = 1; s.cells[20] = 2; s.cells[21] = 2;
  check(think(R.clone(s), { level: 'medium', rng: dice(1) }).steps[0].sq === 0, 'medium leaves the corner');
}
// 3 · exact endings against a brute force (final disc difference with best play)
function best(s) {
  const r = R.result(s);
  if (r) return (R.count(s, s.turn) - R.count(s, 1 - s.turn));
  let b = -Infinity;
  for (const m of R.moves(s)) { const t = R.clone(s); R.play(t, m); const v = t.turn === s.turn ? best(t) : -best(t); if (v > b) b = v; }
  return b;
}
{
  let tried = 0;
  const rnd = dice(77);
  for (let g = 0; g < 6; g++) {
    const s = R.start();
    while (!R.result(s) && s.cells.filter((v) => !v).length > 7) { const l = R.moves(s); R.play(s, l[Math.floor(rnd() * l.length)]); }
    if (R.result(s) || R.moves(s)[0]?.pass) continue;
    const want = best(R.clone(s));
    const r = think(R.clone(s), { level: { ...LEVELS.hard, time: false, nodes: 1e7 }, rng: dice(g) });
    const t = R.clone(s); R.play(t, r.steps[0]);
    const got = t.turn === s.turn ? best(t) : -best(t);
    check(got === want, `ending ${g}: hard's move ends ${got}, best play ends ${want}`);
    tried++;
  }
  check(tried >= 3, `only ${tried} endings tried`);
}
// 4
sameSeed(R, think, 'medium', { check });
sameSeed(R, think, quickHard, { check });
timeCap(R, think, 'hard', 300, { check, plies: 20 });
// 5
const me = match(R, think, 'medium', 'easy', { n: 6, seed: 3 });
check(me >= 5, `medium only scored ${me}/6 against easy`);
const hm = match(R, think, { ...LEVELS.hard, nodes: 25000, exact: 8, time: false }, 'medium', { n: 4, seed: 9 });
check(hm >= 3, `hard only scored ${hm}/4 against medium`);

if (fails.length) { console.error(`✗ flip discs engine: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log(`✓ flip discs engine: ${n} turns legal at every level, corners taken, exact endings, medium ${me}/6 vs easy, hard ${hm}/4 vs medium (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
