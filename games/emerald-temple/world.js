// ─────────────────────────────────────────────────────────────
//  EMERALD TEMPLE — the rules (pure: no DOM, no canvas, no sound). Shared by game.js, the level
//  checker (check.mjs) and the bots (bot.js: test.mjs, bench.mjs), so they all move exactly as the
//  player does.
//
//  The emerald from the Fire King's crown fell into an overgrown jungle temple, and the Iceman goes in
//  after it. Each level is one hand-drawn stretch of the temple (levels.js), climbed from the way in at
//  the BOTTOM up to the Emerald Door at the top.
//
//  The Iceman is Magma Escape's own (movement, jump, ice blade and melting from ../magma-escape/world.js),
//  so he feels the same in every game he stars in. His size is his health: Full → Drips → Cracks → Small;
//  melted away, he loses a heart and the level starts again.
//
//  THE HEAT (the temple's own twist): the jungle air melts him slowly ALL the time. In a SUNBEAM (light
//  through a hole in the roof) he melts fast; in the SHADE of the old stonework he doesn't melt at all;
//  standing in a COOL SPRING freezes him back up. A dew lily freezes him back a size.
//  TRAPS: spike traps rise out of the floor every few seconds (watch them shiver first); dart walls shoot
//  a dart across their corridor every few seconds, at knee height (jump it, or wait in the gap).
//  THE EMERALD DOOR: it is sealed by glyph plates in the floor (jaguar 1, serpent 2, macaw 3). The glyphs
//  carved over the door give the order: stand on the plates in that order and the door opens. A plate out
//  of turn makes them all spring back up (a puff of hot steam that never takes his last size).
//
//  FROM LEVEL 6 (section 2): THE FREEZE: he can freeze himself into an ICE STATUE and step out of it (it costs
//  ice). The statue stands where he stood: on a STATUE PLATE it holds that plate's stone gates open until it
//  melts (faster in a sunbeam); anywhere, it stops darts and rolling stones. LEVERS (slash one) swing the
//  temple's stone gates and lower or raise its VINE BRIDGES. ROLLING STONES roll out of carved mouths every
//  few seconds, along the floors and down off the edges, until they smash against a wall: jump them.
//
//  FROM LEVEL 11 (section 3): STONE GUARDIANS walk their beat back and forth, turning at walls, edges and ice
//  statues: jump over one, or turn it round with the blade (it stops a moment, then walks away from him).
//  FALSE FLOORS look like the stone floor but give way a moment after he lands on one (a hairline crack is the
//  tell), and stay gone. CRUMBLING STEPS hold him for a moment, then fall, and grow back a few seconds later.
//
//  Tiles:   # stone    = a mossy ledge (one-way, jump up through it)    : shade    ! a sunbeam    ~ a cool spring
//           G a stone gate a lever opens   g a gate a lever shuts   b a vine bridge a lever lowers (then a ledge)
//           h a stone gate held open by an ice statue on the statue plate
//  Markers (air): S the way in   D the Emerald Door   o a jade bead   * a dew lily   ^ a spike trap (in the floor below)
//                 > < a dart wall shooting right / left (from that tile)   1 2 3 a glyph plate (in the floor below)
//                 L a lever   H the statue plate (in the floor below)   R a rolling-stone mouth (rolls away from the wall)
//                 K a stone guardian (walks the floor below)   f a false floor   c a crumbling step (both one-way, like a ledge)
// ─────────────────────────────────────────────────────────────
import {
  TILE, COLS, DT, AIR, ROCK, LEDGE, isFloor, moveBody, stepPlayer, makePlayer, playerBox, overlap, halfW, bodyH,
  slashBox, boxInRock, MAX_HP, STAGES, stageOf, sizeIdx, INV_T, KB_T, KB_VX, KB_VY, SLASH_T, SLASH_CD, SLASH_ON, SLASH_BUF, EV_JUMP, CRYSTAL_HP,
} from '../magma-escape/world.js';

export { TILE, COLS, DT, AIR, ROCK, LEDGE, isFloor, playerBox, overlap, halfW, bodyH, MAX_HP, STAGES, stageOf, sizeIdx, SLASH_T, stepPlayer, moveBody };
export const SHADE = 4, SUN = 5, SPRING = 6;

