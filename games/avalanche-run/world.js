// ─────────────────────────────────────────────────────────────
//  AVALANCHE RUN — the rules (pure: no drawing, no sound, no engine). Shared by game.js, check.mjs,
//  test.mjs and bench.mjs.
//
//  SIDE-ON (rebuilt 21 Nov 2026 at the owner's request: the view from behind the sled never read as
//  downhill and hid the avalanche). You see the mountain from the side: x is metres along the run,
//  y is height (up is positive), and the snow falls away to the right. The sled rides the snow,
//  leaves it at kickers and drops, and flies as a thrown stone does.
//
//    JUMP   a hop: over a rock, over a narrow crack
//    ◀ ▶    in the air: backflip / front flip. Let go and the sled levels itself.
//    TUCK   on the snow: faster. In the air: a grab (a trick).
//
//  Land within LAND_OK of the snow's own angle or it is a tumble. A tumble costs ground, never a
//  life. Only the avalanche or a crevasse costs a life, and you start again from the flag.
//  The avalanche never falls far behind: beyond its run's chase distance (CHASE metres on the
//  first two runs, closer after that) it keeps pace with the sled.
// ─────────────────────────────────────────────────────────────
export const FINAL_LEVEL = 15;
export const BONUS_LEVELS = [5, 10];

export const GRAV = 20;              // m/s²
export const TAU = Math.PI * 2;
export const HOP = 8.5;              // a jump's push off the snow (m/s, square to the snow)
export const SPIN = 8.6;             // flip speed, radians a second (a full flip in 0.73 s)
export const RIGHTING = 5;           // with the buttons let go, the sled levels itself this fast (rad/s)
export const LAND_OK = 0.8;          // land within this of the snow's angle (about 46°)
export const TUCK = 1.15;            // tucked: this much faster
export const BOOST = 1.3;            // after a landed trick: this much faster …
export const TOP = 1.5;              // however it adds up, never faster than this share of cruising speed
export const BOOST_T = 1.8;          // … for this long (s)
/** The bigger the trick, the bigger the boost: one trick, two (a double flip, or a flip with a superman or a sword spin), three or more. */
export const BOOSTS = [{ k: BOOST, t: BOOST_T }, { k: 1.38, t: 2.6 }, { k: 1.45, t: 3.4 }];
export const RUSH_AFTER = 3;         // tricks landed off this many kickers in a row …
export const RUSH_T = 3.5;           // … is a rush: this long at top speed, and the avalanche thrown as far back as it goes
export const ROCKET_T = 3;           // a rocket: this long at top speed (s)
export const LETTERS = 'SLED';       // four letters hang along every run
export const GRAB_T = 0.25;          // hold a grab this long for it to count (s)
export const TUMBLE_T = 0.7;         // seconds of tumbling
export const TUMBLE_V = 0.4;         // … at this share of cruising speed
export const SAFE_T = 1.5;           // nothing can knock you down again for this long
export const START_GAP = 16;         // the avalanche starts this far behind (m)
export const CHASE = 18;             // further behind than this, the avalanche keeps pace with you (runs 1–2; closer from run 3: runFor's chase)
export const MAX_GAP = 22;           // … and it is never further behind than this
export const AV_STEP = 0.03;         // from run 3 the avalanche runs this much more of cruising speed each run …
export const AV_MAX = 1.11;          // … up to this share of it (a tucked sled, at TUCK, still pulls away: check.mjs wants 3% to spare)
export const CHASE_HARD = 9;         // from run 3 it keeps pace from this close (m) …
export const CHASE_STEP = 0.25;      // … and this much closer each run after that …
export const CHASE_MIN = 8;          // … down to this
export const MERCY_GAP = 4;          // each life lost on a run: this much more room at the restart
export const CLEAR_START = 50;       // plain snow after the start line and the flag (m)
export const GAP_CLEAR = 40;         // nothing to trip on for this far before a crevasse
/** Kickers come in four sizes: how long the kicker is (m), and how long it throws a cruising sled, as a share of the run's usual flight. */
export const KICKS = { small: { L: 6, air: 0.8 }, mid: { L: 8, air: 1.1 }, big: { L: 11, air: 1.7 }, huge: { L: 14, air: 2.35 } };
export const LIP_MAX = 1.25;         // a kicker throws the sled no faster than this share of cruising speed (so no flight is endless)
export const SLASH_T = 0.28;         // a swing of the sword lasts this long (s) …
export const SLASH_COOL = 0.42;      // … and the next can start this long after it began
export const SLASH_REACH = 4;        // it reaches this far ahead of the sled (m)
export const YETI_R = 1.3;           // a yeti: half its width …
export const YETI_H = 2.8;           // … and its height (m)
export const THROW_EVERY = 1.7;      // a yeti throws a snowball this often (s) …
export const THROW_T = 0.95;         // … and it takes this long to reach the sled
export const BALL_R = 1.3;           // a snowball hits the sled this close (m)
export const STOMP_UP = 7;           // landing on a yeti's head bounces the sled up (m/s)
export const ROCK_R = 0.9;           // a rock: half its length …
export const ROCK_H = 1.0;           // … and its height (m)
export const WOLF_R = 1.1;           // a wolf: half its length (m)
export const WOLF_STATION = 7;       // it lopes this far ahead of the sled …
export const WOLF_CROUCH = 0.55;     // … crouches, ears back and eyes burning, this long …
export const WOLF_LUNGE_T = 0.5;     // … and the lunge takes about this long
export const WOLF_BITE = 0.6;        // a bite leaves this share of your speed (never a tumble) …
export const WOLF_AGAIN = 2.5;       // … and no second bite comes this soon
export const WOLF_REST = 3.2;        // after a lunge, hit or not, it hangs back this long
export const GIANT_H = 8;            // the giant yeti (run 15) stands this tall (m)
export const GIANT_R = 1.9;          // … half its stance (m)
export const GIANT_EVERY = 6;        // it leaps down the mountain about this often (s) …
export const GIANT_WARN = 1.5;       // … and the ring shows where, this long ahead
export const REACH = 1.7;            // the sled picks up a crystal this close (m)
// ── wave 5 (owner, 29 Nov 2026: rolling boulders, ice, and ruins to grind) ──
export const BOULDER_R = 1;          // a boulder: its radius (m)
export const BOULDER_V = 0.3;        // it bounds down the run at this share of cruising speed …
export const BOULDER_AHEAD = 30;     // … from this far ahead of the sled when it breaks loose (m)
export const BOULDER_HOP = 4;        // each bound throws it up off the snow this fast (m/s): about 0.4 m high (and off a kicker it flies)
export const BOULDER_CLEAR = 0.5;    // a sled this far down into its top half still sails over it (m)
export const ICE_FAST = 1.12;        // on ice the sled runs this much faster than cruising, and tucking does nothing
export const ICE_LAND = 0.5;         // … and a landing on ice must be within this of the snow (about 29°)
export const RAIL_H = 1.1;           // a ruined wall stands this high: come down on its top to grind along it (m)
export const GRIND_MIN = 3;          // a grind this long (m) or more is a trick: points and a boost
export const POP = 7.35;             // JUMP by a wall pops the sled up onto it: this fast up off the snow (m/s), about 1.35 m high
export const POP_FROM = 3;           // … from this far before the wall …
export const POP_TO = 8;             // … to this far short of its end (later, it is an ordinary jump)
export const BACK = 90;              // snow behind the start line, for the eye and the avalanche (m)
export const AHEAD = 140;            // … and past the hut

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** An angle brought into −π..π. */
export const wrap = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };

