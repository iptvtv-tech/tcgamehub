// ─────────────────────────────────────────────────────────────
//  CHECKERS — the computer opponent. Pure (no page, no worker): engine-worker.js runs it off the main
//  thread in the browser, and test.mjs plays it in Node.
//
//  A negamax alpha-beta search with iterative deepening over the rules in checkers.js (a move is a
//  whole jump sequence, and taking is compulsory). When a capture is waiting at the end of the search it
//  keeps looking until the exchanges are over, so it never stops in the middle of one. A transposition
//  table on a Zobrist hash, killer moves and a history table order the moves. The evaluation counts men
//  and kings, how far each man has come, keeping the back row guarded early on, the centre, and in the
//  endgame it brings its kings to the enemy (and trades down when ahead). Forty moves each without a
//  capture or a crowning, or a repeated position, is a draw; a win comes as quickly as it can.
//
//  LEVELS: easy looks 3 moves ahead with noise and now and then a random move; medium looks 6 ahead
//  with a little noise; hard searches as deep as its budget allows (to 14) with no noise. Node budgets
//  make every result repeatable (the tests rely on it); the browser adds a time cap.
// ─────────────────────────────────────────────────────────────
import { moves, play, sideOf, QUIET_LIMIT } from './checkers.js';

export const LEVELS = {
  easy:   { depth: 3, nodes: 4000, noise: 60, blunder: 0.1 },
  medium: { depth: 6, nodes: 40000, noise: 10, blunder: 0 },
  hard:   { depth: 14, nodes: 300000, noise: 0, blunder: 0, variety: 6 },
  hint:   { depth: 6, nodes: 40000, noise: 0, blunder: 0 },
};
export const WIN = 100000;
const INF = 1e9;
const MAN = 100, KING = 165;

/** The position's worth for the side to move. */
export function evaluate(s) {
  const b = s.board;
  let score = 0, men = [0, 0], kings = [0, 0];
  const where = [[], []];
  for (let i = 0; i < 64; i++) {
    const v = b[i];
    if (!v) continue;
    const side = v > 0 ? 0 : 1, sign = side === 0 ? 1 : -1, r = i >> 3, c = i & 7;
    where[side].push(i);
    if (v === 1 || v === -1) {
      men[side]++;
      const adv = side === 0 ? 7 - r : r;                 // rows come, 0..7
      score += sign * (MAN + adv * 4 + (adv >= 5 ? 6 : 0));
      if (adv === 0 && (c === 1 || c === 5 || c === 2 || c === 6)) score += sign * 8;   // the back row, guarded
    } else {
      kings[side]++;
      score += sign * KING;
    }
    if (r >= 2 && r <= 5 && c >= 2 && c <= 5) score += sign * 6;                       // the centre
  }
  const mat0 = men[0] * MAN + kings[0] * KING, mat1 = men[1] * MAN + kings[1] * KING, total = men[0] + men[1] + kings[0] + kings[1];
  // ahead: trade down, and in the endgame bring the kings to the enemy pieces
  if (mat0 !== mat1 && total <= 10) {
    const lead = mat0 > mat1 ? 0 : 1, sign = lead === 0 ? 1 : -1;
    score += sign * (24 - total * 2) * 3;
    for (const i of where[lead]) {
      if (Math.abs(b[i]) !== 2) continue;
      let near = 14;
      for (const j of where[1 - lead]) near = Math.min(near, Math.max(Math.abs((i >> 3) - (j >> 3)), Math.abs((i & 7) - (j & 7))));
      score += sign * (14 - near) * 3;
    }
  }
  return s.turn === 0 ? score : -score;
}

// ── Zobrist hashing (32-bit, fixed seed) ──
let zs = 0x2545f491;
const zr = () => { zs ^= zs << 13; zs ^= zs >>> 17; zs ^= zs << 5; return zs >>> 0; };
const ZP = Array.from({ length: 4 }, () => Array.from({ length: 64 }, zr)), ZT = zr();
const pidx = (v) => (v === 1 ? 0 : v === 2 ? 1 : v === -1 ? 2 : 3);
export function hash(s) {
  let h = 0;
  for (let i = 0; i < 64; i++) if (s.board[i]) h ^= ZP[pidx(s.board[i])][i];
  if (s.turn) h ^= ZT;
  return h >>> 0;
}
const code = (m) => `${m.from}:${m.path.join(',')}`;
const copy = (s) => ({ ...s, board: s.board.slice() });

/**
 * Choose a move for the side to move in position `pos` (not changed).
 * opts: { level, rng, past: hashes of earlier positions (repetition), timeMs }.
 * Returns { move, score, depth, nodes } — move is null when there is none.
 */
