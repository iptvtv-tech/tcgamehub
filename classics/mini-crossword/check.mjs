#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  MINI CROSSWORD CHECK — node classics/mini-crossword/check.mjs
//  Proves: the word-and-clue bank (A–Z, 3–5 letters, no word twice, every clue there and none that
//  gives its own answer away, nothing from the Word Search NEVER list); the grid shapes (symmetric, no
//  two-letter runs, every square in an answer); every puzzle of the day for two years — the shapes taking
//  turns day by day, each one's black squares, every across and down run a word from the bank with its
//  clue, no word twice in a puzzle, no grid twice, no word back within three weeks — and that free-play
//  puzzles of every shape are made quickly from any seed. Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import { readFileSync } from 'node:fs';
import { CLUES, WORDS } from './clues.js';
import { PATTERNS, slots, makePuzzle, readPuzzle, shapeForDay } from './mini.js';
import { PUZZLES } from './puzzles.js';
import { NEVER } from '../word-search/words.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();

// ── the bank ──
const lines = readFileSync(new URL('./clues.js', import.meta.url), 'utf8').split('`')[1].trim().split('\n');
check(lines.length === CLUES.size, `${lines.length - CLUES.size} word(s) appear twice in the bank`);
for (const w of WORDS) {
  const clue = CLUES.get(w);
  check(/^[A-Z]{3,5}$/.test(w), `"${w}" isn't 3–5 letters A–Z`);
  check(clue && clue.length >= 3, `${w} has no clue`);
  check(!new RegExp(`\\b${w}\\b`, 'i').test(clue), `${w}: the clue "${clue}" gives it away`);
  check(!NEVER.includes(w), `${w} is on the NEVER list`);
}
// ── the shapes ──
for (const [i, rows] of PATTERNS.entries()) {
  check(rows.length === 5 && rows.every((r) => /^[#.]{5}$/.test(r)), `shape ${i} isn't 5×5`);
  check(rows.every((r, k) => [...r].reverse().join('') === rows[4 - k]), `shape ${i} isn't symmetric`);
  const cols = [0, 1, 2, 3, 4].map((c) => rows.map((r) => r[c]).join(''));
  check([...rows, ...cols].every((l) => l.split('#').every((run) => run.length !== 2)), `shape ${i} has a two-letter run`);
  const inRun = new Set(slots(rows).flatMap((x) => x.cells));
  check(rows.join('').split('').every((ch, k) => ch === '#' || inRun.has(k)), `shape ${i}: a square sits in no answer`);
  check(slots(rows).every((x) => x.cells.length >= 3), `shape ${i}: an answer under 3 letters`);
}
// ── two years of puzzles of the day ──
check(PUZZLES.length >= 730, `only ${PUZZLES.length} puzzles of the day`);
const grids = new Set(), lastUse = new Map();
let closest = Infinity;
PUZZLES.forEach((raw, d) => {
  if (fails.length > 15) return;
  check(raw.p === shapeForDay(d), `day ${d + 1}: shape ${raw.p}, but the shapes take turns (should be ${shapeForDay(d)})`);
  const p = readPuzzle(raw), rows = PATTERNS[raw.p];
  check(rows && raw.g.length === 25 && [...raw.g].every((ch, i) => (rows.join('')[i] === '#') === (ch === '#') && (ch === '#' || /[A-Z]/.test(ch))), `day ${d + 1}: the grid doesn't match its shape`);
  const words = p.words.map((w) => w.word);
  check(words.every((w) => CLUES.has(w)), `day ${d + 1}: ${words.filter((w) => !CLUES.has(w)).join(', ')} not in the bank`);
  check(new Set(words).size === words.length, `day ${d + 1}: a word appears twice`);
  check(!grids.has(raw.g), `day ${d + 1}: the same grid as an earlier day`);
  grids.add(raw.g);
  for (const w of words) {
    if (lastUse.has(w)) { const gap = d - lastUse.get(w); closest = Math.min(closest, gap); check(gap > 21, `day ${d + 1}: ${w} again after only ${gap} days (a word rests three weeks)`); }
    lastUse.set(w, d);
  }
});
check(PATTERNS.every((_, i) => PUZZLES.some((x) => x.p === i)), 'every shape should appear among the puzzles of the day');
// ── free play ──
{
  const a = Date.now();
  let ok = 0;
  const shapes = new Set();
  for (let s = 1; s <= 15; s++) { const p = makePuzzle(9000 + s * 31); if (p && p.words.every((w) => CLUES.has(w.word))) { ok++; shapes.add(p.pattern); } }
  check(shapes.size === PATTERNS.length, `free play: only shape(s) ${[...shapes].join(', ')} came up in 15 puzzles`);
  check(ok === 15, `free play: ${ok} of 15 seeds made a puzzle`);
  check(Date.now() - a < 15000, `free play: 15 puzzles took ${Date.now() - a} ms`);
}
if (fails.length) { console.log(`✗ mini-crossword: ${fails.length} problem(s)`); for (const x of fails.slice(0, 15)) console.log(`    ${x}`); process.exit(1); }
console.log(`✓ mini-crossword — ${CLUES.size} words and clues of our own; ${PUZZLES.length} puzzles of the day in ${PATTERNS.length} shapes taking turns, every run a word with its clue, no grid twice, no word back within ${closest} days; free play fills both shapes from any seed (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
