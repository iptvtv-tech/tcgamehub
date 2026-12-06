// node games/dune-skiff/test.mjs
// Plays the real Dune Skiff headless (tools/lib/headless.mjs) and proves:
//   1 · every course can be finished after a real mistake: the benchmark's rider rides straight into
//       a cactus or a rock (a spin-out), carries on and reaches the finish, with the rules checked
//       after every step
//   2 · a spin-out costs speed and time, never a life: straight after one the skiff is slow and
//       cannot steer, and nothing else can spin it until 1.5 s after it is going again
//   3 · the clock: every gate adds its time and keeps what was left (from course 3, at most BANK s of
//       it: difficulty standard, 5 Dec 2026); running out costs exactly one
//       life and starts you again at the last gate passed (the start line if none) with that gate's
//       time, plus MERCY_T seconds for every life the course has cost
//   4 · rocks and cacti: riding into either is a spin-out; a jump clears a rock but not a cactus;
//       one you have crashed into does not spin you a second time
//   5 · the posts: beyond them the soft sand holds the skiff back, and the dunes at the side stop it
//   6 · dunes: a crest taken fast throws the skiff into the air, and a long flight scores
//   7 · TUCK is faster and steers less
//   8 · the mirage rushes (courses 5 and 10) cannot be lost and end on their timer
//   9 · the finish ends the course (after the roll into the oasis), with time to spare
//  11 · THE SUN (section 2): the heat climbs at the course's rate in the sun and falls in a spire's
//       shadow; an ice block takes ICE_COOL off, an oasis OASIS_COOL (once a visit) and slows the
//       skiff while it is in the water, a gate GATE_COOL; too hot the skiff slows (to 1 − MELT_SLOW at
//       the boiling point), and it never costs a life by itself; a lost life restarts you at
//       RESTART_HEAT; the mirage rushes have no sun
//  12 · QUICKSAND AND RUINS (section 3): quicksand holds the skiff to QS_V with no tuck and no jump,
//       and costs no life; a jump timed right clears the quicksand right across the course (and
//       riding in sinks you); through a wall's arch is clean (and scores), into its stone is a
//       spin-out that leaves a hole, and no jump clears a wall; a standing pillar spins you even
//       in a jump; a fallen column spins you, but a jump clears it
//  14 · DESERT CREATURES (section 4): a scorpion stays under the sand until the skiff is SCORP_WAKE
//       seconds away, then scuttles across at SCORP_V; riding into it is a spin-out (never a life)
//       and it runs off, a jump clears it (and scores); a sand worm stirs WORM_STIR seconds ahead and
//       bursts out WORM_RISE seconds ahead, on its side of the course only; riding into it is a
//       spin-out even in a jump; on the other side you get past (and score), and it dives again;
//       a lost life puts the creatures ahead back under the sand; no creatures on a mirage rush
//  15 · the badges for the creatures: Scorpion Hopper for three scorpions jumped on one course,
//       Worm Dodger for finishing a course with sand worms without one ever hitting you
//  13 · the picture: a frame draws without an error anywhere along every course, from the start
//       line to the oasis past the finish, and in the quicksand
//  16 · boost pads (5 Dec 2026): one gives a burst over top speed for BOOST_T, a spin-out ends it,
//       a boosted skiff leaves the sand no faster than AIR_MAX, a scoring flight landed is a burst too
//  17 · rivals (more to do, section 2): from course 2 the Fire King's racers line up ahead at
//       RIVAL_OFF, at every start and restart; side by side on the sand is a bump (speed and a shove,
//       never a spin-out or a life); a moment in one's wake is a slipstream burst; passing one is an
//       overtake and moves you up a place; they ride the safe line's clear sand, fly off the crests,
//       and stop in the oasis past the finish
//  18 · tricks (more to do, section 3): off a dune crest JUMP again in the air rolls the skiff over in
//       ROLL_T (again for a double); landed whole it scores and lengthens the burst by ROLL_BURST a
//       roll; landed less than ROLL_BAIL round he just pulls out; ROLL_OK or more round he rights it
//       (sketchy); anything between is a wipe-out (a spin-out, never a life); a hop on the flat cannot
//       roll; a sail grab is TUCK pressed in the air (held from the ground it is not)
//  19 · sandstorms and treasure (more to do, section 4): from course 4 a storm's wind drifts an
//       unsteered skiff across at its strength (blowing up and dying down at its ends), and nowhere
//       else; riding over a treasure chest scoops it up (n of the course's chests), riding past it
//       or flying high over it does not; the mirage rushes have neither
//  10 · phone buttons: each finger presses the button nearest to it, two thumbs work together, and no
//       button sits in the strips at the screen's side edges where iPhones start their own swipes
import { loadGame, reporter, STEP } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { groundAt, lineAt, laneAt, flightFrom, stormAt, windAt, STORM_RAMP, CHEST_R, ROLL_T, ROLL_BAIL, ROLL_OK, ROLL_BURST, GRAB_MIN, LAND_BOOST_T, meltK, RIVAL_OFF, RIVAL_HIT_X, BUMP_SLOW, BUMP_VX, DRAFT_T, DRAFT_BOOST_T, BOOST_K, BOOST_T, AIR_MAX, HALF, EDGE, SOFT, TUCK, BANK, NO_TUCK_UNTIL, SPIN_T, SAFE_T, MERCY_T, STEER, STEER_TUCK, AIR_PAY, HOT, MELT_SLOW, ICE_COOL, OASIS_COOL, WATER_SLOW, SHADE_COOL, GATE_COOL, RESTART_HEAT, QS_V, WALL_H, HOP_VY, GRAV, SCORP_V, SCORP_WAKE, WORM_STIR, WORM_RISE, WORM_UP, BONUS_LEVELS, FINAL_LEVEL } from './world.js';

const G = await loadGame('dune-skiff');
const B = (await import('./bench.mjs')).default;
const t = reporter('dune-skiff');
const expert = (level) => ({ skill: 1, rand: () => 0.5, t: 0, level, mem: {} });
/** Start a course and keep a list of everything the rules report. */
const begin = (level, seed = 3) => {
  const s = G.start({ seed, level }), g = s.game, events = [], step = g.sim.step.bind(g.sim);
  g.sim.step = (inp, dt) => { const ev = step(inp, dt); events.push(...ev); return ev; };
  return { s, g, sim: g.sim, p: g.sim.p, c: g.course, events, saw: (type) => events.filter((e) => e.type === type) };
};
/** Ride the safe line (tucked or not) for `secs`, or until `until` says stop. */
const rideLine = (r, secs, until = () => false, tuck = true) => {
  const { s, sim, c } = r;
  for (let i = 0; i < secs / STEP && s.state === 'playing'; i++) {
    const p = sim.p, d = lineAt(c.knots, p.z + Math.max(6, p.v * 0.35)) - p.x, keys = [];
    if (Math.abs(d) > 0.25) keys.push(d > 0 ? 'right' : 'left');
    if (tuck) keys.push('down');
    s.hold(keys); s.tick();
    if (until(r)) return true;
  }
  return false;
};

// ── 1 · every course, after a real mistake ──
let runs = 0, spins = 0;
for (let level = 1; level <= FINAL_LEVEL; level++) {
  for (const seed of [1, 2]) {
    const r = botPlay(G, B, { level, seed });
    runs++; spins += r.shell.game.sim.spins;
    t.check(r.cleared, `course ${level} seed ${seed}: not finished after a real mistake (${why(r)})`);
    t.check(!r.broken, `course ${level} seed ${seed}: rule broken: ${r.broken}`);
  }
}

// ── 2 · a spin-out costs speed and time, never a life ──
{
  const r = begin(4), { s, sim, p, c } = r;
  rideLine(r, 3);
  const o = c.obstacles.find((q) => !q.out && q.z > p.z + 20);
  Object.assign(p, { x: o.x, z: o.z - 3 });
  s.hold([]); s.run(0.4);
  const sp = r.saw('spin');
  t.check(sp.length === 1 && s.livesLost === 0, `course 4: riding into a ${o.kind}: ${sp.length} spin-outs, ${s.livesLost} lives lost`);
  t.check(p.v < 9 && p.spinT > 0, `course 4: just after a spin-out the skiff is still going ${p.v.toFixed(1)} m/s`);
  const x0 = p.x; s.hold(['right']); s.run(0.05);
  t.check(Math.abs(p.x - x0) < 0.3 + Math.abs(p.vx) * 0.05, 'course 4: the skiff steered in the middle of a spin-out');
  // nothing else can spin it for a while after: put another obstacle in its way
  s.hold([]); s.run(SPIN_T);
  const o2 = c.obstacles.find((q) => !q.out && !q.hit && q.z > p.z + 2);
  Object.assign(p, { x: o2.x, z: o2.z - 1.5 }); s.run(0.3);
  t.check(r.saw('spin').length === 1, 'course 4: a second spin-out came straight after the first');
  t.check(SAFE_T > 1.4, 'the safe time after a spin-out is too short');
}

