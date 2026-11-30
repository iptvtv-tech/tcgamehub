// ─────────────────────────────────────────────────────────────
//  SUNKEN TOMB — the chambers, hand-made. Each one's par (the fewest moves out) is found by the
//  solver in rules.js; check.mjs proves every chamber can be escaped and that its par is right.
//  '#' wall · '.' floor · '~' water · '_' ice · 'S' stairs · 'a' plate · 'A' door
//  '@' the Iceman · '$' a block · '*' a block on a plate · '+' the Iceman on a plate
//  '^' spikes · '<' '>' a dart wall · '!' a trip flagstone · 'w' a spring · '8' '2' '4' '6' a boulder
//  that a trip sets rolling up, down, left or right (as on a number pad)
// ─────────────────────────────────────────────────────────────
import { parseRoom } from './rules.js';

const room = (name, par, rows, hint) => ({ name, par, rows, hint, ...parseRoom(rows) });

export const ROOMS = [
  null,
  // 1 · push the stone onto the plate: the door opens
  room('The Way Down', 8, [
    '#########',
    '#@..#...#',
    '#.$.A.S.#',
    '#...#...#',
    '#.a.#...#',
    '#########',
  ], 'Push the stone onto the plate to open the door.'),
  // 2 · two plates, one door: and never push a stone into a corner
  room('Two Stones', 20, [
    '##########',
    '#........#',
    '#.$....$.#',
    '#@.......#',
    '#.a....a.#',
    '####A#####',
    '#...S....#',
    '##########',
  ], 'Both plates hold the door open. Never push a stone into a corner!'),
  // 3 · water: step next to it and it freezes; ice is slippery
  room('The Flooded Hall', 16, [
    '##########',
    '#@..~~~..#',
    '#.$.~~~.a#',
    '#...~~~..#',
    '##A#######',
    '##S#######',
  ], 'Water next to you freezes. Ice is slippery: you, and the stones, slide until something stops you.'),
  // 4 · a stone pushed into water sinks and makes floor; on ice it slides (freeze first, then sink)
  room('Sinking Stones', 14, [
    '############',
    '#.....~~~~~#',
    '#.$.$.#S####',
    '#@....######',
    '############',
  ], 'A stone pushed into water sinks and fills it. On ice, a stone slides.'),
  // 5 · an ice floor: use the stones to stop your slide
  room('The Slide', 16, [
    '##########',
    '#@.______#',
    '#..__.___#',
    '#$.__$___#',
    '#.a______#',
    '#####A####',
    '#.._____S#',
    '##########',
  ], 'On the ice you slide until something stops you. Stones make good stoppers.'),
  // ── section 2: traps and the flood. Every third move the traps strike. ──
  // 6 · spikes: be on the safe tiles when the beat strikes
  room('Spike Hall', 24, [
    '############',
    '#@..A.^^.^^#',
    '#.$.######.#',
    '#..a#S^^.^^#',
    '############',
  ], 'Every third move the spikes rise. Watch the beat, and be off them when it strikes.'),
  // 7 · darts: a stone in the row is a shield
  room('The Dart Gallery', 17, [
    '###########',
    '#@.....####',
    '>.......AS#',
    '#....$.####',
    '#.$....####',
    '#....a.####',
    '###########',
  ], 'Every third move a dart flies along its row. A stone in the way stops it.'),
  // 8 · a boulder: trip it, then stop it on the plate in time
  room('Rolling Thunder', 13, [
    '############',
    '#6.....a...#',
    '########$###',
    '#@.!.......#',
    '##########A#',
    '##########S#',
    '############',
  ], 'Step on the loose flagstone and the boulder rolls. Stop it on the plate, and stay out of its way.'),
  // 9 · the flood: freeze the spring's water into a dam (and the ice lets a stone slide)
  room('Rising Water', 25, [
    '#########',
    '####w####',
    '#a....$.#',
    '####.##.#',
    '#......@#',
    '#####A###',
    '#####S###',
    '#########',
  ], 'Every third move the spring floods the floor. Water next to you freezes, and ice holds the flood back.'),
  // 10 · all of it: spikes, a dart row, a boulder chase
  room('The Trap Run', 33, [
    '###########',
    '#@.^^.^^..#',
    '#########.#',
    '>..$......#',
    '##.########',
    '#6!......a#',
    '######.#A##',
    '########S##',
    '###########',
  ], 'Spikes, darts and a boulder. Keep to the beat, and keep out of the boulder\'s way.'),
];
export const FINAL_ROOM = 10;
