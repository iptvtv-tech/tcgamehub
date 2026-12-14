// ─────────────────────────────────────────────────────────────
//  RIVER RAPIDS 3D — the rules (pure: no drawing, no sound, no engine). Shared by game.js, the level
//  checker (check.mjs), the game test (test.mjs) and the benchmark bot (bench.mjs).
//
//  The river is measured along its flow: z runs downstream in metres from the put-in (0) to the
//  landing (len), and x runs across it from its middle (0), in metres. The current carries the raft
//  down the river at the river's speed, round every bend, so the bends are only for the eye (game.js
//  draws them); what matters is where the raft is across the river. The player steers left and right.
//
//  BANKS: the river is 2 × halfAt(z) wide, narrowing and widening as it goes. Steer into a bank and
//  the raft bumps off it and slows for a moment (never a life).
//  ROCKS: a boulder in the water. Hit one and the raft flips: that is a life, and you start again at
//  the last flag you passed (or the put-in), with a clear stretch of water ahead.
//  FLAGS: three flags along the river (a quarter, half and three quarters of the way) are checkpoints.
//  MANGOES float on the safe line (points only).
//
//  Every river is generated from the seeded rng around a SAFE LINE: a smooth path down the river,
//  never too steep to steer, that keeps clear of every rock by the level's margin. check.mjs proves it.
// ─────────────────────────────────────────────────────────────

export const FINAL_LEVEL = 15;
export const PR = 0.85;             // the raft's half-width (m)
export const PL = 1.25;             // … and its half-length
export const STEER = 7;             // sideways speed at full steer (m/s)
export const STEER_ACC = 30;        // how fast the raft answers the paddle (m/s²)
export const BUMP_T = 0.8;          // seconds a bank bump slows the raft …
export const BUMP_K = 0.7;          // … down to this share of the river's speed at first
export const BUMP_VX = 3.5;         // a bank shoves the raft back out this fast (m/s)
export const CLEAR = 40;            // metres of clear water after the put-in and after each flag
export const STEP = 1 / 120;

/** The shape of river `level`. */
export function riverSpec(level) {
  const L = Math.min(level, FINAL_LEVEL);
  return {
    len: 440 + L * 30,                         // put-in to landing (m)
    v: 11.5 + 1.4 * Math.sqrt(L - 1),                 // the current (m/s)
    half: 8 - (L - 1) * 0.12,                  // the river's usual half-width (m) …
    narrow: Math.min(1.8, 0.6 + L * 0.1),       // … and how much it pinches in at its narrows
    rocks: 5 + L * 0.28,                       // boulders per 100 m
    margin: Math.max(1.3, 1.9 - L * 0.04),     // the safe line keeps this far clear of every rock (m)
    near: Math.min(0.7, 0.5 + L * 0.015),      // the share of rocks set close beside the safe line
  };
}

/** The river's half-width at z. */
export function halfAt(r, z) {
  let h = r.half;
  for (const n of r.narrows) { const d = Math.abs(z - n.z); if (d < n.l) h -= n.d * 0.5 * (1 + Math.cos(Math.PI * d / n.l)); }
  return h;
}

/** Where the safe line is across the river at z (metres from the middle). */
export function lineAt(r, z) {
  const S = r.line, i = Math.max(0, Math.min(S.length - 2, Math.floor(z))), f = Math.max(0, Math.min(1, z - i));
  return S[i] + (S[i + 1] - S[i]) * f;
}

/** The steepest the safe line may be (m across per m along): half of what full steering manages. */
export const safeSlope = (v) => (0.45 * STEER) / v;

