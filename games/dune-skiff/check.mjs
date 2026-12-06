// node games/dune-skiff/check.mjs [--seeds=40]
// Level checker for Dune Skiff. Courses are made from seeded dice (world.js makeCourse), so this
// builds every course for a spread of seeds and proves:
//   1 · each course has the checkpoint gates its number calls for, in order, on flat sand away
//       from every dune, and the finish after the last one
//   2 · the clock: each stretch is allowed its length at the course's pace of cruising speed plus
//       2 s, and the pace never asks for more than PACE_MAX (92%) of a tucked skiff's speed (up to
//       course NO_TUCK_UNTIL (2), no more than 96% of cruising speed, so a skiff that never tucks can make it); from
//       course 3, less the time the bursts of speed on its safe line save (burstsIn, 6 Dec 2026)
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
//   8 · THE SUN (section 2): every course has its oases and spires; an oasis lies inside the posts,
//       off the safe line, with nothing standing in or around it; a spire's shadow crosses the course
//       away from the gates; ice blocks float over the sand (on the safe line, never where a flight
//       would carry you over them); and a careful rider on the safe line never gets too hot — from
//       the start, cruising or tucked, and from every gate after a lost life
//   9 · QUICKSAND AND RUINS (section 3): every course has the pits, walls, avenues and fallen columns
//       its number calls for; a pit beside the safe line never reaches it; a pit right across the
//       course has 45 m of clear sand before it and 30 m after, and a jump taken in time carries a
//       skiff over it at a crawl after a spin-out (70% of cruising), cruising and flat out, with at
//       least a fifth of a second to time it; a wall's arch is on the safe line, with nothing else
//       within 18 m before it or 10 m after; pillars line the safe line without standing on it;
//       fallen columns are low enough to jump; and the careful rider (who jumps the wide pits)
//       never sinks and never hits the wall
//  10 · DESERT CREATURES (section 4): every course has the scorpions and sand worms its number calls
//       for; a worm comes up on alternate sides of its stretch, its body never reaching the safe
//       line's clear sand, with nothing else standing within a few metres of it; a scorpion lies in
//       clear sand, never by a pit, a pillar, a wall or a worm; and the careful rider (who jumps a
//       scorpion in its way) is never stung and never hits a worm, from the start, from every gate,
//       after a spin-out and after a lost life
//  11 · BOOST PADS (more to do, section 1): on the safe line, on flat sand, clear of everything
//  12 · RIVALS (more to do, section 2): from course 2 the course has its rivals (two, three from course
//       6), each lane on the safe line's clear sand, each pace a little over cruising and well under a
//       tucked skiff's; the careful rider of 6 rides with them on the course (bumps and slipstreams
//       and all)
//  13 · SANDSTORMS AND TREASURE (more to do, section 4): from course 4 the course has its storms, apart
//       from each other, their wind no more than WIND_MAX (and the careful rider of 6 rides through
//       them); every course has its treasure chests, inside the posts and off the safe line's clear
//       sand, never on a dune, by a wall, a gate, a pit, an oasis or a worm, nor with a rock or cactus
//       beside it
import { makeRng } from '../../assets/js/rng.js';
import { makeCourse, CourseSim, burstsIn, lineAt, groundAt, slopeAt, flightFrom, allow, runFor, HALF, PR, STEER_TUCK, CLEAR_START, GATE_CLEAR, HOT, HOP_VY, GRAV, COLUMN_H, ARCH_SPARE, NO_TUCK_PACE, NO_TUCK_UNTIL, PACE_MAX, TUCK, BOOST_K, PAD_L, PAD_W, laneAt, RIVAL_OFF, WIND_MAX, CHEST_R, SCORP_R, SCORP_V, WORM_R, BONUS_LEVELS, FINAL_LEVEL } from './world.js';

const arg = process.argv.find((a) => a.startsWith('--seeds='));
const SEEDS = arg ? +arg.slice(8) : 40;
const problems = [];
const fail = (m) => { if (problems.length < 30) problems.push(m); else if (problems.length === 30) problems.push('… and more'); };
const DT = 1 / 120;
/** The careful rider's jump: over a pit right across the course, timed to come down in the middle of
 *  the clear sand past it; and over a scorpion that will be in its way, timed to be at the top of the
 *  hop as it passes over. */
