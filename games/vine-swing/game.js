// ─────────────────────────────────────────────────────────────
//  VINE SWING — Zone 7 (Emerald Wilds), slot 37.
//
//  One button, held. The gibbon hangs on a vine and swings (pumping itself up);
//  let go to fly, hold again to catch the next vine the flight crosses. Swing
//  from vine to vine across the canopy and land on the treehouse deck. Falling
//  into the river costs a life (you start again on the last vine you held).
//  Fruit hangs on the good lines between vines.
//  THE PUMP (signature, 14 Dec 2026): tap ↑ / W (or the PUMP button on a phone) as the gibbon swings
//  through the bottom to kick the swing higher (world.js pumpKick): bigger arcs, longer flings, a
//  pump streak bonus, and a LONG THROW bonus for catching a vine past the next one. Never needed.
//  THE LOW ROAD (signature stage 2): from level 3 some gaps have a short vine on a low branch (world.js
//  lows, i = k + 0.5) with a golden mango on its line on: fly low to take it, or over it to the next vine.
//
//  Gameplay randomness comes only from s.rng (Daily Challenge). Rules and level
//  generation live in world.js, shared with check.mjs and bench.mjs.
// ─────────────────────────────────────────────────────────────
import { Scenery } from './scenery.js';
import { runGame, progressBar, clamp } from '../../assets/js/engine.js';
import { drawIcemanCameo } from '../../assets/js/iceman-cameo.js';
import {
  W, H, CANOPY, RIVER, BODY, DECK_W, SNAP_T, ROUTE_FROM, THORN_FROM, SNAP_FROM, WIND_FROM, CROC_FROM, BIRD_FROM, SWAY_FROM, CROC_W, BIRD_R,
  stepSwing, swingPos, release, stepFlight, catchable, grab, hazard, swayOff, onDeck, hitTree, makeLevel,
  pumpKick, AMP, EXTRA_MAX, PUMP_WIN,
} from './world.js';

// Original music: a swaying Mixolydian loop high in the canopy (assets/js/audio.js 'canopy').
const GRIP_UP = 40;          // px from the gibbon's middle up to its hands on the rope (drawing only)
const MUSIC = { bpm: 104, style: 'canopy', lead: 'sine', kit: 'jungle', arp: [0, 2, 1, 3, 2, 1, 4, 2], oct: [12, 12, 12, 12, 12, 24, 12, 24], hook: [3, null, 4, 2, 5, null, 4, 3] };

runGame({
  id: 'vine-swing',
  width: W, height: H,
  lives: 3,
  comboWindow: 0,            // the chain breaks only on a fall (handled here)
  comboStep: 2,              // every two vines caught in a row raise the multiplier
  maxMultiplier: 5,
  bonusTime: 20,
  bonusLevels: [],             // levels 5, 10, 15 and 20 are the Monkey King's (bosses, not fruit rounds)
  music: MUSIC,

  levelInfo: (level, bonus) => bonus
    ? '★ FRUIT SWING! No river: swing as far as you can and grab all the fruit.'
    : isBoss(level) ? (level === 5 ? '👑 THE MONKEY KING! He drops coconuts in front of you: don\'t let go under one. His troop grabs the bananas you leave behind.'
      : '👑 The Monkey King is back, and throwing faster. Reach the treehouse to chase him off.')
    : level === 1 ? 'Hold to hang on. Let go to fly, then hold again to catch the next vine.'
    : level === 2 ? 'PUMP! Tap ↑ (or the PUMP button) each time you swing through the bottom to swing higher and fling further.'
    : level === ROUTE_FROM ? 'Two roads! A low vine hangs in some gaps: fly low to swing on it (a golden mango waits past it), or fly over it to the next vine.'
    : level === THORN_FROM ? 'Thorny vines! Fly past them, THEN hold on to catch the next vine.'
    : level === CROC_FROM ? 'Crocodiles! They leap at low flights: let go a little higher.'
    : level === SNAP_FROM ? 'Old dry vines snap! Get off one before it breaks.'
    : level === WIND_FROM ? 'Wind! It pushes you in the air: watch the arrow and let go earlier or later.'
    : level === BIRD_FROM ? 'Hornbills circle in the gaps. Fly over or under them: one bump and you fall.'
    : level === SWAY_FROM ? 'Some vines sway in the breeze. Catch them where they are, not where they were.'
    : 'Further apart, and higher up. Watch your timing.',

  create: (shell) => new VineSwing(shell),
});

const isBoss = (level) => level % 5 === 0;
/** The Monkey King's throws on boss level `level`: seconds between coconuts, and the wind-up. */
// (owner's play-test, 15 Dec 2026: "a little more difficult to pass": he throws more often, winds up quicker,
// and from level 10 every other coconut is a lob thrown ahead of the gibbon instead of a straight drop)
const kingPace = (level) => ({ every: 2.5 - (Math.min(20, level) / 5 - 1) * 0.18, windup: 0.7, lob: level >= 10 });

/** Vine Swing's own sounds, synthesised with Sound.tone / Sound.noise (S = the shell's sound). */
const SFX = {
  whoosh: (S, k = 1) => { S.noise({ dur: 0.32, vol: 0.06 + 0.1 * k, freq: 2600, to: 500, type: 'bandpass' }); S.noise({ dur: 0.2, vol: 0.05, freq: 4200, to: 2500, type: 'bandpass' }); },
  pump: (S, n = 1) => { S.tone({ freq: 220 + n * 40, to: 420 + n * 60, dur: 0.12, type: 'triangle', vol: 0.1, attack: 0.004 }); S.noise({ dur: 0.1, vol: 0.04, freq: 1400, to: 2600, type: 'bandpass' }); },
  kickMiss: (S) => S.tone({ freq: 180, to: 150, dur: 0.07, type: 'triangle', vol: 0.06 }),
  longThrow: (S) => { [0, 4, 7, 12].forEach((d, i) => S.tone({ freq: S.note(72 + d), dur: 0.16, type: 'square', vol: 0.05, delay: i * 0.06 })); },
  swish: (S, k = 1) => S.noise({ dur: 0.22, vol: 0.025 * k, freq: 900, to: 1800, type: 'bandpass' }),
  grab: (S) => {                                               // a hollow bamboo knock, a leafy rustle and the vine's creak
    S.tone({ freq: 520, to: 440, dur: 0.09, type: 'sine', vol: 0.2, attack: 0.001 });
    S.tone({ freq: 1560, to: 1320, dur: 0.04, type: 'sine', vol: 0.05, attack: 0.001 });
    S.noise({ dur: 0.18, vol: 0.09, freq: 3200, to: 1800, type: 'bandpass' });
    S.tone({ freq: 300, to: 240, dur: 0.18, type: 'sawtooth', vol: 0.02, delay: 0.05 });
  },
  hoot: (S, base = 0, n = 2) => {                              // a gibbon's call: rising whoops
    for (let i = 0; i < n; i++) S.tone({ freq: S.note(67 + base + i * 4), to: S.note(76 + base + i * 4), dur: 0.17, type: 'sine', vol: 0.12, delay: i * 0.18, attack: 0.03 });
  },
  banana: (S, k = 0) => {                                      // two marimba notes, higher for each one in a flight
    const b = 74 + [0, 2, 4, 7, 9, 12, 14][Math.min(6, k)];
    for (const [d, dl] of [[0, 0], [7, 0.07]]) {
      S.tone({ freq: S.note(b + d), dur: 0.22, type: 'sine', vol: 0.16, delay: dl, attack: 0.001 });
      S.tone({ freq: S.note(b + d) * 4, dur: 0.05, type: 'sine', vol: 0.04, delay: dl, attack: 0.001 });
    }
  },
  ouch: (S) => S.tone({ freq: 950, to: 380, dur: 0.24, type: 'square', vol: 0.07 }),
  splash: (S) => { S.noise({ dur: 0.55, vol: 0.3, freq: 1800, to: 300, type: 'lowpass' }); S.tone({ freq: 210, to: 70, dur: 0.25, type: 'sine', vol: 0.2 }); },
  chomp: (S) => {
    S.noise({ dur: 0.12, vol: 0.35, freq: 500, type: 'lowpass' });
    S.tone({ freq: 110, to: 55, dur: 0.18, type: 'square', vol: 0.12 });
    S.noise({ dur: 0.05, vol: 0.3, freq: 3000, type: 'highpass', delay: 0.11 });
  },
  bonk: (S) => { S.tone({ freq: 700, to: 300, dur: 0.1, type: 'triangle', vol: 0.16 }); S.tone({ freq: 1500, to: 1050, dur: 0.14, type: 'square', vol: 0.04, delay: 0.05 }); },
  nut: (S) => S.tone({ freq: 1500, to: 450, dur: 0.55, type: 'sine', vol: 0.045 }),   // a coconut's falling whistle
  snap: (S) => { S.noise({ dur: 0.08, vol: 0.35, freq: 2500, type: 'highpass' }); S.noise({ dur: 0.25, vol: 0.15, freq: 600, type: 'lowpass', delay: 0.05 }); },
  creak: (S) => { S.tone({ freq: 180, to: 140, dur: 0.35, type: 'sawtooth', vol: 0.05 }); S.tone({ freq: 230, to: 170, dur: 0.3, type: 'sawtooth', vol: 0.035, delay: 0.15 }); },
  gust: (S) => S.noise({ dur: 1.4, vol: 0.05, freq: 450, to: 1100, type: 'bandpass' }),
  tree: (S) => S.tone({ freq: 120, to: 80, dur: 0.12, type: 'sine', vol: 0.18 }),
  win: (S) => {                                                // whoops, then a marimba run up the scale and a conga flourish
    SFX.hoot(S, 0, 3);
    [0, 2, 4, 7, 9, 12, 16].forEach((d, i) => S.tone({ freq: S.note(67 + d), dur: 0.25, type: 'sine', vol: 0.13, delay: 0.5 + i * 0.07, attack: 0.001 }));
    [0, 0.09, 0.18, 0.36].forEach((dl, i) => S.tone({ freq: i === 3 ? 180 : 300, to: i === 3 ? 140 : 250, dur: 0.15, type: 'sine', vol: 0.18, delay: 1.05 + dl, attack: 0.002 }));
  },
  // the jungle around you (pan = -1 left … 1 right)
  chirp: (S, pan = 0) => { for (let i = 0; i < 3; i++) S.tone({ freq: 2600 + i * 180, to: 3300 + i * 200, dur: 0.05, type: 'sine', vol: 0.03, delay: i * 0.09, pan }); },
  whistle: (S, pan = 0) => { S.tone({ freq: 1900, to: 950, dur: 0.32, type: 'sine', vol: 0.035, pan, attack: 0.02 }); S.tone({ freq: 1250, to: 1350, dur: 0.18, type: 'sine', vol: 0.03, delay: 0.38, pan }); },
  toucan: (S, pan = 0) => { for (let i = 0; i < 4; i++) S.tone({ freq: 340, to: 300, dur: 0.06, type: 'square', vol: 0.018, delay: i * 0.11, pan }); },
  frog: (S, pan = 0) => { for (let i = 0; i < 2; i++) S.tone({ freq: 380, to: 300, dur: 0.07, type: 'sine', vol: 0.05, delay: i * 0.16, pan, attack: 0.004 }); },
  insects: (S, pan = 0) => { for (let i = 0; i < 10; i++) S.noise({ dur: 0.06, vol: 0.012, freq: 5200, type: 'bandpass', delay: i * 0.09, pan }); },
  howler: (S, pan = 0) => { S.tone({ freq: 140, to: 210, dur: 0.6, type: 'sawtooth', vol: 0.016, pan, attack: 0.15 }); S.tone({ freq: 210, to: 130, dur: 0.7, type: 'sawtooth', vol: 0.014, delay: 0.55, pan, attack: 0.05 }); },
};

