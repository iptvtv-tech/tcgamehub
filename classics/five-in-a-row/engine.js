// ─────────────────────────────────────────────────────────────
//  FIVE IN A ROW — the computer opponent. Every line of five points on the board is a "window"; a window
//  holding stones of only one colour is worth more the fuller it is, so open lines score high and blocked
//  ones nothing. Moves near the stones are tried best-first (what they build for you plus what they spoil
//  for the other side) in an alpha-beta search; a four must be blocked, a five is taken.
//    Easy    looks at one move: it often takes a five and blocks a four, and likes building lines, with a
//            good wobble.
//    Medium  three moves ahead, among the ten likeliest points.
//    Hard    as deep as it can in about a second, and first looks for a win by fours in a row (each four
//            forces a block, until two fours at once or a five).
//  think(state, { level, rng, timeMs }) → { steps: [{ at }] }
// ─────────────────────────────────────────────────────────────
import { N, CELLS, CENTRE } from './rules.js';

export const LEVELS = {
  easy:   { greedy: true, win: 0.85, block: 0.7, noise: 0.9 },
  medium: { depth: 3, width: 10, nodes: 60000 },
  hard:   { depth: 12, width: 12, deepWidth: 8, nodes: 3e6, time: true, vcf: 14 },
  hint:   { depth: 12, width: 12, deepWidth: 8, nodes: 1.2e6, time: true, vcf: 14 },
};
const W = [0, 1, 12, 140, 1600];
const WIN = 1e7;

// every window of five: its cells, and the windows through each cell
const WINS = [], OF = Array.from({ length: CELLS }, () => []);
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const w = [];
    for (let k = 0; k < 5; k++) { const rr = r + dr * k, cc = c + dc * k; if (rr < 0 || rr >= N || cc < 0 || cc >= N) break; w.push(rr * N + cc); }
    if (w.length === 5) { for (const i of w) OF[i].push(WINS.length); WINS.push(w); }
  }
}
export const WINDOWS = WINS.length;

/** A board the search can change and change back: counts per window, the running score, fours. */
function makeBoard(cells) {
  const b = { cells: cells.slice(), c0: new Int8Array(WINS.length), c1: new Int8Array(WINS.length), score: 0, fours: [0, 0], stones: 0 };
  for (let i = 0; i < CELLS; i++) if (cells[i]) { const v = cells[i]; b.cells[i] = 0; place(b, i, v - 1); }
  return b;
}
const wval = (a, o) => (o ? 0 : W[a] || 0) - (a ? 0 : W[o] || 0);
function place(b, i, side) {
  b.cells[i] = side + 1; b.stones++;
  const A = side ? b.c1 : b.c0, O = side ? b.c0 : b.c1;
  for (const w of OF[i]) {
    const a = A[w], o = O[w];
    const before = side ? -wval(o, a) : wval(a, o);
    if (a === 4 && !o) b.fours[side]--;
    if (o === 4 && !a) b.fours[1 - side]--;
    A[w] = a + 1;
    if (a + 1 === 4 && !o) b.fours[side]++;
    const after = side ? -wval(o, a + 1) : wval(a + 1, o);
    b.score += after - before;
  }
}
function lift(b, i) {
  const side = b.cells[i] - 1;
  b.cells[i] = 0; b.stones--;
  const A = side ? b.c1 : b.c0, O = side ? b.c0 : b.c1;
  for (const w of OF[i]) {
    const a = A[w], o = O[w];
    const before = side ? -wval(o, a) : wval(a, o);
    if (a === 4 && !o) b.fours[side]--;
    A[w] = a - 1;
    if (a - 1 === 4 && !o) b.fours[side]++;
    if (o === 4 && a - 1 === 0) b.fours[1 - side]++;
    const after = side ? -wval(o, a - 1) : wval(a - 1, o);
    b.score += after - before;
  }
}
/** Does placing at i make five for side? */
function fives(b, i, side) {
  const A = side ? b.c1 : b.c0, O = side ? b.c0 : b.c1;
  for (const w of OF[i]) if (A[w] === 4 && !O[w]) return true;
  return false;
}
/** The empty points that finish a window of four for side. */
function fourPoints(b, side) {
  const A = side ? b.c1 : b.c0, O = side ? b.c0 : b.c1, out = new Set();
  for (let w = 0; w < WINS.length; w++) if (A[w] === 4 && !O[w]) for (const i of WINS[w]) if (!b.cells[i]) out.add(i);
  return [...out];
}
/** What a point is worth to side: lines it builds, plus (a little less) the other side's lines it spoils. */
function worth(b, i, side) {
  const A = side ? b.c1 : b.c0, O = side ? b.c0 : b.c1;
  let att = 0, def = 0;
  for (const w of OF[i]) {
    const a = A[w], o = O[w];
    if (!o) att += a >= 4 ? WIN : W[a + 1] - W[a];
    if (!a) def += o >= 4 ? WIN / 2 : W[o + 1] - W[o];
  }
  return att + def * 0.85;
}
/** Empty points within two of a stone (the middle on an empty board), best first for side. */
function candidates(b, side) {
  if (!b.stones) return [{ i: CENTRE, v: 0 }];
  const near = new Uint8Array(CELLS);
  for (let i = 0; i < CELLS; i++) if (b.cells[i]) {
    const r = Math.floor(i / N), c = i % N;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < N && cc >= 0 && cc < N) near[rr * N + cc] = 1;
    }
  }
  const out = [];
  for (let i = 0; i < CELLS; i++) if (near[i] && !b.cells[i]) out.push({ i, v: worth(b, i, side) });
  out.sort((x, y) => y.v - x.v || x.i - y.i);
  return out;
}

