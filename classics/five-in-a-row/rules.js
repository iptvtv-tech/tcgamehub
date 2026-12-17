// ─────────────────────────────────────────────────────────────
//  FIVE IN A ROW — the rules (no DOM: the page, the engine and the tests share them).
//  A 15 × 15 board of points. Players take turns placing a stone on any empty point; five or more of your
//  stones in an unbroken line (across, up and down, or on a slant) wins. A full board is a draw.
//  A step is { at } (0–224) and is written online as a letter for the column (a–o, left to right) and a
//  number for the row (1–15, bottom to top): the middle point is "h8".
//  Points: index row * 15 + col, row 0 at the TOP; 0 empty, 1 side 0 (moves first), 2 side 1.
// ─────────────────────────────────────────────────────────────
export const N = 15, CELLS = N * N, CENTRE = 7 * N + 7;
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

export function start() {
  return { cells: new Array(CELLS).fill(0), turn: 0, plies: 0, line: null, winner: -1, last: -1 };
}
export const clone = (s) => ({ cells: s.cells.slice(), turn: s.turn, plies: s.plies, line: s.line && s.line.slice(), winner: s.winner, last: s.last });
export function moves(s) {
  if (s.winner >= 0 || s.plies >= CELLS) return [];
  const out = [];
  for (let i = 0; i < CELLS; i++) if (!s.cells[i]) out.push({ at: i });
  return out;
}
/** The five (or more) stones through `i` in a line of one colour, or null. */
export function lineThrough(cells, i) {
  const v = cells[i], r0 = Math.floor(i / N), c0 = i % N;
  if (!v) return null;
  for (const [dr, dc] of DIRS) {
    const line = [i];
    for (const sgn of [1, -1]) {
      let r = r0 + dr * sgn, c = c0 + dc * sgn;
      while (r >= 0 && r < N && c >= 0 && c < N && cells[r * N + c] === v) { line.push(r * N + c); r += dr * sgn; c += dc * sgn; }
    }
    if (line.length >= 5) return line.sort((a, b) => a - b);
  }
  return null;
}
/** Place a stone. Returns { at, line } (line: the winning stones, if it won). */
export function play(s, m) {
  if (s.cells[m.at] || m.at < 0 || m.at >= CELLS || s.winner >= 0) throw new Error(`can't place a stone on ${enc(m)}`);
  s.cells[m.at] = s.turn + 1;
  s.plies++; s.last = m.at;
  const line = lineThrough(s.cells, m.at);
  if (line) { s.line = line; s.winner = s.turn; }
  s.turn = 1 - s.turn;
  return { at: m.at, line };
}
export function result(s) {
  if (s.winner >= 0) return `win${s.winner}`;
  return s.plies >= CELLS ? 'draw' : null;
}
export const name = (i) => 'abcdefghijklmno'[i % N] + (N - Math.floor(i / N));
export const enc = (m) => name(m.at);
/** How the line runs, for the result: "across", "up and down", "on a slant". */
export function lineKind(line) {
  if (!line) return '';
  const [a, b] = line, d = b - a;
  return d === 1 ? 'across' : d === N ? 'up and down' : 'on a slant';
}
