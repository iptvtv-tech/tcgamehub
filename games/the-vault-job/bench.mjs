// Benchmark contract for The Vault Job (see tools/bench.mjs). The museum runs on fixed timetables
// that a patient player can read off the screen (guards walk set routes, beams are drawn, lasers
// blink in rhythm), so the bot plans like one: a search over (tile, tick) for a route that is never
// seen, grabbing each treasure it can reach safely and then walking out (the display case on the
// secret level). It acts only by pressing an arrow key on the tick it wants to step. Skill follows
// the shared player model (tools/lib/player.mjs): it plans only around the guards, dogs, cameras
// and lasers it has noticed (each look round it may spot one it hasn't, and takes it into account
// a reaction time later), each key press is off by the model's timing spread with half a tick as
// the slack (about 1 step in 16 a tick early or late at the average skill — and it goes through
// with it, into a beam or a laser timed to the tick), and now and then (a slip) it loses the
// thread and misses a step. The mistake: walk into the first beam or laser it can reach (followed
// to the tick).
import { TICK, DIRS, COLS, ROWS, parseLevel, walkable, isHide, watcherAt, laserOn, vision, caught } from './sim.js';
import { STEP } from '../../tools/lib/headless.mjs';
import { player, aimNoise, slips, notices, ready } from '../../tools/lib/player.mjs';

const MOVES = Object.entries(DIRS);
const key = (x, y) => y * COLS + x;

/**
 * Earliest safe route from (x, y), where the thief may next step on tick T0, to a tile for which
 * goal(x, y) holds. Returns a Map tick → { dir, x, y } (dir null = stand still that tick), or null.
 * With `trap`, the route ends on the first step that gets the thief caught (the mistake).
 */
function route(L, x0, y0, T0, goal, { trap = false, maxTicks = 1500 } = {}) {
  const layers = new Map([[T0, new Map([[key(x0, y0), null]])]]);
  for (let T = T0; T < T0 + maxTicks; T++) {
    const layer = layers.get(T);
    if (!layer) continue;
    for (const [k, parent] of layer) {
      const x = k % COLS, y = (k - x) / COLS;
      const opts = [[null, x, y, 1], ...MOVES.filter(([, [dx, dy]]) => walkable(L, x + dx, y + dy)).map(([d, [dx, dy]]) => [d, x + dx, y + dy, 2])];
      for (const [dir, nx, ny, dt] of opts) {
        const bad = !!caught(L, T, nx, ny, dir ? [x, y] : null) || (dt === 2 && !!caught(L, T + 1, nx, ny, null));
        const node = { T, dir, x, y, parent };
        if (trap ? bad && (dir || T > T0 + 4) : !bad && goal(nx, ny) && dir) return unwind(node);
        if (bad) continue;
        const nl = layers.get(T + dt) ?? layers.set(T + dt, new Map()).get(T + dt);
        if (!nl.has(key(nx, ny))) nl.set(key(nx, ny), node);
      }
    }
    layers.delete(T);
  }
  return null;
}
function unwind(node) {
  const plan = new Map();
  for (let n = node; n; n = n.parent) plan.set(n.T, { dir: n.dir, x: n.x, y: n.y });
  return plan;
}

/** Walking distance (ignoring watchers) from every tile to the way out. */
const fields = new WeakMap();
function field(g) {
  let f = fields.get(g.L);
  if (f) return f;
  const L = g.L, goal = L.vault || L.exit;
  f = new Map();
  if (goal) {
    const q = [goal]; f.set(key(...goal), 0);
    while (q.length) {
      const [x, y] = q.shift();
      for (const [, [dx, dy]] of MOVES) if (walkable(L, x + dx, y + dy) && !f.has(key(x + dx, y + dy))) { f.set(key(x + dx, y + dy), f.get(key(x, y)) + 1); q.push([x + dx, y + dy]); }
    }
  }
  fields.set(g.L, f);
  return f;
}

