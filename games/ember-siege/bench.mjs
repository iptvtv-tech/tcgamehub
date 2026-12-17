// Benchmark contract for Ember Siege 3D (see tools/bench.mjs). The bot plays with the keys only:
// ↑ to walk, ↓ to back away, ← → to turn, Space to fire (held for a frost bolt). It knows what a
// player knows: the squares it has walked near (the map), the imps it can see, the ones hunting it
// (the orange edge arrows), the last two (the map shows them), where it last saw an imp, the lift
// and the frost hearts it has seen.
//
// With an imp in sight it turns to face it and throws snowballs once its aim is inside the game's
// aim assist; snowballs thrown up the same line as an ember put the ember out on the way. It
// charges a frost bolt when two imps stand in a line, and backs away from an imp that gets close
// (backing is for look-ahead ≥ 0.76; a weaker player just stands and shoots). With none in sight it
// heads for where it last saw one, else explores to the nearest unexplored edge of the map; once
// the lift opens it walks to it. It fetches a frost heart it has seen when its shield is down.
// Skill comes from the shared player model (tools/lib/player.mjs): aim wobble (as a share of the aim
// assist), a reaction time before it fires at a new imp, re-planning once an attention span, how
// soon it notices an ember coming and steps out of its way, and plain slips (a turn the wrong way).
// The mistake: walk into the nearest imp without firing until it costs a life.
import { player, aimNoise, slips, notices } from '../../tools/lib/player.mjs';
import { SPEED, BACK, SHIELD, HOP_SPEED, EMBER_R, SIGHT, AIM_ASSIST, CHARGE_T, LAST_IMPS, POWERS, levelSpec, canSee } from './world.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const angDiff = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const live = (q) => !q.gone && !q.frozen;

/** Walking distance from a set of squares to every square. */
function bfs(g, sources) {
  const W = g.gw, d = new Float64Array(W * g.gh).fill(Infinity), q = [];
  for (const [x, y] of sources) { d[y * W + x] = 0; q.push(y * W + x); }
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (g.open(nx, ny) && d[j] === Infinity) { d[j] = d[i] + 1; q.push(j); } }
  }
  return d;
}
/** The squares from the player to the nearest of `targets` (a shortest walk), player's square first. */
function pathTo(g, targets) {
  const W = g.gw, d = bfs(g, targets), p = g.p;
  let x = Math.floor(p.x), y = Math.floor(p.y);
  if (!isFinite(d[y * W + x])) return null;
  const out = [[x, y]];
  for (let n = 0; n < 400 && d[y * W + x] > 0; n++) {
    let best = null;
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (g.open(nx, ny) && d[ny * W + nx] < d[y * W + x]) { best = [nx, ny]; break; } }
    if (!best) break;
    [x, y] = best; out.push(best);
  }
  return out;
}

/** What the bot knows: imps in view, hunting ones on the edge arrows, the last ones on the map. */
function look(g, b) {
  const m = b.mem, p = g.p;
  if (m.level !== g.level) { m.level = g.level; m.last = new Map(); m.hearts = new Set(); m.powers = new Set(); }
  const lastTwo = g.impsLeft() <= LAST_IMPS || g.restless;
  const vis = [];
  for (const q of g.imps) {
    if (!live(q)) { m.last.delete(q); continue; }
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    const sees = d < SIGHT + 1 && canSee(g.map, p.x, p.y, q.x, q.y);
    if (sees) vis.push({ q, d });
    if (sees || lastTwo || (q.hunting && d < 9)) m.last.set(q, [Math.floor(q.x), Math.floor(q.y)]);
  }
  for (const it of g.items) if (!it.got && g.seen[Math.floor(it.y)][Math.floor(it.x)]) { if (it.kind === 'heart') m.hearts.add(it); else if (POWERS.includes(it.kind)) m.powers.add(it); }
  return vis;
}

