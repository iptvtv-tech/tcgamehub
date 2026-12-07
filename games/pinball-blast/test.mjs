// node games/pinball-blast/test.mjs
// Regression test (29 Oct 2026 review): a full drop-target bank or N·E·O·N resets 0.8 s after it
// completes. That reset used setTimeout and was dropped if the ball drained, the game paused or
// the tab lost focus in that moment: the bank stayed down for good and its mission (and so the
// level) could never be completed. Plays the real game headless (tools/lib/headless.mjs).
import { loadGame, reporter } from '../../tools/lib/headless.mjs';

const P = await loadGame('pinball-blast');
const t = reporter('pinball-blast');
const TG = { x: 330, y: 300, h: 20 };       // only used for where the effects appear
const dropBank = (g) => { for (let i = 0; i < 5; i++) g.targetHit(i, TG); };
const lightLanes = (g) => { for (let i = 0; i < 4; i++) g.laneHit(i); };
const mission = (g, id) => g.missions.find((m) => m.id === id);

for (const level of [7, 8, 12, 17]) {
  for (const interrupt of ['ball lost', 'paused']) {
    const s = P.start({ seed: level, level, lives: 9 }), g = s.game;
    s.run(1);
    const m = mission(g, 'targets') || (g.missions.push({ id: 'targets', need: 2, have: 0 }), mission(g, 'targets'));
    const need = m.need, have0 = m.have;
    dropBank(g);
    // the moment the bank completes, the ball drains / the player pauses
    if (interrupt === 'ball lost') { g.balls = []; s.hurt(); s.run(3, () => s.state === 'playing'); }
    else { s.state = 'paused'; s.run(2); s.state = 'playing'; }
    s.run(1.2);
    const where = `level ${level}, ${interrupt} right after a full bank`;
    t.check(g.targetsDown.every((d) => !d), `${where}: targets still down ${JSON.stringify(g.targetsDown)} — the bank can never be dropped again`);
    dropBank(g); s.run(1.2);
    t.check(m.have >= Math.min(need, have0 + 2) || s.cleared, `${where}: second bank didn't count (${m.have}/${need})`);

    // the same for N·E·O·N
    const s2 = P.start({ seed: level + 50, level, lives: 9 }), g2 = s2.game;
    s2.run(1);
    lightLanes(g2);
    if (interrupt === 'ball lost') { g2.balls = []; s2.hurt(); s2.run(3, () => s2.state === 'playing'); }
    else { s2.state = 'paused'; s2.run(2); s2.state = 'playing'; }
    s2.run(1.2);
    t.check(g2.lanesLit.every((l) => !l), `level ${level}, ${interrupt} right after N·E·O·N: lanes stuck lit ${JSON.stringify(g2.lanesLit)}`);
  }
}
// Ball save with another ball in play (multiball, Frenzy): the saved ball must come back into the
// playfield. It used to go up the shooter lane, hit the gate the other ball had just closed, and
// drain again (29 Oct 2026 review).
for (const bonus of [false, true]) {
  const level = bonus ? 5 : 9;
  const s = P.start({ seed: 11, level, lives: 9 }), g = s.game;
  s.run(1);
  g.balls = [];
  const main = g.addBall(200, 300, 0, 0);
  g.addBall(240, 700, 0, 400);                            // a fresh ball (ball save still on) heading for the drain
  if (!bonus) g.multiball = true;
  const before = new Set(g.balls);
  let saved = null, reachedField = false;
  for (let i = 0; i < 120 * 3; i++) {
    Object.assign(main, { x: 200, y: 300, vx: 0, vy: 0 });  // the other ball stays up in the playfield
    s.tick();
    saved ||= g.balls.find((b) => !before.has(b));
    if (saved && saved.inPlay && saved.x < 420 && saved.y < 600) reachedField = true;
  }
  t.check(!!saved, `${bonus ? 'Frenzy bonus' : 'multiball'}: the draining ball wasn't saved`);
  t.check(reachedField, `${bonus ? 'Frenzy bonus' : 'multiball'}: the saved ball never got back into the playfield (stuck behind the lane gate)`);
}
// A trap door's "DOWN THE CHUTE!" exit (from level 2; up to 45% of trap doors from level 12)
// dropped the ball out under the flippers already heading for the drain: a lost life nobody could
// save (found by the benchmark, 30 Oct 2026). It must come out where the flippers can play it:
// the benchmark's expert bot saves almost every one.
const B = (await import('./bench.mjs')).default;
let chutes = 0, saved = 0;
for (const level of [4, 12, 18]) {
  for (let seed = 1; seed <= 8; seed++) {
    const s = P.start({ seed: seed * 13 + level, level, unlimited: true }), g = s.game;
    const b = { skill: 1, rand: () => 0.5, t: 0, level, mem: {} };
    let i = 0;
    for (; i < 120 * 6 && g.plungerBall; i++) { b.t = i / 120; B.bot(g, s, b); s.tick(); }    // launch
    if (g.plungerBall || !g.balls.length) continue;
    const ball = g.balls[0];
    g.balls = [ball]; g.multiball = false;
    ball.inPlay = false; ball.saveUntil = 0; ball.limbo = { t: 0, bad: true };         // it just fell down the chute
    s.tick(); i++;
    const out = g.balls.find((x) => x.inPlay);
    if (!t.check(!!out, `level ${level} seed ${seed}: no ball came out of the chute`)) continue;
    chutes++;
    const lives = s.lives;
    for (let k = 0; k < 120 * 4 && s.lives === lives && s.state === 'playing'; k++, i++) { b.t = i / 120; B.bot(g, s, b); s.tick(); }
    if (s.lives === lives && s.state === 'playing') saved++;
  }
}
t.check(chutes >= 20, `only ${chutes} chute exits tried`);
t.check(saved >= chutes * 0.8, `the expert bot saved only ${saved} of ${chutes} balls that came "down the chute" (it must be playable, not a certain drain)`);
// Two balls colliding (7 Dec 2026, found by the benchmark during multiball): the collision pushed
// the balls apart without looking at what was behind them, so one could end up inside a pop bumper,
// and it swapped their speeds along the line between them, so two balls at the speed cap meeting at
// an angle came out at up to 3250 px/s (cap 2300).
let pairs = 0;
{
  const s = P.start({ seed: 3, level: 3, lives: 9 }), g = s.game;
  s.run(0.5);
  const bu = g.bumpers[0], R = 9, ball = (x, y, vx, vy) => ({ x, y, vx, vy, inPlay: true, saveUntil: 0, stuck: 0 });
  // a ball resting against a bumper, knocked into it by another
  for (const ang of [0, 0.6, -0.6, Math.PI / 2, Math.PI, 2.5]) {
    const ax = bu.x + Math.cos(ang) * (bu.r + R + 0.5), ay = bu.y + Math.sin(ang) * (bu.r + R + 0.5);
    const a = ball(ax, ay, 0, 0), c = ball(ax + Math.cos(ang) * 4, ay + Math.sin(ang) * 4, -Math.cos(ang) * 600, -Math.sin(ang) * 600);
    g.balls = [a, c];
    g.ballPairs();
    pairs++;
    for (const [k, b] of [['the resting ball', a], ['the other ball', c]]) {
      const d = Math.hypot(b.x - bu.x, b.y - bu.y);
      t.check(d >= bu.r + R - 0.5, `two balls colliding beside a pop bumper (at ${ang.toFixed(1)} rad): ${k} ends up ${(bu.r + R - d).toFixed(1)} px inside it`);
    }
  }
  // two balls at the speed cap meeting at an angle
  for (const [dx, dy] of [[16, 6], [12, 12], [6, 16], [17, 3]]) {
    const a = ball(240, 500, 2300, 0), c = ball(240 + dx, 500 + dy, 0, -2300);
    g.balls = [a, c];
    g.ballPairs();
    pairs++;
    for (const b of [a, c]) { const sp = Math.hypot(b.vx, b.vy); t.check(sp <= 2300 + 1e-6, `two balls at the speed cap colliding (offset ${dx}, ${dy}): one leaves at ${sp.toFixed(0)} px/s (cap 2300)`); }
  }
}