// ── 3 · the clock ──
{
  // every gate adds its time; on courses 1–2 it keeps all that was left, from course 3 at most BANK s
  // (the scorpions are taken off: this is about the clock, and the line-rider does not jump)
  for (const level of [2, 6]) {
    const r = begin(level), { sim, c } = r, clocks = [];
    c.scorpions.length = 0;
    rideLine(r, 200, (q) => { if (q.saw('gate').length > clocks.length) clocks.push(sim.clock); return q.saw('gate').length >= 2; });
    const gs = r.saw('gate'), bank = c.R.bank;
    t.check(gs.length >= 2, `course ${level}: the rider passed only ${gs.length} gates`);
    gs.forEach((e, i) => {
      t.check(Math.abs(e.added - c.gates[e.k].t) < 1e-9 && e.left > 0, `course ${level}: gate ${e.k + 1} added ${e.added} s (it allows ${c.gates[e.k].t})`);
      const kept = Math.min(e.left, bank);
      t.check(Math.abs(e.kept - kept) < 1e-9 && Math.abs(clocks[i] - (kept + e.added)) < 0.05, `course ${level}: gate ${e.k + 1} with ${e.left.toFixed(1)} s left kept ${e.kept?.toFixed(1)} s and the clock shows ${clocks[i]?.toFixed(1)} (it keeps ${level <= NO_TUCK_UNTIL ? 'all of it' : `at most ${BANK} s`})`);
    });
    if (level > NO_TUCK_UNTIL) t.check(gs.some((e) => e.left > BANK + 0.5), `course ${level}: the careful rider never had more than ${BANK} s left at a gate, so the cap was not tried`);
  }
  // run out of time before the first gate: one life, back at the start line with the start's time
  const a = begin(6), lives0 = a.s.livesLost;
  a.sim.clock = 0.05; a.s.hold([]); a.s.run(0.2);
  t.check(a.saw('timeout').length === 1 && a.s.livesLost === lives0 + 1, `course 6: the clock ran out: ${a.saw('timeout').length} time-outs, ${a.s.livesLost - lives0} lives lost`);
  const back = (q) => { for (let i = 0; i < 5 / STEP && q.s.state !== 'playing'; i++) q.s.tick(); };      // (the engine's pause, then the restart)
  back(a);
  t.check(a.s.state === 'playing' && Math.abs(a.g.sim.p.z) < 1, `course 6: after a time-out before any gate the skiff restarts at z=${a.g.sim.p.z.toFixed(0)} (the start line is at 0)`);
  t.check(Math.abs(a.g.sim.clock - (a.c.start + MERCY_T)) < 0.05, `course 6: the clock after the restart is ${a.g.sim.clock.toFixed(1)} (the start allows ${a.c.start}, plus ${MERCY_T} for the life lost)`);
  // pass a gate, then run out: back at that gate with its time (and the mercy)
  const b = begin(6); b.c.scorpions.length = 0;
  rideLine(b, 200, (q) => q.saw('gate').length >= 1);
  const lives1 = b.s.livesLost;
  b.sim.clock = 0.05; b.s.hold([]); b.s.run(0.2);
  t.check(b.s.livesLost === lives1 + 1, 'course 6: running out after a gate did not cost exactly one life');
  back(b);
  const sim2 = b.g.sim;
  t.check(b.s.state === 'playing' && Math.abs(sim2.p.z - b.c.gates[0].z) < 1, `course 6: after a time-out past gate 1 the skiff restarts at z=${sim2.p.z.toFixed(0)} (gate 1 is at ${b.c.gates[0].z})`);
  t.check(Math.abs(sim2.clock - (b.c.gates[0].t + MERCY_T)) < 0.05, `course 6: the clock after that restart is ${sim2.clock.toFixed(1)} (gate 1 allows ${b.c.gates[0].t}, plus ${MERCY_T})`);
  // a second life lost on the same course gives twice the mercy
  sim2.clock = 0.05; b.s.hold([]); b.s.run(0.2); back(b);
  t.check(Math.abs(b.g.sim.clock - (b.c.gates[0].t + 2 * MERCY_T)) < 0.05, `course 6: after two lives lost the restart gives ${b.g.sim.clock.toFixed(1)} s (gate 1 allows ${b.c.gates[0].t}, plus ${2 * MERCY_T})`);
}

// ── 4 · rocks and cacti ──
for (const level of [2, 9, 14]) {
  const at = (kind, jump) => {
    // (one standing alone on flat sand — on a dune's rise the sand comes up to meet a hop — so the test is about it and nothing else)
    const r = begin(level), { s, sim, p, c } = r, o = c.obstacles.find((q) => q.kind === kind && !q.out && q.z > 200 && !c.dunes.some((d) => q.z > d.z - 5 && q.z < d.land + 5) && !c.obstacles.some((w) => w !== q && Math.abs(w.z - q.z) < 16 && Math.abs(w.x - q.x) < w.r + q.r + 2.5));
    Object.assign(p, { x: o.x, z: o.z - 12, y: groundAt(c, o.z - 12), v: sim.R.cruise, vx: 0 }); sim.i0 = 0;
    let pressed = false;
    for (let i = 0; i < 1.5 / STEP && p.z < o.z + 4; i++) {
      const now = jump && !pressed && !p.air && o.z - p.z < p.v * 0.3; if (now) pressed = true;
      s.hold(now ? ['up'] : []); s.tick();
    }
    return { ...r, o };
  };
  const rock = at('rock', false), hop = at('rock', true), cactus = at('cactus', true);
  t.check(rock.saw('spin').length === 1 && rock.o.hit, `course ${level}: riding into a rock was not a spin-out`);
  t.check(hop.saw('spin').length === 0 && hop.saw('cleared').some((e) => e.o === hop.o), `course ${level}: a jump did not clear the rock (${hop.saw('spin').length} spin-outs)`);
  t.check(cactus.saw('spin').length === 1, `course ${level}: a jump cleared a cactus`);
  // the rock he crashed into stays down: ride at it again
  const { s, sim, p, c } = rock; s.hold([]); s.run(SAFE_T + SPIN_T + 0.2);
  Object.assign(p, { x: rock.o.x, z: rock.o.z - 6, y: groundAt(c, rock.o.z - 6), v: 8 }); sim.i0 = 0; s.run(0.9);
  t.check(!rock.saw('spin').some((e, i) => i > 0 && e.by === rock.o), `course ${level}: a rock already crashed into spun the skiff again`);
}

// ── 5 · the posts and the soft sand ──
{
  const r = begin(3), { s, sim, p } = r;
  rideLine(r, 2);
  Object.assign(p, { x: HALF + 2 }); s.hold(['right']); s.run(3);
  t.check(r.saw('soft').length >= 1, 'course 3: riding beyond the posts did not say SOFT SAND');
  t.check(p.v <= sim.R.cruise * SOFT + 0.5, `course 3: on the soft sand the skiff still goes ${p.v.toFixed(1)} m/s (it should be held to ${(sim.R.cruise * SOFT).toFixed(1)})`);
  t.check(Math.abs(p.x) <= EDGE + 1e-9, `course 3: the skiff went out past the dunes at x=${p.x.toFixed(1)}`);
}

// ── 6 · dunes: a crest taken fast is a flight ──
{
  const r = begin(8), { s, sim, p, c } = r, d = c.dunes.find((q) => q.z > 150);
  Object.assign(p, { x: lineAt(c.knots, d.z - 5), z: d.z - 5, y: groundAt(c, d.z - 5), v: sim.R.top, vx: 0 }); sim.i0 = 0; sim.clock = 99;
  rideLine(r, 6, (q) => q.saw('air').length > 0 && !q.p.air);
  const air = r.saw('air');
  t.check(r.saw('launch').length >= 1 && air.length >= 1 && air[0].t >= AIR_PAY, `course 8: the dune at ${Math.round(d.z)} taken flat out gave no flight (${air.map((e) => e.t.toFixed(2)).join(', ')})`);
  t.check(sim.spins === 0, 'course 8: the flight off the dune ended in a spin-out');
}

// ── 7 · TUCK is faster and steers less ──
{
  const speed = (tuck) => { const r = begin(7); r.sim.clock = 99; rideLine(r, 4, () => false, tuck); return r.p.v; };
  const tucked = speed(true), upright = speed(false);
  t.check(tucked > upright * (TUCK - 0.05), `course 7: tucked ${tucked.toFixed(1)} m/s is not faster than upright ${upright.toFixed(1)} by ${TUCK}×`);
  t.check(STEER_TUCK < STEER, 'TUCK should steer less than upright');
}

