// node games/frost-catapult/check.mjs [--levels 20]
// Proves every level (world.js levelPlan, the same for every player) is fair:
//   · the plan is sound: the spec's imps are there, no two blocks overlap, everything is on the field
//     and clear of the catapult's first stretch of flight;
//   · it STANDS UP on its own: left alone for 8 seconds nothing moves, nothing wakes and no imp freezes;
//   · it can be WON AFTER A WASTED SHOT: with one snowball thrown away, a solver (bot.js: every target a
//     player would aim at, each shot tried out on a copy of the level, the best one kept) still freezes
//     every imp with the snowballs left;
//   · it isn't over-generous: the level gives at most two snowballs more than the solver needs
//     (its middle result of three clean tries: one shot can fall luckily or unluckily).
import { Sim, levelPlan, FINAL_LEVEL, GROUND_Y, FIELD_W, LAUNCH, PHYS_DT } from './world.js';
import { candidates, lookAhead, fallback } from './bot.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', FINAL_LEVEL);
let bad = 0;
const fail = (L, msg) => { if (bad < 40) console.log(`level ${L}: ${msg}`); bad++; };

/** Play a level out with the solver; returns { won, used }. waste = throw the first snowball away. */
export function solve(L, { waste = false, firstPick = 0 } = {}) {
  const sim = new Sim(L);
  let used = 0, first = true;
  if (waste) { sim.fire(0.15, 0.25, 8); used++; }
  for (let guard = 0; guard < 20000 && !sim.won() && !sim.lost(); guard++) {
    if (sim.ready()) {
      const list = candidates(sim, { perTarget: 2, maxTargets: 6 });
      let shot;
      if (!list.length) shot = fallback(sim);
      else if (first && firstPick) shot = list[Math.min(firstPick, list.length - 1)];
      else shot = lookAhead(sim, list).shot;
      first = false;
      if (!shot) break;
      sim.fire(shot.angle, shot.pull, shot.r); used++;
    }
    sim.step(PHYS_DT);
  }
  return { won: sim.won(), used, left: sim.impsLeft() };
}

const t0 = Date.now();
const rows = [];
for (let L = 1; L <= LEVELS; L++) {
  const plan = levelPlan(L);
  // the plan
  if (!plan.imps.length) fail(L, 'no imps');
  for (let i = 0; i < plan.blocks.length; i++) {
    const a = plan.blocks[i];
    if (a.x - a.hx < LAUNCH.x + 300 || a.x + a.hx > FIELD_W + 40) fail(L, `a block at x ${a.x} is off the field or too near the catapult`);
    if (a.y + a.hy > GROUND_Y + 0.01) fail(L, `a block at y ${a.y} is under the ground`);
    for (let j = i + 1; j < plan.blocks.length; j++) {
      const b = plan.blocks[j];
      if (Math.abs(a.x - b.x) < a.hx + b.hx - 0.5 && Math.abs(a.y - b.y) < a.hy + b.hy - 0.5) fail(L, `blocks overlap at (${a.x}, ${a.y}) and (${b.x}, ${b.y})`);
    }
  }
  // it stands up
  const sim = new Sim(L);
  const before = sim.snapshot();
  for (let t = 0; t < 8; t += PHYS_DT) sim.step(PHYS_DT);
  const after = sim.snapshot();
  const moved = Math.max(0, ...after.map((p, k) => Math.hypot(p.x - before[k].x, p.y - before[k].y)));
  if (moved > 1) fail(L, `left alone, something moved ${moved.toFixed(1)} px`);
  if (sim.world.awake()) fail(L, 'left alone, the level never settles');
  if (sim.impsLeft() !== plan.imps.length) fail(L, 'left alone, an imp froze');
  // it can be won after a wasted shot (the solver gets a second and third way in if the first fails)
  let res = solve(L, { waste: true });
  for (let k = 1; !res.won && k <= 4; k++) res = solve(L, { waste: true, firstPick: k });
  if (!res.won) fail(L, `after a wasted snowball the solver can't win it (${res.left} imp(s) left)`);
  const tries = [0, 1, 2].map((k) => solve(L, { firstPick: k })).map((r) => (r.won ? r.used : Infinity)).sort((a, b) => a - b);
  const need = tries[1];
  const clean = { won: need < Infinity, used: need };
  if (plan.shots - need > 2) fail(L, `${plan.shots} snowballs, but the solver needs only ${need} (tries ${tries.join(', ')})`);
  rows.push(`L${L}: ${plan.imps.length} imps, ${plan.shots} snowballs, solver ${clean.won ? clean.used : 'x'} [${tries.join(',')}] (after a waste ${res.won ? res.used : 'x'})`);
}
if (process.argv.includes('--verbose')) console.log(rows.join('\n'));
if (bad) { console.log(`✗ frost-catapult levels: ${bad} problem(s)`); process.exit(1); }
console.log(`✓ frost-catapult levels: ${LEVELS} levels stand up and can be won after a wasted snowball (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
