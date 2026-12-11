// Benchmark contract for Dune Skiff (see tools/bench.mjs). Try it: node tools/bench.mjs --games=dune-skiff
// The bot steers by eye: it looks a little way ahead for the nearest rock or cactus in its path and
// steers round it (or jumps a rock it is too late to miss), keeps between the posts, steers for the
// ice blocks when it is warm (and for an oasis when it is hot), and tucks when nothing is close.
// In the ruins it lines up with each wall's arch, steers round the quicksand beside the course,
// jumps the quicksand right across it, and jumps a fallen column it is too late to miss. It jumps a
// scorpion that will be in its way (or steers round it), and when the sand ripples it keeps to the
// other side of the course from the worm. It rides over a boost pad it sees coming. It sits in a
// rival's wake it is catching until the slipstream slings it on, then passes it on the side nearer
// the safe line. Off a dune crest it tries a barrel roll (another if there is time) when it judges
// the flight long enough, a little off for a less skilled rider: a misjudged one is a wipe-out. In a
// sandstorm it sees only as far as the dust lets it; it goes for a treasure chest it sees when nothing
// is in the way.
// Skill follows the shared player model (tools/lib/player.mjs): a less skilled rider looks less far
// ahead, now and then doesn't notice a thing until it is close, acts a reaction time after it sees
// it, rethinks its line only every so often, steers a little off the line it meant (and jumps a
// little early or late), and now and then misses a thing altogether. Each thing gets its own draw,
// afresh after a lost life. The expert has no limits.
import { groundAt, lineAt, flightFrom, stormAt, STORM_SEE, ROLL_T, ROLL_MAX, HALF, PR, EDGE, HOP_VY, GRAV, SCORP_R, SCORP_V, BOOST_K, PAD_W, RIVAL_HIT_X, DRAFT_Z } from './world.js';
import { player, ready, gauss } from '../../tools/lib/player.mjs';

/** What this rider makes of one thing ahead (`ahead` m away, seen from `horizon` m): null until it
 *  has seen it and had a reaction time to act; then how far off its line will be (a share of the
 *  slack), how late its jump (s, negative = early), and whether it misses the thing altogether. */
function sight(b, sim, o, ahead, horizon) {
  const P = player(b), m = b.mem, t = b.t ?? 0;
  if (m.tries !== sim.lost) { m.tries = sim.lost; m.seen = new Map(); }
  const S = (m.seen ||= new Map());
  let e = S.get(o);
  if (!e) {
    if (ahead > horizon) return null;
    e = { at: P.notice >= 1 || b.rand() < P.notice ? t : null, off: P.aim > 0 ? gauss(b) * P.aim : 0,
      dt: P.aim > 0 ? gauss(b) * P.aim * 0.12 + P.react * 0.5 * b.rand() : 0, miss: P.slip > 0 && b.rand() < P.slip };
    S.set(o, e);
  }
  if (e.at == null && ahead <= horizon * 0.5) e.at = t;          // not noticed at first: seen on a closer look
  if (e.at == null || t - e.at < P.react) return null;
  return e;
}

/** Keep a goal on the safe side of a sand worm that is stirring or up ahead (once the rider has seen it). */
function wormSafe(b, sim, c, p, goal, look) {
  for (const w of c.worms) {
    if (w.z < p.z - 2) continue;
    if (w.z > p.z + look * 1.6 + 10) break;
    if (w.state !== 'stir' && w.state !== 'up') continue;
    const e = sight(b, sim, w, w.z - p.z, look * 1.6 + 10);
    if (!e || e.miss) continue;
    return w.side > 0 ? Math.min(goal, w.x0 - PR - 1.4 + e.off) : Math.max(goal, w.x0 + PR + 1.4 + e.off);
  }
  return goal;
}

/** The rival the rider is catching (once seen), with where to be: in its wake while the slipstream
 *  builds, then out to the side nearer the safe line to pass it. */
