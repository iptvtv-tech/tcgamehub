// ─────────────────────────────────────────────────────────────
//  MANCALA — the computer opponent. Alpha-beta search where a turn that ends in your own store is
//  searched as your move again (so a run of extra turns is planned as one), scored by the stores, with iterative deepening, a transposition table and best-first ordering.
//    Easy    looks at its own sowing only (extra turns and captures it can see), with a wobble.
//    Medium  six sowings ahead.
//    Hard    as deep as it can in about a second (usually fourteen or more sowings).
//  think(state, { level, rng, timeMs }) → { steps: [{ pit }…] } — the whole turn, extra turns included
// ─────────────────────────────────────────────────────────────
import { moves, play, clone, result, STORE } from './rules.js';

export const LEVELS = {
  easy:   { depth: 1, noise: 6 },
  medium: { depth: 6, nodes: 100000 },
  hard:   { depth: 60, nodes: 4e6, time: true },
  hint:   { depth: 60, nodes: 1.5e6, time: true },
};

/** From `side`'s view: the store difference (seeds left on a side counted for nothing: tried, and it played worse). */
function evaluate(s, side) {
  const p = s.pits;
  return (p[STORE[side]] - p[STORE[1 - side]]) * (s.over ? 1000 : 1);
}

export function think(state, { level = 'medium', rng = Math.random, timeMs = 0 } = {}) {
  const L = typeof level === 'string' ? LEVELS[level] || LEVELS.medium : level;
  const me = state.turn;
  const steps = [];
  const st = clone(state);
  // a turn can be several sowings (extra turns): choose each, from where the last one left off
  for (let guard = 0; guard < 40 && st.turn === me && !result(st); guard++) {
    const m = choose(st);
    steps.push(m);
    play(st, m);
  }
  return { steps };

  function choose(s0) {
    const legal = moves(s0);
    if (legal.length === 1) return legal[0];
    if (L.noise) {
      let best = null, bestV = -Infinity;
      for (const m of legal) {
        const t = clone(s0), info = play(t, m);
        const v = (t.pits[STORE[me]] - s0.pits[STORE[me]]) * 2 + (info.again ? 3 : 0) + info.captured + rng() * L.noise;
        if (v > bestV) { bestV = v; best = m; }
      }
      return best;
    }
    let nodes = 0, stop = false;
    const t0 = Date.now(), budget = L.time ? (timeMs || 1000) : 0;
    const tt = new Map();
    function search(s, depth, alpha, beta) {
      if ((++nodes & 1023) === 0 && ((budget && Date.now() - t0 > budget) || nodes > L.nodes)) stop = true;
      if (stop) return 0;
      if (s.over || depth <= 0) return evaluate(s, s.turn);
      const key = s.pits.join(',') + s.turn;
      const hit = tt.get(key);
      if (hit && hit.d >= depth) {
        if (hit.f === 0) return hit.v;
        if (hit.f === 1 && hit.v >= beta) return hit.v;
        if (hit.f === -1 && hit.v <= alpha) return hit.v;
      }
      const ms = moves(s);
      if (hit?.m !== undefined) { const k = ms.findIndex((x) => x.pit === hit.m); if (k > 0) ms.unshift(ms.splice(k, 1)[0]); }
      const a0 = alpha;
      let best = -Infinity, bestM;
      for (const m of ms) {
        const t = clone(s); play(t, m);
        const v = t.turn === s.turn ? search(t, depth - 1, alpha, beta) : -search(t, depth - 1, -beta, -alpha);
        if (stop) return 0;
        if (v > best) { best = v; bestM = m.pit; }
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      tt.set(key, { d: depth, v: best, m: bestM, f: best <= a0 ? -1 : best >= beta ? 1 : 0 });
      return best;
    }
    let chosen = legal[0], order = legal.slice();
    for (let d = 1; d <= L.depth; d++) {
      const scored = [];
      for (const m of order) {
        const t = clone(s0); play(t, m);
        const v = t.turn === s0.turn ? search(t, d - 1, -Infinity, Infinity) : -search(t, d - 1, -Infinity, Infinity);
        if (stop) break;
        scored.push([m, v]);
      }
      if (stop && d > 1) break;
      if (scored.length) {
        const top = Math.max(...scored.map((x) => x[1]));
        const ties = scored.filter((x) => x[1] === top);
        chosen = ties[Math.floor(rng() * ties.length)][0];
        order = scored.sort((a, b) => b[1] - a[1]).map((x) => x[0]);
        if (Math.abs(top) >= 1000 && scored.length === order.length) { /* the end is in sight */ }
      }
      if (stop) break;
    }
    return chosen;
  }
}
