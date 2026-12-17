#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  9-BALL TEST — node classics/9-ball/test.mjs  (the table and shots are tested in classics/8-ball/test.mjs)
//    1 · the rack: the 1 at the front, the 9 in the middle, the same rack for the same seed
//    2 · the rules: the lowest ball first or it's a foul; any pot keeps the table; the 9 wins on a legal
//        shot, also off another ball and on the break; the 9 on a foul comes back; three fouls lose
//    3 · the computer: its shots are always allowed, Hard beats Easy, and every game ends
// ─────────────────────────────────────────────────────────────
import { ball, POOL, FOOT } from '../../assets/js/pool/physics.js';
import { newGame, playShot, validShot, targets } from '../../assets/js/pool/rules.js';
import { plan } from '../../assets/js/pool/ai.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const { R } = POOL;
const dice = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ── 1 · the rack ──
{
  for (let seed = 1; seed < 50; seed++) {
    const g = newGame('9ball', seed, 0), obj = g.balls.filter((b) => b.n > 0);
    const front = obj.reduce((a, b) => (b.x < a.x ? b : a)), nine = g.balls.find((b) => b.n === 9);
    check(obj.length === 9 && front.n === 1, `seed ${seed}: the 1 is not at the front`);
    check(Math.abs(nine.y - POOL.H / 2) < 1 && Math.abs(nine.x - (FOOT.x + 2 * (2 * R + 1.2) * 0.866)) < 2, `seed ${seed}: the 9 is not in the middle`);
    check(JSON.stringify(newGame('9ball', seed, 0).balls) === JSON.stringify(g.balls), `seed ${seed}: the rack changed`);
  }
  console.log('  1 · the 1 at the front, the 9 in the middle, the same rack every time');
}