function jumpNow(c, p) {
  if (p.air || p.sand || p.spinT > 0) return false;
  const q = c.pits.find((k) => k.wide && k.z + k.l > p.z);
  if (q) { const d = q.z - p.z, far = p.v * 2 * HOP_VY / GRAV; if (d > 0 && d <= (far - q.l) / 2) return true; }
  for (const s of c.scorpions) {
    const ahead = s.z - p.z;
    if (s.state !== 'walk' || ahead <= 0 || ahead > 0.375 * p.v) continue;
    const T = ahead / Math.max(1, p.v);
    if (Math.abs(s.x + s.dir * SCORP_V * T - (p.x + p.vx * T)) < SCORP_R + PR + 0.6) return true;
  }
  return false;
}

/** A careful rider from gate k (−1: the start line) to the next gate or the finish: steers the safe
 *  line, tucks (or not), and spins out at once if `spin`. Returns the seconds to spare, or why not.
 *  (`lost`: the lives the course has cost before this, so the restart's heat and mercy apply.) */
function stretch(c, k, { tuck = true, spin = false, lost = 0, peak = null } = {}) {
  for (const b of c.ice) b.got = false;
  const sim = new CourseSim(c);
  sim.gate = k; sim.lost = lost - 1; sim.reset(); sim.clock -= lost * 4; sim.peak = 0;      // (the mercy seconds are not counted here)
  const p = sim.p;
  if (spin) sim.spinOut([], null);
  for (let i = 0; i < 200 / DT && !sim.done; i++) {
    const want = lineAt(c.knots, p.z + Math.max(6, p.v * 0.35)), d = want - p.x;
    for (const e of sim.step({ dir: Math.abs(d) < 0.25 ? 0 : Math.sign(d), tuck, jump: jumpNow(c, p) }, DT)) {
      if (e.type === 'sink') return { why: `sank in quicksand at z=${Math.round(p.z)}` };
      if (e.type === 'gate' && e.k === k + 1) { if (peak) peak.v = Math.max(peak.v, sim.peak); return { left: e.left }; }
      if (e.type === 'finish') { if (peak) peak.v = Math.max(peak.v, sim.peak); return { left: e.left }; }
        if (e.type === 'spin') return { why: `a spin-out at z=${Math.round(p.z)} (by a ${e.by?.kind})` };
      if (e.type === 'timeout') return { why: `out of time at z=${Math.round(p.z)}` };
    }
  }
  return { why: 'never got there' };
}

