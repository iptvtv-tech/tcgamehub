// Benchmark contract for Avalanche Run (see tools/bench.mjs). Try it: node tools/bench.mjs --games=avalanche-run
// The bot rides by eye: it jumps a rock or a crack when it is about a third of a second away, swings
// its sword at a yeti within reach, at a snowball about to arrive and at a boulder bounding in, pops
// up onto a ruined wall as it comes to one (to grind it), rides
// the kickers as they come (a wide crevasse always has one at its edge), sits still in the air so
// the sled levels itself, and tucks when the avalanche is close. Skill follows the shared player
// model (tools/lib/player.mjs): a less skilled rider times each jump with a wobble (late or early,
// and later on average by part of its reaction time), now and then doesn't see one coming at all,
// tucks only a reaction time after the avalanche gets close, swings late, and now and then tries
// a flip and lets go at the wrong moment. The expert has no limits.
import { snowAt, gradeAt, gapAt, wrap, MAX_GAP, START_GAP, SLASH_REACH, RAIL_H } from './world.js';
import { player, gauss } from '../../tools/lib/player.mjs';

/** This rider's timing for one obstacle, drawn once per try: how late it acts (s, negative = early)
 *  and whether it misses the obstacle altogether. After a lost life the rider comes back to the
 *  same obstacles and draws again (a player who just fell into a crack watches for it). */
function timing(b, key, lost = 0) {
  const P = player(b);
  if (b.mem.tries !== lost) { b.mem.tries = lost; b.mem.timing = new Map(); }
  const T = (b.mem.timing ||= new Map());
  if (!T.has(key)) T.set(key, { dt: P.aim > 0 ? gauss(b) * P.aim * 0.12 + P.react * 0.5 * b.rand() : 0, miss: P.slip > 0 && b.rand() < P.slip });
  return T.get(key);
}

function bot(g, s, b) {
  const sim = g.sim, p = sim.p, sl = g.slope, m = b.mem;
  if (p.air) {
    if (b.skill < 0.9 && p.from === 'kicker') {            // an average rider tries a backflip off some kickers …
      if (p.airT < 0.02) m.flip = b.rand() < 0.25 * (1 - b.skill) + 0.1 ? 0.55 + b.rand() * 0.5 * (1.4 - b.skill) : 0;
      if (p.airT < m.flip) { swing(g, b); return s.hold(['left']); }        // … and holds it for about a flip's worth
    }
    swing(g, b); return s.hold([]);
  }
  const keys = [];
  // tuck: the expert always does; others once the avalanche has been close for a reaction time
  const P = player(b), close = sim.gap < START_GAP * (0.6 + 0.6 * P.look);
  if (close) m.closeAt ??= b.t ?? 0; else m.closeAt = null;
  if (g.bonus || P.react === 0 || (close && (b.t ?? 0) - m.closeAt >= P.react)) keys.push('down');
  const late = P.react * 0.5 * p.v;                                    // about how late this rider swings (m)
  const rock = sl.rocks.find((r) => !r.hit && r.x > p.x);
  const crack = sl.gaps.find((c) => c.crack && c.x > p.x);
  let jump = false;
  if (rock) { const t = timing(b, rock, sim.lost); if (!t.miss && rock.x - p.x < Math.max(2.4, p.v * 0.3) - t.dt * p.v) jump = true; }
  if (crack) { const t = timing(b, crack, sim.lost); if (!t.miss && crack.x - p.x < Math.max(1.2, p.v * 0.1) - t.dt * p.v * 0.5) jump = true; }
  // a wall: JUMP as the sled comes level with its start pops it up onto the top (a late rider misses it)
  const wall = !p.grind && (sl.ruins || []).find((r) => p.x > r.x - 1.5 && p.x < r.x + 2);
  if (wall) { const t = timing(b, wall, sim.lost); if (!t.miss && t.dt * p.v < 3) jump = true; }
  // the giant (run 15): tuck through its stamp, and skip only a jump whose flight would
  // carry into it (the run keeps rocks clear of the giant's ground, so this is rare)
  const gi = sim.giant;
  if (gi && gi.state === 'standing') {
    const d = gi.x - p.x;
    if (d > -3 && d < p.v * 0.9 + 8 && !keys.includes('down')) keys.push('down');
    if (jump && d > 0 && p.x + p.v * 1.15 + 6 > gi.x - 4) jump = false;
  }
  if (jump && !m.pressed) { keys.push('up'); m.pressed = true; } else if (!jump) m.pressed = false;
  s.hold(keys);
  swing(g, b, late);
}
/** The sword: at a yeti within reach, at a snowball about to arrive, and at a wolf come to
 *  crouch or lunge in front of the sled. (The game reads a swing as one press.) */
