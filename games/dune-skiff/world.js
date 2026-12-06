// ─────────────────────────────────────────────────────────────
//  DUNE SKIFF — the rules (pure: no drawing, no sound, no engine). Shared by game.js, the level
//  checker (check.mjs), the game test (test.mjs) and the benchmark bot (bench.mjs).
//
//  The course is a strip of hard-packed sand 22 m wide, marked by posts, across the desert. x runs
//  across it (−HALF … +HALF, 0 = the middle), z runs along it in metres from the start line (0) to
//  the finish (len), and y is height. The skiff (a land yacht with a sail) speeds up by itself;
//  you steer, TUCK under the boom for more speed and less steering, and JUMP a short hop.
//
//  BEAT THE CLOCK: the clock starts with the time for the first stretch; every checkpoint gate
//  adds the time for the next one (what is left over is kept: all of it on courses 1–2, at most BANK
//  seconds from course 3, where the clock is tight; from course 3 each stretch is also short by the
//  time the bursts of speed on its safe line save, its boost pads and its dunes' landings: burstsIn).
//  If it runs out you lose a life, and you start again at the last gate you passed with that gate's
//  time (and a few seconds more for every life the course has cost you).
//
//  DUNES: each dune is a long gentle rise into the wind and a steep slip face behind its crest. Hit
//  one fast and you fly off the crest: the longer the flight, the more points.
//
//  THE SUN (section 2): the Iceman is made of ice, and the desert melts him. His heat climbs all the
//  time in the sun (faster at noon). Ride through the shadow of a rock spire and it falls; pick up
//  an ice block and it drops; splash through an oasis and it drops a lot (the water slows you while
//  you are in it). Over HOT he starts to melt and the skiff slows (down to three quarters of its speed
//  at the boiling point), so the clock gains on you, but the heat itself never costs a life.
//
//  QUICKSAND AND RUINS (section 3): a QUICKSAND pit holds the skiff to a crawl while it is in it (no
//  tuck) — steer round the ones beside the safe line, and JUMP the ones right across the course
//  (from course 9). A ruined WALL stands right across the course with one arch on the safe line:
//  ride through the arch; into the wall is a spin-out (and you burst through the old stone). Avenues
//  of standing PILLARS line the safe line, and FALLEN COLUMNS lie off it (low enough to jump).
//
//  DESERT CREATURES (section 4): SCORPIONS burrow under the sand; as the skiff comes near one
//  pops out and scuttles across the course — JUMP it or steer round it (from course 3). SAND WORMS
//  (from course 11) lie in wait along a stretch of the course and come up one after another, on
//  alternate sides: a ripple races across the sand first, then the worm bursts out and arches over
//  its side of the course, far too tall to jump — ride on the other side, and it dives again.
//
//  MORE TO DO (after the 5 Dec 2026 retune). BOOST PADS on the safe line, and a burst of speed off
//  a big flight landed (1). RIVALS (2): the Fire King's racers ride the safe line's clear sand; side by
//  side is a bump (speed, never a life), a moment in one's wake a slipstream burst, passing one an
//  overtake. TRICKS (3): off a dune crest, JUMP again in the air for a BARREL ROLL (again for a
//  double, a triple) and press TUCK in the air (and hold it) for a SAIL GRAB; land a roll and the burst is longer, land
//  halfway round and it is a wipe-out (a spin-out). SANDSTORMS AND TREASURE (4): from course 4
//  sandstorms blow across stretches of the course (their wind drifts you sideways; the sand in the
//  air hides everything further than STORM_SEE), and every course has treasure chests off the safe
//  line in clear sand, many of them in the storms, for the taking.
//
//  A hit (a rock, a cactus) is a SPIN-OUT: the skiff slews round for SPIN_T and drops to a crawl, so
//  the clock gains on you (from course 3 one is about all a stretch forgives), but it never costs a
//  life by itself. Beyond the posts the sand is soft and holds you back.
//
//  Every course has a SAFE LINE that the course maker keeps clear, gentle enough to steer at full
//  tuck. check.mjs proves every course can be finished in time without knowing that line.
// ─────────────────────────────────────────────────────────────
export const HALF = 11;              // half the width of the course (m): the posts stand here
export const EDGE = HALF + 6;        // the dunes at either side: the skiff can go no further out
export const SOFT = 0.55;            // beyond the posts the soft sand holds the skiff to this share of its speed
export const PR = 0.6;               // the skiff's half-width for bumping into things (m)
export const STEER = 12;             // sideways speed at full steer (m/s)
export const STEER_TUCK = 7.5;       // … while tucked
export const STEER_ACC = 60;         // how fast the skiff answers the steering (m/s²)
export const AIR_STEER = 0.5;        // in the air the steering answers this much
export const TUCK = 1.25;            // tucked under the boom: this much faster
export const SPIN_T = 1.4;           // seconds of a spin-out (no steering) (0.8 until the 5 Dec 2026 retune)
export const SPIN_V = 3;             // the speed a spin-out leaves you (m/s) (was 5)
export const SAFE_T = 1.5;           // seconds after a spin-out in which nothing else can hit you
export const GRAV = 16;              // gravity on the skiff in the air (m/s²)
export const HOP_VY = 6;             // a jump's lift-off speed: 0.75 s in the air
export const ROCK_H = 0.9;           // a rock: this high (a jump clears it) …
export const CACTUS_H = 3.4;         // … a cactus: too tall to jump
export const CLEAR_START = 45;       // metres after the start line, and after each gate, with nothing in the way
export const GATE_CLEAR = 30;
export const SAFE_SLOPE = 0.16;      // the safe line never moves sideways faster than this (m per m)
export const MERCY_T = 4;            // each life lost on a course adds this many seconds at the restart
export const AIR_PAY = 0.6;          // a flight this long (s) or longer scores
// ── the sun (section 2)
export const HOT = 0.7;              // over this the Iceman melts, and the skiff slows …
export const MELT_SLOW = 0.25;       // … by up to this much at the boiling point (heat 1)
export const ICE_COOL = 0.25;        // an ice block takes this much heat off
export const OASIS_COOL = 0.6;       // a splash through an oasis takes this much off …
export const WATER_SLOW = 0.8;       // … and the water holds the skiff to this share of its speed while it is in it
export const SHADE_COOL = 0.15;      // in a spire's shadow the heat falls this much a second
export const GATE_COOL = 0.15;       // a checkpoint's water barrels take this much off
export const RESTART_HEAT = 0.2;     // the heat you start again with after a lost life
// ── quicksand and ruins (section 3)
export const QS_V = 4;               // in quicksand the skiff crawls at this (m/s)
export const WALL_H = 4.5;           // a ruined wall: this high (no jump clears it)
export const ARCH_SPARE = 1.6;       // its arch is the safe line's clear sand, the skiff, and this much more either side (m)
export const PILLAR_H = 5.5;         // a standing pillar
export const COLUMN_H = 0.8;         // a fallen column: low enough to jump
// ── desert creatures (section 4)
export const SCORP_R = 0.55;          // a scorpion is this wide (m) …
export const SCORP_H = 0.5;           // … and this high: a jump clears it
export const SCORP_V = 3;             // it scuttles across the course this fast (m/s) …
export const SCORP_WAKE = 2.4;        // … popping out of the sand when the skiff is this many seconds away
export const WORM_R = 1.7;            // a sand worm's body is this thick (m), and far too tall to jump
export const WORM_STIR = 3.2;         // a ripple races across the sand this many seconds before the skiff gets there …
export const WORM_RISE = 1.4;         // … and the worm bursts out this many seconds before
export const WORM_UP = 5;             // it dives again once the skiff is past, or after this long
export const NO_TUCK_PACE = 0.96;    // up to this pace a skiff that never tucks can beat the clock; after it you must tuck
export const NO_TUCK_UNTIL = 2;      // … and the clock asks no more than that up to this course (was 9 until the 5 Dec 2026 retune)
export const PACE_MAX = 0.92;        // the clock never asks for more than this share of a tucked skiff's speed
export const BANK = 1;               // from course 3, at most this many seconds left over carry on past a gate
export const BONUS_LEVELS = [5, 10];
// Speed (Dune Skiff, more to do: section 1, 5 Dec 2026)
export const PAD_L = 7;              // a boost pad: this long (m) …
export const PAD_W = 1.6;            // … and this far either side of its middle (m)
export const BOOST_K = 1.2;          // boosted, the skiff's top speed is this share of its usual one …
export const BOOST_T = 1.6;          // … for this long (s) after a pad …
export const BOOST_KICK = 4;         // … which also kicks it this much faster at once (m/s)
export const LAND_BOOST_T = 0.9;     // a scoring flight (AIR_PAY or longer) landed straight: a shorter burst
// Rivals (section 2): the Fire King's racers ride the safe line; overtake them, ride in their wake
export const RIVAL_OFF = [18, 42, 66];  // they start this far ahead (m), at every start and restart
export const RIVAL_HIT_Z = 2.2, RIVAL_HIT_X = 1.4;   // overlap this close (along, across) and you bump
export const BUMP_SLOW = 0.85;          // a bump keeps this share of your speed …
export const BUMP_VX = 3;               // … and shoves you aside this fast (m/s); never a spin-out, never a life
export const DRAFT_Z = [3, 14];         // ride this far behind a rival (m) …
export const DRAFT_X = 1.1;             // … this close across …
export const DRAFT_T = 0.7;             // … for this long (s), and its slipstream slings you on:
export const DRAFT_BOOST_T = 1.0;       // a burst of this long
export const BURST_CLOCK = 1;        // the clock takes back this share of the time the bursts on the safe line save (from course 3)
export const AIR_MAX = 1.05;         // leaving the sand, a boosted skiff's sail spills the extra: no faster than this share of top speed
                                     // (so every flight still lands on the clear sand each dune keeps for it)
