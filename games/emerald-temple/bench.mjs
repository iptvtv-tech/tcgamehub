// Benchmark contract for Emerald Temple (see tools/bench.mjs).   Try it: node tools/bench.mjs --games=emerald-temple
// The bot (bot.js) climbs with the route planner (plan.js) through the controls only, heading for the
// glyph plates in the order carved over the door and then the door, playing each move forward first so it
// stays out of the spikes and the darts. The mistake: walking straight onto the spike trap on the floor it
// stands on (or into the dart wall's line), or, on a floor with neither, standing about in a sunbeam (or, with
// no sunbeam either, six seconds dawdling in the heat).
import { botStep, rulesBroken } from './bot.js';
import { TILE, SUN, tileAt } from './world.js';
import { LEVELS } from './levels.js';

export default {
  levels: LEVELS,                      // section 1: the first five halls
  limit: () => 240,                    // seconds the expert may take on a level (it takes well under a minute)
  stuck: 45,                           // 45 s without climbing higher or pressing a plate = stuck
  // TEMPORARY (owner, 14 Dec 2026): sections 1–2 have only the first ten halls, which can't land in Zone 7's band;
  // the band is judged on the whole game once levels 11–15 are in. Take this out in section 3.
  band: { hi: 1, why: 'owner, 14 Dec 2026: sections 1–2 of 4 (levels 1–10 only); judged on the full game from section 3' },

  // how high he has climbed since his last start, plus the plates pressed and the beads taken
  progress: (g) => {
    const sim = g.sim, mem = (g._benchUp ||= { sim: null, best: 0, r: 0 });
    if (mem.sim !== sim || mem.r !== sim.resets) { mem.sim = sim; mem.r = sim.resets; mem.best = sim.p.y; }
    mem.best = Math.min(mem.best, sim.p.y);
    return Math.round((sim.m.spawn.y - mem.best) / TILE) + sim.pressed.length * 100 + sim.beads.filter((q) => q.got).length * 1000 + (sim.done ? 1e5 : 0);
  },

  invariants: (g, s) => rulesBroken(s),

  bot: (g, s, b) => botStep(s, b, b.mem),

  // one real mistake: walk onto the spikes (or into the darts' line) on this floor, else bake in a sunbeam
  mistake(g, s, b) {
    const sim = g.sim, p = sim.p, m = sim.m, mk = (b.mem.mistake ||= { t: 0, hits: null, sun: 0 });
    mk.t += 1 / 120;
    const finish = () => { s.hold([]); b.mem.run = null; b.mem.goT = null; return true; };
    if (p.dead || mk.t > 60) return finish();
    if (mk.hits != null && sim.hits > mk.hits) return finish();
    if (mk.sun > 3) return finish();
    if (!p.ground) { if (mk.hits == null) botStep(s, b, b.mem); else s.hold([]); return false; }
    const same = (y) => Math.abs(y - p.y) < 4;
    let tx = null;
    for (const q of m.spikes) if (same(q.y) && (tx == null || Math.abs(q.x - p.x) < Math.abs(tx - p.x))) tx = q.x;
    if (tx == null) for (const d of m.darts) if (Math.abs(d.y + 14 - p.y) < 4) { const mid = (d.x + d.end) / 2; if (tx == null || Math.abs(mid - p.x) < Math.abs(tx - p.x)) tx = mid; }
    let sun = false;
    if (tx == null) {
      const r = Math.round(p.y / TILE) - 1;
      for (let c = 0; c < m.C; c++) if (tileAt(m, c, r) === SUN) { const x = c * TILE + 12; if (tx == null || Math.abs(x - p.x) < Math.abs(tx - p.x)) tx = x; }
      sun = tx != null;
    }
    if (tx == null) {                                                         // nothing to blunder into here: dawdle in the heat
      if (sim.p.air_ === 4) { botStep(s, b, b.mem); return false; }           // (not in the shade, where it costs nothing)
      mk.hits ??= sim.hits; s.hold([]); mk.sun += 1 / 120 / 2; return false;
    }
    if (mk.hits == null) { mk.hits = sim.hits; b.mem.run = null; b.mem.goT = null; }
    if (Math.abs(tx - p.x) < 4) { s.hold([]); if (sun) mk.sun += 1 / 120; return false; }   // stand there
    s.hold([tx < p.x ? 'left' : 'right']);
    return false;
  },
};
