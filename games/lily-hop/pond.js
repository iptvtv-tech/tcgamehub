// ─────────────────────────────────────────────────────────────
//  LILY HOP — the rules, the solver and the pond generator (pure functions, no drawing).
//
//  A pond is a grid with lily pads on some squares. The frog sits on one. A hop goes up, down, left
//  or right to the NEAREST pad still floating in that line, over any water and over pads that have
//  already sunk. The pad the frog leaves sinks. Use every pad once and finish on the golden lotus.
//
//  PAD TYPES (the signature, 14 Dec 2026), pads[i].k:
//    'double' (from DOUBLE_FROM)  a thick pad: the first time the frog leaves it, it only cracks; it sinks
//                                 when the frog leaves it the second time (so it must be visited twice)
//    'leap'   (from LEAP_FROM)    a frog-leap flower: a hop from it jumps the nearest floating pad and lands
//                                 on the next one in that line
//    'spin'   (from SPIN_FROM)    a spinning pad: landing on it turns the frog a quarter turn clockwise and
//                                 it hops on at once that way (if a pad is there; if not, it stays)
//    'drift'  (from DRIFT_FROM)   a drifting pad (stage 2): it moves one square along its lane after every
//                                 hop, to the end and back (pads[i].lane = { ax: 'x'|'y', a, b, ph }); the
//                                 frog rides it when it sits on it. Where it is depends on the hops taken
//
//  board = { w, h, pads: [{ x, y, k? }], start, lotus }   (pads by index; lotus is the last pad to land on)
//  state = { f, sunk, cr, n, t, via? }   (f = the frog's pad; sunk = bitmask of sunk pads; cr = bitmask of
//                                      cracked double pads; n = departures so far; t = hops so far, which
//                                      sets where the drifting pads are; via = pads a hop touched)
// ─────────────────────────────────────────────────────────────
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_NAMES = Object.keys(DIRS);
export const MAX_PADS = 30;                    // the sunk set is a 31-bit mask
export const DOUBLE_FROM = 4, LEAP_FROM = 8, DRIFT_FROM = 10, SPIN_FROM = 13;
const CW = { up: 'right', right: 'down', down: 'left', left: 'up' };

const BITS = Array.from({ length: 32 }, (_, i) => 2 ** i), bit = (i) => BITS[i];
const has = (mask, i) => (mask & BITS[i]) !== 0;               // masks stay under 2^30 (MAX_PADS)
export const popcount = (mask) => { let n = 0; while (mask) { n += mask % 2; mask = Math.floor(mask / 2); } return n; };

