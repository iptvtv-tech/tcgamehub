// ─────────────────────────────────────────────────────────────
//  VINE SWING — world rules shared by the game, check.mjs and bench.mjs.
//
//  Side-on jungle canopy. Vines hang from the canopy; the gibbon swings on one,
//  lets go to fly, and grabs the next vine its flight crosses (only while the
//  button is held). The last flight lands on the treehouse deck. Falling into
//  the river below costs a life.
//
//  On a vine the gibbon slides down to the knot at its end (rope = the vine's
//  length) and pumps the swing up to a set height (AMP), so every swing on a
//  given vine is the same: where a release lands depends only on the angle it
//  is let go at. That makes every level checkable (check.mjs) and lets level
//  generation keep a release window of a chosen size between each pair of vines.
//
//  Everything here is a pure function of plain objects.
// ─────────────────────────────────────────────────────────────

export const W = 480, H = 720;
export const STEP = 1 / 120;
export const G = 1500;               // gravity, px/s²
export const CANOPY = 56;            // y of the canopy branches the vines hang from
export const RIVER = 668;            // falling below this is a splash (a life)
export const GRAB = 15;              // px either side of a vine that a held hand catches it
export const MIN_GRIP = 40;          // can't catch a vine closer to the branch than this
export const BODY = 11;              // the gibbon's radius
export const AMP = 1.15;             // the height (rad) every swing pumps up to
export const PUMP = 0.22;            // pump strength (share of g/r)
export const SLIDE = 520;            // px/s sliding down a vine to its knot
export const REGRAB = 0.25;          // s after letting go before the same vine can be caught again
export const MAX_FLIGHT = 3;         // s in the air at most (a safety net; the river comes first)
export const DECK_W = 150;           // treehouse deck width

// ── Swinging ────────────────────────────────────────────────
/** Highest swing energy on a rope of length r (the AMP swing). */
export const energyMax = (r) => G * r * (1 - Math.cos(AMP));

/** One step on a vine. o = { vine, r, th, om } (th from straight down, + to the right). */
export function stepSwing(o, dt = STEP) {
  if (o.r < o.vine.L) {                                       // slide down to the knot, keeping the swing's momentum
    const r0 = o.r; o.r = Math.min(o.vine.L, o.r + SLIDE * dt); o.om *= (r0 / o.r) ** 2;
  }
  const r = o.r, k = G / r;
  const E = 0.5 * r * r * o.om * o.om + G * r * (1 - Math.cos(o.th)), Em = energyMax(r);
  const dir = o.om > 1e-6 ? 1 : o.om < -1e-6 ? -1 : (o.th > 0 ? -1 : 1);
  let acc = -k * Math.sin(o.th);
  if (E < Em) acc += dir * PUMP * k;                          // pump up
  else if (E > Em * 1.02) acc -= dir * 0.12 * k;              // came in fast: settle back to the AMP swing
  o.om += acc * dt; o.th += o.om * dt;
}
export const swingPos = (o) => ({ x: o.vine.x + o.r * Math.sin(o.th), y: o.vine.y + o.r * Math.cos(o.th) });
export const swingVel = (o) => ({ vx: o.r * o.om * Math.cos(o.th), vy: -o.r * o.om * Math.sin(o.th) });

/** A settled swing on vine v at angle th, moving forward (to the right). */
export function settled(v, th) {
  const om = Math.sqrt(Math.max(0, 2 * G * (Math.cos(th) - Math.cos(AMP)) / v.L));
  return { vine: v, r: v.L, th, om };
}

// ── Flying ──────────────────────────────────────────────────
/** Let go: a flight from the swing o. */
export function release(o) { const p = swingPos(o), v = swingVel(o); return { x: p.x, y: p.y, vx: v.vx, vy: v.vy, t: 0, from: o.vine }; }
export function stepFlight(f, dt = STEP) { f.vy += G * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.t += dt; }

/** The vine a held hand catches at the flight's position (or null). */
export function catchable(vines, f) {
  for (const v of vines) {
    if (v === f.from && f.t < REGRAB) continue;
    if (Math.abs(f.x - v.x) < GRAB && f.y > v.y + MIN_GRIP && f.y < v.y + v.L + 6) return v;
  }
  return null;
}
/** Catch vine v: keep the part of the velocity across the rope. */
export function grab(v, f) {
  const dx = f.x - v.x, dy = f.y - v.y, r = Math.max(MIN_GRIP, Math.hypot(dx, dy));
  const th = Math.atan2(dx, dy);
  return { vine: v, r: Math.min(r, v.L), th, om: (f.vx * Math.cos(th) - f.vy * Math.sin(th)) / r };
}
/** Did the step from py to f.y come down onto the deck? */
export const onDeck = (goal, f, py) => f.vy > 0 && py <= goal.y && f.y >= goal.y && f.x >= goal.x0 - BODY && f.x <= goal.x1;
/** The tree under the deck (and the big trunk past its far end): bounce off. */
export function hitTree(goal, f) {
  if (f.x > goal.x1 && f.vx > 0) { f.x = goal.x1; f.vx = -Math.abs(f.vx) * 0.25; return true; }
  if (f.x > goal.x0 - BODY && f.y > goal.y + 6 && f.vx > 0 && f.x < goal.x0 + 20) { f.x = goal.x0 - BODY; f.vx = -Math.abs(f.vx) * 0.25; return true; }
  return false;
}

/** Fly a flight f to the end, holding on all the way (hold = false: never catch). Returns
 *  { to: vine index | 'goal' | null, t, path? } — null is the river. */
