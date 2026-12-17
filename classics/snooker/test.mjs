#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
//  SNOOKER TEST — node classics/snooker/test.mjs  (the physics itself is tested in classics/8-ball/test.mjs)
//    1 · the set-up: 15 reds in a triangle behind the pink, the colours on their spots, the same every time;
//        the cue ball only in the D; balls on the big table settle, stay apart and on the cloth
//    2 · the rules: red then colour; colours come back while reds remain; the colours in order after;
//        fouls worth 4 or more, to the opponent; in-off gives ball in hand in the D; the black ends the
//        frame, a tie brings the re-spotted black; respotting when a spot is taken; conceding
//    3 · the computer: its shots are always allowed, Hard beats Easy, every frame ends, and a shot
//        replays the same from its text (online)
// ─────────────────────────────────────────────────────────────
import { ball, SNOOKER, Sim } from '../../assets/js/pool/physics.js';
import * as S from '../../assets/js/pool/snooker.js';
import { plan } from '../../assets/js/pool/ai.js';
import { words } from '../../assets/js/pool/hall-sound.js';

const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); return ok; };
const t0 = Date.now();
const { R, W, H, SPOTS, HEAD_X, D } = SNOOKER;
const dice = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ── 1 · the set-up ──
{
  for (let seed = 1; seed < 30; seed++) {
    const g = S.newGame('snooker', seed, 0), reds = g.balls.filter((b) => S.isRed(b.n));
    check(reds.length === 15 && g.balls.length === 22, `seed ${seed}: wrong number of balls`);
    check(reds.every((b) => b.x > SPOTS.pink.x + 2 * R && b.x < SPOTS.black.x - 2 * R), `seed ${seed}: a red is outside the space between pink and black`);
    for (const c of S.COLOURS) { const b = g.balls.find((x) => x.n === c), s = S.spotOf(c); check(b.x === s.x && b.y === s.y, `seed ${seed}: the ${S.nameOf(c)} is off its spot`); }
    check(JSON.stringify(S.newGame('snooker', seed, 0).balls) === JSON.stringify(g.balls), `seed ${seed}: the set-up changed`);
    for (let i = 0; i < g.balls.length; i++) for (let j = i + 1; j < g.balls.length; j++) { const a = g.balls[i], b = g.balls[j]; check((a.x - b.x) ** 2 + (a.y - b.y) ** 2 >= 4 * R * R, `seed ${seed}: balls ${a.n} and ${b.n} overlap`); }
  }
  check(S.newGame('snooker6', 1, 0).balls.filter((b) => S.isRed(b.n)).length === 6, 'Six-Red does not have six reds');
  const g = S.newGame('snooker', 1, 0);
  check(S.canPlace(g, HEAD_X - 100, H / 2 + 120) && S.canPlace(g, HEAD_X, H / 2 + 150), 'the cue ball cannot go in the D');
  check(!S.canPlace(g, HEAD_X + 5, H / 2 + 120) && !S.canPlace(g, HEAD_X - 200, H / 2 + D) && !S.canPlace(g, SPOTS.brown.x - 10, SPOTS.brown.y), 'the cue ball can go outside the D or on the brown');
  // the big table: random hard shots settle, balls stay on the cloth and apart
  const rnd = dice(7);
  let st = g, settled = 0;
  for (let k = 0; k < 120; k++) {
    if (st.over) st = S.newGame('snooker', k, 0);
    const a = rnd() * Math.PI * 2, shot = { dx: Math.round(Math.cos(a) * 10000), dy: Math.round(Math.sin(a) * 10000), power: 40 + Math.floor(rnd() * 61), top: Math.floor(rnd() * 11) - 5, side: Math.floor(rnd() * 11) - 5, place: st.inHand ? { x: HEAD_X - 100, y: H / 2 + 100 } : null };
    if (st.inHand && !S.canPlace(st, shot.place.x, shot.place.y)) shot.place = { x: HEAD_X - 150, y: H / 2 - 100 };
    const sim = new Sim(S.prepare(st, shot).balls, shot, SNOOKER).run();
    if (sim.t < 59999) settled++;
    for (const b of sim.balls) if (b.on) check(b.x >= R - 1 && b.x <= W - R + 1 && b.y >= R - 1 && b.y <= H - R + 1, `shot ${k}: ball ${b.n} off the cloth at ${b.x | 0},${b.y | 0}`);
    st = S.judge(S.prepare(st, shot), shot, sim).next;
  }
  check(settled === 120, `only ${settled} of 120 shots settled`);
  console.log('  1 · set-up, the D, and 120 hard shots on the big table');
}

