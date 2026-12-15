// ─────────────────────────────────────────────────────────────
//  LILY HOP — game 38 (Zone 7 · Emerald Wilds): a frog-hop puzzle.
//  Hop up, down, left or right to the nearest lily pad in that line. The pad you leave sinks. Use
//  every pad once and finish on the golden lotus. UNDO is free (3 a pond from pond 6); RESTART costs points
//  (RESTART_PTS × pond, never below a score of 0: owner's choice after the play-test, 15 Dec 2026); nothing costs a life.
//  Pad types (14 Dec 2026): double pads (land twice), frog-leap flowers (jump a pad), spinning pads
//  (turn the frog clockwise and hop it on); drifting pads (one square along their lane after every hop).
//  Rules, solver and ponds: pond.js. Difficulty yardstick: measure.mjs.
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, clamp } from '../../assets/js/engine.js';
import { drawIcemanCameo } from '../../assets/js/iceman-cameo.js';
import { makePond, hop, target, moves, won, startState, popcount, cracked, posAt, driftDir, laneSquares, DIR_NAMES, DIRS, DOUBLE_FROM, LEAP_FROM, DRIFT_FROM, SPIN_FROM } from './pond.js';

const W = 480, H = 720;
const ID = 'lily-hop';
const TOP = 64, PAD_H = 96, EDGE = 26;
const HOP_T = 0.3;                    // s a hop takes to show (crouch, leap, land)
const DRIFT_T = 0.32;                 // s the drifting pads take to glide one square after a hop
// a bouncy calypso: steel-pan tune over F C Dm Bb F C Bb C (one MIDI note or null per eighth)
const _ = null;
const TUNE = [
  72, _, 69, 72, 74, 72, 69, _,   67, _, 67, 69, 72, _, 67, _,
  69, _, 69, 72, 74, 77, 74, 72,  70, _, 69, _, 65, 67, 69, _,
  72, _, 69, 72, 74, 72, 69, _,   67, _, 67, 69, 72, _, 76, _,
  77, 76, 74, _, 72, _, 70, 69,   67, _, 72, _, 72, _, _, _,
];
const MUSIC = { bpm: 116, style: 'pond', kit: 'pond', arp: [0, 1, 2, 1, 3, 2, 1, 2], oct: [12, 12, 12, 12, 12, 12, 12, 12], melody: TUNE };
const RESTART_PTS = 25;              // a RESTART costs this × the pond's number in points (never taking the score below 0)
const UNDO_FROM = 6, UNDOS = 3;       // from pond 6: 3 undos a pond (RESTART gives them back)
const CLOCK_FROM = 11;                 // from pond 11: the lotus clock, a time bonus only (never ends a pond)
const clockFor = (pads) => Math.round(15 + pads * 3);
const ease = (k) => k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;   // ease in and out
const angTo = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const FACE = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };

/** Lily Hop's own sounds (S = the shell's sound). */
const SFX = {
  hop: (S) => S.tone({ freq: 260, to: 620, dur: 0.14, type: 'sine', vol: 0.14, attack: 0.004 }),
  land: (S) => { S.tone({ freq: 190, to: 120, dur: 0.1, type: 'sine', vol: 0.2, attack: 0.002 }); S.noise({ dur: 0.12, vol: 0.08, freq: 900, type: 'lowpass' }); },
  sink: (S) => { S.tone({ freq: 420, to: 110, dur: 0.35, type: 'sine', vol: 0.09, delay: 0.05 }); for (let i = 0; i < 3; i++) S.tone({ freq: 700 + i * 160, to: 900 + i * 160, dur: 0.05, type: 'sine', vol: 0.04, delay: 0.15 + i * 0.08 }); },
  croak: (S) => { for (let i = 0; i < 2; i++) S.tone({ freq: 130, to: 95, dur: 0.12, type: 'square', vol: 0.05, delay: i * 0.17 }); },
  nope: (S) => S.tone({ freq: 160, to: 140, dur: 0.08, type: 'triangle', vol: 0.12 }),
  spin: (S) => { S.tone({ freq: 500, to: 1100, dur: 0.16, type: 'triangle', vol: 0.08 }); S.noise({ dur: 0.14, vol: 0.05, freq: 1800, to: 600, type: 'bandpass' }); },
  crack: (S) => { S.noise({ dur: 0.08, vol: 0.12, freq: 2400, type: 'highpass' }); S.tone({ freq: 240, to: 180, dur: 0.07, type: 'square', vol: 0.04, delay: 0.03 }); },
  drift: (S) => S.noise({ dur: 0.3, vol: 0.05, freq: 500, to: 900, type: 'bandpass' }),
  boing: (S) => S.tone({ freq: 300, to: 900, dur: 0.22, type: 'sine', vol: 0.1, attack: 0.004 }),
  undo: (S) => S.noise({ dur: 0.18, vol: 0.08, freq: 600, to: 2400, type: 'bandpass' }),
  tick: (S) => { for (let i = 0; i < 3; i++) S.tone({ freq: 1400, dur: 0.03, type: 'sine', vol: 0.08, delay: i * 0.25, attack: 0.001 }); },
  stuck: (S) => { S.tone({ freq: 330, dur: 0.16, type: 'triangle', vol: 0.1 }); S.tone({ freq: 247, dur: 0.24, type: 'triangle', vol: 0.1, delay: 0.17 }); },
  lotus: (S) => {
    [0, 2, 4, 7, 9, 12, 16, 19].forEach((d, i) => { S.tone({ freq: S.note(67 + d), dur: 0.3, type: 'sine', vol: 0.13, delay: i * 0.07, attack: 0.001 }); S.tone({ freq: S.note(67 + d) * 4, dur: 0.06, type: 'sine', vol: 0.03, delay: i * 0.07 }); });
    SFX.croak(S);
  },
};