/** Where pad p is after t hops: [x, y] (a drifting pad goes along its lane to the end and back). */
export function posAt(p, t) {
  if (!p.lane) return [p.x, p.y];
  const { ax, a, b, ph } = p.lane, L = b - a, m = (ph + t) % (2 * L), c = a + (m <= L ? m : 2 * L - m);
  return ax === 'x' ? [c, p.y] : [p.x, c];
}
/** Which way a drifting pad moves on the next hop: 'up' | 'down' | 'left' | 'right' (null if it doesn't drift). */
export function driftDir(p, t) {
  if (!p.lane) return null;
  const [x0, y0] = posAt(p, t), [x1, y1] = posAt(p, t + 1);
  return x1 > x0 ? 'right' : x1 < x0 ? 'left' : y1 > y0 ? 'down' : 'up';
}
/** The squares of a drifting pad's lane. */
export function laneSquares(p) {
  const out = [];
  for (let c = p.lane.a; c <= p.lane.b; c++) out.push(p.lane.ax === 'x' ? [c, p.y] : [p.x, c]);
  return out;
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
/** Index the board's squares (once per board): the pads that stay put by square, the drifting ones apart. */
export function prepare(B) {
  if (B.at) return B;
  B.at = new Map(); B.drift = [];
  B.pads.forEach((p, i) => (p.lane ? B.drift.push(i) : B.at.set(p.y * B.w + p.x, i)));
  B.dbl = B.pads.map((p, i) => (p.k === 'double' ? i : -1)).filter((i) => i >= 0);
  B.period = B.drift.reduce((P, i) => { const q = 2 * (B.pads[i].lane.b - B.pads[i].lane.a); return P * q / gcd(P, q); }, 1);
  return B;
}
/** The pad afloat on square (x, y) after t hops, or undefined. */
function padOn(B, s, x, y) {
  const i = B.at.get(y * B.w + x);
  if (i !== undefined) return i;
  for (const j of B.drift) { if (has(s.sunk, j)) continue; const [px, py] = posAt(B.pads[j], s.t || 0); if (px === x && py === y) return j; }
  return undefined;
}
export const startState = (B) => ({ f: B.start, sunk: 0, cr: 0, n: 0, t: 0 });
export const kindOf = (B, i) => B.pads[i].k || null;
export const cracked = (s, i) => has(s.cr || 0, i);

/** Where a hop from state s in direction d lands (a pad index), or -1. */
export function target(B, s, d, from = s.f) {
  prepare(B);
  const [dx, dy] = DIRS[d], p = B.pads[from], [px, py] = posAt(p, s.t || 0);
  let skip = p.k === 'leap' ? 1 : 0;                               // a frog-leap flower jumps the nearest pad
  for (let x = px + dx, y = py + dy; x >= 0 && y >= 0 && x < B.w && y < B.h; x += dx, y += dy) {
    const i = padOn(B, s, x, y);
    if (i !== undefined && !has(s.sunk, i) && i !== from) { if (skip) { skip--; continue; } return i; }
  }
  return -1;
}
/** Leave pad i: a double pad only cracks the first time; anything else sinks. */
const leave = (s, i) => (kindOfPad(s.B, i) === 'double' && !has(s.cr, i) ? { sunk: s.sunk, cr: s.cr + bit(i) } : { sunk: s.sunk + bit(i), cr: s.cr });
const kindOfPad = (B, i) => B.pads[i].k;
/** Hop: the new state, or null when there is nothing to land on that way. A spinning pad turns the frog
 *  and hops it on at once (s.via lists every pad the hop touched, the last being where it ends). */
export function hop(B, s, d) {
  let t = target(B, s, d);
  if (t < 0) return null;
  let st = { B, sunk: s.sunk, cr: s.cr || 0 }, f = s.f, n = (s.n || 0) + 1, via = [t];
  ({ sunk: st.sunk, cr: st.cr } = leave(st, f));
  for (let guard = 0; B.pads[t].k === 'spin' && guard < 40; guard++) {
    d = CW[d];
    const t2 = target(B, { sunk: st.sunk, t: s.t || 0 }, d, t);
    if (t2 < 0) break;
    ({ sunk: st.sunk, cr: st.cr } = leave(st, t)); n++;
    t = t2; via.push(t);
  }
  return { f: t, sunk: st.sunk, cr: st.cr, n, t: (s.t || 0) + 1, via };      // then the drifting pads move
}
export const won = (B, s) => s.f === B.lotus && popcount(s.sunk) === B.pads.length - 1;
export const moves = (B, s) => DIR_NAMES.filter((d) => target(B, s, d) >= 0);

/** The hops from s that clear the pond: { moves: [dir…], seen } or null (seen = positions looked at). */
export function solve(B, s = startState(B), cap = 3e6) {
  prepare(B);
  const dead = new Map(); let seen = 0;                  // (cracked pads, frog) → the sunk sets that fail
  const path = [];
  const go = (st) => {
    if (won(B, st)) return true;
    if (st.f === B.lotus) return false;                   // on the lotus too soon: leaving it sinks it
    const k1 = ((st.cr || 0) * 32 + st.f) * B.period + (st.t || 0) % B.period;
    let bad = dead.get(k1);
    if (!bad) dead.set(k1, (bad = new Set()));
    if (bad.has(st.sunk) || ++seen > cap) return false;
    if (stranded(B, st)) { bad.add(st.sunk); return false; }
    for (const d of DIR_NAMES) {
      const n = hop(B, st, d);
      if (n && (path.push(d), go(n))) return true;
      if (n) path.pop();
    }
    bad.add(st.sunk);
    return false;
  };
  return go(s) ? { moves: path, seen } : null;
}
/** A pad still afloat with no other pad afloat in its row or column can never be landed on again. */
function stranded(B, st) {
  const rows = new Array(B.h).fill(0), cols = new Array(B.w).fill(0), up = [];
  for (let i = 0; i < B.pads.length; i++) {
    if (has(st.sunk, i)) continue;
    const p = B.pads[i];
    if (p.lane) { for (const [x, y] of laneSquares(p)) { rows[y]++; cols[x]++; } continue; }   // anywhere on its lane
    rows[p.y]++; cols[p.x]++; up.push(p);
  }
  for (const p of up) if (rows[p.y] === 1 && cols[p.x] === 1) return true;
  return false;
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
    double: level < DOUBLE_FROM ? 0 : level < 12 ? 1 : 2,  // pad types
    leap: level < LEAP_FROM ? 0 : level < 15 ? 1 : 2,
    spin: level < SPIN_FROM ? 0 : level < 17 ? 1 : 2,
    drift: level < DRIFT_FROM ? 0 : level < 16 ? 1 : 2,    // drifting pads, lanes of up to driftLen + 1 squares
    driftLen: level < 14 ? 1 : 2,
  };
}

