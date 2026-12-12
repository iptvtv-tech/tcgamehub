// node games/canopy-glide/check.mjs [--levels 24] [--seeds 8]
// Proves every generated jungle can be crossed with the game's own flight (world.js):
//   · every gap has a line from its launch branch to the next tree's branch (search), with at least
//     MIN_ROOM px clear of everything that would knock the squirrel down, so after a fall (back on the
//     last tree) the level can always be finished;
//   · trees run left to right, the last one holds the nest, every branch sits between the canopy and
//     the floor, and the launch branch is never below the landing branch on the same tree;
//   · boughs hang from the canopy and snags stand on the floor, inside their own gap, never before
//     level SNAG_FROM; updrafts never before level DRAFT_FROM;
//   · every acorn is in the air between the trees.
import { makeLevel, search, launch, levelSpec, CEIL, FLOOR, SNAG_FROM, DRAFT_FROM, MIN_ROOM } from './world.js';
import { makeRng } from '../../assets/js/rng.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', 24), SEEDS = arg('--seeds', 8);
let bad = 0, n = 0, gaps = 0;
for (let level = 1; level <= LEVELS; level++) {
  let least = Infinity, sum = 0, cnt = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const lv = makeLevel(level, makeRng(seed * 7919 + level)), { trees, obs, drafts, fruit } = lv;
    n++;
    const fail = (m) => { console.log(`L${level} seed ${seed}: ${m}`); bad++; };
    if (trees.length !== levelSpec(level).gaps + 1) fail(`${trees.length} trees`);
    if (!trees[trees.length - 1].nest || trees.slice(0, -1).some((t) => t.nest)) fail('the nest is not (only) on the last tree');
    for (let i = 1; i < trees.length; i++) {
      const t = trees[i];
      if (t.tx <= trees[i - 1].tx + 200) fail(`tree ${i} is too close to the one before`);
      if (t.land.y < CEIL + 100 || t.land.y > FLOOR - 80) fail(`tree ${i}'s branch at y ${t.land.y.toFixed(0)}`);
      if (t.launch && t.launch.y > t.land.y) fail(`tree ${i} launches from below where it lands`);
    }
    if (obs.length && level < SNAG_FROM) fail('boughs or snags too early');
    if (drafts.length && level < DRAFT_FROM) fail('updrafts too early');
    for (const o of obs) {
      if (o.kind === 'bough' ? o.y0 > CEIL : o.y1 < FLOOR) fail(`a ${o.kind} at x ${o.x0.toFixed(0)} floats`);
      const i = trees.findIndex((t) => t.tx > o.x0);
      if (i < 1 || o.x1 >= trees[i].land.x0 || o.x0 <= trees[i - 1].tx + 34) fail(`a ${o.kind} at x ${o.x0.toFixed(0)} is out of its gap`);
    }
    for (const q of fruit) if (q.y < CEIL || q.y > FLOOR) fail(`an acorn at y ${q.y.toFixed(0)}`);
    for (let i = 0; i < trees.length - 1; i++) {
      gaps++;
      const r = search(lv, launch(lv, i), i);
      if (!r) { fail(`no line from tree ${i} to tree ${i + 1}`); continue; }
      if (r.room < MIN_ROOM) fail(`gap ${i}: only ${r.room.toFixed(0)} px of room`);
      least = Math.min(least, r.room); sum += r.room; cnt++;
    }
  }
  console.log(`L${String(level).padStart(2)}: ${levelSpec(level).gaps} glides · room ${(sum / cnt).toFixed(0)} px avg, ${least.toFixed(0)} least`);
}
console.log(bad ? `\n${bad} problem(s)` : `\nOK — ${n} jungles checked, ${gaps} glides, every one with a line to the next branch`);
process.exit(bad ? 1 : 0);