// Tricks (section 3): off a dune crest, JUMP again in the air for a barrel roll; hold TUCK for a sail grab
export const ROLL_T = 0.55;             // one roll takes this long (s); press again for another (up to ROLL_MAX)
export const ROLL_MAX = 3;
export const ROLL_FROM = 0.12;          // not in the first moment of a flight (a JUMP pressed a hair late for a hop does nothing)
export const ROLL_BAIL = 0.3;           // land with less than this share of a roll turned and you just pull out of it …
export const ROLL_OK = 0.8;             // … this much or more and he rights it on the way down (a sketchy landing);
                                        // anything between is a wipe-out (a spin-out: time, never a life)
export const ROLL_BURST = 0.4;          // each roll landed adds this to the landing's burst of speed (s)
// Sandstorms and treasure (section 4)
export const STORM_SEE = 45;            // in the heart of a sandstorm you can see this far (m)
export const STORM_RAMP = 40;           // a storm blows up over this many metres, and dies down over as many
export const WIND_MAX = 3;              // its wind drifts the skiff sideways at up to this (m/s): steer against it
export const CHEST_R = 1.4;             // ride this close to a treasure chest (across) to scoop it up
export const GRAB_MIN = 0.3;            // a sail grab (TUCK pressed in the air) held this long (s) counts
export const FINAL_LEVEL = 15;

/** The numbers of one course. */
export function runFor(level) {
  const n = Math.max(1, level);
  const cruise = Math.min(36, 22 * Math.pow(1.035, n - 1));          // m/s without tucking (79 km/h on course 1, 130 on course 15)
  return {
    level: n,
    cruise,
    top: cruise * TUCK,                                               // the fastest the skiff goes
    acc: cruise * 0.6,                                                // picking up speed again takes as long on every course
    len: 1300 + 90 * n,                                               // metres to the finish
    gates: n < 4 ? 2 : n < 9 ? 3 : 4,                                 // checkpoints between the start and the finish
    // the clock allows each stretch at this share of cruising speed (plus a little): from course 3 it is as
    // tight as is fair (tuck on the straights; a careful rider still makes it after one spin-out, check.mjs)
    // — owner's choice, 5 Dec 2026
    pace: n <= NO_TUCK_UNTIL ? 0.78 + 0.02 * n : TUCK * PACE_MAX,
    bank: n <= NO_TUCK_UNTIL ? Infinity : BANK,                       // seconds left over that carry on past a gate
    dunes: Math.round((1300 + 90 * n) / 1000 * Math.min(9, 4 + n * 0.4)),   // dunes on the course
    duneH: Math.min(8.5, 4 + n * 0.3),                                // how high the tallest dunes stand (m)
    perHundred: Math.min(24, n < 3 ? 5 + 1.4 * n : 8 + 2 * n),       // rocks and cacti per 100 m (more from course 3)
    cacti: n < 2 ? 1 : Math.max(0.35, 0.8 - 0.03 * n),                // the share of them that are cacti (the rest are rocks, from course 2)
    corridor: Math.max(1.8, 2.8 - 0.07 * n),                          // clear sand either side of the safe line, beyond the skiff
    heat: 1.25 * (n >= 15 ? 0.017 : n >= 11 ? 0.026 : n >= 6 ? 0.032 : 0.016 + 0.002 * n),   // how fast the sun heats him (a second), by the time of day
    oases: n < 3 ? 1 : 2,                                             // pools of water beside the safe line
    spires: n < 2 ? 1 : n < 7 ? 2 : 3,                                // rock spires whose shadows cross the course
    pits: n < 3 ? 0 : Math.min(4, 1 + Math.floor((n - 3) / 3)),       // quicksand pits beside the safe line …
    wide: n >= 13 ? 2 : n >= 9 ? 1 : 0,                               // … and right across the course: jump them
    walls: n < 4 ? 0 : n < 8 ? 1 : 2,                                 // ruined walls with an arch
    avenues: n < 4 ? 0 : n < 10 ? 1 : 2,                              // pillars lining the safe line
    columns: n < 6 ? 0 : Math.min(3, 1 + Math.floor((n - 6) / 3)),    // fallen columns
    scorpions: n < 3 ? 0 : Math.min(10, n - 2),                       // scorpions under the sand (from course 3; was 7)
    pads: n < 2 ? 0 : Math.min(7, 2 + Math.floor(n / 3)),             // boost pads on the safe line
    rivals: n < 2 ? 0 : n < 6 ? 2 : 3,                                // rival skiffs racing you
    storms: n < 4 ? 0 : Math.min(3, 1 + Math.floor((n - 4) / 4)),     // sandstorms
    wind: Math.min(WIND_MAX, 1.6 + 0.1 * n),                          // … and how hard their wind blows (m/s)
    chests: n < 3 ? 1 : Math.min(4, 1 + Math.floor(n / 4)),           // treasure chests off the safe line
    rivalK: Math.min(1.14, 1 + 0.01 * n),                              // … at this share of cruising speed
    worms: n < 11 ? 0 : n < 13 ? 1 : 2,                               // stretches where a sand worm lies in wait …
    rises: 3,                                                         // … and the times it comes up along each
  };
}

// ── The safe line ────────────────────────────────────────────
/** How steeply the safe line may swing across on a course: never faster than a tucked skiff steers
 *  at top speed (with a tenth to spare). */
export const lineSlope = (R) => Math.min(SAFE_SLOPE, STEER_TUCK * 0.9 / (1.5 * R.top));
/** Knots every 40–70 m, joined by smooth curves no steeper than lineSlope. */
function safeLine(len, rng, R) {
  const knots = [{ z: -50, x: 0 }, { z: CLEAR_START, x: 0 }], slope = lineSlope(R);
  let z = CLEAR_START, x = 0;
  while (z < len + 120) {
    const dz = rng.range(40, 70), reach = dz * slope * 0.62;        // (a smooth-step curve is 1.5× as steep in its middle)
    x = Math.max(-HALF + 3.5, Math.min(HALF - 3.5, x + rng.range(-reach, reach)));
    z += dz; knots.push({ z, x });
  }
  return knots;
}
/** A rival's lane at z: its offset from the safe line (it changes lanes smoothly over 12 m). */
export function laneAt(r, z) {
  const L = r.lanes;
  let i = 0; while (i < L.length - 1 && L[i + 1].z <= z) i++;
  const a = L[i], b = L[i + 1];
  if (!b) return a.lane;
  const t = Math.max(0, Math.min(1, (z - (b.z - 12)) / 12));
  return a.lane + (b.lane - a.lane) * t * t * (3 - 2 * t);
}
/** How deep into a sandstorm z is (0 outside, 1 in its heart), and the storm. */
export function stormAt(c, z) {
  for (const q of c.storms || []) if (z > q.z0 && z < q.z1) return { k: Math.min(1, (z - q.z0) / STORM_RAMP, (q.z1 - z) / STORM_RAMP), q };
  return { k: 0, q: null };
}
/** The wind across the course at z (m/s, + to the right). */
export const windAt = (c, z) => { const s = stormAt(c, z); return s.q ? s.q.wind * s.k : 0; };
/** Where the safe line is at z. */
export function lineAt(knots, z) {
  if (z <= knots[0].z) return knots[0].x;
  let i = 1; while (i < knots.length - 1 && knots[i].z < z) i++;
  const a = knots[i - 1], b = knots[i], t = Math.max(0, Math.min(1, (z - a.z) / (b.z - a.z || 1)));
  return a.x + (b.x - a.x) * t * t * (3 - 2 * t);
}

