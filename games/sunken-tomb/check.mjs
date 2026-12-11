// node games/sunken-tomb/check.mjs
// The chamber checker. For every chamber it proves:
//   1 · the map is sound: rows of one length, walled all round (stairs, dart walls, sun windows and
//       crystals may be in it), one Iceman, one stairs, every door
//       has plates of its letter and every plate a door, no stone starts on the stairs or in water
//   2 · it can be escaped: the solver (rules.js solve) finds a way out, and the fewest moves out is
//       exactly the chamber's par (the three-star mark the player sees)
//   3 · it is a puzzle: par is at least 8 moves, and with every stone taken away there is no way out
//       (the stones are needed), except where the light is the puzzle (a chamber with sun windows)
//   4 · it teaches what it says: on the solver's route a stone opens a door (where there is one, unless
//       the way out is through a light door instead), water
//       freezes (from chamber 3), a stone sinks (chamber 4), and he slides on ice (chamber 5)
//   5 · (section 2) its traps matter: with the spikes taken away (or the dart walls, or the springs)
//       the way out is shorter, so the beat changes the route; a stone shields him from a dart on the
//       way; the boulder is needed (no way out without it) and the route trips it; the flood spreads
//       on the way; and no chamber has a trap that the solver's route never meets
//   6 · (section 3) its light matters: the way out goes through a light door (from chamber 11); the
//       crystal lights up on the way where it starts dark; a mirror is turned (12, 15); sunlight melts
//       ice on the way (13, 15); and the Iceman's own shadow makes the way longer (14): without it the
//       chamber would be easier
//   7 · (11 Dec 2026) the curve (measure.mjs): from chamber 2 on, a move on the way out can ruin the
//       chamber (no way out after it without UNDO or RESTART), except chamber 11, the gentle first
//       light chamber; and the last three chambers have at least as many such steps as the first three
import { ROOMS, FINAL_ROOM } from './rooms.js';
import { startState, move, solve, doorOpen, parseRoom, dartPath, DIR_NAMES, WALL, WATER, STAIRS } from './rules.js';
import { measure } from './measure.mjs';

const problems = [];
const fail = (m) => problems.push(m);
const TEACH = { 3: ['freeze'], 4: ['freeze', 'sink'], 5: ['slide'], 6: ['spikes'], 7: ['darts', 'shield'], 8: ['boulder'], 9: ['freeze', 'flood'], 10: ['spikes', 'shield', 'boulder'],
  11: ['light', 'lightup'], 12: ['light', 'lightup', 'mirror'], 13: ['light', 'sink', 'melt'], 14: ['light', 'shadow'], 15: ['light', 'lightup', 'mirror', 'sink', 'melt'] };
const SAID = { freeze: 'freezes water', sink: 'sinks a stone', slide: 'slides on ice', shield: 'has a stone stop a dart meant for him', flood: 'sees the flood spread', trip: 'trips the boulder',
  light: 'goes through a light door', lightup: 'lights the crystal', mirror: 'turns a mirror', melt: 'melts any ice' };
/** The chamber's map with some of its traps taken out, solved. */
const without = (R, f) => { const rr = parseRoom(R.rows.map(f)); return solve(rr, undefined, 1500000); };
let totalStates = 0;

