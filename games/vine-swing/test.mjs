// node games/vine-swing/test.mjs
// Plays the real Vine Swing headless (tools/lib/headless.mjs) and proves:
//   1 · levels can be finished after a real mistake (the benchmark's bot lets go into the river,
//       then plays on) with the game's rules holding at every step; a splash costs one life and
//       puts the gibbon back on the last vine it held
//   2 · after a start or a fall the vine holds itself, and a button still held from before counts:
//       letting it go flies (it used to need a fresh press, so the gibbon hung there for good)
//   3 · held on, every swing settles at the AMP height (a fast catch settles back down)
//   4 · without the button held a flight never catches a vine
//   5 · FRUIT SWING (bonus): the river costs nothing, and it ends on its 20 s timer
//   6 · the same seed builds the same canopy (Daily Challenge)
//   7 · THORNY VINES (from level 4): catching one pricks — the gibbon lets go and falls (a life in
//       the river); flying past one with the button up and pressing after it catches the next vine
//   8 · SNAPPING VINES (from level 7): one breaks SNAP_T s after it is caught and drops the gibbon;
//       a fall puts it back on the last vine that can't snap, and snapped vines grow back after a fall
//   9 · the big tree: no vine's swing, however high, reaches past the treehouse deck's far end (a
//       level-1 canopy let a fast catch on the last vine swing the gibbon through it; found by the benchmark)
import { loadGame, reporter, STEP } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { AMP, RIVER, SNAP_T, THORN_FROM, SNAP_FROM, swingPos, trace, outcome, predict } from './world.js';

const G = await loadGame('vine-swing');
const { release } = await import('./world.js');
const releaseOf = (g) => release(g.swing);
const B = (await import('./bench.mjs')).default;
const t = reporter('vine-swing');

// ── 1 · finishable after a real mistake ──
let runs = 0;
for (let level = 1; level <= 19; level++) {
  if (level % 5 === 0) continue;
  for (let seed = 1; seed <= 3; seed++) {
    const r = botPlay(G, B, { level, seed });
    runs++;
    t.check(r.cleared, `level ${level} seed ${seed}: ${why(r)}`);
    t.check(r.mistakeMade, `level ${level} seed ${seed}: the mistake never happened`);
  }
}

// ── 2 · a held button after a fall lets go when released ──
{
  const s = G.start({ seed: 3, level: 2 }), g = s.game;
  s.hold(['action']); s.run(1);
  s.hold([]); s.run(0.05);                              // let go on a small swing: into the river
  t.check(!!g.fly, 'letting go did not fly');
  s.hold(['action']);                                   // ...and keep holding through the fall
  s.run(6, (sh) => sh.livesLost > 0 && sh.state === 'playing');
  t.check(s.livesLost === 1, `the fall cost ${s.livesLost} lives (wanted 1)`);
  t.check(!!g.swing && g.swing.vine === g.lastVine, 'not back on the last vine after the fall');
  s.run(0.5);
  t.check(!g.ready, 'still holding itself with the button held down');
  s.hold([]); s.run(0.05);
  t.check(!!g.fly, 'letting go of a button held through the fall did not fly');
  // and with nothing pressed the vine holds itself
  const s2 = G.start({ seed: 4, level: 1 });
  s2.run(5);
  t.check(!!s2.game.swing && !s2.game.fly, 'the gibbon let go at the start of a level before any press');
}

// ── 3 · swings settle at AMP ──
{
  const s = G.start({ seed: 9, level: 6 }), g = s.game;
  s.hold(['action']); s.run(8);
  let top = 0; s.run(4, () => { top = Math.max(top, Math.abs(g.swing.th)); return false; });
  t.check(Math.abs(top - AMP) < 0.06, `the settled swing reaches ${top.toFixed(3)} rad (AMP ${AMP})`);
  g.swing.om *= 2.2;                                    // a very fast catch
  s.run(10);
  top = 0; s.run(4, () => { top = Math.max(top, Math.abs(g.swing.th)); return false; });
  t.check(Math.abs(top - AMP) < 0.08, `after a fast catch the swing settles at ${top.toFixed(3)} rad`);
}

// ── 4 · no catch without the button ──
{
  let caught = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const s = G.start({ seed, level: 3 }), g = s.game;
    s.hold(['action']); s.run(4);
    s.hold([]);
    s.run(4, () => { if (g.swing && g.swing.vine.i > 0) caught++; return s.state !== 'playing'; });
  }
  t.check(caught === 0, `${caught} flights caught a vine with the button up`);
}

// ── 5 · the bonus round ──
{
  const s = G.start({ seed: 2, level: 5, unlimited: false }), g = s.game;
  t.check(s.bonus, 'level 5 is not a bonus round');
  for (let k = 0; k < 6; k++) { s.hold(['action']); s.run(1.3); s.hold([]); s.run(1.2); }
  t.check(s.livesLost === 0, `the fruit swing cost ${s.livesLost} lives`);
  s.hold(['action']);
  s.run(25, (sh) => sh.cleared > 0);
  t.check(s.cleared === 1, 'the fruit swing did not end on its timer');
}

