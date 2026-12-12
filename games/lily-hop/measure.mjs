// ─────────────────────────────────────────────────────────────
//  LILY HOP — how hard each pond is (the difficulty standard for an undo puzzle: UNDO and RESTART
//  make slips free, so lives can't measure it). Ponds are generated, so each level is read over
//  SEEDS ponds:
//    RUINOUS   along one way through, how many hops offer another hop after which the pond can't be
//              cleared any more (it takes UNDO or RESTART)
//    POSITIONS how many positions the solver looks through to find a way (the size of the puzzle)
//  Used by check.mjs (the curve) and bench.mjs (reported on the benchmark).
// ─────────────────────────────────────────────────────────────
import { makePond, measureBoard, levelSpec } from './pond.js';
import { makeRng } from '../../assets/js/rng.js';

export const LEVELS = 20, SEEDS = 6;
export const GENTLE = [1, 2];          // the first two ponds teach the hop: nothing on them can ruin it

/** One level read over SEEDS ponds: average ruinous hops, positions, pads. */
export function level(L, seeds = SEEDS) {
  let ruinous = 0, positions = 0, pads = 0, low = Infinity;
  for (let k = 1; k <= seeds; k++) {
    const B = makePond(L, makeRng(k * 7919 + L * 31)), m = measureBoard(B);
    ruinous += m.ruinous; positions += m.seen; pads += B.pads.length; low = Math.min(low, m.ruinous);
  }
  return { L, ruinous: ruinous / seeds, positions: positions / seeds, pads: pads / seeds, low, aim: levelSpec(L).ruin };
}

export function measure() {
  const levels = [];
  for (let L = 1; L <= LEVELS; L++) { const r = level(L); levels.push({ ...r, show: `${r.ruinous.toFixed(1)}/${Math.round(r.positions)}` }); }
  const notes = [];
  const flat = levels.filter((r) => !GENTLE.includes(r.L) && r.ruinous < 1);
  if (flat.length) notes.push(`no hop on the way through can ruin ${flat.map((r) => `pond ${r.L}`).join(', ')}`);
  const avg = (xs) => xs.reduce((a, r) => a + r.ruinous, 0) / xs.length, first = avg(levels.slice(0, 3)), last = avg(levels.slice(-3));
  if (last < first + 1) notes.push(`no climb: the last three ponds have ${last.toFixed(1)} ruinous hops on average, the first three ${first.toFixed(1)}`);
  return { name: 'ruinous hops on the way through / positions to think through', levels, notes, hard: (r) => Math.min(1, r.ruinous / 9) };
}
