// ─────────────────────────────────────────────────────────────
//  SUNKEN TOMB — the chambers, hand-made. Each one's par (the fewest moves out) is found by the
//  solver in rules.js; check.mjs proves every chamber can be escaped and that its par is right.
//  '#' wall · '.' floor · '~' water · '_' ice · 'S' stairs · 'a' plate · 'A' door
//  '@' the Iceman · '$' a block · '*' a block on a plate · '+' the Iceman on a plate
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
];
export const FINAL_ROOM = 5;