function rivalPlan(b, sim, c, p, look) {
  for (const q of sim.rivals || []) {
    const ahead = q.z - p.z;
    if (q.air || ahead < -1.5 || ahead > look * 1.6) continue;
    if (p.v <= q.v && ahead > DRAFT_Z[0]) continue;                   // (not catching it)
    const e = sight(b, sim, q, Math.max(0, ahead), look * 1.6);
    if (!e || e.miss) continue;
    const clear = (x) => !c.obstacles.some((o) => !o.out && !o.hit && o.z > p.z && o.z < p.z + look && Math.abs(o.x - x) < o.r + PR + 1.6);
    if (p.boost <= 0 && ahead > DRAFT_Z[0] + 1.5) return clear(q.x) ? { goal: q.x + e.off * 0.4, busy: false } : null;   // in its wake (if nothing stands in it)
    // pass it on the far side of the safe line's clear sand from it (there is always room there, and nothing else)
    const line = lineAt(c.knots, q.z), side = Math.abs(q.x - line) > 0.3 ? Math.sign(line - q.x) : p.x >= q.x ? 1 : -1;
    const goal = line + side * sim.R.corridor * (0.85 + 0.1 * e.off);
    return clear(goal) ? { goal, busy: Math.abs(goal - p.x) > 1 } : null;
  }
  return null;
}

