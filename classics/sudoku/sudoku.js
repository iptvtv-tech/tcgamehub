// ─────────────────────────────────────────────────────────────
//  SUDOKU — the solver, the logic grader and the puzzle maker. Pure, runs in Node too.
//
//  A grid is 81 numbers, row by row (0 = empty). Every puzzle we deal has exactly ONE answer, and
//  can be solved by reasoning alone — no trial and error. Its level is the hardest step a person needs:
//    Easy    — singles only (the one place a digit can go; the one digit a square can hold), lots of givens
//    Medium  — singles only, fewer givens
//    Hard    — also pointing / claiming (a digit locked in one line of a box) and pairs/triples
//    Expert  — also X-Wing, Swordfish, XY-Wing and hidden/naked quads
// ─────────────────────────────────────────────────────────────
import { hashString } from '../../assets/js/rng.js';

export const LEVELS = {
  easy: { id: 'easy', name: 'Easy', rank: 1, givens: [36, 40] },
  medium: { id: 'medium', name: 'Medium', rank: 2, givens: [28, 33] },
  hard: { id: 'hard', name: 'Hard', rank: 3, givens: [24, 32] },
  expert: { id: 'expert', name: 'Expert', rank: 4, givens: [22, 30] },
};
const LEVEL_OF_RANK = [null, 'easy', 'medium', 'hard', 'expert'];

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ── the houses (rows, columns, boxes) and each square's peers ──
export const ROWS = [], COLS = [], BOXES = [];
for (let k = 0; k < 9; k++) {
  ROWS.push(Array.from({ length: 9 }, (_, j) => k * 9 + j));
  COLS.push(Array.from({ length: 9 }, (_, j) => j * 9 + k));
  BOXES.push(Array.from({ length: 9 }, (_, j) => (Math.floor(k / 3) * 3 + Math.floor(j / 3)) * 9 + (k % 3) * 3 + (j % 3)));
}
export const HOUSES = [...ROWS, ...COLS, ...BOXES];
export const rowOf = (i) => Math.floor(i / 9), colOf = (i) => i % 9, boxOf = (i) => Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3);
export const PEERS = Array.from({ length: 81 }, (_, i) => {
  const s = new Set([...ROWS[rowOf(i)], ...COLS[colOf(i)], ...BOXES[boxOf(i)]]); s.delete(i); return [...s];
});
const ALL = 0x3fe;                                   // bits 1..9
const bit = (d) => 1 << d;
const pop = (m) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const digits = (m) => { const out = []; for (let d = 1; d <= 9; d++) if (m & bit(d)) out.push(d); return out; };

/** Does the grid break a rule (the same digit twice in a house)? */
export function clash(g) {
  for (const h of HOUSES) { let seen = 0; for (const i of h) { const d = g[i]; if (!d) continue; if (seen & bit(d)) return true; seen |= bit(d); } }
  return false;
}

/**
 * Count answers (stopping at `limit`) by search: the square with the fewest options first.
 * Returns { count, answer } — answer is the first one found.
 */
export function countSolutions(grid, limit = 2) {
  const g = grid.slice(), rowM = new Array(9).fill(0), colM = new Array(9).fill(0), boxM = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) { const d = g[i]; if (!d) continue; const b = bit(d); if ((rowM[rowOf(i)] | colM[colOf(i)] | boxM[boxOf(i)]) & b) return { count: 0, answer: null }; rowM[rowOf(i)] |= b; colM[colOf(i)] |= b; boxM[boxOf(i)] |= b; }
  let count = 0, answer = null;
  const go = () => {
    let best = -1, bestM = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = ALL & ~(rowM[rowOf(i)] | colM[colOf(i)] | boxM[boxOf(i)]), n = pop(m);
      if (n < bestN) { best = i; bestM = m; bestN = n; if (n <= 1) break; }
    }
    if (best < 0) { count++; if (!answer) answer = g.slice(); return count >= limit; }
    if (!bestN) return false;
    const r = rowOf(best), c = colOf(best), bx = boxOf(best);
    for (let d = 1; d <= 9; d++) {
      const b = bit(d);
      if (!(bestM & b)) continue;
      g[best] = d; rowM[r] |= b; colM[c] |= b; boxM[bx] |= b;
      if (go()) return true;
      g[best] = 0; rowM[r] &= ~b; colM[c] &= ~b; boxM[bx] &= ~b;
    }
    return false;
  };
  go();
  return { count, answer };
}

/** A random full grid (seeded). */
export function fullGrid(rand) {
  const g = new Array(81).fill(0);
  const fill = (i) => {
    if (i === 81) return true;
    const order = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let k = 8; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    for (const d of order) { if (PEERS[i].some((p) => g[p] === d)) continue; g[i] = d; if (fill(i + 1)) return true; }
    g[i] = 0; return false;
  };
  fill(0);
  return g;
}

