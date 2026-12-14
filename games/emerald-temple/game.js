// ─────────────────────────────────────────────────────────────
//  EMERALD TEMPLE — Zone 7 (Emerald Wilds) · game 6, its Legends game (the Emerald Jewel). Built in
//  sections for review (owner's choices, 14 Dec 2026: a side-on puzzle platformer starring the Iceman;
//  Chapter 2's prizes are jewels).
//
//  The emerald from the Fire King's crown fell into an overgrown jungle temple, and the Iceman goes in
//  after it, climbing from the way in at the bottom of each level to the Emerald Door at the top.
//  Section 1 (levels 1–5): THE HEAT melts him slowly all the time: a sunbeam melts him fast, the shade
//  stops it, a cool spring freezes him back up, a dew lily gives back a size. Spike traps rise out of the
//  floor (they shiver first); dart walls fire at knee height. The Emerald Door is sealed by glyph plates:
//  stand on them in the order carved over the door (jaguar, serpent, macaw) and it opens.
//
//  Controls (as in Magma Escape and Inferno Vault): ← → move, ↑ or Space jump (hold for higher), X / J /
//  click slash. Phone: ◀ ▶ under the left thumb, SLASH and JUMP under the right.
//
//  The rules live in world.js (pure, shared with check.mjs and the bots); the Iceman's own drawing is
//  Magma Escape's (../magma-escape/art.js).
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, clamp } from '../../assets/js/engine.js';
import { Sound } from '../../assets/js/audio.js';
import { TempleSim, TILE, ROCK, LEDGE, SHADE, SUN, SPRING, STAGES, sizeIdx, SLASH_T, tileAt, spikeState, SPIKE_P, GLYPHS, BEAD_PTS, LILY_PTS, PLATE_PTS, DOOR_PTS, DART_HW } from './world.js';
import { mapFor, nameFor, infoFor, LEVELS } from './levels.js';
import { drawIceman, drawPuddle, drawSlashArc, PAL } from '../magma-escape/art.js';

const ID = 'emerald-temple';
const W = 480, H = 720;
const TOP_ROOM = 92;               // the HUD's height: the camera may look this far above the temple's top
const PANEL = 150;                 // touch strip inside the box when a phone's bottom band is too short
const TAU = Math.PI * 2;
const SLASH_KEYS = new Set(['KeyX', 'KeyJ', 'KeyK', 'KeyC']);
const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };

// Original music: a slow, mysterious temple groove in D minor (assets/js/audio.js 'temple'), jungle drums,
// with a wooden-flute line over it.
const _ = null;
const TUNE = [
  62, _, _, 65, 64, _, 62, _,   60, _, 62, _, 57, _, _, _,
  62, _, _, 65, 67, _, 69, _,   70, _, 69, 67, 65, _, _, _,
  69, _, 70, 69, 67, _, 65, _,  64, _, 65, _, 62, _, _, _,
  57, _, 60, 62, 64, _, 61, _,  62, _, _, _, _, _, _, _,
];
const MUSIC = { bpm: 92, style: 'temple', kit: 'jungle', lead: 'triangle', arp: [0, 2, 1, 2, 0, 2, 1, 2], oct: [12, 12, 12, 24, 12, 12, 12, 24], melody: TUNE, bass: 'half' };

runGame({
  id: ID,
  width: W, height: H,
  lives: 3,
  extend: { maxH: 900, topShare: 0 },
  finalLevel: LEVELS,
  winTitle: 'You reached the heart of the Emerald Temple!',
  bonusLevels: [],
  comboWindow: 2.5,
  comboStep: 3,
  maxMultiplier: 5,
  music: MUSIC,
  levelTitle: (level) => `Level ${level} · ${nameFor(level)}`,
  levelInfo: (level) => infoFor(level),
  titleHint: 'The emerald from the Fire King\'s crown fell into an overgrown jungle temple. The heat melts the Iceman as he climbs: keep to the shade.',
  create: (shell) => new EmeraldTemple(shell),
});

