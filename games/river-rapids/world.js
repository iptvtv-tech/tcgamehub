// ─────────────────────────────────────────────────────────────
//  RIVER RAPIDS 3D — the rules (pure: no drawing, no sound, no engine). Shared by game.js, the level
//  checker (check.mjs), the game test (test.mjs) and the benchmark bot (bench.mjs).
//
//  The river is measured along its flow: z runs downstream in metres from the put-in (0) to the
//  landing (len), and x runs across it from its middle (0), in metres. The current carries the raft
//  down the river at the river's speed, round every bend, so the bends are only for the eye (game.js
//  draws them); what matters is where the raft is across the river.
//
//  TWO PADDLES (the signature, 14 Dec 2026): ← paddles on the right to swing the raft's nose LEFT, → on the
//  left to swing it RIGHT. The raft turns (heading th, turning speed om), keeps turning a little after you
//  stop, and the current slowly swings it straight again. The current pushes an angled raft across the
//  river (a ferry: sideways speed eases towards FERRY × sin th), so to cross you angle the raft, and to
//  stop you straighten it before you get there.
//
//  BOOST (owner's idea, 14 Dec 2026): hold ← and → together and both oars pull at once: the raft runs
//    BOOST_K times faster for BOOST_T seconds (no steering while both are held), then the oars need
//    BOOST_WAIT seconds before the next boost.
//  BANKS: the river is 2 × halfAt(z) wide, narrowing and widening as it goes. Steer into a bank and
//  the raft bumps off it and slows for a moment (never a life).
//  ROCKS: a boulder in the water. Hit one and the raft flips: that is a life, and you start again at
//  the last flag you passed (or the put-in), with a clear stretch of water ahead.
//  FLAGS: three flags along the river (a quarter, half and three quarters of the way) are checkpoints.
//  MANGOES float on the safe line (points only).
//  HAZARDS (section 2), each a life if the raft touches it, like a rock:
//    LOGS (from river LOG_FROM) drift across the river; CROCODILES (CROC_FROM) lie by a bank and lunge
//    out across the water as the raft comes near; WHIRLPOOLS (POOL_FROM) drag the raft towards their
//    middle, and the middle sucks it under; WATERFALLS (FALL_FROM) drop across the whole river, with
//    one chute to shoot through (the ledge beside it flips the raft).
//  READING THE WATER (stage 2): the water itself moves the raft.
//    BENDS: at a bend the current pushes the raft towards the outside bank (the bends were only drawn
//      before; now they are the river's own, bendAt).
//    TONGUES (from TONGUE_FROM): a smooth dark V of fast water down a clear lane: ride it and the raft runs
//      faster and scores while it is in it.
//    EDDIES (from EDDY_FROM): slack water just below a rock by a bank: drift into one and it slows the
//      raft and draws it in behind the rock (handy for lining up the next move, slow to get out of).
//    PILLOWS: water piles up in front of every rock and pushes a raft that comes close off to the side:
//      a raft brushing past is nudged clear; one heading straight at it still hits.
//  RIVER FORKS (stage 3, from FORK_FROM): an island splits the river in two for a stretch. One channel is
//    the safe way (the safe line takes it); the other is FAST WATER: quicker, rockier, with golden mangoes
//    down it. Both are proven passable (the fast one along its own FAST LINE, fastAt). The island is land:
//    steer into it and it bumps the raft off like a bank (never a life).
//    Things that move are keyed to where the RAFT is, not to the clock: a log is wherever the raft's
//    distance down the river puts it. So a hazard always looks the same from the same spot, a slowed
//    raft (after a bank) meets it just the same, and the checker can prove the safe line misses it.
//
//  Every river is generated from the seeded rng around a SAFE LINE: a smooth path down the river,
//  never too steep to steer, that keeps clear of every rock by the level's margin. check.mjs proves it.
// ─────────────────────────────────────────────────────────────