// ── solving like a person ──
/** Pencil marks for every empty square: the digits no peer already holds. */
export function candidates(g) {
  const cand = new Array(81).fill(0);
  for (let i = 0; i < 81; i++) { if (g[i]) continue; let m = ALL; for (const p of PEERS[i]) if (g[p]) m &= ~bit(g[p]); cand[i] = m; }
  return cand;
}
/**
 * Solve by logic, simplest step first. Returns { solved, rank (1–4: the hardest step needed; 5 = stuck),
 * steps: [{ rank, name }] , grid }. Each step either fills a square or removes pencil marks.
 * answer (for check.mjs): throw the moment a step places a wrong digit or rubs out the right one.
 */
export function logicSolve(grid, { maxRank = 4, answer = null } = {}) {
  const g = grid.slice(), cand = candidates(g), steps = [];
  let rank = 1, current = '';
  const wrong = (i, what) => { throw new Error(`${current} ${what} at r${rowOf(i) + 1}c${colOf(i) + 1}`); };
  const place = (i, d) => { if (answer && answer[i] !== d) wrong(i, `placed ${d}`); g[i] = d; cand[i] = 0; for (const p of PEERS[i]) cand[p] &= ~bit(d); };
  const empties = () => g.reduce((n, v) => n + (v ? 0 : 1), 0);
  const elim = (cells, mask) => { let did = false; for (const i of cells) if (!g[i] && cand[i] & mask) { if (answer && mask & bit(answer[i])) wrong(i, `rubbed out ${answer[i]}`); cand[i] &= ~mask; did = true; } return did; };
  const tech = [
    // 1 — naked single: a square with one pencil mark left
    [1, 'single', () => { for (let i = 0; i < 81; i++) if (!g[i] && pop(cand[i]) === 1) { place(i, digits(cand[i])[0]); return true; } return false; }],
    // 1 — hidden single: the only square in a house that can take a digit
    [1, 'hidden single', () => {
      for (const h of HOUSES) for (let d = 1; d <= 9; d++) {
        let at = -1, n = 0;
        for (const i of h) if (!g[i] && cand[i] & bit(d)) { at = i; n++; }
        if (n === 1 && !h.some((i) => g[i] === d)) { place(at, d); return true; }
      }
      return false;
    }],
    // 3 — pointing / claiming: a digit in a box sits in one line (or in a line, in one box)
    [3, 'pointing', () => {
      for (let b = 0; b < 9; b++) for (let d = 1; d <= 9; d++) {
        const where = BOXES[b].filter((i) => !g[i] && cand[i] & bit(d));
        if (where.length < 2) continue;
        const r = rowOf(where[0]), c = colOf(where[0]);
        if (where.every((i) => rowOf(i) === r) && elim(ROWS[r].filter((i) => boxOf(i) !== b), bit(d))) return true;
        if (where.every((i) => colOf(i) === c) && elim(COLS[c].filter((i) => boxOf(i) !== b), bit(d))) return true;
      }
      for (const line of [...ROWS, ...COLS]) for (let d = 1; d <= 9; d++) {
        const where = line.filter((i) => !g[i] && cand[i] & bit(d));
        if (where.length < 2) continue;
        const b = boxOf(where[0]);
        if (where.every((i) => boxOf(i) === b) && elim(BOXES[b].filter((i) => !line.includes(i)), bit(d))) return true;
      }
      return false;
    }],
    // 3 — naked / hidden pairs and triples
    [3, 'pairs and triples', () => subsets(2) || subsets(3)],
    // 4 — naked / hidden quads
    [4, 'quads', () => subsets(4)],
    // 4 — X-Wing (2 lines) and Swordfish (3 lines)
    [4, 'X-Wing', () => fish(2)],
    [4, 'Swordfish', () => fish(3)],
    // 4 — XY-Wing: a pivot {a,b} sees pincers {a,c} and {b,c}; anything seeing both pincers can't be c
    [4, 'XY-Wing', () => {
      for (let p = 0; p < 81; p++) {
        if (g[p] || pop(cand[p]) !== 2) continue;
        const [a, b] = digits(cand[p]);
        const wings = PEERS[p].filter((i) => !g[i] && pop(cand[i]) === 2 && cand[i] !== cand[p] && (cand[i] & cand[p]));
        for (const x of wings) for (const y of wings) {
          if (x >= y) continue;
          const cx = cand[x], cy = cand[y];
          if (!((cx & bit(a)) && (cy & bit(b))) && !((cx & bit(b)) && (cy & bit(a)))) continue;
          const c = cx & cy & ~cand[p];
          if (pop(c) !== 1 || (cx | cy | cand[p]) !== (cand[p] | c)) continue;
          const seesBoth = PEERS[x].filter((i) => i !== p && PEERS[y].includes(i));
          if (elim(seesBoth, c)) return true;
        }
      }
      return false;
    }],
  ];
  function subsets(n) {
    for (const h of HOUSES) {
      const open = h.filter((i) => !g[i]);
      if (open.length <= n) continue;
      // naked: n squares whose pencil marks together are n digits
      const combos = (arr, k, start = 0, pick = []) => {
        if (pick.length === k) return [pick.slice()];
        const out = [];
        for (let j = start; j < arr.length; j++) { pick.push(arr[j]); out.push(...combos(arr, k, j + 1, pick)); pick.pop(); }
        return out;
      };
      for (const set of combos(open.filter((i) => pop(cand[i]) <= n), n)) {
        const m = set.reduce((acc, i) => acc | cand[i], 0);
        if (pop(m) === n && elim(open.filter((i) => !set.includes(i)), m)) return true;
      }
      // hidden: n digits that only fit in the same n squares
      const missing = digits(ALL).filter((d) => !h.some((i) => g[i] === d));
      for (const ds of combos(missing, n)) {
        const where = open.filter((i) => ds.some((d) => cand[i] & bit(d)));
        if (where.length !== n) continue;
        const keep = ds.reduce((acc, d) => acc | bit(d), 0);
        let did = false;
        for (const i of where) if (cand[i] & ~keep) { if (answer && !(keep & bit(answer[i]))) wrong(i, `kept only ${digits(keep)}`); cand[i] &= keep; did = true; }
        if (did) return true;
      }
    }
    return false;
  }
  function fish(n) {
    for (const [lines, cross, crossOf] of [[ROWS, COLS, colOf], [COLS, ROWS, rowOf]]) for (let d = 1; d <= 9; d++) {
      const spots = lines.map((line) => line.filter((i) => !g[i] && cand[i] & bit(d)).map(crossOf));
      const ok = spots.map((s, k) => k).filter((k) => spots[k].length >= 2 && spots[k].length <= n);
      const pick = (start, chosen) => {
        if (chosen.length === n) {
          const covers = new Set(chosen.flatMap((k) => spots[k]));
          if (covers.size !== n) return false;
          const inLines = new Set(chosen.flatMap((k) => lines[k]));
          return elim([...covers].flatMap((x) => cross[x].filter((i) => !inLines.has(i))), bit(d));
        }
        for (let j = start; j < ok.length; j++) { chosen.push(ok[j]); if (pick(j + 1, chosen)) return true; chosen.pop(); }
        return false;
      };
      if (pick(0, [])) return true;
    }
    return false;
  }
  while (empties()) {
    let moved = false;
    for (const [r, name, f] of tech) {
      if (r > maxRank) continue;
      current = name;
      if (f()) { if (r > rank) rank = r; steps.push({ rank: r, name }); moved = true; break; }
    }
    if (!moved) return { solved: false, rank: 5, steps, grid: g };
    if (cand.some((m, i) => !g[i] && !m)) return { solved: false, rank: 5, steps, grid: g };   // a contradiction: can't happen on a sound puzzle
  }
  return { solved: true, rank, steps, grid: g };
}
/** The level of a puzzle: easy/medium by singles and givens, hard/expert by the steps it needs; null if logic can't finish it. */
export function grade(puzzle) {
  const r = logicSolve(puzzle);
  if (!r.solved) return null;
  const givens = puzzle.filter(Boolean).length;
  if (r.rank === 1) return givens >= LEVELS.easy.givens[0] ? 'easy' : 'medium';
  return LEVEL_OF_RANK[r.rank];
}