// ── The ground ───────────────────────────────────────────────
const STEP = 0.5;                    // the ground is kept every half metre
const BACK = 60;                     // … from 60 m before the start line
/** Height of the sand at z. */
export function groundAt(c, z) {
  const f = Math.max(0, Math.min(c.G.length - 1.001, (z + BACK) / STEP)), i = Math.floor(f);
  return c.G[i] + (c.G[i + 1] - c.G[i]) * (f - i);
}
/** Its slope at z (rise per metre). */
export function slopeAt(c, z) {
  const f = Math.max(0, Math.min(c.G.length - 1.001, (z + BACK) / STEP)), i = Math.floor(f);
  return (c.G[i + 1] - c.G[i]) / STEP;
}
/** One dune's shape: a gentle rise of `up` metres to its crest, then the slip face, `down` metres. */
function duneHeight(d, z) {
  const u = z - d.z;
  if (u <= 0 || u >= d.up + d.down) return 0;
  if (u < d.up) { const t = u / d.up; return d.h * t * t; }                                   // (steepest at the crest: it throws you)
  const t = (u - d.up) / d.down; return d.h * (1 - t) * (1 - t);                           // (the slip face: steep, then easing out)
}
/** How far a skiff leaving the crest at v m/s with an upward speed vy flies before it meets the sand again. */
export function flightFrom(c, z, y, v, vy) {
  const dt = 1 / 120; let t = 0;
  while (t < 6) { vy -= GRAV * dt; y += vy * dt; z += v * dt; t += dt; if (y <= groundAt(c, z)) return { z, t }; }
  return { z, t };
}

/** How the course winds across the desert (for the eye only: the rules never read it). */
export function bendFor(rng) { return { a: rng.range(6, 10), b: rng.range(2, 4), p: rng.range(0, 6.28), q: rng.range(0, 6.28), k: rng.range(0.009, 0.014), j: rng.range(0.03, 0.042) }; }
export const bendAt = (bend, z) => bend.a * Math.sin(z * bend.k + bend.p) + bend.b * Math.sin(z * bend.j + bend.q);

