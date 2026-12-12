// ─────────────────────────────────────────────────────────────
//  LILY HOP — the rules, the solver and the pond generator (pure functions, no drawing).
//
//  A pond is a grid with lily pads on some squares. The frog sits on one. A hop goes up, down, left
//  or right to the NEAREST pad still floating in that line, over any water and over pads that have
//  already sunk. The pad the frog leaves sinks. Use every pad once and finish on the golden lotus.
//
//  board = { w, h, pads: [{ x, y }], start, lotus }   (pads by index; lotus is the last pad to land on)
//  state = { f, sunk }                                 (f = the frog's pad; sunk = bitmask of sunk pads)
// ─────────────────────────────────────────────────────────────
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_NAMES = Object.keys(DIRS);
export const MAX_PADS = 30;                    // the sunk set is a 31-bit mask

const bit = (i) => 2 ** i;
const has = (mask, i) => Math.floor(mask / bit(i)) % 2 === 1;
export const popcount = (mask) => { let n = 0; while (mask) { n += mask % 2; mask = Math.floor(mask / 2); } return n; };

/** Index the board's squares (once per board). */
export function prepare(B) {
  if (B.at) return B;
  B.at = new Map(B.pads.map((p, i) => [p.y * B.w + p.x, i]));
  return B;
}
export const startState = (B) => ({ f: B.start, sunk: 0 });

/** Where a hop from state s in direction d lands (a pad index), or -1. */
export function target(B, s, d) {
  prepare(B);
  const [dx, dy] = DIRS[d], p = B.pads[s.f];
  for (let x = p.x + dx, y = p.y + dy; x >= 0 && y >= 0 && x < B.w && y < B.h; x += dx, y += dy) {
    const i = B.at.get(y * B.w + x);
    if (i !== undefined && !has(s.sunk, i)) return i;
  }
  return -1;
}
/** Hop: the new state, or null when there is nothing to land on that way. */
export function hop(B, s, d) {
  const t = target(B, s, d);
  return t < 0 ? null : { f: t, sunk: s.sunk + bit(s.f) };
}
export const won = (B, s) => s.f === B.lotus && popcount(s.sunk) === B.pads.length - 1;
export const moves = (B, s) => DIR_NAMES.filter((d) => target(B, s, d) >= 0);

/** The hops from s that clear the pond: { moves: [dir…], seen } or null (seen = positions looked at). */
export function solve(B, s = startState(B), cap = 3e6) {
  const dead = new Set(); let seen = 0;
  const path = [];
  const go = (st) => {
    if (won(B, st)) return true;
    if (st.f === B.lotus) return false;                   // on the lotus too soon: leaving it sinks it
    const key = st.f * 2 ** 31 + st.sunk;
    if (dead.has(key) || ++seen > cap) return false;
    for (const d of DIR_NAMES) {
      const n = hop(B, st, d);
      if (n && (path.push(d), go(n))) return true;
      if (n) path.pop();
    }
    dead.add(key);
    return false;
  };
  return go(s) ? { moves: path, seen } : null;
}
/** Can the pond still be cleared from s? */
export const alive = (B, s) => !!solve(B, s, 2e5);

/** The difficulty yardstick: along one way through, how many hops offer a move after which the pond
 *  can't be cleared any more (RUINOUS), and how many positions the solver looked at. */
export function measureBoard(B) {
  const sol = solve(B);
  if (!sol) return null;
  let s = startState(B), ruinous = 0, traps = 0;
  for (const d of sol.moves) {
    const bad = moves(B, s).filter((e) => e !== d && !alive(B, hop(B, s, e)));
    if (bad.length) ruinous++;
    traps += bad.length;
    s = hop(B, s, d);
  }
  return { ruinous, traps, seen: sol.seen, par: sol.moves.length };
}

// ── Ponds ───────────────────────────────────────────────────
/** The difficulty curve: pond size, pads, the longest hop the generator draws, and the ruinous hops
 *  it aims for (it keeps the candidate nearest that). */
export function levelSpec(level) {
  const size = level <= 3 ? 5 : level <= 9 ? 6 : 7;
  return {
    w: size, h: size,
    pads: Math.min(26, 4 + Math.ceil(level * 1.1)),       // 6 on level 1 … 26 from level 20
    reach: level <= 2 ? 2 : level <= 8 ? 3 : 4,
    ruin: Math.min(9, Math.floor((level - 1) * 0.5)),     // 0 on levels 1–2, 4 by level 9, 9 from level 19
    tries: 24,
  };
}

/** One random pond with a known way through: the frog's path is drawn first, hop by hop, never putting
 *  a later pad between two earlier ones (it would be in the way). The path's last pad is the lotus. */
function draw(sp, rng) {
  const { w, h } = sp;
  for (let attempt = 0; attempt < 200; attempt++) {
    const taken = new Set(), corridor = new Set(), pads = [];
    let x = rng.int(0, w - 1), y = rng.int(0, h - 1);
    pads.push({ x, y }); taken.add(y * w + x);
    let ok = true;
    for (let i = 1; i < sp.pads && ok; i++) {
      const opts = [];
      for (const d of DIR_NAMES) for (let k = 1; k <= sp.reach; k++) {
        const [dx, dy] = DIRS[d], nx = x + dx * k, ny = y + dy * k;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) break;
        const c = ny * w + nx;
        if (taken.has(c)) continue;                         // a sunk pad: hop over it to further squares
        if (corridor.has(c)) continue;                     // a square an earlier hop crosses must stay water
        // every square crossed must be water or an earlier (sunk) pad — true by construction — and
        // must not become a pad later
        opts.push({ d, k, nx, ny });
        // the nearest new square in this line is where a hop would land if it were a pad, so a pad
        // further on would need this one to stay water: allowed (it is added to the corridor)
      }
      if (!opts.length) { ok = false; break; }
      const o = opts[rng.int(0, opts.length - 1)];
      const [dx, dy] = DIRS[o.d];
      for (let k = 1; k < o.k; k++) corridor.add((y + dy * k) * w + (x + dx * k));
      x = o.nx; y = o.ny;
      pads.push({ x, y }); taken.add(y * w + x);
    }
    if (!ok) continue;
    // (a square crossed on the way may hold an EARLIER pad: by then it has sunk)
    return { w, h, pads, start: 0, lotus: pads.length - 1 };
  }
  return null;
}

/** Build the pond for a level (rng = the engine's seeded one). Tries a few and keeps the one whose
 *  ruinous hops are nearest the curve's aim (ties: more positions to think through). */
export function makePond(level, rng) {
  const sp = levelSpec(level);
  let best = null;
  for (let t = 0; t < sp.tries; t++) {
    const B = draw(sp, rng);
    if (!B) continue;
    // shuffle the pad order so pad numbers give nothing away (start and lotus follow)
    const order = B.pads.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = rng.int(0, i); [order[i], order[j]] = [order[j], order[i]]; }
    const pads = order.map((i) => B.pads[i]);
    const Q = { w: B.w, h: B.h, pads, start: order.indexOf(0), lotus: order.indexOf(B.pads.length - 1) };
    const m = measureBoard(Q);
    if (!m) continue;
    const score = -Math.abs(m.ruinous - sp.ruin) * 1000 + Math.min(999, m.seen / 10);
    if (!best || score > best.score) best = { B: Q, m, score };
    if (m.ruinous === sp.ruin && t >= 6) break;
  }
  return prepare(best.B);
}
