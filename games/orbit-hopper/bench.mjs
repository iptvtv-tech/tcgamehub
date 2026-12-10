// Benchmark contract for Orbit Hopper (see tools/bench.mjs).
// The bot plays the one button the way a player does: while circling a planet it pictures where
// letting go right now would take it (the same physics as the game, with the planets' swing and
// the black hole) and presses when that flight lands on a planet higher up. Skill comes from the
// shared player model (tools/lib/player.mjs): once an attention span it looks for the next stretch
// of the orbit where letting go lands higher up, misses that stretch if it doesn't notice it (and
// waits for it to come round again), aims for its middle and presses off by its timing spread over
// half the stretch, and now and then a reaction time early or late (a slip), so it sometimes lets
// go into the void.
// The mistake: one release the bot knows ends in the void (or the black hole).
import { W, HOPPER_R, MAX_FLIGHT, ORBIT_GAP, STEP, stepFlight, orbitState, bounds, orbitSpeed } from './world.js';
import { player, ready, aimNoise, slips, notices } from '../../tools/lib/player.mjs';

const H = 720;

/** Where does a release `dt` seconds from now (still circling till then) end up? Mirrors game.update. */
function predict(g, dt = 0) {
  const o = g.orbit;
  let t = g.t + dt, ft = 0;
  const ps = g.planets.map((p) => ({ ...p }));
  if (dt) for (const p of ps) if (p.amp) p.x = p.x0 + Math.sin(t * p.om + p.phase) * p.amp;
  const from = ps[o.p.i];
  const f = orbitState(from, o.a + orbitSpeed(g.level) * o.dir * dt, o.dir, g.level);
  const b = bounds(ps);
  while (ft <= MAX_FLIGHT) {
    t += STEP; ft += STEP;
    for (const p of ps) if (p.amp) p.x = p.x0 + Math.sin(t * p.om + p.phase) * p.amp;
    const hit = stepFlight(f, ps, STEP);
    if (g.hole && Math.hypot(g.hole.x - f.x, g.hole.y - f.y) < g.hole.r + HOPPER_R) return { lost: true, t: ft };
    if (hit && !(hit === from && ft < 0.15)) return { i: hit.i, goal: !!hit.goal, t: ft };
    if (f.x < b.x0 || f.x > b.x1 || f.y > b.y1 || f.y < b.y0) return { lost: true, t: ft };
  }
  return { lost: true, t: ft };
}

export default {
  curveSeeds: 12,                         // every orbit field is different: 12 runs keep a level's reading steady (10 Dec 2026)
  levels: 20,
  limit: (level) => 150 + level * 10,
  stuck: 60,                               // a full lap is 2–4 s; a minute with no new planet = stuck

  // the highest planet reached so far (the beacon ends the level)
  progress: (g) => Math.max(...g.visited),

  invariants(g) {
    const x = g.hx(), y = g.hy();
    if (!Number.isFinite(x) || !Number.isFinite(y)) return 'the hopper position is not a number';
    if (g.fly && g.fly.t > MAX_FLIGHT + 0.05) return `a flight has lasted ${g.fly.t.toFixed(2)} s (the limit is ${MAX_FLIGHT})`;
    if (!g.fly && !g.orbit) return 'the hopper is neither flying nor in orbit';
    if (g.orbit) {
      const b = bounds(g.planets);
      if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return `the orbit at planet ${g.orbit.p.i} is outside the field (x ${x.toFixed(0)}, y ${y.toFixed(0)})`;
    }
    for (const p of g.planets) if (p.x - p.r < 0 || p.x + p.r > W) return `planet ${p.i} is off screen (x ${p.x.toFixed(0)}, r ${p.r.toFixed(0)})`;
    return null;
  },

  bot(g, s, b) {
    if (!g.orbit) return;                                  // in flight: nothing to press
    if (g.bonus) {                                         // star shower: no danger, just keep hopping
      if (b.rand() < 0.02) s.tap(W / 2, H / 2);
      return;
    }
    const m = b.mem, here = g.orbit.p.i, P = player(b);
    if (m.orbit !== g.orbit) { m.orbit = g.orbit; m.planet = here; m.since = b.t; m.plan = null; m.lookAt = 0; }   // a new orbit (a landing or a restart after a lost life)
    if (m.plan) { if (b.t >= m.plan.at) { s.tap(W / 2, H / 2); m.plan = null; } return; }
    if (b.t < m.lookAt || !ready(b, 'look')) return;
    // look along the orbit for the next stretch where letting go lands higher up (an expert holds
    // out for a hop that gains ground; anything higher will do after a few seconds on one planet)
    const picky = P.skill > 0.9 && b.t - m.since < 4;
    const good = (r) => !r.lost && r.i > here && (r.goal || !picky || r.i <= here + 2);
    const lap = (2 * Math.PI) / orbitSpeed(g.level), d = 1 / 60;
    let t0 = -1, t1 = -1;
    for (let dt = 0; dt <= lap; dt += d) {
      const ok = good(predict(g, dt));
      if (ok && t0 < 0) t0 = dt;
      if (!ok && t0 >= 0) { t1 = dt - d; break; }
    }
    if (t0 < 0) { m.lookAt = b.t + 0.1; return; }          // nothing this lap: look again shortly
    if (t1 < 0) t1 = lap;
    if (!notices(b)) { m.lookAt = b.t + t1 + d; return; }  // didn't see it: wait for it to pass
    const mid = (t0 + t1) / 2, half = (t1 - t0) / 2 + d / 2;
    let at = mid + aimNoise(b, half);
    if (slips(b)) at += (b.rand() < 0.5 ? -1 : 1) * P.react;
    m.plan = { at: b.t + Math.max(0, at) };
  },

  // let go on a line that ends in the void
  mistake(g, s) {
    if (!g.orbit) return false;
    if (!predict(g).lost) return false;
    s.tap(W / 2, H / 2);
    return !g.orbit;
  },
};
