#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  SOLITAIRE CHECK (Klondike) — node classics/solitaire/check.mjs
//  Proves: the rules (building down in alternating colours, Kings only into an empty pile, foundations
//  up by suit, turning 1 or 3, passing the waste back, turning up the card underneath), and that EVERY
//  deal in the bank (deals.js — the deals of the day and every free-play deal) can be won: the solver
//  wins it again and its moves replay as a real win under the rules. Also: no deal twice in a bank.
//  Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import { deal, clone, moves, play, solve, replay, won, toPile, toFound, rankOf } from './klondike.js';
import { DRAW1, DRAW3 } from './deals.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const C = (rank, suit) => suit * 13 + rank - 1;   // suit 0 ♠, 1 ♥, 2 ♦, 3 ♣

// ── the rules on a hand-made table ──
{
  const s = { draw: 1, tab: [[C(13, 0)], [C(12, 1)], [], [C(5, 2), C(9, 3)], [], [], []], down: [0, 0, 0, 1, 0, 0, 0], found: [0, 1, 0, 0], stock: [C(2, 1), C(1, 0)], waste: [], passes: 0 };
  check(toPile(s, C(12, 1), 0) && !toPile(s, C(12, 0), 0), 'a red Queen goes on a black King; a black one does not');
  check(toPile(s, C(13, 2), 2) && !toPile(s, C(12, 2), 2), 'only a King goes into an empty pile');
  check(toFound(s, C(2, 1)) && !toFound(s, C(3, 1)) && toFound(s, C(1, 0)), 'foundations build up by suit from the Ace');
  const a = clone(s); play(a, { kind: 'draw' });
  check(a.waste.join() === String(C(1, 0)) && a.stock.length === 1, 'drawing turns the top of the stock onto the waste');
  play(a, { kind: 'wf' });
  check(a.found[0] === 1, 'the Ace of spades goes up');
  play(a, { kind: 'draw' });
  check(a.stock.length === 0 && a.waste.length === 1, 'the last card of the stock turns over');
  play(a, { kind: 'draw' });
  check(a.stock.length === 1 && a.waste.length === 0 && a.passes === 1, 'an empty stock takes the waste back for another pass');
  const b = clone(s); play(b, { kind: 'tt', from: 1, to: 0, n: 1 });
  check(b.tab[0].length === 2 && b.tab[1].length === 0, 'a card moves from pile to pile');
  check(play(clone(s), { kind: 'tt', from: 3, to: 0, n: 2 }) === null, 'a face-down card can not be moved');
  const c = clone(s); c.tab[3] = [C(5, 2), C(9, 3)]; c.down[3] = 1; c.tab[6] = [C(10, 1)]; play(c, { kind: 'tt', from: 3, to: 6, n: 1 });
  check(c.down[3] === 0 && c.tab[3].length === 1, 'the card underneath turns face up');
  const d3 = { ...clone(s), draw: 3, stock: [C(4, 0), C(3, 0), C(2, 0), C(1, 3)] }; play(d3, { kind: 'draw' });
  check(d3.waste.length === 3 && d3.stock.length === 1 && d3.waste[2] === C(3, 0), 'draw 3 turns three cards, the last one on top');
  check(moves(deal(1, 1)).length > 0, 'a new deal has moves');
}
// ── every deal in the bank ──
let solved = 0, maxMs = 0;
for (const [draw, bank] of [[1, DRAW1], [3, DRAW3]]) {
  check(new Set(bank).size === bank.length, `draw ${draw}: a deal appears twice in the bank`);
  for (const seed of bank) {
    const d = deal(seed, draw), a = Date.now(), r = solve(d, { budget: 100000 });
    maxMs = Math.max(maxMs, Date.now() - a);
    if (!check(r.won, `draw ${draw} deal #${seed}: the solver could not win it`)) continue;
    try { check(won(replay(d, r.path).state), `draw ${draw} deal #${seed}: the winning moves don't replay as a win`); solved++; }
    catch (e) { check(false, `draw ${draw} deal #${seed}: ${e.message}`); }
    if (fails.length > 15) break;
  }
}
void rankOf;
if (fails.length) { console.log(`✗ solitaire: ${fails.length} problem(s)`); for (const f of fails.slice(0, 15)) console.log(`    ${f}`); process.exit(1); }
console.log(`✓ solitaire — the rules hold; all ${solved} banked deals (${DRAW1.length} draw-1, ${DRAW3.length} draw-3) won again and replayed as real wins; slowest ${maxMs} ms (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
