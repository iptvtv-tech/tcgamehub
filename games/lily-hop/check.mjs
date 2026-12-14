// node games/lily-hop/check.mjs [--levels N] [--seeds N]
// Checks the generated ponds of Lily Hop (pond.js):
//   · every pond can be cleared (the solver finds a way), its lotus is a pad, the frog starts elsewhere
//   · the pads fit the pond, never two on one square, and the count follows the curve (levelSpec)
//   · the way the generator drew is real: replaying the solver's hops from the start clears it
//   · the same seed builds the same pond (Daily Challenge)
//   · the pad types (double, leap, spin, drift) come in the numbers levelSpec asks for, never on the start
//     pad or the lotus
//   · THE CURVE (measure.mjs, the difficulty yardstick of this undo puzzle): ruinous hops on the way
//     through rise with the level (each level at least the one two before it, the last three at
//     least 3 above the first three), and none on the first two ponds
import { makePond, solve, hop, won, startState, levelSpec, laneSquares, MAX_PADS } from './pond.js';
import { level as measureLevel, GENTLE } from './measure.mjs';
import { makeRng } from '../../assets/js/rng.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const LEVELS = arg('--levels', 24), SEEDS = arg('--seeds', 8);
let bad = 0, n = 0;
const fail = (m) => { console.log(m); bad++; };
for (let L = 1; L <= LEVELS; L++) {
  const sp = levelSpec(L);
  for (let seed = 1; seed <= SEEDS; seed++) {
    const B = makePond(L, makeRng(seed * 104729 + L)); n++;
    const at = `L${L} seed ${seed}:`;
    if (B.pads.length !== sp.pads || B.pads.length > MAX_PADS) fail(`${at} ${B.pads.length} pads (wanted ${sp.pads})`);
    if (new Set(B.pads.map((p) => p.y * B.w + p.x)).size !== B.pads.length) fail(`${at} two pads on one square`);
    if (B.pads.some((p) => p.x < 0 || p.y < 0 || p.x >= B.w || p.y >= B.h)) fail(`${at} a pad off the pond`);
    if (B.start === B.lotus) fail(`${at} the frog starts on the lotus`);
    for (const k of ['double', 'leap', 'spin', 'drift']) {
      const got = B.pads.filter((p) => p.k === k).length;
      if (got !== sp[k]) fail(`${at} ${got} ${k} pads (wanted ${sp[k]})`);
    }
    if (B.pads[B.start].k || B.pads[B.lotus].k) fail(`${at} the start pad or the lotus has a pad type`);
    // a drifting pad's lane is its own: no other pad on it, no two lanes crossing, inside the pond
    const lanes = new Set();
    for (const p of B.pads.filter((q) => q.lane)) for (const [x, y] of laneSquares(p)) {
      if (x < 0 || y < 0 || x >= B.w || y >= B.h) fail(`${at} a drifting pad's lane leaves the pond`);
      if (lanes.has(y * B.w + x) || B.pads.some((q) => !q.lane && q.x === x && q.y === y)) fail(`${at} a drifting pad's lane runs over another pad or lane`);
      lanes.add(y * B.w + x);
    }
    const sol = solve(B);
    if (!sol) { fail(`${at} no way through`); continue; }
    let s = startState(B);
    for (const d of sol.moves) s = hop(B, s, d);
    if (!won(B, s)) fail(`${at} the solver's hops don't clear it`);
    const C = makePond(L, makeRng(seed * 104729 + L));
    if (JSON.stringify(C.pads) !== JSON.stringify(B.pads) || C.lotus !== B.lotus || C.start !== B.start) fail(`${at} the same seed built two ponds`);
  }
}
// the curve
const rows = [];
for (let L = 1; L <= Math.min(LEVELS, 20); L++) rows.push(measureLevel(L));
for (const r of rows) {
  if (GENTLE.includes(r.L) && r.ruinous > 0) fail(`pond ${r.L}: ${r.ruinous} ruinous hops on a teaching pond`);
  const two = rows.find((q) => q.L === r.L - 2);
  if (two && r.ruinous < two.ruinous) fail(`pond ${r.L}: ${r.ruinous.toFixed(1)} ruinous hops, fewer than pond ${two.L} (${two.ruinous.toFixed(1)})`);
}
const avg = (xs) => xs.reduce((a, r) => a + r.ruinous, 0) / xs.length;
if (rows.length >= 6 && avg(rows.slice(-3)) < avg(rows.slice(0, 3)) + 3) fail('the last three ponds are not clearly harder than the first three');
console.log(rows.map((r) => `L${r.L} ${r.pads.toFixed(0)} pads, ${r.ruinous.toFixed(1)} ruinous, ${Math.round(r.positions)} positions`).join('\n'));
console.log(bad ? `\n${bad} problem(s)` : `\nOK — ${n} ponds checked, the curve rises`);
process.exit(bad ? 1 : 0);
