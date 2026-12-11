// ─────────────────────────────────────────────────────────────
//  SNAKE ESCAPE PUZZLE — how hard each board is (the difficulty standard for an undo puzzle: RESTART
//  is free, so lives can't measure it). A tap only ever moves snakes forward, so every position of a
//  board can be mapped, with the fewest taps still needed from each:
//    RANDOM   how often tapping at random (any snake that can move) clears the board within its
//             move limit (the fewest taps + the spare moves of that level)
//    RUINOUS  how many steps of the best way offer a tap after which the board can no longer be
//             cleared within the limit
//    POSITIONS how many positions the board can reach
//  Used by check.mjs (the curve) and bench.mjs (reported on the benchmark).
// ─────────────────────────────────────────────────────────────
import { PUZZLES } from './puzzles.js';
import { makeBoard, slide, exitOffset, keyOf } from './rules.js';

/** Spare moves on top of the fewest (game.js slackFor). */
export const slackFor = (L) => (L <= 4 ? 2 : L <= 29 ? 1 : 0);

function dice(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Map one board: its fewest taps, limit, positions, ruinous steps and random-tap success. */
export function board(p, level, tries = 2000) {
  const B = makeBoard(p), n = B.snakes.length, limit = p.opt + slackFor(level);
  const start = new Array(n).fill(0), goal = keyOf(B.snakes.map((sn) => exitOffset(sn)));
  const next = new Map(), order = [keyOf(start)], states = new Map([[order[0], start]]);
  for (let q = 0; q < order.length; q++) {
    const st = states.get(order[q]), out = [];
    for (let i = 0; i < n; i++) { const ns = slide(B, st, i); if (!ns) continue; const k = keyOf(ns); out.push(k); if (!states.has(k)) { states.set(k, ns); order.push(k); } }
    next.set(order[q], out);
  }
  // the fewest taps still needed, worked out from the cleared board backwards (taps only move snakes forward)
  const sum = (k) => states.get(k).reduce((x, y) => x + y, 0), left = new Map([[goal, 0]]);
  for (const k of [...order].sort((a, b) => sum(b) - sum(a))) {
    if (k === goal) continue;
    let m = Infinity; for (const c of next.get(k)) m = Math.min(m, 1 + (left.get(c) ?? Infinity));
    left.set(k, m);
  }
  const fewest = left.get(order[0]);
  let k = order[0], used = 0, ruinous = 0;
  while (k !== goal && Number.isFinite(fewest)) {
    const out = next.get(k);
    if (out.some((c) => left.get(c) > limit - used - 1)) ruinous++;
    k = out.find((c) => left.get(c) === left.get(k) - 1); used++;
  }
  const rnd = dice(7);
  let wins = 0;
  for (let t = 0; t < tries; t++) {
    let s = order[0], m = 0;
    while (s !== goal && m < limit) { const o = next.get(s); if (!o.length) break; s = o[Math.floor(rnd() * o.length)]; m++; }
    if (s === goal) wins++;
  }
  return { fewest, limit, positions: states.size, ruinous, random: wins / tries };
}

// The curve (owner, 11 Dec 2026): from board 2 on, random tapping clears a board at most 60% of the
// time (no free board), and from board 6 (one spare move) at most 20%.
export const RANDOM_MAX = (L) => (L < 2 ? 1 : L < 6 ? 0.6 : 0.2);

export function measure() {
  const levels = Object.keys(PUZZLES).map(Number).sort((a, b) => a - b).map((L) => { const b = board(PUZZLES[L], L); return { L, ...b, show: `${Math.round(b.random * 100)}%` }; });
  const notes = [];
  const free = levels.filter((r) => r.random > RANDOM_MAX(r.L) + 1e-9);
  if (free.length) notes.push(`random tapping clears ${free.map((r) => `board ${r.L} (${r.show}, wanted at most ${Math.round(RANDOM_MAX(r.L) * 100)}%)`).join(', ')}`);
  return { name: 'random tapping clears it (within the move limit)', levels, notes, hard: (r) => 1 - r.random };
}