// ── 2 · the rules ──
const table = (balls, extra = {}) => ({ ...newGame('9ball', 1, 0), balls: balls.map(([n, x, y]) => ball(n, x, y)), isBreak: false, inHand: null, ...extra });
const toward = (g, n, p = 45) => { const c = g.balls.find((b) => b.n === 0), t = g.balls.find((b) => b.n === n); const dx = t.x - c.x, dy = t.y - c.y, d = Math.sqrt(dx * dx + dy * dy); return { dx: Math.round(dx / d * 10000), dy: Math.round(dy / d * 10000), power: p }; };
const lineUp = (g, n, pocket, back = 400) => { const t = g.balls.find((b) => b.n === n), q = POOL.POCKET_AIM[pocket]; let ex = q.x - t.x, ey = q.y - t.y; const d = Math.sqrt(ex * ex + ey * ey); ex /= d; ey /= d; const c = g.balls.find((b) => b.n === 0); c.x = t.x - ex * back; c.y = t.y - ey * back; return { dx: Math.round(ex * 10000), dy: Math.round(ey * 10000), power: 45 }; };
{
  let g = table([[0, 1000, 560], [3, 1400, 560], [2, 600, 300], [9, 900, 900]]);
  check(targets(g)[0] === 2, 'the lowest ball is not the one to hit');
  let r = playShot(g, toward(g, 3));
  check(r.report.foul === 'wrong' && r.next.turn === 1 && r.next.inHand === 'anywhere' && r.next.fouls[0] === 1, 'hitting a higher ball first was not a foul');
  // a legal pot keeps the table and clears the foul count
  g = table([[0, 1500, 600], [2, 1900, 860], [5, 600, 300], [9, 900, 900]], { fouls: [2, 0] });
  r = playShot(g, lineUp(g, 2, 5));
  check(r.report.potted.includes(2) && r.next.turn === 0 && r.next.fouls[0] === 0, 'a legal pot did not keep the table');
  // the 9 straight in on a legal shot (it's the lowest) wins
  g = table([[0, 1500, 600], [9, 1900, 860]]);
  r = playShot(g, lineUp(g, 9, 5));
  check(r.next.over?.winner === 0 && r.next.over.why === 'nine', 'the 9 on a legal shot did not win');
  // the 9 off the lowest ball (a combination) wins
  g = table([[0, 1250, 420], [4, 1660, 679], [9, 1900, 860], [6, 600, 300]]);   // the 4 lined up behind the 9 on the corner pocket
  { const c = g.balls[0], o = g.balls[1], e = g.balls[2]; let ex = e.x - o.x, ey = e.y - o.y; const d = Math.sqrt(ex * ex + ey * ey); ex /= d; ey /= d; const gx = o.x - ex * 2 * R, gy = o.y - ey * 2 * R; let ux = gx - c.x, uy = gy - c.y; const l = Math.sqrt(ux * ux + uy * uy);
    r = playShot(g, { dx: Math.round(ux / l * 10000), dy: Math.round(uy / l * 10000), power: 75 }); }
  if (check(r.report.potted.includes(9), 'the combination did not pot the 9')) check(r.next.over?.winner === 0 && r.next.over.why === 'combo', 'the 9 off the lowest ball did not win');
  // the 9 potted on a foul comes back to the spot, ball in hand to the other player
  g = table([[0, 1500, 600], [9, 1900, 860], [2, 300, 300]]);
  r = playShot(g, lineUp(g, 9, 5));
  check(r.report.foul === 'wrong' && !r.next.over && r.next.balls.find((b) => b.n === 9).on && r.next.turn === 1, 'the 9 potted on a foul did not come back');
  // three fouls in a row lose
  g = table([[0, 300, 300], [2, 1400, 560], [9, 600, 900]], { fouls: [2, 0] });
  r = playShot(g, { dx: -7071, dy: -7071, power: 40 });
  check(r.report.foul === 'scratch' && r.next.over?.winner === 1 && r.next.over.why === 'three fouls', 'a third foul in a row did not lose');
  // the 9 on the break wins (find a seed where it drops)
  let snaps = 0, breaks = 0;
  for (let seed = 1; seed < 300; seed++) {
    const b0 = newGame('9ball', seed, 0);
    const br = playShot(b0, { dx: 10000, dy: (seed * 29) % 300 - 150, power: 100, place: { x: 440, y: 560 } });
    breaks++;
    if (br.report.potted.includes(9) && !br.report.foul) { snaps++; check(br.next.over?.why === 'snap' && br.next.over.winner === 0, 'the 9 on the break did not win'); }
  }
  check(snaps < breaks * 0.15, `the 9 went down on ${snaps} of ${breaks} breaks: too easy`);
  console.log(`  2 · lowest ball first, pots keep the table, the 9 wins (straight, combination, on ${snaps} of ${breaks} breaks), comes back on a foul; three fouls lose`);
}

// ── 3 · the computer ──
{
  const wins = [0, 0]; let shots = 0, n = 6;
  for (let k = 0; k < n; k++) {
    let g = newGame('9ball', 700 + k, k % 2), i = 0;
    const rnd = dice(40 + k);
    while (!g.over && i < 400) {
      const s = plan(g, g.turn === 0 ? 'hard' : 'easy', rnd);
      if (!check(validShot(g, s), `game ${k}: the computer played a shot the rules don't allow`)) break;
      g = playShot(g, s).next; i++;
    }
    shots += i;
    if (check(!!g.over, `game ${k}: no end after ${i} shots`)) wins[g.over.winner]++;
  }
  check(wins[0] >= 4, `Hard won only ${wins[0]} of ${n} against Easy`);
  console.log(`  3 · Hard v Easy ${wins[0]}–${wins[1]} (${(shots / n).toFixed(0)} shots a game)`);
}

console.log(fails.length ? `\n✗ ${fails.length} problem(s):\n  ${fails.slice(0, 20).join('\n  ')}` : `\n✓ 9-ball: all good (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(fails.length ? 1 : 0);
