// ─────────────────────────────────────────────────────────────
//  EMBER SIEGE 3D — the rules and the level maker, shared by game.js, check.mjs, test.mjs and
//  bench.mjs (no drawing, no DOM).
//
//  A level is an ice fortress the Fire King's ember imps have taken over: a maze of ice halls on a
//  square grid (map[y][x], 0 = open floor, anything else a wall), with a few open rooms knocked
//  through it. You start in the top-left corner; the lift out sits in the square furthest from you
//  and stays sealed until every imp is frozen and shattered.
//
//  Everything that changes the game comes from the seeded rng (r.next/int/range/pick), so the Daily
//  Challenge is the same fortress for everyone.
// ─────────────────────────────────────────────────────────────

export const FINAL_LEVEL = 20;
export const SPEED = 3.0;            // squares a second, walking forward (backing up: 70%)
export const BACK = 0.7;
export const TURN = 2.6;             // radians a second at full turn
export const PR = 0.22;              // the player's radius (squares)
export const SHIELD = 2;             // frost shield pips: a burn takes one, the last one costs a life
export const INVULN = 1.1;           // seconds of safety after a hit
export const SHOT_SPEED = 10;        // snowball, squares a second
export const SHOT_LIFE = 1.1;        // seconds before a snowball melts in the air
export const SHOT_COOL = 0.28;       // seconds between snowballs
export const BOLT_SPEED = 8;         // charged frost bolt
export const BOLT_LIFE = 1.6;
export const CHARGE_T = 0.8;         // seconds holding fire for a full charge
export const CHARGE_FROM = 0.22;     // a hold shorter than this is just a tap
export const BOLT_DMG = 3;
export const BURST_R = 1.25;         // a bolt that hits a wall freezes imps this close (2 damage)
export const AIM_ASSIST = 0.14;      // radians: a shot snaps onto an imp this close to your aim
export const IMP_R = 0.32;           // an imp's body (for snowballs)
export const TOUCH_R = 0.55;         // an imp this close burns you
export const EMBER_R = 0.55;         // an ember that lands this close burns you
export const EMBER_T = 0.8;          // seconds an ember is in the air, at least
export const SIGHT = 8;              // squares an imp can see you from
export const FREEZE_T = 0.7;         // seconds an imp stands frozen before it shatters
export const FLINCH_T = 0.22;        // seconds a hit imp stops
export const LAST_IMPS = 2;          // this many left: they come for you and show on the map
export const QUIET_T = 25;           // seconds with no imp frozen: the rest come looking for you (and show on the map)
export const HOP_SPEED = 3.5;        // squares a second, an imp hopping aside
export const DODGE_COOL = 1.6;       // seconds before an imp can hop aside again

export const BOSS_LEVELS = [5, 10, 15, 20];   // the Ember Warden's hall
export const isBoss = (L) => BOSS_LEVELS.includes(L);
export const POWER_T = 10;           // seconds a power-up lasts
export const POWERS = ['rapid', 'spread', 'bounce'];
export const RAPID_COOL = 0.12;      // seconds between snowballs with RAPID
export const SPREAD_A = 0.13;        // radians either side for the SPREAD snowballs
export const BOSS_R = 0.6;           // the Warden's body (for snowballs)
export const BOSS_TOUCH = 0.85;      // the Warden this close burns you

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** The Ember Warden on boss level L (5, 10, 15, 20): k = 1..4. */
export function bossSpec(L) {
  const k = Math.max(1, Math.round(L / 5));
  return {
    k,
    hp: 34 + 10 * k,                                     // snowballs (a frost bolt is 3)
    speed: 0.9 + 0.1 * k,                                 // walking, squares a second
    volleyEvery: Math.max(1.6, 2.4 - 0.25 * k),           // seconds between volleys of embers
    volley: 3 + k,                                        // embers in a volley, landing in a line across you
    summonEvery: k >= 2 ? 9 - k : 0,                      // seconds between calling sparks (from the second Warden)
    summonMax: 1 + k,                                     // sparks of its own alive at once, at most
    chargeEvery: 8.5 - 0.5 * k,                           // seconds between charges at you
    chargeSpeed: 3.2,
  };
}

