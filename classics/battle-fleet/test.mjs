#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  BATTLE FLEET ENGINE TEST — node classics/battle-fleet/test.mjs
//  Proves the computer opponent (engine.js):
//    1 · it places a legal fleet, and only ever fires at squares it hasn't fired at
//    2 · it never peeks: swap the hidden fleet for another and it fires at the same square
//    3 · after a hit, Medium and Hard fire next to it; once a ship is in a line, along the line
//    4 · the levels are in order: shots to sink a whole fleet, Hard < Medium < Easy, and Hard beats Easy
//        in most games
//    5 · the same position, level and seed give the same shot
// ─────────────────────────────────────────────────────────────
import * as R from './rules.js';
import { think } from './engine.js';
import { dice } from '../../tools/lib/duel-test.mjs';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const S = R.unsq;
const game = (rng) => { const s = R.start(); R.play(s, { fleet: R.randomFleet(rng) }); R.play(s, { fleet: R.randomFleet(rng) }); return s; };

// 1
for (const level of ['easy', 'medium', 'hard']) {
  const f = think(R.start(), { level, rng: dice(3) }).steps[0].fleet;
  check(f && R.makeFleet(f.map((x) => ({ start: x.start, dir: x.dir }))), `${level}: placed a fleet that breaks the rules`);
}
// 4 (and 1 and 2 along the way): side 0 fires until the fleet is sunk
const avg = {};
for (const level of ['easy', 'medium', 'hard']) {
  let total = 0;
  for (let g = 0; g < 60; g++) {
    const rng = dice(1000 + g), s = game(rng);
    let n = 0;
    while (!R.result(s) && n < 100) {
      s.turn = 0;
      const pos = R.clone(s), seed = g * 1000 + n;
      const m = think(pos, { level, rng: dice(seed) }).steps[0];
      if (!check(m.fire >= 0 && s.seen[0][m.fire] === R.UNKNOWN, `${level}: fired at a square it knew (game ${g})`)) break;
      if (n % 7 === 3) {
        const other = R.clone(s); other.fleets[1] = R.randomFleet(dice(seed + 1));
        check(think(other, { level, rng: dice(seed) }).steps[0].fire === m.fire, `${level}: its shot changed with the hidden fleet (game ${g})`);
      }
      R.play(s, m); n++;
    }
    total += n;
  }
  avg[level] = total / 60;
}
check(avg.hard < avg.medium - 2 && avg.medium < avg.easy - 8, `shots to sink a fleet: easy ${avg.easy.toFixed(1)}, medium ${avg.medium.toFixed(1)}, hard ${avg.hard.toFixed(1)}`);
// hard vs easy, both firing in turn
let wins = 0;
for (let g = 0; g < 30; g++) {
  const rng = dice(500 + g), s = game(rng), lv = g % 2 ? ['easy', 'hard'] : ['hard', 'easy'];
  for (let n = 0; n < 300 && !R.result(s); n++) R.play(s, think(R.clone(s), { level: lv[s.turn], rng: dice(g * 977 + n) }).steps[0]);
  if (R.result(s) === `win${g % 2 ? 1 : 0}`) wins++;
}
check(wins >= 21, `hard beat easy in only ${wins} of 30 games`);
// 3
{
  const s = R.start(); R.play(s, { fleet: R.randomFleet(dice(1)) }); R.play(s, { fleet: R.parseLayout('c5h.a1h.a3h.h3v.j9v') });
  s.seen[0][S('e5')] = R.HIT;   // the flagship (c5–g5) hit in the middle
  for (const level of ['medium', 'hard']) {
    const f = think(R.clone(s), { level, rng: dice(2) }).steps[0].fire;
    check([S('d5'), S('f5'), S('e6'), S('e4')].includes(f), `${level}: after a hit fired at ${R.sq(f)}`);
  }
  s.seen[0][S('f5')] = R.HIT;
  for (const level of ['medium', 'hard']) {
    const f = think(R.clone(s), { level, rng: dice(2) }).steps[0].fire;
    check([S('d5'), S('g5')].includes(f), `${level}: with two hits in a line fired at ${R.sq(f)}`);
  }
}
// 5
for (const level of ['easy', 'medium', 'hard']) {
  const s = game(dice(9)); for (let k = 0; k < 6; k++) R.play(s, think(R.clone(s), { level, rng: dice(k) }).steps[0]);
  check(think(R.clone(s), { level, rng: dice(42) }).steps[0].fire === think(R.clone(s), { level, rng: dice(42) }).steps[0].fire, `${level}: the same seed gave two shots`);
}

if (fails.length) { console.error(`✗ battle fleet engine: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log(`✓ battle fleet engine: legal fleets and shots, never peeks, follows hits; shots to sink a fleet: easy ${avg.easy.toFixed(1)}, medium ${avg.medium.toFixed(1)}, hard ${avg.hard.toFixed(1)}; hard beat easy ${wins}/30 (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
