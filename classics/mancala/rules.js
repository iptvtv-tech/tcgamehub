// ─────────────────────────────────────────────────────────────
//  MANCALA — the rules (no DOM: the page, the engine and the tests share them). The six-pit sowing game
//  (the version called Kalah): two rows of six pits with four seeds each, and a store at each end.
//  On your turn, pick up every seed in one of your pits and sow them one by one into the next pits,
//  counter-clockwise: your own store included, the other side's store skipped.
//    • Last seed in your store: you go again.
//    • Last seed in one of your own empty pits, with seeds in the pit opposite: you capture that seed and
//      all the seeds opposite into your store.
//  When one side's six pits are all empty, the game ends: the other side puts its remaining seeds in its
//  own store, and the bigger store wins (equal is a draw).
//  Pits: 0–5 side 0 (left to right along the bottom), 6 side 0's store, 7–12 side 1 (right to left along
//  the top), 13 side 1's store. A step is { pit } (0–5 or 7–12); online it is that number ("3").
// ─────────────────────────────────────────────────────────────
export const STORE = [6, 13];
export const SEEDS = [3, 4, 6];

export function start(opts = {}) {
  const k = SEEDS.includes(Number(opts.seeds)) ? Number(opts.seeds) : 4;
  const pits = new Array(14).fill(k);
  pits[6] = 0; pits[13] = 0;
  return { pits, turn: 0, plies: 0, over: false, seeds: k };
}
export const clone = (s) => ({ pits: s.pits.slice(), turn: s.turn, plies: s.plies, over: s.over, seeds: s.seeds });
export const own = (side, i) => (side === 0 ? i >= 0 && i <= 5 : i >= 7 && i <= 12);
export const opposite = (i) => 12 - i;
export function moves(s) {
  if (s.over) return [];
  const out = [];
  const base = s.turn === 0 ? 0 : 7;
  for (let i = base; i < base + 6; i++) if (s.pits[i]) out.push({ pit: i });
  return out;
}
/** Sow from a pit. Returns { path: [pits a seed fell in], again, captured, sweep }. */
export function play(s, m) {
  const side = s.turn, p = s.pits;
  if (!own(side, m.pit) || !p[m.pit]) throw new Error(`can't sow from pit ${m.pit}`);
  let n = p[m.pit], i = m.pit;
  p[m.pit] = 0;
  const path = [];
  while (n > 0) {
    i = (i + 1) % 14;
    if (i === STORE[1 - side]) continue;
    p[i]++; n--; path.push(i);
  }
  let captured = 0, again = false;
  if (i === STORE[side]) again = true;
  else if (own(side, i) && p[i] === 1 && p[opposite(i)] > 0) {
    captured = p[opposite(i)] + 1;
    p[STORE[side]] += captured; p[i] = 0; p[opposite(i)] = 0;
  }
  s.plies++;
  // the end: one row empty, the other row goes to its own store
  let sweep = null;
  const rowEmpty = (sd) => { for (let k = sd ? 7 : 0, e = k + 6; k < e; k++) if (p[k]) return false; return true; };
  if (rowEmpty(0) || rowEmpty(1)) {
    sweep = [0, 0];
    for (const sd of [0, 1]) for (let k = sd ? 7 : 0, e = k + 6; k < e; k++) { sweep[sd] += p[k]; p[STORE[sd]] += p[k]; p[k] = 0; }
    s.over = true; again = false;
  }
  if (!again && !s.over) s.turn = 1 - side;
  return { path, again, captured, sweep, from: m.pit, last: i };
}
export function result(s) {
  if (!s.over) return null;
  const a = s.pits[6], b = s.pits[13];
  return a > b ? 'win0' : b > a ? 'win1' : 'draw';
}
export const enc = (m) => String(m.pit);