// ── 8 · the mirage rushes ──
for (const level of BONUS_LEVELS) {
  const r = begin(level), { s, sim } = r;
  t.check(r.c.bonus && !r.c.obstacles.length, `course ${level}: the mirage rush has things to hit`);
  // (a rider who steers for the next crystal)
  for (let i = 0; i < 25 / STEP && s.state === 'playing'; i++) {
    const k = r.c.crystals.find((q) => !q.got && q.z > r.p.z + 2), d = k ? k.x - r.p.x : 0;
    s.hold(Math.abs(d) > 0.3 ? ['down', d > 0 ? 'right' : 'left'] : ['down']); s.tick();
  }
  s.hold([]); s.run(2);
  t.check(s.livesLost === 0 && !r.saw('timeout').length, `course ${level}: the mirage rush cost a life`);
  t.check(s.cleared === 1, `course ${level}: the mirage rush did not end on its timer`);
  t.check(r.saw('crystal').length > 5, `course ${level}: a rider through the mirage rush picked up only ${r.saw('crystal').length} crystals`);
  void sim;
}

// ── 9 · the finish ──
{
  const r = begin(1), { s, sim, c } = r;
  const done = rideLine(r, 200, () => s.cleared === 1);
  const fin = r.saw('finish');
  t.check(done && fin.length === 1 && fin[0].left > 0, `course 1: a rider on the safe line did not finish in time (${fin.map((e) => e.left.toFixed(1))})`);
  t.check(sim.spins === 0 && s.livesLost === 0, `course 1: the safe line had ${sim.spins} spin-outs and cost ${s.livesLost} lives`);
  void c;
  // crossing the line in the very step the clock runs out is a finish, with the clock at nought, not below
  // (found by the benchmark, 6 Dec 2026: the clock was left a hair below zero)
  const r2 = begin(3), p2 = r2.sim.p;
  Object.assign(p2, { z: r2.c.len - 0.1, x: lineAt(r2.c.knots, r2.c.len), y: groundAt(r2.c, r2.c.len - 0.1), v: 30 });
  r2.sim.gate = r2.c.gates.length - 1; r2.sim.clock = STEP / 2;
  r2.sim.step({}, STEP);
  const f2 = r2.saw('finish');
  t.check(f2.length === 1 && r2.saw('timeout').length === 0, 'course 3: crossing the line as the clock ran out was not a finish');
  t.check(r2.sim.clock >= 0 && (f2[0]?.left ?? 0) >= 0, `course 3: the clock finished at ${r2.sim.clock.toFixed(4)} s (below nought)`);
}

// ── 11 · the sun ──
{
  // it climbs in the sun at the course's rate
  const r = begin(7), { s, sim, p, c } = r;
  sim.clock = 99; for (const b of c.ice) b.got = true; c.spires = []; c.oases = [];
  p.heat = 0.1; rideLine(r, 2);
  t.check(Math.abs(p.heat - (0.1 + sim.R.heat * 2)) < 0.01, `course 7: after 2 s in the sun the heat is ${p.heat.toFixed(3)} (it should be ${(0.1 + sim.R.heat * 2).toFixed(3)})`);
  // in a spire's shadow it falls
  { const r2 = begin(7), q = r2.c.spires[0]; r2.sim.clock = 99; r2.p.heat = 0.5;
    Object.assign(r2.p, { z: q.z0 + 1, x: q.side * (HALF - 1), y: groundAt(r2.c, q.z0 + 1), v: 4 }); r2.sim.i0 = 0; for (const o of r2.c.obstacles) o.hit = 1;
    r2.s.hold([]); r2.s.run(1);
    t.check(r2.saw('shade').length >= 1 && r2.p.heat < 0.5 - SHADE_COOL * 0.8 + 0.02, `course 7: a second in a spire's shadow left the heat at ${r2.p.heat.toFixed(2)} (from 0.5)`); }
  // an ice block
  { const r3 = begin(7), b = r3.c.ice.find((q) => q.z > 200); r3.sim.clock = 99; r3.p.heat = 0.6;
    Object.assign(r3.p, { z: b.z - 3, x: b.x, y: groundAt(r3.c, b.z - 3) }); r3.sim.i0 = 0; for (const o of r3.c.obstacles) o.hit = 1;
    r3.s.hold([]); r3.s.run(0.3);
    t.check(b.got && r3.saw('ice').length === 1 && Math.abs(r3.p.heat - (0.6 - ICE_COOL + r3.sim.R.heat * 0.3)) < 0.02, `course 7: an ice block left the heat at ${r3.p.heat.toFixed(3)} (from 0.6)`); }
  // an oasis: a splash, once a visit, and the water slows the skiff
  { const r4 = begin(7), q = r4.c.oases[0]; r4.sim.clock = 99; r4.p.heat = 0.9;
    Object.assign(r4.p, { z: q.z - 2, x: q.x, y: groundAt(r4.c, q.z - 2), v: r4.sim.R.cruise }); r4.sim.i0 = 0; for (const o of r4.c.obstacles) o.hit = 1;
    r4.s.hold([]); let vMin = 99;
    for (let i = 0; i < 2 / STEP && r4.p.z < q.z + q.l; i++) { r4.s.tick(); if (r4.p.wet) vMin = Math.min(vMin, r4.p.v); }
    t.check(r4.saw('splash').length === 1, `course 7: riding through the oasis splashed ${r4.saw('splash').length} times`);
    t.check(r4.p.heat < 0.9 - OASIS_COOL + 0.05, `course 7: the oasis left the heat at ${r4.p.heat.toFixed(2)} (from 0.9)`);
    t.check(vMin < r4.sim.R.cruise * (WATER_SLOW + 0.05), `course 7: in the oasis the skiff still went ${vMin.toFixed(1)} m/s (the water holds it to ${(r4.sim.R.cruise * WATER_SLOW).toFixed(1)})`); }
  // a gate cools
  { const r5 = begin(7); r5.sim.clock = 99; r5.p.heat = 0.5; for (const b of r5.c.ice) b.got = true; r5.c.spires = []; r5.c.oases = [];
    const g = r5.c.gates[0]; Object.assign(r5.p, { z: g.z - 1, x: 0, y: groundAt(r5.c, g.z - 1) }); r5.sim.i0 = 0; for (const o of r5.c.obstacles) o.hit = 1;
    r5.s.hold([]); r5.s.run(0.1);
    t.check(r5.saw('gate').length === 1 && Math.abs(r5.p.heat - (0.5 - GATE_COOL + r5.sim.R.heat * 0.1)) < 0.01, `course 7: a gate left the heat at ${r5.p.heat.toFixed(3)} (from 0.5)`); }
  // too hot: slower — but never a life by itself
  const speed = (heat) => { const r6 = begin(9); r6.sim.clock = 99; for (const b of r6.c.ice) b.got = true; r6.c.spires = []; r6.c.oases = []; r6.p.heat = heat; r6.sim.R = { ...r6.sim.R, heat: 0 };
    rideLine(r6, 4, () => false, false); return { v: r6.p.v, r6 }; };
  const cool = speed(0.2), boiling = speed(1);
  t.check(Math.abs(boiling.v - cool.v * meltK(1)) < 0.6 && meltK(1) === 1 - MELT_SLOW && meltK(HOT) === 1, `course 9: at the boiling point the skiff goes ${boiling.v.toFixed(1)} m/s (cool: ${cool.v.toFixed(1)}; it should keep ${1 - MELT_SLOW} of it)`);
  { const r7 = begin(9); r7.sim.clock = 99; for (const b of r7.c.ice) b.got = true; r7.c.spires = []; r7.c.oases = []; r7.p.heat = 1;
    rideLine(r7, 20, () => false, false);
    t.check(r7.s.livesLost === 0 && r7.sim.peak > 0.99, `course 9: 20 s at the boiling point cost ${r7.s.livesLost} lives`); }
  // a lost life restarts you at RESTART_HEAT
  { const r8 = begin(6); r8.p.heat = 0.95; r8.sim.clock = 0.05; r8.s.hold([]); r8.s.run(0.2);
    for (let i = 0; i < 5 / STEP && r8.s.state !== 'playing'; i++) r8.s.tick();
    t.check(Math.abs(r8.g.sim.p.heat - RESTART_HEAT) < 0.01, `course 6: after a lost life the heat restarts at ${r8.g.sim.p.heat.toFixed(2)} (it should be ${RESTART_HEAT})`); }
  // no sun on a mirage rush
  { const r9 = begin(5); r9.s.hold(['down']); r9.s.run(10); t.check((r9.p.heat || 0) === 0, `course 5: the mirage rush heated the Iceman to ${r9.p.heat}`); }
  void s;
}

