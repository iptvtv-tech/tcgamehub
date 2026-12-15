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
//  Section 2 (levels 6–10): the freeze (an ice statue of himself holds a statue plate's gate), levers (stone
//  gates, vine bridges) and rolling stones. Section 3 (levels 11–15): stone guardians walking their beat (jump
//  them, or turn one with the blade), false floors (a hairline crack: they give way) and crumbling steps
//  (they hold a moment, fall, and grow back); a cool spring's water runs out.
//
//  Section 4 (Legends): finish all 15 levels from level 1 without losing a life and the secret level 16
//  opens, The Emerald Heart: every trap of the temple on the way up, and at the top, in place of a door,
//  the altar where the Emerald Jewel lies. Stand on its glyphs in order, take the jewel (legendFound) and the
//  temple's sunbeams soften to a green glow. It is Zone 7's jewel, the first of the Jewel Crown's six.
//
//  Controls (as in Magma Escape and Inferno Vault): ← → move, ↑ or Space jump (hold for higher), X / J /
//  click slash. Phone: ◀ ▶ under the left thumb, SLASH and JUMP under the right.
//
//  The rules live in world.js (pure, shared with check.mjs and the bots); the Iceman's own drawing is
//  Magma Escape's (../magma-escape/art.js).
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, clamp } from '../../assets/js/engine.js';
import { Sound } from '../../assets/js/audio.js';
import { TempleSim, TILE, ROCK, LEDGE, SHADE, SUN, SPRING, STAGES, sizeIdx, SLASH_T, tileAt, spikeState, SPIKE_P, GLYPHS, BEAD_PTS, LILY_PTS, PLATE_PTS, DOOR_PTS, DART_HW, canFreeze, FREEZE_FROM, FREEZE_COST, ICE_T, STONE_R, onHold, GUARD_H, GUARD_HW, GUARD_STUN, CRUMBLE_T, CRUMBLE_BACK, SPRING_CAP } from './world.js';
import { mapFor, nameFor, infoFor, LEVELS, SECRET } from './levels.js';
import { preloadCrystal, drawCrystal as drawZoneJewel } from '../../assets/js/eggs.js';
import { drawIceman, drawPuddle, drawSlashArc, PAL } from '../magma-escape/art.js';

const ID = 'emerald-temple';
const ZONE = 7;                    // the zone whose jewel the secret level holds
const W = 480, H = 720;
const TOP_ROOM = 92;               // the HUD's height: the camera may look this far above the temple's top
const PANEL = 150;                 // touch strip inside the box when a phone's bottom band is too short
const TAU = Math.PI * 2;
const SLASH_KEYS = new Set(['KeyX', 'KeyJ', 'KeyK', 'KeyC']);
const FREEZE_KEYS = new Set(['KeyF', 'KeyL']);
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
  secretLevel: SECRET,
  secretTitle: '★ THE EMERALD HEART ★',
  legendBadge: 'jewel',
  legendRevealDelay: 6.5,
  legendLore: 'The emerald from the Fire King\'s crown, back in the Iceman\'s hands: the first jewel of six.',
  legendLine: () => 'all 16 levels · not a single life lost',
  sealedHint: 'Something green still glows at the top of the temple… perhaps for an Iceman who never melts?',
  sealedHintCheckpoint: 'Legends say the heart of the temple only opens for an Iceman who starts from level 1…',
  winTitle: 'You reached the heart of the Emerald Temple!',
  bonusLevels: [],
  comboWindow: 2.5,
  comboStep: 3,
  maxMultiplier: 5,
  music: MUSIC,
  levelTitle: (level) => (level === SECRET ? '★ THE EMERALD HEART ★' : `Level ${level} · ${nameFor(level)}`),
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
  lever: () => sfx.play(() => { Sound.tone({ freq: 180, to: 120, dur: 0.12, type: 'square', vol: 0.05 }); Sound.noise({ dur: 0.18, vol: 0.08, freq: 900, to: 300 }); }),
  gate: () => sfx.play(() => { Sound.noise({ dur: 0.5, vol: 0.09, freq: 260, to: 90 }); Sound.tone({ freq: 70, to: 55, dur: 0.45, type: 'sawtooth', vol: 0.05 }); }),
  freeze: () => sfx.play(() => { Sound.noise({ dur: 0.35, vol: 0.08, freq: 7000, to: 2500, type: 'highpass' }); [0, 7, 12, 19].forEach((n, i) => Sound.tone({ freq: Sound.note(84 + n), dur: 0.12, type: 'sine', vol: 0.04, delay: i * 0.04 })); }),
  thaw: () => sfx.play(() => { Sound.noise({ dur: 0.4, vol: 0.06, freq: 3000, to: 900 }); Sound.tone({ freq: 700, to: 300, dur: 0.3, type: 'sine', vol: 0.03 }); }),
  roll: () => sfx.play(() => { Sound.noise({ dur: 0.7, vol: 0.07, freq: 220, to: 160 }); Sound.tone({ freq: 60, to: 50, dur: 0.6, type: 'triangle', vol: 0.05 }); }),
  crumble: () => sfx.play(() => { Sound.noise({ dur: 0.35, vol: 0.12, freq: 900, to: 150 }); Sound.tone({ freq: 110, to: 60, dur: 0.25, type: 'square', vol: 0.04 }); }),
  clang: () => sfx.play(() => { Sound.tone({ freq: 1200, to: 900, dur: 0.12, type: 'square', vol: 0.05 }); Sound.tone({ freq: 2400, to: 1700, dur: 0.18, type: 'triangle', vol: 0.04 }); Sound.noise({ dur: 0.12, vol: 0.08, freq: 3000, to: 1200, type: 'bandpass' }); }),
  grind: () => sfx.play(() => Sound.noise({ dur: 0.25, vol: 0.035, freq: 420, to: 300, type: 'bandpass' })),
  trapdoor: () => sfx.play(() => { Sound.noise({ dur: 0.5, vol: 0.13, freq: 700, to: 120 }); Sound.tone({ freq: 200, to: 70, dur: 0.45, type: 'sawtooth', vol: 0.05 }); }),
  rattle: () => sfx.play(() => Sound.noise({ dur: 0.3, vol: 0.05, freq: 1600, to: 900, type: 'bandpass' })),
  regrow: () => sfx.play(() => { Sound.noise({ dur: 0.2, vol: 0.04, freq: 500, to: 900, type: 'bandpass' }); Sound.tone({ freq: Sound.note(67), dur: 0.1, type: 'triangle', vol: 0.025 }); }),
  dry: () => sfx.play(() => { Sound.noise({ dur: 0.3, vol: 0.05, freq: 2200, to: 600, type: 'bandpass' }); Sound.tone({ freq: Sound.note(72), to: Sound.note(60), dur: 0.3, type: 'sine', vol: 0.03 }); }),
  door: () => sfx.play(() => { Sound.tone({ freq: 80, to: 50, dur: 0.6, type: 'sawtooth', vol: 0.08 }); Sound.noise({ dur: 0.6, vol: 0.1, freq: 500, to: 120 }); [0, 3, 7, 12].forEach((n, i) => Sound.tone({ freq: Sound.note(74 + n), dur: 0.2, type: 'triangle', vol: 0.06, delay: 0.45 + i * 0.08 })); }),
};

