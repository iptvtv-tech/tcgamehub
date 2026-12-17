// ─────────────────────────────────────────────────────────────
//  FOUR IN A ROW — the computer opponent. A negamax search with alpha-beta, the middle columns first, a
//  transposition table and iterative deepening; it scores a position by the lines of four still open
//  to each side (two of yours with two empty, three with one empty, and the threats' rows).
//    Easy    looks one move ahead, and only sometimes: it takes a win most of the time, blocks yours about
//            half the time, and otherwise likes the middle — a real chance for a beginner.
//    Medium  searches 5 moves ahead.
//    Hard    searches as deep as it can in about a second (12+ moves in the middle game).
//  think(state, { level, rng, timeMs }) → { steps: [{ col }], score, depth }
// ─────────────────────────────────────────────────────────────
import { COLS, ROWS, CELLS, moves, lineThrough } from './rules.js';

export const LEVELS = {
  easy:   { greedy: true, win: 0.7, block: 0.5 },
  medium: { depth: 5, nodes: 60000 },
  hard:   { depth: 42, nodes: 4e6, time: true },
  hint:   { depth: 42, nodes: 1.5e6, time: true },
};
const ORDER = [3, 2, 4, 1, 5, 0, 6];
const WIN = 100000;

// every line of four: [cell, cell, cell, cell]
const WINDOWS = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const w = [];
    for (let k = 0; k < 4; k++) { const rr = r + dr * k, cc = c + dc * k; if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) break; w.push(rr * COLS + cc); }
    if (w.length === 4) WINDOWS.push(w);
  }
}
const CENTRE = [0, 1, 2, 4, 2, 1, 0];

/** The position from `me`'s side (1 or 2): open lines, threats, the middle. */
function evaluate(cells, me) {
  const them = 3 - me;
  let score = 0;
  for (const w of WINDOWS) {
    let a = 0, b = 0;
    for (const i of w) { const v = cells[i]; if (v === me) a++; else if (v === them) b++; }
    if (a && b) continue;
    if (a === 3) score += 40; else if (a === 2) score += 6; else if (a === 1) score += 1;
    if (b === 3) score -= 44; else if (b === 2) score -= 6; else if (b === 1) score -= 1;
  }
  for (let i = 0; i < CELLS; i++) { const v = cells[i]; if (v) score += (v === me ? 3 : -3) * CENTRE[i % COLS]; }
  return score;
}

// Zobrist keys (two 32-bit halves) for the transposition table
const Z = [];
{ let x = 0x9e3779b9; const r = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return x >>> 0; }; for (let i = 0; i < CELLS * 3; i++) Z.push([r(), r()]); }

