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
export const GRAB = 15;              // px either side of a vine that a held hand catches it (from level 8; more before)
/** Reach either side of a vine: generous on the first levels, GRAB from level 8. */
export const grabFor = (level) => Math.max(GRAB, 36 - level * 3);
export const MIN_GRIP = 40;          // can't catch a vine closer to the branch than this
export const BODY = 11;              // the gibbon's radius
export const AMP = 1.15;             // the height (rad) every swing pumps up to
export const PUMP = 0.22;            // pump strength (share of g/r)
// THE PLAYER'S PUMP (the signature, 14 Dec 2026): a kick in time, as the gibbon swings through the
// bottom, raises its swing above AMP (o.extra rad, up to EXTRA_MAX) for bigger arcs and longer flings.
// Never needed: every level is drawn and checked for the AMP swing, which the gibbon keeps by itself.
export const PUMP_WIN = 0.38;        // rad either side of straight down that a kick counts in
export const PUMP_ADD = 0.12;        // rad a good kick adds to the swing
export const EXTRA_MAX = 0.42;       // rad: the most the swing can be pumped above AMP
export const PUMP_DECAY = 0.04;      // rad/s the extra swing fades by when you stop pumping
export const SLIDE = 520;            // px/s sliding down a vine to its knot
export const REGRAB = 0.25;          // s after letting go before the same vine can be caught again
export const MAX_FLIGHT = 3;         // s in the air at most (a safety net; the river comes first)
export const DECK_W = 150;           // treehouse deck width
export const MIN_PRESS = 0.12;       // s: the least time a flight must leave to press in (after any thorns)
export const SNAP_T = 3.6;           // s a snapping vine holds after it is caught
export const FAIR_WIN = 0.2;          // rad: generation never settles for a narrower release window than this
export const SNAP_ROOM = 0.2;         // s: the least time a snapping vine must give to let go well, however it was reached
export const ROUTE_FROM = 3;          // from level 3: low vines between some pairs (the low road, see makeLevel)
export const THORN_FROM = 4, CROC_FROM = 6, SNAP_FROM = 7, WIND_FROM = 11, BIRD_FROM = 12, SWAY_FROM = 14;
export const CROC_W = 34;            // px either side of a crocodile that its leap reaches
export const BIRD_R = 24;            // px: a circling bird's reach (its loop plus its wings)
export const SWAY_A = 26;            // px a swaying vine's end moves either side
export const SWAY_W = 1.4;           // rad/s: how fast it sways
/** The wind on a level (px/s² sideways, + = behind you), felt only in the air. */
export const windFor = (level) => Math.min(230, 90 + (level - WIND_FROM) * 14);

// ── Swinging ────────────────────────────────────────────────
/** Highest swing energy on a rope of length r (the AMP swing). */
export const energyMax = (r) => G * r * (1 - Math.cos(AMP));

/** One step on a vine. o = { vine, r, th, om } (th from straight down, + to the right). */
export function stepSwing(o, dt = STEP) {
  if (o.r < o.vine.L) {                                       // slide down to the knot, keeping the swing's momentum
    const r0 = o.r; o.r = Math.min(o.vine.L, o.r + SLIDE * dt); o.om *= (r0 / o.r) ** 2;
  }
  const r = o.r, k = G / r;
  if (o.extra) o.extra = Math.max(0, o.extra - PUMP_DECAY * dt);
  const E = 0.5 * r * r * o.om * o.om + G * r * (1 - Math.cos(o.th)), Em = G * r * (1 - Math.cos(AMP + (o.extra || 0)));
  const dir = o.om > 1e-6 ? 1 : o.om < -1e-6 ? -1 : (o.th > 0 ? -1 : 1);
  let acc = -k * Math.sin(o.th);
  if (E < Em) acc += dir * PUMP * k;                          // pump up
  else if (E > Em * 1.02) acc -= dir * 0.12 * k;              // came in fast: settle back to the AMP swing
  o.om += acc * dt; o.th += o.om * dt;
}
/** A kick: 'good' when the gibbon is swinging through the bottom (once each way: another kick on the
 *  same pass is 'again', which does nothing), else 'miss', which loses a little of the extra swing. */