// ── Tunables ─────────────────────────────────────────────────
/** The jungle heat: ice melted a second in the open (a size is 25). */
export const heatOf = (level) => 2.2 + 0.16 * Math.min(level, 16);
/** A level's own heat: the level's opts may make its hall hotter or cooler than the slope (hk). */
export const heatFor = (m, level) => heatOf(level) * (m.hk ?? 1);
export const SUN_K = 8;                       // a sunbeam melts this many times faster
export const SPRING_HP = 30;                  // a cool spring freezes back this much a second
export const SPRING_CAP = 50;                 // ... until its cold water is spent (each spring tile, once a try)
export const LILY_HP = CRYSTAL_HP;            // a dew lily: a size
// Spike traps: down, then a shiver (the warning), then up. Each trap runs on its own phase.
export const SPIKE_P = 2.8, SPIKE_WARN = 0.5, SPIKE_UP = 0.95, SPIKE_DMG = 35, SPIKE_HW = 11, SPIKE_H = 18;
export const spikeState = (s, t) => { const u = ((t + s.ph) % SPIKE_P + SPIKE_P) % SPIKE_P, down = SPIKE_P - SPIKE_UP - SPIKE_WARN; return u < down ? 'down' : u < down + SPIKE_WARN ? 'warn' : 'up'; };
// Dart walls: a dart every DART_P s, at knee height, flying until it hits stone.
export const DART_P = 3.4, DART_V = 300, DART_DMG = 28, DART_Y = 14, DART_HW = 9, DART_HH = 3, MAX_DARTS = 12;
export const PLATE_HW = 13;                   // a glyph plate's half width
export const WRONG_HEAT = 10;                 // a plate out of turn: the steam
export const BEAD_PTS = 40, LILY_PTS = 25, PLATE_PTS = 60, DOOR_PTS = 300;
export const GLYPHS = ['', 'jaguar', 'serpent', 'macaw'];
// The freeze (from FREEZE_FROM): an ice statue costs ice and stands ICE_T s (a sunbeam melts it STATUE_SUN× faster).
export const FREEZE_FROM = 6, FREEZE_COST = 14, ICE_T = 12, STATUE_SUN = 3, STATUE_HW = 11;
export const canFreeze = (level) => level >= FREEZE_FROM;
// Levers: slashed, they swing every gate and bridge; a moment before they can be thrown again.
export const LEVER_CD = 0.5, LEVER_HW = 9, LEVER_H = 30;
// Rolling stones: one out of each mouth every STONE_P s; they roll, fall, and smash at a wall.
export const STONE_P = 4.2, STONE_V = 140, STONE_R = 11, STONE_DMG = 35, STONE_G = 1400, MAX_STONES = 8;
export const GATE = { G: 1, g: 2, b: 3, h: 4 };
// section 3: stone guardians, false floors, crumbling steps
export const GUARD_V = 62, GUARD_HW = 11, GUARD_H = 34, GUARD_DMG = 35, GUARD_STUN = 1.1, GUARD_BEAT = 2.5 * 24;   // (it walks its beat: this far either side of where it stands)
export const FALSE_T = 0.14;                         // a false floor holds him this long
export const CRUMBLE_T = 0.75, CRUMBLE_BACK = 3.5;   // a crumbling step: how long it holds him, how soon it grows back

