#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  CHECK CLASSIC BADGES — the skill badges of the Classics that give theirs by rule (`when` in games.js
//  CLASSICS; classicFacts() in classic.js unlocks them from what a game reports about a win):
//    • every such Classic has 2–4 badges, each with an id, icon, title, description and rule; ids are
//      unique in a game and titles unique across the shelf;
//    • every fact a rule asks about is one its page really reports (read from its classicFacts calls);
//    • every rule can be met, and each of its conditions matters (break one and the badge is not won);
//    • real wins give exactly the badges they should;
//    • the rule matcher itself: equal, one of, less/more than, and a missing fact never counts.
//  Run by tools/test-all.mjs (every tools/check-*.mjs is).
// ─────────────────────────────────────────────────────────────
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/headless.mjs';
import { CLASSICS, badgeRuleMet } from '../assets/js/games.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };

// ── the matcher ──
check(badgeRuleMet({ a: 1 }, { a: 1 }) && !badgeRuleMet({ a: 1 }, { a: 2 }), 'an equal rule');
check(badgeRuleMet({ a: { in: ['x', 'y'] } }, { a: 'y' }) && !badgeRuleMet({ a: { in: ['x', 'y'] } }, { a: 'z' }), 'a one-of rule');
check(badgeRuleMet({ a: { lt: 5 } }, { a: 4 }) && !badgeRuleMet({ a: { lt: 5 } }, { a: 5 }), 'less than');
check(badgeRuleMet({ a: { lte: 5 } }, { a: 5 }) && !badgeRuleMet({ a: { lte: 5 } }, { a: 6 }), 'at most');
check(badgeRuleMet({ a: { gte: 5 } }, { a: 5 }) && !badgeRuleMet({ a: { gte: 5 } }, { a: 4 }), 'at least');
check(badgeRuleMet({ a: { gt: 5 } }, { a: 6 }) && !badgeRuleMet({ a: { gt: 5 } }, { a: 5 }), 'more than');
check(!badgeRuleMet({ a: 0 }, {}) && !badgeRuleMet({ a: { lt: 9 } }, {}), 'a fact the game did not report never counts');
check(badgeRuleMet({ a: 1, b: { lt: 3 } }, { a: 1, b: 2 }) && !badgeRuleMet({ a: 1, b: { lt: 3 } }, { a: 1, b: 3 }), 'every condition must hold');

// ── each Classic's badges ──
const ruled = CLASSICS.filter((c) => (c.achievements || []).some((a) => a.when));
const titles = new Map();
for (const c of CLASSICS) for (const a of c.achievements || []) {
  check(!titles.has(a.title), `"${a.title}" is a badge in both ${titles.get(a.title)} and ${c.title}`);
  titles.set(a.title, c.title);
}
/** The facts a page reports: the keys of every classicFacts('<id>', { … }) object in its game.js. */
function reported(id) {
  const src = readFileSync(join(ROOT, 'classics', id, 'game.js'), 'utf8');
  const keys = new Set();
  for (const m of src.matchAll(new RegExp(`classicFacts\\('${id}', \\{([^}]*)\\}\\)`, 'g'))) {
    for (const part of m[1].split(',')) { const k = part.split(':')[0].trim(); if (/^\w+$/.test(k)) keys.add(k); }
  }
  return keys;
}
/** A value that meets one condition, and one that just misses it. */
function meet(want) {
  if (want && typeof want === 'object') {
    if ('in' in want) return [want.in[0], '(none of them)'];
    if ('lt' in want) return [want.lt - 1, want.lt];
    if ('lte' in want) return [want.lte, want.lte + 1];
    if ('gte' in want) return [want.gte, want.gte - 1];
    if ('gt' in want) return [want.gt + 1, want.gt];
  }
  return [want, typeof want === 'number' ? want + 1 : `${want}!`];
}
let rules = 0;
for (const c of ruled) {
  const list = c.achievements, keys = reported(c.id);
  check(list.length >= 2 && list.length <= 4, `${c.title}: ${list.length} badges (2–4 skill badges each)`);
  check(new Set(list.map((a) => a.id)).size === list.length, `${c.title}: two badges share an id`);
  check(keys.size > 0, `${c.title}: its page never calls classicFacts('${c.id}', { … })`);
  for (const a of list) {
    const tag = `${c.title} · ${a.title}`;
    check(a.id && a.icon && a.title && a.desc && a.when, `${tag}: missing id, icon, title, description or rule`);
    if (!a.when) continue;
    rules++;
    for (const k of Object.keys(a.when)) check(keys.has(k), `${tag}: the rule asks about "${k}", which the page never reports (it reports ${[...keys].join(', ')})`);
    const ok = {};
    for (const [k, w] of Object.entries(a.when)) ok[k] = meet(w)[0];
    check(badgeRuleMet(a.when, ok), `${tag}: the rule can never be met`);
    for (const [k, w] of Object.entries(a.when)) check(!badgeRuleMet(a.when, { ...ok, [k]: meet(w)[1] }), `${tag}: the "${k}" condition makes no difference`);
  }
}
check(ruled.length === 9, `${ruled.length} Classics give badges by rule (Solitaire, Spider, FreeCell, Minesweeper, Sudoku, Word Search, Video Poker, Mini Crossword, Block Drop)`);

