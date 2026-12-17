// ─────────────────────────────────────────────────────────────
//  BACKGAMMON — the computer opponent. It lists every way to play its dice (rules.js sequences) and
//  scores where each leaves the board: the race (pips), checkers on the bar, blots and how many of the
//  36 rolls would hit them, points made (home-board points and runs of points count more), anchors, and
//  checkers borne off; with no contact left it simply races.
//    Easy    often picks any legal play, otherwise a good one with a wobble.
//    Medium  the best-scoring play for this roll.
//    Hard    its best few plays, each tested against all 21 rolls the other side could throw next and
//            their best answer to each.
//  think(state, { level, rng }) → { steps: [{ from, to, die } …] } (or [{ pass }])
// ─────────────────────────────────────────────────────────────
import { sequences, moves, clone, pips, count, theirs, setDice, home } from './rules.js';

export const LEVELS = {
  easy:   { random: 0.45, noise: 18 },
  medium: { noise: 0 },
  hard:   { look: 5 },
  hint:   { look: 5 },
};
// how many of the 36 rolls hit a blot at each distance (1–12), with nothing in the way
const SHOTS = [0, 11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3];

/** The position from `side`'s view (side has just moved; the other side rolls next). */
export function evaluate(s, side) {
  if (s.winner >= 0) return s.winner === side ? 1e4 : -1e4;
  const other = 1 - side, dir = side === 0 ? -1 : 1;
  // contact: is any of my checkers still behind one of theirs?
  let myBack = side === 0 ? -1 : 24, theirBack = side === 0 ? 24 : -1;
  for (let i = 0; i < 24; i++) {
    if (count(s, side, i)) myBack = side === 0 ? Math.max(myBack, i) : Math.min(myBack, i);
    if (theirs(s, side, i)) theirBack = side === 0 ? Math.min(theirBack, i) : Math.max(theirBack, i);
  }
  if (s.bar[side]) myBack = side === 0 ? 24 : -1;
  if (s.bar[other]) theirBack = side === 0 ? -1 : 24;
  const contact = side === 0 ? myBack > theirBack : myBack < theirBack;
  const race = pips(s, other) - pips(s, side);
  if (!contact) return race * 2 + (s.off[side] - s.off[other]) * 4;
  return race + (s.off[side] - s.off[other]) * 2 - s.bar[side] * 14 + s.bar[other] * 14 + shape(s, side, 1) - shape(s, other, 0.25);
}
/** Points made, runs of points, anchors, and blots (weighted by `risk`: the side that rolls next can hit). */
function shape(s, side, risk) {
  const other = 1 - side, dir = side === 0 ? -1 : 1;
  let v = 0, run = 0;
  for (let k = 0; k < 24; k++) {
    const i = side === 0 ? k : 23 - k;   // from this side's home outwards
    const n = count(s, side, i);
    if (n >= 2) {
      v += 3 + (home(side, i) ? 4 : 0) + (home(other, i) ? 3 : 0);
      run++; if (run >= 3) v += run * 2;
    } else run = 0;
    if (n === 1) {
      // a blot: the rolls that could hit it (their checkers behind it, and the bar)
      let shots = 0;
      for (let d = 1; d <= 12; d++) {
        const j = i + dir * d;                   // where a hitter would come from (they move the other way)
        const there = j >= 0 && j < 24 ? theirs(s, side, j) > 0 : s.bar[other] > 0 && j === (side === 0 ? -1 : 24);
        if (there) shots = Math.max(shots, SHOTS[d]);
      }
      const lose = side === 0 ? i + 1 : 24 - i;  // pips lost if it is hit
      v -= risk * (shots / 36) * (6 + (25 - lose) * 0.5);
    }
  }
  return v;
}
const ROLLS = [];
for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) ROLLS.push([a, b, a === b ? 1 : 2]);

export function think(state, { level = 'medium', rng = Math.random } = {}) {
  const L = typeof level === 'string' ? LEVELS[level] || LEVELS.medium : level;
  const me = state.turn;
  const seqs = sequences(state);
  if (!seqs.length) return { steps: moves(state).slice(0, 1) };
  // the same end position can come from several orders: score each once
  const ends = new Map();
  for (const q of seqs) { const k = q.end.pts.join() + q.end.bar + q.end.off; if (!ends.has(k)) ends.set(k, q); }
  const list = [...ends.values()];
  if (L.random && rng() < L.random) return { steps: list[Math.floor(rng() * list.length)].steps };
  const scored = list.map((q) => ({ q, v: evaluate(q.end, me) + (L.noise ? (rng() - 0.5) * L.noise : 0) }));
  scored.sort((a, b) => b.v - a.v);
  if (!L.look || scored.length === 1) return { steps: scored[0].q.steps };
  // look one roll further for the best few
  let best = scored[0], bestV = -Infinity;
  for (const c of scored.slice(0, L.look)) {
    const after = clone(c.q.end);
    if (after.winner >= 0) return { steps: c.q.steps };
    after.turn = 1 - me; after.dice = []; after.rolled = null;
    let total = 0;
    for (const [a, b, w] of ROLLS) {
      const t = clone(after); setDice(t, [a, b]);
      const replies = sequences(t);
      let worst = evaluate(t, me);
      if (replies.length) {
        let theirBest = -Infinity;
        const done = new Set();
        for (const r of replies) {
          const k = r.end.pts.join() + r.end.bar;
          if (done.has(k)) continue; done.add(k);
          const e = evaluate(r.end, 1 - me);
          if (e > theirBest) { theirBest = e; worst = -e; }
        }
      }
      total += worst * w;
    }
    const v = total / 36;
    if (v > bestV) { bestV = v; best = c; }
  }
  return { steps: best.q.steps };
}
