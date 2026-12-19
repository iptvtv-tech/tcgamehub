// ─────────────────────────────────────────────────────────────
//  FROST CATAPULT · PHYSICS
//  A small 2D rigid-body world written for this game: boxes and circles, and bodies made of
//  several boxes at once (the ice lumps a snowball welds together). Contacts are solved with
//  sequential impulses, warm-started from the step before (the method of Erin Catto's
//  Box2D Lite, written fresh here). Plain numbers only, no DOM: the game, its tests, its
//  checker and its bots all run the same world, and the same inputs always give the same result.
//
//  Units are world pixels and seconds; y points DOWN (as on the screen), so gravity is +y.
// ─────────────────────────────────────────────────────────────

export const GRAVITY = 980;
const ITER = 10;                 // solver passes per step
const BAUMGARTE = 0.2;           // how much of an overlap is pushed apart per position pass
const POS_ITER = 3, MAX_FIX = 4; // position passes per step; px moved at most per pass
const SLOP = 0.15;                // px of overlap allowed, so resting contacts stay touching
const REST_SPEED = 60;           // px/s: slower impacts don't bounce
const SLEEP_V = 6, SLEEP_T = 0.5;   // an island this still for this long falls asleep
const SLEEP_MOVE = 1.2, SLEEP_TURN = 0.02;          // …having moved less than this (px, radians) meanwhile
const WAKE_V = 24;               // a body moving faster than this wakes what it touches

let nextId = 1;
/** Start numbering bodies again (each level is its own world). */
export function resetIds() { nextId = 1; }
// one number for a pair of shapes (body ids under 2^20, up to 64 shapes a body)
const pairKey = (a, sa, b, sb) => ((a * 1048576 + b) * 64 + sa) * 64 + sb;

const cross = (ax, ay, bx, by) => ax * by - ay * bx;

/** A box shape: half sizes hx, hy, offset (ox, oy) and angle oa in its body's frame. */
export const box = (hx, hy, o = {}) => ({ type: 'box', hx, hy, ox: o.ox || 0, oy: o.oy || 0, oa: o.oa || 0, tag: o.tag ?? null,
  v: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], n: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }],
  minX: 0, minY: 0, maxX: 0, maxY: 0 });
/** A circle shape of radius r, offset (ox, oy) in its body's frame. */
export const circle = (r, o = {}) => ({ type: 'circle', r, ox: o.ox || 0, oy: o.oy || 0, tag: o.tag ?? null, cx: 0, cy: 0,
  minX: 0, minY: 0, maxX: 0, maxY: 0 });