class VineSwing {
  constructor(s) {
    this.s = s; this.t = 0;
    this.scenery = new Scenery();
    // background trees and leaves, drawn once per session (cosmetic → Math.random is fine)
    this.trees = Array.from({ length: 40 }, (_, i) => ({ x: i * 140 - 100 + Math.random() * 90, w: 18 + Math.random() * 26, z: 0.3 + Math.random() * 0.35, hue: 110 + Math.random() * 40 }));
    this.leaves = Array.from({ length: 75 }, () => ({ x: Math.random() * 6400 - 200, y: Math.random() * 60, r: 10 + Math.random() * 18, hue: 100 + Math.random() * 50 }));
    this.startLevel(1, false);
  }

  /** The vines as ropes (looks only): a held vine follows the swing; let go and it keeps swinging,
   *  slowing to a stop, instead of jumping back to hanging straight. */
  stepRopes(dt) {
    const R = this.ropes || (this.ropes = new Map());
    for (const v of [...this.vines, ...this.lows]) {
      let r = R.get(v);
      if (!r) R.set(v, r = { a: 0, w: 0 });
      if (this.swing && this.swing.vine === v) { r.a = this.swing.th; r.w = this.swing.om; continue; }
      for (let k = 0; k < 4; k++) {
        const h = dt / 4;
        r.w += (-1500 / v.L * Math.sin(r.a)) * h; r.w *= Math.exp(-1.6 * h); r.a += r.w * h;
      }
    }
  }

  /** Play one of Vine Swing's own sounds (muted and headless runs are handled by the shell). */
  sfx(name, ...a) { try { SFX[name](this.s.sound, ...a); } catch { /* no audio */ } }

  startLevel(level, bonus) {
    this.level = level; this.bonus = bonus;
    const L = makeLevel(level, this.s.rng, bonus);
    this.vines = L.vines; this.thorns = L.thorns; this.lows = L.lows || []; this.lowRuns = 0; this.goal = L.goal; this.fruit = L.fruit; this.grab = L.grab; this.wind = L.wind || 0;
    this.crocs = L.crocs || []; this.birds = L.birds || []; this.T0 = this.t; this.knocked = false;
    for (const c of this.crocs) { c.up = 0; c.upT = null; }
    this.boss = !bonus && isBoss(level);
    this.raid = this.boss ? { x: this.vines[0].x - 220, wait: 3, stolen: 0 } : null;
    this.king = this.boss ? { x: this.vines[0].x + 260, cd: 2.5, wind: 0, nuts: [], fled: false, n: 0, aim: null, ph: 0, vx: 0, throwT: 0, laughT: 0, sway: 0, swayV: 0 } : null;
    this.gusts = this.wind ? Array.from({ length: 22 }, () => ({ x: Math.random() * W, y: 40 + Math.random() * (H - 140), k: 0.6 + Math.random() * 0.8, leaf: Math.random() < 0.35 })) : [];
    this.snapT = 0; this.pricks = 0;
    this.best = 0;               // furthest vine reached this level
    this.deaths = 0;
    this.fly = null; this.trail = [];
    this.cam = 0; this.catchT = 0; this.releaseT = 0; this.flipT = 0; this.landed = null;
    this.hintT = level <= 2 ? 8 : 0;
    this.pumpStreak = 0; this.kickFx = 0; this.upWas = false;
    this.hang(this.vines[0]);
    this.ropes = null; this.pose = null; this.gustT = 2;
    this.sfx('hoot', bonus ? 5 : 0, 2);
  }

  /** Hang still on vine v, holding on by itself until the player first presses (a level start or after a fall). */
  hang(v) {
    this.swing = { vine: v, r: v.L, th: 0, om: 0 };
    this.fly = null; this.trail = [];
    this.ready = true;
    this.lastVine = v;
    this.snapT = 0;
    this.thornHit = null;
    this.knocked = false;
  }

  // ── The pump button (phones) and holding on ──
  pumpUI() { return this.s.coarse || this.touchSeen; }
  pumpBtn() { return { x: W - 26 - 46, y: H - 64, r: 46 }; }      // 26 px clear of the screen's edge
  onPump(x, y) { if (!this.pumpUI()) return false; const b = this.pumpBtn(); return Math.hypot(x - b.x, y - b.y) < b.r + 10; }
  /** Held on: SPACE, or any finger (or the mouse) that isn't on the PUMP button. */
  holding() {
    const i = this.s.input;
    if (this.ready || i.isDown('action')) return true;
    for (const q of i.pointers.values()) if (!this.onPump(q.x, q.y)) return true;
    return false;
  }

  onAction(a, x, y) {
    if (a === 'press' && this.s.coarse) this.touchSeen = true;
    if (a === 'press' && this.onPump(x, y)) { this.kick(); return; }
    if (a === 'action' || a === 'press') { this.ready = false; if (this.level !== 2) this.hintT = Math.min(this.hintT, 3); }
  }

  /** A pump kick: in time it swings the gibbon higher (and builds the streak); out of time it breaks it. */
  kick() {
    const o = this.swing, s = this.s;
    if (!o || this.ready) return;
    const p = swingPos(o);
    const r = pumpKick(o);
    if (r === 'again') return;
    if (r === 'good') {
      this.pumpStreak++; this.kickFx = 0.35;
      this.sfx('pump', Math.min(6, this.pumpStreak));
      s.award(5 * this.level, p.x - this.cam, p.y + 26, { color: '#fde68a' });
      if (this.pumpStreak % 3 === 0) {
        s.award(10 * this.level * this.pumpStreak, p.x - this.cam, p.y - 50, { color: '#facc15', size: 20 });
        s.fx.text(p.x - this.cam, p.y - 74, `PUMP ×${this.pumpStreak}!`, { color: '#fef08a', size: 20, life: 0.9 });
      }
      if (this.pumpStreak >= 5) s.unlock('pumper');
    } else {
      if (this.pumpStreak >= 3) s.fx.text(p.x - this.cam, p.y + 30, 'Off the beat', { color: '#fca5a5', size: 15, life: 0.7 });
      this.pumpStreak = 0; this.sfx('kickMiss');
    }
  }

  onLifeLost() {
    this.deaths++; this.pumpStreak = 0;
    this.s.resetCombo();
    for (const v of this.vines) v.broken = false;           // snapped vines grow back for the next try
    this.hang(this.lastVine);
  }

  /** The dry vine breaks: fall with it. */
  snap() {
    const s = this.s, v = this.swing.vine;
    v.broken = true;
    this.fly = release(this.swing); this.T0 = this.t;
    this.swing = null; this.snapT = 0;
    this.sfx('snap');
    s.fx.text(this.fly.x - this.cam, this.fly.y - 40, 'Snap!', { color: '#fdba74', size: 22, life: 1 });
  }

  letGo() {
    const s = this.s;
    if (this.swing.vine.snap && this.snapT > 0 && this.snapT < 0.5) s.unlock('closeshave');
    this.fly = release(this.swing); this.T0 = this.t;
    this.swing = null;
    this.releaseT = 0.3;
    // a big fling: a somersault on the way (cosmetic; the physics is the dot in the middle)
    const sp = Math.hypot(this.fly.vx, this.fly.vy);
    this.flipT = sp > 470 ? 0.6 : 0; this.flipDir = this.fly.vx >= 0 ? 1 : -1;
    this.sfx('whoosh', Math.min(1, Math.hypot(this.fly.vx, this.fly.vy) / 900)); this.nanas = 0;
  }

  caught(v) {
    const s = this.s, f = this.fly;
    if (v.thorn) return this.pricked(v);
    this.thornHit = null;
    this.swing = grab(v, f);
    this.catchT = 0.22; this.flipT = 0;
    this.fly = null; this.trail = [];
    if (v.snap) this.snapT = SNAP_T; else { this.snapT = 0; this.lastVine = v; }   // a fall puts you back on the last vine that can't snap
    this.sfx('grab');
    { const q = swingPos(this.swing); s.fx.burst(q.x - this.cam, q.y - 30, { color: '#84cc16', count: 5, speed: 60, life: 0.5 }); }   // a few leaves shaken off
    if (v.i > this.best) {
      const skipped = Math.ceil(v.i) - Math.floor(this.best) - 1;      // main vines flown past (a low vine is k + 0.5)
      if (!Number.isInteger(this.best) && Number.isInteger(v.i) && v.i === this.best + 0.5 && !this.bonus) {
        // off the low vine onto the next one: the low road taken
        const q = swingPos(this.swing);
        this.lowRuns++;
        s.award(40 * this.level, q.x - this.cam, q.y - 52, { color: '#fdba74', size: 20 });
        s.fx.text(q.x - this.cam, q.y - 78, 'LOW ROAD!', { color: '#fed7aa', size: 20, life: 0.9 });
        if (this.lowRuns >= 3) s.unlock('lowvine');
      }
      if (skipped >= 1 && !this.bonus) {
        s.unlock('skip');
        const q = swingPos(this.swing), n = skipped;
        s.award(50 * this.level * n, q.x - this.cam, q.y - 52, { color: '#fbbf24', size: 22 });
        s.fx.text(q.x - this.cam, q.y - 80, n > 1 ? `LONG THROW ×${n}!` : 'LONG THROW!', { color: '#fde047', size: 22, life: 1 });
        this.sfx('longThrow');
      }
      this.best = v.i;
      const p = swingPos(this.swing);
      s.award(20 * this.level, p.x - this.cam, p.y - 22, { chain: true, color: '#86efac' });
      s.unlock('first');
    }
  }

