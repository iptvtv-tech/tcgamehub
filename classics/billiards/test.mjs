#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  ENGLISH BILLIARDS TEST — node classics/billiards/test.mjs  (the physics is tested in classics/8-ball/test.mjs)
//    1 · the start: the red on the billiard spot, the breaker's ball in the D, the other ball off the table
//    2 · the scores: red pot 3, in-off the red 3, the other ball potted 2, cannon 2, added together; a miss
//        gives 2 away; the red comes back; the other ball potted stays off until its owner plays from the D;
//        the turn passes with the cue balls swapping numbers but keeping their colours; first to 100 wins
//    3 · the computer: its shots are always allowed, Hard beats Easy, every game ends
// ─────────────────────────────────────────────────────────────
import { ball, SNOOKER } from '../../assets/js/pool/physics.js';
import * as B from '../../assets/js/pool/billiards.js';
import { plan } from '../../assets/js/pool/ai.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const { SPOTS, HEAD_X, H } = SNOOKER;
const dice = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ── 1 · the start ──
{
  for (const breaker of [0, 1]) {
    const g = B.newGame('billiards', 1, breaker), [cue, red, other] = [0, 1, 2].map((n) => g.balls.find((b) => b.n === n));
    check(red.x === SPOTS.black.x && red.y === SPOTS.black.y && red.c === 'red', 'the red is not on the billiard spot');
    check(cue.on && cue.c === B.colourOf(breaker) && B.canPlace(g, cue.x, cue.y) && g.inHand === 'd', `breaker ${breaker}: their ball is not in the D`);
    check(!other.on && other.c === B.colourOf(1 - breaker), `breaker ${breaker}: the other ball is on the table`);
  }
  console.log('  1 · the red on its spot, the first ball in the D, the other off');
}