/** Original sound effects on the shared synth (no audio files). */
const sfx = {
  play(fn) { if (!Sound.muted) try { fn(); } catch { /* audio not ready */ } },
  swish: () => sfx.play(() => { Sound.noise({ dur: 0.12, vol: 0.12, freq: 5200, to: 1400, type: 'bandpass' }); Sound.tone({ freq: 1500, to: 620, dur: 0.09, type: 'triangle', vol: 0.03 }); }),
  jump: () => sfx.play(() => { Sound.noise({ dur: 0.08, vol: 0.05, freq: 2400, to: 4200, type: 'bandpass' }); Sound.tone({ freq: 420, to: 660, dur: 0.07, type: 'sine', vol: 0.04 }); }),
  step: () => sfx.play(() => Sound.noise({ dur: 0.05, vol: 0.04, freq: 1500, to: 800, type: 'bandpass' })),
  thud: () => sfx.play(() => { Sound.noise({ dur: 0.12, vol: 0.09, freq: 700, to: 200 }); Sound.tone({ freq: 140, to: 80, dur: 0.1, type: 'sine', vol: 0.06 }); }),
  hurt: () => sfx.play(() => { Sound.noise({ dur: 0.2, vol: 0.12, freq: 3000, to: 700 }); Sound.tone({ freq: 520, to: 200, dur: 0.18, type: 'square', vol: 0.04 }); }),
  spike: () => sfx.play(() => { Sound.noise({ dur: 0.1, vol: 0.1, freq: 3600, to: 1800, type: 'bandpass' }); Sound.tone({ freq: 300, to: 600, dur: 0.06, type: 'square', vol: 0.03 }); }),
  shiver: () => sfx.play(() => Sound.noise({ dur: 0.25, vol: 0.025, freq: 2600, to: 2200, type: 'bandpass' })),
  dart: () => sfx.play(() => { Sound.noise({ dur: 0.12, vol: 0.06, freq: 1200, to: 4200, type: 'bandpass' }); Sound.tone({ freq: 900, to: 1500, dur: 0.06, type: 'sine', vol: 0.02 }); }),
  thunk: () => sfx.play(() => { Sound.noise({ dur: 0.06, vol: 0.05, freq: 900, to: 400 }); Sound.tone({ freq: 240, to: 160, dur: 0.06, type: 'triangle', vol: 0.03 }); }),
  crack: () => sfx.play(() => { Sound.noise({ dur: 0.14, vol: 0.12, freq: 4200, to: 1200 }); Sound.tone({ freq: 1800, to: 900, dur: 0.08, type: 'square', vol: 0.03 }); }),
  melt: () => sfx.play(() => { Sound.noise({ dur: 0.9, vol: 0.14, freq: 4000, to: 500, type: 'highpass' }); Sound.tone({ freq: 500, to: 90, dur: 0.8, type: 'sine', vol: 0.06 }); }),
  bead: (n = 0) => sfx.play(() => [0, 5].forEach((k, i) => Sound.tone({ freq: Sound.note(79 + k + Math.min(n, 7)), dur: 0.1, type: 'triangle', vol: 0.055, delay: i * 0.05 }))),
  lily: () => sfx.play(() => [0, 4, 7, 12].forEach((n, i) => Sound.tone({ freq: Sound.note(84 + n), dur: 0.14, type: 'sine', vol: 0.05, delay: i * 0.05 }))),
  spring: () => sfx.play(() => { Sound.noise({ dur: 0.3, vol: 0.05, freq: 1800, to: 700, type: 'bandpass' }); Sound.tone({ freq: Sound.note(84), to: Sound.note(91), dur: 0.15, type: 'sine', vol: 0.03 }); }),
  sizzle: () => sfx.play(() => Sound.noise({ dur: 0.16, vol: 0.035, freq: 6000, to: 2500, type: 'highpass' })),
  plate: (n = 1) => sfx.play(() => { Sound.tone({ freq: 110, to: 80, dur: 0.18, type: 'square', vol: 0.05 }); [0, 7].forEach((k, i) => Sound.tone({ freq: Sound.note(62 + 5 * n + k), dur: 0.2, type: 'triangle', vol: 0.06, delay: 0.1 + i * 0.08 })); }),
  wrong: () => sfx.play(() => { Sound.noise({ dur: 0.6, vol: 0.14, freq: 600, to: 3200, type: 'bandpass' }); Sound.tone({ freq: 220, to: 110, dur: 0.4, type: 'sawtooth', vol: 0.05 }); }),
  unseal: () => sfx.play(() => { Sound.noise({ dur: 0.8, vol: 0.08, freq: 300, to: 120 }); [0, 3, 7, 10, 14].forEach((n, i) => Sound.tone({ freq: Sound.note(62 + n), dur: 0.22, type: 'triangle', vol: 0.06, delay: 0.2 + i * 0.09 })); }),
  locked: () => sfx.play(() => { Sound.tone({ freq: 160, to: 120, dur: 0.12, type: 'square', vol: 0.06 }); Sound.noise({ dur: 0.1, vol: 0.06, freq: 1200, to: 500 }); }),
  door: () => sfx.play(() => { Sound.tone({ freq: 80, to: 50, dur: 0.6, type: 'sawtooth', vol: 0.08 }); Sound.noise({ dur: 0.6, vol: 0.1, freq: 500, to: 120 }); [0, 3, 7, 12].forEach((n, i) => Sound.tone({ freq: Sound.note(74 + n), dur: 0.2, type: 'triangle', vol: 0.06, delay: 0.45 + i * 0.08 })); }),
};

class EmeraldTemple {
  constructor(s) {
    this.s = s; this.t = 0;
    this.parts = [];
    this.cam = { y: 0 };
    this.press = { slash: false };
    this.prev = { jump: false, slash: false };
    this.btnOn = { left: false, right: false, jump: false, slash: false };
    this.zHeld = false; this.touchSeen = false;
    this.anim = { phase: 0, land: 0, hurt: 0, k: 1, dead: 0, flash: 0, cool: 0 };
    this.ctl = {};
    this.mapCv = null;
    this.layout();
    this.listen();
    this.startLevel(1);
  }

  startLevel(level) {
    this.level = level;
    this.m = mapFor(level);
    this.sim = new TempleSim(this.m, level);
    this.mapCv = null; this.parts = [];
    Object.assign(this.anim, { k: this.sim.p.k, dead: 0, hurt: 0, land: 0, flash: 0 });
    this.hintT = level <= 5 ? 9 : 0;
    this.layout();
    this.snapCamera();
  }

  /** A heart lost: the level starts again, full size, the plates up. */
  onLifeLost() {
    this.sim.reset(); this.parts = [];
    Object.assign(this.anim, { k: this.sim.p.k, dead: 0, hurt: 0, flash: 0 });
    this.snapCamera();
  }
  onAction() { /* every control is read directly (keys and touch in readInput) */ }

  // ── Layout ───────────────────────────────────────────────────
  touchUI() { return this.s.coarse || this.touchSeen; }
  inBand() { return (this.s.bands?.bottom || 0) >= 150; }
  viewH() { return this.touchUI() && !this.inBand() ? H - PANEL : H; }
  layout() {
    const band = this.s.bands?.bottom || 0, inBand = band >= 150;
    const cy = inBand ? H + band * 0.5 : H - PANEL / 2, r = inBand ? 44 : 40;
    // left thumb: ◀ ▶; right thumb: SLASH and JUMP (the biggest) at the edge, 30 px clear of the sides
    const lx = 30 + r, jx = W - 30 - (r + 6);
    this.ctl = {
      left: { x: lx, y: cy, r }, right: { x: lx + r * 2 + 14, y: cy, r },
      jump: { x: jx, y: cy - 4, r: r + 6 },
      slash: { x: jx - (r + 6) * 2 - 14, y: cy + 10, r: r - 2 },
    };
  }
  onBandsChange() { this.layout(); }