// ── 12 · quicksand and ruins ──
{
  /** A course with the clock and the sun out of the way, the skiff put at (x, z) going `v`. */
  const at = (level, x, z, v, seed = 3) => {
    const r = begin(level, seed); r.sim.clock = 99; r.sim.R = { ...r.sim.R, heat: 0 };
    Object.assign(r.p, { x, z, y: groundAt(r.c, z), v, vx: 0, vy: 0, air: false, tuck: false }); r.sim.i0 = 0;
    return r;
  };
  const jumpAt = (r, z) => { const { s, p } = r; for (let i = 0; i < 4 / STEP && p.z < z && s.state === 'playing'; i++) { s.hold([]); s.tick(); } s.hold(['up']); s.tick(); s.hold([]); };
  // quicksand beside the course: a crawl, no tuck, no jump, and no life
  { let found = 0;
    for (const seed of [3, 4, 5, 6]) {
      const r0 = begin(6, seed), q = r0.c.pits.find((k) => !k.wide);
      if (!q) continue;
      found++;
      const r = at(6, (q.x0 + q.x1) / 2, q.z - 3, r0.sim.R.cruise, seed), { s, p } = r;
      for (const o of r.c.obstacles) o.hit = 1;
      s.hold(['down']); s.run(0.6);
      t.check(r.saw('sink').length === 1 && p.sand, `course 6 seed ${seed}: riding into the quicksand did not sink the skiff`);
      t.check(p.v <= QS_V + 1e-6 && !p.tuck, `course 6 seed ${seed}: in the quicksand the skiff goes ${p.v.toFixed(1)} m/s${p.tuck ? ', tucked' : ''} (it should crawl at ${QS_V})`);
      s.hold(['up']); s.tick(); s.hold([]); s.tick();
      t.check(!p.air, `course 6 seed ${seed}: the skiff jumped out of the quicksand`);
      for (let i = 0; i < ((q.l + 2) / QS_V + 1) / STEP && !r.saw('free').length; i++) s.tick();      // (until it is out: there may be more quicksand further on)
      t.check(r.saw('free').length === 1 && !p.sand && p.z > q.z + q.l && s.livesLost === 0, `course 6 seed ${seed}: the skiff did not crawl out of the quicksand (${s.livesLost} lives lost)`);
      break;
    }
    t.check(found > 0, 'course 6: no quicksand beside the course to test'); }
  // quicksand right across: a jump clears it, riding in sinks you
  for (const level of [9, 13]) {
    const r0 = begin(level), q = r0.c.pits.find((k) => k.wide);
    if (!t.check(!!q, `course ${level}: no quicksand right across the course`)) continue;
    const v = r0.sim.R.cruise, x = lineAt(r0.c.knots, q.z), far = v * 2 * HOP_VY / GRAV;
    t.check(far > q.l + 1, `course ${level}: a jump at cruising speed flies ${far.toFixed(1)} m, too short for ${q.l} m of quicksand`);
    const r = at(level, x, q.z - 25, v); for (const o of r.c.obstacles) o.hit = 1;
    jumpAt(r, q.z - (far - q.l) / 2); r.s.run(2);
    t.check(r.saw('sink').length === 0 && r.p.z > q.z + q.l, `course ${level}: a jump timed right still came down in the quicksand`);
    const r2 = at(level, x, q.z - 25, v); for (const o of r2.c.obstacles) o.hit = 1;
    r2.s.hold([]); r2.s.run(1.5);
    t.check(r2.saw('sink').length === 1 && r2.s.livesLost === 0, `course ${level}: riding into the quicksand right across did not sink the skiff`);
  }
  // a ruined wall: the arch is clean and scores; the stone is a spin-out and leaves a hole; no jump clears it
  { const r0 = begin(4), w = r0.c.walls[0];
    if (t.check(!!w, 'course 4: no ruined wall')) {
      const v = r0.sim.R.cruise;
      const r = at(4, w.x, w.z - 6, v); const sc0 = r.s.score; r.s.hold([]); r.s.run(0.5);
      t.check(r.saw('arch').length === 1 && r.saw('spin').length === 0 && r.s.score > sc0, `course 4: through the arch: ${r.saw('arch').length} arches, ${r.saw('spin').length} spin-outs, ${r.s.score - sc0} points`);
      for (const side of [-1, 1]) {
        const x = w.x + side * (w.half + 1.5);
        if (Math.abs(x) > HALF + 3) continue;
        const r2 = at(4, x, w.z - 6, v); r2.s.hold([]); r2.s.run(0.5);
        const sp = r2.saw('spin');
        t.check(sp.length === 1 && sp[0].by.kind === 'wall' && r2.c.walls[0].broken.length === 1 && r2.s.livesLost === 0, `course 4: into the wall's stone ${side < 0 ? 'left' : 'right'} of the arch: ${sp.length} spin-outs`);
        const r3 = at(4, x, w.z - 8, v); jumpAt(r3, w.z - v * 0.375); r3.s.run(0.6);
        t.check(r3.saw('spin').length === 1, `course 4: a jump cleared the ${WALL_H} m wall`);
      }
    } }
  // standing pillars spin you, even in a jump; a fallen column spins you, but a jump clears it
  { const r0 = begin(4), o = r0.c.obstacles.find((k) => k.kind === 'pillar');
    if (t.check(!!o, 'course 4: no pillars')) {
      const v = r0.sim.R.cruise;
      const r = at(4, o.x, o.z - 6, v); r.s.hold([]); r.s.run(0.5);
      t.check(r.saw('spin').length === 1 && r.saw('spin')[0].by.kind === 'pillar', 'course 4: riding into a pillar was not a spin-out');
      const r2 = at(4, o.x, o.z - 14, v); jumpAt(r2, o.z - v * 0.375); r2.s.run(0.6);
      t.check(r2.saw('spin').length === 1, 'course 4: a jump cleared a standing pillar');
    } }
  { let tried = 0;
    for (const level of [6, 7, 8, 9, 11, 12, 13, 14, 15]) {
      if (tried >= 3) break;
      // (a column on flat sand with no quicksand or creature near it, so the test is about it alone)
      const r0 = begin(level), o = r0.c.obstacles.find((k) => k.kind === 'column' && k.z > 80 && !r0.c.dunes.some((d) => k.z > d.z - 5 && k.z < d.land + 5) && !r0.c.pits.some((q) => k.z > q.z - 25 && k.z < q.z + q.l + 5) && !r0.c.scorpions.some((q) => Math.abs(q.z - k.z) < 25));
      if (!o) continue;
      tried++;
      const v = r0.sim.R.cruise;
      const r = at(level, o.x, o.z - 6, v); for (const q of r.c.obstacles) q.hit = q.z === o.z ? 0 : 1;
      r.s.hold([]); r.s.run(0.5);
      t.check(r.saw('spin').length === 1 && r.saw('spin')[0].by.kind === 'column', `course ${level}: riding into a fallen column was not a spin-out`);
      const r2 = at(level, o.x, o.z - 14, v); for (const q of r2.c.obstacles) if (q.z !== o.z) q.hit = 1;
      jumpAt(r2, o.z - v * 0.375); r2.s.run(0.8);
      t.check(r2.saw('spin').length === 0 && r2.saw('cleared').length >= 1, `course ${level}: a jump timed right did not clear a fallen column (${r2.saw('spin').length} spin-outs)`);
    }
    t.check(tried >= 2, `only ${tried} courses with fallen columns to test`); }
}