// ── The map ──────────────────────────────────────────────────
/** Parse a level's rows (top to bottom) into a tile map with its markers. */
export function parseMap(rows, name = '', opts = {}) {
  const R = rows.length, C = rows[0].length;
  if (C !== COLS) throw new Error(`${name}: rows must be ${COLS} wide (got ${C})`);
  const t = new Uint8Array(R * C);
  const m = { name, R, C, w: C * TILE, h: R * TILE, t, spawn: null, exit: null, beads: [], lilies: [], spikes: [], darts: [], plates: [], gates: [], levers: [], holds: [], mouths: [], guards: [], falses: [], crumbs: [], ...opts };
  rows.forEach((row, r) => {
    if (row.length !== C) throw new Error(`${name}: row ${r} is ${row.length} wide`);
    for (let c = 0; c < C; c++) {
      const ch = row[c], cx = c * TILE + TILE / 2, foot = (r + 1) * TILE, i = r * C + c;
      if (ch === '#') t[i] = ROCK;
      else if (ch === '=') t[i] = LEDGE;
      else if (ch === ':') t[i] = SHADE;
      else if (ch === '!') t[i] = SUN;
      else if (ch === '~') t[i] = SPRING;
      else if (ch === 'S') m.spawn = { x: cx, y: foot };
      else if (ch === 'D') m.exit = { x: cx, y: foot };
      else if (ch === 'o') m.beads.push({ x: cx, y: r * TILE + TILE / 2 });
      else if (ch === '*') m.lilies.push({ x: cx, y: r * TILE + TILE / 2 });
      else if (ch === '^') m.spikes.push({ x: cx, y: foot, ph: ((c * 0.61 + r * 0.37) % 1) * SPIKE_P });
      else if (ch === '>' || ch === '<') m.darts.push({ x: ch === '>' ? c * TILE : (c + 1) * TILE, y: foot - DART_Y, dir: ch === '>' ? 1 : -1, ph: ((c * 0.43 + r * 0.29) % 1) * DART_P });
      else if (ch >= '1' && ch <= '3') m.plates.push({ id: +ch, x: cx, y: foot });
      else if (GATE[ch]) { m.gates.push({ c, r, kind: ch }); t[i] = ch === 'G' || ch === 'h' ? ROCK : AIR; }
      else if (ch === 'L') m.levers.push({ x: cx, y: foot, c, r });
      else if (ch === 'H') m.holds.push({ x: cx, y: foot });
      else if (ch === 'R') m.mouths.push({ x: cx, y: foot - STONE_R, c, r, ph: ((c * 0.53 + r * 0.31) % 1) * STONE_P });
      else if (ch === 'K') m.guards.push({ x: cx, y: foot, c, r: r + 1 });
      else if (ch === 'f') m.falses.push({ c, r });                  // (air to the planner: never stand on one)
      else if (ch === 'c') { m.crumbs.push({ c, r }); t[i] = LEDGE; } // (a ledge to the planner: it grows back)
      else if (ch !== '.') throw new Error(`${name}: unknown tile '${ch}' at row ${r}`);
    }
  });
  if (!m.spawn || !m.exit) throw new Error(`${name}: needs an S and a D`);
  m.plates.sort((a, b) => a.id - b.id);
  m.order ||= m.plates.map((q) => q.id);                  // the glyphs over the door
  if (opts.spikePh) m.spikes.forEach((s, i) => { if (opts.spikePh[i] != null) s.ph = opts.spikePh[i]; });
  if (opts.dartPh) m.darts.forEach((d, i) => { if (opts.dartPh[i] != null) d.ph = opts.dartPh[i]; });
  for (const q of m.mouths) q.dir = tileAt(m, q.c - 1, q.r) === ROCK ? 1 : -1;
  for (const q of m.guards) q.dir = tileAt(m, q.c + 1, q.r - 1) === ROCK || !isFloor(tileAt(m, q.c + 1, q.r)) ? -1 : 1;
  m.moving = m.gates.length + m.falses.length + m.crumbs.length > 0;   // tiles that change while he plays
  return m;
}

/** The temple's tiles with the gates and bridges set: lever thrown or not, a statue on the plate or not. */
export function setGates(m, t, lever, held) {
  for (const g of m.gates) {
    const i = g.r * m.C + g.c;
    if (g.kind === 'b') t[i] = lever ? LEDGE : AIR;
    else t[i] = (g.kind === 'G' ? lever : g.kind === 'g' ? !lever : held) ? AIR : ROCK;
  }
  return t;
}
const states = new Map();
/** A copy of the map in one gate state (the planner and checker plan on these). Cached. */
export function stateMap(m, lever, held, fooled = false) {
  fooled = fooled && m.falses.length > 0;
  if (!m.gates.length && !fooled) return m;
  const key = `${m.name}|${lever ? 1 : 0}${held ? 1 : 0}${fooled ? 'f' : ''}`;
  if (!states.has(key)) {
    const t = setGates(m, m.t.slice(), lever, held);
    if (fooled) for (const q of m.falses) t[q.r * m.C + q.c] = LEDGE;   // the floor as a player taken in by it sees it
    states.set(key, { ...m, name: key, t, base: m });
  }
  return states.get(key);
}