export function fly(vines, goal, f, { hold = true, path = null } = {}) {
  while (f.t < MAX_FLIGHT) {
    const py = f.y;
    stepFlight(f);
    if (path && (Math.round(f.t / STEP) % 6 === 0)) path.push({ x: f.x, y: f.y, t: f.t });
    if (goal && onDeck(goal, f, py)) return { to: 'goal', t: f.t };
    if (goal) hitTree(goal, f);
    if (hold) { const v = catchable(vines, f); if (v) return { to: v.i, t: f.t, f }; }
    if (f.y > RIVER) return { to: null, t: f.t };
  }
  return { to: null, t: f.t };
}

/** Where a settled forward swing on vine `from`, let go at angle th, ends. */
export function simulateRelease(vines, goal, from, th, opts) {
  return fly(vines, goal, release(settled(from, th)), opts);
}

/** The release windows on vine `from` that land somewhere further on: [{ lo, hi, to }] (angles),
 *  sampled every `d` rad across the forward swing. */
export function windows(vines, goal, from, d = 0.01) {
  const out = []; let cur = null;
  for (let th = -AMP + d; th < AMP - d / 2; th += d) {
    const r = simulateRelease(vines, goal, from, th);
    const ok = r.to === 'goal' || (r.to != null && r.to > from.i);
    if (ok && cur && cur.to === r.to) cur.hi = th;
    else if (ok) { cur = { lo: th, hi: th, to: r.to }; out.push(cur); }
    else cur = null;
  }
  return out;
}
/** The widest window from vine `from` (or null). */
export function bestWindow(vines, goal, from) {
  let best = null;
  for (const w of windows(vines, goal, from)) if (!best || w.hi - w.lo > best.hi - best.lo) best = w;
  return best;
}

// ── Levels ──────────────────────────────────────────────────
/** The difficulty curve. win = the smallest release window (rad) generation accepts. */
export function levelSpec(level, bonus = false) {
  if (bonus) return { count: 40, gapMin: 150, gapMax: 190, lenMin: 230, lenMax: 290, win: 0.6, fruit: 3 };
  return {
    count: Math.min(14, 3 + Math.ceil(level * 0.6)),           // 4 vines on level 1 … 14 from level 18
    gapMin: 150 + Math.min(80, level * 6),
    gapMax: 185 + Math.min(120, level * 8),
    lenMin: Math.max(150, 250 - level * 6),
    lenMax: Math.max(200, 310 - level * 6),
    win: Math.max(0.2, 1.0 - level * 0.045),
    fruit: 1,
  };
}

/** Build a level: vines (left to right), the treehouse deck and the fruit. rng = the engine's seeded one. */
export function makeLevel(level, rng, bonus = false) {
  const sp = levelSpec(level, bonus);
  const vines = [];
  let x = 170;
  for (let i = 0; i < sp.count; i++) {
    if (i === 0) { vines.push({ x, y: CANOPY + rng.range(-4, 12), L: rng.range(sp.lenMin, sp.lenMax), i }); continue; }
    const prev = vines[i - 1];
    let best = null;                                           // the candidate with the widest window to it
    for (let tries = 0; tries < 40; tries++) {
      const cand = { x: prev.x + rng.range(sp.gapMin, sp.gapMax), y: CANOPY + rng.range(-4, 12), L: rng.range(sp.lenMin, sp.lenMax), i };
      const w = bestWindow([prev, cand], null, prev), size = w && w.to === i ? w.hi - w.lo : 0;
      if (!best || size > best.size) best = { v: cand, size };
      if (size >= sp.win) break;
    }
    const v = best.v;
    vines.push(v);
  }
  // the treehouse: a deck a little way past the last vine
  const last = vines[vines.length - 1];
  let goal = null, gsize = -1;
  for (let tries = 0; tries < 40; tries++) {
    const cand = { x0: last.x + rng.range(sp.gapMin, sp.gapMax) * 0.75, y: rng.range(360, 470) };
    cand.x1 = cand.x0 + DECK_W;
    const w = bestWindow([last], cand, last), size = w && w.to === 'goal' ? w.hi - w.lo : 0;
    if (size > gsize) { goal = cand; gsize = size; }
    if (size >= sp.win) break;
  }
  // fruit on the good lines between vines (and a little off them), never below the swing
  const fruit = [];
  for (let i = 0; i < vines.length; i++) {
    const w = bestWindow(vines, i === vines.length - 1 ? goal : null, vines[i]);
    if (!w) continue;
    for (let k = 0; k < sp.fruit; k++) {
      const path = [];
      simulateRelease(vines, i === vines.length - 1 ? goal : null, vines[i], rng.range(w.lo, w.hi), { path });
      if (path.length < 3) continue;
      const p = path[Math.floor(path.length * rng.range(0.3, 0.7))];
      if (rng.chance(0.75)) fruit.push({ x: p.x, y: p.y + rng.range(-14, 14), got: false });
    }
  }
  return { vines, goal, fruit };
}

/** Can the treehouse be reached from the first vine? Returns the vine indices of a route, or null. */
export function route(vines, goal) {
  const path = [0];
  let i = 0;
  while (true) {
    const last = i === vines.length - 1;
    const ws = windows(vines, last ? goal : null, vines[i]);
    if (!ws.length) return null;
    const best = ws.reduce((a, b) => (b.hi - b.lo > a.hi - a.lo ? b : a));
    if (best.to === 'goal') return path;
    // prefer going one vine on (it is what generation made sure of)
    const next = ws.find((w) => w.to === i + 1) || best;
    if (next.to === 'goal') return path;
    i = next.to; path.push(i);
  }
}