// ── 14 · desert creatures ──
{
  /** A course with only the creatures (and only the worms, if `wormsOnly`) in the way. */
  const at = (level, x, z, v, wormsOnly = false, seed = 3) => {
    const r = begin(level, seed); r.sim.clock = 99; r.sim.R = { ...r.sim.R, heat: 0 };
    Object.assign(r.p, { x, z, y: groundAt(r.c, z), v, vx: 0, vy: 0, air: '', tuck: false }); r.sim.i0 = 0;
    for (const o of r.c.obstacles) o.hit = 1;
    if (wormsOnly) { for (const q of r.c.scorpions) q.state = 'gone'; r.c.walls.length = 0; r.c.pits.length = 0; }
    return r;
  };
  const cruise = (r, secs, x = null) => { const { s, p } = r; for (let i = 0; i < secs / STEP && s.state === 'playing'; i++) { const d = x == null ? 0 : x - p.x; s.hold(Math.abs(d) > 0.25 ? [d > 0 ? 'right' : 'left'] : []); s.tick(); } };
  // a scorpion: under the sand until the skiff is close, then across at its pace
  { const r0 = begin(9), q0 = r0.c.scorpions.find((k) => k.z > 300), v = r0.sim.R.cruise;
    if (t.check(!!q0, 'course 9: no scorpions')) {
      const r = at(9, lineAt(r0.c.knots, q0.z - 120), q0.z - 120, v), q = r.c.scorpions.find((k) => k.z === q0.z);
      let wokeAt = null, x0 = null;
      for (let i = 0; i < 6 / STEP && q.z - r.p.z > 1; i++) { r.s.hold([]); r.s.tick(); if (q.state === 'walk' && wokeAt == null) { wokeAt = q.z - r.p.z; x0 = q.x; } if (q.state === 'hidden') t.check(q.x === q.from, 'course 9: a scorpion moved under the sand'); }
      t.check(wokeAt != null && Math.abs(wokeAt - r.p.v * SCORP_WAKE) < r.p.v * 0.05 + 1, `course 9: the scorpion popped out ${wokeAt?.toFixed(1)} m ahead (it should be ${(r.p.v * SCORP_WAKE).toFixed(1)})`);
      const secs = r.sim.t;
      void secs; void x0;
      // riding into it
      const r2 = at(9, 0, q0.z - 60, v), q2 = r2.c.scorpions.find((k) => k.z === q0.z);
      for (let i = 0; i < 4 / STEP && r2.p.z < q2.z - 0.5 && r2.s.state === 'playing'; i++) { const T = (q2.z - r2.p.z) / Math.max(1, r2.p.v), want = q2.state === 'walk' ? q2.x + q2.dir * SCORP_V * T : 0, d = want - r2.p.x; r2.s.hold(Math.abs(d) > 0.2 ? [d > 0 ? 'right' : 'left'] : []); r2.s.tick(); }
      r2.s.hold([]); r2.s.run(0.3);
      const sp = r2.saw('spin');
      t.check(sp.length === 1 && sp[0].by.kind === 'scorpion' && q2.state === 'flee' && r2.s.livesLost === 0, `course 9: riding into a scorpion: ${sp.length} spin-outs${sp[0] ? ' by a ' + sp[0].by.kind : ''}, it is now "${q2.state}"`);
      // jumping it: put the skiff in its path and hop at the right moment
      const r3 = at(9, 0, q0.z - 60, v), q3 = r3.c.scorpions.find((k) => k.z === q0.z);
      let jumped = false;
      for (let i = 0; i < 4 / STEP && r3.p.z < q3.z + 3 && r3.s.state === 'playing'; i++) {
        const ahead = q3.z - r3.p.z, T = ahead / Math.max(1, r3.p.v), want = q3.state === 'walk' ? q3.x + q3.dir * SCORP_V * T : 0, d = want - r3.p.x, keys = [];
        if (!r3.p.air && Math.abs(d) > 0.2) keys.push(d > 0 ? 'right' : 'left');
        if (!jumped && q3.state === 'walk' && ahead <= 0.375 * r3.p.v) { keys.push('up'); jumped = true; }
        r3.s.hold(keys); r3.s.tick();
      }
      t.check(jumped && r3.saw('spin').length === 0 && r3.saw('cleared').some((e) => e.o.kind === 'scorpion'), `course 9: a jump over a scorpion: ${r3.saw('spin').length} spin-outs, ${r3.saw('cleared').length} cleared`);
    } }
  // a sand worm: stirs, bursts out on its side only, and dives once you are past
  for (const level of [11, 13]) {
    const r0 = begin(level), w0 = r0.c.worms[0], v = r0.sim.R.cruise;
    if (!t.check(!!w0, `course ${level}: no sand worms`)) continue;
    const safe = lineAt(r0.c.knots, w0.z);
    const r = at(level, safe, w0.z - 150, v, true), w = r.c.worms[0];
    r.c.pads.length = 0;                                  // (this is about the worm's timing at cruising speed: no boost pads)
    let stirAt = null, upAt = null;
    for (let i = 0; i < 8 / STEP && r.p.z < w.z + 20 && r.s.state === 'playing'; i++) {
      cruise(r, STEP, lineAt(r.c.knots, r.p.z + 8)); r.p.boost = 0;            // (no burst from a big landing either)
      if (w.state === 'stir' && stirAt == null) stirAt = w.z - r.p.z;
      if (w.state === 'up' && upAt == null) upAt = w.z - r.p.z;
    }
    t.check(stirAt != null && Math.abs(stirAt - v * WORM_STIR) < v * 0.05 + 1, `course ${level}: the worm stirred ${stirAt?.toFixed(1)} m ahead (it should be ${(v * WORM_STIR).toFixed(1)})`);
    t.check(upAt != null && Math.abs(upAt - v * WORM_RISE) < v * 0.05 + 1, `course ${level}: the worm burst out ${upAt?.toFixed(1)} m ahead (it should be ${(v * WORM_RISE).toFixed(1)})`);
    t.check(r.saw('spin').length === 0 && r.saw('dodge').length === 1, `course ${level}: on the safe side of the worm: ${r.saw('spin').length} spin-outs, ${r.saw('dodge').length} dodges`);
    r.s.run(1); t.check(w.state === 'dive' || w.state === 'gone', `course ${level}: the worm is still "${w.state}" after the skiff went past`);
    // into it: a spin-out, even in a jump
    const into = w0.x0 + w0.side * 2;
    for (const hop of [false, true]) {
      const r2 = at(level, into, w0.z - 150, v, true), w2 = r2.c.worms[0];
      let hopped = false;
      for (let i = 0; i < 15 / STEP && r2.p.z < w2.z + 5 && r2.s.state === 'playing'; i++) {
        const keys = []; const d = into - r2.p.x; if (Math.abs(d) > 0.2) keys.push(d > 0 ? 'right' : 'left');
        if (hop && !hopped && w2.z - r2.p.z < 0.4 * r2.p.v) { keys.push('up'); hopped = true; }
        r2.s.hold(keys); r2.s.tick();
      }
      const sp = r2.saw('spin');
      t.check(sp.length === 1 && sp[0].by.kind === 'worm' && r2.s.livesLost === 0, `course ${level}: riding into the worm${hop ? ' in a jump' : ''}: ${sp.length} spin-outs`);
    }
    // it never stays up for ever
    { const r3 = at(level, safe, w0.z - 30, 4, true), w3 = r3.c.worms[0]; r3.sim.R = { ...r3.sim.R, cruise: 4, top: 4 }; w3.state = 'up'; w3.t = 0;
      r3.s.hold([]); r3.s.run(WORM_UP + 0.8); t.check(w3.state === 'gone', `course ${level}: a worm stayed up ${WORM_UP + 0.8} s ("${w3.state}")`); }
  }
  // a lost life puts the creatures ahead back under the sand
  { const r = begin(13), w = r.c.worms[0], q = r.c.scorpions[0]; w.state = 'up'; q.state = 'walk'; q.x = 99; r.sim.clock = 0.02; r.s.hold([]); r.s.run(0.2);
    for (let i = 0; i < 5 / STEP && r.s.state !== 'playing'; i++) r.s.tick();
    t.check(r.s.livesLost === 1 && (w.z < r.g.sim.p.z || w.state === 'hidden') && (q.z < r.g.sim.p.z || (q.state === 'hidden' && q.x === q.from)), `course 13: after a lost life the worm is "${w.state}" and the scorpion "${q.state}"`); }
  // none on a mirage rush
  for (const level of BONUS_LEVELS) { const r = begin(level); t.check(r.c.worms.length === 0 && r.c.scorpions.length === 0, `course ${level}: creatures on a mirage rush`); }
}

// ── 15 · the creature badges ──
{
  const badges = (level, script) => {
    const s = G.start({ seed: 3, level }), g = s.game, got = [];
    s.unlock = (id) => got.push(id);
    for (const evs of script(g)) { g.sim.step = () => evs; s.tick(); }
    return got;
  };
  const scorp = { kind: 'scorpion' }, rock = { kind: 'rock' };
  t.check(badges(9, () => [[{ type: 'cleared', o: scorp }], [{ type: 'cleared', o: rock }], [{ type: 'cleared', o: scorp }]]).indexOf('scorpions') < 0, 'two scorpions jumped gave Scorpion Hopper');
  t.check(badges(9, () => [[{ type: 'cleared', o: scorp }], [{ type: 'cleared', o: scorp }], [{ type: 'cleared', o: scorp }]]).includes('scorpions'), 'three scorpions jumped on a course did not give Scorpion Hopper');
  t.check(badges(11, () => [[{ type: 'dodge', w: { side: 1 } }], [{ type: 'finish', left: 3 }]]).includes('worms'), 'a course with sand worms finished without a hit did not give Worm Dodger');
  t.check(!badges(11, () => [[{ type: 'spin', by: { kind: 'worm', w: {} } }], [{ type: 'finish', left: 3 }]]).includes('worms'), 'a worm hit still gave Worm Dodger');
  t.check(!badges(4, () => [[{ type: 'finish', left: 3 }]]).includes('worms'), 'a course with no sand worms gave Worm Dodger');
}

// ── 13 · the picture: every frame draws, all along every course ──
{
  const CTX = new Proxy(function () {}, { get: (_, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : CTX), apply: () => CTX, set: () => true });   // (a canvas that draws nothing)
  let frames = 0;
  for (let level = 1; level <= FINAL_LEVEL; level++) {
    const s = G.start({ seed: 7, level }), g = s.game, c = g.course, p = g.sim.p, end = c.bonus ? 1500 : c.len + 40;
    const spots = [];
    for (let z = 0; z <= end; z += 15) spots.push([z, 0]);
    for (const q of c.pits) spots.push([q.z + 1, (q.x0 + q.x1) / 2]);
    for (const w of c.walls) { w.broken.push(w.x + w.half + 2); spots.push([w.z - 10, w.x], [w.z + 1, w.x]); }
    c.worms.forEach((w, i) => { w.state = ['stir', 'up', 'dive'][i % 3]; w.t = 0.3; spots.push([w.z - 40, 0], [w.z - 8, 0]); });
    c.scorpions.forEach((q, i) => { q.state = i % 2 ? 'walk' : 'flee'; q.t = 0.1; spots.push([q.z - 20, 0]); });
    for (const [z, x] of spots) {
      g.sim.rivals.forEach((q, i) => Object.assign(q, { z: z + [-2, 6, 30][i], x: x + [1.5, -1, 0][i], y: groundAt(c, z + [-2, 6, 30][i]), air: i === 2 && z % 30 === 0 }));
      Object.assign(p, { z, x: Math.max(-HALF, Math.min(HALF, x)), y: groundAt(c, z), sand: c.pits.find((q) => z > q.z && z < q.z + q.l && x > q.x0 && x < q.x1) || null, sink: 0.4 });
      g.snapCamera();
      try { g.render(CTX); frames++; } catch (e) { t.check(false, `course ${level}: drawing at ${z.toFixed(0)} m failed: ${e.message}`); break; }
    }
  }
  t.check(frames > 1000, `only ${frames} frames drawn`);
}

