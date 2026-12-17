// ─────────────────────────────────────────────────────────────
//  FOUR IN A ROW — the rules (no DOM: the page, the engine and the tests share them).
//  Seven columns, six rows. Players take turns dropping a disc into a column; it falls to the lowest
//  empty space. Four of your discs in a line (across, up, or on a slant) wins; a full board is a draw.
//  A step is { col } (0–6) and is written "1"–"7" online.
//  Cells: index row * 7 + col, row 0 at the TOP; 0 empty, 1 side 0 (moves first), 2 side 1.
// ─────────────────────────────────────────────────────────────
export const COLS = 7, ROWS = 6, CELLS = 42;
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

export function start() {
  return { cells: new Array(CELLS).fill(0), turn: 0, plies: 0, line: null, winner: -1 };
}
export const clone = (s) => ({ cells: s.cells.slice(), turn: s.turn, plies: s.plies, line: s.line && s.line.slice(), winner: s.winner });
/** The row a disc dropped in `col` lands on, or -1 when the column is full. */
export function landing(s, col) {
  for (let r = ROWS - 1; r >= 0; r--) if (!s.cells[r * COLS + col]) return r;
  return -1;
}
export function moves(s) {
  if (s.winner >= 0 || s.plies >= CELLS) return [];
  const out = [];
  for (let c = 0; c < COLS; c++) if (!s.cells[c]) out.push({ col: c });
  return out;
}
/** The four (or more) cells through `i` in a line of one colour, or null. */
export function lineThrough(cells, i) {
  const v = cells[i], r0 = Math.floor(i / COLS), c0 = i % COLS;
  if (!v) return null;
  for (const [dr, dc] of DIRS) {
    const line = [i];
    for (const sgn of [1, -1]) {
      let r = r0 + dr * sgn, c = c0 + dc * sgn;
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && cells[r * COLS + c] === v) { line.push(r * COLS + c); r += dr * sgn; c += dc * sgn; }
    }
    if (line.length >= 4) return line.sort((a, b) => a - b);
  }
  return null;
}
/** Drop a disc. Returns { row, cell, line } (line: the winning cells, if it won). */
export function play(s, m) {
  const row = landing(s, m.col);
  if (row < 0) throw new Error(`column ${m.col + 1} is full`);
  const cell = row * COLS + m.col;
  s.cells[cell] = s.turn + 1;
  s.plies++;
  const line = lineThrough(s.cells, cell);
  if (line) { s.line = line; s.winner = s.turn; }
  s.turn = 1 - s.turn;
  return { row, cell, line };
}
export function result(s) {
  if (s.winner >= 0) return `win${s.winner}`;
  return s.plies >= CELLS ? 'draw' : null;
}
export const enc = (m) => String(m.col + 1);
/** How the line runs, for the result: "across", "up and down", "on a slant". */
export function lineKind(line) {
  if (!line) return '';
  const [a, b] = line, d = b - a;
  return d === 1 ? 'across' : d === COLS ? 'up and down' : 'on a slant';
}