/** The thief's next route: the nearest treasure (or coin, in the gift shop) it can reach unseen, else the way out. */
function plan(g, b, trap) {
  const p = g.p, T0 = g.tick + Math.max(1, g.cool);
  if (trap) return route(g.L, p.x, p.y, T0, () => false, { trap: true, maxTicks: 400 });
  // the level as the player has read it: only the watchers and lasers it has noticed so far
  const k = b.mem.known, L = k ? { ...g.L, watchers: g.L.watchers.filter((w) => k.has(w)), lasers: g.L.lasers.filter((l) => k.has(l)) } : g.L;
  const loot = g.bonus ? 'o' : '$';
  const want = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (g.grid[y][x] === loot) want.push([x, y]);
  if (want.length && !(b.mem.skip?.size >= want.length)) {
    const skip = (b.mem.skip ??= new Set());
    const r = route(L, p.x, p.y, T0, (x, y) => g.grid[y][x] === loot && !skip.has(key(x, y)), { maxTicks: g.bonus ? 60 : 400 });
    if (r) return r;
    for (const [x, y] of want) skip.add(key(x, y));        // none reachable safely right now: leave them
  }
  if (g.bonus) return null;
  const out = L.vault || L.exit;
  return route(L, p.x, p.y, T0, (x, y) => x === out[0] && y === out[1]);
}

const best = new WeakMap();   // closest the thief has got to the way out, per level played

