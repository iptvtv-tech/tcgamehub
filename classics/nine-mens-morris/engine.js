// ─────────────────────────────────────────────────────────────
//  NINE MEN'S MORRIS — the computer opponent. Negamax with alpha-beta, iterative deepening and a
//  transposition table; a position is scored by the pieces each side has left (on the board and still to
//  place), mills made, two-in-a-lines with the third point empty, pieces that can't move, and room to move.
//    Easy    looks at its own move only (a mill if it sees one), with a big wobble.
//    Medium  two moves ahead, and on through any mills.
//    Hard    as deep as it can in about a second.
//  think(state, { level, rng, timeMs }) → { steps: [{ to, from?, take? }] }
// ─────────────────────────────────────────────────────────────
import { moves, play, clone, MILLS, ADJ, placing, flying } from './rules.js';

export const LEVELS = {
  easy:   { depth: 1, noise: 140 },
  medium: { depth: 2, nodes: 40000 },
  hard:   { depth: 30, nodes: 2e6, time: true },
  hint:   { depth: 30, nodes: 8e5, time: true },
};
const WIN = 100000;

/** From `side`'s view. */
function evaluate(s, side) {
  const c = s.cells, me = side + 1, them = 2 - side;
  if (s.winner >= 0) return s.winner === side ? WIN - s.plies : -WIN + s.plies;
  if (s.drawn) return 0;
  let v = ((s.men[side] + s.hand[side]) - (s.men[1 - side] + s.hand[1 - side])) * 100;
  for (const m of MILLS) {
    let a = 0, b = 0;
    for (const j of m) { if (c[j] === me) a++; else if (c[j] === them) b++; }
    if (a === 3) v += 12; else if (b === 3) v -= 12;
    else if (a === 2 && !b) v += 9; else if (b === 2 && !a) v -= 9;
  }
  for (const sd of [side, 1 - side]) {
    if (placing(s, sd) || flying(s, sd)) continue;
    let stuck = 0, room = 0;
    for (let i = 0; i < 24; i++) if (c[i] === sd + 1) { let free = 0; for (const j of ADJ[i]) if (!c[j]) free++; if (!free) stuck++; room += free; }
    v += (sd === side ? 1 : -1) * (room * 2 - stuck * 6);
  }
  return v;
}

export function think(state, { level = 'medium', rng = Math.random, timeMs = 0 } = {}) {
  const L = typeof level === 'string' ? LEVELS[level] || LEVELS.medium : level;
  const me = state.turn;
  const legal = moves(state);
  if (legal.length <= 1) return { steps: legal.slice(0, 1) };
  if (L.noise) {
    let best = legal[0], bv = -Infinity;
    for (const m of legal) { const t = clone(state); play(t, m); const v = -evaluate(t, t.turn) + rng() * L.noise; if (v > bv) { bv = v; best = m; } }
    return { steps: [best] };
  }
  let nodes = 0, stop = false;
  const t0 = Date.now(), budget = L.time ? (timeMs || 1000) : 0;
  const tt = new Map();
  const key = (s) => s.cells.join('') + s.turn + s.hand.join(',');
  const order = (list) => list.sort((a, b) => (b.take !== undefined) - (a.take !== undefined));
  function search(s, depth, alpha, beta) {
    if ((++nodes & 255) === 0 && ((budget && Date.now() - t0 > budget) || nodes > L.nodes)) stop = true;
    if (stop) return 0;
    if (s.winner >= 0 || s.drawn) return evaluate(s, s.turn);
    if (depth <= 0) return quiet(s, alpha, beta, 4);
    const k = key(s), hit = tt.get(k);
    if (hit && hit.d >= depth) {
      if (hit.f === 0) return hit.v;
      if (hit.f === 1 && hit.v >= beta) return hit.v;
      if (hit.f === -1 && hit.v <= alpha) return hit.v;
    }
    const ms = order(moves(s));
    if (hit?.m) { const j = ms.findIndex((x) => x.to === hit.m.to && x.from === hit.m.from && x.take === hit.m.take); if (j > 0) ms.unshift(ms.splice(j, 1)[0]); }
    const a0 = alpha;
    let best = -Infinity, bm = null;
    for (const m of ms) {
      const t = clone(s); play(t, m);
      const v = -search(t, depth - 1, -beta, -alpha);
      if (stop) return 0;
      if (v > best) { best = v; bm = m; }
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    tt.set(k, { d: depth, v: best, m: bm, f: best <= a0 ? -1 : best >= beta ? 1 : 0 });
    return best;
  }
  // at the end of the search, play on through mills only (a mill about to close is worth nearly a piece)
  function quiet(s, alpha, beta, q) {
    const stand = evaluate(s, s.turn);
    if (q <= 0 || s.winner >= 0 || s.drawn) return stand;
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    let best = stand;
    for (const m of moves(s)) {
      if (m.take === undefined) continue;
      if ((++nodes & 255) === 0 && ((budget && Date.now() - t0 > budget) || nodes > L.nodes)) stop = true;
      if (stop) return 0;
      const t = clone(s); play(t, m);
      const v = -quiet(t, -beta, -alpha, q - 1);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }
  let list = order(legal.slice()), chosen = list[0];
  for (let d = 1; d <= L.depth; d++) {
    const scored = [];
    for (const m of list) {
      const t = clone(state); play(t, m);
      const v = -search(t, d - 1, -Infinity, Infinity);
      if (stop) break;
      scored.push([m, v]);
    }
    if (stop && d > 1) break;
    if (scored.length) {
      const top = Math.max(...scored.map((x) => x[1]));
      const ties = scored.filter((x) => x[1] === top);
      // keep the last depth's choice when it is still among the best; otherwise any of the best
      if (!ties.some((x) => x[0] === chosen) || d === 1) chosen = ties[Math.floor(rng() * ties.length)][0];
      list = scored.sort((a, b) => b[1] - a[1]).map((x) => x[0]).concat(list.slice(scored.length));
      if (top >= WIN - 1000) break;
    }
    if (stop) break;
  }
  return { steps: [chosen] };
}
