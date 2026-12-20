// ─────────────────────────────────────────────────────────────
//  FROST CATAPULT — Zone 8 · Ember Keep
//  The Fire King's imps hold the ice keep. Below its walls the Iceman winds a snow catapult:
//  roll a snowball (small and fast, or big and heavy), drag back to aim, let go. A snowball
//  FREEZES what it hits into one brittle lump of ice; the next one SHATTERS it. Freeze every imp.
//
//  world.js holds the rules and the levels, physics.js the physics, bot.js the bots' plan.
//  This file draws it and reads the controls.
// ─────────────────────────────────────────────────────────────
import { runGame, clamp } from '../../assets/js/engine.js';
import { drawIceman, PAL } from '../magma-escape/art.js';
import {
  Sim, TURN_T, isIce, FINAL_LEVEL, GROUND_Y, FIELD_W, LAUNCH, ROLL_MIN, ROLL_MAX, ROLL_T, MIN_PULL, PTS, STEP, partWorld, freezeR, vmaxFor,
} from './world.js';

const ID = 'frost-catapult';
const W = 800, H = 450;
const PULL_PX = 150;                 // how far a drag goes for a full pull (screen px)
const ARM = 74;                      // catapult arm, pivot to cup (world px)
const ARM_FIRE = -1.0;               // arm angle (from +x, y down) where it lets go: up and forward
const PIVOT = { x: LAUNCH.x - ARM * Math.cos(ARM_FIRE), y: LAUNCH.y - ARM * Math.sin(ARM_FIRE) };
const ICEMAN_X = PIVOT.x + 66;          // he stands to the right of the frame, facing his winch
const ROLL_KEYS = new Set(['KeyR', 'ShiftLeft', 'ShiftRight']);
const ZOOM_FLY = 1.5;                // the camera rides along with a snowball in flight
const ZOOM_SLOW = 2.0;               // …and closes right in for the slow-motion moment before a hit
const SLOW_K = 0.25;                 // how slow slow motion is (a quarter speed)
const SLOW_HIT_T = 0.5;              // real seconds of slow motion just before a snowball hits an imp or ice
const SLOW_SHATTER_T = 0.35;         // …and when something big shatters
const REPLAY_MAX = 5;                // seconds a replay may run (any tap skips it)

// ── The campaign: the keep in four parts, five levels each, from the gate to the inner keep ──
const PARTS = [
  { name: 'The Gatehouse', short: 'GATEHOUSE', from: 1, to: 5 },
  { name: 'The Outer Walls', short: 'OUTER WALLS', from: 6, to: 10 },
  { name: 'The Great Hall', short: 'GREAT HALL', from: 11, to: 15 },
  { name: 'The Inner Keep', short: 'INNER KEEP', from: 16, to: 20 },
];
const partOf = (L) => Math.max(0, PARTS.findIndex((p) => L >= p.from && L <= p.to));
const MAP_T = 2.6, MAP_FALL_T = 4.2, MAP_INTRO_T = 3.4;   // seconds the keep map shows (any tap skips it)
// where each level sits on the map: a road winding up from the gate (bottom left) to the inner keep (top right)
const MAP_PTS = Array.from({ length: 20 }, (_, i) => ({ x: 84 + i * 30 + Math.floor(i / 5) * 24, y: 372 - i * 8.5 + Math.sin(i * 1.4) * 13 }));
const MAP_WARDS = PARTS.map((p) => {
  const pts = MAP_PTS.slice(p.from - 1, p.to);
  return { x0: Math.min(...pts.map((q) => q.x)) - 16, x1: Math.max(...pts.map((q) => q.x)) + 16, y0: Math.min(...pts.map((q) => q.y)) - 26, y1: Math.max(...pts.map((q) => q.y)) + 20 };
});
const MAP_PINES = [[60, 250, 1], [84, 268, 0.8], [62, 300, 0.9], [210, 150, 1], [240, 170, 0.8], [300, 130, 1], [470, 120, 0.9], [380, 360, 1], [420, 390, 0.8], [520, 340, 1.1], [560, 370, 0.9], [640, 290, 1], [700, 320, 0.9], [740, 300, 1], [600, 400, 0.8], [250, 400, 0.9], [300, 380, 0.8]];
const MAP_TOWERS = MAP_WARDS.map((w) => ({ x: (w.x0 + w.x1) / 2, y: w.y0 - 40 }));

const LEVEL_INFO = {
  1: 'Drag back anywhere to aim, let go to fire. Hit the imp!',
  2: 'Hold ROLL (or R) to roll a bigger snowball: slower, heavier, more frost.',
  3: 'A snowball freezes what it hits; hit the ice again to shatter it. Careful: imps breathe fire and melt frozen wood next to them!',
  4: 'Ice blocks shatter at one hit. An imp that falls hard freezes too.',
  5: 'Imps run away from where your last snowball landed. Watch where they go!',
  6: 'Freeze the posts under an imp, then shatter them.',
  7: 'Imps can thaw a frozen friend next to them. Shatter the frozen ones, or knock them away!',
  10: 'Halfway into the keep: now the imps build crates to hide behind.',
  15: 'The inner keep. Make every snowball count.',
};

runGame({
  id: ID,
  width: W, height: H,
  lives: 3,
  extend: { maxH: 860, topShare: 0 },
  finalLevel: FINAL_LEVEL,
  bonusLevels: [],
  comboWindow: 8,
  comboStep: 2,
  maxMultiplier: 4,
  music: { bpm: 104, style: 'minor', lead: 'triangle' },
  winTitle: 'The keep is yours again!',
  clearText: 'KEEP RETAKEN!',
  levelClearPoints: (level) => level * 100,
  levelInfo: (level) => {
    const p = PARTS[partOf(level)], tip = LEVEL_INFO[level] || 'More imps, taller towers. Freeze them all!';
    return level === p.from ? `${p.name}! ${tip}` : `${p.name}, ${level - p.from + 1} of 5. ${tip}`;
  },
  titleHint: 'Roll a snowball, drag back to aim, let go. Freeze every imp.',
  create: (shell) => new FrostCatapult(shell),
});

// ── Sounds (all synthesised) ─────────────────────────────────
const SFX = {
  creak: (S, k) => S.tone({ freq: 110 + k * 90, dur: 0.05, type: 'sawtooth', vol: 0.025 }),
  roll: (S, k) => S.noise({ dur: 0.07, vol: 0.03 + k * 0.03, freq: 700 + k * 500, type: 'lowpass' }),
  fire: (S, k) => { S.noise({ dur: 0.18, vol: 0.12, freq: 900, to: 300, type: 'bandpass' }); S.tone({ freq: 160, to: 60, dur: 0.16, type: 'triangle', vol: 0.12 + k * 0.05 }); },
  whoosh: (S) => S.noise({ dur: 0.35, vol: 0.05, freq: 2500, to: 600, type: 'bandpass' }),
  thud: (S, k) => { S.noise({ dur: 0.1, vol: 0.06 + k * 0.08, freq: 500, type: 'lowpass' }); S.tone({ freq: 120, to: 70, dur: 0.1, type: 'sine', vol: 0.05 + k * 0.05 }); },
  freeze: (S) => { S.tone({ freq: 1300, to: 2600, dur: 0.22, type: 'sine', vol: 0.08 }); S.noise({ dur: 0.35, vol: 0.12, freq: 7000, type: 'highpass' }); S.tone({ freq: 2093, dur: 0.3, type: 'triangle', vol: 0.03, delay: 0.08 }); },
  impFreeze: (S, k = 0) => { [0, 4, 7].forEach((d, i) => S.tone({ freq: S.note(81 + d + (k % 5)), dur: 0.12, type: 'triangle', vol: 0.06, delay: i * 0.05 })); S.noise({ dur: 0.2, vol: 0.06, freq: 5000, type: 'highpass' }); },
  shatter: (S, k = 1) => { for (let i = 0; i < 6; i++) S.tone({ freq: S.note(86 + ((i * 7) % 12)), dur: 0.08, type: 'triangle', vol: 0.04 + 0.02 * Math.min(k, 3), delay: i * 0.025 }); S.noise({ dur: 0.35, vol: 0.16, freq: 6500, to: 2500, type: 'highpass' }); S.tone({ freq: 220, to: 90, dur: 0.15, type: 'square', vol: 0.04 }); },
  splat: (S) => S.noise({ dur: 0.12, vol: 0.08, freq: 1200, type: 'lowpass' }),
  snap: (S) => { S.noise({ dur: 0.08, vol: 0.12, freq: 1800, type: 'bandpass' }); S.tone({ freq: 300, to: 140, dur: 0.07, type: 'square', vol: 0.05 }); },
  squeak: (S) => [0, 5].forEach((d, i) => S.tone({ freq: S.note(84 + d), dur: 0.05, type: 'square', vol: 0.025, delay: i * 0.05 })),
  turn: (S) => [0, 3, 6].forEach((d, i) => S.tone({ freq: S.note(62 + d), dur: 0.1, type: 'square', vol: 0.04, delay: i * 0.09 })),
  breath: (S) => { S.noise({ dur: 0.7, vol: 0.09, freq: 900, to: 2400, type: 'bandpass' }); S.tone({ freq: 90, to: 140, dur: 0.6, type: 'sawtooth', vol: 0.025 }); },
  hiss: (S) => { S.noise({ dur: 0.55, vol: 0.12, freq: 6000, to: 3000, type: 'highpass' }); S.tone({ freq: 1400, to: 500, dur: 0.4, type: 'sine', vol: 0.03 }); },
  rescue: (S) => { [0, 4, 7, 12].forEach((d, i) => S.tone({ freq: S.note(67 + d), dur: 0.09, type: 'square', vol: 0.045, delay: i * 0.06 })); S.noise({ dur: 0.3, vol: 0.08, freq: 1500, type: 'bandpass' }); },
  patter: (S) => [0, 1, 2, 3].forEach((i) => S.noise({ dur: 0.03, vol: 0.035, freq: 1800, type: 'bandpass', delay: i * 0.08 })),
  hammer: (S) => [0, 0.16, 0.32].forEach((d) => { S.noise({ dur: 0.05, vol: 0.09, freq: 1200, type: 'bandpass', delay: d }); S.tone({ freq: 240, to: 150, dur: 0.05, type: 'square', vol: 0.04, delay: d }); }),
  slowmo: (S) => { S.tone({ freq: 180, to: 70, dur: 0.6, type: 'sine', vol: 0.06 }); S.noise({ dur: 0.6, vol: 0.04, freq: 400, to: 150, type: 'lowpass' }); },
  replay: (S) => [0, 7, 12].forEach((d, i) => S.tone({ freq: S.note(76 + d), dur: 0.12, type: 'triangle', vol: 0.05, delay: i * 0.07 })),
  march: (S) => [0, 0.18, 0.36, 0.54].forEach((d, i) => S.noise({ dur: 0.05, vol: 0.05, freq: 900 + i * 60, type: 'bandpass', delay: d })),
  flagfall: (S) => { S.tone({ freq: 400, to: 90, dur: 0.6, type: 'triangle', vol: 0.06 }); S.noise({ dur: 0.25, vol: 0.12, freq: 500, type: 'lowpass', delay: 0.55 }); },
  fanfare: (S) => [0, 4, 7, 12, 7, 12].forEach((d, i) => S.tone({ freq: S.note(72 + d), dur: i === 5 ? 0.5 : 0.14, type: 'triangle', vol: 0.07, delay: i * 0.13 })),
  nope: (S) => S.tone({ freq: 220, to: 160, dur: 0.18, type: 'triangle', vol: 0.06 }),
};

