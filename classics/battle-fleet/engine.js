// ─────────────────────────────────────────────────────────────
//  BATTLE FLEET — the computer opponent. It never looks at the other fleet: it plays only from what its
//  own shots found (misses, hits, sunk ships) and which ships are still afloat.
//    Easy    fires at random, and after a hit sometimes tries a square next to it.
//    Medium  hunts on a checkerboard (every ship covers a dark square), and after a hit works along the
//            line until the ship sinks.
//    Hard    counts every way each ship still afloat could lie, given everything it has seen, and fires
//            where the most of them meet (squares next to unsunk hits count far more).
//  Its fleet is placed at random. think(state, { level, rng }) → { steps: [{ fleet } | { fire }] }
// ─────────────────────────────────────────────────────────────
import { N, CELLS, SIZES, UNKNOWN, MISS, HIT, SUNK, randomFleet, shipCells } from './rules.js';

export const LEVELS = { easy: { kind: 'easy' }, medium: { kind: 'medium' }, hard: { kind: 'hard' }, hint: { kind: 'hard' } };
const nbrs = (i) => {
  const r = Math.floor(i / N), c = i % N, out = [];
  if (r > 0) out.push(i - N); if (r < N - 1) out.push(i + N); if (c > 0) out.push(i - 1); if (c < N - 1) out.push(i + 1);
  return out;
};

export function think(state, { level = 'medium', rng = Math.random } = {}) {
  const L = typeof level === 'string' ? LEVELS[level] || LEVELS.medium : level;
  if (state.phase === 'setup') return { steps: [{ fleet: randomFleet(rng) }] };
  const me = state.turn, seen = state.seen[me];
  const open = [];
  for (let i = 0; i < CELLS; i++) if (seen[i] === UNKNOWN) open.push(i);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const fire = (i) => ({ steps: [{ fire: i }] });
  const hits = [];
  for (let i = 0; i < CELLS; i++) if (seen[i] === HIT) hits.push(i);
  const nextTo = [...new Set(hits.flatMap(nbrs))].filter((i) => seen[i] === UNKNOWN);

  if (L.kind === 'easy') {
    if (nextTo.length && rng() < 0.45) return fire(pick(nextTo));
    return fire(pick(open));
  }
  const afloat = SIZES.map((sz, k) => k).filter((k) => !state.sunk[me].some((x) => x.id === k)).map((k) => SIZES[k]);
  if (L.kind === 'medium') {
    if (hits.length) {
      // two or more hits in a line: keep going along it
      for (const h of hits) for (const d of [1, N]) {
        if (!hits.includes(h + d) || (d === 1 && Math.floor((h + 1) / N) !== Math.floor(h / N))) continue;
        let a = h; while (seen[a] === HIT && (d === N ? a - d >= 0 : a % N > 0)) a -= d;
        let b = h; while (seen[b] === HIT && (d === N ? b + d < CELLS : b % N < N - 1)) b += d;
        const ends = [a, b].filter((x) => seen[x] === UNKNOWN);
        if (ends.length) return fire(pick(ends));
      }
      if (nextTo.length) return fire(pick(nextTo));
    }
    const small = Math.min(...afloat);
    const parity = open.filter((i) => (Math.floor(i / N) + (i % N)) % small === 0);
    return fire(pick(parity.length ? parity : open));
  }
  // hard: count the ways each ship afloat could lie
  const heat = new Float64Array(CELLS);
  for (const size of afloat) for (let start = 0; start < CELLS; start++) for (const dir of ['h', 'v']) {
    const cells = shipCells(start, dir, size);
    if (!cells || cells.some((i) => seen[i] === MISS || seen[i] === SUNK)) continue;
    const onHits = cells.filter((i) => seen[i] === HIT).length;
    const w = onHits ? 30 ** onHits : 1;
    for (const i of cells) if (seen[i] === UNKNOWN) heat[i] += w;
  }
  let best = -1, bestV = -1;
  const ties = [];
  for (const i of open) {
    const v = heat[i] + (hits.length ? 0 : ((Math.floor(i / N) + (i % N)) % 2 ? 0 : 0.01));
    if (v > bestV + 1e-9) { bestV = v; ties.length = 0; ties.push(i); best = i; } else if (Math.abs(v - bestV) <= 1e-9) ties.push(i);
  }
  return fire(ties.length ? pick(ties) : best >= 0 ? best : pick(open));
}
