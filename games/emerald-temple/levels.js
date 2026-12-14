// ─────────────────────────────────────────────────────────────
//  EMERALD TEMPLE — the levels. Each is one stretch of the temple, climbed from the way in at the bottom (S)
//  to the Emerald Door at the top (D), exactly the screen's width (20 tiles of 24 px). Tiles and markers: see
//  world.js. check.mjs proves each can be climbed at every size of Iceman, that every plate, bead, lily and
//  spring can be reached, and that no wrong turn can trap him.
//
//  Section 1 (14 Dec 2026): levels 1–5, the temple's heat (shade, sunbeams, cool springs), spike traps, dart
//  walls and the glyph plates that open the Emerald Door.
//  opts: { order: the glyphs carved over the door (plate ids, first to last; default 1, 2, 3) }.
// ─────────────────────────────────────────────────────────────
import { parseMap } from './world.js';

export const MAPS = [
  { name: "The Way In", info: "Heat melts you slowly; shade stops it. Stand on the glyph plate, then reach the Emerald Door.", opts: {}, rows: [
    '####################',
    '#..................#',
    '#..................#',
    '#.........o.....D..#',
    '#.1......###########',
    '####...#############',
    '#..................#',
    '#..................#',
    '#::..........o.....#',
    '#::..........##....#',
    '#######...##########',
    '#..................#',
    '#..................#',
    '#.o..........~~....#',
    '##########...#######',
    '#..................#',
    '#..................#',
    '#...S......o.......#',
    '####################',
  ] },
  { name: "Sunbeams", info: "Light through the broken roof melts you fast: dash through the sunbeams, rest in the shade.", opts: {}, rows: [
    '####################',
    '#..!...............#',
    '#..!...............#',
    '#..!.....2.....D...#',
    '#..!..##############',
    '#..!...............#',
    '##=!=##..o.........#',
    '#..!...............#',
    '#..!........::.....#',
    '#..1....o...::.....#',
    '#######.....########',
    '#.......!..........#',
    '#.......!..........#',
    '#...*...!.....~~...#',
    '###########...######',
    '#.........!........#',
    '#.........!........#',
    '#.S.......!....o...#',
    '####################',
  ] },
  { name: "Spike Hall", info: "Spikes shiver before they rise. Wait for them to drop, then cross.", opts: {}, rows: [
    '####################',
    '#..................#',
    '#..................#',
    '#...1.........2..D.#',
    '#######...##########',
    '#..................#',
    '#..................#',
    '#....::...^..^..o..#',
    '#...################',
    '#........!.........#',
    '#........!.........#',
    '#..o.^...!..^....~.#',
    '##############...###',
    '#..................#',
    '#..................#',
    '#.S..o...^.........#',
    '####################',
  ] },
  { name: "The Dart Gallery", info: "Dart walls fire at knee height: jump the darts, or time your dash. Mind the glyph order.", opts: {"order": [2, 1]}, rows: [
    '####################',
    '#..................#',
    '#..................#',
    '#...............D..#',
    '#>.....1.......##..#',
    '###########...######',
    '#..................#',
    '#..................#',
    '#..................#',
    '#..::...........2.<#',
    '#...################',
    '#..................#',
    '#..................#',
    '#..................#',
    '#>.....o.^.......~.#',
    '############...#####',
    '#..................#',
    '#..................#',
    '#.S....*......o....#',
    '####################',
  ] },
  { name: "The Serpent Stair", info: "Three glyphs now: jaguar, serpent, macaw in the order over the door. Sun, spikes and darts together.", opts: {"order": [3, 1, 2]}, rows: [
    '####################',
    '#..................#',
    '#..................#',
    '#..D.......!...3...#',
    '###########!..######',
    '#..........!.......#',
    '#..........!.......#',
    '#..........!.......#',
    '#>.o....^..!...::..#',
    '#################..#',
    '#..................#',
    '#..................#',
    '#..................#',
    '#.2.....::.....^..<#',
    '#####...::...#######',
    '#..................#',
    '#..................#',
    '#..~~..^..*......1.#',
    '#############...####',
    '#..................#',
    '#..................#',
    '#.S.....o.....!....#',
    '##############!#####',
    '####################',
  ] },
];

export const LEVELS = MAPS.length;
const cache = new Map();
/** The parsed map of a level (1-based), fresh each time it is asked for (the sim keeps its own state). */
export function mapFor(level) {
  const d = MAPS[Math.max(0, Math.min(MAPS.length, level) - 1)];
  if (!cache.has(d)) cache.set(d, parseMap(d.rows, d.name, d.opts));
  return cache.get(d);
}
export const nameFor = (level) => MAPS[Math.max(0, Math.min(MAPS.length, level) - 1)].name;
export const infoFor = (level) => MAPS[Math.max(0, Math.min(MAPS.length, level) - 1)].info;
export const ALL_MAPS = () => MAPS.map((d, i) => mapFor(i + 1));
