// ─────────────────────────────────────────────────────────────
//  DOTS AND BOXES — the rules (no DOM: the page, the engine and the tests share them).
//  A grid of dots, n × n boxes. Players take turns drawing one line between two neighbouring dots. Draw
//  the fourth side of a box and it is yours (your colour fills it) and you draw again; a line that closes
//  two boxes takes both. When every line is drawn, most boxes wins (equal is a draw).
//  Lines: the across lines first, h(r, c) = r × n + c (r 0..n, c 0..n−1), then the up-and-down lines,
//  v(r, c) = n(n+1) + r × (n+1) + c (r 0..n−1, c 0..n). Box (r, c) = r × n + c.
//  A step is { line }; online it is the line's number ("17"). A turn is its lines: "3 7 12".
// ─────────────────────────────────────────────────────────────
export const SIZES = [3, 4, 5];

export function start(opts = {}) {
  const n = SIZES.includes(Number(opts.size)) ? Number(opts.size) : 4;
  return { n, lines: new Array(2 * n * (n + 1)).fill(0), boxes: new Array(n * n).fill(0), turn: 0, plies: 0, score: [0, 0] };
}
export const clone = (s) => ({ n: s.n, lines: s.lines.slice(), boxes: s.boxes.slice(), turn: s.turn, plies: s.plies, score: s.score.slice() });
export const H = (n, r, c) => r * n + c;
export const V = (n, r, c) => n * (n + 1) + r * (n + 1) + c;
const sidesCache = new Map();
/** The four lines of each box: [top, bottom, left, right]. */
export function boxSides(n) {
  if (!sidesCache.has(n)) {
    const out = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out.push([H(n, r, c), H(n, r + 1, c), V(n, r, c), V(n, r, c + 1)]);
    sidesCache.set(n, out);
  }
  return sidesCache.get(n);
}
const boxesCache = new Map();
/** The boxes on either side of each line (one or two). */
export function lineBoxes(n) {
  if (!boxesCache.has(n)) {
    const out = Array.from({ length: 2 * n * (n + 1) }, () => []);
    boxSides(n).forEach((sides, b) => { for (const l of sides) out[l].push(b); });
    boxesCache.set(n, out);
  }
  return boxesCache.get(n);
}
/** How many sides of box b are drawn. */
export const drawn = (s, b) => boxSides(s.n)[b].reduce((k, l) => k + (s.lines[l] ? 1 : 0), 0);

export function moves(s) {
  const out = [];
  for (let l = 0; l < s.lines.length; l++) if (!s.lines[l]) out.push({ line: l });
  return out;
}
/** Draw a line. Returns { closed: [boxes] } — if it closed any, the same player goes again. */
export function play(s, m) {
  if (s.lines[m.line] || m.line < 0 || m.line >= s.lines.length) throw new Error(`line ${m.line} is taken`);
  s.lines[m.line] = s.turn + 1;
  s.plies++;
  const closed = [];
  for (const b of lineBoxes(s.n)[m.line]) if (drawn(s, b) === 4) { s.boxes[b] = s.turn + 1; closed.push(b); }
  s.score[s.turn] += closed.length;
  if (!closed.length) s.turn = 1 - s.turn;
  return { closed, line: m.line };
}
export function result(s) {
  if (s.score[0] + s.score[1] < s.n * s.n) return null;
  return s.score[0] > s.score[1] ? 'win0' : s.score[1] > s.score[0] ? 'win1' : 'draw';
}
export const enc = (m) => String(m.line);
