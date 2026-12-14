// node games/canopy-glide/check.mjs [--levels 24] [--seeds 8]
// Proves every generated jungle can be crossed with the game's own flight (world.js):
//   · every gap has a line from its launch branch to the next tree's branch (search), with at least
//     MIN_ROOM px clear of everything that would knock the squirrel down, so after a fall (back on the
//     last tree) the level can always be finished;
//   · trees run left to right, the last one holds the nest, every branch sits between the canopy and
//     the floor, and the launch branch is never below the landing branch on the same tree;
//   · boughs hang from the canopy and snags stand on the floor, inside their own gap, never before
//     level SNAG_FROM; updrafts never before level DRAFT_FROM;
//   · every acorn is in the air between the trees;
//   · hawks never before level HAWK_FROM, each over a real gap, circling long enough to be seen before it
//     swoops and passing clear of the gap's own line; wind never before level WIND_FROM and never past
//     the level's strongest;
//   · boughs swing only from level SWAY_FROM, staying inside their gap at both ends of the swing, and
//     firefly rings (from level RING_FROM) sit on their own gap's line;
//   · the two roads (from level ROUTE_FROM): a tree's low branch sits well below its high one, above the
//     floor, never on the nest tree; where there is one, the search lands on EACH branch with MIN_ROOM to
//     spare (so either road can be taken); golden acorns only on low roads;
//   · carrying acorns: every STASH_EVERY-th tree (not the nest) has a hollow, and a squirrel with full
//     cheeks (MAX_CARRY acorns, the heaviest it gets) can still land on every gap.
import { STASH_EVERY, MAX_CARRY, ROUTE_FROM, makeLevel, search, launch, levelSpec, hawkAt, swayAt, CEIL, FLOOR, BODY, SNAG_FROM, DRAFT_FROM, RING_FROM, SWAY_FROM, HAWK_FROM, WIND_FROM, HAWK_SPAN, HAWK_R, MIN_ROOM } from './world.js';
import { makeRng } from '../../assets/js/rng.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', 24), SEEDS = arg('--seeds', 8);
let bad = 0, n = 0, gaps = 0, hawks = 0;
for (let level = 1; level <= LEVELS; level++) {
  let least = Infinity, sum = 0, cnt = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const lv = makeLevel(level, makeRng(seed * 7919 + level)), { trees, obs, drafts, fruit } = lv;
    n++; hawks += lv.hawks.length;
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
      const A = o.sw ? o.sw.a : 0;
      if (i < 1 || o.x1 + A >= trees[i].land.x0 || o.x0 - A <= trees[i - 1].tx + 34) fail(`a ${o.kind} at x ${o.x0.toFixed(0)} is out of its gap`);
      if (o.sw && (level < SWAY_FROM || o.kind !== 'bough')) fail(`a swinging ${o.kind} on level ${level}`);
      if (o.gap !== i - 1) fail(`a ${o.kind} at x ${o.x0.toFixed(0)} thinks it is in gap ${o.gap}`);
    }
    const sp = levelSpec(level);
    if (lv.hawks.length && level < HAWK_FROM) fail('hawks too early');
    if (lv.winds.length && level < WIND_FROM) fail('wind too early');
    for (const w of lv.winds) if (Math.abs(w.w) > sp.wind + 1e-9) fail(`a wind of ${w.w.toFixed(0)} px/s`);
    for (const h of lv.hawks) {
      if (!(h.gap >= 0 && h.gap < trees.length - 1)) { fail(`a hawk over gap ${h.gap}`); continue; }
      if (h.tp - HAWK_SPAN <= 0.3) fail(`gap ${h.gap}: a hawk swoops ${(h.tp - HAWK_SPAN).toFixed(2)} s after the leap`);
      const line = lv.lines[h.gap];
      for (const p of line) if (Math.abs(p.t - h.tp) <= HAWK_SPAN) { const q = hawkAt(h, p.t); if (Math.hypot(q.x - p.x, q.y - p.y) < BODY + HAWK_R + sp.margin * 0.6 - 0.5) { fail(`gap ${h.gap}: a hawk crosses the gap's own line`); break; } }
    }
    if (lv.rings.length && level < RING_FROM) fail('firefly rings too early');
    for (const r of lv.rings) {
      const line = lv.lines[r.gap];
      if (!line || !line.some((p) => Math.hypot(p.x - r.x, p.y - r.y) < 18)) fail(`a firefly ring at x ${r.x.toFixed(0)} is off its gap's line`);
    }
    for (const q of fruit) if (q.y < CEIL || q.y > FLOOR) fail(`an acorn at y ${q.y.toFixed(0)}`);
    for (const t of trees) if (t.low) {
      if (level < ROUTE_FROM) fail('a low road too early');
      if (t.nest) fail('a low road to the nest');
      if (t.low.y < t.land.y + 100 || t.low.y > FLOOR - 70) fail(`tree ${t.i}'s low branch at y ${t.low.y.toFixed(0)} (high at ${t.land.y.toFixed(0)})`);
    }
    if (fruit.some((q) => q.gold) && !trees.some((t) => t.low)) fail('golden acorns with no low road');
    for (let i = 0; i < trees.length - 1; i++) {
      gaps++;
      const r = search(lv, launch(lv, i), i, { want: 'high' });
      if (!r) { fail(`no line from tree ${i} to tree ${i + 1}'s high branch`); continue; }
      if (r.room < MIN_ROOM) fail(`gap ${i}: only ${r.room.toFixed(0)} px of room`);
      const heavy = search(lv, launch(lv, i, MAX_CARRY), i);
      if (!heavy || heavy.room < 0) fail(`gap ${i}: full cheeks cannot land`);
      if (!!trees[i + 1].hollow !== (!trees[i + 1].nest && (i + 1) % STASH_EVERY === 0)) fail(`tree ${i + 1}'s hollow`);
      if (trees[i + 1].low) {
        const r2 = search(lv, launch(lv, i), i, { want: 'low' });
        if (!r2 || r2.room < MIN_ROOM) fail(`gap ${i}: the low road ${r2 ? `has only ${r2.room.toFixed(0)} px of room` : 'cannot be flown'}`);
      }
      least = Math.min(least, r.room); sum += r.room; cnt++;
    }
  }
  console.log(`L${String(level).padStart(2)}: ${levelSpec(level).gaps} glides · room ${(sum / cnt).toFixed(0)} px avg, ${least.toFixed(0)} least`);
}
console.log(bad ? `\n${bad} problem(s)` : `\nOK — ${n} jungles checked, ${gaps} glides, every one with a line to the next branch, ${hawks} hawks`);
process.exit(bad ? 1 : 0);
