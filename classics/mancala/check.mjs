#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  MANCALA RULES CHECK — node classics/mancala/check.mjs
//    1 · the start: 3, 4 or 6 seeds in each of the twelve pits, empty stores, side 0 to move; seeds are never
//        made or lost (every position in random games holds 12 × seeds)
//    2 · sowing: one seed a pit, counter-clockwise, through your own store, never into the other store
//        (a big pit that goes all the way round skips it and refills the pit it came from)
//    3 · last seed in your store: the same side goes again; anywhere else: the turn passes
//    4 · last seed in your own empty pit with seeds across: both go to your store; across empty: no capture;
//        on the other side: no capture
//    5 · one row empty: the other row goes to its own store, the game ends, and the bigger store wins
//    6 · only your own non-empty pits can be sown
// ─────────────────────────────────────────────────────────────
import { start, moves, play, result, clone, SEEDS, STORE, enc } from './rules.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const total = (s) => s.pits.reduce((a, b) => a + b, 0);
const set = (pits, turn = 0) => ({ pits, turn, plies: 0, over: false, seeds: 4 });

// 1
for (const k of SEEDS) {
  const s = start({ seeds: k });
  check(s.pits.filter((x, i) => i !== 6 && i !== 13).every((x) => x === k) && !s.pits[6] && !s.pits[13] && s.turn === 0, `${k} seeds: the start`);
  check(moves(s).map(enc).join() === '0,1,2,3,4,5', `${k} seeds: side 0 can sow from its six pits`);
}
check(start({ seeds: 9 }).seeds === 4 && start().seeds === 4, 'an unknown seed count starts with 4');
// 2 + 3
{
  const s = start();
  const info = play(s, { pit: 2 });   // 3,4,5,store
  check(info.path.join() === '3,4,5,6' && info.again && s.turn === 0, 'four seeds from pit 2 end in the store: go again');
  const i2 = play(s, { pit: 5 });     // 5 seeds: 6, 7,8,9,10
  check(i2.path.join() === '6,7,8,9,10' && !i2.again && s.turn === 1, 'sowing passes the store into the other row, the turn passes');
  // side 1 sows past side 0's store
  const t = set([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 3, 0], 1);
  const i3 = play(t, { pit: 12 });
  check(i3.path.join() === '13,0,1' && t.pits[6] === 0 && t.turn === 0, "side 1 sows into its store then side 0's row");
  const u = set([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 9, 0], 1);   // 12 → 13,0,1,2,3,4,5,(skip 6),7,8
  const i4 = play(u, { pit: 12 });
  check(!i4.path.includes(6) && i4.path.length === 9 && u.pits[6] === 0, "the other store is skipped");
  const v = set([13, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0], 0);   // 13 seeds go all the way round, back into pit 0
  const i5 = play(v, { pit: 0 });
  check(!i5.path.includes(13) && i5.path[i5.path.length - 1] === 0 && i5.captured === 2, `13 seeds round the board land back in the emptied pit 0 and capture (${i5.path.join()}, captured ${i5.captured})`);
}
// 4
{
  const s = set([1, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 3, 0, 0]);    // pit 0 → 1 (empty); across is 11 (3 seeds)
  const info = play(s, { pit: 0 });
  check(info.captured === 4 && s.pits[6] === 4 && !s.pits[1] && !s.pits[11] && s.turn === 1, 'capture across: both pits to the store');
  const e = set([1, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 0, 0, 0]);    // across is empty
  check(play(e, { pit: 0 }).captured === 0 && e.pits[1] === 1, 'no capture when the pit across is empty');
  const o = set([0, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 0, 0, 0]);    // 5 → 6, 7: ends on side 1's pit 7 (had 1 → 2)
  check(play(o, { pit: 5 }).captured === 0, "no capture on the other side's row");
  const f = set([0, 0, 0, 1, 1, 2, 0, 3, 3, 0, 0, 0, 0, 0]);    // 3 → 4 (had 1): not empty, no capture
  check(play(f, { pit: 3 }).captured === 0 && f.pits[4] === 2, 'no capture in a pit that was not empty');
}
// 5
{
  const s = set([0, 0, 0, 0, 0, 1, 10, 2, 0, 3, 0, 0, 0, 5]);   // side 0's last seed goes to the store: its row is empty
  const info = play(s, { pit: 5 });
  check(s.over && info.sweep && info.sweep[1] === 5 && s.pits[13] === 10 && s.pits[6] === 11 && !info.again, `one row empty: the other row is swept (${s.pits})`);
  check(result(s) === 'win0', 'the bigger store wins');
  check(moves(s).length === 0, 'no moves once over');
  const dd = set([0, 0, 0, 0, 0, 1, 8, 1, 0, 0, 0, 0, 0, 9 - 1], 0);
  play(dd, { pit: 5 });
  check(result(dd) === 'draw', `9–9 is a draw (${dd.pits[6]}–${dd.pits[13]})`);
}
// 6
{
  const s = start();
  for (const bad of [6, 7, 13, 12]) { let threw = false; try { play(clone(s), { pit: bad }); } catch { threw = true; } check(threw, `side 0 can't sow pit ${bad}`); }
  const e = set([0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0]);
  check(!moves(e).some((m) => m.pit === 0), 'an empty pit is not a move');
}
// 1 again: random games never make or lose seeds, and always end
let games = 0, plies = 0;
let a = 5;
const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
for (const k of SEEDS) for (let g = 0; g < 200; g++) {
  const s = start({ seeds: k });
  let n = 0;
  while (!result(s) && n < 1000) {
    const l = moves(s); const before = s.turn;
    const info = play(s, l[Math.floor(rnd() * l.length)]);
    if (!check(total(s) === 12 * k, `${k} seeds, game ${g}: ${total(s)} seeds on the board`)) break;
    if (!s.over) check((info.again ? before : 1 - before) === s.turn, `${k} seeds, game ${g}: wrong side to move`);
    n++;
  }
  check(result(s), `${k} seeds, game ${g}: no end after ${n} sowings`);
  games++; plies += n;
}

if (fails.length) { console.error(`✗ mancala rules: ${fails.length} problem(s)\n  ${fails.slice(0, 20).join('\n  ')}`); process.exit(1); }
console.log(`✓ mancala rules: start, sowing past the other store, extra turns, captures, the sweep at the end; ${games} random games (${plies} sowings) keep every seed and end`);
