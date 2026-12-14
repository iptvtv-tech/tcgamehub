// Benchmark contract for River Rapids 3D (see tools/bench.mjs). Try it: node tools/bench.mjs --games=river-rapids
// The bot reads the water by eye: every so often it plans a way down the stretch of river it can see,
// across a grid of places on the water, round the rocks it has seen and inside the banks, never asking
// the raft to swing across faster than it can, and keeping to the middle of the gaps. It then steers
// for where that way goes a few metres ahead, easing off the paddle as the raft swings across.
// Skill follows the shared player model (tools/lib/player.mjs): a less skilled paddler sees less far
// ahead, now and then doesn't notice a rock until it is close, acts a reaction time after it sees it,
// rethinks its way only every so often, misjudges where each rock is by a little (aim), and now and
// then picks the wrong side of a rock altogether (slip). Each rock gets its own draw, afresh after a
// lost life, except the rock that flipped it: that one it remembers. Logs, crocodiles, whirlpools and
// waterfalls are read the same way, where they will be when the raft gets there (they move with the raft's
// progress, so a paddler can see that coming); it keeps out of a whirlpool's pull. The expert has no limits.
import { islandRoom, islandW, forkAt, halfAt, roomTo, hazardRoom, reachZ, paddle, paddleFor, followSpeed, waterAt, PR, STEER, FERRY, TONGUE_K, BOOST_K } from './world.js';
import { player, gauss } from '../../tools/lib/player.mjs';

const DX = 0.1;          // the grid across the river (m)
const BUF = 0.6;         // how much room the bot must have past a rock (m) …
const SOFT = 1.2;        // … and would like to have
const LAG = 0.3;
const SWITCH = 0.7;       // a dodge: this many seconds one way, then the other         // seconds before a turn of the raft shows in where it goes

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
    e = { at: P.notice >= 1 || b.rand() < P.notice ? t : null, off: P.aim > 0 ? gauss(b) * P.aim * 0.4 : 0,
      wrong: P.slip > 0 && b.rand() < P.slip };
    S.set(o, e);
  }
  if (e.at == null && ahead <= horizon * 0.65) e.at = t;      // not noticed at first: seen on a closer look
  if (e.wrong && ahead <= horizon * 0.3) { e.wrong = false; e.at = t; }   // misread: put right on a closer look (a reaction later)
  if (e.at == null || t - e.at < P.react) return null;
  return e;
}

