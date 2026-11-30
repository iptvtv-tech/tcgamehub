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
//  TRAPS (section 2) keep the tomb's BEAT: every third move (moves 3, 6, 9 …) the SPIKES rise, the
//  DART walls fire along their row (a stone or a boulder stops a dart), and the SPRINGS flood the
//  open floor next to their water (ice holds the flood back). A BOULDER rolls one tile every move
//  once it is set going: by a TRIP flagstone he steps on (it rolls the way its map says) or by a
//  push (it rolls on the way he pushed it, from the next move). It stops against anything solid,
//  sinks into water like a stone, and crushes him if it rolls into him. Caught by a trap, he loses a
//  life and goes back to just before that move.
//
//  LIGHT (section 3): a SUN WINDOW in a wall shines a beam into the chamber. MIRRORS bend it; he
//  turns a mirror by pushing against it (it never moves). Stones, boulders, shut doors and the
//  Iceman himself stop the beam (he casts a shadow). A CRYSTAL in the beam is lit, and a LIGHT DOOR
//  is open while every crystal is lit (and never shuts on him or a stone). Sunlight melts the ice
//  it crosses back into water, so water in the beam can't be frozen.
//
//  Moves are turn by turn; UNDO and RESTART are free. The solver (solve) finds the fewest moves out
//  that never get caught: the chamber's par.
// ─────────────────────────────────────────────────────────────

export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_NAMES = ['up', 'down', 'left', 'right'];
export const BEAT = 3;                // the traps strike every third move

// tiles (the parts that never change are read from the map; water can turn to ice or floor, and
// floor next to a spring's water can flood)
export const WALL = '#', FLOOR = '.', WATER = '~', ICE = '_', STAIRS = 'S', SUNK = '=';
export const SPIKES = '^', TRIP = '!', SPRING = 'w', DART_L = '<', DART_R = '>';
export const WINDOW = 'O', CRYSTAL = 'x', LIGHT_DOOR = 'X', MIRROR_A = '/', MIRROR_B = '\\';
export const isMirror = (t) => t === MIRROR_A || t === MIRROR_B;
const PLATES = 'abc', DOORS = 'ABCX';
const BOULDER_DIRS = { 8: 'up', 2: 'down', 4: 'left', 6: 'right' };   // as on a number pad

/** Read a chamber from its map (rows of text): '#' wall, '.' floor, '~' water, '_' ice, 'S' stairs,
 *  'a'–'c' plates, 'A'–'C' doors, '@' the Iceman (on floor), '$' a block (on floor), '*' a block on
 *  a plate 'a', '+' the Iceman on a plate 'a'; '^' spikes, '<' '>' dart walls (they shoot that way),
 *  '!' a trip flagstone, 'w' a spring, '8' '2' '4' '6' a boulder (on floor) that a trip sets rolling
 *  up, down, left or right; 'O' a sun window (it shines away from its wall), '/' and a backslash a
 *  mirror, 'x' a crystal, 'X' a light door. */
export function parseRoom(rows) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length)), tiles = [], blocks = [], boulders = [];
  let start = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let ch = rows[y][x] ?? '#';
    const i = y * w + x;
    if (ch === '@') { start = i; ch = '.'; } else if (ch === '+') { start = i; ch = 'a'; }
    else if (ch === '$') { blocks.push(i); ch = '.'; } else if (ch === '*') { blocks.push(i); ch = 'a'; }
    else if (BOULDER_DIRS[ch]) { boulders.push({ i, dir: BOULDER_DIRS[ch] }); ch = '.'; }
    tiles.push(ch === ' ' ? '#' : ch);
  }
  if (start < 0) throw new Error('a chamber without the Iceman');
  const springs = tiles.some((t) => t === SPRING);
  const beat = springs || tiles.some((t) => t === SPIKES || t === DART_L || t === DART_R);
  // each sun window shines away from its wall, into the one open tile beside it
  const windows = [];
  tiles.forEach((t, i) => {
    if (t !== WINDOW) return;
    const x = i % w, y = Math.floor(i / w);
    for (const n of DIR_NAMES) {
      const [dx, dy] = DIRS[n], j = (y + dy) * w + (x + dx);
      if (x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h && !'#<>wOx'.includes(tiles[j])) { windows.push({ i, dir: n }); break; }
    }
  });
  const crystals = tiles.map((t, i) => (t === CRYSTAL ? i : -1)).filter((i) => i >= 0);
  return { w, h, tiles, blocks: blocks.sort((a, b) => a - b), boulders, start, springs, beat, windows, crystals };
}

