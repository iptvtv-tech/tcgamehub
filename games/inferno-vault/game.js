// ─────────────────────────────────────────────────────────────
//  INFERNO VAULT — Zone 6 · game 6, its Legends game (the Inferno Crystal). Built in sections
//  for review (see the project brief, claude/inferno-vault-brief.md). Section 1: break in; section 2: the Freeze.
//
//  The Fire King has locked the Inferno Crystal in a vault deep inside the volcano. You are the
//  Iceman: work your way down through the vault's floors to the vault door at the bottom.
//  Heat is the enemy. The fire guards' lanterns melt you, and if one finds you it throws
//  fireballs. Hide in the shadow of the alcoves, slip past, or slash a guard from BEHIND to put
//  it out (from the front your blade bounces off its flame). Lava burns. Frost shards freeze
//  you back up a size; fire opals are the loot. Get through a level unseen for the Ghost bonus.
//
//  Section 2 (levels 6–10): the FREEZE. A blast of cold in front of him (↑ + FREEZE: above him)
//  turns a lava pool into an ice bridge for a few seconds, a fire guard into an ice statue that
//  one slash shatters, stops a flame jet and puts out a heat lamp. Each freeze costs a little ice.
//
//  Section 3 (levels 11–15): the deep vault. Cold vents freeze him back up; the ember key opens
//  the level's iron gates and hatches and unlocks the vault door; a guard that sees him rings the
//  alarm (every guard on that floor turns on him, and the vault heats up); brutes must be frozen
//  before the blade can shatter them; sentinels stand still and turn round now and then.
//
//  Section 4 (Legends): finish all 15 levels from level 1 without losing a life and the secret
//  level 16 opens, The Heart of the Vault. At its bottom the Fire King's own crown rests on an altar,
//  holding the Inferno Crystal: set the crown's three jewels in the order its settings show and the
//  crystal rises free; take it (legendFound) and the vault freezes over. It is Zone 6's Frost Crystal,
//  a new jewel for the Frost Crown.
//
//  Puzzles (6 Dec 2026, owner's choice: keep it side-on, add puzzles; fewer guards). Section 1, the
//  crown lock: every vault door is sealed with the Fire King's crown. Find the level's crown jewels
//  (ruby, sapphire, emerald), then SLASH each one's socket by the door to set it; from level 4 the
//  runes over the door give the order (out of turn, the lock flares). Ledges under the drops let him
//  climb back for a jewel he passed. Section 2, freeze-and-switch (6–10): a LEVER slashed swings its
//  gates; a PRESSURE PLATE holds its gate open while a guard (or a guard frozen on it) weighs it down.
//  Section 3, hidden routes (11–15): a CRACKED WALL breaks under the blade, a FALSE FLOOR gives way
//  under him, a FALSE WALL is only painted on; scratches on the walls (an arrow, a cross) give them
//  away, and each deep-vault level hides a crown jewel behind one.
//
//  Controls (as in Magma Escape): ← → move, ↑ or Space jump (hold for higher), X / J / click
//  slash, F / L freeze (from level 6). Phone: ◀ ▶ under the left thumb, SLASH, FREEZE and JUMP
//  under the right.
//
//  The rules live in world.js (pure, shared with check.mjs and the bots); the vault's art in
//  art.js; the Iceman's own drawing is Magma Escape's (../magma-escape/art.js).
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, clamp } from '../../assets/js/engine.js';
import { Sound } from '../../assets/js/audio.js';
import { VaultSim, TILE, STAGES, sizeIdx, SLASH_T, bodyH, OPAL_PTS, SHARD_PTS, TAKEDOWN_PTS, FREEZE_COST, FREEZE_CD, KEY_PTS, ALARM_FROM, jetState, tileAtPx, tileAt, SHADOW, ORDER_FROM, JEWEL_PTS, SET_PTS, UNSEAL_PTS, LEVER_PTS, PLATE_PTS, SECRET_PTS, TABLET_PTS } from './world.js';
import { mapFor, nameFor } from './levels.js';
import { drawIceman, drawPuddle, drawSlashArc, drawCrystal, drawShot, PAL } from '../magma-escape/art.js';
import { preloadCrystal, drawCrystal as drawZoneCrystal } from '../../assets/js/eggs.js';
import { Legends, crownHolders } from '../../assets/js/legends.js';
import { paintMap, drawBackdrop, drawLavaTiles, drawDoor, drawOpal, drawBeam, drawGuard, drawGuardSmoke, drawIce, drawJet, drawLamp, drawLampLight, drawVent, drawKey, drawGates, drawJewel, drawSocket, drawCrownLock, drawRune, JEWEL_COL, JEWEL_NAME, drawSwitchGates, drawLever, drawPlate, drawFalseWalls, drawTablet, drawCluePicto } from './art.js';

const ID = 'inferno-vault';
const SECRET = 16, ZONE = 6;                // the secret level, and the zone whose Frost Crystal it holds
const W = 480, H = 720;
const PANEL = 150;                 // touch strip inside the box when a phone's bottom band is too short
const TAU = Math.PI * 2;
const SLASH_KEYS = new Set(['KeyX', 'KeyJ', 'KeyK', 'KeyC']);
const FREEZE_KEYS = new Set(['KeyF', 'KeyL']);

// Original music: a creeping heist in a minor key with a flat second (assets/js/audio.js 'heist').
const MUSIC = { bpm: 86, style: 'heist', lead: 'triangle', arp: [0, 2, 1, 2, 0, 2, 1, 3], oct: [12, 12, 12, 12, 12, 24, 12, 12], bass: 'half' };

runGame({
  id: ID,
  width: W, height: H,
  lives: 3,
  extend: { maxH: 900, topShare: 0 },
  finalLevel: 15,
  secretLevel: SECRET,
  secretTitle: '★ THE HEART OF THE VAULT ★',
  legendBadge: 'crystal',
  legendRevealDelay: 6.5,
  legendLore: 'At the very heart of the Fire King\'s vault: fire, sealed in ice.',
  legendLine: () => 'all 16 levels · not a single life lost',
  sealedHint: 'Something still burns at the heart of the vault… perhaps for an Iceman who never melts?',
  sealedHintCheckpoint: 'Legends say the heart of the vault only opens for an Iceman who starts from level 1…',
  winTitle: 'You broke into the Inferno Vault!',
  bonusLevels: [],
  comboWindow: 2.5,
  comboStep: 3,
  maxMultiplier: 5,
  music: MUSIC,
  levelTitle: (level) => (level === SECRET ? '★ THE HEART OF THE VAULT ★' : `Level ${level} · ${nameFor(level)}`),
  levelInfo: (level) => LEVEL_INFO[level] || 'Deeper into the vault. The guards walk faster down here.',
  titleHint: 'The Fire King keeps the Inferno Crystal in a vault deep inside the volcano. Legends say only an Iceman who never melts reaches its heart…',
  create: (shell) => new InfernoVault(shell),
});

/** What's new on each level (shown under the level banner). */
const LEVEL_INFO = {
  1: 'The Fire King sealed the vault door with his crown. Jump up for the ruby, then SLASH its socket by the door.',
  2: 'The sapphire lies in the middle of a guard\'s walk. Hide in an alcove, wait for its back, then grab it.',
  3: 'The emerald is walled in on the second floor. Find the way up to it from the floor below. (And a crack up top?)',
  4: 'Two jewels, and the crown over the door hides their order. A rune tablet tells it: stand at it to read it.',
  5: 'A shaft drops straight down to the door, but the jewels are off that way. Plan your route down.',
  6: 'NEW: FREEZE (F, or the ❄ button) turns lava to ice for a while. A LEVER swings its gates. The rune tablet is across the lava.',
  7: 'A pressure plate: its hatch opens while a guard walks over it. Freeze the guard on the plate and it stays open.',
  8: 'Two levers now, and violet gates that need both just right. The hourglass lever swings back by itself: pull it, then race.',
  9: 'A lamp swings over a guard\'s plate: put the lamp out (↑ + FREEZE), freeze the guard on the plate. A secret holds the clue.',
  10: 'The Furnace: a plate, two levers (one an hourglass), fire and lamps, and the clue by the door. Plan your race.',
  11: 'Deep vault: the ember key opens the hatch; blue mist freezes you back up. A scratched arrow marks a cracked wall: slash it.',
  12: 'A scratched cross marks a false floor: stand on it and it gives way. One of the two rune tablets waits below it.',
  13: 'Not every wall is real: one only looks like stone. Brutes must be frozen before your blade can shatter them.',
  14: 'A guard on every floor. If one sees you the alarm rings, and its heat reaches even into the alcoves.',
  15: 'The Fire King\'s Door. Two levers guard the sockets and the door, and the rune tablets hide in the vault\'s secrets.',
  16: 'You never melted once. The Fire King\'s own crown holds the Inferno Crystal: find its jewels and the tablets that order them.',
};

