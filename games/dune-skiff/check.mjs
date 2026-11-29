// node games/dune-skiff/check.mjs [--seeds=40]
// Level checker for Dune Skiff. Courses are made from seeded dice (world.js makeCourse), so this
// builds every course for a spread of seeds and proves:
//   1 · each course has the checkpoint gates its number calls for, in order, on flat sand away
//       from every dune, and the finish after the last one
//   2 · the clock: each stretch is allowed its length at the course's pace of cruising speed plus
//       2 s, and the pace never asks for more than 96% of cruising speed
//   3 · nothing stands in the 45 m after the start line, the 30 m after a gate, the last 20 m before
//       the finish, or anywhere a flight off a dune can come down; rocks and cacti never overlap
//   4 · the safe line: no rock or cactus within the course's corridor of it, and it never swings
//       across faster than a skiff steers at full tuck
//   5 · every flight off a crest, at any speed from a crawl to flat out, comes down before the
//       clear sand behind that dune ends
//   6 · A FAIR CLOCK: a careful rider (steers the safe line, tucks) gets from the start and from every
//       gate to the next gate in time even after a spin-out the moment it sets off, and a cruising
//       rider who never tucks gets there too
//   7 · crystals hang over the sand (never under it), and the mirage rushes (courses 5 and 10) have
//       nothing to hit and plenty to collect
import { makeRng } from '../../assets/js/rng.js';
import { makeCourse, CourseSim, lineAt, groundAt, slopeAt, flightFrom, allow, runFor, HALF, PR, STEER_TUCK, CLEAR_START, GATE_CLEAR, BONUS_LEVELS, FINAL_LEVEL } from './world.js';

const arg = process.argv.find((a) => a.startsWith('--seeds='));
const SEEDS = arg ? +arg.slice(8) : 40;
const problems = [];
const fail = (m) => { if (problems.length < 30) problems.push(m); else if (problems.length === 30) problems.push('… and more'); };
const DT = 1 / 120;

/** A careful rider from gate k (−1: the start line) to the next gate or the finish: steers the safe
 *  line, tucks (or not), and spins out at once if `spin`. Returns the seconds to spare, or why not. */
function stretch(c, k, { tuck = true, spin = false } = {}) {
  const sim = new CourseSim(c);
  sim.gate = k; sim.lost = -1; sim.reset();
  const p = sim.p;
  if (spin) sim.spinOut([], null);
  for (let i = 0; i < 200 / DT && !sim.done; i++) {
    const want = lineAt(c.knots, p.z + Math.max(6, p.v * 0.35)), d = want - p.x;
    for (const e of sim.step({ dir: Math.abs(d) < 0.25 ? 0 : Math.sign(d), tuck, jump: false }, DT)) {
      if (e.type === 'gate' && e.k === k + 1) return { left: e.left };
      if (e.type === 'finish') return { left: e.left };
      if (e.type === 'spin') return { why: `a spin-out at z=${Math.round(p.z)} (by a ${e.by?.kind})` };
      if (e.type === 'timeout') return { why: `out of time at z=${Math.round(p.z)}` };
    }
  }
  return { why: 'never got there' };
}

