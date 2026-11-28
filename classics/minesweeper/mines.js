// ─────────────────────────────────────────────────────────────
//  MINESWEEPER — the rules, a logic solver and the no-guess board maker. Pure, runs in Node too.
//
//  A board: { w, h, m (mines), mine: Uint8Array(w*h), start: cell index } — cell i = y * w + x.
//  Every board starts from a marked square whose neighbours hold no mine, so the first tap opens an
//  area. A board is only dealt if the solver can clear it from there by logic alone: no guessing, ever.
//  The solver uses what a careful player uses: a number with all its mines found frees the rest; a
//  number with as many hidden squares as mines left marks them all; two numbers that share squares
//  ("this 1 is inside that 2") settle the squares where they differ; and, near the end, the mine count.
// ─────────────────────────────────────────────────────────────
import { hashString } from '../../assets/js/rng.js';

export const LEVELS = {
  beginner: { id: 'beginner', name: 'Beginner', w: 9, h: 9, m: 10 },
  intermediate: { id: 'intermediate', name: 'Intermediate', w: 16, h: 16, m: 40 },
  expert: { id: 'expert', name: 'Expert', w: 30, h: 16, m: 99 },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const nbCache = new Map();
/** The neighbours of every cell on a w×h board (cached). */
export function neighbours(w, h) {
  const key = `${w}x${h}`;
  if (nbCache.has(key)) return nbCache.get(key);
  const out = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < w && Y < h) n.push(Y * w + X);
    }
    out.push(n);
  }
  nbCache.set(key, out);
  return out;
}
/** The number on every cell (mines around it); -1 on a mine. */
export function numbers(b) {
  const nb = neighbours(b.w, b.h);
  return Array.from({ length: b.w * b.h }, (_, i) => (b.mine[i] ? -1 : nb[i].reduce((s, j) => s + b.mine[j], 0)));
}

/** Lay mines at random (never on or next to the start square). */
export function layMines(level, start, rand) {
  const { w, h, m } = level, nb = neighbours(w, h), banned = new Set([start, ...nb[start]]);
  const free = [];
  for (let i = 0; i < w * h; i++) if (!banned.has(i)) free.push(i);
  for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
  const mine = new Uint8Array(w * h);
  for (let k = 0; k < m; k++) mine[free[k]] = 1;
  return { w, h, m, mine, start };
}

// ── a game in play: what the player knows ──
/** state: { b, open: Uint8Array, flag: Uint8Array, opened: count, lost, won } */
export function newPlay(b) { return { b, num: numbers(b), open: new Uint8Array(b.w * b.h), flag: new Uint8Array(b.w * b.h), opened: 0, lost: false, won: false }; }
/** Open a square (and the area around any 0). Returns the cells opened; sets lost if it was a mine. */
export function open(s, i) {
  if (s.lost || s.won || s.open[i] || s.flag[i]) return [];
  if (s.b.mine[i]) { s.lost = true; s.open[i] = 1; return [i]; }
  const nb = neighbours(s.b.w, s.b.h), done = [], stack = [i];
  s.open[i] = 1;
  while (stack.length) {
    const c = stack.pop();
    done.push(c); s.opened++;
    if (s.num[c] === 0) for (const j of nb[c]) if (!s.open[j] && !s.flag[j]) { s.open[j] = 1; stack.push(j); }
  }
  if (s.opened === s.b.w * s.b.h - s.b.m) s.won = true;
  return done;
}
export function toggleFlag(s, i) { if (s.lost || s.won || s.open[i]) return false; s.flag[i] ^= 1; return true; }
/** Tap an open number whose flags are all placed: open the rest around it (wrong flags lose). */
export function chord(s, i) {
  if (!s.open[i] || s.num[i] <= 0) return [];
  const nb = neighbours(s.b.w, s.b.h)[i];
  if (nb.filter((j) => s.flag[j]).length !== s.num[i]) return [];
  const out = [];
  for (const j of nb) if (!s.open[j] && !s.flag[j]) out.push(...open(s, j));
  return out;
}
export const flagsLeft = (s) => s.b.m - s.flag.reduce((a, f) => a + f, 0);

/**
 * Clear a board by logic alone from its start square. Returns { solved, steps, opened, flagged, sound } —
 * sound: every square it opened was safe and every square it marked was a mine (checked against the
 * real board). steps = rounds of deduction (a rough measure of difficulty). onRound(knowledge) sees every
 * round's deductions before they're used (check.mjs proves each one by trying every possible layout).
 */
