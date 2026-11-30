// ─────────────────────────────────────────────────────────────
//  CHESS — the computer opponent. Pure (no page, no worker): engine-worker.js runs it off the main
//  thread in the browser, and check.mjs plays it in Node.
//
//  A negamax alpha-beta search with iterative deepening, a quiescence search of captures (so it
//  doesn't stop looking in the middle of an exchange), a check extension, move ordering (the best
//  move from the last pass, captures by value, killer moves, a history table) and a transposition
//  table on a Zobrist hash. The evaluation counts material and where each piece stands (tables for
//  the middle game and the endgame, blended by how much material is left), the bishop pair, passed
//  pawns, doubled and lonely pawns, and rooks on open files. Repetition and the fifty-move rule count
//  as draws inside the search; a mate is found as quickly as it can be.
//
//  LEVELS: easy looks two moves ahead without finishing exchanges, adds noise to its judgement, and
//  now and then plays a random move; medium looks three moves ahead, finishes exchanges, and adds a
//  little noise; hard searches as deep as its budget allows (to 7) with no noise. Each level has a node
//  budget, so the same position and seed always give the same move (the tests rely on it); in the
//  browser a time cap is added too.
// ─────────────────────────────────────────────────────────────
import { pseudo, make, unmake, attacked, P, N, B, R, Q, K } from './chess.js';

export const LEVELS = {
  easy:   { depth: 2, nodes: 6000, quiesce: false, noise: 90, blunder: 0.12 },
  medium: { depth: 3, nodes: 60000, quiesce: true, noise: 18, blunder: 0 },
  hard:   { depth: 7, nodes: 400000, quiesce: true, noise: 0, blunder: 0, variety: 12 },
  hint:   { depth: 3, nodes: 60000, quiesce: true, noise: 0, blunder: 0 },
};
export const MATE = 100000;
const INF = 1e9;
const VAL = [0, 100, 320, 330, 500, 900, 0];
const PHASE = [0, 0, 1, 1, 2, 4, 0];

// ── piece-square tables (White's view, the 8th rank first; a Black piece reads them upside down) ──
const T = (rows) => rows.flat();
const PST_MG = [null,
  T([[0, 0, 0, 0, 0, 0, 0, 0], [50, 50, 50, 50, 50, 50, 50, 50], [10, 10, 20, 30, 30, 20, 10, 10], [5, 5, 10, 25, 25, 10, 5, 5],
    [0, 0, 0, 20, 20, 0, 0, 0], [5, -5, -10, 0, 0, -10, -5, 5], [5, 10, 10, -20, -20, 10, 10, 5], [0, 0, 0, 0, 0, 0, 0, 0]]),
  T([[-50, -40, -30, -30, -30, -30, -40, -50], [-40, -20, 0, 0, 0, 0, -20, -40], [-30, 0, 10, 15, 15, 10, 0, -30], [-30, 5, 15, 20, 20, 15, 5, -30],
    [-30, 0, 15, 20, 20, 15, 0, -30], [-30, 5, 10, 15, 15, 10, 5, -30], [-40, -20, 0, 5, 5, 0, -20, -40], [-50, -40, -30, -30, -30, -30, -40, -50]]),
  T([[-20, -10, -10, -10, -10, -10, -10, -20], [-10, 0, 0, 0, 0, 0, 0, -10], [-10, 0, 5, 10, 10, 5, 0, -10], [-10, 5, 5, 10, 10, 5, 5, -10],
    [-10, 0, 10, 10, 10, 10, 0, -10], [-10, 10, 10, 10, 10, 10, 10, -10], [-10, 5, 0, 0, 0, 0, 5, -10], [-20, -10, -10, -10, -10, -10, -10, -20]]),
  T([[0, 0, 0, 0, 0, 0, 0, 0], [5, 10, 10, 10, 10, 10, 10, 5], [-5, 0, 0, 0, 0, 0, 0, -5], [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5], [-5, 0, 0, 0, 0, 0, 0, -5], [-5, 0, 0, 0, 0, 0, 0, -5], [0, 0, 0, 5, 5, 0, 0, 0]]),
  T([[-20, -10, -10, -5, -5, -10, -10, -20], [-10, 0, 0, 0, 0, 0, 0, -10], [-10, 0, 5, 5, 5, 5, 0, -10], [-5, 0, 5, 5, 5, 5, 0, -5],
    [0, 0, 5, 5, 5, 5, 0, -5], [-10, 5, 5, 5, 5, 5, 0, -10], [-10, 0, 5, 0, 0, 0, 0, -10], [-20, -10, -10, -5, -5, -10, -10, -20]]),
  T([[-30, -40, -40, -50, -50, -40, -40, -30], [-30, -40, -40, -50, -50, -40, -40, -30], [-30, -40, -40, -50, -50, -40, -40, -30], [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20], [-10, -20, -20, -20, -20, -20, -20, -10], [20, 20, 0, 0, 0, 0, 20, 20], [20, 30, 10, 0, 0, 10, 30, 20]]),
];
const PST_EG = [null,
  T([[0, 0, 0, 0, 0, 0, 0, 0], [80, 80, 80, 80, 80, 80, 80, 80], [50, 50, 50, 50, 50, 50, 50, 50], [30, 30, 30, 30, 30, 30, 30, 30],
    [15, 15, 15, 15, 15, 15, 15, 15], [5, 5, 5, 5, 5, 5, 5, 5], [0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0]]),
  PST_MG[2], PST_MG[3], PST_MG[4], PST_MG[5],
  T([[-50, -40, -30, -20, -20, -30, -40, -50], [-30, -20, -10, 0, 0, -10, -20, -30], [-30, -10, 20, 30, 30, 20, -10, -30], [-30, -10, 30, 40, 40, 30, -10, -30],
    [-30, -10, 30, 40, 40, 30, -10, -30], [-30, -10, 20, 30, 30, 20, -10, -30], [-30, -30, 0, 0, 0, 0, -30, -30], [-50, -30, -30, -30, -30, -30, -30, -50]]),
];
const idx = (s, side) => (side > 0 ? (s >> 4) * 8 + (s & 7) : (7 - (s >> 4)) * 8 + (s & 7));