class EmeraldTemple {
  constructor(s) {
    this.s = s; this.t = 0;
    this.parts = [];
    this.cam = { y: 0 };
    this.press = { slash: false, freeze: false };
    this.prev = { jump: false, slash: false, freeze: false };
    this.btnOn = { left: false, right: false, jump: false, slash: false, freeze: false };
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
    this.hintT = 9;
    this.fellThrough = false;
    this.finale = null;
    if (level >= SECRET - 1) preloadCrystal(ZONE);
    this.layout();
    this.snapCamera();
  }

  /** A heart lost: the level starts again, full size, the plates up. */
  onLifeLost() {
    this.sim.reset(); this.parts = []; this.fellThrough = false;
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
    if (canFreeze(this.level || 1)) {                     // from level 6: SLASH and FREEZE stacked beside JUMP
      const rs = Math.round(r * 0.66), sx = jx - (r + 6) - 12 - rs;
      this.ctl.slash = { x: sx, y: cy - rs - 3, r: rs };
      this.ctl.freeze = { x: sx, y: cy + rs + 3, r: rs };
    }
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
      if (FREEZE_KEYS.has(e.code)) this.press.freeze = true;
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
    const on = { left: false, right: false, jump: false, slash: false, freeze: false }, C = this.ctl;
    for (const q of this.s.input.pointers.values()) {
      let best = null, bd = 1e9;
      for (const k of ['left', 'right', 'jump', 'slash', 'freeze']) { const b = C[k]; if (!b) continue; const d = Math.hypot(q.x - b.x, q.y - b.y); if (d < b.r + 22 && d - b.r < bd) { bd = d - b.r; best = k; } }
      if (best) on[best] = true;
    }
    return on;
  }

  readInput() {
    const i = this.s.input, touch = this.touchUI();
    const tb = this.btnOn = touch ? this.buttons() : { left: false, right: false, jump: false, slash: false, freeze: false };
    const left = i.isDown('left') || tb.left, right = i.isDown('right') || tb.right;
    const up = i.isDown('up') || i.isDown('action') || this.zHeld || tb.jump;
    const p = this.sim.p, aim = touch && !left && !right && !p.ground;
    const inp = {
      dir: (right ? 1 : 0) - (left ? 1 : 0),
      jumpHeld: up, jumpPress: up && !this.prev.jump,
      up: i.isDown('up') || (aim && p.vy < 0),
      down: i.isDown('down') || (aim && p.vy >= 0),
      slashPress: this.press.slash || (tb.slash && !this.prev.slash),
      freezePress: this.press.freeze || (tb.freeze && !this.prev.freeze),
    };
    this.prev.jump = up; this.prev.slash = tb.slash; this.prev.freeze = tb.freeze;
    this.press.slash = false; this.press.freeze = false;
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
    if (this.finale) this.stepFinale(dt);
  }

