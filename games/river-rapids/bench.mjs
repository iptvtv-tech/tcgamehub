// Benchmark contract for River Rapids 3D (see tools/bench.mjs). Try it: node tools/bench.mjs --games=river-rapids
// The bot reads the water by eye: every so often it plans a way down the stretch of river it can see,
// across a grid of places on the water, round the rocks it has seen and inside the banks, never asking
// the raft to swing across faster than it can, and keeping to the middle of the gaps. It then steers
// for where that way goes a few metres ahead, easing off the paddle as the raft swings across.
// Skill follows the shared player model (tools/lib/player.mjs): a less skilled paddler sees less far
// ahead, now and then doesn't notice a rock until it is close, acts a reaction time after it sees it,
// rethinks its way only every so often, misjudges where each rock is by a little (aim), and now and
// then picks the wrong side of a rock altogether (slip). Each rock gets its own draw, afresh after a
// lost life, except the rock that flipped it: that one it remembers. The expert has no limits.
import { halfAt, roomTo, PR, STEER } from './world.js';
import { player, gauss } from '../../tools/lib/player.mjs';

const DX = 0.1;          // the grid across the river (m)
const BUF = 0.35;        // how much room the bot must have past a rock (m) …
const SOFT = 0.9;        // … and would like to have

/** What this paddler makes of rock o (`ahead` m away, seen from `horizon` m): null until it has seen
 *  it and had a reaction time to act; then how far off it judges the rock (m) and whether it has the
 *  wrong side of it in mind. */
function sight(b, sim, o, ahead, horizon) {
  const P = player(b), m = b.mem, t = b.t ?? 0;
  if (m.tries !== sim.lost) {
    // a flip is remembered: the rock that did it is watched for, and judged right, from then on
    if (m.tries != null && m.at) { const p = m.at, hit = sim.r.rocks.find((q) => Math.abs(q.z - p.z) < q.r + 2 && Math.abs(q.x - p.x) < q.r + 1.5); if (hit) (m.known ||= new Set()).add(hit); }
    m.tries = sim.lost; m.seen = new Map();
  }
  const S = (m.seen ||= new Map());
  let e = S.get(o);
  if (!e && m.known?.has(o)) { if (ahead > horizon) return null; e = { at: t - P.react, off: 0, wrong: false }; S.set(o, e); }
  if (!e) {
    if (ahead > horizon) return null;
    e = { at: P.notice >= 1 || b.rand() < P.notice ? t : null, off: P.aim > 0 ? gauss(b) * P.aim * BUF * 1.4 : 0,
      wrong: P.slip > 0 && b.rand() < P.slip };
    S.set(o, e);
  }
  if (e.at == null && ahead <= horizon * 0.45) e.at = t;      // not noticed at first: seen on a closer look
  if (e.at == null || t - e.at < P.react) return null;
  return e;
}

/** Plan a way down the water ahead: where across the river it means to be, metre by metre. */
function plan(g, b) {
  const sim = g.sim, r = sim.r, p = sim.p, P = player(b);
  const look = 16 + 24 * P.look, N = Math.ceil(look);   // a rock is big enough to notice from about this far, at any speed
  const hmax = r.half + 0.5, M = Math.round(hmax / DX), C = 2 * M + 1;
  const shift = Math.max(1, Math.round((0.55 * STEER / p.v) / DX));
  // the rocks it has seen, where it thinks they are (a wrong-side rock is judged to sit on the far side)
  const seen = [];
  for (let i = Math.max(0, sim.next - 1); i < r.rocks.length; i++) {
    const o = r.rocks[i], ahead = o.z - p.z;
    if (ahead > look + 3) break;
    const e = sight(b, sim, o, Math.max(0, ahead), look);
    if (!e) continue;
    const x = e.wrong ? o.x + Math.sign(o.x - p.x || 1) * (o.r + PR + 0.6) : o.x + e.off;
    seen.push({ x, z: o.z, r: o.r });
  }
  // blocked cells, row by row (row k is k m ahead)
  const free = [];
  for (let k = 0; k <= N; k++) {
    const z = p.z + k, room = halfAt(r, z) - PR - 0.15, row = new Uint8Array(C);
    for (let i = 0; i < C; i++) {
      const x = (i - M) * DX;
      let ok = Math.abs(x) <= room ? 2 : 0;
      for (const o of seen) {
        if (!ok || Math.abs(o.z - z) > o.r + 3) continue;
        const rm = roomTo(o, x, z);
        if (rm < BUF) ok = 0; else if (rm < SOFT) ok = 1;
      }
      row[i] = ok;
    }
    free.push(row);
  }
  // the way it chose last time, if it still runs past here
  const keep = b.mem.plan && b.mem.lost === sim.lost ? b.mem.plan : null;
  const keepAt = (k) => { const u = p.z + k - keep.z0, j = Math.floor(u); return j >= 0 && j < keep.way.length ? keep.way[j] : null; };
  // backward: the cheapest way on from each cell (a blocked cell costs a lot, a swing a little)
  let next = new Float64Array(C);
  for (let i = 0; i < C; i++) next[i] = free[N][i] ? 0 : 1e4;
  const best = [];
  for (let k = N - 1; k >= 0; k--) {
    const cur = new Float64Array(C), pick = new Int16Array(C);
    for (let i = 0; i < C; i++) {
      let c = Infinity, w = i;
      for (let j = Math.max(0, i - shift); j <= Math.min(C - 1, i + shift); j++) {
        const v = next[j] + (j - i) * (j - i) * 0.0005;
        if (v < c) { c = v; w = j; }
      }
      const stick = keep ? keepAt(k) : null;        // (a paddler sticks to the way it chose, rather than dither)
      cur[i] = c + (free[k][i] === 2 ? 0.00025 * Math.abs(i - M) : free[k][i] === 1 ? 0.05 : 1e4) + (stick == null ? 0 : 0.003 * Math.abs((i - M) * DX - stick)); pick[i] = w;
    }
    best[k] = pick; next = cur;
  }
  // forward from where the raft is: the way it means to follow, a metre at a time
  let i = Math.max(0, Math.min(C - 1, Math.round(p.x / DX) + M));
  const way = [p.x];
  for (let k = 0; k < N; k++) { i = best[k][i]; way.push((i - M) * DX); }
  return { z0: p.z, way };
}