/** Plan a way down the water ahead: where across the river it means to be, metre by metre. */
function plan(g, b) {
  const sim = g.sim, r = sim.r, p = sim.p, P = player(b);
  const look = 16 + 24 * P.look, N = Math.ceil(look);   // a rock is big enough to notice from about this far, at any speed
  const hmax = r.half + 0.5, M = Math.round(hmax / DX), C = 2 * M + 1;
  const shift = Math.max(1, Math.round((0.42 * STEER / p.v) / DX));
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
  // the hazards it has seen (a misjudged one is judged a little off, across)
  const haz = [];
  for (const h of r.hazards || []) {
    const ahead = h.z - p.z;
    if (ahead < -4) continue;
    if (ahead > look + 3) break;
    const e = sight(b, sim, h, Math.max(0, ahead), look);
    if (e) haz.push({ h, off: e.wrong ? e.off * 3 : e.off });
  }
  // blocked cells, row by row (row k is k m ahead)
  const free = [];
  for (let k = 0; k <= N; k++) {
    const z = p.z + k, room = halfAt(r, z) - PR - 0.15, row = new Uint8Array(C);
    for (let i = 0; i < C; i++) {
      const x = (i - M) * DX;
      let ok = Math.abs(x) <= room && islandRoom(r, x, z) >= 0.15 ? 2 : 0;
      for (const o of seen) {
        if (!ok || Math.abs(o.z - z) > o.r + 3) continue;
        const rm = roomTo(o, x, z);
        if (rm < BUF) ok = 0; else if (rm < SOFT) ok = 1;
      }
      for (const { h, off } of haz) {
        if (!ok || Math.abs(h.z - z) > reachZ(h) + 0.5) { if (ok && h.kind === 'pool' && Math.hypot(x - h.x - off, (z - h.z) * 0.8) < h.R * 1.4) ok = 1; continue; }
        const rm = hazardRoom(h, x - off, Math.min(Math.max(z, h.z - reachZ(h) + 0.01), h.z + reachZ(h) - 0.01), r);
        if (rm < BUF) ok = 0; else if (rm < SOFT) ok = Math.min(ok, 1);
        if (ok && h.kind === 'pool' && Math.hypot(x - h.x - off, (z - h.z) * 0.8) < h.R * 1.4) ok = 1;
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
        const v = next[j] + (j - i) * (j - i) * 0.0005 * (1 + 4 * k / N);   // (a swing later costs more: move early)
        if (v < c) { c = v; w = j; }
      }
      const stick = keep ? keepAt(k) : null;        // (a paddler sticks to the way it chose, rather than dither)
      cur[i] = c + (free[k][i] === 2 ? 0.00025 * Math.abs(i - M) : free[k][i] === 1 ? 0.05 : 1e4) + (stick == null ? 0 : 0.006 * Math.abs((i - M) * DX - stick)); pick[i] = w;
    }
    best[k] = pick; next = cur;
  }
  // forward: the raft can't change course at once (it has to turn first), so for the first LAG seconds
  // it goes where it is already heading; from there, the way it means to follow, a metre at a time
  const k0 = 0, xs = p.x;
  let i = Math.max(0, Math.min(C - 1, Math.round(xs / DX) + M));
  const way = [];
  for (let k = 0; k <= k0; k++) way.push(p.x + (xs - p.x) * (k / Math.max(1, k0)));
  for (let k = k0; k < N; k++) { i = best[k][i]; way.push((i - M) * DX); }
  const plan = { z0: p.z, way, X: null };
  pick(sim, plan, seen, haz, Math.min(2.6, N / p.v), b.mem.plan);
  return plan;
}

/** Where the way (or, with X set, a steady line across at X) says to be, `u` m past the plan's start. */
function aim(plan, p) {
  if (plan.X != null) return followSpeed(p, plan.X2 != null && p.z - plan.t0 > SWITCH * p.v ? plan.X2 : plan.X, 0);
  const { z0, way } = plan, at = (u) => { const k = Math.max(0, Math.min(way.length - 2, Math.floor(u))), f = Math.max(0, Math.min(1, u - k)); return way[k] + (way[k + 1] - way[k]) * f; };
  const u = p.z + p.v * 0.25 - z0;
  return followSpeed(p, at(u), at(u + 1) - at(u));
}

/** Try the way out, and some steady lines across the river, by paddling them in the head for a couple of
 *  seconds (the raft turns slowly, so a way on paper is not always one the raft can follow): keep the way
 *  if the raft can follow it clear of everything seen, else the steady line that stays clearest. */
