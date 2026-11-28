#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  WORD SEARCH CHECK — node classics/word-search/check.mjs
//  Proves: the word lists (A–Z, 3–13 letters, no repeats, no palindromes, enough words for every level),
//  and for 300 puzzles at each level plus two years of puzzles of the day (from 1 Dec 2026): the size,
//  letters A–Z, every word placed where it says, in a direction its level allows, reading EXACTLY once
//  in the whole grid (in any direction), no word inside another, nothing from the NEVER list anywhere,
//  the same seed making the same puzzle — and that marking each word (from either end) finds it, while
//  lines that aren't straight, or don't cover a word exactly, find nothing. Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import { THEMES, NEVER } from './words.js';
import { LEVELS, makePuzzle, dailyPuzzle, occurrences, clashes, line, match, ALL_DIRS } from './wordsearch.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();

// ── the word lists ──
check(new Set(THEMES.map((t) => t.id)).size === THEMES.length, 'two themes share an id');
for (const t of THEMES) {
  check(new Set(t.words).size === t.words.length, `${t.id}: a word appears twice`);
  for (const w of t.words) {
    check(/^[A-Z]{3,13}$/.test(w), `${t.id}: "${w}" isn't 3–13 letters A–Z`);
    check([...w].reverse().join('') !== w, `${t.id}: "${w}" reads the same backwards`);
    check(!NEVER.includes(w), `${t.id}: "${w}" is on the NEVER list`);
  }
  for (const lv of Object.values(LEVELS)) {
    const fit = t.words.filter((w) => w.length <= lv.size), pickable = [];
    for (const w of fit) if (!pickable.some((c) => clashes(c, w))) pickable.push(w);
    check(pickable.length >= lv.count, `${t.id}: not enough words for ${lv.id} (${pickable.length} of ${lv.count})`);
  }
}
check(NEVER.length > 10 && NEVER.every((w) => /^[A-Z]{3,}$/.test(w)), 'the NEVER list decodes to words');

// ── puzzles ──
let made = 0;
function prove(p, label, levelId) {
  if (!check(p, `${label}: no puzzle made`)) return;
  made++;
  const lv = LEVELS[levelId], n = lv.size;
  check(p.size === n && p.grid.length === n * n && /^[A-Z]+$/.test(p.grid), `${label}: the grid isn't ${n}×${n} letters`);
  check(p.words.length === lv.count, `${label}: ${p.words.length} words, not ${lv.count}`);
  for (const w of p.words) {
    check(lv.dirs.some(([dx, dy]) => dx === w.dx && dy === w.dy), `${label}: ${w.word} runs in a direction ${lv.id} doesn't use`);
    const read = [...w.word].map((_, k) => p.grid[(w.y + w.dy * k) * n + w.x + w.dx * k]).join('');
    check(read === w.word, `${label}: ${w.word} isn't where it says`);
    check(occurrences(p.grid, n, w.word) === 1, `${label}: ${w.word} reads ${occurrences(p.grid, n, w.word)} times`);
    const a = w.y * n + w.x, b = (w.y + w.dy * (w.word.length - 1)) * n + w.x + w.dx * (w.word.length - 1);
    check(match(p, a, b) === w && match(p, b, a) === w, `${label}: marking ${w.word} doesn't find it`);
    if (w.word.length > 3) check(match(p, a, (w.y + w.dy * (w.word.length - 2)) * n + w.x + w.dx * (w.word.length - 2)) === null, `${label}: a line one short of ${w.word} still finds it`);
  }
  for (let i = 0; i < p.words.length; i++) for (let j = i + 1; j < p.words.length; j++) check(!clashes(p.words[i].word, p.words[j].word), `${label}: ${p.words[i].word} and ${p.words[j].word} clash`);
  for (const w of NEVER) check(occurrences(p.grid, n, w) === 0, `${label}: a word from the NEVER list appears`);
  check(match(p, 0, 1 + 2 * n) === null, `${label}: a crooked line finds a word`);
}
for (const levelId of Object.keys(LEVELS)) {
  for (let s = 1; s <= 300 && fails.length < 15; s++) prove(makePuzzle(levelId, 500000 + s), `${levelId} seed ${500000 + s}`, levelId);
  check(makePuzzle(levelId, 77).grid === makePuzzle(levelId, 77).grid && makePuzzle(levelId, 77).grid !== makePuzzle(levelId, 78).grid, `${levelId}: the same seed doesn't make the same puzzle`);
}
for (const t of THEMES) prove(makePuzzle('hard', 1, { themeId: t.id }), `theme ${t.id} at Hard`, 'hard');
const themesSeen = new Set();
for (let d = 0; d < 730 && fails.length < 15; d++) {
  const key = new Date(Date.UTC(2026, 11, 1) + d * 86400000).toISOString().slice(0, 10), p = dailyPuzzle(key);
  prove(p, `puzzle of the day ${key}`, 'medium');
  if (p) themesSeen.add(p.theme.id);
}
check(themesSeen.size === THEMES.length, `the puzzles of the day use ${themesSeen.size} of ${THEMES.length} themes`);
check(line(10, 0, 21) === null && line(10, 0, 22).join() === '0,11,22' && line(10, 0, 33).join() === '0,11,22,33' && line(10, 9, 0).length === 10, 'lines run across, down or diagonally only');
check(ALL_DIRS.length === 8, 'eight directions');

if (fails.length) { console.log(`✗ word-search: ${fails.length} problem(s)`); for (const x of fails.slice(0, 15)) console.log(`    ${x}`); process.exit(1); }
console.log(`✓ word-search — ${THEMES.length} themes, ${THEMES.reduce((a, t) => a + t.words.length, 0)} words; ${made} puzzles (300 a level, one per theme, 730 of the day): every word reads exactly once, nothing unwanted, every word found from either end (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