/** The position's worth for the side to move, in centipawns. */
export function evaluate(s) {
  const b = s.b;
  let mg = 0, eg = 0, phase = 0;
  const bishops = { 1: 0, '-1': 0 }, pawnFiles = { 1: new Array(8).fill(0), '-1': new Array(8).fill(0) }, pawns = [], rooks = [];
  for (let i = 0; i < 128; i++) {
    if (i & 0x88) { i += 7; continue; }
    const v = b[i];
    if (!v) continue;
    const t = v > 0 ? v : -v, side = v > 0 ? 1 : -1, k = idx(i, side);
    mg += side * (VAL[t] + PST_MG[t][k]); eg += side * (VAL[t] + PST_EG[t][k]);
    phase += PHASE[t];
    if (t === B) bishops[side]++;
    else if (t === P) { pawnFiles[side][i & 7]++; pawns.push([i, side]); } else if (t === R) rooks.push([i, side]);
  }
  for (const side of [1, -1]) if (bishops[side] >= 2) { mg += side * 30; eg += side * 50; }
  // pawns: doubled and lonely ones are weak; a passed pawn is worth more the further it has come
  for (const [i, side] of pawns) {
    const f = i & 7, r = i >> 4, mine = pawnFiles[side];
    if (mine[f] > 1) { mg -= side * 10; eg -= side * 20; }
    if (!(f > 0 && mine[f - 1]) && !(f < 7 && mine[f + 1])) { mg -= side * 12; eg -= side * 15; }
    let passed = true;
    for (let ff = Math.max(0, f - 1); ff <= Math.min(7, f + 1) && passed; ff++) {
      for (let rr = side > 0 ? r - 1 : r + 1; rr >= 0 && rr <= 7; rr += side > 0 ? -1 : 1) if (b[rr * 16 + ff] === -side * P) { passed = false; break; }
    }
    if (passed) { const adv = side > 0 ? 6 - r : r - 1; mg += side * (5 + adv * 6); eg += side * (10 + adv * adv * 8); }
  }
  // rooks like open files
  for (const [i, side] of rooks) {
    const f = i & 7;
    if (!pawnFiles[side][f]) { const open = !pawnFiles[-side][f]; mg += side * (open ? 25 : 12); eg += side * (open ? 15 : 8); }
  }
  phase = Math.min(24, phase);
  return Math.round(((mg * phase + eg * (24 - phase)) / 24) * s.turn);
}