/** Where to walk now: the open lift, a heart if hurt, the last place an imp was, or the unexplored edge. */
function plan(g, b) {
  const m = b.mem, P = player(b), W = g.gw;
  if (g.liftOpen) return pathTo(g, [[g.exit.x, g.exit.y]]);
  const hearts = [...m.hearts].filter((it) => !it.got);
  if (g.shield < SHIELD && hearts.length) {
    const path = pathTo(g, hearts.map((it) => [Math.floor(it.x), Math.floor(it.y)]));
    if (path && path.length <= 4 + 10 * P.look) return path;
  }
  // a power-up it has seen, if it is close (an expert goes further for one)
  const powers = [...m.powers].filter((it) => !it.got);
  if (!g.power && powers.length) {
    const path = pathTo(g, powers.map((it) => [Math.floor(it.x), Math.floor(it.y)]));
    if (path && path.length <= 3 + 6 * P.look) return path;
  }
  const spots = [...m.last.values()];
  if (spots.length) { const path = pathTo(g, spots); if (path && path.length > 1) return path; for (const [q, c] of m.last) if (c[0] === Math.floor(g.p.x) && c[1] === Math.floor(g.p.y)) m.last.delete(q); }
  // explore: the nearest open square on the edge of what it has seen (a weaker player picks less carefully)
  const d = bfs(g, [[Math.floor(g.p.x), Math.floor(g.p.y)]]);
  let best = -1, bd = Infinity;
  for (let y = 0; y < g.gh; y++) for (let x = 0; x < W; x++) {
    if (!g.open(x, y) || !g.seen[y][x] || !DIRS.some(([dx, dy]) => !g.seen[y + dy]?.[x + dx])) continue;
    const c = d[y * W + x] + (1 - P.look) * b.rand() * 6;
    if (c < bd) { bd = c; best = y * W + x; }
  }
  if (best < 0) return spots.length ? pathTo(g, spots) : null;
  return pathTo(g, [[best % W, (best / W) | 0]]);
}

/** Walk along a path of squares: turn to the next square's middle, walk once lined up. */
function walk(g, path, keys) {
  const p = g.p;
  if (!path || path.length < 1) return;
  const px = Math.floor(p.x), py = Math.floor(p.y);
  let i = path.findIndex(([x, y]) => x === px && y === py) + 1;
  if (i <= 0) i = 1;
  const [nx, ny] = path[Math.min(i, path.length - 1)];
  const cx = px + 0.5, cy = py + 0.5;
  const off = nx !== px ? Math.abs(p.y - cy) : Math.abs(p.x - cx);
  const ax = i >= path.length ? nx + 0.5 : off > 0.12 ? (nx !== px ? p.x + (nx - px) * 0.35 : cx) : nx + 0.5;
  const ay = i >= path.length ? ny + 0.5 : off > 0.12 ? (ny !== py ? p.y + (ny - py) * 0.35 : cy) : ny + 0.5;
  const da = angDiff(Math.atan2(ay - p.y, ax - p.x) - p.a);
  if (Math.abs(da) > 0.04) keys.push(da > 0 ? 'right' : 'left');
  if (Math.abs(da) < 0.35 && Math.hypot(ax - p.x, ay - p.y) > 0.08) keys.push('up');
}

const ruleMem = new WeakMap(), nearMem = new WeakMap();

