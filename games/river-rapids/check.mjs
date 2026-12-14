// node games/river-rapids/check.mjs [--levels 15] [--seeds 12]
// Proves every generated river can be run with the game's own raft (world.js):
//   · the safe line stays inside the banks (with room for the raft), is never steeper than safeSlope,
//     and keeps clear of every rock by the level's margin along the whole raft;
//   · a raft steered along the safe line runs the river from the put-in, and from every flag (where a
//     lost life starts it again), to the landing without a flip — so after any mistake the river can
//     still be finished;
//   · rocks sit in the water, never in the clear stretches after the put-in and after each flag, and
//     never on top of each other; mangoes float on the safe line; the flags sit at a quarter, a half
//     and three quarters of the way;
//   · hazards (section 2) come no earlier than their river (logs LOG_FROM, crocodiles CROC_FROM, whirlpools
//     POOL_FROM, waterfalls FALL_FROM), never in a clear stretch, and keep clear of the safe line by the
//     margin wherever the raft could touch them (a log wherever its drift has taken it, a crocodile however
//     far it has lunged); the safe line stays out of every whirlpool's pull, and every waterfall's chute
//     holds the safe line;
//   · the water (stage 2): tongues only from TONGUE_FROM, on the safe line where it runs straight and clear;
//     eddies only from EDDY_FROM, below a rock by a bank and off the safe line;
//   · the forks (stage 3): one from FORK_FROM, away from the flags, hazards, tongues and eddies; the safe line
//     takes the safe channel and the fast line the other, both clear of the island, the banks and every rock
//     (the fast line by FAST_MARGIN of the margin), never too steep; golden mangoes on the fast line; a raft
//     steered down the fast line runs the river to the landing too.
import { fastAt, forkSpan, islandW, FORK_FROM, FAST_MARGIN, paddleFor, followSpeed, makeRiver, RiverSim, riverSpec, halfAt, lineAt, safeSlope, hits, spans, reachZ, poolPull, PR, PL, CLEAR, FINAL_LEVEL, TONGUE_FROM, EDDY_FROM, TONGUE_W, LOG_FROM, CROC_FROM, POOL_FROM, FALL_FROM } from './world.js';
import { makeRng } from '../../assets/js/rng.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', FINAL_LEVEL), SEEDS = arg('--seeds', 12);

/** Run the river along its safe line from z; true when it reaches the landing without a flip. */
export function runLine(r, z = 0, line = lineAt) {
  const sim = new RiverSim(r);
  for (const f of r.flags) f.passed = f.z <= z;
  sim.start(z);
  for (let n = 0; n < 120 * 600 && !sim.done; n++) {
    const p = sim.p, z = p.z + p.v * 0.15;
    const ev = sim.step(paddleFor(p, followSpeed(p, line(r, z), line(r, z + 1) - line(r, z))));
    if (sim.flipped || ev.some((e) => e.island)) return false;
  }
  for (const f of r.flags) f.passed = false;
  return sim.done;
}

