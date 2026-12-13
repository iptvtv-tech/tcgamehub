// node games/canopy-glide/test.mjs
// Plays the real Canopy Glide headless (tools/lib/headless.mjs) and proves:
//   1 · levels can be finished after a real mistake (the benchmark's bot dives into the floor, then
//       plays on) with the game's rules holding at every step
//   2 · on a tree nothing happens until a press; the press leaps (after a short crouch), and a button still held from the
//       leap does not dive until it has been let go once
//   3 · holding dives (falls faster and gains speed); letting go glides (a slow sink), and the spare
//       speed from a dive swoops the squirrel back up
//   4 · the forest floor costs one life and puts the squirrel back on the last tree it reached; a
//       bough knocks it down (no control) to the floor, one life
//   5 · landing on the next branch climbs that tree to its launch branch; the nest clears the level
//   6 · an updraft lifts a glide (from level DRAFT_FROM only)
//   7 · the same seed builds the same jungle (Daily Challenge)
//   8 · a swooping hawk knocks the squirrel down (one life); no hawks before level HAWK_FROM
//   9 · wind carries a glide along or holds it back; no wind before level WIND_FROM
import { loadGame, reporter } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { search, launch, fly, stepFly, meets, hawkAt, windAt, SINK, DRAFT_FROM, HAWK_FROM, WIND_FROM, PLAN_DT } from './world.js';

const G = await loadGame('canopy-glide');
const B = (await import('./bench.mjs')).default;
const t = reporter('canopy-glide');

// ── 1 · finishable after a real mistake ──
let runs = 0;
for (let level = 1; level <= 20; level++) {
  for (let seed = 1; seed <= 2; seed++) {
    const r = botPlay(G, B, { level, seed });
    runs++;
    t.check(r.cleared, `level ${level} seed ${seed}: ${why(r)}`);
    t.check(r.mistakeMade, `level ${level} seed ${seed}: the mistake never happened`);
  }
}

// ── 2 · leaping ──
{
  const s = G.start({ seed: 2, level: 3 }), g = s.game;
  s.run(1.5);
  t.check(!g.fly && g.waiting, 'left the tree without a press');
  s.hold(['action']); s.run(0.4);
  t.check(!!g.fly, 'a press did not leap');
  t.check(g.latch && g.fly.vy < 200, 'the leap\'s press counted as a dive');
  s.hold([]); s.run(0.05);
  t.check(!g.latch, 'letting go after the leap did not free the dive');
}

// ── 3 · dive and glide (the game's own flight, in open air) ──
{
  const open = { trees: [], obs: [], drafts: [] }, f = { x: 0, y: 200, vx: 210, vy: 75, t: 0 };
  for (let k = 0; k < 60; k++) stepFly(open, f, false);
  const vx0 = f.vx;
  for (let k = 0; k < 54; k++) stepFly(open, f, true);
  t.check(f.vy > 300 && f.vx > vx0 + 30, `a dive fell at ${f.vy.toFixed(0)} px/s and sped up only to ${f.vx.toFixed(0)}`);
  for (let k = 0; k < 60; k++) stepFly(open, f, false);
  t.check(f.vy < 0, `letting go after a dive did not swoop up (vy ${f.vy.toFixed(0)})`);
  for (let k = 0; k < 1800; k++) stepFly(open, f, false);
  t.check(Math.abs(f.vy - SINK) < 10, `a settled glide sinks at ${f.vy.toFixed(0)} px/s`);
  // and in the game: holding after the leap's press has been let go dives
  const s = G.start({ seed: 5, level: 1 }), g = s.game;
  s.run(1.5); s.hold(['action']); s.run(0.05); s.hold([]); s.run(0.2);
  const vy = g.fly.vy;
  s.hold(['action']); s.run(0.15);
  t.check(g.fly && g.fly.vy > vy + 80, 'holding the button in the air did not dive');
}

// ── 4 · falls ──
{
  const s = G.start({ seed: 3, level: 2 }), g = s.game;
  s.run(1.5);
  s.hold(['action']); s.run(0.05); s.hold([]); s.run(0.3);
  s.hold(['action']);
  s.run(6, (sh) => sh.livesLost > 0 && sh.state === 'playing');
  t.check(s.livesLost === 1, `diving into the floor cost ${s.livesLost} lives`);
  t.check(g.from === 0 && g.waiting && !g.fly, 'not back on the first tree after the fall');
  // a bough: knocked down, no control, one life
  let hit = false;
  for (let seed = 1; seed <= 30 && !hit; seed++) {
    const s2 = G.start({ seed, level: 6 }), h = s2.game;
    const o = h.obs.find((q) => q.kind === 'bough' && q.x0 < h.trees[1].land.x0);
    if (!o) continue;
    // fly at the bough: glide, diving only to keep the line under its bottom edge out of reach
    s2.run(1.5); s2.hold(['action']); s2.run(0.05); s2.hold([]); s2.run(0.3);
    for (let k = 0; k < 2400 && h.fly && !h.knock; k++) { s2.hold(h.fly.y < o.y1 - 4 ? [] : ['action']); s2.run(1 / 120); }
    if (!h.knock) continue;
    hit = true;
    s2.hold(['action', 'action']);
    s2.run(6, (sh) => sh.livesLost > 0 && sh.state === 'playing');
    t.check(s2.livesLost === 1, `a bough cost ${s2.livesLost} lives`);
    t.check(h.from === 0, 'a bough knock did not put the squirrel back on the first tree');
  }
  t.check(hit, 'no glide into a bough found');
}

