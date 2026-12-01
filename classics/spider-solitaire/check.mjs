#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  SPIDER SOLITAIRE CHECK — node classics/spider-solitaire/check.mjs
//  Proves: the deal (two packs, 54 cards in ten columns with the last card face up, 50 in the stock),
//  the suits (one suit = all spades; two = spades and hearts, 52 of each; four = 26 of each), the rules (build down by
//  rank in any suit, only a run in one suit moves together, a full King-to-Ace run in one suit leaves
//  the table, the stock deals one card to every column and never onto an empty one), and that EVERY
//  deal in the bank (deals.js — the deals of the day and every free-play deal) can be won: its stored
//  winning line (solutions.js, found by the solver) replays as a real win under the rules.
//  Also: no deal twice in a bank, and every bank has its lines. Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import { deal, clone, play, replay, won, runLen, suitIn, rankOf, faceOf } from './spider.js';
import { ONE_SUIT, TWO_SUITS, FOUR_SUITS } from './deals.js';
import * as LINES from './solutions.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();

// ── the deal ──
for (const suits of [1, 2, 4]) {
  const d = deal(7, suits), all = [...d.cols.flat(), ...d.stock];
  check(new Set(all).size === 104 && all.every((k) => k >= 0 && k < 104), `${suits} suit(s): a deal holds all 104 cards once`);
  check(d.cols.map((c) => c.length).join() === '6,6,6,6,5,5,5,5,5,5' && d.stock.length === 50, `${suits} suit(s): 6 cards in the first four columns, 5 in the rest, 50 in the stock`);
  check(d.cols.every((c, i) => d.down[i] === c.length - 1), `${suits} suit(s): only the last card of each column is face up`);
  const per = [0, 0, 0, 0]; for (const k of all) per[suitIn(k, suits)]++;
  check(per.join() === { 1: '104,0,0,0', 2: '52,52,0,0', 4: '26,26,26,26' }[suits], `${suits} suit(s): cards per suit are ${per.join()}`);
  const faces = new Map(); for (const k of all) faces.set(faceOf(k, suits), (faces.get(faceOf(k, suits)) || 0) + 1);
  check(faces.size === 13 * suits && [...faces.values()].every((v) => v === 8 / suits), `${suits} suit(s): every face appears ${8 / suits} times`);
}
check(deal(5, 1).cols.flat().join() !== deal(6, 1).cols.flat().join() && deal(5, 1).cols.flat().join() !== deal(5, 2).cols.flat().join(), 'different numbers and suit counts give different deals');

