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
t.check(CURVE.firstLevel === 0.5 && CURVE.wallStep === 2 && CURVE.climb === 1 && CURVE.ceiling === 6, 'curve rules: level 1 ≤ 0.5, wall step 2, climb 1, ceiling 6');
t.done();