/** Outside the map counts as stone. */
export const tileAt = (m, c, r) => (c < 0 || r < 0 || c >= m.C || r >= m.R ? ROCK : m.t[r * m.C + c]);
export const tileAtPx = (m, x, y) => tileAt(m, Math.floor(x / TILE), Math.floor(y / TILE));
/** The air he is in, by the tile at his chest: SHADE, SUN, or plain air. His feet in a spring: SPRING. */
export function airOf(m, p) {
  const k = tileAtPx(m, p.x, p.y - bodyH(p.k) * 0.6);
  return k === SHADE || k === SUN ? k : AIR;
}
export const inSpring = (m, p) => tileAtPx(m, p.x, p.y - 4) === SPRING;
export const atDoor = (p, m) => Math.abs(p.x - m.exit.x) < 22 && p.ground && Math.abs(p.y - m.exit.y) < 2;
export const spikeBox = (s) => [s.x - SPIKE_HW, s.y - SPIKE_H, s.x + SPIKE_HW, s.y];
export const plateBox = (q) => [q.x - PLATE_HW, q.y - 30, q.x + PLATE_HW, q.y];
export const onPlate = (p, q) => p.ground && Math.abs(p.y - q.y) < 1 && Math.abs(p.x - q.x) < PLATE_HW;
export const dartBox = (d) => [d.x - DART_HW, d.y - DART_HH, d.x + DART_HW, d.y + DART_HH];
export const statueBox = (q) => [q.x - STATUE_HW, q.y - q.h, q.x + STATUE_HW, q.y];
export const leverBox = (q) => [q.x - LEVER_HW, q.y - LEVER_H, q.x + LEVER_HW, q.y];
export const stoneBox = (q) => [q.x - STONE_R + 2, q.y - STONE_R + 2, q.x + STONE_R - 2, q.y + STONE_R];
export const guardBox = (q) => [q.x - GUARD_HW, q.y - GUARD_H, q.x + GUARD_HW, q.y];
export const onHold = (q, x, y) => Math.abs(y - q.y) < 1 && Math.abs(x - q.x) < PLATE_HW;
/** Where a dart wall's darts stop: the first stone in its line. */
export function dartEnd(m, d) {
  const r = Math.floor(d.y / TILE);
  let c = Math.floor((d.x + d.dir * 2) / TILE);
  while (c >= 0 && c < m.C && tileAt(m, c, r) !== ROCK) c += d.dir;
  return d.dir > 0 ? c * TILE : (c + 1) * TILE;
}

// ── One level ────────────────────────────────────────────────
export class TempleSim {
  constructor(m, level) {
    this.base = m; this.level = level; this.heat = heatFor(m, level);
    this.m = m.moving ? { ...m, t: m.t.slice() } : m;                 // gates, false floors, steps: its own copy of the tiles
    for (const d of m.darts) d.end ??= dartEnd(m, d);
    this.reset();
  }

  /** The start of the level, and every retry after a lost heart: full size, the plates up again. */
  reset() {
    const m = this.m;
    this.resets = (this.resets || 0) + 1;
    this.p = makePlayer(m);
    this.t = 0; this.done = false;
    this.beads = m.beads.map((q) => ({ ...q, got: false }));
    this.lilies = m.lilies.map((q) => ({ ...q, got: false }));
    this.pressed = []; this.wrongT = 0; this.lockedT = 0; this.under = 0;
    this.flying = []; this.hits = 0; this.water = new Map();
    this.lever = false; this.leverCD = 0; this.statues = []; this.stones = []; this.pending = false;
    if (m.gates.length) setGates(this.base, m.t, false, false);
    for (const q of m.falses) m.t[q.r * m.C + q.c] = LEDGE;
    for (const q of m.crumbs) m.t[q.r * m.C + q.c] = LEDGE;
    this.ff = m.falses.map(() => ({ t: 0, gone: false }));
    this.cr = m.crumbs.map(() => ({ t: 0, gone: false, back: 0 }));
    this.guards = m.guards.map((q) => ({ x: q.x, y: q.y, x0: q.x, dir: q.dir, stun: 0 }));
    this.ev = [];
  }
  /** The cold water left in the spring tile at index i. */
  waterAt(i) { return this.water.get(i) ?? SPRING_CAP; }
  /** Is a statue holding the statue plate? */
  get held() { return this.statues.some((q) => this.m.holds.some((h) => onHold(h, q.x, q.y))); }
  get doorOpen() { return this.pressed.length >= this.m.order.length; }

  /** A copy to try a move on (the bots look ahead with it). */
  clone() {
    const c = Object.create(TempleSim.prototype);
    Object.assign(c, this);
    c.p = { ...this.p, atk: this.p.atk ? { ...this.p.atk, hit: [] } : null };
    c.beads = this.beads.map((q) => ({ ...q })); c.lilies = this.lilies.map((q) => ({ ...q }));
    c.pressed = this.pressed.slice(); c.flying = this.flying.map((d) => ({ ...d }));
    c.statues = this.statues.map((q) => ({ ...q })); c.stones = this.stones.map((q) => ({ ...q }));
    c.water = new Map(this.water);
    c.ff = this.ff.map((q) => ({ ...q })); c.cr = this.cr.map((q) => ({ ...q })); c.guards = this.guards.map((q) => ({ ...q }));
    if (this.m !== this.base) c.m = { ...this.m, t: this.m.t.slice() };
    c.ev = [];
    return c;
  }

