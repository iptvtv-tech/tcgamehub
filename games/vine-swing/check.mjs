// node games/vine-swing/check.mjs [--levels 30] [--seeds 40]
// Proves every generated canopy can be crossed with the game's own physics (world.js):
//   · from every vine some release catches a vine further on (or lands on the treehouse), so
//     after a fall (back on the last vine held) the level can always be finished;
//   · the route from the first vine reaches the treehouse;
//   · every vine and its swing stay above the river, and the deck sits between canopy and river;
//   · release windows are never a hair's breadth: at least MIN_WIN rad of swing on every vine,
//     counting only releases that leave MIN_PRESS s to press in after every thorny vine has gone by;
//   · a snapping vine leaves at least SNAP_ROOM s to let go well, from either edge and the middle of
//     the window that reaches it; it is never the first or last two vines, never two in a row;
//   · thorny vines hang between the canopy and the river and are never on the first gap;
//   · the last vine's swing stays clear of the big tree behind the treehouse;
//   · LOW VINES (the low road, from level 3): never early or on the Monkey King's levels, never before a
//     snapping or swaying vine, above the river, reachable from the vine before (the low road) while the
//     next vine stays reachable over it (the high road), and from the low vine a release goes further on.
import { makeLevel, route, bestWindow, windows, snapRoom, levelSpec, ROUTE_FROM, RIVER, CANOPY, AMP, BODY, SNAP_ROOM, THORN_FROM, SNAP_FROM, CROC_FROM, BIRD_FROM, SWAY_FROM, BIRD_R, SWAY_A, FAIR_WIN } from './world.js';
import { makeRng } from '../../assets/js/rng.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', 30), SEEDS = arg('--seeds', 12);
const MIN_WIN = 0.1;
let bad = 0, n = 0, nLow = 0, nThorn = 0, nSnap = 0, nCroc = 0, nBird = 0, nSway = 0;
for (let level = 1; level <= LEVELS; level++) {
  const bonus = false;                                       // levels 5, 10, 15, 20 are the Monkey King's: ordinary canopies (the fruit swing is no longer played)
  let narrow = Infinity, sum = 0, cnt = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const lv = makeLevel(level, makeRng(seed * 7919 + level), bonus), { vines, thorns, goal } = lv;
    n++;
    const fail = (m) => { console.log(`L${level} seed ${seed}: ${m}`); bad++; };
    if (vines.length !== levelSpec(level, bonus).count) fail(`${vines.length} vines`);
    for (const v of vines) {
      if (v.y + v.L > RIVER - 60) fail(`vine ${v.i} hangs into the river`);
      if (v.y < CANOPY - 10) fail(`vine ${v.i} above the canopy`);
    }
    if (!(goal.y > CANOPY + 150 && goal.y < RIVER - 120)) fail(`deck at y ${goal.y.toFixed(0)}`);
    if (!route(lv)) fail('no route to the treehouse');
    const last = vines[vines.length - 1];
    if (last.x + last.L >= goal.x1) fail('the last vine can swing into the big tree');
    if (thorns.length && (bonus || level < THORN_FROM)) fail('thorny vines too early');
    for (const th of thorns) if (th.y + th.L > RIVER - 60 || th.x < vines[1].x) fail(`a thorny vine at x ${th.x.toFixed(0)} is out of place`);
    for (const v of vines) {
      if (!v.snap) continue;
      nSnap++;
      if (bonus || level < SNAP_FROM || v.i < 2 || v.i > vines.length - 3 || vines[v.i - 1].snap) fail(`vine ${v.i} snaps where it shouldn't`);
      const w = bestWindow(lv, vines[v.i - 1]);
      if (!w || w.to !== v.i) { fail(`snapping vine ${v.i} can't be reached`); continue; }
      for (const th of [w.lo, (w.lo + w.hi) / 2, w.hi]) if (snapRoom(lv, v.i, th) < SNAP_ROOM - 1e-9) fail(`snapping vine ${v.i}: too little time to let go`);
    }
    nThorn += thorns.length;
    // crocodiles: never early, and never leaping into the canopy
    const { crocs, birds } = lv;
    nCroc += crocs.length; nBird += birds.length;
    if (crocs.length && (bonus || level < CROC_FROM)) fail('crocodiles too early');
    for (const c of crocs) {
      if (c.reach < CANOPY + 100) fail(`a crocodile at x ${c.x.toFixed(0)} leaps into the canopy`);
      if (c.reach > RIVER - 50) fail(`a crocodile at x ${c.x.toFixed(0)} that can't reach anything`);
    }
    // birds: never early, and out of reach of the vines either side of their gap
    if (birds.length && (bonus || level < BIRD_FROM)) fail('birds too early');
    for (const q of birds) {
      const i = vines.findIndex((v) => v.x > q.x);
      for (const v of [vines[i - 1], vines[i]].filter(Boolean)) if (Math.hypot(q.x - v.x, q.y - v.y) <= v.L + BIRD_R + BODY) fail(`a bird at x ${q.x.toFixed(0)} is in vine ${v.i}'s swing`);
    }
    // swaying vines: never early, and one release still catches them wherever they have swung to
    for (const v of vines) {
      if (!v.sway) continue;
      nSway++;
      if (bonus || level < SWAY_FROM || v.snap || v.i === 0) fail(`vine ${v.i} sways where it shouldn't`);
      const at = (off) => { v.off = off; const ws = windows(lv, vines[v.i - 1]).filter((w) => w.to === v.i); delete v.off; return ws; };
      const a = at(-SWAY_A), b = at(SWAY_A);
      let both = 0;
      for (const x of a) for (const y of b) both = Math.max(both, Math.min(x.hi, y.hi) - Math.max(x.lo, y.lo));
      if (both < FAIR_WIN * 0.75 - 1e-9) fail(`swaying vine ${v.i}: no release catches it at both ends of its sway`);
    }
    for (const low of lv.lows) {
      nLow++;
      const k = Math.floor(low.i), next = vines[k + 1];
      if (level < ROUTE_FROM || level % 5 === 0) fail(`a low vine on level ${level}`);
      if (!next || next.snap || next.sway) fail(`low vine ${low.i} before a snapping or swaying vine`);
      if (low.y + low.L > RIVER - 60 || low.y < CANOPY + 40) fail(`low vine ${low.i} out of place`);
      const from = windows(lv, vines[k]);
      if (!from.some((w) => w.to === low.i && w.hi - w.lo >= MIN_WIN)) fail(`low vine ${low.i}: the low road can't be taken`);
      if (!from.some((w) => w.to === k + 1 && w.hi - w.lo >= MIN_WIN)) fail(`low vine ${low.i}: it blocks the high road`);
      const on = bestWindow(lv, low);
      if (!on || !(on.to === 'goal' || on.to > low.i) || on.hi - on.lo < MIN_WIN) fail(`low vine ${low.i}: no release goes further on`);
    }
    for (let i = 0; i < vines.length; i++) {
      const w = bestWindow(lv, vines[i]);
      if (!w) { fail(`vine ${i}: no release goes anywhere`); continue; }
      const size = w.hi - w.lo;
      if (size < MIN_WIN) fail(`vine ${i}: widest release window ${size.toFixed(2)} rad`);
      narrow = Math.min(narrow, size); sum += size; cnt++;
      if (w.lo < -AMP || w.hi > AMP) fail(`vine ${i}: window outside the swing`);
    }
  }
  console.log(`L${String(level).padStart(2)}${bonus ? ' ★' : '  '}: ${levelSpec(level, bonus).count} vines · release window ${(sum / cnt).toFixed(2)} rad avg, ${narrow.toFixed(2)} narrowest`);
}
console.log(bad ? `\n${bad} problem(s)` : `\nOK — ${n} canopies checked, ${nLow} low vines, ${nThorn} thorny vines, ${nSnap} snapping vines, ${nCroc} crocodiles, ${nBird} birds, ${nSway} swaying vines`);
process.exit(bad ? 1 : 0);
