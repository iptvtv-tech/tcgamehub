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
//   · the last vine's swing stays clear of the big tree behind the treehouse.
import { makeLevel, route, bestWindow, snapRoom, levelSpec, RIVER, CANOPY, AMP, SNAP_ROOM, THORN_FROM, SNAP_FROM } from './world.js';
import { makeRng } from '../../assets/js/rng.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', 30), SEEDS = arg('--seeds', 12);
const MIN_WIN = 0.1;
let bad = 0, n = 0, nThorn = 0, nSnap = 0;
for (let level = 1; level <= LEVELS; level++) {
  const bonus = level % 5 === 0;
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
console.log(bad ? `\n${bad} problem(s)` : `\nOK — ${n} canopies checked, ${nThorn} thorny vines, ${nSnap} snapping vines`);
process.exit(bad ? 1 : 0);
