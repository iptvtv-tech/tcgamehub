// Benchmark contract for Dune Skiff (see tools/bench.mjs). Try it: node tools/bench.mjs --games=dune-skiff
// The bot steers by eye: it looks a little way ahead for the nearest rock or cactus in its path and
// steers round it (or jumps a rock it is too late to miss), keeps between the posts, steers for the
// ice blocks when it is warm (and for an oasis when it is hot), and tucks when nothing is close. A less skilled rider looks less far ahead, steers later, and tucks less.
// In the ruins it lines up with each wall's arch, steers round the quicksand beside the course,
// jumps the quicksand right across it, and jumps a fallen column it is too late to miss. It jumps a
// scorpion that will be in its way (or steers round it), and when the sand ripples it keeps to the
// other side of the course from the worm.
import { groundAt, HALF, PR, EDGE, HOP_VY, GRAV, SCORP_R, SCORP_V } from './world.js';

/** Keep a goal on the safe side of a sand worm that is stirring or up ahead. */
function wormSafe(c, p, goal, look) {
  for (const w of c.worms) {
    if (w.z < p.z - 2) continue;
    if (w.z > p.z + look * 1.6 + 10) break;
    if (w.state !== 'stir' && w.state !== 'up') continue;
    return w.side > 0 ? Math.min(goal, w.x0 - PR - 1.4) : Math.max(goal, w.x0 + PR + 1.4);
  }
  return goal;
}

/** Where the bot wants to be across the course, and whether to jump, given what lies ahead. */
function plan(g, b) {
  const sim = g.sim, p = sim.p, c = g.course, look = (0.45 + 0.4 * b.skill) * p.v + 6;
  let goal = p.x, jump = false, busy = false;
  // a pit right across the course: jump it, timed to come down past it
  const wide = c.pits.find((q) => q.wide && q.z + q.l > p.z);
  if (wide && !p.air && !p.sand) { const d = wide.z - p.z, far = p.v * 2 * HOP_VY / GRAV; if (d > 0 && d <= (far - wide.l) / 2) jump = true; }
  // a wall ahead: line up with its arch (nothing else stands near a wall)
  const wall = c.walls.find((w) => !w.passed && w.z > p.z - 0.5 && w.z < p.z + look * 1.6 + 10);
  if (wall) return { goal: wall.x, jump, busy: Math.abs(wall.x - p.x) > 1.5 };
  // a scorpion that will be in the way when the skiff gets there: jump it when close, or steer round it
  for (const q of c.scorpions) {
    const ahead = q.z - p.z;
    if (q.state !== 'walk' || ahead <= 0 || ahead > look) continue;
    const T = ahead / Math.max(1, p.v), at = q.x + q.dir * SCORP_V * T, me = p.x + p.vx * T;
    if (Math.abs(at - me) > SCORP_R + PR + 1) continue;
    if (ahead <= 0.375 * p.v && !p.air && !p.sand) return { goal: p.x, jump: true, busy: true };
    return { goal: wormSafe(c, p, at + (at > me ? -1 : 1) * (SCORP_R + PR + 1.6), look), jump, busy: true };
  }
  // quicksand beside the course in the way: steer to the side of it nearer the middle
  const pit = c.pits.find((q) => !q.wide && q.z + q.l > p.z && q.z < p.z + look && p.x > q.x0 - PR - 0.8 && p.x < q.x1 + PR + 0.8);
  if (pit) {
    const l = pit.x0 - PR - 1.4, r = pit.x1 + PR + 1.4;
    return { goal: Math.abs(l) < Math.abs(r) ? l : r, jump, busy: true };
  }
  // the nearest thing in the way within `look` metres
  let hit = null;
  for (let i = sim.i0; i < c.obstacles.length; i++) {
    const o = c.obstacles[i];
    if (o.z > p.z + look) break;
    if (o.hit || o.z < p.z - 0.5 || o.out) continue;
    const ahead = o.z - p.z, drift = p.vx * ahead / Math.max(1, p.v);
    if (Math.abs(p.x + drift - o.x) < o.r + PR + 1.2) { hit = o; break; }
  }
  if (hit) {
    busy = true;
    const ahead = hit.z - p.z;
    // steer to whichever side of it is nearer and inside the posts
    const left = hit.x - hit.r - PR - 1.6, right = hit.x + hit.r + PR + 1.6;
    const okL = left > -HALF + 0.8, okR = right < HALF - 0.8;
    goal = okL && (!okR || Math.abs(left - p.x) < Math.abs(right - p.x)) ? left : right;
    // too close to get round a rock or a fallen column: jump it
    if ((hit.kind === 'rock' || hit.kind === 'column') && ahead < Math.max(3, p.v * 0.37) && Math.abs(p.x - hit.x) < hit.r + PR + 0.3) jump = true;
  } else {
    // nothing near: when warm, steer for the next ice block (or an oasis when hot); otherwise drift
    // back towards the middle of the course
    const block = p.heat > 0.3 && c.ice.find((q) => !q.got && q.z > p.z + 2 && q.z < p.z + look * 1.6 && Math.abs(q.x) < HALF - 1);
    const pool = p.heat > 0.6 && c.oases.find((q) => q.z + q.l > p.z + 2 && q.z < p.z + look * 1.6);
    goal = pool ? pool.x : block ? block.x : Math.max(-HALF + 3, Math.min(HALF - 3, p.x * 0.98));
  }
  return { goal: wormSafe(c, p, goal, look), jump, busy };
}