/** What a run asks for. */
export function runFor(level) {
  const n = level, cruise = Math.min(28, 18 * Math.pow(1.032, n - 1));
  return {
    level: n,
    cruise,                                           // m/s along the snow
    top: cruise * TOP,                                // the fastest it can ride (tucked, boosted, on a steep pitch)
    acc: cruise * 0.75,                               // picking up speed takes the same time on every run
    len: 950 + 75 * n,                                // metres along to the hut
    // from run 3 the avalanche picks up pace (from run 6 it is faster than a sled that only cruises:
    // tuck, and land tricks) and keeps pace from 8–9 m behind, so a tumble or a slow landing can cost a
    // life (three tricks running, a rush, throws it back for room) — owner's choice, 5 Dec 2026
    avalanche: cruise * Math.min(AV_MAX, 0.88 + 0.014 * n + AV_STEP * Math.max(0, n - 2)),
    chase: n < 3 ? CHASE : Math.max(CHASE_MIN, CHASE_HARD - CHASE_STEP * (n - 3)),
    start: n < 3 ? START_GAP : Math.max(CHASE_MIN, CHASE_HARD - CHASE_STEP * (n - 3)),       // how far behind it starts
    grade: 0.42 + 0.011 * n,                          // how steep (fall per metre along)
    every: 60 - n,                                    // metres between things, about
    rocks: n < 2 ? 0 : Math.min(5, 1 + Math.floor(n / 3)),
    cracks: n < 2 ? 0 : Math.min(3, n - 1),                               // narrow: jump them
    yetis: n < 4 ? 0 : Math.min(4, 1 + Math.floor((n - 4) / 3)),         // swing the sword, or land on its head
    wolves: n < 8 ? 0 : Math.min(3, 1 + Math.floor((n - 8) / 3)),        // it runs with you and lunges: cut it down, or jump the lunge
    crevasses: n < 2 ? 0 : Math.min(3, 1 + Math.floor((n - 2) / 3)),     // wide: a kicker at the edge
    ruins: n < 3 ? 0 : n < 9 ? 1 : 2,                                       // walls to grind: JUMP onto the top (never in the way)
    ice: n < 5 ? 0 : Math.min(4, 1 + Math.floor((n - 5) / 3)),           // glassy: faster, no tuck, land level
    boulders: n < 7 || n >= FINAL_LEVEL ? 0 : n < 10 ? 1 : n < 13 ? 2 : 3,   // one bounds down ahead: JUMP it or smash it (not on the giant's run)
  };
}

// ── The snow ─────────────────────────────────────────────────
/** Height of the snow at x (as if there were no cracks in it). */
export function snowAt(sl, x) {
  const f = clamp(x + BACK, 0, sl.H.length - 1.001), i = Math.floor(f);
  return lerp(sl.H[i], sl.H[i + 1], f - i);
}
/** Its slope at x (rise per metre along: negative is downhill). */
export function gradeAt(sl, x) {
  const i = Math.floor(clamp(x + BACK, 0, sl.H.length - 1.001));
  return sl.H[i + 1] - sl.H[i];
}
/** How the snow lies around x, taken over the length of the sled (so a kicker's lip is not a cliff to land on). */
export function lieAt(sl, x) { return (snowAt(sl, x + 1.5) - snowAt(sl, x - 1.5)) / 3; }
/** The pitch of the mountainside itself at x: no kickers, no drops. */
export function pitchAt(sl, x) { return sl.P[Math.floor(clamp(x + BACK, 0, sl.P.length - 1))]; }
/** The ice patch at x, or null. */
export function iceAt(sl, x) { for (const i of sl.ice || []) if (x >= i.x && x <= i.x + i.w) return i; return null; }
/** The ruined wall at x, or null (its top is RAIL_H over the snow). */
export function ruinAt(sl, x) { for (const r of sl.ruins || []) if (x >= r.x && x <= r.x + r.w) return r; return null; }
/** The crevasse or crack x is over, or null. */
export function gapAt(sl, x) {
  for (const c of sl.gaps) if (x > c.x && x < c.x + c.w) return c;
  return null;
}

/** A thrown sled: from (x, y) with speed (vx, vy) until it comes down on the snow. Returns where,
 *  after how long, and whether it came down in a crevasse. `gaps: false` flies as if there were none. */
export function fly(sl, x, y, vx, vy, gaps = true) {
  const dt = 1 / 120, x0 = x; let t = 0, sunk = false;
  while (t < 8) {
    vy -= GRAV * dt; x += vx * dt; y += vy * dt; t += dt;
    const over = gaps && gapAt(sl, x), g = snowAt(sl, x);
    if (over) { if (y < g - 0.2) sunk = true; if (y < g - 3) return { x, t, far: x - x0, fell: true }; continue; }
    if (y <= g) return { x, t, far: x - x0, fell: sunk };
  }
  return { x, t, far: x - x0, fell: true };
}
/** Speed (vx, vy) of a sled riding the snow at x at v m/s, with a hop's push if it jumps there. */
export function launch(sl, x, v, hop = false) {
  const g = gradeAt(sl, x - 0.01), n = Math.hypot(1, g);
  return { vx: v / n + (hop ? HOP * -g / n : 0), vy: v * g / n + (hop ? HOP / n : 0) };
}