/** One random pond with a known way through, pad types and all: the frog's path is drawn first, hop by
 *  hop, by the real rules. Pads not landed on yet float, so a hop stops at the first one in its line (a
 *  frog-leap flower jumps it); squares a hop crosses stay water for good (the corridor), and a pad is only
 *  ever put down on a square no earlier hop crossed. A double pad stays afloat after its first visit and
 *  must be landed on again; a spinning pad hops the frog on at once, or, when it stays, its whole line
 *  stays water. A drifting pad gets a lane of its own (no other pad ever on it) and a phase that puts it
 *  where the frog lands, and only if no earlier hop crossed the square where it was at that hop. The path
 *  ends on a plain pad with nothing left afloat: that pad is the lotus. */
function draw(sp, rng) {
  const { w, h } = sp, inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  for (let attempt = 0; attempt < 400; attempt++) {
    const pads = [], at = new Map(), corridor = new Set(), afloat = new Set(), reserved = new Set(), hist = [], drifts = [];
    let T = 0;                                                // hops so far: where the drifting pads are
    const quota = { double: sp.double || 0, leap: sp.leap || 0, spin: sp.spin || 0 };
    let driftLeft = sp.drift || 0;
    const kindFor = () => {                                   // spread the types over the middle of the path
      const left = sp.pads - pads.length - 1, need = quota.double + quota.leap + quota.spin;
      if (!need || left < 2 || pads.length < 2) return undefined;
      if (rng.next() > need / (left - 1)) return undefined;
      const ks = Object.keys(quota).filter((k) => quota[k] > 0), k = ks[rng.int(0, ks.length - 1)];
      quota[k]--; return k;
    };
    const put = (x, y, k) => { const i = pads.length; pads.push(k ? { x, y, k } : { x, y }); at.set(y * w + x, i); afloat.add(i); return i; };
    const posNow = (i) => posAt(pads[i], T);
    const driftAt = (c) => { for (const j of drifts) { if (!afloat.has(j)) continue; const [x, y] = posNow(j); if (y * w + x === c) return j; } return undefined; };
    // a drifting pad landed on at (x, y) now, if a lane fits: never over a pad or another lane, and never
    // where an earlier hop crossed at that hop's time
    const drifter = (x, y) => {
      const L = rng.int(1, sp.driftLen || 2), ax = rng.next() < 0.5 ? 'x' : 'y', here = ax === 'x' ? x : y;
      const a = here - rng.int(0, L), b = a + L, lim = ax === 'x' ? w : h;
      if (a < 0 || b >= lim) return null;
      const sq = []; for (let c = a; c <= b; c++) sq.push(ax === 'x' ? y * w + c : c * w + x);
      if (sq.some((c) => at.has(c) || reserved.has(c))) return null;
      const phs = []; for (let ph = 0; ph < 2 * L; ph++) { const p = { x, y, lane: { ax, a, b, ph } }, [px, py] = posAt(p, T); if (px === x && py === y) phs.push(ph); }
      const ph = phs[rng.int(0, phs.length - 1)], p = { x, y, k: 'drift', lane: { ax, a, b, ph } };
      for (const e of hist) { const [px, py] = posAt(p, e.T); if (e.sq.includes(py * w + px)) return null; }
      [p.x, p.y] = posAt(p, 0);
      const i = pads.length; pads.push(p); afloat.add(i); drifts.push(i); for (const c of sq) reserved.add(c);
      driftLeft--;
      return i;
    };
    const cracked = new Set();
    const leaveIt = (i) => { if (pads[i].k === 'double' && !cracked.has(i)) cracked.add(i); else afloat.delete(i); };
    // the ways on from pad f in direction d: [{ land: idx | {x,y}, jump: idx | {x,y} | null, cross: [squares] }]
    const ways = (f, d, skip, room) => {
      const [dx, dy] = DIRS[d], out = [];
      const walk = (x, y, k, skip, jump, cross) => {
        for (; inside(x, y); x += dx, y += dy, k++) {
          const c = y * w + x, si = at.get(c), di = si === undefined ? driftAt(c) : undefined, i = si ?? di;
          if (i !== undefined && i !== f && afloat.has(i)) {   // the first pad afloat stops the hop
            if (skip) { walk(x + dx, y + dy, k + 1, 0, i, cross.slice()); return; }
            out.push({ d, land: i, jump, cross }); return;
          }
          if (i === undefined && !corridor.has(c) && !reserved.has(c)) {   // open water: a new pad could go here
            if (skip) { if (room >= 2 && k <= sp.reach) walk(x + dx, y + dy, k + 1, 0, { x, y }, cross.slice()); }
            else if (k <= sp.reach + (jump ? 1 : 0) && room >= (jump && !Number.isInteger(jump) ? 2 : 1)) out.push({ d, land: { x, y }, jump, cross: cross.slice() });
          }
          if (i === undefined) cross.push(c);
        }
      };
      const [px, py] = posNow(f);
      walk(px + dx, py + dy, 1, skip, null, []);
      return out;
    };
    const take = (o) => {                                     // carry out a chosen way; returns the pad landed on
      for (const c of o.cross) corridor.add(c);
      hist.push({ T, sq: o.cross });
      if (o.jump && !Number.isInteger(o.jump)) put(o.jump.x, o.jump.y);
      if (Number.isInteger(o.land)) return o.land;
      const left = sp.pads - pads.length - 1;
      if (driftLeft > 0 && pads.length >= 2 && left >= 2 && rng.next() < driftLeft / (left - 1) * 2) {
        const i = drifter(o.land.x, o.land.y);
        if (i !== null) return i;
      }
      return put(o.land.x, o.land.y, kindFor());
    };
    let f = put(rng.int(0, w - 1), rng.int(0, h - 1)), ok = false;
    for (let step = 0; step < 120; step++) {
      const room = sp.pads - pads.length;
      if (!room && afloat.size === 1 && !pads[f].k) { ok = true; break; }
      let opts = [];
      for (const d of DIR_NAMES) opts.push(...ways(f, d, pads[f].k === 'leap' ? 1 : 0, room));
      if (!opts.length) break;
      const back = opts.filter((o) => Number.isInteger(o.land));      // landing on a pad already there: favour it
      const o = back.length && rng.next() < 0.5 ? back[rng.int(0, back.length - 1)] : opts[rng.int(0, opts.length - 1)];
      leaveIt(f); f = take(o);
      let d = o.d;
      for (let g = 0; pads[f].k === 'spin' && g < 40; g++) {       // a spinning pad hops the frog on at once
        d = CW[d];
        const on = ways(f, d, 0, sp.pads - pads.length), forced = on.filter((q) => Number.isInteger(q.land));
        if (forced.length) { leaveIt(f); f = take(forced[0]); continue; }
        if (on.length && rng.next() < 0.75) { leaveIt(f); f = take(on[rng.int(0, on.length - 1)]); continue; }
        // it stays: nothing may ever float in that line while the frog could land here … the line stays water
        const [dx, dy] = DIRS[d], [fx, fy] = posNow(f), line = [];
        for (let x = fx + dx, y = fy + dy; inside(x, y); x += dx, y += dy) if (!at.has(y * w + x)) { corridor.add(y * w + x); line.push(y * w + x); }
        hist.push({ T, sq: line });
        break;
      }
      T++;                                                              // the drifting pads move
    }
    if (!ok) continue;
    if (Object.values(quota).some((q) => q > 0) || driftLeft > 0) continue;   // every pad type the level asks for
    return { w, h, pads, start: 0, lotus: f };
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
    const Q = { w: B.w, h: B.h, pads, start: order.indexOf(0), lotus: order.indexOf(B.lotus) };
    const m = measureBoard(Q);
    if (!m) continue;
    const score = -Math.abs(m.ruinous - sp.ruin) * 1000 + Math.min(999, m.seen / 10);
    if (!best || score > best.score) best = { B: Q, m, score };
    if (m.ruinous === sp.ruin && t >= (sp.spin ? 2 : 6)) break;     // typed ponds take longer to read: fewer tries
  }
  return prepare(best.B);
}
