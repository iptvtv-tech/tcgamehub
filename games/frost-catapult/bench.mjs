// Benchmark contract for Frost Catapult (see tools/bench.mjs).
// The bot picks a target the way a player does (an imp it can reach, ice holding an imp up, or a
// post under an imp to freeze), tries a few shots out in its head (bot.js lookAhead: as many as its
// look-ahead allows), then aims with the shared player model's wobble and fires.
import { player, ready, aimNoise, slips } from '../../tools/lib/player.mjs';
import { candidates, lookAhead, aimMargin, fallback } from './bot.js';
import { GROUND_Y, FIELD_W, ROLL_MIN, ROLL_MAX } from './world.js';

/** Aim and fire one shot through the game's own controls (the aim the keys and the drag set). */
function shoot(g, s, shot) {
  g.aim.angle = shot.angle; g.aim.pull = shot.pull; g.r = shot.r;
  s.keyDown('action'); s.keyUp('action');
}

export default {
  levels: 20,
  limit: (level) => 150 + level * 10,
  stuck: 40,
  letGo: true,
  // a shot fired, an imp frozen, or a fresh try after a lost life
  progress: (g, s) => s.livesLost * 1000 + g.shotsFired * 10 + (g.sim.impCount - g.sim.impsLeft()),

  invariants(g) {
    const sim = g.sim;
    if (sim.shotsLeft < 0 || sim.shotsLeft > sim.plan.shots) return `shots left ${sim.shotsLeft} of ${sim.plan.shots}`;
    const left = sim.impsLeft();
    if (left < 0 || left > sim.impCount) return `imps left ${left} of ${sim.impCount}`;
    for (const b of sim.world.bodies) {
      if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.a)) return `${b.kind} ${b.id} at ${b.x},${b.y}`;
      if (b.static) continue;
      if (b.speed() > 2500) return `${b.kind} ${b.id} moving at ${b.speed().toFixed(0)} px/s`;
      if (b.kind !== 'ball' && b.y > GROUND_Y + 640) return `${b.kind} ${b.id} fell through the ground (y ${b.y.toFixed(0)})`;
      if (b.x < -500 || b.x > FIELD_W + 900) return `${b.kind} ${b.id} left the field (x ${b.x.toFixed(0)})`;
    }
    if (g.r < ROLL_MIN - 1e-9 || g.r > ROLL_MAX + 1e-9) return `snowball radius ${g.r}`;
    return null;
  },

  bot(g, s, b) {
    const sim = g.sim, P = player(b), m = b.mem;
    if (g.outcome || g.intro > 0.3 || !sim.ready()) { m.plan = null; return; }
    if (m.sim !== sim) { m.sim = sim; m.waitT = b.t + P.react + 0.3; m.tries = (m.tries || 0) + (m.started ? 1 : 0); m.started = true; }
    if (b.t < m.waitT) return;
    if (!m.plan) {
      if (!ready(b, 'shot')) return;
      const list = candidates(sim, { perTarget: 2, maxTargets: 4 });
      let shot = null;
      if (!list.length) shot = fallback(sim);
      else if (slips(b)) shot = list[Math.floor(b.rand() * list.length)];
      else {
        // how many shots it thinks through: more for a better player; after a lost life, try something else
        const n = Math.max(1, Math.round(1 + P.look * 4));
        const best = lookAhead(sim, list.slice(0, n));
        shot = best.shot;
        if (m.tries && list.length > 1 && b.rand() < 0.5) shot = list[Math.floor(b.rand() * Math.min(list.length, n + 1))];
      }
      if (!shot) return;
      const margin = aimMargin(sim, shot);
      m.plan = { ...shot, angle: shot.angle + aimNoise(b, margin * 1.6) };
      m.fireAt = b.t + P.react;
    }
    if (b.t >= m.fireAt) { shoot(g, s, m.plan); m.plan = null; m.waitT = b.t + P.react + 0.2; }
  },

  // one real mistake: a weak lob that lands in the snow in front of the catapult
  mistake(g, s, b) {
    if (g.outcome || g.intro > 0.3 || !g.sim.ready()) return false;
    shoot(g, s, { angle: 0.15, pull: 0.25, r: ROLL_MIN });
    return true;
  },
};