/** Build a run. All the dice are the seeded rng's. */
export function makeSlope(level, dice, bonus = false, squeeze = 0) {
  const rng = dice.next;
  const R = runFor(level), len = bonus ? 1400 : R.len, N = Math.ceil(BACK + len + AHEAD) + 2;
  const H = new Float32Array(N);
  // the pitch rolls: steeper here, easier there (knots every 55 m), and eases off at the hut
  const knots = []; for (let i = 0; i < N / 55 + 3; i++) knots.push(rng() * 2 - 1);
  const pitch = (x) => {
    const f = Math.max(0, (x + BACK) / 55), i = Math.floor(f), k = (1 - Math.cos((f - i) * Math.PI)) / 2;
    let g = R.grade * (1 + 0.34 * lerp(knots[i], knots[i + 1], k));
    if (x > len - 40) g = lerp(g, 0.1, clamp((x - (len - 40)) / 40, 0, 1));
    return g;
  };
  const P = new Float32Array(N);                      // the pitch of the mountainside itself, before anything is built on it
  for (let i = 1; i < N; i++) { P[i] = -pitch(i - BACK); H[i] = H[i - 1] + P[i]; }
  const sl = { level, bonus, R, len, H, P, kickers: [], gaps: [], rocks: [], yetis: [], wolves: [], crystals: [], flagX: Math.round(len / 2) };

  // What stands where: mostly kickers; a few crevasses, cracks and rocks, never more than two of
  // those in a row. They are dealt out as the run is laid, so that every one of them finds a place.
  const todo = [];
  if (!bonus) {
    for (let i = 0; i < R.crevasses; i++) todo.push('crevasse');
    for (let i = 0; i < R.cracks; i++) todo.push('crack');
    for (let i = 0; i < R.rocks; i++) todo.push('rock');
    for (let i = 0; i < R.yetis; i++) todo.push('yeti');
    for (let i = todo.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [todo[i], todo[j]] = [todo[j], todo[i]]; }
  }
  // Placed one after another down the run. A rock, crack or crevasse never stands where a flight
  // off the kicker before it can come down, however fast the sled was (tucked, boosted), and
  // leaves room after that landing to see it and jump.
  const vmax = R.top;
  // A kicker is as tall as it takes to throw a cruising sled for its size's time in the air, but never
  // so steep that it throws the sled more up than along. Where that is not enough (the big ones), the
  // mountainside steps down behind its lip: a drop, so the sled flies far out over lower snow.
  const kicker = (x, size, big) => {
    const L = KICKS[size].L, secs = (big ? 1.25 : KICKS[size].air) * (0.94 + rng() * 0.12);
    const snow = []; for (let k = 1; k <= L; k++) snow.push(H[x - L + k + BACK]);
    const build = (h) => { for (let k = 1; k <= L; k++) H[x - L + k + BACK] = snow[k - 1] + h * (k / L) ** 2; };
    const air = (v) => { const q = launch(sl, x, v); return fly(sl, x, snowAt(sl, x), q.vx, q.vy, false); };
    const steep = Math.max(0.6, L * (pitch(x) + 0.1) / 2);      // (at this height the lip points a little above level)
    let lo = 0.4, hi = big ? 12 : steep;
    for (let i = 0; i < 14; i++) { const h = (lo + hi) / 2; build(h); if (air(R.cruise).t < secs) lo = h; else hi = h; }
    build(hi);
    let drop = 0;
    if (!big && air(R.cruise).t < secs - 0.03) {
      const rest = H.slice(x + 1 + BACK), lower = (d) => { for (let i = 0; i < rest.length; i++) H[x + 1 + BACK + i] = rest[i] - d; };
      let a0 = 0, a1 = 45;
      for (let i = 0; i < 14; i++) { const d = (a0 + a1) / 2; lower(d); if (air(R.cruise).t < secs) a0 = d; else a1 = d; }
      drop = a1; lower(drop);
    }
    const kk = { x, L, size, h: hi, drop, big, far: air(R.cruise * LIP_MAX).far };
    sl.kickers.push(kk); return kk;
  };
  const sizes = level < 2 ? ['small', 'mid', 'mid', 'big'] : level < 4 ? ['small', 'mid', 'big', 'big'] : ['small', 'mid', 'big', 'big', 'huge'];
  // where a jump taken at x at full speed comes down
  const hopLands = (at) => { const q = launch(sl, at, vmax, true); return fly(sl, at, snowAt(sl, at), q.vx, q.vy, false).x; };
  const every = (bonus ? 40 : R.every) * (1 - 0.15 * squeeze);
  // (the sizes are dealt like cards, so every run has all of them)
  let deck = [];
  const deal = () => { if (!deck.length) { deck = [...sizes]; for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } } return deck.pop(); };
  let x = CLEAR_START + 18 + rng() * 10, lands = 0, ends = 0, passedFlag = false, inRow = 0, farAvg = vmax * 2;
  for (let i = 0; x < len - 85; i++) {
    // deal them out at random while there is room to spare, and one after another once there is not
    // (after a kicker, a rock, crack or crevasse has to wait for the whole of that kicker's longest flight)
    const each = every * 1.15 + farAvg * 0.5 + 55, room = len - 95 - x - (passedFlag ? 0 : CLEAR_START + 60);
    let kind = 'kicker';
    if (i > 0 && inRow < 2 && todo.length && (room <= (todo.length + 1) * each * 1.25 || rng() < todo.length * each * 1.3 / Math.max(1, room))) kind = todo.pop();
    inRow = kind === 'kicker' ? 0 : inRow + 1;
    // (where the run is getting short of room for what is still to come, the kickers are the smaller ones)
    const tight = todo.length && room <= (todo.length + 1) * each * 1.6;
    const size = kind === 'crevasse' ? 'big' : tight ? deal().replace('huge', 'small') : deal();
    if (kind !== 'kicker') x = Math.max(x, lands + (kind === 'crevasse' ? 22 + KICKS.big.L : 15));
    else x = Math.max(x, ends + KICKS[size].L + 6);         // (room for its run-up after the thing before it)
    if (!passedFlag && x > sl.flagX - 45) { passedFlag = true; x = Math.max(x, sl.flagX + CLEAR_START + 18 + rng() * 8); }
    if (x >= len - 85) { if (kind !== 'kicker') todo.push(kind); break; }
    x = Math.round(x);
    let next = x;
    if (kind === 'rock') {
      sl.rocks.push({ x, v: Math.floor(rng() * 3) });
      const second = Math.round(Math.max(hopLands(x - vmax * 0.3), hopLands(x)) + 20);
      if (level >= 9 && rng() < 0.5 && second < len - 90 && (second < sl.flagX - 45 || x > sl.flagX)) { next = second; sl.rocks.push({ x: next, v: Math.floor(rng() * 3) }); }   // a second, a jump and a landing later
      lands = Math.max(hopLands(next), hopLands(next - vmax * 0.3));
    } else if (kind === 'yeti') {
      sl.yetis.push({ x });
      lands = Math.max(hopLands(x), hopLands(x - vmax * 0.3));
    } else if (kind === 'crack') {
      sl.gaps.push({ x, w: 5 + Math.round(rng() * 2) * 0.5, crack: true });
      lands = hopLands(x) + 4;
    } else {
      const big = kind === 'crevasse', k = kicker(x, size, big);
      if (big) {
        // as wide as a slow sled (one that has just tumbled and picked itself up) still clears with room
        const slow = launch(sl, x, R.cruise * 0.7), f = fly(sl, x, snowAt(sl, x), slow.vx, slow.vy, false);
        const gap = { x: x + 1, w: clamp(Math.floor(f.far - 5), 6, 9 + Math.floor(rng() * 5)), crack: false };
        sl.gaps.push(gap); k.gap = gap;
      }
      lands = x + k.far; farAvg = k.far;
    }
    ends = Math.max(next, kind === 'crevasse' ? x + 16 : next) + 2;
    x = next + every * (0.9 + rng() * 0.45);
  }
  // (not everything found a place: lay the run again, a little closer together)
  if (todo.length && squeeze < 3) return makeSlope(level, dice, bonus, squeeze + 1);
  sl.gaps.sort((a, b) => a.x - b.x);

  // crystals: an arc along each kicker's flight, a hop's arc over each crack, lines on the snow between
  const arc = (x, v, hop, n) => {
    const q = launch(sl, x, v, hop), f = fly(sl, x, snowAt(sl, x), q.vx, q.vy, false);
    for (let i = 1; i <= n; i++) { const t = f.t * i / (n + 1); sl.crystals.push({ x: x + q.vx * t, y: snowAt(sl, x) + q.vy * t - GRAV * t * t / 2 + 0.9 }); }
  };
  for (const k of sl.kickers) {
    const from = sl.crystals.length; arc(k.x, R.cruise, false, bonus ? 7 : 5);
    // a golden crystal at the top of the flight off every huge kicker, and off some of the big ones
    if (k.size === 'huge' || (k.size === 'big' && !k.big && rng() < 0.35)) sl.crystals[from + (bonus ? 3 : 2)].gold = true;
  }
  if (!sl.crystals.some((c) => c.gold)) {             // (every run has one at least: over its biggest kicker)
    const k = [...sl.kickers].filter((q) => !q.big).sort((a, b) => b.far - a.far)[0], at = sl.crystals.filter((c) => c.x > k.x && c.x < k.x + k.far);
    if (at.length) at[Math.floor(at.length / 2)].gold = true;
  }
  for (const c of sl.gaps) if (c.crack) arc(c.x - 1.5, R.cruise, true, 3);
  for (const k of sl.kickers) {                       // a line on the snow leading up to some kickers
    if (!bonus && rng() < 0.5) continue;
    for (let j = 0; j < 4; j++) { const cx = k.x - k.L - 5 - j * 3.2; if (cx > 30 && !gapAt(sl, cx) && !sl.rocks.some((r) => Math.abs(r.x - cx) < 6) && !sl.yetis.some((r) => Math.abs(r.x - cx) < 6)) sl.crystals.push({ x: cx, y: snowAt(sl, cx) + 0.9 }); }
  }
  for (let k = 0; k < 6; k++) { const x = 20 + k * 4; sl.crystals.push({ x, y: snowAt(sl, x) + 0.9 }); }
  // things to pick up: rockets on the snow, and the four letters, each in the air just past a kicker's lip
  sl.items = [];
  if (!bonus) {
    const clear = (x) => x > CLEAR_START && Math.abs(x - sl.flagX) > 30 && x < len - 70 && !gapAt(sl, x) && !sl.rocks.some((r) => Math.abs(r.x - x) < 14) && !sl.yetis.some((r) => Math.abs(r.x - x) < 14) && !sl.gaps.some((c) => x > c.x - 40 && x < c.x + c.w + 6);
    const plain = sl.kickers.filter((k) => !k.big);
    for (let n = level < 2 ? 0 : 2 + (level > 8 ? 1 : 0), tries = 0; n > 0 && tries < 60; tries++) {
      const k = plain[Math.floor(rng() * plain.length)], x = k.x - k.L - 16;
      if (!clear(x) || sl.items.some((q) => Math.abs(q.x - x) < 120)) continue;
      sl.items.push({ kind: 'rocket', x, y: snowAt(sl, x) + 1 }); n--;
    }
    for (let i = 0; i < LETTERS.length; i++) {
      const want = len * (0.14 + 0.2 * i), k = plain.filter((q) => !q.letter).sort((a, b) => Math.abs(a.x - want) - Math.abs(b.x - want))[0];
      const q = launch(sl, k.x, R.cruise), f = fly(sl, k.x, snowAt(sl, k.x), q.vx, q.vy, false), t = Math.min(0.3, f.t * 0.25);      // (early in the flight, where a fast sled and a slow one are still close together)
      k.letter = true;
      sl.items.push({ kind: 'letter', ch: LETTERS[i], x: k.x + q.vx * t, y: snowAt(sl, k.x) + q.vy * t - GRAV * t * t / 2 + 1.6 });
    }
    sl.items.sort((a, b) => a.x - b.x);
  }
  // ice wolves: each joins the chase as the sled passes its mark, in open snow away from the
  // flag and the crevasses (the wolf itself runs with the sled from there)
  if (!bonus) {
    for (let n = R.wolves, tries = 0; n > 0 && tries < 80; tries++) {
      const at = Math.round(CLEAR_START + 30 + rng() * (len - CLEAR_START - 200));
      if (Math.abs(at - sl.flagX) < 45) continue;
      if (sl.gaps.some((c) => at > c.x - 30 && at < c.x + c.w + 20)) continue;
      if (sl.wolves.some((w) => Math.abs(w.at - at) < 130)) continue;
      sl.wolves.push({ at }); n--;
    }
    sl.wolves.sort((a, b) => a.at - b.at);
  }
  // wave 5: ruined walls to grind, ice, and the marks where boulders break loose — all on open
  // snow, clear of the kickers' lips, the crevasses and cracks, rocks, yetis, the flag and the hut
  sl.ice = []; sl.ruins = []; sl.boulders = [];
  if (!bonus) {
    const clear = (a, b, kickers = true) => a > CLEAR_START + 6 && b < len - 70 && !(b > sl.flagX - 25 && a < sl.flagX + CLEAR_START + 6)
      && !(kickers && sl.kickers.some((k) => b > k.x - k.L - 3 && a < k.x + 3))
      && !sl.gaps.some((c) => b > c.x - 12 && a < c.x + c.w + 8)
      && !sl.rocks.some((r) => b > r.x - 6 && a < r.x + 6) && !sl.yetis.some((y) => b > y.x - 8 && a < y.x + 8)
      && !sl.items.some((q) => q.kind === 'rocket' && b > q.x - 6 && a < q.x + 6);
    // a wall: on snow the sled rides (never under a kicker's flight, cruising or tucked), with nothing to
    // hit on it or for 22 m after it (room to come down). JUMP by it and the sled pops up onto its top.
    // (a crowded run that has no room like that gives a wall 12 m after it instead)
    const flown = sl.kickers.map((k) => { const q = launch(sl, k.x, R.cruise * TUCK); return [k.x - k.L - 3, fly(sl, k.x, snowAt(sl, k.x), q.vx, q.vy, false).x + 4]; });
    for (const after of [22, 12]) {
      for (let tries = 0; sl.ruins.length < R.ruins && tries < 1500; tries++) {
        const w = Math.round(15 + rng() * 6 + Math.max(0, level - 11)), x = Math.round(CLEAR_START + 30 + rng() * (len - CLEAR_START - 140));      // (longer on the fastest runs)
        if (!clear(x - 8, x + w + after, false) || flown.some(([a, b]) => x + w + 4 > a && x - 8 < b) || sl.ruins.some((r) => x < r.x + r.w + 40 && x + w + 40 > r.x)) continue;
        sl.ruins.push({ x, w, after });
        for (let k = 1; k <= 3; k++) { const cx = x + w * (k + 1) / 5; sl.crystals.push({ x: cx, y: snowAt(sl, cx) + RAIL_H + 0.9 }); }
      }
    }
    // a boulder breaks loose BOULDER_AHEAD m in front of the sled at its mark (or up to 10 m on, if a
    // snowball is in the air: never later), and however fast the sled is going it meets the boulder
    // 38–58 m on from the mark: around there nothing else is in the way
    // (kickers are fine: fly over it, or come down on top of it)
    // (and no yeti for a good way after it: the sword takes a moment to swing again after a boulder)
    const hard = (a, b) => sl.gaps.some((c) => b > c.x - 4 && a < c.x + c.w + 4) || sl.rocks.some((r) => b > r.x - 4 && a < r.x + 4) || sl.yetis.some((y) => b + 22 > y.x - 8 && a < y.x + 4);
    for (let n = R.boulders, tries = 0; n > 0 && tries < 400; tries++) {
      const at = Math.round(CLEAR_START + 40 + rng() * (len - CLEAR_START - 220));
      if (hard(at + 14, at + 78) || sl.ruins.some((r) => r.x + r.w > at + 10 && r.x < at + 70) || (at + 70 > sl.flagX - 10 && at < sl.flagX + CLEAR_START)) continue;
      if (sl.boulders.some((b) => Math.abs(b.at - at) < 160) || sl.wolves.some((w) => Math.abs(w.at - at) < 60)) continue;
      sl.boulders.push({ at }); n--;
    }
    for (let n = R.ice, tries = 0; n > 0 && tries < 400; tries++) {
      const w = Math.round(14 + rng() * 12), x = Math.round(CLEAR_START + 20 + rng() * (len - CLEAR_START - 120));
      if (!clear(x, x + w) || sl.ruins.some((r) => x < r.x + r.w + 10 && x + w + 10 > r.x - 20) || sl.ice.some((i) => x < i.x + i.w + 30 && x + w + 30 > i.x)) continue;
      sl.ice.push({ x, w }); n--;
    }
    sl.ruins.sort((a, b) => a.x - b.x); sl.ice.sort((a, b) => a.x - b.x); sl.boulders.sort((a, b) => a.at - b.at);
  }
  sl.crystals.sort((a, b) => a.x - b.x);
  sl.rocks.sort((a, b) => a.x - b.x);
  return sl;
}