// A magnet holding the ball inside a pop bumper (7 Dec 2026, found by the benchmark on level 19): a
// magnet could open as little as 22 px below the middle bumper, which also roams from level 8, and it
// held the ball there, inside the bumper, until it let go.
let magnets = 0;
{
  const s = P.start({ seed: 11, level: 9, lives: 9 }), g = s.game;
  s.run(0.5);
  for (let k = 0; k < 4000 && magnets < 60; k++) {
    g.endChaos(); g.magnet = null; g.startChaos();
    if (!g.magnet) continue;
    magnets++;
    const m = g.magnet;
    for (const bu of g.bumpers) {
      // the closest the bumper comes to the magnet (the middle one roams 48 px either side from level 8)
      const span = bu === g.bumpers[2] ? 48 : 0, x = Math.max(bu.x0 - span, Math.min(bu.x0 + span, m.x));
      const d = Math.hypot(m.x - x, m.y - bu.y);
      if (!t.check(d >= bu.r + 9, `a magnet at (${m.x.toFixed(0)}, ${m.y.toFixed(0)}) holds the ball ${(bu.r + 9 - d).toFixed(0)} px inside a pop bumper`)) break;
    }
  }
  t.check(magnets >= 60, `only ${magnets} magnets opened (test setup)`);
}

t.done(`target bank and N·E·O·N always re-arm; a saved ball always gets back into play; ${saved}/${chutes} chute exits saved; ${pairs} ball-on-ball collisions stay out of the bumpers and under the speed cap; ${magnets} magnets open clear of the bumpers`);