runGame({
  id: ID,
  width: W, height: H,
  lives: 1,                  // no lives to lose: a wrong hop is undone or the pond restarted, so the HUD hides the hearts
  extend: { maxH: 900, topShare: 0 },
  bonusLevels: [],
  comboWindow: 0,
  music: MUSIC,
  levelName: 'Pond',
  levelTitle: (level) => `Pond ${level}`,
  clearText: 'LOTUS!',
  levelInfo: (level) => level === 1 ? 'Hop to the nearest pad in a line. The pad you leave sinks. Use every pad, and finish on the golden lotus.'
    : level === 2 ? 'Tap a glowing pad (or use the arrow keys) to hop to it.'
    : level === 3 ? 'Plan ahead: a pad left behind is a pad you can’t reach. UNDO is free; RESTART costs a few points.'
    : level === DOUBLE_FROM ? 'A double pad! The first time you leave it, it only cracks. Land on it again: the second time, it sinks.'
    : level < UNDO_FROM ? 'A bigger pond. Leave the lotus for last.'
    : level === UNDO_FROM ? 'From now on: 3 undos a pond. Unused undos score a bonus. RESTART gives them back (for a few points).'
    : level < CLOCK_FROM ? 'Every pad, once, and the lotus last. 3 undos a pond.'
    : level === LEAP_FROM ? 'A frog-leap flower! Hop off it and you jump right over the nearest pad, onto the next one.'
    : level === DRIFT_FROM ? 'A drifting pad! After every hop it glides one square along its lane, and carries you if you sit on it. The arrow shows where it goes next.'
    : level === CLOCK_FROM ? 'The lotus clock! Finish before it runs out for a time bonus. Run out and you can still finish.'
    : level === SPIN_FROM ? 'A spinning pad! Land on it and it turns you a quarter turn clockwise and hops you on, if a pad is there.'
    : 'Every pad, once, and the lotus last. Beat the lotus clock for a bonus.',
  titleHint: 'Hop from pad to pad. Each pad sinks when you leave it, so use them all and end on the golden lotus. UNDO is free; RESTART costs a few points.',
  create: (shell) => new LilyHop(shell),
});

class LilyHop {
  constructor(s) {
    this.s = s; this.t = 0; this.touchSeen = false;
    this.ripples = []; this.bubbles = []; this.drops = [];
    this.face = 'up'; this.faceA = 0; this.landT = 9; this.dip = null; this.glowK = 0;
    this.blinkT = 2; this.puffT = 4; this.puff = 0;
    // two dragonflies darting about the pond (looks only)
    this.dflies = [0, 1].map((k) => ({ x: k ? W - 60 : 60, y: TOP + 120 + k * 260, tx: W / 2, ty: TOP + 200, wait: k, col: k ? '#38bdf8' : '#a78bfa', a: 0 }));
    // pond dressing (looks only: Math.random)
    this.reeds = Array.from({ length: 28 }, () => ({ x: Math.random() * W, side: Math.random() < 0.5 ? -1 : 1, h: 30 + Math.random() * 40, ph: Math.random() * 6 }));
    this.flies = Array.from({ length: 10 }, () => ({ x: Math.random() * W, y: TOP + Math.random() * 500, ph: Math.random() * 7 }));
    this.startLevel(1, false);
  }

  startLevel(level) {
    this.level = level;
    this.B = makePond(level, this.s.rng);
    this.state = startState(this.B);
    this.history = []; this.anim = null; this.queue = [];
    this.undos = 0; this.restarts = 0; this.hops = 0; this.reached = 0;
    this.undoLeft = level >= UNDO_FROM ? UNDOS : Infinity;
    this.clock = level >= CLOCK_FROM ? clockFor(this.B.pads.length) : 0; this.clockMax = this.clock;
    this.done = false; this.doneT = 0; this.cleared = false; this.stuckShown = false;
    this.sinking = [];              // pads sinking now: { i, t } (t < 0: the frog hasn't left it yet)
    this.cracks = [];               // double pads cracking now: { i, t }
    this.rising = null;             // a pad coming back up after UNDO: { i, t }
    this.landT = 9; this.dip = null; this.glowK = 0; this.drops = [];
    this.tFrom = 0; this.tTo = 0; this.driftT = 9;   // the drifting pads glide from where they were (tFrom) to tTo
    this.padLook = this.B.pads.map(() => ({ rot: Math.random() * 6.28, flower: Math.random() < 0.2 }));   // looks only
    this.layout();
    this.sfx('croak');
  }
  sfx(name) { try { SFX[name](this.s.sound); } catch { /* no audio */ } }

  // ── Layout and input ─────────────────────────────────────────
  layout() {
    const band = this.s.bands?.bottom || 0, bottom = H + band, B = this.B;
    this.padY = bottom - PAD_H;
    const room = this.padY - TOP - 30;
    const T = this.tile = Math.max(40, Math.min(84, Math.floor((W - 30) / B.w), Math.floor(room / B.h)));
    this.ox = Math.round((W - B.w * T) / 2);
    this.oy = Math.round(TOP + 10 + Math.max(0, (room - B.h * T) / 2));
    const cy = bottom - PAD_H / 2;
    this.btn = {
      undo: { x: W / 2 - 90, y: cy, w: 150, h: 56 },
      restart: { x: W / 2 + 90, y: cy, w: 150, h: 56 },
    };
  }
  onBandsChange() { this.layout(); }
  hitBtn(x, y) {
    for (const [k, b] of Object.entries(this.btn)) if (Math.abs(x - b.x) <= b.w / 2 + 4 && Math.abs(y - b.y) <= b.h / 2 + 4) return k;
    return null;
  }
  center(i) {
    const p = this.B.pads[i], T = this.tile;
    let x = p.x, y = p.y;
    if (p.lane) {
      // during a hop the pads still sit where they were; then they glide one square (the frog rides along)
      const [x0, y0] = posAt(p, this.tFrom), [x1, y1] = posAt(p, this.tTo);
      const k = this.anim && !this.anim.back ? 0 : ease(clamp(this.driftT / DRIFT_T, 0, 1));
      x = x0 + (x1 - x0) * k; y = y0 + (y1 - y0) * k;
    }
    return { x: this.ox + (x + 0.5) * T, y: this.oy + (y + 0.5) * T };
  }