export const FINAL_LEVEL = 15;
export const PR = 0.85;             // the raft's half-width (m)
export const PL = 1.25;             // … and its half-length
export const STEER = 6.6;           // the fastest the raft can cross the river (m/s): FERRY × sin(TURN_LIM)
export const FERRY = 7.6;           // an angled raft crosses at FERRY × sin(heading) (m/s) …
export const FERRY_K = 6;           // … reached at this rate (1/s)
export const TURN_ACC = 12;         // a paddle stroke swings the raft round this fast (rad/s²) …
export const TURN_MAX = 2.6;        // … up to this turning speed (rad/s)
export const TURN_LIM = 1.05;       // the most the raft turns across the current (rad, about 60°)
export const SPIN_DAMP = 2.4;       // with no paddle, turning dies away at this rate (1/s) …
export const ALIGN = 2;             // … and the current swings the raft straight (rad/s² per rad)
export const BUMP_T = 0.8;          // seconds a bank bump slows the raft …
export const BUMP_K = 0.7;          // … down to this share of the river's speed at first
export const BUMP_VX = 3.5;         // a bank shoves the raft back out this fast (m/s)
export const CLEAR = 40;            // metres of clear water after the put-in and after each flag
export const STEP = 1 / 120;
export const LOG_FROM = 3, CROC_FROM = 6, POOL_FROM = 8, FALL_FROM = 10;
export const TONGUE_FROM = 2, EDDY_FROM = 4;
export const TONGUE_K = 1.3;        // a tongue runs this much faster than the river …
export const TONGUE_W = 1.1;        // … across this half-width round its middle (m)
export const EDDY_K = 0.55;         // an eddy slows the raft to this share of the river's speed …
export const EDDY_PULL = 1.6;       // … and draws it in behind its rock (m/s)
export const PILLOW = 2.6;          // a pillow's push off its rock (m/s, at the rock's face)
export const CURVE_K = 110;         // how hard a bend pushes to the outside (m/s per 1/m of bend)
export const SPEED_K = 2.5;         // the raft takes up a change in the water's speed at this rate (1/s)
export const FORK_FROM = 5;         // forks from this river …
export const FORK_K = 1.25;         // … the fast channel runs this much faster than the river
export const FORK_TIP = 16;         // metres the island takes to reach its full width, at each end
export const FORK_SPREAD = 25;      // metres the banks take to spread round the island
export const FAST_MARGIN = 0.85;    // rocks keep this share of the margin clear of the fast line
export const BOOST_K = 1.35;        // a boost runs the raft this much faster …
export const BOOST_T = 2.5;         // … for this long (s) …
export const BOOST_WAIT = 6;        // … and the oars are ready again this long after it ends (s)
export const LUNGE = 14;            // a crocodile starts its lunge when the raft is this far off (m) …
export const LUNGE_L = 10;          // … and is fully out this many metres later
export const POOL_PULL = 3.2;       // a whirlpool's pull at its rim (m/s across), growing to the middle
export const POOL_CORE = 0.55;      // the middle that sucks the raft under (m)

/** The shape of river `level`. */
export function riverSpec(level) {
  const L = Math.min(level, FINAL_LEVEL);
  return {
    len: 440 + L * 30,                         // put-in to landing (m)
    v: 12.5 + 1.7 * Math.sqrt(L - 1),                 // the current (m/s)
    half: 8 - (L - 1) * 0.12,                  // the river's usual half-width (m) …
    narrow: Math.min(1.8, 0.6 + L * 0.1),       // … and how much it pinches in at its narrows
    rocks: 5 + L * 0.3,                        // boulders per 100 m
    margin: Math.max(1.3, 1.75 - L * 0.03),     // the safe line keeps this far clear of every rock (m)
    near: Math.min(0.7, 0.5 + L * 0.015),      // the share of rocks set close beside the safe line
    logs: L >= LOG_FROM ? Math.min(1, 0.35 + (L - LOG_FROM) * 0.05) : 0,     // per 100 m
    crocs: L >= CROC_FROM ? Math.min(0.8, 0.3 + (L - CROC_FROM) * 0.05) : 0,
    pools: L >= POOL_FROM ? Math.min(0.6, 0.3 + (L - POOL_FROM) * 0.04) : 0,
    falls: L >= FALL_FROM ? (L >= 14 ? 2 : 1) : 0,                              // per river
    fork: L >= FORK_FROM ? 1 : 0,                                                // per river …
    island: Math.min(2.6, 1.8 + L * 0.06),                                       // … its island's half-width (m) …
    fastRocks: 5 + L * 0.4,                                                      // … the rocks down its fast channel …
    safeRocks: 3 + L * 0.3,                                                      // … and down its safe one
  };
}