export function think(state, { level = 'medium', rng = Math.random, timeMs = 0 } = {}) {
  const L = typeof level === 'string' ? LEVELS[level] || LEVELS.medium : level;
  const legal = moves(state);
  if (!legal.length) return { steps: [], score: 0, depth: 0 };
  const me = state.turn + 1;
  const cells = state.cells.slice();
  const heights = new Array(COLS).fill(0);
  for (let c = 0; c < COLS; c++) { let h = 0; for (let r = ROWS - 1; r >= 0 && cells[r * COLS + c]; r--) h++; heights[c] = h; }
  const drop = (c, v) => { const i = (ROWS - 1 - heights[c]) * COLS + c; cells[i] = v; heights[c]++; return i; };
  const lift = (c) => { heights[c]--; cells[(ROWS - 1 - heights[c]) * COLS + c] = 0; };
  const winsAt = (c, v) => { if (heights[c] >= ROWS) return false; const i = drop(c, v); const w = !!lineThrough(cells, i); lift(c); return w; };

  if (L.greedy) {
    // Easy: a win, a block, or a liking for the middle — each only some of the time
    const open = ORDER.filter((c) => heights[c] < ROWS);
    const win = open.find((c) => winsAt(c, me));
    if (win !== undefined && rng() < L.win) return { steps: [{ col: win }], score: WIN, depth: 1 };
    const block = open.find((c) => winsAt(c, 3 - me));
    if (block !== undefined && rng() < L.block) return { steps: [{ col: block }], score: 0, depth: 1 };
    const weights = open.map((c) => 1 + CENTRE[c] * 1.5 + rng() * 2);
    let best = 0; for (let k = 1; k < open.length; k++) if (weights[k] > weights[best]) best = k;
    return { steps: [{ col: open[best] }], score: 0, depth: 1 };
  }

  const tt = new Map();
  let h0 = 0, h1 = 0;
  for (let i = 0; i < CELLS; i++) if (cells[i]) { h0 ^= Z[i * 3 + cells[i]][0]; h1 ^= Z[i * 3 + cells[i]][1]; }
  let nodes = 0, stop = false;
  const t0 = Date.now(), budget = L.time ? (timeMs || 1000) : 0;
  let filled = state.plies;

  function search(depth, alpha, beta, v) {
    if ((++nodes & 1023) === 0 && ((budget && Date.now() - t0 > budget) || nodes > L.nodes)) stop = true;
    if (stop) return 0;
    if (filled >= CELLS) return 0;
    // a win this move ends it
    for (const c of ORDER) if (heights[c] < ROWS && winsAt(c, v)) return WIN - filled;
    if (depth === 0) return evaluate(cells, v);
    const key = h0 * 4294967296 + h1;
    const hit = tt.get(key);
    let first = -1;
    if (hit) {
      if (hit.d >= depth) {
        if (hit.f === 0) return hit.s;
        if (hit.f === 1 && hit.s >= beta) return hit.s;
        if (hit.f === -1 && hit.s <= alpha) return hit.s;
      }
      first = hit.m;
    }
    // must block a threat: only that column (two threats = lost)
    const them = 3 - v;
    let forced = -1, threats = 0;
    for (const c of ORDER) if (heights[c] < ROWS && winsAt(c, them)) { forced = c; threats++; }
    if (threats > 1) return -(WIN - filled - 1);
    const order = forced >= 0 ? [forced] : first >= 0 ? [first, ...ORDER.filter((c) => c !== first)] : ORDER;
    const a0 = alpha;
    let best = -Infinity, bestMove = -1;
    for (const c of order) {
      if (heights[c] >= ROWS) continue;
      // don't play under the opponent's winning square
      const i = drop(c, v); h0 ^= Z[i * 3 + v][0]; h1 ^= Z[i * 3 + v][1]; filled++;
      let sc;
      if (heights[c] < ROWS && forced < 0) { const above = (ROWS - 1 - heights[c]) * COLS + c; cells[above] = them; const giving = !!lineThrough(cells, above); cells[above] = 0; sc = giving ? -(WIN - filled - 1) : -search(depth - 1, -beta, -alpha, them); }
      else sc = -search(depth - 1, -beta, -alpha, them);
      filled--; h0 ^= Z[i * 3 + v][0]; h1 ^= Z[i * 3 + v][1]; lift(c);
      if (stop) return 0;
      if (sc > best) { best = sc; bestMove = c; }
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    if (bestMove < 0) return 0;
    tt.set(key, { d: depth, s: best, m: bestMove, f: best <= a0 ? -1 : best >= beta ? 1 : 0 });
    return best;
  }

  // the root: every move scored, so ties are broken at random
  let chosen = null, chosenScore = 0, reached = 0;
  const maxDepth = Math.min(L.depth, CELLS - state.plies);
  for (let d = 1; d <= maxDepth; d++) {
    const scored = [];
    for (const c of ORDER) {
      if (heights[c] >= ROWS) continue;
      const i = drop(c, me); h0 ^= Z[i * 3 + me][0]; h1 ^= Z[i * 3 + me][1]; filled++;
      const sc = lineThrough(cells, i) ? WIN - filled + 1 : -search(d - 1, -Infinity, Infinity, 3 - me);
      filled--; h0 ^= Z[i * 3 + me][0]; h1 ^= Z[i * 3 + me][1]; lift(c);
      if (stop) break;
      scored.push([c, sc]);
    }
    if (stop && d > 1) break;
    if (scored.length) {
      const top = Math.max(...scored.map((x) => x[1]));
      const ties = scored.filter((x) => x[1] >= top - (top > WIN / 2 || top < -WIN / 2 ? 0 : 2));
      const pick = ties[Math.floor(rng() * ties.length)];
      chosen = pick[0]; chosenScore = pick[1]; reached = d;
      if (Math.abs(top) > WIN / 2) break;            // a forced win or loss is found
    }
    if (stop) break;
  }
  if (chosen === null) chosen = legal[0].col;
  return { steps: [{ col: chosen }], score: chosenScore, depth: reached };
}