// ── 5 · landing, climbing, the nest ──
{
  const s = G.start({ seed: 8, level: 1 }), g = s.game;
  const r = search(g.lv, launch(g.lv, 0), 0);
  s.run(1.5);
  s.hold(['action']); s.run(1 / 120); s.hold([]); s.run(1, () => !!g.fly);
  const t0 = g.fly.t;
  for (let k = 0; k < 2400 && g.fly; k++) { s.hold(r.plan[Math.floor((g.fly.t - t0) / PLAN_DT + 1e-9)] ? ['action'] : []); s.run(1 / 120); }
  t.check(g.from === 1 && !!g.climb, 'following the search\'s line did not land on tree 1');
  s.run(1.2);
  t.check(!g.climb && g.waiting, 'never finished climbing to the launch branch');
  const lv = g.lv, last = lv.trees.length - 1;
  t.check(lv.trees[last].nest && !lv.trees[last].launch, 'the last tree is not the nest');
}

// ── 6 · updrafts ──
{
  let found = false;
  for (let seed = 1; seed <= 20 && !found; seed++) {
    const s = G.start({ seed, level: DRAFT_FROM + 2 }), g = s.game, d = g.drafts[0];
    if (!d) continue;
    found = true;
    const f = { x: (d.x0 + d.x1) / 2 - 30, y: 300, vx: 210, vy: 75, t: 0 }, still = { ...f, x: d.x0 - 400 };
    const air = { ...g.lv, trees: [], obs: [] }, a = fly(air, f, 0, [], { maxT: 0.3 }).f, b = fly(air, still, 0, [], { maxT: 0.3 }).f;
    t.check(a.y < b.y - 15, `an updraft lifted a glide only ${(b.y - a.y).toFixed(0)} px`);
  }
  t.check(found, 'no updraft found');
  for (let seed = 1; seed <= 10; seed++) t.check(!G.start({ seed, level: DRAFT_FROM - 1 }).game.drafts.length, 'an updraft before level DRAFT_FROM');
}

// ── 7 · seeded ──
{
  const a = G.start({ seed: 77, level: 9 }).game, b = G.start({ seed: 77, level: 9 }).game;
  t.check(JSON.stringify(a.trees) === JSON.stringify(b.trees) && JSON.stringify(a.obs) === JSON.stringify(b.obs), 'the same seed built two different jungles');
}

// ── 8 · hawks ──
{
  let found = false;
  for (let seed = 1; seed <= 40 && !found; seed++) {
    const s = G.start({ seed, level: HAWK_FROM + 2 }), g = s.game, h = g.lv.hawks.find((q) => q.gap === 0);
    if (!h) continue;
    found = true;
    const at = hawkAt(h, h.tp), f = { x: at.x, y: at.y, vx: 210, vy: 0, t: h.tp };
    t.check(meets(g.lv, f, f.y, 0) === 'hawk', 'flying into a swooping hawk is not a hit');
    t.check(meets(g.lv, { ...f, t: h.tp + 3 }, f.y, 0) !== 'hawk', 'a hawk hits long after its swoop');
    t.check(meets(g.lv, f, f.y, 1) !== 'hawk', 'a hawk hits on a gap that is not its own');
    // in the game: leap, then be where the hawk swoops
    s.run(1.5); s.hold(['action']); s.run(1 / 120); s.hold([]); s.run(1, () => !!g.fly);
    Object.assign(g.fly, { x: at.x - 1, y: at.y, vx: 210, vy: 0, t: h.tp - 1 / 120 });
    s.run(1 / 60);
    t.check(!!g.knock, 'a hawk did not knock the squirrel down');
    s.run(6, (sh) => sh.livesLost > 0 && sh.state === 'playing');
    t.check(s.livesLost === 1 && g.from === 0, `a hawk cost ${s.livesLost} lives`);
  }
  t.check(found, 'no hawk found');
  for (let seed = 1; seed <= 10; seed++) t.check(!G.start({ seed, level: HAWK_FROM - 1 }).game.lv.hawks.length, 'a hawk before level HAWK_FROM');
}

// ── 9 · wind ──
{
  const g = G.start({ seed: 5, level: WIND_FROM + 1 }).game, lv = g.lv;
  t.check(lv.winds.length === lv.trees.length - 1, `${lv.winds.length} winds for ${lv.trees.length - 1} gaps`);
  const w = windAt(lv, launch(lv, 0).x);
  t.check(Math.abs(w) >= 15, `the wind over the first gap is only ${w.toFixed(0)} px/s`);
  const air = { ...lv, trees: [], obs: [], drafts: [], hawks: [] }, still = { ...air, winds: [] };
  const f = { x: launch(lv, 0).x, y: 300, vx: 210, vy: 75, t: 0 };
  const a = fly(air, f, 0, [], { maxT: 1 }).f, b = fly(still, f, 0, [], { maxT: 1 }).f;
  t.check(Math.sign(a.x - b.x) === Math.sign(w) && Math.abs(a.x - b.x) > Math.abs(w) * 0.6, `the wind moved a glide ${(a.x - b.x).toFixed(0)} px (wind ${w.toFixed(0)})`);
  for (let seed = 1; seed <= 10; seed++) t.check(!G.start({ seed, level: WIND_FROM - 1 }).game.lv.winds.length, 'wind before level WIND_FROM');
}

t.done(`${runs} levels finished after a real mistake; leaping, diving, gliding, falls, boughs, landing, the nest, updrafts, hawks, wind and the seed all check out`);