/** Where the bot wants to be across the course, and whether to jump, given what lies ahead. */
function plan(g, b) {
  const sim = g.sim, p = sim.p, c = g.course, P = player(b), storm = c.storms?.length ? stormAt(c, p.z).k : 0;
  const fog = storm > 0 ? STORM_SEE / storm * 0.75 : Infinity, look = Math.min((0.45 + 0.4 * P.look) * p.v + 6, fog);   // (in a sandstorm: no further than the dust lets it see)
  let goal = p.x, jump = false, busy = false;
  // a pit right across the course: jump it, timed to come down past it (a little early or late)
  const wide = c.pits.find((q) => q.wide && q.z + q.l > p.z);
  if (wide && !p.air && !p.sand) {
    const d = wide.z - p.z, far = p.v * 2 * HOP_VY / GRAV, e = sight(b, sim, wide, d, Math.min(look * 1.6 + 10, fog));
    if (e && !e.miss && d > 0 && d <= (far - wide.l) / 2 - e.dt * p.v) jump = true;
  }
  // a wall ahead: line up with its arch (nothing else stands near a wall)
  const wall = c.walls.find((w) => !w.passed && w.z > p.z - 0.5 && w.z < p.z + Math.min(look * 1.6 + 10, fog));
  const we = wall && sight(b, sim, wall, wall.z - p.z, Math.min(look * 1.6 + 10, fog));
  if (we && !we.miss) { const x = wall.x + we.off * (wall.half - PR) * 0.5; return { goal: x, jump, busy: Math.abs(x - p.x) > 1.5 }; }
  // a scorpion that will be in the way when the skiff gets there: jump it when close, or steer round it
  for (const q of c.scorpions) {
    const ahead = q.z - p.z;
    if (q.state !== 'walk' || ahead <= 0 || ahead > look) continue;
    const e = sight(b, sim, q, ahead, look);
    if (!e || e.miss) continue;
    const T = ahead / Math.max(1, p.v), at = q.x + q.dir * SCORP_V * T, me = p.x + p.vx * T;
    if (Math.abs(at - me) > SCORP_R + PR + 1) continue;
    if (ahead <= (0.375 - e.dt) * p.v && !p.air && !p.sand) return { goal: p.x, jump: true, busy: true };
    return { goal: wormSafe(b, sim, c, p, at + (at > me ? -1 : 1) * (SCORP_R + PR + 1.6 + e.off * 1.6), look), jump, busy: true };
  }
  // quicksand beside the course in the way: steer to the side of it nearer the middle
  const pit = c.pits.find((q) => !q.wide && q.z + q.l > p.z && q.z < p.z + look && p.x > q.x0 - PR - 0.8 && p.x < q.x1 + PR + 0.8);
  const pe = pit && sight(b, sim, pit, pit.z - p.z, look);
  if (pe && !pe.miss) {
    const l = pit.x0 - PR - 1.4 - pe.off * 1.4, r = pit.x1 + PR + 1.4 + pe.off * 1.4;
    return { goal: Math.abs(l) < Math.abs(r) ? l : r, jump, busy: true };
  }
  // the nearest thing in the way within `look` metres (that the rider has seen)
  let hit = null, he = null;
  for (let i = sim.i0; i < c.obstacles.length; i++) {
    const o = c.obstacles[i];
    if (o.z > p.z + look) break;
    if (o.hit || o.z < p.z - 0.5 || o.out) continue;
    const ahead = o.z - p.z, drift = p.vx * ahead / Math.max(1, p.v);
    if (Math.abs(p.x + drift - o.x) < o.r + PR + 1.2) {
      const e = sight(b, sim, o, ahead, look);
      if (!e || e.miss) continue;
      hit = o; he = e; break;
    }
  }
  if (hit) {
    busy = true;
    const ahead = hit.z - p.z;
    // steer to whichever side of it is nearer and inside the posts (aimed a little off: a share of the 1.6 m to spare)
    const left = hit.x - hit.r - PR - 1.6, right = hit.x + hit.r + PR + 1.6;
    const okL = left > -HALF + 0.8, okR = right < HALF - 0.8;
    goal = (okL && (!okR || Math.abs(left - p.x) < Math.abs(right - p.x)) ? left : right) + he.off * 1.6;
    // too close to get round a rock or a fallen column: jump it
    if ((hit.kind === 'rock' || hit.kind === 'column') && ahead < Math.max(3, p.v * 0.37) - he.dt * p.v && Math.abs(p.x - hit.x) < hit.r + PR + 0.3) jump = true;
  } else if ((busy = rivalPlan(b, sim, c, p, look))) {
    goal = busy.goal; busy = busy.busy;
  } else {
    // nothing near: a boost pad coming up (once seen), or, when warm, the next ice block (or an oasis
    // when hot); otherwise drift back towards the middle of the course
    const pad = (c.pads || []).find((q) => !q.used && q.z + q.l > p.z + 1 && q.z < p.z + look * 1.6);
    const pe = pad && sight(b, sim, pad, pad.z - p.z, look * 1.6);
    const block = p.heat > 0.3 && c.ice.find((q) => !q.got && q.z > p.z + 2 && q.z < p.z + look * 1.6 && Math.abs(q.x) < HALF - 1);
    const pool = p.heat > 0.6 && c.oases.find((q) => q.z + q.l > p.z + 2 && q.z < p.z + look * 1.6);
    const next = c.gates.find((q, k) => k > sim.gate)?.z ?? c.len, spare = c.bonus ? 99 : sim.clock - (next - p.z) / Math.max(10, p.v);
    const chest = spare > 4 && (c.chests || []).find((k) => !k.got && k.z > p.z + 3 && k.z < p.z + look * 1.6);   // (only with time to spare)
    const ce = chest && sight(b, sim, chest, chest.z - p.z, look * 1.6);
    goal = pool ? pool.x : pe && !pe.miss ? pad.x + pe.off * PAD_W * 0.5 : ce && !ce.miss ? chest.x + ce.off * 0.6 : block ? block.x : Math.max(-HALF + 3, Math.min(HALF - 3, p.x * 0.98));
  }
  return { goal: wormSafe(b, sim, c, p, goal, look), jump, busy };
}