/** Everything about a level that rises with the level number. */
export function levelSpec(L) {
  return {
    n: Math.min(10, 4 + Math.floor(L / 2)),               // maze cells across (the grid is 2n + 1 squares)
    imps: Math.min(12, 3 + Math.floor(L * 0.5)),           // 3 on level 1, 12 by level 18
    hp: L <= 2 ? 1 : L < 5 ? 2 : L < 10 ? 3 : 4,           // snowballs to freeze one
    speed: Math.min(2.1, 1.2 + 0.05 * L),                  // a hunting imp, squares a second (wandering: 55%)
    throws: L >= 2,                                        // imps lob embers from level 2
    throwEvery: Math.max(1.05, 1.6 - 0.06 * L),            // seconds between an imp's embers
    emberSpeed: Math.min(6, 4 + 0.1 * L),                   // squares a second
    keep: L >= 2 ? 3.2 : 0,                                // a thrower stops this far from you (it can still come closer round corners)
    spread: L >= 3 ? 0.06 : 0,                              // an ember lands up to this share of its throw off the mark
    lead: L >= 9 ? 0.9 : L >= 5 ? 0.6 : 0,                 // how far ahead of where you're walking an imp aims (share of the ember's flight)
    alert: L >= 4 ? 6 : 0,                                 // an imp that spots you calls the imps this close (squares)
    strafe: L >= 4 ? Math.max(1.1, 2.4 - 0.06 * L) : 0, // a thrower standing off you hops sideways about this often (s)
    dodge: L >= 4 ? Math.min(0.5, 0.15 + 0.02 * L) : 0,    // chance an imp hops aside from a snowball coming at it
    sparks: L >= 4 ? Math.floor((Math.min(12, 3 + Math.floor(L * 0.5))) * 0.34) : 0,   // of the imps, this many are sparks: small, quick, they rush you and burn on touch
    sparkSpeed: Math.min(2.8, 2.2 + 0.03 * L),
    sparkHp: L < 12 ? 1 : 2,
    rooms: Math.min(3, Math.floor((4 + Math.floor(L / 2)) / 3)),
    hearts: L < 8 ? 0 : L < 12 ? 1 : 2,
    powers: L < 2 ? 0 : L < 8 ? 1 : 2,                     // power-ups lying in the fortress
    brutes: L >= 6 ? (L >= 13 ? 2 : 1) : 0,                // of the imps, this many are cinder brutes: big, slow, tough, they lob three embers at once
    bruteHp: 3 * (L <= 2 ? 1 : L < 5 ? 2 : L < 10 ? 3 : 4),
    flakes: 0,                                             // filled in by makeLevel (2 a maze cell across)
  };
}

export const open = (map, x, y) => y >= 0 && x >= 0 && y < map.length && x < map[0].length && !map[y][x];

/** Walk o {x, y} by (dx, dy), sliding along walls (radius r). */
export function tryMove(map, o, dx, dy, r = PR) {
  const solid = (x, y) => !open(map, x, y);
  const nx = o.x + dx;
  if (!solid(Math.floor(nx + Math.sign(dx) * r), Math.floor(o.y - r)) && !solid(Math.floor(nx + Math.sign(dx) * r), Math.floor(o.y + r))) o.x = nx;
  const ny = o.y + dy;
  if (!solid(Math.floor(o.x - r), Math.floor(ny + Math.sign(dy) * r)) && !solid(Math.floor(o.x + r), Math.floor(ny + Math.sign(dy) * r))) o.y = ny;
}

/** A clear line between two points: no wall square anywhere on it (walks the squares the line
 *  crosses exactly, so what an imp can see is what a snowball can reach, and the other way round). */
