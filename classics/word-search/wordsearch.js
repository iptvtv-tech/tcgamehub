// ─────────────────────────────────────────────────────────────
//  WORD SEARCH — the puzzle maker and the rules. Pure, runs in Node too.
//
//  A puzzle: a square of letters and a theme's words hidden in it in straight lines. Easy hides them
//  only across and down; Medium also diagonally (down and up to the right); Hard in all eight
//  directions, backwards too. Every word appears EXACTLY once (so any line you find is the one), no
//  word in a puzzle sits inside another, and the filler letters never spell a word on the NEVER list.
// ─────────────────────────────────────────────────────────────
import { THEMES, NEVER } from './words.js';
import { hashString } from '../../assets/js/rng.js';

export const ALL_DIRS = [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]];
export const LEVELS = {
  easy: { id: 'easy', name: 'Easy', size: 10, count: 8, dirs: ALL_DIRS.slice(0, 2), says: 'across and down' },
  medium: { id: 'medium', name: 'Medium', size: 12, count: 12, dirs: ALL_DIRS.slice(0, 4), says: 'across, down and diagonally' },
  hard: { id: 'hard', name: 'Hard', size: 15, count: 16, dirs: ALL_DIRS, says: 'in every direction, backwards too' },
};
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// filler letters, about as common as in English words (so the hidden words don't stand out)
const FREQ = 'EEEEEEEEEEEEAAAAAAAAARRRRRRRRIIIIIIIIOOOOOOOOTTTTTTTNNNNNNNSSSSSSSLLLLLCCCCCUUUUDDDDPPPMMMHHHGGBBFFYYWKVXZJQ';

const reverse = (w) => [...w].reverse().join('');
/** How many times `word` reads along a straight line anywhere in the grid (any of the 8 directions). */
export function occurrences(grid, size, word) {
  let n = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (grid[y * size + x] !== word[0]) continue;
    for (const [dx, dy] of ALL_DIRS) {
      const ex = x + dx * (word.length - 1), ey = y + dy * (word.length - 1);
      if (ex < 0 || ey < 0 || ex >= size || ey >= size) continue;
      let k = 1;
      while (k < word.length && grid[(y + dy * k) * size + x + dx * k] === word[k]) k++;
      if (k === word.length) n++;
    }
  }
  return n;
}
/** Words that clash in one puzzle: one inside the other (either way round). */
export const clashes = (a, b) => a.includes(b) || b.includes(a) || a.includes(reverse(b)) || b.includes(reverse(a));

/**
 * Make a puzzle of a level from a seed (the same seed always gives the same puzzle). themeId: use
 * that theme (otherwise the seed picks). Returns { level, seed, theme, size, grid (string), words:
 * [{ word, x, y, dx, dy }] } in the order to list them (alphabetical).
 */
export function makePuzzle(levelId, seed, { themeId = null, maxTries = 400 } = {}) {
  const lv = LEVELS[levelId], rand = rng(seed), size = lv.size, pick = (a) => a[Math.floor(rand() * a.length)];
  for (let tries = 1; tries <= maxTries; tries++) {
    const theme = themeId ? THEMES.find((t) => t.id === themeId) : pick(THEMES);
    const pool = theme.words.filter((w) => w.length <= size).slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const chosen = [];
    for (const w of pool) if (chosen.length < lv.count && !chosen.some((c) => clashes(c, w))) chosen.push(w);
    if (chosen.length < lv.count) continue;
    chosen.sort((a, b) => b.length - a.length);
    const grid = new Array(size * size).fill(''), placed = [];
    let ok = true;
    for (const w of chosen) {
      let done = false;
      for (let a = 0; a < 300 && !done; a++) {
        const [dx, dy] = pick(lv.dirs), x = Math.floor(rand() * size), y = Math.floor(rand() * size);
        const ex = x + dx * (w.length - 1), ey = y + dy * (w.length - 1);
        if (ex < 0 || ey < 0 || ex >= size || ey >= size) continue;
        let fits = true;
        for (let k = 0; k < w.length && fits; k++) { const c = grid[(y + dy * k) * size + x + dx * k]; if (c && c !== w[k]) fits = false; }
        if (!fits) continue;
        for (let k = 0; k < w.length; k++) grid[(y + dy * k) * size + x + dx * k] = w[k];
        placed.push({ word: w, x, y, dx, dy }); done = true;
      }
      if (!done) { ok = false; break; }
    }
    if (!ok) continue;
    for (let f = 0; f < 60; f++) {
      const g = grid.map((c) => c || FREQ[Math.floor(rand() * FREQ.length)]).join('');
      if (placed.some((p) => occurrences(g, size, p.word) !== 1) || NEVER.some((w) => occurrences(g, size, w) > 0)) continue;
      placed.sort((a, b) => a.word.localeCompare(b.word));
      return { level: levelId, seed, tries, theme: { id: theme.id, name: theme.name }, size, grid: g, words: placed };
    }
  }
  return null;
}

/** The squares of a straight line from a to b (indices), or null if a→b isn't across, down or diagonal. */
export function line(size, a, b) {
  const ax = a % size, ay = Math.floor(a / size), bx = b % size, by = Math.floor(b / size);
  const dx = Math.sign(bx - ax), dy = Math.sign(by - ay), n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  if (!(ax === bx || ay === by || Math.abs(bx - ax) === Math.abs(by - ay))) return null;
  return Array.from({ length: n + 1 }, (_, k) => (ay + dy * k) * size + ax + dx * k);
}
/** Which hidden word, if any, a line from a to b marks (either end first). */
export function match(p, a, b) {
  const cells = line(p.size, a, b);
  if (!cells || cells.length < 3) return null;
  const s = cells.map((i) => p.grid[i]).join('');
  for (const w of p.words) {
    const start = w.y * p.size + w.x, end = (w.y + w.dy * (w.word.length - 1)) * p.size + w.x + w.dx * (w.word.length - 1);
    if (w.word.length === cells.length && ((a === start && b === end) || (a === end && b === start))) return w;
    if (s === w.word || reverse(s) === w.word) return w;   // can't happen: each word reads exactly once
  }
  return null;
}

/** The puzzle of the day: Medium, from the date. */
export const DAILY_LEVEL = 'medium';
export const dailyPuzzle = (key) => makePuzzle(DAILY_LEVEL, hashString(`wordsearch:${key}`));
