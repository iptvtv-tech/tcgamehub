#!/usr/bin/env node
// Difficulty standard: the zone bands in assets/js/games.js (zoneBand, CURVE) give the numbers the
// owner chose on 5 Dec 2026 (claude/difficulty-standard.md), every zone in ZONES has a band, and each
// zone is harder than the one before. tools/bench.mjs reports every game against these.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, reporter } from './lib/headless.mjs';

const { ZONES, zoneBand, CURVE } = await import(pathToFileURL(path.join(ROOT, 'assets/js/games.js')).href);
const t = reporter('check-bands');
const r = (x) => Math.round(x * 100);
// the table the owner chose: zone → target, low edge, high edge (percent)
const CHOSEN = { 1: [65, 55, 75], 2: [55, 45, 65], 3: [47, 37, 57], 4: [41, 31, 51], 5: [35, 25, 45], 6: [31, 21, 41], 7: [28, 18, 38] };
for (const [z, [target, lo, hi]] of Object.entries(CHOSEN)) {
  const b = zoneBand(+z);
  t.check(r(b.target) === target && r(b.lo) === lo && r(b.hi) === hi, `zone ${z} band is ${target}% (${lo}–${hi}%), got ${r(b.target)}% (${r(b.lo)}–${r(b.hi)}%)`);
}
let prev = null;
for (const z of ZONES) {
  const b = zoneBand(z.n);
  t.check(Number.isFinite(b.target) && b.lo < b.target && b.target < b.hi, `zone ${z.n} has a band`);
  if (prev) t.check(b.target < prev.target, `zone ${z.n} is harder than zone ${z.n - 1}`);
  prev = b;
}
for (let z = 1; z <= 60; z++) t.check(zoneBand(z).lo >= 0.15 - 1e-9, `zone ${z}: the band's low edge never goes under 15%`);
// the judgements (tools/lib/standard.mjs): the band is enforced, an approved exception widens it,
// puzzles are judged by their own yardstick, and the skill sweep is judged on lives (11 Dec 2026)
const { bandFor, verdictFor, outOfBand, respondsToSkill } = await import(pathToFileURL(path.join(ROOT, 'tools/lib/standard.mjs')).href);
const z6 = bandFor(zoneBand, 6, null), dune = bandFor(zoneBand, 6, { hi: 0.5, why: 'test' });
t.check(verdictFor(0.33, z6, false) === 'in band' && verdictFor(z6.lo, z6, false) === 'in band' && verdictFor(z6.hi, z6, false) === 'in band', 'a share on the band edges is in band');
t.check(outOfBand(verdictFor(0.2, z6, false)) && outOfBand(verdictFor(0.47, z6, false)), 'a share out of its zone band fails (too hard / too easy)');
t.check(!outOfBand(verdictFor(0.47, dune, false)) && outOfBand(verdictFor(0.53, dune, false)) && dune.approved, "an owner-approved exception widens the band, and only that far");
t.check(!outOfBand(verdictFor(1, z6, true)) && verdictFor(1, z6, true) === 'puzzle', 'an undo puzzle is not judged on the band');
t.check(!outOfBand(verdictFor(0.9, bandFor(zoneBand, null, null), false)), 'a game outside the zones has no band');
t.check(respondsToSkill(1.89, 0.86) && !respondsToSkill(1.1, 1.0) && !respondsToSkill(0.15, 0.05) && respondsToSkill(0.3, 0.05), 'skill response is judged on lives a level (weak > 1.25 × strong + 0.1)');
t.check(CURVE.firstLevel === 0.5 && CURVE.wallStep === 2 && CURVE.climb === 1 && CURVE.ceiling === 6, 'curve rules: level 1 ≤ 0.5, wall step 2, climb 1, ceiling 6');
t.done();
