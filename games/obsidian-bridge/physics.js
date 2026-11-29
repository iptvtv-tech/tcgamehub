// ─────────────────────────────────────────────────────────────
//  OBSIDIAN BRIDGE — the rules (pure: no drawing, no sound, no engine). Shared by game.js, the
//  level checker (check.mjs), the game test (test.mjs) and the benchmark bot (bench.mjs).
//
//  The world is side-on, in metres: x across (0 = the left edge of the picture), y DOWN (0 = the
//  top), so it maps straight onto the screen. Every level is a chasm between two basalt cliffs
//  (and sometimes rock pillars) over a lake of lava. Joints sit on a 1 m grid.
//
//  BUILDING (a Design): a beam joins two grid points at most MAX_LEN apart. It must start at a
//  joint you already have or at one of the level's anchors (red, fixed to the rock); its far end
//  makes a new joint. Never inside the rock. Each beam costs its material's price per metre, and
//  the level's budget is the limit.
//
//  GO (a BridgeSim): position-based physics at a fixed step (8 substeps of every 1/120 s engine
//  step, the same in the browser and in Node). Every beam is a stiff spring between its joints,
//  carrying its own weight; the force in it is measured every step, and past its material's
//  strength it SNAPS. ICE (section 2) melts in the lava's heat: the nearer the lava, the faster it
//  loses its strength, from the moment you press GO; up high it never melts. ROPE only pulls: pushed,
//  it goes slack. First the bridge takes its own weight (gravity comes on over SETTLE s), then
//  the Iceman's cart sets off from the left cliff: two wheels on an axle, driven at CART_V, riding
//  on the cliffs and on ROAD beams only (struts stand behind the road). The cart is across when its
//  back wheel passes the flag; a wheel in the lava, or a cart that gets no further for STUCK_T s,
//  is a failed crossing (a life).
//
//  HEAVY LOADS (section 3): a level can send a cart loaded with ice blocks (heavier), and a second
//  cart (a wagon of ice blocks) close behind; every cart has to get across.
// ─────────────────────────────────────────────────────────────

export const MAX_LEN = 2.25;          // the longest beam (m): a 2 × 1 diagonal, never a 2 × 2
export const GRAV = 10;               // m/s²
export const SUB = 8;                 // physics substeps per engine step
export const SETTLE = 0.6;            // seconds over which the bridge takes its weight …
export const CART_GO = 1.0;           // … and the cart sets off after this
export const CART_V = 3;              // the cart's driving speed (m/s) …
export const CART_A = 7;              // … and how hard its motor pulls (m/s²): it climbs a 2-in-4 slope
export const WHEEL_R = 0.32;          // wheel radius (m)
export const AXLE = 1.3;              // between the wheels (m)
export const STUCK_T = 4;             // no further for this long: stuck
export const CROSS_T = 40;            // and no crossing takes longer than this
export const GAP = 2 * 0.32 + 0.05;   // the closest one cart's front wheel comes to the back wheel of the cart in front (m)
export const PARK = 2.2;              // a cart that is across drives on this far past the flag, then stops
export const SNAP_SHOW = 1.2;         // a snapped beam's pieces fall for this long (for the eye)
export const DAMP = 0.25;             // each substep, this share of the stretching speed along every beam dies away
export const HEAT = 4;                // ice melts within this many metres of the lava …
export const MELT = 0.45;             // … right on the lava losing this share of its strength a second (less, the higher it is)

/** The materials. cost per metre; mass per metre (kg); strength (N, the force that snaps it);
 *  stiffness EA (N: a 1 m beam stretches 1 mm under EA/1000). road: the cart rides on it.
 *  pull: rope (tension only). */
export const MATS = {
  road: { id: 'road', name: 'ROAD', cost: 100, mass: 60, strength: 21000, ea: 2.4e6, road: true },
  beam: { id: 'beam', name: 'BEAM', cost: 60, mass: 35, strength: 21000, ea: 2.4e6 },
  ice: { id: 'ice', name: 'ICE', cost: 25, mass: 14, strength: 17000, ea: 1.8e6, melts: true },
  rope: { id: 'rope', name: 'ROPE', cost: 20, mass: 4, strength: 15000, ea: 1.2e6, pull: true, max: 4.5 },
};
export const MAT_ORDER = ['road', 'beam', 'ice', 'rope'];
/** The longest a beam of this material can be. */
export const maxLen = (mat) => MATS[mat].max ?? MAX_LEN;
/** How fast ice at height y melts (share of its strength a second): 0 at HEAT above the lava or higher. */
export const meltRate = (L, y) => { const d = L.lava - y; return d >= HEAT ? 0 : MELT * (1 - Math.max(0, d) / HEAT); };

