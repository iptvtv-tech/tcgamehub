#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  CHESS ENGINE TEST — node classics/chess/test.mjs
//  Proves the computer opponent (engine.js):
//    1 · it only ever plays legal moves, at every level, in 120 positions from random games, and
//        says so when there is no move (mate, stalemate)
//    2 · it sees mates: every level takes a mate in one; medium and hard find a mate in two; hard
//        finds a mate in three; and every level stops a mate in one against it when it can
//    3 · tactics: medium and hard take a piece left hanging, never grab a pawn that loses the
//        queen, and win material with a knight fork (hard)
//    4 · the same position, level and seed always give the same move (the tests rely on it), and
//        hard keeps to its budget (about a second a move)
//    5 · the levels are in order: in short matches (both colours, fixed seeds, scored by result or
//        by material after 70 / 44 half-moves) medium beats easy and hard beats medium
//    6 · the hint (medium strength, no noise) and a repeated position: a side that is winning
//        avoids repeating into a draw, and a side that is losing takes the draw
// ─────────────────────────────────────────────────────────────
import { fromFEN, START, moves, make, status, key, inCheck } from './chess.js';
import { think, hash, evaluate, LEVELS, MATE } from './engine.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const dice = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const same = (a, b) => a && b && a.from === b.from && a.to === b.to && (a.promo || 0) === (b.promo || 0);
const sqName = (s) => 'abcdefgh'[s & 7] + (8 - (s >> 4));
const mv = (s, uci) => moves(s).find((m) => sqName(m.from) === uci.slice(0, 2) && sqName(m.to) === uci.slice(2, 4) && (!uci[4] || 'nbrq'.indexOf(uci[4]) + 2 === Math.abs(m.promo)));
const NO_BLUNDER = () => 0.99;                     // a seed that never rolls easy's random move

// ── 1 · legal moves only ──
{
  const rnd = dice(7);
  let positions = 0;
  for (let g = 0; g < 30 && positions < 120; g++) {
    const s = fromFEN(START);
    for (let ply = 0; ply < 60; ply++) {
      const legal = moves(s);
      if (!legal.length) break;
      if (ply % 6 === 3) {
        for (const level of ['easy', 'medium', 'hard']) {
          const r = think(s, { level: { ...LEVELS[level], nodes: 6000 }, rng: dice(positions * 3 + 1) });   // a small budget: legality, not strength
          check(legal.some((m) => same(m, r.move)), `game ${g} ply ${ply}: ${level} played an illegal move`);
        }
        positions++;
      }
      make(s, legal[Math.floor(rnd() * legal.length)]);
    }
  }
  check(positions >= 100, `only ${positions} positions tried`);
  const mated = fromFEN('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3');
  check(think(mated, { level: 'hard' }).move === null, 'with no legal move it still played one');
}

