#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  CHESS CHECK — node classics/chess/check.mjs
//  Proves the rules with "perft": counting every legal line from six standard test positions (the
//  start; "Kiwipete", full of castling, en passant and promotion; and four more) and matching the
//  published numbers — about nine million positions in all; any slip in castling, en passant,
//  promotion, pins or checks changes them. Then: move notation (Nf3, exd6, Nbd2, R1a3, O-O, e8=Q+,
//  Qh4#), checkmate, stalemate, threefold repetition, the fifty-move rule, not enough material to mate,
//  FEN in and out, and 500 random games (both kings always on the board, nobody ever left in check,
//  every game ends). Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import { fromFEN, toFEN, START, perft, moves, make, san, status, key, insufficient, inCheck, parse, K } from './chess.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();

// ── perft ──
const CASES = [
  ['the start', START, [20, 400, 8902, 197281, 4865609]],
  ['Kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862, 4085603]],
  ['position 3', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238, 674624]],
  ['position 4', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467, 422333]],
  ['position 5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
  ['position 6', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', [46, 2079, 89890]],
];
let nodes = 0;
for (const [label, fen, want] of CASES) {
  const s = fromFEN(fen);
  check(toFEN(s) === fen, `${label}: FEN doesn't come back the same`);
  want.forEach((n, d) => { const got = perft(s, d + 1); nodes += got; check(got === n, `${label}: ${got} lines at depth ${d + 1}, should be ${n}`); });
  check(toFEN(s) === fen, `${label}: counting changed the position`);
}

// ── notation ──
const play = (s, list, seen) => { for (const w of list) { const ms = moves(s), m = ms.find((x) => san(s, x, ms) === w); if (!check(m, `no move ${w} in ${toFEN(s)}`)) return false; make(s, m); seen?.set(key(s), (seen.get(key(s)) || 0) + 1); } return true; };
const sans = (fen) => { const s = fromFEN(fen), ms = moves(s); return ms.map((m) => san(s, m, ms)); };
{
  const start = sans(START);
  check(start.length === 20 && new Set(start).size === 20 && ['e4', 'Nf3', 'a3', 'Nc3'].every((w) => start.includes(w)), 'the 20 opening moves are written plainly');
  check(sans('4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1').includes('Nbd2') && sans('4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1').includes('Nfd2'), 'knights that could both go are told apart by file');
  check(sans('4k3/8/8/R7/8/8/8/R3K3 w - - 0 1').includes('R1a3') && sans('4k3/8/8/R7/8/8/8/R3K3 w - - 0 1').includes('R5a3'), 'rooks on one file are told apart by rank');
  check(sans('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1').filter((w) => w.startsWith('O-O')).sort().join() === 'O-O,O-O-O', 'both castles are offered');
  check(!sans('r3k2r/8/8/8/8/8/8/R3K2R w - - 0 1').some((w) => w.startsWith('O-O')), 'no castling without the right');
  check(!sans('r3k2r/8/8/8/8/8/5r2/R3K2R w KQkq - 0 1').includes('O-O'), 'no castling across an attacked square');
  check(!sans('r3k2r/8/8/8/8/8/4r3/R3K2R w KQkq - 0 1').some((w) => w.startsWith('O-O')), 'no castling out of check');
  const promo = sans('k7/4P3/8/8/8/8/8/4K3 w - - 0 1');
  check(['e8=Q+', 'e8=R+', 'e8=B', 'e8=N'].every((w) => promo.includes(w)), `promotion to any piece, with check shown (${promo.join(' ')})`);
  check(sans('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1').includes('exd6'), 'en passant');
  check(!sans('4k3/8/8/3pP3/8/8/8/4K3 w - - 0 1').includes('exd6'), 'no en passant after the moment passes');
  check(!sans('4k3/8/8/1K1pP2r/8/8/8/8 w - d6 0 1').includes('exd6'), 'no en passant that leaves the king in check');
}
// ── how games end ──
{
  const s = fromFEN(START);
  play(s, ['f3', 'e5', 'g4', 'Qh4#']);
  const st = status(s);
  check(st.over && st.winner === -1 && st.why === 'checkmate', 'Fool\'s mate is checkmate, Black wins');
  const stale = status(fromFEN('k7/2Q5/1K6/8/8/8/8/8 b - - 0 1'));
  check(stale.over && stale.winner === 0 && stale.why === 'stalemate', 'no move and not in check is stalemate');
  const r = fromFEN(START), seen = new Map([[key(r), 1]]);
  play(r, ['Nf3', 'Nf6', 'Ng1', 'Ng8'], seen);
  check(!status(r, seen).over, 'twice is not yet a repetition');
  play(r, ['Nf3', 'Nf6', 'Ng1', 'Ng8'], seen);
  check(status(r, seen).why === 'repetition', 'the same position a third time is a draw');
  check(status(fromFEN('4k3/8/8/8/8/8/R7/4K2r w - - 100 80')).why === 'fifty moves', '50 moves each without a capture or pawn move is a draw');
  check(status(fromFEN('4k3/8/8/8/8/8/R7/4K2r w - - 99 80')).why !== 'fifty moves', '49½ moves isn\'t yet');
  check(insufficient(fromFEN('8/8/8/4k3/8/8/8/4K2N w - - 0 1')) && insufficient(fromFEN('8/8/8/4k3/8/8/8/4K3 w - - 0 1')), 'king and knight against king can\'t mate');
  check(insufficient(fromFEN('5b2/8/8/4k3/8/8/8/2B1K3 w - - 0 1')) && !insufficient(fromFEN('4b3/8/8/4k3/8/8/8/2B1K3 w - - 0 1')), 'bishops on the same colour can\'t mate; on opposite colours they could');
  check(!insufficient(fromFEN('8/8/8/4k3/8/8/4P3/4K3 w - - 0 1')), 'a pawn can still promote');
  check(inCheck(fromFEN('4k3/8/8/8/8/8/4r3/4K3 w - - 0 1')) && parse('e4') === 0x44, 'check and square names');
}
// ── random games ──
{
  let a = 7; const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ends = {};
  for (let g = 0; g < 500 && fails.length < 15; g++) {
    const s = fromFEN(START), seen = new Map([[key(s), 1]]);
    let st = status(s, seen), plies = 0;
    while (!st.over && plies < 3000) {
      const ms = moves(s), m = ms[Math.floor(rnd() * ms.length)], me = s.turn;
      make(s, m); plies++;
      seen.set(key(s), (seen.get(key(s)) || 0) + 1);
      const kings = [...s.b].filter((v) => Math.abs(v) === K);
      if (!check(kings.length === 2 && kings[0] !== kings[1], `game ${g}: a king went missing`)) break;
      check(!inCheck(s, me), `game ${g}: a move left its own king in check`);
      st = status(s, seen);
    }
    if (check(st.over, `game ${g}: didn't end in 3,000 moves`)) ends[st.why] = (ends[st.why] || 0) + 1;
  }
  check(['checkmate', 'material', 'fifty moves'].every((w) => ends[w] > 0), `random games end every usual way (${JSON.stringify(ends)})`);
}
if (fails.length) { console.log(`✗ chess: ${fails.length} problem(s)`); for (const x of fails.slice(0, 15)) console.log(`    ${x}`); process.exit(1); }
console.log(`✓ chess — perft matches the published counts for six test positions (${nodes.toLocaleString('en-GB')} lines); notation, mate, stalemate and every draw rule hold; 500 random games end cleanly (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
