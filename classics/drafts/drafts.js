// ─────────────────────────────────────────────────────────────
//  DRAFTS (English draughts / checkers) — the rules. Pure, runs in Node too.
//
//  8×8 board, play on the dark squares; 12 pieces each. Side 0 starts at the bottom (rows 5–7) and
//  moves first, up the board; side 1 starts at the top and moves down. Men step one square diagonally
//  forward and jump forward only; kings step and jump both ways (one square, no flying kings). Taking is
//  compulsory: if a jump is there, you must jump, and keep jumping with the same piece while you can.
//  A man that reaches the far row is crowned, and that ends the move. You lose when you have no piece or
//  no move. 40 moves each with no capture and no crowning is a draw.
//
//  A square is r * 8 + c. board[i]: 0 empty, 1 man / 2 king of side 0, -1 man / -2 king of side 1.
// ─────────────────────────────────────────────────────────────
export const dark = (i) => ((i >> 3) + (i & 7)) % 2 === 1;
export const sideOf = (v) => (v > 0 ? 0 : v < 0 ? 1 : -1);
export const QUIET_LIMIT = 80;   // plies (40 moves each)

export function start() {
  const board = new Int8Array(64);
  for (let i = 0; i < 64; i++) if (dark(i)) { const r = i >> 3; if (r <= 2) board[i] = -1; else if (r >= 5) board[i] = 1; }
  return { board, turn: 0, quiet: 0, plies: 0 };
}
export const clone = (s) => ({ ...s, board: s.board.slice() });

const STEPS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const dirsFor = (v) => (Math.abs(v) === 2 ? STEPS : v > 0 ? STEPS.slice(0, 2) : STEPS.slice(2));
const at = (r, c) => (r < 0 || c < 0 || r > 7 || c > 7 ? -1 : r * 8 + c);
const crownRow = (v) => (v > 0 ? 0 : 7);

/** Every jump sequence for the piece on `from`: [{ from, path: [landing squares], captures: [squares] }]. */
function jumpsFrom(board, from) {
  const out = [], v = board[from];
  const walk = (sq, path, caps, b) => {
    let more = false;
    const r = sq >> 3, c = sq & 7;
    // a man crowned on this jump stops here
    if (Math.abs(v) === 1 && path.length && (sq >> 3) === crownRow(v)) { out.push({ from, path: path.slice(), captures: caps.slice() }); return; }
    for (const [dr, dc] of dirsFor(v)) {
      const mid = at(r + dr, c + dc), land = at(r + 2 * dr, c + 2 * dc);
      if (mid < 0 || land < 0 || b[land] !== 0 || caps.includes(mid)) continue;
      if (sideOf(b[mid]) !== 1 - sideOf(v)) continue;
      more = true;
      const nb = b.slice(); nb[land] = v; nb[sq] = 0;
      path.push(land); caps.push(mid);
      walk(land, path, caps, nb);
      path.pop(); caps.pop();
    }
    if (!more && path.length) out.push({ from, path: path.slice(), captures: caps.slice() });
  };
  walk(from, [], [], board);
  return out;
}
/** Every legal move for the side to move (only jumps when a jump is there). */
export function moves(s) {
  const jumps = [], steps = [];
  for (let i = 0; i < 64; i++) {
    const v = s.board[i];
    if (!v || sideOf(v) !== s.turn) continue;
    jumps.push(...jumpsFrom(s.board, i));
    if (jumps.length) continue;
    const r = i >> 3, c = i & 7;
    for (const [dr, dc] of dirsFor(v)) { const to = at(r + dr, c + dc); if (to >= 0 && !s.board[to]) steps.push({ from: i, path: [to], captures: [] }); }
  }
  return jumps.length ? jumps : steps;
}
/** Make a move (one from moves()). Returns the new state's crowned square or -1. */
export function play(s, m) {
  const v = s.board[m.from], to = m.path[m.path.length - 1];
  s.board[m.from] = 0;
  for (const x of m.captures) s.board[x] = 0;
  let crowned = -1;
  if (Math.abs(v) === 1 && (to >> 3) === crownRow(v)) { s.board[to] = 2 * Math.sign(v); crowned = to; }
  else s.board[to] = v;
  s.quiet = m.captures.length || crowned >= 0 ? 0 : s.quiet + 1;
  s.turn = 1 - s.turn; s.plies++;
  return crowned;
}
/** 'win0' | 'win1' | 'draw' | null — a side with no move (or no piece) loses. */
export function result(s) {
  if (!moves(s).length) return s.turn === 0 ? 'win1' : 'win0';
  if (s.quiet >= QUIET_LIMIT) return 'draw';
  return null;
}
export const count = (s, side) => s.board.reduce((n, v) => n + (sideOf(v) === side ? 1 : 0), 0);
/** Count move sequences to a depth (for the checker: the published checkers numbers). */
export function perft(s, depth) {
  if (!depth) return 1;
  const ms = moves(s);
  if (depth === 1) return ms.length;
  let n = 0;
  for (const m of ms) { const t = clone(s); play(t, m); n += perft(t, depth - 1); }
  return n;
}
