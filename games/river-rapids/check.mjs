// node games/river-rapids/check.mjs [--levels 15] [--seeds 12]
// Proves every generated river can be run with the game's own raft (world.js):
//   · the safe line stays inside the banks (with room for the raft), is never steeper than safeSlope,
//     and keeps clear of every rock by the level's margin along the whole raft;
//   · a raft steered along the safe line runs the river from the put-in, and from every flag (where a
//     lost life starts it again), to the landing without a flip — so after any mistake the river can
//     still be finished;
//   · rocks sit in the water, never in the clear stretches after the put-in and after each flag, and
//     never on top of each other; mangoes float on the safe line; the flags sit at a quarter, a half
//     and three quarters of the way.
import { makeRiver, RiverSim, riverSpec, halfAt, lineAt, safeSlope, hits, PR, PL, CLEAR, FINAL_LEVEL } from './world.js';
import { makeRng } from '../../assets/js/rng.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', FINAL_LEVEL), SEEDS = arg('--seeds', 12);

/** Run the river along its safe line from z; true when it reaches the landing without a flip. */
export function runLine(r, z = 0) {
  const sim = new RiverSim(r);
  for (const f of r.flags) f.passed = f.z <= z;
  sim.start(z);
  for (let n = 0; n < 120 * 600 && !sim.done; n++) {
    const p = sim.p, tgt = lineAt(r, p.z + p.v * 0.12), d = tgt - p.x - p.vx * 0.1;
    sim.step(Math.abs(d) < 0.05 ? 0 : Math.sign(d));
    if (sim.flipped) return false;
  }
  for (const f of r.flags) f.passed = false;
  return sim.done;
}

let bad = 0, n = 0, rocks = 0, runs = 0;
for (let level = 1; level <= LEVELS; level++) {
  const sp = riverSpec(level);
  for (let seed = 1; seed <= SEEDS; seed++) {
    const r = makeRiver(level, makeRng(seed * 7919 + level));
    n++; rocks += r.rocks.length;
    const fail = (m) => { if (bad < 40) console.log(`river ${level} seed ${seed}: ${m}`); bad++; };
    if (r.len !== sp.len) fail(`length ${r.len}`);
    if (r.flags.map((f) => f.z).join() !== [0.25, 0.5, 0.75].map((k) => Math.round(r.len * k)).join()) fail('flags out of place');
    // the safe line
    const slope = safeSlope(r.v) * 1.02;
    for (let z = 0; z < r.len; z++) {
      const x = lineAt(r, z), room = halfAt(r, z) - PR;
      if (Math.abs(x) > room - 0.5) { fail(`the safe line is against the bank at ${z} m`); break; }
      if (Math.abs(lineAt(r, z + 1) - x) > slope) { fail(`the safe line is too steep at ${z} m`); break; }
    }
    // the rocks
    const clear = (z) => z < CLEAR || r.flags.some((f) => z >= f.z - 6 && z < f.z + CLEAR) || z > r.len - 25;
    for (const o of r.rocks) {
      if (clear(o.z)) fail(`a rock in a clear stretch at ${o.z.toFixed(0)} m`);
      if (Math.abs(o.x) > halfAt(r, o.z) - o.r * 0.3 + 1e-9) fail(`a rock in the bank at ${o.z.toFixed(0)} m`);
      for (let dz = -o.r - PL - 1; dz <= o.r + PL + 1; dz += 0.25) {
        if (Math.abs(o.x - lineAt(r, o.z + dz)) < o.r + PR + r.margin - 1e-6) { fail(`a rock within the margin of the safe line at ${o.z.toFixed(0)} m`); break; }
        if (hits(o, lineAt(r, o.z + dz), o.z + dz)) { fail(`a rock on the safe line at ${o.z.toFixed(0)} m`); break; }
      }
    }
    for (let i = 1; i < r.rocks.length; i++) if (r.rocks[i].z < r.rocks[i - 1].z) fail('rocks out of order');
    for (const q of r.fruit) if (Math.abs(q.x - lineAt(r, q.z)) > 1e-9) fail(`a mango off the line at ${q.z.toFixed(0)} m`);
    // run it, from the put-in and from every flag
    for (const z of [0, ...r.flags.map((f) => f.z)]) { runs++; if (!runLine(r, z)) fail(`the safe line flips from ${z} m`); }
  }
}
console.log(`river-rapids check: ${n} rivers, ${rocks} rocks, ${runs} runs along the safe line — ${bad ? bad + ' problem(s)' : 'OK'}`);
process.exit(bad ? 1 : 0);