export function pumpKick(o) {
  const dir = o.om > 0 ? 1 : -1;
  if (o.r < o.vine.L || Math.abs(o.th) > PUMP_WIN || Math.abs(o.om) < 0.5) { o.extra = Math.max(0, (o.extra || 0) - PUMP_ADD / 2); return 'miss'; }
  if (o.kickDir === dir) return 'again';
  o.kickDir = dir;
  o.extra = Math.min(EXTRA_MAX, (o.extra || 0) + PUMP_ADD);
  return 'good';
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
export function stepFlight(f, dt = STEP, wind = 0) { f.vx += wind * dt; f.vy += G * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.t += dt; }

/** The vine (or thorny vine) a held hand would catch at the flight's position (or null).
 *  lv = { vines, thorns }. A snapped vine (broken) can't be caught. */
export function catchable(lv, f) {
  for (const list of [lv.vines, lv.lows || [], lv.thorns || []]) for (const v of list) {
    if (v.broken || (v === f.from && f.t < REGRAB)) continue;
    const vx = v.x + swayOff(v, lv.T0 != null ? lv.T0 + f.t : null) * (f.y - v.y) / v.L;
    if (Math.abs(f.x - vx) < (lv.grab || GRAB) && f.y > v.y + MIN_GRIP && f.y < v.y + v.L + 6) return v;
  }
  return null;
}
/** How far a swaying vine's end is off its rest line at time T (s on the level clock; v.off pins it,
 *  for generation's worst cases; without a clock it hangs straight). */
export function swayOff(v, T) {
  if (v.off != null) return v.off;
  return v.sway && T != null ? SWAY_A * Math.sin(SWAY_W * T + v.ph) : 0;
}
/** The lowest a gibbon hanging on (or swinging from) any of `vines` comes within a crocodile's
 *  reach of x: a crocodile must leap no higher than this. */
export function hangLow(vines, x) {
  let y = -Infinity;
  for (const u of vines) {
    const dx = Math.max(0, Math.abs(x - u.x) - CROC_W);
    if (dx < u.L) y = Math.max(y, u.y + Math.sqrt(u.L * u.L - dx * dx) + BODY);
  }
  return y;
}
/** A crocodile or a bird in the flight's way: 'croc' | 'bird' | null. */
export function hazard(lv, f) {
  if (lv.crocs) for (const c of lv.crocs) if (Math.abs(f.x - c.x) < CROC_W && f.y > c.reach) return 'croc';
  if (lv.birds) for (const b of lv.birds) if (Math.hypot(f.x - b.x, f.y - b.y) < BIRD_R + BODY) return 'bird';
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

/** Fly a flight f to the end WITHOUT holding on, noting every stretch of it where a held hand
 *  would catch something: { spans: [{ v, t0, t1 }], end: 'goal' | null, t }. */
export function trace(lv, f, { path = null, fromI = null } = {}) {
  const spans = []; let open = null, after = 0;
  while (f.t < MAX_FLIGHT) {
    const py = f.y;
    stepFlight(f, STEP, lv.wind || 0);
    if (path && (Math.round(f.t / STEP) % 6 === 0)) path.push({ x: f.x, y: f.y, t: f.t });
    if (lv.goal && onDeck(lv.goal, f, py)) { if (open) open.t1 = f.t; return { spans, end: 'goal', t: f.t }; }
    if (lv.goal) hitTree(lv.goal, f);
    if (hazard(lv, f)) { if (open) open.t1 = f.t; return { spans, end: null, t: f.t }; }
    const v = catchable(lv, f);
    if (open && open.v !== v) {
      open.t1 = f.t;
      // given fromI, stop once outcome() has its answer: a vine further on with room to press
      if (fromI != null && !path) {
        if (open.v.thorn || open.v.i <= fromI || open.t1 - after < MIN_PRESS) after = Math.max(after, open.t1);
        else return { spans, end: null, t: f.t };
      }
      open = null;
    }
    if (v && !open) { open = { v, t0: f.t, t1: Infinity }; spans.push(open); }
    if (f.y > RIVER) { if (open) open.t1 = f.t; return { spans, end: null, t: f.t }; }
  }
  if (open) open.t1 = f.t;
  return { spans, end: null, t: f.t };
}

/** What a flight from vine index `fromI` can do, given its trace: the first vine further on that the
 *  player can catch by pressing after every thorny vine (and anything behind) has gone by, with at
 *  least `minPress` s to press in. { to: index | 'goal' | null, h0, h1 }: press in [h0, h1). */
export function outcome(tr, fromI, minPress = MIN_PRESS) {
  let after = 0;
  for (const sp of tr.spans) {
    if (sp.v.thorn || sp.v.i <= fromI) { after = Math.max(after, sp.t1); continue; }
    if (sp.t1 - after >= minPress) return { to: sp.v.i, h0: after, h1: sp.t1, t: Math.max(sp.t0, after) };
    after = Math.max(after, sp.t1);
  }
  if (tr.end === 'goal') return { to: 'goal', h0: Infinity, h1: Infinity, t: tr.t };
  return { to: null };
}
/** The part of a level a flight from vine i can reach (a flight never gets past the vine three
 *  on): the same answers as the whole level, much faster on long ones. */
export function near(lv, i) {
  const n = lv.vines.length, a = Math.max(0, Math.floor(i) - 1), b = Math.min(n, Math.floor(i) + 4);   // a low vine is i = k + 0.5
  if (lv.vines.length <= 5) return lv;
  const x0 = lv.vines[a].x, x1 = b < n ? lv.vines[b - 1].x : Infinity;
  return { vines: lv.vines.slice(a, b), thorns: (lv.thorns || []).filter((t) => t.x >= x0 && t.x <= x1), lows: (lv.lows || []).filter((t) => t.x >= x0 && t.x <= x1), goal: b === n ? lv.goal : null, grab: lv.grab, wind: lv.wind || 0, T0: lv.T0,
    crocs: (lv.crocs || []).filter((c) => c.x >= x0 - 60 && c.x <= x1 + 60), birds: (lv.birds || []).filter((q) => q.x >= x0 - 60 && q.x <= x1 + 60) };
}
/** Where letting go of the swing o right now can get to. */
export const predict = (lv, o) => outcome(trace(near(lv, o.vine.i), release(o), { fromI: o.vine.i }), o.vine.i);

/** Where a settled forward swing on vine `from`, let go at angle th, can get to. */
export function simulateRelease(lv, from, th, opts) {
  return outcome(trace(lv, release(settled(from, th)), { fromI: from.i, ...opts }), from.i);
}

/** The release windows on vine `from` that get somewhere further on: [{ lo, hi, to }] (angles),
 *  sampled every `d` rad across the forward swing. */
export function windows(lv, from, d = 0.02) {
  const out = []; let cur = null;
  lv = near(lv, from.i);
  for (let th = -AMP + d; th < AMP - d / 2; th += d) {
    const r = simulateRelease(lv, from, th);
    const ok = r.to === 'goal' || (r.to != null && r.to > from.i);
    if (ok && cur && cur.to === r.to) cur.hi = th;
    else if (ok) { cur = { lo: th, hi: th, to: r.to }; out.push(cur); }
    else cur = null;
  }
  return out;
}
/** The widest window from vine `from` (or null). */
export function bestWindow(lv, from) {
  let best = null;
  for (const w of windows(lv, from)) if (!best || w.hi - w.lo > best.hi - best.lo) best = w;
  return best;
}

/** A snapping vine: caught after a release from the vine before it at angle th (held from the
 *  earliest safe moment), can the player get on before it snaps? Returns the widest stretch of
 *  time (s) in which letting go gets further on, or 0. */
export function snapRoom(lv, i, th) {
  const prev = lv.vines[i - 1], v = lv.vines[i];
  const f = release(settled(prev, th));
  const o0 = outcome(trace(lv, { ...f }, { fromI: prev.i }), prev.i);
  if (o0.to !== i) return 0;
  // fly again, holding from h0, to the catch
  let o = null;
  while (f.t < MAX_FLIGHT) {
    stepFlight(f, STEP, lv.wind || 0);
    if (f.t >= o0.h0) { const c = catchable(lv, f); if (c === v) { o = grab(v, f); break; } if (c) return 0; }
    if (f.y > RIVER || hazard(lv, f)) return 0;
  }
  if (!o) return 0;
  let best = 0, run = 0;
  const d = 1 / 60;
  for (let t = 0; t < SNAP_T - 0.05; t += d) {
    for (let k = 0; k < 2; k++) stepSwing(o, d / 2);
    const r = predict(lv, o);
    if (r.to === 'goal' || (r.to != null && r.to > i)) { run += d; best = Math.max(best, run); } else run = 0;
  }
  return best;
}

// ── Levels ──────────────────────────────────────────────────
/** The difficulty curve. win = the smallest release window (rad) generation accepts; thorn and snap
 *  = the share of gaps with a thorny vine in the way, and of vines that snap. */
export function levelSpec(level, bonus = false) {
  if (bonus) return { count: 40, gapMin: 150, gapMax: 190, lenMin: 230, lenMax: 290, win: 0.45, fruit: 3, thorn: 0, snap: 0, croc: 0, bird: 0, sway: 0 };
  return {
    count: Math.min(14, 1 + Math.ceil(level * 0.7)),           // 2 vines on level 1, 3 on level 2 … 14 from level 18
    gapMin: 160 + Math.min(100, level * 9),
    gapMax: 195 + Math.min(125, level * 10),
    lenMin: Math.max(150, 250 - level * 6),
    lenMax: Math.max(200, 310 - level * 6),
    win: Math.max(0.2, 1.0 - level * 0.055),
    fruit: 1,
    thorn: level < THORN_FROM ? 0 : Math.min(0.4, 0.25 + (level - THORN_FROM) * 0.02),
    snap: level < SNAP_FROM || level % 5 === 0 ? 0 : Math.min(0.3, 0.12 + (level - SNAP_FROM) * 0.02),   // none on the Monkey King's levels
    croc: level < CROC_FROM ? 0 : Math.min(0.5, 0.25 + (level - CROC_FROM) * 0.03),
    bird: level < BIRD_FROM ? 0 : Math.min(0.35, 0.3 + (level - BIRD_FROM) * 0.01),
    sway: level < SWAY_FROM || level % 5 === 0 ? 0 : 0.35,
    low: level < ROUTE_FROM || level % 5 === 0 ? 0 : Math.min(0.7, 0.45 + (level - ROUTE_FROM) * 0.02),   // none on the Monkey King's levels
  };
}

const size = (w, to) => (w && w.to === to ? w.hi - w.lo : 0);

/** Build a level: vines (left to right), thorny vines, the treehouse deck and the fruit.
 *  rng = the engine's seeded one. */
export function makeLevel(level, rng, bonus = false) {
  const sp = levelSpec(level, bonus), grab = bonus ? 24 : grabFor(level);
  const vines = [], thorns = [];
  // wind from level 10: a headwind on two levels in three, a tailwind on the rest
  const wind = bonus || level < WIND_FROM ? 0 : windFor(level) * (rng.chance(0.65) ? -1 : 1);
  const crocs = [], birds = [];
  let x = 170;
  for (let i = 0; i < sp.count; i++) {
    if (i === 0) { vines.push({ x, y: CANOPY + rng.range(-4, 12), L: rng.range(sp.lenMin, sp.lenMax), i }); continue; }
    const prev = vines[i - 1];
    let best = null;                                           // the candidate with the widest window to it
    for (let tries = 0; tries < 40; tries++) {
      const cand = { x: prev.x + rng.range(sp.gapMin, sp.gapMax), y: CANOPY + rng.range(-4, 12), L: rng.range(sp.lenMin, sp.lenMax), i };
      const w = size(bestWindow({ vines: [prev, cand], grab, wind }, prev), i);
      if (!best || w > best.w) best = { v: cand, w };
      if (w >= sp.win) break;
    }
    // nothing fair among them (a run of far-apart draws): bring the vine in closer until there is
    for (let k = 1; best.w < FAIR_WIN && k <= 30; k++) {
      const cand = { x: prev.x + sp.gapMin * 0.97 ** k, y: CANOPY + rng.range(-4, 12), L: rng.range(sp.lenMin, sp.lenMax), i };
      const w = size(bestWindow({ vines: [prev, cand], grab, wind }, prev), i);
      if (w > best.w) best = { v: cand, w };
    }
    const v = best.v;
    vines.push(v);
    // a thorny vine hanging across the good line (from level 6): press only once it has gone by
    if (i >= 2 && rng.chance(sp.thorn)) {
      const lv = { vines: [prev, v], grab, wind }, w = bestWindow(lv, prev);
      if (w && w.to === i) {
        const path = [];
        simulateRelease(lv, prev, (w.lo + w.hi) / 2, { path });
        const xt = prev.x + (v.x - prev.x) * rng.range(0.4, 0.6);
        const p = path.find((q) => q.x >= xt);
        const ty = CANOPY + rng.range(-4, 10), tL = p ? p.y - ty + rng.range(30, 80) : 0;
        if (p && tL > MIN_GRIP + 30 && ty + tL < RIVER - 80) {
          const th = { x: xt, y: ty, L: tL, thorn: true, i: -1 };
          if (size(bestWindow({ vines: [prev, v], thorns: [th], grab, wind }, prev), i) >= Math.min(best.w, sp.win) * 0.6) thorns.push(th);
        }
      }
    }
    // a crocodile under the gap (from level 6) or a bird circling in it (from level 12): it takes the
    // low (or the middle) flights, and generation keeps it only where a fair window is left
    const gapLv = () => ({ vines: [prev, v], thorns: thorns.filter((t) => t.x > prev.x && t.x < v.x), crocs: crocs.filter((c) => c.x > prev.x - 60), birds: birds.filter((q) => q.x > prev.x - 60), grab, wind });
    const keepIf = (list, h) => { list.push(h); if (size(bestWindow(gapLv(), prev), i) < Math.max(FAIR_WIN, Math.min(best.w, sp.win) * 0.6)) list.pop(); };
    if (sp.croc && rng.chance(sp.croc)) {
      const w = bestWindow(gapLv(), prev);
      if (w && w.to === i) {
        // under the middle of the gap, leaping high enough to take the lowest share of the good flights
        const cx = (prev.x + v.x) / 2, ys = [];
        for (let th = w.lo; th <= w.hi + 1e-9; th += 0.03) {
          const path = [];
          simulateRelease(gapLv(), prev, th, { path });
          const p = path.find((q) => q.x >= cx);
          if (p) ys.push(p.y);
        }
        ys.sort((a, b) => b - a);
        if (ys.length) {
          // on the first crocodile levels only the lowest flights; more of them as the levels go on
          const share = Math.min(0.5, 0.1 + (level - CROC_FROM) * 0.04);
          const y = ys[Math.min(ys.length - 1, Math.floor(ys.length * rng.range(share * 0.6, share)))];
          // it leaps only at a gibbon in the air (one swinging on a vine is out of its sight)
          if (y > CANOPY + 100 && y < RIVER - 50) keepIf(crocs, { x: cx, reach: y });
        }
      }
    }
    if (sp.bird && rng.chance(sp.bird)) {
      const w = bestWindow(gapLv(), prev);
      if (w && w.to === i) {
        const path = [];
        simulateRelease(gapLv(), prev, rng.range(w.lo, w.hi), { path });
        const p = path[Math.floor(path.length * rng.range(0.3, 0.6))];
        if (p) {
          const q = { x: p.x, y: p.y + rng.range(-20, 20) };
          const clear = [prev, v].every((u) => Math.hypot(q.x - u.x, q.y - u.y) > u.L + BIRD_R + BODY + 8);
          if (clear && q.y > CANOPY + 40 && q.y < RIVER - 60) keepIf(birds, q);
        }
      }
    }
  }
  // the treehouse: a deck a little way past the last vine
  const last = vines[vines.length - 1];
  let goal = null, gsize = -1;
  for (let tries = 0; tries < 40; tries++) {
    const cand = { x0: last.x + rng.range(sp.gapMin, sp.gapMax) * 0.75, y: rng.range(360, 470) };
    cand.x1 = Math.max(cand.x0 + DECK_W, last.x + last.L + 30);   // the big tree stands clear of the last vine's swing, however high it goes
    const w = size(bestWindow({ vines: [last], goal: cand, grab, wind, crocs, birds }, last), 'goal');
    if (w > gsize) { goal = cand; gsize = w; }
    if (w >= sp.win) break;
  }
  for (let k = 1; gsize < FAIR_WIN && k <= 30; k++) {
    const cand = { x0: last.x + sp.gapMin * 0.75 * 0.97 ** k, y: rng.range(360, 470) };
    cand.x1 = Math.max(cand.x0 + DECK_W, last.x + last.L + 30);
    const w = size(bestWindow({ vines: [last], goal: cand, grab, wind, crocs, birds }, last), 'goal');
    if (w > gsize) { goal = cand; gsize = w; }
  }
  const lv = { vines, thorns, goal, grab, wind, crocs, birds };
  // snapping vines (from level 8): never the first or the last two, never two in a row, and only
  // where every way of arriving still leaves a fair moment to let go before it snaps
  for (let i = 2; i < vines.length - 2; i++) {
    if (vines[i - 1].snap || !rng.chance(sp.snap)) continue;
    const w = bestWindow(lv, vines[i - 1]);
    if (!w || w.to !== i) continue;
    vines[i].snap = true;
    const ok = [w.lo, (w.lo + w.hi) / 2, w.hi].every((th) => snapRoom(lv, i, th) >= SNAP_ROOM);
    if (!ok) delete vines[i].snap;
  }
  // swaying vines (from level 14): only where one release works however far it has swung
  for (let i = 1; i < vines.length; i++) {
    const v = vines[i];
    if (!sp.sway || v.snap || !rng.chance(sp.sway)) continue;
    const at = (off) => { v.off = off; const ws = windows(lv, vines[i - 1]).filter((w) => w.to === i); return ws; };
    const a = at(-SWAY_A), b = at(SWAY_A); delete v.off;
    let both = 0;
    for (const x of a) for (const y of b) both = Math.max(both, Math.min(x.hi, y.hi) - Math.max(x.lo, y.lo));
    if (both >= FAIR_WIN * 0.75) { v.sway = true; v.ph = rng.range(0, Math.PI * 2); }
  }
  // THE LOW ROAD (signature, 14 Dec 2026): in some gaps a short vine hangs from a low branch, i = k + 0.5
  // between vines k and k + 1. Flying low catches it (and its golden mango); the high line flies over it to
  // the next vine. Kept only where both roads are fair: from vine k to the low vine, from the low vine on,
  // and the high line from k to k + 1 still open. Never before a snapping or swaying vine.
  const lows = []; lv.lows = lows;
  const golds = [];
  for (let i = 1; i < vines.length; i++) {
    const prev = vines[i - 1], v = vines[i];
    if (!sp.low || v.snap || v.sway || !rng.chance(sp.low)) continue;
    const high0 = size(bestWindow(lv, prev), i);
    for (let tries = 0; tries < 6; tries++) {
      // a little below the two vines' ends: a low branch, a short vine
      const L = rng.range(110, 160), bottom = (prev.y + prev.L + v.y + v.L) / 2 + rng.range(40, 100), y = bottom - L;
      if (bottom > RIVER - 70 || y < CANOPY + 60) continue;
      const low = { x: prev.x + (v.x - prev.x) * rng.range(0.42, 0.6), y, L, i: i - 0.5, low: true };
      lows.push(low);
      const toLow = windows(lv, prev).filter((w) => w.to === low.i).reduce((m, w) => Math.max(m, w.hi - w.lo), 0);
      const on = windows(lv, low).filter((w) => w.to === i || w.to === 'goal').reduce((m, w) => Math.max(m, w.hi - w.lo), 0);
      const high = windows(lv, prev).filter((w) => w.to === i).reduce((m, w) => Math.max(m, w.hi - w.lo), 0);
      if (toLow >= FAIR_WIN * 0.75 && on >= FAIR_WIN && high >= Math.max(FAIR_WIN, Math.min(high0, sp.win) * 0.6)) {
        // a golden mango on the low road's line on
        const w = bestWindow(lv, low), path = [];
        if (w) { simulateRelease(lv, low, (w.lo + w.hi) / 2, { path }); const p = path[Math.floor(path.length * 0.35)]; if (p) golds.push({ x: p.x, y: p.y, got: false, gold: true }); }
        break;
      }
      lows.pop();
    }
  }
  // fruit on the good lines between vines (and a little off them)
  const fruit = [...golds];
  for (let i = 0; i < vines.length; i++) {
    const w = bestWindow(lv, vines[i]);
    if (!w) continue;
    for (let k = 0; k < sp.fruit; k++) {
      const path = [];
      simulateRelease(lv, vines[i], rng.range(w.lo, w.hi), { path });
      if (path.length < 3) continue;
      const p = path[Math.floor(path.length * rng.range(0.3, 0.7))];
      if (rng.chance(0.75)) fruit.push({ x: p.x, y: p.y + rng.range(-14, 14), got: false });
    }
  }
  return { vines, thorns, lows, goal, fruit, grab, wind, crocs, birds };
}
/** A vine by its index: a main vine (whole numbers) or a low vine (k + 0.5). */
export const vineAt = (lv, i) => (Number.isInteger(i) ? lv.vines[i] : (lv.lows || []).find((l) => l.i === i));

/** Can the treehouse be reached from the first vine? Returns the vine indices of a route, or null. */
export function route(lv) {
  const path = [0];
  let i = 0;
  while (true) {
    const ws = windows(lv, vineAt(lv, i));
    if (!ws.length) return null;
    if (ws.some((w) => w.to === 'goal')) return path;
    const next = ws.find((w) => w.to === Math.floor(i) + 1) || ws.reduce((a, b) => (b.hi - b.lo > a.hi - a.lo ? b : a));
    i = next.to; path.push(i);
  }
}
