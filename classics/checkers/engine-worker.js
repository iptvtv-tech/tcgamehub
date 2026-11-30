// ─────────────────────────────────────────────────────────────
//  CHECKERS — the computer thinks here, off the page's thread, so the board never freezes.
//  Message in:  { id, board (64 numbers), turn, quiet, plies, level, seed, past, timeMs }
//  Message out: { id, move, score, depth }
// ─────────────────────────────────────────────────────────────
import { think } from './engine.js';

const dice = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
self.onmessage = (e) => {
  const { id, board, turn, quiet, plies, level, seed, past, timeMs } = e.data;
  const r = think({ board: Int8Array.from(board), turn, quiet, plies }, { level, rng: dice(seed), past: past || [], timeMs: timeMs || 0 });
  self.postMessage({ id, move: r.move, score: r.score, depth: r.depth });
};