  /** One 1/120 s step. inp = { dir, jumpPress, jumpHeld, up, down, slashPress, freezePress }. Returns this step's events. */
  step(inp) {
    const ev = this.ev = [];
    const p = this.p, m = this.m;
    const t0 = this.t; this.t += DT;
    this.stepDarts(t0);
    this.stepStones(t0);
    this.stepStatues();
    this.stepFloors();
    this.stepGuards();
    if (p.dead || this.done) return ev;
    if (p.inv > 0) p.inv -= DT;
    if (p.atkCD > 0) p.atkCD -= DT;
    if (this.wrongT > 0) this.wrongT -= DT;
    if (this.lockedT > 0) this.lockedT -= DT;

    // the blade (it cuts nothing in section 1 but vines and air; it feels the same as everywhere)
    p.slashBuf = inp.slashPress ? SLASH_BUF : Math.max(0, p.slashBuf - DT);
    if (p.slashBuf > 0 && p.atkCD <= 0 && !p.atk) {
      const kind = inp.down && !p.ground ? 'down' : inp.up && !inp.dir ? 'up' : 'side';
      p.atk = { kind, t: 0, face: p.face, hit: [] };
      p.atkCD = SLASH_CD; p.slashBuf = 0;
      ev.push({ type: 'slash', kind });
    }
    if (p.atk) {
      p.atk.t += DT;
      // a lever in the blade's way swings
      if (this.leverCD <= 0 && p.atk.t >= SLASH_ON[0] && p.atk.t <= SLASH_ON[1] && m.levers.some((q) => overlap(slashBox(p), leverBox(q)))) this.throwLever();
      // a stone guardian in the blade's way: chipped, it stops a moment and turns away from him
      if (p.atk.t >= SLASH_ON[0] && p.atk.t <= SLASH_ON[1]) for (const q of this.guards) {
        if (p.atk.hit.includes(q) || !overlap(slashBox(p), guardBox(q))) continue;
        p.atk.hit.push(q); q.dir = q.x < p.x ? -1 : 1; q.stun = GUARD_STUN;
        ev.push({ type: 'clang', x: q.x, y: q.y - GUARD_H * 0.6 });
      }
      if (p.atk.t >= SLASH_T) p.atk = null;
    }
    if (this.leverCD > 0) this.leverCD -= DT;
    if (this.pending) this.syncGates();
    // the freeze: an ice statue where he stands, and he steps out of it
    if (inp.freezePress && canFreeze(this.level) && p.ground && !p.dead) {
      if (p.hp > FREEZE_COST + 1 && !this.statues.some((q) => Math.abs(q.x - p.x) < STATUE_HW * 2 && Math.abs(q.y - p.y) < 2)) {
        this.statues.push({ x: p.x, y: p.y, h: bodyH(p.k), k: p.k, face: p.face, t: ICE_T });
        if (this.statues.length > 3) this.statues.shift();
        this.melt(FREEZE_COST);
        ev.push({ type: 'statue', x: p.x, y: p.y, hold: m.holds.some((h) => onHold(h, p.x, p.y)) });
        this.syncGates();
      } else ev.push({ type: 'nofreeze' });
    }

    const wasGround = p.ground;
    if (stepPlayer(p, inp, m) & EV_JUMP) ev.push({ type: 'jump', x: p.x, y: p.y });
    if (p.ground) this.standOn();
    if (p.ground && !wasGround) ev.push({ type: 'land', x: p.x, y: p.y, hard: p.fallV > 520 });
    if (p.y < p.best) p.best = p.y;
    if (p.grow) this.tryGrow();

    // the heat: shade stops it, a sunbeam multiplies it, a spring freezes him back up
    const air = airOf(m, p), wi = inSpring(m, p) ? Math.floor((p.y - 4) / TILE) * m.C + Math.floor(p.x / TILE) : -1;
    const cool = wi >= 0 && this.waterAt(wi) > 0;
    p.air_ = air; p.cool = cool;
    if (cool) {
      const n = Math.min(SPRING_HP * DT, this.waterAt(wi), Math.max(0, MAX_HP - p.hp));
      this.water.set(wi, this.waterAt(wi) - n);
      this.heal(n, true);
      if (this.waterAt(wi) <= 0) ev.push({ type: 'dry', c: wi % m.C, r: Math.floor(wi / m.C) });
    }
    else if (air !== SHADE) this.melt(this.heat * (air === SUN ? SUN_K : 1) * DT);
    if (p.dead) return ev;

    // spike traps
    const pb = playerBox(p);
    for (const s of m.spikes) {
      if (spikeState(s, this.t) !== 'up' || p.inv > 0) continue;
      if (overlap(pb, spikeBox(s))) { this.damage(SPIKE_DMG, 'spike', p.x < s.x ? -1 : 1); if (p.dead) return ev; break; }
    }
    // stone guardians
    if (p.inv <= 0) for (const q of this.guards) if (overlap(playerBox(p), guardBox(q))) { this.damage(GUARD_DMG, 'guard', p.x < q.x ? -1 : 1); if (p.dead) return ev; break; }
    // darts
    for (const d of this.flying) {
      if (d.dead || p.inv > 0) continue;
      if (overlap(playerBox(p), dartBox(d))) { d.dead = true; this.damage(DART_DMG, 'dart', d.dir); if (p.dead) return ev; }
    }

    // jade beads and dew lilies
    const b = playerBox(p);
    for (const q of this.beads) if (!q.got && overlap(b, [q.x - 10, q.y - 10, q.x + 10, q.y + 10])) { q.got = true; ev.push({ type: 'bead', x: q.x, y: q.y, all: this.beads.every((o) => o.got) }); }
    for (const q of this.lilies) if (!q.got && overlap(b, [q.x - 11, q.y - 11, q.x + 11, q.y + 11])) { q.got = true; this.heal(LILY_HP); ev.push({ type: 'lily', x: q.x, y: q.y }); }

    // glyph plates
    // (a plate counts as he steps onto it: standing on, it does nothing more)
    const under = m.plates.find((q) => onPlate(p, q))?.id || 0, stepped = under !== this.under;
    this.under = under;
    for (const q of m.plates) {
      if (!stepped || q.id !== under || this.pressed.includes(q.id)) continue;
      if (q.id === m.order[this.pressed.length]) {
        this.pressed.push(q.id);
        ev.push({ type: 'plate', id: q.id, x: q.x, y: q.y, n: this.pressed.length, open: this.doorOpen });
      } else {
        const back = this.pressed.slice();
        this.pressed = []; this.wrongT = 0.8;
        this.melt(Math.min(WRONG_HEAT, Math.max(0, p.hp - 26)));          // never his last size
        ev.push({ type: 'wrong', id: q.id, x: q.x, y: q.y, back });
      }
    }

    // the Emerald Door
    if (atDoor(p, m)) {
      if (this.doorOpen) { this.done = true; ev.push({ type: 'door', x: m.exit.x, y: m.exit.y }); }
      else if (this.lockedT <= 0) { this.lockedT = 1.2; ev.push({ type: 'locked' }); }
    }
    return ev;
  }

