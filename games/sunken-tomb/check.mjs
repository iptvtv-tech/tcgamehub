// node games/sunken-tomb/check.mjs
// The chamber checker. For every chamber it proves:
//   1 · the map is sound: rows of one length, walled all round (the stairs may be in the wall), one Iceman, one stairs, every door
//       has plates of its letter and every plate a door, no stone starts on the stairs or in water
//   2 · it can be escaped: the solver (rules.js solve) finds a way out, and the fewest moves out is
//       exactly the chamber's par (the three-star mark the player sees)
//   3 · it is a puzzle: par is at least 8 moves, and with every stone taken away there is no way out
//       (the stones are needed)
//   4 · it teaches what it says: on the solver's route a stone opens a door (where there is one), water
//       freezes (from chamber 3), a stone sinks (chamber 4), and he slides on ice (chamber 5)
import { ROOMS, FINAL_ROOM } from './rooms.js';
import { startState, move, solve, doorOpen, DIR_NAMES, WALL, WATER, STAIRS } from './rules.js';

const problems = [];
const fail = (m) => problems.push(m);
const TEACH = { 3: ['freeze'], 4: ['freeze', 'sink'], 5: ['slide'] };
let totalStates = 0;

for (let n = 1; n <= FINAL_ROOM; n++) {
  const R = ROOMS[n], tag = `chamber ${n} (${R?.name})`;
  if (!R) { fail(`chamber ${n}: missing`); continue; }
  // 1
  if (R.rows.some((r) => r.length !== R.w)) fail(`${tag}: rows of different lengths`);
  for (let i = 0; i < R.tiles.length; i++) {
    const x = i % R.w, y = Math.floor(i / R.w), edge = x === 0 || y === 0 || x === R.w - 1 || y === R.h - 1;
    if (edge && R.tiles[i] !== WALL && R.tiles[i] !== STAIRS) fail(`${tag}: the edge at (${x},${y}) is open`);
  }
  if ((R.rows.join('').match(/[@+]/g) || []).length !== 1) fail(`${tag}: not exactly one Iceman`);
  if (R.tiles.filter((t) => t === STAIRS).length !== 1) fail(`${tag}: not exactly one stairs`);
  for (const L of 'abc') {
    const plates = R.tiles.filter((t) => t === L).length, doors = R.tiles.filter((t) => t === L.toUpperCase()).length;
    if (plates && !doors) fail(`${tag}: plate ${L} opens no door`);
    if (doors && !plates) fail(`${tag}: door ${L.toUpperCase()} has no plate`);
  }
  for (const i of R.blocks) if ([STAIRS, WATER].includes(R.tiles[i])) fail(`${tag}: a stone starts on ${R.tiles[i] === STAIRS ? 'the stairs' : 'water'}`);
  // 2
  const t0 = Date.now(), sol = solve(R);
  if (!sol) { fail(`${tag}: no way out`); continue; }
  totalStates += sol.states;
  if (sol.par !== R.par) fail(`${tag}: par is ${R.par} but the fewest moves out is ${sol.par} (${sol.moves.map((d) => d[0].toUpperCase()).join('')})`);
  // 3
  if (sol.par < 8) fail(`${tag}: par ${sol.par} is too short for a puzzle`);
  const free = solve({ ...R, blocks: [] }, { ...startState(R), blocks: [] });
  if (free) fail(`${tag}: with every stone gone he still gets out (${free.par} moves): the stones are not needed`);
  // 4
  let s = startState(R), opened = false;
  const seen = { freeze: false, sink: false, slide: false };
  for (const d of sol.moves) {
    const r = move(R, s, d);
    if (r.froze.length) seen.freeze = true;
    if (r.push?.sank) seen.sink = true;
    if (r.path.length > 1) seen.slide = true;
    for (let i = 0; i < R.tiles.length; i++) if ('ABC'.includes(R.tiles[i]) && !doorOpen(R, s, i) && doorOpen(R, r.state, i) && r.state.p !== i) {
      const L = R.tiles[i].toLowerCase();
      if (r.state.tiles.some((t, j) => t === L && r.state.blocks.includes(j))) opened = true;
    }
    s = r.state;
  }
  if (!opened && R.tiles.some((t) => 'ABC'.includes(t))) fail(`${tag}: no stone ever opens a door on the way out`);
  for (const k of TEACH[n] || []) if (!seen[k]) fail(`${tag}: the way out never ${k === 'freeze' ? 'freezes water' : k === 'sink' ? 'sinks a stone' : 'slides on ice'}`);
  if (DIR_NAMES.length !== 4) fail('four directions');
  console.log(`  chamber ${String(n).padStart(2)} ${R.name.padEnd(18)} par ${String(sol.par).padStart(3)}  ${String(sol.states).padStart(7)} states  ${Date.now() - t0} ms`);
}

if (problems.length) { console.log(`\n✗ ${problems.length} problem(s):`); for (const p of problems) console.log(`  · ${p}`); process.exit(1); }
console.log(`\n✓ sunken-tomb: ${FINAL_ROOM} chambers sound, each escapable in exactly its par, and each teaches its trick (${totalStates} states searched)`);
