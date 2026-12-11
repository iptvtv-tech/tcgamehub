// Benchmark contract for Obsidian Bridge (see tools/bench.mjs). Try it: node tools/bench.mjs --games=obsidian-bridge
// The bot builds through the real controls: it taps a material button, then drags from a joint (or
// an anchor) to the far end of each beam of the level's own bridge (levels.js `ours`), in an order
// where every beam starts from a joint already there, then taps GO. A less skilled builder leaves out
// some of the struts the first time round (and puts them in after the bridge fails).
// The real mistake: build only the road and press GO — a road on its own always snaps.
import { LEVELS, FINAL_LEVEL } from './levels.js';
import { maxLen, len } from './physics.js';
import { measure } from './measure.mjs';

const S = 30, TOP = 40, sx = (x) => x * S, sy = (y) => TOP + y * S;
const STEP_T = 0.08;                  // one action this often (s)
const THINK = 2.5;                    // it looks at the chasm first (so the benchmark's mistake comes before any building)

/** The next beam to build from `list` that starts at a joint already there, oriented from that joint. */
function next(g, list) {
  const d = g.design;
  for (const b of list) {
    if (d.find(b.a, b.b) >= 0 && d.beams[d.find(b.a, b.b)].mat === b.mat) continue;
    if (d.hasJoint(b.a)) return { a: b.a, b: b.b, mat: b.mat };
    if (d.hasJoint(b.b)) return { a: b.b, b: b.a, mat: b.mat };
  }
  return null;
}
const tapBtn = (g, s, k) => { const q = g.btn[k]; s.tap(q.x + q.w / 2, q.y + q.h / 2); };
/** One building action: pick the material, or lay one beam; GO when nothing is left. Returns 'go' when it pressed GO. */
function act(g, s, list) {
  const n = next(g, list);
  if (!n) { tapBtn(g, s, 'go'); return 'go'; }
  if (g.tool !== n.mat) { tapBtn(g, s, n.mat); return 'tool'; }
  s.pointerDown(sx(n.a[0]), sy(n.a[1])); s.pointerMove(sx(n.b[0]), sy(n.b[1])); s.pointerUp(sx(n.b[0]), sy(n.b[1]));
  return 'beam';
}

function bot(g, s, b) {
  const m = b.mem;
  if (g.mode !== 'build') { m.attempt = (m.attempt || 0) + (m.wasBuilding ? 1 : 0); m.wasBuilding = false; return; }
  m.wasBuilding = true;
  if (b.t < THINK || (m.next && b.t < m.next)) return;
  m.next = b.t + STEP_T;
  // what to build: everything, except (the first time, for a less skilled builder) a few struts left out
  if (m.planFor !== `${g.level}:${m.attempt || 0}`) {
    m.planFor = `${g.level}:${m.attempt || 0}`;
    const first = !(m.attempt > 0);
    m.list = g.L.ours.filter((q) => !first || q.mat === 'road' || b.rand() > (1 - b.skill) * 0.3);
  }
  act(g, s, m.list);
}

export default {
  puzzle: 'a slip can be undone or the board restarted, so lives cannot measure it',
  measure,                           // how hard each level is (measure.mjs; check.mjs holds its curve)
  levels: FINAL_LEVEL,
  limit: () => 120,
  stuck: 30,                         // building is quick; a crossing ends (across, into the lava or stuck) within 40 s
  progress: (g) => (g.mode === 'build' ? g.design.beams.length / 100 : 1 + (g.sim ? g.sim.progress() + g.sim.t / 1000 : 0)),
  invariants(g) {
    const d = g.design, L = g.L;
    if (d.cost() > L.budget) return `the bridge costs ${d.cost()}, over the budget of ${L.budget}`;
    for (const q of d.beams) if (len(q.a, q.b) > maxLen(q.mat) + 1e-9) return `a ${q.mat} ${len(q.a, q.b).toFixed(2)} m long`;
    const sim = g.sim;
    if (sim) {
      for (const q of sim.joints) {
        if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) return 'a joint at NaN';
        if (q.anchor && (q.x !== q.px || q.y !== q.py)) return `an anchor moved (${q.x}, ${q.y})`;
      }
      for (const c of sim.carts) for (const w of c.wheels) if (!Number.isFinite(w.x) || !Number.isFinite(w.y)) return 'a wheel at NaN';
      if (sim.state === 'cross' && sim.carts.some((c) => c.wheels.some((w) => w.x < -2 || w.x > L.w + 3))) return 'a cart left the picture';
      for (let k = 1; k < sim.carts.length; k++) if (Math.max(...sim.carts[k].wheels.map((w) => w.x)) > Math.min(...sim.carts[k - 1].wheels.map((w) => w.x)) - 0.5) return 'a cart ran into the one in front';
    }
    return null;
  },
  bot,
  // one real mistake: build only the road, and press GO (a road on its own always snaps)
  mistake(g, s, b) {
    const m = b.mem;
    if (g.mode !== 'build') return false;
    if (m.next && b.t < m.next) return false;
    m.next = b.t + STEP_T;
    return act(g, s, g.L.ours.filter((q) => q.mat === 'road')) === 'go';
  },
};