  /** Monkey raid: the troop runs along the canopy and takes every fruit it passes. */
  raidStep(dt) {
    const r = this.raid, s = this.s;
    if (r.wait > 0) { r.wait -= dt; return; }
    r.x += 85 * dt;
    for (const fr of this.fruit) {
      if (fr.got || fr.stolen || fr.x > r.x) continue;
      fr.stolen = true; r.stolen++;
      s.fx.text(fr.x - this.cam, fr.y - 20, 'Stolen!', { color: '#fdba74', size: 14, life: 0.7 });
    }
  }

  /** The Monkey King swings along under the canopy a little ahead of the gibbon and drops coconuts:
   *  a wind-up (his arm up, a shadow line where it will fall), then one falls straight down. A coconut
   *  only knocks a gibbon in the air; one on a vine is safe. */
  kingStep(dt) {
    const k = this.king, s = this.s, g = this.gibbonPos(), pace = kingPace(this.level);
    // the animation's own state: arm-over-arm along the canopy, a sway, the throw and a laugh (cosmetic)
    const x0 = k.x;
    k.throwT = Math.max(0, k.throwT - dt); k.laughT = Math.max(0, k.laughT - dt);
    if (k.fled) { k.x += 300 * dt; k.vx = 300; k.ph += dt * 9; return; }
    const to = Math.min(g.x + 150, this.goal.x0 - 30);
    k.x += Math.max(-260 * dt, Math.min(260 * dt, to - k.x));
    k.vx = (k.x - x0) / Math.max(dt, 1e-6);
    k.ph += dt * (2 + Math.abs(k.vx) / 26);
    k.swayV += (-k.sway * 30 - k.swayV * 4 - k.vx * 0.02) * dt; k.sway += k.swayV * dt;
    if (k.wind > 0) {
      k.wind -= dt;
      if (k.wind <= 0) {
        if (k.aim != null) {                                     // a lob: thrown ahead, to land where the gibbon is going
          const T = 0.62;
          k.nuts.push({ x: k.x, y: CANOPY + 20, vy: -120, vx: (k.aim - k.x) / T, spin: 0 });
        } else k.nuts.push({ x: k.x, y: CANOPY + 20, vy: 0, vx: 0, spin: 0 });
        if (this.level >= 20) k.nuts.push({ x: k.x + 70, y: CANOPY + 30, vy: -60, vx: 0, spin: 0 });
        k.cd = pace.every; k.throwT = 0.35; this.sfx('nut');
      }
    } else if ((k.cd -= dt) <= 0) {
      k.wind = pace.windup; k.n++;
      const f = this.fly;
      // every other throw from level 10: aimed ahead of where the gibbon is heading
      k.aim = pace.lob && k.n % 2 === 0 ? clamp(g.x + (f ? f.vx * 0.6 : 110), k.x - 220, k.x + 160) : null;
    }
    for (const n of k.nuts) { n.vy += 1400 * dt; n.y += n.vy * dt; n.x += (n.vx || 0) * dt; n.spin += dt * 9; }
    k.nuts = k.nuts.filter((n) => n.y < RIVER + 20);
    const f = this.fly;
    if (f && !this.knocked) for (const n of k.nuts) if (Math.hypot(n.x - f.x, n.y - f.y) < BODY + 12) {
      n.y = RIVER + 30;
      this.bump(f, 'Coconut!');
      break;
    }
  }

  /** Pick up any banana within reach of the gibbon at (x, y): in the air or on a vine, every level. */
  pickFruit(x, y) {
    const s = this.s;
    for (const fr of this.fruit) {
      if (fr.got || fr.stolen || Math.hypot(fr.x - x, fr.y - y) >= BODY + 18) continue;
      fr.got = true;
      if (this.raid && this.fruit.filter((q) => q.got).length >= 10) s.unlock('raid');
      s.award((fr.gold ? 75 : 25) * this.level, fr.x - this.cam, fr.y - 14, { chain: false, color: fr.gold ? '#fbbf24' : '#fde68a', size: fr.gold ? 20 : undefined });
      if (fr.gold) s.fx.text(fr.x - this.cam, fr.y - 40, 'GOLDEN MANGO!', { color: '#fde047', size: 17, life: 0.9 });
      this.sfx('banana', this.nanas = (this.nanas || 0) + 1);
      s.fx.burst(fr.x - this.cam, fr.y, { color: '#facc15', count: 8, speed: 90, life: 0.3 });
    }
  }

  /** A crocodile got you. */
  chomp(f) {
    const s = this.s;
    this.sfx('chomp'); s.fx.shake(6, 0.3);
    s.fx.burst(f.x - this.cam, f.y, { color: '#7dd3fc', count: 20, speed: 180 });
    s.fx.text(f.x - this.cam, f.y - 50, 'Chomp!', { color: '#86efac', size: 24, life: 1 });
    for (const c of this.crocs) if (Math.abs(f.x - c.x) < CROC_W * 2) c.bite = 0.6;
    this.fly = null; this.knocked = false; this.thornHit = null;
    return s.hurt();
  }

  /** Flew into a hornbill: bumped, and no grip until the river. */
  bump(f, what = 'Bonk!') {
    const s = this.s;
    this.knocked = true;
    if (this.king && !this.king.fled) this.king.laughT = 1.4;   // he finds it very funny
    f.vx = -f.vx * 0.3; f.vy = Math.min(f.vy, -80);
    this.sfx('bonk');
    s.fx.burst(f.x - this.cam, f.y, { color: '#e5e7eb', count: 16, speed: 150, life: 0.5 });
    s.fx.text(f.x - this.cam, f.y - 40, what, { color: '#fde68a', size: 22, life: 1 });
  }

  /** Caught a thorny vine: ouch, let go and fall. */
  pricked(v) {
    const s = this.s, f = this.fly;
    this.pricks++;
    this.sfx('ouch');
    s.fx.burst(f.x - this.cam, f.y, { color: '#f87171', count: 14, speed: 140 });
    s.fx.text(f.x - this.cam, f.y - 40, 'Ouch! Thorns!', { color: '#fca5a5', size: 20, life: 1 });
    f.vx *= 0.3; f.vy = Math.max(f.vy, 60);
    this.thornHit = v;
  }

  reachDeck() {
    const s = this.s, f = this.fly;
    this.fly = null; this.landed = { x: f.x, y: this.goal.y };
    s.unlock('treehouse');
    if (!this.bonus && this.fruit.length && this.fruit.every((x) => x.got)) s.unlock('basket');
    if (!this.bonus && this.level >= 3 && this.deaths === 0) s.unlock('flawless');
    if (!this.bonus && this.thorns.length >= 2 && this.pricks === 0) s.unlock('thorns');
    if (!this.bonus && this.wind < 0 && this.deaths === 0) s.unlock('headwind');
    if (this.king) {
      this.king.fled = true; this.king.nuts = [];
      s.unlock('kingbeat');
      s.award(300 * this.level, f.x - this.cam, this.goal.y - 84, { chain: false, color: '#fbbf24', size: 22 });
      s.fx.text(W / 2, 140, 'The Monkey King flees!', { color: '#fbbf24', size: 24, life: 1.6 });
    }
    s.award(150 * this.level, f.x - this.cam, this.goal.y - 30, { chain: true, color: '#fde047', size: 22 });
    if (!this.bonus && this.deaths === 0) s.award(50 * this.level, f.x - this.cam, this.goal.y - 56, { chain: false, color: '#fef08a' });
    this.sfx('win');
    s.fx.burst(f.x - this.cam, this.goal.y, { color: '#fde047', count: 36, speed: 240 });
    s.completeLevel();
  }

