// ─────────────────────────────────────────────────────────────
//  SPIDER SOLITAIRE — a stronger solver for four suits (and the others), used only by make-deals.mjs
//  to bank deals. Not loaded by the game page.
//
//  Best-first search on compact positions, phase by phase (see solvePhased): a position is one string
//  (each card as its face, so the two copies of a card are alike), and the search keeps just that string,
//  its parent and the move that led there. Besides single moves it plays "lifts": a built sequence of
//  several one-suit runs (a 7♥ 6♠ 5♠ 4♦) moved in one go through empty columns, as a player would — with
//  e empty columns, up to 2^e runs. It returns real single moves (the lifts expanded), and make-deals.mjs
//  replays them under spider.js before a deal goes in the bank.
// ─────────────────────────────────────────────────────────────
import { clone, play, won, suitIn, rankOf } from './spider.js';

const R = (f) => (f % 13) + 1, S = (f) => (f / 13) | 0;   // a face: suit * 13 + rank - 1

/** The position as faces: { cols: [[faces]], down: [], stock: [faces], done } */
function facesOf(s) {
  const f = (k) => suitIn(k, s.suits) * 13 + rankOf(k) - 1;
  return { cols: s.cols.map((c) => c.map(f)), down: s.down.slice(), stock: s.stock.map(f), done: s.done };
}
const keyOf = (p) => {
  let k = String.fromCharCode(48 + p.stock.length) + String.fromCharCode(48 + p.done);
  for (let i = 0; i < 10; i++) { k += '|' + String.fromCharCode(48 + p.down[i]); for (const f of p.cols[i]) k += String.fromCharCode(64 + f); }
  return k;
};
function fromKey(key, stockAll) {
  const parts = key.split('|'), n = key.charCodeAt(0) - 48;
  const p = { cols: [], down: [], stock: stockAll.slice(0, n), done: key.charCodeAt(1) - 48 };
  for (let i = 1; i <= 10; i++) { const t = parts[i]; p.down.push(t.charCodeAt(0) - 48); const c = []; for (let j = 1; j < t.length; j++) c.push(t.charCodeAt(j) - 64); p.cols.push(c); }
  return p;
}
const copy = (p) => ({ cols: p.cols.map((c) => c.slice()), down: p.down.slice(), stock: p.stock, done: p.done });
const suited = (a, b) => R(b) === R(a) + 1 && S(a) === S(b);    // a sits on b in one suit
function runOf(p, i) { const c = p.cols[i]; if (!c.length) return 0; let n = 1; for (let j = c.length - 1; j > p.down[i] && suited(c[j], c[j - 1]); j--) n++; return n; }
/** How many cards at the bottom of column i are built down by rank (any suits), and their suit breaks. */
function builtOf(p, i) { const c = p.cols[i]; if (!c.length) return 0; let n = 1; for (let j = c.length - 1; j > p.down[i] && R(c[j - 1]) === R(c[j]) + 1; j--) n++; return n; }
function segsIn(c, from) { let k = 1; for (let j = from + 1; j < c.length; j++) if (S(c[j]) !== S(c[j - 1])) k++; return k; }
function turnUp(p, i) { if (p.cols[i].length && p.down[i] >= p.cols[i].length) p.down[i] = p.cols[i].length - 1; }
function clearRun(p, i) {
  const c = p.cols[i];
  if (c.length < 13 || runOf(p, i) < 13 || R(c[c.length - 13]) !== 13) return;
  c.splice(c.length - 13); p.done++; turnUp(p, i);
}
/** Move n cards from column a to b in one go (a lift's result: the empty columns it used end empty). */
function moveN(p, a, b, n) { const ca = p.cols[a]; p.cols[b].push(...ca.splice(ca.length - n)); turnUp(p, a); clearRun(p, b); }
function dealP(p) { const n = p.stock.length; for (let i = 0; i < 10; i++) p.cols[i].push(p.stock[n - 1 - i]); p.stock = p.stock.slice(0, n - 10); for (let i = 0; i < 10; i++) clearRun(p, i); }

const cap = (e) => 2 ** e;   // one-suit runs a lift can carry with e spare empty columns