export function canSee(map, ax, ay, bx, by) {
  let x = Math.floor(ax), y = Math.floor(ay);
  const tx = Math.floor(bx), ty = Math.floor(by), dx = bx - ax, dy = by - ay;
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const ddx = dx ? Math.abs(1 / dx) : Infinity, ddy = dy ? Math.abs(1 / dy) : Infinity;
  let mx = dx ? (dx > 0 ? x + 1 - ax : ax - x) * ddx : Infinity, my = dy ? (dy > 0 ? y + 1 - ay : ay - y) * ddy : Infinity;
  for (let n = 0; n < 200 && (x !== tx || y !== ty); n++) {
    if (Math.abs(mx - my) < 1e-9) {                       // through a corner: both squares beside it count
      if (!open(map, x + sx, y) || !open(map, x, y + sy)) return false;
      x += sx; y += sy; mx += ddx; my += ddy;
    } else if (mx < my) { x += sx; mx += ddx; } else { y += sy; my += ddy; }
    if (mx > 1 + 1e-9 && my > 1 + 1e-9 && (x !== tx || y !== ty)) break;
    if (!open(map, x, y)) return false;
  }
  return true;
}

/** Walking distance (squares) from (fx, fy) to every open square: Int16Array, -1 = unreachable. */
export function distances(map, fx, fy) {
  const W = map[0].length, H = map.length, d = new Int16Array(W * H).fill(-1), q = [fy * W + fx];
  d[fy * W + fx] = 0;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (open(map, nx, ny) && d[j] < 0) { d[j] = d[i] + 1; q.push(j); } }
  }
  return d;
}

/** The next square on a shortest walk from (ax, ay) to (bx, by) (or where you are, if none). */
export function stepToward(map, ax, ay, bx, by) {
  const W = map[0].length, prev = new Map([[by * W + bx, -1]]), q = [by * W + bx];
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % W, y = (i / W) | 0;
    if (x === ax && y === ay) break;
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, j = ny * W + nx; if (open(map, nx, ny) && !prev.has(j)) { prev.set(j, i); q.push(j); } }
  }
  const p = prev.get(ay * W + ax);
  return p == null || p < 0 ? [ax, ay] : [p % W, (p / W) | 0];
}

/**
 * Build a level: { map, gw, gh, start {x, y, a}, exit {x, y}, imps [{x, y}], items [{kind, x, y}], spec }.
 * Walls are 1 (ice blocks), 2 (frost bricks) or 3 (blue crystal).
 */
export function makeLevel(L, r) {
  if (isBoss(L)) return makeHall(L, r);
  const spec = levelSpec(L), n = spec.n, gw = n * 2 + 1, gh = gw;
  const map = Array.from({ length: gh }, () => new Array(gw).fill(1));
  // a maze by depth-first carving
  const seen = new Uint8Array(n * n), stack = [[0, 0]];
  seen[0] = 1; map[1][1] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const nb = DIRS.map(([dx, dy]) => [cx + dx, cy + dy, dx, dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n && !seen[y * n + x]);
    if (!nb.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = nb[Math.floor(r.next() * nb.length)];
    map[cy * 2 + 1 + dy][cx * 2 + 1 + dx] = 0; map[ny * 2 + 1][nx * 2 + 1] = 0;
    seen[ny * n + nx] = 1; stack.push([nx, ny]);
  }
  // loops: knock out some inner walls so there's room to circle round an imp
  const loops = Math.floor(n * n * 0.18);
  for (let i = 0; i < loops; i++) {
    const x = 1 + Math.floor(r.next() * (gw - 2)), y = 1 + Math.floor(r.next() * (gh - 2));
    if (map[y][x] && ((x % 2 === 0 && y % 2 === 1) || (x % 2 === 1 && y % 2 === 0))) map[y][x] = 0;
  }
  // rooms: a 2 × 2 block of maze cells opened into one hall (3 × 3 squares of floor)
  for (let k = 0; k < spec.rooms; k++) {
    const cx = r.int(0, n - 2), cy = r.int(0, n - 2);
    if (cx === 0 && cy === 0) continue;                       // keep the start a corridor
    for (let y = cy * 2 + 1; y <= cy * 2 + 3; y++) for (let x = cx * 2 + 1; x <= cx * 2 + 3; x++) map[y][x] = 0;
  }
  // wall looks: mostly ice blocks, some frost bricks and crystal
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) if (map[y][x]) { const q = r.next(); map[y][x] = q < 0.16 ? 3 : q < 0.38 ? 2 : 1; }

  const d = distances(map, 1, 1), cells = [];
  for (let i = 0; i < d.length; i++) if (d[i] >= 0) cells.push({ x: i % gw, y: (i / gw) | 0, d: d[i] });
  cells.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
  const far = cells[cells.length - 1];
  const exit = { x: far.x, y: far.y };
  // imps: well away from the start, spread out (never two within 3 squares' walk of each other by line)
  const minD = Math.max(5, Math.floor(far.d * 0.3)), imps = [];
  const pool = cells.filter((c) => c.d >= minD && !(c.x === exit.x && c.y === exit.y));
  for (let k = 0, tries = 0; k < spec.imps && tries < 400; tries++) {
    const c = pool[Math.floor(r.next() * pool.length)];
    if (imps.some((q) => Math.abs(q.x - c.x) + Math.abs(q.y - c.y) < (tries < 200 ? 3 : 1))) continue;
    imps.push({ x: c.x, y: c.y, kind: k < spec.sparks ? 'spark' : k < spec.sparks + spec.brutes ? 'brute' : 'imp' }); k++;
  }
  // pick-ups: snowflakes (points) and frost hearts (a shield pip back)
  const items = [], used = new Set([`${exit.x},${exit.y}`, '1,1']);
  const place = (kind, minDist) => {
    for (let tries = 0; tries < 60; tries++) {
      const c = cells[Math.floor(r.next() * cells.length)];
      if (c.d < minDist || used.has(`${c.x},${c.y}`)) continue;
      used.add(`${c.x},${c.y}`); items.push({ kind, x: c.x + 0.5, y: c.y + 0.5 }); return;
    }
  };
  spec.flakes = n * 2;
  for (let i = 0; i < spec.flakes; i++) place('flake', 2);
  for (let i = 0; i < spec.hearts; i++) place('heart', 4);
  for (let i = 0; i < spec.powers; i++) place(POWERS[r.int(0, POWERS.length - 1)], 3);
  return { map, gw, gh, start: { x: 1.5, y: 1.5, a: open(map, 2, 1) ? 0 : Math.PI / 2 }, exit, imps, items, spec, far: far.d };
}

