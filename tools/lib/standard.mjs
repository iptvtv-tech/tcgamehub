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

/** The curve rules (CURVE in assets/js/games.js) on the average bot's curve, one note per finding:
 *  kind 'first' (level 1 too dear), 'wall' (a level more than CURVE.wallStep above the two before it;
 *  `bosses` excepted), 'ceiling' (a level over CURVE.ceiling), 'climb' (the last three levels less than
 *  CURVE.climb above the first three; not for undo puzzles). */
export function curveNotes(rows, { bosses = [], puzzle = false } = {}, CURVE) {
  const normal = rows.filter((r) => !r.bonus), out = [];
  if (normal[0] && normal[0].L === 1 && normal[0].lives > CURVE.firstLevel) out.push({ kind: 'first', L: 1, text: `level 1 costs ${normal[0].lives.toFixed(1)}` });
  for (let i = 1; i < normal.length; i++) {
    const prev = normal.slice(Math.max(0, i - 2), i), before = prev.reduce((a, r) => a + r.lives, 0) / prev.length;
    if (!bosses.includes(normal[i].L) && normal[i].lives - before > CURVE.wallStep) out.push({ kind: 'wall', L: normal[i].L, text: `L${normal[i].L} (${normal[i].lives.toFixed(1)} after ${before.toFixed(1)})` });
  }
  for (const r of normal) if (r.lives > CURVE.ceiling) out.push({ kind: 'ceiling', L: r.L, text: `L${r.L} (${r.lives.toFixed(1)})` });
  if (!puzzle && normal.length >= 6) {
    const avg = (xs) => xs.reduce((a, r) => a + r.lives, 0) / xs.length;
    const climb = avg(normal.slice(-3)) - avg(normal.slice(0, 3));
    if (climb < CURVE.climb) out.push({ kind: 'climb', text: `no climb (+${climb.toFixed(1)})` });
  }
  return out;
}

/** Curve notes the owner has approved stay on the report, marked approved: `approved` in a game's
 *  bench.mjs, e.g. { wall: { levels: [6, 8], why }, ceiling: { levels: [8], why }, climb: { why } }
 *  (a kind without `levels` approves it at every level). Returns the open notes and the approved
 *  ones, each as report lines. (Owner's choice, 11 Dec 2026.) */
export function sortNotes(notes, approved = {}) {
  const ok = (n) => { const a = approved?.[n.kind]; return !!a && (!a.levels || a.levels.includes(n.L)); };
  const lines = (list, why) => {
    const out = [];
    for (const kind of ['first', 'wall', 'ceiling', 'climb']) {
      const of = list.filter((n) => n.kind === kind);
      if (!of.length) continue;
      const text = kind === 'wall' ? `${of.length > 1 ? 'walls' : 'wall'} at ${of.map((n) => n.text).join(', ')}`
        : kind === 'ceiling' ? `over the ceiling at ${of.map((n) => n.text).join(', ')}` : of[0].text;
      out.push(why ? `approved: ${text} (${approved[kind].why})` : text);
    }
    return out;
  };
  return { open: lines(notes.filter((n) => !ok(n)), false), approved: lines(notes.filter(ok), true) };
}
