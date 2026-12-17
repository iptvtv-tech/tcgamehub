// ─────────────────────────────────────────────────────────────
//  FLIP DISCS — the rules (no DOM: the page, the engine and the tests share them).
//  An 8×8 board starts with four discs in the middle. A disc must be placed so that it traps one or more
//  lines of the other side's discs (across, up and down or on a slant) between it and another of yours:
//  every trapped disc flips to your colour. No such square? Your turn passes. When neither side can move,
//  the side with more discs wins (equal is a draw).
//  A step is { sq } (0–63, row × 8 + column, row 0 at the top) or { pass: true }; online "d3" or "pass"
//  (columns a–h from the left, rows 1–8 from the top). Cells: 0 empty, 1 side 0 (moves first), 2 side 1.
// ─────────────────────────────────────────────────────────────
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

export function start() {
  const cells = new Array(64).fill(0);
  cells[27] = 2; cells[28] = 1; cells[35] = 1; cells[36] = 2;   // d4, e4 / d5, e5
  return { cells, turn: 0, passes: 0, plies: 0 };
}
export const clone = (s) => ({ cells: s.cells.slice(), turn: s.turn, passes: s.passes, plies: s.plies });

/** The discs a disc of `side` (0/1) on `sq` would flip, or [] if it can't go there. */
export function flips(cells, sq, side) {
  if (cells[sq]) return [];
  const me = side + 1, them = 2 - side, r0 = sq >> 3, c0 = sq & 7, out = [];
  for (const [dr, dc] of DIRS) {
    let r = r0 + dr, c = c0 + dc;
    const line = [];
    while (r >= 0 && r < 8 && c >= 0 && c < 8 && cells[r * 8 + c] === them) { line.push(r * 8 + c); r += dr; c += dc; }
    if (line.length && r >= 0 && r < 8 && c >= 0 && c < 8 && cells[r * 8 + c] === me) out.push(...line);
  }
  return out;
}
export function placesFor(cells, side) {
  const out = [];
  for (let i = 0; i < 64; i++) if (!cells[i] && flips(cells, i, side).length) out.push(i);
  return out;
}
export function moves(s) {
  if (s.passes >= 2) return [];
  const mine = placesFor(s.cells, s.turn);
  if (mine.length) return mine.map((sq) => ({ sq }));
  if (placesFor(s.cells, 1 - s.turn).length) return [{ pass: true }];
  return [];
}
/** Play a step. Returns { flipped: [...] } (the discs that turned over). */
export function play(s, m) {
  if (m.pass) { s.passes++; s.turn = 1 - s.turn; s.plies++; return { flipped: [], pass: true }; }
  const f = flips(s.cells, m.sq, s.turn);
  if (!f.length) throw new Error(`no flips at ${name(m.sq)}`);
  s.cells[m.sq] = s.turn + 1;
  for (const i of f) s.cells[i] = s.turn + 1;
  s.passes = 0; s.turn = 1 - s.turn; s.plies++;
  if (!placesFor(s.cells, s.turn).length && !placesFor(s.cells, 1 - s.turn).length) s.passes = 2;   // nobody can move: over
  return { flipped: f, sq: m.sq };
}
export const count = (s, side) => s.cells.reduce((n, v) => n + (v === side + 1), 0);
export function result(s) {
  if (s.passes < 2) return null;
  const a = count(s, 0), b = count(s, 1);
  return a > b ? 'win0' : b > a ? 'win1' : 'draw';
}
export const name = (sq) => 'abcdefgh'[sq & 7] + ((sq >> 3) + 1);
export const enc = (m) => (m.pass ? 'pass' : name(m.sq));