/** Build one course from the seeded dice. */
export function makeCourse(level, rng, bonus = false) {
  const R = runFor(level), bend = bendFor(rng);
  if (bonus) return mirageRush(level, rng, R, bend);
  const len = R.len, knots = safeLine(len, rng, R);
  // ── the checkpoint gates, spread evenly along the course; then the dunes, clear of them (a gate
  //    stands on flat sand, never on a dune or where a flight comes down)
  const gates = [];
  for (let k = 1; k <= R.gates; k++) gates.push({ z: Math.round(len * k / (R.gates + 1)) });
  // ── (section 3) the ruined walls and the pits right across the course come next: they want flat
  //    sand around them, so the dunes keep away from them
  const walls = [], pits = [], taken = [];
  const early = (a, b) => a < CLEAR_START + 30 || b > len - 40 || gates.some((g) => b > g.z - 25 && a < g.z + GATE_CLEAR + 10) || taken.some(([x, y]) => b > x && a < y);
  for (let i = 0, tries = 0; i < R.walls && tries < 400; tries++) {
    const z = Math.round(rng.range(CLEAR_START + 60, len - 80));
    if (early(z - 22, z + 14)) continue;
    walls.push({ z, x: lineAt(knots, z), half: R.corridor + PR + ARCH_SPARE, broken: [] }); taken.push([z - 22, z + 14]); i++;
  }
  for (let i = 0, tries = 0; i < R.wide && tries < 400; tries++) {
    const l = Math.round(rng.range(7, 10)), z = Math.round(rng.range(CLEAR_START + 80, len - 80));
    if (early(z - 45, z + l + 30)) continue;
    pits.push({ z, l, x0: -EDGE - 2, x1: EDGE + 2, wide: true }); taken.push([z - 45, z + l + 30]); i++;
  }
  const dunes = [], roll = [rng.range(0, 6.28), rng.range(0, 6.28)];
  for (let i = 0, tries = 0; i < R.dunes && tries < 400; tries++) {
    const h = rng.range(R.duneH * 0.45, R.duneH), up = h * rng.range(9, 13), down = h * rng.range(2.2, 3.2), z = rng.range(CLEAR_START + 20, len - 120);
    if (dunes.some((d) => z < d.z + d.up + d.down + 70 && z + up + down + 70 > d.z)) continue;
    if (gates.some((g) => z < g.z + GATE_CLEAR + 10 && z + up + down + 70 > g.z - 25)) continue;
    if (taken.some(([a, b]) => z - 10 < b && z + up + down + 100 > a)) continue;      // (a flight flat out can carry 80 m past the crest)
    dunes.push({ z, h, up, down }); i++;
  }
  dunes.sort((a, b) => a.z - b.z);
  const n = Math.ceil((len + BACK + 400) / STEP) + 2, G = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const z = i * STEP - BACK;
    let y = 0.5 * Math.sin(z * 0.021 + roll[0]) + 0.35 * Math.sin(z * 0.047 + roll[1]);
    for (const d of dunes) if (z > d.z && z < d.z + d.up + d.down) y += duneHeight(d, z);
    G[i] = y;
  }
  const c = { level, bonus: false, R, len, knots, dunes, G, bend };
  // where a flight off each crest comes down, at a crawl and flat out: nothing stands in between
  // (a boosted skiff leaves the sand no faster than this either: see AIR_MAX)
  for (const d of dunes) {
    const zc = d.z + d.up, y = groundAt(c, zc), far = flightFrom(c, zc, y, R.top * 1.05, R.top * 1.05 * slopeAt(c, zc - 1));
    d.crest = zc; d.land = Math.max(far.z, zc + d.down) + 8;
  }
  // ── the clock
  const stops = [0, ...gates.map((g) => g.z), len];
  // the time each stretch is allowed: at R.pace of cruising speed, plus 2 s
  c.start = allow(R, stops[1] - stops[0]);
  gates.forEach((g, k) => { g.t = allow(R, stops[k + 2] - stops[k + 1]); });
  c.gates = gates;
  // ── what stands on the sand: rocks and cacti, never on the safe line, after the start or a gate, or where a flight comes down
  // ── quicksand and ruins (section 3), before the rocks and cacti: each keeps its own stretch clear
  // (a dune's long gentle rise is fine; its crest, slip face and the flight off it are not)
  const busy = (a, b) => a < CLEAR_START + 30 || b > len - 40 || gates.some((g) => b > g.z - 25 && a < g.z + GATE_CLEAR + 10) || dunes.some((d) => b > d.crest - 12 && a < d.land + 6);
  const free = (a, b) => !busy(a, b) && !taken.some(([x, y]) => b > x && a < y);
  for (let i = 0, tries = 0; i < R.pits && tries < 400; tries++) {
    const l = Math.round(rng.range(7, 11)), z = Math.round(rng.range(CLEAR_START + 40, len - 60)), side = rng.chance(0.5) ? 1 : -1;
    if (!free(z - 10, z + l + 10)) continue;
    let gap = -1e9;                                                    // (the pit's near edge: clear of the safe line all along it)
    for (let dz = 0; dz <= l; dz += 0.5) gap = Math.max(gap, side * lineAt(knots, z + dz) + R.corridor + PR + 0.3);
    const w = rng.range(6, 9), x0 = side > 0 ? gap : -gap - w, x1 = side > 0 ? gap + w : -gap;
    if (Math.max(Math.abs(x0), Math.abs(x1)) > HALF + 2 || Math.min(Math.abs(x0), Math.abs(x1)) > HALF - 3) continue;
    pits.push({ z, l, x0: Math.max(-HALF - 2, x0), x1: Math.min(HALF + 2, x1), wide: false }); taken.push([z - 6, z + l + 6]); i++;
  }
  walls.sort((a, b) => a.z - b.z); pits.sort((a, b) => a.z - b.z);
  const worms = [], scorpions = [];
  const clearAt = (z) => z < CLEAR_START || z > len - 20 || gates.some((g) => z > g.z - 8 && z < g.z + GATE_CLEAR) || dunes.some((d) => z > d.crest - 4 && z < d.land)
    || walls.some((w) => z > w.z - 18 && z < w.z + 10) || pits.some((q) => q.wide && z > q.z - 45 && z < q.z + q.l + 30)
    || worms.some((w) => Math.abs(z - w.z) < WORM_R + 5) || scorpions.some((q) => Math.abs(z - q.z) < 4);
  const inPit = (x, z, r) => pits.some((q) => z > q.z - r - 2 && z < q.z + q.l + r + 2 && x + r + 1 > q.x0 && x - r - 1 < q.x1);
  // avenues of standing pillars either side of the safe line (ride between them)
  const avenues = [], pillars = [];
  for (let i = 0, tries = 0; i < R.avenues && tries < 800; tries++) {
    const z = Math.round(rng.range(CLEAR_START + 40, len - 90)), l = Math.round(rng.range(26, 40));
    if (!free(z - 6, z + l + 6) || clearAt(z) || clearAt(z + l)) continue;
    taken.push([z - 6, z + l + 6]); avenues.push({ z, l }); i++;
    for (let k = 0; z + k * 7.5 <= z + l; k++) for (const side of [-1, 1]) {
      const pz = z + k * 7.5;
      let x = lineAt(knots, pz) + side * (R.corridor + PR + 0.75 + 0.1);        // (as close to the line as the clear sand allows, all along the pillar)
      for (let dz = -3; dz <= 3; dz += 0.5) { const need = lineAt(knots, pz + dz) + side * (R.corridor + PR + 0.75 + 0.1); if (side * (need - x) > 0) x = need; }
      if (Math.abs(x) < HALF - 0.4) pillars.push({ x, z: pz, r: 0.75, kind: 'pillar', h: PILLAR_H, v: rng.int(0, 2), hit: 0 });
    }
  }

  // ── desert creatures (section 4): the sand worms' stretches (each keeps its own), the worm coming up
  //    on alternate sides, its body from just off the safe line's clear sand out past the dunes
  for (let i = 0, tries = 0; i < R.worms && tries < 1500; tries++) {
    // a stretch of the course where it comes up R.rises times, 45–60 m apart (or a little more, to keep
    // each rise off a dune's crest and the sand where a flight comes down)
    const at = [];
    let z = Math.round(rng.range(CLEAR_START + 60, len - 60 - (R.rises - 1) * 52));
    for (let k = 0; k < R.rises && z < len - 60; k++) {
      let pushed = 0;
      while (pushed <= 60 && (!free(z - 12, z + 12) || clearAt(z - 6) || clearAt(z + 6) || pits.some((q) => z > q.z - 12 && z < q.z + q.l + 12))) { z += 4; pushed += 4; }
      if (pushed > 60 || z > len - 60) break;
      at.push(z); z += Math.round(rng.range(45, 60));
    }
    if (at.length < R.rises) continue;
    let side = rng.chance(0.5) ? 1 : -1;
    for (const wz of at) {
      taken.push([wz - 12, wz + 12]);
      let x0 = -1e9;
      for (let dz = -WORM_R - 1; dz <= WORM_R + 1; dz += 0.5) x0 = Math.max(x0, side * lineAt(knots, wz + dz) + R.corridor + PR + 0.4);
      worms.push({ z: wz, side, x0: side * x0, x1: side * (EDGE + 4), run: i, state: 'hidden', t: 0, dodged: false });
      side = -side;
    }
    i++;
  }
  worms.sort((a, b) => a.z - b.z);
  // scorpions: each pops out of the sand where it will be close to the safe line when the skiff gets there
  for (let i = 0, tries = 0; i < R.scorpions && tries < 1200; tries++) {
    const z = Math.round(rng.range(CLEAR_START + 40, len - 50)), dir = rng.chance(0.5) ? 1 : -1;
    if (clearAt(z) || scorpions.some((q) => Math.abs(q.z - z) < 45) || worms.some((w) => Math.abs(w.z - z) < 40) || dunes.some((d) => z > d.z - 5 && z < d.land + 5)) continue;      // (on flat sand, where a hop is a full hop)
    if (pits.some((q) => z > q.z - 10 && z < q.z + q.l + 10) || avenues.some((a) => z > a.z - 10 && z < a.z + a.l + 10) || [...pillars].some((o) => Math.abs(o.z - z) < 8)) continue;
    const meet = lineAt(knots, z) + rng.range(-1.5, 1.5);           // where it will be when a skiff gets there at cruising speed
    const from = Math.max(-HALF - 3, Math.min(HALF + 3, meet - dir * SCORP_V * SCORP_WAKE));
    scorpions.push({ z, dir, from, x: from, r: SCORP_R, h: SCORP_H, kind: 'scorpion', state: 'hidden', t: 0, over: false, passed: false });
    i++;
  }
  scorpions.sort((a, b) => a.z - b.z);

  // fallen columns (they are few), off the safe line
  const columns = [];
  for (let i = 0, tries = 0; i < R.columns && tries < 1200; tries++) {
    const z = rng.range(CLEAR_START + 30, len - 30), hw = rng.range(2.2, 3.2), side = rng.chance(0.5) ? 1 : -1;
    const x = lineAt(knots, z) + side * (R.corridor + PR + hw + rng.range(0.4, 2.5));
    if (clearAt(z) || inPit(x, z, hw) || Math.abs(x) + hw > HALF || [...pillars, ...columns].some((o) => Math.abs(o.z - z) < 3 && Math.abs(o.x - x) < o.r + hw + 0.4)) continue;
    let ok = true;
    for (let dz = -3; dz <= 3 && ok; dz += 1.5) if (Math.abs(x - lineAt(knots, z + dz)) < R.corridor + PR + hw) ok = false;
    if (!ok) continue;
    columns.push({ x, z, r: hw, kind: 'column', h: COLUMN_H, v: rng.int(0, 2), hit: 0 }); i++;
  }
  // then the rocks and cacti
  const obstacles = [...pillars, ...columns], count = Math.round((len - CLEAR_START) / 100 * R.perHundred);
  for (let i = 0; i < count; i++) {
    const cactus = rng.chance(R.cacti), r = cactus ? rng.range(0.45, 0.7) : rng.range(0.8, 1.25);
    const z = rng.range(CLEAR_START, len - 20), x = rng.range(-HALF + 0.6, HALF - 0.6);
    let ok = !clearAt(z) && !inPit(x, z, r);
    for (let dz = -3; dz <= 3 && ok; dz += 1.5) if (Math.abs(x - lineAt(knots, z + dz)) < R.corridor + PR + r) ok = false;
    if (ok) for (const o of obstacles) if (Math.abs(o.z - z) < 2.6 && Math.abs(o.x - x) < o.r + r + 0.4) { ok = false; break; }
    if (ok) obstacles.push({ x, z, r, kind: cactus ? 'cactus' : 'rock', h: cactus ? CACTUS_H : ROCK_H, v: rng.int(0, 2), hit: 0 });
  }
  // a few more in the soft sand beyond the posts (scenery you can still hit)
  for (let i = 0; i < count / 3; i++) {
    const side = rng.chance(0.5) ? 1 : -1, z = rng.range(0, len + 200), x = side * rng.range(HALF + 1.5, EDGE + 8), cactus = rng.chance(0.6);
    obstacles.push({ x, z, r: cactus ? 0.55 : 1.1, kind: cactus ? 'cactus' : 'rock', h: cactus ? CACTUS_H : ROCK_H, v: rng.int(0, 2), hit: 0, out: true });
  }
  obstacles.sort((a, b) => a.z - b.z);

  Object.assign(c, { walls, pits, avenues, worms, scorpions });
  // ── the sun (section 2): rock spires beside the course whose shadows lie across it, oases beside the
  //    safe line (nothing stands in or right around one), and ice blocks: on the safe line often
  //    enough that a skiff riding it never gets too hot, and more off it
  const spires = [], oases = [], ice = [];
  for (let i = 0, tries = 0; i < R.spires && tries < 300; tries++) {
    const z = rng.range(CLEAR_START + 60, len - 80), side = rng.chance(0.5) ? 1 : -1, w = rng.range(6, 11);
    if (spires.some((q) => Math.abs(q.z - z) < 160) || gates.some((g) => Math.abs(g.z - z) < 30) || dunes.some((d) => z + 14 > d.z && z - 10 < d.land)) continue;
    spires.push({ z, side, x: side * (HALF + rng.range(3, 5.5)), w, z0: z - 6, z1: z + 10 }); i++;
  }
  for (let i = 0, tries = 0; i < R.oases && tries < 900; tries++) {
    const z = rng.range(CLEAR_START + 120, len - 100), l = rng.range(10, 15), side = rng.chance(0.5) ? 1 : -1;
    const x = Math.max(-HALF + 3, Math.min(HALF - 3, lineAt(knots, z + l / 2) + side * rng.range(4.5, 6.5)));
    if (oases.some((q) => Math.abs(q.z - z) < 300) || gates.some((g) => z + l > g.z - 20 && z < g.z + 20) || dunes.some((d) => z + l + 10 > d.z && z - 10 < d.land)) continue;
    if (taken.some(([a, b]) => z + l + 8 > a && z - 8 < b)) continue;
    let fine = true;
    for (let dz = 0; dz <= l && fine; dz += 0.5) if (Math.abs(x - lineAt(knots, z + dz)) < R.corridor + PR + 2.2 + 0.05) fine = false;
    if (!fine || obstacles.some((o) => (o.kind === 'column' || o.kind === 'pillar') && o.z > z - 6 && o.z < z + l + 6 && Math.abs(o.x - x) < 2.2 + o.r + 2.5)) continue;      // (the ruins stay where they fell)
    oases.push({ z, l, x, w: 2.2 }); i++;
  }
  for (const q of oases) for (let k = obstacles.length - 1; k >= 0; k--) { const o = obstacles[k]; if (!o.out && o.z > q.z - 6 && o.z < q.z + q.l + 6 && Math.abs(o.x - q.x) < q.w + o.r + 2.5) obstacles.splice(k, 1); }
  // on the safe line: a block every so often (three tenths of a full heat between them at cruising
  // speed, a little more than a block takes off: the checkpoints' water, the shade, the oases and the
  // blocks off the line make up the rest, and check.mjs proves a skiff on the safe line never melts)
  const every = 0.3 / R.heat * R.cruise;
  for (let z = CLEAR_START + 40; z < len - 30; z += every * rng.range(0.85, 1)) {
    let at = z;
    while (dunes.some((d) => at > d.crest - 6 && at < d.land) || gates.some((g) => Math.abs(g.z - at) < 6) || pits.some((q) => q.wide && at > q.z - 30 && at < q.z + q.l + 25) || walls.some((w) => Math.abs(w.z - at) < 4)) at += 4;      // (not in a flight or a jump, where it could be missed)
    if (at < len - 30) ice.push({ x: lineAt(knots, at), z: at, y: groundAt(c, at) + 0.7, got: false, line: true });
  }
  // and off it, for a rider who goes looking
  for (let i = 0, tries = 0; i < Math.round(len / 280) && tries < 200; tries++) {
    const z = rng.range(CLEAR_START + 30, len - 40), x = lineAt(knots, z) + (rng.chance(0.5) ? 1 : -1) * rng.range(4, 8);
    if (Math.abs(x) > HALF - 1 || dunes.some((d) => z > d.crest - 6 && z < d.land) || inPit(x, z, 1) || walls.some((w) => Math.abs(w.z - z) < 4) || worms.some((w) => Math.abs(w.z - z) < 8) || obstacles.some((o) => !o.out && Math.abs(o.z - z) < 3 && Math.abs(o.x - x) < o.r + 1.5)) continue;
    ice.push({ x, z, y: groundAt(c, z) + 0.7, got: false, line: false }); i++;
  }
  ice.sort((a, b) => a.z - b.z); spires.sort((a, b) => a.z - b.z); oases.sort((a, b) => a.z - b.z);
  Object.assign(c, { spires, oases, ice });
  // ── boost pads: on the safe line, on flat sand clear of everything else (a reward for the line)
  const pads = [];
  for (let i = 0, tries = 0; i < R.pads && tries < 600; tries++) {
    const z = rng.range(CLEAR_START + 40, len - 60), x = lineAt(knots, z + PAD_L / 2);
    if (pads.some((q) => Math.abs(q.z - z) < 110) || gates.some((g) => z + PAD_L > g.z - 20 && z < g.z + 20) || dunes.some((d) => z + PAD_L + 6 > d.z && z - 6 < d.land)) continue;
    if (inPit(x, z, PAD_L) || walls.some((w) => Math.abs(w.z - z) < 14) || worms.some((w) => Math.abs(w.z - z) < 30) || scorpions.some((q) => Math.abs(q.z - z) < 30) || oases.some((q) => z + PAD_L > q.z - 8 && z < q.z + q.l + 8)) continue;
    if (obstacles.some((o) => !o.out && o.z > z - 3 && o.z < z + PAD_L + 3 && Math.abs(o.x - x) < o.r + PAD_W + 1)) continue;
    pads.push({ z, x, l: PAD_L, used: false }); i++;
  }
  pads.sort((a, b) => a.z - b.z);
  c.pads = pads;
  // the clock again, now that the pads are down: each stretch less the time its bursts save
  c.start = allow(R, gates[0] ? gates[0].z : len, burstsIn(c, 0, gates[0] ? gates[0].z : len));
  gates.forEach((g, k) => { const b = gates[k + 1] ? gates[k + 1].z : len; g.t = allow(R, b - g.z, burstsIn(c, g.z, b)); });
  // ── crystals: a line of seven on the safe line every 110 m or so, and an arc over each crest
  const crystals = [];
  for (let z = CLEAR_START + 20; z < len - 40; z += rng.range(90, 130)) {
    if (dunes.some((d) => z + 20 > d.z && z < d.land)) continue;
    for (let k = 0; k < 7; k++) crystals.push({ x: lineAt(knots, z + k * 3), z: z + k * 3, y: groundAt(c, z + k * 3) + 0.9, got: false });
  }
  for (const d of dunes) {
    const v = R.cruise, zc = d.crest, y0 = groundAt(c, zc), vy = v * slopeAt(c, zc - 1), f = flightFrom(c, zc, y0, v, vy);
    for (let k = 1; k <= 5; k++) { const t = f.t * k / 6; crystals.push({ x: lineAt(knots, zc + v * t), z: zc + v * t, y: y0 + vy * t - GRAV / 2 * t * t + 0.9, got: false, arc: true }); }
  }
  crystals.sort((a, b) => a.z - b.z);
  Object.assign(c, { obstacles, crystals });
  // ── rivals: each with its own pace and a lane on the safe line's clear sand it changes now and then (drawn last, so the rest of the course is as it was)
  c.rivals = [];
  for (let i = 0; i < R.rivals; i++) {
    const lanes = [];
    for (let z = -60; z < len + 200; z += rng.range(60, 140)) lanes.push({ z, lane: rng.pick([-0.7, 0, 0.7]) * R.corridor });
    c.rivals.push({ id: i, off: RIVAL_OFF[i], k: R.rivalK + rng.range(-0.02, 0.02), lanes });
  }
  // ── sandstorms (after the rivals, so the rest of the course is as it was): stretches where a wind
  //    blows across the course and the sand in the air hides everything further than STORM_SEE
  const storms = [];
  for (let i = 0, tries = 0; i < R.storms && tries < 300; tries++) {
    const l = rng.range(180, 280), z0 = rng.range(CLEAR_START + 120, len - l - 120);
    if (storms.some((q) => z0 < q.z1 + 150 && z0 + l > q.z0 - 150)) continue;
    storms.push({ z0, z1: z0 + l, wind: rng.pick([-1, 1]) * R.wind }); i++;
  }
  storms.sort((a, b) => a.z0 - b.z0);
  c.storms = storms;
  // ── treasure: chests the wind has uncovered, off the safe line in clear sand (mostly every other one in a storm)
  const chests = [];
  for (let i = 0, tries = 0; i < R.chests && tries < 2000; tries++) {
    const st = storms.length && i % 2 === 0 && tries % 4 !== 3 ? storms[(i >> 1) % storms.length] : null;   // (now and then anywhere: a storm can be crowded)
    const z = st ? rng.range(st.z0 + STORM_RAMP, st.z1 - 20) : rng.range(CLEAR_START + 60, len - 80);
    const x = lineAt(knots, z) + rng.pick([-1, 1]) * (R.corridor + PR + rng.range(1.5, 5));
    if (Math.abs(x) > HALF - 1.5) continue;
    if (obstacles.some((o) => !o.out && Math.abs(o.z - z) < 8 && Math.abs(o.x - x) < o.r + 2.5)) continue;
    if (dunes.some((d) => z > d.z - 5 && z < d.land + 5) || walls.some((w) => Math.abs(w.z - z) < 25) || gates.some((g) => Math.abs(g.z - z) < 15)) continue;
    if (pits.some((q) => z > q.z - 8 && z < q.z + q.l + 8 && x > q.x0 - 2.5 && x < q.x1 + 2.5) || worms.some((w) => Math.abs(w.z - z) < 30)) continue;
    if (oases.some((q) => z > q.z - 6 && z < q.z + q.l + 6) || chests.some((q) => Math.abs(q.z - z) < 80)) continue;
    chests.push({ z, x, got: false }); i++;
  }
  chests.sort((a, b) => a.z - b.z);
  c.chests = chests;
  return c;
}
/** How much of its speed the skiff keeps at heat h: all of it up to HOT, then less, down to 1 − MELT_SLOW at the boiling point. */
export const meltK = (h) => (h > HOT ? 1 - MELT_SLOW * (h - HOT) / (1 - HOT) : 1);
/** The seconds a stretch of `m` metres is allowed. */
export const allow = (R, m, saved = 0) => Math.round((m / (R.cruise * R.pace) + 2 - saved) * 10) / 10;
/** The seconds the bursts of speed on the safe line between z0 and z1 save a rider who takes them (a
 *  boost pad, a big flight landed off each dune), as much of it as the clock takes back (BURST_CLOCK;
 *  none up to course NO_TUCK_UNTIL). The retune after "more to do", 6 Dec 2026. */
