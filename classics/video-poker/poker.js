// ─────────────────────────────────────────────────────────────
//  VIDEO POKER (Jacks or Better) — the hands, the pay table and the decks. Pure, runs in Node too.
//
//  Cards 0–51 as in Solitaire: suit = Math.floor(c / 13) (0 ♠, 1 ♥, 2 ♦, 3 ♣), rank = c % 13 + 1 (Ace 1).
//  Deal five; hold any; the rest are replaced from the same deck, in order. A pair of Jacks or better
//  pays; the classic "9/6" table (9 for a full house, 6 for a flush). Fun chips only — never real money.
// ─────────────────────────────────────────────────────────────
import { hashString } from '../../assets/js/rng.js';

export const suitOf = (c) => Math.floor(c / 13);
export const rankOf = (c) => (c % 13) + 1;
/** The pay table: what each hand pays per chip bet (a Royal Flush pays 800 a chip on a 5-chip bet). */
export const PAYS = [
  { id: 'royal', name: 'Royal Flush', pay: [250, 500, 750, 1000, 4000] },
  { id: 'sflush', name: 'Straight Flush', pay: 50 },
  { id: 'quads', name: 'Four of a Kind', pay: 25 },
  { id: 'full', name: 'Full House', pay: 9 },
  { id: 'flush', name: 'Flush', pay: 6 },
  { id: 'straight', name: 'Straight', pay: 4 },
  { id: 'trips', name: 'Three of a Kind', pay: 3 },
  { id: 'twopair', name: 'Two Pair', pay: 2 },
  { id: 'jacks', name: 'Jacks or Better', pay: 1 },
];
/** Chips paid for hand id on a bet of 1–5 (0 for nothing). */
export const payout = (id, bet) => { const p = PAYS.find((x) => x.id === id); return !p ? 0 : Array.isArray(p.pay) ? p.pay[bet - 1] : p.pay * bet; };

/** What a five-card hand is: 'royal' … 'jacks', or '' (nothing that pays; low pairs included). */
export function evaluate(hand) {
  const counts = new Array(15).fill(0), suits = new Set();
  for (const c of hand) { counts[rankOf(c) === 1 ? 14 : rankOf(c)]++; suits.add(suitOf(c)); }
  const flush = suits.size === 1;
  const ranks = [];
  for (let r = 14; r >= 2; r--) if (counts[r]) ranks.push(r);
  let straight = false, high = 0;
  if (ranks.length === 5) {
    if (ranks[0] - ranks[4] === 4) { straight = true; high = ranks[0]; }
    else if (ranks[0] === 14 && ranks[1] === 5) { straight = true; high = 5; }      // A-2-3-4-5
  }
  if (straight && flush) return high === 14 ? 'royal' : 'sflush';
  const groups = ranks.map((r) => counts[r]).sort((a, b) => b - a);
  if (groups[0] === 4) return 'quads';
  if (groups[0] === 3 && groups[1] === 2) return 'full';
  if (flush) return 'flush';
  if (straight) return 'straight';
  if (groups[0] === 3) return 'trips';
  if (groups[0] === 2 && groups[1] === 2) return 'twopair';
  if (groups[0] === 2) { const pair = ranks.find((r) => counts[r] === 2); return pair >= 11 ? 'jacks' : ''; }
  return '';
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** A shuffled deck (Fisher–Yates) from a random-number function. */
export function shuffled(rand) {
  const d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
/** Replace the cards not held from the deck, in order (cards 5, 6, … of the deck). */
export function draw(deck, held) {
  let next = 5;
  return deck.slice(0, 5).map((c, i) => (held[i] ? c : deck[next++]));
}

/** The Daily 10: ten hands, the same decks for everyone on a date, always 5 chips a hand. */
export const DAILY_HANDS = 10, DAILY_BET = 5;
export const dailyDeck = (key, hand) => shuffled(rng(hashString(`videopoker:${key}:${hand}`)));
