// ─────────────────────────────────────────────────────────────
//  SUNKEN TOMB — the rules (pure: no drawing, no sound, no engine). Shared by game.js, the room
//  checker (check.mjs), the game test (test.mjs) and the benchmark bot (bench.mjs).
//
//  A chamber is a grid of tiles seen from above. The Iceman walks one tile a move. Walking into a
//  stone BLOCK pushes it one tile, if the tile beyond is free (never two blocks at once). A PLATE is
//  pressed while a block (or the Iceman) stands on it; a DOOR of the same letter is open while every
//  plate of its letter is pressed (and never shuts on a block or on him). Reach the STAIRS to escape.
//
//  WATER: he cannot walk into it, but every water tile next to him freezes when he arrives. ICE is
//  slippery: he and the blocks slide across it until something stops them. A block pushed into
//  water sinks and fills it: the tile becomes floor.
//
//  Moves are turn by turn; UNDO and RESTART are free. The solver (solve) finds the fewest moves: the
//  chamber's par.
// ─────────────────────────────────────────────────────────────

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_NAMES = ['up', 'down', 'left', 'right'];

// tiles (the parts that never change are read from the map; water can turn to ice or floor)
export const WALL = '#', FLOOR = '.', WATER = '~', ICE = '_', STAIRS = 'S', SUNK = '=';
const PLATES = 'abc', DOORS = 'ABC';

/** Read a chamber from its map (rows of text): '#' wall, '.' floor, '~' water, '_' ice, 'S' stairs,
 *  'a'–'c' plates, 'A'–'C' doors, '@' the Iceman (on floor), '$' a block (on floor), '*' a block on
 *  a plate 'a', '+' the Iceman on a plate 'a'. */
export function parseRoom(rows) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length)), tiles = [], blocks = [];
  let start = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let ch = rows[y][x] ?? '#';
    const i = y * w + x;
    if (ch === '@') { start = i; ch = '.'; } else if (ch === '+') { start = i; ch = 'a'; }
    else if (ch === '$') { blocks.push(i); ch = '.'; } else if (ch === '*') { blocks.push(i); ch = 'a'; }
    tiles.push(ch === ' ' ? '#' : ch);
  }
  if (start < 0) throw new Error('a chamber without the Iceman');
  return { w, h, tiles, blocks: blocks.sort((a, b) => a - b), start };
}

/** The state of a chamber in play: where he is, where the blocks are, and the tiles (water freezes). */
export function startState(room) {
  const s = { p: room.start, blocks: [...room.blocks], tiles: [...room.tiles], face: 1 };
  freezeAround(room, s, s.p);
  return s;
}
export const cloneState = (s) => ({ p: s.p, blocks: [...s.blocks], tiles: [...s.tiles], face: s.face });

const hasBlock = (s, i) => s.blocks.includes(i);
/** Is the door at i open in state s? (Every plate of its letter pressed, or something standing in it.) */
export function doorOpen(room, s, i) {
  const letter = s.tiles[i].toLowerCase();
  if (s.p === i || hasBlock(s, i)) return true;
  let any = false;
  for (let j = 0; j < s.tiles.length; j++) if (s.tiles[j] === letter) { any = true; if (s.p !== j && !hasBlock(s, j)) return false; }
  return any;
}
const isDoor = (t) => DOORS.includes(t);
const isPlate = (t) => PLATES.includes(t);
/** Can he stand on tile i (ignoring blocks)? */
function walkable(room, s, i) {
  const t = s.tiles[i];
  if (t === WALL || t === WATER) return false;
  if (isDoor(t)) return doorOpen(room, s, i);
  return true;
}
/** Can a block go onto tile i (ignoring other blocks)? Water is fine: it sinks there. */
function blockable(room, s, i) {
  const t = s.tiles[i];
  if (t === WALL || t === STAIRS) return false;
  if (isDoor(t)) return doorOpen(room, s, i);
  return true;
}
function neighbour(room, i, d) {
  const x = (i % room.w) + d[0], y = Math.floor(i / room.w) + d[1];
  if (x < 0 || y < 0 || x >= room.w || y >= room.h) return -1;
  return y * room.w + x;
}
/** Water next to i freezes. Returns the tiles that froze. */
function freezeAround(room, s, i) {
  const froze = [];
  for (const n of DIR_NAMES) { const j = neighbour(room, i, DIRS[n]); if (j >= 0 && s.tiles[j] === WATER) { s.tiles[j] = ICE; froze.push(j); } }
  return froze;
}

/** Try a move. Returns null if he cannot move that way (a bump: not a move), or
 *  { state, path: [tiles he passed], push: { from, path, sank } | null, froze: [tiles], escaped }. */
export function move(room, s0, dirName) {
  const d = DIRS[dirName], t = neighbour(room, s0.p, d);
  if (t < 0 || !walkable(room, s0, t)) return null;
  const s = cloneState(s0), froze = [];
  if (d[0]) s.face = d[0];
  let push = null;
  if (hasBlock(s, t)) {
    // push the block (it slides on ice, and sinks into water)
    let b = t;
    const path = [b];
    let u = neighbour(room, b, d);
    if (u < 0 || !blockable(room, s, u) || hasBlock(s, u)) return null;
    let sank = false;
    for (;;) {
      b = u; path.push(b);
      if (s.tiles[b] === WATER) { sank = true; break; }
      if (s.tiles[b] !== ICE) break;
      const v = neighbour(room, b, d);
      if (v < 0 || !blockable(room, s, v) || hasBlock(s, v) || v === s0.p) break;
      u = v;
    }
    s.blocks = s.blocks.filter((q) => q !== t);
    if (sank) s.tiles[b] = SUNK; else s.blocks.push(b);
    s.blocks.sort((a, c) => a - c);
    push = { from: t, path, sank, to: b };
  }
  // he steps in (and slides on ice), freezing the water next to every tile he arrives on
  s.p = t; const path = [t];
  froze.push(...freezeAround(room, s, t));
  while (s.tiles[s.p] === ICE) {
    const v = neighbour(room, s.p, d);
    if (v < 0 || !walkable(room, s, v) || hasBlock(s, v)) break;
    s.p = v; path.push(v);
    froze.push(...freezeAround(room, s, v));
  }
  return { state: s, path, push, froze, escaped: s.tiles[s.p] === STAIRS };
}

/** A key for a state (for the solver). */
const keyOf = (room, s) => `${s.p}|${s.blocks.join(',')}|${room.mutable.map((i) => s.tiles[i]).join('')}`;

/** The fewest moves out (breadth-first): { moves: ['up', …], par } or null if there is no way out
 *  within `limit` states. */
export function solve(room, s0 = startState(room), limit = 400000) {
  if (!room.mutable) room.mutable = room.tiles.map((t, i) => (t === WATER ? i : -1)).filter((i) => i >= 0);
  const seen = new Map([[keyOf(room, s0), null]]), queue = [s0], how = [null];
  for (let k = 0; k < queue.length; k++) {
    if (seen.size > limit) return null;
    const s = queue[k];
    for (const dn of DIR_NAMES) {
      const r = move(room, s, dn);
      if (!r) continue;
      const key = keyOf(room, r.state);
      if (seen.has(key)) continue;
      seen.set(key, k); queue.push(r.state); how.push([k, dn]);
      if (r.escaped) {
        const moves = [];
        for (let j = queue.length - 1; how[j]; j = how[j][0]) moves.unshift(how[j][1]);
        return { moves, par: moves.length, states: seen.size };
      }
    }
  }
  return null;
}
