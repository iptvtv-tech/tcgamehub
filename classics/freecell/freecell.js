// ─────────────────────────────────────────────────────────────
//  FREECELL — the rules and a solver. Pure, runs in Node (checker, tests, the deal bank).
//
//  Cards 0–51 as in Solitaire: suit = Math.floor(c / 13) (0 ♠, 1 ♥, 2 ♦, 3 ♣), rank = c % 13 + 1.
//  Deals are the classic Microsoft FreeCell deal numbers (the same game #1 as everywhere): eight
//  columns, every card face up; four free cells; four foundations up by suit from Ace to King; build
//  down in alternating colours. A run moves as one move if there's room to do it card by card: up to
//  (free cells + 1) × 2^(empty columns) cards — one empty column fewer when the run goes into one.
// ─────────────────────────────────────────────────────────────
export const suitOf = (c) => Math.floor(c / 13);
export const rankOf = (c) => (c % 13) + 1;
export const redOf = (c) => suitOf(c) === 1 || suitOf(c) === 2;

/** The Microsoft deal: its own random numbers, cards in the order A♣ A♦ A♥ A♠ 2♣ …, dealt across. */
export function deal(n) {
  let seed = n >>> 0;
  const rand = () => { seed = (Math.imul(seed, 214013) + 2531011) >>> 0; return (seed >>> 16) & 0x7fff; };
  const deck = Array.from({ length: 52 }, (_, i) => i), cols = [[], [], [], [], [], [], [], []];
  let left = 52;
  for (let i = 0; i < 52; i++) {
    const j = rand() % left, ms = deck[j]; deck[j] = deck[--left];
    const msSuit = ms & 3, rank = (ms >> 2) + 1;               // MS suits: ♣ ♦ ♥ ♠
    cols[i % 8].push([3, 2, 1, 0][msSuit] * 13 + rank - 1);
  }
  return { n, cols, cells: [null, null, null, null], found: [0, 0, 0, 0] };
}
export const clone = (s) => ({ ...s, cols: s.cols.map((c) => c.slice()), cells: s.cells.slice(), found: s.found.slice() });
export const won = (s) => s.found.every((r) => r === 13);
export const toFound = (s, c) => s.found[suitOf(c)] === rankOf(c) - 1;
const onto = (a, b) => rankOf(b) === rankOf(a) + 1 && redOf(a) !== redOf(b);   // a goes on b
/** How many cards can move as one run (into an empty column or not). */
export function maxRun(s, toEmpty) {
  const free = s.cells.filter((c) => c === null).length, empty = s.cols.filter((c) => !c.length).length - (toEmpty ? 1 : 0);
  return (free + 1) * 2 ** Math.max(0, empty);
}
/** The length of the movable run at the bottom of a column (alternating colours, one rank apart). */
export function runLen(col) {
  let n = col.length ? 1 : 0;
  for (let i = col.length - 1; i > 0 && onto(col[i], col[i - 1]); i--) n++;
  return n;
}

/**
 * Moves: { kind: 'cf' column→foundation | 'lf' cell→foundation | 'cl' column→cell | 'lc' cell→column |
 * 'cc' n cards column→column, from, to, n }. play() makes one in place (null if illegal).
 */
export function play(s, m) {
  switch (m.kind) {
    case 'cf': { const col = s.cols[m.from], c = col[col.length - 1]; if (c === undefined || !toFound(s, c)) return null; col.pop(); s.found[suitOf(c)]++; return s; }
    case 'lf': { const c = s.cells[m.from]; if (c === null || c === undefined || !toFound(s, c)) return null; s.cells[m.from] = null; s.found[suitOf(c)]++; return s; }
    case 'cl': { const col = s.cols[m.from]; const to = m.to ?? s.cells.indexOf(null); if (!col.length || to < 0 || s.cells[to] !== null) return null; s.cells[to] = col.pop(); return s; }
    case 'lc': { const c = s.cells[m.from], col = s.cols[m.to]; if (c === null || c === undefined || (col.length && !onto(c, col[col.length - 1]))) return null; col.push(c); s.cells[m.from] = null; return s; }
    case 'cc': {
      const a = s.cols[m.from], b = s.cols[m.to], n = m.n;
      if (m.from === m.to || n < 1 || n > runLen(a) || n > maxRun(s, !b.length)) return null;
      if (b.length && !onto(a[a.length - n], b[b.length - 1])) return null;
      b.push(...a.splice(a.length - n)); return s;
    }
    default: return null;
  }
}
/** A card is safe to put up when both cards of the other colour one rank lower are already up. */
export const safe = (s, c) => rankOf(c) <= 2 || (redOf(c) ? [0, 3] : [1, 2]).every((su) => s.found[su] >= rankOf(c) - 1);

