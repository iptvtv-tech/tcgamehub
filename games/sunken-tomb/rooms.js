// ─────────────────────────────────────────────────────────────
//  SUNKEN TOMB — the chambers, hand-made. Each one's par (the fewest moves out) is found by the
//  solver in rules.js; check.mjs proves every chamber can be escaped and that its par is right.
//  '#' wall · '.' floor · '~' water · '_' ice · 'S' stairs · 'a' plate · 'A' door
//  '@' the Iceman · '$' a block · '*' a block on a plate · '+' the Iceman on a plate
//  '^' spikes · '<' '>' a dart wall · '!' a trip flagstone · 'w' a spring · '8' '2' '4' '6' a boulder
//  that a trip sets rolling up, down, left or right (as on a number pad)
//  'O' a sun window · '/' and a backslash a mirror · 'x' a crystal · 'X' a light door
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
  // ── section 3: light and mirrors ──
  // 11 · a sunbeam: the stone in it casts a shadow on the crystal
  room('The Sunbeam', 8, [
    '##########',
    '#@.......#',
    'O...$....x',
    '#........#',
    '#####X####',
    '#####S####',
    '##########',
  ], 'Sunlight on the crystal opens its door. Anything in the beam casts a shadow, even you.'),
  // 12 · two mirrors to turn, and a stone in the beam's row: back it up and into the nook below,
  //      never against a mirror (wedged there, it keeps the crystal dark for good)
  room('The Mirrors', 21, [
    '##O#######',
    '#........#',
    '#..#.#@..#',
    '#./..$./.#',
    '#..#.##..#',
    '#X#####x##',
    '#S########',
    '##########',
  ], 'Push against a mirror to turn it, and lead the light to the crystal. Get the stone out of the beam, but never wedge it.'),
  // 13 · sunlit water won't stay frozen: sink a stone to cross it, close to the window. On the sunk
  //      stone his shadow keeps the water beyond him frozen, but not the water between him and the sun
  room('Sunlit Water', 15, [
    '########',
    '#@.....#',
    '#...$..#',
    'O~~~~~~x',
    '#..#####',
    '#X######',
    '#S######',
    '########',
  ], 'Sunlight melts ice, so water in the beam won\'t stay frozen. A stone will fill it, but where you sink it matters.'),
  // 14 · your own shadow: the door's step is in the beam, so the crystal needs the light from above.
  //      The stone in that shaft goes sideways into its nook (pushed down, it wedges on the crystal),
  //      and the stone by the way down must not be pushed into the corner
  room('Shadow Play', 18, [
    '#######O##',
    '#...##.@##',
    '#.$....$.#',
    '#.#####.##',
    'O......x##',
    '####X#####',
    '####S#####',
    '##########',
  ], 'Standing in the beam puts the crystal in your shadow. Give it a second light, and mind where the stones go.'),
  // 15 · the way out: a mirror to turn, sunlit water, and a shadow that keeps the water dark
  room('The Sun Gate', 14, [
    '###########',
    '#@...#....#',
    '#.$..A....#',
    '#..$a#....#',
    '#....#....#',
    'O~~~~~~~~/#',
    '#........x#',
    '####X######',
    '####S######',
    '###########',
  ], 'Turn the mirror toward the crystal. Sunlight melts ice, but you cast a shadow.'),
];
export const FINAL_ROOM = 15;