/** Weights of the position score (tuned on four-suit deals; make-deals passes its own if it likes). */
export const W = { run: 100, stock: 1.2, down: 9, brk: 6, mix: 2.5, empty: 14 };
/** Lower is better. */
function score(p) {
  let h = (8 - p.done) * W.run + p.stock.length * W.stock, empties = 0;
  for (let i = 0; i < 10; i++) {
    const c = p.cols[i], d = p.down[i];
    if (!c.length) { empties++; continue; }
    h += d * W.down;
    for (let j = d + 1; j < c.length; j++) {
      if (R(c[j - 1]) !== R(c[j]) + 1) h += W.brk;          // a break in the build
      else if (S(c[j - 1]) !== S(c[j])) h += W.mix;         // built, but mixed suits
    }
  }
  return h - empties * W.empty;
}

/** Moves: [from, to, n] (n cards, a lift when they span several one-suit runs) or [-1] to deal. */
function movesOf(p) {
  const out = [], empties = [];
  for (let i = 0; i < 10; i++) if (!p.cols[i].length) empties.push(i);
  for (let i = 0; i < 10; i++) {
    const a = p.cols[i];
    if (!a.length) continue;
    const built = builtOf(p, i);
    for (let n = 1; n <= built; n++) {
      const from = a.length - n, c = a[from], segs = segsIn(a, from);
      if (segs > 1 && n < built && S(a[from - 1]) === S(c) && R(a[from - 1]) === R(c) + 1) continue;   // a lift starts at a run's head
      const under = from - 1 >= p.down[i] ? a[from - 1] : undefined, sitsWell = under !== undefined && R(under) === R(c) + 1;
      const spare = empties.length;
      if (segs > cap(spare)) continue;
      for (let j = 0; j < 10; j++) {
        if (j === i || !p.cols[j].length) continue;
        const t = p.cols[j][p.cols[j].length - 1];
        if (R(t) !== R(c) + 1) continue;
        if (sitsWell && !(S(t) === S(c) && S(under) !== S(c))) continue;   // only to improve the suit
        out.push([i, j, n]);
      }
      // into an empty column: whole runs only (a lift there has one spare column fewer), and not a whole column
      if (empties.length && a.length > n && (n === built || S(a[from - 1]) !== S(c) || R(a[from - 1]) !== R(c) + 1) && segs <= cap(spare - 1)) out.push([i, empties[0], n]);
    }
  }
  if (p.stock.length >= 10 && !empties.length) out.push([-1]);
  return out;
}
function apply(p, m) { const q = copy(p); if (m[0] < 0) dealP(q); else moveN(q, m[0], m[1], m[2]); return q; }

/** The single moves a lift of n cards from a to b is made of, on the real state s (spider.js). */
function expand(s, a, b, n) {
  const col = s.cols[a], cards = col.slice(col.length - n), suits = s.suits;
  const segs = [];   // one-suit runs, deepest first: [length]
  let len = 1;
  for (let j = 1; j < cards.length; j++) { if (suitIn(cards[j], suits) === suitIn(cards[j - 1], suits) && rankOf(cards[j - 1]) === rankOf(cards[j]) + 1) len++; else { segs.push(len); len = 1; } }
  segs.push(len);
  const out = [];
  const spare = () => s.cols.map((c, i) => i).filter((i) => !s.cols[i].length && i !== a && i !== b);
  // move the top `k` runs (counting from the deepest index `lo`) of what sits on column `src` to `dst`, using free columns
  const go = (src, dst, runs, free) => {
    if (runs.length === 1) { const m = { kind: 'move', from: src, to: dst, n: runs[0] }; if (!play(s, m)) throw new Error('lift step refused'); out.push(m); return; }
    const e = free[0], rest = free.slice(1), half = Math.min(runs.length - 1, cap(rest.length));
    const top = runs.slice(runs.length - half), low = runs.slice(0, runs.length - half);
    go(src, e, top, rest);
    go(src, dst, low, rest);
    go(e, dst, top, rest);
  };
  go(a, b, segs, spare());
  return out;
}