export function solve(b, { maxRounds = 10000, onRound = null } = {}) {
  const { w, h, m } = b, N = w * h, nb = neighbours(w, h), num = numbers(b);
  const open = new Uint8Array(N), mine = new Uint8Array(N);   // what the solver knows
  let opened = 0, flagged = 0, sound = true;
  const reveal = (i) => {
    if (open[i]) return;
    if (b.mine[i]) { sound = false; return; }
    const st = [i]; open[i] = 1;
    while (st.length) { const c = st.pop(); opened++; if (num[c] === 0) for (const j of nb[c]) if (!open[j]) { open[j] = 1; st.push(j); } }
  };
  const mark = (i) => { if (mine[i]) return; if (!b.mine[i]) sound = false; mine[i] = 1; flagged++; };
  reveal(b.start);
  let steps = 0;
  for (; steps < maxRounds && opened < N - m && sound; steps++) {
    // the constraints: for each open number next to hidden squares, { cells (hidden, unmarked), left (mines still to find) }
    const cons = [];
    for (let i = 0; i < N; i++) {
      if (!open[i] || num[i] <= 0) continue;
      const cells = [];
      let left = num[i];
      for (const j of nb[i]) { if (mine[j]) left--; else if (!open[j]) cells.push(j); }
      if (cells.length) cons.push({ cells, left });
    }
    const safe = new Set(), mines = new Set();
    for (const c of cons) {
      if (c.left === 0) c.cells.forEach((j) => safe.add(j));
      else if (c.left === c.cells.length) c.cells.forEach((j) => mines.add(j));
    }
    if (!safe.size && !mines.size) {
      // pairs of numbers that share squares
      const byCell = new Map();
      cons.forEach((c, k) => c.cells.forEach((j) => { if (!byCell.has(j)) byCell.set(j, []); byCell.get(j).push(k); }));
      const sets = cons.map((c) => new Set(c.cells));
      outer: for (let a = 0; a < cons.length; a++) {
        const seen = new Set();
        for (const j of cons[a].cells) for (const bk of byCell.get(j)) {
          if (bk === a || seen.has(bk)) continue;
          seen.add(bk);
          const A = cons[a], B = cons[bk];
          const onlyA = A.cells.filter((x) => !sets[bk].has(x)), onlyB = B.cells.filter((x) => !sets[a].has(x));
          // mines(A only) − mines(B only) = A.left − B.left; if that's every square A has alone, those are all
          // mines and B's own squares are all safe (with nothing of its own, A inside B: B's extra squares are safe)
          if (A.left - B.left === onlyA.length) { onlyA.forEach((x) => mines.add(x)); onlyB.forEach((x) => safe.add(x)); }
          if (safe.size || mines.size) break outer;
        }
      }
    }
    if (!safe.size && !mines.size) {
      // the mine count: every hidden square away from the numbers, once the numbers account for the rest
      const hidden = [];
      for (let i = 0; i < N; i++) if (!open[i] && !mine[i]) hidden.push(i);
      const left = m - flagged;
      if (left === 0) hidden.forEach((j) => safe.add(j));
      else if (left === hidden.length) hidden.forEach((j) => mines.add(j));
      else {
        // if disjoint numbers alone need all the mines left, everything else is safe
        const used = new Set(); let need = 0;
        for (const c of cons) if (c.cells.every((j) => !used.has(j))) { c.cells.forEach((j) => used.add(j)); need += c.left; }
        if (need === left) for (const j of hidden) if (!used.has(j)) safe.add(j);
      }
    }
    if (!safe.size && !mines.size) break;
    onRound?.({ open: open.slice(), mine: mine.slice(), safe: [...safe], mines: [...mines] });
    mines.forEach(mark);
    safe.forEach(reveal);
  }
  return { solved: sound && opened === N - m, steps, opened, flagged, sound };
}

/**
 * A no-guess board: lay mines from `seed` (and the next seeds, in order) until the solver clears one.
 * The start square is chosen by the same random numbers, away from the edge. Deterministic: the same
 * level and seed always give the same board (the deal of the day). Returns the board plus tries.
 */
export function makeBoard(level, seed, { maxTries = 4000 } = {}) {
  const rand = rng(seed);
  for (let tries = 1; tries <= maxTries; tries++) {
    const x = 1 + Math.floor(rand() * (level.w - 2)), y = 1 + Math.floor(rand() * (level.h - 2));
    const b = layMines(level, y * level.w + x, rand);
    if (solve(b).solved) return { ...b, seed, tries };
  }
  return null;
}

/** The deal of the day: an Intermediate board from the date alone (the same for everyone). */
export const DAILY_LEVEL = LEVELS.intermediate;
export const dailyBoard = (key) => makeBoard(DAILY_LEVEL, hashString(`minesweeper:${key}`));
