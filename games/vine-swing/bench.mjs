// Benchmark contract for Vine Swing (see tools/bench.mjs).
// The bot holds the button the way a player does. On a vine it pictures where letting go a moment
// from now would take it (the game's own swing and flight, world.js), finds the next stretch of the
// swing where that flight catches a vine further on (or lands on the treehouse), and lets go in it.
// Skill comes from the shared player model (tools/lib/player.mjs): it looks once an attention span,
// may not notice a stretch (and waits for the next swing), aims for the middle with its timing
// spread over half the stretch, and now and then lets go a reaction time early or late (a slip).
// In the air it presses again a little before the flight reaches the vine, late by a reaction time
// when it slips.
// The mistake: one release the bot knows ends in the river.
import { STEP, MAX_FLIGHT, AMP, stepSwing, trace, outcome, predict as whereFrom } from './world.js';
import { player, ready, aimNoise, slips, notices } from '../../tools/lib/player.mjs';

/** Where letting go `dt` seconds from now can get to: { to: vine index | 'goal' | null, h0, h1 }. */
export function predict(g, dt = 0) {
  const o = { ...g.swing };
  for (let t = 0; t < dt - 1e-9; t += STEP) stepSwing(o, STEP);
  return whereFrom({ ...g, T0: g.t + dt }, o);           // a swaying vine will have moved on by then
}

/** A coconut on its way down in front of the gibbon, or one about to be thrown. */
function kingDanger(g) {
  const k = g.king;
  if (!k || k.fled) return false;
  const x = g.gibbonPos().x;
  return k.wind > 0 || k.nuts.some((n) => n.y < 520 && n.x > x - 40 && n.x < x + 420);
}

export default {
  curveSeeds: 24,                            // every canopy is different: 24 runs keep a level's reading steady (12 read level 1 anywhere from 0.3 to 0.6)
  levels: 20,
  bosses: [5, 10, 15, 20],                   // the Monkey King's levels
  limit: (level) => 120 + level * 10,
  stuck: 30,                                 // a swing is under 2 s: half a minute with no new vine = stuck

  progress: (g) => g.best,

  invariants(g) {
    if (g.swing && g.fly) return 'on a vine and flying at once';
    if (g.swing) {
      const o = g.swing;
      if (!Number.isFinite(o.th) || !Number.isFinite(o.om)) return 'the swing is not a number';
      if (o.r > o.vine.L + 1e-6) return `holding vine ${o.vine.i} below its end (${o.r.toFixed(0)} > ${o.vine.L.toFixed(0)})`;
      if (Math.abs(o.th) > AMP + 0.5) return `swinging too high on vine ${o.vine.i} (${o.th.toFixed(2)} rad)`;
    }
    if (g.fly) {
      if (!Number.isFinite(g.fly.x) || !Number.isFinite(g.fly.y)) return 'the flight is not a number';
      if (g.fly.t > MAX_FLIGHT + 0.05) return `a flight has lasted ${g.fly.t.toFixed(2)} s`;
      if (g.fly.x > g.goal.x1 + 1) return 'flew through the big tree past the treehouse';
    }
    return null;
  },

  bot(g, s, b) {
    const m = b.mem, P = player(b);
    if (g.fly) {                                        // in the air: press once the thorns have gone by, before the vine
      if (!m.press || m.press.fly !== g.fly) {
        const f = g.fly, from = f.from ? f.from.i : -1, r = outcome(trace(g, { ...f }, { fromI: from }), from);
        let at = Infinity;                                // nothing to catch (the treehouse, or a fall): don't press
        if (r.to != null && r.to !== 'goal') {
          const room = r.h1 - Math.max(r.h0, f.t);
          at = Math.max(r.h0, f.t) + room * 0.4 + aimNoise(b, room * 0.3);
          if (slips(b)) at += P.react;
        }
        m.press = { fly: f, at };
      }
      s.hold(g.fly.t >= m.press.at ? ['action'] : []);
      return;
    }
    m.press = null;
    if (!g.swing) return;
    if (g.ready || m.deaths !== g.deaths) { m.deaths = g.deaths; m.plan = null; m.vine = null; s.hold(['action']); return; }   // a start or a fall: plan afresh
    if (m.plan && m.plan.vine === g.swing.vine) {
      // the Monkey King: don't let go while he winds up or a coconut is falling ahead (seen, not foreseen)
      if (b.t >= m.plan.at && kingDanger(g)) { m.plan = null; m.lookAt = b.t + 0.15; s.hold(['action']); return; }
      s.hold(b.t >= m.plan.at ? [] : ['action']);
      return;
    }
    s.hold(['action']);
    if (m.vine !== g.swing.vine) { m.vine = g.swing.vine; m.lookAt = 0; m.plan = null; }
    if (b.t < (m.lookAt || 0) || !ready(b, 'look')) return;
    const here = g.swing.vine.i;
    const good = (r) => r.to === 'goal' || (r.to != null && r.to > here);
    const d = 1 / 60, span = g.swing.vine.snap && g.snapT > 0 ? Math.max(0, g.snapT - 0.05) : 2.4;   // a full swing is under 2 s; a dry vine only until it snaps
    let t0 = -1, t1 = -1;
    for (let dt = 0; dt <= span; dt += d) {
      const ok = good(predict(g, dt));
      if (ok && t0 < 0) t0 = dt;
      if (!ok && t0 >= 0) { t1 = dt - d; break; }
    }
    if (t0 < 0) { m.lookAt = b.t + 0.2; return; }
    if (t1 < 0) t1 = span;
    if (!notices(b)) { m.lookAt = b.t + t1 + d; return; }
    const mid = (t0 + t1) / 2, half = (t1 - t0) / 2 + d / 2;
    let at = mid + aimNoise(b, half);
    if (slips(b)) at += (b.rand() < 0.5 ? -1 : 1) * P.react;
    m.plan = { vine: g.swing.vine, at: b.t + Math.max(0, at) };
  },

  // let go on a swing that ends in the river
  mistake(g, s) {
    if (!g.swing) return false;
    if (g.ready) { s.hold(['action']); return false; }
    s.hold(['action']);
    if (predict(g).to != null) return false;
    s.hold([]);
    return true;
  },
};
