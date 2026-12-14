// ─────────────────────────────────────────────────────────────
//  RHINO RUN — world rules shared by the game, check.mjs, test.mjs and bench.mjs.
//
//  Top-down: a rhino runs up a jungle trail (z = how far up the trail, x = across the screen). It
//  always runs; ← → steer. HOLD to CHARGE: much faster, and a charging rhino smashes through bamboo
//  walls, but it steers stiffly and the charge runs on stamina. Let go and it trots: slower, and it
//  turns sharply. Trees are solid (a crash costs a life; it starts again at the last salt lick).
//  A bamboo wall met without a charge is a bonk: the rhino stops, backs off and loses a little time.
//  Mud slows it and won't let it charge. Melons along the way score; the waterhole ends the trail.
//
//  Every level is drawn round a SAFE LINE: a way up the trail that a rhino can follow (curvy where it
//  trots, straight where it charges through a wall). Trees keep clear of it by the level's margin,
//  mud never sits on it, and check.mjs runs a rhino along it from the start and from every salt lick.
//  Everything here is a pure function of plain objects; gameplay randomness only from the rng passed in.
// ─────────────────────────────────────────────────────────────

export const W = 480, H = 720;
export const STEP = 1 / 120;
export const R = 20;                  // the rhino's radius (px)
export const EDGE_MIN = 18;           // the trail's edges never come closer to the screen's side than this
export const TURN_TROT = 3.4;         // rad/s a trotting rhino turns
export const TURN_CHARGE = 0.85;      // rad/s a charging one turns (stiff)
export const CENTER_TROT = 2.6, CENTER_CHARGE = 0.7;   // how fast the heading eases back to straight up with no steer
export const A_MAX = 1.0;             // rad: the most the rhino turns off straight up
export const CHARGE_K = 1.75;         // a charge is this much faster than a trot
export const ACCEL = 700, DECEL = 1000;   // px/s² speeding up / slowing down
export const CHARGE_T = 2.6;          // s of charge on a full stamina bar
export const RECHARGE_T = 3.2;        // s to fill it again from empty
export const TIRED_AT = 0.25;         // after running dry, the charge comes back once the bar is this full
export const SMASH_K = 0.85;          // a wall breaks only at this share of the charge speed or more
export const WALL_D = 22;             // px: a bamboo wall's depth (along the trail)
export const BONK_T = 0.55;           // s it stands dazed after a bonk
/** px a bonk knocks the rhino back: enough of a run-up to smash the wall with a charge from a standstill. */
export const bonkBack = (t) => Math.round((t.trot * CHARGE_K * SMASH_K) ** 2 / (2 * ACCEL)) + 40;
export const MUD_K = 0.5;             // speed in mud
export const MELON_R = 14;
export const LICK_EVERY = 760;        // px between salt licks (where a lost life starts again)
export const CLEAR = 220;             // px with no trees after the start and each salt lick
export const FINAL_LEVEL = 20;

// ── The trail ───────────────────────────────────────────────
/** The level's numbers. */
export function trailSpec(level) {
  return {
    len: 2600 + 240 * Math.min(level, 20),
    trot: 230 + Math.min(level, 20) * 6,                       // px/s
    margin: Math.max(26, 64 - level * 2.2),                    // px between the safe line and a tree's edge, past the rhino
    trees: Math.min(1.0, 0.45 + level * 0.03),                 // trees per 100 px of trail
    walls: level === 1 ? 2 : Math.min(7, 2 + Math.floor(level * 0.3)),
    mud: level < 3 ? 0 : Math.min(0.25, 0.08 + level * 0.008), // mud patches per 100 px
    width: Math.max(300, 420 - level * 5),                     // the trail's width at its widest
    wiggle: Math.min(0.75, 0.45 + level * 0.015),              // rad: how far the safe line leans on its curves
  };
}

const SEG = 10;                       // the safe line and the edges are stored every SEG px of z

