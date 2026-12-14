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
//  10 · the Great Owl hunts only on every OWL_EVERY-th level, waits for the first leap, catches a squirrel
//       that dawdles (one life, then it drops back behind the last tree), and outflying it earns its badge
//  11 · a landing mid-branch is a Perfect (a bonus that grows with the streak); a swinging bough is where
//       its swing puts it at that moment of the flight; a firefly ring scores when flown through
//  12 · two roads (from ROUTE_FROM): the game's own flight can land on either branch of a two-branch tree;
//       the low branch scores a bonus, three low roads in a row earn the Low Road badge, golden acorns
//       score more; between the branches the bare trunk knocks the squirrel down; no low roads before
//  13 · carrying acorns: an acorn goes into the cheeks (no points yet) and makes a glide sink faster; landing on a
//       hollow tree stashes them for points (six at once: Full Cheeks); a fall drops them; full cheeks eat the rest
import { loadGame, reporter } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { search, launch, fly, stepFly, meets, hawkAt, windAt, SINK, DRAFT_FROM, HAWK_FROM, WIND_FROM, PLAN_DT, OWL_EVERY, OWL_BACK, isOwlLevel, perfectAt, SWAY_FROM, RING_FROM, BODY, ROUTE_FROM, BELOW, LOW_CATCH, MAX_CARRY, CARRY_SINK } from './world.js';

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

// ── 10 · the Great Owl ──
{
  for (let level = 1; level <= 20; level++) t.check(!!G.start({ seed: 3, level }).game.owl === (level % OWL_EVERY === 0), `level ${level}: owl ${isOwlLevel(level) ? 'missing' : 'where none should be'}`);
  const s = G.start({ seed: 4, level: OWL_EVERY }), g = s.game;
  s.run(4);
  t.check(s.livesLost === 0 && !g.owl.go, 'the owl set off before the first leap');
  // set it going (as a leap would) and dawdle on the branch: it catches up
  g.owl.go = true;
  s.run(6, (sh) => sh.livesLost > 0);
  t.check(s.livesLost === 1 && g.caught, `a dawdling squirrel cost ${s.livesLost} lives to the owl`);
  s.run(3, (sh) => sh.state === 'playing');
  t.check(g.owl && !g.owl.go && g.trees[g.from].tx - g.owl.x === OWL_BACK, 'after a catch the owl is not back behind the tree');
  // following the search's line all the way, it can be outflown: the badge
  const s2 = G.start({ seed: 9, level: OWL_EVERY }), h = s2.game;
  const got = [];
  const unlock = s2.unlock; s2.unlock = (id) => { got.push(id); return unlock?.call(s2, id); };
  s2.run(1.5);
  for (let i = 0; i < h.trees.length - 1 && !h.landed; i++) {
    s2.hold(['action']); s2.run(1 / 120); s2.hold([]); s2.run(1, () => !!h.fly);
    if (!h.fly) break;
    const r = search(h.lv, { ...h.fly }, h.from), t0 = h.fly.t;
    for (let k = 0; k < 2400 && h.fly; k++) { s2.hold(r.plan[Math.floor((h.fly.t - t0) / PLAN_DT + 1e-9)] ? ['action'] : []); s2.run(1 / 120); }
    s2.hold([]); s2.run(1.2, () => !h.climb || !!h.landed);
  }
  t.check(!!h.landed && !h.caught && s2.livesLost === 0, `a quick, clean run was caught by the owl (lives lost ${s2.livesLost})`);
  t.check(got.includes('owl'), 'outflying the owl did not earn its badge');
}