function bot(g, s, b) {
  const sim = g.sim, P = player(b);
  if (!sim || sim.done || sim.flipped || g.arrive > 0) { s.hold([]); return; }
  const m = b.mem, p = sim.p;
  if (!m.plan || p.z < m.plan.z0 - 1 || m.lost !== sim.lost || b.t >= (m.nextPlan ?? 0)) {
    m.plan = plan(g, b); m.lost = sim.lost;
    m.nextPlan = b.t + Math.max(1 / 30, P.every * (0.6 + 0.8 * b.rand()));
  }
  m.at = { x: p.x, z: p.z };                                  // (where it was, should it flip)
  // where the way goes a couple of metres on, and how fast the raft must swing across to be there
  const { z0, way } = m.plan, lead = Math.max(2, p.v * 0.15), u = Math.min(way.length - 1, p.z + lead - z0);
  const k = Math.max(0, Math.floor(u)), f = u - k, goal = k + 1 < way.length ? way[k] + (way[k + 1] - way[k]) * f : way[way.length - 1];
  const want = Math.max(-STEER, Math.min(STEER, (goal - p.x) / Math.max(0.12, lead / p.v)));
  s.hold(want > p.vx + 0.25 ? ['right'] : want < p.vx - 0.25 ? ['left'] : Math.abs(want) > 0.5 && Math.sign(want) === Math.sign(p.vx) ? [want > 0 ? 'right' : 'left'] : []);
}

export default {
  levels: 15,
  curveSeeds: 24,                     // every river is generated afresh: average more runs for a steady curve
  limit: (level) => 60 + level * 8,   // seconds the expert may take on a river (the current sets the pace)
  stuck: 15,                          // the raft always moves: 15 s without getting further is stuck
  progress: (g) => g.sim.p.z,
  invariants(g) {
    const p = g.sim.p, r = g.river;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) return 'the raft is nowhere';
    if (g.arrive > 0) return null;
    if (Math.abs(p.x) > halfAt(r, p.z) - PR + 1e-6) return `the raft is in the bank at x ${p.x.toFixed(2)}`;
    if (p.v > r.v + 1e-6 || p.v < 0) return `the raft moves at ${p.v.toFixed(2)} m/s on a ${r.v} m/s river`;
    if (Math.abs(p.vx) > STEER + 1e-6) return `the raft swings across at ${p.vx.toFixed(2)} m/s`;
    return null;
  },
  bot,
  // one real mistake: paddle straight at the next rock ahead
  mistake(g, s) {
    const sim = g.sim, p = sim?.p;
    if (!p || sim.done || g.arrive > 0) return false;
    const o = g.river.rocks.find((q) => q.z > p.z + 1 && q.z < p.z + 25);
    if (!o) return false;
    const d = o.x - p.x - p.vx * 0.1;
    s.hold(Math.abs(d) < 0.1 ? [] : d < 0 ? ['left'] : ['right']);
    return o.z - p.z < 2.5 && Math.abs(o.x - p.x) < o.r + PR;
  },
};