// ── Generation ──────────────────────────────────────────────
export function makeRiver(level, rng) {
  const sp = riverSpec(level), len = sp.len;
  const r = { level, len, v: sp.v, half: sp.half, margin: sp.margin, narrows: [], rocks: [], fruit: [], flags: [], line: [] };
  // the narrows: where the banks pinch in
  for (let z = 120 + rng.range(0, 60); z < len - 60; z += rng.range(110, 200)) r.narrows.push({ z, l: rng.range(25, 45), d: sp.narrow * rng.range(0.6, 1) });
  // the flags
  for (const k of [0.25, 0.5, 0.75]) r.flags.push({ z: Math.round(len * k) });
  // the safe line: eases from one target to the next, never steeper than safeSlope
  const slope = safeSlope(sp.v), S = r.line;
  let z = 0, u = 0;
  S.push(0);
  while (z < len + 60) {
    const room = Math.max(0.5, halfAt(r, z) - PR - 1.4);
    const to = Math.max(-room, Math.min(room, rng.range(-room, room)));
    const l = Math.max(18, Math.abs(to - u) * (Math.PI / 2) / slope * 1.05) + rng.range(0, 20);
    for (let k = 1; k <= Math.ceil(l); k++) {
      const t = Math.min(1, k / l), y = u + (to - u) * (1 - Math.cos(Math.PI * t)) / 2;
      S.push(y);
    }
    z += Math.ceil(l); u = to;
  }
  // keep the line inside the narrows (squeeze it gently towards the middle where the banks pinch)
  for (let i = 0; i < S.length; i++) { const room = halfAt(r, i) - PR - 1.2; if (Math.abs(S[i]) > room) S[i] = Math.sign(S[i]) * room; }
  // the rocks: some close beside the line (a slalom), some anywhere; none in the clear stretches
  const clear = (z) => z < CLEAR || r.flags.some((f) => z >= f.z - 6 && z < f.z + CLEAR) || z > len - 25;
  const want = Math.round(sp.rocks * len / 100);
  for (let tries = 0; r.rocks.length < want && tries < want * 30; tries++) {
    const z = rng.range(CLEAR, len - 25), rr = rng.range(0.6, 1.5), h = halfAt(r, z), ln = lineAt(r, z);
    if (clear(z)) continue;
    let x;
    if (rng.chance(sp.near)) x = ln + (rng.chance(0.5) ? 1 : -1) * (rr + PR + sp.margin + rng.range(0, 1.6));
    else x = rng.range(-h + rr * 0.5, h - rr * 0.5);
    if (Math.abs(x) > h - rr * 0.3) continue;
    // clear of the safe line by the margin, all along the raft's length
    let ok = true;
    for (let dz = -rr - PL - 1; dz <= rr + PL + 1 && ok; dz += 0.25) if (Math.abs(x - lineAt(r, z + dz)) < rr + PR + sp.margin) ok = false;
    if (!ok) continue;
    // no two rocks side by side with a gap the raft can't fit through comfortably (a tempting trap):
    // rocks abreast leave room for the raft and more, or none at all
    if (r.rocks.some((q) => Math.abs(q.z - z) < q.r + rr + PL * 2 && Math.abs(q.x - x) < q.r + rr + 2 * PR + 1.4)) continue;
    r.rocks.push({ z, x, r: rr });
  }
  r.rocks.sort((a, b) => a.z - b.z);
  // mangoes on the safe line
  for (let z = 60 + rng.range(0, 30); z < len - 30; z += rng.range(35, 60)) r.fruit.push({ z, x: lineAt(r, z), got: false });
  return r;
}

// ── The raft ────────────────────────────────────────────────
/** Does the raft at (x, z) hit rock o? (an ellipse of the raft's size round the boulder) */
export const hits = (o, x, z) => ((x - o.x) / (o.r + PR)) ** 2 + ((z - o.z) / (o.r + PL * 0.7)) ** 2 < 1;

/** How far the raft at (x, z) is from rock o, across (m): negative when it hits. */
export function roomTo(o, x, z) {
  const dz = Math.abs(z - o.z), along = o.r + PL * 0.7;
  if (dz >= along) return Infinity;
  return Math.abs(x - o.x) - (o.r + PR) * Math.sqrt(1 - (dz / along) ** 2);
}

export class RiverSim {
  constructor(river) { this.r = river; this.lost = 0; this.start(0); }
  /** Start (again) at z, in the middle of the safe line's water there. */
  start(z) {
    this.p = { z, x: lineAt(this.r, z), vx: 0, v: this.r.v, bumpT: 0, steer: 0 };
    this.done = false; this.flipped = false; this.next = this.r.rocks.findIndex((o) => o.z > z - 3);
    if (this.next < 0) this.next = this.r.rocks.length;
  }
  /** After a lost life: back to the last flag passed. */
  reset() {
    this.lost++;
    let z = 0;
    for (const f of this.r.flags) if (f.passed) z = f.z;
    this.start(z);
  }
  /** One step. dir = −1 (left), 0, +1 (right). Returns events: bank, flag, fruit, flip, finish. */
  step(dir, dt = STEP) {
    const p = this.p, r = this.r, ev = [];
    if (this.done || this.flipped) return ev;
    p.steer = dir;
    // the paddle: the raft's sideways speed eases towards where it's steered
    const want = dir * STEER, dv = want - p.vx, a = STEER_ACC * dt;
    p.vx += Math.abs(dv) <= a ? dv : Math.sign(dv) * a;
    // the current carries it on (slower for a moment after a bank)
    if (p.bumpT > 0) p.bumpT = Math.max(0, p.bumpT - dt);
    p.v = r.v * (1 - (1 - BUMP_K) * (p.bumpT / BUMP_T));
    p.z += p.v * dt; p.x += p.vx * dt;
    // the banks
    const h = halfAt(r, p.z) - PR;
    if (Math.abs(p.x) > h) {
      const side = Math.sign(p.x);
      p.x = side * h; p.vx = -side * BUMP_VX;
      if (p.bumpT < BUMP_T * 0.5) ev.push({ type: 'bank', side });
      p.bumpT = BUMP_T;
    }
    // the rocks near the raft
    while (this.next < r.rocks.length && r.rocks[this.next].z < p.z - 3) this.next++;
    for (let i = this.next; i < r.rocks.length && r.rocks[i].z < p.z + 3; i++) {
      if (hits(r.rocks[i], p.x, p.z)) { this.flipped = true; ev.push({ type: 'flip', rock: r.rocks[i] }); return ev; }
    }
    for (const f of r.flags) if (!f.passed && p.z >= f.z) { f.passed = true; ev.push({ type: 'flag', flag: f }); }
    for (const q of r.fruit) if (!q.got && Math.abs(q.z - p.z) < PL + 0.4 && Math.abs(q.x - p.x) < PR + 0.6) { q.got = true; ev.push({ type: 'fruit', fruit: q }); }
    if (p.z >= r.len) { this.done = true; ev.push({ type: 'finish' }); }
    return ev;
  }
}