export default {
  levels: 20,
  curveSeeds: 24,                      // every fortress is different
  limit: (level) => 120 + levelSpec(level).n * 25,
  stuck: 45,
  bosses: [5, 10, 15, 20],             // the Ember Warden's halls

  // imps frozen, squares seen and things picked up, plus how close it has come to the lift once open
  progress(g, s) {
    let seen = 0;
    for (const row of g.seen) for (const v of row) if (v) seen++;
    let m = nearMem.get(g); if (!m) nearMem.set(g, (m = { d: 999, key: '' }));
    const key = `${s.livesLost}|${g.liftOpen}|${g.level}`;
    if (m.key !== key) { m.key = key; m.d = 999; m.f = g.liftOpen ? bfs(g, [[g.exit.x, g.exit.y]]) : null; }
    if (m.f) m.d = Math.min(m.d, m.f[Math.floor(g.p.y) * g.gw + Math.floor(g.p.x)]);
    return 1000 * g.imps.filter((q) => !live(q)).length + seen + 100 * g.items.filter((it) => it.got).length + (999 - m.d) / 1000;
  },

  invariants(g, s) {
    const p = g.p;
    let mem = ruleMem.get(g); if (!mem) ruleMem.set(g, (mem = {}));
    if (![p.x, p.y, p.a].every(Number.isFinite)) return 'the player position or facing is not a number';
    if (!g.open(Math.floor(p.x), Math.floor(p.y))) return `the player is inside a wall at (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`;
    for (const [dx, dy] of [[-0.21, -0.21], [0.21, -0.21], [-0.21, 0.21], [0.21, 0.21]]) if (!g.open(Math.floor(p.x + dx), Math.floor(p.y + dy))) return `the player overlaps a wall at (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`;
    if (g.shield < 0 || g.shield > SHIELD) return `shield ${g.shield} (0–${SHIELD})`;
    const called = g.imps.filter((q) => q.summoned).length;
    if (g.imps.length !== g.impsTotal || g.impsTotal !== g.spec.imps + called) return `${g.imps.length} imps, ${g.impsTotal} counted, ${g.spec.imps} + ${called} called wanted`;
    if (g.boss && called > 0 && g.imps.filter((q) => q.summoned && live(q)).length > g.boss.summonMax) return 'the Warden has called too many sparks';
    if (g.liftOpen !== (g.impsLeft() === 0)) return `the lift is ${g.liftOpen ? 'open' : 'shut'} with ${g.impsLeft()} imps left`;
    if (g.frozenCount !== g.imps.filter((q) => !live(q)).length) return `${g.frozenCount} imps counted frozen, ${g.imps.filter((q) => !live(q)).length} are`;
    for (const it of g.items) if (!g.open(Math.floor(it.x), Math.floor(it.y))) return `a ${it.kind} is inside a wall`;
    if (!g.open(g.exit.x, g.exit.y)) return 'the lift is inside a wall';
    if (g.shots.length > 40 || g.embers.length > 60) return `${g.shots.length} shots, ${g.embers.length} embers in the air`;
    const sp = g.spec, fresh = mem.lives !== s.livesLost || mem.level !== g.level, spd = Math.max(sp.speed, sp.sparkSpeed, g.boss ? g.boss.chargeSpeed : 0);
    const hpCap = Math.max(sp.hp, sp.sparkHp, sp.bruteHp, g.boss ? g.boss.hp : 0);
    for (let i = 0; i < g.imps.length; i++) {
      const q = g.imps[i];
      if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) return 'an imp position is not a number';
      if (!q.gone && !g.open(Math.floor(q.x), Math.floor(q.y))) return `an imp is inside a wall at (${q.x.toFixed(2)}, ${q.y.toFixed(2)})`;
      const was = mem.imps?.[i];
      // an imp that touches you hops back to the middle of its square (at most 0.71 of a square)
      if (!fresh && was && Math.hypot(q.x - was[0], q.y - was[1]) > Math.max(Math.max(spd, HOP_SPEED) / 120 + 1e-6, was[2] && q.stun > 0.9 ? 0.72 : 0)) return `an imp moved ${(Math.hypot(q.x - was[0], q.y - was[1]) * 120).toFixed(2)} squares/s (cap ${spd.toFixed(2)})`;
      if (q.hp < 0 || q.hp > hpCap) return `an imp has ${q.hp} hit points (cap ${hpCap})`;
    }
    if (!fresh && mem.p && Math.hypot(p.x - mem.p[0], p.y - mem.p[1]) > SPEED / 120 + 1e-6) return `the player moved ${(Math.hypot(p.x - mem.p[0], p.y - mem.p[1]) * 120).toFixed(2)} squares/s (cap ${SPEED})`;
    if (g.powerT < 0 || g.powerT > 10 + 1e-9 || (g.power && !POWERS.includes(g.power))) return `power-up ${g.power} for ${g.powerT}s`;
    mem.imps = g.imps.map((q) => [q.x, q.y, true]); mem.p = [p.x, p.y]; mem.lives = s.livesLost; mem.level = g.level;
    return null;
  },

  bot(g, s, b) {
    const m = b.mem, P = player(b), p = g.p;
    if (g.hurtT > 0) { s.hold([]); return; }
    const shell = s;
    s = { hold: (keys) => shell.hold(dodge(g, b, keys)) };
    const vis = look(g, b), keys = [];
    // the imp to shoot: the nearest one in view
    let tgt = null;
    for (const o of vis) if (!tgt || o.d < tgt.d) tgt = o;
    if (tgt) {
      const q = tgt.q;
      if (m.tgt !== q) { m.tgt = q; m.seenAt = b.t; m.wobble = aimNoise(b, AIM_ASSIST); m.wrong = slips(b); }
      if (ready(b, m)) m.wobble = aimNoise(b, AIM_ASSIST);
      const want = Math.atan2(q.y - p.y, q.x - p.x) + m.wobble;
      let da = angDiff(want - p.a);
      if (m.wrong && b.t - m.seenAt < 0.4) da = -da;                       // a slip: turns the wrong way first
      if (Math.abs(da) > 0.03) keys.push(da > 0 ? 'right' : 'left');
      const lined = Math.abs(angDiff(Math.atan2(q.y - p.y, q.x - p.x) - p.a)) < AIM_ASSIST;
      const reacted = b.t - m.seenAt >= P.react;
      // a frost bolt when two imps stand in a line (the expert also uses it on far tough imps)
      const inLine = vis.filter((o) => Math.abs(angDiff(Math.atan2(o.q.y - p.y, o.q.x - p.x) - p.a)) < 0.25).length;
      if (m.charging) {
        if (g.holdT < CHARGE_T || !lined) keys.push('action'); else m.charging = false;   // let go when full and lined up
        if (tgt.d < 1.6) m.charging = false;
      } else if (reacted && lined && (inLine >= 2 || (q.hp >= 2 && tgt.d > 4 && P.look > 0.9)) && tgt.d > 2.2) m.charging = true;
      else if (reacted && lined && g.cool <= 0 && !m.fired) keys.push('action');
      m.fired = keys.includes('action') && !m.charging;
      // footwork: back away from a close imp (look-ahead ≥ 0.76), step in on a far one
      const behind = [Math.floor(p.x - Math.cos(p.a) * 0.6), Math.floor(p.y - Math.sin(p.a) * 0.6)];
      const keepOff = q.kind === 'boss' ? 2.8 : q.kind === 'brute' ? 2.3 : 1.9;
      if (tgt.d < keepOff && P.look >= 0.76 && g.open(...behind)) keys.push('down');
      else if (tgt.d > 5.5 && Math.abs(da) < 0.3) keys.push('up');
      s.hold(keys); return;
    }
    m.tgt = null; m.charging = false; m.fired = false;
    const px = Math.floor(p.x), py = Math.floor(p.y), every = 0.1 + P.every * 0.6;
    if (!m.path || b.t - (m.at ?? -9) > every || m.cell !== px + ',' + py) { m.path = plan(g, b); m.at = b.t; m.cell = px + ',' + py; }
    walk(g, m.path, keys);
    s.hold(keys);
  },

  mistake(g, s, b) {
    const m = b.mem;
    m.lives0 ??= s.livesLost;
    if (s.livesLost > m.lives0) { s.hold([]); return true; }
    if (g.hurtT > 0) { s.hold([]); return false; }
    const live2 = g.imps.filter(live);
    if (!live2.length) return true;
    const p = g.p, keys = [];
    const path = pathTo(g, live2.map((q) => [Math.floor(q.x), Math.floor(q.y)]));
    if (!path || path.length < 2) {
      const q = live2.reduce((a, o) => (Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? o : a));
      const da = angDiff(Math.atan2(q.y - p.y, q.x - p.x) - p.a);
      if (Math.abs(da) > 0.1) keys.push(da > 0 ? 'right' : 'left'); else keys.push('up');
    } else walk(g, path, keys);
    s.hold(keys);
    return false;
  },
};

