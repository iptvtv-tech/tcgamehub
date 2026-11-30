// ─────────────────────────────────────────────────────────────
//  TEXAS HOLD'EM — when its badges are won (the list is in games.js CLASSICS). Pure, so test.mjs can
//  check every rule on set hands; game.js calls these and unlocks what they return.
// ─────────────────────────────────────────────────────────────
import { score, category, HIGH, FULL } from './holdem.js';

/**
 * A pot you just won. win: the engine's 'win' event; cards: your two cards; lastAggr: the street of your
 * last bet or raise this hand ('' if none). → badge ids.
 */
export function potBadges(win, seat, cards, lastAggr) {
  const out = [];
  const mine = win.shown.find((x) => x.seat === seat);
  if (win.showdown && mine && category(mine.score) >= FULL) out.push('full-house');
  if (!win.showdown && lastAggr && lastAggr !== 'preflop' && win.board.length >= 3 && category(score([...cards, ...win.board])) === HIGH) out.push('poker-face');
  return out;
}
/** A player knocked out in a hand where you won a pot: the third in one tournament is a bounty. */
export const bountyBadge = (knockouts) => (knockouts >= 3 ? ['bounty'] : []);
/** The end of a tournament. low: you fell below 10 big blinds at the start of some hand. */
export function endBadges({ place, level, hintUsed, low }) {
  const out = [];
  if (place === 1) out.push(`beat-${level}`);
  if (place <= 2 && level === 'hard') out.push('heads-up');
  if (place === 1 && level !== 'easy' && !hintUsed) out.push('own-reads');
  if (place === 1 && low) out.push('comeback');
  return out;
}
/** Short of chips at the start of a hand: under 10 big blinds. */
export const isLow = (stackAtStart, bb) => stackAtStart < 10 * bb;