function swing(g, b, late = 0) {
  const sim = g.sim, p = sim.p;
  const yeti = g.slope.yetis.find((y) => !y.down && y.x > p.x - 1), ball = sim.balls.find((q) => q.x > p.x - 1 && q.x - p.x < SLASH_REACH + 1 + p.v * 0.08 - late * 0.5);
  const wolf = g.slope.wolves.find((w) => w.joined && !w.gone && (w.state === 'crouch' || w.state === 'lunge') && w.wx > p.x - 1 && w.wx - p.x < SLASH_REACH + 1 - late * 0.5);
  // (the sword has a cooldown: never spend it on a wolf when a yeti is nearly in reach)
  const yetiSoon = yeti && yeti.x - p.x < SLASH_REACH + p.v * 0.55;
  const boulder = (g.slope.boulders || []).find((q) => q.joined && !q.gone && q.bx > p.x - 1 && q.bx - p.x < SLASH_REACH + p.v * 0.08 - late * 0.5);
  if (((yeti && yeti.x - p.x < SLASH_REACH + p.v * 0.12 - late) || ball || boulder || (wolf && !yetiSoon)) && p.cool <= 0) g.swing = true;
}

export default {
  levels: 15,
  limit: (level) => 150 + level * 12,
  stuck: 25,                          // the sled always moves: 25 s without getting further down is stuck
  // metres along the run (crystals in a rush); the flag keeps what was reached before a lost life
  progress: (g) => (g.bonus ? g.slope.crystals.filter((c) => c.got).length + g.sim.p.x : g.sim.p.x),
  invariants(g) {
    const sim = g.sim, p = sim.p, R = sim.R, sl = g.slope;
    if (![p.x, p.y, p.v, p.vx, p.vy, p.rot, sim.az].every(Number.isFinite)) return 'the sled or the avalanche is at NaN';
    if (p.v > R.top + 1e-6 || p.v < 0) return `the sled rides at ${p.v.toFixed(1)} m/s (top speed ${R.top.toFixed(1)})`;
    const snow = snowAt(sl, p.x);
    if (!p.air && Math.abs(p.y - snow - (p.grind ? RAIL_H : 0)) > 1e-6) return p.grind ? 'the sled is grinding off the top of the wall' : 'the sled is off the snow but not in the air';
    if (p.grind && (p.x < p.grind.x - 1e-6 || p.x > p.grind.x + p.grind.w + 1e-6)) return 'the sled is grinding past the end of its wall';
    if (!gapAt(sl, p.x) && !sim.done && p.y < snow - 0.5) return `the sled is ${(snow - p.y).toFixed(1)} m under the snow`;
    if (p.y > snow + 80) return `the sled is ${(p.y - snow).toFixed(0)} m above the snow`;
    if (!g.bonus && sim.az > p.x + 1e-6 && !sim.done) return 'the avalanche is ahead of the sled';
    if (!g.bonus && sim.gap > MAX_GAP + sim.room + 1e-6) return `the avalanche is ${sim.gap.toFixed(0)} m behind (it never falls more than ${MAX_GAP + sim.room} m back)`;
    if (p.x > sl.len + 120) return 'the sled rode past the hut';
    return null;
  },
  bot,
  // one real mistake: ride into the next rock if one is near; otherwise turn over off a kicker and land on your head
  mistake(g, s) {
    const sim = g.sim, p = sim.p, sl = g.slope;
    if (g.bonus) return false;
    if (p.tumble > 0) return true;
    if (p.air) {
      if (p.from !== 'kicker') { s.hold([]); return false; }
      const off = wrap(p.rot - Math.atan(gradeAt(sl, p.x)));
      s.hold([off >= 0 ? 'left' : 'right']);               // (◀ turns the nose up; this holds the sled upside down)
      return false;
    }
    const rock = sl.rocks.find((r) => !r.hit && r.x > p.x && r.x - p.x < 40);
    if (rock) { s.hold([]); return false; }                // straight into it
    bot(g, s, { skill: 1, rand: () => 0.5, mem: {} });
    return false;
  },
};
