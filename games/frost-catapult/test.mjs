// node games/frost-catapult/test.mjs — plays the real game.js headless (tools/lib/headless.mjs).
// Proves the rules a player relies on, and that levels can be finished after real mistakes.
import { loadGame, reporter, STEP } from '../../tools/lib/headless.mjs';
import { botPlay } from '../../tools/lib/bot-play.mjs';
import B from './bench.mjs';
import { Sim, ROLL_MIN, ROLL_MAX, FINAL_LEVEL, PHYS_DT, isIce, GROUND_Y, aimAt, traceShot, THAW_FROM, RESCUE_FROM, BUILD_FROM, THAW_REACH, MAX_CRATES, TURN_T, IMP } from './world.js';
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
// 8. The imps' turn: after a shot (never before the first or after the last) live imps melt frozen
//    wood and frozen friends near them, run from the last hit and put up crates; the catapult waits.
{
  const playTurn = (sim) => { const ev = []; for (let t = 0; t < 6 && !sim.ready(); t += PHYS_DT) { sim.step(PHYS_DT); ev.push(...sim.events); sim.events.length = 0; } return ev; };
  const fake = (sim) => { sim.fired = 1; sim.shotsLeft = sim.plan.shots - 1; sim.goneT = 3; };   // as if a shot had just missed
  // nothing to do before the first shot
  T.check(new Sim(12).ready(), 'the first snowball is ready at once (no imps\' turn before it)');
  // fire melts frozen wood
  {
    let done = false;
    for (let L = THAW_FROM; L <= FINAL_LEVEL && !done; L++) {
      const sim = new Sim(L);
      const imp = sim.liveImps()[0];
      const wood = sim.world.bodies.find((b) => b.kind === 'block' && b.data.mat === 'wood' && Math.hypot(b.x - imp.x, b.y - imp.y) < THAW_REACH);
      if (!wood) continue;
      wood.data.frozen = true; fake(sim);
      sim.step(PHYS_DT);
      T.check(!sim.ready() && !!sim.turn, `level ${L}: the catapult waits while the imps take their turn`);
      const ev = playTurn(sim);
      T.check(!wood.data.frozen && ev.some((e) => e.type === 'thaw'), `level ${L}: an imp's fire melts the frozen wood next to it`);
      T.check(sim.ready(), 'then the next snowball is ready');
      done = true;
    }
    T.check(done, 'some level has frozen wood within an imp\'s reach to test');
  }
  // fire thaws a frozen friend (from RESCUE_FROM), never before: a frozen imp set down beside a live one
  {
    const tryAt = (L) => {
      const sim = new Sim(L);
      for (const a of sim.liveImps()) {
        const sup = sim.supportOf(a);
        if (!sup) continue;
        for (const dx of [-30, 30]) {
          const x = a.x + dx;
          if (x - IMP.hx < sup.lo || x + IMP.hx > sup.hi || !sim.clearAt(x, a.y, IMP.hy - 1)) continue;
          const other = sim.liveImps().find((o) => o !== a);
          if (!other) continue;
          other.x = x; other.y = a.y; other.a = 0; other.update(); other.wake();
          sim.freezeImp(other, 'test'); fake(sim);
          playTurn(sim);
          return { thawed: !other.data.frozen };
        }
      }
      return null;
    };
    let before = null, after = null;
    for (let L = THAW_FROM; L < RESCUE_FROM && !before; L++) before = tryAt(L);
    for (let L = RESCUE_FROM; L <= FINAL_LEVEL && !after; L++) after = tryAt(L);
    T.check(!!before && !before.thawed, `no rescues before level ${RESCUE_FROM}`);
    T.check(!!after && after.thawed, `from level ${RESCUE_FROM} a live imp thaws a frozen friend next to it`);
  }
  // crates
  {
    const sim = new Sim(BUILD_FROM), before = sim.world.bodies.length;
    fake(sim);
    const ev = playTurn(sim);
    const crates = sim.world.bodies.filter((b) => b.data?.crate);
    T.check(crates.length >= 1 && ev.some((e) => e.type === 'build') && sim.world.bodies.length > before, `level ${BUILD_FROM}: imps put up a crate`);
    for (let k = 0; k < 4; k++) { sim.fired++; sim.goneT = 3; playTurn(sim); }
    T.check(sim.crates <= MAX_CRATES && sim.world.bodies.filter((b) => b.data?.crate).length <= MAX_CRATES, `never more than ${MAX_CRATES} crates a level`);
    T.check(new Sim(BUILD_FROM - 1).planTurn().every((a) => a.type !== 'build'), `no crates before level ${BUILD_FROM}`);
  }
  // no turn after the last snowball, and a copy made mid-turn plays out the same
  {
    const sim = new Sim(16);
    sim.fired = 1; sim.shotsLeft = 0; sim.goneT = 3;
    for (let t = 0; t < 2; t += PHYS_DT) sim.step(PHYS_DT);
    T.check(!sim.turn && sim.turned === 0, 'no imps\' turn after the last snowball');
    const a = new Sim(BUILD_FROM); fake(a);
    for (let t = 0; t < 120 && !a.turn; t++) a.step(PHYS_DT);
    for (let t = 0; t < TURN_T * 0.3; t += PHYS_DT) a.step(PHYS_DT);
    const b = a.clone();
    for (let t = 0; t < 3; t += PHYS_DT) { a.step(PHYS_DT); b.step(PHYS_DT); }
    const sig = (s) => s.snapshot().map((o) => `${o.kind}${o.x.toFixed(2)},${o.y.toFixed(2)}`).join(' ');
    T.check(sig(a) === sig(b), 'a copy of the level made mid-turn plays out the same (the bot\'s look-ahead)');
  }
}
// 9. Cinematics are only for show: slow motion slows the clock but not the outcome, and the replay of
//    the best shot plays the same shot out the same way, gives no points, can be skipped, then the level ends.
{
  // slow motion: the game (with its slow-mo and camera) and a bare level step the same world identically
  const s = G.start({ level: 6 }), g = s.game;
  s.run(1.5);
  const p = planShot(g.sim);
  g.aim.angle = p.angle; g.aim.pull = p.pull; g.r = p.r;
  const bare = new Sim(6);
  bare.fire(p.angle, p.pull, p.r);
  s.keyDown('action'); s.keyUp('action');
  let slowSeen = false;
  s.run(6, () => { if (g.slowT > 0) slowSeen = true; return false; });
  while (bare.sinceShot < g.sim.sinceShot - 1e-9) bare.step(STEP);
  const sig = (x) => x.snapshot().map((o) => `${o.kind}${o.x.toFixed(3)},${o.y.toFixed(3)},${o.frozen}`).join(' ');
  T.check(slowSeen, 'the shot at level 6 gets its slow-motion moment');
  T.check(sig(bare) === sig(g.sim), 'slow motion changes nothing in the level: the same shot comes out the same');
}
{
  // the replay: find a level the bot clears with a shot worth replaying
  let checked = false;
  for (const level of [9, 8, 12, 7, 11]) {
    const s = G.start({ level }), g = s.game;
    s.run(1.5);
    let scoreAt = null, sawReplay = false, frozenOk = false;
    s.run(90, () => {
      if (g.replay && !sawReplay) { sawReplay = true; scoreAt = s.score; }
      if (g.replay && g.replay.done > 0.5 && !frozenOk) frozenOk = g.replay.sim.frozenCount() - g.replay.shot.before === g.replay.shot.frozen;
      if (!g.replay && !g.outcome && g.sim.ready()) { const q = planShot(g.sim); g.aim.angle = q.angle; g.aim.pull = q.pull; g.r = q.r; s.keyDown('action'); s.keyUp('action'); }
      return s.state !== 'playing';
    });
    if (!sawReplay) continue;
    T.check(frozenOk, `level ${level}: the replay freezes the same imps as the shot did`);
    T.check(s.state === 'clear' && s.score >= scoreAt, `level ${level}: after the replay the level ends`);
    checked = true;
    // and a tap skips it, with no points given during it
    const s2 = G.start({ level }), g2 = s2.game;
    s2.run(1.5);
    let skipped = false, scoreDuring = null;
    s2.run(90, () => {
      if (g2.replay && !skipped) { scoreDuring = s2.score; s2.game.onAction('press', 400, 200); skipped = true; T.check(!g2.replay, 'a tap skips the replay'); }
      if (!g2.replay && !g2.outcome && g2.sim.ready()) { const q = planShot(g2.sim); g2.aim.angle = q.angle; g2.aim.pull = q.pull; g2.r = q.r; s2.keyDown('action'); s2.keyUp('action'); }
      return s2.state !== 'playing';
    });
    T.check(skipped && s2.state === 'clear', 'the level ends after a skipped replay');
    break;
  }
  T.check(checked, 'some level gave a shot worth a replay');
}
// 10. The keep map: a new run opens on it, every win goes through it before the level ends, the part's
//     banner falls on its fifth level, a tap skips it, and losing a life never brings it back.
{
  const s = G.start({ level: 1 }), g = s.game;
  g.startLevel(1);                                      // what the engine does for a new run
  T.check(g.map?.kind === 'intro', 'a new run opens on the keep map');
  g.onAction('press', 400, 200);
  s.run(0.1);
  T.check(!g.map, 'a tap skips the map');
  g.onLifeLost();
  T.check(!g.map, 'losing a life on level 1 does not show the map again');
  // win level 5 (end of the Gatehouse): the map shows with the banner falling, then the level ends
  const s5 = G.start({ level: 5 }), g5 = s5.game;
  s5.run(1.5);
  let seen = null;
  s5.run(120, () => {
    if (g5.replay) g5.endReplay();
    if (g5.map && !seen) seen = { ...g5.map, state: s5.state };
    if (!g5.map && !g5.outcome && g5.sim.ready()) { const q = planShot(g5.sim); g5.aim.angle = q.angle; g5.aim.pull = q.pull; g5.r = q.r; s5.keyDown('action'); s5.keyUp('action'); }
    return s5.state !== 'playing';
  });
  T.check(!!seen && seen.kind === 'advance' && seen.fall === 0 && seen.to === 6 && seen.state === 'playing', 'winning level 5 shows the map with the Gatehouse banner falling, before the level ends');
  T.check(s5.state === 'clear', 'then the level ends');
}
T.done(`rules hold, levels ${sample.join(', ')} finished after a wasted snowball`);
void STEP;