  update(dt) {
    const s = this.s;
    this.t += dt;
    if (this.hintT > 0) this.hintT -= dt;
    if (this.catchT > 0) this.catchT = Math.max(0, this.catchT - dt);
    if (this.releaseT > 0) this.releaseT = Math.max(0, this.releaseT - dt);
    if (this.flipT > 0) this.flipT = Math.max(0, this.flipT - dt);
    for (const c of this.crocs) if (c.bite > 0) c.bite -= dt;
    if (this.raid) this.raidStep(dt);
    if (this.king) this.kingStep(dt);
    // the jungle around you: birds, frogs, insects and far-off monkeys (looks and sounds only: Math.random)
    if ((this.ambT = (this.ambT ?? 1) - dt) <= 0) {
      this.ambT = 1.2 + Math.random() * 2.8;
      const pick = ['chirp', 'chirp', 'whistle', 'toucan', 'frog', 'insects', 'insects', 'howler'][Math.floor(Math.random() * 8)];
      this.sfx(pick, Math.random() * 1.6 - 0.8);
    }
    if (this.wind && (this.gustT -= dt) <= 0) { this.gustT = 2.5 + (this.t * 7.3 % 1.5); this.sfx('gust'); }

    if (this.swing) {
      // the vine holds itself after a start or a fall until the button is seen down (pressed now,
      // or still held from before), then letting go flies
      if (this.ready && (s.input.isDown('action') || [...s.input.pointers.values()].some((q) => !this.onPump(q.x, q.y)))) this.ready = false;
      const up = s.input.isDown('up');                       // ↑ / W: a pump kick (once per press)
      if (up && !this.upWas) this.kick();
      this.upWas = up;
      if (this.kickFx > 0) this.kickFx -= dt;
      const th0 = this.swing.th;
      stepSwing(this.swing, dt);
      if (Math.sign(th0) !== Math.sign(this.swing.th) && Math.abs(this.swing.om) > 1.5) this.sfx('swish', Math.min(1, Math.abs(this.swing.om) / 4));
      { const p = swingPos(this.swing); this.pickFruit(p.x, p.y); }   // fruit on a swing's arc counts too
      if (this.swing.vine.snap && this.snapT > 0) {
        const before = this.snapT;
        this.snapT -= dt;
        if (before > 1 && this.snapT <= 1) { this.sfx('creak'); s.fx.shake(3, 0.2); }
        if (this.snapT <= 0) return this.snap();
      }
      if (!this.holding()) this.letGo();
      return;
    }
    const f = this.fly;
    if (!f) return;
    const py = f.y;
    stepFlight(f, dt, this.wind);
    this.trail.push({ x: f.x, y: f.y }); if (this.trail.length > 18) this.trail.shift();
    this.pickFruit(f.x, f.y);
    if (!this.knocked && onDeck(this.goal, f, py)) return this.reachDeck();
    if (hitTree(this.goal, f)) this.sfx('tree');
    const hz = hazard(this, f);
    if (hz === 'croc') return this.chomp(f);
    if (hz === 'bird' && !this.knocked) this.bump(f);
    if (!this.knocked && this.holding()) { const v = catchable(this, f); if (v && v !== this.thornHit) return this.caught(v); }
    if (f.y > RIVER) {
      this.thornHit = null;
      s.fx.burst(f.x - this.cam, RIVER, { color: '#7dd3fc', count: 18, speed: 160 });
      if (this.bonus) { s.sound.play('bounce', 0.5); return this.hang(this.lastVine); }
      this.sfx('splash');
      s.fx.text(f.x - this.cam, RIVER - 60, 'Splash!', { color: '#bae6fd', size: 22, life: 1 });
      this.fly = null;
      return s.hurt();
    }
  }

  idle(dt) {
    this.t += dt;
    if (this.swing && !this.landed) stepSwing(this.swing, dt);
  }

  // ── Drawing ─────────────────────────────────────────────────
  gibbonPos() {
    if (this.swing) return swingPos(this.swing);
    if (this.fly) return { x: this.fly.x, y: this.fly.y };
    return this.landed || { x: this.vines[0].x, y: this.vines[0].y + this.vines[0].L };
  }