/** Original sound effects on the shared synth (no audio files). */
const sfx = {
  play(fn) { if (!Sound.muted) try { fn(); } catch { /* audio not ready */ } },
  swish: () => sfx.play(() => { Sound.noise({ dur: 0.12, vol: 0.12, freq: 5200, to: 1400, type: 'bandpass' }); Sound.tone({ freq: 1500, to: 620, dur: 0.09, type: 'triangle', vol: 0.03 }); }),
  jump: () => sfx.play(() => { Sound.noise({ dur: 0.08, vol: 0.05, freq: 2400, to: 4200, type: 'bandpass' }); Sound.tone({ freq: 420, to: 660, dur: 0.07, type: 'sine', vol: 0.04 }); }),
  step: () => sfx.play(() => Sound.noise({ dur: 0.05, vol: 0.04, freq: 1800, to: 900, type: 'bandpass' })),
  thud: () => sfx.play(() => { Sound.noise({ dur: 0.12, vol: 0.09, freq: 700, to: 200 }); Sound.tone({ freq: 140, to: 80, dur: 0.1, type: 'sine', vol: 0.06 }); }),
  burn: () => sfx.play(() => { Sound.noise({ dur: 0.45, vol: 0.18, freq: 5000, to: 900, type: 'highpass' }); Sound.tone({ freq: 300, to: 120, dur: 0.3, type: 'sawtooth', vol: 0.05 }); }),
  hurt: () => sfx.play(() => { Sound.noise({ dur: 0.2, vol: 0.12, freq: 3000, to: 700 }); Sound.tone({ freq: 520, to: 200, dur: 0.18, type: 'square', vol: 0.04 }); }),
  crack: () => sfx.play(() => { Sound.noise({ dur: 0.14, vol: 0.12, freq: 4200, to: 1200 }); Sound.tone({ freq: 1800, to: 900, dur: 0.08, type: 'square', vol: 0.03 }); }),
  freeze: () => sfx.play(() => [0, 4, 7].forEach((n, i) => Sound.tone({ freq: Sound.note(84 + n), dur: 0.12, type: 'triangle', vol: 0.05, delay: i * 0.05 }))),
  melt: () => sfx.play(() => { Sound.noise({ dur: 0.9, vol: 0.14, freq: 4000, to: 500, type: 'highpass' }); Sound.tone({ freq: 500, to: 90, dur: 0.8, type: 'sine', vol: 0.06 }); }),
  chime: () => sfx.play(() => [0, 7, 12].forEach((n, i) => Sound.tone({ freq: Sound.note(88 + n), dur: 0.12, type: 'sine', vol: 0.05, delay: i * 0.04 }))),
  opal: () => sfx.play(() => [0, 5, 9].forEach((n, i) => Sound.tone({ freq: Sound.note(76 + n), dur: 0.1, type: 'triangle', vol: 0.06, delay: i * 0.05 }))),
  spotted: () => sfx.play(() => { Sound.tone({ freq: 880, to: 1320, dur: 0.14, type: 'square', vol: 0.05 }); Sound.tone({ freq: 1320, dur: 0.12, type: 'square', vol: 0.04, delay: 0.16 }); }),
  throw: () => sfx.play(() => { Sound.noise({ dur: 0.22, vol: 0.09, freq: 900, to: 2600, type: 'bandpass' }); Sound.tone({ freq: 180, to: 360, dur: 0.15, type: 'sawtooth', vol: 0.04 }); }),
  smash: () => sfx.play(() => { Sound.noise({ dur: 0.16, vol: 0.12, freq: 2600, to: 500 }); Sound.tone({ freq: 900, to: 300, dur: 0.1, type: 'triangle', vol: 0.04 }); }),
  splash: () => sfx.play(() => Sound.noise({ dur: 0.18, vol: 0.06, freq: 1600, to: 400 })),
  takedown: () => sfx.play(() => { Sound.noise({ dur: 0.5, vol: 0.16, freq: 5000, to: 600, type: 'highpass' }); Sound.tone({ freq: 220, to: 90, dur: 0.4, type: 'sine', vol: 0.07 }); [0, 3, 7].forEach((n, i) => Sound.tone({ freq: Sound.note(69 + n), dur: 0.12, type: 'triangle', vol: 0.05, delay: 0.12 + i * 0.06 })); }),
  parry: () => sfx.play(() => { Sound.tone({ freq: 240, to: 160, dur: 0.12, type: 'square', vol: 0.06 }); Sound.noise({ dur: 0.18, vol: 0.12, freq: 3200, to: 900, type: 'highpass' }); }),
  sizzle: () => sfx.play(() => Sound.noise({ dur: 0.16, vol: 0.04, freq: 6000, to: 2500, type: 'highpass' })),
  freeze: () => sfx.play(() => { Sound.noise({ dur: 0.35, vol: 0.12, freq: 7000, to: 2200, type: 'bandpass' }); [0, 3, 7].forEach((n, i) => Sound.tone({ freq: Sound.note(91 + n), dur: 0.16, type: 'sine', vol: 0.04, delay: i * 0.03 })); }),
  hide: () => sfx.play(() => { Sound.noise({ dur: 0.22, vol: 0.05, freq: 900, to: 260, type: 'lowpass' }); Sound.tone({ freq: 330, to: 220, dur: 0.18, type: 'sine', vol: 0.035 }); }),
  iceUp: () => sfx.play(() => { Sound.noise({ dur: 0.25, vol: 0.08, freq: 3000, to: 6000, type: 'highpass' }); Sound.tone({ freq: 1200, to: 1800, dur: 0.2, type: 'triangle', vol: 0.03 }); }),
  crumble: () => sfx.play(() => { Sound.noise({ dur: 0.6, vol: 0.16, freq: 900, to: 120 }); Sound.tone({ freq: 90, to: 45, dur: 0.5, type: 'sawtooth', vol: 0.05 }); [0, 3, 7].forEach((n, i) => Sound.tone({ freq: Sound.note(79 + n), dur: 0.14, type: 'triangle', vol: 0.035, delay: 0.25 + i * 0.07 })); }),
  floorCreak: () => sfx.play(() => { Sound.tone({ freq: 210, to: 150, dur: 0.32, type: 'sawtooth', vol: 0.035 }); Sound.noise({ dur: 0.25, vol: 0.05, freq: 600, to: 300, type: 'bandpass' }); }),
  creak: () => sfx.play(() => { Sound.noise({ dur: 0.2, vol: 0.06, freq: 2500, to: 1200 }); Sound.tone({ freq: 700, to: 500, dur: 0.15, type: 'square', vol: 0.02 }); }),
  thaw: () => sfx.play(() => Sound.noise({ dur: 0.5, vol: 0.08, freq: 5200, to: 1500, type: 'highpass' })),
  statue: () => sfx.play(() => { Sound.noise({ dur: 0.4, vol: 0.12, freq: 6000, to: 1800 }); [0, 5, 10].forEach((n, i) => Sound.tone({ freq: Sound.note(88 + n), dur: 0.14, type: 'triangle', vol: 0.05, delay: i * 0.05 })); }),
  shatter: () => sfx.play(() => { Sound.noise({ dur: 0.45, vol: 0.18, freq: 8000, to: 2000, type: 'highpass' }); [12, 7, 3, 0].forEach((n, i) => Sound.tone({ freq: Sound.note(84 + n), dur: 0.1, type: 'square', vol: 0.03, delay: i * 0.04 })); }),
  roar: () => sfx.play(() => { Sound.noise({ dur: 0.7, vol: 0.1, freq: 600, to: 1600, type: 'bandpass' }); Sound.tone({ freq: 90, to: 140, dur: 0.5, type: 'sawtooth', vol: 0.03 }); }),
  fizzle: () => sfx.play(() => Sound.noise({ dur: 0.3, vol: 0.07, freq: 4000, to: 900, type: 'highpass' })),
  cold: () => sfx.play(() => Sound.tone({ freq: 300, to: 220, dur: 0.12, type: 'square', vol: 0.04 })),
  key: () => sfx.play(() => { [0, 4, 7, 12, 16].forEach((n, i) => Sound.tone({ freq: Sound.note(76 + n), dur: 0.14, type: 'triangle', vol: 0.06, delay: i * 0.06 })); Sound.noise({ dur: 0.2, vol: 0.05, freq: 2000, to: 800, delay: 0.1 }); }),
  gates: () => sfx.play(() => { Sound.noise({ dur: 0.9, vol: 0.09, freq: 400, to: 150 }); Sound.tone({ freq: 70, to: 55, dur: 0.8, type: 'sawtooth', vol: 0.05 }); }),
  locked: () => sfx.play(() => { Sound.tone({ freq: 160, to: 120, dur: 0.12, type: 'square', vol: 0.06 }); Sound.noise({ dur: 0.1, vol: 0.06, freq: 1200, to: 500 }); }),
  chill: () => sfx.play(() => Sound.noise({ dur: 0.25, vol: 0.03, freq: 5000, to: 7000, type: 'bandpass' })),
  alarm: () => sfx.play(() => { for (let i = 0; i < 4; i++) { Sound.tone({ freq: 880, dur: 0.16, type: 'square', vol: 0.05, delay: i * 0.32 }); Sound.tone({ freq: 660, dur: 0.16, type: 'square', vol: 0.05, delay: i * 0.32 + 0.16 }); } }),
  tick: (late) => sfx.play(() => Sound.tone({ freq: late ? 1400 : 1000, dur: 0.035, type: 'square', vol: 0.025 })),
  tablet: () => sfx.play(() => [0, 3, 7, 10].forEach((n, i) => Sound.tone({ freq: Sound.note(69 + n), dur: 0.22, type: 'triangle', vol: 0.045, delay: i * 0.08 }))),
  lever: (on) => sfx.play(() => { Sound.noise({ dur: 0.12, vol: 0.08, freq: 1800, to: 600 }); Sound.tone({ freq: on ? 330 : 260, to: on ? 440 : 196, dur: 0.12, type: 'square', vol: 0.05, delay: 0.05 }); }),
  gate: (open) => sfx.play(() => { Sound.noise({ dur: 0.35, vol: 0.07, freq: open ? 300 : 600, to: open ? 900 : 200 }); Sound.tone({ freq: open ? 110 : 90, to: open ? 160 : 60, dur: 0.3, type: 'sawtooth', vol: 0.03 }); }),
  plate: (on) => sfx.play(() => Sound.tone({ freq: on ? 180 : 140, to: on ? 120 : 200, dur: 0.1, type: 'square', vol: 0.05 })),
  jewel: () => sfx.play(() => [0, 4, 7, 11, 14].forEach((n, i) => Sound.tone({ freq: Sound.note(81 + n), dur: 0.12, type: 'triangle', vol: 0.06, delay: i * 0.05 }))),
  setJewel: (n = 1) => sfx.play(() => { Sound.tone({ freq: 140, to: 90, dur: 0.12, type: 'square', vol: 0.05 }); [0, 7].forEach((k, i) => Sound.tone({ freq: Sound.note(72 + 5 * n + k), dur: 0.16, type: 'sine', vol: 0.06, delay: 0.08 + i * 0.07 })); }),
  flare: () => sfx.play(() => { Sound.noise({ dur: 0.6, vol: 0.18, freq: 900, to: 4200, type: 'bandpass' }); Sound.tone({ freq: 220, to: 110, dur: 0.4, type: 'sawtooth', vol: 0.06 }); }),
  unseal: () => sfx.play(() => { Sound.noise({ dur: 0.8, vol: 0.08, freq: 300, to: 120 }); [0, 4, 7, 12, 16].forEach((n, i) => Sound.tone({ freq: Sound.note(69 + n), dur: 0.2, type: 'triangle', vol: 0.06, delay: 0.2 + i * 0.09 })); }),
  door: () => sfx.play(() => { Sound.tone({ freq: 80, to: 50, dur: 0.6, type: 'sawtooth', vol: 0.08 }); Sound.noise({ dur: 0.6, vol: 0.1, freq: 500, to: 120 }); [0, 4, 7, 12].forEach((n, i) => Sound.tone({ freq: Sound.note(72 + n), dur: 0.18, type: 'triangle', vol: 0.06, delay: 0.45 + i * 0.08 })); }),
};

class InfernoVault {
  constructor(s) {
    this.s = s; this.t = 0;
    this.parts = [];
    this.cam = { y: 0 };
    this.press = { slash: false, freeze: false };
    this.prev = { jump: false, slash: false, freeze: false };
    this.btnOn = { left: false, right: false, jump: false, slash: false, freeze: false };
    this.zHeld = false; this.touchSeen = false;
    this.anim = { phase: 0, land: 0, hurt: 0, k: 1, dead: 0, flash: 0, walk: new Map() };
    this.ctl = {};
    this.mapCv = null;
    this.layout();
    this.listen();
    this.startLevel(1);
  }