export function burstsIn(c, z0, z1) {
  if (c.level <= NO_TUCK_UNTIL) return 0;
  const pads = (c.pads || []).filter((q) => q.z >= z0 && q.z < z1).length, dunes = c.dunes.filter((d) => d.crest >= z0 && d.crest < z1).length;
  return BURST_CLOCK * (BOOST_K - 1) * (pads * BOOST_T + dunes * LAND_BOOST_T);
}

/** A mirage rush (courses 5 and 10): no clock, nothing to hit, lines of crystals weaving over the dunes. */
function mirageRush(level, rng, R, bend) {
  const len = 2400, n = Math.ceil((len + BACK + 400) / STEP) + 2, G = new Float32Array(n), dunes = [];
  for (let z = 120; z < len; z += rng.range(110, 150)) { const h = rng.range(2.5, 4.5); dunes.push({ z, h, up: h * 11, down: h * 2.6 }); }
  for (let i = 0; i < n; i++) { const z = i * STEP - BACK; let y = 0; for (const d of dunes) if (z > d.z && z < d.z + d.up + d.down) y += duneHeight(d, z); G[i] = y; }
  const c = { level, bonus: true, R, len: Infinity, knots: [{ z: -50, x: 0 }, { z: 1e9, x: 0 }], dunes, G, bend, gates: [], start: Infinity, obstacles: [], spires: [], oases: [], ice: [], walls: [], pits: [], avenues: [], worms: [], scorpions: [], pads: [], rivals: [], storms: [], chests: [] };
  for (const d of dunes) { d.crest = d.z + d.up; d.land = d.crest + 40; }
  const crystals = []; let x = 0;
  for (let k = 0; k < 600; k++) {
    const i = k % 14, z = 30 + k * 3.4;
    if (i === 0) x = Math.max(-HALF + 3, Math.min(HALF - 3, x + rng.range(-7, 7)));
    if (i < 10) crystals.push({ x: x + Math.sin(i * 0.6) * 1.2, z, y: groundAt(c, z) + 0.9, got: false });
  }
  c.crystals = crystals;
  return c;
}