/** The state of a chamber in play: where he is, the blocks and boulders, the tiles (water freezes,
 *  floor floods), and the move count (the beat). */
export function startState(room) {
  const s = { p: room.start, blocks: [...room.blocks], tiles: [...room.tiles], face: 1, t: 0,
    boulders: (room.boulders || []).map((b) => ({ i: b.i, dir: b.dir, roll: false, tripped: false })), beam: [], lit: [] };
  freezeAround(room, s, s.p);
  shine(room, s);
  return s;
}
export const cloneState = (s) => ({ p: s.p, blocks: [...s.blocks], tiles: [...s.tiles], face: s.face, t: s.t || 0,
  boulders: (s.boulders || []).map((b) => ({ ...b })), beam: s.beam || [], lit: s.lit || [] });

const hasBlock = (s, i) => s.blocks.includes(i);
const boulderAt = (s, i) => (s.boulders || []).find((b) => b.i === i);
const solidThing = (s, i) => hasBlock(s, i) || !!boulderAt(s, i);
/** Is the door at i open in state s? (Every plate of its letter pressed, or something standing in it.) */
export function doorOpen(room, s, i) {
  const letter = s.tiles[i].toLowerCase();
  if (s.p === i || solidThing(s, i)) return true;
  if (letter === CRYSTAL) return (room.crystals || []).length > 0 && room.crystals.every((c) => (s.lit || []).includes(c));
  let any = false;
  for (let j = 0; j < s.tiles.length; j++) if (s.tiles[j] === letter) { any = true; if (s.p !== j && !solidThing(s, j)) return false; }
  return any;
}
const isDoor = (t) => DOORS.includes(t);
const isWallish = (t) => t === WALL || t === DART_L || t === DART_R || t === SPRING || t === WINDOW || t === CRYSTAL || isMirror(t);
/** Can he stand on tile i (ignoring blocks)? */
function walkable(room, s, i) {
  const t = s.tiles[i];
  if (isWallish(t) || t === WATER) return false;
  if (isDoor(t)) return doorOpen(room, s, i);
  return true;
}
/** Can a block (or a boulder) go onto tile i (ignoring other blocks)? Water is fine: it sinks there. */
function blockable(room, s, i) {
  const t = s.tiles[i];
  if (isWallish(t) || t === STAIRS) return false;
  if (isDoor(t)) return doorOpen(room, s, i);
  return true;
}
export function neighbour(room, i, d) {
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
/** Are the spikes up in state s? (On the beat: moves 3, 6, 9 …) */
export const spikesUp = (s) => s.t > 0 && s.t % BEAT === 0;
/** How many moves until the traps strike (1 = the next move). */
export const toBeat = (s) => BEAT - (s.t % BEAT);

/** The tiles a dart from the dart wall at i flies over, in state s (up to the first solid thing). */
export function dartPath(room, s, i) {
  const d = s.tiles[i] === DART_L ? DIRS.left : DIRS.right, out = [];
  for (let j = neighbour(room, i, d); j >= 0; j = neighbour(room, j, d)) {
    const t = s.tiles[j];
    if (isWallish(t) || t === STAIRS || (isDoor(t) && !doorOpen(room, s, j)) || solidThing(s, j)) break;
    out.push(j);
  }
  return out;
}

/** The sunbeams in state s: the tiles they cross (in order) and the crystals they light. A beam
 *  passes over open floor, plates, ice, water, stairs and open doors, turns at mirrors, and stops at
 *  walls, shut doors, stones, boulders, the Iceman and crystals (lighting them). */
export function traceBeams(room, s) {
  const beam = [], lit = [];
  for (const wdw of room.windows || []) {
    let [dx, dy] = DIRS[wdw.dir], i = wdw.i;
    for (let guard = 0; guard < room.w * room.h * 4; guard++) {
      const x = (i % room.w) + dx, y = Math.floor(i / room.w) + dy;
      if (x < 0 || y < 0 || x >= room.w || y >= room.h) break;
      i = y * room.w + x;
      const t = s.tiles[i];
      if (t === CRYSTAL) { if (!lit.includes(i)) lit.push(i); beam.push(i); break; }
      if (t === MIRROR_A) { [dx, dy] = [-dy, -dx]; beam.push(i); continue; }
      if (t === MIRROR_B) { [dx, dy] = [dy, dx]; beam.push(i); continue; }
      if (isWallish(t) || (isDoor(t) && !doorOpen(room, s, i)) || solidThing(s, i) || (i === s.p && !room.noShadow)) break;
      beam.push(i);
    }
  }
  return { beam, lit: lit.sort((a, b) => a - b) };
}
/** Work out the light, and let it melt the ice it crosses. Returns the tiles that melted. */
function shine(room, s) {
  if (!(room.windows || []).length) return [];
  const { beam, lit } = traceBeams(room, s);
  s.beam = beam; s.lit = lit;
  const melted = beam.filter((i) => s.tiles[i] === ICE);
  for (const i of melted) s.tiles[i] = WATER;
  return melted;
}

/** Try a move. Returns null if he cannot move that way (a bump: not a move), or
 *  { state, path: [tiles he passed], push: { from, path, sank, to, boulder } | null, froze: [tiles],
 *    escaped, rolled: [{ from, to, sank, stopped }], tripped, beat, darts: [{ from, path }],
 *    flooded: [tiles], caught: null | { kind: 'spikes' | 'dart' | 'boulder', at } }.
 *  A caught move is a real move the player can make (it costs a life); the solver never makes one. */
export function move(room, s0, dirName) {
  const d = DIRS[dirName], t = neighbour(room, s0.p, d);
  if (t < 0 || (!walkable(room, s0, t) && !isMirror(s0.tiles[t]))) return null;
  const s = cloneState(s0), froze = [];
  if (d[0]) s.face = d[0];
  s.t = (s0.t || 0) + 1;
  const rollers = s.boulders.filter((b) => b.roll);       // rolling before this move: they roll after it
  let push = null;
  if (isMirror(s0.tiles[t])) {
    // he turns the mirror (it stays where it is, and so does he)
    s.tiles[t] = s0.tiles[t] === MIRROR_A ? MIRROR_B : MIRROR_A;
    const r = { state: s, path: [], push: null, froze: [], escaped: false, rolled: [], tripped: false, beat: false, darts: [], flooded: [], caught: null, turned: t, melted: [] };
    return after(room, s, r, rollers);
  }
  const bo = boulderAt(s, t);
  if (bo) {
    // a resting boulder moves one tile and rolls on from the next move; a rolling one can't be stopped
    if (bo.roll) return null;
    const u = neighbour(room, t, d);
    if (u < 0 || !blockable(room, s, u) || solidThing(s, u)) return null;
    let sank = false;
    if (s.tiles[u] === WATER) { sank = true; s.tiles[u] = SUNK; s.boulders = s.boulders.filter((b) => b !== bo); }
    else { bo.i = u; bo.dir = dirName; bo.roll = 'next'; bo.tripped = true; }
    push = { from: t, path: [t, u], sank, to: u, boulder: true };
  } else if (hasBlock(s, t)) {
    // push the block (it slides on ice, and sinks into water)
    let b = t;
    const path = [b];
    let u = neighbour(room, b, d);
    if (u < 0 || !blockable(room, s, u) || solidThing(s, u)) return null;
    let sank = false;
    for (;;) {
      b = u; path.push(b);
      if (s.tiles[b] === WATER) { sank = true; break; }
      if (s.tiles[b] !== ICE) break;
      const v = neighbour(room, b, d);
      if (v < 0 || !blockable(room, s, v) || solidThing(s, v) || v === s0.p) break;
      u = v;
    }
    s.blocks = s.blocks.filter((q) => q !== t);
    if (sank) s.tiles[b] = SUNK; else s.blocks.push(b);
    s.blocks.sort((a, c) => a - c);
    push = { from: t, path, sank, to: b, boulder: false };
  }
  // he steps in (and slides on ice), freezing the water next to every tile he arrives on
  s.p = t; const path = [t];
  froze.push(...freezeAround(room, s, t));
  while (s.tiles[s.p] === ICE) {
    const v = neighbour(room, s.p, d);
    if (v < 0 || !walkable(room, s, v) || solidThing(s, v)) break;
    s.p = v; path.push(v);
    froze.push(...freezeAround(room, s, v));
  }
  const r = { state: s, path, push, froze, escaped: s.tiles[s.p] === STAIRS, rolled: [], tripped: false, beat: false, darts: [], flooded: [], caught: null, turned: null, melted: [] };
  if (r.escaped) { for (const b of s.boulders) if (b.roll === 'next') b.roll = true; return r; }
  return after(room, s, r, rollers);
}

/** What happens after his move: the boulders roll, a flagstone, the beat, and the light. */
function after(room, s, r, rollers) {
  // the boulders that were rolling roll one tile
  for (const b of rollers) {
    if (!s.boulders.includes(b)) continue;
    const n = neighbour(room, b.i, DIRS[b.dir]);
    if (n === s.p) { r.caught = { kind: 'boulder', at: s.p, from: b.i }; r.rolled.push({ from: b.i, to: n, sank: false, stopped: false }); return r; }
    if (n < 0 || !blockable(room, s, n) || solidThing(s, n)) { b.roll = false; r.rolled.push({ from: b.i, to: b.i, sank: false, stopped: true }); continue; }
    if (s.tiles[n] === WATER) { s.tiles[n] = SUNK; s.boulders = s.boulders.filter((q) => q !== b); r.rolled.push({ from: b.i, to: n, sank: true, stopped: true }); continue; }
    r.rolled.push({ from: b.i, to: n, sank: false, stopped: false }); b.i = n;
  }
  for (const b of s.boulders) if (b.roll === 'next') b.roll = true;
  // a trip flagstone sets the waiting boulders rolling (from the next move)
  if (s.tiles[s.p] === TRIP) for (const b of s.boulders) if (!b.tripped) { b.tripped = true; b.roll = true; r.tripped = true; }
  // the beat: spikes, darts, the flood
  if (room.beat && s.t % BEAT === 0) {
    r.beat = true;
    if (s.tiles[s.p] === SPIKES) { r.caught = { kind: 'spikes', at: s.p }; return r; }
    for (let i = 0; i < s.tiles.length; i++) if (s.tiles[i] === DART_L || s.tiles[i] === DART_R) {
      const p = dartPath(room, s, i);
      r.darts.push({ from: i, path: p });
      if (p.includes(s.p)) r.caught = { kind: 'dart', at: s.p, from: i };
    }
    if (r.caught) return r;
    if (room.springs) r.flooded = flood(room, s);
  }
  r.melted = shine(room, s);
  return r;
}

/** The springs flood: every open floor tile next to a spring or its water turns to water. Ice, and
 *  anything standing on a tile, holds it back; plates, spikes, flagstones and the raised tops of sunk
 *  stones never flood. Returns the tiles that flooded. */
function flood(room, s) {
  const seen = new Set(), queue = [];
  s.tiles.forEach((t, i) => { if (t === SPRING) { seen.add(i); queue.push(i); } });
  for (let k = 0; k < queue.length; k++) for (const n of DIR_NAMES) {
    const j = neighbour(room, queue[k], DIRS[n]);
    if (j >= 0 && !seen.has(j) && s.tiles[j] === WATER) { seen.add(j); queue.push(j); }
  }
  const out = new Set();
  for (const i of queue) for (const n of DIR_NAMES) {
    const j = neighbour(room, i, DIRS[n]);
    if (j < 0 || out.has(j)) continue;
    if (s.tiles[j] === FLOOR && j !== s.p && !solidThing(s, j)) out.add(j);
  }
  for (const j of out) s.tiles[j] = WATER;
  return [...out];
}

/** A key for a state (for the solver). */
const keyOf = (room, s) => `${s.p}|${s.blocks.join(',')}|${s.boulders.map((b) => `${b.i}${b.dir[0]}${b.roll ? 1 : 0}${b.tripped ? 1 : 0}`).join(',')}|${room.mutable.map((i) => s.tiles[i]).join('')}|${room.beat ? s.t % BEAT : ''}`;

/** The fewest moves out that never get caught (breadth-first): { moves: ['up', …], par, states } or
 *  null if there is no way out within `limit` states. */
export function solve(room, s0 = startState(room), limit = 400000) {
  if (!room.mutable) room.mutable = room.tiles.map((t, i) => (t === WATER || t === ICE || isMirror(t) || (room.springs && t === FLOOR) ? i : -1)).filter((i) => i >= 0);
  const seen = new Map([[keyOf(room, s0), null]]), queue = [s0], how = [null];
  for (let k = 0; k < queue.length; k++) {
    if (seen.size > limit) return null;
    const s = queue[k];
    for (const dn of DIR_NAMES) {
      const r = move(room, s, dn);
      if (!r || r.caught) continue;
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
