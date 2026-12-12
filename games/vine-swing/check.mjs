// node games/vine-swing/check.mjs [--levels 30] [--seeds 40]
// Proves every generated canopy can be crossed with the game's own physics (world.js):
//   · from every vine some release catches a vine further on (or lands on the treehouse), so
//     after a fall (back on the last vine held) the level can always be finished;
//   · the route from the first vine reaches the treehouse;
//   · every vine and its swing stay above the river, and the deck sits between canopy and river;
//   · release windows are never a hair's breadth: at least MIN_WIN rad of swing on every vine.
import { makeLevel, route, bestWindow, levelSpec, RIVER, CANOPY, AMP } from './world.js';
import { makeRng } from '../../assets/js/rng.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', 30), SEEDS = arg('--seeds', 20);
const MIN_WIN = 0.1;
let bad = 0, n = 0;
for (let level = 1; level <= LEVELS; level++) {
  const bonus = level % 5 === 0;
  let narrow = Infinity, sum = 0, cnt = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { vines, goal } = makeLevel(level, makeRng(seed * 7919 + level), bonus);
    n++;
    const fail = (m) => { console.log(`L${level} seed ${seed}: ${m}`); bad++; };
    if (vines.length !== levelSpec(level, bonus).count) fail(`${vines.length} vines`);
    for (const v of vines) {
      if (v.y + v.L > RIVER - 60) fail(`vine ${v.i} hangs into the river`);
      if (v.y < CANOPY - 10) fail(`vine ${v.i} above the canopy`);
    }
    if (!(goal.y > CANOPY + 150 && goal.y < RIVER - 120)) fail(`deck at y ${goal.y.toFixed(0)}`);
    if (!route(vines, goal)) fail('no route to the treehouse');
    for (let i = 0; i < vines.length; i++) {
      const w = bestWindow(vines, i === vines.length - 1 ? goal : null, vines[i]);
      if (!w) { fail(`vine ${i}: no release goes anywhere`); continue; }
      const size = w.hi - w.lo;
      if (size < MIN_WIN) fail(`vine ${i}: widest release window ${size.toFixed(2)} rad`);
      narrow = Math.min(narrow, size); sum += size; cnt++;
      if (w.lo < -AMP || w.hi > AMP) fail(`vine ${i}: window outside the swing`);
    }
  }
  console.log(`L${String(level).padStart(2)}${bonus ? ' ★' : '  '}: ${levelSpec(level, bonus).count} vines · release window ${(sum / cnt).toFixed(2)} rad avg, ${narrow.toFixed(2)} narrowest`);
}
console.log(bad ? `\n${bad} problem(s)` : `\nOK — ${n} canopies checked`);
process.exit(bad ? 1 : 0);