/** Where the safe line is at z (interpolated). */
export function lineAt(t, z) {
  const k = Math.max(0, Math.min(t.line.length - 1.001, z / SEG)), i = Math.floor(k), f = k - i;
  return t.line[i] + (t.line[i + 1] - t.line[i]) * f;
}
/** The trail's edges at z: [left, right]. */
export function edgesAt(t, z) {
  const k = Math.max(0, Math.min(t.edgeL.length - 1.001, z / SEG)), i = Math.floor(k), f = k - i;
  return [t.edgeL[i] + (t.edgeL[i + 1] - t.edgeL[i]) * f, t.edgeR[i] + (t.edgeR[i + 1] - t.edgeR[i]) * f];
}
/** The next bamboo wall at or past z (still standing in state `broken`), or null. */
export function nextWall(t, z, broken = null) {
  for (const w of t.walls) if (w.z + WALL_D >= z && !(broken && broken.has(w))) return w;
  return null;
}

/** Build a level's trail. rng = the engine's seeded one. */
export function makeTrail(level, rng) {
  const sp = trailSpec(level), n = Math.ceil(sp.len / SEG) + 80;
  const end = sp.len + 400;
  // walls first: spaced out along the trail, never too near the start, a salt lick or the end
  const walls = [];
  const lo = 520, hi = sp.len - 360, count = Math.min(sp.walls, Math.floor((hi - lo) / 500)), gap = (hi - lo) / count;
  for (let k = 0; k < count; k++) {
    let z = lo + gap * (k + rng.range(0.2, 0.6));
    while (nearLick(z)) z += 20;                                     // a charge needs a run-up from a salt lick
    if (walls.length && z - walls[walls.length - 1].z < 450) z = walls[walls.length - 1].z + 450;
    while (nearLick(z)) z += 20;
    if (z > hi) break;
    walls.push({ z: Math.round(z) });
  }
  // the safe line: straight for CH px before each wall (and through it), curving between
  const line = new Array(n);
  const straight = (z) => walls.some((w) => z > w.z - 330 && z < w.z + WALL_D + 40);
  let x = W / 2, ang = 0, target = W / 2, hold = 0;
  for (let i = 0; i < n; i++) {
    const z = i * SEG;
    if (z < 160) { line[i] = x; continue; }
    if (straight(z)) ang += (0 - ang) * 0.2;                   // run straight at a wall
    else {
      if ((hold -= SEG) <= 0) { target = rng.range(120, W - 120); hold = rng.range(220, 520); }
      const want = Math.max(-sp.wiggle, Math.min(sp.wiggle, (target - x) / 90));
      ang += Math.max(-0.09, Math.min(0.09, want - ang));      // a turn a trotting rhino can follow
    }
    x += Math.tan(ang) * SEG;
    x = Math.max(90, Math.min(W - 90, x));
    line[i] = x;
  }
  // a gentle smoothing so the line never kinks
  for (let pass = 0; pass < 3; pass++) for (let i = 1; i < n - 1; i++) line[i] = (line[i - 1] + 2 * line[i] + line[i + 1]) / 4;
  // the edges: round the line, the trail's width breathing in and out
  const edgeL = new Array(n), edgeR = new Array(n);
  let wl = sp.width / 2, wr = sp.width / 2;
  for (let i = 0; i < n; i++) {
    wl += rng.range(-6, 6); wr += rng.range(-6, 6);
    wl = Math.max(R + sp.margin + 40, Math.min(sp.width / 2 + 30, wl)); wr = Math.max(R + sp.margin + 40, Math.min(sp.width / 2 + 30, wr));
    edgeL[i] = Math.max(EDGE_MIN, line[i] - wl); edgeR[i] = Math.min(W - EDGE_MIN, line[i] + wr);
  }
  for (let pass = 0; pass < 4; pass++) for (let i = 1; i < n - 1; i++) { edgeL[i] = (edgeL[i - 1] + edgeL[i] * 2 + edgeL[i + 1]) / 4; edgeR[i] = (edgeR[i - 1] + edgeR[i] * 2 + edgeR[i + 1]) / 4; }
  for (const w of walls) { const i = Math.round(w.z / SEG); w.x0 = edgeL[i] - 10; w.x1 = edgeR[i] + 10; }
  const t = { level, len: sp.len, end, trot: sp.trot, margin: sp.margin, line, edgeL, edgeR, walls, trees: [], mud: [], melons: [], licks: [] };
  for (let z = LICK_EVERY; z < sp.len - 300; z += LICK_EVERY) t.licks.push({ z });
  // trees: scattered over the trail, clear of the safe line by the margin
  const clearZ = (z) => z < CLEAR || t.licks.some((l) => z > l.z - 40 && z < l.z + CLEAR) || z > sp.len - 60;
  const want = Math.round(sp.len / 100 * sp.trees);
  for (let k = 0, tries = 0; k < want && tries < want * 30; tries++) {
    const z = rng.range(CLEAR, sp.len - 60), r = rng.range(16, 30);
    const [l, rr] = edgesAt(t, z), x = rng.range(l + r * 0.4, rr - r * 0.4);
    if (clearZ(z) || walls.some((w) => Math.abs(w.z - z) < 70 + r)) continue;
    if (lineRoom(t, x, z, r) < R + sp.margin) continue;
    if (t.trees.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r + 14)) continue;
    t.trees.push({ x, z, r }); k++;
  }
  t.trees.sort((a, b) => a.z - b.z);
  // mud: off the line, tempting short cuts
  const mudN = Math.round(sp.len / 100 * sp.mud);
  for (let k = 0, tries = 0; k < mudN && tries < mudN * 30; tries++) {
    const z = rng.range(CLEAR, sp.len - 100), rx = rng.range(36, 60), rz = rng.range(28, 46);
    const [l, rr] = edgesAt(t, z), x = rng.range(l + rx * 0.5, rr - rx * 0.5);
    if (walls.some((w) => Math.abs(w.z - z) < 260)) continue;             // never in a charge's run-up
    if (lineRoom(t, x, z, Math.max(rx, rz)) < R + 12) continue;
    if (t.trees.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + Math.max(rx, rz))) continue;
    t.mud.push({ x, z, rx, rz }); k++;
  }
  // melons: on the safe line, every so often, a few a little off it
  for (let z = 300; z < sp.len - 100; z += rng.range(240, 380)) {
    if (walls.some((w) => Math.abs(w.z - z) < 50)) continue;
    const x = lineAt(t, z) + (rng.chance(0.3) ? rng.range(-26, 26) : 0);
    if (t.trees.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + MELON_R + 6)) continue;
    t.melons.push({ x, z, got: false });
  }
  return t;
}
function nearLick(z) { const m = z % LICK_EVERY; return m < 300 || m > LICK_EVERY - 80; }

