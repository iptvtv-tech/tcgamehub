// ─────────────────────────────────────────────────────────────
//  MINI CROSSWORD — the grids and the filler. Pure, runs in Node too.
//
//  A 5×5 grid with a few black squares in a symmetric pattern; every across and down run of two or more
//  white squares is a word from our bank (clues.js), no word twice. The filler tries the run with the fewest
//  possible words first, in an order from the seed, and backs up when stuck. The puzzles of the day are
//  made ahead (make-puzzles.mjs → puzzles.js) and proven again by check.mjs.
// ─────────────────────────────────────────────────────────────
import { WORDS } from './clues.js';

/** Grid patterns ('#' black), symmetric when turned upside down.
 *  0 — the lattice: three 5-letter answers across and three down, crossing at nine squares.
 *  1 — the staircase: answers of 3, 4 and 5 letters with every square in two of them. It needed the
 *      bank doubled (Nov 2026, 1,703 words): now 150 seeds out of 150 fill at the first try. */
export const PATTERNS = [
  ['.....', '.#.#.', '.....', '.#.#.', '.....'],
  ['##...', '#....', '.....', '....#', '...##'],
];
/** The shape of the mini of the day: the two take turns, day by day (day 0 = the first mini). */
export const shapeForDay = (d) => d % PATTERNS.length;
/** The runs of a pattern: { dir: 'a' | 'd', cells: [indices], num } numbered like a crossword. */
export function slots(pattern) {
  const open = (r, c) => r >= 0 && c >= 0 && r < 5 && c < 5 && pattern[r][c] === '.';
  const out = [];
  let num = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    if (!open(r, c)) continue;
    const startA = !open(r, c - 1) && open(r, c + 1), startD = !open(r - 1, c) && open(r + 1, c);
    if (!startA && !startD) continue;
    num++;
    if (startA) { const cells = []; for (let k = c; open(r, k); k++) cells.push(r * 5 + k); out.push({ dir: 'a', cells, num }); }
    if (startD) { const cells = []; for (let k = r; open(k, c); k++) cells.push(k * 5 + c); out.push({ dir: 'd', cells, num }); }
  }
  return out;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const BY_LEN = { 3: [], 4: [], 5: [] };
for (const w of WORDS) BY_LEN[w.length]?.push(w);

/** Fill a pattern from a seed. Returns { pattern, grid (25 chars, '#' black), words: [{ dir, num, cells, word }] } or null. */
export function fill(patternIndex, seed, { budget = 20000, avoid = null } = {}) {
  const pattern = PATTERNS[patternIndex], ss = slots(pattern), rand = rng(seed);
  const grid = pattern.join('').split('').map((ch) => (ch === '#' ? '#' : ''));
  const order = {};
  for (const len of [3, 4, 5]) { const a = BY_LEN[len].slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } order[len] = a; }
  const chosen = new Array(ss.length).fill(null), used = new Set();
  let nodes = 0;
  const fits = (s, w) => s.cells.every((c, k) => !grid[c] || grid[c] === w[k]);
  const go = () => {
    if (++nodes > budget) return false;
    let best = -1, bestList = null;
    for (let i = 0; i < ss.length; i++) {
      if (chosen[i]) continue;
      const list = order[ss[i].cells.length].filter((w) => !used.has(w) && !avoid?.has(w) && fits(ss[i], w));
      if (!list.length) return false;
      if (!bestList || list.length < bestList.length) { best = i; bestList = list; }
    }
    if (best < 0) return true;
    // the first word: the long across run, in the seed's order (so different seeds make different grids)
    if (chosen.every((x) => !x)) { best = ss.findIndex((x) => x.dir === 'a' && x.cells.length === 5); bestList = order[5].filter((w) => !avoid?.has(w) && fits(ss[best], w)); }
    const s = ss[best];
    for (const w of bestList) {
      const before = s.cells.map((c) => grid[c]);
      s.cells.forEach((c, k) => { grid[c] = w[k]; });
      chosen[best] = w; used.add(w);
      if (go()) return true;
      chosen[best] = null; used.delete(w);
      s.cells.forEach((c, k) => { grid[c] = before[k]; });
    }
    return false;
  };
  if (!go()) return null;
  return { pattern: patternIndex, grid: grid.join(''), nodes, words: ss.map((s, i) => ({ ...s, word: chosen[i] })) };
}
/** Read a stored puzzle back ({ p: pattern, g: grid }) with its runs and words. */
export function readPuzzle({ p, g }) {
  return { pattern: p, grid: g, words: slots(PATTERNS[p]).map((s) => ({ ...s, word: s.cells.map((c) => g[c]).join('') })) };
}
/**
 * A filled puzzle from a seed: short searches from the seed and the seeds after it (a search that wanders
 * gives up early and the next one starts fresh — much faster than one long search). Deterministic.
 * avoid: words to leave out (the puzzles of the day skip the last three weeks' words).
 */
export function makePuzzle(seed, { tries = 60, budget = 4000, shape = (seed >>> 0) % PATTERNS.length, avoid = null } = {}) {
  for (let k = 0; k < tries; k++) { const p = fill(shape, (seed + k * 7919) >>> 0, { budget, avoid }); if (p) return { ...p, seed, tries: k + 1 }; }
  return null;
}