  /** The dart walls fire on their beat; darts fly until they hit stone. */
  stepDarts(t0) {
    const m = this.m;
    for (const d of m.darts) {
      const k0 = Math.floor((t0 + d.ph) / DART_P), k1 = Math.floor((this.t + d.ph) / DART_P);
      if (k1 > k0 && this.flying.length < MAX_DARTS) { this.flying.push({ x: d.x, y: d.y, dir: d.dir, end: d.end, dead: false }); this.ev.push({ type: 'dart', x: d.x, y: d.y }); }
    }
    for (const f of this.flying) {
      f.x += f.dir * DART_V * DT;
      if (!f.dead && this.statues.some((q) => overlap(dartBox(f), statueBox(q)))) { f.dead = true; this.ev.push({ type: 'thunk', x: f.x, y: f.y, ice: true }); continue; }
      if ((f.dir > 0 && f.x + DART_HW >= f.end) || (f.dir < 0 && f.x - DART_HW <= f.end)) { if (!f.dead) this.ev.push({ type: 'thunk', x: f.end, y: f.y }); f.dead = true; }
    }
    if (this.flying.some((f) => f.dead)) this.flying = this.flying.filter((f) => !f.dead);
  }

  /** A lever, slashed: every gate and bridge swings. */
  throwLever() {
    this.lever = !this.lever; this.leverCD = LEVER_CD;
    this.ev.push({ type: 'lever', on: this.lever });
    this.syncGates();
  }
  /** Set the gates to the lever and the statue plate, but never shut a gate on him (it waits until he is clear). */
  syncGates() {
    const m = this.m;
    if (!m.gates.length) return;
    const was = m.t.slice(), held = this.held, pb = playerBox(this.p);
    setGates(this.base, m.t, this.lever, held);
    this.pending = false;
    for (const g of m.gates) {
      const i = g.r * m.C + g.c;
      if (m.t[i] === ROCK && was[i] !== ROCK && overlap(pb, [g.c * TILE, g.r * TILE, (g.c + 1) * TILE, (g.r + 1) * TILE])) { m.t[i] = was[i]; this.pending = true; }
      else if (m.t[i] !== was[i]) this.ev.push({ type: 'gate', c: g.c, r: g.r, kind: g.kind, open: m.t[i] !== ROCK });
    }
  }
  /** Statues melt (faster in a sunbeam). */
  stepStatues() {
    if (!this.statues.length) return;
    const before = this.held;
    for (const q of this.statues) q.t -= DT * (tileAtPx(this.m, q.x, q.y - q.h * 0.6) === SUN ? STATUE_SUN : 1);
    const gone = this.statues.filter((q) => q.t <= 0);
    if (gone.length) {
      this.statues = this.statues.filter((q) => q.t > 0);
      for (const q of gone) this.ev.push({ type: 'thaw', x: q.x, y: q.y });
    }
    if (before !== this.held) this.syncGates();
  }
  /** Rolling stones: out of each mouth on its beat; they roll along the floor, fall off edges, smash at walls. */
  stepStones(t0) {
    const m = this.m, p = this.p;
    for (const q of m.mouths) {
      const k0 = Math.floor((t0 + q.ph) / STONE_P), k1 = Math.floor((this.t + q.ph) / STONE_P);
      if (k1 > k0 && this.stones.length < MAX_STONES) { this.stones.push({ x: q.x, y: q.y, vx: q.dir * STONE_V, vy: 0, a: 0, dead: false }); this.ev.push({ type: 'roll', x: q.x, y: q.y }); }
    }
    for (const s of this.stones) {
      if (s.dead) continue;
      // fall, then land on a floor (stone or ledge)
      s.vy += STONE_G * DT;
      let ny = s.y + s.vy * DT;
      const below = Math.floor((ny + STONE_R) / TILE), wasBelow = Math.floor((s.y + STONE_R - 0.01) / TILE);
      if (s.vy > 0 && below > wasBelow && isFloor(tileAt(m, Math.floor(s.x / TILE), below))) { ny = below * TILE - STONE_R; s.vy = 0; }
      else if (s.vy >= 0 && isFloor(tileAt(m, Math.floor(s.x / TILE), Math.floor((s.y + STONE_R + 0.5) / TILE))) && Math.abs((s.y + STONE_R) % TILE) < 0.5) { ny = s.y; s.vy = 0; }
      s.y = ny;
      const nx = s.x + s.vx * DT, front = nx + Math.sign(s.vx) * STONE_R;
      if (tileAt(m, Math.floor(front / TILE), Math.floor(s.y / TILE)) === ROCK) { s.dead = true; this.ev.push({ type: 'crumble', x: s.x, y: s.y }); continue; }
      s.x = nx; s.a += s.vx * DT / STONE_R;
      if (s.y > m.h + 40) { s.dead = true; continue; }
      // a statue in the way: both shatter
      const st = this.statues.find((q) => overlap(stoneBox(s), statueBox(q)));
      if (st) { s.dead = true; st.t = 0; this.ev.push({ type: 'crumble', x: s.x, y: s.y }); continue; }
      if (!p.dead && !this.done && p.inv <= 0 && overlap(playerBox(p), stoneBox(s))) this.damage(STONE_DMG, 'stone', Math.sign(s.vx) || 1);
    }
    if (this.stones.some((s) => s.dead)) this.stones = this.stones.filter((s) => !s.dead);
  }

