#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  SIX-RED SNOOKER TEST — node classics/six-red/test.mjs  (the rules are Snooker's: classics/snooker/test.mjs)
//    1 · the set-up: six reds in a triangle behind the pink, the colours on their spots; 75 on the table
//    2 · the last of six reds, then the colours in order; the frame ends on the black
//    3 · the computer: its shots are always allowed, Hard beats Easy, every frame ends
// ─────────────────────────────────────────────────────────────
import { ball, SNOOKER } from '../../assets/js/pool/physics.js';
import * as S from '../../assets/js/pool/snooker.js';
import { plan } from '../../assets/js/pool/ai.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const { R, SPOTS } = SNOOKER;
const dice = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ── 1 · the set-up ──
for (let seed = 1; seed < 20; seed++) {
  const g = S.newGame('snooker6', seed, 0), reds = g.balls.filter((b) => S.isRed(b.n));
  check(reds.length === 6 && g.balls.length === 13, `seed ${seed}: ${reds.length} reds, ${g.balls.length} balls`);
  check(reds.every((b) => b.x > SPOTS.pink.x + 2 * R - 1 && b.x < SPOTS.black.x - 2 * R), `seed ${seed}: a red is out of place`);
  check(S.remaining(g) === 75 && S.targets(g).length === 6, `seed ${seed}: ${S.remaining(g)} on the table`);
}
console.log('  1 · six reds behind the pink, 75 on the table');

// ── 2 · the last red, then the colours ──
{
  const lineUp = (g, n, pocket, back = 300) => { const t = g.balls.find((b) => b.n === n), q = SNOOKER.POCKET_AIM[pocket]; let ex = q.x - t.x, ey = q.y - t.y; const d = Math.sqrt(ex * ex + ey * ey); ex /= d; ey /= d; const c = g.balls.find((b) => b.n === 0); c.x = t.x - ex * back; c.y = t.y - ey * back; return { dx: Math.round(ex * 10000), dy: Math.round(ey * 10000), power: 30, top: -2 }; };
  const g0 = S.newGame('snooker6', 1, 0);
  const g = { ...g0, isBreak: false, inHand: null, balls: [ball(0, 0, 0), ball(4, 400, 1500), ...S.COLOURS.map((c) => ball(c, S.spotOf(c).x, S.spotOf(c).y))] };
  let r = S.playShot(g, lineUp(g, 4, 3));
  check(r.report.points === 1 && r.next.on === 'colour' && S.redsLeft(r.next) === 0 && S.remaining(r.next) === 34, `the last red: on ${r.next.on}, ${S.remaining(r.next)} left`);
}
console.log('  2 · the last red, then the colours');

// ── 3 · the computer ──
{
  let wins = 0, shots = 0;
  const frames = 3;
  for (let f = 0; f < frames; f++) {
    let g = S.newGame('snooker6', 300 + f, f % 2);
    const rnd = dice(900 + f), hard = f % 2;
    while (!g.over && g.shots < 400) {
      const s = plan(g, g.turn === hard ? 'hard' : 'easy', rnd);
      if (!check(S.validShot(g, s), `frame ${f}: the computer's shot is not allowed`)) break;
      g = S.playShot(g, s).next;
    }
    check(!!g.over && g.score[g.over.winner] >= g.score[1 - g.over.winner], `frame ${f} did not end properly (${g.shots} shots, ${g.score})`);
    check(Math.max(...g.best) <= 75, `frame ${f}: a break of ${Math.max(...g.best)} is more than the maximum`);
    shots += g.shots; if (g.over?.winner === hard) wins++;
  }
  check(wins >= 2, `Hard beat Easy only ${wins} of ${frames}`);
  console.log(`  3 · Hard v Easy ${wins}–${frames - wins}, ${Math.round(shots / frames)} shots a frame`);
}

console.log(fails.length ? `✗ six-red: ${fails.length} problem(s)\n${fails.slice(0, 20).map((f) => `    ${f}`).join('\n')}` : `✓ six-red: all good (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(fails.length ? 1 : 0);