export class Body {
  /** shapes are given in a frame whose origin is at (x, y); the body moves its centre of mass there. */
  constructor({ x, y, a = 0, shapes, density = 1, friction = 0.6, restitution = 0.05, isStatic = false, kind = 'block', data = {} }) {
    this.id = nextId++;
    this.x = x; this.y = y; this.a = a;
    this.vx = 0; this.vy = 0; this.w = 0;
    this.shapes = shapes; this.density = density;
    this.friction = friction; this.restitution = restitution;
    this.static = isStatic; this.kind = kind; this.data = data;
    this.sleep = false; this.stillT = 0;
    this.minX = 0; this.minY = 0; this.maxX = 0; this.maxY = 0;
    this.massFromShapes();
    this.update();
  }
  /** Mass and inertia from the shapes; moves the origin to the centre of mass. */
  massFromShapes() {
    if (this.static) { this.m = 0; this.invM = 0; this.I = 0; this.invI = 0; return; }
    let m = 0, cx = 0, cy = 0;
    const parts = this.shapes.map((s) => {
      const area = s.type === 'box' ? 4 * s.hx * s.hy : Math.PI * s.r * s.r;
      const pm = area * this.density * (s.dens ?? 1);
      m += pm; cx += pm * s.ox; cy += pm * s.oy;
      return pm;
    });
    cx /= m; cy /= m;
    let I = 0;
    this.shapes.forEach((s, i) => {
      s.ox -= cx; s.oy -= cy;
      const pm = parts[i];
      const own = s.type === 'box' ? pm * (4 * s.hx * s.hx + 4 * s.hy * s.hy) / 12 : 0.5 * pm * s.r * s.r;
      I += own + pm * (s.ox * s.ox + s.oy * s.oy);
    });
    // the body's origin was at (x, y): its centre of mass is (cx, cy) away, turned by the angle
    const c = Math.cos(this.a), sn = Math.sin(this.a);
    this.x += c * cx - sn * cy; this.y += sn * cx + c * cy;
    this.m = m; this.invM = 1 / m; this.I = I; this.invI = 1 / I;
  }
  /** World positions of every shape (vertices, normals, bounding boxes). */
  update() {
    const c = Math.cos(this.a), s = Math.sin(this.a);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const sh of this.shapes) {
      const wx = this.x + c * sh.ox - s * sh.oy, wy = this.y + s * sh.ox + c * sh.oy;
      if (sh.type === 'circle') {
        sh.cx = wx; sh.cy = wy;
        sh.minX = wx - sh.r; sh.maxX = wx + sh.r; sh.minY = wy - sh.r; sh.maxY = wy + sh.r;
      } else {
        const ang = this.a + sh.oa, ca = Math.cos(ang), sa = Math.sin(ang);
        const ex = [sh.hx, -sh.hx, -sh.hx, sh.hx], ey = [sh.hy, sh.hy, -sh.hy, -sh.hy];
        // counter-clockwise in y-down coordinates: v0 (+,+) v1 (-,+) v2 (-,-) v3 (+,-)
        sh.minX = sh.minY = Infinity; sh.maxX = sh.maxY = -Infinity;
        for (let i = 0; i < 4; i++) {
          const vx = wx + ca * ex[i] - sa * ey[i], vy = wy + sa * ex[i] + ca * ey[i];
          sh.v[i].x = vx; sh.v[i].y = vy;
          if (vx < sh.minX) sh.minX = vx; if (vx > sh.maxX) sh.maxX = vx;
          if (vy < sh.minY) sh.minY = vy; if (vy > sh.maxY) sh.maxY = vy;
        }
        for (let i = 0; i < 4; i++) {
          const a = sh.v[i], b = sh.v[(i + 1) & 3];
          const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
          // outward normal of edge a→b
          sh.n[i].x = dy / l; sh.n[i].y = -dx / l;
        }
        // make sure normals point outward whatever the winding came out as
        const mx = (sh.v[0].x + sh.v[2].x) / 2, my = (sh.v[0].y + sh.v[2].y) / 2;
        if ((sh.v[0].x - mx) * sh.n[0].x + (sh.v[0].y - my) * sh.n[0].y < 0) for (const n of sh.n) { n.x = -n.x; n.y = -n.y; }
      }
      if (sh.minX < minX) minX = sh.minX; if (sh.minY < minY) minY = sh.minY;
      if (sh.maxX > maxX) maxX = sh.maxX; if (sh.maxY > maxY) maxY = sh.maxY;
    }
    this.minX = minX; this.minY = minY; this.maxX = maxX; this.maxY = maxY;
  }
  speed() { return Math.hypot(this.vx, this.vy); }
  /** A copy (same id) for trying things out in a cloned world. */
  clone() {
    const b = Object.create(Body.prototype);
    Object.assign(b, this);
    b.shapes = this.shapes.map((s) => (s.type === 'box'
      ? { ...s, v: s.v.map((q) => ({ ...q })), n: s.n.map((q) => ({ ...q })) }
      : { ...s }));
    b.data = { ...this.data };
    return b;
  }
  /** World point → this body's frame. */
  toLocal(px, py) { const c = Math.cos(this.a), s = Math.sin(this.a), dx = px - this.x, dy = py - this.y; return { x: c * dx + s * dy, y: -s * dx + c * dy }; }
  wake() { if (this.static) return; this.sleep = false; this.stillT = 0; }
}