// ── 16 · boost pads and a big landing (more to do, section 1, 5 Dec 2026) ──
{
  for (const level of [3, 12]) {
    const r = begin(level), { s, sim, p, c } = r, q = c.pads.find((o) => !c.dunes.some((d) => d.crest > o.z - 30 && d.crest < o.z + 160)) || c.pads[0];   // (one with no dune just after it)
    if (!t.check(!!q, `course ${level}: no boost pads`)) continue;
    c.scorpions.length = 0; c.storms.length = 0; sim.rivals.length = 0;       // (this is about the pad: nothing scuttles across, no rivals, no wind)
    Object.assign(p, { x: q.x, z: q.z - 25, y: groundAt(c, q.z - 25), v: sim.R.top, vx: 0 }); sim.i0 = 0; sim.clock = 99;
    let topV = 0, onFor = 0;
    for (let i = 0; i < 4 / STEP && s.state === 'playing'; i++) {
      const dx = lineAt(c.knots, p.z + Math.max(6, p.v * 0.35)) - p.x;      // (along the safe line, tucked)
      s.hold(Math.abs(dx) > 0.25 ? ['down', dx > 0 ? 'right' : 'left'] : ['down']); s.tick();
      if (p.boost > 0) onFor += STEP;
      topV = Math.max(topV, p.v);
    }
    t.check(r.saw('boost').length === 1, `course ${level}: riding over a boost pad gave ${r.saw('boost').length} boosts`);
    t.check(topV > sim.R.top * 1.1 && topV <= sim.R.top * BOOST_K + 1e-6, `course ${level}: boosted, the skiff reached ${topV.toFixed(1)} m/s (top ${sim.R.top.toFixed(1)}, boosted at most ${(sim.R.top * BOOST_K).toFixed(1)})`);
    t.check(Math.abs(onFor - BOOST_T) < 0.05, `course ${level}: the boost lasted ${onFor.toFixed(2)} s (it should be ${BOOST_T})`);
    // a spin-out ends the boost at once
    const r2 = begin(level), q2 = r2.c.pads[0];
    Object.assign(r2.p, { x: q2.x, z: q2.z - 5, y: groundAt(r2.c, q2.z - 5), v: r2.sim.R.top, vx: 0 }); r2.sim.i0 = 0; r2.sim.clock = 99;
    r2.s.hold(['down']); r2.s.run(0.6);
    if (t.check(r2.p.boost > 0, `course ${level}: no boost after riding over the pad`)) { r2.sim.spinOut([], { kind: 'rock' }); t.check(r2.p.boost === 0, `course ${level}: a spin-out kept the boost (${r2.p.boost.toFixed(2)} s)`); }
  }
  // a boosted skiff leaves the sand no faster than AIR_MAX of top speed, so every flight lands where its dune keeps clear sand
  // (and it does leave it: found 6 Dec 2026, a skiff boosted over a crest stuck to the slip face instead of flying)
  const r = begin(8), { s, sim, p, c } = r, d = c.dunes[0]; c.storms.length = 0; sim.rivals.length = 0;
  Object.assign(c, { scorpions: [], worms: [], pits: [], walls: [] }); c.obstacles.length = 0;
  Object.assign(p, { x: lineAt(c.knots, d.z - 5), z: d.z - 5, y: groundAt(c, d.z - 5), v: sim.R.top * BOOST_K, vx: 0, boost: 5 }); sim.i0 = 0; sim.clock = 99;
  let left = null;
  for (let i = 0; i < 6 / STEP && s.state === 'playing'; i++) { s.hold(['down']); s.tick(); if (p.air && left == null) left = p.v; if (left != null && !p.air) break; }
  t.check(left != null && left <= sim.R.top * AIR_MAX + 1e-6, `course 8: a boosted skiff left the crest at ${left?.toFixed(1)} m/s (no faster than ${(sim.R.top * AIR_MAX).toFixed(1)})`);
  // and a crest throws the skiff at every speed from cruising to boosted, wherever the step falls
  for (const level of [3, 8, 14]) {
    const rr = begin(level), c2 = rr.c; let stuck = 0, tried = 0;
    for (const d of c2.dunes.slice(0, 4)) for (let v = rr.sim.R.cruise; v <= rr.sim.R.top * BOOST_K + 1e-9; v += 0.37) {
      const sim2 = rr.sim, p2 = sim2.p; tried++;
      Object.assign(p2, { z: d.crest - 2.13, x: 0, y: groundAt(c2, d.crest - 2.13), v, vx: 0, air: '', airT: 0, boost: 9, spinT: 0, sand: null });
      let flew = false; for (let i = 0; i < 60 && !flew; i++) { sim2.step({ tuck: true }, STEP); flew = p2.air === 'crest'; p2.v = v; }
      if (!flew) stuck++;
    }
    t.check(stuck === 0, `course ${level}: ${stuck} of ${tried} runs over a crest stuck to the slip face`);
  }
  // a scoring flight landed is a burst of speed
  t.check(r.saw('air').length >= 1 ? r.saw('landBoost').length >= 1 : true, 'course 8: a long flight landed without its burst of speed');
}