// ── The ride ─────────────────────────────────────────────────
export class SlopeSim {
  constructor(slope) {
    this.sl = slope; this.R = slope.R; this.bonus = slope.bonus;
    this.flagged = false; this.lost = 0; this.tumbles = 0; this.flips = 0; this.slain = 0; this.wolvesSlain = 0; this.smashed = 0; this.grinds = 0; this.t = 0; this.balls = [];
    // run 15's set-piece: the giant yeti leaps down the mountain after the sled
    this.giant = slope.level === FINAL_LEVEL && !slope.bonus ? { state: 'away', t: 3.5, x: 0, passed: false } : null;
    this.p = {}; this.place(0);
  }
  /** Put the sled on the snow at x at cruising speed, the avalanche R.start behind (START_GAP, or the
   *  run's chase distance when that is closer; more after lost lives). */
  place(x) {
    const sl = this.sl;
    Object.assign(this.p, { x, y: snowAt(sl, x), v: this.R.cruise, vx: 0, vy: 0, air: false, from: '', airT: 0, rot: Math.atan(gradeAt(sl, x)),
      turned: 0, grab: 0, sup: 0, swordSpin: false, tumble: 0, safe: 0, boost: 0, boostK: 1, rush: 0, rocket: 0, streak: 0, tuck: false, sunk: false, buf: 0, spin: 0,
      grind: null, ground: 0, ice: false });
    this.room = Math.min(3, this.lost) * MERCY_GAP;
    this.az = x - this.R.start - this.room; this.gap = this.R.start + this.room;
    this.done = false; this.jumpHeld = false; this.slashHeld = false; this.balls = []; this.quiet = 1.5;
    Object.assign(this.p, { atk: 0, cool: 0, noBite: 0 });
    for (const y of this.sl.yetis) y.wait = 0.25;
    // the giant gathers itself afresh after a lost life
    if (this.giant && this.giant.state !== 'dazed') Object.assign(this.giant, { state: 'away', t: 3.5, x: 0, passed: false });
    // a pack already met does not come back after a lost life; the rest wait at their marks
    this.wolfBusy = false;
    for (const w of this.sl.wolves) {
      if (w.slain) { w.gone = true; continue; }
      if (w.at < x - 5) { w.gone = true; continue; }
      Object.assign(w, { joined: false, gone: false, state: 'run', wx: 0, wy: 0, t: 0, rest: 0, from: 0 });
    }
    // a boulder already met (smashed, jumped or crashed into) stays gone; the rest wait at their marks
    this.boulderBusy = false;
    for (const b of this.sl.boulders || []) {
      if (b.met || b.at < x - 5) { b.gone = true; continue; }
      Object.assign(b, { joined: false, gone: false, bx: 0, by: 0, vy: 0, spin: 0 });
    }
  }
  /** After a lost life: back to the start line, or the flag once passed. */
  reset() {
    this.lost++;
    this.place(this.flagged ? this.sl.flagX : 0);
  }
  tumbleNow(ev, why) {
    const p = this.p;
    p.tumble = TUMBLE_T; p.safe = TUMBLE_T + SAFE_T; p.boost = 0; p.rush = 0; p.rocket = 0; p.streak = 0; p.v = Math.min(p.v, this.R.cruise * TUMBLE_V); p.spin = 0;
    if (p.grind) { p.grind = null; p.ground = 0; p.air = true; p.from = 'drop'; p.vx = p.v; p.vy = 0; p.airT = 0; }      // (knocked off a wall: down to the snow)
    this.tumbles++; ev.push({ type: 'tumble', ...why });
  }