/** How close the safe line comes to a circle (x, z, r), counted from the circle's edge (px). */
export function lineRoom(t, x, z, r) {
  let m = Infinity;
  for (let zz = Math.max(0, z - r - 60); zz <= z + r + 60; zz += 4) m = Math.min(m, Math.hypot(lineAt(t, zz) - x, zz - z) - r);
  return m;
}

// ── The rhino ───────────────────────────────────────────────
/** A run up the trail: the rhino and what has happened to the trail so far. */
export class RhinoSim {
  constructor(t) { this.t = t; this.broken = new Set(); this.lost = 0; this.start(0); }
  /** Put the rhino at z (the start or a salt lick), on the safe line, trotting. */
  start(z) {
    this.p = { x: lineAt(this.t, z), z, a: 0, v: this.t.trot, stam: 1, tired: false, charging: false, stun: 0, mud: false };
    this.done = false; this.crashed = false;
    this.lick = z;
  }
  /** One step: steer -1 | 0 | 1, charge true/false. Returns the events of the step. */
  step(steer, charge, dt = STEP) {
    const t = this.t, p = this.p, ev = [];
    if (this.done || this.crashed) return ev;
    if (p.stun > 0) {                                        // dazed after a bonk: backing off, then standing
      p.stun -= dt; p.v = 0; p.charging = false;
      p.stam = Math.min(1, p.stam + dt / RECHARGE_T);
      return ev;
    }
    p.mud = t.mud.some((m) => ((p.x - m.x) / m.rx) ** 2 + ((p.z - m.z) / m.rz) ** 2 < 1);
    if (p.tired && p.stam >= TIRED_AT) p.tired = false;
    const was = p.charging;
    p.charging = !!charge && !p.tired && !p.mud && p.stam > 0;
    if (p.charging && !was) ev.push({ type: 'charge' });
    // speed
    const want = t.trot * (p.charging ? CHARGE_K : 1) * (p.mud ? MUD_K : 1);
    p.v += Math.max(-DECEL * dt, Math.min(ACCEL * dt, want - p.v));
    // heading: stiff while charging, sharp while trotting; eases back to straight up when not steering
    const turn = p.charging ? TURN_CHARGE : TURN_TROT;
    if (steer) p.a += steer * turn * dt;
    else p.a -= p.a * Math.min(1, (p.charging ? CENTER_CHARGE : CENTER_TROT) * dt);
    p.a = Math.max(-A_MAX, Math.min(A_MAX, p.a));
    // stamina
    if (p.charging) { p.stam -= dt / CHARGE_T; if (p.stam <= 0) { p.stam = 0; p.tired = true; p.charging = false; ev.push({ type: 'tired' }); } }
    else p.stam = Math.min(1, p.stam + dt / RECHARGE_T);
    // move
    const z0 = p.z;
    p.x += p.v * Math.sin(p.a) * dt; p.z += p.v * Math.cos(p.a) * dt;
    // the trail's edges: a scrape along the thicket (no life), turned back in
    const [l, r] = edgesAt(t, p.z);
    if (p.x < l + R) { p.x = l + R; p.a = Math.max(p.a, 0.15); p.v *= 0.97; ev.push({ type: 'scrape', side: -1 }); }
    if (p.x > r - R) { p.x = r - R; p.a = Math.min(p.a, -0.15); p.v *= 0.97; ev.push({ type: 'scrape', side: 1 }); }
    // bamboo walls
    for (const w of t.walls) {
      if (this.broken.has(w) || p.z + R < w.z || z0 + R > w.z + WALL_D + 2 * R) continue;
      if (p.x < w.x0 || p.x > w.x1) continue;
      if (p.charging && p.v >= t.trot * CHARGE_K * SMASH_K) { this.broken.add(w); ev.push({ type: 'smash', wall: w }); }
      else {
        p.z = w.z - R - bonkBack(t); p.v = 0; p.stun = BONK_T; p.charging = false; p.a = 0;
        const [bl, br] = edgesAt(t, p.z); p.x = Math.max(bl + R, Math.min(br - R, p.x));
        ev.push({ type: 'bonk', wall: w }); return ev;
      }
    }
    // trees
    for (const q of t.trees) {
      if (q.z - q.r > p.z + R) break;
      if (Math.hypot(q.x - p.x, q.z - p.z) < q.r + R * 0.92) { this.crashed = true; this.lost++; ev.push({ type: 'crash', tree: q }); return ev; }
    }
    // melons
    for (const m of t.melons) if (!m.got && Math.abs(m.z - p.z) < 40 && Math.hypot(m.x - p.x, m.z - p.z) < R + MELON_R) { m.got = true; ev.push({ type: 'melon', melon: m }); }
    // salt licks and the waterhole
    for (const k of t.licks) if (z0 < k.z && p.z >= k.z) { this.lick = k.z; ev.push({ type: 'lick', lick: k }); }
    if (p.z >= t.len) { this.done = true; ev.push({ type: 'finish' }); }
    return ev;
  }
  /** After a crash: back at the last salt lick (walls ahead of it stand again). */
  restart() {
    for (const w of [...this.broken]) if (w.z > this.lick) this.broken.delete(w);
    this.start(this.lick);
  }
}

// ── Following a line (the checker's rhino, and the bots') ───
/** Steer for a target x a little way ahead: -1 | 0 | 1. */
export function steerFor(p, xTarget, look = 70) {
  const want = Math.max(-A_MAX, Math.min(A_MAX, Math.atan2(xTarget - p.x, look)));
  const d = want - p.a;
  return Math.abs(d) < 0.04 ? 0 : Math.sign(d);
}
/** Should a rhino at p charge now, for the wall w ahead (null: none)? Charge from `lead` px before it. */
export function chargeFor(p, w, lead = 190) {
  if (!w) return false;
  const ahead = w.z - (p.z + R);
  return ahead < lead && ahead > -WALL_D - 2 * R;
}