let courses = 0, gates = 0, rocks = 0, cacti = 0, dunes = 0, crystals = 0, tightest = 99, tightCruise = 99, flights = 0;
for (let level = 1; level <= FINAL_LEVEL; level++) {
  const bonus = BONUS_LEVELS.includes(level);
  for (let seed = 1; seed <= SEEDS; seed++) {
    const c = makeCourse(level, makeRng(seed * 7919 + level * 31), bonus), R = c.R, tag = `course ${level} seed ${seed}`;
    courses++; crystals += c.crystals.length;
    for (const k of c.crystals) if (k.y - groundAt(c, k.z) < 0.4) fail(`${tag}: a crystal at z=${Math.round(k.z)} is under the sand`);
    if (bonus) {
      if (c.obstacles.length) fail(`${tag} (mirage rush): there is something to hit`);
      if (c.crystals.length < 300) fail(`${tag} (mirage rush): only ${c.crystals.length} crystals`);
      continue;
    }
    // 1
    if (c.gates.length !== R.gates) fail(`${tag}: ${c.gates.length} gates (the course calls for ${R.gates})`);
    gates += c.gates.length; dunes += c.dunes.length;
    let last = 0;
    for (const g of c.gates) {
      if (g.z <= last + 100) fail(`${tag}: the gate at ${g.z} is too close to the one before (${last})`);
      if (c.dunes.some((d) => g.z > d.z - 20 && g.z < d.land + 10)) fail(`${tag}: the gate at ${g.z} is on a dune or where a flight comes down`);
      last = g.z;
    }
    if (c.len <= last + 100) fail(`${tag}: the finish (${c.len}) is too close to the last gate`);
    // 2
    const stops = [0, ...c.gates.map((g) => g.z), c.len];
    const times = [c.start, ...c.gates.map((g) => g.t)];
    for (let k = 0; k < times.length; k++) {
      const want = allow(R, stops[k + 1] - stops[k]);
      if (Math.abs(times[k] - want) > 1e-9) fail(`${tag}: stretch ${k + 1} is allowed ${times[k]} s (its length at the pace says ${want})`);
    }
    if (R.pace > 0.96 + 1e-9) fail(`${tag}: the clock asks for ${Math.round(R.pace * 100)}% of cruising speed`);
    // 3
    const inFlight = (z) => c.dunes.some((d) => z > d.crest - 4 && z < d.land);
    for (const o of c.obstacles) {
      if (o.out) continue;
      if (o.kind === 'rock') rocks++; else cacti++;
      if (o.z < CLEAR_START) fail(`${tag}: a ${o.kind} at z=${Math.round(o.z)}, on the clear sand after the start line`);
      if (c.gates.some((g) => o.z > g.z - 8 && o.z < g.z + GATE_CLEAR)) fail(`${tag}: a ${o.kind} at z=${Math.round(o.z)}, by a gate`);
      if (o.z > c.len - 20) fail(`${tag}: a ${o.kind} at z=${Math.round(o.z)}, just before the finish`);
      if (inFlight(o.z)) fail(`${tag}: a ${o.kind} at z=${Math.round(o.z)}, where a flight off a dune comes down`);
      if (Math.abs(o.x) > HALF) fail(`${tag}: a ${o.kind} at x=${o.x.toFixed(1)}, outside the posts`);
      // 4
      for (let dz = -3; dz <= 3; dz += 1.5) if (Math.abs(o.x - lineAt(c.knots, o.z + dz)) < R.corridor + PR + o.r - 1e-9) { fail(`${tag}: a ${o.kind} at z=${Math.round(o.z)} stands on the safe line`); break; }
    }
    const inside = c.obstacles.filter((o) => !o.out);
    for (let i = 0; i < inside.length; i++) for (let j = i + 1; j < inside.length && inside[j].z - inside[i].z < 2.6; j++) {
      const a = inside[i], b = inside[j];
      if (Math.abs(a.x - b.x) < a.r + b.r + 0.4) fail(`${tag}: a ${a.kind} and a ${b.kind} at z=${Math.round(a.z)} stand on each other`);
    }
    let steep = 0;
    for (let z = 0; z < c.len; z += 0.5) steep = Math.max(steep, Math.abs(lineAt(c.knots, z + 0.5) - lineAt(c.knots, z)) / 0.5);
    if (steep * R.top > STEER_TUCK) fail(`${tag}: the safe line swings across at ${steep.toFixed(3)} m per m: faster than a tucked skiff steers at top speed`);
    // 5
    for (const d of c.dunes) {
      for (let v = R.cruise * 0.3; v <= R.top * 1.05 + 1e-9; v += (R.top * 1.05 - R.cruise * 0.3) / 10) {
        const y = groundAt(c, d.crest), f = flightFrom(c, d.crest, y, v, v * slopeAt(c, d.crest - 1));
        flights++;
        if (f.z > d.land) { fail(`${tag}: a flight at ${v.toFixed(0)} m/s off the dune at ${Math.round(d.z)} comes down at ${Math.round(f.z)}, past its clear sand (${Math.round(d.land)})`); break; }
      }
    }
    // 6
    for (let k = -1; k < c.gates.length; k++) {
      const a = stretch(c, k, { tuck: true, spin: true }), b = stretch(c, k, { tuck: false });
      const from = k < 0 ? 'the start line' : `gate ${k + 1}`;
      if (a.why) fail(`${tag}: a careful rider from ${from}, after a spin-out: ${a.why}`); else tightest = Math.min(tightest, a.left);
      if (b.why) fail(`${tag}: a rider who never tucks, from ${from}: ${b.why}`); else tightCruise = Math.min(tightCruise, b.left);
    }
  }
}
// (the pace itself, course by course)
for (let level = 1; level <= FINAL_LEVEL; level++) if (runFor(level).pace > runFor(level + 1).pace + 1e-9 && level < FINAL_LEVEL) fail(`course ${level + 1}: the clock is kinder than on course ${level}`);
if (problems.length) { console.log(`✗ dune-skiff courses: ${problems.length} problem(s)`); for (const p of problems) console.log('    ' + p); process.exit(1); }
console.log(`✓ dune-skiff courses — ${courses} courses built (${FINAL_LEVEL} courses × ${SEEDS} seeds): ${gates} checkpoint gates on flat sand, each stretch timed at the course's pace; ${rocks} rocks and ${cacti} cacti, none on the safe line, by a gate or where a flight comes down; ${dunes} dunes, every flight off them (${flights} speeds tried) landing on clear sand; a careful rider makes every stretch in time after a spin-out (at least ${tightest.toFixed(1)} s to spare), and so does one who never tucks (at least ${tightCruise.toFixed(1)} s); ${crystals} crystals over the sand; the mirage rushes have nothing to hit`);