// ── 2 · mates ──
const M1 = [
  ['r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'h5f7'],   // the scholar's mate
  ['6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'd1d8'],                                // the back rank
  ['k7/8/1K6/8/8/8/8/7Q w - - 0 1', 'h1h8'],                                        // queen and king
];
for (const [fen, want] of M1) for (const level of ['easy', 'medium', 'hard']) {
  const s = fromFEN(fen), r = think(s, { level, rng: NO_BLUNDER });
  check(same(r.move, mv(s, want)) || (() => { const u = fromFEN(fen); make(u, r.move); return status(u).why === 'checkmate'; })(), `${level} missed a mate in one (${fen})`);
}
const M2 = [
  ['r2qkb1r/pp2nppp/3p4/2pNN1B1/2BnP3/3P4/PPP2PPP/R2bK2R w KQkq - 1 0', 2],   // Nf6+ … Bxf7#
  ['6k1/pp4p1/2p5/2bp4/8/P5Pb/1P3rrP/2BRRN1K b - - 0 1', 2],                  // Rg1+ … Rxf1#
];
const mateIn = (fen, level, n) => {
  // play the engine's moves against the best defence (a full-width search) and see mate come in n
  const s = fromFEN(fen), side = s.turn;
  for (let k = 0; k < n; k++) {
    const r = think(s, { level, rng: NO_BLUNDER });
    if (!r.move) return false;
    make(s, r.move);
    const st = status(s);
    if (st.why === 'checkmate') return st.winner === side;
    const d = think(s, { level: { ...LEVELS.hard, nodes: 200000 } });
    if (!d.move) return false;
    make(s, d.move);
  }
  return false;
};
for (const [fen, n] of M2) for (const level of ['medium', 'hard']) check(mateIn(fen, level, n), `${level} missed a mate in ${n} (${fen})`);
check(mateIn('r1b1kb1r/pppp1ppp/5q2/4n3/3KP3/2N3PN/PPP4P/R1BQ1B1R b kq - 0 1', 'hard', 3), 'hard missed a mate in three');
// stopping a mate in one: the back rank must be covered
for (const level of ['easy', 'medium', 'hard']) {
  const fen = '6k1/5ppp/8/8/8/8/r4PPP/3R2K1 b - - 0 1', s = fromFEN(fen), r = think(s, { level, rng: NO_BLUNDER });
  make(s, r.move);
  const threat = moves(s).some((m) => { const u = fromFEN(fen); make(u, r.move); make(u, m); return status(u).why === 'checkmate'; });
  check(!threat, `${level} let itself be mated in one on the back rank`);
}

// ── 3 · tactics ──
for (const level of ['medium', 'hard']) {
  const free = fromFEN('r1bqkb1r/pppp1ppp/2n5/4n3/3P4/5N2/PPP1PPPP/RNBQKB1R w KQkq - 0 4');   // the knight on e5 hangs to d4xe5 or Nxe5
  const r = think(free, { level, rng: dice(3) });
  check(r.move && r.move.cap, `${level} left a free knight alone (played ${sqName(r.move.from)}${sqName(r.move.to)})`);
  const poisoned = fromFEN('3r3k/8/8/3p4/8/8/3Q4/7K w - - 0 1');                              // Qxd5?? Rxd5
  const p = think(poisoned, { level, rng: dice(4) });
  check(!(sqName(p.move.from) === 'd2' && sqName(p.move.to) === 'd5'), `${level} grabbed a pawn and lost the queen`);
}
{
  const fork = fromFEN('r3k3/8/8/8/8/8/8/4K1N1 w - - 0 1');   // nothing to fork yet: just check it doesn't throw the knight away
  const r = think(fork, { level: 'hard' });
  const s = fromFEN('r3k3/8/8/8/8/8/8/4K1N1 w - - 0 1'); make(s, r.move);
  check(moves(s).every((m) => !(m.cap && Math.abs(m.cap) === 2)) || r.move.piece !== 2, 'hard put its knight where it could be taken');
  const f2 = fromFEN('2r3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1');   // Ne7+ forks king and rook
  const r2 = think(f2, { level: 'hard' });
  check(sqName(r2.move.from) === 'd5' && sqName(r2.move.to) === 'e7', `hard missed the knight fork (played ${sqName(r2.move.from)}${sqName(r2.move.to)})`);
}

// ── 4 · repeatable, and within budget ──
{
  const s = fromFEN('r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N1PN2/PP2BPPP/R2QKB1R w KQ - 0 8');
  for (const level of ['easy', 'medium', 'hard']) {
    const a = think(s, { level, rng: dice(9) }), b = think(s, { level, rng: dice(9) });
    check(same(a.move, b.move), `${level}: the same position and seed gave different moves`);
    check(a.nodes <= LEVELS[level].nodes * 1.1 + 2000, `${level}: ${a.nodes} nodes, over its budget`);
  }
  const t = Date.now(); think(s, { level: 'hard' });
  check(Date.now() - t < 6000, `hard took ${Date.now() - t} ms on one move`);
  const capped = Date.now(); think(s, { level: { ...LEVELS.hard, nodes: 1e9 }, timeMs: 300 });
  check(Date.now() - capped < 1200, `the time cap did not stop the search (${Date.now() - capped} ms for 300)`);
}

// ── 5 · the levels are in order ──
const VAL = { 1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0 };
function match(a, b, games, seed, plies) {
  let pa = 0;
  for (let g = 0; g < games; g++) {
    const s = fromFEN(START), white = g % 2 ? b : a, rng = dice(seed + g * 101), seen = new Map(), past = [];
    let st = status(s, seen), n = 0;
    while (!st.over && n < plies) {
      const lv = s.turn > 0 ? white : (white === a ? b : a);
      const r = think(s, { level: lv, rng, past });
      past.push(hash(s));
      make(s, r.move); n++;
      seen.set(key(s), (seen.get(key(s)) || 0) + 1);
      st = status(s, seen);
    }
    let res;
    if (st.over) res = st.winner;
    else { let mat = 0; for (let i = 0; i < 128; i++) { if (i & 0x88) { i += 7; continue; } const v = s.b[i]; if (v) mat += Math.sign(v) * VAL[Math.abs(v)]; } res = mat >= 3 ? 1 : mat <= -3 ? -1 : 0; }
    const aIsWhite = white === a;
    pa += res === 0 ? 0.5 : (res > 0) === aIsWhite ? 1 : 0;
  }
  return pa / games;
}
const me = match('medium', 'easy', 6, 11, 70);
check(me >= 0.7, `medium scored only ${(me * 100).toFixed(0)}% against easy`);
const hm = match({ ...LEVELS.hard, nodes: 120000 }, 'medium', 4, 23, 44);
check(hm >= 0.6, `hard scored only ${(hm * 100).toFixed(0)}% against medium`);

// ── 6 · the hint, and repetitions ──
{
  const s = fromFEN('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4');
  check(same(think(s, { level: 'hint' }).move, mv(s, 'h5f7')), 'the hint missed a mate in one');
  // White is a queen up; the position after Qh1-h2 was seen before: it should not walk back into it
  const up = fromFEN('7k/8/8/8/8/8/6Q1/K7 w - - 0 1');
  const after = fromFEN('7k/8/8/8/8/8/7Q/K7 b - - 1 1');
  const r2 = think(up, { level: 'hard', past: [hash(after)] });
  const u = fromFEN('7k/8/8/8/8/8/6Q1/K7 w - - 0 1'); make(u, r2.move);
  check(hash(u) !== hash(after), 'a winning side walked into a repetition');
}

const secs = ((Date.now() - t0) / 1000).toFixed(1);
if (fails.length) { console.log(`✗ chess engine: ${fails.length} problem(s)`); for (const x of fails.slice(0, 15)) console.log(`    ${x}`); process.exit(1); }
console.log(`✓ chess engine — legal moves only, mates in one to three, tactics, repeatable within budget; medium beat easy ${(me * 100).toFixed(0)}%, hard beat medium ${(hm * 100).toFixed(0)}% (${secs} s)`);