  /** The giant yeti (run 15): every six seconds or so (two more for every life lost) it leaps
   *  over the picture and lands ahead where the ring shows, flattening the snow, and stands
   *  eight metres tall in the sled's path. TUCK to shoot the gap under its stamping leg —
   *  upright it is a tumble, never a life. Off a kicker you can fly over it, and coming down
   *  on its head dazes it for good (the sword means nothing to a giant). It never aims at a
   *  sled in the air, and never lands on a crevasse, a kicker's flight, the flag or the hut. */
  giantStep(dt, ev) {
    const g = this.giant, sl = this.sl, p = this.p;
    if (!g || g.state === 'dazed') return;
    const up = p.y - snowAt(sl, p.x);
    if (g.state === 'away') {
      if ((g.t -= dt) > 0) return;
      if (p.air || p.tumble > 0 || p.safe > 0 || this.quiet > 0 || this.wolfBusy || this.balls.length) return;   // (not at a sled in the air, nor over another attack)
      // where to land: ahead, close enough that the ring and the landing play out in the
      // picture (the view shows a few seconds of snow) — on clear ground, off every flight
      const from = p.x + Math.max(26, p.v * (GIANT_WARN + 1)), hop = Math.max(46, p.v * 1.6);      // (how far a jump flies, at this speed)
      let gx = 0;
      for (let x = from; x < from + 70 && !gx; x += 2) {
        if (x > sl.len - 80 || Math.abs(x - sl.flagX) < 35) continue;
        // (clear of crevasses and cracks AND the jumps over them, of rocks and the jumps over
        //  them, of standing yetis, and of every kicker's whole flight: nobody should be thrown
        //  into the giant by the run itself)
        if (gapAt(sl, x) || sl.gaps.some((c) => x > c.x - 12 && x < c.x + c.w + hop)) continue;
        if (sl.rocks.some((r) => r.x > x - hop && r.x < x + 10) || sl.yetis.some((y) => !y.down && Math.abs(y.x - x) < 8)) continue;
        if (sl.kickers.some((k) => x > k.x - k.L - 4 && x < k.x + k.far + 8)) continue;
        if ((sl.ice || []).some((i) => x > i.x - 12 && x < i.x + i.w + 8) || (sl.ruins || []).some((r) => x > r.x - 10 && x < r.x + r.w + hop)) continue;    // (no TUCK on ice: never there; and not where a jump off a wall comes down)
        gx = x;
      }
      if (!gx) { g.t = 1.2; return; }                     // (no clear ground just there: it waits)
      g.state = 'falling'; g.t = GIANT_WARN; g.x = gx; g.passed = false;
      ev.push({ type: 'giantLeap', x: gx });
    } else if (g.state === 'falling') {
      if ((g.t -= dt) > 0) return;
      g.state = 'standing'; g.stand = 0;
      ev.push({ type: 'giantLand', x: g.x });
    } else if (g.state === 'standing') {
      g.stand += dt;
      const d = g.x - p.x;
      // coming down on its head off a kicker: dazed for good
      if (p.air && p.vy < 0 && Math.abs(d) < GIANT_R + 0.8 && up > GIANT_H * 0.55 && up < GIANT_H + 1.6) {
        g.state = 'dazed'; p.vy = STOMP_UP + 2; p.turned = 0; p.grab = 0; p.airT = 0; p.from = 'hop';
        ev.push({ type: 'giantDazed' }); return;
      }
      if (Math.abs(d) < GIANT_R + 0.4) {
        const low = up < GIANT_H * 0.45;                   // under its raised leg: a tucked sled, riding or flying low, fits through
        if (!low && p.air && up < GIANT_H * 0.55) {        // flying into its chest
          if (p.safe <= 0 && p.tumble <= 0) { p.vy = Math.max(p.vy, 3); this.tumbleNow(ev, { by: 'giant' }); }
        } else if (low && !p.tuck && p.safe <= 0 && p.tumble <= 0) {
          this.tumbleNow(ev, { by: 'giant' });             // upright into the stamp
        } else if (low && p.tuck && !g.passed && p.tumble <= 0) {
          g.passed = true; ev.push({ type: 'giantUnder' });     // shot the gap under its leg
        }
      }
      if (d < -(GIANT_R + 6)) { g.state = 'away'; g.t = GIANT_EVERY + 2 * this.lost; }      // left behind: it gathers itself to leap again
    }
  }