// ── Colours ──────────────────────────────────────────────────
const WOOD = { fill: '#9a6634', light: '#c08a4e', dark: '#5e3a1a', grain: 'rgba(60,32,12,0.35)' };
const ICE = { fill: 'rgba(150,215,250,0.78)', light: 'rgba(235,250,255,0.9)', dark: 'rgba(60,130,190,0.9)', rim: '#e8f8ff' };
const INK = '#1b2433';

class FrostCatapult {
  constructor(s) {
    this.s = s;
    this.t = 0;
    this.flakes = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.7, ph: Math.random() * 6 }));
    this.listen();
    this.startLevel(1, { quiet: true });
  }

  // ── Level flow ──
  startLevel(level, { quiet = false } = {}) {
    this.level = level;
    this.sim = new Sim(level);
    this.parts = [];                      // shards, snow, frost rings, sparks (world coordinates, cosmetic)
    this.aim = this.aim || { angle: 0.62, pull: 0 };
    this.aim.pull = 0;
    this.r = ROLL_MIN; this.rolling = false; this.rollT = 0;
    this.drag = null; this.rollPtr = null;
    this.armK = 0;                        // 0 at rest … 1 fully wound back
    this.swing = 0;                       // the arm's throw after a shot (1 → 0)
    this.outcome = null; this.outT = 0;
    this.shotsFired = 0; this.shotImps = 0; this.flawShot = true;
    this.lastFlightT = 0;
    // the camera starts on the keep, then pulls back to show the whole field
    const st = this.structCentre();
    this.cam = { x: st, y: GROUND_Y - 120, z: 1.15 };
    this.intro = 1.2;
    this.impsAtStart = this.sim.impCount;
    this.trail = [];
    this.ts = 1; this.slowT = 0; this.slowUsed = false;   // slow motion (cosmetic: it only slows the clock)
    this.shotRec = null; this.bestShot = null;            // the shot most worth a replay
    this.replay = null; this.replayDone = false;
    this.bonusDone = false; this.mapDone = false;
    // a new run opens on the keep map
    this.map = level === 1 && !quiet ? { kind: 'intro', t: 0, dur: MAP_INTRO_T, at: 1, to: 1, fall: -1 } : null;
    this.flash = 0;
  }
  onLifeLost() { this.startLevel(this.level, { quiet: true }); }
  structCentre() {
    const xs = this.sim.world.bodies.filter((b) => !b.static).map((b) => b.x);
    return xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : FIELD_W * 0.7;
  }

  // ── Controls ──
  listen() {
    if (typeof addEventListener !== 'function') return;
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (ROLL_KEYS.has(e.code) && this.s.state === 'playing') { this.keyRoll = true; e.preventDefault(); }
    });
    addEventListener('keyup', (e) => { if (ROLL_KEYS.has(e.code)) this.keyRoll = false; });
    addEventListener('blur', () => { this.keyRoll = false; });
    addEventListener('pointercancel', (e) => {
      if (this.rollPtr === e.pointerId) this.rollPtr = null;
      if (this.drag && this.drag.id === e.pointerId) this.drag = null;
    });
  }
  /** The ROLL button: top left under the snowballs (clear of the catapult), or in the band below the scene on a tall phone. */
  rollBtn() {
    const b = this.s.bands?.bottom || 0;
    if (b >= 150) return { x: 90, y: H + b * 0.45, r: 48 };
    return { x: 58, y: 112, r: 32 };
  }
  onAction(a, x, y) {
    const s = this.s;
    if (this.map) { if (a === 'press' || a === 'action') this.map.t = Math.max(this.map.t, this.map.dur); return; }
    if (this.replay) { if (a === 'press' || a === 'action') this.endReplay(); return; }
    if (a === 'action') { this.tryFire(); return; }
    if (a === 'press' && x !== undefined) {
      const rb = this.rollBtn();
      if (Math.hypot(x - rb.x, y - rb.y) < rb.r + 10) { this.rollPtr = this.lastPointerId(); this.rolling = true; return; }
      this.drag = { x0: x, y0: y, x, y, id: this.lastPointerId() };
      return;
    }
    if (a === 'release') {
      if (this.rollPtr != null && !s.input.pointers?.has?.(this.rollPtr)) this.rollPtr = null;
      if (this.drag && (this.drag.id == null || !s.input.pointers?.has?.(this.drag.id))) {
        const d = this.drag; this.drag = null;
        if (this.aim.pull >= MIN_PULL) this.tryFire();
        else { this.aim.pull = 0; void d; }
      }
    }
  }
  lastPointerId() {
    const ps = this.s.input.pointers;
    if (!ps || !ps.size) return null;
    let id = null, t = -Infinity;
    for (const [k, q] of ps) if ((q.t ?? 0) >= t) { t = q.t ?? 0; id = k; }
    return id;
  }
  onPointerMove(x, y, down) {
    const d = this.drag;
    if (!d || !down) return;
    d.x = x; d.y = y;
    const dx = d.x0 - x, dy = d.y0 - y, len = Math.hypot(dx, dy);
    if (len < 6) return;
    this.aim.pull = clamp(len / PULL_PX, 0, 1);
    this.aim.angle = clamp(Math.atan2(-dy, dx), -0.5, 1.45);
  }
  tryFire() {
    const sim = this.sim;
    if (this.outcome || this.intro > 0.3) return;
    if (!sim.ready()) { if (sim.shotsLeft > 0 && !sim.ball) this.sfx('nope'); return; }
    let pull = this.aim.pull;
    if (pull < MIN_PULL) { if (this.drag) return; pull = this.aim.pull = 0.75; }   // Space with no pull: a medium throw
    this.closeShot();
    const start = sim.clone();
    sim.fire(this.aim.angle, pull, this.r);
    this.shotRec = { start, angle: this.aim.angle, pull, r: this.r, before: sim.frozenCount(), shatters: 0 };
    this.slowUsed = false;
    this.sfx('fire', pull); this.sfx('whoosh');
    this.swing = 1; this.armK = 0;
    this.shotsFired++; this.shotImps = 0;
    this.lastShot = { angle: this.aim.angle, pull, r: this.r };
    this.r = ROLL_MIN; this.rollT = 0;
    this.aim.pull = 0;
    this.trail = [];
  }

  // ── Play ──
  update(dt) {
    if (this.map) { this.updateMap(dt); return; }
    if (this.replay) { this.updateReplay(dt); return; }
    const s = this.s, sim = this.sim, inp = s.input;
    this.t += dt;
    if (this.intro > 0) this.intro -= dt;
    // keyboard aim: ↑ ↓ raise and lower, ← pulls back harder, → eases off
    if (!this.drag) {
      if (inp.isDown('up')) this.aim.angle = clamp(this.aim.angle + 0.8 * dt, -0.5, 1.45);
      if (inp.isDown('down')) this.aim.angle = clamp(this.aim.angle - 0.8 * dt, -0.5, 1.45);
      if (inp.isDown('left')) this.aim.pull = clamp(this.aim.pull + 0.55 * dt, 0, 1);
      if (inp.isDown('right')) this.aim.pull = clamp(this.aim.pull - 0.55 * dt, 0, 1);
    }
    // rolling the snowball bigger (only while one is waiting in the cup)
    if (this.rollPtr != null && !inp.pointers?.has?.(this.rollPtr)) this.rollPtr = null;
    this.rolling = (this.keyRoll || this.rollPtr != null) && !sim.ball && sim.shotsLeft > 0 && !this.outcome;
    if (this.rolling && this.r < ROLL_MAX) {
      this.r = Math.min(ROLL_MAX, this.r + (ROLL_MAX - ROLL_MIN) / ROLL_T * dt);
      this.rollT += dt;
      if (Math.floor(this.rollT * 8) !== Math.floor((this.rollT - dt) * 8)) this.sfx('roll', (this.r - ROLL_MIN) / (ROLL_MAX - ROLL_MIN));
      if (Math.random() < dt * 30) this.spark(LAUNCH.x - 6 + (Math.random() - 0.5) * this.r * 2, this.cupPos().y + this.r * 0.6, { kind: 'snow', vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 60, life: 0.5, size: 1.5 + Math.random() * 1.5 });
    }
    // the arm winds back with the pull, creaking
    const goal = sim.ready() || !sim.ball ? this.aim.pull : 0;
    const was = this.armK;
    this.armK += (goal - this.armK) * Math.min(1, dt * 14);
    if (Math.floor(this.armK * 10) !== Math.floor(was * 10) && this.armK > was) this.sfx('creak', this.armK);
    if (this.swing > 0) this.swing = Math.max(0, this.swing - dt * 2.2);

    // the world
    this.stepWorld(sim, dt);
    if (sim.ball) { this.trail.push({ x: sim.ball.x, y: sim.ball.y }); if (this.trail.length > 18) this.trail.shift(); this.lastFlightT = 0; }
    else this.lastFlightT += dt;

    // the end of a level
    if (!this.outcome) {
      if (sim.won()) { this.outcome = 'won'; this.outT = 0; }
      else if (sim.lost()) { this.outcome = 'lost'; this.outT = 0; }
    } else {
      this.outT += dt;
      if (this.outcome === 'won' && this.outT > 0.9 && (sim.settled() || this.outT > 3) && !this.replayDone) {
        this.replayDone = true;
        this.closeShot();
        if (this.worthReplay(this.bestShot)) { this.startReplay(this.bestShot); return; }
      }
      if (this.outcome === 'won' && this.outT > 0.9 && (sim.settled() || this.outT > 3) && !this.bonusDone) {
        this.bonusDone = true; this.bonusT = this.outT;
        const left = sim.shotsLeft;
        if (left > 0) {
          const p = this.toScreen(LAUNCH.x + 40, LAUNCH.y - 60);
          s.award(PTS.shot * this.level * left, p.x, p.y, { color: '#bae6fd', size: 22 });
          s.fx.text(W / 2, H * 0.3, `${left} SNOWBALL${left > 1 ? 'S' : ''} SPARE!`, { color: '#e0f2fe', size: 24, life: 1.2 });
        }
        if (this.shotsFired === 1 && this.impsAtStart >= 2) s.unlock('oneshot');
        if (this.level >= FINAL_LEVEL) s.unlock('alllevels');
      }
      // then the keep map: on to the next level (and a banner falls when a part of the keep is retaken)
      if (this.outcome === 'won' && this.bonusDone && !this.mapDone && this.outT > this.bonusT + (sim.shotsLeft > 0 ? 1.1 : 0.2)) {
        this.mapDone = true;
        const L = this.level, fall = PARTS.findIndex((p) => p.to === L);
        this.map = { kind: 'advance', t: 0, dur: fall >= 0 ? MAP_FALL_T : MAP_T, at: L, to: Math.min(FINAL_LEVEL, L + 1), fall };
        return;
      }
      if (this.outcome === 'won' && this.mapDone && !this.map) {
        this.outcome = 'done';
        s.completeLevel();
      } else if (this.outcome === 'lost' && this.outT > 0.6) {
        this.outcome = 'done';
        s.fx.text(W / 2, H * 0.36, 'OUT OF SNOWBALLS!', { color: '#fca5a5', size: 30, life: 1.2 });
        s.hurt();
      }
    }
    this.updateParts(dt);
    this.updateCamera(dt);
  }
  idle(dt) {
    this.t += dt;
    this.updateParts(dt);
    if (this.cam) this.updateCamera(dt);
  }

  onEvent(e) {
    const s = this.replay ? this.replayShell : this.s, L = this.level;
    switch (e.type) {
      case 'freeze': {
        this.sfx('freeze');
        this.flash = Math.max(this.flash, 0.08);
        this.spark(e.x, e.y, { kind: 'ring', r0: 6, r1: e.R, life: 0.45 });
        for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 160; this.spark(e.x, e.y, { kind: 'frost', vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.5 + Math.random() * 0.5, size: 1.5 + Math.random() * 2 }); }
        s.fx.shake(2 + e.R / 25, 0.15);
        break;
      }
      case 'impFreeze': {
        this.sfx('impFreeze', this.shotImps);
        this.shotImps++;
        const p = this.toScreen(e.x, e.y - 24);
        s.award(PTS.freeze * L, p.x, p.y, { chain: true, color: '#7dd3fc', size: 22 });
        if (e.how === 'ko') s.fx.text(p.x, p.y - 22, 'KNOCKED COLD!', { color: '#e0f2fe', size: 15, life: 0.9 });
        if (e.how === 'moat') s.fx.text(p.x, p.y - 22, 'SPLASH!', { color: '#e0f2fe', size: 15, life: 0.9 });
        s.unlock('firstfreeze');
        if (this.shotImps >= 2) s.unlock('double');
        for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2; this.spark(e.x, e.y, { kind: 'ember', vx: Math.cos(a) * 60, vy: Math.sin(a) * 60 - 50, life: 0.4 + Math.random() * 0.3, size: 2 }); }
        break;
      }
      case 'shatter': {
        this.sfx('shatter', e.parts.length);
        if (this.shotRec && !this.replay) this.shotRec.shatters += e.parts.length;
        if (e.parts.length >= 4 || e.imps) this.slowDown(SLOW_SHATTER_T);
        this.flash = Math.max(this.flash, 0.12);
        for (const p of e.parts) this.shards(p, e);
        s.fx.shake(3 + Math.min(6, e.parts.length), 0.25);
        const p = this.toScreen(e.x, e.y);
        if (e.imps) {
          s.award(PTS.shatterImp * L * e.imps, p.x, p.y - 16, { color: '#e0f2fe', size: 20 });
          s.unlock('shatter');
        } else s.award(PTS.shatter * L * e.parts.length, p.x, p.y, { color: '#bae6fd', size: 16 });
        break;
      }
      case 'snap': this.sfx('snap'); for (let i = 0; i < 10; i++) this.spark(e.x, e.y, { kind: 'splinter', vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 180, life: 0.8, size: 2 + Math.random() * 3, rot: Math.random() * 6 }); s.award(PTS.snap * L, undefined, undefined); break;
      case 'splat': this.sfx('splat'); this.snowPuff(e.x, e.y, e.r, 14); break;
      case 'poof': this.snowPuff(e.x, e.y, e.r, 20); break;
      case 'fire': break;
      case 'turn': {
        this.sfx('turn');
        const kinds = new Set(e.acts.map((a) => a.type));
        const msg = kinds.has('rescue') ? 'IMPS TO THE RESCUE!' : kinds.has('build') ? 'IMPS BUILD A CRATE!' : kinds.has('thaw') ? 'IMPS MELT THE ICE!' : 'IMPS SCATTER!';
        s.fx.text(W / 2, 150, msg, { color: '#fdba74', size: 22, life: 1.4 });
        if (kinds.has('thaw') || kinds.has('rescue')) this.sfx('breath');
        if (kinds.has('scurry')) this.sfx('patter');
        if (kinds.has('build')) this.sfx('hammer');
        for (const a of e.acts) if (a.type === 'scurry') this.spark(a.x, a.y - 30, { kind: 'alarm', life: 0.7 });
        break;
      }
      case 'thaw': case 'rescue': {
        this.sfx(e.type === 'rescue' ? 'rescue' : 'hiss');
        for (const b of e.bodies) for (let i = 0; i < 10; i++) this.spark(b.x + (Math.random() - 0.5) * 20, b.y + (Math.random() - 0.5) * 16, { kind: 'steam', vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 40, life: 0.9 + Math.random() * 0.6, size: 4 + Math.random() * 4 });
        if (e.type === 'rescue') {
          for (const b of e.bodies) if (b.kind === 'imp') { b.vy = -160; const p = this.toScreen(b.x, b.y - 30); s.fx.text(p.x, p.y, 'THAWED!', { color: '#fb923c', size: 15, life: 1 }); }
        }
        break;
      }
      case 'build': {
        this.snowPuff(e.x, e.y + 14, 10, 10);
        for (let i = 0; i < 6; i++) this.spark(e.x + (Math.random() - 0.5) * 30, e.y + 12, { kind: 'splinter', vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 120, life: 0.6, size: 2, rot: Math.random() * 6 });
        this.sfx('thud', 0.4);
        break;
      }
    }
  }
  // ── Cinematics: slow motion, the camera ride, the replay ──
  /** Step a level's world at the clock's speed (slow motion steps it less often), handling its events. */
  stepWorld(sim, dt) {
    if (this.slowT > 0) this.slowT -= dt;
    const goal = this.slowT > 0 ? SLOW_K : 1;
    this.ts += (goal - this.ts) * Math.min(1, dt * (goal < this.ts ? 20 : 6));
    if (this.ts > 0.985) this.ts = 1;
    this.flash = Math.max(0, this.flash - dt);
    // slow motion just before the snowball hits an imp or ice (once a shot)
    const b = sim.ball;
    if (b && !this.slowUsed && b.data.life > 0.2 && !b.data.hit) {
      const ax = b.x + b.vx * 0.09, ay = b.y + b.vy * 0.09, r = b.data.r + 4;
      for (const o of sim.world.bodies) {
        if (o === b || o.static || !(o.kind === 'imp' ? !o.data.frozen : isIce(o))) continue;
        if (ax + r > o.minX && ax - r < o.maxX && ay + r > o.minY && ay - r < o.maxY) { this.slowUsed = true; this.slowDown(SLOW_HIT_T); this.slowAt = { x: b.x, y: b.y }; break; }
      }
    }
    this.clock = (this.clock || 0) + this.ts;
    while (this.clock >= 1) {
      this.clock -= 1;
      sim.step(STEP);
      for (const e of sim.events) this.onEvent(e);
      sim.events.length = 0;
    }
  }
  slowDown(t) { if (this.slowT <= 0) this.sfx('slowmo'); this.slowT = Math.max(this.slowT, t); }
  /** The shot just played is over: keep it if it's the best of the level (most imps frozen, then most shattered). */
  closeShot() {
    const r = this.shotRec;
    if (!r) return;
    this.shotRec = null;
    r.frozen = this.sim.frozenCount() - r.before;
    r.gain = r.frozen * 10 + r.shatters;
    if (!this.bestShot || r.gain > this.bestShot.gain) this.bestShot = r;
  }
  worthReplay(r) { return !!r && (r.frozen >= 2 || (r.frozen >= 1 && r.shatters >= 3)); }
  /** Play the best shot again from where it started: the level's rules are exact, so it comes out the same. */
  startReplay(r) {
    const sim = r.start.clone();
    sim.fire(r.angle, r.pull, r.r);
    // the replay shows what happened, but gives no points or badges again
    const shell = Object.create(this.s);
    shell.award = () => {}; shell.unlock = () => {};
    this.replayShell = shell;
    this.replay = { sim, real: this.sim, t: 0, done: 0, shot: r, parts: this.parts };
    this.sim = sim; this.parts = [];
    this.trail = []; this.swing = 1; this.armK = 0;
    this.slowUsed = false; this.slowT = 0; this.ts = 1; this.clock = 0;
    this.cam = { ...this.overview(), tilt: 0 };
    this.sfx('replay');
  }
  updateReplay(dt) {
    const rp = this.replay;
    this.t += dt; rp.t += dt;
    if (this.swing > 0) this.swing = Math.max(0, this.swing - dt * 2.2);
    this.stepWorld(rp.sim, dt);
    if (rp.sim.ball) { this.trail.push({ x: rp.sim.ball.x, y: rp.sim.ball.y }); if (this.trail.length > 18) this.trail.shift(); this.lastFlightT = 0; }
    else { this.lastFlightT += dt; rp.done += dt; }
    this.updateParts(dt);
    this.updateCamera(dt);
    if (rp.t > REPLAY_MAX || (rp.done > 1 && (rp.sim.settled() || rp.done > 2.2))) this.endReplay();
  }
  endReplay() {
    const rp = this.replay;
    if (!rp) return;
    this.replay = null;
    this.sim = rp.real; this.parts = rp.parts;
    this.slowT = 0; this.ts = 1; this.trail = [];
  }
  // ── The keep map ──
  updateMap(dt) {
    const m = this.map, was = m.t;
    this.t += dt; m.t += dt;
    const cross = (k) => was < k && m.t >= k;
    if (m.kind === 'intro' && cross(0.3)) this.sfx('turn');
    if (m.kind === 'advance') {
      if (cross(0.5) && m.to !== m.at) this.sfx('march');
      if (m.fall >= 0 && cross(1.6)) this.sfx('flagfall');
      if (m.fall >= 0 && cross(2.3)) {
        this.sfx('fanfare');
        for (let i = 0; i < 30; i++) { const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 120, tw = MAP_TOWERS[m.fall]; this.spark(tw.x, tw.y - 20, { kind: 'frost', vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.8 + Math.random() * 0.5, size: 1.5 + Math.random() * 2 }); }
      }
    }
    this.updateParts(dt);
    if (m.t >= m.dur) { this.map = null; if (m.kind === 'intro') this.intro = 1.2; }
  }
  /** Where the Iceman stands on the map at time t of the map. */
  mapMarker(m) {
    if (m.kind === 'intro' || m.to === m.at) { const p = MAP_PTS[m.at - 1]; return { x: p.x, y: p.y, run: false }; }
    const k = clamp((m.t - 0.5) / 1.0, 0, 1), e = k * k * (3 - 2 * k);
    const a = MAP_PTS[m.at - 1], b = MAP_PTS[m.to - 1];
    return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e - Math.abs(Math.sin(e * Math.PI * 3)) * 4, run: k > 0 && k < 1 };
  }
  drawMap(ctx) {
    const m = this.map, bh = H + (this.s.bands?.bottom || 0);
    const fade = Math.min(1, m.t * 5, (m.dur - m.t) * 4 + 0.15);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, fade));
    // the map: frosted vellum on a night-blue table
    ctx.fillStyle = '#0a1126'; ctx.fillRect(0, 0, W, bh);
    const g = ctx.createLinearGradient(0, 40, 0, H - 20);
    g.addColorStop(0, '#dbe9f6'); g.addColorStop(1, '#b4cbe2');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(30, 28, W - 60, H - 52, 14) : ctx.rect(30, 28, W - 60, H - 52); ctx.fill();
    ctx.strokeStyle = '#6d8fb5'; ctx.lineWidth = 3; ctx.stroke();
    // the walls of each part: a rounded ward round its five levels, its name and its tower
    PARTS.forEach((p, i) => {
      const { x0, x1, y0, y1 } = MAP_WARDS[i];
      const done = this.partDone(i, m);
      ctx.fillStyle = done ? 'rgba(125,211,252,0.28)' : 'rgba(234,88,12,0.12)';
      ctx.strokeStyle = done ? '#38bdf8' : '#9a5b3c'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 12) : ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#1e3a5f';
      ctx.fillText(p.name.toUpperCase(), (x0 + x1) / 2, y1 + 16);
      this.drawMapTower(ctx, MAP_TOWERS[i].x, MAP_TOWERS[i].y, i, m);
    });
    // snowy pines round the wards
    for (const [x, y, k] of MAP_PINES) {
      if (MAP_WARDS.some((w) => x > w.x0 - 10 && x < w.x1 + 10 && y > w.y0 - 60 && y < w.y1 + 24)) continue;
      ctx.fillStyle = '#5b7a99';
      ctx.beginPath(); ctx.moveTo(x, y - 16 * k); ctx.lineTo(x + 8 * k, y); ctx.lineTo(x - 8 * k, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f1f7fc';
      ctx.beginPath(); ctx.moveTo(x, y - 16 * k); ctx.lineTo(x + 3.5 * k, y - 9 * k); ctx.lineTo(x - 3.5 * k, y - 9 * k); ctx.closePath(); ctx.fill();
    }
    // the road and a stone for each level
    ctx.strokeStyle = 'rgba(71,85,105,0.55)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); MAP_PTS.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x - 30, p.y + 10))); ctx.stroke();
    const at = m.kind === 'advance' && m.t > 1.5 ? m.to : m.at;
    MAP_PTS.forEach((p, i) => {
      const L = i + 1, won = L < at || (m.kind === 'advance' && L === m.at && m.at === FINAL_LEVEL);
      ctx.fillStyle = won ? '#7dd3fc' : L === at ? '#fde68a' : '#f97316';
      ctx.strokeStyle = won ? '#0c4a6e' : '#7c2d12'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, L % 5 === 0 ? 7 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (!won && L !== at) { ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(p.x, p.y - 1, 1.8 + Math.sin(this.t * 9 + i) * 0.5, 0, Math.PI * 2); ctx.fill(); }   // an imp's fire
    });
    // the Iceman on the road
    const mk = this.mapMarker(m);
    drawIceman(ctx, { x: mk.x, y: mk.y + 2, k: 0.42, stage: 3, face: 1, mode: mk.run ? 'run' : 'idle', phase: this.t * 14, t: this.t, slash: null, hurt: 0, blinkOut: false, heat: 0, land: 0 }, this.s.gold ? PAL.gold : PAL.ice, null);
    // title and where you are
    ctx.textAlign = 'center'; ctx.fillStyle = '#0f2747'; ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('THE EMBER KEEP', W / 2, 60);
    ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = '#334e70';
    const L = Math.min(FINAL_LEVEL, at), p = PARTS[partOf(L)];
    const sub = m.kind === 'intro' ? 'The Fire King\'s imps hold the keep. Win it back, part by part!' : m.at === FINAL_LEVEL ? 'Every banner is yours!' : `Next: level ${L}, ${p.name.toLowerCase()}`;
    const cheer = m.fall >= 0 && m.t > 2.3;
    if (cheer) {
      const k = Math.min(1, (m.t - 2.3) * 5);
      ctx.font = `bold ${Math.round(16 + 4 * k)}px system-ui, sans-serif`; ctx.fillStyle = '#0369a1';
      ctx.fillText(m.fall === PARTS.length - 1 ? 'THE WHOLE KEEP IS RETAKEN!' : `${PARTS[m.fall].name.toUpperCase()} IS RETAKEN!`, W / 2, 84);
    } else ctx.fillText(sub, W / 2, 80);
    ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = 'rgba(51,78,112,0.8)';
    ctx.fillText(this.s.coarse ? 'Tap to go on' : 'Click or press Space to go on', W / 2, H - 34);
    this.drawParts(ctx);
    ctx.restore();
  }
  /** Is this part of the keep retaken, at this moment of the map? (Its banner falls during the map.) */
  partDone(i, m) {
    const last = m.kind === 'advance' ? m.at : m.at - 1;
    if (i === m.fall) return m.t > 2.3;
    return PARTS[i].to <= last && i !== m.fall;
  }
  drawMapTower(ctx, x, y, i, m) {
    // a little tower
    ctx.fillStyle = '#7b8fae'; ctx.strokeStyle = '#3b4f6d'; ctx.lineWidth = 1.5;
    ctx.fillRect(x - 11, y, 22, 34); ctx.strokeRect(x - 11, y, 22, 34);
    for (let k = 0; k < 3; k++) ctx.fillRect(x - 11 + k * 8, y - 5, 6, 5);
    ctx.fillStyle = '#334155'; ctx.fillRect(x - 3, y + 20, 6, 14);
    // the banner: the Fire King's falls, the Iceman's rises
    const falling = i === m.fall, ft = m.t - 1.4;
    const fire = !this.partDone(i, m) && !(falling && ft > 0.9);
    let rot = 0, drop = 0;
    if (falling && ft > 0 && ft < 0.9) { const k = ft / 0.9; rot = k * k * 1.7; drop = k * k * 26; }
    if (fire || (falling && ft > 0 && ft < 0.9)) this.drawFlag(ctx, x, y - 5, 'fire', rot, drop, 1);
    if (!fire && !(falling && ft < 0.9)) { const up = falling ? clamp((m.t - 2.3) / 0.6, 0, 1) : 1; this.drawFlag(ctx, x, y - 5, 'ice', 0, 0, up); }
  }
  drawFlag(ctx, x, y, kind, rot, drop, up) {
    ctx.save(); ctx.translate(x, y + drop); ctx.rotate(rot);
    ctx.strokeStyle = '#3f3f46'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34); ctx.stroke();
    const top = -34 + (1 - up) * 22, wave = Math.sin(this.t * 6 + x) * 2;
    ctx.fillStyle = kind === 'fire' ? '#ea580c' : '#38bdf8';
    ctx.beginPath(); ctx.moveTo(1, top); ctx.quadraticCurveTo(10, top + 2 + wave, 20, top + 1); ctx.lineTo(19, top + 12); ctx.quadraticCurveTo(10, top + 12 + wave, 1, top + 13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = kind === 'fire' ? '#fde047' : '#f0f9ff';
    if (kind === 'fire') { ctx.beginPath(); ctx.moveTo(9, top + 10); ctx.quadraticCurveTo(6, top + 5, 10, top + 2); ctx.quadraticCurveTo(14, top + 6, 11, top + 10); ctx.fill(); }
    else { ctx.strokeStyle = '#f0f9ff'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; ctx.moveTo(10 - Math.cos(a) * 4, top + 6.5 - Math.sin(a) * 4); ctx.lineTo(10 + Math.cos(a) * 4, top + 6.5 + Math.sin(a) * 4); } ctx.stroke(); }
    ctx.restore();
  }
  sfx(name, ...a) { SFX[name]?.(this.s.sound, ...a); }

  // ── Cosmetic particles (world coordinates) ──
  spark(x, y, o) { if (this.parts.length < 900) this.parts.push({ x, y, vx: 0, vy: 0, t: 0, life: 1, ...o }); }
  snowPuff(x, y, r, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 120; this.spark(x, y, { kind: 'snow', vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.5 + Math.random() * 0.6, size: 1.5 + Math.random() * r * 0.25 }); }
  }
  /** Break a block into triangles that fly apart (cosmetic, like real ice). */
  shards(p, e) {
    const n = Math.max(4, Math.min(12, Math.round((p.hx * p.hy) / 60)));
    const c = Math.cos(p.a || 0), sn = Math.sin(p.a || 0);
    const local = (lx, ly) => ({ x: p.x + c * lx - sn * ly, y: p.y + sn * lx + c * ly });
    // a fan of triangles from a point inside the block to points around its edge
    const cx = (Math.random() - 0.5) * p.hx, cy = (Math.random() - 0.5) * p.hy;
    const rim = [];
    for (let i = 0; i < n; i++) {
      const u = (i + Math.random() * 0.6) / n * 4, side = Math.floor(u), f = u - side;
      rim.push(side === 0 ? [-p.hx + 2 * p.hx * f, -p.hy] : side === 1 ? [p.hx, -p.hy + 2 * p.hy * f] : side === 2 ? [p.hx - 2 * p.hx * f, p.hy] : [-p.hx, p.hy - 2 * p.hy * f]);
    }
    const isImp = p.kind === 'imp';
    for (let i = 0; i < n; i++) {
      const a = rim[i], b = rim[(i + 1) % n];
      const mx = (cx + a[0] + b[0]) / 3, my = (cy + a[1] + b[1]) / 3;
      const m = local(mx, my);
      const out = Math.atan2(m.y - e.y, m.x - e.x);
      const v = 90 + Math.random() * 220;
      this.spark(m.x, m.y, { kind: 'shard', pts: [[cx - mx, cy - my], [a[0] - mx, a[1] - my], [b[0] - mx, b[1] - my]], a: p.a || 0,
        rot: (Math.random() - 0.5) * 14, vx: Math.cos(out) * v + (e.vx || 0) * 0.4, vy: Math.sin(out) * v - 120 + (e.vy || 0) * 0.4, life: 1.1 + Math.random() * 0.8,
        wood: p.mat === 'wood', imp: isImp });
    }
    if (isImp) for (let i = 0; i < 10; i++) this.spark(p.x, p.y, { kind: 'snow', vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 200, life: 0.9, size: 2 + Math.random() * 2 });
    this.snowPuff(p.x, p.y, 10, 6);
  }
  updateParts(dt) {
    const out = [];
    for (const p of this.parts) {
      p.t += dt;
      if (p.t >= p.life) continue;
      if (p.kind !== 'ring') {
        p.vy += (p.kind === 'snow' || p.kind === 'frost' ? 260 : p.kind === 'ember' ? -40 : p.kind === 'steam' ? -20 : p.kind === 'alarm' ? 0 : 900) * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.rot) p.a = (p.a || 0) + p.rot * dt;
        if ((p.kind === 'shard' || p.kind === 'splinter') && p.y > GROUND_Y - 2) { p.y = GROUND_Y - 2; p.vy *= -0.3; p.vx *= 0.6; p.rot *= 0.5; }
        if (p.kind === 'snow' || p.kind === 'frost') { p.vx *= 1 - dt * 2; if (p.y > GROUND_Y) p.t = p.life; }
      }
      out.push(p);
    }
    this.parts = out;
  }

  // ── Camera ──
  /** The whole field: the catapult on the left (clear of the ROLL button), the keep's towers on the right. */
  overview() {
    const left = -150, right = FIELD_W + 70, z = W / (right - left);
    return { x: (left + right) / 2, y: GROUND_Y - (H / 2 - 44) / z, z };
  }
  updateCamera(dt) {
    const sim = this.sim, ov = this.overview();
    let goal = ov;
    if (this.intro > 0) goal = { x: this.structCentre(), y: GROUND_Y - 130, z: 1.1 };
    else if (sim?.ball && sim.ball.data.life > 0.15) {
      // ride along with the snowball, looking ahead of it; right in close in slow motion
      const b = sim.ball, z = this.slowT > 0 ? ZOOM_SLOW : ZOOM_FLY;
      const ahead = this.slowT > 0 ? 0.04 : 0.16;
      const x = clamp(b.x + b.vx * ahead, W / 2 / z, FIELD_W + 200 - W / 2 / z);
      const y = Math.min(b.y + b.vy * ahead * 0.5, GROUND_Y - (H / 2 - 50) / z);
      goal = { x, y, z };
    } else if (this.slowT > 0 && this.slowAt) {
      const z = ZOOM_SLOW;
      goal = { x: clamp(this.slowAt.x, W / 2 / z, FIELD_W + 200 - W / 2 / z), y: Math.min(this.slowAt.y, GROUND_Y - (H / 2 - 50) / z), z };
    } else if (this.lastFlightT < 0.7 && this.flyEnd) goal = this.flyEnd;
    else if (sim?.turn) {
      // the imps' turn: lean in on the imps that are doing something
      const xs = sim.turn.acts.filter((a) => !a.imp.removed).map((a) => a.imp.x);
      if (xs.length) {
        const z = 1.35, mid = (Math.min(...xs) + Math.max(...xs)) / 2;
        goal = { x: clamp(mid, W / 2 / z, FIELD_W + 200 - W / 2 / z), y: GROUND_Y - (H / 2 - 44) / z, z };
      }
    }
    if (sim?.ball) { this.flyEnd = { ...this.cam }; this.slowAt = { x: sim.ball.x, y: sim.ball.y }; }
    const k = Math.min(1, dt * (sim?.ball ? 5 : this.intro > 0 ? 6 : 2.6));
    this.cam.x += (goal.x - this.cam.x) * k;
    this.cam.y += (goal.y - this.cam.y) * k;
    this.cam.z += (goal.z - this.cam.z) * k;
    // a slight roll of the camera with the snowball's climb and dive
    const b = sim?.ball, tilt = b && b.data.life > 0.15 ? clamp(b.vy / 900, -1, 1) * 0.045 : 0;
    this.cam.tilt = (this.cam.tilt || 0) + (tilt - (this.cam.tilt || 0)) * Math.min(1, dt * 3);
  }
  toScreen(x, y) { const c = this.cam; return { x: (x - c.x) * c.z + W / 2, y: (y - c.y) * c.z + H / 2 }; }
  cupPos() {
    const a = this.armAngle();
    return { x: PIVOT.x + Math.cos(a) * ARM, y: PIVOT.y + Math.sin(a) * ARM, a };
  }
  armAngle() {
    // wound back: the cup swings down behind the pivot; thrown: it whips forward past the release point
    const back = ARM_FIRE - 1.5 * this.armK;
    const throwK = this.swing > 0 ? Math.sin(this.swing * Math.PI) * 0.35 : 0;
    return back + throwK;
  }

  // ── Drawing ──
  render(ctx) {
    const s = this.s, c = this.cam, sim = this.sim;
    this.drawSky(ctx);
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.rotate(c.tilt || 0); ctx.scale(c.z, c.z); ctx.translate(-c.x, -c.y);
    this.drawBackdrop(ctx);
    this.drawGround(ctx);
    for (const b of sim.world.bodies) if (b.kind === 'plinth') this.drawPlinth(ctx, b);
    for (const b of sim.world.bodies) if (b.kind === 'block') this.drawBlock(ctx, b);
    for (const b of sim.world.bodies) if (b.kind === 'lump') this.drawLump(ctx, b);
    for (const b of sim.world.bodies) if (b.kind === 'imp') this.drawImp(ctx, b);
    this.drawImpActs(ctx);
    this.drawCatapult(ctx);
    this.drawAim(ctx);
    if (sim.ball) this.drawBall(ctx, sim.ball.x, sim.ball.y, sim.ball.data.r, sim.ball.a, true);
    this.drawParts(ctx);
    ctx.restore();
    this.drawSnowfall(ctx);
    this.drawCinema(ctx);
    if (this.map) { this.drawMap(ctx); return; }
    if (this.replay) { this.drawReplay(ctx); return; }
    this.drawHud(ctx);
    this.drawControls(ctx);
  }
  /** Speed streaks while a snowball flies, the cool tint of slow motion, a flash on a big hit. */
  drawCinema(ctx) {
    const sim = this.sim, b = sim.ball, bh = H + (this.s.bands?.bottom || 0);
    if (b && b.data.life > 0.15) {
      const sp = Math.hypot(b.vx, b.vy), k = Math.min(1, sp / 900) * (this.slowT > 0 ? 0.4 : 1);
      if (k > 0.2) {
        const ux = -b.vx / sp, uy = -b.vy / sp;
        ctx.strokeStyle = `rgba(220,240,255,${0.22 * k})`; ctx.lineWidth = 1.5;
        for (let i = 0; i < 10; i++) {
          const h = ((i * 7919 + Math.floor(this.t * 20) * 104729) % 1000) / 1000, q = ((i * 3571 + Math.floor(this.t * 20) * 7907) % 1000) / 1000;
          const x = h * W, y = q * H, len = 30 + 50 * k;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ux * len, y + uy * len); ctx.stroke();
        }
      }
    }
    const slow = 1 - (this.ts - SLOW_K) / (1 - SLOW_K);
    if (slow > 0.02) {
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
      g.addColorStop(0, 'rgba(120,190,255,0)'); g.addColorStop(1, `rgba(20,50,110,${0.55 * slow})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, bh);
    }
    if (this.flash > 0) { ctx.fillStyle = `rgba(230,248,255,${this.flash * 2.2})`; ctx.fillRect(0, 0, W, bh); }
  }
  /** The replay: letterbox bars, a REPLAY tag, how good the shot was, and how to skip it. */
  drawReplay(ctx) {
    const rp = this.replay, k = Math.min(1, rp.t * 4), bar = 34 * k;
    const bh = H + (this.s.bands?.bottom || 0);
    ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, bh - bar, W, bar);
    ctx.globalAlpha = k;
    ctx.fillStyle = Math.floor(this.t * 2) % 2 ? '#ef4444' : '#7f1d1d';
    ctx.beginPath(); ctx.arc(24, bar / 2, 6, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#f8fafc';
    ctx.fillText('REPLAY', 38, bar / 2 + 6);
    const r = rp.shot;
    ctx.textAlign = 'right'; ctx.fillStyle = '#bae6fd';
    ctx.fillText(`Best shot: ${r.frozen} imp${r.frozen === 1 ? '' : 's'} frozen${r.shatters ? `, ${r.shatters} pieces shattered` : ''}`, W - 16, bar / 2 + 6);
    ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(226,232,240,0.8)';
    ctx.fillText(this.s.coarse ? 'Tap to skip' : 'Click or press Space to skip', W / 2, bh - bar / 2 + 5);
    ctx.globalAlpha = 1;
  }

  drawSky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b1530'); g.addColorStop(0.55, '#1f2f5c'); g.addColorStop(0.85, '#5b3a5e'); g.addColorStop(1, '#a8553c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H + (this.s.bands?.bottom || 0));
    // stars
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 40; i++) {
      const x = (i * 197.3 + 31) % W, y = (i * 83.7) % (H * 0.45), tw = 0.5 + 0.5 * Math.sin(this.t * 2 + i);
      ctx.globalAlpha = 0.3 + 0.5 * tw; ctx.fillRect(x, y, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
    // a slow aurora: soft curtains of light, brightest at their foot
    ctx.save();
    for (let band = 0; band < 2; band++) {
      const foot = (x) => 96 + band * 30 + Math.sin(x * 0.006 + this.t * 0.22 + band * 1.7) * 22 + Math.sin(x * 0.017 - this.t * 0.15) * 8;
      const tall = (x) => 40 + 30 * (0.5 + 0.5 * Math.sin(x * 0.012 + this.t * 0.4 + band * 3));
      const g = ctx.createLinearGradient(0, 20, 0, 150 + band * 30);
      const col = band ? '167,139,250' : '94,234,212';
      g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.75, `rgba(${col},0.10)`); g.addColorStop(1, `rgba(${col},0.22)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let x = -10; x <= W + 10; x += 10) ctx.lineTo(x, foot(x));
      for (let x = W + 10; x >= -10; x -= 10) ctx.lineTo(x, foot(x) - tall(x));
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  drawBackdrop(ctx) {
    // far mountains and the keep on its crag, in world space with a little parallax
    const c = this.cam, px = (c.x - FIELD_W / 2) * 0.6;
    ctx.save(); ctx.translate(px, 40);
    ctx.fillStyle = '#26365e';
    ctx.beginPath(); ctx.moveTo(-600, GROUND_Y);
    const peaks = [[-400, 300], [-200, 380], [0, 280], [180, 360], [360, 250], [560, 340], [760, 270], [980, 350], [1200, 290], [1450, 360], [1700, 300], [1900, 380]];
    for (const [x, y] of peaks) ctx.lineTo(x, y);
    ctx.lineTo(2000, GROUND_Y); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(220,235,255,0.28)';
    for (const [x, y] of peaks) { ctx.beginPath(); ctx.moveTo(x - 60, y + 40); ctx.lineTo(x - 22, y + 24); ctx.lineTo(x - 8, y + 34); ctx.lineTo(x + 14, y + 22); ctx.lineTo(x + 60, y + 44); ctx.lineTo(x, y - 4); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    // the Ember Keep: an ice fortress with the imps' fires in its windows
    const kx = 1050, ky = GROUND_Y - 60;
    ctx.fillStyle = '#334a7c';
    ctx.fillRect(kx - 160, ky - 120, 320, 120);
    for (const [tx, tw, th] of [[-170, 46, 190], [-60, 40, 160], [40, 52, 220], [150, 44, 175]]) {
      ctx.fillRect(kx + tx, ky - th, tw, th);
      ctx.beginPath(); ctx.moveTo(kx + tx - 6, ky - th); ctx.lineTo(kx + tx + tw / 2, ky - th - 34); ctx.lineTo(kx + tx + tw + 6, ky - th); ctx.closePath(); ctx.fill();
      for (let wy = ky - th + 24; wy < ky - 20; wy += 34) {
        const fl = 0.6 + 0.4 * Math.sin(this.t * 7 + tx + wy);
        ctx.fillStyle = `rgba(255,${120 + 40 * fl | 0},40,${0.55 + 0.35 * fl})`;
        ctx.fillRect(kx + tx + tw / 2 - 5, wy, 10, 14);
        ctx.fillStyle = '#334a7c';
      }
    }
    // crenellations
    for (let x = kx - 160; x < kx + 160; x += 18) ctx.fillRect(x, ky - 132, 10, 12);
    // a banner on each tower, one for each part of the keep: the Iceman's once that part is retaken
    const part = partOf(this.level);
    [[-170, 46, 190], [-60, 40, 160], [40, 52, 220], [150, 44, 175]].forEach(([tx, tw, th], i) => {
      this.drawFlag(ctx, kx + tx + tw / 2, ky - th - 34, i < part ? 'ice' : 'fire', 0, 0, 1);
      if (i === part) { ctx.fillStyle = `rgba(253,230,138,${0.25 + 0.2 * Math.sin(this.t * 4)})`; ctx.beginPath(); ctx.arc(kx + tx + tw / 2 + 10, ky - th - 62, 16, 0, Math.PI * 2); ctx.fill(); }
    });
    ctx.fillStyle = '#334a7c';
    // smoke from the fires
    ctx.fillStyle = 'rgba(40,30,40,0.25)';
    for (let i = 0; i < 6; i++) { const ph = (this.t * 0.15 + i / 6) % 1; ctx.beginPath(); ctx.arc(kx + 66 + ph * 60, ky - 230 - ph * 120, 10 + ph * 30, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  drawGround(ctx) {
    const g = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 200);
    g.addColorStop(0, '#eef6fc'); g.addColorStop(0.08, '#cfe2f2'); g.addColorStop(1, '#7d97b8');
    ctx.fillStyle = g; ctx.fillRect(-1000, GROUND_Y, FIELD_W + 2400, 3000);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-1000, GROUND_Y); ctx.lineTo(FIELD_W + 1400, GROUND_Y); ctx.stroke();
    // little drifts
    ctx.fillStyle = '#f5faff';
    for (let x = -200; x < FIELD_W + 400; x += 90) { ctx.beginPath(); ctx.ellipse(x + (x * 7) % 40, GROUND_Y + 1, 26, 5, 0, Math.PI, 0); ctx.fill(); }
  }
  drawPlinth(ctx, b) {
    const w = b.data.w, h = b.data.h, x = b.x - w / 2, y = GROUND_Y - h;
    ctx.fillStyle = '#5d6b85'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#3d475c'; ctx.lineWidth = 1.5;
    for (let yy = y + 14; yy < GROUND_Y; yy += 14) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke(); }
    for (let yy = y, row = 0; yy < GROUND_Y; yy += 14, row++) for (let xx = x + (row % 2 ? 12 : 0); xx < x + w; xx += 24) { ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, Math.min(GROUND_Y, yy + 14)); ctx.stroke(); }
    ctx.fillStyle = '#f2f8fd'; ctx.fillRect(x - 3, y - 4, w + 6, 6);
  }
  /** One block, in its own frame. */
  drawBox(ctx, hx, hy, mat, frozen, seed, cracks = 0, glint = 0) {
    if (mat === 'ice') {
      ctx.fillStyle = ICE.fill; ctx.fillRect(-hx, -hy, 2 * hx, 2 * hy);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(-hx, -hy); ctx.lineTo(-hx + Math.min(hx, hy) * 1.2, -hy); ctx.lineTo(-hx, -hy + Math.min(hx, hy) * 1.2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ICE.dark; ctx.lineWidth = 1.5; ctx.strokeRect(-hx, -hy, 2 * hx, 2 * hy);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); const r = (k) => ((seed * 9301 + k * 49297) % 233280) / 233280;
      ctx.moveTo(-hx * 0.6 + r(1) * hx, -hy * 0.2); ctx.lineTo(r(2) * hx * 0.5, hy * 0.3 * r(3)); ctx.lineTo(hx * 0.5, hy * 0.6); ctx.stroke();
    } else {
      ctx.fillStyle = WOOD.fill; ctx.fillRect(-hx, -hy, 2 * hx, 2 * hy);
      ctx.fillStyle = WOOD.light; ctx.fillRect(-hx, -hy, 2 * hx, Math.min(3, hy * 0.4));
      ctx.strokeStyle = WOOD.grain; ctx.lineWidth = 1;
      const long = hx >= hy;
      ctx.beginPath();
      for (let i = 1; i < 3; i++) {
        if (long) { const y = -hy + (2 * hy * i) / 3; ctx.moveTo(-hx + 3, y); ctx.bezierCurveTo(-hx * 0.3, y + 1.5, hx * 0.3, y - 1.5, hx - 3, y); }
        else { const x = -hx + (2 * hx * i) / 3; ctx.moveTo(x, -hy + 3); ctx.bezierCurveTo(x + 1.5, -hy * 0.3, x - 1.5, hy * 0.3, x, hy - 3); }
      }
      ctx.stroke();
      ctx.strokeStyle = WOOD.dark; ctx.lineWidth = 1.6; ctx.strokeRect(-hx, -hy, 2 * hx, 2 * hy);
      // nails
      ctx.fillStyle = '#3a2a1a';
      if (long) { ctx.fillRect(-hx + 4, -1, 2, 2); ctx.fillRect(hx - 6, -1, 2, 2); } else { ctx.fillRect(-1, -hy + 4, 2, 2); ctx.fillRect(-1, hy - 6, 2, 2); }
      if (cracks) { ctx.strokeStyle = WOOD.dark; ctx.beginPath(); ctx.moveTo(-hx * 0.2, -hy); ctx.lineTo(0, 0); ctx.lineTo(hx * 0.1, hy); ctx.stroke(); }
      if (frozen) {
        ctx.fillStyle = 'rgba(165,220,255,0.62)'; ctx.fillRect(-hx - 1.5, -hy - 1.5, 2 * hx + 3, 2 * hy + 3);
        ctx.strokeStyle = ICE.rim; ctx.lineWidth = 1.4; ctx.strokeRect(-hx - 1.5, -hy - 1.5, 2 * hx + 3, 2 * hy + 3);
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        for (let i = 0; i < 4; i++) { const r = ((seed + i * 37) * 9301 % 233) / 233, q = ((seed + i * 91) * 4271 % 199) / 199; ctx.fillRect(-hx + r * 2 * hx, -hy + q * 2 * hy, 1.6, 1.6); }
      }
    }
    if (glint > 0) { ctx.fillStyle = `rgba(255,255,255,${glint})`; ctx.fillRect(-hx, -hy, 2 * hx, 2 * hy); }
  }
  drawBlock(ctx, b) {
    const s = b.shapes[0];
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    const glint = b.data.frostAt != null ? Math.max(0, 0.7 - (this.sim.t - b.data.frostAt) * 2) : 0;
    // a crate the imps just built pops up into place
    const age = b.data.builtAt != null ? this.sim.t - b.data.builtAt : 9;
    if (age < 0.25) { const k = age / 0.25; ctx.scale(0.6 + 0.4 * k, 1.3 - 0.3 * k); }
    this.drawBox(ctx, s.hx, s.hy, b.data.mat, b.data.frozen, b.data.seed, b.data.cracks, glint);
    if (b.data.crate) {
      // cross braces and an ember mark: the imps' work
      ctx.strokeStyle = WOOD.dark; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-s.hx + 2, -s.hy + 2); ctx.lineTo(s.hx - 2, s.hy - 2); ctx.moveTo(s.hx - 2, -s.hy + 2); ctx.lineTo(-s.hx + 2, s.hy - 2); ctx.stroke();
      if (!b.data.frozen) { ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill(); }
    }
    const warm = b.data.thawAt != null ? Math.max(0, 1 - (this.sim.t - b.data.thawAt) * 1.2) : 0;
    if (warm > 0) { ctx.fillStyle = `rgba(255,140,40,${0.35 * warm})`; ctx.fillRect(-s.hx - 2, -s.hy - 2, 2 * s.hx + 4, 2 * s.hy + 4); }
    ctx.restore();
  }
  drawLump(ctx, b) {
    const glint = Math.max(0, 0.7 - (this.sim.t - (b.data.frostAt ?? -9)) * 2);
    for (const sh of b.shapes) {
      const from = sh.tag?.from;
      const c = Math.cos(b.a), sn = Math.sin(b.a);
      ctx.save(); ctx.translate(b.x + c * sh.ox - sn * sh.oy, b.y + sn * sh.ox + c * sh.oy); ctx.rotate(b.a + sh.oa);
      if (from?.kind === 'imp') this.drawImpBody(ctx, 0, true, from.id);
      else this.drawBox(ctx, sh.hx, sh.hy, from?.data?.mat || 'wood', true, from?.data?.seed || 0, 0, glint);
      ctx.restore();
    }
    // the welds: a frosty outline round the whole lump
    ctx.save(); ctx.strokeStyle = 'rgba(224,247,255,0.75)'; ctx.lineWidth = 2; ctx.setLineDash([3, 4]);
    for (const sh of b.shapes) { const v = sh.v; ctx.beginPath(); ctx.moveTo(v[0].x, v[0].y); for (let i = 1; i < 4; i++) ctx.lineTo(v[i].x, v[i].y); ctx.closePath(); ctx.stroke(); }
    ctx.restore();
  }
  /** What an imp is doing in the imps' turn (or null). */
  actOf(b) { return this.sim.turn?.acts.find((a) => a.imp === b && !b.data.frozen) || null; }
  drawImp(ctx, b) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    const act = this.actOf(b);
    // thawed just now: a hot orange glow that fades
    const warm = b.data.thawAt != null ? Math.max(0, 1 - (this.sim.t - b.data.thawAt) * 1.2) : 0;
    if (warm > 0) { ctx.fillStyle = `rgba(255,140,40,${0.45 * warm})`; ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill(); }
    this.drawImpBody(ctx, b.x, b.data.frozen, b.id, act);
    ctx.restore();
  }
  /** The imps' turn: fire breath at the ice they melt, a hammer for the crate. */
  drawImpActs(ctx) {
    const T = this.sim.turn;
    if (!T) return;
    for (const a of T.acts) {
      const imp = a.imp;
      if (imp.removed || imp.data.frozen) continue;
      if ((a.type === 'thaw' || a.type === 'rescue') && T.t < TURN_T * 0.78) {
        const o = a.what, tx = o && !o.removed ? o.x : imp.x, ty = o && !o.removed ? o.y : imp.y;
        const k = Math.min(1, T.t / 0.25);
        const ang = Math.atan2(ty - imp.y, tx - imp.x), len = Math.min(70, Math.hypot(tx - imp.x, ty - imp.y) + 10) * k;
        ctx.save(); ctx.translate(imp.x + Math.cos(ang) * 8, imp.y + 3 + Math.sin(ang) * 8); ctx.rotate(ang);
        for (let i = 0; i < 3; i++) {
          const fl = Math.sin(this.t * 30 + i * 2) * 3, w = (6 + i * 3) * k;
          const g = ctx.createLinearGradient(0, 0, len, 0);
          g.addColorStop(0, i === 0 ? 'rgba(255,240,170,0.95)' : 'rgba(255,170,40,0.8)'); g.addColorStop(1, 'rgba(255,70,20,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -w + fl, len, fl * 0.5); ctx.quadraticCurveTo(len * 0.5, w + fl, 0, 0); ctx.fill();
        }
        ctx.restore();
        if (Math.random() < 0.5) this.spark(tx + (Math.random() - 0.5) * 16, ty + (Math.random() - 0.5) * 10, { kind: 'steam', vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 30, life: 0.7, size: 3 + Math.random() * 3 });
      }
      if (a.type === 'build' && T.t < TURN_T * 0.6) {
        // a little hammer, swinging
        const sw = Math.sin(T.t * 22) * 0.9;
        ctx.save(); ctx.translate(imp.x - 9, imp.y - 4); ctx.rotate(-0.6 + sw);
        ctx.fillStyle = '#6b4423'; ctx.fillRect(-1.5, -14, 3, 14);
        ctx.fillStyle = '#4b5563'; ctx.fillRect(-5, -17, 10, 5);
        ctx.restore();
      }
    }
  }
  /** An ember imp in its own frame (22 × 26 box): a little flame with horns, eyes on the catapult. */
  drawImpBody(ctx, wx, frozen, id, act = null) {
    const t = this.t + id * 0.7;
    const run = act?.type === 'scurry' && !act.done;
    const bob = frozen ? 0 : run ? -Math.abs(Math.sin(t * 18)) * 3 : Math.sin(t * 5) * 1.2;
    ctx.save(); ctx.translate(0, bob);
    // flame hair
    if (!frozen) {
      for (let i = 0; i < 3; i++) {
        const fl = Math.sin(t * 14 + i * 2) * 2;
        ctx.fillStyle = i === 0 ? '#ffb020' : i === 1 ? '#ff7a1a' : '#ffd166';
        ctx.beginPath(); ctx.moveTo(-8 + i * 5, -9); ctx.quadraticCurveTo(-6 + i * 5 + fl, -22 - i * 2, -2 + i * 5 + fl, -24 + (i === 1 ? -4 : 0)); ctx.quadraticCurveTo(-1 + i * 5, -14, 2 + i * 5, -9); ctx.fill();
      }
    }
    // body
    ctx.fillStyle = frozen ? '#8aa6c4' : '#e2452a';
    ctx.beginPath(); ctx.ellipse(0, 2, 10, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = frozen ? '#b7cde2' : '#ff7a3a';
    ctx.beginPath(); ctx.ellipse(-2, 5, 5, 6, 0, 0, Math.PI * 2); ctx.fill();
    // horns
    ctx.fillStyle = frozen ? '#e6f2fb' : '#2b1a14';
    ctx.beginPath(); ctx.moveTo(-8, -5); ctx.lineTo(-11, -12); ctx.lineTo(-5, -8); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, -5); ctx.lineTo(11, -12); ctx.lineTo(5, -8); ctx.closePath(); ctx.fill();
    // eyes: looking toward the catapult (or the snowball)
    const ball = this.sim.ball;
    const lx = run ? Math.sign(act.tx - wx) * 1.5 : act?.what ? Math.sign(act.what.x - wx) * 1.5 : ball ? Math.sign(ball.x - wx) * 1.5 : -1.5;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(-4, -1, 3.2, 3.6, 0, 0, Math.PI * 2); ctx.ellipse(4, -1, 3.2, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = frozen ? '#506a86' : '#1a0d08';
    const shut = frozen ? 0 : 1;
    ctx.beginPath(); ctx.arc(-4 + lx * shut, -1, 1.6, 0, Math.PI * 2); ctx.arc(4 + lx * shut, -1, 1.6, 0, Math.PI * 2); ctx.fill();
    // grin
    ctx.strokeStyle = frozen ? '#506a86' : '#3a0d05'; ctx.lineWidth = 1.4;
    const breath = act && (act.type === 'thaw' || act.type === 'rescue') && !act.done;
    if (breath) { ctx.fillStyle = '#3a0d05'; ctx.beginPath(); ctx.ellipse(0, 5, 3, 3.5, 0, 0, Math.PI * 2); ctx.fill(); }
    else if (run) { ctx.beginPath(); ctx.moveTo(-4, 6); ctx.quadraticCurveTo(0, 3, 4, 6); ctx.stroke(); }
    else { ctx.beginPath(); if (frozen) { ctx.moveTo(-4, 6); ctx.lineTo(4, 6); } else ctx.arc(0, 4, 4, 0.2, Math.PI - 0.2); ctx.stroke(); }
    // feet (pattering when running)
    ctx.fillStyle = frozen ? '#7f98b4' : '#b8301c';
    const step = run ? Math.sin(t * 18) * 3 : 0;
    ctx.fillRect(-7 + step, 11 - Math.max(0, step) * 0.6, 5, 2.5); ctx.fillRect(2 - step, 11 - Math.max(0, -step) * 0.6, 5, 2.5);
    ctx.restore();
    if (frozen) {
      // the block of ice round him
      ctx.fillStyle = 'rgba(170,225,255,0.55)';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-12.5, -15, 25, 29, 4) : ctx.rect(-12.5, -15, 25, 29); ctx.fill();
      ctx.strokeStyle = ICE.rim; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.moveTo(-11, -13); ctx.lineTo(-3, -13); ctx.lineTo(-11, -4); ctx.closePath(); ctx.fill();
    }
  }
  drawBall(ctx, x, y, r, a, flying) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a || 0);
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    const gold = this.s.gold;
    g.addColorStop(0, gold ? '#fffbeb' : '#ffffff'); g.addColorStop(0.7, gold ? '#fde68a' : '#e3f0fb'); g.addColorStop(1, gold ? '#d4a017' : '#a9c4de');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = gold ? '#a66b12' : '#7f9cba'; ctx.lineWidth = 1; ctx.stroke();
    // packed-snow lumps
    ctx.fillStyle = gold ? 'rgba(166,107,18,0.25)' : 'rgba(120,150,185,0.3)';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 1.9) * r * 0.5, Math.sin(i * 1.9) * r * 0.5, r * 0.16, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    if (flying && this.trail.length > 2) {
      ctx.strokeStyle = 'rgba(230,245,255,0.35)'; ctx.lineWidth = r * 0.9; ctx.lineCap = 'round';
      ctx.beginPath(); this.trail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    }
  }
  drawCatapult(ctx) {
    const gold = this.s.gold;
    const P = PIVOT, a = this.armAngle(), cup = this.cupPos();
    // the Iceman at the winch: leans in while rolling or winding
    const lean = this.rolling ? Math.sin(this.t * 10) * 0.6 : 0;
    drawIceman(ctx, { x: ICEMAN_X + lean * 3, y: GROUND_Y, k: 0.95, stage: 3, face: -1, mode: 'idle', phase: 0, t: this.t, slash: null, hurt: 0, blinkOut: false, heat: 0, land: this.rolling ? 0.3 : 0 }, gold ? PAL.gold : PAL.ice, null);
    // base and wheels
    ctx.fillStyle = gold ? '#c9962b' : '#7a4c24'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(P.x - 46, GROUND_Y - 18); ctx.lineTo(P.x + 40, GROUND_Y - 18); ctx.lineTo(P.x + 34, GROUND_Y - 30); ctx.lineTo(P.x - 40, GROUND_Y - 30); ctx.closePath(); ctx.fill(); ctx.stroke();
    // the A-frame up to the pivot
    ctx.beginPath(); ctx.moveTo(P.x - 22, GROUND_Y - 28); ctx.lineTo(P.x - 3, P.y); ctx.lineTo(P.x + 3, P.y); ctx.lineTo(P.x + 20, GROUND_Y - 28); ctx.lineWidth = 7; ctx.strokeStyle = gold ? '#a66b12' : '#5e3a1a'; ctx.stroke();
    for (const wx of [P.x - 30, P.x + 26]) {
      ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.arc(wx, GROUND_Y - 12, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = gold ? '#fcd34d' : '#9a6634'; ctx.lineWidth = 2; ctx.stroke();
      ctx.save(); ctx.translate(wx, GROUND_Y - 12); ctx.rotate(this.t * 0.2);
      for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.stroke(); }
      ctx.restore();
    }
    // the winch drum and the rope to the arm
    const wd = { x: P.x + 34, y: GROUND_Y - 40 };
    ctx.fillStyle = gold ? '#e3b341' : '#8b5a2b'; ctx.beginPath(); ctx.arc(wd.x, wd.y, 8, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.save(); ctx.translate(wd.x, wd.y); ctx.rotate(-this.armK * 9); ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -14); ctx.lineTo(-6, -14); ctx.stroke(); ctx.restore();
    if (this.armK > 0.02) {
      const mid = { x: P.x + Math.cos(a) * ARM * 0.55, y: P.y + Math.sin(a) * ARM * 0.55 };
      ctx.strokeStyle = 'rgba(230,220,200,0.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(wd.x, wd.y); ctx.lineTo(mid.x, mid.y); ctx.stroke();
    }
    // the arm bends as it is wound back (a springy pole)
    const bend = this.armK * 16 - (this.swing > 0 ? Math.sin(this.swing * Math.PI) * 10 : 0);
    const nx = -Math.sin(a), ny = Math.cos(a);
    const midx = P.x + Math.cos(a) * ARM * 0.5 + nx * bend, midy = P.y + Math.sin(a) * ARM * 0.5 + ny * bend;
    ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.quadraticCurveTo(midx, midy, cup.x, cup.y); ctx.stroke();
    ctx.strokeStyle = gold ? '#e3b341' : '#a87040'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.quadraticCurveTo(midx, midy, cup.x, cup.y); ctx.stroke();
    ctx.fillStyle = gold ? '#fcd34d' : '#d0d6de'; ctx.beginPath(); ctx.arc(P.x, P.y, 4, 0, Math.PI * 2); ctx.fill();
    // the cup, and the snowball waiting in it
    ctx.save(); ctx.translate(cup.x, cup.y); ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = gold ? '#c9962b' : '#6b4423'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    const sim = this.sim;
    if (!sim.ball && sim.shotsLeft > 0 && !this.outcome && this.swing < 0.5) {
      const wob = this.rolling ? Math.sin(this.t * 22) * 0.8 : 0;
      this.drawBall(ctx, cup.x + wob, cup.y - this.r + 4, this.r, this.rolling ? this.t * 6 : 0, false);
    }
  }
  drawAim(ctx) {
    const sim = this.sim;
    if (sim.ball || sim.shotsLeft <= 0 || this.outcome || this.aim.pull < MIN_PULL) return;
    const ready = sim.ready();
    // the first part of the arc, as dots (fading)
    const tmax = 0.42;
    for (let t = 0.03, i = 0; t < tmax; t += 0.03, i++) {
      const p = Sim.path(this.aim.angle, this.aim.pull, this.r, t);
      if (p.y > GROUND_Y) break;
      ctx.fillStyle = ready ? `rgba(255,255,255,${0.85 - t * 1.6})` : `rgba(255,255,255,${0.3 - t * 0.5})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3 - t * 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  drawParts(ctx) {
    for (const p of this.parts) {
      const k = p.t / p.life;
      if (p.kind === 'ring') {
        const r = p.r0 + (p.r1 - p.r0) * Math.min(1, k * 2.2);
        ctx.strokeStyle = `rgba(200,240,255,${0.9 * (1 - k)})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
        // frost spikes
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + p.x; ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * r * 0.6, p.y + Math.sin(a) * r * 0.6); ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); ctx.stroke(); }
        continue;
      }
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      if (p.kind === 'shard') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
        ctx.fillStyle = p.wood ? 'rgba(170,215,240,0.85)' : p.imp ? 'rgba(190,230,255,0.9)' : ICE.fill;
        ctx.beginPath(); ctx.moveTo(p.pts[0][0], p.pts[0][1]); ctx.lineTo(p.pts[1][0], p.pts[1][1]); ctx.lineTo(p.pts[2][0], p.pts[2][1]); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'steam') {
        ctx.fillStyle = 'rgba(235,240,248,0.55)';
        ctx.beginPath(); ctx.arc(p.x, p.y, (p.size || 4) * (1 + k * 1.5), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'alarm') {
        ctx.font = 'bold 24px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 3; const y = p.y - Math.min(1, k * 4) * 8;
        ctx.strokeText('!', p.x, y); ctx.fillText('!', p.x, y);
      } else if (p.kind === 'splinter') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a || 0); ctx.fillStyle = WOOD.fill; ctx.fillRect(-p.size * 1.5, -1, p.size * 3, 2); ctx.restore();
      } else {
        ctx.fillStyle = p.kind === 'ember' ? '#ff9a3a' : p.kind === 'frost' ? '#bfeaff' : '#ffffff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size || 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
  drawSnowfall(ctx) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const f of this.flakes) {
      f.y += f.z * 0.5; f.x += Math.sin(this.t + f.ph) * 0.2 * f.z;
      if (f.y > H) { f.y = -4; f.x = Math.random() * W; }
      ctx.globalAlpha = 0.25 + f.z * 0.5;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.z * 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  drawHud(ctx) {
    const sim = this.sim;
    // snowballs left
    ctx.save();
    ctx.fillStyle = 'rgba(10,20,40,0.45)';
    const n = sim.shotsLeft + (sim.ball ? 0 : 0);
    const bw = 30 + this.sim.plan.shots * 22;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(10, 10, bw, 34, 10) : ctx.rect(10, 10, bw, 34); ctx.fill();
    ctx.font = 'bold 12px system-ui, sans-serif'; ctx.fillStyle = '#e0f2fe'; ctx.textBaseline = 'middle';
    for (let i = 0; i < this.sim.plan.shots; i++) {
      const x = 28 + i * 22, live = i < n;
      ctx.globalAlpha = live ? 1 : 0.25;
      ctx.fillStyle = '#f8fbff'; ctx.beginPath(); ctx.arc(x, 27, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7f9cba'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // imps: frozen ones blue
    const total = sim.impCount, left = sim.impsLeft();
    const iw = 24 + total * 20;
    ctx.fillStyle = 'rgba(10,20,40,0.45)';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(W - 10 - iw, 10, iw, 34, 10) : ctx.rect(W - 10 - iw, 10, iw, 34); ctx.fill();
    for (let i = 0; i < total; i++) {
      const x = W - 10 - iw + 22 + i * 20, frozen = i >= left;
      ctx.save(); ctx.translate(x, 27); ctx.scale(0.62, 0.62);
      this.drawImpBody(ctx, x, frozen, i);
      ctx.restore();
    }
    // the snowball size while rolling
    if (this.rolling || this.r > ROLL_MIN + 0.1) {
      const k = (this.r - ROLL_MIN) / (ROLL_MAX - ROLL_MIN);
      const p = this.toScreen(LAUNCH.x, LAUNCH.y - 70);
      ctx.fillStyle = 'rgba(10,20,40,0.55)'; ctx.fillRect(p.x - 30, p.y - 6, 60, 10);
      ctx.fillStyle = k >= 1 ? '#fde68a' : '#bae6fd'; ctx.fillRect(p.x - 29, p.y - 5, 58 * k, 8);
      ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      ctx.fillText(k >= 1 ? 'BIGGEST!' : k > 0.5 ? 'BIG' : 'ROLLING', p.x, p.y - 14);
    }
    // waiting for the dust to settle
    if (!sim.ready() && !sim.turn && !sim.ball && sim.shotsLeft > 0 && !this.outcome && this.aim.pull >= MIN_PULL) {
      ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillText('Reloading…', W / 2, 60);
    }
    ctx.restore();
  }
  drawControls(ctx) {
    const s = this.s, rb = this.rollBtn(), sim = this.sim;
    const on = this.rolling, can = !sim.ball && sim.shotsLeft > 0 && !this.outcome;
    ctx.save();
    ctx.globalAlpha = can ? 1 : 0.4;
    ctx.fillStyle = on ? 'rgba(186,230,253,0.85)' : 'rgba(15,30,60,0.55)';
    ctx.strokeStyle = 'rgba(224,242,254,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(rb.x, rb.y, rb.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // a little snowball that grows with the roll
    const k = (this.r - ROLL_MIN) / (ROLL_MAX - ROLL_MIN);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(rb.x, rb.y - 6, 7 + k * 9, 0, Math.PI * 2); ctx.fill();
    ctx.font = `bold ${rb.r > 40 ? 14 : 11}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = on ? '#0b1530' : '#e0f2fe';
    ctx.fillText('ROLL', rb.x, rb.y + rb.r * 0.6);
    ctx.globalAlpha = 1;
    const tall = (s.bands?.bottom || 0) >= 150;
    if (tall) {
      ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = 'rgba(224,242,254,0.85)'; ctx.textAlign = 'left';
      ctx.fillText('Drag back anywhere to aim, let go to fire', 160, rb.y - 8);
      ctx.fillText('Hold ROLL for a bigger snowball', 160, rb.y + 14);
    } else if (this.level <= 2 && this.shotsFired === 0 && !this.drag) {
      ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = 'rgba(224,242,254,0.85)'; ctx.textAlign = 'center';
      ctx.fillText(s.coarse ? 'Drag back to aim · let go to fire · hold ROLL for a bigger snowball' : 'Drag back to aim, let go to fire · or ↑ ↓ aim, ← → pull, Space · hold R to roll', W / 2, H - 14);
    }
    ctx.restore();
  }
}
export { vmaxFor, freezeR, partWorld };