let bad = 0, n = 0, rocks = 0, runs = 0, hazards = 0;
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
    for (const q of r.fruit) if (Math.abs(q.x - (q.gold ? fastAt(r, q.z) : lineAt(r, q.z))) > 1e-9) fail(`a ${q.gold ? 'golden mango off the fast' : 'mango off the safe'} line at ${q.z.toFixed(0)} m`);
    // the hazards
    const from = { log: LOG_FROM, croc: CROC_FROM, pool: POOL_FROM, fall: FALL_FROM };
    hazards += r.hazards.length;
    for (const h of r.hazards) {
      if (level < from[h.kind]) fail(`a ${h.kind} before river ${from[h.kind]}`);
      if (clear(h.z)) fail(`a ${h.kind} in a clear stretch at ${h.z.toFixed(0)} m`);
      for (let zr = h.z - reachZ(h); zr <= h.z + reachZ(h); zr += 0.1) {
        const ln = lineAt(r, zr);
        if (spans(h, zr, r).some(([a, b]) => ln + PR + r.margin - 1e-6 > a && ln - PR - r.margin + 1e-6 < b)) { fail(`a ${h.kind} within the margin of the safe line at ${h.z.toFixed(0)} m`); break; }
      }
      if (h.kind === 'pool') for (let z = h.z - 5; z <= h.z + 5; z += 0.25) if (poolPull(h, lineAt(r, z), z)) { fail(`the safe line runs through a whirlpool's pull at ${h.z.toFixed(0)} m`); break; }
      if (h.kind === 'fall' && !(h.a < lineAt(r, h.z) && lineAt(r, h.z) < h.b)) fail(`a waterfall's chute misses the safe line at ${h.z.toFixed(0)} m`);
    }
    if (riverSpec(level).falls !== r.hazards.filter((h) => h.kind === 'fall').length) fail('the wrong number of waterfalls');
    // the water
    if (r.tongues.length && level < TONGUE_FROM) fail('a tongue too early');
    if (r.eddies.length && level < EDDY_FROM) fail('an eddy too early');
    for (const t of r.tongues) for (const o of r.rocks) if (o.z > t.z0 - 4 && o.z < t.z1 + 4 && Math.abs(o.x - lineAt(r, o.z)) < o.r + TONGUE_W) fail(`a rock in the tongue at ${o.z.toFixed(0)} m`);
    for (const e of r.eddies) for (let z = e.z0; z < e.z1; z += 0.5) if (Math.abs(lineAt(r, z) - e.x) < e.w + PR + 0.3) { fail(`an eddy on the safe line at ${z.toFixed(0)} m`); break; }
    // the forks
    if (r.forks.length !== (level >= FORK_FROM ? 1 : 0)) fail(`${r.forks.length} forks`);
    for (const f of r.forks) {
      if (r.flags.some((g) => g.z > f.z0 - 10 && g.z < f.z1 + 10)) fail(`a flag by the island at ${f.z0} m`);
      if (r.hazards.some((h) => h.z > f.zA - 8 && h.z < f.zB + 8)) fail(`a hazard in the fork at ${f.z0} m`);
      if (r.tongues.some((t) => t.z1 > f.zA && t.z0 < f.zB) || r.eddies.some((e) => e.z1 > f.zA && e.z0 < f.zB)) fail(`a tongue or eddy in the fork at ${f.z0} m`);
      for (let z = f.z0; z <= f.z1; z += 0.5) {
        const w = islandW(f, z), a = lineAt(r, z), b = fastAt(r, z);
        if (Math.sign(a) !== f.side && w > 0) { fail(`the safe line is not in the safe channel at ${z} m`); break; }
        if (w > 0 && (Math.abs(a) - w - PR < 0.6 || Math.abs(b) - w - PR < 0.6)) { fail(`a line brushes the island at ${z} m`); break; }
        if (Math.abs(b) > halfAt(r, z) - PR - 0.5) { fail(`the fast line is against the bank at ${z} m`); break; }
      }
      for (let z = f.zA; z < f.zB; z++) if (Math.abs(fastAt(r, z + 1) - fastAt(r, z)) > slope) { fail(`the fast line is too steep at ${z} m`); break; }
      for (const o of r.rocks) for (let dz = -o.r - PL - 1; dz <= o.r + PL + 1; dz += 0.25) {
        if (forkSpan(r, o.z + dz) && Math.abs(o.x - fastAt(r, o.z + dz)) < o.r + PR + r.margin * FAST_MARGIN - 1e-6) { fail(`a rock within the margin of the fast line at ${o.z.toFixed(0)} m`); break; }
        if (Math.abs(dz) <= o.r && Math.abs(o.x) - o.r * 0.6 < islandW(f, o.z + dz) - 1e-9) { fail(`a rock on the island at ${o.z.toFixed(0)} m`); break; }
      }
      if (r.fruit.filter((q) => q.gold).length < 4) fail('too few golden mangoes');
      // the fast line runs too, from the last flag before the fork
      const from = Math.max(0, ...r.flags.filter((g) => g.z < f.zA).map((g) => g.z));
      runs++; if (!runLine(r, from, fastAt)) fail(`the fast line flips from ${from} m`);
    }
    // run it, from the put-in and from every flag
    for (const z of [0, ...r.flags.map((f) => f.z)]) { runs++; if (!runLine(r, z)) fail(`the safe line flips from ${z} m`); }
  }
}
console.log(`river-rapids check: ${n} rivers, ${rocks} rocks, ${hazards} hazards, ${runs} runs along the safe line — ${bad ? bad + ' problem(s)' : 'OK'}`);
process.exit(bad ? 1 : 0);