// ── Collision: one manifold per pair of shapes. Normal points from shape A into shape B. ──
function polyPoly(A, B) {
  const sa = maxSep(A, B), sb = maxSep(B, A);
  if (sa.sep > 0 || sb.sep > 0) return null;
  let ref = A, inc = B, ei = sa.edge, flip = false;
  if (sb.sep > sa.sep + 0.1) { ref = B; inc = A; ei = sb.edge; flip = true; }
  const n = ref.n[ei];
  // incident edge: the edge of inc whose normal is most against n
  let best = 0, bd = Infinity;
  for (let i = 0; i < 4; i++) { const d = inc.n[i].x * n.x + inc.n[i].y * n.y; if (d < bd) { bd = d; best = i; } }
  let p1 = { x: inc.v[best].x, y: inc.v[best].y, id: best }, p2 = { x: inc.v[(best + 1) & 3].x, y: inc.v[(best + 1) & 3].y, id: (best + 1) & 3 };
  const r1 = ref.v[ei], r2 = ref.v[(ei + 1) & 3];
  const tx = r2.x - r1.x, ty = r2.y - r1.y, tl = Math.hypot(tx, ty) || 1, ux = tx / tl, uy = ty / tl;
  // clip against the two side planes of the reference edge
  let pts = clip([p1, p2], -ux, -uy, -(ux * r1.x + uy * r1.y));
  if (pts.length < 2) return null;
  pts = clip(pts, ux, uy, ux * r2.x + uy * r2.y);
  if (pts.length < 2) return null;
  const front = n.x * r1.x + n.y * r1.y;
  const out = [];
  for (const p of pts) {
    const sep = n.x * p.x + n.y * p.y - front;
    if (sep <= 0.5) out.push({ x: p.x - n.x * sep * 0.5, y: p.y - n.y * sep * 0.5, sep, id: (flip ? 100 : 0) + ei * 10 + p.id });
  }
  if (!out.length) return null;
  return flip ? { nx: -n.x, ny: -n.y, pts: out } : { nx: n.x, ny: n.y, pts: out };
}
function maxSep(A, B) {
  let best = -Infinity, edge = 0;
  for (let i = 0; i < 4; i++) {
    const n = A.n[i], v = A.v[i];
    let m = Infinity;
    for (let j = 0; j < 4; j++) { const d = n.x * (B.v[j].x - v.x) + n.y * (B.v[j].y - v.y); if (d < m) m = d; }
    if (m > best) { best = m; edge = i; }
  }
  return { sep: best, edge };
}
// keep the part of segment [a, b] where nx*x + ny*y <= off
function clip(seg, nx, ny, off) {
  const [a, b] = seg, da = nx * a.x + ny * a.y - off, db = nx * b.x + ny * b.y - off;
  const out = [];
  if (da <= 0) out.push(a);
  if (db <= 0) out.push(b);
  if (da * db < 0) {
    const t = da / (da - db);
    out.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), id: da > 0 ? a.id : b.id });
  }
  return out;
}
function polyCircle(P, C) {
  let sep = -Infinity, ei = 0;
  for (let i = 0; i < 4; i++) {
    const s = P.n[i].x * (C.cx - P.v[i].x) + P.n[i].y * (C.cy - P.v[i].y);
    if (s > C.r) return null;
    if (s > sep) { sep = s; ei = i; }
  }
  const v1 = P.v[ei], v2 = P.v[(ei + 1) & 3];
  if (sep < 1e-6) {           // centre inside the box
    const n = P.n[ei];
    return { nx: n.x, ny: n.y, pts: [{ x: C.cx - n.x * C.r, y: C.cy - n.y * C.r, sep: sep - C.r, id: 0 }] };
  }
  const u1 = (C.cx - v1.x) * (v2.x - v1.x) + (C.cy - v1.y) * (v2.y - v1.y);
  const u2 = (C.cx - v2.x) * (v1.x - v2.x) + (C.cy - v2.y) * (v1.y - v2.y);
  let nx, ny, d;
  if (u1 <= 0) { nx = C.cx - v1.x; ny = C.cy - v1.y; d = Math.hypot(nx, ny); if (d > C.r) return null; nx /= d; ny /= d; }
  else if (u2 <= 0) { nx = C.cx - v2.x; ny = C.cy - v2.y; d = Math.hypot(nx, ny); if (d > C.r) return null; nx /= d; ny /= d; }
  else { nx = P.n[ei].x; ny = P.n[ei].y; d = sep; }
  return { nx, ny, pts: [{ x: C.cx - nx * C.r, y: C.cy - ny * C.r, sep: d - C.r, id: 0 }] };
}
function circleCircle(A, B) {
  const dx = B.cx - A.cx, dy = B.cy - A.cy, d = Math.hypot(dx, dy);
  if (d > A.r + B.r) return null;
  const nx = d > 1e-9 ? dx / d : 0, ny = d > 1e-9 ? dy / d : -1;
  return { nx, ny, pts: [{ x: A.cx + nx * A.r, y: A.cy + ny * A.r, sep: d - A.r - B.r, id: 0 }] };
}
export function collide(sa, sb) {
  if (sa.type === 'box' && sb.type === 'box') return polyPoly(sa, sb);
  if (sa.type === 'box') return polyCircle(sa, sb);
  if (sb.type === 'box') { const m = polyCircle(sb, sa); if (m) { m.nx = -m.nx; m.ny = -m.ny; } return m; }
  return circleCircle(sa, sb);
}

