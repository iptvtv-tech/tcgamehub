// node games/ember-siege/check.mjs [--levels 20] [--seeds 40]
// Proves every generated fortress (world.js makeLevel) can be played to the end:
//   · the grid is closed (walls all round) and the start square is open;
//   · every imp, pick-up and the lift stand on open floor that can be walked to from the start;
//   · the level has the spec's number of imps (and sparks), none on the start, the lift or each other,
//     none within 5 squares' walk of the start, and the lift is the square furthest from the start;
//   · boss levels (5, 10, 15, 20) are the Warden's hall: one Warden, at least 8 squares from the start;
//   · nothing shares a square with the lift, and no two pick-ups share a square;
//   · canSee (what an imp sees, what a snowball reaches) is the same both ways along every line tried.
import { makeLevel, distances, canSee, open, isBoss, POWERS, FINAL_LEVEL } from './world.js';
import { makeRng } from '../../assets/js/rng.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', FINAL_LEVEL), SEEDS = arg('--seeds', 40);
let bad = 0, n = 0, imps = 0, lines = 0;
for (let level = 1; level <= LEVELS; level++) {
  for (let seed = 1; seed <= SEEDS; seed++) {
    const lv = makeLevel(level, makeRng(seed * 7919 + level)), m = lv.map, W = lv.gw, sp = lv.spec, boss = isBoss(level);
    const sx = Math.floor(lv.start.x), sy = Math.floor(lv.start.y);
    const fail = (msg) => { if (bad < 40) console.log(`level ${level} seed ${seed}: ${msg}`); bad++; };
    n++; imps += lv.imps.length;
    for (let i = 0; i < W; i++) if (open(m, i, 0) || open(m, 0, i) || open(m, i, W - 1) || open(m, W - 1, i)) { fail('the outer wall has a gap'); break; }
    if (!open(m, sx, sy)) fail('the start is a wall');
    const d = distances(m, sx, sy), at = (x, y) => d[y * W + x];
    let far = 0; for (const v of d) if (v > far) far = v;
    if (at(lv.exit.x, lv.exit.y) < 0) fail('the lift cannot be reached');
    if (!boss && at(lv.exit.x, lv.exit.y) !== far) fail(`the lift is ${at(lv.exit.x, lv.exit.y)} squares from the start, the furthest square ${far}`);
    if (lv.imps.length !== sp.imps) fail(`${lv.imps.length} imps, want ${sp.imps}`);
    if (lv.imps.filter((q) => q.kind === 'spark').length !== sp.sparks) fail('wrong number of sparks');
    if (lv.imps.filter((q) => q.kind === 'brute').length !== sp.brutes) fail('wrong number of brutes');
    if (boss !== (lv.imps.filter((q) => q.kind === 'boss').length === 1) || (boss && !lv.boss)) fail('the Warden is missing or out of place');
    if (lv.items.filter((it) => POWERS.includes(it.kind)).length !== sp.powers) fail(`want ${sp.powers} power-ups`);
    const keys = new Set();
    for (const q of lv.imps) {
      const k = `${q.x},${q.y}`;
      if (!open(m, q.x, q.y) || at(q.x, q.y) < 0) fail(`an imp at ${k} is in a wall or out of reach`);
      if (at(q.x, q.y) < (boss ? 8 : 5)) fail(`an imp at ${k} is only ${at(q.x, q.y)} squares from the start`);
      if (q.x === lv.exit.x && q.y === lv.exit.y) fail('an imp stands on the lift');
      if (keys.has(k)) fail(`two imps on ${k}`);
      keys.add(k);
    }
    const items = new Set();
    for (const it of lv.items) {
      const x = Math.floor(it.x), y = Math.floor(it.y), k = `${x},${y}`;
      if (!open(m, x, y) || at(x, y) < 0) fail(`a ${it.kind} at ${k} is in a wall or out of reach`);
      if (x === lv.exit.x && y === lv.exit.y) fail(`a ${it.kind} is on the lift`);
      if (items.has(k)) fail(`two pick-ups on ${k}`);
      items.add(k);
    }
    if (lv.items.filter((it) => it.kind === 'heart').length > sp.hearts) fail('too many hearts');
    // sight works the same both ways
    const r = makeRng(seed);
    for (let k = 0; k < 60; k++) {
      const ax = r.range(1, W - 1), ay = r.range(1, W - 1), bx = r.range(1, W - 1), by = r.range(1, W - 1);
      if (!open(m, Math.floor(ax), Math.floor(ay)) || !open(m, Math.floor(bx), Math.floor(by))) continue;
      lines++;
      if (canSee(m, ax, ay, bx, by) !== canSee(m, bx, by, ax, ay)) { fail(`sight differs both ways between (${ax.toFixed(2)}, ${ay.toFixed(2)}) and (${bx.toFixed(2)}, ${by.toFixed(2)})`); break; }
    }
  }
}
if (bad) { console.log(`✗ ember-siege check: ${bad} problem(s)`); process.exit(1); }
console.log(`✓ ember-siege check — ${n} fortresses, ${imps} imps, every one reachable; ${lines} sight lines the same both ways`);