export function think(state, { level = 'medium', rng = Math.random, timeMs = 0 } = {}) {
  const L = typeof level === 'string' ? LEVELS[level] || LEVELS.medium : level;
  const me = state.turn, them = 1 - me;
  const b = makeBoard(state.cells);
  const pick = (i) => ({ steps: [{ at: i }] });
  const cand = candidates(b, me);
  if (cand.length === 1) return pick(cand[0].i);
  const myFives = fourPoints(b, me), theirFives = fourPoints(b, them);

  if (L.greedy) {
    if (myFives.length && rng() < L.win) return pick(myFives[0]);
    if (theirFives.length && rng() < L.block) return pick(theirFives[Math.floor(rng() * theirFives.length)]);
    const top = cand.slice(0, 6);
    let best = top[0].i, bv = -Infinity;
    for (const c of top) { const v = Math.log(1 + c.v) * (1 + L.noise * (rng() - 0.5) * 2); if (v > bv) { bv = v; best = c.i; } }
    return pick(best);
  }
  if (myFives.length) return pick(myFives[0]);
  if (theirFives.length === 1) return pick(theirFives[0]);

  let nodes = 0, stop = false;
  const t0 = Date.now(), budget = L.time ? (timeMs || 1000) : 0;
  const tick = () => { if ((++nodes & 511) === 0 && ((budget && Date.now() - t0 > budget) || nodes > L.nodes)) stop = true; return stop; };

  // a win by fours: each four forces the block, until a double four or a five
  // (it gets a share of the time and nodes of its own, then the main search starts afresh)
  let vnodes = 0;
  const vBudget = budget * 0.3, vNodes = Math.min(40000, L.nodes / 4);
  if (L.vcf) {
    const line = vcf(me, L.vcf);
    if (line !== null) return pick(line);
  }
  function vcf(side, depth) {
    if (depth <= 0 || ++vnodes > vNodes || (vBudget && (vnodes & 63) === 0 && Date.now() - t0 > vBudget)) return null;
    const other = 1 - side;
    for (const c of candidates(b, side).slice(0, 40)) {
      const i = c.i;
      place(b, i, side);
      const wins = fourPoints(b, side);
      let ok = null;
      if (wins.length >= 2 && !fourPoints(b, other).length) ok = i;   // two ways to five: one block won't do
      else if (wins.length === 1 && !fourPoints(b, other).length) {
        const blk = wins[0];
        if (!fives(b, blk, other)) {
          place(b, blk, other);
          // the block must not give them a four we can't answer with a five
          if (!b.fours[other] && vcf(side, depth - 2) !== null) ok = i;
          lift(b, blk);
        }
      }
      lift(b, i);
      if (ok !== null) return ok;
    }
    return null;
  }

  function search(side, depth, alpha, beta, ply) {
    if (tick()) return 0;
    const other = 1 - side;
    if (b.fours[side]) return WIN - ply;                    // a five is there to take
    const sv = side ? -b.score : b.score;
    if (depth <= 0) return sv;
    let list;
    const must = b.fours[other] ? fourPoints(b, other) : null;
    if (must) { if (must.length > 1) return -(WIN - ply - 1); list = must; }
    else list = candidates(b, side).slice(0, L.deepWidth || L.width).map((c) => c.i);
    if (!list.length) return 0;
    let best = -Infinity;
    for (const i of list) {
      place(b, i, side);
      const v = -search(other, depth - 1, -beta, -alpha, ply + 1);
      lift(b, i);
      if (stop) return 0;
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  let order = theirFives.length ? theirFives : cand.slice(0, L.width).map((c) => c.i);
  let chosen = order[0];
  for (let d = 1; d <= L.depth; d++) {
    const scored = [];
    for (const i of order) {
      place(b, i, me);
      const v = -search(them, d - 1, -Infinity, Infinity, 1);
      lift(b, i);
      if (stop) break;
      scored.push([i, v]);
    }
    if (stop && d > 1) break;
    if (scored.length) {
      const top = Math.max(...scored.map((x) => x[1]));
      const ties = scored.filter((x) => x[1] >= top - (top >= WIN / 2 || top <= -WIN / 2 ? 0 : 0));
      chosen = ties[Math.floor(rng() * ties.length)][0];
      order = scored.sort((x, y) => y[1] - x[1]).map((x) => x[0]).concat(order.filter((i) => !scored.some((x) => x[0] === i)));
      if (top >= WIN / 2) break;   // a sure win found
    }
    if (stop) break;
  }
  return pick(chosen);
}