// ── 2 · the scores ──
const table = (balls, extra = {}) => ({ ...B.newGame('billiards', 1, 0), balls: balls.map(([n, c, x, y, on = true]) => ({ ...ball(n, x, y), c, on })), isBreak: false, inHand: null, ...extra });
const lineUp = (g, n, pocket, back = 300, p = 30) => { const t = g.balls.find((b) => b.n === n), q = SNOOKER.POCKET_AIM[pocket]; let ex = q.x - t.x, ey = q.y - t.y; const d = Math.sqrt(ex * ex + ey * ey); ex /= d; ey /= d; const c = g.balls.find((b) => b.n === 0); c.x = t.x - ex * back; c.y = t.y - ey * back; return { dx: Math.round(ex * 10000), dy: Math.round(ey * 10000), power: p, top: -2 }; };
{
  // the red potted: 3, back on its spot, play on
  let g = table([[0, 'white', 0, 0], [1, 'red', 400, 300], [2, 'yellow', 2000, 1400]]);
  let r = B.playShot(g, lineUp(g, 1, 0));
  const red = r.next.balls.find((b) => b.n === 1);
  check(r.report.points === 3 && r.next.score[0] === 3 && r.next.turn === 0 && red.on && red.x === SPOTS.black.x, `the red pot: ${r.report.text} ${r.next.score}`);
  // the other ball potted: 2, it stays off; when its owner comes in they play from the D
  g = table([[0, 'white', 0, 0], [1, 'red', 2600, 1400], [2, 'yellow', 400, 300]]);
  r = B.playShot(g, lineUp(g, 2, 0));
  check(r.report.points === 2 && r.next.turn === 0 && !r.next.balls.find((b) => b.n === 2).on, `the yellow pot: ${r.report.text}`);
  // a miss: 2 away, the turn passes, the balls swap numbers but keep their colours, the yellow comes on in the D
  g = r.next; g.balls.find((b) => b.n === 0).x = 1500; g.balls.find((b) => b.n === 0).y = 300;
  r = B.playShot(g, { dx: 0, dy: -10000, power: 5 });
  const now = r.next, cueNow = now.balls.find((b) => b.n === 0), whiteNow = now.balls.find((b) => b.c === 'white');
  check(r.report.foul === 'miss' && now.score[1] === 2 && now.turn === 1, `a miss: ${r.report.text} ${now.score}`);
  check(cueNow.c === 'yellow' && cueNow.on && now.inHand === 'd' && B.canPlace(now, cueNow.x, cueNow.y) && whiteNow.n === 2, `after the turn passes: cue ${cueNow.c} ${now.inHand}, white is ${whiteNow.n}`);
  // a cannon: 2, and with the red pot 5
  g = table([[0, 'white', 1000, 600], [1, 'red', 1400, 600], [2, 'yellow', 1650, 760]]);
  // aim a half-ball hit on the red so the white goes on towards the yellow: search a few angles
  let cannon = null;
  for (let a = -8; a <= 8 && !cannon; a += 0.25) for (const power of [25, 40]) {
    if (cannon) break;
    const ang = a * Math.PI / 180, s = { dx: Math.round(Math.cos(ang) * 10000), dy: Math.round(Math.sin(ang) * 10000), power, top: 2 };
    const t = B.playShot(g, s);
    if (t.report.facts.cannon) cannon = t;
  }
  check(cannon && cannon.report.points >= 2 && cannon.next.turn === 0, 'no cannon found, or it did not score');
  // in-off the red: 3
  g = table([[0, 'white', 0, 0], [1, 'red', 260, 230], [2, 'yellow', 2600, 1400]]);
  let inoff = null;
  for (let a = 0; a < 360 && !inoff; a += 1) {
    const c = g.balls.find((b) => b.n === 0); c.x = 600; c.y = 700;
    const ang = a * Math.PI / 180, s = { dx: Math.round(Math.cos(ang) * 10000), dy: Math.round(Math.sin(ang) * 10000), power: 40, top: 4 };
    const t = B.playShot(g, s);
    if (t.report.facts.inoff && t.report.firstBall === 1) inoff = t;
  }
  check(inoff && inoff.report.points >= 3 && inoff.next.inHand === 'd' && inoff.next.turn === 0, `in-off the red: ${inoff?.report.text}`);
  // first to 100
  g = table([[0, 'white', 0, 0], [1, 'red', 400, 300], [2, 'yellow', 2000, 1400]], { score: [98, 40] });
  r = B.playShot(g, lineUp(g, 1, 0));
  check(r.next.over?.winner === 0 && r.next.over.why === 'target', `reaching 100 did not win: ${JSON.stringify(r.next.over)}`);
  console.log('  2 · pots, cannons, in-offs, misses, the balls swapping, 100 up');
}

// ── 3 · the computer ──
{
  let wins = 0, shots = 0;
  const games = 2;
  for (let f = 0; f < games; f++) {
    let g = B.newGame('billiards', 40 + f, f % 2);
    const rnd = dice(70 + f), hard = f % 2;
    while (!g.over && g.shots < 1200) {
      const s = plan(g, g.turn === hard ? 'hard' : 'easy', rnd);
      if (!check(B.validShot(g, s), `game ${f}: the computer's shot is not allowed`)) break;
      g = B.playShot(g, s).next;
      check(g.balls.filter((b) => b.c === 'white').length === 1 && g.balls.filter((b) => b.c === 'yellow').length === 1, `game ${f}: a cue ball lost its colour`);
    }
    check(!!g.over, `game ${f} never ended (${g.score})`);
    shots += g.shots; if (g.over?.winner === hard) wins++;
  }
  check(wins === games, `Hard beat Easy only ${wins} of ${games}`);
  console.log(`  3 · Hard v Easy ${wins}–${games - wins}, ${Math.round(shots / games)} shots a game`);
}

console.log(fails.length ? `✗ billiards: ${fails.length} problem(s)\n${fails.slice(0, 20).map((f) => `    ${f}`).join('\n')}` : `✓ billiards: all good (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(fails.length ? 1 : 0);
