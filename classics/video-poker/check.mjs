#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  VIDEO POKER CHECK — node classics/video-poker/check.mjs
//  Proves the hand reader on EVERY possible five-card hand — all 2,598,960 — against the exact counts
//  every poker textbook gives (4 royal flushes, 36 straight flushes, 624 fours of a kind, 3,744 full
//  houses, 5,108 flushes, 10,200 straights, 54,912 threes of a kind, 123,552 two pairs, 337,920 pairs of
//  Jacks or better); the 9/6 pay table; drawing replaces exactly the cards not held, from the deck in
//  order; and the Daily 10 — ten full, fair decks a day for two years, the same for everyone, different
//  each day. Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import { evaluate, payout, PAYS, draw, shuffled, rng, dailyDeck, DAILY_HANDS, DAILY_BET } from './poker.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const C = (rank, suit) => suit * 13 + rank - 1;   // Ace = 1

// ── every hand ──
const tally = {};
const h = [0, 0, 0, 0, 0];
for (h[0] = 0; h[0] < 48; h[0]++) for (h[1] = h[0] + 1; h[1] < 49; h[1]++) for (h[2] = h[1] + 1; h[2] < 50; h[2]++) for (h[3] = h[2] + 1; h[3] < 51; h[3]++) for (h[4] = h[3] + 1; h[4] < 52; h[4]++) {
  const k = evaluate(h) || 'nothing'; tally[k] = (tally[k] || 0) + 1;
}
const WANT = { royal: 4, sflush: 36, quads: 624, full: 3744, flush: 5108, straight: 10200, trips: 54912, twopair: 123552, jacks: 337920, nothing: 2062860 };
for (const [k, n] of Object.entries(WANT)) check(tally[k] === n, `${k}: ${tally[k]} hands, should be ${n}`);
check(Object.values(tally).reduce((a, b) => a + b, 0) === 2598960, 'all 2,598,960 hands counted');

// ── hands that are easy to get wrong ──
check(evaluate([C(1, 0), C(2, 1), C(3, 2), C(4, 3), C(5, 0)]) === 'straight', 'A-2-3-4-5 is a straight');
check(evaluate([C(10, 0), C(11, 1), C(12, 2), C(13, 3), C(1, 0)]) === 'straight', '10-J-Q-K-A is a straight');
check(evaluate([C(12, 0), C(13, 1), C(1, 2), C(2, 3), C(3, 0)]) === '', 'Q-K-A-2-3 is not a straight');
check(evaluate([C(1, 2), C(2, 2), C(3, 2), C(4, 2), C(5, 2)]) === 'sflush', 'a wheel in one suit is a straight flush, not a royal');
check(evaluate([C(11, 0), C(11, 1), C(2, 2), C(5, 3), C(9, 0)]) === 'jacks' && evaluate([C(10, 0), C(10, 1), C(2, 2), C(5, 3), C(9, 0)]) === '', 'a pair of Jacks pays, a pair of tens doesn\'t');
check(evaluate([C(1, 0), C(1, 1), C(2, 2), C(5, 3), C(9, 0)]) === 'jacks', 'a pair of Aces pays');

// ── the pay table (9/6 Jacks or Better) ──
check(PAYS.length === 9 && payout('royal', 5) === 4000 && payout('royal', 4) === 1000 && payout('royal', 1) === 250, 'a royal pays 4,000 on five chips (250 a chip otherwise)');
check(payout('full', 1) === 9 && payout('flush', 1) === 6 && payout('jacks', 5) === 5 && payout('sflush', 3) === 150 && payout('', 5) === 0, 'full house 9, flush 6, the rest by the chip');

// ── drawing ──
{
  const deck = shuffled(rng(3)), held = [true, false, true, false, false], out = draw(deck, held);
  check(new Set(deck).size === 52, 'a deck has all 52 cards once');
  check(out[0] === deck[0] && out[2] === deck[2] && out[1] === deck[5] && out[3] === deck[6] && out[4] === deck[7], 'held cards stay; the others come from the deck in order');
  check(draw(deck, [true, true, true, true, true]).join() === deck.slice(0, 5).join(), 'holding all five keeps the hand');
}
// ── the Daily 10 ──
{
  let n = 0;
  const firsts = new Set();
  for (let d = 0; d < 730 && fails.length < 15; d++) {
    const key = new Date(Date.UTC(2026, 11, 1) + d * 86400000).toISOString().slice(0, 10);
    for (let i = 0; i < DAILY_HANDS; i++) {
      const deck = dailyDeck(key, i);
      check(deck.length === 52 && new Set(deck).size === 52, `${key} hand ${i + 1}: not a full deck`);
      check(dailyDeck(key, i).join() === deck.join(), `${key} hand ${i + 1}: not the same deck twice`);
      if (i === 0) firsts.add(deck.slice(0, 5).join());
      n++;
    }
  }
  check(firsts.size === 730, 'every day starts with its own hand');
  check(DAILY_HANDS === 10 && DAILY_BET === 5, 'ten hands of five chips');
  check(n === 7300, 'two years of daily decks');
}
if (fails.length) { console.log(`✗ video-poker: ${fails.length} problem(s)`); for (const x of fails.slice(0, 15)) console.log(`    ${x}`); process.exit(1); }
console.log(`✓ video-poker — all 2,598,960 hands read exactly as the textbook counts; the 9/6 pay table, drawing and two years of Daily 10 decks hold (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
