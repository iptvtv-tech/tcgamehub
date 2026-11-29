// node games/dune-skiff/test.mjs
// Plays the real Dune Skiff headless (tools/lib/headless.mjs) and proves:
//   1 · every course can be finished after a real mistake: the benchmark's rider rides straight into
//       a cactus or a rock (a spin-out), carries on and reaches the finish, with the rules checked
//       after every step
//   2 · a spin-out costs speed and time, never a life: straight after one the skiff is slow and
//       cannot steer, and nothing else can spin it until 1.5 s after it is going again
//   3 · the clock: every gate adds its time and keeps what was left; running out costs exactly one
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
//  10 · phone buttons: each finger presses the button nearest to it, two thumbs work together, and no
//       button sits in the strips at the screen's side edges where iPhones start their own swipes
import { loadGame, reporter, STEP } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { groundAt, lineAt, meltK, HALF, EDGE, SOFT, TUCK, SPIN_T, SAFE_T, MERCY_T, STEER, STEER_TUCK, AIR_PAY, HOT, MELT_SLOW, ICE_COOL, OASIS_COOL, WATER_SLOW, SHADE_COOL, GATE_COOL, RESTART_HEAT, BONUS_LEVELS, FINAL_LEVEL } from './world.js';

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
  // every gate adds its time and keeps what was left
  const r = begin(6), { s, sim, c } = r;
  rideLine(r, 200, (q) => q.saw('gate').length >= 2);
  const gs = r.saw('gate');
  t.check(gs.length >= 2, `course 6: the rider passed only ${gs.length} gates`);
  for (const e of gs) t.check(Math.abs(e.added - c.gates[e.k].t) < 1e-9 && e.left > 0, `course 6: gate ${e.k + 1} added ${e.added} s (it allows ${c.gates[e.k].t})`);
  // run out of time before the first gate: one life, back at the start line with the start's time
  const a = begin(6), lives0 = a.s.livesLost;
  a.sim.clock = 0.05; a.s.hold([]); a.s.run(0.2);
  t.check(a.saw('timeout').length === 1 && a.s.livesLost === lives0 + 1, `course 6: the clock ran out: ${a.saw('timeout').length} time-outs, ${a.s.livesLost - lives0} lives lost`);
  const back = (q) => { for (let i = 0; i < 5 / STEP && q.s.state !== 'playing'; i++) q.s.tick(); };      // (the engine's pause, then the restart)
  back(a);
  t.check(a.s.state === 'playing' && Math.abs(a.g.sim.p.z) < 1, `course 6: after a time-out before any gate the skiff restarts at z=${a.g.sim.p.z.toFixed(0)} (the start line is at 0)`);
  t.check(Math.abs(a.g.sim.clock - (a.c.start + MERCY_T)) < 0.05, `course 6: the clock after the restart is ${a.g.sim.clock.toFixed(1)} (the start allows ${a.c.start}, plus ${MERCY_T} for the life lost)`);
  // pass a gate, then run out: back at that gate with its time (and the mercy)
  const b = begin(6);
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
    // (one standing alone, so the test is about it and nothing else)
    const r = begin(level), { s, sim, p, c } = r, o = c.obstacles.find((q) => q.kind === kind && !q.out && q.z > 200 && !c.obstacles.some((w) => w !== q && Math.abs(w.z - q.z) < 16 && Math.abs(w.x - q.x) < w.r + q.r + 2.5));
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
  s.hold(['down']); s.run(25);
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

t.done(`${runs} courses finished after a real spin-out (${spins} spin-outs in all); a spin-out costs speed and time, never a life; every gate adds its time and keeps what was left; running out costs one life and restarts you at the last gate with its time and a little mercy; a jump clears a rock but not a cactus; the soft sand beyond the posts holds you back; a dune crest taken fast is a flight; tuck is faster; the sun heats him, the shade, ice, oases and gates cool him, too hot slows him but never takes a life; the mirage rushes cannot be lost; the finish ends the course; phone buttons read each finger`);
