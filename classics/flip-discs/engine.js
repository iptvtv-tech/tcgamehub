// ─────────────────────────────────────────────────────────────
//  FLIP DISCS — the computer opponent. Alpha-beta search on the squares that flip, best-looking first;
//  a position is weighed by where the discs stand (corners are gold, the squares next to an empty corner
//  are poison), how many moves each side has, and the corners held. Near the end it counts exactly.
//    Easy    one move ahead on the square weights, with a wobble: it grabs discs and walks into traps.
//    Medium  three moves ahead, the last 8 squares counted exactly.
//    Hard    as deep as it can in about a second, the last 14 squares counted exactly.
//  think(state, { level, rng, timeMs }) → { steps: [{ sq } | { pass: true }], score, depth }
// ─────────────────────────────────────────────────────────────
import { flips, placesFor, moves } from './rules.js';

export const LEVELS = {
  easy:   { depth: 1, noise: 30, greedy: 0.6 },
  medium: { depth: 3, exact: 8, nodes: 80000 },
  hard:   { depth: 30, exact: 14, nodes: 3e6, time: true },
  hint:   { depth: 30, exact: 12, nodes: 1e6, time: true },
};
const W = [
  120, -25, 20, 5, 5, 20, -25, 120,
  -25, -45, -5, -5, -5, -5, -45, -25,
  20, -5, 15, 3, 3, 15, -5, 20,
  5, -5, 3, 3, 3, 3, -5, 5,
  5, -5, 3, 3, 3, 3, -5, 5,
  20, -5, 15, 3, 3, 15, -5, 20,
  -25, -45, -5, -5, -5, -5, -45, -25,
  120, -25, 20, 5, 5, 20, -25, 120,
];
const CORNERS = [[0, 1, 8, 9], [7, 6, 15, 14], [56, 57, 48, 49], [63, 62, 55, 54]];
const ORDER = [...Array(64).keys()].sort((a, b) => W[b] - W[a]);

function evaluate(cells, side) {
  const me = side + 1, them = 2 - side;
  let pos = 0, mine = 0, theirs = 0;
  // squares next to a corner only hurt while the corner is empty
  const w = W.slice();
  for (const [c, ...near] of CORNERS) if (cells[c]) for (const n of near) w[n] = 4;
  for (let i = 0; i < 64; i++) { const v = cells[i]; if (v === me) { pos += w[i]; mine++; } else if (v === them) { pos -= w[i]; theirs++; } }
  const mob = placesFor(cells, side).length - placesFor(cells, 1 - side).length;
  const empty = 64 - mine - theirs;
  return pos + mob * 8 + (empty < 16 ? (mine - theirs) * 3 : 0);
}

export function think(state, { level = 'medium', rng = Math.random, timeMs = 0 } = {}) {
  const L = typeof level === 'string' ? LEVELS[level] || LEVELS.medium : level;
  const legal = moves(state);
  if (!legal.length) return { steps: [], score: 0, depth: 0 };
  if (legal[0].pass) return { steps: [{ pass: true }], score: 0, depth: 0 };
  const cells = state.cells.slice();
  const empties = cells.filter((v) => !v).length;
  let nodes = 0, stop = false;
  const t0 = Date.now(), budget = L.time ? (timeMs || 1000) : 0;
  const tick = () => { if ((++nodes & 511) === 0 && ((budget && Date.now() - t0 > budget) || nodes > (L.nodes || Infinity))) stop = true; return stop; };

  /** Negamax from `side`'s view. exact: score = disc difference ×1000 at the end. */
  function search(side, depth, alpha, beta, passed, exact) {
    if (tick()) return 0;
    const me = side + 1;
    const opts = [];
    for (const i of ORDER) if (!cells[i]) { const f = flips(cells, i, side); if (f.length) opts.push([i, f]); }
    if (!opts.length) {
      if (passed) { let d = 0; for (const v of cells) d += v === me ? 1 : v ? -1 : 0; return d * 1000; }
      return -search(1 - side, depth, -beta, -alpha, true, exact);
    }
    if (!exact && depth <= 0) return evaluate(cells, side);
    let best = -Infinity;
    for (const [i, f] of opts) {
      cells[i] = me; for (const x of f) cells[x] = me;
      const sc = -search(1 - side, depth - 1, -beta, -alpha, false, exact);
      cells[i] = 0; for (const x of f) cells[x] = 3 - me;
      if (stop) return 0;
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    return best;
  }

  const side = state.turn;
  const roots = legal.map((m) => ({ sq: m.sq, f: flips(cells, m.sq, side) })).sort((a, b) => W[b.sq] - W[a.sq]);
  if (L.noise !== undefined) {
    // Easy: weights and discs, plus a wobble
    let best = null, bestSc = -Infinity;
    for (const r of roots) { const sc = W[r.sq] * (1 - L.greedy) + r.f.length * 10 * L.greedy + rng() * L.noise; if (sc > bestSc) { bestSc = sc; best = r; } }
    return { steps: [{ sq: best.sq }], score: 0, depth: 1 };
  }
  const exact = empties <= L.exact;
  let chosen = roots[0].sq, chosenScore = 0, reached = 0;
  for (let d = exact ? 64 : 1; d <= (exact ? 64 : L.depth); d++) {
    const scored = [];
    for (const r of roots) {
      cells[r.sq] = side + 1; for (const x of r.f) cells[x] = side + 1;
      const sc = -search(1 - side, d - 1, -Infinity, Infinity, false, exact);
      cells[r.sq] = 0; for (const x of r.f) cells[x] = 2 - side;
      if (stop) break;
      scored.push([r.sq, sc]);
    }
    if (stop && reached) break;
    if (scored.length === roots.length || !reached) {
      const top = Math.max(...scored.map((x) => x[1]));
      const ties = scored.filter((x) => x[1] >= top - (exact ? 0 : 1));
      const pick = ties[Math.floor(rng() * ties.length)];
      if (pick) { chosen = pick[0]; chosenScore = pick[1]; reached = d; }
      // put the best first for the next, deeper pass
      roots.sort((a, b) => (scored.find((x) => x[0] === b.sq)?.[1] ?? -1e9) - (scored.find((x) => x[0] === a.sq)?.[1] ?? -1e9));
    }
    if (stop || exact) break;
  }
  return { steps: [{ sq: chosen }], score: chosenScore, depth: reached };
}
