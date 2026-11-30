// ─────────────────────────────────────────────────────────────
//  CHESS — the rules. Pure, runs in Node too (check.mjs proves them with the standard "perft" counts).
//
//  The board is 0x88: square = rank * 16 + file, rank 0 is the 8th rank (top, Black's side), file 0 is
//  a. Pieces: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king; White positive, Black negative.
//  A position: { b: Int8Array(128), turn: 1 | -1, castle: bits (1 White O-O, 2 White O-O-O, 4 Black
//  O-O, 8 Black O-O-O), ep: square a pawn can be taken on en passant (or -1), half: moves since a capture
//  or pawn move, full: move number, king: { 1: square, '-1': square } }.
//  A move: { from, to, piece, cap (piece taken, 0 none), promo (piece, 0 none), flag: '' | 'ep' | 'castle' | 'double' }.
// ─────────────────────────────────────────────────────────────
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
export const sq = (file, rank) => (7 - rank) * 16 + file;            // rank 0 = the 1st rank
export const fileOf = (s) => s & 7, rankOf = (s) => 7 - (s >> 4);    // rankOf: 0 = 1st rank
export const name = (s) => 'abcdefgh'[fileOf(s)] + (rankOf(s) + 1);
export const parse = (n) => sq(n.charCodeAt(0) - 97, Number(n[1]) - 1);
const onBoard = (s) => !(s & 0x88);
const KNIGHT = [-33, -31, -18, -14, 14, 18, 31, 33], KING = [-17, -16, -15, -1, 1, 15, 16, 17];
const DIAG = [-17, -15, 15, 17], LINE = [-16, -1, 1, 16];
const LETTER = ['', 'p', 'n', 'b', 'r', 'q', 'k'];

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export function fromFEN(fen) {
  const [placement, turn, castle, ep, half, full] = fen.trim().split(/\s+/);
  const b = new Int8Array(128), king = { 1: -1, '-1': -1 };
  placement.split('/').forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { f += Number(ch); continue; }
      const t = LETTER.indexOf(ch.toLowerCase()), v = ch === ch.toUpperCase() ? t : -t, s = r * 16 + f;
      b[s] = v; if (t === K) king[Math.sign(v)] = s; f++;
    }
  });
  let c = 0;
  for (const ch of castle || '') c |= { K: 1, Q: 2, k: 4, q: 8 }[ch] || 0;
  return { b, turn: turn === 'b' ? -1 : 1, castle: c, ep: ep && ep !== '-' ? parse(ep) : -1, half: Number(half) || 0, full: Number(full) || 1, king };
}
export function toFEN(s) {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let row = '', empty = 0;
    for (let f = 0; f < 8; f++) {
      const v = s.b[r * 16 + f];
      if (!v) { empty++; continue; }
      if (empty) { row += empty; empty = 0; }
      const l = LETTER[Math.abs(v)]; row += v > 0 ? l.toUpperCase() : l;
    }
    rows.push(row + (empty || ''));
  }
  const c = (s.castle & 1 ? 'K' : '') + (s.castle & 2 ? 'Q' : '') + (s.castle & 4 ? 'k' : '') + (s.castle & 8 ? 'q' : '');
  return `${rows.join('/')} ${s.turn > 0 ? 'w' : 'b'} ${c || '-'} ${s.ep >= 0 ? name(s.ep) : '-'} ${s.half} ${s.full}`;
}
export const clone = (s) => ({ ...s, b: s.b.slice(), king: { ...s.king } });

/** Is square `t` attacked by side `by` (1 White, -1 Black)? */
export function attacked(s, t, by) {
  const b = s.b;
  // pawns: a White pawn attacks up the board (towards rank 8 = lower index)
  for (const d of by > 0 ? [15, 17] : [-15, -17]) { const f = t + d; if (onBoard(f) && b[f] === by * P) return true; }
  for (const d of KNIGHT) { const f = t + d; if (onBoard(f) && b[f] === by * N) return true; }
  for (const d of KING) { const f = t + d; if (onBoard(f) && b[f] === by * K) return true; }
  for (const d of DIAG) for (let f = t + d; onBoard(f); f += d) { const v = b[f]; if (!v) continue; if (v === by * B || v === by * Q) return true; break; }
  for (const d of LINE) for (let f = t + d; onBoard(f); f += d) { const v = b[f]; if (!v) continue; if (v === by * R || v === by * Q) return true; break; }
  return false;
}
export const inCheck = (s, side = s.turn) => attacked(s, s.king[side], -side);