// ── 11 · perfect landings, swinging boughs, firefly rings ──
{
  // land right in the middle of tree 1's branch: a Perfect
  const s = G.start({ seed: 6, level: 3 }), g = s.game, tr = g.trees[1];
  s.run(1.5); s.hold(['action']); s.run(1 / 120); s.hold([]); s.run(1, () => !!g.fly);
  const mid = (tr.land.x0 + tr.tx) / 2, before = s.score;
  Object.assign(g.fly, { x: mid, y: tr.land.y - BODY - 2, vx: 150, vy: 120 });
  s.run(0.2, () => !g.fly);
  t.check(g.from === 1 && g.streak === 1 && s.score - before >= (20 + 30) * 3, `a mid-branch landing was not a Perfect (streak ${g.streak}, +${s.score - before})`);
  t.check(perfectAt(tr, mid) && !perfectAt(tr, tr.land.x0 + 2), 'perfectAt is not the middle of the branch');
  // a swinging bough: where it hangs depends on the flight's moment
  let sw = null, lv = null;
  for (let seed = 1; seed <= 20 && !sw; seed++) { lv = G.start({ seed, level: SWAY_FROM + 3 }).game.lv; sw = lv.obs.find((o) => o.sw); }
  t.check(!!sw, 'no swinging bough found');
  if (sw) {
    const t1 = (Math.PI / 2 - sw.sw.ph) / sw.sw.w, tA = t1 < 0 ? t1 + 2 * Math.PI / sw.sw.w : t1;   // swung fully right
    const x = sw.x1 + sw.sw.a * 0.6, y = sw.y1 - 5;
    t.check(meets({ ...lv, trees: [], hawks: [] }, { x, y, t: tA }, y, -1) === 'bonk', 'a bough swung right did not knock a squirrel there');
    t.check(meets({ ...lv, trees: [], hawks: [] }, { x, y, t: tA + Math.PI / sw.sw.w }, y, -1) !== 'bonk', 'a bough swung left still knocked a squirrel on its right');
  }
  for (let seed = 1; seed <= 10; seed++) t.check(!G.start({ seed, level: SWAY_FROM - 1 }).game.obs.some((o) => o.sw), 'a swinging bough before level SWAY_FROM');
  // a firefly ring
  let r = null, s3 = null;
  for (let seed = 1; seed <= 20 && !r; seed++) { s3 = G.start({ seed, level: RING_FROM + 1 }); r = s3.game.rings.find((q) => q.gap === 0); }
  t.check(!!r, 'no firefly ring found');
  if (r) {
    const h = s3.game;
    s3.run(1.5); s3.hold(['action']); s3.run(1 / 120); s3.hold([]); s3.run(1, () => !!h.fly);
    const before3 = s3.score;
    Object.assign(h.fly, { x: r.x - 1, y: r.y }); s3.run(1 / 60);
    t.check(r.got && s3.score > before3, 'flying through a firefly ring did not score');
  }
  for (let seed = 1; seed <= 10; seed++) t.check(!G.start({ seed, level: RING_FROM - 1 }).game.rings.length, 'a firefly ring before level RING_FROM');
}

// ── 12 · two roads ──
{
  for (let seed = 1; seed <= 10; seed++) t.check(!G.start({ seed, level: ROUTE_FROM - 1 }).game.trees.some((q) => q.low), 'a low road before level ROUTE_FROM');
  // fly each road with the game's own flight
  let lv = null;
  for (let seed = 1; seed <= 20 && !lv; seed++) { const q = G.start({ seed, level: 8 }).game.lv; if (q.trees[1].low) lv = q; }
  t.check(!!lv, 'no two-road tree found');
  if (lv) for (const want of ['high', 'low']) {
    const r = search(lv, launch(lv, 0), 0, { want });
    const end = r && fly(lv, launch(lv, 0), 0, r.plan);
    t.check(end && end.end === 'land' && end.f.on === want, `the ${want} road did not land on its branch`);
  }
  // in the game: three low roads in a row, each with its bonus, then the badge; the trunk between the branches knocks
  let s = null;
  for (let seed = 1; seed <= 40 && !s; seed++) { const q = G.start({ seed, level: 12 }); if (q.game.trees.slice(1, 4).every((tr) => tr.low)) s = q; }
  t.check(!!s, 'no level with three low roads in a row');
  if (s) {
    const g = s.game, got = [];
    const u = s.unlock; s.unlock = (id) => { got.push(id); return u?.call(s, id); };
    for (let i = 1; i <= 3; i++) {
      s.run(6, () => g.waiting && !g.climb && g.from === i - 1);
      s.hold(['action']); s.run(1 / 120); s.hold([]); s.run(1, () => !!g.fly);
      const tr = g.trees[i], before = s.score;
      Object.assign(g.fly, { x: tr.low.x0 + 10, y: tr.low.y - BODY - 2, vx: 150, vy: 120 });
      s.run(0.2, () => !g.fly);
      t.check(g.from === i && s.score - before >= (20 + 40) * 12, `landing on tree ${i}'s low branch gave no Low Road bonus (+${s.score - before})`);
    }
    t.check(got.includes('lowroad'), 'three low roads in a row did not earn the Low Road badge');
    // the bare trunk between the branches
    s.run(6, () => g.waiting && !g.climb);
    s.hold(['action']); s.run(1 / 120); s.hold([]); s.run(1, () => !!g.fly);
    const tr = g.trees[g.from + 1];
    if (tr.low) {
      const lives = s.livesLost;
      Object.assign(g.fly, { x: tr.tx - BODY - 3, y: (tr.land.y + BELOW + tr.low.y - LOW_CATCH) / 2 - BODY, vx: 200, vy: 0 });
      s.run(3, () => s.livesLost > lives);
      t.check(s.livesLost === lives + 1, 'the bare trunk between the two branches did not knock the squirrel down');
    }
  }
  // a golden acorn scores more than a plain one
  let s4 = null, gq = null;
  for (let seed = 1; seed <= 20 && !gq; seed++) { s4 = G.start({ seed, level: 6 }); gq = s4.game.fruit.find((q) => q.gold && q.x < s4.game.trees[1].tx); }
  t.check(!!gq, 'no golden acorn found');
  if (gq) {
    const h = s4.game;
    s4.run(1.5); s4.hold(['action']); s4.run(1 / 120); s4.hold([]); s4.run(1, () => !!h.fly);
    h.pouch = Array(MAX_CARRY).fill(false); h.fly.load = MAX_CARRY;     // (full cheeks: eaten on the spot)
    const before = s4.score; Object.assign(h.fly, { x: gq.x, y: gq.y }); s4.run(1 / 60);
    t.check(gq.got && s4.score - before >= 60 * 6, `a golden acorn scored only ${s4.score - before}`);
  }
}