// ── 2 · the rules ──
const table = (balls, extra = {}) => ({ ...S.newGame('snooker', 1, 0), balls: balls.map(([n, x, y]) => ball(n, x, y)), isBreak: false, inHand: null, ...extra });
const colours = () => S.COLOURS.map((c) => [c, S.spotOf(c).x, S.spotOf(c).y]);
/** A shot straight at ball n (power p). */
const toward = (g, n, p = 30) => { const c = g.balls.find((b) => b.n === 0), t = g.balls.find((b) => b.n === n); const dx = t.x - c.x, dy = t.y - c.y, d = Math.sqrt(dx * dx + dy * dy); return { dx: Math.round(dx / d * 10000), dy: Math.round(dy / d * 10000), power: p }; };
/** Put the cue ball straight behind ball n on the line to a pocket, and the shot that pots it. */
const lineUp = (g, n, pocket, back = 300, p = 30) => { const t = g.balls.find((b) => b.n === n), q = SNOOKER.POCKET_AIM[pocket]; let ex = q.x - t.x, ey = q.y - t.y; const d = Math.sqrt(ex * ex + ey * ey); ex /= d; ey /= d; const c = g.balls.find((b) => b.n === 0); c.x = t.x - ex * back; c.y = t.y - ey * back; return { dx: Math.round(ex * 10000), dy: Math.round(ey * 10000), power: p, top: -2 }; };
{
  // a red potted: one point, on a colour, same player
  let g = table([[0, 0, 0], [1, 400, 300], [2, 2000, 1200], ...colours()]);
  let r = S.playShot(g, lineUp(g, 1, 0));
  check(r.report.points === 1 && !r.report.foul && r.next.on === 'colour' && r.next.turn === 0 && r.next.score[0] === 1 && r.next.brk === 1, `potting a red: ${r.report.text} ${r.next.on} ${r.next.score}`);
  // then the black: seven, back on its spot, on a red again
  g = r.next; const bl = g.balls.find((b) => b.n === 21); Object.assign(bl, { x: W - 300, y: 250 });
  r = S.playShot(g, lineUp(g, 21, 2));
  const black = r.next.balls.find((b) => b.n === 21);
  check(r.report.points === 7 && r.next.score[0] === 8 && r.next.brk === 8 && r.next.on === 'red' && black.on && black.x === SPOTS.black.x, `potting the black after a red: ${r.report.text} ${r.next.score} on ${r.next.on}`);
  // hitting a colour when on a red: a foul worth the colour (at least 4), the other player's turn
  g = table([[0, 1500, 300], [1, 400, 1500], ...colours()]);
  Object.assign(g.balls.find((b) => b.n === 20), { x: 2000, y: 300 });
  r = S.playShot(g, toward(g, 20, 20));
  check(r.report.foul === 'wrong' && r.report.foulPts === 6 && r.next.score[1] === 6 && r.next.turn === 1 && !r.next.inHand, `pink first when on a red: ${r.report.foul} ${r.report.foulPts} ${r.next.score}`);
  // hitting nothing: four away
  g = table([[0, 1500, 900], [1, 400, 300], ...colours()]);
  r = S.playShot(g, { dx: 0, dy: 10000, power: 8 });
  check(r.report.foul === 'miss' && r.report.foulPts === 4 && r.next.score[1] === 4, `a miss: ${r.report.foul} ${r.report.foulPts}`);
  // the cue ball in off a red: a foul, ball in hand in the D, the red stays down
  g = table([[0, 0, 0], [1, 200, 200], [2, 1500, 1200], ...colours()]);
  { const t = g.balls.find((b) => b.n === 1), c = g.balls.find((b) => b.n === 0); c.x = t.x + 400; c.y = t.y + 400; }
  r = S.playShot(g, { ...toward(g, 1, 70), top: 8 });
  check(r.report.foul && r.next.turn === 1 && r.next.inHand === 'd' && r.next.score[1] >= 4, `in-off: ${r.report.foul} ${r.next.inHand} ${r.next.score}`);
  // a colour potted on a foul comes back
  g = table([[0, 0, 0], [1, 400, 1500], ...colours()], { on: 'red' });
  Object.assign(g.balls.find((b) => b.n === 19), { x: 300, y: 250 });
  r = S.playShot(g, lineUp(g, 19, 0));
  const blue = r.next.balls.find((b) => b.n === 19);
  check(r.report.foul && r.report.foulPts === 5 && blue.on && blue.x === SPOTS.blue.x && blue.y === SPOTS.blue.y, `blue potted when on a red: ${r.report.text}`);
  // respotting when the spot is taken: the highest free spot
  g = table([[0, 1000, 300], [1, 400, 300], ...colours()], { on: 'colour' });
  const pinkBall = g.balls.find((b) => b.n === 20); Object.assign(pinkBall, { x: 3300, y: 250 });
  g.balls.push(ball(2, SPOTS.pink.x, SPOTS.pink.y));   // a red sits on the pink's spot
  r = S.playShot(g, lineUp(g, 20, 2));
  const pk = r.next.balls.find((b) => b.n === 20);
  check(r.report.points === 6 && pk.on && pk.y === SPOTS.pink.y && pk.x > SPOTS.pink.x + 2 * R - 1, `every spot taken: the pink should go just behind its own (${pk.x | 0},${pk.y | 0})`);
  // the last red and its colour: then the colours in order
  g = table([[0, 0, 0], [1, 400, 300], ...colours()]);
  r = S.playShot(g, lineUp(g, 1, 0));
  g = r.next; Object.assign(g.balls.find((b) => b.n === 17), { x: 250, y: 1500 });
  r = S.playShot(g, lineUp(g, 17, 3));
  check(r.report.points === 3 && r.next.on === 16 && r.next.balls.find((b) => b.n === 17).on, `after the last red's colour: on ${r.next.on}`);
  // in order: the yellow stays down; hitting the green first is a foul worth 4 (no: green is 3, so 4)
  g = { ...r.next }; Object.assign(g.balls.find((b) => b.n === 16), { x: 300, y: 1550 });
  r = S.playShot(g, lineUp(g, 16, 3));
  check(r.report.points === 2 && r.next.on === 17 && !r.next.balls.find((b) => b.n === 16).on, `the yellow in order: on ${r.next.on}`);
  g = r.next; g.turn = 0; const cue = g.balls.find((b) => b.n === 0); Object.assign(cue, { x: 1500, y: 300 }); Object.assign(g.balls.find((b) => b.n === 21), { x: 1800, y: 300 });
  r = S.playShot(g, toward(g, 21, 20));
  check(r.report.foul === 'wrong' && r.report.foulPts === 7 && r.next.on === 17, `black first when on the green: ${r.report.foul} ${r.report.foulPts} on ${r.next.on}`);
  // the black: the frame ends; level scores bring the re-spotted black
  g = table([[0, 0, 0], [21, 3300, 250]], { on: 21, score: [40, 30] });
  r = S.playShot(g, lineUp(g, 21, 2));
  check(r.next.over?.winner === 0 && r.next.over.why === 'black', `the black did not end the frame: ${JSON.stringify(r.next.over)}`);
  g = table([[0, 0, 0], [21, 3300, 250]], { on: 21, score: [33, 40], turn: 0 });
  r = S.playShot(g, lineUp(g, 21, 2));
  check(!r.next.over && r.next.respotted && r.next.inHand === 'd' && r.next.balls.find((b) => b.n === 21).on && r.next.score[0] === 40, `level after the black: ${JSON.stringify(r.next.over)} respotted ${r.next.respotted}`);
  g = r.next; g.turn = 1; Object.assign(g.balls.find((b) => b.n === 0), { x: 1500, y: 900 });
  r = S.playShot(g, { dx: 0, dy: 10000, power: 8 });
  check(r.next.over?.winner === 0 && r.next.over.why === 'respotted', `a foul on the re-spotted black: ${JSON.stringify(r.next.over)}`);
  // conceding; needing snookers
  g = table([[0, 1000, 900], [21, 3300, 250]], { on: 21, score: [10, 40] });
  check(S.needsSnookers(g, 0) && !S.needsSnookers(g, 1) && S.remaining(g) === 7, 'needing snookers');
  check(S.concede(g, 0).over.winner === 1, 'conceding does not give the frame away');
  check(S.remaining(S.newGame('snooker', 1, 0)) === 147 && S.remaining(S.newGame('snooker6', 1, 0)) === 75, 'the maximum is not 147 (75 for six reds)');
  check(words(147) === 'one hundred and forty-seven' && words(8) === 'eight' && words(30) === 'thirty', 'the referee cannot count');
  console.log('  2 · reds and colours, fouls, in-off, respotting, the colours in order, the re-spotted black');
}