  /** Ice wolves: each lopes a little ahead of the sled, crouches with its eyes burning, and
   *  lunges. Cut it down mid-lunge, or jump so it sails under; a bite bleeds speed, never a
   *  tumble — the danger is the avalanche closing in. Only one creature attacks at a time. */
  wolves(dt, ev, x0) {
    const sl = this.sl, R = this.R, p = this.p, swing = p.atk > 0, up = p.y - snowAt(sl, p.x);
    const sledV = (p.x - x0) / dt;
    if (p.noBite > 0) p.noBite -= dt;
    let busy = this.balls.length > 0 || this.boulderBusy || sl.wolves.some((w) => !w.gone && w.joined && (w.state === 'crouch' || w.state === 'lunge'));
    for (const w of sl.wolves) {
      if (w.gone) continue;
      if (!w.joined) {
        if (p.x < w.at) continue;
        w.joined = true; w.state = 'run'; w.wx = p.x + 30; w.wy = snowAt(sl, w.wx); w.rest = 1.4;
        ev.push({ type: 'howl', w });
      }
      // the sword reaches it in front of the sled, loping, crouched or mid-lunge
      const d = w.wx - p.x;
      if (swing && d > -1 && d < SLASH_REACH + WOLF_R && up < 2.2 && w.wy - snowAt(sl, w.wx) < 2.2) {
        w.gone = true; w.slain = true; this.wolvesSlain++; ev.push({ type: 'wolfSlain', w }); continue;
      }
      const lost = (why) => { w.gone = true; ev.push({ type: 'wolfLost', w, by: why }); };
      if (w.state === 'run' || w.state === 'rest') {
        // keep station — ahead of the sled, or hanging back after a lunge. At top speed
        // (a rush, a rocket) it cannot keep up and is outrun, or the avalanche takes it.
        const cap = p.rush > 0 || p.rocket > 0 ? R.cruise * 1.05 : R.top * 1.04;
        const err = p.x + (w.state === 'run' ? WOLF_STATION : -5) - w.wx;
        w.wx += Math.min(Math.max(sledV + Math.max(-8, Math.min(6, err * 1.6)), 0), cap) * dt;
        w.wy = snowAt(sl, w.wx);
        if (p.x - w.wx > 26) { lost('outrun'); continue; }
        if (!this.bonus && w.wx < this.az + 2) { lost('avalanche'); continue; }
        if ((w.rest -= dt) > 0) continue;
        if (w.state === 'rest') { w.state = 'run'; w.rest = 0.6; continue; }   // done sulking: it sweeps forward again
        // never just before a crevasse: a bite there would leave the sled too slow for the
        // kicker that carries it over (70% of cruising), and a crevasse costs a life
        const gapSoon = sl.gaps.some((c) => !c.crack && c.x > p.x && c.x - p.x < p.v * 1.6 + 14);
        if (!busy && !gapSoon && Math.abs(err) < 2.5 && this.quiet <= 0 && !p.air && p.tumble <= 0 && p.safe <= 0 && p.noBite <= 0) {
          w.state = 'crouch'; w.t = WOLF_CROUCH; busy = true; ev.push({ type: 'growl', w });
        }
      } else if (w.state === 'crouch') {
        w.wx += sledV * dt; w.wy = snowAt(sl, w.wx);                   // it keeps pace while it crouches
        if ((w.t -= dt) <= 0) { w.state = 'lunge'; w.t = WOLF_LUNGE_T; w.from = w.wx - p.x; }
      } else if (w.state === 'lunge') {
        w.t -= dt;
        const k = 1 - Math.max(0, w.t) / WOLF_LUNGE_T;                 // 0 → 1 across the lunge
        w.wx = p.x + (1 - k) * w.from;
        w.wy = snowAt(sl, w.wx) + Math.sin(k * Math.PI) * 1.1;         // a flat arc back at the sled
        const settle = () => { w.state = 'rest'; w.rest = WOLF_REST; };
        if (Math.abs(w.wx - p.x) < WOLF_R + 0.8 && k > 0.35) {
          if (up < 1.6 && p.tumble <= 0 && p.safe <= 0 && p.noBite <= 0) {
            p.v = Math.max(R.cruise * TUMBLE_V, p.v * WOLF_BITE);
            p.noBite = WOLF_AGAIN; p.boost = 0; p.rush = 0; p.rocket = 0; p.streak = 0;
            ev.push({ type: 'bite', w });
          } else ev.push({ type: 'wolfUnder', w, dodged: up >= 1.6 });
          settle();
        } else if (w.t <= 0) { ev.push({ type: 'wolfUnder', w, dodged: up >= 1.6 }); settle(); }
      }
    }
    this.wolfBusy = sl.wolves.some((w) => !w.gone && w.joined && (w.state === 'crouch' || w.state === 'lunge'));
  }

  /** Rolling boulders (runs 7–14): at its mark one breaks loose ahead of the sled and bounds down
   *  the run, slower than the sled, so the sled catches it. JUMP over it, smash it with the sword, or
   *  come down on top of it off a kicker; riding into it is a tumble, never a life. It bounds off
   *  kickers like the sled does, and drops into a crevasse or crack it meets. One thing at a time:
   *  it waits while a wolf or a snowball is at you, and they wait for it. */
  boulders(dt, ev) {
    const sl = this.sl, R = this.R, p = this.p, swing = p.atk > 0;
    for (const b of sl.boulders || []) {
      if (b.gone) continue;
      if (!b.joined) {
        if (p.x > b.at + 10) { b.gone = true; b.met = true; continue; }       // (held back too long by something else: it stays put)
        if (p.x < b.at || this.wolfBusy || this.balls.length || this.quiet > 0 || p.tumble > 0) continue;
        b.joined = true; b.bx = p.x + BOULDER_AHEAD; b.by = snowAt(sl, b.bx); b.vy = 0; b.spin = 0;
        ev.push({ type: 'boulder', b });
      }
      const v = R.cruise * BOULDER_V;
      b.bx += v * dt; b.spin += v * dt / BOULDER_R;
      b.vy -= GRAV * dt; b.by += b.vy * dt;
      const ground = snowAt(sl, b.bx);
      if (gapAt(sl, b.bx) ? b.by < ground - 4 : b.bx > sl.len - 40) { b.gone = true; b.met = true; ev.push({ type: 'boulderGone', b }); continue; }
      if (!gapAt(sl, b.bx) && b.by <= ground) { const land = b.vy < -9; b.by = ground; b.vy = v * gradeAt(sl, b.bx) + BOULDER_HOP; if (land) ev.push({ type: 'boulderLand', b }); }
      const d = b.bx - p.x, top = b.by + 2 * BOULDER_R;
      if (swing && d > -1 && d < SLASH_REACH + BOULDER_R && p.y < top + 1.5) {
        b.gone = true; b.met = true; this.smashed++; ev.push({ type: 'smash', b }); continue;
      }
      if (Math.abs(d) < BOULDER_R + 0.4 && p.y < top - BOULDER_CLEAR) {
        if (p.air && p.vy < 0 && p.y > top - 1.1 && p.tumble <= 0) {          // down onto it from above: it shatters, and the sled bounces
          b.gone = true; b.met = true; this.smashed++; p.vy = STOMP_UP; p.turned = 0; p.grab = 0; p.airT = 0; p.from = 'hop';
          ev.push({ type: 'smash', b, stomp: true }); continue;
        }
        // (the rider stands tall on the sled: on the snow it can never duck a bound)
        if (p.safe <= 0 && p.tumble <= 0) { b.gone = true; b.met = true; if (p.air) p.vy = Math.max(p.vy, 3); this.tumbleNow(ev, { by: 'boulder', b }); }
        continue;
      }
      if (d < -(BOULDER_R + 0.4)) { b.gone = true; b.met = true; ev.push({ type: 'boulderOver', b, air: p.y - snowAt(sl, p.x) > 0.5 }); }
    }
    this.boulderBusy = (sl.boulders || []).some((b) => b.joined && !b.gone);
  }