/** One course in play. step() moves it by one engine step and returns what happened. */
export class CourseSim {
  constructor(course) {
    this.c = course; this.R = course.R;
    this.gate = -1;                    // the last gate passed (−1: the start line)
    this.spins = 0; this.lost = -1; this.airTime = 0;
    this.reset();
  }
  /** Back to the start line, or to the last gate passed, with the time for the stretch ahead. */
  reset() {
    const c = this.c, g = c.gates[this.gate], z = g ? g.z : 0;
    this.lost++;                       // lives lost on this course so far
    this.p = { x: lineAt(c.knots, z), z, y: groundAt(c, z), v: this.R.cruise * 0.6, vx: 0, vy: 0, air: '', airT: 0,
      tuck: false, spin: 0, spinT: 0, safe: 0, boost: 0, draft: 0, bumpT: 0, roll: 0, rollTo: 0, rollDir: 1, grab: 0, grabOn: false, soft: false, heat: this.lost > 0 ? RESTART_HEAT : 0, hot: false, shade: false, wet: null, sand: null, sink: 0 };
    for (const w of c.walls) if (w.z >= z) w.passed = false;
    for (const q of c.pads || []) if (q.z >= z) q.used = false;
    // the rivals line up ahead again
    this.rivals = (c.rivals || []).map((r, i) => { const rz = z + r.off; return { id: i, r, z: rz, x: lineAt(c.knots, rz) + laneAt(r, rz), y: groundAt(c, rz), vy: 0, air: false, vx: 0, v: this.R.cruise * r.k, nudge: 0, shove: 0, passed: false }; });
    for (const w of c.worms) if (w.z >= z) Object.assign(w, { state: 'hidden', t: 0, dodged: false });
    for (const q of c.scorpions) if (q.z >= z) Object.assign(q, { state: 'hidden', t: 0, x: q.from, over: false, passed: false });
    this.clock = (g ? g.t : c.start) + (this.lost > 0 ? MERCY_T * this.lost : 0);
    this.jumpWas = false; this.done = false; this.t = 0;
    this.i0 = 0;                       // first obstacle not yet passed
    while (this.i0 < c.obstacles.length && c.obstacles[this.i0].z < z - 3) this.i0++;
    for (const o of c.obstacles) { o.passed = o.z < z; o.over = false; }
    if (this.lost === 0) this.peak = 0;                // (the hottest he has been on this course)
  }
  step(inp, dt) {
    const ev = [], c = this.c, R = this.R, p = this.p;
    if (this.done) return ev;
    this.t += dt;
    if (!c.bonus) this.clock -= dt;
    p.safe = Math.max(0, p.safe - dt);
    p.boost = Math.max(0, p.boost - dt);
    p.bumpT = Math.max(0, p.bumpT - dt);
    const jump = !!inp.jump && !this.jumpWas; this.jumpWas = !!inp.jump;
    const tuckNow = !!inp.tuck && !this.tuckWas; this.tuckWas = !!inp.tuck;
    // ── the skiff: steering, speed
    if (p.spinT > 0) {
      p.spinT -= dt; p.spin += dt * 10;
      p.vx *= 1 - 3 * dt; p.v += (SPIN_V - p.v) * Math.min(1, 12 * dt);
      p.tuck = false;
    } else {
      p.tuck = !!inp.tuck && !p.sand;
      const grip = (p.air ? AIR_STEER : 1) * Math.max(1, p.v / R.top), want = (inp.dir || 0) * (p.tuck ? STEER_TUCK : STEER) * grip, d = want - p.vx, lim = STEER_ACC * grip * dt;   // (over top speed, a burst, the steering keeps pace: the same line per metre)
      p.vx += Math.max(-lim, Math.min(lim, d));
      if (!p.air) {
        const soft = Math.abs(p.x) > HALF;
        if (soft !== p.soft) { p.soft = soft; if (soft) ev.push({ type: 'soft' }); }
        const top = p.sand ? QS_V : (p.tuck ? R.top : R.cruise) * (p.boost > 0 ? BOOST_K : 1) * (soft ? SOFT : 1) * (p.wet ? WATER_SLOW : 1) * meltK(p.heat);
        p.v += Math.max(-R.acc * (p.sand ? 6 : soft ? 3 : 1.5) * dt, Math.min(R.acc * (p.boost > 0 ? 2 : 1) * dt, top - p.v));
      }
    }
    p.x += p.vx * dt;
    if (c.storms.length) p.x += windAt(c, p.z) * dt;                      // a sandstorm's wind drifts you across
    if (p.x > EDGE - PR) { p.x = EDGE - PR; p.vx = Math.min(0, p.vx); }
    if (p.x < -EDGE + PR) { p.x = -EDGE + PR; p.vx = Math.max(0, p.vx); }
    // ── along, and up and down the dunes
    const z0 = p.z;
    if (!p.air) {
      // (the slope it is climbing: here, or just behind if steeper, so a step that lands just past a crest
      //  still throws it, whatever the speed; found 6 Dec 2026, a boosted skiff stuck to the slip face)
      const s0 = Math.max(slopeAt(c, p.z), slopeAt(c, p.z - 0.5)), nz = p.z + p.v * dt, g1 = groundAt(c, nz);
      const leaves = g1 < p.y + p.v * s0 * dt - GRAV * dt * dt / 2 - 0.02;
      if ((jump && p.spinT <= 0 && !p.sand) || leaves) p.v = Math.min(p.v, R.top * AIR_MAX);   // (taking off: see AIR_MAX)
      if (jump && p.spinT <= 0 && !p.sand) {
        p.air = 'hop'; p.vy = p.v * s0 + HOP_VY; p.airT = 0; ev.push({ type: 'hop' });
        p.z = nz; p.y += p.vy * dt;
      } else if (leaves) {
        // the sand falls away faster than the skiff can follow it: off the crest and into the air
        p.air = 'crest'; p.vy = p.v * s0; p.airT = 0; p.z = nz; p.y += p.vy * dt;
        if (p.v * s0 > 2) ev.push({ type: 'launch' });
      } else { p.z = nz; p.y = g1; }
    } else p.z += p.v * dt;
    if (p.air) {
      p.airT += dt; p.vy -= GRAV * dt; p.y += p.vy * dt;
      // tricks: off a crest, JUMP rolls him over (press again for another), TUCK held is a sail grab
      if (jump && p.air === 'crest' && p.airT > ROLL_FROM && p.spinT <= 0 && p.rollTo < ROLL_MAX && p.rollTo - p.roll < 1.5) {
        if (p.rollTo <= p.roll) p.rollDir = Math.sign(inp.dir || 0) || p.rollDir;
        p.rollTo = Math.floor(p.roll + 1e-9) + (p.rollTo > p.roll ? 2 : 1); ev.push({ type: 'roll', n: p.rollTo });
      }
      if (p.roll < p.rollTo) p.roll = Math.min(p.rollTo, p.roll + dt / ROLL_T);
      if (tuckNow && p.spinT <= 0) p.grabOn = true;                          // (a grab is TUCK pressed in the air, not held from the ground)
      if (p.grabOn && p.tuck && p.spinT <= 0) p.grab += dt; else p.grabOn = false;
      const g = groundAt(c, p.z);
      if (p.y <= g) {
        p.y = g; p.vy = 0;
        const whole = Math.floor(p.roll + 1e-9), part = p.roll - whole;
        let rolls = whole, wipe = false, sketchy = false;
        if (p.rollTo > whole && part >= ROLL_OK) { rolls++; sketchy = true; }        // righted on the way down
        else if (p.rollTo > whole && part >= ROLL_BAIL) wipe = true;                  // landed on his side
        const grab = p.grab >= GRAB_MIN ? p.grab : 0;
        p.roll = 0; p.rollTo = 0; p.grab = 0; p.grabOn = false;
        if (wipe) { p.air = ''; p.airT = 0; this.spinOut(ev, { kind: 'roll' }); }
        else {
          if (p.airT >= AIR_PAY) {
            this.airTime += p.airT; ev.push({ type: 'air', t: p.airT });
            if (p.spinT <= 0) { p.boost = Math.max(p.boost, LAND_BOOST_T + ROLL_BURST * rolls); ev.push({ type: 'landBoost' }); }      // a big flight landed: a burst of speed
          }
          else if (p.airT > 0.25) ev.push({ type: 'land', t: p.airT });
          if (rolls || grab) ev.push({ type: 'trick', rolls, grab, sketchy });
          p.air = ''; p.airT = 0;
        }
      }
    }
    // ── the rivals: along the safe line at their own pace, in their lane (a bump pushes one aside a while)
    for (let i = 0; i < this.rivals.length; i++) {
      const q = this.rivals[i], stop = c.len + 25 + i * 6, zq = Math.min(stop, q.z + q.v * dt);
      if (!q.air) {                                          // off a crest the way the skiff flies (they hold their line in the air)
        const s0 = Math.max(slopeAt(c, q.z), slopeAt(c, q.z - 0.5)), g1 = groundAt(c, zq);
        if (g1 < q.y + q.v * s0 * dt - GRAV * dt * dt / 2 - 0.02) { q.air = true; q.vy = q.v * s0; q.y += q.vy * dt; } else q.y = g1;
      } else { q.vy -= GRAV * dt; q.y += q.vy * dt; const g = groundAt(c, zq); if (q.y <= g) { q.y = g; q.air = false; q.vy = 0; } }
      q.z = zq;
      q.shove *= 1 - Math.min(1, 1.5 * dt); q.nudge += (q.shove - q.nudge) * Math.min(1, 8 * dt);
      const x = lineAt(c.knots, q.z) + laneAt(q.r, q.z) + q.nudge;
      q.vx = (x - q.x) / dt; q.x = x;
      if (!q.passed && z0 < q.z && p.z >= q.z) { q.passed = true; ev.push({ type: 'overtake', q, pos: this.place() }); }
      else if (q.passed && p.z < q.z - 1) { q.passed = false; ev.push({ type: 'passedBy', q, pos: this.place() }); }   // (it got by again)
      // a bump: side by side, on the sand
      const dz = q.z - p.z, dx = q.x - p.x;
      if (!p.air && !q.air && Math.abs(dz) < RIVAL_HIT_Z && Math.abs(dx) < RIVAL_HIT_X && p.bumpT <= 0 && p.spinT <= 0) {
        const side = Math.sign(-dx) || 1;
        p.vx = side * BUMP_VX; p.v *= BUMP_SLOW; p.bumpT = 0.6; q.shove -= side * 1.2;
        ev.push({ type: 'bump', q });
      }
    }
    // in a rival's wake (behind it, close across, on the sand): a moment there and its slipstream slings you on
    const wake = !p.air && p.spinT <= 0 && this.rivals.some((q) => !q.air && q.z - p.z > DRAFT_Z[0] && q.z - p.z < DRAFT_Z[1] && Math.abs(q.x - p.x) < DRAFT_X);
    p.draft = wake ? p.draft + dt : Math.max(0, p.draft - 2 * dt);
    if (p.draft >= DRAFT_T) { p.draft = 0; p.boost = Math.max(p.boost, DRAFT_BOOST_T); ev.push({ type: 'draft' }); }
    // ── boost pads: ride over one (on the sand) for a burst of speed
    if (!p.air && p.spinT <= 0) for (const q of c.pads || []) {
      if (q.z > p.z) break;
      if (q.used || p.z > q.z + q.l || Math.abs(p.x - q.x) > PAD_W) continue;
      q.used = true; p.boost = BOOST_T; p.v = Math.min(R.top * BOOST_K, p.v + BOOST_KICK); ev.push({ type: 'boost', q });
    }
    // ── quicksand: it holds you while you are in it (flying over it, it cannot)
    const pit = !p.air ? c.pits.find((q) => p.z > q.z && p.z < q.z + q.l && p.x > q.x0 && p.x < q.x1) : null;
    if (pit !== p.sand) { if (pit) ev.push({ type: 'sink', q: pit }); else if (p.sand) ev.push({ type: 'free' }); p.sand = pit || null; }
    p.sink = p.sand ? Math.min(0.7, p.sink + dt * 0.8) : Math.max(0, p.sink - dt * 2);
    // ── ruined walls: through the arch, or into the old stone (a spin-out, and you burst through it)
    for (const w of c.walls) {
      if (w.passed || w.z > p.z) continue;
      if (w.z < z0 - 0.5) { w.passed = true; continue; }
      w.passed = true;
      const off = Math.abs(p.x - w.x), up = p.y - groundAt(c, w.z);
      if (off < w.half - PR || up > WALL_H) ev.push({ type: 'arch', w });
      else if (p.safe <= 0 && p.spinT <= 0) { w.broken.push(p.x); this.spinOut(ev, { kind: 'wall', w }); }
    }
    // ── rocks and cacti
    const obs = c.obstacles;
    while (this.i0 < obs.length && obs[this.i0].z < p.z - 3) this.i0++;
    for (let i = this.i0; i < obs.length; i++) {
      const o = obs[i];
      if (o.z > p.z + 3) break;
      if (o.hit) continue;                                 // knocked over: it stays down for the rest of the course
      const dx = p.x - o.x, dz = p.z - o.z, up = p.y - groundAt(c, o.z);
      if (Math.abs(dz) < 0.9 && Math.abs(dx) < o.r + PR) {
        if (up > o.h) o.over = true;                       // flying over it
        else if (p.safe <= 0 && p.spinT <= 0) { this.spinOut(ev, o); p.vx = (dx >= 0 ? 1 : -1) * 5; o.hit = 1; continue; }
      }
      if (!o.passed && dz > 0.9) {
        o.passed = true;
        if (o.over) ev.push({ type: 'cleared', o });
        else if (!o.out && p.spinT <= 0 && Math.abs(dx) < o.r + PR + 1.1) ev.push({ type: 'near', o });
      }
    }
    // ── desert creatures
    if (c.worms.length || c.scorpions.length) this.creatures(ev, dt);
    // ── the sun: the heat climbs, the shade and the ice and the water take it off
    if (!c.bonus) this.sun(ev, dt, z0);
    // ── crystals
    for (const k of c.crystals) {
      if (k.z < z0 - 1.5) continue;
      if (k.z > p.z + 1.5) break;
      if (!k.got && Math.abs(k.x - p.x) < 1.4 && Math.abs(k.y - (p.y + 0.9)) < 1.6) { k.got = true; ev.push({ type: 'crystal', k }); }
    }
    // ── treasure: ride over a chest (on the sand, or skimming low) to scoop it up
    for (const k of c.chests) {
      if (k.got || k.z > p.z || k.z < z0 - 0.5) continue;
      if (Math.abs(k.x - p.x) < CHEST_R && p.y - groundAt(c, k.z) < 1.5) { k.got = true; ev.push({ type: 'chest', k, n: c.chests.filter((q) => q.got).length, of: c.chests.length }); }
    }
    if (c.bonus) return ev;
    // ── checkpoint gates, the finish, and the clock
    for (let k = this.gate + 1; k < c.gates.length; k++) {
      const g = c.gates[k];
      if (g.z > p.z) break;
      this.gate = k; const left = this.clock, kept = Math.min(left, this.R.bank); this.clock = kept + g.t;
      p.heat = Math.max(0, p.heat - GATE_COOL);
      ev.push({ type: 'gate', g, k, left, kept, added: g.t });
    }
    if (p.z >= c.len) { this.clock = Math.max(0, this.clock); this.done = true; ev.push({ type: 'finish', left: this.clock }); return ev; }   // (over the line as the clock runs out: a finish)
    if (this.clock <= 0) { this.clock = 0; this.done = true; ev.push({ type: 'timeout' }); }
    return ev;
  }
  /** The sun on the Iceman (section 2). */
  sun(ev, dt, z0) {
    const c = this.c, p = this.p, R = this.R;
    const shade = !p.air && c.spires.some((q) => p.z > q.z0 && p.z < q.z1 && (q.side > 0 ? p.x > HALF - q.w : p.x < -HALF + q.w));
    if (shade !== p.shade) { p.shade = shade; if (shade) ev.push({ type: 'shade' }); }
    p.heat = Math.max(0, Math.min(1, p.heat + (shade ? -SHADE_COOL : R.heat) * dt));
    // an oasis: a splash as you ride into it (once a visit), and the water holds you back while you are in it
    const pool = !p.air ? c.oases.find((q) => p.z > q.z && p.z < q.z + q.l && Math.abs(p.x - q.x) < q.w) : null;
    if (pool && pool !== p.wet) { p.heat = Math.max(0, p.heat - OASIS_COOL); ev.push({ type: 'splash', q: pool }); }
    p.wet = pool || null;
    for (const b of c.ice) {
      if (b.z < z0 - 1.5) continue;
      if (b.z > p.z + 1.5) break;
      if (!b.got && Math.abs(b.x - p.x) < 1.5 && Math.abs(b.y - (p.y + 0.7)) < 1.6) { b.got = true; p.heat = Math.max(0, p.heat - ICE_COOL); ev.push({ type: 'ice', b }); }
    }
    this.peak = Math.max(this.peak, p.heat);
    const hot = p.heat > HOT;
    if (hot !== p.hot) { p.hot = hot; ev.push({ type: hot ? 'hot' : 'cooled' }); }
  }
  /** Scorpions and sand worms (section 4). */
  creatures(ev, dt) {
    const c = this.c, p = this.p, v = Math.max(p.v, 8);
    for (const q of c.scorpions) {
      const d = q.z - p.z;
      if (d > v * SCORP_WAKE + 30) break;
      if (q.state === 'gone') continue;
      if (q.state === 'hidden') { if (d < v * SCORP_WAKE && d > -2) { q.state = 'walk'; q.t = 0; ev.push({ type: 'wake', q }); } else continue; }
      q.t += dt;
      q.x += q.dir * SCORP_V * (q.state === 'flee' ? 3 : 1) * dt;
      if (Math.abs(q.x) > EDGE + 3 && q.x * q.dir > 0) { q.state = 'gone'; continue; }
      if (q.state === 'walk') {
        const dx = p.x - q.x, dz = p.z - q.z, up = p.y - groundAt(c, q.z);
        if (Math.abs(dz) < 0.9 && Math.abs(dx) < SCORP_R + PR) {
          if (up > SCORP_H) q.over = true;
          else if (p.safe <= 0 && p.spinT <= 0) { this.spinOut(ev, q); p.vx = (dx >= 0 ? 1 : -1) * 5; q.state = 'flee'; continue; }
        }
        if (!q.passed && dz > 0.9) {
          q.passed = true;
          if (q.over) ev.push({ type: 'cleared', o: q });
          else if (p.spinT <= 0 && Math.abs(dx) < SCORP_R + PR + 1.1) ev.push({ type: 'near', o: q });
        }
      }
    }
    for (const w of c.worms) {
      const d = w.z - p.z;
      if (d > v * WORM_STIR + 30) break;
      if (w.state === 'gone') continue;
      w.t += dt;
      if (w.state === 'hidden' && d < v * WORM_STIR && d > -5) { w.state = 'stir'; w.t = 0; ev.push({ type: 'stir', w }); }
      if (w.state === 'stir' && d < v * WORM_RISE) { w.state = 'up'; w.t = 0; ev.push({ type: 'erupt', w }); }
      if (w.state === 'up') {
        const lo = Math.min(w.x0, w.x1) - PR, hi = Math.max(w.x0, w.x1) + PR;
        if (Math.abs(p.z - w.z) < WORM_R && p.x > lo && p.x < hi && p.safe <= 0 && p.spinT <= 0) { this.spinOut(ev, { kind: 'worm', w }); w.state = 'dive'; w.t = 0; w.dodged = true; continue; }
        if (!w.dodged && d < -WORM_R) { w.dodged = true; ev.push({ type: 'dodge', w, close: Math.abs(p.x - w.x0) < PR + 1.5 }); }
        if (d < -12 || w.t > WORM_UP) { w.state = 'dive'; w.t = 0; }
      }
      if (w.state === 'dive' && w.t > 0.6) w.state = 'gone';
    }
  }
  /** Your place in the race: 1 + the rivals still ahead of you. */
  place() { return 1 + this.rivals.filter((q) => q.z > this.p.z).length; }
  /** A spin-out: speed lost, no steering for a moment, never a life. */
  spinOut(ev, by) {
    const p = this.p;
    p.spinT = SPIN_T; p.safe = SAFE_T + SPIN_T; p.spin = 0; p.boost = 0; p.roll = 0; p.rollTo = 0; p.grab = 0; p.grabOn = false; this.spins++;
    if (p.air) { p.air = ''; p.airT = 0; p.vy = 0; p.y = groundAt(this.c, p.z); }
    ev.push({ type: 'spin', by });
  }
}