  onAction(a, x, y) {
    if (DIR_NAMES.includes(a)) return this.try(a);
    if (a === 'press') {
      this.touchSeen = this.touchSeen || this.s.coarse;
      const b = this.hitBtn(x, y);
      if (b === 'undo') this.undo(); else if (b === 'restart') this.restart();
    } else if (a === 'tap' && !this.hitBtn(x, y) && y < this.padY) this.tapPond(x, y);
  }
  /** A tap on a pad the frog can hop to hops there; anywhere else, the way the tap points. */
  tapPond(x, y) {
    if (this.done) return;
    for (const d of DIR_NAMES) {
      const i = target(this.B, this.state, d);
      if (i >= 0) { const c = this.center(i); if (Math.hypot(x - c.x, y - c.y) < this.tile * 0.55) return this.try(d); }
    }
    const c = this.center(this.state.f), dx = x - c.x, dy = y - c.y;
    if (Math.hypot(dx, dy) < this.tile * 0.4) return;
    this.try(Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  }

  try(d) {
    if (this.done) return;
    if (this.anim) { if (this.queue.length < 1) this.queue.push(d); return; }
    const n = hop(this.B, this.state, d);
    if (!n) { this.sfx('nope'); this.nudge = { d, t: 0.15 }; return; }
    const from = this.state.f, was = this.state;
    if (this.driftT < DRIFT_T) this.driftT = DRIFT_T;            // a quick tap: finish the last glide first
    this.tFrom = was.t || 0; this.tTo = n.t; this.driftT = 0;
    this.history.push(this.state);
    this.state = n; this.hops++;
    // a spinning pad hops the frog on at once: one leg per pad it touched
    const legs = [from, ...(n.via || [n.f])];
    this.anim = { legs, leg: 0, from, to: legs[1], d, t: 0 };
    this.face = d;
    if (this.B.pads[from].k === 'leap') { this.anim.big = true; this.sfx('boing'); }
    // the pads left behind sink as the frog leaves each (a double pad only cracks the first time)
    for (let j = 0; j < legs.length - 1; j++) {
      const i = legs[j];
      if (this.isSunk(i)) this.sinking.push({ i, t: -j * HOP_T });
      else if (cracked(n, i) && !cracked(was, i)) this.cracks.push({ i, t: -j * HOP_T });
    }
    this.stuckShown = false;
    this.sfx('hop');
  }
  undo() {
    if (this.done || !this.history.length) return;
    if (this.undoLeft <= 0) { this.sfx('nope'); this.noUndoT = 1.2; return; }
    if (this.anim) this.finishHop();
    const was = this.state.f, gone = this.state.sunk;
    this.undoLeft--;
    this.state = this.history.pop();
    this.tFrom = this.tTo = this.state.t || 0; this.driftT = 9;
    this.sinking = this.sinking.filter((q) => this.isSunk(q.i));
    this.cracks = this.cracks.filter((q) => cracked(this.state, q.i));
    this.undos++; this.stuckShown = false;
    this.sfx('undo');
    // the pads come back up and the frog hops back onto its pad
    this.rising = { i: this.B.pads.map((_, i) => i).filter((i) => Math.floor(gone / 2 ** i) % 2 === 1 && !this.isSunk(i)), t: 0 };
    this.ripple(this.center(this.state.f), '#a7f3d0');
    const back = { up: 'down', down: 'up', left: 'right', right: 'left' }[this.face] || 'up';
    this.anim = { from: was, to: this.state.f, d: back, t: 0, back: true };
  }
  restart() {
    if (this.done || !this.history.length) return;
    const was = this.B.pads.map((_, i) => i).filter((i) => this.isSunk(i));
    this.anim = null; this.queue = [];
    this.state = startState(this.B); this.history = []; this.sinking = []; this.cracks = [];
    this.tFrom = this.tTo = 0; this.driftT = 9;
    this.rising = { i: was, t: 0 };         // the sunk pads come back up
    this.landT = 0; this.dip = { i: this.state.f, t: 0 };
    this.restarts++; this.stuckShown = false;
    if (this.level >= UNDO_FROM) this.undoLeft = UNDOS;
    const cost = Math.min(Math.max(0, Math.floor(this.s.score)), RESTART_PTS * this.level);
    if (cost > 0) { this.s.addScore(-cost); this.s.fx.text(W / 2, this.oy + 20, `−${cost}`, { color: '#fca5a5', size: 22 }); }
    this.sfx('undo');
  }
  finishHop() {
    const a = this.anim; this.anim = null;
    const c = this.center(a.to), s = this.s;
    this.ripple(c, '#d1fae5');
    this.landT = 0; this.dip = { i: a.to, t: 0 };
    this.splash(c);
    this.sfx('land');
    if (a.back) return;
    if (a.legs && a.leg < a.legs.length - 2) {               // on a spinning pad: it turns the frog and hops it on
      const [px, py] = posAt(this.B.pads[a.to], this.tFrom), [qx, qy] = posAt(this.B.pads[a.legs[a.leg + 2]], this.tFrom);
      const d = qx > px ? 'right' : qx < px ? 'left' : qy > py ? 'down' : 'up';
      this.anim = { legs: a.legs, leg: a.leg + 1, from: a.to, to: a.legs[a.leg + 2], d, t: 0, spun: true };
      this.face = d; this.spinFx = { i: a.to, t: 0 };
      this.sfx('spin');
      return;
    }
    if (this.history.length > this.reached) { this.reached = this.history.length; s.award(10 * this.level, c.x, c.y - 30, { color: '#bbf7d0' }); }   // undoing and hopping again scores nothing new
    if (won(this.B, this.state)) {
      this.done = true; this.doneT = 0;
      s.award(100 * this.level, W / 2, this.oy - 6, { color: '#fde047', size: 24 });
      if (!this.undos && !this.restarts) {
        s.award(50 * this.level, W / 2, this.oy + 22, { color: '#fef08a' });
        if (this.level >= 3) s.unlock('clean');
      }
      if (this.level >= UNDO_FROM && this.undoLeft > 0) s.award(20 * this.level * this.undoLeft, W / 2, this.oy + 50, { color: '#99f6e4' });
      if (this.clock > 0) { s.award(5 * this.level * Math.ceil(this.clock), W / 2, this.oy + 78, { color: '#fda4af' }); if (this.level >= 15) s.unlock('beatclock'); }
      s.unlock('first');
      if (this.level >= 10) s.unlock('pond10');
      if (this.B.pads.length >= 20) s.unlock('pads20');
      s.fx.burst(c.x, c.y, { color: '#fde047', count: 40, speed: 220 });
      this.sfx('lotus');
    }
  }
  ripple(c, col) { this.ripples.push({ x: c.x, y: c.y, t: 0, col }); }
  /** droplets flicked up round the pad's rim on landing (looks only) */
  splash(c) {
    const r = this.tile * 0.4;
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * Math.PI * 2 + Math.random() * 0.5, v = 40 + Math.random() * 50;
      this.drops.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * 0.9, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, z: 0, vz: 90 + Math.random() * 80 });
    }
  }

  update(dt) {
    this.t += dt;
    if (this.nudge && (this.nudge.t -= dt) <= 0) this.nudge = null;
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter((r) => r.t < 1.2);
    for (const q of this.sinking) {
      const before = q.t; q.t += dt;
      if (before < 0.15 && q.t >= 0.15) { this.sfx('sink'); for (let k = 0; k < 4; k++) this.bubbles.push({ ...this.center(q.i), dx: (Math.random() - 0.5) * 30, t: -k * 0.12 }); }
    }
    for (const q of this.cracks) { const before = q.t; q.t += dt; if (before < 0.06 && q.t >= 0.06) this.sfx('crack'); }
    if (this.spinFx && (this.spinFx.t += dt) > 0.5) this.spinFx = null;
    for (const b of this.bubbles) b.t += dt;
    this.bubbles = this.bubbles.filter((b) => b.t < 0.8);
    this.cosmetics(dt);
    if (!this.anim || this.anim.back) {
      const was = this.driftT; this.driftT += dt;
      if (was <= 0 && this.driftT > 0 && this.tFrom !== this.tTo && this.B.drift.some((i) => !this.isSunk(i))) this.sfx('drift');
    }
    if (this.anim) {
      this.anim.t += dt;
      if (this.anim.t >= HOP_T) { this.finishHop(); const d = this.queue.shift(); if (d) this.try(d); }
    }
    if (this.noUndoT > 0) this.noUndoT -= dt;
    if (this.clock > 0 && !this.done) {
      const was = this.clock; this.clock = Math.max(0, this.clock - dt);
      if (was > 10 && this.clock <= 10) this.sfx('tick');
      if (was > 0 && this.clock === 0) this.sfx('stuck');
    }
    if (this.done) {
      this.doneT += dt;
      if (this.doneT >= 1.1 && !this.cleared) { this.cleared = true; this.s.completeLevel(); }
      return;
    }
    if (!this.anim && !moves(this.B, this.state).length && !this.stuckShown) {
      this.stuckShown = true;
      this.sfx('stuck');
    }
  }

  /** smooth looks only: turning, squash and bounce, splashes, blinks, dragonflies */
  cosmetics(dt) {
    this.faceA += angTo(this.faceA, FACE[this.face]) * (1 - Math.exp(-dt * 16));
    this.landT += dt;
    if (this.dip && (this.dip.t += dt) > 0.8) this.dip = null;
    if (this.rising && (this.rising.t += dt) > 0.35) this.rising = null;
    this.glowK = this.anim || this.done ? Math.max(0, this.glowK - dt * 8) : Math.min(1, this.glowK + dt * 3);
    for (const d of this.drops) { d.x += d.vx * dt; d.y += d.vy * dt; d.vz -= 520 * dt; d.z += d.vz * dt; }
    this.drops = this.drops.filter((d) => d.z > -1);
    if ((this.blinkT -= dt) < -0.12) this.blinkT = 2 + Math.random() * 3;
    if (this.anim) this.puffT = Math.max(this.puffT, 3);
    else if ((this.puffT -= dt) < 0) this.puffT = 5 + Math.random() * 5;
    this.puff = this.puffT < 0.6 ? Math.sin(this.puffT / 0.6 * Math.PI * 2) ** 2 : 0;
    for (const f of this.dflies) {
      if ((f.wait -= dt) > 0) { f.x += Math.sin(this.t * 9) * 0.15; continue; }
      const dx = f.tx - f.x, dy = f.ty - f.y, dist = Math.hypot(dx, dy);
      if (dist < 4) { f.wait = 0.6 + Math.random() * 2; f.tx = 30 + Math.random() * (W - 60); f.ty = TOP + 30 + Math.random() * (this.padY - TOP - 80); continue; }
      const sp = Math.min(dist, 260 * dt);
      f.x += dx / dist * sp; f.y += dy / dist * sp;
      f.a += angTo(f.a, Math.atan2(dy, dx)) * (1 - Math.exp(-dt * 12));
    }
  }

  // ── Drawing ─────────────────────────────────────────────────
  render(ctx) {
    const band = this.s.bands?.bottom || 0, bottom = H + band, T = this.tile, B = this.B, t = this.t;
    // the pond: deep water, lighter towards the middle
    const g = ctx.createRadialGradient(W / 2, (TOP + this.padY) / 2, 40, W / 2, (TOP + this.padY) / 2, 520);
    g.addColorStop(0, '#1d6f6a'); g.addColorStop(0.6, '#134e4a'); g.addColorStop(1, '#0b2f2c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, bottom);
    // light dappling the water
    ctx.fillStyle = 'rgba(204,251,241,.05)';
    for (let k = 0; k < 9; k++) {
      const x = (k * 97 + t * 8) % (W + 120) - 60, y = TOP + ((k * 131) % 520);
      ctx.beginPath(); ctx.ellipse(x, y, 60, 14, 0.3, 0, Math.PI * 2); ctx.fill();
    }
    // reeds and big leaves around the edge
    for (const r of this.reeds) {
      const x = r.side < 0 ? 6 + (r.x % 40) : W - 6 - (r.x % 40), y = TOP + (r.x * 1.7) % (this.padY - TOP);
      const sway = Math.sin(t * 1.2 + r.ph) * 4;
      ctx.strokeStyle = '#3f6212'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y + r.h); ctx.quadraticCurveTo(x + sway * 0.5, y + r.h / 2, x + sway, y); ctx.stroke();
      ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(x + sway, y + 6, 3, 9, 0, 0, Math.PI * 2); ctx.fill();   // a bulrush head
    }
    // ripples
    for (const r of this.ripples) {
      ctx.strokeStyle = r.col; ctx.globalAlpha = Math.max(0, 0.6 * (1 - r.t / 1.2)); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, 14 + r.t * 50, (14 + r.t * 50) * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // where the frog can hop: a soft line and a glowing ring on the pad
    const gk = this.glowK, can = gk <= 0 ? [] : DIR_NAMES.map((d) => target(B, this.state, d)).filter((i) => i >= 0);
    const fc = this.center(this.state.f);
    for (const i of can) {
      const c = this.center(i), a = (0.35 + 0.25 * Math.sin(t * 5)) * gk;
      ctx.strokeStyle = `rgba(253,224,71,${a * 0.5})`; ctx.lineWidth = 3; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.moveTo(fc.x, fc.y); ctx.lineTo(c.x, c.y); ctx.stroke(); ctx.setLineDash([]);
    }
    // the drifting pads' lanes: a channel in the water with the way the pad goes next
    for (const i of B.drift) if (!this.isSunk(i)) this.drawLane(ctx, i);
    // the pads
    for (let i = 0; i < B.pads.length; i++) {
      const sunk = this.isSunk(i), sq = this.sinking.find((q) => q.i === i), sk = sq && sq.t >= 0 ? sq : null;
      if (sunk && !sq || sk && sk.t > 0.8) { this.drawSunkMark(ctx, i); continue; }
      let k = sk ? Math.max(0, 1 - sk.t / 0.8) : 1;
      const rs = this.rising;
      if (rs && rs.i.includes(i)) k = Math.min(k, ease(clamp(rs.t / 0.35, 0, 1)));
      this.drawPad(ctx, i, k, can.includes(i) ? gk : 0, !!sk);
    }
    for (const b of this.bubbles) {
      if (b.t < 0) continue;
      ctx.strokeStyle = `rgba(204,251,241,${0.7 * (1 - b.t / 0.8)})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(b.x + b.dx * b.t, b.y - b.t * 14, 3 + b.t * 4, 0, Math.PI * 2); ctx.stroke();
    }
    // splash droplets
    ctx.fillStyle = 'rgba(204,251,241,.8)';
    for (const d of this.drops) { ctx.beginPath(); ctx.arc(d.x, d.y - d.z, 2, 0, Math.PI * 2); ctx.fill(); }
    // fireflies over the water
    for (const f of this.flies) {
      const x = f.x + Math.sin(t * 0.6 + f.ph) * 30, y = f.y + Math.cos(t * 0.5 + f.ph) * 20;
      ctx.fillStyle = `rgba(217,249,157,${0.3 + 0.3 * Math.sin(t * 3 + f.ph)})`;
      ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
    }
    this.drawFrog(ctx);
    for (const f of this.dflies) this.drawDragonfly(ctx, f);
    // the Iceman on a mossy rock at the pond's edge (he is following the emerald through the jungle):
    // he watches the frog, and cheers when it reaches the lotus
    {
      const rx = 34, ry = this.padY - 8;
      ctx.fillStyle = '#57534e'; ctx.beginPath(); ctx.ellipse(rx, ry + 2, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(132,204,22,.55)'; ctx.beginPath(); ctx.ellipse(rx - 6, ry - 3, 12, 4, -0.2, 0, Math.PI * 2); ctx.fill();
      drawIcemanCameo(ctx, rx, ry - 2, { h: 40, t: this.t, face: 1, cheer: this.done ? 1 : 0, say: this.done ? 'NICE!' : '', heat: 0.3 });
    }
    this.drawHud(ctx, bottom);
  }
  isSunk(i) { return Math.floor(this.state.sunk / 2 ** i) % 2 === 1; }

  drawSunkMark(ctx, i) {
    const c = this.center(i), T = this.tile;
    ctx.strokeStyle = 'rgba(167,243,208,.12)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, T * 0.3, T * 0.17, 0, 0, Math.PI * 2); ctx.stroke();
  }

  drawPad(ctx, i, k, glow, sinking) {
    const c = this.center(i), T = this.tile, look = this.padLook[i], lotus = i === this.B.lotus;
    const dip = this.dip && this.dip.i === i ? Math.sin(this.dip.t * 16) * Math.exp(-this.dip.t * 6) : 0;
    const r = T * 0.42 * (sinking ? 0.55 + 0.45 * k : k) * (1 - dip * 0.08);
    const bob = Math.sin(this.t * 1.5 + i) * 1.2 + (sinking ? (1 - k) * 8 : 0) + dip * 3;
    if (r < 0.5) return;
    ctx.save(); ctx.translate(c.x, c.y + bob);
    if (sinking) { ctx.rotate((1 - k) * 0.5 * (i % 2 ? 1 : -1)); ctx.scale(1, 0.45 + 0.55 * k); }   // tipping as it goes under
    if (glow) { ctx.fillStyle = `rgba(253,224,71,${(0.18 + 0.12 * Math.sin(this.t * 5)) * glow})`; ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = `rgba(0,0,0,${0.25 * k})`; ctx.beginPath(); ctx.ellipse(3, 4, r, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
    const kind = this.B.pads[i].k;
    if (kind === 'double') {                                           // a thick pad: a second leaf under it
      ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.arc(1.5, 5, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(187,247,208,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(1.5, 5, r, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    const pg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
    pg.addColorStop(0, lotus ? '#bef264' : '#86efac'); pg.addColorStop(1, lotus ? '#4d7c0f' : '#15803d');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, look.rot + 0.35, look.rot - 0.35 + Math.PI * 2); ctx.closePath(); ctx.fill();   // the notch
    ctx.strokeStyle = 'rgba(20,83,45,.5)'; ctx.lineWidth = 1.2;
    for (let v = 0; v < 7; v++) { const a = look.rot + 0.6 + v * 0.8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); ctx.stroke(); }
    // a wet shine along the rim
    ctx.strokeStyle = 'rgba(236,253,245,.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.9, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();
    if (lotus) {
      // the golden lotus: two rings of petals
      ctx.fillStyle = `rgba(253,224,71,${0.25 + 0.15 * Math.sin(this.t * 3)})`; ctx.beginPath(); ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2); ctx.fill();
      for (const [n, len, col] of [[8, r * 0.75, '#f9a8d4'], [6, r * 0.5, '#fde047']]) {
        for (let p = 0; p < n; p++) {
          const a = p / n * Math.PI * 2 + this.t * 0.2;
          ctx.fillStyle = col; ctx.save(); ctx.rotate(a);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -len * 0.3, len, 0); ctx.quadraticCurveTo(len * 0.5, len * 0.3, 0, 0); ctx.fill();
          ctx.restore();
        }
      }
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fill();
      for (let p = 0; p < 4; p++) {                                       // sparkles drifting up off the lotus
        const u = (this.t * 0.5 + p / 4) % 1, a = p * 1.7 + this.t * 0.3;
        ctx.fillStyle = `rgba(254,240,138,${Math.sin(u * Math.PI) * 0.9})`;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.3 - u * r * 1.1, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    } else if (kind) {
      this.drawKind(ctx, i, kind, r);
    } else if (look.flower) {
      ctx.fillStyle = '#fbcfe8'; for (let p = 0; p < 5; p++) { const a = p * 1.256; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 4 - r * 0.3, Math.sin(a) * 4 + r * 0.2, 4, 2.5, a, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(-r * 0.3, r * 0.2, 2, 0, Math.PI * 2); ctx.fill();
    }
    if (sinking) { ctx.fillStyle = `rgba(19,78,74,${(1 - k) * 0.85})`; ctx.beginPath(); ctx.arc(0, 0, r + 1, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  drawLane(ctx, i) {
    const p = this.B.pads[i], sq = laneSquares(p), T = this.tile;
    const c0 = { x: this.ox + (sq[0][0] + 0.5) * T, y: this.oy + (sq[0][1] + 0.5) * T };
    const c1 = { x: this.ox + (sq[sq.length - 1][0] + 0.5) * T, y: this.oy + (sq[sq.length - 1][1] + 0.5) * T };
    const r = T * 0.46, horiz = p.lane.ax === 'x';
    ctx.fillStyle = 'rgba(103,232,249,.07)'; ctx.strokeStyle = 'rgba(103,232,249,.28)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 6]);
    roundRect(ctx, Math.min(c0.x, c1.x) - r, Math.min(c0.y, c1.y) - r, Math.abs(c1.x - c0.x) + 2 * r, Math.abs(c1.y - c0.y) + 2 * r, r); ctx.fill(); ctx.stroke();
    ctx.setLineDash([]);
    // little current lines flowing the way the pad is going
    const dir = driftDir(p, this.tTo), [dx, dy] = DIRS[dir], len = Math.hypot(c1.x - c0.x, c1.y - c0.y) + 2 * r;
    ctx.strokeStyle = 'rgba(165,243,252,.22)'; ctx.lineWidth = 2;
    for (let q = 0; q < 4; q++) {
      const u = ((this.t * 0.35 + q / 4) % 1) * len - r, off = (q % 2 ? 1 : -1) * r * 0.55;
      const sx = (dx > 0 || dy > 0 ? Math.min(c0.x, c1.x) : Math.max(c0.x, c1.x)), sy = (dx > 0 || dy > 0 ? Math.min(c0.y, c1.y) : Math.max(c0.y, c1.y));
      const x = horiz ? sx + dx * u : sx + off, y = horiz ? sy + off : sy + dy * u;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx * 10, y + dy * 10); ctx.stroke();
    }
  }

  /** the marks of the pad types: a double pad's ring (and its crack), a frog-leap flower, a spinning whorl */
  drawKind(ctx, i, kind, r) {
    const t = this.t;
    if (kind === 'double') {
      ctx.strokeStyle = 'rgba(240,253,244,.55)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.stroke();               // a pale ring: "two of me"
      ctx.fillStyle = 'rgba(240,253,244,.8)'; ctx.font = `800 ${Math.round(r * 0.5)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const cr = this.cracks.find((q) => q.i === i), isCr = cracked(this.state, i) && (!cr || cr.t >= 0);
      if (!isCr) ctx.fillText('×2', 0, 1);
      else {
        const k = cr ? clamp(cr.t / 0.25, 0, 1) : 1, sh = cr && cr.t < 0.3 ? Math.sin(cr.t * 80) * 2 * (1 - cr.t / 0.3) : 0;
        ctx.translate(sh, 0);
        ctx.strokeStyle = '#052e16'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        const pts = [[-0.85, -0.2], [-0.4, 0.1], [-0.1, -0.25], [0.25, 0.15], [0.55, -0.05], [0.85, 0.25]];
        ctx.beginPath(); pts.forEach(([x, y], n) => { if (n / (pts.length - 1) <= k + 0.01) (n ? ctx.lineTo : ctx.moveTo).call(ctx, x * r, y * r); }); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-0.1 * r, -0.25 * r); ctx.lineTo(-0.05 * r, -0.6 * r * k); ctx.moveTo(0.25 * r, 0.15 * r); ctx.lineTo(0.3 * r, 0.55 * r * k); ctx.stroke();
        ctx.lineCap = 'butt';
      }
      ctx.textBaseline = 'alphabetic';
    } else if (kind === 'leap') {
      const pump = 1 + 0.08 * Math.sin(t * 4 + i);                                          // a springy frog-leap flower
      ctx.strokeStyle = '#3f6212'; ctx.lineWidth = 2;
      ctx.beginPath(); for (let q = 0; q <= 12; q++) { const y = r * 0.15 - q * r * 0.03 * pump, x = Math.sin(q * 1.6) * r * 0.12; q ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();   // a coiled stem
      ctx.save(); ctx.scale(pump, pump);
      for (let p = 0; p < 6; p++) {
        const a = p / 6 * Math.PI * 2 + t * 0.4;
        ctx.save(); ctx.rotate(a); ctx.fillStyle = p % 2 ? '#fb923c' : '#f97316';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * 0.3, -r * 0.24, r * 0.62, 0); ctx.quadraticCurveTo(r * 0.3, r * 0.24, 0, 0); ctx.fill(); ctx.restore();
      }
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#92400e'; for (let p = 0; p < 5; p++) { const a = p * 1.26; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.09, Math.sin(a) * r * 0.09, 1.3, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    } else if (kind === 'drift') {
      // a pad on the current: a wake and an arrow the way it goes next
      const dir = driftDir(this.B.pads[i], this.tTo), a = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[dir];
      ctx.save(); ctx.rotate(a);
      ctx.strokeStyle = 'rgba(224,242,254,.5)'; ctx.lineWidth = 1.5;
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-r * 1.05, sd * r * 0.5); ctx.quadraticCurveTo(-r * 1.35, sd * r * 0.9, -r * 1.6, sd * r * 1.05); ctx.stroke(); }   // the wake
      const bob = Math.sin(this.t * 4) * 2;
      ctx.fillStyle = 'rgba(103,232,249,.95)'; ctx.strokeStyle = '#155e75'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(r * 0.55 + bob, 0); ctx.lineTo(r * 0.05 + bob, -r * 0.32); ctx.lineTo(r * 0.05 + bob, -r * 0.12); ctx.lineTo(-r * 0.45 + bob, -r * 0.12);
      ctx.lineTo(-r * 0.45 + bob, r * 0.12); ctx.lineTo(r * 0.05 + bob, r * 0.12); ctx.lineTo(r * 0.05 + bob, r * 0.32); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else if (kind === 'spin') {
      const fx = this.spinFx && this.spinFx.i === i ? this.spinFx.t : 9;
      const rot = t * 0.9 + (fx < 0.5 ? Math.sin(fx / 0.5 * Math.PI / 2) * Math.PI / 2 : 0);
      ctx.save(); ctx.rotate(rot);
      ctx.strokeStyle = 'rgba(165,243,252,.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let a = 0; a < 2; a++) {                                                           // two clockwise arrows round a whorl
        ctx.save(); ctx.rotate(a * Math.PI);
        ctx.beginPath(); ctx.arc(0, 0, r * 0.58, -0.2, Math.PI * 0.75); ctx.stroke();
        const ex = Math.cos(Math.PI * 0.75) * r * 0.58, ey = Math.sin(Math.PI * 0.75) * r * 0.58;
        ctx.fillStyle = 'rgba(165,243,252,.9)'; ctx.beginPath(); ctx.moveTo(ex - 6, ey - 4); ctx.lineTo(ex + 3, ey + 7); ctx.lineTo(ex + 6, ey - 6); ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(8,145,178,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); for (let q = 0; q <= 30; q++) { const a = q * 0.42, rr = q / 30 * r * 0.32; q ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(0, 0); } ctx.stroke();
      ctx.lineCap = 'butt'; ctx.restore();
    }
  }

  drawFrog(ctx) {
    const T = this.tile, a = this.anim;
    let c = this.center(this.state.f), lift = 0, crouch = 0;
    if (a) {
      // crouch, leap (eased across, stretched along the way), then land
      const k = clamp(a.t / HOP_T, 0, 1), u = ease(clamp((k - 0.14) / 0.76, 0, 1)), p = this.center(a.from), q = this.center(a.to);
      c = { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u };
      lift = (k > 0.14 && k < 0.9 ? Math.sin(u * Math.PI) : 0) * (a.big ? 1.6 : 1);
      crouch = k < 0.14 ? Math.sin(k / 0.14 * Math.PI / 2) : 0;
    }
    if (this.done) lift = Math.abs(Math.sin(this.doneT * 9)) * 0.45 * Math.max(0, 1 - this.doneT);   // a happy bounce on the lotus
    if (this.nudge) { const [dx, dy] = DIRS[this.nudge.d]; const w = Math.sin(this.nudge.t / 0.15 * Math.PI); c = { x: c.x + dx * 5 * w, y: c.y + dy * 5 * w }; }
    const land = this.landT < 0.4 ? Math.sin(this.landT / 0.4 * Math.PI * 2) * Math.exp(-this.landT * 7) : 0;
    const dip = this.dip && this.dip.i === this.state.f && !a ? Math.sin(this.dip.t * 16) * Math.exp(-this.dip.t * 6) * 3 : 0;
    const breathe = a ? 0 : Math.sin(this.t * 2.4) * 0.02;
    const S = T / 70 * (1 + lift * 0.35);
    const sy = 1 - 0.16 * crouch + 0.2 * lift - 0.2 * land + breathe, sx = 1 + 0.12 * crouch - 0.08 * lift + 0.16 * land - breathe * 0.5;
    const gold = this.s.gold;
    // shadow on the water while in the air
    ctx.fillStyle = `rgba(0,0,0,${0.25 - lift * 0.1})`; ctx.beginPath(); ctx.ellipse(c.x + 3 + lift * 6, c.y + 6 + lift * 12, 20 * S * (1 - lift * 0.25), 15 * S * (1 - lift * 0.25), 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(c.x, c.y - lift * 16 + dip); ctx.rotate(this.faceA); ctx.scale(S * sx, S * sy);
    const body = gold ? '#f59e0b' : '#22c55e', dark = gold ? '#b45309' : '#15803d', belly = gold ? '#fde68a' : '#bbf7d0';
    // legs: tucked in on a pad, kicked out behind in the air
    ctx.fillStyle = dark;
    const kick = lift * 14 - crouch * 3;
    for (const sd of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(sd * 16, 10 + kick, 7, 12 + kick * 0.6, sd * (0.5 - lift * 0.4), 0, Math.PI * 2); ctx.fill();   // back legs
      ctx.beginPath(); ctx.ellipse(sd * 22, 18 + kick * 1.3, 8, 4, sd * 0.3, 0, Math.PI * 2); ctx.fill();                          // webbed feet
      ctx.beginPath(); ctx.ellipse(sd * 13, -10 - lift * 6, 4, 8, sd * -0.4, 0, Math.PI * 2); ctx.fill();                            // front legs
    }
    // body and spots
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 2, 17, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark; for (const [x, y, r] of [[-6, 8, 3], [7, 4, 2.5], [2, 14, 2]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = belly; ctx.beginPath(); ctx.ellipse(0, -8, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
    // head and the big eyes on top
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -12, 15, 11, 0, 0, Math.PI * 2); ctx.fill();
    for (const sd of [-1, 1]) {
      ctx.fillStyle = body; ctx.beginPath(); ctx.arc(sd * 9, -18, 7, 0, Math.PI * 2); ctx.fill();
      if (this.blinkT < 0 && !a) { ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sd * 9 - 4, -19); ctx.lineTo(sd * 9 + 4, -19); ctx.stroke(); continue; }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sd * 9, -19, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(sd * 9, -20.5, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sd * 9 + 1, -21.5, 0.9, 0, Math.PI * 2); ctx.fill();
    }
    if (this.puff > 0.02) { ctx.fillStyle = `rgba(254,249,195,${0.85 * this.puff})`; ctx.beginPath(); ctx.ellipse(0, -22, 7 * this.puff, 5 * this.puff, 0, 0, Math.PI * 2); ctx.fill(); }   // throat puffing out
    ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -11, 6, 0.2 * Math.PI, 0.8 * Math.PI, true); ctx.stroke();   // a smile (seen from above, at the front)
    ctx.restore();
  }

  drawDragonfly(ctx, f) {
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a);
    const flap = Math.sin(this.t * 60) * 0.25;
    ctx.fillStyle = 'rgba(224,242,254,.35)';
    for (const [x, sd] of [[2, -1], [2, 1], [-3, -1], [-3, 1]]) { ctx.beginPath(); ctx.ellipse(x, sd * 7, 3, 8, sd * (0.3 + flap), 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = f.col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-14, 0); ctx.stroke();
    ctx.fillStyle = f.col; ctx.beginPath(); ctx.arc(7, 0, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawHud(ctx, bottom) {
    const left = this.B.pads.length - 1 - popcount(this.state.sunk);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; roundRect(ctx, 14, 12, W - 28, 40, 20); ctx.fill();
    ctx.fillStyle = '#ecfdf5'; ctx.font = '700 17px system-ui'; ctx.textAlign = 'center';
    const clk = !this.clockMax ? '' : this.clock > 0 ? `   ·   🪷 ${Math.ceil(this.clock)}s` : '   ·   🪷 time up';
    ctx.fillText(this.done ? 'The lotus! 🪷' : `Pads left: ${left}   ·   Hops: ${this.hops}${clk}`, W / 2, 36);
    if (this.stuckShown && !this.done) {
      ctx.fillStyle = 'rgba(0,0,0,.55)'; roundRect(ctx, 60, this.padY - 52, W - 120, 38, 19); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.font = '700 15px system-ui';
      const how = this.undoLeft > 0 ? 'Undo or Restart' : 'Restart';
      ctx.fillText(this.state.f === this.B.lotus ? `On the lotus too soon! ${how}` : `No hops left! ${how}`, W / 2, this.padY - 27);
    } else if (this.noUndoT > 0 && !this.done) {
      ctx.fillStyle = 'rgba(0,0,0,.55)'; roundRect(ctx, 60, this.padY - 52, W - 120, 38, 19); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.font = '700 15px system-ui';
      ctx.fillText('No undos left: RESTART gives them back', W / 2, this.padY - 27);
    }
    // the lotus clock: a bar along the bottom of the top pill
    if (this.clockMax) {
      const k = this.clock / this.clockMax, low = this.clock > 0 && this.clock <= 10;
      ctx.fillStyle = 'rgba(255,255,255,.1)'; roundRect(ctx, 34, 47, W - 68, 5, 2.5); ctx.fill();
      if (k > 0) { ctx.fillStyle = low ? `rgba(251,113,133,${0.7 + 0.3 * Math.sin(this.t * 12)})` : '#f9a8d4'; roundRect(ctx, 34, 47, (W - 68) * k, 5, 2.5); ctx.fill(); }
    }
    for (const [k, b] of Object.entries(this.btn)) {
      const off = !this.history.length || this.done || (k === 'undo' && this.undoLeft <= 0);
      ctx.fillStyle = off ? 'rgba(255,255,255,.08)' : k === 'undo' ? '#0f766e' : '#7c2d12';
      roundRect(ctx, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 16); ctx.fill();
      ctx.fillStyle = off ? 'rgba(255,255,255,.35)' : '#fff'; ctx.font = '700 18px system-ui';
      if (k === 'undo') ctx.fillText(this.undoLeft < Infinity ? `↶ UNDO ×${this.undoLeft}` : '↶ UNDO', b.x, b.y + 6);
      else { ctx.fillText('⟲ RESTART', b.x, b.y + 1); ctx.font = '700 11px system-ui'; ctx.fillStyle = off ? 'rgba(255,255,255,.3)' : '#fecaca'; ctx.fillText(`costs ${RESTART_PTS * this.level} points`, b.x, b.y + 18); }
    }
  }
}