// ── 17 · rivals (more to do, section 2, 5 Dec 2026) ──
{
  t.check(begin(1).sim.rivals.length === 0, 'course 1 has rivals (they come from course 2)');
  for (const level of [2, 7, 14]) {
    const r = begin(level), { s, sim, p, c } = r, n = level < 6 ? 2 : 3;
    t.check(sim.rivals.length === n, `course ${level}: ${sim.rivals.length} rivals (want ${n})`);
    sim.rivals.forEach((q, i) => t.check(Math.abs(q.z - p.z - RIVAL_OFF[i]) < 1e-9, `course ${level}: rival ${i} starts ${(q.z - p.z).toFixed(1)} m ahead (want ${RIVAL_OFF[i]})`));
    t.check(sim.place() === n + 1, `course ${level}: you start ${sim.place()}th (want last, ${n + 1})`);
    // they keep to the safe line's clear sand, on the sand or in a flight off a crest, never under it
    let worst = 0, flew = false;
    for (let i = 0; i < 20 / STEP; i++) {
      sim.step({}, STEP);
      for (const q of sim.rivals) {
        worst = Math.max(worst, Math.abs(q.x - lineAt(c.knots, q.z) - laneAt(q.r, q.z)) - Math.abs(q.nudge));
        t.check(q.y >= groundAt(c, q.z) - 1e-6 && Number.isFinite(q.x), `course ${level}: rival ${q.id} under the sand at ${q.z.toFixed(0)} m`);
        if (q.air) flew = true;
        if (Math.abs(q.x - lineAt(c.knots, q.z)) > 0.7 * sim.R.corridor + 0.6 + Math.abs(q.nudge)) { t.check(false, `course ${level}: rival ${q.id} left the clear sand at ${q.z.toFixed(0)} m`); break; }
      }
    }
    t.check(worst < 1e-6, `course ${level}: a rival was ${worst.toFixed(2)} m off its lane`);
    if (level === 7) t.check(flew, 'course 7: no rival flew off a crest in 20 s');
    // a restart at a gate lines them up ahead of you again
    sim.gate = 0; sim.lost = 0; sim.reset();
    sim.rivals.forEach((q, i) => t.check(Math.abs(q.z - c.gates[0].z - RIVAL_OFF[i]) < 1e-9, `course ${level}: after a restart rival ${i} is ${(q.z - c.gates[0].z).toFixed(1)} m ahead`));
    // they stop in the oasis past the finish
    for (const q of sim.rivals) { q.z = c.len - 5; q.y = groundAt(c, q.z); q.air = false; }
    p.z = 0; for (let i = 0; i < 6 / STEP; i++) sim.step({}, STEP);
    sim.rivals.forEach((q, i) => t.check(q.z > c.len && q.z <= c.len + 25 + i * 6 + 1e-9, `course ${level}: rival ${i} rode on to ${(q.z - c.len).toFixed(1)} m past the finish`));
  }
  // a bump: side by side on the sand costs speed and shoves you aside, never a spin-out or a life
  {
    const r = begin(4), { s, sim, p, c } = r, q = sim.rivals[0], lives = s.lives;
    c.scorpions.length = 0; sim.i0 = c.obstacles.length; sim.clock = 99;
    const z = c.gates[0].z + 30;
    q.r = { ...q.r, lanes: [{ z: -1e9, lane: 0 }] };       // (holding its lane: the safe line)
    Object.assign(q, { z: z + 0.5, y: groundAt(c, z + 0.5), air: false, v: 20 });
    Object.assign(p, { z, x: lineAt(c.knots, z + 0.5) - 0.8, y: groundAt(c, z), v: 30, vx: 0 });
    sim.step({}, STEP);
    const b = r.saw('bump');
    t.check(b.length === 1, `a rival side by side gave ${b.length} bumps`);
    t.check(Math.abs(p.v - 30 * BUMP_SLOW) < 1, `after a bump the skiff rides at ${p.v.toFixed(1)} m/s (want about ${(30 * BUMP_SLOW).toFixed(1)})`);
    t.check(p.vx < -BUMP_VX * 0.8, `a bump from the right shoved the skiff at ${p.vx.toFixed(1)} m/s (want about −${BUMP_VX})`);
    t.check(p.spinT <= 0 && r.saw('spin').length === 0 && s.lives === lives, 'a bump was a spin-out or cost a life');
    p.x = q.x - 0.3; sim.step({}, STEP);
    t.check(r.saw('bump').length === 1, 'a second bump came straight after the first');
    // in the air you ride over it
    const r2 = begin(4), q2 = r2.sim.rivals[0];
    Object.assign(q2, { z: 300.5, y: groundAt(r2.c, 300.5), air: false });
    Object.assign(r2.p, { z: 300, x: lineAt(r2.c.knots, 300.5) + laneAt(q2.r, 300.5), y: groundAt(r2.c, 300) + 2, air: 'hop', vy: 2, v: 30 });
    r2.sim.step({}, STEP);
    t.check(r2.saw('bump').length === 0, 'a skiff in the air bumped a rival');
  }
  // the slipstream: DRAFT_T s in a rival's wake is a burst of speed; overtaking moves you up a place
  for (const level of [3, 12]) {
    const r = begin(level), { s, sim, p, c } = r, q = sim.rivals[0];
    c.scorpions.length = 0; c.pads.length = 0; sim.i0 = c.obstacles.length; sim.clock = 99;
    const z = c.gates[0].z + 20;
    sim.rivals.forEach((o, i) => Object.assign(o, { z: z + 300 + i * 50, y: groundAt(c, z + 300 + i * 50) }));   // (the others far ahead)
    q.r = { ...q.r, lanes: [{ z: -1e9, lane: 0 }] };       // (holding its lane: the safe line)
    Object.assign(q, { z: z + 8, y: groundAt(c, z + 8), air: false });
    Object.assign(p, { z, x: lineAt(c.knots, z + 8), y: groundAt(c, z), v: q.v, vx: 0, boost: 0 });
    let burst = null, before = sim.place(), after = null;
    for (let i = 0; i < 6 / STEP && after == null; i++) {
      const dx = (burst == null ? q.x : q.x + 2.4) - p.x;    // in its wake; then out of it, and past
      s.hold(Math.abs(dx) > 0.5 ? [dx > 0 ? 'right' : 'left'] : Math.abs(dx) > 0.15 ? ['down', dx > 0 ? 'right' : 'left'] : ['down']); s.tick();
      if (burst == null && r.saw('draft').length) { burst = p.boost; t.check(Math.abs(burst - DRAFT_BOOST_T) < 0.05, `course ${level}: a slipstream burst of ${burst.toFixed(2)} s (want ${DRAFT_BOOST_T})`); }
      if (r.saw('overtake').length) after = sim.place();
    }
    t.check(burst != null, `course ${level}: ${DRAFT_T} s in a rival's wake gave no slipstream`);
    t.check(after === before - 1 && r.saw('overtake')[0].pos === after, `course ${level}: overtaking took you from ${before} to ${after}`);
    t.check(r.saw('bump').length === 0, `course ${level}: riding the wake and passing wide bumped the rival`);
  }
  // the mirage rushes have no rivals
  t.check(begin(BONUS_LEVELS[0]).sim.rivals.length === 0, 'a mirage rush has rivals');
}

// ── 18 · tricks (more to do, section 3, 5 Dec 2026) ──
{
  /** A flight off a dune crest on an empty course; `act(left, p)` gives the keys each step (left: the
   *  flight's seconds still to come). Returns what was seen on landing. */
  const fly = (level, act, dune = null, tuckUp = false) => {
    const r = begin(level), { s, sim, p, c } = r;
    Object.assign(c, { scorpions: [], worms: [], pads: [], pits: [], walls: [], storms: [] }); c.obstacles.length = 0; sim.rivals.length = 0; sim.i0 = 0; sim.clock = 99;
    const d = dune != null ? c.dunes[dune] : longest(c, sim).d, z = d.crest - 30;
    Object.assign(p, { z, x: lineAt(c.knots, z), y: groundAt(c, z), v: sim.R.top, vx: 0 });
    const lives = s.lives; let flew = false, landed = false;
    for (let i = 0; i < 6 / STEP && !landed; i++) {
      const left = p.air ? flightFrom(c, p.z, p.y, p.v, p.vy).t : 9, keys = act(left, p) || {};
      sim.step({ dir: 0, tuck: keys.tuck ?? tuckUp, jump: !!keys.jump }, STEP);
      if (p.air === 'crest') flew = true; else if (flew) landed = true;
    }
    return { r, flew, lives: lives - s.lives, trick: r.saw('trick')[0], wipe: r.saw('spin').find((e) => e.by?.kind === 'roll'), rolls: r.saw('roll').length, boost: p.boost, p };
  };
  /** The dune with the longest flight at top speed. */
  function longest(c, sim) { let best = { t: 0, d: null, i: 0 }; c.dunes.forEach((d, i) => { const v = sim.R.top, f = flightFrom(c, d.crest, groundAt(c, d.crest), v, v * slopeAtC(c, d.crest - 1)).t; if (f > best.t) best = { t: f, d, i }; }); return best; }
  const slopeAtC = (c, z) => (groundAt(c, z + 0.5) - groundAt(c, z - 0.5));
  // one roll, pressed early: landed whole
  let pressed = 0;
  const once = (when) => (left) => { if (left < 9 && pressed === 0 && left <= when) { pressed = 1; return { jump: true }; } return {}; };
  pressed = 0; const a = fly(7, once(ROLL_T * 1.6));
  t.check(a.flew && a.trick?.rolls === 1 && !a.trick.sketchy && !a.wipe, `course 7: a roll begun with time to spare did not land whole (${JSON.stringify(a.trick)})`);
  t.check(Math.abs(a.boost - (LAND_BOOST_T + ROLL_BURST) + STEP) < 0.03, `course 7: a roll landed gave a ${a.boost.toFixed(2)} s burst (want ${LAND_BOOST_T + ROLL_BURST})`);
  // begun too late: landed between ROLL_BAIL and ROLL_OK round is a wipe-out, never a life
  pressed = 0; const w = fly(7, once(ROLL_T * (ROLL_BAIL + ROLL_OK) / 2));
  t.check(!!w.wipe && !w.trick && w.lives === 0 && w.p.spinT > 0, `course 7: landing halfway round a roll was no wipe-out (or cost a life)`);
  // barely begun: he pulls out of it (no trick, no wipe-out); nearly round: he rights it (sketchy)
  pressed = 0; const b0 = fly(7, once(ROLL_T * ROLL_BAIL * 0.5));
  t.check(!b0.wipe && !b0.trick && b0.rolls === 1, `course 7: a roll barely begun at the landing was ${b0.wipe ? 'a wipe-out' : 'scored'}`);
  pressed = 0; const k = fly(7, once(ROLL_T * (ROLL_OK + 1) / 2));
  t.check(!k.wipe && k.trick?.rolls === 1 && k.trick.sketchy, `course 7: a roll nearly round at the landing was not a sketchy landing (${JSON.stringify(k.trick)}, wipe ${!!k.wipe})`);
  // a double: press again during the first roll, on a long flight
  { let n = 0, first = 0; const two = fly(12, (left, p) => {
      if (left < 9 && !first) first = left + p.airT;
      if (left < 9 && p.airT > 0.15 && n === 0) { n = 1; return { jump: true }; }
      if (n === 1 && p.roll > 0.4) { n = 2; return { jump: true }; }
      return {}; });
    t.check(two.trick?.rolls === 2 || first < ROLL_T * 2 + 0.2, `course 12: two presses on a ${first.toFixed(2)} s flight gave ${JSON.stringify(two.trick)}`); }
  // a hop on the flat cannot roll
  { const r = begin(3), { sim, p, c } = r; Object.assign(c, { scorpions: [], worms: [], pads: [] }); c.obstacles.length = 0; sim.rivals.length = 0; sim.clock = 99;
    const z = c.gates[0].z + 5; Object.assign(p, { z, x: lineAt(c.knots, z), y: groundAt(c, z), v: 20 });
    sim.step({ jump: true }, STEP); sim.step({}, STEP); for (let i = 0; i < 20; i++) sim.step({ jump: i % 2 === 0 }, STEP);
    t.check(p.air === 'hop' || r.saw('hop').length, 'course 3: no hop'); t.check(r.saw('roll').length === 0, 'course 3: a hop on the flat rolled'); }
  // a sail grab: TUCK pressed in the air counts; held from the ground it does not
  let rel = 0;
  const g1 = fly(7, (left) => (left < 9 ? (rel++ < 3 ? { tuck: false } : { tuck: true }) : { tuck: true }));
  t.check(g1.trick && g1.trick.grab >= GRAB_MIN && g1.trick.rolls === 0, `course 7: a sail grab pressed in the air did not count (${JSON.stringify(g1.trick)})`);
  const g2 = fly(7, () => ({ tuck: true }));
  t.check(!g2.trick, `course 7: tucking all the way from the ground was a sail grab (${JSON.stringify(g2.trick)})`);
}