/** Damage a shot of `dmg` does, and the score for freezing an imp, by level. */
export const FREEZE_PTS = (L) => 100 * L;
export const EMBER_PTS = (L) => 10 * L;
export const FLAKE_PTS = (L) => 20 * L;
export const HEART_PTS = (L) => 50 * L;
export const LIFT_PTS = (L, shield) => 300 * L + 100 * L * shield;

/**
 * The Ember Warden's hall (boss levels): a big square hall with four ice pillars to hide behind.
 * You come in on the left; the Warden waits on the right; the lift is in the top-right corner.
 * Two frost hearts, two power-ups and a ring of snowflakes lie about.
 */
export function makeHall(L, r) {
  const spec = levelSpec(L), N = 15;
  const map = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (x === 0 || y === 0 || x === N - 1 || y === N - 1 ? 1 : 0)));
  for (const [px, py] of [[4, 4], [9, 4], [4, 9], [9, 9]]) for (let y = py; y < py + 2; y++) for (let x = px; x < px + 2; x++) map[y][x] = 3;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (map[y][x] === 1 && r.next() < 0.3) map[y][x] = 2;
  const items = [];
  for (const [x, y] of [[2, 2], [2, 12]]) items.push({ kind: 'heart', x: x + 0.5, y: y + 0.5 });
  for (const [x, y] of [[7, 2], [7, 12]]) items.push({ kind: POWERS[r.int(0, POWERS.length - 1)], x: x + 0.5, y: y + 0.5 });
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; items.push({ kind: 'flake', x: 7.5 + Math.cos(a) * 5.2, y: 7.5 + Math.sin(a) * 5.2 }); }
  spec.flakes = 8; spec.hearts = 2; spec.powers = 2; spec.imps = 1; spec.sparks = 0; spec.brutes = 0;
  return { map, gw: N, gh: N, start: { x: 1.5, y: 7.5, a: 0 }, exit: { x: 13, y: 1 }, imps: [{ x: 11, y: 7, kind: 'boss' }], items, spec, far: 18, boss: bossSpec(L) };
}
