#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  FREECELL CHECK — node classics/freecell/check.mjs
//  Proves: the deals are the real Microsoft deals (game #1 laid out as everywhere), the rules (build
//  down in alternating colours, one card to a free cell, anything into an empty column, foundations up
//  by suit, runs only as long as the free cells and empty columns allow, safe cards), and that EVERY
//  deal in the bank (deals.js — the deals of the day and every free-play deal) can be won: the solver
//  wins it again and its moves replay as a real win under the rules. Also: no deal twice in the bank.
//  Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import { deal, clone, play, solve, replay, won, toFound, maxRun, runLen, safe, rankOf, suitOf } from './freecell.js';
import { DEALS } from './deals.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const C = (rank, suit) => suit * 13 + rank - 1;   // suit 0 ♠, 1 ♥, 2 ♦, 3 ♣
const name = (c) => `${['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K'][rankOf(c)]}${'SHDC'[suitOf(c)]}`;

// ── Microsoft deal #1, row by row (the layout every FreeCell program shows for game #1) ──
{
  const d = deal(1), rows = [];
  for (let r = 0; r < 7; r++) rows.push(d.cols.map((col) => (col[r] === undefined ? '' : name(col[r]))).filter(Boolean).join(' '));
  check(rows[0] === 'JD 2D 9H JC 5D 7H 7C 5H', `deal #1 first row is "${rows[0]}"`);
  check(rows[1] === 'KD KC 9S 5S AD QC KH 3H', `deal #1 second row is "${rows[1]}"`);
  check(rows[4] === '3S TD 4S TH 8H 2C JH 7D', `deal #1 fifth row is "${rows[4]}"`);
  check(rows[6] === '6S 9C 2H 6H', `deal #1 last row is "${rows[6]}"`);
  check(d.cols.map((c) => c.length).join() === '7,7,7,7,6,6,6,6', 'the first four columns get 7 cards, the rest 6');
  check(new Set(d.cols.flat()).size === 52, 'a deal holds all 52 cards once');
}

// ── the rules on a hand-made table ──
{
  const blank = () => ({ n: 0, cols: [[], [], [], [], [], [], [], []], cells: [null, null, null, null], found: [0, 0, 0, 0] });
  const s = blank();
  s.cols[0] = [C(9, 3), C(8, 1), C(7, 0), C(6, 2)];        // 9♣ 8♥ 7♠ 6♦ — one run of four
  s.cols[1] = [C(10, 2)];                                  // 10♦ takes the 9♣ run
  s.cols[2] = [C(10, 0)];                                  // 10♠ doesn't (same colour)
  s.cols[3] = [C(2, 1)]; s.found[1] = 1;                   // 2♥ on the A♥
  for (let i = 4; i < 8; i++) s.cols[i] = [C(13, i - 4)];  // no empty column
  check(runLen(s.cols[0]) === 4 && runLen([C(9, 3), C(8, 3)]) === 1, 'a run alternates colours one rank apart');
  check(maxRun(s, false) === 5, 'four free cells and no empty column move five cards');
  check(play(clone(s), { kind: 'cc', from: 0, to: 2, n: 4 }) === null, 'a run can\'t go on a card of its own colour');
  const a = clone(s); check(play(a, { kind: 'cc', from: 0, to: 1, n: 4 }) && a.cols[1].length === 5 && !a.cols[0].length, 'a run of four moves onto a 10 of the other colour');
  const b = clone(s); b.cells = [C(1, 0), C(1, 3), C(5, 1), null];
  check(maxRun(b, false) === 2 && play(clone(b), { kind: 'cc', from: 0, to: 1, n: 4 }) === null, 'with one free cell only two cards move at once');
  const c = clone(s); play(c, { kind: 'cf', from: 3 });
  check(c.found[1] === 2 && !c.cols[3].length, 'the 2♥ goes up on the A♥');
  check(maxRun(c, false) === 10 && maxRun(c, true) === 5, 'an empty column doubles a run, but not the run going into it');
  const d = clone(c); check(play(d, { kind: 'cc', from: 0, to: 3, n: 4 }) && d.cols[3].length === 4, 'any card or run goes into an empty column');
  const e = clone(s); play(e, { kind: 'cl', from: 2 });
  check(e.cells[0] === C(10, 0) && !e.cols[2].length, 'a card goes into a free cell');
  check(play(clone(e), { kind: 'lc', from: 0, to: 0 }) === null && play(clone(e), { kind: 'lc', from: 0, to: 2 }), 'a free cell card goes back onto a column only by the rules');
  const f = clone(s); f.cells = [C(3, 0), C(4, 0), C(5, 0), C(6, 0)];
  check(play(f, { kind: 'cl', from: 1 }) === null, 'four full free cells take nothing more');
  check(!toFound(s, C(3, 1)) && toFound(s, C(1, 2)), 'foundations build up by suit from the Ace');
  const g = blank(); g.found = [1, 2, 0, 1];
  check(safe(g, C(2, 0)) && !safe(g, C(3, 0)) && !safe(g, C(3, 1)), 'a card is safe to put up only once both lower cards of the other colour are up');
}

// ── every deal in the bank ──
check(new Set(DEALS).size === DEALS.length, 'a deal appears twice in the bank');
check(DEALS.every((n) => Number.isInteger(n) && n >= 1 && n <= 32000), 'every bank entry is a Microsoft deal number 1–32000');
let solved = 0, maxMs = 0;
for (const n of DEALS) {
  const d = deal(n), a = Date.now(), r = solve(d, { budget: 50000 });
  maxMs = Math.max(maxMs, Date.now() - a);
  if (!check(r.won, `deal #${n}: the solver could not win it`)) continue;
  try { check(won(replay(d, r.path)), `deal #${n}: the winning moves don't replay as a win`); solved++; }
  catch (err) { check(false, `deal #${n}: ${err.message}`); }
  if (fails.length > 15) break;
}
if (fails.length) { console.log(`✗ freecell: ${fails.length} problem(s)`); for (const x of fails.slice(0, 15)) console.log(`    ${x}`); process.exit(1); }
console.log(`✓ freecell — Microsoft deals, the rules hold; all ${solved} banked deals won again and replayed as real wins; slowest ${maxMs} ms (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