/**
 * Make a puzzle of a level from a seed (the same seed always gives the same puzzle): a random full
 * grid, then clues taken away in symmetric pairs while the answer stays unique and logic at or below
 * the level still finishes it; kept only if it lands exactly on the level and in its range of givens.
 */
export function makePuzzle(levelId, seed, { maxTries = 400 } = {}) {
  const level = LEVELS[levelId], rand = rng(seed);
  for (let tries = 1; tries <= maxTries; tries++) {
    const answer = fullGrid(rand), p = answer.slice();
    const order = Array.from({ length: 41 }, (_, i) => i);
    for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(rand() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    for (const i of order) {
      const pair = i === 40 ? [40] : [i, 80 - i];
      if (p.filter(Boolean).length - pair.length < level.givens[0]) continue;
      const keep = pair.map((x) => p[x]);
      pair.forEach((x) => { p[x] = 0; });
      const unique = countSolutions(p, 2).count === 1, lr = unique && logicSolve(p, { maxRank: level.rank === 2 ? 1 : level.rank });
      if (!unique || !lr.solved) pair.forEach((x, k) => { p[x] = keep[k]; });
    }
    const givens = p.filter(Boolean).length;
    if (givens > level.givens[1] || grade(p) !== levelId) continue;
    return { level: levelId, seed, tries, puzzle: p, answer, givens };
  }
  return null;
}

/** The puzzle of the day: Monday and Tuesday Easy, Wednesday and Thursday Medium, Friday and Saturday Hard, Sunday Expert. */
export const WEEK = ['expert', 'easy', 'easy', 'medium', 'medium', 'hard', 'hard'];   // by getUTCDay()
export const dailyLevel = (key) => WEEK[new Date(`${key}T00:00:00Z`).getUTCDay()];
export const dailyPuzzle = (key) => makePuzzle(dailyLevel(key), hashString(`sudoku:${key}`));