/** Embers about to land on it: a player who notices the ring (a reaction time after the throw) walks
 *  off it, forward or back, whichever gets clear in time; the turning and firing keys are kept. */
function dodge(g, b, keys) {
  const m = b.mem, P = player(b), p = g.p;
  const seen = (m.rings ??= new WeakMap());
  let want = null;
  for (const e of g.embers) {
    if (!seen.has(e)) seen.set(e, { spot: notices(b), at: e.t, wob: Math.abs(aimNoise(b, 0.25)) });
    const k = seen.get(e), left = e.T - e.t;
    if (!k.spot || e.t - k.at < P.react || left <= 0) continue;
    if (Math.hypot(e.tx - p.x, e.ty - p.y) > EMBER_R + 0.2 + k.wob) continue;
    // which way gets clear: try forward and back (a weaker player misjudges the margin)
    const tries = ['up', 'down'].map((dir) => {
      const sgn = dir === 'up' ? 1 : -BACK, o = { x: p.x, y: p.y };
      const n = Math.ceil(left * 120);
      for (let i = 0; i < n; i++) { const st = SPEED * sgn / 120; const nx = o.x + Math.cos(p.a) * st, ny = o.y + Math.sin(p.a) * st; if (!g.open(Math.floor(nx + Math.sign(Math.cos(p.a) * sgn) * 0.22), Math.floor(o.y)) || !g.open(Math.floor(o.x), Math.floor(ny + Math.sign(Math.sin(p.a) * sgn) * 0.22))) break; o.x = nx; o.y = ny; }
      return { dir, clear: Math.hypot(e.tx - o.x, e.ty - o.y) - EMBER_R };
    }).sort((x, y) => y.clear - x.clear);
    want = tries[0].clear > 0.05 || !want ? tries[0].dir : want;
  }
  if (!want) return keys;
  return keys.filter((k) => k !== 'up' && k !== 'down').concat(want);
}

/** A fresh aim at most once an attention span. */
function ready(b, m) {
  const P = player(b);
  if (b.t < (m.aimAt ?? -1)) return false;
  m.aimAt = b.t + P.every * (0.6 + 0.8 * b.rand()) + 0.05;
  return true;
}
