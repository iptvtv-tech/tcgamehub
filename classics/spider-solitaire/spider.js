// ─────────────────────────────────────────────────────────────
//  SPIDER SOLITAIRE — the rules and a solver. Pure, runs in Node (checker, the deal bank).
//
//  Two packs, 104 cards. A card is a number 0–103: rank = k % 13 + 1, its pack-set = Math.floor(k / 13)
//  (0–7); its suit depends on the game: 1 suit = all ♠; 2 suits = ♠ and ♥; 4 suits = ♠ ♥ ♦ ♣ twice.
//  Ten columns (the first four get six cards, the rest five; the last card face up), 50 cards in the
//  stock, dealt ten at a time — one onto every column, and only when no column is empty. Build down
//  regardless of suit; a run in one suit moves as a whole; a full run King to Ace in one suit leaves
//  the table. Win when all eight runs are off.
// ─────────────────────────────────────────────────────────────
export const rankOf = (k) => (k % 13) + 1;
/** The suit (0 ♠, 1 ♥, 2 ♦, 3 ♣) of card k in a game of `suits` suits. */
export const suitIn = (k, suits) => { const set = Math.floor(k / 13); return suits === 1 ? 0 : suits === 2 ? set % 2 : set % 4; };
/** The face to draw (0–51, as in Solitaire) of card k. */
export const faceOf = (k, suits) => suitIn(k, suits) * 13 + rankOf(k) - 1;