// ── Zobrist hashing (32-bit, from a fixed seed so every run hashes the same) ──
let zs = 0x9e3779b1;
const zr = () => { zs ^= zs << 13; zs ^= zs >>> 17; zs ^= zs << 5; return zs >>> 0; };
const ZP = Array.from({ length: 12 }, () => Array.from({ length: 128 }, zr)), ZC = Array.from({ length: 16 }, zr), ZE = Array.from({ length: 8 }, zr), ZT = zr();
const zp = (v, s) => ZP[v > 0 ? v - 1 : 5 - v][s];
/** The position's hash (pieces, side to move, castling rights, en passant file). */
export function hash(s) {
  let h = 0;
  for (let i = 0; i < 128; i++) { if (i & 0x88) { i += 7; continue; } if (s.b[i]) h ^= zp(s.b[i], i); }
  h ^= ZC[s.castle];
  if (s.ep >= 0) h ^= ZE[s.ep & 7];
  if (s.turn < 0) h ^= ZT;
  return h >>> 0;
}
function rehash(h, s, m, u) {   // after make(s, m): the hash of the new position
  const me = -s.turn;
  h ^= ZT ^ zp(m.piece, m.from) ^ zp(m.promo || m.piece, m.to);
  if (m.cap) h ^= zp(m.cap, m.flag === 'ep' ? m.to + (me > 0 ? 16 : -16) : m.to);
  if (m.flag === 'castle') { const ks = m.to > m.from; h ^= zp(me * R, ks ? m.from + 3 : m.from - 4) ^ zp(me * R, ks ? m.from + 1 : m.from - 1); }
  h ^= ZC[u.castle] ^ ZC[s.castle];
  if (u.ep >= 0) h ^= ZE[u.ep & 7];
  if (s.ep >= 0) h ^= ZE[s.ep & 7];
  return h >>> 0;
}

const code = (m) => m.from * 1024 + m.to * 8 + (m.promo ? Math.abs(m.promo) : 0);

/**
 * Choose a move for the side to move in position `pos` (not changed).
 * opts: { level: 'easy'|'medium'|'hard'|'hint' (or a LEVELS-like object), rng: () => [0,1),
 *         past: hashes of the game's earlier positions (for repetition), timeMs: a time cap (browser) }.
 * Returns { move, score (for the side to move), depth, nodes } — move is null only if there is none.
 */