export function pseudo(s) {
  const out = [], b = s.b, me = s.turn;
  const add = (from, to, piece, cap, flag = '') => {
    if (Math.abs(piece) === P && (to >> 4) === (me > 0 ? 0 : 7)) for (const pr of [Q, R, B, N]) out.push({ from, to, piece, cap, promo: me * pr, flag });
    else out.push({ from, to, piece, cap, promo: 0, flag });
  };
  for (let from = 0; from < 128; from++) {
    if (!onBoard(from)) { from += 7; continue; }
    const v = b[from];
    if (!v || Math.sign(v) !== me) continue;
    const t = Math.abs(v);
    if (t === P) {
      const up = me > 0 ? -16 : 16, one = from + up, home = (from >> 4) === (me > 0 ? 6 : 1);
      if (onBoard(one) && !b[one]) {
        add(from, one, v, 0);
        const two = one + up;
        if (home && !b[two]) out.push({ from, to: two, piece: v, cap: 0, promo: 0, flag: 'double' });
      }
      for (const d of [up - 1, up + 1]) {
        const to = from + d;
        if (!onBoard(to)) continue;
        if (b[to] && Math.sign(b[to]) === -me) add(from, to, v, b[to]);
        else if (to === s.ep) out.push({ from, to, piece: v, cap: -me * P, promo: 0, flag: 'ep' });
      }
    } else if (t === N || t === K) {
      for (const d of t === N ? KNIGHT : KING) {
        const to = from + d;
        if (!onBoard(to) || (b[to] && Math.sign(b[to]) === me)) continue;
        out.push({ from, to, piece: v, cap: b[to], promo: 0, flag: '' });
      }
      if (t === K) castles(s, from, out);
    } else {
      for (const d of t === B ? DIAG : t === R ? LINE : [...DIAG, ...LINE]) {
        for (let to = from + d; onBoard(to); to += d) {
          if (b[to]) { if (Math.sign(b[to]) === -me) out.push({ from, to, piece: v, cap: b[to], promo: 0, flag: '' }); break; }
          out.push({ from, to, piece: v, cap: 0, promo: 0, flag: '' });
        }
      }
    }
  }
  return out;
}
function castles(s, from, out) {
  const me = s.turn, b = s.b, home = me > 0 ? 0x74 : 0x04;    // e1 / e8
  if (from !== home || attacked(s, home, -me)) return;
  const [kBit, qBit] = me > 0 ? [1, 2] : [4, 8];
  if (s.castle & kBit && !b[home + 1] && !b[home + 2] && b[home + 3] === me * R && !attacked(s, home + 1, -me) && !attacked(s, home + 2, -me)) out.push({ from, to: home + 2, piece: me * K, cap: 0, promo: 0, flag: 'castle' });
  if (s.castle & qBit && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === me * R && !attacked(s, home - 1, -me) && !attacked(s, home - 2, -me)) out.push({ from, to: home - 2, piece: me * K, cap: 0, promo: 0, flag: 'castle' });
}
// castling rights lost when a piece leaves or lands on these squares
const RIGHTS = new Map([[0x74, 3], [0x77, 1], [0x70, 2], [0x04, 12], [0x07, 4], [0x00, 8]]);

/** Make a move in place; returns what unmake() needs. */
export function make(s, m) {
  const b = s.b, me = s.turn, undo = { castle: s.castle, ep: s.ep, half: s.half, full: s.full };
  b[m.from] = 0;
  if (m.flag === 'ep') b[m.to + (me > 0 ? 16 : -16)] = 0;
  b[m.to] = m.promo || m.piece;
  if (m.flag === 'castle') {
    const kingSide = m.to > m.from, rFrom = kingSide ? m.from + 3 : m.from - 4, rTo = kingSide ? m.from + 1 : m.from - 1;
    b[rTo] = b[rFrom]; b[rFrom] = 0;
  }
  if (Math.abs(m.piece) === K) s.king[me] = m.to;
  s.castle &= ~((RIGHTS.get(m.from) || 0) | (RIGHTS.get(m.to) || 0));
  s.ep = m.flag === 'double' ? (m.from + m.to) / 2 : -1;
  s.half = Math.abs(m.piece) === P || m.cap ? 0 : s.half + 1;
  if (me < 0) s.full++;
  s.turn = -me;
  return undo;
}
export function unmake(s, m, undo) {
  const b = s.b, me = -s.turn;
  s.turn = me; Object.assign(s, undo);
  b[m.from] = m.piece;
  b[m.to] = m.flag === 'ep' ? 0 : m.cap;
  if (m.flag === 'ep') b[m.to + (me > 0 ? 16 : -16)] = m.cap;
  if (m.flag === 'castle') {
    const kingSide = m.to > m.from, rFrom = kingSide ? m.from + 3 : m.from - 4, rTo = kingSide ? m.from + 1 : m.from - 1;
    b[rFrom] = b[rTo]; b[rTo] = 0;
  }
  if (Math.abs(m.piece) === K) s.king[me] = m.from;
}
/** The legal moves of the side to move. */
export function moves(s) {
  const me = s.turn;
  return pseudo(s).filter((m) => { const u = make(s, m), ok = !attacked(s, s.king[me], -me); unmake(s, m, u); return ok; });
}
export function perft(s, depth) {
  if (!depth) return 1;
  const ms = moves(s);
  if (depth === 1) return ms.length;
  let n = 0;
  for (const m of ms) { const u = make(s, m); n += perft(s, depth - 1); unmake(s, m, u); }
  return n;
}