// ── The world ──
export class World {
  constructor() {
    this.bodies = [];
    this.arbiters = new Map();     // pairKey(idA, shape, idB, shape) → { a, b, nx, ny, pts: [...] }
    this.hits = [];                // impacts this step: { a, b, j, x, y, nx, ny, rel } (j = impulse)
    this.time = 0;
  }
  add(b) { this.bodies.push(b); b.update(); return b; }
  /** A full copy of the world, contacts and all (so a copy plays out exactly as the original would). */
  clone() {
    const w = new World();
    const map = new Map();
    for (const b of this.bodies) { const c = b.clone(); map.set(b, c); w.bodies.push(c); }
    for (const [k, a] of this.arbiters) {
      w.arbiters.set(k, { ...a, a: map.get(a.a), b: map.get(a.b), pts: a.pts.map((p) => ({ ...p })) });
    }
    w.time = this.time;
    return { world: w, map };
  }
  remove(b) {
    const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1);
    for (const [k, a] of this.arbiters) if (a.a === b || a.b === b) { a.a.wake(); a.b.wake(); this.arbiters.delete(k); }
    b.removed = true;
  }
  /** Bodies touching b right now (from the last step's contacts). */
  touching(b) {
    const out = new Set();
    for (const a of this.arbiters.values()) { if (a.a === b) out.add(a.b); else if (a.b === b) out.add(a.a); }
    return [...out];
  }
  awake() { return this.bodies.some((b) => !b.static && !b.sleep); }

  step(dt) {
    this.time += dt;
    this.hits.length = 0;
    const bodies = this.bodies;
    // 1. gravity and damping
    for (const b of bodies) {
      if (b.static || b.sleep) continue;
      b.vy += GRAVITY * dt * (b.gravity ?? 1);
      const ld = b.linDamp || 0, ad = b.angDamp ?? 0.1;
      if (ld) { b.vx *= 1 / (1 + ld * dt); b.vy *= 1 / (1 + ld * dt); }
      b.w *= 1 / (1 + ad * dt);
    }
    // 2. contacts (broad phase: sort by left edge, sweep)
    const order = bodies.slice().sort((p, q) => p.minX - q.minX);
    const seen = new Set();
    for (let i = 0; i < order.length; i++) {
      const A = order[i];
      for (let j = i + 1; j < order.length; j++) {
        const B = order[j];
        if (B.minX > A.maxX + 1) break;
        if (A.static && B.static) continue;
        if ((A.static || A.sleep) && (B.static || B.sleep)) {
          // keep resting contacts between sleepers as they were
          for (let si = 0; si < A.shapes.length; si++) for (let sj = 0; sj < B.shapes.length; sj++) {
            const k = A.id < B.id ? pairKey(A.id, si, B.id, sj) : pairKey(B.id, sj, A.id, si);
            if (this.arbiters.has(k)) seen.add(k);
          }
          continue;
        }
        if (B.minY > A.maxY + 1 || A.minY > B.maxY + 1) continue;
        if (A.noHit?.(B) || B.noHit?.(A)) continue;
        const [P, Q] = A.id < B.id ? [A, B] : [B, A];
        for (let si = 0; si < P.shapes.length; si++) {
          const sa = P.shapes[si];
          for (let sj = 0; sj < Q.shapes.length; sj++) {
            const sb = Q.shapes[sj];
            if (sb.minX > sa.maxX || sa.minX > sb.maxX || sb.minY > sa.maxY || sa.minY > sb.maxY) continue;
            const m = collide(sa, sb);
            if (!m) continue;
            const k = pairKey(P.id, si, Q.id, sj);
            seen.add(k);
            const old = this.arbiters.get(k);
            const arb = { a: P, b: Q, nx: m.nx, ny: m.ny, pts: m.pts, fresh: !old };
            if (old) for (const p of arb.pts) {
              const o = old.pts.find((q) => q.id === p.id);
              if (o) { p.Pn = o.Pn; p.Pt = o.Pt; }
            }
            this.arbiters.set(k, arb);
            if (P.sleep) P.wake(); if (Q.sleep) Q.wake();
          }
        }
      }
    }
    for (const k of [...this.arbiters.keys()]) if (!seen.has(k)) this.arbiters.delete(k);
    // 3. prepare the contacts and warm start
    const live = [];
    for (const arb of this.arbiters.values()) {
      const A = arb.a, B = arb.b;
      if ((A.static || A.sleep) && (B.static || B.sleep)) continue;
      live.push(arb);
      arb.mu = Math.sqrt(A.friction * B.friction);
      const e = Math.max(A.restitution, B.restitution);
      const nx = arb.nx, ny = arb.ny, tx = -ny, ty = nx;
      for (const p of arb.pts) {
        p.Pn ??= 0; p.Pt ??= 0;
        const rax = p.x - A.x, ray = p.y - A.y, rbx = p.x - B.x, rby = p.y - B.y;
        p.rax = rax; p.ray = ray; p.rbx = rbx; p.rby = rby;
        const rna = cross(rax, ray, nx, ny), rnb = cross(rbx, rby, nx, ny);
        p.mn = 1 / (A.invM + B.invM + A.invI * rna * rna + B.invI * rnb * rnb);
        const rta = cross(rax, ray, tx, ty), rtb = cross(rbx, rby, tx, ty);
        p.mt = 1 / (A.invM + B.invM + A.invI * rta * rta + B.invI * rtb * rtb);
        // a gap may close within one step (speculative contact); overlaps are pushed apart afterwards,
        // on the positions (step 6), so resting stacks get no extra bounce from the push
        p.bias = p.sep > 0 ? -p.sep / dt : 0;
        p.ax0 = A.x; p.ay0 = A.y; p.aa0 = A.a; p.bx0 = B.x; p.by0 = B.y; p.ba0 = B.a;
        const dvx = B.vx - B.w * rby - (A.vx - A.w * ray), dvy = B.vy + B.w * rbx - (A.vy + A.w * rax);
        const vn = dvx * nx + dvy * ny;
        p.vn0 = vn;
        if (vn < -REST_SPEED) p.bias = Math.max(p.bias, -e * vn);
        p.Pmax = 0;
        // warm start
        const Px = p.Pn * nx + p.Pt * tx, Py = p.Pn * ny + p.Pt * ty;
        applyImpulse(A, B, Px, Py, p);
      }
    }
    // 4. iterate: friction first, then the normal push (two-point contacts solved together, which
    //    keeps a plank or a post resting flat instead of rocking from corner to corner)
    for (const arb of live) if (arb.pts.length === 2) blockSetup(arb);
    for (let it = 0; it < ITER; it++) {
      for (const arb of live) {
        const A = arb.a, B = arb.b, nx = arb.nx, ny = arb.ny, tx = -ny, ty = nx;
        for (const p of arb.pts) {
          const dvx = B.vx - B.w * p.rby - (A.vx - A.w * p.ray), dvy = B.vy + B.w * p.rbx - (A.vy + A.w * p.rax);
          const vt = dvx * tx + dvy * ty;
          const lim = arb.mu * p.Pn, Pt0 = p.Pt;
          p.Pt = Math.max(-lim, Math.min(lim, Pt0 - p.mt * vt));
          const dPt = p.Pt - Pt0;
          applyImpulse(A, B, dPt * tx, dPt * ty, p);
        }
        if (arb.block) { solveBlock(arb); continue; }
        for (const p of arb.pts) {
          const dvx = B.vx - B.w * p.rby - (A.vx - A.w * p.ray), dvy = B.vy + B.w * p.rbx - (A.vy + A.w * p.rax);
          const vn = dvx * nx + dvy * ny;
          const Pn0 = p.Pn; p.Pn = Math.max(Pn0 + p.mn * (-vn + p.bias), 0);
          const dPn = p.Pn - Pn0;
          applyImpulse(A, B, dPn * nx, dPn * ny, p);
        }
      }
    }
    // impacts the game cares about (a hard knock, a fall, a snowball landing)
    for (const arb of live) {
      let j = 0, x = 0, y = 0, rel = 0;
      for (const p of arb.pts) { j += p.Pn; x += p.x; y += p.y; rel = Math.min(rel, p.vn0); }
      if (-rel > 40 || arb.fresh) this.hits.push({ a: arb.a, b: arb.b, j, x: x / arb.pts.length, y: y / arb.pts.length, nx: arb.nx, ny: arb.ny, rel: -rel, fresh: arb.fresh });
    }
    // 5. move
    for (const b of bodies) {
      if (b.static || b.sleep) continue;
      const vmax = b.vmax || 2400;
      const sp = b.speed(); if (sp > vmax) { b.vx *= vmax / sp; b.vy *= vmax / sp; }
      if (b.w > 30) b.w = 30; else if (b.w < -30) b.w = -30;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
      b.update();
    }
    // 6. push overlaps apart on the positions (a few passes)
    for (let it = 0; it < POS_ITER; it++) {
      let worst = 0;
      for (const arb of live) {
        const A = arb.a, B = arb.b, nx = arb.nx, ny = arb.ny;
        for (const p of arb.pts) {
          // where the contact's two material points are now, from how far each body moved and turned
          const ca = Math.cos(A.a - p.aa0), sa = Math.sin(A.a - p.aa0), cb = Math.cos(B.a - p.ba0), sb = Math.sin(B.a - p.ba0);
          const rax = ca * p.rax - sa * p.ray, ray = sa * p.rax + ca * p.ray;
          const rbx = cb * p.rbx - sb * p.rby, rby = sb * p.rbx + cb * p.rby;
          const dax = A.x + rax - (p.ax0 + p.rax), day = A.y + ray - (p.ay0 + p.ray);
          const dbx = B.x + rbx - (p.bx0 + p.rbx), dby = B.y + rby - (p.by0 + p.rby);
          const sep = p.sep + (dbx - dax) * nx + (dby - day) * ny;
          if (sep < worst) worst = sep;
          const C = Math.max(-MAX_FIX, Math.min(0, BAUMGARTE * (sep + SLOP)));
          if (C >= 0) continue;
          const rna = cross(rax, ray, nx, ny), rnb = cross(rbx, rby, nx, ny);
          const K = A.invM + B.invM + A.invI * rna * rna + B.invI * rnb * rnb;
          const P = -C / K, Px = P * nx, Py = P * ny;
          A.x -= A.invM * Px; A.y -= A.invM * Py; A.a -= A.invI * cross(rax, ray, Px, Py);
          B.x += B.invM * Px; B.y += B.invM * Py; B.a += B.invI * cross(rbx, rby, Px, Py);
        }
      }
      if (worst > -3 * SLOP) break;
    }
    for (const b of bodies) if (!b.static && !b.sleep) b.update();
    this.sleepIslands(dt);
  }

  /** Bodies that rest together fall asleep together; anything moving that touches them wakes them. */
  sleepIslands(dt) {
    const dyn = this.bodies.filter((b) => !b.static);
    const parent = new Map(dyn.map((b) => [b, b]));
    const find = (b) => { while (parent.get(b) !== b) { parent.set(b, parent.get(parent.get(b))); b = parent.get(b); } return b; };
    for (const arb of this.arbiters.values()) {
      if (arb.a.static || arb.b.static) continue;
      const ra = find(arb.a), rb = find(arb.b);
      if (ra !== rb) parent.set(ra, rb);
      // a fast body wakes a sleeping one it touches
      if (arb.a.sleep && !arb.b.sleep && arb.b.speed() > WAKE_V) arb.a.wake();
      if (arb.b.sleep && !arb.a.sleep && arb.a.speed() > WAKE_V) arb.b.wake();
    }
    const islands = new Map();
    for (const b of dyn) {
      if (!b.sleep) {
        // still = slow, and hardly moved since it was last moving (small jitter doesn't keep it awake)
        if (b.stillT === 0 || b.speed() > 10 * SLEEP_V || b.noSleep ||
            Math.hypot(b.x - b.sx, b.y - b.sy) > SLEEP_MOVE || Math.abs(b.a - b.sa) > SLEEP_TURN) {
          b.sx = b.x; b.sy = b.y; b.sa = b.a; b.stillT = b.noSleep ? 0 : dt;
        } else b.stillT += dt;
      }
      const r = find(b);
      if (!islands.has(r)) islands.set(r, []);
      islands.get(r).push(b);
    }
    for (const isl of islands.values()) {
      const anyAwake = isl.some((b) => !b.sleep);
      if (!anyAwake) continue;
      if (isl.some((b) => b.sleep)) { for (const b of isl) if (b.sleep) b.wake(); continue; }
      if (isl.every((b) => b.stillT >= SLEEP_T)) for (const b of isl) { b.sleep = true; b.vx = b.vy = b.w = 0; }
    }
  }
}