export function think(pos, { level = 'medium', rng = Math.random, past = [], timeMs = 0 } = {}) {
  const L = typeof level === 'string' ? LEVELS[level] : level;
  const s = { ...pos, b: pos.b.slice(), king: { ...pos.king } };
  const t0 = Date.now(), tt = new Map(), killers = [], hist = new Int32Array(12 * 128);
  const pastSet = new Set(past), stack = [];
  let nodes = 0, stop = false, pass = 1;
  // out of budget (nodes, or time in the browser)? The first pass always finishes, so there is a move.
  const out = () => {
    if (pass > 1 && (nodes > L.nodes || ((nodes & 1023) === 0 && timeMs && Date.now() - t0 > timeMs))) stop = true;
    return stop;
  };

  const order = (list, ply, ttMove) => {
    const k = killers[ply] || [];
    for (const m of list) {
      const c = code(m);
      m.o = c === ttMove ? 1e7 : m.cap ? 1e6 + VAL[Math.abs(m.cap)] * 10 - VAL[Math.abs(m.piece)] / 10 : m.promo ? 9e5 + VAL[Math.abs(m.promo)] : c === k[0] ? 8e5 : c === k[1] ? 7e5 : hist[(m.piece > 0 ? m.piece - 1 : 5 - m.piece) * 128 + m.to];
    }
    return list.sort((a, b2) => b2.o - a.o);
  };
  const legalAfter = (me) => !attacked(s, s.king[me], -me);

  function quiesce(alpha, beta, ply, h) {
    nodes++;
    if (out()) return 0;
    const stand = evaluate(s);
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    const me = s.turn;
    const list = order(pseudo(s).filter((m) => m.cap || m.promo), ply, -1);
    for (const m of list) {
      if (!m.promo && stand + VAL[Math.abs(m.cap)] + 200 < alpha) continue;   // can't possibly help
      const u = make(s, m);
      if (!legalAfter(me)) { unmake(s, m, u); continue; }
      const sc = -quiesce(-beta, -alpha, ply + 1, rehash(h, s, m, u));
      unmake(s, m, u);
      if (stop) return 0;
      if (sc >= beta) return sc;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function search(depth, alpha, beta, ply, h) {
    nodes++;
    if (ply > 0) {
      if (out()) return 0;
      if (s.half >= 100) return 0;
      // a repeated position is a draw (in this line, or from the game so far)
      for (let k = stack.length - 2; k >= 0 && k >= stack.length - 1 - s.half; k -= 2) if (stack[k] === h) return 0;
      if (pastSet.has(h)) return 0;
    }
    const me = s.turn, check = attacked(s, s.king[me], -me);
    if (check) depth++;
    if (depth <= 0) return L.quiesce ? quiesce(alpha, beta, ply, h) : (nodes++, evaluate(s));
    const e = tt.get(h);
    let ttMove = -1;
    if (e) {
      ttMove = e.mv;
      if (ply > 0 && e.d >= depth) {
        const sc = e.sc > MATE - 1000 ? e.sc - ply : e.sc < -MATE + 1000 ? e.sc + ply : e.sc;
        if (e.fl === 0 || (e.fl === 1 && sc >= beta) || (e.fl === -1 && sc <= alpha)) return sc;
      }
    }
    const a0 = alpha;
    let best = -INF, bestCode = -1, legal = 0;
    stack.push(h);
    for (const m of order(pseudo(s), ply, ttMove)) {
      const u = make(s, m);
      if (!legalAfter(me)) { unmake(s, m, u); continue; }
      legal++;
      const sc = -search(depth - 1, -beta, -alpha, ply + 1, rehash(h, s, m, u));
      unmake(s, m, u);
      if (stop) { stack.pop(); return 0; }
      if (sc > best) { best = sc; bestCode = code(m); }
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) {
        if (!m.cap) { const k = (killers[ply] ||= []); if (k[0] !== code(m)) { k[1] = k[0]; k[0] = code(m); } hist[(m.piece > 0 ? m.piece - 1 : 5 - m.piece) * 128 + m.to] += depth * depth; }
        break;
      }
    }
    stack.pop();
    if (!legal) return check ? -MATE + ply : 0;
    const stored = best > MATE - 1000 ? best + ply : best < -MATE + 1000 ? best - ply : best;
    tt.set(h, { d: depth, sc: stored, fl: best <= a0 ? -1 : best >= beta ? 1 : 0, mv: bestCode });
    return best;
  }

  // the root: every legal move
  const me = s.turn, h0 = hash(s), root = [];
  for (const m of pseudo(s)) { const u = make(s, m); if (legalAfter(me)) root.push(m); unmake(s, m, u); }
  if (!root.length) return { move: null, score: 0, depth: 0, nodes: 0 };
  if (root.length === 1) return { move: root[0], score: 0, depth: 0, nodes: 0 };
  if (L.blunder && rng() < L.blunder) return { move: root[Math.floor(rng() * root.length)], score: 0, depth: 0, nodes: 0, blunder: true };

  let bestMove = root[0], bestScore = -INF, done = 0;
  const scores = new Map(), full = !!(L.noise || (L.variety && pos.full <= 4));   // score every root move in full?
  stack.push(h0);
  for (let depth = 1; depth <= L.depth; depth++) {
    pass = depth;
    // the best move of the last pass goes first
    root.sort((a, b2) => (code(b2) === code(bestMove)) - (code(a) === code(bestMove)) || (scores.get(code(b2)) ?? -INF) - (scores.get(code(a)) ?? -INF));
    let alpha = -INF, passBest = null, passScore = -INF;
    for (const m of root) {
      const u = make(s, m);
      // with noise (or variety), every root move is scored in full; otherwise only the best is exact
      const sc = -search(depth - 1, -INF, full ? INF : -alpha, 1, rehash(h0, s, m, u));
      unmake(s, m, u);
      if (stop) break;
      scores.set(code(m), sc);
      if (sc > passScore) { passScore = sc; passBest = m; }
      if (sc > alpha) alpha = sc;
    }
    if (stop) { if (passBest && passScore > bestScore && done) { bestMove = passBest; bestScore = passScore; } break; }
    bestMove = passBest; bestScore = passScore; done = depth;
    if (Math.abs(bestScore) > MATE - 1000) break;               // a forced mate: no need to look further
  }
  stack.pop();
  // judgement with noise (easy, medium), or a little variety among near-equal moves (hard, early on)
  const spread = L.noise || (L.variety && pos.full <= 4 ? L.variety : 0);
  if (spread && Math.abs(bestScore) < MATE - 1000) {
    let pick = bestMove, top = -INF;
    for (const m of root) {
      const sc = scores.get(code(m));
      if (sc === undefined || sc < -MATE + 1000) continue;
      const noisy = L.noise ? sc + (rng() * 2 - 1) * L.noise : sc >= bestScore - L.variety ? sc + rng() : -INF;
      if (noisy > top) { top = noisy; pick = m; }
    }
    bestMove = pick; bestScore = scores.get(code(pick)) ?? bestScore;
  }
  const { o, ...move } = bestMove;
  return { move, score: bestScore, depth: done, nodes };
}