function shuffled(seed) {
  let a = seed >>> 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const d = Array.from({ length: 104 }, (_, i) => i);
  for (let i = 103; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
/** A game: { seed, suits, cols: [[cards]×10], down: [face-down count per column], stock: [cards], done: runs off } */
export function deal(seed, suits = 1) {
  const d = shuffled(seed + suits * 1000003), cols = [], down = [];
  let k = 0;
  for (let i = 0; i < 10; i++) { const n = i < 4 ? 6 : 5; cols.push(d.slice(k, k + n)); down.push(n - 1); k += n; }
  return { seed, suits, cols, down, stock: d.slice(k), done: 0 };
}
export const clone = (s) => ({ ...s, cols: s.cols.map((c) => c.slice()), down: s.down.slice(), stock: s.stock.slice() });
export const won = (s) => s.done === 8;
const follows = (a, b, suits) => rankOf(b) === rankOf(a) + 1 && suitIn(a, suits) === suitIn(b, suits);   // a on b in one suit
/** How many cards at the bottom of column i make one run in one suit (face up). */
export function runLen(s, i) {
  const col = s.cols[i];
  if (!col.length) return 0;
  let n = 1;
  for (let j = col.length - 1; j > s.down[i] && follows(col[j], col[j - 1], s.suits); j--) n++;
  return n;
}
function turnUp(s, i) { if (s.cols[i].length && s.down[i] >= s.cols[i].length) s.down[i] = s.cols[i].length - 1; }
/** A full run (King to Ace, one suit) at the bottom of column i leaves the table. Returns true if one did. */
function clearRun(s, i) {
  const col = s.cols[i];
  if (col.length < 13 || runLen(s, i) < 13 || rankOf(col[col.length - 13]) !== 13) return false;
  col.splice(col.length - 13); s.done++; turnUp(s, i); return true;
}
/**
 * Moves: { kind: 'move', from, to, n } (the last n cards of a column) or { kind: 'deal' }.
 * play() makes one in place (null if illegal); runs that complete leave the table at once.
 */
export function play(s, m) {
  if (m.kind === 'deal') {
    if (s.stock.length < 10 || s.cols.some((c) => !c.length)) return null;
    for (let i = 0; i < 10; i++) s.cols[i].push(s.stock.pop());
    for (let i = 0; i < 10; i++) clearRun(s, i);
    return s;
  }
  const a = s.cols[m.from], b = s.cols[m.to], n = m.n;
  if (m.from === m.to || n < 1 || n > runLen(s, m.from)) return null;
  const c = a[a.length - n];
  if (b.length && rankOf(b[b.length - 1]) !== rankOf(c) + 1) return null;
  b.push(...a.splice(a.length - n)); turnUp(s, m.from); clearRun(s, m.to);
  return s;
}

/**
 * Try to win a deal (best-first: fewest cards still to clear, fewest face-down cards, longest runs in
 * one suit; the same position is looked at once). Returns { won, nodes, path } — path = real moves.
 */
export function solve(start, { budget = 200000 } = {}) {
  const S = start.suits;
  const keyOf = (s) => `${s.stock.length}|${s.done}|${s.cols.map((c, i) => `${s.down[i]}:${c.map(rankOfSuit).join('.')}`).join('|')}`;
  const rankOfSuit = (k) => rankOf(k) * 4 + suitIn(k, S);      // cards of the same rank and suit are alike
  const score = (s) => {
    let h = (8 - s.done) * 60 + s.down.reduce((a, b) => a + b, 0) * 6 + s.stock.length * 1.5;
    for (let i = 0; i < 10; i++) {
      const col = s.cols[i];
      for (let j = s.down[i] + 1; j < col.length; j++) {
        if (rankOf(col[j - 1]) !== rankOf(col[j]) + 1) h += 4;          // a break in the build
        else if (suitIn(col[j - 1], S) !== suitIn(col[j], S)) h += 2;   // built, but mixed suits
      }
      if (!col.length) h -= 5;
    }
    return h;
  };
  const movesOf = (s) => {
    const out = [], empties = [];
    for (let i = 0; i < 10; i++) if (!s.cols[i].length) empties.push(i);
    for (let i = 0; i < 10; i++) {
      const a = s.cols[i], run = runLen(s, i);
      for (let n = 1; n <= run; n++) {
        const c = a[a.length - n], under = a[a.length - n - 1], sitsWell = under !== undefined && a.length - n - 1 >= s.down[i] && rankOf(under) === rankOf(c) + 1;
        for (let j = 0; j < 10; j++) {
          if (j === i || !s.cols[j].length) continue;
          const t = s.cols[j][s.cols[j].length - 1];
          if (rankOf(t) !== rankOf(c) + 1) continue;
          if (sitsWell && !(suitIn(t, S) === suitIn(c, S) && suitIn(under, S) !== suitIn(c, S))) continue;   // only to improve the suit
          out.push({ kind: 'move', from: i, to: j, n });
        }
        if (empties.length && n === run && a.length > n) out.push({ kind: 'move', from: i, to: empties[0], n });
      }
    }
    if (s.stock.length >= 10 && !empties.length) out.push({ kind: 'deal' });
    return out;
  };
  const heap = [], push = (x) => { heap.push(x); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const nodesList = [{ s: clone(start), parent: -1, m: null, depth: 0 }], seen = new Set([keyOf(start)]);
  push([score(start), 0]);
  let nodes = 0;
  while (heap.length && nodes < budget) {
    const [, id] = pop(), node = nodesList[id];
    nodes++;
    if (won(node.s)) { const path = []; for (let k = id; nodesList[k].m; k = nodesList[k].parent) path.unshift(nodesList[k].m); return { won: true, nodes, path }; }
    for (const m of movesOf(node.s)) {
      const t = clone(node.s);
      if (!play(t, m)) continue;
      const k = keyOf(t);
      if (seen.has(k)) continue;
      seen.add(k);
      nodesList.push({ s: t, parent: id, m, depth: node.depth + 1 });
      push([score(t) + (node.depth + 1) * 0.3, nodesList.length - 1]);
    }
  }
  return { won: false, nodes, path: null };
}
/** Play a path of moves from the deal; returns the final state. */
export function replay(start, path) {
  const s = clone(start);
  for (const m of path) if (!play(s, m)) throw new Error(`illegal move ${JSON.stringify(m)}`);
  return s;
}
