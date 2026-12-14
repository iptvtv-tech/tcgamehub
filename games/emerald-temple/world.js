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
//  Tiles:   # stone    = a mossy ledge (one-way, jump up through it)    : shade    ! a sunbeam    ~ a cool spring
//  Markers (air): S the way in   D the Emerald Door   o a jade bead   * a dew lily   ^ a spike trap (in the floor below)
//                 > < a dart wall shooting right / left (from that tile)   1 2 3 a glyph plate (in the floor below)
// ─────────────────────────────────────────────────────────────
import {
  TILE, COLS, DT, AIR, ROCK, LEDGE, isFloor, moveBody, stepPlayer, makePlayer, playerBox, overlap, halfW, bodyH,
  slashBox, boxInRock, MAX_HP, STAGES, stageOf, sizeIdx, INV_T, KB_T, KB_VX, KB_VY, SLASH_T, SLASH_CD, SLASH_ON, SLASH_BUF, EV_JUMP, CRYSTAL_HP,
} from '../magma-escape/world.js';

export { TILE, COLS, DT, AIR, ROCK, LEDGE, isFloor, playerBox, overlap, halfW, bodyH, MAX_HP, STAGES, stageOf, sizeIdx, SLASH_T, stepPlayer, moveBody };
export const SHADE = 4, SUN = 5, SPRING = 6;

// ── Tunables ─────────────────────────────────────────────────
/** The jungle heat: ice melted a second in the open (a size is 25). */
export const heatOf = (level) => 1.4 + 0.2 * Math.min(level, 16);
export const SUN_K = 8;                       // a sunbeam melts this many times faster
export const SPRING_HP = 30;                  // a cool spring freezes back this much a second
export const LILY_HP = CRYSTAL_HP;            // a dew lily: a size
// Spike traps: down, then a shiver (the warning), then up. Each trap runs on its own phase.
export const SPIKE_P = 2.8, SPIKE_WARN = 0.5, SPIKE_UP = 0.95, SPIKE_DMG = 20, SPIKE_HW = 11, SPIKE_H = 18;
export const spikeState = (s, t) => { const u = ((t + s.ph) % SPIKE_P + SPIKE_P) % SPIKE_P, down = SPIKE_P - SPIKE_UP - SPIKE_WARN; return u < down ? 'down' : u < down + SPIKE_WARN ? 'warn' : 'up'; };
// Dart walls: a dart every DART_P s, at knee height, flying until it hits stone.
export const DART_P = 3.4, DART_V = 300, DART_DMG = 14, DART_Y = 14, DART_HW = 9, DART_HH = 3, MAX_DARTS = 12;
export const PLATE_HW = 13;                   // a glyph plate's half width
export const WRONG_HEAT = 10;                 // a plate out of turn: the steam
export const BEAD_PTS = 40, LILY_PTS = 25, PLATE_PTS = 60, DOOR_PTS = 300;
export const GLYPHS = ['', 'jaguar', 'serpent', 'macaw'];

// ── The map ──────────────────────────────────────────────────
/** Parse a level's rows (top to bottom) into a tile map with its markers. */
export function parseMap(rows, name = '', opts = {}) {
  const R = rows.length, C = rows[0].length;
  if (C !== COLS) throw new Error(`${name}: rows must be ${COLS} wide (got ${C})`);
  const t = new Uint8Array(R * C);
  const m = { name, R, C, w: C * TILE, h: R * TILE, t, spawn: null, exit: null, beads: [], lilies: [], spikes: [], darts: [], plates: [], ...opts };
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
      else if (ch !== '.') throw new Error(`${name}: unknown tile '${ch}' at row ${r}`);
    }
  });
  if (!m.spawn || !m.exit) throw new Error(`${name}: needs an S and a D`);
  m.plates.sort((a, b) => a.id - b.id);
  m.order ||= m.plates.map((q) => q.id);                  // the glyphs over the door
  if (opts.spikePh) m.spikes.forEach((s, i) => { if (opts.spikePh[i] != null) s.ph = opts.spikePh[i]; });
  if (opts.dartPh) m.darts.forEach((d, i) => { if (opts.dartPh[i] != null) d.ph = opts.dartPh[i]; });
  return m;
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
    this.m = m; this.level = level; this.heat = heatOf(level);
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
    this.flying = []; this.hits = 0;
    this.ev = [];
  }
  get doorOpen() { return this.pressed.length >= this.m.order.length; }

  /** A copy to try a move on (the bots look ahead with it). */
  clone() {
    const c = Object.create(TempleSim.prototype);
    Object.assign(c, this);
    c.p = { ...this.p, atk: this.p.atk ? { ...this.p.atk, hit: [] } : null };
    c.beads = this.beads.map((q) => ({ ...q })); c.lilies = this.lilies.map((q) => ({ ...q }));
    c.pressed = this.pressed.slice(); c.flying = this.flying.map((d) => ({ ...d }));
    c.ev = [];
    return c;
  }

  /** One 1/120 s step. inp = { dir, jumpPress, jumpHeld, up, down, slashPress }. Returns this step's events. */
  step(inp) {
    const ev = this.ev = [];
    const p = this.p, m = this.m;
    const t0 = this.t; this.t += DT;
    this.stepDarts(t0);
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
    if (p.atk) { p.atk.t += DT; if (p.atk.t >= SLASH_T) p.atk = null; }

    const wasGround = p.ground;
    if (stepPlayer(p, inp, m) & EV_JUMP) ev.push({ type: 'jump', x: p.x, y: p.y });
    if (p.ground && !wasGround) ev.push({ type: 'land', x: p.x, y: p.y, hard: p.fallV > 520 });
    if (p.y < p.best) p.best = p.y;
    if (p.grow) this.tryGrow();

    // the heat: shade stops it, a sunbeam multiplies it, a spring freezes him back up
    const air = airOf(m, p), cool = inSpring(m, p);
    p.air_ = air; p.cool = cool;
    if (cool) this.heal(SPRING_HP * DT, true);
    else if (air !== SHADE) this.melt(this.heat * (air === SUN ? SUN_K : 1) * DT);
    if (p.dead) return ev;

    // spike traps
    const pb = playerBox(p);
    for (const s of m.spikes) {
      if (spikeState(s, this.t) !== 'up' || p.inv > 0) continue;
      if (overlap(pb, spikeBox(s))) { this.damage(SPIKE_DMG, 'spike', p.x < s.x ? -1 : 1); if (p.dead) return ev; break; }
    }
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
      if ((f.dir > 0 && f.x + DART_HW >= f.end) || (f.dir < 0 && f.x - DART_HW <= f.end)) { if (!f.dead) this.ev.push({ type: 'thunk', x: f.end, y: f.y }); f.dead = true; }
    }
    if (this.flying.some((f) => f.dead)) this.flying = this.flying.filter((f) => !f.dead);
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