const key = (x, y) => `${x},${y}`;
export const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const beamCost = (a, b, mat) => Math.round(MATS[mat].cost * len(a, b));

// ── The rock ──────────────────────────────────────────────────
/** Is the point (x, y) inside a polygon [[x,y]…]? */
function inPoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** Strictly inside the rock (a point on its surface is not). */
export function inRock(L, x, y) {
  for (const poly of L.rock) {
    if (!inPoly(poly, x, y)) continue;
    // on an edge counts as outside
    let edge = false;
    for (let i = 0, j = poly.length - 1; i < poly.length && !edge; j = i++) if (segDist(poly[j], poly[i], [x, y]) < 1e-6) edge = true;
    if (!edge) return true;
  }
  return false;
}
function segDist(a, b, p) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
}
/** The rock's surface as segments (the cart rolls on these). */
export function rockSegments(L) {
  const out = [];
  for (const poly of L.rock) for (let i = 0; i < poly.length; i++) out.push([poly[i], poly[(i + 1) % poly.length]]);
  return out;
}

// ── A design: the beams the player has laid ───────────────────
export class Design {
  constructor(L) { this.L = L; this.beams = []; }
  clone() { const d = new Design(this.L); d.beams = this.beams.map((b) => ({ a: [...b.a], b: [...b.b], mat: b.mat })); return d; }
  cost() { return this.beams.reduce((s, b) => s + beamCost(b.a, b.b, b.mat), 0); }
  left() { return this.L.budget - this.cost(); }
  isAnchor(p) { return this.L.anchors.some((q) => q[0] === p[0] && q[1] === p[1]); }
  /** Is there a joint (or an anchor) at grid point p? */
  hasJoint(p) { return this.isAnchor(p) || this.beams.some((b) => (b.a[0] === p[0] && b.a[1] === p[1]) || (b.b[0] === p[0] && b.b[1] === p[1])); }
  find(a, b) { return this.beams.findIndex((q) => (same(q.a, a) && same(q.b, b)) || (same(q.a, b) && same(q.b, a))); }
  /** Can a beam of `mat` go from a to b? { ok, why } */
  check(a, b, mat) {
    const L = this.L;
    if (!L.mats.includes(mat)) return { ok: false, why: 'not on this level' };
    if (!Number.isInteger(a[0]) || !Number.isInteger(a[1]) || !Number.isInteger(b[0]) || !Number.isInteger(b[1])) return { ok: false, why: 'off the grid' };
    if (same(a, b)) return { ok: false, why: 'too short' };
    for (const p of [a, b]) if (p[0] < 0 || p[0] > L.w || p[1] < 0 || p[1] > L.lava) return { ok: false, why: 'out of reach' };
    if (len(a, b) > maxLen(mat) + 1e-9) return { ok: false, why: 'too long' };
    if (!this.hasJoint(a) && !this.hasJoint(b)) return { ok: false, why: 'start from a joint' };
    for (const p of [a, b]) if (inRock(L, p[0], p[1])) return { ok: false, why: 'in the rock' };
    for (let k = 1; k < 8; k++) { const t = k / 8; if (inRock(L, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return { ok: false, why: 'through the rock' }; }
    const i = this.find(a, b), was = i >= 0 ? beamCost(this.beams[i].a, this.beams[i].b, this.beams[i].mat) : 0;
    if (i >= 0 && this.beams[i].mat === mat) return { ok: false, why: 'already there' };
    if (this.cost() - was + beamCost(a, b, mat) > L.budget) return { ok: false, why: 'over budget' };
    return { ok: true, replace: i };
  }
  /** Lay a beam (or change the material of the one already there). Returns true if it went in. */
  place(a, b, mat) {
    const c = this.check(a, b, mat);
    if (!c.ok) return false;
    if (c.replace >= 0) this.beams.splice(c.replace, 1);
    this.beams.push({ a: [...a], b: [...b], mat });
    return true;
  }
  remove(i) { if (i >= 0 && i < this.beams.length) this.beams.splice(i, 1); }
  /** The beam nearest to point p (within `reach` m), or −1. */
  nearest(p, reach = 0.4) {
    let best = -1, bd = reach;
    this.beams.forEach((q, i) => { const d = segDist(q.a, q.b, p); if (d < bd) { bd = d; best = i; } });
    return best;
  }
}
const same = (p, q) => p[0] === q[0] && p[1] === q[1];

// ── The crossing ──────────────────────────────────────────────
export class BridgeSim {
  /** massScale: every cart this much heavier (the checker's margin). */
  constructor(L, design, { massScale = 1 } = {}) {
    this.L = L; this.t = 0; this.state = 'settle'; this.events = [];
    // joints: the anchors first, then every beam end
    const idx = new Map(); this.joints = [];
    const joint = (p) => {
      const k = key(p[0], p[1]);
      if (!idx.has(k)) { const anchor = design.isAnchor(p); idx.set(k, this.joints.length); this.joints.push({ x: p[0], y: p[1], px: p[0], py: p[1], m: anchor ? 0 : 4, w: 0, anchor }); }
      return idx.get(k);
    };
    for (const a of L.anchors) joint(a);
    this.beams = design.beams.map((b) => {
      const M = MATS[b.mat], i = joint(b.a), j = joint(b.b), l = len(b.a, b.b);
      return { i, j, l, mat: b.mat, M, k: M.ea / l, force: 0, strain: 0, broken: false, brokeAt: 0, melt: 0, slack: false };
    });
    for (const b of this.beams) { const m = b.M.mass * b.l / 2; this.joints[b.i].m += m; this.joints[b.j].m += m; }
    for (const q of this.joints) q.w = q.anchor ? 0 : 1 / q.m;
    this.rock = rockSegments(L);
    // the carts: two wheels each on the left cliff, the first one's back wheel at x = startX, any others
    // behind it (each sets off `delay` s after the first)
    const y0 = L.startY - WHEEL_R;
    this.carts = cartsOf(L).map((c) => {
      const mass = c.mass * massScale, x0 = c.x;
      const wheel = (x) => ({ x, y: y0, px: x, py: y0, m: mass / 2, w: 2 / mass, touch: false, nx: 0, ny: -1 });
      return { wheels: [wheel(x0), wheel(x0 + AXLE)], best: x0, bestT: 0, mass, tilt: 0, go: CART_GO + c.delay, load: c.load, driver: c.driver };
    });
    this.cart = this.carts[0];
    this.debris = [];
    this.maxStrain = 0;
  }
  /** One engine step: returns what happened ('snap', 'go', 'across', 'splash', 'stuck', 'timeout'). */
  step(dt) {
    const ev = [];
    if (this.state === 'across') return ev;
    this.t += dt;
    const h = dt / SUB, g = GRAV * Math.min(1, this.t / SETTLE);
    if (this.state === 'fail') { for (let s = 0; s < SUB; s++) this.substep(h, g, false, ev); return ev; }   // (it all goes on falling, for the eye)
    const driving = this.t >= CART_GO;
    if (driving && this.state === 'settle') { this.state = 'cross'; ev.push({ type: 'go' }); }
    for (let s = 0; s < SUB; s++) this.substep(h, g, driving, ev);
    // ice melts in the heat (from the middle of the beam's height)
    for (const b of this.beams) {
      if (b.broken || !b.M.melts) continue;
      const r = meltRate(this.L, (this.joints[b.i].y + this.joints[b.j].y) / 2);
      if (r > 0) { b.melt = Math.min(1, b.melt + r * dt); if (b.melt >= 1) { b.broken = true; b.brokeAt = this.t; ev.push({ type: 'snap', b, melted: true, x: (this.joints[b.i].x + this.joints[b.j].x) / 2, y: (this.joints[b.i].y + this.joints[b.j].y) / 2 }); } }
    }
    // the forces, and the beams that snap
    for (const b of this.beams) {
      if (b.broken) continue;
      const k = b.M.strength * (1 - b.melt);
      b.strain = Math.abs(b.force) / k;
      if (b.strain > this.maxStrain) this.maxStrain = b.strain;
      if (b.strain > 1 && this.t > 0.05) { b.broken = true; b.brokeAt = this.t; ev.push({ type: 'snap', b, x: (this.joints[b.i].x + this.joints[b.j].x) / 2, y: (this.joints[b.i].y + this.joints[b.j].y) / 2 }); }
    }
    // the carts: across, in the lava, or stuck
    for (const c of this.carts) { const [w0, w1] = c.wheels; c.tilt = Math.atan2(w1.y - w0.y, w1.x - w0.x); }
    if (this.state === 'cross') {
      if (this.carts.every((c) => Math.min(c.wheels[0].x, c.wheels[1].x) > this.L.flagX)) { this.state = 'across'; ev.push({ type: 'across' }); return ev; }
      for (const c of this.carts) {
        const [w0, w1] = c.wheels;
        if (Math.max(w0.y, w1.y) > this.L.lava - WHEEL_R * 0.3) { this.state = 'fail'; ev.push({ type: 'splash', x: (w0.x + w1.x) / 2 }); return ev; }
        const ahead = Math.max(w0.x, w1.x);
        if (ahead > c.best + 0.1) { c.best = ahead; c.bestT = this.t; }
        if (Math.min(w0.x, w1.x) <= this.L.flagX && this.t - Math.max(c.bestT, c.go) > STUCK_T) { this.state = 'fail'; ev.push({ type: 'stuck' }); return ev; }
      }
      if (this.t > CROSS_T) { this.state = 'fail'; ev.push({ type: 'timeout' }); return ev; }
    }
    for (const d of this.debris) { d.vy += GRAV * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt; d.t += dt; }
    this.debris = this.debris.filter((d) => d.t < SNAP_SHOW && d.y < this.L.lava + 1);
    return ev;
  }
  substep(h, g, driving, ev) {
    const J = this.joints;
    // move: gravity, then a little air drag
    for (const q of J) {
      if (q.anchor) continue;
      const vx = (q.x - q.px) * 0.9995, vy = (q.y - q.py) * 0.9995;
      q.px = q.x; q.py = q.y; q.x += vx; q.y += vy + g * h * h;
    }
    for (const c of this.carts) for (const w of c.wheels) {
      const vx = (w.x - w.px), vy = (w.y - w.py);
      w.px = w.x; w.py = w.y; w.x += vx; w.y += vy + g * h * h;
    }
    // the beams (XPBD: compliance 1/k)
    for (const b of this.beams) {
      if (b.broken) { b.force = 0; continue; }
      const p = J[b.i], q = J[b.j], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-9;
      const C = d - b.l, W = p.w + q.w, at = 1 / (b.k * h * h);
      b.slack = !!b.M.pull && C < 0;
      if (b.slack) { b.force = 0; continue; }                // a rope goes slack
      const dl = -C / (W + at), nx = dx / d, ny = dy / d;
      p.x -= nx * dl * p.w; p.y -= ny * dl * p.w; q.x += nx * dl * q.w; q.y += ny * dl * q.w;
      b.force = -dl / (h * h);                                  // + pulling (tension), − pushing
      // damping: take some of the speed along the beam away (the bridge rings down, it does not shake)
      if (W > 0) {
        const rel = ((q.x - q.px) - (p.x - p.px)) * nx + ((q.y - q.py) - (p.y - p.py)) * ny, k = rel * DAMP / W;
        p.px -= nx * k * p.w; p.py -= ny * k * p.w; q.px += nx * k * q.w; q.py += ny * k * q.w;
      }
    }
    for (const c of this.carts) {
      // the axle, then the wheels on the rock and on the road
      const [w0, w1] = c.wheels;
      {
        const dx = w1.x - w0.x, dy = w1.y - w0.y, d = Math.hypot(dx, dy) || 1e-9, C = d - AXLE, k = C / (w0.w + w1.w) / d;
        w0.x += dx * k * w0.w; w0.y += dy * k * w0.w; w1.x -= dx * k * w1.w; w1.y -= dy * k * w1.w;
      }
      for (const w of c.wheels) {
        w.touch = false;
        for (const [a, b] of this.rock) this.contact(w, a[0], a[1], b[0], b[1], null, null);
        for (const b of this.beams) if (!b.broken && b.M.road) this.contact(w, J[b.i].x, J[b.i].y, J[b.j].x, J[b.j].y, J[b.i], J[b.j]);
      }
      // the motor: along the road the wheel touches, towards CART_V (until it is well past the flag)
      if (driving && this.t >= c.go) this.motor(c, h, Math.min(w0.x, w1.x) > this.L.flagX + PARK ? 0 : CART_V);
    }
    // a cart never runs into the one in front: it is held back, and slowed to its speed
    for (let k = 1; k < this.carts.length; k++) {
      const p = this.carts[k - 1], back = p.wheels[0].x < p.wheels[1].x ? p.wheels[0] : p.wheels[1], c = this.carts[k];
      const over = Math.max(c.wheels[0].x, c.wheels[1].x) - (back.x - GAP);
      if (over > 0) {
        const vf = back.x - back.px;
        for (const w of c.wheels) { w.x -= over; w.px -= over; if (w.x - w.px > vf) w.px = w.x - vf; }
      }
    }
  }
  motor(c, h, target) {
    for (const w of c.wheels) {
      if (!w.touch) continue;
      let tx = -w.ny, ty = w.nx; if (tx < 0) { tx = -tx; ty = -ty; }
      const vx = (w.x - w.px) / h, vy = (w.y - w.py) / h, vt = vx * tx + vy * ty;
      const dv = Math.max(-CART_A * h, Math.min(CART_A * h, target - vt));
      w.px -= tx * dv * h; w.py -= ty * dv * h;
    }
  }
  /** Push a wheel out of a segment a–b (the joints p, q at its ends take their share; null: the rock). */
  contact(w, ax, ay, bx, by, p, q) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    if (!l2) return;
    const t = Math.max(0, Math.min(1, ((w.x - ax) * dx + (w.y - ay) * dy) / l2));
    const cx = ax + t * dx, cy = ay + t * dy, ex = w.x - cx, ey = w.y - cy, d = Math.hypot(ex, ey);
    if (d >= WHEEL_R || d < 1e-9) return;
    const nx = ex / d, ny = ey / d, pen = WHEEL_R - d;
    const wp = p ? p.w * (1 - t) * (1 - t) : 0, wq = q ? q.w * t * t : 0, W = w.w + wp + wq, k = pen / W;
    w.x += nx * k * w.w; w.y += ny * k * w.w;
    if (p) { p.x -= nx * k * p.w * (1 - t); p.y -= ny * k * p.w * (1 - t); }
    if (q) { q.x -= nx * k * q.w * t; q.y -= ny * k * q.w * t; }
    if (ny < -0.3) { w.touch = true; w.nx = nx; w.ny = ny; }   // (rolling on top of it)
  }
  /** Where a cart is (the middle of its axle) and how far across they all are (0..1). */
  cartAt(k = 0) { const c = this.carts[k], [a, b] = c.wheels; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, tilt: c.tilt }; }
  progress() {
    const L = this.L, k = (c) => Math.max(0, Math.min(1, (Math.min(c.wheels[0].x, c.wheels[1].x) - L.startX + 2.5) / (L.flagX - L.startX + 2.5)));
    return this.carts.reduce((s, c) => s + k(c), 0) / this.carts.length;
  }
}

/** The carts a level sends: [{ mass, x (the back wheel at the start), delay (s after the first), load, driver }]. */
export function cartsOf(L) {
  const list = L.carts || [{ mass: L.cart.mass }];
  return list.map((c, k) => ({ mass: c.mass, load: !!c.load, driver: k === 0, delay: k === 0 ? 0 : c.delay ?? 1.2, x: L.startX - k * (AXLE + GAP + 0.1) }));
}

/** Run a design to the end: { ok, why, t, snapped, maxStrain }. */
export function cross(L, design, opts = {}) {
  const sim = new BridgeSim(L, design, opts);
  let snapped = 0;
  for (let i = 0; i < (CROSS_T + 2) * 120; i++) {
    for (const e of sim.step(1 / 120)) {
      if (e.type === 'snap') snapped++;
      if (e.type === 'across') return { ok: true, t: sim.t, snapped, maxStrain: sim.maxStrain, sim };
      if (e.type === 'splash' || e.type === 'stuck' || e.type === 'timeout') return { ok: false, why: e.type, t: sim.t, snapped, maxStrain: sim.maxStrain, sim };
    }
  }
  return { ok: false, why: 'never got there', snapped, maxStrain: sim.maxStrain, sim };
}