// the two-point block solver (as in Box2D): solve both normal impulses at once as a tiny LCP
function blockSetup(arb) {
  const A = arb.a, B = arb.b, nx = arb.nx, ny = arb.ny, [p1, p2] = arb.pts;
  const r1a = cross(p1.rax, p1.ray, nx, ny), r1b = cross(p1.rbx, p1.rby, nx, ny);
  const r2a = cross(p2.rax, p2.ray, nx, ny), r2b = cross(p2.rbx, p2.rby, nx, ny);
  const mAB = A.invM + B.invM;
  const k11 = mAB + A.invI * r1a * r1a + B.invI * r1b * r1b;
  const k22 = mAB + A.invI * r2a * r2a + B.invI * r2b * r2b;
  const k12 = mAB + A.invI * r1a * r2a + B.invI * r1b * r2b;
  const det = k11 * k22 - k12 * k12;
  if (k11 * k11 < 1000 * det) { arb.block = { k11, k22, k12, det }; } else arb.block = null;
}
function solveBlock(arb) {
  const A = arb.a, B = arb.b, nx = arb.nx, ny = arb.ny, [p1, p2] = arb.pts, { k11, k22, k12, det } = arb.block;
  const vn = (p) => (B.vx - B.w * p.rby - (A.vx - A.w * p.ray)) * nx + (B.vy + B.w * p.rbx - (A.vy + A.w * p.rax)) * ny;
  const a1 = p1.Pn, a2 = p2.Pn;
  const b1 = vn(p1) - p1.bias - (k11 * a1 + k12 * a2), b2 = vn(p2) - p2.bias - (k12 * a1 + k22 * a2);
  let x1, x2;
  // both pushing
  x1 = -(k22 * b1 - k12 * b2) / det; x2 = -(k11 * b2 - k12 * b1) / det;
  if (!(x1 >= 0 && x2 >= 0)) {
    x1 = -b1 / k11; x2 = 0;
    if (!(x1 >= 0 && k12 * x1 + b2 >= 0)) {
      x1 = 0; x2 = -b2 / k22;
      if (!(x2 >= 0 && k12 * x2 + b1 >= 0)) {
        x1 = 0; x2 = 0;
        if (!(b1 >= 0 && b2 >= 0)) return;   // no answer: leave the impulses as they are
      }
    }
  }
  const d1 = x1 - a1, d2 = x2 - a2;
  p1.Pn = x1; p2.Pn = x2;
  applyImpulse(A, B, d1 * nx, d1 * ny, p1);
  applyImpulse(A, B, d2 * nx, d2 * ny, p2);
}