/** The move in standard notation (SAN): Nf3, exd5, O-O, e8=Q+, Qh4#. `legal` = moves(s) (before the move). */
export function san(s, m, legal = moves(s)) {
  let out;
  const t = Math.abs(m.piece);
  if (m.flag === 'castle') out = m.to > m.from ? 'O-O' : 'O-O-O';
  else {
    const takes = m.cap ? 'x' : '';
    if (t === P) out = (m.cap ? 'abcdefgh'[fileOf(m.from)] + takes : '') + name(m.to) + (m.promo ? `=${'PNBRQK'[Math.abs(m.promo) - 1]}` : '');
    else {
      const rivals = legal.filter((o) => o.piece === m.piece && o.to === m.to && o.from !== m.from);
      let dis = '';
      if (rivals.length) {
        if (rivals.every((o) => fileOf(o.from) !== fileOf(m.from))) dis = 'abcdefgh'[fileOf(m.from)];
        else if (rivals.every((o) => rankOf(o.from) !== rankOf(m.from))) dis = String(rankOf(m.from) + 1);
        else dis = name(m.from);
      }
      out = 'PNBRQK'[t - 1] + dis + takes + name(m.to);
    }
  }
  const u = make(s, m), check = inCheck(s), mate = check && !moves(s).length;
  unmake(s, m, u);
  return out + (mate ? '#' : check ? '+' : '');
}

/** The position's key for repetition: pieces, side, castling rights and a usable en passant square. */
export function key(s) {
  const f = toFEN(s).split(' ');
  const epReal = s.ep >= 0 && moves(s).some((m) => m.flag === 'ep');
  return `${f[0]} ${f[1]} ${f[2]} ${epReal ? f[3] : '-'}`;
}
/** Neither side can ever mate: K v K, K+minor v K, K+B v K+B with bishops on the same colour. */
export function insufficient(s) {
  const pieces = [];
  for (let i = 0; i < 128; i++) { if (!onBoard(i)) { i += 7; continue; } const v = s.b[i]; if (v && Math.abs(v) !== K) pieces.push([v, i]); }
  if (!pieces.length) return true;
  if (pieces.length === 1) return [N, B].includes(Math.abs(pieces[0][0]));
  if (pieces.every(([v]) => Math.abs(v) === B)) { const colour = ([, i]) => (fileOf(i) + rankOf(i)) % 2; return pieces.every((p) => colour(p) === colour(pieces[0])); }
  return false;
}
/**
 * How the game stands: { over, winner (1 | -1 | 0 draw), why } — 'checkmate', 'stalemate',
 * 'repetition' (the same position a third time), 'fifty moves' (50 each with no capture or pawn move),
 * 'material' (nobody can mate). `seen` counts positions by key().
 */
export function status(s, seen = new Map()) {
  const legal = moves(s);
  if (!legal.length) return inCheck(s) ? { over: true, winner: -s.turn, why: 'checkmate' } : { over: true, winner: 0, why: 'stalemate' };
  if (insufficient(s)) return { over: true, winner: 0, why: 'material' };
  if (s.half >= 100) return { over: true, winner: 0, why: 'fifty moves' };
  if ((seen.get(key(s)) || 0) >= 3) return { over: true, winner: 0, why: 'repetition' };
  return { over: false, winner: 0, why: inCheck(s) ? 'check' : '' };
}
