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
//  10 · phone buttons: each finger presses the button nearest to it, two thumbs work together, and no
//       button sits in the strips at the screen's side edges where iPhones start their own swipes
import { loadGame, reporter, STEP } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { groundAt, lineAt, HALF, EDGE, SOFT, TUCK, SPIN_T, SAFE_T, MERCY_T, STEER, STEER_TUCK, AIR_PAY, BONUS_LEVELS, FINAL_LEVEL } from './world.js';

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
    const r = begin(level), { s, sim, p, c } = r, o = c.obstacles.find((q) => q.kind === kind && !q.out && q.z > 200);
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

t.done(`${runs} courses finished after a real spin-out (${spins} spin-outs in all); a spin-out costs speed and time, never a life; every gate adds its time and keeps what was left; running out costs one life and restarts you at the last gate with its time and a little mercy; a jump clears a rock but not a cactus; the soft sand beyond the posts holds you back; a dune crest taken fast is a flight; tuck is faster; the mirage rushes cannot be lost; the finish ends the course; phone buttons read each finger`);