  /** His weight on a false floor or a crumbling step. */
  standOn() {
    const p = this.p, m = this.m, r = Math.round(p.y / TILE), hw = halfW(p.k);
    const c0 = Math.floor((p.x - hw + 1) / TILE), c1 = Math.floor((p.x + hw - 1) / TILE);
    const cm = Math.floor(p.x / TILE);                                           // (a false floor: his weight is over it)
    m.falses.forEach((q, i) => { if (q.r === r && q.c === cm && !this.ff[i].gone) this.ff[i].on = true; });
    m.crumbs.forEach((q, i) => { if (q.r === r && q.c >= c0 && q.c <= c1 && !this.cr[i].gone && !this.cr[i].t) { this.cr[i].t = DT; this.ev.push({ type: 'shake', c: q.c, r: q.r }); } });
  }
  /** False floors give way under him; crumbling steps, once stood on, fall and grow back. */
  stepFloors() {
    const m = this.m;
    m.falses.forEach((q, i) => {
      const f = this.ff[i];
      if (f.gone || !f.on) return;
      f.t += DT;
      if (f.t >= FALSE_T) { f.gone = true; m.t[q.r * m.C + q.c] = AIR; this.ev.push({ type: 'trapdoor', c: q.c, r: q.r, x: q.c * TILE + TILE / 2, y: q.r * TILE }); }
    });
    m.crumbs.forEach((q, i) => {
      const f = this.cr[i];
      if (f.gone) {
        f.back -= DT;
        if (f.back <= 0 && !overlap(playerBox(this.p), [q.c * TILE, q.r * TILE - 1, (q.c + 1) * TILE, (q.r + 1) * TILE])) { f.gone = false; f.t = 0; m.t[q.r * m.C + q.c] = LEDGE; this.ev.push({ type: 'regrow', c: q.c, r: q.r }); }
        return;
      }
      if (!f.t) return;
      f.t += DT;
      if (f.t >= CRUMBLE_T) { f.gone = true; f.back = CRUMBLE_BACK; m.t[q.r * m.C + q.c] = AIR; this.ev.push({ type: 'stepfall', c: q.c, r: q.r, x: q.c * TILE + TILE / 2, y: q.r * TILE }); }
    });
  }
  /** Stone guardians walk their floor, turning at walls, edges, ice statues and each other. */
  stepGuards() {
    const m = this.m;
    for (const q of this.guards) {
      if (q.stun > 0) { q.stun -= DT; continue; }
      const nx = q.x + q.dir * GUARD_V * DT, front = nx + q.dir * GUARD_HW, c = Math.floor(front / TILE), r = Math.round(q.y / TILE);
      const blocked = Math.abs(nx - q.x0) > GUARD_BEAT || tileAt(m, c, r - 1) === ROCK || tileAt(m, c, r - 2) === ROCK || !isFloor(tileAt(this.base, c, r)) || m.crumbs.some((o) => o.c === c && o.r === r)
        || this.statues.some((s) => Math.abs(s.y - q.y) < 2 && overlap(guardBox({ x: nx, y: q.y }), statueBox(s)))
        || this.guards.some((o) => o !== q && Math.abs(o.y - q.y) < 2 && Math.abs(o.x - nx) < GUARD_HW * 2 && Math.sign(o.x - q.x) === q.dir);
      if (blocked) { q.dir = -q.dir; continue; }
      q.x = nx;
    }
  }