  // ── Level 16: the Emerald Jewel ──────────────────────────────
  startFinale() {
    const s = this.s, d = this.m.exit;
    this.finale = { t: 0, note: 0, nextNote: 0.8, sparkT: 0, x: d.x, y: d.y };
    s.award(5000, W / 2, this.viewH() * 0.26, { color: '#6ee7b7', size: 30 });
    s.fx.flash('#d1fae5', 0.65); s.fx.shake(5, 0.4);
    sfx.door(); sfx.freeze();
    this.ring(d.x, d.y - 50, '#6ee7b7'); this.ring(d.x, d.y - 50, '#e0f2fe');
    s.fx.text(W / 2, this.viewH() * 0.26 - 40, 'THE EMERALD JEWEL', { color: '#d1fae5', size: 18, life: 3 });
    s.legendFound();
  }
  stepFinale(dt) {
    const f = this.finale, p = this.sim.p;
    f.t += dt;
    // the temple's own tune, slowed and rising, rung on the ice
    const tune = [62, 65, 69, 74, 72, 69, 70, 74, 77, 81, 79, 77, 74, 77, 81, 86];
    f.nextNote -= dt;
    if (f.nextNote <= 0 && f.note < 32) {
      const n = tune[f.note % tune.length];
      sfx.play(() => { Sound.tone({ freq: Sound.note(n), dur: 1.0, type: 'sine', vol: 0.1 }); Sound.tone({ freq: Sound.note(n - 12), dur: 0.7, type: 'triangle', vol: 0.04 }); });
      f.note++; f.nextNote = f.note % 4 === 3 ? 0.7 : 0.34;
    }
    f.sparkT -= dt;
    if (f.sparkT <= 0) {
      f.sparkT = 0.05;
      const a = Math.random() * TAU, r = 20 + Math.random() * 90;
      this.parts.push({ x: p.x + Math.cos(a) * r, y: p.y - 90 + Math.sin(a) * r * 0.7, vx: 0, vy: -20, life: 0.9, max: 0.9, size: 1.5 + Math.random() * 2, color: Math.random() < 0.5 ? '#6ee7b7' : '#e0f2fe', grav: -10, drag: 1 });
    }
  }
  /** Where the jewel is held up in the finale, and how far the reveal has got (0..1). */
  finalePos() {
    const f = this.finale, p = this.sim.p, k = Math.min(1, f.t / 1.2);
    return { k, x: p.x, y: p.y - 50 * p.k - 34 - k * 26 };
  }
  /** The finale, behind the Iceman: the sunbeams turning green, outward from him, and the jewel's rays. */
  drawFinaleBack(ctx) {
    const f = this.finale, m = this.m, { k, x, y } = this.finalePos(), R = f.t * 170;
    ctx.save();
    for (let r = 0; r < m.R; r++) for (let c = 0; c < m.C; c++) {
      if (tileAt(m, c, r) !== SUN) continue;
      const tx = c * TILE + TILE / 2, ty = r * TILE + TILE / 2, dd = Math.hypot(tx - x, ty - y);
      if (dd > R) continue;
      ctx.globalAlpha = Math.min(0.55, (R - dd) / 160);
      ctx.fillStyle = '#6ee7b7'; ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
    }
    ctx.globalAlpha = 1;
    ctx.translate(x, y);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(TAU / 12 + Math.sin(f.t * 0.4) * 0.01);
      ctx.fillStyle = i % 2 ? `rgba(110,231,183,${(0.18 * k).toFixed(3)})` : `rgba(224,242,254,${(0.2 * k).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -220 * k); ctx.lineTo(10, -220 * k); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  /** The finale, in front: the Emerald Jewel held up over his head. */
  drawFinaleFront(ctx) {
    const { k, x, y } = this.finalePos();
    ctx.globalAlpha = 0.9; ctx.drawImage(this.s.glowSprite('rgba(110,231,183,0.9)'), x - 70, y - 70, 140, 140); ctx.globalAlpha = 1;
    drawZoneJewel(ctx, x, y, 46 + k * 20, ZONE);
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
        s.fx.text(clamp(sx, 110, W - 110), sy - 80, this.m.heart ? 'THE ALTAR IS SEALED: THE GLYPHS' : 'SEALED: STAND ON THE GLYPHS', { color: '#fde68a', size: 14, life: 1.2 });
        break;
      }
      case 'lever': {
        sfx.lever(); s.fx.shake(2, 0.2);
        const q = this.m.levers[0], [sx, sy] = this.scr(q ? q.x : p.x, q ? q.y : p.y);
        if (!this.leverSeen) { this.leverSeen = true; s.fx.text(clamp(sx, 110, W - 110), sy - 56, 'THE TEMPLE SHIFTS', { color: '#fde68a', size: 15, life: 1.3 }); }
        if (e.on && this.m.gates.some((g) => g.kind === 'b')) s.unlock('lever');
        break;
      }
      case 'gate':
        if (!this.gateSfxT || this.t - this.gateSfxT > 0.3) { sfx.gate(); this.gateSfxT = this.t; }
        if (this.near(e.r * TILE)) this.puff(e.c * TILE + 12, (e.r + 1) * TILE, 3, ['#6b6a58', '#a3b18a'], 40, -20);
        if (e.kind === 'h' && e.open && this.sim.statues.length) s.unlock('statue');
        break;
      case 'statue': {
        sfx.freeze();
        this.sparks(e.x, e.y - 24, 18, '#e0f2fe', 120); this.ring(e.x, e.y - 24, '#bae6fd');
        const [sx, sy] = this.scr(e.x, e.y);
        if (e.hold) s.fx.text(clamp(sx, 100, W - 100), sy - 70, 'THE STATUE HOLDS THE GATE', { color: '#bae6fd', size: 14, life: 1.3 });
        break;
      }
      case 'nofreeze': {
        if (this.t - (this.noFreezeT || -9) < 1) break;
        this.noFreezeT = this.t; sfx.locked();
        const [sx, sy] = this.scr(p.x, p.y - 60 * p.k);
        s.fx.text(clamp(sx, 110, W - 110), sy, p.hp <= FREEZE_COST + 1 ? 'TOO MELTED TO FREEZE' : 'A STATUE STANDS HERE', { color: '#fca5a5', size: 14, life: 1 });
        break;
      }
      case 'thaw': this.drops(e.x, e.y - 20, 10); if (this.near(e.y)) sfx.thaw(); break;
      case 'roll': if (this.near(e.y)) sfx.roll(); break;
      case 'crumble': if (this.near(e.y)) { sfx.crumble(); this.puff(e.x, e.y, 10, ['#6b6a58', '#8b8a74', '#a3b18a'], 120, -40); } break;
      case 'clang': {
        sfx.clang(); this.sparks(e.x, e.y, 10, '#fde68a', 120); this.puff(e.x, e.y, 5, ['#8b8a74', '#a3b18a'], 70, -30);
        s.unlock('clang');
        break;
      }
      case 'trapdoor': {
        sfx.trapdoor(); s.fx.shake(3, 0.25); this.fellThrough = true;
        this.puff(e.x, e.y + 6, 16, ['#5b5d4c', '#6b6a58', '#3f7a3a'], 140, 40);
        const [sx, sy] = this.scr(e.x, e.y);
        if (!this.falseSeen) { this.falseSeen = true; s.fx.text(clamp(sx, 110, W - 110), sy - 50, 'A FALSE FLOOR!', { color: '#fca5a5', size: 16, life: 1.3 }); }
        break;
      }
      case 'shake': if (this.near(e.r * TILE)) sfx.rattle(); break;
      case 'stepfall': if (this.near(e.y)) { sfx.crumble(); this.puff(e.x, e.y + 6, 12, ['#a8a07a', '#8b8a74', '#6b6a58'], 110, 30); } break;
      case 'regrow': if (this.near(e.r * TILE)) { sfx.regrow(); this.puff(e.c * TILE + 12, e.r * TILE + 4, 5, ['#86efac', '#a8a07a'], 40, -20); } break;
      case 'dry': {
        sfx.dry();
        if (!this.drySeen) { this.drySeen = true; const [sx, sy] = this.scr(e.c * TILE + 12, e.r * TILE); s.fx.text(clamp(sx, 100, W - 100), sy - 40, 'THE SPRING RUNS DRY', { color: '#7dd3fc', size: 14, life: 1.3 }); }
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
        if (L >= 10) s.unlock('jaguar');
        if (L === 12 && !this.fellThrough) s.unlock('eagle');
        if (L >= 15) s.unlock('gate');
        this.ring(p.x, p.y - 30, '#6ee7b7');
        if (this.m.heart) this.startFinale();
        else s.completeLevel();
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
    const moving = new Set([...m.gates, ...m.crumbs].map((g) => g.r * m.C + g.c));   // gates, bridges and crumbling steps are drawn live
    for (let r = 0; r < m.R; r++) for (let col = 0; col < m.C; col++) {
      const k = moving.has(r * m.C + col) ? 0 : tileAt(m, col, r), x = col * TILE, y = r * TILE, h = hash(r * 131 + col * 17);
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
      const x = c * TILE, y = r * TILE, left = sim.waterAt(r * m.C + c) / SPRING_CAP, top = y + 10 + (TILE - 12) * (1 - left);
      ctx.fillStyle = '#3d3a2c'; ctx.fillRect(x, y + TILE - 3, TILE, 3);                       // the basin's floor
      if (left <= 0) { ctx.strokeStyle = 'rgba(120,110,80,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 3, y + TILE - 2); ctx.lineTo(x + 9, y + TILE - 5); ctx.lineTo(x + 15, y + TILE - 2); ctx.stroke(); continue; }
      ctx.fillStyle = 'rgba(56,189,248,.55)'; ctx.fillRect(x, top, TILE, y + TILE - top);
      ctx.fillStyle = 'rgba(224,242,254,.7)'; ctx.fillRect(x, top + Math.sin(t * 3 + c) * 1.2, TILE, 2);
      if (Math.random() < 0.02 * left) this.parts.push({ x: x + Math.random() * TILE, y: y + 12, vx: 0, vy: -20, life: 0.6, max: 0.6, size: 1.2, color: '#e0f2fe', grav: 0, drag: 0 });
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
    this.drawWorks(ctx, camY, vh);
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
    for (const q of sim.statues) this.drawStatue(ctx, q);
    for (const st of sim.stones) if (st.y > camY - 30 && st.y < camY + vh + 30) this.drawStone(ctx, st);
    for (const q of sim.guards) if (q.y > camY - 60 && q.y < camY + vh + 30) this.drawGuard(ctx, q);
    if (this.finale) this.drawFinaleBack(ctx);
    this.drawPlayer(ctx);
    if (this.finale) this.drawFinaleFront(ctx);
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

  /** The temple's moving works: stone gates, vine bridges, levers, the statue plate and the stone mouths. */
  drawWorks(ctx, camY, vh) {
    const sim = this.sim, m = this.m, t = this.t, live = sim.m;
    for (const g of m.gates) {
      const x = g.c * TILE, y = g.r * TILE;
      if (y < camY - TILE || y > camY + vh + TILE) continue;
      const k = tileAt(live, g.c, g.r);
      if (g.kind === 'b') {                                                        // a vine bridge: planks on ropes, or rolled up
        const a = g.anim = (g.anim ?? 0) + ((k === LEDGE ? 1 : 0) - (g.anim ?? 0)) * 0.25;
        if (a > 0.05) {
          ctx.save(); ctx.globalAlpha = a;
          ctx.strokeStyle = '#4d7c0f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.quadraticCurveTo(x + 12, y + 5, x + TILE, y + 2); ctx.stroke();
          ctx.fillStyle = '#8b6b3e'; ctx.fillRect(x + 2, y + 2, TILE - 4, 6); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x + 2, y + 7, TILE - 4, 2);
          ctx.fillStyle = '#65a30d'; ctx.beginPath(); ctx.ellipse(x + 6 + (g.c % 3) * 4, y + 2, 3, 1.5, 0.4, 0, TAU); ctx.fill();
          ctx.restore();
        } else { ctx.strokeStyle = 'rgba(101,163,13,.35)'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x + TILE, y + 4); ctx.stroke(); ctx.setLineDash([]); }
        continue;
      }
      // a stone gate: a carved slab that slides up into the roof
      const shut = k === ROCK ? 1 : 0, a = g.anim = (g.anim ?? shut) + (shut - (g.anim ?? shut)) * 0.18;
      if (a < 0.03) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + 3, y, TILE - 6, 3); continue; }
      const h = TILE * a;
      ctx.fillStyle = g.kind === 'h' ? '#55707a' : g.kind === 'g' ? '#6a5d44' : '#5e5a48'; ctx.fillRect(x + 2, y, TILE - 4, h);
      ctx.fillStyle = 'rgba(255,255,240,.08)'; ctx.fillRect(x + 2, y, 3, h);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x + TILE - 5, y, 3, h);
      if (h > TILE * 0.6) {
        ctx.strokeStyle = g.kind === 'h' ? 'rgba(186,230,253,.55)' : 'rgba(253,230,138,.4)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); if (g.kind === 'h') { ctx.moveTo(x + 12, y + 5); ctx.lineTo(x + 12, y + 19); ctx.moveTo(x + 6, y + 9); ctx.lineTo(x + 18, y + 15); ctx.moveTo(x + 18, y + 9); ctx.lineTo(x + 6, y + 15); } else { ctx.arc(x + 12, y + 12, 5, 0, TAU); } ctx.stroke();
      }
    }
    // false floors: the stone floor to look at, with a hairline crack (it shivers under his weight, then drops)
    m.falses.forEach((q, i) => {
      const f = sim.ff[i], x = q.c * TILE, y = q.r * TILE;
      if (f.gone || y < camY - TILE || y > camY + vh + TILE) return;
      const jig = f.on ? Math.sin(t * 90) * 1.2 : 0;
      ctx.save(); ctx.translate(jig, 0);
      const h = hash(q.r * 131 + q.c * 17);
      ctx.fillStyle = h < 0.33 ? '#5b5d4c' : h < 0.66 ? '#53564a' : '#606353'; ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, y + TILE - 3, TILE, 3); ctx.fillRect(x + TILE - 2, y, 2, TILE);
      ctx.fillStyle = '#3f7a3a'; ctx.fillRect(x, y, TILE, 4);
      ctx.fillStyle = '#5fa04e'; for (let k = 0; k < 4; k++) { const hh = hash(q.r * 7 + q.c * 31 + k); ctx.beginPath(); ctx.arc(x + 3 + k * 6, y + 2, 2 + hh * 2.5, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = 'rgba(20,20,14,.55)'; ctx.lineWidth = 1;                 // the tell: a thin crack across it
      ctx.beginPath(); ctx.moveTo(x + 2, y + 8 + h * 4); ctx.lineTo(x + 9, y + 11); ctx.lineTo(x + 14, y + 7 + h * 6); ctx.lineTo(x + 22, y + 12); ctx.stroke();
      ctx.restore();
    });
    // crumbling steps: pale cracked slabs; they shake once stood on, fall, and grow back
    m.crumbs.forEach((q, i) => {
      const f = sim.cr[i], x = q.c * TILE, y = q.r * TILE;
      if (y < camY - TILE || y > camY + vh + TILE) return;
      if (f.gone) {
        const back = 1 - clamp(f.back / CRUMBLE_BACK, 0, 1);
        ctx.strokeStyle = `rgba(168,160,122,${(0.2 + 0.4 * back).toFixed(3)})`; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
        ctx.strokeRect(x + 1.5, y + 0.5, TILE - 3, 7); ctx.setLineDash([]);
        return;
      }
      const go = f.t > 0 ? f.t / CRUMBLE_T : 0, jig = go ? Math.sin(t * 70 + q.c) * (0.6 + 1.8 * go) : 0;
      ctx.save(); ctx.translate(jig, go * 1.5);
      ctx.fillStyle = '#a8a07a'; ctx.fillRect(x + 1, y, TILE - 2, 8);
      ctx.fillStyle = '#c2b98f'; ctx.fillRect(x + 1, y, TILE - 2, 2);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x + 1, y + 8, TILE - 2, 2);
      ctx.strokeStyle = `rgba(60,52,30,${(0.5 + 0.5 * go).toFixed(3)})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + 7, y); ctx.lineTo(x + 10, y + 4); ctx.lineTo(x + 8, y + 8); ctx.moveTo(x + 17, y); ctx.lineTo(x + 15, y + 5); ctx.stroke();
      if (go > 0.4 && Math.random() < 0.3) this.parts.push({ x: x + Math.random() * TILE, y: y + 9, vx: 0, vy: 20, life: 0.4, max: 0.4, size: 1.2, color: '#a8a07a', grav: 500, drag: 0 });
      ctx.restore();
    });
    for (const q of m.levers) {
      if (q.y < camY - 40 || q.y > camY + vh + 40) continue;
      const a = this.leverA = (this.leverA ?? 0) + ((sim.lever ? 1 : -1) * 0.7 - (this.leverA ?? 0)) * 0.3;
      ctx.fillStyle = '#4b4f40'; roundRect(ctx, q.x - 10, q.y - 8, 20, 8, 3); ctx.fill();
      ctx.save(); ctx.translate(q.x, q.y - 6); ctx.rotate(a);
      ctx.strokeStyle = '#7c5a32'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -22); ctx.stroke();
      ctx.fillStyle = sim.lever ? '#34d399' : '#fbbf24'; ctx.beginPath(); ctx.arc(0, -24, 4.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
    for (const q of m.holds) {
      if (q.y < camY - 40 || q.y > camY + vh + 40) continue;
      const held = sim.statues.some((st) => onHold(q, st.x, st.y));
      ctx.fillStyle = held ? '#7dd3fc' : '#6b8a94'; ctx.fillRect(q.x - 13, q.y - (held ? 2 : 4), 26, held ? 2 : 4);
      if (!held && canFreeze(this.level)) {                                         // a frosty outline: stand here and freeze
        ctx.strokeStyle = `rgba(186,230,253,${(0.35 + 0.25 * Math.sin(t * 3)).toFixed(3)})`; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
        roundRect(ctx, q.x - 9, q.y - 44, 18, 40, 7); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    for (const q of m.mouths) {                                                     // a carved jaguar mouth in the wall
      if (q.y < camY - 40 || q.y > camY + vh + 40) continue;
      const fx = q.x - q.dir * 8;
      ctx.fillStyle = '#4a4c3e'; ctx.beginPath(); ctx.arc(fx, q.y - 2, 15, 0, TAU); ctx.fill();
      ctx.fillStyle = '#14140f'; ctx.beginPath(); ctx.ellipse(fx + q.dir * 3, q.y + 2, 9, 7, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#d6d3c4'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(fx + q.dir * 3 + i * 5 - 2, q.y - 5); ctx.lineTo(fx + q.dir * 3 + i * 5, q.y - 1); ctx.lineTo(fx + q.dir * 3 + i * 5 + 2, q.y - 5); ctx.fill(); }
      ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(fx - q.dir * 4, q.y - 11, 2, 0, TAU); ctx.fill();
    }
  }
  /** An ice statue of the Iceman: his pose, frozen clear, cracking as it melts. */
  drawStatue(ctx, q) {
    const life = clamp(q.t / ICE_T, 0, 1);
    ctx.save(); ctx.globalAlpha = 0.55 + 0.35 * life;
    const ice = { ...PAL.ice, body: '#d7f0fc', light: '#f0faff', shade: '#a5d8f3', back: '#bfe6f9', head: '#bfe6f9', headTop: '#e0f4fd', headLo: '#9ccfea', headLo2: '#a5d8f3' };
    drawIceman(ctx, { x: q.x, y: q.y, k: q.k, stage: 3, face: q.face, mode: 'idle', phase: 0, t: 0, slash: null, hurt: 0, heat: 0, land: 0 }, ice, null);
    ctx.restore();
    ctx.strokeStyle = `rgba(240,249,255,${(0.6 * (1 - life)).toFixed(3)})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(q.x - 6, q.y - q.h * 0.8); ctx.lineTo(q.x + 2, q.y - q.h * 0.55); ctx.lineTo(q.x - 3, q.y - q.h * 0.3); ctx.stroke();
    if (life < 0.3 && Math.random() < 0.15) this.drops(q.x, q.y - q.h * 0.5, 1);
  }
  /** A rolling stone. */
  drawStone(ctx, st) {
    ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(st.a);
    const g = ctx.createRadialGradient(-3, -4, 2, 0, 0, STONE_R);
    g.addColorStop(0, '#9c9a86'); g.addColorStop(1, '#55553f');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, STONE_R, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(30,30,20,.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-STONE_R * 0.6, 0); ctx.lineTo(STONE_R * 0.6, 0); ctx.moveTo(0, -STONE_R * 0.6); ctx.lineTo(0, STONE_R * 0.6); ctx.stroke();
    ctx.fillStyle = '#3f7a3a'; ctx.beginPath(); ctx.arc(STONE_R * 0.4, -STONE_R * 0.5, 3, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /** A stone guardian: a jaguar warrior carved from the temple's stone, eyes glowing green (dim while it reels). */
  drawGuard(ctx, q) {
    const stun = q.stun > 0, step = stun ? 0 : Math.sin(this.t * 9 + q.x0) , d = q.dir, x = q.x, y = q.y, H = GUARD_H, hw = GUARD_HW;
    ctx.save(); ctx.translate(x + (stun ? Math.sin(this.t * 60) * 1.2 : 0), y);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, -1, hw + 4, 3, 0, 0, TAU); ctx.fill();
    // legs (a stiff stone stride)
    ctx.fillStyle = '#4f5243';
    ctx.fillRect(-hw + 2 + step * 2, -12, 7, 12); ctx.fillRect(hw - 9 - step * 2, -12, 7, 12);
    // body: a carved block with a jade band
    const g = ctx.createLinearGradient(-hw, -H, hw, 0); g.addColorStop(0, '#7d806b'); g.addColorStop(1, '#55584a');
    ctx.fillStyle = g; roundRect(ctx, -hw - 1, -H + 8, hw * 2 + 2, H - 18, 4); ctx.fill();
    ctx.fillStyle = '#2f6b4f'; ctx.fillRect(-hw - 1, -H + 18, hw * 2 + 2, 3);
    ctx.strokeStyle = 'rgba(30,30,22,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-4, -H + 22); ctx.lineTo(-1, -H + 26); ctx.lineTo(-5, -14); ctx.stroke();
    // the jaguar head: ears, a muzzle facing where it walks
    ctx.fillStyle = '#6e715d'; roundRect(ctx, -hw + 1 + d * 2, -H, hw * 2 - 2, 12, 4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-hw + 3, -H + 1); ctx.lineTo(-hw + 6, -H - 5); ctx.lineTo(-hw + 9, -H + 1); ctx.moveTo(hw - 9, -H + 1); ctx.lineTo(hw - 6, -H - 5); ctx.lineTo(hw - 3, -H + 1); ctx.fill();
    ctx.fillStyle = '#5a5d4b'; roundRect(ctx, d > 0 ? hw - 4 : -hw - 3, -H + 4, 7, 7, 2); ctx.fill();
    // eyes
    const glow = stun ? 0.25 : 0.75 + 0.25 * Math.sin(this.t * 5 + q.x0);
    ctx.fillStyle = `rgba(52,211,153,${glow.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(d * 2 - 3 + d * 2, -H + 5, 1.8, 0, TAU); ctx.arc(d * 2 + 3 + d * 2, -H + 5, 1.8, 0, TAU); ctx.fill();
    if (!stun && Math.random() < 0.04) this.parts.push({ x: x + d * 4, y: y - H + 5, vx: d * 10, vy: -8, life: 0.4, max: 0.4, size: 1, color: '#6ee7b7', grav: 0, drag: 1 });
    ctx.restore();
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
    if (m.heart) { this.drawAltar(ctx, x, y, open, t); return; }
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

  /** The secret level's altar: a stepped stone plinth, the Emerald Jewel on it (sealed under a green glow
   *  until the glyphs are stood on, then rising free), the glyphs carved in its face. */
  drawAltar(ctx, x, y, open, t) {
    const m = this.m, sim = this.sim;
    ctx.fillStyle = '#4b5243'; ctx.strokeStyle = '#1a1f16'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.lineTo(x - 20, y - 10); ctx.lineTo(x + 20, y - 10); ctx.lineTo(x + 26, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5b6450'; ctx.fillRect(x - 14, y - 30, 28, 20); ctx.strokeRect(x - 14, y - 30, 28, 20);
    ctx.fillStyle = '#6b7560'; ctx.fillRect(x - 20, y - 36, 40, 6); ctx.strokeRect(x - 20, y - 36, 40, 6);
    ctx.fillStyle = 'rgba(52,211,153,.5)'; ctx.fillRect(x - 10, y - 22, 20, 2);
    if (!this.finale) {
      const bob = open ? Math.sin(t * 2) * 3 : 0, cy = open ? y - 66 + bob : y - 52;
      ctx.globalAlpha = open ? 0.8 + Math.sin(t * 3) * 0.15 : 0.45;
      ctx.drawImage(this.s.glowSprite('rgba(110,231,183,0.9)'), x - 50, cy - 50, 100, 100); ctx.globalAlpha = 1;
      drawZoneJewel(ctx, x, cy, open ? 34 : 28, ZONE);
      if (!open) {                                                       // sealed: a cage of green light
        ctx.strokeStyle = `rgba(110,231,183,${(0.45 + 0.2 * Math.sin(t * 4)).toFixed(3)})`; ctx.lineWidth = 1.5;
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x + i * 10, y - 36); ctx.lineTo(x + i * 6, y - 72); ctx.stroke(); }
      }
    }
    const n = m.order.length, gap = 12;
    m.order.forEach((id, i) => this.glyph(ctx, id, x - ((n - 1) * gap) / 2 + i * gap, y - 20, 3.6, i < sim.pressed.length ? '#34d399' : '#d6d3b4'));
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
    ctx.fillText(sim.doorOpen ? 'OPEN ✓' : m.heart ? 'ALTAR' : 'DOOR', gx0 + 9, y + 51);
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
      : L === 5 ? ['Three glyphs, in the order carved over the door.', 'A wrong glyph resets the plates (and steams you).']
      : L === 6 ? [touch ? 'Stand on the statue plate and press FREEZE:' : 'Stand on the statue plate and press F (or L):', `your ice statue holds the gate open for ${ICE_T} s (it costs some ice).`]
      : L === 7 ? ['SLASH a lever: gates swing, vine bridges drop.', 'What opens one way may shut another.']
      : L === 8 ? ['Stones roll out of the jaguar mouths: jump them.', 'An ice statue in the way stops a stone dead.']
      : L === 9 ? ['The lever drops the bridge but shuts the gallery.', 'Get what you need first, then slash.']
      : L === 10 ? ['Everything at once: plan your way up.', 'Cool off in the springs before you freeze.']
      : L === 11 ? ['Stone guardians walk their beat: jump over one,', 'or SLASH it and it turns away for a moment.']
      : L === 12 ? ['A hairline crack gives a false floor away.', 'Jump over it: it drops the moment you land.']
      : L === 13 ? ['Cracked steps hold you for a moment, then fall.', 'Keep moving: they grow back.']
      : L === 14 ? ['A spring\'s cold water runs out: use it well.', 'Guardians, darts and crumbling steps together.']
      : L === 15 ? ['The Emerald Gate: everything the temple knows.', 'A false floor can be a shortcut down, too.']
      : ['You never lost a life. The Emerald Jewel waits at the top.', 'Freeze on the statue plate to hold the last gate.'];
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
      ctx.fillStyle = '#e2efe6'; ctx.font = `800 ${C.freeze ? 9 : 11}px system-ui, sans-serif`; ctx.fillText('SLASH', b.x, b.y + b.r * 0.55); }
    if (C.freeze) { const b = C.freeze, ok = this.sim.p.hp > FREEZE_COST + 1; button(b, on.freeze, ok ? 'rgba(125,211,252,.8)' : 'rgba(120,120,120,.5)');
      ctx.strokeStyle = ok ? '#bae6fd' : '#6b7280'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(b.x - Math.cos(a) * b.r * 0.4, b.y - 5 - Math.sin(a) * b.r * 0.4); ctx.lineTo(b.x + Math.cos(a) * b.r * 0.4, b.y - 5 + Math.sin(a) * b.r * 0.4); ctx.stroke(); }
      ctx.fillStyle = '#e2efe6'; ctx.font = '800 9px system-ui, sans-serif'; ctx.fillText('FREEZE', b.x, b.y + b.r * 0.55); }
    ctx.restore();
  }
}