  /** A landing (on the snow, or on a wall's top): a trick counts if it was flown well; crooked —
   *  further off than `ok` — it is a tumble. Returns false for a tumble. */
  land(ev, ang, near, ok, along) {
    const p = this.p, R = this.R;
    const flips = Math.floor((Math.abs(p.turned) + LAND_OK) / TAU), grab = p.grab >= GRAB_T, superman = p.sup >= GRAB_T, off = Math.min(Math.abs(wrap(p.rot - ang)), Math.abs(wrap(p.rot - near)));
    p.air = false; p.v = clamp(along, R.cruise * TUMBLE_V, R.top);
    let clean = true;
    if (p.tumble > 0 || p.airT < 0.12) { /* still tumbling, or only a skip off the snow: it just comes down */ }
    else if (off > ok) { this.tumbleNow(ev, { bad: true }); clean = false; }
    else if (this.inp.tuck && this.inp.jump && superman) { this.tumbleNow(ev, { bad: true, sup: true }); clean = false; }      // still stretched out behind the sled
    else if ((flips > 0 || grab || superman || p.swordSpin) && p.airT > 0.3) {
      const tier = clamp(flips + (superman || p.swordSpin ? 1 : 0), 1, 3), bst = BOOSTS[tier - 1];
      p.boost = bst.t; p.boostK = bst.k; this.flips += flips;
      const trick = { type: 'trick', flips, back: p.turned > 0, grab: grab && !superman, superman, spin: p.swordSpin, tier, airT: p.airT };
      ev.push(trick);
      if (p.from === 'kicker' && ++p.streak >= RUSH_AFTER) {              // tricks off three kickers running
        p.streak = 0; p.rush = RUSH_T; trick.rush = true;
        if (!this.bonus) this.az = Math.min(this.az, p.x - MAX_GAP - this.room);
        ev.push({ type: 'rush' });
      }
    } else if (p.airT > 0.25) { if (p.from === 'kicker') p.streak = 0; ev.push({ type: 'land', airT: p.airT }); }
    p.rot = near; p.turned = 0; p.grab = 0; p.sup = 0; p.swordSpin = false;
    return clean;
  }
  /** Off the end of a wall (or jumped off it): into the air, and the grind counts if it was long enough. */
  leaveWall(ev, hop) {
    const p = this.p, sl = this.sl, g = gradeAt(sl, p.x), n = Math.hypot(1, g);
    p.air = true; p.from = hop ? 'hop' : 'drop'; p.vx = p.v / n + (hop ? HOP * -g / n : 0); p.vy = p.v * g / n + (hop ? HOP / n : 0);
    p.airT = 0; p.turned = 0; p.grab = 0; p.sup = 0; p.swordSpin = false; p.sunk = false;
    if (p.ground >= GRIND_MIN) {
      this.grinds++; p.boost = Math.max(p.boost, BOOST_T); p.boostK = Math.max(p.boost > BOOST_T ? p.boostK : 1, BOOST);
      ev.push({ type: 'grind', len: p.ground });
    }
    p.grind = null; p.ground = 0;
    if (hop) ev.push({ type: 'hop' });
  }

  /** Yetis and their snowballs. */
  creatures(dt, ev, x0) {
    const sl = this.sl, p = this.p, up = p.y - snowAt(sl, p.x), swing = p.atk > 0;
    let first = true;                                  // (only the nearest yeti still standing throws: one thing to answer at a time)
    for (const y of sl.yetis) {
      if (y.down || y.x < x0 - 3) continue;
      const d = y.x - p.x, nearest = first; first = false;
      if (d > 110) break;
      // the sword: anything within its reach while it swings
      if (swing && d > -1 && d < SLASH_REACH + YETI_R && up < YETI_H + 1.5) { y.down = true; y.slain = true; this.slain++; ev.push({ type: 'slain', y }); continue; }
      if (Math.abs(d) < YETI_R + 0.5 && up < YETI_H) {
        if (p.air && p.vy < 0 && up > YETI_H * 0.55) {                      // down onto its head
          y.down = true; y.flat = true; p.vy = STOMP_UP; p.turned = 0; p.grab = 0; p.airT = 0; p.from = 'hop'; ev.push({ type: 'stomp', y });
        } else if (p.safe <= 0 && p.tumble <= 0) { y.down = true; this.tumbleNow(ev, { by: 'yeti', y }); }
        else y.down = true;                                                 // (bowled over by a sled that cannot be hurt just now)
        continue;
      }
      // it throws at where the sled will be, unless the sled is flying, down, or only just put back
      y.arm = Math.max(0, (y.arm || 0) - dt);
      // (never so late that the snowball and the yeti arrive together: the sword needs a moment between swings)
      const soon = (p.x - x0) / dt * (THROW_T + 0.65);
      if (!nearest || d < soon || d > soon + 36 || this.quiet > 0 || this.balls.length || this.wolfBusy || this.boulderBusy) continue;
      y.wait -= dt;
      if (y.wait > 0 || p.air || p.tumble > 0 || p.safe > 0) continue;
      y.wait = THROW_EVERY; y.arm = 0.5;
      const bx = y.x - 1, by = snowAt(sl, y.x) + YETI_H, tx = p.x + (p.x - x0) / dt * THROW_T, ty = snowAt(sl, tx) + 1;
      const b = { x: bx, y: by, vx: (tx - bx) / THROW_T, vy: (ty - by) / THROW_T + GRAV * THROW_T / 2 };
      this.balls.push(b); ev.push({ type: 'throw', y, b });
    }
    for (const b of this.balls) {
      b.vy -= GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      const dx = b.x - p.x, dy = b.y - (p.y + 0.9);
      if (swing && dx > -1.5 && dx < SLASH_REACH + 1 && Math.abs(dy) < 3) { b.gone = true; ev.push({ type: 'parry', b }); }
      else if (Math.hypot(dx, dy) < BALL_R) { b.gone = true; if (p.safe <= 0 && p.tumble <= 0) this.tumbleNow(ev, { by: 'ball', b }); else ev.push({ type: 'thud', b }); }
      else if (b.y < snowAt(sl, b.x) || dx < -25) { b.gone = true; ev.push({ type: 'thud', b }); }
    }
    if (this.balls.some((b) => b.gone)) this.balls = this.balls.filter((b) => !b.gone);
  }