  /** The heat takes ice off him (no knock-back). */
  melt(n) {
    const p = this.p;
    if (n <= 0 || p.dead) return;
    const before = sizeIdx(p);
    p.hp = Math.max(0, p.hp - n);
    if (p.hp <= 0) { p.dead = true; p.vx = 0; p.grow = false; this.ev.push({ type: 'melt', x: p.x, y: p.y }); return; }
    const after = Math.min(before, stageOf(p.hp));
    if (after !== before) { p.k = STAGES[after].k; this.ev.push({ type: 'stage', from: before, to: after }); }
  }

  /** A trap: ice off, and a knock away from it (kb = -1 | 1). */
  damage(n, kind, kb) {
    const p = this.p;
    this.hits++;
    p.inv = INV_T; p.atk = null;
    p.vx = kb * KB_VX; p.vy = KB_VY; p.kbT = KB_T;
    p.ground = false; p.jumped = false; p.coyote = 0;
    this.ev.push({ type: 'hurt', kind, x: p.x, y: p.y - bodyH(p.k) / 2 });
    this.melt(n);
  }

  heal(n, quiet = false) {
    const p = this.p, was = p.hp;
    p.hp = Math.min(MAX_HP, p.hp + n);
    if (stageOf(p.hp) > sizeIdx(p)) p.grow = true;
    this.tryGrow();
    if (!quiet && p.hp > was) this.ev.push({ type: 'heal' });
  }

  /** Grow to the size his hp gives him, if the bigger body fits where he stands. */
  tryGrow() {
    const p = this.p, to = stageOf(p.hp), from = sizeIdx(p), want = STAGES[to].k;
    if (to <= from) { p.grow = false; return; }
    const hw = halfW(want);
    if (boxInRock(this.m, [p.x - hw, p.y - bodyH(want), p.x + hw, p.y - 0.5])) return;
    p.k = want; p.grow = false;
    this.ev.push({ type: 'stage', from, to });
  }
}

/** The slash's reach (for drawing). */
export { slashBox, SLASH_ON };