/**
 * Try to win a deal: a best-first search — the most promising position (fewest cards left to put up,
 * least out of order, free cells empty) is looked at next; safe cards go up straight away; the same
 * position in another column order is only looked at once. Returns { won, nodes, path } — path is a
 * list of real moves for play(). budget: give up after this many positions.
 */
export function solve(start, { budget = 200000 } = {}) {
  const keyOf = (s) => `${s.found.join('')}|${s.cells.filter((c) => c !== null).sort((a, b) => a - b).join(',')}|${s.cols.map((c) => c.join(',')).sort().join('|')}`;
  const score = (s) => {
    let h = (52 - s.found.reduce((a, b) => a + b, 0)) * 4;
    for (const col of s.cols) for (let i = 0; i < col.length; i++) {          // a card above a lower card of its own suit, or above any card it must wait for
      for (let j = 0; j < i; j++) if (rankOf(col[j]) < rankOf(col[i]) && suitOf(col[j]) === suitOf(col[i])) { h += 3; break; }
    }
    h += s.cells.filter((c) => c !== null).length * 2 - s.cols.filter((c) => !c.length).length * 2;
    return h;
  };
  // safe cards up, as part of the move that freed them
  const settle = (s, steps) => {
    for (let again = true; again;) {
      again = false;
      for (let i = 0; i < 8; i++) { const col = s.cols[i], c = col[col.length - 1]; if (c !== undefined && toFound(s, c) && safe(s, c)) { play(s, { kind: 'cf', from: i }); steps.push({ kind: 'cf', from: i }); again = true; } }
      for (let i = 0; i < 4; i++) { const c = s.cells[i]; if (c !== null && toFound(s, c) && safe(s, c)) { play(s, { kind: 'lf', from: i }); steps.push({ kind: 'lf', from: i }); again = true; } }
    }
  };
  const movesOf = (s) => {
    const out = [], empty = s.cols.findIndex((c) => !c.length), cell = s.cells.indexOf(null);
    for (let i = 0; i < 8; i++) { const col = s.cols[i], c = col[col.length - 1]; if (c !== undefined && toFound(s, c)) out.push({ kind: 'cf', from: i }); }
    for (let i = 0; i < 4; i++) { const c = s.cells[i]; if (c !== null && toFound(s, c)) out.push({ kind: 'lf', from: i }); }
    for (let i = 0; i < 4; i++) {
      const c = s.cells[i]; if (c === null) continue;
      for (let j = 0; j < 8; j++) { const col = s.cols[j]; if (col.length && onto(c, col[col.length - 1])) out.push({ kind: 'lc', from: i, to: j }); }
      if (empty >= 0) out.push({ kind: 'lc', from: i, to: empty });
    }
    for (let i = 0; i < 8; i++) {
      const a = s.cols[i]; if (!a.length) continue;
      const run = runLen(a);
      for (let j = 0; j < 8; j++) {
        if (j === i) continue;
        const b = s.cols[j];
        if (b.length) { for (let n = 1; n <= run; n++) if (onto(a[a.length - n], b[b.length - 1]) && n <= maxRun(s, false)) out.push({ kind: 'cc', from: i, to: j, n }); }
        else if (j === empty && run < a.length) for (let n = 1; n <= Math.min(run, maxRun(s, true)); n++) out.push({ kind: 'cc', from: i, to: j, n });
      }
      if (cell >= 0) out.push({ kind: 'cl', from: i, to: cell });
    }
    return out;
  };
  // a binary heap of [score, id]
  const heap = [], push = (x) => { heap.push(x); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const first = clone(start), steps0 = [];
  settle(first, steps0);
  const nodesList = [{ s: first, parent: -1, steps: steps0, depth: 0 }], seen = new Set([keyOf(first)]);
  push([score(first), 0]);
  let nodes = 0;
  while (heap.length && nodes < budget) {
    const [, id] = pop(), node = nodesList[id];
    nodes++;
    if (won(node.s)) {
      const path = [];
      for (let k = id; k >= 0; k = nodesList[k].parent) path.unshift(...nodesList[k].steps);
      return { won: true, nodes, path };
    }
    for (const m of movesOf(node.s)) {
      const t = clone(node.s), steps = [m];
      play(t, m); settle(t, steps);
      const k = keyOf(t);
      if (seen.has(k)) continue;
      seen.add(k);
      nodesList.push({ s: t, parent: id, steps, depth: node.depth + 1 });
      push([score(t) + (node.depth + 1) * 0.5, nodesList.length - 1]);
    }
  }
  return { won: false, nodes, path: null };
}

/** Play a path of moves from the deal; returns the final state (won(state) if it's a true win). */
export function replay(start, path) {
  const s = clone(start);
  for (const m of path) if (!play(s, m)) throw new Error(`illegal move ${JSON.stringify(m)}`);
  return s;
}