  startLevel(level) {
    this.level = level; this.finale = null;
    if (level >= SECRET - 1) preloadCrystal(ZONE);
    this.m = mapFor(level);
    this.sim = new VaultSim(this.m, level);
    this.mapCv = null;
    this.parts = [];
    Object.assign(this.anim, { k: this.sim.p.k, dead: 0, hurt: 0, land: 0, flash: 0, walk: new Map() });
    this.hintT = level <= 14 || level === SECRET ? 10 : 0;
    this.chilling = 0;
    this.spottedOnce = false; this.onIce = false; this.flared = false;
    this.layout();
    this.snapCamera();
  }

  /** A heart lost: the level starts again, full size, every guard back on patrol. */
  onLifeLost() {
    this.sim.reset(); this.parts = []; this.flared = false;
    Object.assign(this.anim, { k: this.sim.p.k, dead: 0, hurt: 0, flash: 0 });
    this.spottedOnce = false;
    this.snapCamera();
  }
  onAction() { /* every control is read directly (keys and touch in readInput) */ }

  // ── Layout ───────────────────────────────────────────────────
  touchUI() { return this.s.coarse || this.touchSeen; }
  inBand() { return (this.s.bands?.bottom || 0) >= 150; }
  viewH() { return this.touchUI() && !this.inBand() ? H - PANEL : H; }
  layout() {
    const band = this.s.bands?.bottom || 0, inBand = band >= 150;
    const cy = inBand ? H + band * 0.5 : H - PANEL / 2;
    const frz = !!this.sim?.canFreeze;
    const r = frz ? (inBand ? 40 : 37) : (inBand ? 44 : 40);
    // left thumb: ◀ ▶; right thumb: SLASH, (FREEZE,) and JUMP (the biggest) at the edge — 30 px clear of the sides
    const lx = 30 + r, jx = W - 30 - (r + 6);
    this.ctl = {
      left: { x: lx, y: cy, r }, right: { x: lx + r * 2 + 14, y: cy, r },
      jump: { x: jx, y: cy - 4, r: r + 6 },
    };
    if (frz) {
      const fr = r - 8;
      this.ctl.freeze = { x: jx - (r + 6) - fr - 10, y: cy - r * 0.55, r: fr };
      this.ctl.slash = { x: this.ctl.freeze.x - fr - (r - 4) - 6, y: cy + 14, r: r - 4 };
    } else this.ctl.slash = { x: jx - (r + 6) * 2 - 14, y: cy + 10, r: r - 2 };
  }
  onBandsChange() { this.layout(); }