// ── 3 · the computer ──
{
  let wins = 0, shots = 0, frames = 0;
  for (let f = 0; f < 2; f++) {
    let g = S.newGame('snooker', 100 + f, f % 2);
    const rnd = dice(500 + f), hard = f % 2;   // the hard player sits in seat 0 or 1
    while (!g.over && g.shots < 500) {
      const s = plan(g, g.turn === hard ? 'hard' : 'easy', rnd);
      if (!check(S.validShot(g, s), `frame ${f}: the computer's shot is not allowed (${JSON.stringify(s)})`)) break;
      const back = S.decodeShot(S.encodeShot(s));
      check(['dx', 'dy', 'power', 'top', 'side'].every((k) => back[k] === (s[k] || 0)) && JSON.stringify(back.place) === JSON.stringify(s.place || null), `frame ${f}: a shot reads back differently from its text`);
      g = S.playShot(g, back).next;
    }
    check(!!g.over, `frame ${f} never ended (${g.shots} shots, ${g.score})`);
    frames++; shots += g.shots;
    if (g.over?.winner === hard) wins++;
  }
  check(wins === frames, `Hard beat Easy only ${wins} of ${frames}`);
  console.log(`  3 · Hard v Easy ${wins}–${frames - wins}, ${Math.round(shots / frames)} shots a frame`);
}

console.log(fails.length ? `✗ snooker: ${fails.length} problem(s)\n${fails.slice(0, 20).map((f) => `    ${f}`).join('\n')}` : `✓ snooker: all good (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(fails.length ? 1 : 0);