let scorpN = 0, wormN = 0, stung = 0, padsN = 0, rivalsN = 0, stormsN = 0, chestsN = 0, chestsIn = 0;
let courses = 0, gates = 0, rocks = 0, cacti = 0, dunes = 0, crystals = 0, tightest = 99, tightCruise = 99, flights = 0, oases = 0, spires = 0, blocks = 0, hottest = 0, pitsN = 0, wallsN = 0, pillarsN = 0, columnsN = 0, jumpWin = 9;
/** A careful rider over the whole course from the start (picking up the ice on the safe line): its peak heat. */
function wholeCourse(c, tuck) {
  for (const b of c.ice) b.got = false;
  const sim = new CourseSim(c), p = sim.p;
  for (let i = 0; i < 300 / DT && !sim.done; i++) {
    const d = lineAt(c.knots, p.z + Math.max(6, p.v * 0.35)) - p.x;
    for (const e of sim.step({ dir: Math.abs(d) < 0.25 ? 0 : Math.sign(d), tuck, jump: jumpNow(c, p) }, DT)) {
      if (e.type === 'sink') return 9;
      if (e.type === 'spin') { wholeCourse.why = `${e.by?.kind} at z=${Math.round(p.z)}`; return 8; }
    }
  }
  return sim.peak;
}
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
      const want = allow(R, stops[k + 1] - stops[k], burstsIn(c, stops[k], stops[k + 1]));
      if (Math.abs(times[k] - want) > 1e-9) fail(`${tag}: stretch ${k + 1} is allowed ${times[k]} s (its length at the pace says ${want})`);
    }
    if (R.pace > TUCK * PACE_MAX + 1e-9) fail(`${tag}: the clock asks for ${Math.round(R.pace / TUCK * 100)}% of a tucked skiff's speed`);
    if (level <= NO_TUCK_UNTIL && R.pace > NO_TUCK_PACE + 1e-9) fail(`${tag}: the clock asks for ${Math.round(R.pace * 100)}% of cruising speed (a skiff that never tucks could not make it)`);
    // 3
    const inFlight = (z) => c.dunes.some((d) => z > d.crest - 4 && z < d.land);
    for (const o of c.obstacles) {
      if (o.out) continue;
      if (o.kind === 'rock') rocks++; else if (o.kind === 'cactus') cacti++;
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
      for (let v = R.cruise * 0.3; v <= R.top * 1.05 + 1e-9; v += (R.top * 1.05 - R.cruise * 0.3) / 10) {      // (a boosted skiff takes off no faster: AIR_MAX)
        const y = groundAt(c, d.crest), f = flightFrom(c, d.crest, y, v, v * slopeAt(c, d.crest - 1));
        flights++;
        if (f.z > d.land) { fail(`${tag}: a flight at ${v.toFixed(0)} m/s off the dune at ${Math.round(d.z)} comes down at ${Math.round(f.z)}, past its clear sand (${Math.round(d.land)})`); break; }
      }
    }
    // 8
    if (c.oases.length !== R.oases) fail(`${tag}: ${c.oases.length} oases (the course calls for ${R.oases})`);
    if (c.spires.length !== R.spires) fail(`${tag}: ${c.spires.length} spires (the course calls for ${R.spires})`);
    oases += c.oases.length; spires += c.spires.length; blocks += c.ice.length;
    for (const q of c.oases) {
      if (Math.abs(q.x) + q.w > HALF) fail(`${tag}: the oasis at z=${Math.round(q.z)} reaches past the posts`);
      for (let dz = 0; dz <= q.l; dz += 1) if (Math.abs(q.x - lineAt(c.knots, q.z + dz)) < R.corridor + PR + q.w - 0.01) { fail(`${tag}: the oasis at z=${Math.round(q.z)} lies on the safe line`); break; }
      const in_ = c.obstacles.find((o) => !o.out && o.z > q.z - 6 && o.z < q.z + q.l + 6 && Math.abs(o.x - q.x) < q.w + o.r + 2.5);
      if (in_) fail(`${tag}: a ${in_.kind} stands in or right by the oasis at z=${Math.round(q.z)}`);
      if (inFlight(q.z) || inFlight(q.z + q.l)) fail(`${tag}: the oasis at z=${Math.round(q.z)} lies where a flight comes down`);
    }
    for (const q of c.spires) if (c.gates.some((g) => Math.abs(g.z - q.z) < 30)) fail(`${tag}: a spire's shadow lies across the gate at ${q.z}`);
    for (const b of c.ice) {
      if (b.y - groundAt(c, b.z) < 0.4) fail(`${tag}: an ice block at z=${Math.round(b.z)} is under the sand`);
      if (b.line && inFlight(b.z)) fail(`${tag}: the ice block at z=${Math.round(b.z)} on the safe line is where a flight would carry you over it`);
    }
    for (const tuck of [false, true]) {
      const h = wholeCourse(c, tuck);
      if (h === 9) fail(`${tag}: a careful ${tuck ? 'tucked' : 'cruising'} rider on the safe line sinks in quicksand`);
      else if (h === 8) fail(`${tag}: a careful ${tuck ? 'tucked' : 'cruising'} rider on the safe line spins out (${wholeCourse.why})`);
      else { hottest = Math.max(hottest, h); if (h > HOT) fail(`${tag}: a careful ${tuck ? 'tucked' : 'cruising'} rider on the safe line gets too hot (${h.toFixed(2)})`); }
    }
    // 9
    const wide = c.pits.filter((q) => q.wide), side = c.pits.filter((q) => !q.wide);
    if (wide.length !== R.wide) fail(`${tag}: ${wide.length} pits right across (the course calls for ${R.wide})`);
    if (side.length !== R.pits) fail(`${tag}: ${side.length} pits beside the line (the course calls for ${R.pits})`);
    if (c.walls.length !== R.walls) fail(`${tag}: ${c.walls.length} walls (the course calls for ${R.walls})`);
    const pillars = c.obstacles.filter((o) => o.kind === 'pillar'), columns = c.obstacles.filter((o) => o.kind === 'column');
    if (c.avenues.length !== R.avenues) fail(`${tag}: ${c.avenues.length} avenues of pillars (the course calls for ${R.avenues})`);
    for (const a of c.avenues) { const n = pillars.filter((o) => o.z >= a.z && o.z <= a.z + a.l).length; if (n < 3) fail(`${tag}: the avenue at z=${a.z} has only ${n} pillars`); }
    if (columns.length !== R.columns) fail(`${tag}: ${columns.length} fallen columns (the course calls for ${R.columns})`);
    for (const o of columns) if (o.h > COLUMN_H || o.h > 1) fail(`${tag}: a fallen column at z=${Math.round(o.z)} is too tall to jump`);
    pitsN += c.pits.length; wallsN += c.walls.length; pillarsN += pillars.length; columnsN += columns.length;
    for (const q of side) for (let dz = 0; dz <= q.l; dz += 0.5) {
      const x = lineAt(c.knots, q.z + dz);
      if (x + R.corridor + PR > q.x0 && x - R.corridor - PR < q.x1) { fail(`${tag}: the pit at z=${q.z} reaches the safe line`); break; }
    }
    for (const q of wide) {
      const near = c.obstacles.find((o) => !o.out && o.z > q.z - 45 && o.z < q.z + q.l + 30);
      if (near) fail(`${tag}: a ${near.kind} stands in the clear sand around the pit at z=${q.z}`);
      if (c.dunes.some((d) => q.z + q.l + 30 > d.z - 10 && q.z - 45 < d.land + 6)) fail(`${tag}: the pit at z=${q.z} is too near a dune`);
      // a jump carries a skiff over it: at a crawl after a spin-out, cruising, and flat out
      for (const v of [R.cruise * 0.7, R.cruise, R.top]) {
        const T = 2 * HOP_VY / GRAV, far = v * T, win = (far - q.l) / v;
        if (win < 0.2) fail(`${tag}: at ${v.toFixed(0)} m/s a jump gives only ${win.toFixed(2)} s to clear the pit at z=${q.z} (${q.l} m)`);
        else jumpWin = Math.min(jumpWin, win);
      }
    }
    for (const w of c.walls) {
      if (Math.abs(w.x - lineAt(c.knots, w.z)) > 1e-6 || w.half < R.corridor + PR + ARCH_SPARE - 1e-9) fail(`${tag}: the arch in the wall at z=${w.z} is not on the safe line, or too narrow`);
      const near = c.obstacles.find((o) => !o.out && o.z > w.z - 18 && o.z < w.z + 10);
      if (near) fail(`${tag}: a ${near.kind} stands within 18 m before or 10 m after the wall at z=${w.z}`);
    }
    for (const o of pillars) for (let dz = -3; dz <= 3; dz += 1.5) if (Math.abs(o.x - lineAt(c.knots, o.z + dz)) < R.corridor + PR + o.r - 1e-9) { fail(`${tag}: a pillar at z=${Math.round(o.z)} stands on the safe line`); break; }
    // 10
    if (c.scorpions.length !== R.scorpions) fail(`${tag}: ${c.scorpions.length} scorpions (the course calls for ${R.scorpions})`);
    if (c.worms.length !== R.worms * R.rises) fail(`${tag}: a sand worm comes up ${c.worms.length} times (the course calls for ${R.worms} × ${R.rises})`);
    scorpN += c.scorpions.length; wormN += c.worms.length;
    for (let i = 0; i < c.worms.length; i++) {
      const w = c.worms[i], nx = c.worms[i + 1];
      if (nx && nx.run === w.run && nx.side === w.side) fail(`${tag}: the worm comes up twice on the same side (z=${w.z}, ${nx.z})`);
      for (let dz = -WORM_R - 0.5; dz <= WORM_R + 0.5; dz += 0.5) if (w.side * (w.x0 - lineAt(c.knots, w.z + dz)) < R.corridor + PR + 0.4 - 1e-9) { fail(`${tag}: the worm at z=${w.z} reaches the safe line's clear sand`); break; }
      const near = c.obstacles.find((o) => !o.out && Math.abs(o.z - w.z) < WORM_R + 4);
      if (near) fail(`${tag}: a ${near.kind} stands by the worm at z=${w.z}`);
      if (c.pits.some((q) => w.z > q.z - 10 && w.z < q.z + q.l + 10) || c.walls.some((q) => Math.abs(q.z - w.z) < 20) || inFlight(w.z) || c.gates.some((g) => w.z > g.z - 25 && w.z < g.z + GATE_CLEAR + 10)) fail(`${tag}: the worm at z=${w.z} comes up by a pit, a wall, a gate or where a flight comes down`);
      if (c.ice.some((b) => !b.line && Math.abs(b.z - w.z) < WORM_R + 3)) fail(`${tag}: an ice block lies by the worm at z=${w.z}`);
    }
    for (let i = 0; i < c.scorpions.length; i++) {
      const q = c.scorpions[i], nx = c.scorpions[i + 1];
      if (nx && nx.z - q.z < 40) fail(`${tag}: two scorpions only ${nx.z - q.z} m apart`);
      if (c.dunes.some((d) => q.z > d.z && q.z < d.land)) fail(`${tag}: the scorpion at z=${q.z} is on a dune (where a hop is cut short)`);
      if (q.z < CLEAR_START || inFlight(q.z) || c.gates.some((g) => q.z > g.z - 8 && q.z < g.z + GATE_CLEAR) || c.pits.some((k) => q.z > k.z - 8 && q.z < k.z + k.l + 8)
        || c.walls.some((w) => q.z > w.z - 18 && q.z < w.z + 10) || c.avenues.some((a) => q.z > a.z - 8 && q.z < a.z + a.l + 8) || c.worms.some((w) => Math.abs(w.z - q.z) < 30)) fail(`${tag}: the scorpion at z=${q.z} is by a gate, a pit, a wall, the pillars, a worm or where a flight comes down`);
      const o = c.obstacles.find((k) => !k.out && Math.abs(k.z - q.z) < 3);
      if (o) fail(`${tag}: a ${o.kind} stands in the scorpion's way at z=${q.z}`);
    }
    // 11 · boost pads: on the safe line, on flat sand, inside the posts, clear of rocks, cacti and gates
    for (const q of c.pads || []) {
      padsN++;
      if (Math.abs(q.x - lineAt(c.knots, q.z + q.l / 2)) > 1e-6) fail(`${tag}: the boost pad at z=${Math.round(q.z)} is off the safe line`);
      if (Math.abs(q.x) > HALF - PAD_W) fail(`${tag}: the boost pad at z=${Math.round(q.z)} reaches past the posts`);
      if (c.dunes.some((d) => q.z + q.l + 6 > d.z && q.z - 6 < d.land) || c.gates.some((g) => q.z + q.l > g.z - 20 && q.z < g.z + 20)) fail(`${tag}: the boost pad at z=${Math.round(q.z)} is on a dune or by a gate`);
      if (c.obstacles.some((o) => !o.out && o.z > q.z - 3 && o.z < q.z + q.l + 3 && Math.abs(o.x - q.x) < o.r + PAD_W + 1)) fail(`${tag}: something stands on the boost pad at z=${Math.round(q.z)}`);
    }
    if ((c.pads || []).length < Math.min(R.pads, 2)) fail(`${tag}: only ${(c.pads || []).length} boost pads (the course calls for ${R.pads})`);
    // 13 · sandstorms and treasure
    if (c.storms.length !== R.storms) fail(`${tag}: ${c.storms.length} sandstorms (the course calls for ${R.storms})`);
    c.storms.forEach((q, i) => {
      stormsN++;
      if (Math.abs(q.wind) > WIND_MAX + 1e-9) fail(`${tag}: a sandstorm's wind of ${q.wind.toFixed(1)} m/s`);
      if (q.z0 < CLEAR_START + 100 || q.z1 > c.len - 100) fail(`${tag}: a sandstorm at the start or the finish`);
      if (i && q.z0 < c.storms[i - 1].z1 + 150) fail(`${tag}: two sandstorms run into each other at z=${Math.round(q.z0)}`);
    });
    if (c.chests.length !== R.chests) fail(`${tag}: ${c.chests.length} treasure chests (the course calls for ${R.chests})`);
    for (const k of c.chests) {
      chestsN++; if (c.storms.some((q) => k.z > q.z0 && k.z < q.z1)) chestsIn++;
      const where = `${tag}: the chest at z=${Math.round(k.z)}`;
      if (Math.abs(k.x) > HALF - 1.5 + 1e-9) fail(`${where} is past the posts`);
      if (Math.abs(k.x - lineAt(c.knots, k.z)) < R.corridor + PR + 1.5 - 1e-9) fail(`${where} is on the safe line's clear sand`);
      if (c.obstacles.some((o) => !o.out && Math.abs(o.z - k.z) < 8 && Math.abs(o.x - k.x) < o.r + CHEST_R + 1)) fail(`${where} has a rock or cactus beside it`);
      if (c.dunes.some((d) => k.z > d.z - 5 && k.z < d.land + 5) || c.walls.some((w) => Math.abs(w.z - k.z) < 25) || c.gates.some((g) => Math.abs(g.z - k.z) < 15)) fail(`${where} is on a dune, by a wall or by a gate`);
      if (c.pits.some((q) => k.z > q.z - 8 && k.z < q.z + q.l + 8 && k.x > q.x0 - 2.5 && k.x < q.x1 + 2.5) || c.worms.some((w) => Math.abs(w.z - k.z) < 30) || c.oases.some((q) => k.z > q.z - 6 && k.z < q.z + q.l + 6)) fail(`${where} is by a pit, a worm or an oasis`);
    }
    // 12 · rivals
    if (c.rivals.length !== (level < 2 ? 0 : level < 6 ? 2 : 3)) fail(`${tag}: ${c.rivals.length} rivals`);
    for (const r of c.rivals) {
      rivalsN++;
      if (r.off !== RIVAL_OFF[r.id]) fail(`${tag}: rival ${r.id} starts ${r.off} m ahead`);
      if (r.k < 1 - 1e-9 || r.k > TUCK * 0.95) fail(`${tag}: rival ${r.id} rides at ${r.k.toFixed(3)} of cruising (a tucked skiff makes ${TUCK})`);
      for (let z = 0; z < c.len + 60; z += 2) if (Math.abs(laneAt(r, z)) > 0.7 * R.corridor + 1e-9) { fail(`${tag}: rival ${r.id} leaves the clear sand at z=${z}`); break; }
    }
    // 6
    for (let k = -1; k < c.gates.length; k++) {
      const peak = { v: 0 };
      const easy = R.pace <= NO_TUCK_PACE + 1e-9;                     // (a skiff that never tucks can make it)
      const a = stretch(c, k, { tuck: true, spin: true }), b = easy ? stretch(c, k, { tuck: false }) : { left: 99 }, r2 = stretch(c, k, { tuck: !easy, lost: 1, peak });
      const from = k < 0 ? 'the start line' : `gate ${k + 1}`;
      if (a.why) fail(`${tag}: a careful rider from ${from}, after a spin-out: ${a.why}`); else tightest = Math.min(tightest, a.left);
      if (b.why) fail(`${tag}: a rider who never tucks, from ${from}: ${b.why}`); else tightCruise = Math.min(tightCruise, b.left);
      if (r2.why) fail(`${tag}: a rider starting again from ${from} after a lost life: ${r2.why}`);
      if (peak.v > HOT) fail(`${tag}: a rider starting again from ${from} after a lost life gets too hot (${peak.v.toFixed(2)})`);
    }
  }
}
// (the pace itself, course by course)
for (let level = 1; level <= FINAL_LEVEL; level++) if (runFor(level).pace > runFor(level + 1).pace + 1e-9 && level < FINAL_LEVEL) fail(`course ${level + 1}: the clock is kinder than on course ${level}`);
if (problems.length) { console.log(`✗ dune-skiff courses: ${problems.length} problem(s)`); for (const p of problems) console.log('    ' + p); process.exit(1); }
console.log(`✓ dune-skiff courses — ${courses} courses built (${FINAL_LEVEL} courses × ${SEEDS} seeds): ${gates} checkpoint gates on flat sand, each stretch timed at the course's pace less the time its bursts of speed save; ${rocks} rocks and ${cacti} cacti, none on the safe line, by a gate or where a flight comes down; ${dunes} dunes, every flight off them (${flights} speeds tried) landing on clear sand; a careful rider makes every stretch in time after a spin-out (at least ${tightest.toFixed(1)} s to spare), and up to course ${NO_TUCK_UNTIL} so does one who never tucks (at least ${tightCruise.toFixed(1)} s); ${crystals} crystals over the sand; the mirage rushes have nothing to hit; ${oases} oases and ${spires} spires' shadows where they should be, ${blocks} ice blocks, and a careful rider on the safe line never gets too hot (at most ${hottest.toFixed(2)} of the way to boiling); ${pitsN} quicksand pits (the ones right across jumpable with at least ${jumpWin.toFixed(2)} s to time it), ${wallsN} ruined walls with the arch on the safe line, ${pillarsN} pillars beside it and ${columnsN} fallen columns low enough to jump; ${scorpN} scorpions and ${wormN} times a sand worm comes up, never on the safe line, and the careful rider (jumping the scorpions in its way) is never stung or hit; ${padsN} boost pads on the safe line, on flat sand, clear of everything; ${rivalsN} rivals, every one on the safe line's clear sand and slower than a tucked skiff, on the course with the careful rider; ${stormsN} sandstorms the careful rider steers through, and ${chestsN} treasure chests off the safe line in clear sand (${chestsIn} of them in a storm)`);
