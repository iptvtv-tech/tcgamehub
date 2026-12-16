// ─────────────────────────────────────────────────────────────
//  BLOCK DROP — the rules (no page, no drawing: game.js draws it, check.mjs proves it).
//
//  Our own falling-block puzzle. Seven four-block shapes fall one at a time into an 11-wide, 18-deep
//  well. Move and turn them as they fall; a row filled from wall to wall breaks away and everything
//  above it drops down. The well fills up from the bottom; the game ends when a new shape has no room.
//  Every 10 rows the speed goes up a level.
//
//  Everything here is ours, not a copy of any other game's rules: the well size, the shape order (a
//  seeded draw that never repeats a shape three times running and never keeps one away for more than
//  12 shapes), the turning (about the shape's own centre, nudging up to two squares off a wall or one
//  up off the floor), the speeds and the scoring (rows, chains, a clean-well bonus).
//
//  Deterministic: the same seed and the same moves always give the same game (the drop of the day is
//  one seed for everyone). Time only moves through step(dt).
// ─────────────────────────────────────────────────────────────
import { makeRng } from '../../assets/js/rng.js';

export const W = 11;              // columns
export const H = 18;              // rows you see
export const HIDDEN = 2;          // rows above the well where shapes appear
export const ROWS = H + HIDDEN;
export const LINES_PER_LEVEL = 10;
export const MAX_LEVEL = 20;
export const LOCK_DELAY = 0.5;    // seconds a shape may rest on the stack before it sets
export const LOCK_RESETS = 15;    // moves or turns on the stack that restart that wait
export const SOFT_RATE = 0.03;    // seconds a row while you hold ↓
export const DROUGHT = 12;        // no shape stays away longer than this many draws
/** Points for clearing 1–4 rows at once, times the level. */
export const ROW_POINTS = [0, 100, 250, 450, 700];
/** Each clearing shape straight after another adds this × (chain − 1) × level, counted up to CHAIN_CAP. */
export const CHAIN_POINTS = 50;
export const CHAIN_CAP = 10;
/** Leaving the well completely empty. */
export const CLEAN_POINTS = 1500;

// The seven shapes, each in its own square box; '#' is a block. Turning spins the box a quarter turn.
const SHAPE_ROWS = {
  bar:   ['....', '####', '....', '....'],
  cube:  ['##', '##'],
  tee:   ['.#.', '###', '...'],
  zigL:  ['.##', '##.', '...'],
  zigR:  ['##.', '.##', '...'],
  hookL: ['#..', '###', '...'],
  hookR: ['..#', '###', '...'],
};
export const KINDS = Object.keys(SHAPE_ROWS);
/** cells[kind][rot] = [[x, y], …] inside the box. */
export const SHAPES = Object.fromEntries(KINDS.map((k) => {
  const rows = SHAPE_ROWS[k], n = rows.length;
  let cells = [];
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') cells.push([x, y]); }));
  const rots = [cells];
  for (let i = 1; i < 4; i++) { cells = cells.map(([x, y]) => [n - 1 - y, x]); rots.push(cells); }
  return [k, { n, rots }];
}));
/** Where a turned shape may be nudged to fit, tried in order (y up is −1). */
export const NUDGES = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1], [0, -2]];

/** Seconds a row falls at a level (level 1: 0.8 s; level 20: about 0.06 s). */
export const fallTime = (level) => Math.max(0.05, 0.8 * 0.875 ** (Math.min(level, MAX_LEVEL) - 1));

export class Drop {
  constructor(seed = 1, { startLevel = 1 } = {}) {
    this.seed = seed >>> 0;
    this.rng = makeRng(this.seed);
    this.grid = new Uint8Array(W * ROWS);       // 0 empty, 1..7 the kind that set there
    this.startLevel = startLevel;
    this.level = startLevel; this.lines = 0; this.score = 0; this.pieces = 0; this.chain = 0;
    this.cleared = [0, 0, 0, 0, 0];             // how many 1-, 2-, 3- and 4-row clears
    this.cleans = 0; this.bestChain = 0;
    this.over = false;
    this.events = [];                           // for game.js: sounds and sparkle, emptied by whoever reads them
    this.history = []; this.absent = Object.fromEntries(KINDS.map((k) => [k, 0]));
    this.queue = [this.draw()];
    this.spawn();
  }

  // ── the shape order: random from the seed, no shape three times running, none away for over 12 ──
  draw() {
    const late = KINDS.find((k) => this.absent[k] >= DROUGHT - 1);
    let k = late;
    if (!k) {
      k = this.rng.pick(KINDS);
      const [a, b] = this.history.slice(-2);
      if (k === a && k === b) { const rest = KINDS.filter((x) => x !== k); k = rest[Math.floor(this.rng.next() * rest.length)]; }
    }
    for (const x of KINDS) this.absent[x] = x === k ? 0 : this.absent[x] + 1;
    this.history.push(k); if (this.history.length > 2) this.history.shift();
    return k;
  }
  get next() { return this.queue[0]; }

  spawn() {
    const kind = this.queue.shift();
    this.queue.push(this.draw());
    const { n } = SHAPES[kind];
    this.cur = { kind, rot: 0, x: Math.floor((W - n) / 2), y: kind === 'bar' ? -1 : 0 };
    this.fallT = 0; this.lockT = 0; this.resets = 0; this.lowest = this.cur.y;
    if (!this.fits(this.cur)) { this.over = true; this.events.push({ type: 'over' }); }
  }