// ── 19 · sandstorms and treasure (more to do, section 4, 6 Dec 2026) ──
{
  for (const level of [1, 3]) t.check(begin(level).c.storms.length === 0, `course ${level} has a sandstorm (they come from course 4)`);
  for (const level of [4, 9, 14]) {
    const r = begin(level), { sim, p, c } = r, q = c.storms[0];
    if (!t.check(!!q, `course ${level}: no sandstorm`)) continue;
    Object.assign(c, { scorpions: [], worms: [], pits: [], walls: [] }); c.obstacles.length = 0; sim.rivals.length = 0; sim.clock = 99;
    t.check(Math.abs(windAt(c, (q.z0 + q.z1) / 2) - q.wind) < 1e-9 && Math.abs(windAt(c, q.z0 + STORM_RAMP / 2) - q.wind / 2) < 1e-9 && windAt(c, q.z0 - 1) === 0, `course ${level}: the wind does not blow up over STORM_RAMP`);
    // in its heart an unsteered skiff drifts across with the wind
    const z = (q.z0 + q.z1) / 2 - 10; Object.assign(p, { z, x: 0, y: groundAt(c, z), v: 5, vx: 0, air: '', spinT: 0, sand: null });
    for (let i = 0; i < 0.5 / STEP; i++) sim.step({}, STEP);
    t.check(Math.abs(p.x - q.wind * 0.5) < 0.05, `course ${level}: half a second in the storm drifted the skiff ${p.x.toFixed(2)} m (want ${(q.wind * 0.5).toFixed(2)})`);
    // outside it, nothing
    const z2 = q.z0 - 60; Object.assign(p, { z: z2, x: 0, y: groundAt(c, z2), v: 5, vx: 0 });
    if (stormAt(c, z2).k === 0) { for (let i = 0; i < 0.5 / STEP; i++) sim.step({}, STEP); t.check(Math.abs(p.x) < 1e-9, `course ${level}: the skiff drifted ${p.x.toFixed(2)} m outside the storm`); }
  }
  // treasure: over a chest scoops it up; past it, or flying high over it, does not
  {
    const r = begin(8), { sim, p, c } = r;
    Object.assign(c, { scorpions: [], worms: [], pits: [], walls: [], storms: [] }); c.obstacles.length = 0; sim.rivals.length = 0; sim.clock = 99;
    const [k0, k1, k2] = c.chests;
    const pass = (k, dx, dy = 0) => { Object.assign(p, { z: k.z - 3, x: k.x + dx, y: groundAt(c, k.z - 3) + dy, v: 20, vx: 0, air: dy ? 'hop' : '', vy: dy ? 4 : 0, airT: 0, spinT: 0, sand: null }); for (let i = 0; i < 0.3 / STEP; i++) sim.step({}, STEP); };
    pass(k0, CHEST_R + 0.3);
    t.check(!k0.got && r.saw('chest').length === 0, 'course 8: riding past a chest scooped it up');
    pass(k0, 0.4);
    t.check(k0.got && r.saw('chest').length === 1 && r.saw('chest')[0].n === 1 && r.saw('chest')[0].of === c.chests.length, `course 8: riding over a chest did not scoop it up (${JSON.stringify(r.saw('chest').map((e) => [e.n, e.of]))})`);
    if (k1) { pass(k1, 0, 3); t.check(!k1.got, 'course 8: flying high over a chest scooped it up'); }
    for (const k of c.chests) if (!k.got) pass(k, 0);
    const last = r.saw('chest').at(-1);
    t.check(c.chests.every((k) => k.got) && last.n === last.of, 'course 8: scooping every chest did not count them all');
    void k2;
  }
  t.check(begin(BONUS_LEVELS[0]).c.storms.length === 0 && begin(BONUS_LEVELS[0]).c.chests.length === 0, 'a mirage rush has storms or chests');
}

// ── 10 · phone buttons ──
{
  const s = G.start({ seed: 1, level: 1 }), g = s.game;
  s.coarse = true; s.bands = { top: 0, bottom: 220 }; g.layout();
  const press = (...names) => { s.input.pointers = new Map(names.map((n, i) => [i + 1, { x: g.ctl[n].x + 3, y: g.ctl[n].y - 2 }])); return g.buttons(); };
  for (const n of ['left', 'right', 'tuck', 'jump']) { const on = press(n); t.check(on[n] && Object.values(on).filter(Boolean).length === 1, `phone: a finger on ${n} pressed ${JSON.stringify(on)}`); }
  const two = press('left', 'jump');
  t.check(two.left && two.jump && !two.right && !two.tuck, `phone: two thumbs on ◀ and JUMP pressed ${JSON.stringify(two)}`);
  for (const [n, b] of Object.entries(g.ctl)) t.check(b.x - b.r >= 26 && b.x + b.r <= 480 - 26, `phone: the ${n} button is within 26 px of the screen's side edge`);
}

// ── badges for "more to do" (6 Dec 2026): a barrel roll landed, all the treasure on a course, a race won ──
{
  const badges = (level, setup) => {
    const s = G.start({ seed: 2, level }), g = s.game, got = new Set();
    s.unlock = (id) => got.add(id);
    for (let i = 0; i < 400 && s.state !== 'playing'; i++) s.tick();
    setup(g, s);
    for (let i = 0; i < 30; i++) s.tick();
    return got;
  };
  const fake = (list) => (g) => { const real = g.sim.step.bind(g.sim); let once = list; g.sim.step = (...a) => { const ev = real(...a); if (once) { ev.push(...once); once = null; } return ev; }; };
  let got = badges(4, fake([{ type: 'trick', rolls: 1, grab: 0, sketchy: false }]));
  t.check(got.has('roll'), 'a barrel roll landed should win the Barrel Roll badge');
  got = badges(4, fake([{ type: 'trick', rolls: 0, grab: 0.6, sketchy: false }, { type: 'trick', rolls: 1, grab: 0, sketchy: false, wipe: true }].slice(0, 1)));
  t.check(!got.has('roll'), 'a sail grab alone should not win the Barrel Roll badge');
  got = badges(4, (g) => fake([{ type: 'chest', k: { x: g.sim.p.x, z: g.sim.p.z }, n: 1, of: 2 }])(g));
  t.check(!got.has('treasure'), 'one chest of two should not win the Treasure Hunter badge');
  got = badges(4, (g) => fake([{ type: 'chest', k: { x: g.sim.p.x, z: g.sim.p.z }, n: 2, of: 2 }])(g));
  t.check(got.has('treasure'), 'all the treasure on a course should win the Treasure Hunter badge');
  const finish = (ahead) => (g) => { const sim = g.sim; sim.p.z = g.course.len - 0.05; sim.rivals.forEach((q) => { q.z = ahead ? g.course.len + 5 : 0; }); };
  got = badges(4, finish(false));
  t.check(got.has('winner') && got.has('first'), `finishing ahead of every rival should win First Past the Post (${[...got]})`);
  got = badges(4, finish(true));
  t.check(!got.has('winner'), 'finishing behind a rival should not win First Past the Post');
  got = badges(1, finish(false));
  t.check(!got.has('winner'), 'a course with no rivals is no race to win');
}

t.done(`${runs} courses finished after a real spin-out (${spins} spin-outs in all); a spin-out costs speed and time, never a life; every gate adds its time and keeps what was left; running out costs one life and restarts you at the last gate with its time and a little mercy; a jump clears a rock but not a cactus; the soft sand beyond the posts holds you back; a dune crest taken fast is a flight; tuck is faster; the sun heats him, the shade, ice, oases and gates cool him, too hot slows him but never takes a life; the mirage rushes cannot be lost; the finish ends the course; quicksand is a crawl and a jump clears it right across; the arch is clean, the wall's stone a spin-out no jump clears; pillars stand, columns can be jumped; scorpions pop out and scuttle across (a jump clears one), sand worms stir, burst out on their side and dive again; every frame draws all along every course; boost pads and big landings are bursts of speed; the rivals line up ahead, bump, give a slipstream and can be overtaken; a barrel roll landed scores and a half-done one is a wipe-out, a sail grab is TUCK in the air; sandstorms blow you across and treasure chests can be scooped up; phone buttons read each finger`);
