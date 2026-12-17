// ─────────────────────────────────────────────────────────────
//  NINE MEN'S MORRIS — the rules (no DOM: the page, the engine and the tests share them).
//  Three squares one inside the other, joined at the middle of each side: 24 points. Each player has nine
//  pieces.
//    • Placing: take turns putting a piece on any empty point until both have placed all nine.
//    • Moving: then take turns sliding a piece along a line to the next point, if it is empty.
//    • Flying: a player down to three pieces may move a piece to any empty point.
//    • Three of your pieces in a straight line along one side or one join is a mill: make one (by placing
//      or moving) and you take one of the other player's pieces off the board, not one in a mill unless
//      they all are.
//  You lose when you are down to two pieces, or can't move on your turn. Fifty moves each with nothing
//  taken (once all pieces are placed) is a draw.
//  Points are named on a 7 × 7 grid: columns a–g, rows 1–7 from the bottom (a1 bottom left, d7 top
//  middle). A step is { to, from?, take? }; online it is "d2", "d2-d3", "d2xa1" or "d2-d3xa1".
// ─────────────────────────────────────────────────────────────
export const NAMES = ['a7', 'd7', 'g7', 'b6', 'd6', 'f6', 'c5', 'd5', 'e5', 'a4', 'b4', 'c4', 'e4', 'f4', 'g4', 'c3', 'd3', 'e3', 'b2', 'd2', 'f2', 'a1', 'd1', 'g1'];
/** Grid position of each point: [column 0–6, row 0–6 from the top]. */
export const XY = NAMES.map((n) => [n.charCodeAt(0) - 97, 7 - Number(n[1])]);
export const PIECES = 9, QUIET_DRAW = 100;
const at = (c, r) => XY.findIndex(([x, y]) => x === c && y === r);

// the lines: points in the same row (or column) with no gap across the middle
export const MILLS = [], ADJ = Array.from({ length: 24 }, () => []);
for (const axis of [0, 1]) for (let k = 0; k < 7; k++) {
  const line = [];
  for (let j = 0; j < 7; j++) { const i = axis ? at(k, j) : at(j, k); if (i >= 0) line.push(i); }
  // the middle row and column hold two lines of three (either side of the centre); the rest one
  const parts = line.length === 6 ? [line.slice(0, 3), line.slice(3)] : [line];
  for (const p of parts) {
    MILLS.push(p);
    for (let j = 0; j + 1 < p.length; j++) { ADJ[p[j]].push(p[j + 1]); ADJ[p[j + 1]].push(p[j]); }
  }
}
export const MILLS_OF = Array.from({ length: 24 }, (_, i) => MILLS.filter((m) => m.includes(i)));
export const idx = (name) => NAMES.indexOf(name);

export function start() {
  return { cells: new Array(24).fill(0), turn: 0, hand: [PIECES, PIECES], men: [0, 0], plies: 0, quiet: 0, winner: -1, why: '', drawn: false };
}
export const clone = (s) => ({ cells: s.cells.slice(), turn: s.turn, hand: s.hand.slice(), men: s.men.slice(), plies: s.plies, quiet: s.quiet, winner: s.winner, why: s.why, drawn: s.drawn });
export const inMill = (cells, i) => !!cells[i] && MILLS_OF[i].some((m) => m.every((j) => cells[j] === cells[i]));
export const placing = (s, side = s.turn) => s.hand[side] > 0;
export const flying = (s, side = s.turn) => !placing(s, side) && s.men[side] === 3;

/** Every whole step for the side to move (removal included). */
export function moves(s) {
  if (s.winner >= 0 || s.drawn) return [];
  const side = s.turn, me = side + 1, c = s.cells, out = [];
  const takes = (cells) => {
    const theirs = []; for (let i = 0; i < 24; i++) if (cells[i] === 3 - me) theirs.push(i);
    const free = theirs.filter((i) => !inMill(cells, i));
    return free.length ? free : theirs;
  };
  const add = (from, to) => {
    const cells = c.slice(); if (from >= 0) cells[from] = 0; cells[to] = me;
    if (MILLS_OF[to].some((m) => m.every((j) => cells[j] === me))) for (const t of takes(cells)) out.push(from >= 0 ? { from, to, take: t } : { to, take: t });
    else out.push(from >= 0 ? { from, to } : { to });
  };
  if (placing(s)) { for (let i = 0; i < 24; i++) if (!c[i]) add(-1, i); return out; }
  const fly = flying(s);
  for (let i = 0; i < 24; i++) if (c[i] === me) {
    if (fly) { for (let j = 0; j < 24; j++) if (!c[j]) add(i, j); }
    else for (const j of ADJ[i]) if (!c[j]) add(i, j);
  }
  return out;
}
/** Play a whole step. Returns { from, to, take, mill }. */
export function play(s, m) {
  const side = s.turn, me = side + 1, c = s.cells;
  if (m.from === undefined) {
    if (!placing(s) || c[m.to]) throw new Error(`can't place on ${NAMES[m.to]}`);
    s.hand[side]--; s.men[side]++;
  } else {
    if (placing(s) || c[m.from] !== me || c[m.to]) throw new Error(`can't move ${NAMES[m.from]}-${NAMES[m.to]}`);
    c[m.from] = 0;
  }
  c[m.to] = me;
  const mill = MILLS_OF[m.to].some((l) => l.every((j) => c[j] === me));
  if (mill !== (m.take !== undefined)) throw new Error(mill ? 'a mill must take a piece' : 'nothing to take without a mill');
  if (mill) {
    if (c[m.take] !== 3 - me) throw new Error(`no piece to take on ${NAMES[m.take]}`);
    c[m.take] = 0; s.men[1 - side]--;
  }
  s.plies++;
  const allPlaced = !s.hand[0] && !s.hand[1];
  s.quiet = mill || !allPlaced ? 0 : s.quiet + 1;
  s.turn = 1 - side;
  // the end
  if (s.men[1 - side] + s.hand[1 - side] < 3) { s.winner = side; s.why = 'pieces'; }
  else if (!moves(s).length) { s.winner = side; s.why = 'blocked'; }
  else if (s.quiet >= QUIET_DRAW) s.drawn = true;
  return { from: m.from ?? -1, to: m.to, take: m.take ?? -1, mill };
}
export function result(s) {
  if (s.winner >= 0) return `win${s.winner}`;
  return s.drawn ? 'draw' : null;
}
export const enc = (m) => (m.from !== undefined ? `${NAMES[m.from]}-` : '') + NAMES[m.to] + (m.take !== undefined ? `x${NAMES[m.take]}` : '');
