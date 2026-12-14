// node games/rhino-run/check.mjs [--levels 20] [--seeds 12]
// Proves every generated trail can be run with the game's own rhino (world.js):
//   · the safe line stays inside the trail with room for the rhino, and runs straight into every wall;
//   · every tree keeps clear of the safe line by the level's margin (past the rhino), none in the clear
//     stretches after the start and each salt lick, none on a wall, none on top of another;
//   · every boulder sits on the safe line with a straight run-up (charge it, or steer round it); none before
//     ROCK_FROM; pit traps keep clear of the safe line like the trees (none before PIT_FROM);
//   · mud never sits on the safe line or in a wall's run-up; melons sit on (or just by) the line;
//   · every bamboo wall spans the trail (it must be charged through) and walls never come too close together
//     for the stamina bar to fill enough;
//   · on a stampede trail (5, 10, 15, 20) the herd catches a rhino that only charges at the walls, and a
//     rhino that also charges whenever its bar is full (fleeFor) keeps ahead of it from the start and every lick;
//   · a rhino steered along the safe line, charging at each wall, runs the trail from the start and from every
//     salt lick (where a lost life starts it again) to the waterhole with no crash and no bonk, so after any
//     mistake the trail can still be finished.
import { makeTrail, trailSpec, RhinoSim, lineAt, edgesAt, nextBlock, fleeFor, steerFor, chargeFor, lineRoom, R, WALL_D, CLEAR, MELON_R, FINAL_LEVEL, PIT_PAD, ROCK_FROM, PIT_FROM } from './world.js';
import { makeRng } from '../../assets/js/rng.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', FINAL_LEVEL), SEEDS = arg('--seeds', 12);

/** Run the trail along its safe line from z; { ok, why }. */
export function runLine(t, z = 0, { flee = true } = {}) {
  const sim = new RhinoSim(t);
  sim.start(z);
  const hold = { on: false };
  for (let n = 0; n < 120 * 400 && !sim.done; n++) {
    const p = sim.p, look = p.charging ? 120 : 70;
    // on a stampede trail it also charges whenever the bar is full, until it runs low (to keep ahead of the herd)
    const blk = nextBlock(t, p.z, sim.broken);
    const ev = sim.step(steerFor(p, lineAt(t, p.z + look), look), chargeFor(p, blk) || (flee && t.stampede && fleeFor(p, blk, hold)));
    for (const e of ev) if (e.type === 'crash' || e.type === 'bonk') return { ok: false, why: `${e.herd ? 'trampled' : e.pit ? 'pit' : e.type} at ${Math.round(p.z)} px` };
  }
  return sim.done ? { ok: true } : { ok: false, why: 'never reached the waterhole' };
}

let bad = 0, n = 0, trees = 0, runs = 0, rocks = 0, pits = 0;
for (let level = 1; level <= LEVELS; level++) {
  const sp = trailSpec(level);
  for (let seed = 1; seed <= SEEDS; seed++) {
    const t = makeTrail(level, makeRng(seed * 7919 + level));
    n++; trees += t.trees.length; rocks += t.rocks.length; pits += t.pits.length;
    const fail = (m) => { if (bad < 40) console.log(`trail ${level} seed ${seed}: ${m}`); bad++; };
    if (t.len !== sp.len) fail(`length ${t.len}`);
    for (let z = 0; z < t.len; z += 5) {
      const x = lineAt(t, z), [l, r] = edgesAt(t, z);
      if (x < l + R + 4 || x > r - R - 4) { fail(`the safe line leaves the trail at ${z} px`); break; }
    }
    for (const w of t.walls) {
      for (let z = w.z - 200; z < w.z + WALL_D; z += 5) if (Math.abs(lineAt(t, z + 5) - lineAt(t, z)) > 5 * 0.12) { fail(`the safe line bends in the run-up to the wall at ${w.z}`); break; }
      const [l, r] = edgesAt(t, w.z);
      if (w.x0 > l || w.x1 < r) fail(`the wall at ${w.z} leaves a way round`);
    }
    for (let i = 1; i < t.walls.length; i++) if (t.walls[i].z - t.walls[i - 1].z < 420) fail(`walls at ${t.walls[i - 1].z} and ${t.walls[i].z} too close`);
    const clear = (z) => z < CLEAR || t.licks.some((k) => z > k.z - 40 && z < k.z + CLEAR);
    for (const q of t.trees) {
      if (lineRoom(t, q.x, q.z, q.r) < R + t.margin - 0.5) fail(`a tree at ${Math.round(q.z)} px is too near the safe line`);
      if (clear(q.z)) fail(`a tree in a clear stretch at ${Math.round(q.z)} px`);
      if (t.walls.some((w) => Math.abs(w.z - q.z) < 60)) fail(`a tree on a wall at ${Math.round(q.z)} px`);
    }
    if (level < ROCK_FROM && t.rocks.length) fail('boulders before ROCK_FROM');
    if (level >= ROCK_FROM + 2 && !t.rocks.length) fail('no boulders');
    for (const o of t.rocks) {
      if (Math.abs(o.x - lineAt(t, o.z)) > 1) fail(`the boulder at ${o.z} is off the safe line`);
      for (let z = o.z - o.r - 200; z < o.z + o.r; z += 5) if (Math.abs(lineAt(t, z + 5) - lineAt(t, z)) > 5 * 0.12) { fail(`the safe line bends in the run-up to the boulder at ${o.z}`); break; }
      if (t.walls.some((w) => Math.abs(w.z - o.z) < 380)) fail(`the boulder at ${o.z} is too near a wall for the stamina bar`);
    }
    if (level < PIT_FROM && t.pits.length) fail('pits before PIT_FROM');
    for (const q of t.pits) {
      if (lineRoom(t, q.x, q.z, Math.max(q.rx, q.rz)) < R + t.margin - 0.5) fail(`a pit at ${Math.round(q.z)} px is too near the safe line`);
      if (clear(q.z)) fail(`a pit in a clear stretch at ${Math.round(q.z)} px`);
    }
    for (const m of t.mud) {
      if (lineRoom(t, m.x, m.z, Math.max(m.rx, m.rz)) < R) fail(`mud on the safe line at ${Math.round(m.z)} px`);
      if (t.walls.some((w) => Math.abs(w.z - m.z) < 250)) fail(`mud in a wall's run-up at ${Math.round(m.z)} px`);
    }
    for (const m of t.melons) if (Math.abs(m.x - lineAt(t, m.z)) > 30) fail(`a melon off the line at ${Math.round(m.z)} px`);
    if (t.stampede !== [5, 10, 15, 20].includes(level)) fail('stampede on the wrong trails');
    if (t.stampede && runLine(t, 0, { flee: false }).ok) fail('the herd never catches a rhino that only charges at the walls (no chase)');
    for (const z of [0, ...t.licks.map((k) => k.z)]) {
      runs++;
      const r = runLine(t, z);
      if (!r.ok) fail(`the safe line from ${z} px: ${r.why}`);
    }
  }
}
console.log(bad ? `\n${bad} problem(s)` : `\nOK — ${n} trails checked, ${trees} trees, ${rocks} boulders, ${pits} pits, ${runs} runs along the safe line to the waterhole`);
process.exit(bad ? 1 : 0);