function bot(g, s, b) {
  const sim = g.sim, p = sim.p, m = b.mem, keys = [], P = player(b);
  const now = plan(g, b);
  // tricks off a crest: tried on some flights (all of them for the expert), judged a little off
  const fl = p.air === 'crest';
  if (fl && !m.fl) { m.tricky = (b.rand ? b.rand() : 0) < 0.3 + 0.7 * b.skill; m.err = P.aim > 0 ? gauss(b) * P.aim * 0.15 : 0; }
  m.fl = fl;
  let roll = false;
  if (fl && m.tricky && p.spinT <= 0 && p.roll >= p.rollTo && p.rollTo < ROLL_MAX) roll = flightFrom(g.course, p.z, p.y, p.v, p.vy).t + m.err > ROLL_T * 1.15;
  // the line is rethought only every so often (attention); a jump is pressed when it is due
  if (!m.line || ready(b, 'line') || (now.busy && !m.line.busy)) m.line = { goal: now.goal, busy: now.busy };
  const { goal, busy } = m.line, jump = (now.jump && !p.air) || roll, late = P.react;
  const d = goal - p.x;
  if (Math.abs(d) > 0.35 + late) keys.push(d > 0 ? 'right' : 'left');
  if (!busy && Math.abs(d) < 2) keys.push('down');
  if (jump && !m.pressed) { keys.push('up'); m.pressed = true; } else if (!jump) m.pressed = false;
  s.hold(keys);
}

export default {
  levels: 15,
  // owner-approved exception (5 Dec 2026): just over Zone 6's band (21–41%). From course 3 the clock is
  // as tight as is fair (a careful rider makes every stretch after one spin-out); tighter would let a
  // careful rider's single spin-out cost a life. The average bot clears about 47%. After "more to do"
  // (6 Dec 2026: pads, rivals, tricks, storms) the clock takes back the time the bursts on the safe line
  // save (burstsIn), and it is about 47% again.
  band: { hi: 0.5, why: 'owner, 5 Dec 2026: the clock stays fair; about 47%, just over the Zone 6 band' },
  approved: { climb: { why: 'owner, 11 Dec 2026: approved up to 50% (the clock stays fair), so a gentle ending fits' } },
  limit: (level) => 120 + level * 8,
  stuck: 20,                          // the skiff always moves: 20 s without getting further is stuck
  progress: (g) => (g.bonus ? g.course.crystals.filter((k) => k.got).length + g.sim.p.z : g.sim.p.z),
  invariants(g) {
    const sim = g.sim, p = sim.p, R = sim.R, c = g.course;
    if (![p.x, p.y, p.z, p.v, p.vx, p.vy, sim.clock].every((v) => Number.isFinite(v) || v === Infinity)) return 'the skiff or the clock is at NaN';
    const top = R.top * BOOST_K;                                    // (boosted: a pad, or a big flight landed)
    if (p.v > top + 1e-6 || p.v < 0) return `the skiff rides at ${p.v.toFixed(1)} m/s (top speed ${top.toFixed(1)} boosted)`;
    if (Math.abs(p.x) > EDGE + 1e-6) return `the skiff is ${p.x.toFixed(1)} m across (the dunes stop it at ${EDGE})`;
    const ground = groundAt(c, p.z);
    if (!p.air && Math.abs(p.y - ground) > 1e-6) return 'the skiff is off the sand but not in the air';
    if (p.y < ground - 0.5) return `the skiff is ${(ground - p.y).toFixed(1)} m under the sand`;
    if (!c.bonus && sim.clock < -1e-6) return 'the clock went below zero';
    if (!c.bonus && p.z > c.len + 200) return 'the skiff rode on past the finish';
    for (const q of sim.rivals || []) {
      if (![q.x, q.y, q.z].every(Number.isFinite)) return `rival ${q.id} is at NaN`;
      if (Math.abs(q.x) > EDGE + 3) return `rival ${q.id} is ${q.x.toFixed(1)} m across`;
      if (q.y < groundAt(c, q.z) - 1e-6) return `rival ${q.id} is under the sand`;
    }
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