  /** One step. inp = { dir: −1 (◀) | 0 | 1 (▶), tuck, jump, slash }. Returns what happened. */
  step(inp, dt) {
    const ev = [], sl = this.sl, R = this.R, p = this.p;
    if (this.done) return ev;
    this.t += dt; this.inp = inp;
    if (p.safe > 0) p.safe -= dt;
    if (p.boost > 0) p.boost -= dt;
    if (p.rush > 0) p.rush -= dt;
    if (p.rocket > 0) p.rocket -= dt;
    // a tumble runs down on the snow: knocked down in the air, the sled tumbles all the way down (and
    // nothing can knock it again until SAFE_T after it is up), so a knock in the air costs ground too
    if (p.tumble > 0) { if (p.air) p.safe = Math.max(p.safe, p.tumble + SAFE_T); else p.tumble -= dt; p.spin += dt * 13; }
    if (inp.jump && !this.jumpHeld) p.buf = 0.12; else if (p.buf > 0) p.buf -= dt;      // (a press a moment early still counts)
    this.jumpHeld = !!inp.jump;
    if (p.atk > 0) p.atk -= dt;
    if (p.cool > 0) p.cool -= dt;
    if (inp.slash && !this.slashHeld && p.cool <= 0 && p.tumble <= 0) { p.atk = SLASH_T; p.cool = SLASH_COOL; if (p.air && p.airT > 0.1) p.swordSpin = true; ev.push({ type: 'slash', spin: p.air && p.airT > 0.1 }); }
    this.slashHeld = !!inp.slash;
    if (this.quiet > 0) this.quiet -= dt;
    p.tuck = !!inp.tuck && p.tumble <= 0;
    const x0 = p.x;

    if (p.grind) {
      // grinding along a wall's top: the speed holds; JUMP pops off; at its end the sled flies on
      const r = p.grind, g = gradeAt(sl, p.x), n = Math.hypot(1, g), nx = p.x + p.v / n * dt;
      if (p.buf > 0 && p.tumble <= 0) { p.buf = 0; this.leaveWall(ev, true); }
      else if (nx > r.x + r.w) { p.x = r.x + r.w; this.leaveWall(ev, false); }
      else { p.ground += nx - p.x; p.x = nx; p.y = snowAt(sl, nx) + RAIL_H; p.rot = Math.atan(g); }
    } else if (!p.air) {
      // (over a lip the snow turns down sharply: the sled keeps the heading it had on the way up)
      const here = gradeAt(sl, p.x), was = gradeAt(sl, p.x - 0.7), lip = here < was - 0.25, g = lip ? was : here, n = Math.hypot(1, g);
      // (on ice: faster, and tucking does nothing)
      const ice = iceAt(sl, p.x);
      if (ice && !p.ice) ev.push({ type: 'ice' });
      p.ice = !!ice;
      let want = R.cruise * (p.tuck && !ice ? TUCK : 1) * (ice ? ICE_FAST : 1) * (p.boost > 0 ? p.boostK : 1) * clamp(1 + 0.5 * (-g - R.grade), 0.9, 1.12);
      if (p.rush > 0 || p.rocket > 0) want = R.top;
      want = Math.min(want, R.top);
      if (p.tumble > 0) want = R.cruise * TUMBLE_V;
      p.v = p.v < want ? Math.min(want, p.v + R.acc * dt) : Math.max(want, p.v - (p.tumble > 0 ? 40 : 12) * dt);
      const vx = p.v / n, vy = p.v * g / n, nx = p.x + vx * dt, over = gapAt(sl, nx), g1 = snowAt(sl, nx);
      const wall = p.buf > 0 && (sl.ruins || []).find((r) => p.x > r.x - POP_FROM && p.x < r.x + r.w - POP_TO);
      if (p.buf > 0 && p.tumble <= 0 && wall) {        // by a wall: a short pop up onto its top
        p.buf = 0; p.air = true; p.from = 'hop'; p.vx = vx; p.vy = vx * gradeAt(sl, p.x) + POP;
        ev.push({ type: 'hop', pop: true });
      } else if (p.buf > 0 && p.tumble <= 0) {         // a jump
        p.buf = 0; p.air = true; p.from = 'hop'; p.vx = vx + HOP * -g / n; p.vy = vy + HOP / n;
        ev.push({ type: 'hop' });
      } else if (lip || over || p.y + vy * dt - GRAV * dt * dt / 2 - g1 > 0.05) {      // the snow drops away faster than the sled falls
        const k = sl.kickers.find((q) => p.x > q.x - q.L && p.x < q.x + 1.5);
        const cap = k ? Math.min(1, R.cruise * LIP_MAX / p.v) : 1;      // (a kicker throws the sled no faster than LIP_MAX)
        p.air = true; p.from = k ? 'kicker' : 'drop'; p.vx = vx * cap; p.vy = vy * cap;
        if (k) ev.push({ type: 'launch', k });
      } else { p.x = nx; p.y = g1; p.rot = Math.atan(gradeAt(sl, nx)); }
      if (p.air) { p.airT = 0; p.turned = 0; p.grab = 0; p.sup = 0; p.swordSpin = false; p.sunk = false; p.ice = false; }
    }
    if (p.air) {
      const ax = p.x, ay = p.y;
      p.vy -= GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.airT += dt;
      // the sled levels itself to the mountainside as a whole; it may land flat to that, or flat to the snow right under it
      const g = snowAt(sl, p.x), ang = Math.atan(pitchAt(sl, p.x)), near = Math.atan(lieAt(sl, p.x));
      if (p.tumble <= 0) {
        if (inp.dir) { const d = -inp.dir * SPIN * dt; p.rot += d; p.turned += d; }
        else { const off = wrap(p.rot - ang); p.rot -= Math.sign(off) * Math.min(Math.abs(off), RIGHTING * dt); }
        if (inp.tuck && inp.jump && p.from !== 'hop') p.sup += dt; else if (inp.tuck) p.grab += dt;      // (TUCK and JUMP together off a kicker: the superman)
      }
      const over = gapAt(sl, p.x), wall = p.vy < 0 && p.tumble <= 0 && ruinAt(sl, p.x);
      if (wall && ay >= snowAt(sl, ax) + RAIL_H - 0.05 && p.y <= g + RAIL_H) {
        // down onto a wall's top: land there (the same rules as the snow) and grind along it
        const wa = Math.atan(gradeAt(sl, p.x)), n = Math.hypot(1, Math.tan(wa)), along = (p.vx + p.vy * Math.tan(wa)) / n;
        p.y = g + RAIL_H;
        if (this.land(ev, wa, wa, LAND_OK, along)) { p.grind = wall; p.ground = 0; p.rot = wa; ev.push({ type: 'grindOn', r: wall }); }
        else { p.air = true; p.vx = p.v * Math.cos(wa); p.vy = p.vx * Math.tan(wa); }      // (a crooked landing: tumbles off the wall, down to the snow)
      } else if (over) {
        if (p.y < g - 0.2) p.sunk = true;
        if (p.y < g - 3) { this.done = true; ev.push({ type: 'fell', gap: over }); return ev; }
      } else if (p.y <= g) {
        if (p.sunk) { this.done = true; ev.push({ type: 'fell' }); return ev; }
        // (a skip off the snow keeps its speed; a real landing keeps what runs along the snow it lands on)
        const n = Math.hypot(1, Math.tan(near)), along = p.airT < 0.12 ? Math.hypot(p.vx, p.vy) : (p.vx + p.vy * Math.tan(near)) / n;
        p.y = g;
        this.land(ev, ang, near, iceAt(sl, p.x) ? ICE_LAND : LAND_OK, along);       // (on ice, land level: a crooked landing wobbles over)
      }
    }

    // rocks: a tumble on the snow or low over it; cleared in the air
    for (const r of sl.rocks) {
      if (r.x < x0 - 2 || r.hit) continue;
      if (r.x > p.x + 2) break;
      if (Math.abs(p.x - r.x) < ROCK_R + 0.5 && p.y - snowAt(sl, p.x) < ROCK_H) {
        if (p.safe <= 0 && p.tumble <= 0) { r.hit = true; if (p.air) { p.vy = Math.max(p.vy, 3); } this.tumbleNow(ev, { by: 'rock', r }); }
      } else if (!r.passed && p.x > r.x + ROCK_R + 0.5) { r.passed = true; if (p.air) ev.push({ type: 'cleared', r }); }
    }
    this.wolves(dt, ev, x0);
    this.boulders(dt, ev);
    this.creatures(dt, ev, x0);
    this.giantStep(dt, ev);
    for (const c of sl.crystals) {
      if (c.got || c.x < x0 - REACH) continue;
      if (c.x > p.x + REACH) break;
      if (Math.abs(c.y - (p.y + 0.9)) < REACH) { c.got = true; ev.push({ type: 'crystal', c }); }
    }
    for (const q of sl.items) {
      if (q.got || q.x < x0 - REACH) continue;
      if (q.x > p.x + REACH) break;
      if (Math.abs(q.y - (p.y + 0.9)) < REACH + 1.3) {
        q.got = true;
        if (q.kind === 'rocket') p.rocket = ROCKET_T;
        ev.push({ type: q.kind, q, all: q.kind === 'letter' && sl.items.every((w) => w.kind !== 'letter' || w.got) });
      }
    }
    if (!this.flagged && p.x >= sl.flagX) { this.flagged = true; ev.push({ type: 'flag' }); }

    // the avalanche: it keeps to its own speed, but never lets you get far ahead
    if (!this.bonus) {
      let av = R.avalanche / Math.hypot(1, R.grade);          // (its speed along the snow, seen from the side)
      if (this.gap > R.chase + this.room) av = Math.max(av, (p.x - x0) / dt);
      this.az = Math.max(this.az + av * dt, p.x - MAX_GAP - this.room);
      this.gap = p.x - this.az;
    }
    if (p.x >= sl.len && !p.air) { this.done = true; ev.push({ type: 'hut', gap: this.gap }); return ev; }
    if (!this.bonus && this.gap <= 0 && p.x < sl.len) { this.done = true; ev.push({ type: 'caught' }); }
    return ev;
  }
}