// ── 13 · carrying acorns ──
{
  // heavier glides sink faster
  const open = { trees: [], obs: [], drafts: [] }, a = { x: 0, y: 200, vx: 210, vy: 75, t: 0, load: 0 }, b = { ...a, load: MAX_CARRY };
  for (let k = 0; k < 240; k++) { stepFly(open, a, false); stepFly(open, b, false); }
  t.check(b.vy - a.vy > CARRY_SINK * MAX_CARRY * 0.8, `full cheeks sink at ${b.vy.toFixed(0)} px/s against ${a.vy.toFixed(0)} empty`);
  // pick up: into the cheeks, no points yet
  const s = G.start({ seed: 4, level: 2 }), g = s.game, q = g.fruit.find((x) => x.x < g.trees[1].tx);
  s.run(1.5); s.hold(['action']); s.run(1 / 120); s.hold([]); s.run(1, () => !!g.fly);
  const before = s.score; Object.assign(g.fly, { x: q.x, y: q.y }); s.run(1 / 60);
  t.check(q.got && g.pouch.length === 1 && g.fly.load === 1 && s.score === before, `an acorn did not go into the cheeks (pouch ${g.pouch.length}, +${s.score - before})`);
  // a fall drops them
  Object.assign(g.fly, { y: 600, vy: 300 }); s.run(4, () => s.livesLost > 0); s.run(2);
  t.check(s.livesLost === 1 && g.pouch.length === 0, 'a fall did not drop the carried acorns');
  // a hollow tree stashes them: six at once is Full Cheeks
  let s2 = null;
  for (let seed = 1; seed <= 20 && !s2; seed++) { const x = G.start({ seed, level: 7 }); if (x.game.trees[3]?.hollow) s2 = x; }
  t.check(!!s2, 'no hollow tree found');
  if (s2) {
    const h = s2.game, got = [];
    const u = s2.unlock; s2.unlock = (id) => { got.push(id); return u?.call(s2, id); };
    h.perch(2); h.cam = h.trees[2].tx - 100;
    s2.run(1.5); s2.hold(['action']); s2.run(1 / 120); s2.hold([]); s2.run(1, () => !!h.fly);
    h.pouch = Array(MAX_CARRY).fill(false); h.fly.load = MAX_CARRY;
    const tr = h.trees[3], b0 = s2.score;
    Object.assign(h.fly, { x: (tr.land.x0 + tr.tx) / 2, y: tr.land.y - BODY - 2, vx: 150, vy: 120 });
    s2.run(0.2, () => !h.fly);
    t.check(h.from === 3 && h.pouch.length === 0 && s2.score - b0 >= (40 * MAX_CARRY + 150) * 7, `the hollow did not stash six acorns (pouch ${h.pouch.length}, +${s2.score - b0})`);
    t.check(got.includes('stash'), 'six acorns at once did not earn Full Cheeks');
  }
}

t.done(`${runs} levels finished after a real mistake; leaping, diving, gliding, falls, boughs, landing, the nest, updrafts, hawks, wind, the Great Owl, perfect landings, swinging boughs, firefly rings, the two roads, carrying acorns and the seed all check out`);