function applyImpulse(A, B, Px, Py, p) {
  A.vx -= A.invM * Px; A.vy -= A.invM * Py; A.w -= A.invI * cross(p.rax, p.ray, Px, Py);
  B.vx += B.invM * Px; B.vy += B.invM * Py; B.w += B.invI * cross(p.rbx, p.rby, Px, Py);
}

/** Weld several bodies into one (an ice lump): the shapes keep their places, momentum is kept. */
export function weld(world, parts, opts = {}) {
  let m = 0, px = 0, py = 0, L = 0, cx = 0, cy = 0;
  for (const b of parts) { m += b.m; cx += b.m * b.x; cy += b.m * b.y; px += b.m * b.vx; py += b.m * b.vy; }
  cx /= m; cy /= m;
  for (const b of parts) L += b.I * b.w + b.m * cross(b.x - cx, b.y - cy, b.vx, b.vy);
  const shapes = [];
  for (const b of parts) {
    const c = Math.cos(b.a), s = Math.sin(b.a);
    for (const sh of b.shapes) {
      const ox = b.x + c * sh.ox - s * sh.oy - cx, oy = b.y + s * sh.ox + c * sh.oy - cy;
      const tag = { from: b, ...(sh.tag || {}) };
      if (sh.type === 'box') { const n = box(sh.hx, sh.hy, { ox, oy, oa: b.a + (sh.oa || 0), tag }); n.dens = (b.density * (sh.dens ?? 1)) / (opts.density || 1); shapes.push(n); }
      else { const n = circle(sh.r, { ox, oy, tag }); n.dens = (b.density * (sh.dens ?? 1)) / (opts.density || 1); shapes.push(n); }
    }
  }
  const lump = new Body({ x: cx, y: cy, a: 0, shapes, density: opts.density || 1, friction: opts.friction ?? 0.5, restitution: 0.02, kind: opts.kind || 'lump', data: opts.data || {} });
  lump.vx = px / m; lump.vy = py / m; lump.w = L / lump.I;
  for (const b of parts) world.remove(b);
  world.add(lump);
  return lump;
}