function bot(g, s, b) {
  const sim = g.sim, p = sim.p, m = b.mem, keys = [];
  const { goal, jump, busy } = plan(g, b), late = (1 - b.skill) * 0.6;
  const d = goal - p.x;
  if (Math.abs(d) > 0.35 + late) keys.push(d > 0 ? 'right' : 'left');
  if (!busy && b.skill > 0.4 && Math.abs(d) < 2) keys.push('down');
  if (jump && !m.pressed) { keys.push('up'); m.pressed = true; } else if (!jump) m.pressed = false;
  s.hold(keys);
}

export default {
  levels: 15,
  limit: (level) => 120 + level * 8,
  stuck: 20,                          // the skiff always moves: 20 s without getting further is stuck
  progress: (g) => (g.bonus ? g.course.crystals.filter((k) => k.got).length + g.sim.p.z : g.sim.p.z),
  invariants(g) {
    const sim = g.sim, p = sim.p, R = sim.R, c = g.course;
    if (![p.x, p.y, p.z, p.v, p.vx, p.vy, sim.clock].every((v) => Number.isFinite(v) || v === Infinity)) return 'the skiff or the clock is at NaN';
    if (p.v > R.top + 1e-6 || p.v < 0) return `the skiff rides at ${p.v.toFixed(1)} m/s (top speed ${R.top.toFixed(1)})`;
    if (Math.abs(p.x) > EDGE + 1e-6) return `the skiff is ${p.x.toFixed(1)} m across (the dunes stop it at ${EDGE})`;
    const ground = groundAt(c, p.z);
    if (!p.air && Math.abs(p.y - ground) > 1e-6) return 'the skiff is off the sand but not in the air';
    if (p.y < ground - 0.5) return `the skiff is ${(ground - p.y).toFixed(1)} m under the sand`;
    if (!c.bonus && sim.clock < -1e-6) return 'the clock went below zero';
    if (!c.bonus && p.z > c.len + 200) return 'the skiff rode on past the finish';
    return null;
  },
  bot,
  // one real mistake: ride straight into the next cactus or rock if one is near
  mistake(g, s) {
    const sim = g.sim, p = sim.p, c = g.course;
    if (g.bonus) return false;
    if (p.spinT > 0) return true;
    const o = c.obstacles.find((q) => !q.hit && !q.out && q.z > p.z + 4 && q.z - p.z < 60);
    if (!o) { bot(g, s, { skill: 1, mem: {} }); return false; }
    const d = o.x - p.x;
    s.hold(Math.abs(d) > 0.2 ? [d > 0 ? 'right' : 'left'] : []);
    return false;
  },
};