function pick(sim, plan, seen, haz, H, old) {
  const r = sim.r, p0 = sim.p, dt = 1 / 20;
  const room = (x, z) => {
    let m = 9;
    for (const o of seen) if (Math.abs(o.z - z) < o.r + 2) m = Math.min(m, roomTo(o, x, z));
    for (const { h, off } of haz) if (Math.abs(h.z - z) < reachZ(h)) m = Math.min(m, hazardRoom(h, x - off, z, r));
    return m;
  };
  const roll = (X, X2 = X) => {
    const q = { x: p0.x, z: p0.z, vx: p0.vx, th: p0.th, om: p0.om, v: p0.v }, test = { ...plan, X }, then = { ...plan, X: X2 };
    let worst = 9;
    for (let t = 0; t < H; t += dt) {
      const w = waterAt(r, q.x, q.z);
      paddle(q, paddleFor(q, aim(t < SWITCH ? test : then, q) - w.push), dt);
      q.v += (r.v * w.k - q.v) * (1 - Math.exp(-2.5 * dt)); q.z += q.v * dt; q.x += (q.vx + w.push) * dt;
      const hb = halfAt(r, q.z) - PR; if (Math.abs(q.x) > hb) { q.x = Math.sign(q.x) * hb; q.vx = 0; }
      const fk = forkAt(r, q.z), iw = fk ? islandW(fk, q.z) + PR : 0; if (Math.abs(q.x) < iw) return -50 + t * 10;   // into the island: no good
      const m = room(q.x, q.z);
      if (m < 0) return -100 + t * 10;
      worst = Math.min(worst, m);
    }
    return Math.min(worst, 1.2) * 10;
  };
  const wayScore = roll(null);
  if (wayScore >= 4) return;                                          // the way can be paddled, with room to spare
  let best = wayScore, bx = null, bx2 = null;
  const hb = r.half, prev = old?.X ?? p0.x;
  for (let X = -hb; X <= hb; X += 0.5) {
    const sc = roll(X) - 0.3 * Math.abs(X - prev);
    if (sc > best + 0.5) { best = sc; bx = X; bx2 = X; }
  }
  if (best < 0) {                                                     // no steady line will do: try a dodge one way, then back the other
    for (let X = -hb; X <= hb; X += 1) for (let X2 = -hb; X2 <= hb; X2 += 1) {
      const sc = roll(X, X2) - 0.3 * Math.abs(X - prev);
      if (sc > best + 0.5) { best = sc; bx = X; bx2 = X2; }
    }
  }
  plan.X = bx; plan.X2 = bx2; plan.t0 = sim.p.z;
}

const dirKeys = (d) => (d < 0 ? ['left'] : d > 0 ? ['right'] : []);

function bot(g, s, b) {
  const sim = g.sim, P = player(b);
  if (!sim || sim.done || sim.flipped || g.arrive > 0) { s.hold([]); return; }
  const m = b.mem, p = sim.p;
  if (!m.plan || p.z < m.plan.z0 - 1 || m.lost !== sim.lost || b.t >= (m.nextPlan ?? 0)) {
    m.plan = plan(g, b); m.lost = sim.lost;
    m.nextPlan = b.t + Math.max(1 / 30, P.every * (0.6 + 0.8 * b.rand()));
  }
  m.at = { x: p.x, z: p.z };                                  // (where it was, should it flip)
  // which paddle angles the raft to follow the chosen way
  s.hold(dirKeys(paddleFor(p, aim(m.plan, p) - (p.water?.push || 0))));   // (leaning against the water's push)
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
    if (islandRoom(r, p.x, p.z) < -1e-6) return `the raft is on the island at x ${p.x.toFixed(2)}, ${p.z.toFixed(1)} m`;
    if (p.v > r.v * TONGUE_K * BOOST_K + 1e-6 || p.v < 0) return `the raft moves at ${p.v.toFixed(2)} m/s on a ${r.v} m/s river`;
    if (Math.abs(p.vx) > FERRY + 1e-6) return `the raft crosses at ${p.vx.toFixed(2)} m/s`;
    if (!(Math.abs(p.th) <= 1.05 + 1e-9)) return `the raft turned ${p.th.toFixed(2)} rad across the current`;
    return null;
  },
  bot,
  // one real mistake: paddle straight at the next rock ahead
  mistake(g, s, b) {
    const sim = g.sim, p = sim?.p;
    if (!p || sim.done || g.arrive > 0) return false;
    if (sim.lost > (b.mem.lost0 ??= sim.lost)) return true;            // (it flipped on something else on the way: that was the mistake)
    const o = g.river.rocks.find((q) => q.z > p.z + 1 && q.z < p.z + 25);
    if (!o) return false;
    s.hold(dirKeys(paddleFor(p, followSpeed(p, o.x, 0))));
    return o.z - p.z < 2.5 && Math.abs(o.x - p.x) < o.r + PR;
  },
};
