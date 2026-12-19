// node games/frost-catapult/test.mjs — plays the real game.js headless (tools/lib/headless.mjs).
// Proves the rules a player relies on, and that levels can be finished after real mistakes.
import { loadGame, reporter, STEP } from '../../tools/lib/headless.mjs';
import { botPlay } from '../../tools/lib/bot-play.mjs';
import B from './bench.mjs';
import { Sim, ROLL_MIN, ROLL_MAX, FINAL_LEVEL, PHYS_DT, isIce, GROUND_Y, aimAt, traceShot } from './world.js';
import { planShot } from './bot.js';

const G = await loadGame('frost-catapult');
const T = reporter('frost-catapult');

// 1. A snowball that hits an imp freezes it (level 1: one imp in plain sight).
{
  const sim = new Sim(1);
  const imp = sim.liveImps()[0];
  const a = aimAt(imp.x, imp.y, 0.9, 12);
  T.check(traceShot(sim, a, 0.9, 12).body === imp, 'level 1: the imp is in plain sight of the catapult');
  sim.fire(a, 0.9, 12);
  for (let t = 0; t < 4; t += PHYS_DT) sim.step(PHYS_DT);
  T.check(sim.impsLeft() === 0 && sim.won(), 'a snowball on the imp freezes it');
}
// 2. A snowball freezes the blocks it hits and welds touching ones into one lump; the next one shatters it.
{
  const sim = new Sim(6);                                // has ice posts and wooden ones
  const post = sim.world.bodies.find((b) => b.kind === 'block' && b.data.mat === 'wood' && b.shapes[0].hy > b.shapes[0].hx);
  let shot = null;
  for (const r of [17, 12]) for (const pull of [0.8, 0.9, 1]) for (const high of [false, true]) {
    const a = aimAt(post.x, post.y, pull, r, high);
    if (a != null && !shot && traceShot(sim, a, pull, r).body === post) shot = { a, pull, r };
  }
  if (T.check(!!shot, 'level 6: a wooden post can be hit')) {
    const before = sim.world.bodies.filter((b) => b.kind === 'block').length;
    sim.fire(shot.a, shot.pull, shot.r);
    for (let t = 0; t < 2 && !sim.world.bodies.some((b) => b.kind === 'lump'); t += PHYS_DT) sim.step(PHYS_DT);
    const lump = sim.world.bodies.find((b) => b.kind === 'lump');
    T.check(!!lump || post.data.frozen, 'the snowball froze the post it hit');
    if (lump) T.check(lump.shapes.length >= 2 && sim.world.bodies.filter((b) => b.kind === 'block').length < before, 'touching frozen blocks weld into one lump');
    // wait for the next snowball, then hit the ice
    for (let t = 0; t < 8 && !sim.ready(); t += PHYS_DT) sim.step(PHYS_DT);
    let hit = null, ice = null;
    for (const b of sim.world.bodies.filter((o) => isIce(o) && o.kind !== 'imp')) for (const r of [12, 17, 8]) for (const pull of [0.7, 0.8, 0.9, 1]) for (const high of [false, true]) {
      const a = aimAt(b.x, b.y, pull, r, high);
      if (a != null && !hit && traceShot(sim, a, pull, r).body === b) { hit = { a, pull, r }; ice = b; }
    }
    if (T.check(!!hit, 'the ice can be hit')) {
      const events = [];
      sim.fire(hit.a, hit.pull, hit.r);
      for (let t = 0; t < 1.5; t += PHYS_DT) { sim.step(PHYS_DT); events.push(...sim.events); sim.events.length = 0; }
      T.check(ice.removed && events.some((e) => e.type === 'shatter'), 'a snowball on ice shatters it');
    }
  }
}
// 3. Through the game: firing needs a ready catapult, rolling grows the snowball (only while waiting).
{
  const s = G.start({ level: 2 }), g = s.game;
  s.run(1.5);
  T.check(g.r === ROLL_MIN, 'a fresh snowball starts small');
  g.keyRoll = true; s.run(0.5);
  T.check(g.r > ROLL_MIN && g.r < ROLL_MAX, `holding ROLL grows the snowball (r ${g.r.toFixed(1)})`);
  s.run(3);
  T.check(g.r === ROLL_MAX, 'it stops at the biggest size');
  g.keyRoll = false;
  const p = planShot(g.sim);
  g.aim.angle = p.angle; g.aim.pull = p.pull;
  s.keyDown('action'); s.keyUp('action');
  T.check(!!g.sim.ball && g.sim.shotsLeft === g.sim.plan.shots - 1, 'Space fires a snowball');
  T.check(g.r === ROLL_MIN, 'the next snowball starts small again');
  const left = g.sim.shotsLeft;
  s.keyDown('action'); s.keyUp('action');
  T.check(g.sim.shotsLeft === left, 'you cannot fire again while a snowball is in the air');
  g.keyRoll = true; s.run(0.3); g.keyRoll = false;
  T.check(g.r === ROLL_MIN, 'you cannot roll while a snowball is in the air');
}
// 4. Running out of snowballs with imps left costs one life and sets the level up again in full.
{
  const s = G.start({ level: 4 }), g = s.game;
  s.run(1.5);
  const shots = g.sim.plan.shots;
  for (let i = 0; i < shots; i++) {
    s.run(8, () => g.sim.ready());
    g.aim.angle = 0.1; g.aim.pull = 0.2; s.keyDown('action'); s.keyUp('action');   // into the snow
  }
  s.run(15, () => s.livesLost > 0);
  T.check(s.livesLost === 1, `running out of snowballs costs a life (lost ${s.livesLost})`);
  s.run(3);
  T.check(g.sim.shotsLeft === shots && g.sim.impsLeft() === g.sim.impCount && s.state === 'playing', 'the level starts again with every snowball');
}
// 5. Every level can be finished by the bot after a real mistake, with the rules holding every step.
const sample = process.argv.includes('--all') ? Array.from({ length: FINAL_LEVEL }, (_, i) => i + 1) : [1, 3, 6, 9, 12, 16, 20];
for (const level of sample) {
  const r = botPlay(G, B, { level, seed: 3 });
  T.check(r.cleared, `level ${level}: the bot finishes after a wasted snowball (${r.broken || r.error || r.timeout || r.stuck || `${r.deaths} lives`})`);
}
// 6. The same inputs give the same game (the Daily Challenge relies on it).
{
  const run = () => { const r = botPlay(G, B, { level: 7, seed: 5, mistake: false }); return `${r.cleared} ${r.deaths} ${r.shell.score} ${r.secs.toFixed(3)}`; };
  T.check(run() === run(), 'two runs with the same inputs come out the same');
}
// 7. Things stay on the field and in one piece while a level collapses.
{
  const sim = new Sim(20);
  for (let k = 0; k < 6 && !sim.won(); k++) {
    for (let t = 0; t < 8 && !sim.ready(); t += PHYS_DT) sim.step(PHYS_DT);
    const p = planShot(sim);
    if (!p) break;
    sim.fire(p.angle, Math.min(1, p.pull + 0.1), ROLL_MAX);
    for (let t = 0; t < 4; t += PHYS_DT) {
      sim.step(PHYS_DT);
      for (const b of sim.world.bodies) {
        if (b.static) continue;
        if (!Number.isFinite(b.x + b.y + b.a)) { T.fail(`a ${b.kind} went to NaN`); break; }
        if (b.kind !== 'ball' && b.y > GROUND_Y + 640) { T.fail(`a ${b.kind} fell through the ground`); break; }
      }
    }
  }
}
T.done(`rules hold, levels ${sample.join(', ')} finished after a wasted snowball`);
void STEP;