  render(ctx) {
    const s = this.s, g = this.gibbonPos();
    const end = this.goal.x1 + 70;
    const target = clamp(g.x - W * 0.32, -110, Math.max(0, end - W));   // a little room left of the first vine for its back swing
    const rdt = clamp(this.t - (this.lastDraw ?? this.t), 0, 0.1); this.lastDraw = this.t;
    this.cam += (target - this.cam) * (1 - Math.exp(-rdt * 9));   // the same glide at 60 or 120 frames a second
    this.stepRopes(rdt);
    const cam = this.cam;

    // the jungle behind: hills, a waterfall, far crowns, light shafts, big trunks, birds and motes
    this.scenery.back(ctx, cam, this.t, rdt);

    ctx.save();
    ctx.translate(-cam, 0);

    // river
    const ry = RIVER + 8;
    ctx.fillStyle = '#0c4a6e'; ctx.fillRect(cam, ry, W, H - ry);
    ctx.strokeStyle = 'rgba(125,211,252,.4)'; ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      for (let x = Math.floor(cam / 20) * 20; x <= cam + W + 20; x += 20) {
        const y = ry + 10 + k * 14 + Math.sin(x * 0.05 + this.t * 2 + k) * 3;
        x === Math.floor(cam / 20) * 20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // reeds on the bank
    ctx.strokeStyle = '#15803d'; ctx.lineWidth = 2;
    for (let x = Math.floor(cam / 37) * 37; x < cam + W; x += 37) {
      ctx.beginPath(); ctx.moveTo(x, ry + 4); ctx.quadraticCurveTo(x + 4, ry - 14, x + 8 + Math.sin(this.t + x) * 3, ry - 26); ctx.stroke();
    }
    this.scenery.river(ctx, cam, this.t);

    // treehouse
    this.drawTreehouse(ctx);

    // thorny vines: dark red, spiked
    for (const v of this.thorns) {
      const ex = v.x + Math.sin(this.t * 1.1 + v.x) * 3, ey = v.y + v.L;
      ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(v.x, v.y); ctx.quadraticCurveTo((v.x + ex) / 2 + 3, (v.y + ey) / 2, ex, ey); ctx.stroke();
      ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 1.5;
      for (let y = v.y + 20; y < ey - 4; y += 14) {
        const k = (y - v.y) / v.L, x = v.x + (ex - v.x) * k * k;
        ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.lineTo(x - 8, y - 4); ctx.moveTo(x + 2, y + 6); ctx.lineTo(x + 8, y + 2); ctx.stroke();
      }
    }

    // the low branches the low vines hang from
    for (const v of this.lows) {
      // a slim tree up out of the river (looks only: the gibbon flies past its trunk)
      const tx = v.x - 52, tg = ctx.createLinearGradient(tx - 8, 0, tx + 8, 0);
      tg.addColorStop(0, '#2b1d0e'); tg.addColorStop(0.5, '#4a3218'); tg.addColorStop(1, '#2b1d0e');
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.moveTo(tx - 9, RIVER + 10); ctx.lineTo(tx - 5, v.y - 30); ctx.lineTo(tx + 5, v.y - 30); ctx.lineTo(tx + 9, RIVER + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#365314'; ctx.beginPath(); ctx.ellipse(tx, v.y - 36, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3f2a14'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx, v.y - 18); ctx.quadraticCurveTo(v.x - 10, v.y + 4, v.x + 34, v.y - 6); ctx.stroke();
      ctx.fillStyle = '#4d7c0f';
      for (const [dx, dy, a] of [[-38, -18, -0.5], [-16, -6, 0.3], [26, -12, -0.2], [36, -2, 0.6]]) { ctx.beginPath(); ctx.ellipse(v.x + dx, v.y + dy, 9, 4, a, 0, Math.PI * 2); ctx.fill(); }
    }
    // vines
    for (const v of [...this.vines, ...this.lows]) {
      if (v.broken) {                                         // a snapped vine: a frayed stub
        ctx.strokeStyle = '#a16207'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(v.x, v.y); ctx.lineTo(v.x + 2, v.y + 34); ctx.stroke();
        continue;
      }
      const held = this.swing && this.swing.vine === v;
      let ex = v.x, ey = v.y + v.L;
      if (held) { const p = this.gripPoint(); ex = p.x; ey = p.y; }
      else {
        const r = this.ropes && this.ropes.get(v), a = r ? r.a : 0;
        ex = v.x + v.L * Math.sin(a) + (v.sway ? swayOff(v, this.t) : Math.sin(this.t * 1.3 + v.i) * 4);
        ey = v.y + v.L * Math.cos(a);
      }
      const mx = (v.x + ex) / 2 + (held ? 0 : Math.sin(this.t + v.i) * 5), my = (v.y + ey) / 2;
      const creak = held && v.snap && this.snapT < 1 ? Math.sin(this.t * 60) * 2 : 0;
      ctx.strokeStyle = v.snap ? (held && this.snapT < 1 ? '#ea580c' : '#a16207') : v.low ? '#15803d' : v.i <= this.best ? '#65a30d' : '#4d7c0f';
      ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(v.x, v.y); ctx.quadraticCurveTo(mx + creak, my, ex, ey); ctx.stroke();
      if (v.snap) {                                           // dry vine: cracks instead of leaves
        ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2;
        for (let k = 1; k < 5; k++) { const q = k / 5, lx = (1 - q) * (1 - q) * v.x + 2 * (1 - q) * q * mx + q * q * ex, ly = (1 - q) * (1 - q) * v.y + 2 * (1 - q) * q * my + q * q * ey; ctx.beginPath(); ctx.moveTo(lx - 4, ly - 2); ctx.lineTo(lx + 1, ly + 1); ctx.lineTo(lx + 4, ly - 3); ctx.stroke(); }
        if (!held) { ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(ex, ey, 5, 0, Math.PI * 2); ctx.fill(); }
        continue;
      }
      // leaves along it
      ctx.fillStyle = '#84cc16';
      for (let k = 1; k < 5; k++) {
        const q = k / 5, lx = (1 - q) * (1 - q) * v.x + 2 * (1 - q) * q * mx + q * q * ex, ly = (1 - q) * (1 - q) * v.y + 2 * (1 - q) * q * my + q * q * ey;
        ctx.beginPath(); ctx.ellipse(lx + (k % 2 ? 5 : -5), ly, 6, 3, k % 2 ? 0.6 : -0.6, 0, Math.PI * 2); ctx.fill();
      }
      if (!held) { ctx.fillStyle = '#a3e635'; ctx.beginPath(); ctx.arc(ex, ey, 5, 0, Math.PI * 2); ctx.fill(); }
    }

    // the canopy: a band of leaves over the branch the vines hang from
    ctx.save(); ctx.translate(cam, 0); this.scenery.canopyBand(ctx, cam); ctx.restore();

    // fruit
    for (const fr of this.fruit) {
      if (fr.got || fr.stolen) continue;
      const bob = Math.sin(this.t * 3 + fr.x) * 2;
      if (fr.gold) this.drawMango(ctx, fr.x, fr.y + bob); else this.drawFruit(ctx, fr.x, fr.y + bob);
    }
    this.scenery.life(ctx, cam, this.t);

    this.drawCrocs(ctx);
    this.drawBirds(ctx);
    if (this.raid) this.drawTroop(ctx);
    if (this.king) this.drawKing(ctx);

    // flight trail
    for (let i = 0; i < this.trail.length; i++) {
      const tr = this.trail[i];
      ctx.globalAlpha = (i / this.trail.length) * 0.35;
      ctx.fillStyle = s.gold ? '#fbbf24' : '#fef3c7';
      ctx.beginPath(); ctx.arc(tr.x, tr.y, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (this.swing && !this.ready) this.drawPumpArc(ctx);
    this.drawGibbon(ctx, g, s.gold);
    ctx.restore();
    this.scenery.frontLeaves(ctx, cam);

    // wind: streaks and leaves blowing across (cosmetic)
    if (this.wind) {
      const dir = Math.sign(this.wind), sp = Math.abs(this.wind) * 1.6, span = W + 80;
      for (const g0 of this.gusts) {                              // placed by the clock alone, so redrawing a frame changes nothing
        const q = { x: ((((g0.x + 40 + dir * sp * g0.k * this.t) % span) + span) % span) - 40, y: g0.y + Math.sin(this.t * 1.3 + g0.k * 9) * 6, k: g0.k, leaf: g0.leaf };
        if (q.leaf) {
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(this.t * 4 * q.k * dir);
          ctx.fillStyle = 'rgba(163,230,53,.75)'; ctx.beginPath(); ctx.ellipse(0, 0, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else {
          ctx.strokeStyle = 'rgba(236,253,245,.16)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - dir * 50 * q.k, q.y); ctx.stroke();
        }
      }
    }

    // HUD
    const n = this.vines.length;
    const got = this.fruit.filter((x) => x.got).length;
    progressBar(ctx, 16, 14, W - 32, 16, clamp((g.x - this.vines[0].x) / (this.goal.x0 - this.vines[0].x || 1), 0, 1), '#a3e635',
      this.bonus ? `Fruit ${got}` : `Vine ${Math.floor(this.best) + 1}/${n}  ·  Fruit ${got}/${this.fruit.length}`);
    if (this.wind) {
      const strong = Math.abs(this.wind) > 170;
      ctx.fillStyle = this.wind < 0 ? '#fca5a5' : '#bef264'; ctx.font = '700 14px system-ui'; ctx.textAlign = 'center';
      const arrows = (this.wind < 0 ? '◀' : '▶').repeat(strong ? 3 : 2);
      ctx.fillText(`${this.wind < 0 ? 'Headwind' : 'Tailwind'} ${arrows}`, W / 2, 50);
    }
    if (this.pumpUI()) this.drawPumpBtn(ctx);
    if (this.hintT > 0) {
      ctx.fillStyle = 'rgba(236,253,245,.9)'; ctx.font = '600 15px system-ui'; ctx.textAlign = 'center';
      const line = this.ready
        ? (s.coarse ? 'Touch and hold to hang on' : 'Hold SPACE (or the mouse) to hang on')
        : this.level === 2 && this.swing ? (s.coarse ? 'Keep holding · tap PUMP as you swing through the glow' : 'Keep holding · tap ↑ as you swing through the glow')
        : (s.coarse ? 'Lift to let go · touch again to catch' : 'Let go to fly · hold again to catch');
      ctx.fillText(line, W / 2, H - 22);
    }
  }

  /** How high the swing is pumped: a dotted arc under the vine (gold past the gibbon's own swing),
   *  and a glow at the bottom while a kick would count. */
  drawPumpArc(ctx) {
    const o = this.swing, v = o.vine, r = o.r, ex = o.extra || 0, amp = AMP + ex;
    if (r < v.L) return;
    const a0 = Math.PI / 2 - amp, a1 = Math.PI / 2 + amp;      // canvas angles round the vine's top (down = π/2)
    ctx.lineWidth = 3; ctx.setLineDash([4, 7]);
    ctx.strokeStyle = 'rgba(254,243,199,.16)';
    ctx.beginPath(); ctx.arc(v.x, v.y, r, Math.PI / 2 - AMP, Math.PI / 2 + AMP); ctx.stroke();
    if (ex > 0.01) {
      ctx.strokeStyle = `rgba(250,204,21,${0.35 + 0.5 * ex / EXTRA_MAX})`;
      for (const [b0, b1] of [[a0, Math.PI / 2 - AMP], [Math.PI / 2 + AMP, a1]]) { ctx.beginPath(); ctx.arc(v.x, v.y, r, b0, b1); ctx.stroke(); }
    }
    ctx.setLineDash([]);
    // the kick window at the bottom of the swing: brightest while the gibbon is in it
    const inWin = Math.abs(o.th) < PUMP_WIN && o.kickDir !== (o.om > 0 ? 1 : -1);
    ctx.strokeStyle = inWin ? 'rgba(190,242,100,.85)' : 'rgba(190,242,100,.22)'; ctx.lineWidth = inWin ? 6 : 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(v.x, v.y, r + 14, Math.PI / 2 - PUMP_WIN, Math.PI / 2 + PUMP_WIN); ctx.stroke(); ctx.lineCap = 'butt';
    if (this.kickFx > 0) {
      const p = swingPos(o), k = this.kickFx / 0.35;
      ctx.strokeStyle = `rgba(253,224,71,${k})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 18 + (1 - k) * 26, 0, Math.PI * 2); ctx.stroke();
    }
  }

  drawPumpBtn(ctx) {
    const b = this.pumpBtn(), on = [...this.s.input.pointers.values()].some((q) => this.onPump(q.x, q.y));
    const live = this.swing && !this.ready, inWin = live && Math.abs(this.swing.th) < PUMP_WIN;
    ctx.fillStyle = on ? 'rgba(250,204,21,.55)' : inWin ? 'rgba(190,242,100,.4)' : 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = live ? 'rgba(254,249,195,.8)' : 'rgba(254,249,195,.3)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = live ? '#fefce8' : 'rgba(254,252,232,.4)'; ctx.font = '800 15px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('▲', b.x, b.y - 4); ctx.fillText('PUMP', b.x, b.y + 15);
    if (this.pumpStreak >= 2) { ctx.fillStyle = '#fde047'; ctx.font = '800 13px system-ui'; ctx.fillText(`×${this.pumpStreak}`, b.x, b.y - b.r - 8); }
  }

  drawTreehouse(ctx) {
    const gl = this.goal, x0 = gl.x0, x1 = gl.x1, y = gl.y;
    // trunk under the deck and the big tree behind it
    ctx.fillStyle = '#3f2a14'; ctx.fillRect(x0 + 10, y, 26, RIVER + 8 - y);
    ctx.fillStyle = '#4a3218'; ctx.fillRect(x1, CANOPY - 20, 70, RIVER + 30 - CANOPY);
    // deck
    ctx.fillStyle = '#92400e'; ctx.fillRect(x0, y, x1 - x0, 10);
    ctx.fillStyle = '#b45309';
    for (let x = x0; x < x1; x += 15) ctx.fillRect(x + 1, y, 13, 4);
    // hut
    const hx = x0 + (x1 - x0) * 0.45, hw = 74;
    ctx.fillStyle = '#a16207'; ctx.fillRect(hx, y - 58, hw, 58);
    ctx.fillStyle = '#422006'; ctx.fillRect(hx + 26, y - 34, 22, 34);
    ctx.fillStyle = '#65a30d';
    ctx.beginPath(); ctx.moveTo(hx - 12, y - 56); ctx.lineTo(hx + hw / 2, y - 96); ctx.lineTo(hx + hw + 12, y - 56); ctx.closePath(); ctx.fill();
    // flag
    ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx + hw / 2, y - 96); ctx.lineTo(hx + hw / 2, y - 130); ctx.stroke();
    ctx.fillStyle = '#facc15';
    const wv = Math.sin(this.t * 4) * 3;
    ctx.beginPath(); ctx.moveTo(hx + hw / 2, y - 130); ctx.lineTo(hx + hw / 2 + 26, y - 123 + wv); ctx.lineTo(hx + hw / 2, y - 114); ctx.closePath(); ctx.fill();
    // the Iceman, waiting on the deck (he is following the emerald through the jungle): he cheers you in
    drawIcemanCameo(ctx, x0 + 26, y, { h: 50, t: this.t, face: -1, cheer: this.landed ? 1 : 0, say: this.landed ? 'NICE!' : '', heat: 0.5 });
  }

  /** Crocodiles: eyes and snout in the river; they surge up to their reach when you fly close and
   *  low, and leap now and then so you can see how high they get. */
  drawCrocs(ctx) {
    const f = this.fly, ry = RIVER + 8;
    for (const c of this.crocs) {
      const near = f && Math.abs(f.x - c.x) < 260 && f.y > c.reach - 160;
      const show = Math.max(0, Math.sin(this.t * 1.6 + c.x * 0.01)) ** 8;            // a practice leap every few seconds
      const want = c.bite > 0 || near ? 1 : show;
      const rdt = clamp(this.t - (c.upT ?? this.t), 0, 0.1); c.upT = this.t;   // eased by time, so a redraw of the same frame changes nothing
      c.up += (want - c.up) * (1 - Math.exp(-rdt * 6.3));
      const top = ry - (ry - c.reach) * c.up;                                        // the snout tip's height
      ctx.save();
      if (c.up > 0.05) {
        // the whole crocodile leaping straight up, snout first, jaws snapping
        const len = 96, open = 0.3 + 0.25 * Math.sin(this.t * 14);
        ctx.translate(c.x, top);
        ctx.fillStyle = '#3f6212';
        ctx.beginPath();                                              // body and tail
        ctx.moveTo(-13, 30); ctx.quadraticCurveTo(-16, 60, -6, len); ctx.quadraticCurveTo(0, len + 26, 8, len + 40);
        ctx.quadraticCurveTo(6, len + 10, 6, len); ctx.quadraticCurveTo(16, 60, 13, 30); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#84cc16';                                    // pale belly
        ctx.beginPath(); ctx.ellipse(0, 62, 6, 26, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3f6212';                                    // legs
        for (const [lx, ly] of [[-14, 44], [14, 44], [-12, 84], [12, 84]]) { ctx.beginPath(); ctx.ellipse(lx, ly, 6, 3, lx < 0 ? 0.6 : -0.6, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#4d7c0f';                                    // jaws
        ctx.save(); ctx.translate(0, 30); ctx.rotate(-open); ctx.fillRect(-1, -32, 9, 32); ctx.restore();
        ctx.save(); ctx.translate(0, 30); ctx.rotate(open); ctx.fillRect(-8, -32, 9, 32); ctx.restore();
        ctx.fillStyle = '#f8fafc';
        for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-3 - k * 3 * open, 6 + k * 6); ctx.lineTo(1 - k * 3 * open, 10 + k * 6); ctx.lineTo(-4 - k * 3 * open, 12 + k * 6); ctx.fill(); }
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(-7, 34, 3, 0, Math.PI * 2); ctx.arc(7, 34, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-7, 34, 1.3, 0, Math.PI * 2); ctx.arc(7, 34, 1.3, 0, Math.PI * 2); ctx.fill();
        ctx.translate(-c.x, -top);
        // a splash where it left the water
        ctx.fillStyle = 'rgba(186,230,253,.6)';
        for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.arc(c.x + k * 9, ry - 4 - (2 - Math.abs(k)) * 5 * c.up, 4, 0, Math.PI * 2); ctx.fill(); }
      } else {
        // lurking: eyes and nostrils on the water
        ctx.fillStyle = '#365314';
        ctx.beginPath(); ctx.ellipse(c.x, ry + 2, 30, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4d7c0f';
        ctx.beginPath(); ctx.arc(c.x - 10, ry - 2, 5, Math.PI, 0); ctx.arc(c.x + 4, ry - 2, 5, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(c.x - 10, ry - 3, 2, 0, Math.PI * 2); ctx.arc(c.x + 4, ry - 3, 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  /** Hornbills circling in the gaps: black and white, with a big yellow beak. */
  drawBirds(ctx) {
    for (const b of this.birds) {
      const a = this.t * 2.2 + b.x * 0.01, r = BIRD_R - 12;
      const x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r * 0.6, dir = -Math.sin(a) >= 0 ? 1 : -1;
      const flap = Math.sin(this.t * 16 + b.x) * 0.9;
      ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 8, 0, 0, Math.PI * 2); ctx.fill();               // body
      ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-24, -4); ctx.lineTo(-24, 5); ctx.closePath(); ctx.fill();   // tail
      ctx.fillStyle = '#f9fafb'; ctx.fillRect(-24, -1, 6, 4);                                    // white tail band
      ctx.fillStyle = '#1f2937';                                                                 // wing
      ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(4, -2); ctx.lineTo(-2 + flap * 4, -18 * Math.cos(flap)); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(12, -4, 6, 0, Math.PI * 2); ctx.fill();   // head
      ctx.fillStyle = '#facc15';                                                                 // beak and casque
      ctx.beginPath(); ctx.moveTo(16, -6); ctx.quadraticCurveTo(30, -2, 30, 6); ctx.quadraticCurveTo(24, 0, 16, -1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.ellipse(19, -9, 6, 3, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(13, -5, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  /** The Monkey King: a big golden-maned monkey with a crown and a red cape. He swings arm over arm
   *  along the canopy after the gibbon (body swaying under him, cape streaming), beats his chest between
   *  throws, winds up with a coconut held high (a dashed line shows where it will land), hurls it with a
   *  whip of the arm, and rocks with laughter when one hits. His eyes follow the gibbon. */
  drawKing(ctx) {
    const k = this.king, t = this.t, g = this.gibbonPos();
    if (k.wind > 0) {                                                   // where the coconut will come down
      const ax = k.aim ?? k.x;
      ctx.save(); ctx.strokeStyle = `rgba(254,202,202,${0.3 + 0.3 * Math.sin(t * 22)})`; ctx.lineWidth = 3; ctx.setLineDash([8, 10]);
      ctx.beginPath(); ctx.moveTo(ax, CANOPY + 60); ctx.lineTo(ax, RIVER); ctx.stroke();
      if (k.aim != null) { ctx.setLineDash([]); ctx.beginPath(); ctx.arc(ax, CANOPY + 70, 9 + 3 * Math.sin(t * 22), 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    }
    for (const n of k.nuts) {
      ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(n.spin || 0);
      ctx.fillStyle = '#92400e'; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#451a03'; ctx.beginPath(); ctx.arc(-3, -3, 1.6, 0, Math.PI * 2); ctx.arc(2, -4, 1.6, 0, Math.PI * 2); ctx.arc(-0.5, 1.5, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const fled = k.fled, laugh = k.laughT > 0, up = k.wind > 0, thr = k.throwT > 0;
    const dir = fled ? 1 : Math.sign(g.x - k.x) || -1;                 // he faces the gibbon (or away, fleeing)
    // arm over arm: the hands take turns on the branch, a stride apart, while he moves; a hand stays put
    const stride = 26, hp = k.ph % 2, lead = Math.floor(k.ph) % 2;      // which hand is reaching
    const moving = Math.abs(k.vx) > 20;
    const hx = (i) => moving ? k.x + (i === lead ? stride * (hp % 1) - stride * 0.3 : -stride * 0.6 + stride * 0.4 * (hp % 1)) * Math.sign(k.vx || 1) : k.x + (i ? 8 : -8);
    const sway = clamp(k.sway, -0.5, 0.5) + Math.sin(t * 3.2) * 0.07 + (laugh ? Math.sin(t * 18) * 0.06 : 0);
    const pivot = { x: k.x, y: CANOPY - 6 };
    const y = CANOPY + 34;
    ctx.save();
    ctx.translate(pivot.x, pivot.y); ctx.rotate(sway); ctx.translate(-pivot.x, -pivot.y);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const x = k.x;
    // cape, streaming behind as he swings (or flees)
    const flow = clamp(-(k.vx || 0) / 260, -1, 1) * 18 + Math.sin(t * 7) * 4;
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath(); ctx.moveTo(x - 14, y - 14);
    ctx.quadraticCurveTo(x - 22 + flow, y + 14, x - 14 + flow * 1.4, y + 36 + Math.sin(t * 9) * 3);
    ctx.lineTo(x + 12 + flow * 1.2, y + 34 + Math.cos(t * 8) * 3); ctx.quadraticCurveTo(x + 18 + flow * 0.5, y + 10, x + 14, y - 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7f1d1d'; ctx.fillRect(x - 14, y - 16, 28, 4);
    // hanging arm(s): to the branch (the grip hand pinned under the canopy)
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 6;
    const gripA = moving || fled ? [0, 1] : [0];
    for (const i of gripA) {
      const handX = hx(i) - (x - pivot.x) * 0, hy = CANOPY - 6 + (moving && i === lead ? -4 * Math.sin(Math.PI * (hp % 1)) : 0);
      // undo the sway so the hand meets the branch
      const dx = handX - pivot.x, dy = hy - pivot.y, c = Math.cos(-sway), sn = Math.sin(-sway);
      const lx = pivot.x + dx * c - dy * sn, ly = pivot.y + dx * sn + dy * c;
      const sx = x + (i ? 8 : -8), sy = y - 12;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + lx) / 2 + (i ? 6 : -6), (sy + ly) / 2, lx, ly); ctx.stroke();
      ctx.fillStyle = '#5b2a0c'; ctx.beginPath(); ctx.arc(lx, ly, 4, 0, Math.PI * 2); ctx.fill();
    }
    // body
    const breathe = 1 + Math.sin(t * 4) * 0.03 + (laugh ? Math.abs(Math.sin(t * 16)) * 0.05 : 0);
    const body = ctx.createRadialGradient(x - 4, y - 4, 3, x, y, 26);
    body.addColorStop(0, '#b45309'); body.addColorStop(1, '#78350f');
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(x, y + 6, 17 * breathe, 22 * breathe, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fcd9b6'; ctx.beginPath(); ctx.ellipse(x + dir * 2, y + 10, 9, 13, 0, 0, Math.PI * 2); ctx.fill();   // belly
    // legs: kicking as he goes, dangling when still, drawn up when he laughs
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 6;
    for (const sd of [-1, 1]) {
      const kick = moving || fled ? Math.sin(k.ph * Math.PI + (sd > 0 ? Math.PI : 0)) * 8 : Math.sin(t * 2 + sd) * 2;
      const lift = laugh ? 10 : 0;
      ctx.beginPath(); ctx.moveTo(x + sd * 8, y + 24); ctx.quadraticCurveTo(x + sd * 14 + kick, y + 34 - lift, x + sd * 10 + kick * 1.4, y + 44 - lift * 1.5); ctx.stroke();
      ctx.fillStyle = '#5b2a0c'; ctx.beginPath(); ctx.ellipse(x + sd * 10 + kick * 1.4, y + 46 - lift * 1.5, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
    // the free arm: coconut held high on the wind-up, a whip forward on the throw, beating his chest
    // between throws, slapping his knee when he laughs
    if (!(moving || fled) || up || thr || laugh) {
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 6;
      const sx = x + 10, sy = y - 8;
      let ex, ey;
      if (up) { const wob = Math.sin(t * 30) * 2; ex = x + 18 - dir * 6; ey = y - 34 + wob; }
      else if (thr) { const q = 1 - k.throwT / 0.35; ex = x + 8 + dir * 26 * q; ey = y - 34 + 46 * q; }
      else if (laugh) { ex = x + 12 + Math.sin(t * 16) * 3; ey = y + 22; }
      else { const beat = Math.abs(Math.sin(t * 7)); ex = x + 2 + beat * 6; ey = y + 2 - beat * 4; }
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = '#5b2a0c'; ctx.beginPath(); ctx.arc(ex, ey, 4.5, 0, Math.PI * 2); ctx.fill();
      if (up) { ctx.fillStyle = '#92400e'; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ex, ey - 9, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    }
    // head: mane ruffling, face toward the gibbon
    const hb = laugh ? Math.sin(t * 18) * 2.5 : Math.sin(t * 4) * 0.8, hy = y - 22 + hb;
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = 17 + (i % 2 ? 3 : 0) + Math.sin(t * 6 + i) * 1.2; ctx.lineTo(x + Math.cos(a) * r, hy + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#92400e'; ctx.beginPath(); ctx.arc(x, hy, 12, 0, Math.PI * 2); ctx.fill();
    const fx = x + dir * 3;
    ctx.fillStyle = '#fcd9b6'; ctx.beginPath(); ctx.ellipse(fx, hy + 3, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
    // eyes follow the gibbon; squeezed shut when he laughs
    const lk = clamp((g.y - hy) / 300, -1, 1) * 0.8;
    ctx.fillStyle = '#111'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.6;
    for (const ex of [-3.5, 3.5]) {
      if (laugh) { ctx.beginPath(); ctx.arc(fx + ex, hy - 1, 2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(fx + ex + dir * 0.8, hy - 1 + lk, 1.9, 0, Math.PI * 2); ctx.fill(); }
    }
    // brows: cross on the wind-up, up when he laughs, down when he flees
    const bl = up ? 2 : laugh ? -2 : fled ? 1 : 0;
    ctx.beginPath(); ctx.moveTo(fx - 6, hy - 5 - (laugh ? 2 : 0)); ctx.lineTo(fx - 1.5, hy - 3 + bl); ctx.moveTo(fx + 6, hy - 5 - (laugh ? 2 : 0)); ctx.lineTo(fx + 1.5, hy - 3 + bl); ctx.stroke();
    // mouth: a sneer, a roar on the throw, a big open laugh, a wobbly frown fleeing
    if (laugh || thr) { ctx.fillStyle = '#3b0d0d'; ctx.beginPath(); ctx.ellipse(fx, hy + 6, 4, laugh ? 3 + Math.abs(Math.sin(t * 16)) * 1.5 : 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(fx - 3, hy + 3.4, 6, 1.4); }
    else if (fled) { ctx.beginPath(); ctx.arc(fx, hy + 9, 3.5, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(fx - 4, hy + 6); ctx.quadraticCurveTo(fx, hy + 8 + Math.sin(t * 3), fx + 4, hy + 5); ctx.stroke(); }
    // crown, wobbling (and askew while he flees)
    ctx.save(); ctx.translate(x, hy - 12); ctx.rotate(Math.sin(t * 5) * 0.08 + (laugh ? Math.sin(t * 18) * 0.12 : 0) + (fled ? -0.35 : 0));
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, -4); ctx.lineTo(0, -13); ctx.lineTo(5, -4); ctx.lineTo(10, -10); ctx.lineTo(10, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(0, -4, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(-6, -6, 1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore();
    if (laugh) {                                                        // "HA HA"
      ctx.save(); ctx.font = '900 14px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(253,230,138,${Math.min(1, k.laughT)})`;
      ctx.fillText('HA', x + 26 + Math.sin(t * 9) * 3, y - 46 - (1.4 - k.laughT) * 20);
      ctx.fillText('HA', x - 24 + Math.cos(t * 9) * 3, y - 34 - (1.4 - k.laughT) * 26);
      ctx.restore();
    }
  }

  /** The monkey troop running along the canopy branch on a raid. */
  drawTroop(ctx) {
    const r = this.raid;
    for (let k = 0; k < 3; k++) {
      const x = r.x - k * 34, hop = Math.abs(Math.sin(this.t * 9 + k)) * 8, y = CANOPY + 14 - hop;
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = '#92400e';
      ctx.beginPath(); ctx.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(9, -6, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-9, 0); ctx.quadraticCurveTo(-20, -4, -16, -14); ctx.stroke();   // tail
      ctx.fillStyle = '#fcd9b6'; ctx.beginPath(); ctx.arc(11, -5, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(12, -6, 1.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (r.wait <= 0 && r.x < this.cam + 30) {                                                   // off screen behind: a warning
      ctx.fillStyle = '#fdba74'; ctx.font = '700 13px system-ui'; ctx.textAlign = 'left';
      ctx.fillText(`🐒 ${Math.round((this.gibbonPos().x - r.x) / 10)} m behind`, this.cam + 12, CANOPY + 30);
    }
  }

  drawMango(ctx, x, y) {
    ctx.fillStyle = `rgba(253,224,71,${0.25 + 0.15 * Math.sin(this.t * 4 + x)})`; ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(x - 4, y - 4, 1, x, y, 11);
    g.addColorStop(0, '#fef08a'); g.addColorStop(0.6, '#f59e0b'); g.addColorStop(1, '#c2410c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, 9, 11, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.ellipse(x + 5, y - 11, 6, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(x - 3, y - 4, 2, 0, Math.PI * 2); ctx.fill();
  }

  drawFruit(ctx, x, y) {
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.ellipse(x, y, 9, 4.5, -0.5, 0.2, Math.PI - 0.2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 3, y - 2, 9, 4.5, -0.9, 0.2, Math.PI - 0.2); ctx.fill();
    ctx.fillStyle = '#713f12'; ctx.fillRect(x - 1, y - 9, 3, 4);
  }

  /** Where the hands hold the rope: an arm's length up it from the body. */
  gripPoint() {
    const o = this.swing, p = swingPos(o), v = o.vine;
    const dx = v.x - p.x, dy = v.y - p.y, n = Math.hypot(dx, dy) || 1, k = Math.min(GRIP_UP, n - 6);
    return { x: p.x + dx / n * k, y: p.y + dy / n * k };
  }

  /** Two-bone arm or leg from joint a towards target t (segments l1, l2), elbow bent to side `bend`
   *  (+1 / −1). Returns { e: elbow, h: hand } — the hand stops short if the target is out of reach. */
  limb(a, t, l1, l2, bend) {
    let dx = t.x - a.x, dy = t.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
    const reach = l1 + l2 - 0.01;
    if (d > reach) { dx *= reach / d; dy *= reach / d; d = reach; }
    const cos = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), ang = Math.atan2(dy, dx) + bend * Math.acos(cos);
    const e = { x: a.x + Math.cos(ang) * l1, y: a.y + Math.sin(ang) * l1 };
    return { e, h: { x: a.x + dx, y: a.y + dy } };
  }

  /** The gibbon, drawn around the point the physics uses (its hands on a vine, its middle in the air):
   *  a round furry body hanging from long arms. On a vine both hands grip the rope and the arms flex
   *  with the pump while the legs trail the swing; letting go flings the arms up; in the air, holding
   *  the button stretches both arms out ahead ready to catch, and a catch snaps the hands onto the rope. */
  drawGibbon(ctx, p, gold) {
    const t = this.t;
    const fur = gold ? '#f59e0b' : '#6b3a1f', furHi = gold ? '#fde68a' : '#a0623a', furLo = gold ? '#b45309' : '#3f2010';
    const face = gold ? '#fff7d6' : '#e8c39e', skin = gold ? '#fde68a' : '#c9956b', ink = '#1c0d05';
    const S = 1.35;                                             // drawing scale (world px per unit)
    let up, C, hands, facing, mood = 'calm';
    const holding = this.holding();
    if (this.swing) {
      const o = this.swing, v = o.vine;
      up = { x: v.x - p.x, y: v.y - p.y }; const n = Math.hypot(up.x, up.y) || 1; up.x /= n; up.y /= n;
      C = { x: p.x, y: p.y };                                  // the body is where the physics is; the hands grip the rope above it
      const side = { x: -up.y, y: up.x }, gp = this.gripPoint();
      hands = [{ x: gp.x + up.x * 5 + side.x * 2.5, y: gp.y + up.y * 5 + side.y * 2.5 }, { x: gp.x - up.x * 3 - side.x * 2.5, y: gp.y - up.y * 3 - side.y * 2.5 }];
      facing = o.om >= 0 ? 1 : -1;
      if (this.catchT > 0) {                                    // just caught: the hands snap in from the reach
        const k = this.catchT / 0.22;
        for (const h of hands) { h.x += facing * 14 * k; h.y -= 10 * k; }
        mood = 'happy';
      }
      if (v.snap && this.snapT > 0 && this.snapT < 1) mood = 'scared';
    } else {
      const f = this.fly;
      C = { x: p.x, y: p.y };
      const vx = f ? f.vx : 0, vy = f ? f.vy : 0;
      facing = vx >= 0 ? 1 : -1;
      const tilt = f ? clamp(vx * 0.0011, -0.5, 0.5) : 0;
      up = { x: Math.sin(tilt), y: -Math.cos(tilt) };
      const side = { x: -up.y, y: up.x };
      if (!f) {                                                 // landed on the deck (or between lives): arms up, cheering
        hands = [-1, 1].map((k) => ({ x: C.x + side.x * 16 * k * S + up.x * 26 * S, y: C.y + side.y * 16 * k * S + up.y * 26 * S + Math.sin(t * 9 + k) * 3 }));
        mood = this.landed ? 'happy' : 'calm';
      } else if (holding) {                                     // ready to catch: both arms stretched out ahead and up
        const dir = { x: facing * 0.75 + up.x * 0.6, y: up.y * 0.75 };
        hands = [0, 1].map((k) => ({ x: C.x + dir.x * 32 * S + side.x * (k ? 4 : -4), y: C.y + dir.y * 32 * S - 6 + side.y * (k ? 4 : -4) - k * 5 }));
        mood = 'eager';
      } else if (this.releaseT > 0) {                           // just let go: the arms fling up and back
        const k = this.releaseT / 0.3;
        hands = [-1, 1].map((sd) => ({ x: C.x + up.x * 28 * S - facing * 10 * k + side.x * 9 * sd, y: C.y + up.y * 28 * S + side.y * 9 * sd }));
        mood = 'eager';
      } else {                                                  // flying with the button up: arms spread like wings
        const flap = Math.sin(t * 12) * 0.25;
        hands = [-1, 1].map((sd) => ({ x: C.x + side.x * 26 * sd * S + up.x * (8 + 10 * flap * sd) * S, y: C.y + side.y * 26 * sd * S + up.y * (8 + 10 * flap * sd) * S }));
        mood = f && vy > 500 ? 'scared' : 'eager';
      }
    }
    // ease between poses (a catch, a let-go, turning round) instead of jumping: hands relative to the
    // body, the body's lean and the way it faces each glide to where they are going. On a vine after a
    // catch the hands sit exactly on the rope.
    {
      const P = this.pose, rdt = P ? clamp(t - P.t, 0, 0.1) : 0;
      const rel = hands.map((h) => ({ x: h.x - C.x, y: h.y - C.y }));
      if (!P) this.pose = { t, up: { ...up }, rel, facing };
      else {
        const exact = this.swing && this.catchT <= 0;
        const kh = exact ? 1 : 1 - Math.exp(-rdt * 24), ku = 1 - Math.exp(-rdt * 14), kf = 1 - Math.exp(-rdt * 9);
        P.rel.forEach((r, i) => { r.x += (rel[i].x - r.x) * kh; r.y += (rel[i].y - r.y) * kh; });
        P.up.x += (up.x - P.up.x) * (exact ? 1 : ku); P.up.y += (up.y - P.up.y) * (exact ? 1 : ku);
        const n = Math.hypot(P.up.x, P.up.y) || 1; P.up.x /= n; P.up.y /= n;
        P.facing += (facing - P.facing) * kf;
        P.t = t;
        up = { ...P.up }; facing = Math.abs(P.facing) < 0.15 ? Math.sign(P.facing || 1) * 0.15 : P.facing;
        hands = P.rel.map((r) => ({ x: C.x + r.x, y: C.y + r.y }));
      }
    }
    // the somersault: the whole body turns over once while flipT runs out
    if (this.flipT > 0 && this.fly) {
      const a = (1 - this.flipT / 0.6) * Math.PI * 2 * this.flipDir, c = Math.cos(a), sn = Math.sin(a);
      up = { x: up.x * c - up.y * sn, y: up.x * sn + up.y * c };
      hands = hands.map((h) => { const dx = h.x - C.x, dy = h.y - C.y; return { x: C.x + (dx * c - dy * sn) * 0.6, y: C.y + (dx * sn + dy * c) * 0.6 }; });
      mood = 'whee';
    } else if (this.fly && !this.knocked && Math.hypot(this.fly.vx, this.fly.vy) > 520) mood = 'whee';
    if (this.knocked && this.fly) mood = 'dizzy';
    const side = { x: -up.y, y: up.x };
    const at = (u, s2) => ({ x: C.x + up.x * u * S + side.x * s2 * S, y: C.y + up.y * u * S + side.y * s2 * S });
    const shoulders = [at(12, -5), at(12, 5)], hips = [at(-9, -4), at(-9, 4)];

    // legs: they trail the swing (or the flight) and tuck up a little
    const swingV = this.swing ? this.swing.om : (this.fly ? this.fly.vx / 300 : 0);
    const trail = clamp(-swingV * 6, -12, 12);
    // in the air the legs pedal (a little run through the sky); on a vine they swing out on the pump
    const kick = (sd) => (this.fly ? Math.sin(t * 15 + (sd > 0 ? Math.PI : 0)) * 7 : this.swing ? Math.sin(t * 6 + sd) * 1.5 : 0);
    const tuck = this.fly ? 6 + (this.flipT > 0 ? 10 : 0) : this.catchT > 0 ? 8 * (this.catchT / 0.22) : 0;
    const feet = [-1, 1].map((sd) => ({ x: C.x - up.x * (30 * S - tuck) + side.x * (6 * sd + trail + kick(sd) * facing) * S, y: C.y - up.y * (30 * S - tuck) + side.y * (6 * sd + trail + kick(sd) * facing) * S }));
    // arms: elbows bend more as the swing pulls hardest (the pump)
    const pump = this.swing ? clamp(Math.abs(this.swing.om) / 3, 0, 1) : 0;
    const armL = 17 * S, foreL = 17 * S - pump * 2;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // far arm and leg first (darker), then the body, then the near ones
    const drawLimb = (a, tgt, l1, l2, bend, w, col, end) => {
      const L = this.limb(a, tgt, l1, l2, bend);
      ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(L.e.x, L.e.y); ctx.lineTo(L.h.x, L.h.y); ctx.stroke();
      ctx.fillStyle = end; ctx.beginPath(); ctx.arc(L.h.x, L.h.y, w * 0.62, 0, Math.PI * 2); ctx.fill();
    };
    drawLimb(hips[0], feet[0], 10 * S, 10 * S, facing, 5.2 * S, furLo, skin);
    drawLimb(shoulders[0], hands[0], armL, foreL, -facing, 4.6 * S, furLo, skin);
    // body: a round furry torso with a lighter belly
    ctx.save();
    ctx.translate(C.x, C.y); ctx.rotate(Math.atan2(up.y, up.x) + Math.PI / 2);
    // squash and stretch: stretched long as a catch yanks him onto the rope or a fling throws him off,
    // and breathing a little the rest of the time
    const st = this.catchT > 0 ? 1 + 0.16 * (this.catchT / 0.22) : this.releaseT > 0 ? 1 + 0.12 * (this.releaseT / 0.3) : 1 + Math.sin(t * 3.2) * 0.025;
    ctx.scale(1 / Math.sqrt(st), st);
    const g = ctx.createRadialGradient(-3 * S, -4 * S, 2, 0, 0, 16 * S);
    g.addColorStop(0, furHi); g.addColorStop(1, fur);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, 10 * S, 14 * S, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = gold ? 'rgba(255,247,214,.55)' : 'rgba(232,195,158,.35)';
    ctx.beginPath(); ctx.ellipse(facing * 1.5 * S, 2 * S, 5.5 * S, 8.5 * S, 0, 0, Math.PI * 2); ctx.fill();
    // fur tufts on the edge
    ctx.strokeStyle = furLo; ctx.lineWidth = 1.2;
    for (let k = 0; k < 6; k++) { const a = Math.PI * (0.15 + k * 0.14); ctx.beginPath(); ctx.moveTo(-Math.cos(a) * 10 * S * facing, Math.sin(a) * 13 * S); ctx.lineTo(-Math.cos(a) * 12 * S * facing, Math.sin(a) * 15 * S); ctx.stroke(); }
    // head: it bobs with the swing and tilts toward where he is going
    ctx.translate(0, -20 * S);
    ctx.rotate((this.swing ? clamp(this.swing.om * 0.08, -0.25, 0.25) : 0) + Math.sin(t * 2.3) * 0.05);
    ctx.scale(Math.sqrt(st), 1 / st);                           // (the head keeps its shape)
    const hg = ctx.createRadialGradient(-2 * S, -3 * S, 1, 0, 0, 11 * S);
    hg.addColorStop(0, furHi); hg.addColorStop(1, fur);
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(0, 0, 9.5 * S, 0, Math.PI * 2); ctx.fill();
    // fluffy crown
    ctx.beginPath(); ctx.arc(-3 * S, -8 * S, 3 * S, 0, Math.PI * 2); ctx.arc(2 * S, -8.8 * S, 3.2 * S, 0, Math.PI * 2); ctx.fill();
    // ears
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(-9 * S, 0, 2.4 * S, 0, Math.PI * 2); ctx.arc(9 * S, 0, 2.4 * S, 0, Math.PI * 2); ctx.fill();
    // face mask (heart-shaped), turned a little toward where it's going
    const fx = facing * 1.6 * S;
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.moveTo(fx, -4.5 * S);
    ctx.bezierCurveTo(fx - 8.5 * S, -9 * S, fx - 9 * S, 3 * S, fx, 7.5 * S);
    ctx.bezierCurveTo(fx + 9 * S, 3 * S, fx + 8.5 * S, -9 * S, fx, -4.5 * S);
    ctx.fill();
    // eyes: white, pupils looking ahead
    const look = facing * 0.9 * S, eyeY = -1.5 * S, big = mood === 'scared' || mood === 'whee' ? 1.25 : 1;
    const blink = mood !== 'scared' && mood !== 'whee' && (t % 3.4) < 0.13;
    for (const ex of [-3.2, 3.2]) {
      if (blink || mood === 'dizzy') {                          // a blink (or seeing stars after a knock)
        ctx.strokeStyle = ink; ctx.lineWidth = 0.9 * S; ctx.beginPath();
        if (blink) { ctx.moveTo(fx + (ex - 2) * S, eyeY); ctx.quadraticCurveTo(fx + ex * S, eyeY + 1.2 * S, fx + (ex + 2) * S, eyeY); }
        else for (let a = 0; a < 6; a += 0.4) ctx.lineTo(fx + ex * S + Math.cos(a + t * 12) * a * 0.35 * S, eyeY + Math.sin(a + t * 12) * a * 0.35 * S);
        ctx.stroke(); continue;
      }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(fx + ex * S, eyeY, 2.3 * S * big, 2.6 * S * big, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(fx + ex * S + look, eyeY + 0.3 * S, 1.3 * S, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(fx + ex * S + look + 0.5 * S, eyeY - 0.4 * S, 0.45 * S, 0, Math.PI * 2); ctx.fill();
    }
    // brows
    ctx.strokeStyle = furLo; ctx.lineWidth = 1.3 * S;
    const browLift = mood === 'scared' ? -1.2 : mood === 'eager' ? -0.4 : 0;
    ctx.beginPath(); ctx.moveTo(fx - 5 * S, (-4.6 + browLift) * S); ctx.lineTo(fx - 1.6 * S, (-4.1 + browLift * 0.5) * S);
    ctx.moveTo(fx + 1.6 * S, (-4.1 + browLift * 0.5) * S); ctx.lineTo(fx + 5 * S, (-4.6 + browLift) * S); ctx.stroke();
    // nose and mouth
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(fx - 0.7 * S, 2.2 * S, 0.45 * S, 0, Math.PI * 2); ctx.arc(fx + 0.7 * S, 2.2 * S, 0.45 * S, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 0.9 * S;
    ctx.beginPath();
    if (mood === 'happy') ctx.arc(fx, 3.4 * S, 2.4 * S, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (mood === 'scared') { ctx.ellipse(fx, 4.8 * S, 1.2 * S, 1.6 * S, 0, 0, Math.PI * 2); }
    else if (mood === 'eager') ctx.arc(fx, 3.8 * S, 1.6 * S, 0.1 * Math.PI, 0.9 * Math.PI);
    else if (mood === 'whee') { ctx.stroke(); ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.arc(fx, 3.6 * S, 2.2 * S, 0, Math.PI); ctx.fill(); ctx.beginPath(); }
    else if (mood === 'dizzy') { ctx.moveTo(fx - 2 * S, 4.6 * S); for (let i = 1; i <= 4; i++) ctx.lineTo(fx + (-2 + i) * S, (4.6 + (i % 2 ? -0.8 : 0.8)) * S); }
    else { ctx.moveTo(fx - 1.6 * S, 4.6 * S); ctx.lineTo(fx + 1.6 * S, 4.6 * S); }
    ctx.stroke();
    ctx.restore();
    // near leg and arm on top
    drawLimb(hips[1], feet[1], 10 * S, 10 * S, facing, 5.2 * S, fur, skin);
    drawLimb(shoulders[1], hands[1], armL, foreL, -facing, 4.6 * S, fur, skin);
    if (gold) {                                                 // the Golden Gibbon's shimmer
      ctx.strokeStyle = `rgba(254,240,138,${0.45 + 0.25 * Math.sin(t * 5)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(C.x + up.x * 6 * S, C.y + up.y * 6 * S, 30 * S, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
}