// ── real wins ──
const won = (id, facts) => (CLASSICS.find((c) => c.id === id).achievements || []).filter((a) => a.when && badgeRuleMet(a.when, facts)).map((a) => a.id).sort().join(',');
const cases = [
  ['solitaire', { mode: 'normal', draw: 1, ms: 240000, moves: 120, undo: 3 }, ''],
  ['solitaire', { mode: 'daily', draw: 3, ms: 150000, moves: 95, undo: 0 }, 'draw3,no-undo,quick'],
  ['spider-solitaire', { mode: 'normal', suits: 2, ms: 300000, moves: 180, undo: 0 }, 'no-undo,two-suits'],
  ['spider-solitaire', { mode: 'daily', suits: 1, ms: 300000, moves: 150, undo: 2 }, 'quick'],
  ['spider-solitaire', { mode: 'normal', suits: 4, ms: 1500000, moves: 420, undo: 9 }, 'four-suits'],
  ['freecell', { mode: 'normal', ms: 200000, moves: 70, undo: 1 }, 'lean,quick'],
  ['minesweeper', { mode: 'normal', level: 'beginner', ms: 12000, flags: 4 }, 'quick'],
  ['minesweeper', { mode: 'daily', level: 'intermediate', ms: 90000, flags: 0 }, 'intermediate,no-flags'],
  ['minesweeper', { mode: 'normal', level: 'expert', ms: 300000, flags: 60 }, 'expert'],
  ['sudoku', { mode: 'normal', level: 'easy', ms: 200000, hints: 0, notes: 0 }, ''],
  ['sudoku', { mode: 'daily', level: 'expert', ms: 900000, hints: 0, notes: 12 }, 'expert'],
  ['sudoku', { mode: 'normal', level: 'hard', ms: 600000, hints: 2, notes: 0 }, ''],
  ['sudoku', { mode: 'normal', level: 'medium', ms: 400000, hints: 0, notes: 0 }, 'in-ink'],
  ['word-search', { mode: 'normal', level: 'hard', ms: 200000, misses: 0 }, 'hard,no-misses,quick'],
  ['word-search', { mode: 'daily', level: 'medium', ms: 100000, misses: 2 }, ''],
  ['video-poker', { mode: 'normal', hand: 'royal', chips: 5200 }, 'high-roller,royal'],
  ['video-poker', { mode: 'daily', hand: 'quads' }, 'quads'],
  ['video-poker', { mode: 'daily', won: 120 }, 'lucky-ten'],
  ['video-poker', { mode: 'normal', hand: 'none', chips: 900 }, ''],
  ['mini-crossword', { mode: 'daily', ms: 25000, helps: 0 }, 'lightning,no-peeking,quick'],
  ['mini-crossword', { mode: 'normal', ms: 20000, helps: 1 }, ''],
  ['block-drop', { mode: 'normal', rows: 8, level: 1, fours: 0, cleans: 0 }, ''],
  ['block-drop', { mode: 'daily', rows: 104, level: 11, fours: 3, cleans: 0 }, 'four,level-10,rows-100'],
  ['block-drop', { mode: 'normal', rows: 30, level: 4, fours: 0, cleans: 1 }, 'clean'],
];
for (const [id, facts, want] of cases) check(won(id, facts) === want, `${id} ${JSON.stringify(facts)}: wins "${won(id, facts)}", should be "${want}"`);

if (fails.length) {
  console.log(`✗ check-classic-badges: ${fails.length} problem(s)`);
  for (const f of fails.slice(0, 20)) console.log(`    ${f}`);
  process.exit(1);
}
console.log(`✓ check-classic-badges — ${rules} skill badges in ${ruled.length} Classics: each asks only about facts its page reports, can be won, needs every condition; ${cases.length} real wins give exactly their badges`);