for (let n = 1; n <= FINAL_ROOM; n++) {
  const R = ROOMS[n], tag = `chamber ${n} (${R?.name})`;
  if (!R) { fail(`chamber ${n}: missing`); continue; }
  // 1
  if (R.rows.some((r) => r.length !== R.w)) fail(`${tag}: rows of different lengths`);
  for (let i = 0; i < R.tiles.length; i++) {
    const x = i % R.w, y = Math.floor(i / R.w), edge = x === 0 || y === 0 || x === R.w - 1 || y === R.h - 1;
    if (edge && !['#', '<', '>', 'S', 'O', 'x'].includes(R.tiles[i])) fail(`${tag}: the edge at (${x},${y}) is open`);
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
  if (!R.windows.length) {
    const free = solve({ ...R, blocks: [] }, { ...startState(R), blocks: [] });
    if (free) fail(`${tag}: with every stone gone he still gets out (${free.par} moves): the stones are not needed`);
  }
  // 4
  let s = startState(R), opened = false;
  const seen = { freeze: false, sink: false, slide: false, shield: false, flood: false, trip: false, light: false, lightup: false, mirror: false, melt: false };
  for (const d of sol.moves) {
    const r = move(R, s, d);
    if (r.froze.length) seen.freeze = true;
    if (r.push?.sank) seen.sink = true;
    if (r.path.length > 1) seen.slide = true;
    if (r.flooded.length) seen.flood = true;
    if (r.tripped) seen.trip = true;
    if (r.turned != null) seen.mirror = true;
    if (r.melted.length) seen.melt = true;
    if (r.state.lit.length > s.lit.length) seen.lightup = true;
    if (R.tiles[r.state.p] === 'X') seen.light = true;
    for (const q of r.darts) {
      const open = dartPath(R, { ...r.state, blocks: [], boulders: [] }, q.from);
      if (open.includes(r.state.p) && !q.path.includes(r.state.p)) seen.shield = true;
    }
    for (let i = 0; i < R.tiles.length; i++) if ('ABC'.includes(R.tiles[i]) && !doorOpen(R, s, i) && doorOpen(R, r.state, i) && r.state.p !== i) {
      const L = R.tiles[i].toLowerCase();
      if (r.state.tiles.some((t, j) => t === L && (r.state.blocks.includes(j) || r.state.boulders.some((b) => b.i === j)))) opened = true;
    }
    s = r.state;
  }
  if (!opened && R.tiles.some((t) => 'ABC'.includes(t)) && !seen.light) fail(`${tag}: no stone ever opens a door on the way out`);
  const teach = TEACH[n] || [];
  for (const k of teach.filter((q) => SAID[q])) if (!seen[k]) fail(`${tag}: the way out never ${SAID[k]}`);
  // 5
  const has = { spikes: R.tiles.includes('^'), darts: R.tiles.some((t) => t === '<' || t === '>'), springs: R.springs, boulder: R.boulders.length > 0 };
  if (has.spikes && !teach.includes('spikes')) fail(`${tag}: it has spikes, but says nothing about them`);
  if (has.darts && !teach.includes('darts') && !teach.includes('shield')) fail(`${tag}: it has darts, but says nothing about them`);
  if (has.springs && !teach.includes('flood')) fail(`${tag}: it has a spring, but says nothing about it`);
  if (has.boulder && !teach.includes('boulder')) fail(`${tag}: it has a boulder, but says nothing about it`);
  if (teach.includes('spikes')) { const w = without(R, (r) => r.replace(/\^/g, '.')); if (!w || w.par >= sol.par) fail(`${tag}: the spikes change nothing (par ${w?.par} without them)`); }
  if (teach.includes('darts')) { const w = without(R, (r) => r.replace(/[<>]/g, '#')); if (!w || w.par >= sol.par) fail(`${tag}: the darts change nothing (par ${w?.par} without them)`); }
  if (teach.includes('flood')) { const w = without(R, (r) => r.replace(/w/g, '#')); if (!w || w.par === sol.par) fail(`${tag}: the flood changes nothing (par ${w?.par} without it)`); }
  if (R.windows.length && !teach.includes('light')) fail(`${tag}: it has a sun window, but says nothing about the light`);
  if (teach.includes('shadow')) { const w = solve({ ...R, noShadow: true }, undefined, 1500000); if (!w || w.par >= sol.par) fail(`${tag}: his shadow changes nothing (par ${w?.par} without it)`); }
  if (teach.includes('boulder')) {
    if (!seen.trip) fail(`${tag}: the way out never trips the boulder`);
    if (without(R, (r) => r.replace(/[2468]/g, '.'))) fail(`${tag}: there is a way out without the boulder`);
  }
  if (DIR_NAMES.length !== 4) fail('four directions');
  console.log(`  chamber ${String(n).padStart(2)} ${R.name.padEnd(18)} par ${String(sol.par).padStart(3)}  ${String(sol.states).padStart(7)} states  ${Date.now() - t0} ms`);
}

// 7
const M = measure();
for (const note of M.notes) fail(note);
if (problems.length) { console.log(`\n✗ ${problems.length} problem(s):`); for (const p of problems) console.log(`  · ${p}`); process.exit(1); }
console.log(`\n✓ sunken-tomb: ${FINAL_ROOM} chambers sound, each escapable in exactly its par, and each teaches its trick (${totalStates} states searched); from chamber 2 on (but the gentle chamber 11) a move on the way out can ruin it, and the last three chambers have ${M.levels.slice(-3).map((r) => r.ruinous).join('/')} such steps against ${M.levels.slice(0, 3).map((r) => r.ruinous).join('/')} for the first three`);