// ── the rules on a hand-made table (one suit unless said) ──
{
  const k = (rank, set = 0) => set * 13 + rank - 1;        // card of rank `rank` from pack-set `set` (set 1 = hearts in two suits)
  const blank = (suits) => ({ seed: 0, suits, cols: Array.from({ length: 10 }, () => []), down: Array(10).fill(0), stock: [], done: 0 });
  const s = blank(2);
  s.cols[0] = [k(9, 1), k(8, 0), k(7, 0), k(6, 0)];          // 9♥ 8♠ 7♠ 6♠ — the run in one suit is 8♠ 7♠ 6♠
  s.cols[1] = [k(9, 0)];
  s.cols[2] = [k(4, 1), k(7, 1)];  s.down[2] = 1;              // a face-down 4♥ under a 7♥
  s.cols[3] = [k(13, 0)];
  for (let i = 4; i < 10; i++) s.cols[i] = [k(2, 0)];
  check(runLen(s, 0) === 3, 'only cards in one suit make a run that moves together');
  check(play(clone(s), { kind: 'move', from: 0, to: 1, n: 4 }) === null, 'a mixed-suit run can\'t move as one');
  const a = clone(s); check(play(a, { kind: 'move', from: 0, to: 1, n: 3 }) && a.cols[1].length === 4, 'a run in one suit moves onto a card one rank higher');
  const b = clone(s); check(play(b, { kind: 'move', from: 1, to: 0, n: 1 }) === null, 'a card only goes on a card one rank higher');
  const c = clone(s); check(play(c, { kind: 'move', from: 0, to: 2, n: 1 }) && c.cols[2].length === 3, 'any suit builds down: a 6♠ on a 7♥');
  const e = clone(s); e.cols[0] = [k(8, 1)]; check(play(e, { kind: 'move', from: 2, to: 0, n: 1 }) && e.down[2] === 0, 'the card underneath turns face up');
  const f = clone(s); f.cols[5] = []; f.stock = Array.from({ length: 10 }, (_, i) => k(1 + i, 0));
  check(play(f, { kind: 'deal' }) === null, 'the stock never deals while a column is empty');
  const g = clone(s); g.stock = Array.from({ length: 10 }, (_, i) => k(1 + i, 0));
  check(play(g, { kind: 'deal' }) && g.stock.length === 0 && g.cols.every((col, i) => col.length === s.cols[i].length + 1), 'a deal puts one card on every column');
  const h = blank(1); h.cols[0] = [k(5, 3)]; for (let r = 13; r >= 2; r--) h.cols[0].push(k(r, r % 8)); h.down[0] = 1; h.cols[9] = [k(1, 6)];
  check(runLen(h, 0) === 12 && play(h, { kind: 'move', from: 9, to: 0, n: 1 }) && h.done === 1 && h.cols[0].length === 1 && h.down[0] === 0, 'a full run from King to Ace in one suit leaves the table and turns up the card under it');
  const two = blank(2); two.cols[0] = []; for (let r = 13; r >= 2; r--) two.cols[0].push(k(r, r === 7 ? 1 : 0)); two.cols[1] = [k(1, 0)];
  check(play(two, { kind: 'move', from: 1, to: 0, n: 1 }) && two.done === 0, 'a King-to-Ace run with a card of another suit stays');
  check(!won(s) && won({ ...s, done: 8 }), 'won with all eight runs off');
  void rankOf;
}

// ── every deal in the bank: its stored line replays as a real win ──
const dec = (line) => {
  const out = [];
  for (let i = 0; i < line.length; i += 3) {
    const t = line.slice(i, i + 3);
    out.push(t === '---' ? { kind: 'deal' } : { kind: 'move', from: Number(t[0]), to: Number(t[1]), n: parseInt(t[2], 36) });
  }
  return out;
};
let proven = 0;
for (const [suits, bank, lines] of [[1, ONE_SUIT, LINES.ONE_SUIT], [2, TWO_SUITS, LINES.TWO_SUITS], [4, FOUR_SUITS, LINES.FOUR_SUITS]]) {
  check(bank.length >= 100, `${suits} suit(s): only ${bank.length} deals in the bank`);
  check(new Set(bank).size === bank.length, `${suits} suit(s): a deal appears twice in the bank`);
  check(lines.length === bank.length, `${suits} suit(s): ${bank.length} deals but ${lines.length} winning lines`);
  bank.forEach((n, i) => {
    const line = lines[i] || '';
    if (!check(line.length % 3 === 0 && /^([0-9]{2}[1-9a-c]|---)+$/.test(line), `${suits} suit(s) deal #${n}: its line is malformed`)) return;
    try { check(won(replay(deal(n, suits), dec(line))), `${suits} suit(s) deal #${n}: its line doesn't end in a win`) && proven++; }
    catch (err) { check(false, `${suits} suit(s) deal #${n}: ${err.message}`); }
  });
}
if (fails.length) { console.log(`✗ spider-solitaire: ${fails.length} problem(s)`); for (const x of fails.slice(0, 15)) console.log(`    ${x}`); process.exit(1); }
console.log(`✓ spider-solitaire — the deal and rules hold; all ${proven} banked deals (${ONE_SUIT.length} one-suit, ${TWO_SUITS.length} two-suit, ${FOUR_SUITS.length} four-suit) replayed as real wins (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