export function think(pos, { level = 'medium', rng = Math.random, past = [], timeMs = 0 } = {}) {
  const L = typeof level === 'string' ? LEVELS[level] : level;
  const t0 = Date.now(), tt = new Map(), killers = [], hist = new Map(), pastSet = new Set(past), stack = [];
  let nodes = 0, stop = false, pass = 1;
  const out = () => {
    if (pass > 1 && (nodes > L.nodes || ((nodes & 1023) === 0 && timeMs && Date.now() - t0 > timeMs))) stop = true;
    return stop;
  };
  const order = (list, ply, ttMove) => {
    const k = killers[ply] || [];
    for (const m of list) { const c = code(m); m.o = c === ttMove ? 1e7 : m.captures.length * 1e5 + (c === k[0] ? 8e4 : c === k[1] ? 7e4 : hist.get(c) || 0); }
    return list.sort((a, b) => b.o - a.o);
  };

  function search(s, depth, alpha, beta, ply, h) {
    nodes++;
    if (ply > 0) {
      if (out()) return 0;
      if (s.quiet >= QUIET_LIMIT) return 0;
      for (let k = stack.length - 2; k >= 0 && k >= stack.length - 1 - s.quiet; k -= 2) if (stack[k] === h) return 0;
      if (pastSet.has(h)) return 0;
    }
    const list = moves(s);
    if (!list.length) return -WIN + ply;
    // a capture waiting: keep looking until it's over (the side to move must take anyway)
    if (depth <= 0 && !list[0].captures.length) return evaluate(s);
    if (depth <= 0 && ply > 40) return evaluate(s);
    const e = tt.get(h);
    let ttMove = null;
    if (e) {
      ttMove = e.mv;
      if (ply > 0 && e.d >= depth) {
        const sc = e.sc > WIN - 1000 ? e.sc - ply : e.sc < -WIN + 1000 ? e.sc + ply : e.sc;
        if (e.fl === 0 || (e.fl === 1 && sc >= beta) || (e.fl === -1 && sc <= alpha)) return sc;
      }
    }
    const a0 = alpha;
    let best = -INF, bestCode = null;
    stack.push(h);
    for (const m of order(list, ply, ttMove)) {
      const t = copy(s); play(t, m);
      const sc = -search(t, depth - 1, -beta, -alpha, ply + 1, hash(t));
      if (stop) { stack.pop(); return 0; }
      if (sc > best) { best = sc; bestCode = code(m); }
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) {
        if (!m.captures.length) { const k = (killers[ply] ||= []); const c = code(m); if (k[0] !== c) { k[1] = k[0]; k[0] = c; } hist.set(c, (hist.get(c) || 0) + depth * depth); }
        break;
      }
    }
    stack.pop();
    const stored = best > WIN - 1000 ? best + ply : best < -WIN + 1000 ? best - ply : best;
    if (depth > 0) tt.set(h, { d: depth, sc: stored, fl: best <= a0 ? -1 : best >= beta ? 1 : 0, mv: bestCode });
    return best;
  }

  const s0 = copy(pos), root = moves(s0), h0 = hash(s0);
  if (!root.length) return { move: null, score: -WIN, depth: 0, nodes: 0 };
  const strip = (m) => ({ from: m.from, path: [...m.path], captures: [...m.captures] });
  if (root.length === 1) return { move: strip(root[0]), score: 0, depth: 0, nodes: 0 };
  if (L.blunder && rng() < L.blunder) return { move: strip(root[Math.floor(rng() * root.length)]), score: 0, depth: 0, nodes: 0, blunder: true };

  let bestMove = root[0], bestScore = -INF, done = 0;
  const scores = new Map(), full = !!(L.noise || (L.variety && pos.plies < 8));
  stack.push(h0);
  for (let depth = 1; depth <= L.depth; depth++) {
    pass = depth;
    root.sort((a, b) => (code(b) === code(bestMove)) - (code(a) === code(bestMove)) || (scores.get(code(b)) ?? -INF) - (scores.get(code(a)) ?? -INF));
    let alpha = -INF, passBest = null, passScore = -INF;
    for (const m of root) {
      const t = copy(s0); play(t, m);
      const sc = -search(t, depth - 1, -INF, full ? INF : -alpha, 1, hash(t));
      if (stop) break;
      scores.set(code(m), sc);
      if (sc > passScore) { passScore = sc; passBest = m; }
      if (sc > alpha) alpha = sc;
    }
    if (stop) { if (passBest && passScore > bestScore && done) { bestMove = passBest; bestScore = passScore; } break; }
    bestMove = passBest; bestScore = passScore; done = depth;
    if (Math.abs(bestScore) > WIN - 1000) break;
  }
  stack.pop();
  const spread = L.noise || (L.variety && pos.plies < 8 ? L.variety : 0);
  if (spread && Math.abs(bestScore) < WIN - 1000) {
    let pick = bestMove, top = -INF;
    for (const m of root) {
      const sc = scores.get(code(m));
      if (sc === undefined || sc < -WIN + 1000) continue;
      const noisy = L.noise ? sc + (rng() * 2 - 1) * L.noise : sc >= bestScore - L.variety ? sc + rng() : -INF;
      if (noisy > top) { top = noisy; pick = m; }
    }
    bestMove = pick; bestScore = scores.get(code(pick)) ?? bestScore;
  }
  return { move: strip(bestMove), score: bestScore, depth: done, nodes };
}