/** The river's half-width at z (its banks spread round a fork's island). */
export function halfAt(r, z) {
  let h = r.half;
  for (const n of r.narrows) { const d = Math.abs(z - n.z); if (d < n.l) h -= n.d * 0.5 * (1 + Math.cos(Math.PI * d / n.l)); }
  for (const f of r.forks || []) {
    const d = z < f.z0 ? f.z0 - z : z > f.z1 ? z - f.z1 : 0;
    if (d < FORK_SPREAD) h += (f.iw + 0.5) * 0.5 * (1 + Math.cos(Math.PI * d / FORK_SPREAD));
  }
  return h;
}
/** A fork's island half-width at z (0 off the island); the island sits in the river's middle. */
export function islandW(f, z) {
  if (z <= f.z0 || z >= f.z1) return 0;
  return f.iw * (1 - Math.cos(Math.PI * Math.min(1, (z - f.z0) / FORK_TIP, (f.z1 - z) / FORK_TIP))) / 2;
}
/** The fork whose island is at z, if any. */
export const forkAt = (r, z) => (r.forks || []).find((f) => z > f.z0 && z < f.z1) || null;
/** The fork whose lines part at z (from where they leave the middle to where they meet again), if any. */
export const forkSpan = (r, z) => (r.forks || []).find((f) => z >= f.zA && z <= f.zB) || null;
/** The fast line: the safe line's mirror through a fork's other channel, and the safe line elsewhere. */
export const fastAt = (r, z) => (forkSpan(r, z) ? -lineAt(r, z) : lineAt(r, z));
/** How far the raft at (x, z) is from a fork's island, across (m): negative when it touches. */
export function islandRoom(r, x, z) {
  let m = Infinity;
  for (const f of r.forks || []) { const w = islandW(f, z); if (w > 0) m = Math.min(m, Math.abs(x) - w - PR); }
  return m;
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
  // the fork (from FORK_FROM): an island in the river's middle, away from the flags and the narrows
  const slope = safeSlope(sp.v);
  r.forks = [];
  for (let k = 0; k < sp.fork; k++) {
    // the lines need `lm` metres to swing from the middle into a channel (and back), at safeSlope
    const iw = sp.island, lm = Math.ceil(((r.half + iw + 0.5 + iw) / 2) * (Math.PI / 2) / slope * 1.05);
    for (let tries = 0; tries < 80; tries++) {
      const l = Math.round(rng.range(60, 85)), z0 = Math.round(rng.range(CLEAR + lm + 40, len - 70 - lm - l)), z1 = z0 + l;
      if (r.flags.some((f) => f.z > z0 - FORK_SPREAD - 10 && f.z < z1 + FORK_SPREAD + 10)) continue;
      const f = { z0, z1, iw, lm, side: rng.chance(0.5) ? 1 : -1, zA: z0 - lm, zB: z1 + lm };
      r.narrows = r.narrows.filter((n) => n.z + n.l < f.zA - 10 || n.z - n.l > f.zB + 10);
      r.forks.push(f);
      break;
    }
  }
  // the safe line: eases from one target to the next, never steeper than safeSlope; at a fork it eases to
  // the middle, swings into its channel by the island's nose, follows the channel and swings back to the middle
  const S = r.line, need = (d) => Math.abs(d) * (Math.PI / 2) / slope * 1.05;
  let z = 0, u = 0;
  S.push(0);
  const ease = (to, l) => {
    for (let k = 1; k <= Math.ceil(l); k++) { const t = Math.min(1, k / l); S.push(u + (to - u) * (1 - Math.cos(Math.PI * t)) / 2); }
    z += Math.ceil(l); u = to;
  };
  const chan = (f, z) => f.side * (islandW(f, z) + halfAt(r, z)) / 2;
  const forks = [...r.forks];
  while (z < len + 60) {
    const room = Math.max(0.5, halfAt(r, z) - PR - 1.4);
    const to = Math.max(-room, Math.min(room, rng.range(-room, room)));
    const l = Math.max(18, need(to - u)) + rng.range(0, 20);
    const f = forks[0];
    if (f && z + Math.ceil(l) + need(to) > f.zA) {
      if (f.zA > z) ease(0, f.zA - z);                         // to the middle by where the lines part …
      ease(chan(f, f.z0), f.z0 - z);                            // … into the channel by the island's nose …
      for (let q = f.z0 + 1; q <= f.z1; q++) S.push(chan(f, q)); // … down it …
      z = f.z1; u = S[z];
      ease(0, f.zB - z);                                        // … and back to the middle
      forks.shift();
      continue;
    }
    ease(to, l);
  }
  // keep the line inside the narrows (squeeze it gently towards the middle where the banks pinch)
  for (let i = 0; i < S.length; i++) { if (forkSpan(r, i)) continue; const room = halfAt(r, i) - PR - 1.2; if (Math.abs(S[i]) > room) S[i] = Math.sign(S[i]) * room; }
  // the hazards, each kept clear of the safe line by the margin wherever the raft could meet it
  r.hazards = [];
  const clear = (z) => z < CLEAR || r.flags.some((f) => z >= f.z - 6 && z < f.z + CLEAR) || z > len - 25;
  const busy = (z, gap) => r.hazards.some((h) => Math.abs(h.z - z) < gap) || r.forks.some((f) => z > f.zA - gap && z < f.zB + gap);
  const fits = (h) => { for (let zr = h.z - reachZ(h); zr <= h.z + reachZ(h); zr += 0.05) if (spans(h, zr, r).some(([a, b]) => lineAt(r, zr) + PR + sp.margin > a && lineAt(r, zr) - PR - sp.margin < b)) return false; return true; };
  for (let k = 0; k < sp.falls; k++) {
    for (let tries = 0; tries < 60; tries++) {
      const z = tries >= 30 ? len * rng.range(0.25, 0.85) : len * (sp.falls === 1 ? rng.range(0.4, 0.65) : k === 0 ? rng.range(0.3, 0.45) : rng.range(0.6, 0.72));   // (round a fork if it must)
      if (clear(z - 12) || clear(z + 12) || busy(z, 30)) continue;
      const ln = lineAt(r, z), w = PR + sp.margin + rng.range(0.4, 0.9);
      r.hazards.push({ kind: 'fall', z, a: ln - w, b: ln + w });
      break;
    }
  }
  const place = (n, make) => {
    const want = Math.round(n * len / 100);
    for (let tries = 0, got = 0; got < want && tries < want * 40; tries++) {
      const z = rng.range(CLEAR, len - 25);
      if (clear(z) || busy(z, 16)) continue;
      const h = make(z);
      if (h && fits(h)) { r.hazards.push(h); got++; }
    }
  };
  place(sp.crocs, (z) => {
    const ln = lineAt(r, z), side = Math.abs(ln) > 1 ? -Math.sign(ln) : rng.chance(0.5) ? 1 : -1, h = halfAt(r, z);
    const room = side * (h - 0.6) - ln;                   // how far the bank is from the line on that side
    const reach = Math.min(Math.abs(room) - PR - sp.margin, rng.range(2, 3.4));
    if (reach < 1.2) return null;
    return { kind: 'croc', z, side, xb: side * (h - 0.6), reach };
  });
  place(sp.logs, (z) => {
    const half = rng.range(1.4, 2.4), dir = rng.chance(0.5) ? 1 : -1, s = rng.range(0.1, 0.22) * (11 / r.v) * 1.3;
    // where it is when the raft reaches it: off the line by the margin, on one side or the other
    const ln = lineAt(r, z), off = (rng.chance(0.5) ? 1 : -1) * (half + PR + sp.margin + rng.range(0.1, 1.5));
    const x0 = ln + off, hz = halfAt(r, z);
    if (Math.abs(x0) > hz + half * 0.4) return null;
    return { kind: 'log', z, x0, dir, s, half };
  });
  place(sp.pools, (z) => {
    const R = rng.range(1.8, 2.8), ln = lineAt(r, z), hz = halfAt(r, z);
    const x = ln + (rng.chance(0.5) ? 1 : -1) * (R * 1.3 + PR + sp.margin + rng.range(0, 1.2));
    if (Math.abs(x) > hz - 0.8) return null;
    return { kind: 'pool', z, x, R };
  });
  r.hazards.sort((a, b) => a.z - b.z);
  // the rocks: some close beside the line (a slalom), some anywhere; none in the clear stretches or by a hazard
  const want = Math.round(sp.rocks * len / 100);
  const rockFits = (z, x, rr) => {
    for (let dz = -rr - PL - 1; dz <= rr + PL + 1; dz += 0.25) {
      if (Math.abs(x - lineAt(r, z + dz)) < rr + PR + sp.margin) return false;
      if (forkSpan(r, z + dz) && Math.abs(x - fastAt(r, z + dz)) < rr + PR + sp.margin * FAST_MARGIN) return false;
    }
    for (const f of r.forks) for (let dz = -rr; dz <= rr; dz += 0.25) if (Math.abs(x) - rr * 0.6 < islandW(f, z + dz)) return false;
    return true;
  };
  // the fast channels first: a slalom down the fast line (abreast rocks leave room, as below)
  for (const f of r.forks) for (const fast of [true, false]) {
    const n = Math.round(fast ? sp.fastRocks : sp.safeRocks);
    for (let tries = 0, got = 0; got < n && tries < n * 40; tries++) {
      const z = rng.range(f.z0 + 4, f.z1 - 2), rr = rng.range(0.6, 1.2), fx = fast ? fastAt(r, z) : lineAt(r, z);
      const x = fx + (rng.chance(0.5) ? 1 : -1) * (rr + PR + sp.margin * (fast ? FAST_MARGIN : 1) + rng.range(0, 0.8));
      if (clear(z) || Math.abs(x) > halfAt(r, z) - rr * 0.3 || !rockFits(z, x, rr)) continue;
      if (r.rocks.some((q) => Math.abs(q.z - z) < q.r + rr + PL * 2 && Math.abs(q.x - x) < q.r + rr + 2 * PR + 1.4)) continue;
      r.rocks.push(fast ? { z, x, r: rr, fast } : { z, x, r: rr }); got++;
    }
  }
  const base = r.rocks.length;
  for (let tries = 0; r.rocks.length - base < want && tries < want * 30; tries++) {
    const z = rng.range(CLEAR, len - 25), rr = rng.range(0.6, 1.5), h = halfAt(r, z), ln = lineAt(r, z);
    if (clear(z) || r.hazards.some((h) => Math.abs(h.z - z) < (h.kind === 'fall' ? 14 : h.kind === 'pool' ? 6 : 10))) continue;
    let x;
    if (rng.chance(sp.near)) x = ln + (rng.chance(0.5) ? 1 : -1) * (rr + PR + sp.margin + rng.range(0, 1.6));
    else x = rng.range(-h + rr * 0.5, h - rr * 0.5);
    if (Math.abs(x) > h - rr * 0.3) continue;
    // clear of the safe line by the margin, all along the raft's length (and of the fast line, and off the island)
    if (!rockFits(z, x, rr)) continue;
    // no two rocks side by side with a gap the raft can't fit through comfortably (a tempting trap):
    // rocks abreast leave room for the raft and more, or none at all
    if (r.rocks.some((q) => Math.abs(q.z - z) < q.r + rr + PL * 2 && Math.abs(q.x - x) < q.r + rr + 2 * PR + 1.4)) continue;
    r.rocks.push({ z, x, r: rr });
  }
  r.rocks.sort((a, b) => a.z - b.z);
  // mangoes on the safe line
  for (let z = 60 + rng.range(0, 30); z < len - 30; z += rng.range(35, 60)) if (!forkSpan(r, z)) r.fruit.push({ z, x: lineAt(r, z), got: false });
  // golden mangoes down the fast line
  for (const f of r.forks) for (let z = f.z0 + 8; z < f.z1 - 6; z += 10) r.fruit.push({ z, x: fastAt(r, z), got: false, gold: true });
  r.fruit.sort((a, b) => a.z - b.z);
  // the water: the river's bends (their shape), tongues down clear straight stretches of the line, and
  // eddies below rocks near a bank (made last, so the rest of the river is as before)
  r.bend = (r.rocks[0]?.x || 1) * 3.7 + level;
  r.curve = Math.min(1, 0.35 + level * 0.06);
  r.tongues = []; r.eddies = [];
  if (level >= TONGUE_FROM) {
    const fits = (z, l) => {
      if (r.hazards.some((h) => h.z > z - 8 && h.z < z + l + 8) || r.forks.some((f) => z + l > f.zA - 8 && z < f.zB + 8)) return false;
      for (let u = z; u <= z + l; u += 1) if (Math.abs(lineAt(r, u + 1) - lineAt(r, u)) > safeSlope(r.v * TONGUE_K) * 0.6) return false;   // straight enough to ride at speed
      for (const o of r.rocks) if (o.z > z - 4 && o.z < z + l + 4 && Math.abs(o.x - lineAt(r, o.z)) < o.r + TONGUE_W + 0.3) return false;   // no rock in the tongue
      return true;
    };
    for (let z = CLEAR + rng.range(0, 30); z < len - 60;) {
      const l = rng.range(18, 34);
      if (fits(z, l)) { r.tongues.push({ z0: z, z1: z + l }); z += l + rng.range(45, 90); }
      else z += 6;                                                  // look a little further down for a clear stretch
    }
  }
  if (level >= EDDY_FROM) {
    for (const o of r.rocks) {
      const hz = halfAt(r, o.z);
      if (Math.abs(o.x) < hz - o.r - 2.2 || !rng.chance(0.4)) continue;          // only rocks near a bank
      const l = o.r * 2 + rng.range(3, 6);
      if (r.hazards.some((h) => h.z > o.z - 6 && h.z < o.z + l + 6) || r.forks.some((f) => o.z + o.r * 0.5 + l > f.zA - 1 && o.z < f.zB + 1)) continue;
      r.eddies.push({ z0: o.z + o.r * 0.5, z1: o.z + o.r * 0.5 + l, x: o.x, w: o.r + 0.3, rock: o });
    }
  }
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

// ── Hazards ─────────────────────────────────────────────────
export const CROC_LEN = 2.4;          // a crocodile, nose to tail (it lunges nose first)
const DEPTH = { log: 0.35, croc: 0.5, pool: 0.2, fall: 0.5 };   // half its size along the river (m)
/** How far along the river (from its z) the raft can touch hazard h. */
export const reachZ = (h) => DEPTH[h.kind] + PL * 0.7;
const ease = (t) => 1 - (1 - t) * (1 - t);

/** Where a log is across the river when the raft is at zr (its middle). */
export function logAt(h, zr, r) {
  const lim = halfAt(r, h.z) + h.half * 0.4;
  return Math.max(-lim, Math.min(lim, h.x0 + h.dir * h.s * (zr - h.z)));
}
/** How far out a crocodile has lunged (0..1) when the raft is at zr, and where its nose is. */
export function crocAt(h, zr) {
  const k = ease(Math.max(0, Math.min(1, (zr - (h.z - LUNGE)) / LUNGE_L)));
  return { k, nose: h.xb - h.side * h.reach * k };
}
/** The stretches across the river that hazard h blocks when the raft is at zr: [[from, to], …]. */
export function spans(h, zr, r) {
  if (h.kind === 'log') { const x = logAt(h, zr, r); return [[x - h.half, x + h.half]]; }
  if (h.kind === 'croc') { const n = crocAt(h, zr).nose, t = n + h.side * CROC_LEN; return [[Math.min(n, t), Math.max(n, t)]]; }
  if (h.kind === 'pool') return [[h.x - 0.15, h.x + 0.15]];
  return [[-99, h.a], [h.b, 99]];                                       // a waterfall's ledge either side of its chute
}
/** Does the raft at (x, zr) touch hazard h? */
export function hazardHits(h, x, zr, r) {
  if (Math.abs(zr - h.z) >= reachZ(h)) return false;
  return spans(h, zr, r).some(([a, b]) => x + PR > a && x - PR < b);
}
/** How far the raft at (x, zr) is from hazard h, across (m): negative when it touches. */
export function hazardRoom(h, x, zr, r) {
  if (Math.abs(zr - h.z) >= reachZ(h)) return Infinity;
  let m = Infinity;
  for (const [a, b] of spans(h, zr, r)) m = Math.min(m, x < a ? a - x - PR : x > b ? x - b - PR : -PR);
  return m;
}
/** A whirlpool's drag on the raft at (x, z): metres per second across (0 outside its reach). */
export function poolPull(h, x, z) {
  const d = Math.hypot(x - h.x, (z - h.z) * 0.8), R = h.R * 1.3;
  if (d >= R || Math.abs(x - h.x) < 1e-6) return 0;
  return Math.sign(h.x - x) * POOL_PULL * Math.sqrt(1 - d / R);
}

// ── The water ───────────────────────────────────────────────
/** How far the river has swung across by z (m): its bends. */
export const bendAt = (r, z) => 7 * Math.sin(z / 75 + r.bend) + 3 * Math.sin(z / 31 + r.bend * 2.3) + 1.2 * Math.sin(z / 13 + r.bend * 5.1);
/** How the water moves a raft at (x, z): { k: its speed as a share of the river's, push: m/s across,
 *  tongue, eddy, pillow }. */
export function waterAt(r, x, z) {
  const w = { k: 1, push: 0, tongue: null, eddy: null, pillow: null, fast: null };
  const f = forkAt(r, z);
  if (f && Math.sign(x) === -f.side) { w.k = 1 + (FORK_K - 1) * Math.min(1, (z - f.z0) / 10, (f.z1 - z) / 10); w.fast = f; }   // fast water
  if (r.bend != null) {                                       // a bend pushes to the outside
    const c = (bendAt(r, z + 6) - 2 * bendAt(r, z) + bendAt(r, z - 6)) / 36;
    w.push -= Math.max(-1.6, Math.min(1.6, c * CURVE_K)) * r.curve;
  }
  for (const t of r.tongues || []) if (z >= t.z0 && z < t.z1) {
    const d = Math.abs(x - lineAt(r, z));
    if (d < TONGUE_W) { const e = Math.min(1, (z - t.z0) / 6, (t.z1 - z) / 6); w.k = 1 + (TONGUE_K - 1) * e; w.tongue = t; }
  }
  for (const e of r.eddies || []) if (z >= e.z0 && z < e.z1 && Math.abs(x - e.x) < e.w + PR) {
    w.k = Math.min(w.k, EDDY_K); w.push += Math.sign(e.x - x) * EDDY_PULL * Math.min(1, Math.abs(e.x - x) / 0.6); w.eddy = e;
  }
  for (const o of r.rocks) {
    if (o.z < z + 0.2) continue;
    if (o.z > z + o.r + 3) break;
    const d = Math.abs(x - o.x), reach = o.r + PR + 0.8;
    if (d < reach && o.z - z > o.r * 0.3) { w.push += Math.sign(x - o.x || 1) * PILLOW * (1 - d / reach); w.pillow = o; }
  }
  return w;
}

/** The paddles turn the raft (with none, the turning dies away and the current swings it straight),
 *  and the current pushes an angled raft across (a ferry). Changes p.th, p.om and p.vx. */
export function paddle(p, dir, dt) {
  if (dir) p.om = Math.max(-TURN_MAX, Math.min(TURN_MAX, p.om + dir * TURN_ACC * dt));
  else p.om = p.om * Math.exp(-SPIN_DAMP * dt) - p.th * ALIGN * dt;
  p.th += p.om * dt;
  if (Math.abs(p.th) > TURN_LIM) { p.th = Math.sign(p.th) * TURN_LIM; if (p.om * p.th > 0) p.om = 0; }
  p.vx += (FERRY * Math.sin(p.th) - p.vx) * (1 - Math.exp(-FERRY_K * dt));
}

/** The paddle that turns the raft towards crossing at `want` m/s (−1 left, 0, +1 right): how a good
 *  paddler would do it (used by the checker, the tests and the bots). */
export function paddleFor(p, want) {
  const lim = Math.sin(TURN_LIM), th = Math.asin(Math.max(-lim, Math.min(lim, want / FERRY)));
  const e = th - p.th - p.om * 0.3;
  return Math.abs(e) < 0.02 ? 0 : Math.sign(e);
}
/** The crossing speed that keeps a raft at x on a way that is at `to` here and slopes `slope` m/m. */
export const followSpeed = (p, to, slope) => slope * p.v + 2.2 * (to - p.x);

export class RiverSim {
  constructor(river) { this.r = river; this.lost = 0; this.start(0); }
  /** Start (again) at z, in the middle of the safe line's water there. */
  start(z) {
    this.p = { z, x: lineAt(this.r, z), vx: 0, v: this.r.v, k: 1, bumpT: 0, steer: 0, pool: null, th: 0, om: 0, water: null, boostT: 0, boostE: 0, boostCD: 0 };
    for (const f of this.r.forks || []) { f.took = null; f.passed = f.z1 < z; }
    for (const h of this.r.hazards || []) { h.shot = h.z < z; h.woke = h.z - LUNGE < z; }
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
  /** One step. dir = −1 (left), 0, +1 (right). Returns events: bank, flag, fruit, flip, fall, croc, fork
   *  (the raft has picked a channel: way 'fast' or 'safe'), forkout (it has come out of the fork), boost, finish.
   *  boost: both oars at once (a burst of speed, when the oars are ready). */
  step(dir, dt = STEP, boost = false) {
    const p = this.p, r = this.r, ev = [];
    if (this.done || this.flipped) return ev;
    p.steer = dir;
    // a boost: both oars at once (ready again BOOST_WAIT s after the last one ended)
    if (p.boostT > 0) p.boostT = Math.max(0, p.boostT - dt); else if (p.boostCD > 0) p.boostCD = Math.max(0, p.boostCD - dt);
    if (boost && p.boostT <= 0 && p.boostCD <= 0) { p.boostT = BOOST_T; p.boostCD = BOOST_WAIT; ev.push({ type: 'boost' }); }
    p.boostE += ((p.boostT > 0 ? 1 : 0) - p.boostE) * (1 - Math.exp(-5 * dt));
    paddle(p, dir, dt);
    // the current carries it on (slower for a moment after a bank)
    if (p.bumpT > 0) p.bumpT = Math.max(0, p.bumpT - dt);
    const w = waterAt(r, p.x, p.z);
    p.water = w;
    p.k += (w.k - p.k) * (1 - Math.exp(-SPEED_K * dt));
    p.v = r.v * p.k * (1 + (BOOST_K - 1) * p.boostE) * (1 - (1 - BUMP_K) * (p.bumpT / BUMP_T));
    p.z += p.v * dt; p.x += (p.vx + w.push) * dt; p.pool = null;
    // the banks
    const h = halfAt(r, p.z) - PR;
    if (Math.abs(p.x) > h) {
      const side = Math.sign(p.x);
      p.x = side * h; p.vx = -side * BUMP_VX; p.om = -side * 1.2; p.th *= 0.4;   // bounced off, spun away
      if (p.bumpT < BUMP_T * 0.5) ev.push({ type: 'bank', side });
      p.bumpT = BUMP_T;
    }
    // a fork's island: land, like a bank
    for (const f of r.forks || []) {
      const iw = islandW(f, p.z);
      if (iw > 0 && Math.abs(p.x) < iw + PR) {
        const side = Math.sign(p.x) || f.side;
        p.x = side * (iw + PR); p.vx = side * BUMP_VX; p.om = side * 1.2; p.th *= 0.4;
        if (p.bumpT < BUMP_T * 0.5) ev.push({ type: 'bank', side: -side, island: true });
        p.bumpT = BUMP_T;
      }
      if (f.took == null && p.z >= f.z0 + FORK_TIP) { f.took = Math.sign(p.x) === -f.side ? 'fast' : 'safe'; ev.push({ type: 'fork', fork: f, way: f.took }); }
      if (!f.passed && p.z >= f.z1) { f.passed = true; ev.push({ type: 'forkout', fork: f, way: f.took }); }
    }
    // the hazards near the raft (a whirlpool drags it first)
    for (const h of r.hazards || []) {
      if (h.z > p.z + 12) break;
      if (h.z < p.z - 12) continue;
      if (h.kind === 'pool') { const pull = poolPull(h, p.x, p.z); if (pull) { p.x += pull * dt; p.pool = h; } }
      if (hazardHits(h, p.x, p.z, r)) { this.flipped = true; ev.push({ type: 'flip', hazard: h }); return ev; }
      if (h.kind === 'fall' && !h.shot && p.z >= h.z + reachZ(h)) { h.shot = true; ev.push({ type: 'fall', hazard: h }); }
      if (h.kind === 'croc' && !h.woke && p.z >= h.z - LUNGE) { h.woke = true; ev.push({ type: 'croc', hazard: h }); }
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
