// The difficulty standard's judgements, shared by tools/bench.mjs and pinned by tools/check-bands.mjs.

/** A game's band: its zone's (zoneBand in assets/js/games.js), widened by an owner-approved
 *  exception (`band: { lo?, hi?, why }` in its bench.mjs). Null for a game outside the zones. */
export function bandFor(zoneBand, zone, exception) {
  const zb = typeof zone === 'number' ? zoneBand(zone) : null;
  return zb && exception ? { ...zb, ...exception, approved: true } : zb;
}

/** 'in band', 'too hard', 'too easy', 'puzzle' (an undo puzzle, judged by its own yardstick) or '–'
 *  (no band). */
export function verdictFor(share, band, puzzle) {
  if (puzzle) return 'puzzle';
  if (!band) return '–';
  return share < band.lo - 1e-9 ? 'too hard' : share > band.hi + 1e-9 ? 'too easy' : 'in band';
}

/** Enforced since 11 Dec 2026 (owner's choice): a game out of its band fails the benchmark, and so
 *  GitHub's "all tests passed". The curve rules, the skill sweep and the Legends rates are reported. */
export const outOfBand = (verdict) => verdict === 'too hard' || verdict === 'too easy';

/** Lives lost a level, on average, over a curve's levels. */
export const livesPerLevel = (rows) => rows.reduce((a, r) => a + r.lives, 0) / Math.max(1, rows.length);

/** Does the bot play worse when it is less skilled? Judged on lives lost a level (owner's choice,
 *  11 Dec 2026): the weakest sweep bot should lose more than 1.25 × the strongest's, plus 0.1. The
 *  one-run share can't tell players apart in a game whose early levels cost nobody anything and
 *  whose late ones beat everyone but the expert (Pinball Blast: 50% at skill 0.3 and 55% at 0.8,
 *  with 1.9 and 0.9 lives a level). */
export const respondsToSkill = (weakLives, strongLives) => weakLives > strongLives * 1.25 + 0.1;