  // ── Input ────────────────────────────────────────────────────
  listen() {
    const s = this.s, playing = () => s.state === 'playing';
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if ((SLASH_KEYS.has(e.code) || FREEZE_KEYS.has(e.code) || e.code === 'KeyZ') && playing()) e.preventDefault();
      if (e.code === 'KeyZ') this.zHeld = true;
      if (e.repeat || !playing()) return;
      if (SLASH_KEYS.has(e.code)) this.press.slash = true;
      if (FREEZE_KEYS.has(e.code)) this.press.freeze = true;
    });
    addEventListener('keyup', (e) => { if (e.code === 'KeyZ') this.zHeld = false; });
    addEventListener('blur', () => { this.zHeld = false; });
    s.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' && !this.touchSeen) { this.touchSeen = true; this.layout(); }
      if (e.pointerType === 'mouse' && e.button === 0 && playing()) this.press.slash = true;
    });
  }

  /** Which buttons fingers rest on (each finger presses the button it's nearest to, with a margin). */
  buttons() {
    const on = { left: false, right: false, jump: false, slash: false, freeze: false }, C = this.ctl;
    const keys = C.freeze ? ['left', 'right', 'jump', 'slash', 'freeze'] : ['left', 'right', 'jump', 'slash'];
    for (const q of this.s.input.pointers.values()) {
      let best = null, bd = 1e9;
      for (const k of keys) { const b = C[k], d = Math.hypot(q.x - b.x, q.y - b.y); if (d < b.r + 22 && d - b.r < bd) { bd = d - b.r; best = k; } }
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
    // stepping into an alcove's shadow: a soft sound, and the hidden look starts (drawPlayer)
    const p = this.sim.p;
    if (p.hidden && !this.wasHidden && !p.dead) { this.anim.hidAt = this.t; sfx.hide(); }
    this.wasHidden = p.hidden;
    // standing on his own ice bridge (the Cold Crossing badge)
    if (!this.onIce && p.ground && this.sim.ice.length) {
      const i = Math.floor(p.y / TILE + 0.01) * this.m.C + Math.floor(p.x / TILE);
      if (this.sim.ice.some((e) => e.i === i)) { this.onIce = true; this.s.unlock('bridge'); }
    }
    this.animate(dt);
    this.stepParts(dt);
    this.updateCamera(dt);
    if (this.hintT > 0) this.hintT -= dt;
    if (this.gateSoundT > 0) this.gateSoundT = Math.max(0, this.gateSoundT - dt);
    // a timed lever over: its clock ticks, faster near the end
    const left = Math.max(0, ...this.sim.leverT);
    if (left > 0 && this.s.state === 'playing') {
      const step = left < 1.2 ? 0.25 : 0.5, k = Math.floor(left / step);
      if (k !== this.tickK) { this.tickK = k; sfx.tick(left < 1.2); }
    } else this.tickK = null;
  }
  idle(dt) {
    this.t += dt;
    this.animate(dt);
    this.stepParts(dt);
    this.updateCamera(dt);
    if (this.finale) this.stepFinale(dt);
  }

  // ── Level 16: the Inferno Crystal ────────────────────────────
  startFinale() {
    const s = this.s, d = this.m.exit;
    this.finale = { t: 0, note: 0, nextNote: 0.9, sparkT: 0, x: d.x, y: d.y };
    s.award(5000, W / 2, this.viewH() * 0.26, { color: '#ffd27a', size: 30 });
    s.fx.flash('#ffe2a8', 0.65); s.fx.shake(5, 0.4);
    sfx.statue(); sfx.key();
    this.ring(d.x, d.y - 60, '#ffd27a'); this.ring(d.x, d.y - 60, '#cfe8f5');
    const crowned = (() => { try { return Legends.hasGoldenCrown(); } catch { return false; } })();
    if (crowned) s.fx.text(W / 2, this.viewH() * 0.26 - 40, 'A NEW JEWEL FOR YOUR FROST CROWN', { color: '#cfe8f5', size: 16, life: 3 });
    s.legendFound();
  }
  stepFinale(dt) {
    const f = this.finale, p = this.sim.p;
    f.t += dt;
    // a slow, rising tune in the vault's own key, sung by the ice
    const tune = [69, 72, 76, 81, 79, 76, 77, 81, 84, 88, 86, 84, 81, 84, 88, 93];
    f.nextNote -= dt;
    if (f.nextNote <= 0 && f.note < 32) {
      const n = tune[f.note % tune.length];
      sfx.play(() => { Sound.tone({ freq: Sound.note(n), dur: 1.0, type: 'sine', vol: 0.1 }); Sound.tone({ freq: Sound.note(n - 12), dur: 0.7, type: 'triangle', vol: 0.04 }); });
      f.note++; f.nextNote = f.note % 4 === 3 ? 0.7 : 0.34;
    }
    f.sparkT -= dt;
    if (f.sparkT <= 0) {
      f.sparkT = 0.05;
      const a = Math.random() * TAU, r = 20 + Math.random() * 90, h = bodyH(p.k);
      this.parts.push({ x: p.x + Math.cos(a) * r, y: p.y - h - 40 + Math.sin(a) * r * 0.7, vx: 0, vy: -20, life: 0.9, max: 0.9, size: 1.5 + Math.random() * 2, color: Math.random() < 0.5 ? '#ffd27a' : '#cfe8f5', grav: -10, drag: 1 });
      this.capParts();
    }
  }
  /** Every Frost Crown holder's name, read once from the Hall of Legends ([] until it answers; only looks). */
  carvedNames() {
    if (this.carved === undefined) {
      this.carved = [];
      Legends.hall().then((rows) => { this.carved = crownHolders(rows, 1).map((p) => p.name); }).catch(() => { /* the ice stays smooth */ });
    }
    return this.carved;
  }
  /** A slab of ice above the altar with the Frost Crown holders' names carved in it (the Crown Room's Ice Wall). */
  drawNameWall(ctx, d) {
    const names = this.carvedNames(), w = 168, h = 38, x0 = d.x - w / 2, y0 = d.y - 144;   // just under the ceiling, clear of the crown and its crystal
    ctx.save();
    const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, 'rgba(226,244,252,0.92)'); g.addColorStop(1, 'rgba(126,188,230,0.88)');
    ctx.fillStyle = g; roundRect(ctx, x0, y0, w, h, 5); ctx.fill();
    ctx.strokeStyle = '#f2fbff'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(42,74,106,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 + 12, y0 + 13); ctx.lineTo(x0 + w - 12, y0 + 13); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const carve = (str, x, y, size) => {   // carved: a light edge below, the cut above
      ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`;
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText(str, x, y + 0.7);
      ctx.fillStyle = '#1e3a5f'; ctx.fillText(str, x, y);
    };
    carve('CROWNED IN ICE', d.x, y0 + 7.5, 6.5);
    const shown = names.length > 6 ? names.slice(0, 5) : names;
    const cells = [...shown.map((n) => n.toUpperCase()), ...(names.length > 6 ? [`+ ${names.length - 5} MORE`] : [])];
    if (!cells.length) carve('the ice is still smooth', d.x, y0 + 26, 7);
    cells.forEach((n, i) => { const col = cells.length > 3 ? i % 2 : -1, row = cells.length > 3 ? Math.floor(i / 2) : i; carve(n, col < 0 ? d.x : d.x + (col ? 40 : -40), y0 + 19 + row * 8 + (cells.length > 3 ? 0 : (3 - cells.length) * 4), 7.5); });
    ctx.restore();
  }
  /** The altar at the heart of the vault, the Fire King's crown on it and the Inferno Crystal held in the
   *  crown. Its three settings carry the runes in the order to set the jewels (left to right) and fill
   *  as they are set; while it is sealed, fire licks up round the crystal. Unsealed, the crystal rises
   *  free over the crown (until he takes it). */
  drawAltar(ctx, d, t, glow) {
    const x = d.x, y = d.y, sim = this.sim, m = this.m, free = !sim.sealed;
    ctx.save();
    ctx.fillStyle = '#2b2226'; ctx.strokeStyle = '#07050a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.lineTo(x - 18, y - 12); ctx.lineTo(x + 18, y - 12); ctx.lineTo(x + 26, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2e30'; ctx.fillRect(x - 12, y - 30, 24, 18); ctx.strokeRect(x - 12, y - 30, 24, 18);
    ctx.fillStyle = '#4a3c3a'; ctx.fillRect(x - 18, y - 36, 36, 6); ctx.strokeRect(x - 18, y - 36, 36, 6);
    ctx.fillStyle = '#ff9a3c'; ctx.fillRect(x - 8, y - 24, 16, 2);
    if (!this.finale) {
      // the crystal: held in the crown, or risen free of it
      const bob = free ? Math.sin(t * 2) * 3 : 0, cy = free ? y - 80 + bob : y - 66;
      if (glow) { ctx.globalAlpha = free ? 0.8 + Math.sin(t * 3) * 0.15 : 0.5; ctx.drawImage(glow, x - 55, cy - 55, 110, 110); ctx.globalAlpha = 1; }
      if (!free) this.drawCrownFire(ctx, x, y - 54, t);
      drawZoneCrystal(ctx, x, cy, free ? 40 : 36, ZONE);
    }
    this.drawKingsCrown(ctx, x, y - 36, t, free);
    ctx.restore();
  }
  /** The Fire King's crown, its band's bottom at (x, y): five points, three settings with their runes. */
  drawKingsCrown(ctx, x, y, t, free) {
    const sim = this.sim, m = this.m, w = 76, h = 16;
    ctx.save();
    const g = ctx.createLinearGradient(0, y - h - 14, 0, y);
    g.addColorStop(0, '#ffd27a'); g.addColorStop(0.5, '#d08a2a'); g.addColorStop(1, '#7a4410');
    ctx.fillStyle = g; ctx.strokeStyle = '#07050a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2, y - h);
    for (let i = 1; i <= 8; i++) ctx.lineTo(x - w / 2 + (w * i) / 8, i % 2 ? y - h - 14 + (i === 1 || i === 7 ? 4 : 0) : y - h);
    ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (let i = 1; i <= 7; i += 2) { ctx.fillStyle = free ? '#cfe8f5' : '#ff7a1a'; ctx.beginPath(); ctx.arc(x - w / 2 + (w * i) / 8, y - h - 12 + (i === 1 || i === 7 ? 4 : 0), 2.4, 0, TAU); ctx.fill(); }
    // the settings, in the runes' order
    m.order.forEach((id, i) => {
      const sx = x + (i - 1) * 26, sy = y - 8, j = sim.jewels.find((o) => o.id === id), rune = m.runes[id - 1];
      ctx.fillStyle = 'rgba(40,20,10,.85)'; ctx.beginPath(); ctx.arc(sx, sy, 7, 0, TAU); ctx.fill();
      if (j?.set) drawJewel(ctx, sx, sy, id, 0, null, null, 0.62);
      else if (m.cryptic) {                                // the order is on the rune tablets: the settings show only ?
        ctx.font = '900 9px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = `rgba(255,170,80,${(0.7 + 0.3 * Math.sin(t * 3 + i)).toFixed(3)})`; ctx.fillText('?', sx, sy + 0.5);
      } else drawRune(ctx, rune, sx, sy, 4.6, `rgba(255,170,80,${(0.7 + 0.3 * Math.sin(t * 3 + i)).toFixed(3)})`, 1.5);
      if (i < 2) { ctx.fillStyle = '#ffe2a8'; ctx.beginPath(); ctx.moveTo(sx + 11, sy - 3); ctx.lineTo(sx + 14, sy); ctx.lineTo(sx + 11, sy + 3); ctx.fill(); }
    });
    ctx.restore();
  }
  /** While the crown is sealed: flames lick up round the crystal it holds. */
  drawCrownFire(ctx, x, y, t) {
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const fx = x + (i - 2) * 12, fl = 14 + 8 * Math.sin(t * 9 + i * 1.7), sway = Math.sin(t * 6 + i) * 3;
      const g = ctx.createLinearGradient(0, y - fl, 0, y);
      g.addColorStop(0, 'rgba(255,220,120,0)'); g.addColorStop(0.5, 'rgba(255,150,40,.75)'); g.addColorStop(1, 'rgba(255,80,20,.9)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx - 5, y); ctx.quadraticCurveTo(fx - 4 + sway, y - fl * 0.6, fx + sway, y - fl); ctx.quadraticCurveTo(fx + 4 + sway, y - fl * 0.6, fx + 5, y); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  /** Where the crystal is held up in the finale, and how far the reveal has got (0..1). */
  finalePos() {
    const f = this.finale, p = this.sim.p, k = Math.min(1, f.t / 1.2);
    return { k, x: p.x, y: p.y - bodyH(p.k) - 34 - k * 26 };
  }
  /** The finale, behind the Iceman: the lava freezing over, outward from him, and the crystal's rays. */
  drawFinaleBack(ctx) {
    const f = this.finale, m = this.sim.m, { k, x, y } = this.finalePos();
    // the lava freezing, outward from him
    const R = f.t * 170;
    ctx.save();
    for (let r = 0; r < m.R; r++) for (let c = 0; c < m.C; c++) {
      if (m.t[r * m.C + c] !== 3) continue;
      const tx = c * TILE + TILE / 2, ty = r * TILE + TILE / 2, d = Math.hypot(tx - x, ty - y);
      if (d > R) continue;
      ctx.globalAlpha = Math.min(0.9, (R - d) / 120);
      ctx.fillStyle = '#bfe6f7'; ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
      ctx.strokeStyle = '#f2fbff'; ctx.lineWidth = 1; ctx.strokeRect(c * TILE + 1, r * TILE + 1, TILE - 2, TILE - 2);
    }
    ctx.globalAlpha = 1;
    // rays
    ctx.translate(x, y);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(TAU / 12 + Math.sin(f.t * 0.4) * 0.01);
      ctx.fillStyle = i % 2 ? `rgba(255,210,122,${(0.16 * k).toFixed(3)})` : `rgba(207,232,245,${(0.2 * k).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -220 * k); ctx.lineTo(10, -220 * k); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  /** The finale, in front: the Inferno Crystal held up over his head. */
  drawFinaleFront(ctx, glow) {
    const { k, x, y } = this.finalePos();
    if (glow) { ctx.globalAlpha = 0.9; ctx.drawImage(glow, x - 70, y - 70, 140, 140); ctx.globalAlpha = 1; }
    drawZoneCrystal(ctx, x, y, 50 + k * 22, ZONE);
  }

  scr(x, y) { return [x, y - this.cam.y]; }
  /** A tablet's clue in words: the runes' names (the rune of each jewel: on the jewel and its socket). */
  clueText(q) {
    const r = (id) => this.m.runes[id - 1].toUpperCase();
    return q.kind === 'before' ? `THE ${r(q.a)} BEFORE THE ${r(q.b)}` : q.kind === 'first' ? `THE ${r(q.a)} GOES FIRST` : `THE ${r(q.a)} GOES LAST`;
  }
  jewelGlow(id) { return ['', 'rgba(255,42,85,0.8)', 'rgba(42,123,255,0.8)', 'rgba(24,192,106,0.8)'][id]; }
  near(y) { const sy = y - this.cam.y; return sy > -100 && sy < this.viewH() + 100; }

  onEvent(e) {
    const s = this.s, L = this.level, p = this.sim.p, vh = this.viewH();
    switch (e.type) {
      case 'jump': sfx.jump(); this.puff(p.x, p.y, 6, ['#cfe8f5', '#8a8098'], 60, -30); break;
      case 'land':
        this.anim.land = 1;
        if (e.hard) { sfx.thud(); this.puff(p.x, p.y, 8, ['#8a8098', '#cfe8f5'], 80, -30); } else sfx.step();
        break;
      case 'slash': sfx.swish(); break;
      case 'smash': {
        sfx.smash();
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(e.pts * L, sx, sy - 10, { chain: true, color: '#ffb060', size: 14 });
        this.sparks(e.x, e.y, 12, '#ffb060', 150); this.steam(e.x, e.y, 5);
        break;
      }
      case 'takedown': {
        sfx.takedown(); s.fx.shake(3, 0.14); s.unlock('takedown');
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(TAKEDOWN_PTS * L, sx, sy - 20, { chain: true, color: '#cfe8f5' });
        s.fx.text(sx, sy - 44, 'PUT OUT!', { color: '#cfe8f5', size: 16, life: 1 });
        this.steam(e.x, e.y, 18); this.sparks(e.x, e.y, 10, '#ff9a3c', 120);
        break;
      }
      case 'parry': sfx.parry(); s.fx.shake(2, 0.1); this.sparks(e.x, e.y, 14, '#ffd27a', 180); break;
      case 'spotted': {
        sfx.spotted(); s.resetCombo();
        const [sx, sy] = this.scr(e.x, e.y);
        if (!this.spottedOnce) { this.spottedOnce = true; s.fx.text(clamp(sx, 90, W - 90), sy - 18, 'SEEN!', { color: '#ff5a2a', size: 18, life: 1 }); }
        break;
      }
      case 'throw': if (this.near(e.y)) sfx.throw(); break;
      case 'splash': if (this.near(e.y)) { sfx.splash(); this.sparks(e.x, e.y, 8, '#ff9a3c', 90); } break;
      case 'heat': if (Math.random() < 0.6) { sfx.sizzle(); this.steam(e.x, e.y, 2); this.drops(e.x, e.y + 6, 1); } break;
      case 'burn':
        sfx.burn(); s.fx.shake(6, 0.25); s.fx.flash('#ff7a1a', 0.16);
        this.anim.hurt = 1; this.anim.flash = 1; s.resetCombo();
        this.steam(e.x, e.y + 20, 16); this.sparks(e.x, e.y + 20, 12, '#ffb060', 160);
        break;
      case 'hurt':
        sfx.hurt(); s.fx.shake(4, 0.18);
        this.anim.hurt = 1; this.anim.flash = 1; s.resetCombo();
        this.sparks(e.x, e.y, 12, '#ffb060', 140); this.steam(e.x, e.y, 6);
        break;
      case 'stage': {
        const [sx, sy] = this.scr(p.x, p.y - 60 * p.k);
        if (e.to < e.from) {
          sfx.crack();
          s.fx.text(clamp(sx, 118, W - 118), sy, e.to === 0 ? 'TOO SMALL! FIND ICE!' : `MELTING · ${STAGES[e.to].name.toUpperCase()}`, { color: '#ffb060', size: 17, life: 1.2, rise: 26 });
          this.drops(p.x, p.y - 20, 10);
        } else {
          sfx.freeze();
          s.fx.text(clamp(sx, 100, W - 100), sy, 'FROZEN BACK UP!', { color: '#cfe8f5', size: 17, life: 1.1, rise: 26 });
          this.ring(p.x, p.y - 26, '#cfe8f5');
          if (this.chilling > 0) s.unlock('chill');
        }
        break;
      }
      case 'melt':
        sfx.melt(); this.anim.dead = 0.001;
        this.steam(p.x, p.y - 10, 24); this.drops(p.x, p.y - 20, 16);
        s.hurt();
        break;
      case 'shard': {
        sfx.chime();
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(SHARD_PTS * L, sx, sy - 16, { chain: true, color: '#cfe8f5', size: 16 });
        s.fx.burst(sx, sy, { colors: ['#cfe8f5', '#8fd3f0', '#ffffff'], count: 14, speed: 120, life: 0.5 });
        this.ring(e.x, e.y, '#8fd3f0');
        break;
      }
      case 'opal': {
        sfx.opal();
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(OPAL_PTS * L, sx, sy - 16, { chain: true, color: '#ffb060', size: 16 });
        s.fx.burst(sx, sy, { colors: ['#ffd27a', '#ff7a1a', '#ffffff'], count: 12, speed: 110, life: 0.45 });
        if (e.all) { s.unlock('opals'); s.award(150 * L, W / 2, vh * 0.3, { color: '#ffd27a', size: 22 }); s.fx.text(W / 2, vh * 0.3 - 30, 'EVERY OPAL!', { color: '#ffd27a', size: 20, life: 1.4 }); }
        break;
      }
      case 'freeze': {
        sfx.freeze(); this.anim.blast = { box: e.box, t: 0.35, up: e.up, dir: e.dir };
        const b = e.box;
        for (let i = 0; i < 26; i++) {
          const x = b[0] + Math.random() * (b[2] - b[0]), y = b[1] + Math.random() * (b[3] - b[1]);
          this.parts.push({ x, y, vx: (e.up ? 0 : e.dir * 40) + (Math.random() - 0.5) * 30, vy: e.up ? -30 - Math.random() * 40 : (Math.random() - 0.5) * 30, life: 0.4 + Math.random() * 0.4, max: 0.8, size: 1 + Math.random() * 2, color: i % 3 ? '#cfe8f5' : '#ffffff', grav: 0, drag: 2 });
        }
        this.capParts();
        break;
      }
      case 'cold': {
        sfx.cold();
        const [sx, sy] = this.scr(e.x, e.y);
        s.fx.text(clamp(sx, 110, W - 110), sy - 10, 'TOO LITTLE ICE TO FREEZE', { color: '#ffb060', size: 14, life: 1 });
        break;
      }
      case 'ice': {
        sfx.iceUp();
        for (const i of e.tiles) { const x = (i % this.m.C) * TILE + TILE / 2, y = Math.floor(i / this.m.C) * TILE; this.steam(x, y, 2); this.sparks(x, y, 3, '#cfe8f5', 70); }
        break;
      }
      case 'crack': if (this.near(Math.floor(e.i / this.m.C) * TILE)) sfx.creak(); break;
      case 'thaw': if (this.near(e.y)) { sfx.thaw(); this.steam(e.x, e.y, 3); } break;
      case 'statue': {
        sfx.statue(); s.unlock('statue');
        const [sx, sy] = this.scr(e.x, e.y);
        s.fx.text(sx, sy - 40, 'FROZEN!', { color: '#cfe8f5', size: 16, life: 1 });
        this.ring(e.x, e.y, '#cfe8f5'); this.sparks(e.x, e.y, 10, '#ffffff', 90);
        break;
      }
      case 'shatter': {
        sfx.shatter(); s.fx.shake(3, 0.14); s.unlock('shatter');
        if (e.kind === 'brute') s.unlock('brute');
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(e.pts * L, sx, sy - 20, { chain: true, color: '#cfe8f5' });
        s.fx.text(sx, sy - 44, 'SHATTERED!', { color: '#cfe8f5', size: 16, life: 1 });
        this.sparks(e.x, e.y, 24, '#cfe8f5', 220); this.sparks(e.x, e.y, 10, '#ffffff', 160); this.steam(e.x, e.y, 8);
        break;
      }
      case 'thawGuard': if (this.near(e.y)) { sfx.thaw(); this.steam(e.x, e.y, 10); } break;
      case 'jet': if (this.near(e.y) && Math.abs(e.y - p.y) < 200) sfx.roar(); break;
      case 'jetFrozen': case 'lampOut': sfx.iceUp(); this.sparks(e.x, e.y - 8, 10, '#cfe8f5', 90); this.steam(e.x, e.y - 8, 4); break;
      case 'lampOn': break;
      case 'fizz': sfx.fizzle(); this.steam(e.x, e.y, 4); break;
      case 'key': {
        sfx.key(); s.unlock('unlock');
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(KEY_PTS * L, sx, sy - 16, { color: '#ffb060', size: 18 });
        s.fx.text(clamp(sx, 150, W - 150), sy - 40, e.gates ? 'THE EMBER KEY! THE GATES OPEN' : 'THE EMBER KEY!', { color: '#ffd27a', size: 16, life: 1.4 });
        this.sparks(e.x, e.y, 16, '#ffb060', 140); this.ring(e.x, e.y, '#ffd27a');
        if (e.gates) { sfx.gates(); s.fx.shake(2, 0.3); for (const i of this.m.gates) { const x = (i % this.m.C) * TILE + 12, y = Math.floor(i / this.m.C) * TILE + 12; this.puff(x, y, 3, ['#8a8098', '#5a4a46'], 60, -20); } }
        break;
      }
      case 'locked': {
        sfx.locked();
        const [sx, sy] = this.scr(e.x, e.y - 70);
        s.fx.text(clamp(sx, 135, W - 135), sy, this.m.heart ? 'THE CROWN HOLDS IT · SET ITS JEWELS' : e.sealed ? 'SEALED · SET THE CROWN JEWELS' : 'LOCKED · FIND THE EMBER KEY', { color: '#ffb060', size: 14, life: 1.2 });
        break;
      }
      case 'lever': {
        sfx.lever(e.on);
        const [sx, sy] = this.scr(e.x, e.y);
        if (e.back) { if (this.near(e.y)) s.fx.text(clamp(sx, 110, W - 110), sy - 30, 'THE LEVER SWINGS BACK', { color: '#8fd3f0', size: 13, life: 1.1 }); break; }
        s.award(LEVER_PTS * L, sx, sy - 16, { color: e.on ? '#ffb060' : '#8fd3f0', size: 14 });
        if (e.timed && e.on) s.fx.text(clamp(sx, 90, W - 90), sy - 40, `${this.m.timer} SECONDS!`, { color: '#ffd27a', size: 16, life: 1.2 });
        this.sparks(e.x, e.y, 8, '#ffd27a', 90);
        break;
      }
      case 'tablet': {                                  // a rune tablet read: its clue in words, and kept in the HUD
        sfx.tablet();
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(TABLET_PTS * L, clamp(sx, 60, W - 60), sy - 20, { color: '#ffd27a', size: 13 });
        s.fx.text(clamp(sx, 150, W - 150), sy - 46, this.clueText(e.clue), { color: '#ffd27a', size: 15, life: 2.8, rise: 18 });
        if (e.n === e.of) s.fx.text(clamp(sx, 150, W - 150), sy - 68, 'EVERY TABLET READ', { color: '#cfe8f5', size: 12, life: 2.8, rise: 18 });
        this.sparks(e.x, e.y, 12, '#ffd27a', 80);
        break;
      }
      case 'gateOpen': case 'gateShut': {
        const x = (e.i % this.m.C) * TILE + 12, y = Math.floor(e.i / this.m.C) * TILE + 12;
        if (this.near(y) && !this.gateSoundT) { sfx.gate(e.type === 'gateOpen'); this.gateSoundT = 0.15; }
        if (e.type === 'gateShut' && this.near(y)) this.puff(x, y + 10, 2, ['#5a4a46', '#8a8098'], 40, -10);
        break;
      }
      case 'plate': if (this.near(e.y)) sfx.plate(e.on); break;
      case 'plateStatue': {
        sfx.statue(); s.unlock('deadweight');
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(PLATE_PTS * L, sx, sy - 24, { color: '#cfe8f5', size: 16 });
        s.fx.text(clamp(sx, 140, W - 140), sy - 50, 'THE STATUE HOLDS THE PLATE!', { color: '#cfe8f5', size: 14, life: 1.4 });
        break;
      }
      case 'jewel': {
        sfx.jewel();
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(JEWEL_PTS * L, sx, sy - 16, { chain: true, color: JEWEL_COL[e.id][2], size: 18 });
        s.fx.text(clamp(sx, 120, W - 120), sy - 40, `THE ${JEWEL_NAME[e.id].toUpperCase()}!  ${e.n}/${e.of}`, { color: JEWEL_COL[e.id][2], size: 16, life: 1.3 });
        this.sparks(e.x, e.y, 18, JEWEL_COL[e.id][1], 150); this.ring(e.x, e.y, JEWEL_COL[e.id][2]);
        break;
      }
      case 'set': {
        sfx.setJewel(e.n);
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(SET_PTS * L, sx, sy - 20, { chain: true, color: '#ffd27a', size: 16 });
        s.fx.text(clamp(sx, 110, W - 110), sy - 44, `SET  ${e.n}/${e.of}`, { color: '#ffd27a', size: 15, life: 1 });
        this.sparks(e.x, e.y, 14, '#ffd27a', 120); this.ring(e.x, e.y, JEWEL_COL[e.id][2]);
        break;
      }
      case 'flare': {
        sfx.flare(); s.fx.shake(5, 0.25); s.fx.flash('#ff7a1a', 0.18); this.flared = true;
        const [sx, sy] = this.scr(e.x, e.y);
        s.fx.text(clamp(sx, 150, W - 150), sy - 46, 'WRONG ORDER! READ THE RUNES', { color: '#ff9a3c', size: 15, life: 1.6 });
        this.sparks(e.x, e.y, 26, '#ff7a1a', 220); this.steam(p.x, p.y - 20, 6);
        break;
      }
      case 'needJewel': {
        sfx.locked();
        const [sx, sy] = this.scr(e.x, e.y);
        s.fx.text(clamp(sx, 120, W - 120), sy - 40, `NEEDS THE ${JEWEL_NAME[e.id].toUpperCase()}`, { color: JEWEL_COL[e.id][2], size: 14, life: 1.2 });
        break;
      }
      case 'unseal': {
        sfx.unseal(); s.fx.shake(3, 0.3); s.unlock('crownlock');
        if (this.sim.jewels.length >= 3 && !this.flared) s.unlock('runes');
        s.award(UNSEAL_PTS * L, W / 2, vh * 0.3, { color: '#ffd27a', size: 18 });
        s.fx.text(W / 2, vh * 0.3 - 28, this.m.heart ? 'THE CROWN LETS THE CRYSTAL GO' : 'THE CROWN LOCK OPENS', { color: '#ffd27a', size: 18, life: 1.6 });
        this.ring(e.x, e.y - 60, '#ffd27a'); this.sparks(e.x, e.y - (this.m.heart ? 66 : 96), 24, '#ffd27a', 160);
        if (this.m.heart) { this.steam(e.x, e.y - 60, 14); this.sparks(e.x, e.y - 66, 16, '#cfe8f5', 120); }
        break;
      }
      case 'falseWall': {                                 // walked into a wall that isn't there
        sfx.chime(); s.unlock('secret');
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(SECRET_PTS * L, clamp(sx, 70, W - 70), sy - 30, { color: '#ffd27a', size: 15 });
        s.fx.text(clamp(sx, 90, W - 90), sy - 54, 'A FALSE WALL!', { color: '#ffd27a', size: 17, life: 1.2, rise: 24 });
        for (const i of e.tiles) this.sparks((i % this.m.C) * TILE + TILE / 2, Math.floor(i / this.m.C) * TILE + TILE / 2, 4, '#ffd27a', 60);
        break;
      }
      case 'wallBreak': case 'giveWay': {                  // a hidden route opens
        sfx.crumble(); s.unlock('secret'); s.fx.shake(e.type === 'giveWay' ? 4 : 5, 0.22);
        for (const i of e.tiles) {
          const x = (i % this.m.C) * TILE + TILE / 2, y = Math.floor(i / this.m.C) * TILE + TILE / 2;
          this.puff(x, y, 7, ['#3a2a2c', '#22181c', '#5a4038'], 120, -60);
          this.steam(x, y, 1);
        }
        const [sx, sy] = this.scr(e.x, e.y);
        s.award(SECRET_PTS * L, clamp(sx, 70, W - 70), sy - 30, { color: '#ffd27a', size: 15 });
        s.fx.text(clamp(sx, 90, W - 90), sy - 54, e.type === 'giveWay' ? 'A FALSE FLOOR!' : 'A SECRET WAY!', { color: '#ffd27a', size: 17, life: 1.2, rise: 24 });
        break;
      }
      case 'creakFloor': sfx.floorCreak(); this.puff(e.x, e.y, 5, ['#3a2a2c', '#5a4038'], 50, -20); break;
      case 'chill': this.chilling = 0.4; sfx.chill(); this.drops(e.x, e.y - 30, 0); this.sparks(p.x, p.y - 20, 2, '#cfe8f5', 40); break;
      case 'alarm': {
        sfx.alarm(); s.fx.shake(4, 0.3); s.fx.flash('#ff3a1a', 0.2);
        s.fx.text(W / 2, vh * 0.22, 'ALARM!', { color: '#ff5a2a', size: 24, life: 1.6 });
        break;
      }
      case 'alarmOff': break;
      case 'exit': {
        sfx.door();
        if (sizeIdx(p) === 3) s.unlock('frozen');
        s.award(100 * L, W / 2, vh * 0.32, { color: '#ffd27a', size: 20 });
        if (e.ghost) {
          s.unlock('ghost');
          s.award(250 * L, W / 2, vh * 0.4, { color: '#cfe8f5', size: 22 });
          s.fx.text(W / 2, vh * 0.4 - 30, 'GHOST! NEVER SEEN', { color: '#cfe8f5', size: 19, life: 1.6 });
        }
        const bonus = Math.round(e.hp) * 2 * L;
        if (bonus > 0) s.award(bonus, W / 2, vh * 0.48, { color: '#cfe8f5', size: 18 });
        this.ring(p.x, p.y - 30, '#ffd27a');
        if (this.level === SECRET) this.startFinale();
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
    A.hurt = Math.max(0, A.hurt - dt * 3);
    A.flash = Math.max(0, A.flash - dt * 2.5);
    if (A.blast && (A.blast.t -= dt) <= 0) A.blast = null;
    if (this.chilling > 0) this.chilling -= dt;
    if (p.dead) A.dead += dt;
    for (const g of this.sim.guards) if (g.state === 'patrol') A.walk.set(g.id, (A.walk.get(g.id) || 0) + dt * 6);
    const st = sizeIdx(p);
    if (!p.dead && st < 3 && Math.random() < dt * (3 - st) * 1.6) this.drops(p.x + (Math.random() - 0.5) * 14 * p.k, p.y - 26 * p.k, 1);
  }

  snapCamera() { this.cam.y = this.camTarget(); }
  camTarget() {
    const p = this.sim.p, vh = this.viewH();
    // he goes down: keep him in the upper half, so the floor below is in view
    return clamp(p.y - vh * 0.42, 0, Math.max(0, this.m.h - vh));
  }
  updateCamera(dt) { this.cam.y += (this.camTarget() - this.cam.y) * (1 - Math.exp(-dt * 5)); }

  // world-space particles (cosmetic)
  puff(x, y, n, cols, sp, up) {
    for (let i = 0; i < n; i++) this.parts.push({ x, y, vx: (Math.random() - 0.5) * sp, vy: up * Math.random(), life: 0.35 + Math.random() * 0.25, max: 0.6, size: 1 + Math.random() * 1.8, color: cols[i % cols.length], grav: 60, drag: 3 });
    this.capParts();
  }
  sparks(x, y, n, col, sp = 110) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random() * 0.7); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + Math.random() * 0.25, max: 0.5, size: 0.9 + Math.random() * 1.3, color: col, grav: 260, drag: 2.5 }); }
    this.capParts();
  }
  steam(x, y, n) {
    for (let i = 0; i < n; i++) this.parts.push({ x: x + (Math.random() - 0.5) * 16, y, vx: (Math.random() - 0.5) * 30, vy: -40 - Math.random() * 60, life: 0.7 + Math.random() * 0.5, max: 1.2, size: 4 + Math.random() * 5, color: '#c8c0d0', grav: -20, drag: 1.5, puff: true });
    this.capParts();
  }
  drops(x, y, n) {
    for (let i = 0; i < n; i++) this.parts.push({ x: x + (Math.random() - 0.5) * 12, y, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 40, life: 0.6 + Math.random() * 0.3, max: 0.9, size: 1.6 + Math.random() * 1.2, color: '#8fd3f0', grav: 620, drag: 0.5, drop: true });
    this.capParts();
  }
  ring(x, y, col) { this.parts.push({ ring: true, x, y, life: 0.45, max: 0.45, color: col }); }
  capParts() { if (this.parts.length > 380) this.parts.splice(0, this.parts.length - 380); }
  stepParts(dt) {
    for (const q of this.parts) {
      q.life -= dt;
      if (q.ring) continue;
      q.vx -= q.vx * q.drag * dt; q.vy += q.grav * dt - q.vy * q.drag * dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
    }
    this.parts = this.parts.filter((q) => q.life > 0);
  }

  // ── Drawing ──────────────────────────────────────────────────
  render(ctx) {
    const s = this.s, sim = this.sim, m = this.m, vh = this.viewH(), t = this.t;
    const camY = Math.round(this.cam.y), glow = (c) => s.glowSprite(c);
    const scale = Math.min(2.5, Math.max(1, Math.round((ctx.canvas.width / W) * 4) / 4));   // device pixels per game pixel
    const mapKey = sim.secrets;                          // a secret broken open (or put back by a lost heart): repaint
    if (!this.mapCv || this.mapScale !== scale || this.mapM !== sim.m || this.mapKey !== mapKey) {
      this.mapCv = paintMap(m, scale, sim.m.t); this.mapScale = scale; this.mapM = sim.m; this.mapKey = mapKey;
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, vh); ctx.clip();
    drawBackdrop(ctx, W, vh, camY, t);
    ctx.save(); ctx.translate(0, -camY);
    // the stone, drawn once per level
    const sy0 = Math.max(0, camY), sh = Math.min(m.h - sy0, vh + 2);
    if (sh > 0) ctx.drawImage(this.mapCv, 0, sy0 * scale, m.w * scale, sh * scale, 0, sy0, m.w, sh);
    const r0 = Math.floor(camY / TILE) - 1, r1 = Math.ceil((camY + vh) / TILE) + 1;
    drawLavaTiles(ctx, sim.m, r0, r1, t, glow('rgba(255,122,26,0.85)'));
    if (sim.ice.length) drawIce(ctx, sim.m, sim.ice, t);
    if (!sim.keyGot) drawGates(ctx, m, r0, r1, t);
    if (m.levers.length || m.plates.length) {           // levers, pressure plates and their gates
      drawSwitchGates(ctx, m, sim.m.t, r0, r1, t);
      for (const q of m.levers) if (this.near(q.y)) drawLever(ctx, q, !!(sim.lever & q.bit), t, q.timed ? sim.leverT[q.id - 1] / m.timer : 0, m.levers.length > 1);
      for (const q of m.plates) if (this.near(q.y)) drawPlate(ctx, q, sim.pressed, sim.held, t);
    }
    if (m.heart) { this.drawNameWall(ctx, m.exit); this.drawAltar(ctx, m.exit, t, glow('rgba(255,150,60,0.75)')); }
    else drawDoor(ctx, m.exit, t, glow('rgba(255,150,60,0.6)'), sim.done ? 1 : 0, !sim.keyGot);
    if (m.jewels.length) {                                // the crown lock: the crown over the door, its sockets, the jewels
      if (this.near(m.exit.y) && !m.heart) drawCrownLock(ctx, m.exit, m.order.map((id) => m.runes[id - 1]), sim.setN, t, this.level >= ORDER_FROM, m.cryptic);
      for (const q of m.sockets) if (this.near(q.y)) { const j = sim.jewels.find((o) => o.id === q.id); drawSocket(ctx, q, j.set, j.held, t, glow(this.jewelGlow(q.id))); }
      for (const j of sim.jewels) if (!j.held && !j.set && this.near(j.y)) drawJewel(ctx, j.x, j.y, j.id, t, glow(this.jewelGlow(j.id)), j.rune);
    }
    if (m.tablets.length) { const tg = glow('rgba(255,210,122,0.7)'); for (const q of m.tablets) if (this.near(q.y)) drawTablet(ctx, q, m.runes, sim.read.has(q.id), t, tg); }
    const vg = glow('rgba(143,211,240,0.6)');
    for (const v of m.vents) if (this.near(v.y)) drawVent(ctx, v, t, vg);
    if (m.key && !sim.keyGot && this.near(m.key.y)) drawKey(ctx, m.key, t, glow('rgba(255,150,60,0.85)'));
    for (const l of sim.lamps) if (this.near(l.y + 80)) drawLampLight(ctx, l, sim.t);
    const jg = glow('rgba(255,110,30,0.85)');
    for (const j of sim.jets) if (this.near(j.y)) drawJet(ctx, j, jetState(j, sim.t), sim.t, jg);
    const og = glow('rgba(255,110,40,0.8)');
    for (const o of sim.opals) if (!o.got && this.near(o.y)) drawOpal(ctx, o.x, o.y, t, og);
    const cg = glow('rgba(143,211,240,0.75)');
    for (const c of sim.shards) if (!c.got && this.near(c.y)) drawCrystal(ctx, c.x, c.y, t, cg);
    // lantern beams under everything that moves
    const alarmed = sim.guards.some((g) => g.state === 'alert' || g.state === 'hunt');
    for (const g of sim.guards) if (this.near(g.y)) drawBeam(ctx, g, t, g.state === 'alert' || g.state === 'hunt');
    const gg = glow('rgba(255,122,26,0.75)');
    for (const g of sim.guards) {
      if (!this.near(g.y)) continue;
      drawGuard(ctx, g, t, gg, this.anim.walk.get(g.id) || 0);
      if (g.state === 'down') drawGuardSmoke(ctx, g, t);
    }
    const sg = glow('rgba(255,154,60,0.85)');
    for (const b of sim.shots) if (!b.dead && this.near(b.y)) drawShot(ctx, b, sg);
    const lg = glow('rgba(255,190,100,0.8)');
    for (const l of sim.lamps) if (this.near(l.y)) drawLamp(ctx, l, sim.t, lg);
    if (this.finale) this.drawFinaleBack(ctx);
    this.drawPlayer(ctx);
    drawFalseWalls(ctx, m, r0, r1, t, sim.p.dead ? null : sim.p);
    if (this.anim.blast) this.drawBlast(ctx, this.anim.blast);
    if (this.finale) this.drawFinaleFront(ctx, glow('rgba(255,220,160,0.9)'));
    this.drawParts(ctx);
    ctx.restore();
    if (sim.alarmT > 0) { ctx.fillStyle = `rgba(255,40,10,${(0.1 + 0.07 * Math.sin(t * 10)).toFixed(3)})`; ctx.fillRect(0, 0, W, vh); }
    else if (alarmed) { ctx.fillStyle = `rgba(255,60,20,${(0.05 + 0.03 * Math.sin(t * 6)).toFixed(3)})`; ctx.fillRect(0, 0, W, vh); }
    if (this.anim.flash > 0) { ctx.fillStyle = `rgba(255,90,20,${(0.22 * this.anim.flash).toFixed(3)})`; ctx.fillRect(0, 0, W, vh); }
    ctx.restore();
    this.drawHud(ctx, vh);
    if (this.hintT > 0 && s.state === 'playing') this.drawHint(ctx, vh);
    if (this.touchUI()) this.drawTouch(ctx);
  }

  drawPlayer(ctx) {
    const p = this.sim.p, A = this.anim, pal = this.s.gold ? PAL.gold : PAL.ice;
    if (p.dead) { drawPuddle(ctx, p.x, p.y, A.k, A.dead, pal); return; }
    const mode = p.ground ? (Math.abs(p.vx) > 12 ? 'run' : 'idle') : p.vy < 0 ? 'jump' : 'fall';
    const st = {
      x: p.x, y: p.y, k: A.k, stage: sizeIdx(p), face: p.face, mode, phase: A.phase, t: this.t,
      slash: p.atk ? { kind: p.atk.kind, k: p.atk.t / SLASH_T } : null,
      hurt: A.hurt, blinkOut: p.inv > 0 && p.inv < 0.85 && Math.floor(this.t * 14) % 2 === 0,
      heat: 0, land: A.land,
    };
    if (p.hidden) this.drawHiding(ctx, p);
    if (p.hidden) ctx.globalAlpha = 0.45;              // in an alcove's shadow
    drawIceman(ctx, st, pal, this.s.glowSprite('rgba(255,255,255,0.9)'));
    ctx.globalAlpha = 1;
    if (p.hidden) this.drawHiddenEye(ctx, p);
    drawSlashArc(ctx, p.x, p.y, p.face, st, A.k);
  }

  /** Hidden in an alcove (owner, 5 Dec 2026: "make it more obvious when hidden"): the alcove he
   *  stands in lights up with a cool blue rim, behind him. */
  drawHiding(ctx, p) {
    const m = this.sim.m, c = Math.floor(p.x / TILE), r = Math.floor((p.y - 8) / TILE);
    let c0 = c, c1 = c, r0 = r;
    while (tileAt(m, c0 - 1, r) === SHADOW) c0--;
    while (tileAt(m, c1 + 1, r) === SHADOW) c1++;
    while (tileAt(m, c, r0 - 1) === SHADOW) r0--;
    const x0 = c0 * TILE, y0 = r0 * TILE, w = (c1 + 1 - c0) * TILE, h = (r + 1 - r0) * TILE;
    this.anim.hideBox = { x: x0 + w / 2, top: y0 };
    const k = clamp((this.t - (this.anim.hidAt ?? -9)) / 0.25, 0, 1), pulse = 0.78 + 0.22 * Math.sin(this.t * 4);
    ctx.save();
    ctx.fillStyle = `rgba(90,160,220,${(0.16 * k).toFixed(3)})`; ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = `rgba(143,211,240,${(0.85 * k * pulse).toFixed(3)})`; ctx.lineWidth = 2;
    roundRect(ctx, x0 + 1, y0 + 1, w - 2, h - 2, 4); ctx.stroke();
    ctx.restore();
  }
  /** …and over his head a closed eye (no lantern sees him here), with HIDDEN for a moment as he steps in. */
  drawHiddenEye(ctx, p) {
    const box = this.anim.hideBox, x = box ? box.x : p.x, since = this.t - (this.anim.hidAt ?? -9), bob = Math.sin(this.t * 3) * 1.5;
    const y = Math.min(p.y - bodyH(p.k) - 14, (box ? box.top : p.y) - 14) + bob;     // above the alcove
    ctx.save();
    ctx.fillStyle = 'rgba(5,10,20,.7)'; ctx.beginPath(); ctx.arc(x, y - 2, 13, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(143,211,240,.85)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = '#cfeefc'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y - 8, 8, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();       // the closed lid
    for (const i of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(x + i * 4.5, y + 0.5 - Math.abs(i) * 1.2); ctx.lineTo(x + i * 6.5, y + 4 - Math.abs(i) * 1.2); ctx.stroke(); }   // lashes
    if (since < 1.1) {
      ctx.globalAlpha = clamp(1.6 - since * 1.45, 0, 1);
      ctx.font = '900 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#cfeefc';
      ctx.fillText('HIDDEN', x, y - 20 - since * 10);
    }
    ctx.restore();
  }

  /** The cold of a freeze, for a moment: a pale wash over the box it reached. */
  drawBlast(ctx, b) {
    const k = b.t / 0.35, [x0, y0, x1, y1] = b.box;
    ctx.save();
    const g = b.up ? ctx.createLinearGradient(0, y1, 0, y0) : ctx.createLinearGradient(b.dir > 0 ? x0 : x1, 0, b.dir > 0 ? x1 : x0, 0);
    g.addColorStop(0, `rgba(230,247,255,${(0.55 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(143,211,240,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    if (b.up) { const cx = (x0 + x1) / 2; ctx.moveTo(cx - 8, y1); ctx.lineTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(cx + 8, y1); }
    else { const sx = b.dir > 0 ? x0 : x1, ex = b.dir > 0 ? x1 : x0, my = (y0 + y1) / 2 - 6; ctx.moveTo(sx, my - 8); ctx.lineTo(ex, y0); ctx.lineTo(ex, y1); ctx.lineTo(sx, my + 8); }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  drawParts(ctx) {
    ctx.save();
    for (const q of this.parts) {
      const k = Math.max(0, q.life / q.max);
      if (q.ring) {
        ctx.globalAlpha = k; ctx.strokeStyle = q.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(q.x, q.y, 34 * (1.2 - k), 0, TAU); ctx.stroke();
        continue;
      }
      if (q.puff) { ctx.globalAlpha = k * 0.28; ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (1.6 - k), 0, TAU); ctx.fill(); continue; }
      ctx.globalAlpha = Math.min(1, k * 1.6); ctx.fillStyle = q.color;
      if (q.drop) { ctx.beginPath(); ctx.ellipse(q.x, q.y, q.size * 0.7, q.size, 0, 0, TAU); ctx.fill(); continue; }
      ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
    }
    ctx.restore();
  }

  drawHud(ctx, vh) {
    const sim = this.sim, p = sim.p, m = this.m, hurt = this.anim.hurt;
    ctx.save();
    ctx.textBaseline = 'middle';
    // size: four segments of ice, one per stage
    const x = 12, y = 10, bw = 112;
    ctx.fillStyle = 'rgba(5,5,10,.62)'; roundRect(ctx, x, y, 214, 30, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(138,128,152,.45)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.font = '800 10px system-ui, sans-serif'; ctx.fillStyle = '#8a8098'; ctx.textAlign = 'left';
    ctx.fillText('SIZE', x + 10, y + 15.5);
    for (let i = 0; i < 4; i++) {
      const sx = x + 44 + i * (bw / 4), f = clamp((p.hp - i * 25) / 25, 0, 1);
      ctx.fillStyle = '#1a1622'; roundRect(ctx, sx, y + 9, bw / 4 - 4, 12, 3); ctx.fill();
      if (f > 0) { ctx.fillStyle = hurt > 0.3 && i === Math.floor(p.hp / 25) ? '#ff9a3c' : '#cfe8f5'; roundRect(ctx, sx, y + 9, (bw / 4 - 4) * f, 12, 3); ctx.fill(); }
    }
    ctx.font = '800 11px system-ui, sans-serif'; ctx.fillStyle = p.dead ? '#ff9a3c' : sizeIdx(p) === 0 ? '#ffb060' : '#cfe8f5';
    ctx.fillText(p.dead ? 'MELTED' : STAGES[sizeIdx(p)].name.toUpperCase(), x + 44 + bw + 6, y + 15.5);
    // stealth: hidden / unseen so far / seen
    const bx = 234, bwd = W - bx - 12;
    ctx.fillStyle = 'rgba(5,5,10,.62)'; roundRect(ctx, bx, y, bwd, 30, 9); ctx.fill();
    const seenNow = sim.guards.some((g) => g.state === 'alert' || (g.state === 'hunt' && g.lost === 0));
    const [txt, col] = sim.alarmT > 0 ? [`● ALARM ${Math.ceil(sim.alarmT)}`, Math.floor(this.t * 4) % 2 ? '#ff5a2a' : '#ffd27a'] : p.hidden ? ['● HIDDEN', '#8fd3f0'] : seenNow ? ['● SEEN!', '#ff5a2a'] : sim.seen ? ['○ GHOST LOST', '#a89eba'] : ['○ UNSEEN', '#cfe8f5'];
    ctx.font = '900 11px system-ui, sans-serif'; ctx.fillStyle = col; ctx.textAlign = 'left';
    ctx.fillText(txt, bx + 10, y + 15.5);
    const got = sim.opals.filter((o) => o.got).length;
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffb060';
    ctx.fillText(`◆ ${got}/${sim.opals.length}`, bx + bwd - 10, y + 15.5);
    if (m.key) {                                          // the ember key: still to find, or found
      ctx.fillStyle = sim.keyGot ? '#ffd27a' : '#6a6478';
      ctx.fillText(sim.keyGot ? 'KEY ✓' : 'KEY', bx + bwd - 58, y + 15.5);
    }
    // the crown lock: each jewel of the level (ruby, sapphire, emerald) with its rune: dim until found,
    // bright while he carries it, ringed in gold once set
    if (sim.jewels.length) {
      const n = sim.jewels.length, cw = 30, jx = bx + bwd - (n * cw + 66) - 14;   // (clear of the way-down bar at the right edge)
      ctx.fillStyle = 'rgba(5,5,10,.62)'; roundRect(ctx, jx, y + 36, n * cw + 66, 34, 9); ctx.fill();
      ctx.font = '800 10px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = sim.sealed ? '#ffb060' : '#ffd27a';
      ctx.fillText(sim.sealed ? 'CROWN' : 'OPEN ✓', jx + 9, y + 53);
      sim.jewels.forEach((j, i) => {
        const cx = jx + 62 + i * cw + cw / 2, cy = y + 47;
        if (j.held || j.set) drawJewel(ctx, cx, cy, j.id, 0, null, null, 0.62);
        else { ctx.strokeStyle = '#4a4458'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx - 6, cy - 2); ctx.lineTo(cx - 3, cy - 6); ctx.lineTo(cx + 3, cy - 6); ctx.lineTo(cx + 6, cy - 2); ctx.lineTo(cx, cy + 6); ctx.closePath(); ctx.stroke(); }
        if (j.set) { ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, 10, 0, TAU); ctx.stroke(); }
        drawRune(ctx, j.rune, cx, cy + 14, 3.6, j.held || j.set ? JEWEL_COL[j.id][2] : '#6a6478', 1.3);
      });
      if (m.tablets.length && sim.sealed) {               // the rune tablets: how many read, and their clues (to keep in mind)
        const bw2 = n * cw + 66, read = m.tablets.filter((q) => sim.read.has(q.id));
        ctx.fillStyle = 'rgba(5,5,10,.62)'; roundRect(ctx, jx, y + 74, bw2, 24, 8); ctx.fill();
        ctx.font = '800 10px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = read.length === m.tablets.length ? '#ffd27a' : '#a89eba';
        ctx.fillText(`RUNES ${read.length}/${m.tablets.length}`, jx + 9, y + 86.5);
        read.slice(0, 3).forEach((q, i) => drawCluePicto(ctx, q.clue, m.runes, jx + 92 + i * 34, y + 86, 0.8, '#ffd27a'));
      }
    }
    // the freeze: ready, cooling down, or too little ice (keyboards; phones see it on the button)
    if (sim.canFreeze && !this.touchUI()) {
      const ready = p.frzCD <= 0 && p.hp > FREEZE_COST, cool = clamp(1 - p.frzCD / FREEZE_CD, 0, 1);
      ctx.fillStyle = 'rgba(5,5,10,.62)'; roundRect(ctx, x, y + 36, 104, 24, 8); ctx.fill();
      ctx.fillStyle = 'rgba(143,211,240,.25)'; roundRect(ctx, x, y + 36, 104 * cool, 24, 8); ctx.fill();
      ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillStyle = ready ? '#cfe8f5' : '#6a6478';
      ctx.fillText(p.hp > FREEZE_COST ? '❄ FREEZE · F' : '❄ TOO LITTLE ICE', x + 9, y + 48.5);
    }
    // the way down: the Iceman between the top of the vault and its door
    const top = 60, bot = vh - 28, X = W - 13, span = Math.max(1, m.exit.y - m.spawn.y);
    const at = (wy) => clamp(top + ((wy - m.spawn.y) / span) * (bot - top), top, bot);
    ctx.fillStyle = 'rgba(5,5,10,.55)'; roundRect(ctx, X - 5, top - 10, 10, bot - top + 20, 5); ctx.fill();
    ctx.fillStyle = '#ffb060'; ctx.beginPath(); ctx.arc(X, bot + 2, 5, 0, TAU); ctx.fill();
    const py = at(p.y);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#05050a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X, py, 5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  drawHint(ctx, vh) {
    const a = clamp(Math.min(this.hintT / 1.2, (10 - this.hintT) * 2), 0, 1);
    const touch = this.touchUI(), L = this.level;
    const lines = L === 1
      ? (touch ? ['◀ ▶ move · JUMP (hold to jump higher) · SLASH', 'Find the ruby, then SLASH its socket by the vault door.'] : ['← → move · ↑ / Space jump · X or J slash (or click)', 'Find the ruby, then SLASH its socket by the vault door.'])
      : L === 2 ? ['A lantern beam melts you, and the guard throws fire.', 'Hide in an alcove; take the sapphire behind its back.']
      : L === 3 ? ['Slash a guard from BEHIND to put it out.', 'A jewel walled in? Find a way up from the floor below.']
      : L === 4 ? ['Two jewels, in an order the crown hides:', 'stand at the rune TABLET to read it.']
      : L === 5 ? ['The shaft drops straight to the vault door,', 'but the jewels lie the long way round.']
      : L === 6 ? [touch ? 'NEW: ❄ FREEZE — face a lava pool and tap it.' : 'NEW: F (or L) to FREEZE — face a lava pool and press it.', 'A LEVER in the wall: slash it to swing its gates.']
      : L === 8 ? ['Violet gates need two levers set just right.', 'The hourglass lever swings back by itself: then race.']
      : L === 7 ? ['A guard walking over a pressure plate opens its hatch.', 'Freeze the guard ON the plate: the statue holds it open.']
      : L === 9 ? [touch ? 'Hold ▲ (JUMP) and tap ❄ to put out a lamp above you.' : 'Hold ↑ and press F to put out a lamp above you.', 'A statue on a pressure plate stays frozen.']
      : L === 10 ? ['Two levers: the hatch needs them set just right.', 'The hourglass lever swings back by itself: race!']
      : L === 11 ? ['Cracked walls break under your blade: slash them.', 'A scratched arrow on the wall points at a secret.']
      : L === 12 ? ['A cross scratched on the wall marks a FALSE FLOOR:', 'stand on it a moment and it gives way.']
      : L === 13 ? ['Some walls are only painted on: walk into them.', 'Brutes: freeze one from behind, then shatter it.']
      : L === SECRET ? ['The crown on the altar holds the Inferno Crystal.', 'Two rune tablets, both hidden, give the order.']
      : ['A guard that sees you rings the ALARM: its floor turns on you,', 'and the vault heats up, even in the alcoves. Stay unseen.'];
    ctx.save(); ctx.globalAlpha = a;
    const y = vh - 78;
    ctx.fillStyle = 'rgba(5,5,10,.72)'; roundRect(ctx, 24, y, W - 48, 54, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(207,232,245,.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e0d8ea';
    ctx.font = '700 13px system-ui, sans-serif'; ctx.fillText(lines[0], W / 2, y + 17);
    ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = '#a89eba'; ctx.fillText(lines[1], W / 2, y + 37);
    ctx.restore();
  }

  drawTouch(ctx) {
    const C = this.ctl, on = this.btnOn;
    ctx.save();
    if (!this.inBand()) {
      ctx.fillStyle = 'rgba(6,5,10,.94)'; ctx.fillRect(0, H - PANEL, W, PANEL);
      ctx.fillStyle = 'rgba(138,128,152,.5)'; ctx.fillRect(0, H - PANEL, W, 1.5);
    }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const button = (b, lit, edge) => {
      if (lit) { ctx.globalAlpha = 0.55; ctx.drawImage(this.s.glowSprite('rgba(207,232,245,0.7)'), b.x - b.r * 1.6, b.y - b.r * 1.6, b.r * 3.2, b.r * 3.2); ctx.globalAlpha = 1; }
      ctx.fillStyle = lit ? 'rgba(207,232,245,.32)' : 'rgba(21,18,28,.85)'; ctx.strokeStyle = lit ? '#ffffff' : edge; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); ctx.stroke();
    };
    for (const [k, d] of [['left', -1], ['right', 1]]) {
      const b = C[k]; button(b, on[k], 'rgba(138,128,152,.75)');
      ctx.fillStyle = on[k] ? '#ffffff' : '#c8c0d0';
      ctx.beginPath(); ctx.moveTo(b.x + d * b.r * 0.38, b.y); ctx.lineTo(b.x - d * b.r * 0.22, b.y - b.r * 0.34); ctx.lineTo(b.x - d * b.r * 0.22, b.y + b.r * 0.34); ctx.closePath(); ctx.fill();
    }
    { const b = C.jump; button(b, on.jump, 'rgba(207,232,245,.7)');
      ctx.strokeStyle = on.jump ? '#ffffff' : '#cfe8f5'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(b.x - b.r * 0.3, b.y + b.r * 0.02); ctx.lineTo(b.x, b.y - b.r * 0.3); ctx.lineTo(b.x + b.r * 0.3, b.y + b.r * 0.02); ctx.stroke();
      ctx.fillStyle = '#e0d8ea'; ctx.font = '800 11px system-ui, sans-serif'; ctx.fillText('JUMP', b.x, b.y + b.r * 0.5); }
    if (C.freeze) {
      const b = C.freeze, p = this.sim.p, ready = p.frzCD <= 0 && p.hp > FREEZE_COST;
      button(b, on.freeze, ready ? 'rgba(143,211,240,.9)' : 'rgba(138,128,152,.45)');
      if (!ready && p.hp > FREEZE_COST) {                       // cooling down: a sweep around the rim
        ctx.strokeStyle = 'rgba(143,211,240,.8)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 3, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(1 - p.frzCD / FREEZE_CD, 0, 1)); ctx.stroke();
      }
      ctx.save(); ctx.translate(b.x, b.y - 4); ctx.strokeStyle = ready ? '#e8f7ff' : '#6a6478'; ctx.lineWidth = 2.6;
      for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-b.r * 0.38, 0); ctx.lineTo(b.r * 0.38, 0); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = '#e0d8ea'; ctx.font = '800 10px system-ui, sans-serif'; ctx.fillText('FREEZE', b.x, b.y + b.r * 0.6);
    }
    { const b = C.slash; button(b, on.slash, 'rgba(207,232,245,.6)');
      ctx.save(); ctx.translate(b.x - 2, b.y - 6); ctx.rotate(-0.75); const r = b.r / 52;
      ctx.beginPath(); ctx.moveTo(-26 * r, -4 * r); ctx.lineTo(30 * r, 0); ctx.lineTo(-24 * r, 6 * r); ctx.closePath();
      ctx.fillStyle = '#f2fbff'; ctx.fill(); ctx.strokeStyle = '#05050a'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-32 * r, 1 * r); ctx.lineTo(-26 * r, -6 * r); ctx.lineTo(-20 * r, 1 * r); ctx.lineTo(-26 * r, 8 * r); ctx.closePath(); ctx.fillStyle = '#8fd3f0'; ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#e0d8ea'; ctx.font = '800 11px system-ui, sans-serif'; ctx.fillText('SLASH', b.x, b.y + b.r * 0.55); }
    ctx.restore();
  }
}