// ── 6 · seeded ──
{
  const a = G.start({ seed: 77, level: 8 }).game, b = G.start({ seed: 77, level: 8 }).game;
  t.check(JSON.stringify(a.vines) === JSON.stringify(b.vines) && JSON.stringify(a.goal) === JSON.stringify(b.goal), 'the same seed built two different canopies');
  t.check(a.vines.every((v) => v.y + v.L < RIVER), 'a vine hangs into the river');
}

// ── 7 · thorny vines ──
{
  let found = 0, pricked = 0, passed = 0;
  for (let seed = 1; seed <= 60 && found < 8; seed++) {
    for (const level of [THORN_FROM, 9, 13]) {
      const probe = G.start({ seed, level }).game;
      for (const th of probe.thorns) {
        const i = probe.vines.findIndex((v) => v.x > th.x) - 1;          // the vine before the thorn
        if (i < 0) continue;
        for (const holdThrough of [true, false]) {
          const s = G.start({ seed, level }), g = s.game, v = g.vines[i], thorn = g.thorns.find((x) => x.x === th.x);
          g.hang(v); s.hold(['action']);
          // swing until letting go now flies past the thorny vine and on to the next vine
          let r = null;
          for (let k = 0; k < 120 * 15 && !r; k++) {
            s.tick();
            if (!g.swing || g.swing.vine !== v || g.swing.om <= 0) continue;
            const tr = trace(g, releaseOf(g));
            const o = outcome(tr, i);
            if (o.to === i + 1 && tr.spans.some((x) => x.v === thorn && x.t1 <= o.h0 + 1e-9)) r = o;
          }
          if (!r) continue;
          if (holdThrough) found++;
          s.hold([]); s.tick();                                         // let go
          t.check(!!g.fly, 'letting go did not fly');
          if (holdThrough) {
            s.hold(['action']);                                         // ...and grab at once: the thorny vine is first
            s.run(4, () => g.pricks > 0 || s.livesLost > 0 || !!g.swing);
            if (g.pricks === 1) pricked++;
            else t.fail(`seed ${seed} level ${level}: holding through a thorny vine did not prick it`);
          } else {
            s.run(3, (sh) => { if (g.fly && g.fly.t >= (r.h0 + r.h1) / 2) sh.hold(['action']); return !!g.swing || sh.livesLost > 0; });
            if (g.swing && g.swing.vine.i === i + 1 && g.pricks === 0) passed++;
            else t.fail(`seed ${seed} level ${level}: pressing after the thorny vine did not catch vine ${i + 1}`);
          }
        }
        break;
      }
    }
  }
  t.check(found >= 6 && pricked === found && passed === found, `thorn cases: ${found} found, ${pricked} pricked, ${passed} passed`);
  t.check(G.start({ seed: 5, level: THORN_FROM - 1 }).game.thorns.length === 0, `thorny vines before level ${THORN_FROM}`);
}

// ── 8 · snapping vines ──
{
  let checked = 0;
  for (let seed = 1; seed <= 80 && checked < 4; seed++) {
    const s = G.start({ seed, level: 12 }), g = s.game;
    const v = g.vines.find((x) => x.snap);
    if (!v) continue;
    checked++;
    const safe = g.vines[v.i - 1];
    // catch the snapping vine by flying into it from just to its left, then just hang on
    g.lastVine = safe;
    g.swing = null; g.ready = false;
    g.fly = { x: v.x - 10, y: v.y + v.L * 0.8, vx: 200, vy: 0, t: 1, from: safe };
    s.hold(['action']);
    s.run(0.1);
    t.check(g.swing && g.swing.vine === v && Math.abs(g.snapT - SNAP_T) < 0.2, `seed ${seed}: did not catch the snapping vine`);
    s.run(SNAP_T + 0.1, () => v.broken);
    t.check(v.broken && !!g.fly, `seed ${seed}: the snapping vine did not snap after ${SNAP_T} s`);
    s.run(6, (sh) => sh.livesLost > 0 && sh.state === 'playing');
    t.check(s.livesLost === 1, `seed ${seed}: the fall after the snap cost ${s.livesLost} lives`);
    t.check(g.swing && g.swing.vine === safe, `seed ${seed}: after the fall the gibbon is not back on the last safe vine`);
    t.check(!v.broken, `seed ${seed}: the snapped vine did not grow back after the fall`);
  }
  t.check(checked >= 4, `only ${checked} levels with a snapping vine found`);
  t.check(G.start({ seed: 7, level: SNAP_FROM - 1 }).game.vines.every((v) => !v.snap), `snapping vines before level ${SNAP_FROM}`);
}

// ── 9 · the big tree ──
{
  for (let seed = 1; seed <= 60; seed++) for (const level of [1, 2, 3, 7, 14]) {
    const g = G.start({ seed, level }).game, last = g.vines[g.vines.length - 1];
    t.check(last.x + last.L < g.goal.x1, `seed ${seed} level ${level}: the last vine can swing into the big tree`);
  }
}

t.done(`${runs} levels finished after a real mistake; the held button, the swing height, catching, the fruit swing and the seed all check out`);
