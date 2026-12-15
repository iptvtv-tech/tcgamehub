#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  ICE PATH CHECK — the TC Arcade Daily puzzle (assets/js/icepath.js).
//    node tools/check-icepath.mjs            three years of daily puzzles from Ice Path #1
//    node tools/check-icepath.mjs --days=N   N days
//  Proves:
//    • the rules: he slides until a rock or the edge, snow stops him, a crystal is picked up as he
//      passes, the door catches him only once he holds every crystal, a blocked move is no move
//    • every day has a puzzle, made from the date alone (a fresh copy of the code makes the same one),
//      with its par inside that weekday's range (easy Monday … hard Sunday)
//    • the par is real: the solver's route, played move by move, reaches the door in exactly par
//      moves, and no route is shorter (breadth-first search)
//    • nothing sits on a rock, the start isn't the door, the first move is possible, no two days
//      repeat, and every puzzle is made in well under a second
//  Exit code 1 on any failure.
// ─────────────────────────────────────────────────────────────
import { T, DIRS, WEEK, FIRST_DAY, puzzleFor, solve, slide, move, startState, numberFor, addDays, weekdayOf, shareText, starsFor, BOARD, OVER_PAR_S, boardMs, iceScore, clockText } from '../assets/js/icepath.js';

const DAYS = Number(process.argv.find((a) => a.startsWith('--days='))?.slice(7)) || 3 * 365 + 1;
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();

// ── 1. the rules, on a small hand-made lake ──
//   S . . # .
//   . ~ . . .
//   * . . . E
const lake = { w: 5, h: 3, grid: [0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0], start: { x: 0, y: 0 }, exit: { x: 4, y: 2 }, crystals: [{ x: 0, y: 2 }] };
{
  const s = { x: 0, y: 0, got: 0 };
  const r = slide(lake, s, 1);
  check(r && r.x === 2 && r.y === 0 && r.path.length === 2, 'sliding right should stop against the rock');
  check(slide(lake, s, 0) === null && slide(lake, s, 3) === null, 'a move into the edge should be no move');
  const down = slide(lake, s, 2);
  check(down && down.x === 0 && down.y === 2 && down.got === 1, 'sliding down should stop at the edge and pick up the crystal on the way');
  const snow = slide(lake, { x: 1, y: 0, got: 0 }, 2);
  check(snow && snow.x === 1 && snow.y === 1, 'snow should stop him where it lies');
  const sealed = slide(lake, { x: 0, y: 2, got: 0 }, 1);
  check(sealed && !sealed.won && sealed.x === 4, 'the door should stay shut (he slides past) without every crystal');
  const open = slide(lake, { x: 0, y: 2, got: 1 }, 1);
  check(open && open.won && open.x === 4 && open.y === 2, 'the door should catch him once he holds every crystal');
  const s2 = solve(lake);
  check(s2 && s2.par === 2 && s2.route.join() === '2,1', `the hand-made lake should be solved in 2 (down, right), got ${s2 && s2.route}`);
  let st = startState(lake);
  for (const d of s2.route) st = move(lake, st, d);
  check(st.won && st.moves === 2 && move(lake, st, 0) === null, 'a won state should take no more moves');
}

// ── 1b. the board score (the timed run): the time plus OVER_PAR_S a move over par, as a time score ──
{
  check(BOARD.id === 'ice-path' && OVER_PAR_S === 10, 'the board should be ice-path, with 10 s a move over par');
  check(boardMs(65000, 7, 7) === 65000 && boardMs(65000, 6, 7) === 65000 && boardMs(65000, 9, 7) === 85000, 'board time: par or under adds nothing, each move over adds 10 s');
  check(iceScore(65000, 7, 7) === 30000 - 65 * 10, 'the score should be the Classics time score: 30,000 less 10 a second');
  check(iceScore(10 * 3600 * 1000, 7, 7) === 1000, 'a very slow solve should still score 1,000');
  check(iceScore(30000, 9, 7) < iceScore(45000, 7, 7), 'a rushed route 2 over par (30 s + 20 s) should lose to a clean one at 45 s');
  check(iceScore(30000, 8, 7) > iceScore(45000, 7, 7), 'one move over par at 30 s (40 s) should still beat a clean 45 s');
  // the leaderboard turns the score back into the board time (leaderboard.js secondsOf)
  check((30000 - iceScore(83500, 9, 7)) / 10 === 103, 'the leaderboard should read the board time back from the score');
  check(clockText(0) === '0:00' && clockText(83999) === '1:23' && clockText(3723000) === '1:02:03', 'clockText formats m:ss and h:mm:ss');
  const pz = { number: 3, day: 'Monday', par: 2 };
  const t = shareText(pz, [2, 1], { host: 'tcarcade.com', ms: 83000 });
  check(t.includes('2 moves · ⏱ 1:23 · par 2 ★★★') && !shareText(pz, [2, 1]).includes('⏱'), `the share text should carry the time only when given: ${t}`);
  // the server check (supabase/daily.sql): score ≤ 10,000 a second + 5,000, and a save needs 3 s or more
  for (let s = 3; s <= 600; s++) check(iceScore(s * 1000, 3, 3) <= 10000 * s + 5000, `a ${s} s solve would be rejected by the server`);
}