export default {
  // levels 1–15 (5 and 10 are the gift shop) + the secret vault (16); the fastest safe routes are
  // 4–10 s (tools/check-vault-levels.mjs) — waits for guards and a caught restart fit in 60 s
  // owner, 7 Dec 2026: like Crypt of Crowns, the bot knows a guard's route as soon as it notices it,
  // players have to learn it; so its 100% (and its crystal rate) overstate how easy the museum is
  band: { hi: 1, why: 'owner, 7 Dec 2026: the bot knows a guard\'s route as soon as it notices it, players have to learn it; about 100%' },
  approved: { climb: { why: 'owner, 11 Dec 2026: approved up to 100% (the bot learns a guard\'s route at a glance), so a gentle ending fits' } },
  limit: () => 60,
  stuck: 25,                    // the longest safe wait for a gap is ~10 s

  progress(g) {
    const d = field(g).get(key(g.p.x, g.p.y)) ?? 99;
    const was = best.get(g);
    const near = was && was.level === g.level ? Math.min(was.near, d) : d;
    best.set(g, { level: g.level, near });
    return g.taken * 1000 + (99 - near);
  },

  invariants(g, s) {
    const p = g.p, L = g.L;
    if (![p.x, p.y, p.fx, p.fy, p.k].every(Number.isFinite)) return 'the thief position is not a number';
    if (p.x < 0 || p.x >= COLS || p.y < 0 || p.y >= ROWS || !walkable(L, p.x, p.y)) return `the thief is inside a wall at (${p.x}, ${p.y}) '${g.grid[p.y]?.[p.x]}'`;
    if (Math.abs(p.x - p.fx) + Math.abs(p.y - p.fy) > 1) return `the thief jumped from (${p.fx}, ${p.fy}) to (${p.x}, ${p.y})`;
    if (p.k < 0 || p.k > 1) return `step animation at ${p.k}`;
    if (g.cool < 0 || g.cool > 2) return `step cooldown ${g.cool}`;
    let left = 0;
    for (const row of g.grid) for (const ch of row) if (ch === '$') left++;
    if (g.taken + left !== g.total || g.taken < 0) return `treasure doesn't add up: ${g.taken} taken + ${left} left ≠ ${g.total}`;
    if (!g.bonus && !g.alarm && !g.finale && caught(L, g.tick, p.x, p.y)) return `the thief is in plain sight at (${p.x}, ${p.y}) on tick ${g.tick} and no alarm went off`;
    for (const w of L.watchers) {
      const st = watcherAt(w, g.tick);
      if (w.type !== 'camera' && (!walkable(L, st.x, st.y) || isHide(L, st.x, st.y))) return `a ${w.type} is standing on a wall or hiding spot at (${st.x}, ${st.y})`;
    }
    if (g.secret && s.livesLost) return 'a life was lost in the vault (it should only send you back)';
    return null;
  },

  bot(g, s, b) {
    const m = b.mem;
    if (g.alarm || g.finale || g.tick < (m.tick ?? 0) || s.livesLost !== (m.lives ?? 0)) { m.plan = null; m.late = null; m.trap = false; }   // caught: start over
    m.tick = g.tick; m.lives = s.livesLost;
    if (g.alarm || g.finale) return s.hold([]);
    const ticking = g.acc + STEP >= TICK;                     // the museum ticks during this frame
    if (!ticking) return s.hold([]);
    const T = g.tick + 1;
    if (m.trap) {                                             // the mistake, to the tick
      const step = m.plan?.get(T);
      if (!step && g.cool <= 1 && !m.plan?.has(T + 1)) { m.trap = false; m.plan = null; return s.hold([]); }
      return s.hold(step?.dir && g.cool <= 1 ? [step.dir] : []);
    }
    // a look round: each watcher or laser not yet noticed may be noticed now, and is taken into
    // account a reaction time later (then kept in mind for the rest of the level)
    if (!g.bonus && !g.secret) {
      const P = player(b);
      m.known ??= new Set(); m.soon ??= new Map();
      if (ready(b, 'look')) for (const o of [...g.L.watchers, ...g.L.lasers]) if (!m.known.has(o) && !m.soon.has(o) && notices(b)) m.soon.set(o, b.t + P.react);
      for (const [o, at] of m.soon) if (b.t >= at) { m.soon.delete(o); m.known.add(o); m.plan = null; }
      if (b.t < P.react + P.every) return s.hold([]);        // a first look round the room before moving
    }
    if (m.late) {                                             // a press that comes a tick or two late
      if (T >= m.late.at && g.cool <= 1) { s.hold([m.late.dir]); m.late = null; } else s.hold([]);
      return;
    }
    // the timing error of the press meant for tick t: whole ticks off (drawn once per press)
    const err = (t) => { m.err ??= new Map(); if (!m.err.has(t)) m.err.set(t, Math.max(-2, Math.min(2, Math.round(aimNoise(b, 0.5))))); return m.err.get(t); };
    let step = m.plan?.get(T);
    const stale = !m.plan || (step && (step.x !== g.p.x || step.y !== g.p.y)) || (!step && g.cool <= 1 && !m.plan.has(T + 1));
    if (stale) {
      if (g.cool > 1) return s.hold([]);                     // mid-step: look again on the next tick
      m.plan = plan(g, b, false); m.err = null;
      step = m.plan?.get(T);
    }
    if (g.cool > 1) return s.hold([]);
    if (step?.dir) {
      if (slips(b)) { m.plan = null; return s.hold([]); }    // loses the thread: misses this step (re-planned)
      const e = err(T);
      if (e > 0) { m.late = { at: T + e, dir: step.dir }; return s.hold([]); }
      return s.hold([step.dir]);
    }
    // standing still: a press meant for a tick or two from now may come early
    for (let k = 1; k <= 2; k++) {
      const next = m.plan?.get(T + k);
      if (!next || next.x !== g.p.x || next.y !== g.p.y) break;
      if (!next.dir) continue;
      if (err(T + k) === -k) return s.hold([next.dir]);
      break;
    }
    s.hold([]);
  },

  mistake(g, s, b) {
    if (g.alarm || g.cool > 1 || !(g.acc + STEP >= TICK)) return false;
    const r = plan(g, b, true);
    if (!r) return false;
    Object.assign(b.mem, { plan: r, tick: g.tick, lives: s.livesLost, trap: true, late: null });
    const step = r.get(g.tick + 1);
    s.hold(step?.dir ? [step.dir] : []);
    return true;
  },
};