  cells(p = this.cur) { return SHAPES[p.kind].rots[p.rot].map(([x, y]) => [p.x + x, p.y + y]); }
  /** Is the square at (x, y) open? Above the top of the well counts as open. */
  open(x, y) { return x >= 0 && x < W && y < ROWS && (y < 0 || !this.grid[y * W + x]); }
  fits(p) { return this.cells(p).every(([x, y]) => this.open(x, y)); }
  get onStack() { return !this.fits({ ...this.cur, y: this.cur.y + 1 }); }
  /** How far the shape would fall straight down. */
  dropDistance(p = this.cur) { let d = 0; while (this.fits({ ...p, y: p.y + d + 1 })) d++; return d; }

  /** A move or turn made while resting on the stack restarts the setting wait (up to LOCK_RESETS times). */
  moved() {
    if (this.cur.y > this.lowest) { this.lowest = this.cur.y; this.resets = 0; }
    if (this.onStack && this.resets < LOCK_RESETS) { this.lockT = 0; this.resets++; }
  }

  move(dx) {
    if (this.over) return false;
    const p = { ...this.cur, x: this.cur.x + dx };
    if (!this.fits(p)) return false;
    this.cur = p; this.moved(); this.events.push({ type: 'move' });
    return true;
  }

  /** dir: 1 clockwise, −1 the other way. */
  turn(dir = 1) {
    if (this.over || this.cur.kind === 'cube') return false;
    const rot = (this.cur.rot + (dir > 0 ? 1 : 3)) % 4;
    for (const [dx, dy] of NUDGES) {
      const p = { ...this.cur, rot, x: this.cur.x + dx, y: this.cur.y + dy };
      if (this.fits(p)) { this.cur = p; this.moved(); this.events.push({ type: 'turn' }); return true; }
    }
    return false;
  }

  /** One row down (a held ↓): a point a row. */
  softStep() {
    if (this.over) return false;
    if (this.onStack) return false;
    this.cur = { ...this.cur, y: this.cur.y + 1 }; this.score += 1;
    if (this.cur.y > this.lowest) { this.lowest = this.cur.y; this.resets = 0; }
    return true;
  }

  /** Straight down and set at once: two points a row. */
  slam() {
    if (this.over) return 0;
    const d = this.dropDistance();
    this.cur = { ...this.cur, y: this.cur.y + d };
    this.score += 2 * d;
    this.events.push({ type: 'slam', rows: d, cells: this.cells() });
    this.lock();
    return d;
  }

  /** Time passes: the shape falls at the level's speed (faster with ↓ held), and sets once it has rested LOCK_DELAY. */
  step(dt, soft = false) {
    if (this.over) return;
    const rate = soft ? Math.min(SOFT_RATE, fallTime(this.level)) : fallTime(this.level);
    if (this.onStack) {
      this.fallT = 0;
      this.lockT += dt;
      if (this.lockT >= LOCK_DELAY) this.lock();
      return;
    }
    this.fallT += dt;
    while (this.fallT >= rate && !this.onStack) {
      this.fallT -= rate;
      if (soft) this.softStep(); else { this.cur = { ...this.cur, y: this.cur.y + 1 }; if (this.cur.y > this.lowest) { this.lowest = this.cur.y; this.resets = 0; } }
    }
    if (this.onStack) this.fallT = 0;
  }

  lock() {
    const id = KINDS.indexOf(this.cur.kind) + 1, cells = this.cells();
    for (const [x, y] of cells) if (y >= 0) this.grid[y * W + x] = id;
    this.pieces++;
    // a shape that sets wholly above the well ends the game too
    const above = cells.every(([, y]) => y < HIDDEN);
    const full = [];
    for (let y = 0; y < ROWS; y++) { let n = 0; for (let x = 0; x < W; x++) if (this.grid[y * W + x]) n++; if (n === W) full.push(y); }
    if (full.length) {
      const rowsCells = full.map((y) => Array.from(this.grid.slice(y * W, y * W + W)));
      for (const y of full) { this.grid.copyWithin(W, 0, y * W); this.grid.fill(0, 0, W); }
      this.chain++;
      this.bestChain = Math.max(this.bestChain, this.chain);
      const k = full.length, lvl = this.level;
      let pts = ROW_POINTS[k] * lvl + CHAIN_POINTS * (Math.min(this.chain, CHAIN_CAP) - 1) * lvl;
      const clean = this.grid.every((v) => !v);
      if (clean) { pts += CLEAN_POINTS * lvl; this.cleans++; }
      this.score += pts; this.cleared[k]++;
      this.lines += k;
      const newLevel = Math.min(MAX_LEVEL, Math.max(this.startLevel, 1 + Math.floor(this.lines / LINES_PER_LEVEL)));
      this.events.push({ type: 'clear', rows: full, rowsCells, count: k, points: pts, chain: this.chain, clean });
      if (newLevel > this.level) { this.level = newLevel; this.events.push({ type: 'level', level: newLevel }); }
    } else {
      this.chain = 0;
      this.events.push({ type: 'set', cells });
    }
    if (above && !full.length) { this.over = true; this.events.push({ type: 'over' }); return; }
    this.spawn();
  }

  /** The well as rows of numbers (0 empty) — for tests. */
  rows() { return Array.from({ length: ROWS }, (_, y) => Array.from(this.grid.slice(y * W, y * W + W))); }
}

/** The drop of the day: one seed for everyone, from the date. */
export const dailySeed = (dayKey) => {
  let h = 2166136261;
  for (const ch of `block-drop:${dayKey}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};