// ── 2. every day's puzzle ──
const fresh = await import(`../assets/js/icepath.js?fresh=${Date.now()}`);   // a second copy: the same date must give the same puzzle
const seen = new Map(), perDay = Object.fromEntries(WEEK.map((w) => [w.day, { n: 0, par: {}, tries: 0, ms: 0 }]));
let worstMs = 0, worstKey = '';
for (let i = 0; i < DAYS && fails.length < 25; i++) {
  const key = addDays(FIRST_DAY, i), cfg = weekdayOf(key);
  const a = Date.now(), pz = puzzleFor(key), ms = Date.now() - a;
  if (ms > worstMs) { worstMs = ms; worstKey = key; }
  const tag = `#${pz.number} ${key} (${pz.day})`;
  check(pz.number === i + 1 && numberFor(key) === i + 1, `${tag}: wrong puzzle number`);
  check(pz.day === cfg.day && pz.w === cfg.w && pz.h === cfg.h && pz.crystals.length === cfg.crystals, `${tag}: not ${cfg.day}'s settings`);
  check(pz.par >= cfg.par[0] && pz.par <= cfg.par[1], `${tag}: par ${pz.par} outside ${cfg.par.join('–')}`);
  const again = fresh.puzzleFor(key);
  check(JSON.stringify(again.grid) === JSON.stringify(pz.grid) && again.start.x === pz.start.x && again.start.y === pz.start.y && again.exit.x === pz.exit.x && again.exit.y === pz.exit.y && JSON.stringify(again.crystals) === JSON.stringify(pz.crystals), `${tag}: a fresh copy made a different puzzle`);
  const s = solve(pz);
  check(s && s.par === pz.par, `${tag}: the solver now says par ${s && s.par}, not ${pz.par}`);
  let st = startState(pz);
  for (const d of pz.route) { st = move(pz, st, d) || st; }
  check(st.won && st.moves === pz.par, `${tag}: the route doesn't reach the door in ${pz.par} moves`);
  const cells = [pz.start, pz.exit, ...pz.crystals];
  check(cells.every((c) => pz.grid[c.y * pz.w + c.x] !== T.ROCK), `${tag}: something sits on a rock`);
  check(new Set(cells.map((c) => `${c.x},${c.y}`)).size === cells.length, `${tag}: two things share a cell`);
  check([0, 1, 2, 3].some((d) => slide(pz, { ...pz.start, got: 0 }, d)), `${tag}: no first move`);
  const sig = `${pz.w}x${pz.h}:${pz.grid.join('')}:${cells.map((c) => `${c.x},${c.y}`).join(';')}`;
  check(!seen.has(sig), `${tag}: same puzzle as ${seen.get(sig)}`);
  seen.set(sig, key);
  check(ms < 1000, `${tag}: took ${ms} ms to make`);
  const share = shareText(pz, pz.route, { host: 'tcarcade.com' });
  check(share.includes(`Ice Path #${pz.number}`) && share.includes(`par ${pz.par}`) && [...share.matchAll(/⬆️|➡️|⬇️|⬅️/g)].length === pz.par && starsFor(pz.par, pz.par) === 3, `${tag}: the share text is wrong`);
  const d = perDay[pz.day]; d.n++; d.par[pz.par] = (d.par[pz.par] || 0) + 1; d.tries += pz.tries; d.ms += ms;
}

if (fails.length) {
  console.log(`✗ ice path: ${fails.length} problem(s)`);
  for (const f of fails.slice(0, 15)) console.log(`    ${f}`);
  process.exit(1);
}
console.log(`✓ ice path — ${DAYS} daily puzzles from ${FIRST_DAY} (to ${addDays(FIRST_DAY, DAYS - 1)}): each solvable in exactly its par, same from the date alone, no repeats; slowest ${worstMs} ms (${worstKey}) (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
for (const [day, d] of Object.entries(perDay)) console.log(`    ${day.padEnd(9)} par ${Object.entries(d.par).map(([p, n]) => `${p}×${n}`).join(' ')}  · ${(d.tries / d.n).toFixed(0)} boards tried on average`);
void DIRS;
