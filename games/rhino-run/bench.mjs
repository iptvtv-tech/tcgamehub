// Benchmark contract for Rhino Run (see tools/bench.mjs). Try it: node tools/bench.mjs --games=rhino-run
// The bot runs the way a player does: it picks a way up the trail between the trees it has seen and steers
// for a point on it a little ahead (further ahead while charging, since a charge steers like a train).
// It charges for each bamboo wall from a run-up, and lets go once the wall is down.
// Skill comes from the shared player model (tools/lib/player.mjs): it rethinks its way once an attention
// span and acts on where the rhino was a reaction time ago; its line wobbles by its aim (a share of the
// room the trees leave); now and then it doesn't notice a tree until it is close (and dodges late, or not
// at all); and now and then it starts a charge late (a bonk) or slips and turns the wrong way.
// The mistake: run into a tree.
import { fleeFor, lineAt, edgesAt, nextWall, nextBlock, steerFor, chargeFor, A_MAX, R, WALL_D, CHARGE_K } from './world.js';
import { player, ready, delayed, aimNoise, slips, notices } from '../../tools/lib/player.mjs';

/** The nearest tree or pit within `ahead` px that the way (the line, `off` px to one side) runs into (null: none). */
function blocking(t, p, off, ahead, pad) {
  let best = null;
  const hit = (q, x, z, r) => { if (z < p.z - 4 || z > p.z + ahead) return; if (Math.abs(x - (lineAt(t, z) + off)) < r + R + pad && (!best || z < best.z)) best = q; };
  for (const q of t.trees) { if (q.z > p.z + ahead) break; hit(q, q.x, q.z, q.r); }
  for (const q of t.pits) { if (q.z > p.z + ahead) break; hit(q, q.x, q.z, Math.max(q.rx, q.rz)); }
  return best;
}

export default {
  levels: 20,
  bosses: [5, 10, 15, 20],                  // the stampede trails
  curveSeeds: 12,                            // every trail is different
  limit: (level) => 80 + level * 6,
  stuck: 20,                                 // a trail is never more than a few seconds between salt licks

  progress: (g) => g.sim.p.z,

  invariants(g) {
    const p = g.sim.p, t = g.sim.t;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z) || !Number.isFinite(p.v)) return 'the rhino is not a number';
    if (Math.abs(p.a) > A_MAX + 1e-9) return `the rhino turned ${p.a.toFixed(2)} rad off straight up`;
    if (p.v > t.trot * CHARGE_K + 1e-6) return `running at ${p.v.toFixed(0)} px/s, over a full charge`;
    if (p.stam < -1e-9 || p.stam > 1 + 1e-9) return `stamina ${p.stam.toFixed(2)}`;
    if (p.charging && p.mud) return 'charging in the mud';
    const [l, r] = edgesAt(t, p.z);
    if (!g.sim.done && p.x < l + R - 0.5 || !g.sim.done && p.x > r - R + 0.5) return `off the trail at z ${p.z.toFixed(0)}`;
    for (const o of t.rocks) if (!g.sim.broken.has(o) && Math.hypot(o.x - p.x, o.z - p.z) < o.r + R * 0.9 - 1) return 'inside a standing boulder';
    for (const w of t.walls) if (!g.sim.broken.has(w) && p.z + R > w.z + 2 && p.z - R < w.z + WALL_D && p.x > w.x0 && p.x < w.x1) return 'inside a standing bamboo wall';
    return null;
  },

  bot(g, s, b) {
    const sim = g.sim, t = sim.t, P = player(b), m = b.mem;
    if (sim.crashed || sim.done) { s.hold([]); return; }
    if (m.lost !== sim.lost) { m.lost = sim.lost; m.flee = null; if (m.__seen) m.__seen.herd = []; m.off = 0; m.seen = new Set(); m.missed = new Set(); m.wall = null; m.wrong = 0; if (m.__seen) m.__seen.p = []; }
    const p = sim.p, seen = delayed(b, 'p', { z: p.z });     // it steers by feel, but sees the trail a reaction time late
    const look = p.charging ? 120 : 70;
    // its way: the trail's line, wobbling by its aim (a share of the room the trees leave)
    if (ready(b, 'way')) {
      m.off = aimNoise(b, t.margin * 0.9);
      if (slips(b)) m.wrong = b.t + 0.25;                     // a slip: steers the wrong way for a moment
    }
    // the trees it has noticed: if its way runs into one, it goes back for the gap the trail leaves
    const sight = 140 + 160 * P.look;
    const q = blocking(t, { z: seen.z }, m.off || 0, sight, 4);
    if (q) {
      if (!m.seen.has(q) && !m.missed.has(q)) (notices(b) ? m.seen : m.missed).add(q);
      if (m.missed.has(q) && q.z - seen.z < sight * 0.45) { m.missed.delete(q); m.seen.add(q); }   // seen on a closer look
      if (m.seen.has(q)) m.off = 0;
    }
    const x = lineAt(t, p.z + look) + (m.off || 0);
    let st = steerFor(p, x, look);
    if (m.wrong && b.t < m.wrong) st = -st || 1;
    // charge for the next wall from a run-up (it may start a little late, and now and then far too late)
    const blk = nextBlock(t, p.z, sim.broken), w = blk && (blk.rock || blk);
    if (w !== m.wall) { m.wall = w; m.lead = 190 + aimNoise(b, 60) - (slips(b) ? 170 : 0); }
    let ch = chargeFor(p, blk, m.lead ?? 190);
    // a stampede: it charges to stay ahead once it sees the herd closing in (the expert from the off);
    // a less skilled runner waits until the herd is nearer before it starts
    if (sim.herd != null) {
      const gap = delayed(b, 'herd', p.z - sim.herd), worry = 200 + 400 * P.look;
      m.flee ||= { on: false };
      if (gap < worry || P.look >= 1) ch = fleeFor(p, blk, m.flee) || ch;
    }
    s.hold([...(st < 0 ? ['left'] : st > 0 ? ['right'] : []), ...(ch ? ['action'] : [])]);
  },

  // run into the nearest tree ahead
  mistake(g, s, b) {
    const sim = g.sim, p = sim.p, m = b.mem;
    if (m.crashAt != null && sim.lost > m.crashAt) return true;
    if (m.crashAt == null) m.crashAt = sim.lost;
    const w = nextBlock(sim.t, p.z, sim.broken);
    const q = sim.t.trees.find((q) => q.z > p.z + 60 && q.z < p.z + 400 && !(w && w.z < q.z));
    if (!q) { this.bot(g, s, b); return false; }             // no tree in reach (or a wall first): run on
    const st = steerFor(p, q.x, Math.max(30, q.z - p.z));
    s.hold(st < 0 ? ['left'] : st > 0 ? ['right'] : []);
    return false;
  },
};