  // ── Input ────────────────────────────────────────────────────
  listen() {
    const s = this.s, playing = () => s.state === 'playing';
    if (typeof addEventListener !== 'function') return;
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if ((SLASH_KEYS.has(e.code) || e.code === 'KeyZ') && playing()) e.preventDefault();
      if (e.code === 'KeyZ') this.zHeld = true;
      if (e.repeat || !playing()) return;
      if (SLASH_KEYS.has(e.code)) this.press.slash = true;
    });
    addEventListener('keyup', (e) => { if (e.code === 'KeyZ') this.zHeld = false; });
    addEventListener('blur', () => { this.zHeld = false; });
    s.canvas?.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' && !this.touchSeen) { this.touchSeen = true; this.layout(); }
      if (e.pointerType === 'mouse' && e.button === 0 && playing()) this.press.slash = true;
    });
  }

  /** Which buttons fingers rest on (each finger presses the button it's nearest to, with a margin). */
  buttons() {
    const on = { left: false, right: false, jump: false, slash: false }, C = this.ctl;
    for (const q of this.s.input.pointers.values()) {
      let best = null, bd = 1e9;
      for (const k of ['left', 'right', 'jump', 'slash']) { const b = C[k], d = Math.hypot(q.x - b.x, q.y - b.y); if (d < b.r + 22 && d - b.r < bd) { bd = d - b.r; best = k; } }
      if (best) on[best] = true;
    }
    return on;
  }

  readInput() {
    const i = this.s.input, touch = this.touchUI();
    const tb = this.btnOn = touch ? this.buttons() : { left: false, right: false, jump: false, slash: false };
    const left = i.isDown('left') || tb.left, right = i.isDown('right') || tb.right;
    const up = i.isDown('up') || i.isDown('action') || this.zHeld || tb.jump;
    const p = this.sim.p, aim = touch && !left && !right && !p.ground;
    const inp = {
      dir: (right ? 1 : 0) - (left ? 1 : 0),
      jumpHeld: up, jumpPress: up && !this.prev.jump,
      up: i.isDown('up') || (aim && p.vy < 0),
      down: i.isDown('down') || (aim && p.vy >= 0),
      slashPress: this.press.slash || (tb.slash && !this.prev.slash),
    };
    this.prev.jump = up; this.prev.slash = tb.slash;
    this.press.slash = false;
    return inp;
  }

  // ── Play ─────────────────────────────────────────────────────
  update(dt) {
    this.t += dt;
    const ev = this.sim.step(this.readInput());
    for (const e of ev) this.onEvent(e);
    const p = this.sim.p;
    // the heat on him: steam in the sun, drips in the open, a frosty shimmer in a spring
    if (!p.dead) {
      if (p.air_ === SUN && Math.random() < dt * 14) { this.steam(p.x, p.y - 40 * p.k, 1); if (Math.random() < 0.15) sfx.sizzle(); }
      if (p.cool) { this.anim.cool = Math.min(1, this.anim.cool + dt * 4); if (Math.random() < dt * 10) this.sparks(p.x + (Math.random() - 0.5) * 20, p.y - Math.random() * 40, 1, '#cfe8f5', 30); if (!this.wasCool) sfx.spring(); }
      else this.anim.cool = Math.max(0, this.anim.cool - dt * 3);
      this.wasCool = p.cool;
    }
    // a spike trap near him shivers (a soft rattle as the warning)
    for (const sp of this.m.spikes) {
      const st = spikeState(sp, this.sim.t), near = Math.abs(sp.y - p.y) < 3 * TILE && Math.abs(sp.x - p.x) < 6 * TILE;
      if (st !== sp._st) { if (near && st === 'warn') sfx.shiver(); if (near && st === 'up') sfx.spike(); sp._st = st; }
    }
    this.animate(dt);
    this.stepParts(dt);
    this.updateCamera(dt);
    if (this.hintT > 0) this.hintT -= dt;
  }
  idle(dt) {
    this.t += dt;
    this.animate(dt);
    this.stepParts(dt);
    this.updateCamera(dt);
  }

  onEvent(e) {
    const s = this.s, L = this.level, p = this.sim.p, vh = this.viewH();
    switch (e.type) {
      case 'jump': sfx.jump(); this.puff(p.x, p.y, 6, ['#cfe8f5', '#a3b18a'], 60, -30); break;
      case 'land':
        this.anim.land = 1;
        if (e.hard) { sfx.thud(); this.puff(p.x, p.y, 8, ['#a3b18a', '#cfe8f5'], 80, -30); } else sfx.step();
        break;
      case 'slash': sfx.swish(); break;
      case 'dart': if (this.near(e.y)) sfx.dart(); break;
      case 'thunk': if (this.near(e.y)) { sfx.thunk(); this.puff(e.x, e.y, 4, ['#8b7355', '#a3b18a'], 50, -20); } break;
      case 'hurt':
        sfx.hurt(); s.fx.shake(4, 0.18);
        this.anim.hurt = 1; this.anim.flash = 1; s.resetCombo();
        this.sparks(e.x, e.y, 12, '#cfe8f5', 140); this.steam(e.x, e.y, 6);
        break;
      case 'stage': {
        const [sx, sy] = this.scr(p.x, p.y - 60 * p.k);
        if (e.to < e.from) {
          sfx.crack();
          s.fx.text(clamp(sx, 118, W - 118), sy, e.to === 0 ? 'TOO SMALL! FIND SHADE!' : `MELTING · ${STAGES[e.to].name.toUpperCase()}`, { color: '#ffb060', size: 17, life: 1.2, rise: 26 });
          this.drops(p.x, p.y - 20, 10);
        } else { s.fx.text(clamp(sx, 100, W - 100), sy, `FROZEN BACK · ${STAGES[e.to].name.toUpperCase()}`, { color: '#cfe8f5', size: 16, life: 1.1, rise: 26 }); sfx.lily(); }
        break;
      }
      case 'melt':
        sfx.melt(); this.anim.dead = 0.001;
        this.steam(p.x, p.y - 10, 24); this.drops(p.x, p.y - 20, 16);
        s.hurt();
        break;
      case 'bead': {
        this.beadN = (this.beadN || 0) + 1; sfx.bead(this.beadN % 8);
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(BEAD_PTS * L, sx, sy - 14, { chain: true, color: '#6ee7b7', size: 15 });
        this.sparks(e.x, e.y, 8, '#34d399', 90);
        if (e.all) s.unlock('beads');
        break;
      }
      case 'lily': {
        sfx.lily();
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(LILY_PTS * L, sx, sy - 14, { chain: true, color: '#cfe8f5', size: 15 });
        this.sparks(e.x, e.y, 14, '#e0f2fe', 110);
        break;
      }
      case 'plate': {
        sfx.plate(e.n);
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(PLATE_PTS * L, sx, sy - 40, { chain: true, color: '#fde68a', size: 17 });
        s.fx.text(clamp(sx, 80, W - 80), sy - 70, GLYPHS[e.id].toUpperCase() + ' ✓', { color: '#fde68a', size: 15, life: 1 });
        this.sparks(e.x, e.y - 4, 14, '#34d399', 120);
        if (e.open) { sfx.unseal(); s.fx.text(W / 2, vh * 0.24, 'THE EMERALD DOOR OPENS', { color: '#6ee7b7', size: 18, life: 1.8 }); s.fx.shake(3, 0.4); }
        break;
      }
      case 'wrong': {
        sfx.wrong(); s.fx.shake(4, 0.3); s.resetCombo();
        const [sx, sy] = this.scr(e.x, e.y);
        s.fx.text(clamp(sx, 110, W - 110), sy - 60, 'WRONG GLYPH! THE PLATES RESET', { color: '#fca5a5', size: 15, life: 1.4 });
        this.steam(e.x, e.y - 6, 22);
        this.wrongs = (this.wrongs || 0) + 1;
        break;
      }
      case 'locked': {
        sfx.locked();
        const [sx, sy] = this.scr(this.m.exit.x, this.m.exit.y);
        s.fx.text(clamp(sx, 110, W - 110), sy - 80, 'SEALED: STAND ON THE GLYPHS', { color: '#fde68a', size: 14, life: 1.2 });
        break;
      }
      case 'door': {
        sfx.door();
        s.award(DOOR_PTS * L, W / 2, vh * 0.32, { color: '#6ee7b7', size: 20 });
        s.unlock('door');
        if (this.sim.hits === 0) { s.unlock('untouched'); s.award(150 * L, W / 2, vh * 0.4, { color: '#cfe8f5', size: 18 }); s.fx.text(W / 2, vh * 0.4 - 28, 'NOT A SCRATCH', { color: '#cfe8f5', size: 17, life: 1.5 }); }
        const bonus = Math.round(p.hp) * 2 * L;
        if (bonus > 0) s.award(bonus, W / 2, vh * 0.48, { color: '#cfe8f5', size: 18 });
        if (sizeIdx(p) === 3) s.unlock('frosty');
        if (L >= 5) s.unlock('stair');
        this.ring(p.x, p.y - 30, '#6ee7b7');
        s.completeLevel();
        break;
      }
    }
  }

  animate(dt) {
    const p = this.sim.p, A = this.anim;
    A.k += (p.k - A.k) * Math.min(1, dt * 7);
    if (p.ground && Math.abs(p.vx) > 12) A.phase += (dt * Math.abs(p.vx)) / 14;
    A.land = Math.max(0, A.land - dt * 5);
    A.hurt = Math.max(0, A.hurt - dt * 2.5);
    A.flash = Math.max(0, A.flash - dt * 3);
    if (p.dead) A.dead += dt;
    const st = sizeIdx(p);
    if (!p.dead && st < 3 && Math.random() < dt * (3 - st) * 1.6) this.drops(p.x + (Math.random() - 0.5) * 14 * p.k, p.y - 26 * p.k, 1);
  }

  // ── Camera: he climbs, so keep him low on the screen with the way up in view ──
  snapCamera() { this.cam.y = this.camTarget(); }
  // (room above the top floor for the HUD, so the door and its glyphs are never under it; a short hall sits just under it)
  camTarget() { const p = this.sim.p, vh = this.viewH(), lo = -TOP_ROOM, hi = Math.max(lo, this.m.h - vh); return clamp(p.y - vh * 0.64, lo, hi); }
  updateCamera(dt) { this.cam.y += (this.camTarget() - this.cam.y) * (1 - Math.exp(-dt * 5)); }
  scr(x, y) { return [x, y - this.cam.y]; }
  near(y) { return Math.abs(y - this.sim.p.y) < this.viewH(); }

  // ── Particles (cosmetic: Math.random) ──
  puff(x, y, n, cols, sp, up) { for (let i = 0; i < n; i++) this.parts.push({ x, y, vx: (Math.random() - 0.5) * sp, vy: up * Math.random(), life: 0.35 + Math.random() * 0.25, max: 0.6, size: 1 + Math.random() * 1.8, color: cols[i % cols.length], grav: 60, drag: 3 }); this.cap(); }
  sparks(x, y, n, col, sp = 110) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random() * 0.7); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + Math.random() * 0.25, max: 0.5, size: 0.9 + Math.random() * 1.3, color: col, grav: 260, drag: 2.5 }); } this.cap(); }
  steam(x, y, n) { for (let i = 0; i < n; i++) this.parts.push({ x: x + (Math.random() - 0.5) * 16, y, vx: (Math.random() - 0.5) * 30, vy: -40 - Math.random() * 60, life: 0.7 + Math.random() * 0.5, max: 1.2, size: 4 + Math.random() * 5, color: '#e5e7eb', grav: -20, drag: 1.5, puff: true }); this.cap(); }
  drops(x, y, n) { for (let i = 0; i < Math.max(1, n); i++) this.parts.push({ x, y, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 60, life: 0.5 + Math.random() * 0.3, max: 0.8, size: 1.4 + Math.random() * 1.2, color: '#cfe8f5', grav: 700, drag: 0.5 }); this.cap(); }
  ring(x, y, col) { this.parts.push({ x, y, vx: 0, vy: 0, life: 0.6, max: 0.6, size: 4, color: col, grav: 0, drag: 0, ring: true }); }
  cap() { if (this.parts.length > 260) this.parts.splice(0, this.parts.length - 260); }
  stepParts(dt) {
    for (const q of this.parts) { q.life -= dt; q.vy += q.grav * dt; q.vx *= 1 - Math.min(1, q.drag * dt); q.vy *= 1 - Math.min(1, q.drag * dt * 0.3); q.x += q.vx * dt; q.y += q.vy * dt; }
    this.parts = this.parts.filter((q) => q.life > 0);
  }

  // ── Drawing ──────────────────────────────────────────────────
  /** The stonework, drawn once per level onto its own canvas: carved blocks, moss, roots and vines. */
  paintMap() {
    const m = this.m, cv = document.createElement('canvas');
    cv.width = m.w; cv.height = m.h;
    const c = cv.getContext('2d');
    // the temple's back wall: dark, carved, overgrown
    const bg = c.createLinearGradient(0, 0, 0, m.h);
    bg.addColorStop(0, '#16261c'); bg.addColorStop(1, '#0d1a12');
    c.fillStyle = bg; c.fillRect(0, 0, m.w, m.h);
    for (let y = 0; y < m.h; y += 48) for (let x = (y / 48) % 2 ? -24 : 0; x < m.w; x += 48) {
      c.strokeStyle = 'rgba(80,110,80,.12)'; c.lineWidth = 1; c.strokeRect(x + 1, y + 1, 46, 46);
      const h = hash(x * 7 + y * 13);
      if (h < 0.08) { c.strokeStyle = 'rgba(110,231,183,.08)'; c.lineWidth = 2; c.beginPath(); c.arc(x + 24, y + 24, 12, 0, TAU); c.moveTo(x + 14, y + 24); c.lineTo(x + 34, y + 24); c.moveTo(x + 24, y + 14); c.lineTo(x + 24, y + 34); c.stroke(); }
    }
    for (let r = 0; r < m.R; r++) for (let col = 0; col < m.C; col++) {
      const k = tileAt(m, col, r), x = col * TILE, y = r * TILE, h = hash(r * 131 + col * 17);
      if (k === ROCK) {
        c.fillStyle = h < 0.33 ? '#5b5d4c' : h < 0.66 ? '#53564a' : '#606353'; c.fillRect(x, y, TILE, TILE);
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, y + TILE - 3, TILE, 3); c.fillRect(x + TILE - 2, y, 2, TILE);
        c.fillStyle = 'rgba(255,255,240,.06)'; c.fillRect(x, y, TILE, 2);
        if (tileAt(m, col, r - 1) !== ROCK && tileAt(m, col, r - 1) !== LEDGE) {          // moss on top, roots hanging over the edges
          c.fillStyle = '#3f7a3a'; c.fillRect(x, y, TILE, 4);
          c.fillStyle = '#5fa04e'; for (let i = 0; i < 4; i++) { const hh = hash(r * 7 + col * 31 + i); c.beginPath(); c.arc(x + 3 + i * 6, y + 2, 2 + hh * 2.5, 0, TAU); c.fill(); }
        }
        if (h > 0.9 && tileAt(m, col, r + 1) !== ROCK) {                                    // a hanging vine
          c.strokeStyle = '#2f6b2f'; c.lineWidth = 2; const len = 18 + hash(col * 3 + r) * 40;
          c.beginPath(); c.moveTo(x + 12, y + TILE); c.quadraticCurveTo(x + 6, y + TILE + len * 0.5, x + 12, y + TILE + len); c.stroke();
          c.fillStyle = '#4c9a46'; for (let i = 8; i < len; i += 9) { c.beginPath(); c.ellipse(x + 12 + (i % 18 ? 4 : -4), y + TILE + i, 4, 2, 0.5, 0, TAU); c.fill(); }
        }
        if (h > 0.6 && h < 0.66) { c.strokeStyle = 'rgba(30,30,24,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 5, y + 6); c.lineTo(x + 11, y + 13); c.lineTo(x + 9, y + 20); c.stroke(); }
      } else if (k === LEDGE) {
        c.fillStyle = '#6b5b3e'; c.fillRect(x, y, TILE, 7);
        c.fillStyle = '#3f7a3a'; c.fillRect(x, y, TILE, 3);
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x, y + 7, TILE, 2);
      } else if (k === SHADE) {
        c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(x, y, TILE, TILE);
      }
    }
    // the shade's carved overhang edge, so it reads as a niche
    for (let r = 0; r < m.R; r++) for (let col = 0; col < m.C; col++) if (tileAt(m, col, r) === SHADE && tileAt(m, col, r - 1) !== SHADE) {
      c.fillStyle = 'rgba(16,40,30,.7)'; c.fillRect(col * TILE, r * TILE, TILE, 5);
    }
    return cv;
  }

  render(ctx) {
    const s = this.s, sim = this.sim, m = this.m, vh = this.viewH(), t = this.t;
    if (!this.mapCv) this.mapCv = this.paintMap();
    const camY = Math.round(this.cam.y), r0 = Math.max(0, Math.floor(camY / TILE) - 1), r1 = Math.min(m.R, Math.ceil((camY + vh) / TILE) + 1);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, vh); ctx.clip();
    if (camY < 0) {                                                               // above the temple's top: the jungle canopy over the roof
      const g = ctx.createLinearGradient(0, 0, 0, -camY);
      g.addColorStop(0, '#04100a'); g.addColorStop(1, '#0b1f14');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, -camY);
      ctx.strokeStyle = 'rgba(34,197,94,.35)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const x = 20 + i * 55 + hash(i * 7) * 20, len = 20 + hash(i * 3) * 50; ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + 8 * Math.sin(t * 0.8 + i), len * 0.6, x, Math.min(len, -camY)); ctx.stroke(); }
    }
    const sy = Math.max(0, camY), dy = sy - camY;
    ctx.drawImage(this.mapCv, 0, sy, W, Math.min(vh - dy, this.m.h - sy), 0, dy, W, Math.min(vh - dy, this.m.h - sy));
    const below = dy + this.m.h - sy;
    if (below < vh) {                                                             // under the temple's floor: its old foundations
      ctx.fillStyle = '#0c1410'; ctx.fillRect(0, below, W, vh - below);
      ctx.strokeStyle = 'rgba(120,140,120,.07)'; ctx.lineWidth = 1;
      for (let y = below + 4; y < vh; y += 30) for (let x = ((y - below) / 30) % 2 ? -30 : 0; x < W; x += 60) ctx.strokeRect(x + 1, y, 58, 28);
    }
    ctx.save(); ctx.translate(0, -camY);
    // sunbeams: shafts of hot light through the broken roof
    for (let r = r0; r < r1; r++) for (let c = 0; c < m.C; c++) if (tileAt(m, c, r) === SUN) {
      const x = c * TILE, y = r * TILE, flick = 0.8 + 0.2 * Math.sin(t * 3 + r * 0.7 + c);
      const g = ctx.createLinearGradient(x - 8, 0, x + TILE + 8, 0);
      g.addColorStop(0, 'rgba(255,200,90,0)'); g.addColorStop(0.3, `rgba(255,205,110,${(0.5 * flick).toFixed(3)})`);
      g.addColorStop(0.5, `rgba(255,236,170,${(0.75 * flick).toFixed(3)})`); g.addColorStop(0.7, `rgba(255,205,110,${(0.5 * flick).toFixed(3)})`); g.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g; ctx.fillRect(x - 8, y, TILE + 16, TILE);
      if (tileAt(m, c, r + 1) !== SUN && tileAt(m, c, r + 1) !== 0) {               // a hot pool of light where it hits the floor
        const pg = ctx.createRadialGradient(x + TILE / 2, y + TILE, 2, x + TILE / 2, y + TILE, 26);
        pg.addColorStop(0, `rgba(255,190,80,${(0.55 * flick).toFixed(3)})`); pg.addColorStop(1, 'rgba(255,190,80,0)');
        ctx.fillStyle = pg; ctx.fillRect(x - 16, y, TILE + 32, TILE + 6);
      }
      ctx.restore();
      if (hash(r * 13 + c + Math.floor(t * 2)) < 0.12) { ctx.fillStyle = 'rgba(255,240,200,.7)'; ctx.fillRect(x + hash(r + c * 3 + Math.floor(t * 5)) * TILE, y + hash(r * 5 + c) * TILE, 1.5, 1.5); }   // motes
    }
    // cool springs: clear water in a stone basin
    for (let r = r0; r < r1; r++) for (let c = 0; c < m.C; c++) if (tileAt(m, c, r) === SPRING) {
      const x = c * TILE, y = r * TILE;
      ctx.fillStyle = 'rgba(56,189,248,.55)'; ctx.fillRect(x, y + 10, TILE, TILE - 10);
      ctx.fillStyle = 'rgba(224,242,254,.7)'; ctx.fillRect(x, y + 10 + Math.sin(t * 3 + c) * 1.2, TILE, 2);
      if (Math.random() < 0.02) this.parts.push({ x: x + Math.random() * TILE, y: y + 12, vx: 0, vy: -20, life: 0.6, max: 0.6, size: 1.2, color: '#e0f2fe', grav: 0, drag: 0 });
    }
    // jade beads and dew lilies
    for (const q of sim.beads) if (!q.got && q.y > camY - 30 && q.y < camY + vh + 30) {
      const bob = Math.sin(t * 3 + q.x) * 2;
      ctx.fillStyle = '#065f46'; ctx.beginPath(); ctx.arc(q.x, q.y + bob, 7, 0, TAU); ctx.fill();
      ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(q.x, q.y + bob, 5.5, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(236,253,245,.85)'; ctx.beginPath(); ctx.arc(q.x - 2, q.y - 2 + bob, 1.8, 0, TAU); ctx.fill();
    }
    for (const q of sim.lilies) if (!q.got && q.y > camY - 30 && q.y < camY + vh + 30) {
      const sway = Math.sin(t * 2 + q.x) * 0.15;
      ctx.save(); ctx.translate(q.x, q.y + 6); ctx.rotate(sway);
      ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.ellipse(0, 4, 11, 4, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 6; i++) { ctx.save(); ctx.rotate(i / 6 * TAU); ctx.fillStyle = i % 2 ? '#e0f2fe' : '#f0f9ff'; ctx.beginPath(); ctx.ellipse(0, -6, 3, 6.5, 0, 0, TAU); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = '#bae6fd'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // glyph plates
    for (const q of m.plates) if (q.y > camY - 30 && q.y < camY + vh + 30) {
      const down = sim.pressed.includes(q.id), next = !sim.doorOpen && m.order[sim.pressed.length] === q.id;
      ctx.fillStyle = down ? '#3f4a3a' : '#7c7a62'; ctx.fillRect(q.x - 13, q.y - (down ? 2 : 5), 26, down ? 2 : 5);
      this.glyph(ctx, q.id, q.x, q.y - 22, 8, down ? '#34d399' : next ? `rgba(253,230,138,${(0.6 + 0.4 * Math.sin(t * 5)).toFixed(3)})` : '#a8a58a');
    }
    // the Emerald Door, with its glyphs over it (lit once pressed)
    this.drawDoor(ctx);
    // spike traps
    for (const sp of m.spikes) if (sp.y > camY - 30 && sp.y < camY + vh + 30) {
      const st = spikeState(sp, sim.t), u = ((sim.t + sp.ph) % SPIKE_P + SPIKE_P) % SPIKE_P;
      ctx.fillStyle = '#2b2a22'; ctx.fillRect(sp.x - 12, sp.y - 2, 24, 2);
      const h = st === 'up' ? 18 : st === 'warn' ? 3 + Math.abs(Math.sin(u * 40)) * 2 : 0;
      if (h > 0) {
        ctx.fillStyle = st === 'up' ? '#d6d3c4' : '#9c9a8a';
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(sp.x + i * 8 - 4, sp.y); ctx.lineTo(sp.x + i * 8, sp.y - h); ctx.lineTo(sp.x + i * 8 + 4, sp.y); ctx.closePath(); ctx.fill(); }
        if (st === 'warn') { ctx.fillStyle = 'rgba(253,230,138,.5)'; ctx.fillRect(sp.x - 12, sp.y - 3, 24, 1.5); }
      }
    }
    // dart walls (a carved serpent's mouth) and their darts
    for (const d of m.darts) if (d.y > camY - 30 && d.y < camY + vh + 30) {
      const fx = d.x - d.dir * 2;
      ctx.fillStyle = '#4a4c3e'; ctx.beginPath(); ctx.arc(fx, d.y, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1a1a14'; ctx.beginPath(); ctx.arc(fx + d.dir * 2, d.y, 4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(fx - d.dir * 3, d.y - 5, 1.6, 0, TAU); ctx.fill();
    }
    for (const f of sim.flying) {
      ctx.strokeStyle = '#3f2a14'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(f.x - f.dir * DART_HW, f.y); ctx.lineTo(f.x + f.dir * DART_HW, f.y); ctx.stroke();
      ctx.fillStyle = '#e5e7eb'; ctx.beginPath(); ctx.moveTo(f.x + f.dir * (DART_HW + 4), f.y); ctx.lineTo(f.x + f.dir * DART_HW, f.y - 2.5); ctx.lineTo(f.x + f.dir * DART_HW, f.y + 2.5); ctx.fill();
      ctx.fillStyle = '#dc2626'; ctx.fillRect(f.x - f.dir * DART_HW - (f.dir > 0 ? 4 : 0), f.y - 3, 4, 6);
    }
    this.drawPlayer(ctx);
    this.drawParts(ctx);
    ctx.restore();
    // the heat haze: a warm tint that grows as he melts in the open
    const p = sim.p;
    if (p.air_ === SUN && !p.dead) { ctx.fillStyle = `rgba(255,170,60,${(0.07 + 0.04 * Math.sin(t * 8)).toFixed(3)})`; ctx.fillRect(0, 0, W, vh); }
    if (this.anim.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${(0.2 * this.anim.flash).toFixed(3)})`; ctx.fillRect(0, 0, W, vh); }
    ctx.restore();
    this.drawHud(ctx, vh);
    if (this.hintT > 0 && s.state === 'playing') this.drawHint(ctx, vh);
    if (this.touchUI()) this.drawTouch(ctx);
  }

  /** A glyph: 1 the jaguar (a cat's face), 2 the serpent (a coil), 3 the macaw (a beaked head). */
  glyph(ctx, id, x, y, sz, col) {
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(1.2, sz * 0.2); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (id === 1) {
      ctx.beginPath(); ctx.arc(0, 1, sz * 0.8, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-sz * 0.75, -sz * 0.3); ctx.lineTo(-sz * 0.6, -sz * 1.05); ctx.lineTo(-sz * 0.2, -sz * 0.7); ctx.moveTo(sz * 0.75, -sz * 0.3); ctx.lineTo(sz * 0.6, -sz * 1.05); ctx.lineTo(sz * 0.2, -sz * 0.7); ctx.stroke();
      ctx.beginPath(); ctx.arc(-sz * 0.3, 0, sz * 0.13, 0, TAU); ctx.arc(sz * 0.3, 0, sz * 0.13, 0, TAU); ctx.fill();
    } else if (id === 2) {
      ctx.beginPath(); for (let a = 0; a < 4.6 * Math.PI; a += 0.2) { const rr = sz * (0.15 + a / (4.6 * Math.PI) * 0.85); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke();
      ctx.beginPath(); ctx.arc(sz * 0.9, sz * 0.1, sz * 0.15, 0, TAU); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(-sz * 0.15, 0, sz * 0.7, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sz * 0.45, -sz * 0.35); ctx.quadraticCurveTo(sz * 1.25, -sz * 0.2, sz * 0.9, sz * 0.55); ctx.lineTo(sz * 0.5, sz * 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-sz * 0.05, -sz * 0.15, sz * 0.14, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  drawDoor(ctx) {
    const m = this.m, sim = this.sim, d = m.exit, open = sim.doorOpen, t = this.t;
    const x = d.x, y = d.y;
    // the frame: a carved stone arch
    ctx.fillStyle = '#4b5243'; roundRect(ctx, x - 22, y - 62, 44, 62, 6); ctx.fill();
    ctx.fillStyle = open ? '#020d07' : '#2f4a37'; roundRect(ctx, x - 15, y - 52, 30, 52, 4); ctx.fill();
    if (open) {
      const g = ctx.createRadialGradient(x, y - 26, 2, x, y - 26, 30);
      g.addColorStop(0, `rgba(110,231,183,${(0.55 + 0.2 * Math.sin(t * 4)).toFixed(3)})`); g.addColorStop(1, 'rgba(110,231,183,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 32, y - 60, 64, 60);
    } else {
      ctx.strokeStyle = 'rgba(110,231,183,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - 52); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.lineTo(x + 5, y - 28); ctx.lineTo(x, y - 22); ctx.lineTo(x - 5, y - 28); ctx.closePath(); ctx.fill();
    }
    // the glyphs over the door, in order
    const n = m.order.length, gap = 18;
    m.order.forEach((id, i) => {
      const gx = x - ((n - 1) * gap) / 2 + i * gap, gy = y - 74, lit = i < sim.pressed.length;
      ctx.fillStyle = 'rgba(10,20,14,.7)'; ctx.beginPath(); ctx.arc(gx, gy, 8, 0, TAU); ctx.fill();
      this.glyph(ctx, id, gx, gy, 5, lit ? '#34d399' : '#d6d3b4');
    });
  }

  drawPlayer(ctx) {
    const p = this.sim.p, A = this.anim, pal = this.s.gold ? PAL.gold : PAL.ice;
    if (p.dead) { drawPuddle(ctx, p.x, p.y, A.k, A.dead, pal); return; }
    const mode = p.ground ? (Math.abs(p.vx) > 12 ? 'run' : 'idle') : p.vy < 0 ? 'jump' : 'fall';
    const st = {
      x: p.x, y: p.y, k: A.k, stage: sizeIdx(p), face: p.face, mode, phase: A.phase, t: this.t,
      slash: p.atk ? { kind: p.atk.kind, k: p.atk.t / SLASH_T } : null,
      hurt: A.hurt, blinkOut: p.inv > 0 && p.inv < 0.85 && Math.floor(this.t * 14) % 2 === 0,
      heat: p.air_ === SUN ? 0.6 : 0, land: A.land,
    };
    if (A.cool > 0) { ctx.globalAlpha = 0.35 * A.cool; ctx.drawImage(this.s.glowSprite('rgba(186,230,253,0.9)'), p.x - 40, p.y - 80, 80, 90); ctx.globalAlpha = 1; }
    drawIceman(ctx, st, pal, this.s.glowSprite('rgba(255,255,255,0.9)'));
    drawSlashArc(ctx, p.x, p.y, p.face, st, A.k);
  }

  drawParts(ctx) {
    for (const q of this.parts) {
      const a = clamp(q.life / q.max, 0, 1);
      if (q.ring) { ctx.strokeStyle = q.color; ctx.globalAlpha = a; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(q.x, q.y, 50 * (1 - a) + 10, 0, TAU); ctx.stroke(); continue; }
      ctx.globalAlpha = q.puff ? a * 0.35 : a; ctx.fillStyle = q.color;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (q.puff ? 1 + (1 - a) : 1), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawHud(ctx, vh) {
    const sim = this.sim, p = sim.p, m = this.m, hurt = this.anim.hurt;
    ctx.save();
    ctx.textBaseline = 'middle';
    // size: four segments of ice
    const x = 12, y = 10, bw = 112;
    ctx.fillStyle = 'rgba(5,12,8,.66)'; roundRect(ctx, x, y, 214, 30, 9); ctx.fill();
    ctx.font = '800 10px system-ui, sans-serif'; ctx.fillStyle = '#8aa39a'; ctx.textAlign = 'left';
    ctx.fillText('ICE', x + 10, y + 15.5);
    for (let i = 0; i < 4; i++) {
      const sx = x + 44 + i * (bw / 4), f = clamp((p.hp - i * 25) / 25, 0, 1);
      ctx.fillStyle = '#122018'; roundRect(ctx, sx, y + 9, bw / 4 - 4, 12, 3); ctx.fill();
      if (f > 0) { ctx.fillStyle = hurt > 0.3 && i === Math.floor(p.hp / 25) ? '#ff9a3c' : '#cfe8f5'; roundRect(ctx, sx, y + 9, (bw / 4 - 4) * f, 12, 3); ctx.fill(); }
    }
    ctx.font = '800 11px system-ui, sans-serif'; ctx.fillStyle = p.dead ? '#ff9a3c' : sizeIdx(p) === 0 ? '#ffb060' : '#cfe8f5';
    ctx.fillText(p.dead ? 'MELTED' : STAGES[sizeIdx(p)].name.toUpperCase(), x + 44 + bw + 6, y + 15.5);
    // the heat where he stands
    const bx = 234, bwd = W - bx - 12;
    ctx.fillStyle = 'rgba(5,12,8,.66)'; roundRect(ctx, bx, y, bwd, 30, 9); ctx.fill();
    const [txt, col] = p.cool ? ['❄ COOLING', '#7dd3fc'] : p.air_ === SUN ? ['☀ SUNBEAM!', Math.floor(this.t * 4) % 2 ? '#fb923c' : '#fde68a'] : p.air_ === SHADE ? ['● SHADE', '#86efac'] : ['○ JUNGLE HEAT', '#d6d3b4'];
    ctx.font = '900 11px system-ui, sans-serif'; ctx.fillStyle = col; ctx.textAlign = 'left';
    ctx.fillText(txt, bx + 10, y + 15.5);
    ctx.textAlign = 'right'; ctx.fillStyle = '#6ee7b7';
    ctx.fillText(`● ${sim.beads.filter((o) => o.got).length}/${sim.beads.length}`, bx + bwd - 10, y + 15.5);
    // the glyph order (as carved over the door), lit as he stands on them
    const n = m.order.length, gw = 28, gx0 = bx + bwd - (n * gw + 58);
    ctx.fillStyle = 'rgba(5,12,8,.66)'; roundRect(ctx, gx0, y + 36, n * gw + 58, 30, 9); ctx.fill();
    ctx.font = '800 10px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = sim.doorOpen ? '#6ee7b7' : '#d6d3b4';
    ctx.fillText(sim.doorOpen ? 'OPEN ✓' : 'DOOR', gx0 + 9, y + 51);
    m.order.forEach((id, i) => this.glyph(ctx, id, gx0 + 56 + i * gw + gw / 2, y + 51, 7, i < sim.pressed.length ? '#34d399' : i === sim.pressed.length ? '#fde68a' : '#6b7a6f'));
    // the way up: the Iceman between the way in and the door
    const top = 80, bot = vh - 28, X = W - 13, span = Math.max(1, m.spawn.y - m.exit.y);
    const at = (wy) => clamp(bot - ((m.spawn.y - wy) / span) * (bot - top), top, bot);
    ctx.fillStyle = 'rgba(5,12,8,.55)'; roundRect(ctx, X - 5, top - 10, 10, bot - top + 20, 5); ctx.fill();
    ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(X, top - 2, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#05050a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X, at(p.y), 5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  drawHint(ctx, vh) {
    const a = clamp(Math.min(this.hintT / 1.2, (9 - this.hintT) * 2), 0, 1);
    const touch = this.touchUI(), L = this.level;
    const lines = L === 1
      ? (touch ? ['◀ ▶ move · JUMP (hold to jump higher) · SLASH', 'The heat melts you: rest in the SHADE, cool off in SPRINGS.'] : ['← → move · ↑ / Space jump · X or J slash (or click)', 'The heat melts you: rest in the SHADE, cool off in SPRINGS.'])
      : L === 2 ? ['A SUNBEAM melts you fast. Dash through it,', 'and pick a dew lily to freeze back a size.']
      : L === 3 ? ['Spike traps SHIVER before they rise.', 'Wait for them to drop, then cross.']
      : L === 4 ? ['Darts fly at knee height: jump them as they come.', 'Stand on the glyphs in the order over the door.']
      : ['Three glyphs, in the order carved over the door.', 'A wrong glyph resets the plates (and steams you).'];
    ctx.save(); ctx.globalAlpha = a;
    const y = vh - 78;
    ctx.fillStyle = 'rgba(5,12,8,.74)'; roundRect(ctx, 24, y, W - 48, 54, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(110,231,183,.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e2efe6';
    ctx.font = '700 13px system-ui, sans-serif'; ctx.fillText(lines[0], W / 2, y + 17);
    ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = '#a7c4b5'; ctx.fillText(lines[1], W / 2, y + 37);
    ctx.restore();
  }

  drawTouch(ctx) {
    const C = this.ctl, on = this.btnOn;
    ctx.save();
    if (!this.inBand()) {
      ctx.fillStyle = 'rgba(5,12,8,.94)'; ctx.fillRect(0, H - PANEL, W, PANEL);
      ctx.fillStyle = 'rgba(110,231,183,.4)'; ctx.fillRect(0, H - PANEL, W, 1.5);
    }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const button = (b, lit, edge) => {
      if (lit) { ctx.globalAlpha = 0.55; ctx.drawImage(this.s.glowSprite('rgba(207,232,245,0.7)'), b.x - b.r * 1.6, b.y - b.r * 1.6, b.r * 3.2, b.r * 3.2); ctx.globalAlpha = 1; }
      ctx.fillStyle = lit ? 'rgba(207,232,245,.32)' : 'rgba(14,24,18,.85)'; ctx.strokeStyle = lit ? '#ffffff' : edge; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); ctx.stroke();
    };
    for (const [k, d] of [['left', -1], ['right', 1]]) {
      const b = C[k]; button(b, on[k], 'rgba(110,231,183,.55)');
      ctx.fillStyle = on[k] ? '#ffffff' : '#c8d8cf';
      ctx.beginPath(); ctx.moveTo(b.x + d * b.r * 0.38, b.y); ctx.lineTo(b.x - d * b.r * 0.22, b.y - b.r * 0.34); ctx.lineTo(b.x - d * b.r * 0.22, b.y + b.r * 0.34); ctx.closePath(); ctx.fill();
    }
    { const b = C.jump; button(b, on.jump, 'rgba(207,232,245,.7)');
      ctx.strokeStyle = on.jump ? '#ffffff' : '#cfe8f5'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(b.x - b.r * 0.3, b.y + b.r * 0.02); ctx.lineTo(b.x, b.y - b.r * 0.3); ctx.lineTo(b.x + b.r * 0.3, b.y + b.r * 0.02); ctx.stroke();
      ctx.fillStyle = '#e2efe6'; ctx.font = '800 11px system-ui, sans-serif'; ctx.fillText('JUMP', b.x, b.y + b.r * 0.5); }
    { const b = C.slash; button(b, on.slash, 'rgba(207,232,245,.6)');
      ctx.save(); ctx.translate(b.x - 2, b.y - 6); ctx.rotate(-0.75); const r = b.r / 52;
      ctx.beginPath(); ctx.moveTo(-26 * r, -4 * r); ctx.lineTo(30 * r, 0); ctx.lineTo(-24 * r, 6 * r); ctx.closePath();
      ctx.fillStyle = '#f2fbff'; ctx.fill(); ctx.strokeStyle = '#05050a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#e2efe6'; ctx.font = '800 11px system-ui, sans-serif'; ctx.fillText('SLASH', b.x, b.y + b.r * 0.55); }
    ctx.restore();
  }
}