function makeHeap() {
  const S = [], I = [];
  return {
    get size() { return S.length; },
    push(sc, id) { S.push(sc); I.push(id); let i = S.length - 1; while (i) { const q = (i - 1) >> 1; if (S[q] <= S[i]) break; [S[q], S[i]] = [S[i], S[q]]; [I[q], I[i]] = [I[i], I[q]]; i = q; } },
    pop() { const id = I[0], ls = S.pop(), li = I.pop(); if (S.length) { S[0] = ls; I[0] = li; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < S.length && S[l] < S[m]) m = l; if (r < S.length && S[r] < S[m]) m = r; if (m === i) break; [S[m], S[i]] = [S[i], S[m]]; [I[m], I[i]] = [I[i], I[m]]; i = m; } } return id; },
  };
}
/** The winning single moves from the start, given the search's chain of moves (lifts expanded). */
function realPath(start, ms) {
  const s = clone(start), path = [];
  for (const m of ms) {
    if (m[0] < 0) { const d = { kind: 'deal' }; if (!play(s, d)) return null; path.push(d); }
    else path.push(...expand(s, m[0], m[1], m[2]));
  }
  return won(s) ? path : null;
}

/**
 * The phased search: the five deals from the stock split the game into six phases. In each phase a
 * best-first search (one shared budget) works from the phase's starting positions without dealing; every
 * position it reaches that may deal is dealt and scored, and the best `beam` of those dealt positions
 * start the next phase. So the search never weighs a tidy board before a deal against the mess just
 * after one — and, knowing the stock, it picks the boards the next ten cards fall on best.
 */
export function solvePhased(start, { beam = 24, local = 40000, last = 400000, depthW = 0.1 } = {}) {
  const p0 = facesOf(start), stockAll = p0.stock;
  // each phase keeps its own positions and forgets them once the next phase's starts are chosen: a
  // start carries the moves that led to it from the deal (hist)
  let frontier = [{ key: keyOf(p0), hist: [] }], nodes = 0;
  for (;;) {
    const stockNow = fromKey(frontier[0].key, stockAll).stock.length;
    const finalPhase = stockNow < 10, budget = finalPhase ? last : local * Math.max(1, Math.ceil(frontier.length / 4));
    const keys = [], parent = [], mv = [], root = [], depth = [];
    const seen = new Set(), heap = makeHeap(), dealt = new Map();
    frontier.forEach((f, i) => { if (seen.has(f.key)) return; seen.add(f.key); keys.push(f.key); parent.push(-1); mv.push(null); root.push(i); depth.push(0); heap.push(score(fromKey(f.key, stockAll)), keys.length - 1); });
    const chain = (id) => { const ms = []; for (let k = id; parent[k] >= 0; k = parent[k]) ms.unshift(mv[k]); return frontier[root[id]].hist.concat(ms); };
    let used = 0;
    while (heap.size && used < budget) {
      const id = heap.pop(), p = fromKey(keys[id], stockAll);
      used++; nodes++;
      if (p.done === 8) {
        const path = realPath(start, chain(id));
        return path ? { won: true, nodes, path } : { won: false, nodes, path: null, error: 'replay did not win' };
      }
      for (const m of movesOf(p)) {
        const q = apply(p, m), k = keyOf(q);
        if (m[0] < 0) {   // a deal ends the phase for this line: keep the dealt position as a candidate
          if (!dealt.has(k)) { keys.push(k); parent.push(id); mv.push(m); root.push(root[id]); depth.push(depth[id] + 1); dealt.set(k, [score(q), keys.length - 1]); }
          continue;
        }
        if (seen.has(k)) continue;
        seen.add(k);
        keys.push(k); parent.push(id); mv.push(m); root.push(root[id]); depth.push(depth[id] + 1);
        heap.push(score(q) + depth[keys.length - 1] * depthW, keys.length - 1);
      }
    }
    if (finalPhase || !dealt.size) return { won: false, nodes, path: null };
    frontier = [...dealt.values()].sort((a, b) => a[0] - b[0]).slice(0, beam).map(([, id]) => ({ key: keys[id], hist: chain(id) }));
  }
}
