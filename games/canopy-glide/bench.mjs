// Benchmark contract for Canopy Glide (see tools/bench.mjs).
// The bot plays through the button only. On a tree it waits a moment, then taps to leap. In the air
// it plans the safest line to the next branch with the game's own flight (world.js search: hold or
// glide every PLAN_DT s), and follows it, planning again now and then from where it really is.
// Skill comes from the shared player model (tools/lib/player.mjs): each time the plan says to start
// or stop diving, the bot's thumb is late by a wobble that grows with its aim spread (and by a whole
// reaction time when it slips); it plans afresh only once per few attention spans; and its look-ahead
// is cut short, so a less skilled bot sees less of the way to the branch at a time.
// Where a tree has two branches it picks a road for that glide (the bolder the player, the likelier the
// low one) and plans for it, or for whichever branch it can still reach.
// The mistake: a simple line that doesn't make it (into the floor, a bough or the trunk).
import { search, fly, PLAN_DT, CEIL, BODY } from './world.js';
import { player, ready, gauss, slips } from '../../tools/lib/player.mjs';

const WOBBLE = 0.16;           // s of thumb timing spread at aim 1

const contract = {
  curveSeeds: 16,                            // every jungle is different
  bosses: [5, 10, 15, 20],                   // the Great Owl's levels
  levels: 20,
  limit: (level) => 80 + level * 8,
  stuck: 30,

  progress: (g) => g.best,

  invariants(g) {
    if (g.fly && g.climb) return 'flying and climbing at once';
    if (g.fly) {
      const f = g.fly;
      if (!Number.isFinite(f.x) || !Number.isFinite(f.y) || !Number.isFinite(f.vx) || !Number.isFinite(f.vy)) return 'the flight is not a number';
      if (!g.knock && f.y < CEIL + BODY - 0.01) return `above the canopy roof (y ${f.y.toFixed(1)})`;
      const next = g.trees[g.from + 1];
      if (next && f.x > next.tx + 40) return `flew through tree ${next.i}'s trunk`;
      if (f.t > 30) return 'a glide has lasted 30 s';
    }
    if (g.from < 0 || g.from >= g.trees.length) return `on tree ${g.from}`;
    return null;
  },

  bot(g, s, b) {
    const m = b.mem, P = player(b);
    if (g.landed) { s.hold([]); return; }
    if (!g.fly) {                                   // on a tree: a moment to look, then leap
      m.plan = null;
      const key = `${g.from}|${g.deaths}`;
      if (g.climb || !g.waiting) { m.key = null; s.hold([]); return; }
      if (m.key !== key) { m.key = key; m.at = b.t + 0.3 + P.react; }
      s.hold(b.t >= m.at ? ['action'] : []);
      return;
    }
    if (g.knock || g.latch) { s.hold([]); return; }
    const f = g.fly;
    if (!m.plan || m.plan.fly !== f || (b.t >= m.plan.again && ready(b, 'plan'))) {
      // which road (where a tree has two): the bolder the player, the likelier the low one
      const tr = g.trees[g.from + 1], key = `${g.from}|${g.deaths}`;
      if (m.roadKey !== key) { m.roadKey = key; m.road = tr?.low && b.rand() < 0.3 + 0.5 * b.skill ? 'low' : 'high'; }
      const opts = { beam: 60 + Math.round(200 * P.look), maxT: 2 + 6 * P.look };
      const r = (tr?.low && search(g.lv, f, g.from, { ...opts, want: m.road })) || search(g.lv, f, g.from, opts);
      m.plan = { fly: f, t0: f.t, acts: r ? r.plan : [], again: b.t + 0.4 + P.every * 3, thumb: m.plan?.thumb ?? false, due: null };
    }
    // what the plan wants now, and a thumb that follows it a little late
    const p = m.plan, want = !!p.acts[Math.floor((f.t - p.t0) / PLAN_DT)];
    if (want !== p.thumb) {
      if (p.due == null) p.due = f.t + Math.abs(gauss(b)) * P.aim * WOBBLE + (slips(b) ? P.react : 0);
      if (f.t >= p.due) { p.thumb = want; p.due = null; }
    } else p.due = null;
    s.hold(p.thumb ? ['action'] : []);
  },

  // a line that doesn't make it: the first of a few simple ones (dive all the way, glide all the way,
  // dive a while then glide, glide a while then dive) that ends on the floor or against a bough
  mistake(g, s, b) {
    const m = b.mem;
    if (m.mline) {
      if (!g.fly || g.knock) return true;                 // down it goes
      s.hold(m.mline.acts[Math.floor((g.fly.t - m.mline.t0) / PLAN_DT)] ? ['action'] : []);
      return false;
    }
    if (!g.fly) { s.hold(g.waiting && !g.climb && !g.landed && !m.leapt ? ['action'] : []); m.leapt = !!(g.waiting && !g.climb); return false; }
    if (g.fly.t > 0.1 && !g.latch) { contract.bot(g, s, b); return false; }   // already gliding: finish this glide first
    if (g.latch) { s.hold([]); return false; }
    const tries = [Array(90).fill(true), []];
    for (let k = 1; k <= 30; k++) { tries.push(Array(k).fill(true)); tries.push([...Array(k).fill(false), ...Array(90).fill(true)]); }
    const acts = tries.find((p) => fly(g.lv, g.fly, g.from, p).end !== 'land');
    if (!acts) return true;                               // every simple line lands: no mistake to make here
    m.mline = { acts, t0: g.fly.t };
    return false;
  },
};
export default contract;
